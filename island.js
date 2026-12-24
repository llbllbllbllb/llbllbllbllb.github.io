import { alpineAssets } from "./alpine.js?v=2";
import { makeGate } from "./summit.js?v=3";
import { makeSnowboard } from "./snowboard.js?v=3";
import { makeChallenge } from "./challenge.js?v=5";
import { makeLens } from "./lens.js?v=4";
import * as T from "./assets/three-r170.js?v=3";
import { makePlayer, reactions } from "./scenery.js?v=9";
import { address, building, landscape, trail, grade, start, end } from "./village.js?v=8";
import { makeCombat } from "./combat.js?v=7";

// Ordered by start date. The Waterloo degree overlaps both 2020 roles.
const stops = [
  {
    name: "University of Waterloo",
    short: "Waterloo",
    role: "Graduate Student",
    dates: "Sep 2019 – Dec 2020",
    location: "Waterloo, ON",
    model: "school",
    story:
      "I earned my Master of Engineering in Electrical and Computer Engineering at the University of Waterloo. My studies included databases, pattern recognition and algorithms.",
  },
  {
    name: "Vision Spatial Technologies",
    short: "Vision Spatial",
    role: "Full Stack Developer",
    dates: "May 2020 – Sep 2020",
    location: "Kitchener, ON",
    model: "camera",
    story: "I built React pages and set up email delivery using Amazon SES, Python and HTML templates.",
  },
  {
    name: "eSSENTIAL Accessibility",
    short: "eSSENTIAL",
    role: "Full Stack Developer",
    dates: "Oct 2020 – Jul 2021",
    location: "Toronto, ON",
    model: "robot",
    story:
      "I built Angular and Node.js features for a web accessibility platform and integrated automated accessibility testing.",
  },
  {
    name: "Amazon",
    role: "Software Development Engineer",
    dates: "Aug 2021 – Aug 2022",
    location: "Vancouver, BC",
    model: "parcel",
    story:
      "I built features for the Tax Testing Platform using Java and AWS. I also cut an internal page’s load time from 15 to 7 seconds.",
  },
  {
    name: "GoDaddy",
    role: "Software Development Engineer III",
    dates: "Aug 2022 – Nov 2024",
    location: "Permanent full-time",
    model: "mailbox",
    story:
      "I built serverless email forwarding and SSL certificate services on AWS and improved CI/CD with self-hosted GitHub Actions runners.",
  },
  {
    name: "Asana",
    role: "Software Developer",
    dates: "Nov 2024 – Present",
    location: "Vancouver, BC · Permanent full-time",
    model: "mushroom",
    story: "I joined Asana in Vancouver in November 2024. I’ve worked on the Domain Deployment team.",
  },
];
stops.forEach(address);
const find = (selector) => document.querySelector(selector);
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
} catch {
  /* The trail also works with session-only progress. */
}

const star = '<svg class="gold" aria-hidden="true"><use href="#star"/></svg>';
const keys = new Set();
const stick = find("#stick");
const analog = new T.Vector2();
let sound = null;
let audible = false;
let route = null;
let destination = null;
let nearest = null, nearestWon = false;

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

find("#audio").onclick = async (event) => {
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
  toastTimer = setTimeout(() => (node.hidden = true), 2400);
}

function resetStick() {
  stickId = null;
  analog.set(0, 0);
  stick.firstElementChild.style.transform = "";
}

