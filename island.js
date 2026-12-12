import * as T from "./assets/three-r170.js";
import { makeIsland, makePlayer, makeStation, shadow, reactions } from "./scenery.js?v=2";

const stops = [
  {
    name: "Asana", role: "Software Developer", dates: "Nov 2024 – Present",
    location: "Vancouver, BC · Permanent full-time", model: "mushroom",
    story: "I joined Asana in Vancouver in November 2024. I’ve worked on the Domain Deployment team.",
    x: -3.55, z: -5.24, r: 1.51, height: 3.89
  },
  {
    name: "GoDaddy", role: "Software Development Engineer III", dates: "Aug 2022 – Nov 2024",
    location: "Permanent full-time", model: "mailbox",
    story: "I built serverless email forwarding and SSL certificate services on AWS and improved CI/CD with self-hosted GitHub Actions runners.",
    x: 3.62, z: -5.21, r: 1.47, height: 3.61
  },
  {
    name: "Amazon", role: "Software Development Engineer", dates: "Aug 2021 – Aug 2022",
    location: "Vancouver, BC", model: "parcel",
    story: "I built features for the Tax Testing Platform using Java and AWS. I also cut an internal page’s load time from 15 to 7 seconds.",
    x: 6.74, z: -1.28, r: 1.57, height: 2.84
  },
  {
    name: "eSSENTIAL Accessibility", short: "eSSENTIAL", role: "Full Stack Developer",
    dates: "Oct 2020 – Jul 2021", location: "Toronto, ON", model: "robot",
    story: "I built Angular and Node.js features for a web accessibility platform and integrated automated accessibility testing.",
    x: 3.72, z: 4.58, r: 1.44, height: 3.89, front: true
  },
  {
    name: "University of Waterloo", short: "Waterloo", role: "Graduate Student",
    dates: "Sep 2019 – Dec 2020", location: "Waterloo, ON", model: "school",
    story: "I earned my Master of Engineering in Electrical and Computer Engineering at the University of Waterloo. My studies included databases, pattern recognition and algorithms.",
    x: -3.8, z: 4.39, r: 1.69, height: 3.91, front: true
  },
  {
    name: "Vision Spatial Technologies", short: "Vision Spatial", role: "Full Stack Developer",
    dates: "May 2020 – Sep 2020", location: "Kitchener, ON", model: "camera",
    story: "I built React pages and set up email delivery using Amazon SES, Python and HTML templates.",
    x: -6.8, z: -1.36, r: 1.48, height: 3.41
  }
];

const find = selector => document.querySelector(selector);
const panel = find("#panel");
const loading = find("#loading");
const talk = find("#talk");
const canvas = find("#scene");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const savedKey = "story-island.visited.1";
const seen = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(savedKey));
  if (Array.isArray(saved)) {
    for (const stop of stops) if (saved.includes(stop.model)) seen.add(stop.model);
  }
} catch { /* The island also works with session-only progress. */ }

const star = '<svg class="gold" aria-hidden="true"><use href="#star"/></svg>';
const keys = new Set();
const stick = find("#stick");
const analog = new T.Vector2();
let sound = null;
let audible = false;
let route = [];
let destination = null;
let nearest = null;
let focus = 0;
const reactionDuration = 2.05;

function greet(stop) {
  if (reduce.matches) return;
  stop.age = 0;
  stop.armed = false;
  if (stop.model === "parcel") chime([880, 1175, 1568, 1319, 1760]);
  else chime([587, 784]);
}
let playing = false;
let celebrate = 0;
let toastTimer;
let jumpTime = 0;
let stickId = null;

