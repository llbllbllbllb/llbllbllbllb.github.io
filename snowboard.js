import { drift, loadingAlpine } from "./alpine.js?v=2";
import { makeCarve } from "./carve.js?v=1";
import { makeTracks } from "./tracks.js?v=2";
import * as T from "./assets/three-r170.js?v=3";
import { group, block, ball, batch } from "./scenery.js?v=9";
import { mountain, center, finish, grade, pitch } from "./powder.js?v=3";

const bestKey = "story-trail.crown-run.1";
const { clamp, smoothstep } = T.MathUtils;
const find = selector => document.querySelector(selector);

function board(parent) {
  const deck = group(parent);
  for (const [color, y] of [[0x28264a, 0.08], [0xff404c, 0.16]]) {
    block(deck, color, 0, y, 0, 2.15, 0.103, 0.84);
    for (const s of [-1, 1]) {
      const tip = group(deck, s * 1.05, y, 0);
      tip.rotation.z = s * 0.31;
      ball(tip, color, 0.05 * s, 0, 0, 0.44, 0.063, 0.42);
    }
  }
  for (const s of [-1, 1]) {
    block(deck, 0x263658, 0.28 * s, 0.26, 0.08, 0.49, 0.14, 0.69);
    for (let j = 0; j < 2; j++)
      block(deck, j ? 0xffca36 : 0xffffff, s * (0.71 + j * 0.18), 0.22, 0, 0.12, 0.02, 0.82);
  }
  batch(deck);
}