function stopWalking() {
  keys.clear();
  route = null;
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
    try {
      localStorage.setItem(savedKey, JSON.stringify([...seen]));
    } catch {
      /* Session only. */
    }
    progress();
    celebrate = 1;
    chime(seen.size === stops.length ? [523, 659, 784, 1047, 1319] : [659, 784, 988]);
  }
  const victory = earned && seen.size === stops.length;
  const message = victory ? "All 6 stories discovered! Your bunny earned a floating star." : "Story discovered";
  show(
    stop.name,
    `
    <h2>${stop.role}</h2>
    <p class="meta">${stop.dates}<br>${stop.location}</p>
    <p>${stop.story}</p>
    ${earned ? '<p class="earned">' + star + message + "</p>" : ""}
    <div class="actions">
      <button id="back">Journal</button>
      ${inWorld && !reduce.matches ? '<button id="replay">Replay ↻</button>' : ""}
      <button id="continue" class="primary">${inWorld ? "Keep exploring" : playing ? "Walk here" : "All stories"}</button>
    </div>`,
  );
  find("#back").onclick = journal;
  const replay = find("#replay");
  if (replay)
    replay.onclick = () => {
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
  const list = stops
    .map(
      (stop) => `
    <button class="journal-row">
      ${seen.has(stop.model) ? star : star.replace("gold", "gold unseen")}
      <span>${stop.name}<small>${stop.role}</small></span>
    </button>`,
    )
    .join("");
  show(
    "Libang’s journal",
    `
    ${list}
    <div class="actions">
      <a href="https://www.linkedin.com/in/libang-liang/" target="_blank" rel="noopener">LinkedIn</a>
      ${playing ? '<button class="primary" id="return">Back to trail</button>' : ""}
    </div>`,
  );
  document.querySelectorAll(".journal-row").forEach((row, index) => {
    row.onclick = () => read(stops[index]);
  });
  if (playing) find("#return").onclick = () => panel.close();
}

let shakeEnabled = true;
try { shakeEnabled = localStorage.getItem("story-trail.shake") !== "off"; } catch { /* Session only. */ }

function instructions() {
  show(
    "How to play",
    `
    <p>Follow the road from Waterloo to Asana. Visit all six buildings to collect a star for each chapter.</p>
    <p>Select a building or date to walk to its entrance. Click or tap the road to move along the hill.</p>
    <p>Use WASD, the arrow keys or the joystick to move. Jump with Space or the jump button. Press E or tap Read when you’re close.</p>
    <p>Each building has its own monster. Press F or tap Spin to hit nearby monsters. Press G or tap Nova to push back a crowd. Nova recharges in ${quest.won ? 3 : 5} seconds.</p>
    <p>Dodge the marked areas or jump as the attack lands. If you run out of health, you’ll return here with full health and all your stars.</p>
    <p>Open the trophy to see all six monsters. Defeat each kind once to earn a crown and upgrade Nova. Walk through the gate past Asana to snowboard.</p>
    <p>Press C or use the view button to switch between the trail and the map. Open the journal to browse every story. Stars are saved in this browser.</p>
    <label class="shake"><input id="shake" type="checkbox" ${shakeEnabled && !reduce.matches ? "checked" : ""} ${reduce.matches ? "disabled" : ""}>
      Camera shake${reduce.matches ? " (reduced motion)" : ""}</label>
    <div class="actions"><button class="primary" id="return">Explore</button></div>`,
  );
  find("#shake").onchange = (event) => {
    shakeEnabled = event.target.checked;
    try { localStorage.setItem("story-trail.shake", shakeEnabled ? "on" : "off"); } catch { /* Session only. */ }
  };
  find("#return").onclick = () => panel.close();
}

find("#dismiss").onclick = () => panel.close();
panel.onclick = (event) => {
  if (event.target !== panel) return;
  const box = panel.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)
    panel.close();
};
for (const button of document.querySelectorAll("[data-open]")) {
  button.onclick = button.dataset.open === "journal" ? journal : instructions;
}

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(44, 1, 0.17, 225);
const ray = new T.Raycaster();
const viewButton = find("#view");
let player, pose, ride, reward, gate, snow, land, lens, renderer, combat, quest, wearCrown;
let stride = 0,
  elapsed = 0,
  lastFrame = 0,
  width,
  height,
  frame;
let u = -6,
  lane = 0,
  overview = false,
  zoom = 0;