function chime(notes) {
  if (!sound || !audible) return;
  notes.forEach((frequency, index) => {
    const start = sound.currentTime + index * 0.09;
    const voice = sound.createOscillator();
    const gain = sound.createGain();
    voice.frequency.value = frequency;
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(0.066, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
    voice.connect(gain).connect(sound.destination);
    voice.start(start);
    voice.stop(start + 0.31);
  });
}

find("#audio").onclick = async event => {
  const button = event.currentTarget;
  try {
    sound ??= new AudioContext();
    await sound.resume();
    audible = !audible;
    button.querySelector("use").setAttribute("href", audible ? "#sound" : "#muted");
    button.title = audible ? "Mute sound" : "Turn sound on";
    button.setAttribute("aria-label", button.title);
    chime([523, 659, 784]);
  } catch {
    toast("Sound is unavailable in this browser");
  }
};

function toast(message) {
  const node = find("#toast");
  node.textContent = message;
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.hidden = true, 2400);
}

function resetStick() {
  stickId = null;
  analog.set(0, 0);
  stick.firstElementChild.style.transform = "";
}

function stopWalking() {
  keys.clear();
  route = [];
  destination = null;
  resetStick();
}

function progress() {
  find("#count").textContent = seen.size + " / " + stops.length;
  for (const stop of stops) {
    stop.marker?.classList.toggle("seen", seen.has(stop.model));
  }
}
progress();

function show(title, html) {
  stopWalking();
  find("#panel-title").textContent = title;
  find("#content").innerHTML = html;
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
  find("#dismiss").focus({ preventScroll: true });
}

function read(stop, inWorld = false) {
  const earned = inWorld && !seen.has(stop.model);
  if (earned) {
    seen.add(stop.model);
    try { localStorage.setItem(savedKey, JSON.stringify([...seen])); } catch { /* Session only. */ }
    progress();
    celebrate = 1;
    chime(seen.size === stops.length ? [523, 659, 784, 1047, 1319] : [659, 784, 988]);
  }
  const victory = earned && seen.size === stops.length;
  const message = victory ? "All 6 stories discovered! Your bunny earned a floating star." : "Story discovered";
  show(stop.name, `
    <h2>${stop.role}</h2>
    <p class="meta">${stop.dates}<br>${stop.location}</p>
    <p>${stop.story}</p>
    ${earned ? '<p class="earned">' + star + message + '</p>' : ''}
    <div class="actions">
      <button id="back">Journal</button>
      ${inWorld && !reduce.matches ? '<button id="replay">Replay ↻</button>' : ''}
      <button id="continue" class="primary">${inWorld ? "Keep exploring" : playing ? "Walk here" : "All stories"}</button>
    </div>`);
  find("#back").onclick = journal;
  const replay = find("#replay");
  if (replay) replay.onclick = () => {
    panel.close();
    greet(stop);
  };
  find("#continue").onclick = () => {
    if (!playing) return journal();
    panel.close();
    if (!inWorld) visit(stop);
  };
}

function journal() {
  const list = stops.map(stop => `
    <button class="journal-row">
      ${seen.has(stop.model) ? star : star.replace("gold", "gold unseen")}
      <span>${stop.name}<small>${stop.role}</small></span>
    </button>`).join("");
  show("Libang’s journal", `
    ${list}
    <div class="actions">
      <a href="https://www.linkedin.com/in/libang-liang/" target="_blank" rel="noopener">LinkedIn</a>
      ${playing ? '<button class="primary" id="return">Back to island</button>' : ""}
    </div>`);
  document.querySelectorAll(".journal-row").forEach((row, index) => {
    row.onclick = () => read(stops[index]);
  });
  if (playing) find("#return").onclick = () => panel.close();
}

function instructions() {
  show("How to play", `
    <p>Meet all six islanders to collect a star for each chapter of Libang’s career and studies.</p>
    <p>Click or tap the ground to walk. Each islander has a surprise when you approach. Select a name or a character to walk over and read its story.</p>
    <p>Use WASD, the arrow keys or the joystick to move. Jump with Space or the jump button. Press E or tap Talk when you’re close.</p>
    <p>Open the journal to browse every story. Stars are saved in this browser.</p>
    <div class="actions"><button class="primary" id="return">Explore</button></div>`);
  find("#return").onclick = () => panel.close();
}

