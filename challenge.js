import * as T from "./assets/three-r170.js?v=3";
import { makeCritter } from "./scenery.js?v=8";
import { kinds } from "./combat.js?v=6";
import { moves } from "./moves.js?v=3";

const saveKey = "story-trail.champions.1";
const trophy = '<svg class="cup" aria-hidden="true"><use href="#cup"/></svg>';

// Photograph the actual toys once, offscreen, when the guide is first opened.
function portraits(renderer, stops) {
  const stage = new T.Scene();
  const eye = new T.OrthographicCamera(-1.31, 1.31, 1.31, -1.31, 0.01, 12);
  eye.position.set(1.38, 2.03, 5);
  eye.lookAt(0, 0.89, 0);
  const key = new T.DirectionalLight(0xfff1db, 2.55);
  key.position.set(-3, 5, 4);
  stage.add(key, new T.HemisphereLight(0xfffaff, 0xffd8ce, 1.86));
  const size = 192;
  const target = new T.WebGLRenderTarget(size, size);
  target.texture.colorSpace = T.SRGBColorSpace;
  const pixels = new Uint8Array(size * size * 4);
  const previous = renderer.getRenderTarget();
  const photos = new Map();
  try {
    renderer.setRenderTarget(target);
    stage.background = new T.Color(0xffefd3);
    for (const { model } of stops) {
      const toy = makeCritter(model);
      stage.add(toy);
      renderer.render(stage, eye);
      renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
      const portrait = document.createElement("canvas");
      portrait.width = portrait.height = size;
      const ctx = portrait.getContext("2d");
      const image = ctx.createImageData(size, size);
      const stride = 4 * size;
      for (let i = 0; i < size; i++)
        image.data.set(pixels.subarray(i * stride, (i + 1) * stride), (size - i - 1) * stride);
      ctx.putImageData(image, 0, 0);
      photos.set(model, portrait);
      stage.remove(toy);
    }
  } finally {
    renderer.setRenderTarget(previous);
    target.dispose();
  }
  return photos;
}

export function makeChallenge(stops, renderer, wearCrown, show, visit, toast, chime, walkToGate) {
  const button = document.querySelector("#challenge");
  const panel = document.querySelector("#panel");
  const cleared = new Set();
  let photos, victoryIn = 0;
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey));
    if (Array.isArray(saved)) for (const s of stops) if (saved.includes(s.model)) cleared.add(s.model);
  } catch { /* Storage may be disabled. */ }

  function refresh() {
    const score = cleared.size + "/" + stops.length;
    button.querySelector("strong").textContent = score;
    button.setAttribute("aria-label", "Monster guide, " + score + " defeated");
    button.classList.toggle("won", cleared.size === stops.length);
    if (cleared.size === stops.length) wearCrown();
  }
  refresh();

  function guide() {
    const won = cleared.size === stops.length;
    const list = stops.map(({model, short, name}) => `
      <button class="beast${cleared.has(model) ? " cleared" : ""}">
        <span><strong>${kinds[model].name}</strong> · ${short || name}
          <small>${moves[model].name} · ${kinds[model].hp} HP</small>
          <small>${moves[model].tip}</small>
        </span>
        ${cleared.has(model) ? trophy : '<svg aria-label="Walk here"><use href="#overview"/></svg>'}
      </button>`).join("");
    show(won ? "Trail champion!" : "Monster guide", `
      <div class="prize">${trophy}<div>${won
        ? "<strong>All six defeated!</strong> Your crown opens the snowboard gate past Asana. Golden Nova recharges in 3 seconds."
        : "<strong>" + cleared.size + " of 6 defeated.</strong> Beat each kind once to earn the crown, upgrade Nova and unlock snowboarding."}</div></div>
      ${won ? '<button class="primary" id="to-gate">Walk to snowboard gate</button>' : ""}
      <p class="meta">Choose a monster to walk to its building.</p>
      ${list}
      <div class="actions"><button class="primary" id="return">Back to trail</button></div>`);
    if (won) panel.querySelector("#to-gate").onclick = () => {
      panel.close();
      walkToGate();
    };
    photos ??= portraits(renderer, stops);
    panel.querySelectorAll(".beast").forEach((row, i) => {
      const stop = stops[i];
      row.prepend(photos.get(stop.model));
      row.setAttribute("aria-label", kinds[stop.model].name + (cleared.has(stop.model) ? ", defeated" : "") + ", walk to " + stop.name);
      row.onclick = () => { panel.close(); visit(stop); };
    });
    panel.querySelector("#return").onclick = () => panel.close();
    victoryIn = 0;
  }
  button.onclick = guide;

  return {
    get celebrating() { return victoryIn > 0; },
    get won() { return cleared.size === stops.length; },
    earn(model) {
      if (cleared.has(model)) return;
      cleared.add(model);
      refresh();
      try { localStorage.setItem(saveKey, JSON.stringify([...cleared])); } catch { /* Session only. */ }
      if (this.won) {
        victoryIn = 0.95;
        chime([523, 659, 784, 1047, 1319, 1568]);
      } else toast(kinds[model].name + " defeated · " + cleared.size + "/" + stops.length);
    },
    update(dt) {
      if (!victoryIn) return;
      victoryIn = Math.max(0, victoryIn - dt);
      if (!victoryIn) guide();
    },
  };
}