const aim = new T.Vector3(0, 0, -3);
const look = new T.Vector2();
function cameraMode(map) {
  if (map) stopWalking();
  overview = map;
  const label = map ? "Trail view" : "Route map";
  viewButton.setAttribute("aria-label", label);
  viewButton.title = label + " (C)";
  viewButton.querySelector("use").setAttribute("href", map ? "#portrait" : "#overview");
}
viewButton.onclick = () => cameraMode(!overview);
function visit(stop) {
  stopWalking();
  cameraMode(false);
  destination = stop;
  route = { u: stop.u, lane: stop.side * 0.69 };
  if (Math.abs(stop.u - u) < 2.2) greet(stop);
  chime([520]);
}
function walkToGate() {
  if (!quest.won) return find("#challenge").click();
  if (combat.down) return;
  stopWalking();
  cameraMode(false);
  route = { u: end, lane: 0, viaBend: u < end - 5 };
}

function returnToTrail() {
  stopWalking();
  scene.add(player);
  u = end - 2.45;
  lane = -0.6;
  player.position.set(trail(u) + lane, grade(u), -u);
  player.rotation.set(0, -0.28, 0);
  jumpTime = 0;
  lastShadowU = undefined;
  resize();
}

function pick(event) {
  if (!playing || panel.open || snow?.active) return;
  ray.setFromCamera(new T.Vector2((event.clientX / width) * 2 - 1, 1 - (event.clientY / height) * 2), camera);
  const hit = ray
    .intersectObjects([...stops.map((s) => s.root), land.ground, player, gate.root], true)
    .find((h) => h.object.visible);
  if (!hit) return;
  let root = hit.object;
  while (root.parent !== scene) root = root.parent;
  if (root === gate.root) return walkToGate();
  if (root === player) return jump();
  if (root !== land.ground) return visit(stops.find((s) => s.root === root));
  const goal = T.MathUtils.clamp(-hit.point.z, start, quest.won ? end : end - 0.93);
  stopWalking();
  cameraMode(false);
  route = { u: goal, lane: T.MathUtils.clamp(T.MathUtils.clamp(hit.point.x, -3.89, 3.89) - trail(goal), -2, 2) };
}
canvas.addEventListener("click", pick);
function jump() {
  if (snow?.active) return snow.jump();
  if (!playing || panel.open || combat.down || jumpTime) return;
  jumpTime = 0.57;
  chime([349, 494]);
}

function attack(skill) {
  if (playing && !panel.open && !overview && !snow?.active) combat[skill]();
}

function interact() {
  if (nearest === gate) walkToGate();
  else if (nearest) read(nearest, true);
  else toast("Walk closer to a building");
}