find("#dismiss").onclick = () => panel.close();
panel.onclick = event => {
  if (event.target !== panel) return;
  const box = panel.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) panel.close();
};
for (const button of document.querySelectorAll("[data-open]")) {
  button.onclick = button.dataset.open === "journal" ? journal : instructions;
}

const obstacles = [...stops];
const edge = 10.55;

function allowed(x, z) {
  return x * x + z * z <= edge * edge &&
    obstacles.every(o => (x - o.x) ** 2 + (z - o.z) ** 2 >= o.r ** 2);
}

// A segment is clear if its closest point to each obstacle is outside it.
function clearPath(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const lengthSq = dx * dx + dz * dz;
  if (!lengthSq) return true;
  return obstacles.every(o => {
    const t = Math.max(0, Math.min(1, ((o.x - a.x) * dx + (o.z - a.z) * dz) / lengthSq));
    return (a.x + t * dx - o.x) ** 2 + (a.z + t * dz - o.z) ** 2 >= o.r ** 2;
  });
}

// Only compute a path when a destination is chosen. A small grid lets the
// character go around a building even when it blocks the direct route.
function plan(start, target) {
  // Meet each character slightly to the side, facing the camera together.
  if (target.model) {
    const offset = target.r + 0.61;
    target = { x: target.x - Math.sign(target.x) * offset * 0.86, z: target.z + offset * 0.51 };
  }
  const step = 0.32;
  const pending = [{ x: start.x, z: start.z, i: 0, j: 0 }];
  const checked = new Set([0]);
  let best = pending[0];
  const distance = node => Math.hypot(node.x - target.x, node.z - target.z);
  for (const current of pending) {
    if (distance(current) < distance(best)) best = current;
    if (distance(best) < step) break;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const i = current.i + dx, j = current.j + dz;
        const key = i * 256 + j;
        if (checked.has(key)) continue;
        const x = start.x + i * step, z = start.z + j * step;
        if (allowed(x, z)) {
          if (!clearPath(current, {x, z})) continue;
          pending.push({ x, z, i, j, parent: current });
        }
        checked.add(key);
      }
    }
  }
  const path = [];
  // Skip grid corners on open ground so the player walks in straight lines.
  for (let node = best; node.parent;) {
    path.push(node);
    let previous = node.parent;
    while (previous.parent && clearPath(node, previous.parent)) previous = previous.parent;
    node = previous;
  }
  return path;
}

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(40, 1, 0.15, 98);
const ray = new T.Raycaster();
const ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
const aim = new T.Vector3(0, 1.16, 0.5);
const framing = new T.Vector3();
let renderer, player, body, feet, shade, foam, reward;
let stride = 0;
let elapsed = 0;
let lastFrame = 0;
let lastView = 0;
let width, height;
let frame;

function visit(stop) {
  stopWalking();
  if (distanceTo(stop) < stop.r + 0.92) {
    if (stop.age >= reactionDuration) greet(stop);
    destination = stop;
    return;
  }
  destination = stop;
  route = plan(player.position, stop);
  chime([520]);
}

function distanceTo(stop) {
  return Math.hypot(player.position.x - stop.x, player.position.z - stop.z);
}

function pick(event) {
  if (!playing || panel.open) return;
  ray.setFromCamera(new T.Vector2(event.clientX / width * 2 - 1, 1 - event.clientY / height * 2), camera);
  const hit = ray.intersectObjects(stops.map(stop => stop.root), true)[0];
  if (hit) return visit(stops.find(stop => stop.root === hit.object.parent));
  const point = ray.ray.intersectPlane(ground, new T.Vector3());
  if (!point) return;
  const stop = stops.find(s => Math.hypot(s.x - point.x, s.z - point.z) < s.r);
  if (stop) return visit(stop);
  stopWalking();
  route = plan(player.position, point);
}

function jump() {
  if (!playing || panel.open || jumpTime) return;
  jumpTime = 0.57;
  chime([349, 494]);
}

function interact() {
  if (nearest) read(nearest, true);
  else toast("Walk closer to an islander");
}