// The rider changes scenes, keeping the crown and the original plush model.
export function makeSnowboard({ player, ride, reward, camera, renderer, lens, keys, analog, reduce, show, returnToTrail }) {
  const { scene, items, sun, lifts, snowpack } = mountain();
  const slope = group(scene), rig = group(slope);
  slope.rotation.x = pitch;
  board(rig);
  const carve = makeCarve(center, pitch);
  const tracks = makeTracks(scene, grade);
  const panel = find("#panel"), hud = find("#snow"), message = find("#race-message");
  const life = find("#hearts"), points = find("#points"), progress = find("#snow progress"), metres = find("#metres");
  const mobile = matchMedia("(pointer: coarse), (max-width: 700px)");
  const canvas = find("#scene"), originalLabel = canvas.getAttribute("aria-label");
  let wait, flightDuration, active = false, ended = false, d, lane, time, height, velocity, trick, hp, score, stars, guard, note, best = 0;
  try { best = Number(localStorage.getItem(bestKey)) || 0; } catch { /* Session only. */ }

  function lives() {
    life.setAttribute("aria-label", hp === 1 ? "1 life" : hp + " lives");
    life.innerHTML = Array.from({ length: 3 }, (_, i) =>
      '<svg viewBox="0 0 24 24" aria-hidden="true" class="' + (i < hp ? "" : "lost") +
      '"><path d="M12 21C-8 8 6-2 12 6c6-8 20 2 0 15Z"/></svg>').join("");
  }

  function say(text, seconds) {
    note = seconds;
    message.hidden = false;
    if (message.textContent !== text) message.textContent = text;
  }

  function start() {
    active = true;
    ended = false;
    carve.reset();
    tracks.clear();
    snowpack.clear();
    d = lane = height = velocity = guard = trick = score = stars = note = 0;
    wait = 0;
    time = -3;
    hp = 3;
    for (const item of items) {
      item.used = false;
      if (item.mesh) item.mesh.visible = true;
    }
    lives();
    document.body.classList.add("riding");
    hud.hidden = false;
    reward.visible = false;
    canvas.setAttribute("aria-label", "Snowboard downhill. Steer left or right, jump over rocks and collect stars.");
    rig.add(player);
    player.rotation.set(0, 0, 0);
    player.position.set(0, 0.32, -0.04);
    frame(0);
  }

  function leave() {
    active = false;
    panel.close();
    hud.hidden = true;
    document.body.classList.remove("riding");
    canvas.setAttribute("aria-label", originalLabel);
    returnToTrail();
  }

  function menu(title, detail) {
    show(title, detail + '<div class="actions"><button id="leave">Back to trail</button>' +
      '<button class="primary" id="resume">' + (ended ? "Ride again" : "Resume") + "</button></div>");
    find("#leave").onclick = leave;
    find("#resume").onclick = () => {
      panel.close();
      if (ended) start();
    };
  }

  function pause() {
    if (!active || ended || panel.open) return;
    menu("Crown Run paused", "<p>" + (mobile.matches ? "Steer with the joystick and tap the arrow to jump." :
      "Steer with A and D or the arrow keys. Press Space to jump.") +
      " Jump over rocks and steer around trees. Ride the blue ramps for a spin bonus.</p>" +
      "<p>Each star earns 10 points. Finish with lives left for 50 points per heart.</p>");
  }

  function result() {
    ended = true;
    score += hp * 50;
    const record = score > best;
    if (record) {
      best = score;
      try { localStorage.setItem(bestKey, String(best)); } catch { /* Session only. */ }
    }
    message.hidden = true;
    menu(hp ? "Finish line!" : "Wipeout!", '<div class="prize"><svg class="gold"><use href="#star"/></svg>' +
      score + " points · " + (record ? "New best!" : "Best " + best) + "</div><p>" +
      Math.floor(d) + " m ridden · " + stars + " stars collected</p>" +
      (hp ? "<p>Finish bonus +" + hp * 50 + "</p>" : "<p>Jump over rocks and steer around trees.</p>"));
  }
  panel.addEventListener("close", () => { if (active && ended && !panel.open) leave(); });
  find("#pause").onclick = pause;

  function jump() {
    if (active && !panel.open && time >= 0 && height === 0) velocity = 8.8;
  }

  // Small substeps keep the contact test consistent across display refresh rates.
  function advance(dt) {
    const axis = Number(keys.has("arrowright") || keys.has("d")) - Number(keys.has("arrowleft") || keys.has("a"));
    const next = Math.min(finish, d + dt * (13 + 7 * d / finish));
    lane = carve.advance(dt, clamp(axis + analog.x, -1, 1), d, next, lane, height > 0 || velocity > 0);
    d = next;
    guard = Math.max(0, guard - dt);
    if (height || velocity) {
      height = Math.max(0, height + velocity * dt - 10 * dt * dt);
      velocity -= 20 * dt;
      if (trick) trick += dt;
      if (!height) {
        carve.land();
        velocity = 0;
        if (trick) {
          trick = 0;
          score += 30;
          say("360°  +30", 0.78);
        }
      }
    }
    for (const item of items) {
      if (item.used || Math.abs(item.d - d) > 1.4) continue;
      const dx = Math.abs(item.lane - lane);
      if (item.type === "star") {
        if (dx > 1.34 || Math.abs(item.mesh.position.y - grade(item.d) - height - 1.13) > 1.6) continue;
        item.mesh.visible = false;
        stars++;
        score += 10;
      } else if (item.type === "ramp") {
        if (dx > 1.76 || height || d < item.d - 1.28) continue;
        height = 0.67;
        // Shorten the flight at higher speeds to leave room for the next
        // edge change. The board follows a parabola until it meets the piste.
        velocity = 10.4 - 2.25 * d / finish;
        flightDuration = (velocity + Math.sqrt(velocity ** 2 + 40 * height)) / 20;
        trick = 0.001;
      } else {
        if (guard || dx > 1.33 || Math.abs(item.d - d) > 0.91) continue;
        if (item.type === "rock" && height > 0.98) continue;
        guard = 1.45;
        hp--;
        lives();
        say(item.type === "rock" ? "Jump the rocks!" : "Dodge the trees!", 1);
      }
      item.used = true;
    }
    if (!hp || d === finish) result();
  }

  function draw() {
    const x = center(d) + lane, y = grade(d);
    const still = reduce.matches;
    const air = Math.min(1, height / 2);
    const edge = carve.roll;
    const contact = 1 - smoothstep(height, 0, 0.4);
    const pressure = carve.compression;
    const float = drift(lane, d) * contact;
    const liftEdge = 0.42 * Math.abs(Math.sin(edge)) - 0.029 * Math.cos(edge);
    slope.position.set(x, y + height + float, -d);
    const spin = trick && !still ? Math.PI * 2 * smoothstep(trick, 0, flightDuration) : 0;
    // Y steers the nose. X rotates about the long axis after yaw.
    const nose = contact * (0.07 + 0.026 * Math.abs(edge) - 0.035 * pressure);
    rig.rotation.set(edge, -Math.PI / 2 - carve.heading + spin, air * 0.14 - nose, "YXZ");
    rig.position.y = liftEdge - contact * (0.085 + 0.05 * Math.abs(edge) + 0.095 * pressure);
    ride(edge, carve.lead, air, carve.compression, still ? 0 : time);
    snowpack.press(lane, d, edge, pressure, height > 0);
    tracks.update(x, d, float, carve.heading, edge, time, height, pressure, still);
    for (const item of items) {
      if (!item.mesh) continue;
      item.mesh.visible = !item.used && item.d > d - 3 && item.d < d + 72;
      if (item.mesh.visible) item.mesh.rotation.y = still ? 0 : Math.sin(time * 3 + item.d * 0.1) * 0.68;
    }
    for (const { car, crossing } of lifts) {
      const offset = still ? 0 : 19 * Math.sin((time - 1.5) * 0.31 + (crossing - 55) * 0.085);
      car.position.x = center(crossing) + offset;
      car.position.y = grade(crossing) + 12 + offset * 0.13;
    }
    const portrait = camera.aspect < 1;

    const behind = portrait ? 11.1 : 9.25;
    const lift = portrait ? 7.5 : 5.97;
    const pan = center(d + 14) - center(d);
    camera.fov = portrait ? 65 : 53;
    camera.updateProjectionMatrix();
    camera.position.set(x - 0.12 * lane, y + lift + (still ? 0 : height * 0.2), -d + behind);
    camera.lookAt(x - 0.32 * lane + pan * 0.5, y + lift - (behind + 6) * 0.392, -d - 6);
    const sky = scene.background;
    const vertical = portrait ? 2.05 : 1.81;
    const span = Math.min(1, vertical * camera.aspect / 3);
    sky.repeat.set(span, vertical);
    sky.offset.set((1 - span) * 0.655 + (pan - 0.4 * lane) * 0.006, 1 - vertical);
    sun.position.set(x + 25, y + 18, -d - 24);
    sun.target.position.set(x, y, -d - 11);
    renderer.shadowMap.needsUpdate = true;
    lens.render(scene, Math.hypot(behind, lift - 1), 0.94);
  }

  function frame(dt) {
    if (panel.open || ended) return;
    if (time === -3 && loadingAlpine() && wait < 6) {
      wait += dt;
      say("Loading the mountain…", 0.1);
      draw();
      return;
    }
    time += dt;
    note = Math.max(0, note - dt);
    if (time < 0) {
      const hint = mobile.matches ? "Joystick to steer · ↑ to jump" : "Steer to collect stars";
      say(Math.ceil(-time) + " · " + hint, 0.1);
    } else {
      if (!note) message.hidden = true;
      for (let left = dt; left > 0 && !ended; left -= 1 / 90) advance(Math.min(left, 1 / 90));
    }
    progress.value = d / finish;
    const label = Math.floor(d) + " / " + finish + " m";
    if (metres.textContent !== label) metres.textContent = label;
    if (points.textContent !== String(score)) points.textContent = score;
    draw();
  }

  return { start, jump, frame, pause, get active() { return active; } };
}