const movementKeys = ["w", "a", "s", "d", "arrowup", "arrowleft", "arrowdown", "arrowright"];
window.addEventListener("keydown", (event) => {
  if (!playing || panel.open || event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key.toLowerCase();
  if (snow?.active && !movementKeys.includes(key)) {
    if (!event.repeat && (key === "escape" || key === "p")) {
      event.preventDefault();
      snow.pause();
    }
    if (key === " ") {
      event.preventDefault();
      if (!event.repeat) snow.jump();
    }
    return;
  }
  if (movementKeys.includes(key)) {
    event.preventDefault();
    if (document.activeElement.tagName === "BUTTON") document.activeElement.blur();
    destination = null;
    route = null;
    keys.add(key);
  } else if (!event.repeat) {
    if (key === "e" && !overview) interact();
    if (key === "f") attack("attack");
    if (key === "g") attack("nova");
    if (key === "j") journal();
    if (key === "c") cameraMode(!overview);
    if (key === " " && document.activeElement.tagName !== "BUTTON") {
      event.preventDefault();
      jump();
    }
  }
});
window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
function loseFocus() {
  stopWalking();
  snow?.pause();
}
window.addEventListener("blur", loseFocus);
talk.onclick = interact;
find("#hop").onpointerdown = jump;
find("#hop").onclick = jump;
for (const [selector, skill] of [["#spin", "attack"], ["#nova", "nova"]]) {
  const button = find(selector);
  button.onpointerdown = (event) => {
    if (event.button === 0) attack(skill);
  };
  button.onclick = (event) => {
    if (!event.detail) attack(skill);
    else button.blur();
  };
}

function moveStick(event) {
  if (event.pointerId !== stickId) return;
  const rect = stick.getBoundingClientRect();
  analog.set(event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2);
  analog.divideScalar(rect.width * 0.32).clampLength(0, 1);
  stick.firstElementChild.style.transform = `translate(${analog.x * 28}px,${analog.y * 28}px)`;
}
stick.onpointerdown = (event) => {
  stopWalking();
  stickId = event.pointerId;
  stick.setPointerCapture(stickId);
  moveStick(event);
};
stick.onpointermove = moveStick;
stick.onlostpointercapture = resetStick;

function walk(dt) {
  if (combat.down) {
    if (!overview) combat.update(dt, reduce.matches);
    pose(dt, elapsed, stride, false, 0, look, reduce.matches, combat);
    return;
  }
  const pos = player.position;
  const held = (key, arrow) => Number(keys.has(key) || keys.has(arrow));
  let turn = analog.x + held("d", "arrowright") - held("a", "arrowleft");
  let climb = -analog.y + held("w", "arrowup") - held("s", "arrowdown");
  const delta = 5.8 * dt,
    prev = u;
  if (route) {
    // On the guided walk, take the inside of the last bend to clear the balcony.
    const bend = route.viaBend && u > end - 10 && u < end - 3.5;
    const du = (bend ? end - 3.5 : route.u) - u,
      dl = (bend ? -1.25 : route.lane) - lane;
    const scale = Math.min(1, delta / Math.max(0.00001, Math.hypot(du, dl)));
    u += du * scale;
    lane += dl * scale;
    if (scale === 1 && !bend) route = null;
  } else {
    if ((turn || climb) && overview) cameraMode(false);
    u = T.MathUtils.clamp(u + climb * delta, start, end);
    lane = T.MathUtils.clamp(lane + turn * delta, -2.04, 2.04);
  }
  // Funnel the last bend between the posts. Keep the solid doors impassable.
  if (!gate.open) u = Math.min(u, end - 0.93);
  const clearance = 2.04 - 1.04 * T.MathUtils.smoothstep(u, end - 2.7, end - 0.9);
  lane = T.MathUtils.clamp(lane, -clearance, clearance);
  // Stay clear of the near corner of each facade on the inside of a bend.
  lane = T.MathUtils.clamp(lane, -3.89 - trail(u), 3.89 - trail(u));
  const x = trail(u) + lane;
  const walking = Math.abs(u - prev) + Math.abs(x - pos.x) > 0.0001;
  if (walking) {
    const angle = Math.atan2(x - pos.x, prev - u) - player.rotation.y;
    player.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 13);
    stride += dt * 13.5;
  }
  jumpTime = Math.max(0, jumpTime - dt);
  const hop = Math.sin((pi * jumpTime) / 0.57) * 1.2;
  pos.set(x, grade(u) + hop, -u);
  if (!overview) combat.update(dt, reduce.matches);
  pose(dt, elapsed, stride, walking, jumpTime / 0.57, look, reduce.matches, combat);
  land.update(pos, hop, reduce.matches ? 0 : elapsed);
  if (combat.down) {
    stopWalking();
    jumpTime = 0;
    return;
  }
  for (const s of stops) {
    const gap = Math.abs(u - s.u);
    if (gap > 4.3) s.armed = true;
    if (gap < 1.77 && s.armed && (!destination || destination === s)) greet(s);
  }
  const close = u > end - 2.85 ? gate : stops.find((s) => Math.abs(u - s.u) < 2.5);
  if (nearest !== close || (close === gate && nearestWon !== quest.won)) {
    nearest = close;
    talk.hidden = !close;
    if (close === gate) {
      nearestWon = quest.won;
      talk.querySelector("span").textContent = quest.won ? "Snowboard" : "Crown required";
    } else if (close) talk.querySelector("span").textContent = "Read · " + (close.short || close.name);
  }
  if (destination && !route) {
    const stop = destination;
    const target = stop.side * 2.067 - player.rotation.y;
    player.rotation.y += Math.atan2(Math.sin(target), Math.cos(target)) * Math.min(1, dt * 10);
    if (!reduce.matches && stop.age < 1.78) return;
    destination = null;
    read(stop, true);
  }
}
const pi = Math.PI;
let distance = 20,
  lastShadowU;