const movementKeys = ["w", "a", "s", "d", "arrowup", "arrowleft", "arrowdown", "arrowright"];
window.addEventListener("keydown", event => {
  if (!playing || panel.open || event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key.toLowerCase();
  if (movementKeys.includes(key)) {
    event.preventDefault();
    if (document.activeElement.tagName === "BUTTON") document.activeElement.blur();
    destination = null;
    route = [];
    keys.add(key);
  } else if (!event.repeat) {
    if (key === "e") interact();
    if (key === "j") journal();
    if (key === " " && document.activeElement.tagName !== "BUTTON") {
      event.preventDefault();
      jump();
    }
  }
});
window.addEventListener("keyup", event => keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", stopWalking);
canvas.addEventListener("click", pick);
talk.onclick = interact;
find("#hop").onpointerdown = jump;
find("#hop").onclick = jump;

function moveStick(event) {
  if (event.pointerId !== stickId) return;
  const rect = stick.getBoundingClientRect();
  analog.set(event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2);
  analog.divideScalar(rect.width * 0.32).clampLength(0, 1);
  stick.firstElementChild.style.transform = `translate(${analog.x * 28}px,${analog.y * 28}px)`;
}
stick.onpointerdown = event => {
  stopWalking();
  stickId = event.pointerId;
  stick.setPointerCapture(stickId);
  moveStick(event);
};
stick.onpointermove = moveStick;
stick.onlostpointercapture = resetStick;

function walk(dt) {
  const pos = player.position;
  const input = analog.clone();
  const held = (letter, arrow) => Number(keys.has(letter) || keys.has(arrow));
  input.x += held("d", "arrowright") - held("a", "arrowleft");
  input.y += held("s", "arrowdown") - held("w", "arrowup");
  let speed = 5.1 * dt;
  if (route.length) {
    const node = route.at(-1);
    input.set(node.x - pos.x, node.z - pos.z);
    if (input.length() <= speed) {
      speed = input.length();
      route.pop();
    }
    input.normalize();
  }
  const walking = input.length() > 0.07;
  if (walking) {
    input.clampLength(0, 1).multiplyScalar(speed);
    const x = pos.x + input.x, z = pos.z + input.y;
    if (allowed(x, z)) pos.set(x, pos.y, z);
    else if (allowed(x, pos.z)) pos.x = x;
    else if (allowed(pos.x, z)) pos.z = z;
    const angle = Math.atan2(input.x, input.y) - player.rotation.y;
    player.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(dt * 15, 1);
    stride += dt * 14;
  }
  jumpTime = Math.max(0, jumpTime - dt);
  pos.y = Math.sin(Math.PI * jumpTime / 0.57) * 1.24;
  feet.forEach((foot, index) => {
    foot.position.y = 0.13 + (walking ? Math.max(0, Math.sin(stride + index * Math.PI)) * 0.21 : 0);
  });
  body.position.y = walking ? Math.abs(Math.sin(stride)) * 0.1 : reduce.matches ? 0 : Math.sin(elapsed * 3) * 0.025;
  shade.position.set(pos.x, 0.02, pos.z);
  shade.scale.setScalar(1 - pos.y * 0.17);
  // Only fire once per approach. A wider exit radius keeps the reaction
  // from restarting when the player hovers on a boundary.
  for (const stop of stops) {
    const gap = distanceTo(stop) - stop.r;
    if (gap > 2.12) stop.armed = true;
    if (gap < 1.42 && stop.armed && !destination) greet(stop);
  }
  const close = stops.find(stop => distanceTo(stop) < stop.r + 1.16);
  if (nearest !== close) {
    nearest = close;
    talk.hidden = !nearest;
    if (nearest) talk.querySelector("span").textContent = "Talk · " + (nearest.short || nearest.name);
  }
  if (destination && !route.length) {
    const arrived = destination;
    player.rotation.y = Math.atan2(arrived.x - pos.x, arrived.z - pos.z);
    if (arrived.armed && distanceTo(arrived) < arrived.r + 1.16) greet(arrived);
    // Give the animation time to land before the story covers the scene.
    // Walking away cancels the pending conversation, and Talk skips the wait.
    if (!reduce.matches && arrived.age < 1.78) return;
    destination = null;
    if (distanceTo(arrived) < arrived.r + 1.16) read(arrived, true);
  }
}

function updateView(dt) {
  const portrait = width / height < 1;
  const follow = portrait ? 0.98 : 0.76;
  const pos = player.position;
  const ease = reduce.matches ? 1 : 1 - Math.exp(-dt * 6);
  aim.x += (pos.x * follow - aim.x) * ease;
  aim.z += (pos.z * follow - 0.56 - aim.z) * ease;
  const featured = nearest && nearest.age < reactionDuration ? nearest : null;
  const intensity = featured && !reduce.matches ? Math.min(1, (reactionDuration - featured.age) / 0.54) : 0;
  focus += (intensity - focus) * ease;
  const distance = (portrait ? 19.5 : 20.1) - focus * (portrait ? 3.6 : 6.45);
  const offset = new T.Vector3();
  if (featured) {
    offset.set((pos.x + featured.x * 2) / 3 - aim.x, 0.57, (pos.z + featured.z * 2) / 3 - aim.z);
  }
  framing.lerp(offset, ease);
  const center = aim.clone().addScaledVector(framing, focus);
  camera.position.set(center.x, center.y + distance * 0.56, center.z + distance * 0.8285);
  camera.lookAt(center);
  camera.updateMatrixWorld();
  const placed = [];
  const hero = new T.Vector3(pos.x, pos.y + 1, pos.z).project(camera);
  const heroX = (hero.x + 1) * width / 2, heroY = (1 - hero.y) * height / 2;
  const unit = height * camera.projectionMatrix.elements[5] / (2 * camera.position.distanceTo(pos));
  const touch = width < 701 || matchMedia("(pointer: coarse)").matches;
  const talkY = height - (height <= 510 ? 44 : touch ? 158 : 112);
  for (const stop of stops) {
    const p = new T.Vector3(stop.x, stop.height, stop.z).project(camera);
    const base = new T.Vector3(stop.x, 0, stop.z + stop.r * 0.87).project(camera);
    const x = (p.x + 1) * width / 2;
    const button = stop.marker;
    const half = stop.halfWidth;
    let left = Math.max(half + 6, Math.min(width - half - 6, x));
    const lowerY = (1 - base.y) * height / 2 + 32;
    const overlapsTips = !touch && height > 510 && Math.abs(left - width / 2) < half + 234 && lowerY > height - 77;
    const overlapsTalk = nearest && Math.abs(left - width / 2) < half + 115 && Math.abs(lowerY - 15 - talkY) < 50;
    const below = stop.front && lowerY < height - 24 && !overlapsTips && !overlapsTalk;
    const y = below ? lowerY : (1 - p.y) * height / 2;
    if (stop.front && !below && !portrait) {
      left = Math.max(half + 6, Math.min(width - half - 6, x - Math.sign(stop.x) * unit * 1.58));
    }
    const topLimit = width < 701 ? 95 : 133;
    const behindHud = y < topLimit && (x < 245 || x > width - 200);
    const collision = placed.some(other => Math.abs(other.x - left) < other.half + half + 5 && Math.abs(other.y - y) < 35);
    const coversPlayer = Math.abs(heroX - left) < half + unit * 0.65 && Math.abs(heroY - y + 15) < 22 + unit;
    const coversTalk = nearest && Math.abs(left - width / 2) < half + 115 && Math.abs(y - 15 - talkY) < 50;
    const inBurst = featured && Math.abs(x - width / 2) < unit * 3.45 + half && Math.abs(y - height / 2) < unit * 3.5;
    button.hidden = inBurst || behindHud || collision || coversPlayer || coversTalk || y < 36 || y > height - 22 || x < -14 || x > width + 14;
    if (button.hidden) continue;
    placed.push({ x: left, y, half });
    button.style.transform = `translate(${Math.round(left)}px,${Math.round(y)}px)`;
    button.classList.toggle("below", below);
    button.classList.toggle("active", nearest === stop || destination === stop);
  }
}

function render(now) {
  frame = requestAnimationFrame(render);
  if (now - lastFrame < 15) return;
  if (panel.open && !celebrate && lastView === width) return;
  const dt = Math.min(0.052, (now - lastFrame) / 1000);
  lastFrame = now;
  lastView = width;
  elapsed += dt;
  if (!panel.open) walk(dt);
  celebrate = Math.max(0, celebrate - dt);
  reward.visible = seen.size === stops.length;
  if (reward.visible) {
    reward.position.y = reduce.matches ? 2.4 : 2.4 + Math.sin(elapsed * 3.5) * 0.1;
    reward.rotation.y = -player.rotation.y + (reduce.matches ? 0 : elapsed * 1.8);
  }
  for (const stop of stops) {
    if (stop.age >= reactionDuration) continue;
    stop.age = reduce.matches ? reactionDuration : Math.min(reactionDuration, stop.age + dt);
    const t = stop.age / reactionDuration;
    stop.animate(t);
    const spring = Math.sin(t * Math.PI * 6) * Math.exp(-5 * t);
    stop.root.scale.set(1 - 0.095 * spring, 1 + 0.18 * spring, 1 - 0.095 * spring);
    stop.root.rotation.z = Math.sin(t * Math.PI * 4) * (1 - t) * 0.075;
  }
  if (!reduce.matches) {
    foam.scale.setScalar(1 + Math.sin(elapsed * 1.8) * 0.011);
    for (const stop of stops) {
      const bounce = stop === nearest && celebrate ? Math.sin(celebrate * Math.PI) * 0.33 : 0;
      stop.root.position.y = bounce + 0.028 * (1 + Math.sin(elapsed * 2.7 + stop.x));
    }
  }
  updateView(dt);
  renderer.render(scene, camera);
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  camera.aspect = width / height;
  camera.fov = Math.max(40, Math.min(56, 54 / camera.aspect));
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(1.65, window.devicePixelRatio, Math.sqrt(3200000 / (width * height))));
  renderer.setSize(width, height, false);
  for (const stop of stops) {
    stop.marker.hidden = false;
    stop.halfWidth = stop.marker.offsetWidth / 2 + 9;
  }
  lastView = 0;
  updateView(1);
}

function start() {
  renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  foam = makeIsland(scene, stops, obstacles);
  ({ player, body, feet, reward } = makePlayer(scene));
  player.position.z = 1.42;
  player.traverse(part => part.castShadow = false);
  shade = shadow(scene, 0, 0, 0.83);
  for (const stop of stops) {
    stop.root = makeStation(scene, stop);
    stop.age = reactionDuration;
    stop.armed = true;
    stop.animate = reactions(scene, stop);
    shadow(scene, stop.x, stop.z, stop.r * 1.3);
    const button = document.createElement("button");
    button.className = "bubble marker";
    button.setAttribute("aria-label", "Visit " + stop.name);
    button.innerHTML = star + (stop.short || stop.name);
    button.onclick = () => {
      button.blur();
      visit(stop);
    };
    find("#markers").append(button);
    stop.marker = button;
  }
  progress();
  resize();
  playing = true;
  window.addEventListener("resize", resize);
  window.addEventListener("pageshow", resize);
  document.fonts.ready.then(resize);
  document.addEventListener("visibilitychange", () => {
    stopWalking();
    cancelAnimationFrame(frame);
    if (!document.hidden) frame = requestAnimationFrame(render);
  });
  render(performance.now() + 16);
}

try {
  start();
} catch (error) {
  console.error(error);
  playing = false;
  find("#controls").hidden = true;
  find("#markers").hidden = true;
  find("#audio").hidden = true;
  find('[data-open="instructions"]').hidden = true;
  journal();
  panel.addEventListener("close", () => {
    loading.hidden = false;
    loading.innerHTML = '<button class="primary">Open journal</button>';
    loading.querySelector("button").onclick = () => { loading.hidden = true; journal(); };
  });
} finally {
  loading.hidden = true;
}