function updateView(dt) {
  const portrait = width / height < 1;
  const ease = reduce.matches ? 1 : 1 - Math.exp(-dt * 6);
  zoom += (Number(overview) - zoom) * ease;
  const pos = player.position;
  const side = Math.cos((pi * Math.max(0, u)) / 12);
  const entryView = portrait ? 1 - T.MathUtils.smoothstep(u, -6, 0) : 0;
  const summit = T.MathUtils.smoothstep(u, end - 7, end - 1);
  const center = new T.Vector3(
    pos.x * (portrait ? 0.61 : 0.44) - side * (portrait ? 3.68 - 2.53 * entryView : 1.03),
    grade(u) + (portrait ? 2.82 + 1.58 * entryView : 3.38),
    -u - (portrait ? 4.13 + 1.89 * entryView : 3.9),
  );
  center.x = T.MathUtils.lerp(center.x, 0.45, summit);
  // Bring the open doorway into focus on the final stretch, especially on phones.
  const approach = quest.won && !reduce.matches ? T.MathUtils.smoothstep(u, end - 8, end - 1) : 0;
  center.y = T.MathUtils.lerp(center.y, grade(end) + 2.45, approach);
  center.z = T.MathUtils.lerp(center.z, -u - 1.4, approach);
  center.lerp(new T.Vector3(0, 8, -29), zoom);
  aim.lerp(center, ease);
  const mapDist = 46 / Math.tan((camera.fov * pi) / 360);
  const trailDist = portrait ? Math.min(40.5, Math.max(34.7, (16.35 + 1.93 * entryView) / camera.aspect)) : 20.45;
  const gateDist = portrait ? Math.max(15, 6.7 / camera.aspect) : 12.4;
  distance = T.MathUtils.lerp(T.MathUtils.lerp(trailDist, gateDist, approach), mapDist, zoom);
  const angle = T.MathUtils.lerp(portrait ? 0.371 + 0.045 * entryView : 0.262, 1.047, zoom);
  // Look past the Asana balcony as the path bends around it.
  const yaw = -0.11 * approach * (1 - zoom);
  const depth = distance * Math.cos(angle);
  camera.position.set(aim.x + depth * Math.sin(yaw), aim.y + distance * Math.sin(angle), aim.z + depth * Math.cos(yaw));
  camera.lookAt(aim);
  if (shakeEnabled && !reduce.matches && !overview && zoom < 0.05 && !panel.open) combat.shakeView(camera, distance);
  camera.updateMatrixWorld();
  scene.fog.near = distance + 14 - zoom * 7;
  scene.fog.far = distance + 48 - zoom * 21;
  land.backdrop(zoom);

  const placed = [];
  if (zoom < 0.55) combat.project(camera, width, height, placed);
  // Keep dates off the player's ears and feet as the camera turns.
  const head = new T.Vector3(pos.x, pos.y + 2.28, pos.z).project(camera);
  const feet = pos.clone().project(camera);
  const px = (head.x + 1) * width * 0.5,
    top = (1 - head.y) * height * 0.5,
    bottom = (1 - feet.y) * height * 0.5;
  const radius = (bottom - top) * 0.375 + 6;
  document.body.classList.toggle("map", zoom > 0.55);
  for (const s of stops) {
    const loc = new T.Vector3(s.x, s.y + 0.48, s.z + 4.317).project(camera);
    // Keep the campus noticeboard clear and anchor the date next to the steps.
    const campus = s.model === "school" ? 1 - zoom : 0;
    const x = (loc.x + 1) * width * 0.5 + campus * (portrait ? 20 : 84);
    const schoolOffset = campus * (portrait ? 0.052 : 0.047) * height;
    const clearance = s.model === "mailbox" || s.model === "parcel" ? 44 : s.model === "robot" ? 23 : 0;
    const y = (1 - loc.y) * height * 0.5 + 31 + schoolOffset + clearance * (1 - zoom) * Math.min(1, height / 750);
    const button = s.marker;
    const half = s.halfWidth + (seen.has(s.model) ? 9 : 0);
    let left = T.MathUtils.clamp(x + zoom * s.side * (portrait ? 34 : 101), half + 6, width - half - 6);
    if (zoom < 0.45 && y > top && y - 36 < bottom && Math.abs(px - left) < radius + half) {
      const free = px + Math.sign(left - px || s.side) * (radius + half);
      left = T.MathUtils.clamp(free, half + 6, width - half - 6);
      if (Math.abs(px - left) < radius + half - 1) {
        button.hidden = true;
        continue;
      }
    }
    const clipped = x < -100 || x > width + 100 || y < 70 || y > height - 39 || loc.z > 1 || loc.z < 0;
    const overlaps = placed.some((e) => Math.abs(e.x - left) < e.half + half && Math.abs(e.y - y) < 37);
    const hud = zoom < 0.6 && y < 143 && (left - half < 322 || left + half > width - 256);
    const touch = width < 701 || matchMedia("(pointer: coarse)").matches;
    const controls = zoom < 0.6 && y > height - (touch ? 137 : 91) && (touch || Math.abs(left - width / 2) < half + 334);
    const sharedAction = nearest === s && zoom < 0.4 && y > height - (touch ? 221 : 154);
    button.hidden = sharedAction || clipped || overlaps || hud || controls || (zoom < 0.5 && s.u - u > 26);
    if (button.hidden) continue;
    placed.push({ x: left, y, half });
    button.style.transform = "translate(" + Math.round(left) + "px," + Math.round(y) + "px)";
    button.classList.toggle("active", destination === s);
  }
}
function render(now) {
  frame = requestAnimationFrame(render);
  if (snow?.active) {
    if (now - lastFrame < 15) return;
    const dt = Math.min(0.065, (now - lastFrame) / 1000);
    lastFrame = now;
    snow.frame(dt);
    return;
  }
  const idle =
    !route &&
    !destination &&
    !keys.size &&
    !analog.lengthSq() &&
    !jumpTime &&
    (overview || !combat.active) &&
    !celebrate &&
    Math.abs(zoom - Number(overview)) < 0.001 &&
    stops.every((s) => s.age >= reactionDuration);
  if (now - lastFrame < (idle ? 31 : 15)) return;
  if (panel.open && !celebrate && lastFrame) return;
  const dt = Math.min(0.052, (now - lastFrame) / 1000);
  lastFrame = now;
  elapsed += dt;
  if (!panel.open) walk(dt);
  if (!panel.open && !overview) quest.update(dt);
  if (quest.won && (u > 45 || route?.u === end)) alpineAssets();
  gate.update(quest.won, u, dt, elapsed, reduce.matches);
  if (u >= end - 0.05 && quest.won && !quest.celebrating && gate.open && !panel.open && !overview && !combat.down) {
    stopWalking();
    find("#toast").hidden = true;
    snow ??= makeSnowboard({ player, ride, reward, camera, renderer, lens, keys, analog, reduce, show, returnToTrail });
    snow.start();
    return;
  }
  celebrate = Math.max(0, celebrate - dt);
  reward.visible = seen.size === stops.length;
  if (reward.visible) {
    reward.position.y = (quest.won ? 3.38 : 3.15) + (reduce.matches ? 0 : 0.1 * Math.sin(elapsed * 3.5));
    reward.rotation.y = -player.rotation.y + (reduce.matches ? 0 : elapsed * 1.8);
  }
  for (const s of stops) {
    if (!overview && !panel.open && s.u - u > -13 && s.u - u < 32) s.ambience(elapsed, reduce.matches);
    if (s.age >= reactionDuration) continue;
    s.age = reduce.matches ? reactionDuration : Math.min(reactionDuration, s.age + dt);
    s.animate(s.age / reactionDuration);
  }
  updateView(dt);
  // Refresh shadows while the bunny moves. Reuse them between idle poses.
  renderer.shadowMap.needsUpdate =
    (!panel.open && (jumpTime > 0 || combat.spin > 0 || !!route || keys.size || analog.lengthSq() > 0)) ||
    Math.floor(elapsed * 8) !== Math.floor((elapsed - dt) * 8) ||
    lastShadowU !== u;
  lastShadowU = u;
  lens.render(scene, distance, zoom);
}
function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  camera.aspect = width / height;
  camera.fov = T.MathUtils.clamp(60 / camera.aspect, 43, 57);
  camera.updateProjectionMatrix();
  const budget = matchMedia("(pointer: coarse)").matches ? 1250000 : 2400000;
  renderer.setPixelRatio(Math.min(1.8, window.devicePixelRatio, Math.sqrt(budget / (width * height))));
  renderer.setSize(width, height, false);
  lens.resize();
  for (const s of stops) {
    s.marker.hidden = false;
    s.halfWidth = s.marker.offsetWidth / 2 + 5 - (seen.has(s.model) ? 9 : 0);
  }
  lastFrame = 0;
  if (!snow?.active) updateView(1);
}
function init() {
  renderer = new T.WebGLRenderer({ canvas, alpha: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = 1; // PCFShadowMap with adjustable penumbra
  lens = makeLens(renderer, camera);
  land = landscape(scene);
  gate = makeGate(scene);
  ({ player, pose, ride, reward, wearCrown } = makePlayer(scene));
  player.position.set(trail(u), 0, -u);
  player.scale.setScalar(0.83);
  player.rotation.y = -0.28;
  quest = makeChallenge(stops, renderer, wearCrown, show, visit, toast, chime, walkToGate);
  combat = makeCombat(scene, stops, player, chime, quest);
  for (const s of stops) {
    s.root = building(scene, s);
    s.age = reactionDuration;
    s.armed = true;
    s.animate = reactions(scene, s);
    const button = document.createElement("button");
    button.className = "bubble marker below";
    button.setAttribute("aria-label", "Visit " + s.name);
    button.innerHTML = star + "<b>" + s.dates.slice(0, 8) + "</b>" + (s.short || s.name);
    button.onclick = () => {
      button.blur();
      visit(s);
    };
    find("#markers").append(button);
    s.marker = button;
  }
  progress();
  resize();
  playing = true;
  window.addEventListener("resize", resize);
  window.addEventListener("pageshow", resize);
  document.fonts.ready.then(resize);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) loseFocus();
    cancelAnimationFrame(frame);
    if (!document.hidden) frame = requestAnimationFrame(render);
  });
  render(performance.now() + 16);
}
try {
  init();
} catch (error) {
  console.error(error);
  playing = false;
  find("#controls").hidden = true;
  find("#markers").hidden = true;
  find("#health").hidden = true;
  viewButton.hidden = true;
  find("#audio").hidden = true;
  find('[data-open="instructions"]').hidden = true;
  journal();
  panel.addEventListener("close", () => {
    loading.hidden = false;
    loading.innerHTML = '<button class="primary">Open journal</button>';
    loading.querySelector("button").onclick = () => {
      loading.hidden = true;
      journal();
    };
  });
} finally {
  loading.hidden = true;
}
