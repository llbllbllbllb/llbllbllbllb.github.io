import * as T from "./assets/three-r170.js?v=3";
import { makeCritter, makeSpin, makeNova } from "./scenery.js?v=5";
import { grade, trail, start, end } from "./village.js?v=6";

const { clamp, smoothstep } = T.MathUtils;
const spinDuration = 0.48, novaCooldown = 5, maxHP = 8;
const kinds = {
  school:   { name: "Night Owl",    hp: 4, speed: 2.75, height: 1.62 },
  camera:   { name: "Lens Bat",     hp: 3, speed: 3.65, height: 1.62, flies: true },
  robot:    { name: "Access Bot",   hp: 6, speed: 2.15, height: 1.88 },
  parcel:   { name: "Box Hopper",   hp: 5, speed: 2.55, height: 1.67 },
  mailbox:  { name: "Wing Mail",    hp: 3, speed: 3.85, height: 1.62, flies: true },
  mushroom: { name: "Task Sprout",  hp: 4, speed: 3.18, height: 1.96 },
};

// Slots approach from different sides of the bunny and reuse their models,
// particles and HUD nodes across encounters.
const flanks = [[-1.8, 0.94], [1.8, 0.94], [-1.34, -1.93], [1.34, -1.93]];
function ground(point) {
  const u = clamp(-point.z, start, end);
  const x = trail(u);
  point.set(clamp(clamp(point.x, x - 2.84, x + 2.84), -3.89, 3.89), grade(u), -u);
  return point;
}

function enter(m, phase) {
  m.phase = phase;
  m.age = 0;
}

function retire(m) {
  m.root.visible = false;
  m.bar.hidden = true;
  m.rest = 0;
  enter(m, "waiting");
}

function makeSlot(scene, flank, burst) {
  const root = new T.Group();
  scene.add(root, burst);
  const bar = document.createElement("div");
  bar.className = "enemy-hp";
  bar.innerHTML = "<i></i><b>!</b>";
  bar.setAttribute("role", "meter");
  bar.setAttribute("aria-valuemin", "0");
  document.querySelector("#health").append(bar);
  const m = {
    root, burst, bar, flank, pos: root.position, models: new Map(),
    from: new T.Vector3(), to: new T.Vector3(), sparks: 0,
  };
  retire(m);
  return m;
}

function setHealth(m, value) {
  m.hp = Math.max(0, value);
  m.bar.setAttribute("aria-valuenow", m.hp);
  m.bar.firstElementChild.style.transform = "scaleX(" + m.hp / m.kind.hp + ")";
}

function flash(m, dt, still) {
  m.sparks = Math.max(0, m.sparks - dt);
  m.burst.visible = m.sparks > 0 && !still;
  if (!m.burst.visible) return;
  const t = 1 - m.sparks / 0.46;
  const radius = (m.hp ? 0.96 : 1.65) * Math.sqrt(t);
  m.burst.children.forEach((star, i) => {
    const a = i * Math.PI / 4;
    star.position.set(Math.cos(a) * radius, Math.sin(a) * radius * 0.75 + t, (i % 2 - 0.5) * radius);
    star.rotation.z = a + 4 * t;
    star.scale.setScalar((m.hp ? 0.18 : 0.29) * (1 - t));
  });
}

export function makeCombat(scene, stops, player, chime) {
  const { sweep, burst } = makeSpin(scene);
  const wave = makeNova(scene);
  const mobs = flanks.map((flank, i) => makeSlot(scene, flank, i ? burst.clone() : burst));
  const hero = player.position;
  const life = document.querySelector("#life"), countdown = document.querySelector("#revive");
  const novaButton = document.querySelector("#nova");
  let hp = maxHP, respawn = 0, immune = 0, hurt = 0;
  let spawnIn = 1.3, pounceIn = 0, cooldown = 0, waveTime = 0;
  let spinTime = null, queued = false;

  function health(value) {
    hp = value;
    life.querySelector("i").style.transform = "scaleX(" + hp / maxHP + ")";
    life.querySelector("strong").textContent = hp + "/" + maxHP;
    life.classList.toggle("low", hp <= 2);
  }
  health(maxHP);

  function spawn(m) {
    const nearby = stops.filter((s) => s.u + hero.z >= -4 && s.u + hero.z <= 18);
    const fresh = nearby.filter((s) => !mobs.some((other) => other.root.visible && other.stop === s));
    const candidates = fresh.length ? fresh : nearby;
    const stop = mobs.some((other) => other.root.visible)
      ? candidates[Math.floor(Math.random() * candidates.length)]
      : candidates.sort((a, b) => Math.abs(a.u + hero.z) - Math.abs(b.u + hero.z))[0];
    if (!stop) return;
    m.stop = stop;
    m.kind = kinds[stop.model];
    if (!m.models.has(stop.model)) m.models.set(stop.model, makeCritter(stop.model));
    m.body = m.models.get(stop.model);
    m.root.clear().add(m.body);
    m.from.copy(stop.exit);
    m.to.set(3.65 * stop.side, stop.y, -stop.u);
    m.pos.copy(m.from);
    m.bar.setAttribute("aria-label", m.kind.name);
    m.bar.setAttribute("aria-valuemax", m.kind.hp);
    setHealth(m, m.kind.hp);
    m.root.visible = true;
    m.spent = false;
    enter(m, "exit");
    spawnIn = 1.75 + Math.random() * 1.65;
  }

  function recoil(m, origin, push) {
    m.from.copy(m.pos);
    m.to.subVectors(m.pos, origin);
    m.to.y = 0;
    if (!m.to.lengthSq()) m.to.set(m.flank[0], 0, m.flank[1]);
    ground(m.to.setLength(push).add(m.pos));
    enter(m, "recoil");
  }

  function strike(m, power, origin) {
    setHealth(m, m.hp - power);
    m.sparks = 0.46;
    m.burst.position.copy(m.pos);
    m.burst.position.y += 0.78;
    if (m.hp) recoil(m, origin, power === 3 ? 2.32 : 0.94);
    else {
      enter(m, "pop");
      spawnIn = Math.max(spawnIn, 1.35 + Math.random() * 1.25);
    }
  }

  function takeHit() {
    if (immune > 0 || hero.y - grade(-hero.z) >= 0.62) return;
    hurt = 0.38;
    immune = 1.35;
    health(hp - 1);
    chime(hp ? [247, 165] : [330, 247, 165, 110]);
    if (hp) return;
    respawn = 1.8;
    spinTime = null;
    queued = false;
    countdown.hidden = false;
    for (const m of mobs) if (m.root.visible) enter(m, "pop");
  }

  function encounter(m, dt, still) {
    const { pos, body, from, to, kind, flank } = m;
    m.age += dt;
    m.rest -= dt;
    const dx = hero.x - pos.x, dz = hero.z - pos.z;
    const distance = Math.hypot(dx, dz);
    if (Math.abs(dz) > 20 || dz < -9 || m.stop.u + hero.z < -10) return retire(m);
    const striking = spinTime !== null && spinTime > 0.08 && spinTime < 0.42;
    if (striking && !m.spent && distance < 2.45 && m.phase !== "pop" && m.phase !== "exit") {
      m.spent = true;
      strike(m, 2, hero);
      chime(m.hp ? [659, 880] : [784, 988, 1319]);
    }

    let lift = 0, size = 1, squash = 0;
    if (m.phase === "exit") {
      const t = Math.min(m.age / 1.26, 1);
      pos.lerpVectors(from, to, t);
      pos.x += Math.sign(from.x) * 0.54 * Math.sin(Math.PI * t);
      pos.z += 1.18 * Math.sin(Math.PI * t);
      size = 0.22 + 0.78 * Math.min(t * 2.5, 1);
      lift = 0.83 * Math.abs(Math.sin(t * 2 * Math.PI));
      if (t === 1) enter(m, "chase");
    } else if (m.phase === "chase") {
      ground(to.set(hero.x + flank[0], 0, hero.z + flank[1]));
      // At a bend or trail end, shift a blocked flank along the path.
      if (Math.hypot(to.x - hero.x, to.z - hero.z) < 1.25) {
        const dir = -hero.z < start + 2 ? -1 : Math.sign(flank[1]);
        ground(to.set(hero.x - flank[0] * 0.46, 0, hero.z + dir * 1.96));
      }
      const gap = Math.hypot(to.x - pos.x, to.z - pos.z);
      if (gap > 0.04) {
        pos.lerp(to, Math.min(1, dt * kind.speed / gap));
        // Steer around the bunny on the way to the far side.
        const range = Math.hypot(pos.x - hero.x, pos.z - hero.z);
        if (range < 1.38) {
          const angle = Math.atan2(pos.z - hero.z, pos.x - hero.x);
          const target = Math.atan2(to.z - hero.z, to.x - hero.x);
          const turn = clamp(Math.atan2(Math.sin(target - angle), Math.cos(target - angle)), -dt * 2.6, dt * 2.6);
          pos.x = hero.x + Math.cos(angle + turn) * 1.38;
          pos.z = hero.z + Math.sin(angle + turn) * 1.38;
        }
        ground(pos);
        lift = 0.24 * Math.abs(Math.sin(m.age * 7.5));
      }
      if (gap < 0.45 && distance < 2.85 && m.age > 0.85 && m.rest <= 0 && pounceIn <= 0 && immune < 0.45) {
        // Lock the target at the warning so dodging works even in a crowd.
        from.copy(pos);
        ground(to.copy(hero));
        enter(m, "ready");
        m.rest = 4 + Math.random();
        pounceIn = 1.5 + Math.random() * 0.55;
      }
    } else if (m.phase === "ready") {
      squash = 0.25 * Math.min(1, m.age / 0.35);
      if (m.age >= 0.42) enter(m, "pounce");
    } else if (m.phase === "pounce") {
      const t = Math.min(1, m.age / (kind.flies ? 0.28 : 0.36));
      pos.lerpVectors(from, to, t);
      lift = 0.45 * Math.sin(t * Math.PI);
      if (Math.hypot(hero.x - pos.x, hero.z - pos.z) < 1.15) {
        recoil(m, hero, 1.12);
        takeHit();
      } else if (t === 1) {
        to.copy(from);
        from.copy(pos);
        enter(m, "recoil");
      }
    } else if (m.phase === "recoil") {
      const t = Math.min(1, m.age / 0.36);
      pos.lerpVectors(from, to, 1 - (1 - t) ** 2);
      lift = 0.52 * Math.sin(t * Math.PI);
      if (t === 1) enter(m, "chase");
    } else if (m.phase === "pop") {
      size = 1 - smoothstep(m.age, 0, 0.24);
      if (m.age >= 0.24) return retire(m);
    }
    body.rotation.y = clamp(dx * 0.26, -0.77, 0.77);
    body.position.y = still ? 0 : kind.flies ? 0.28 + 0.11 * Math.sin(m.age * 6) + lift * 0.5 : lift;
    body.scale.set(size * (1 + squash), size * (1 - squash), size);
  }

  function attack() {
    if (respawn) return;
    if (spinTime !== null) {
      queued = true;
      return;
    }
    spinTime = 0;
    queued = false;
    for (const m of mobs) m.spent = false;
    chime([440, 587]);
  }

  function nova() {
    if (respawn || cooldown) return;
    cooldown = novaCooldown;
    waveTime = 0.64;
    immune = Math.max(immune, 1.1);
    wave.position.copy(hero);
    wave.position.y = grade(-hero.z) + 0.64;
    wave.rotation.x = Math.atan((grade(-hero.z + 4) - grade(-hero.z - 4)) / 8);
    for (const m of mobs) {
      if (!m.root.visible || m.phase === "pop" || m.phase === "exit") continue;
      if (Math.hypot(hero.x - m.pos.x, hero.z - m.pos.z) <= 6) strike(m, 3, hero);
    }
    chime([523, 784, 1047, 1568]);
  }

  function update(dt, still) {
    hurt = Math.max(0, hurt - dt);
    immune = Math.max(0, immune - dt);
    pounceIn = Math.max(0, pounceIn - dt);
    cooldown = Math.max(0, cooldown - dt);
    if (respawn) {
      respawn = Math.max(0, respawn - dt);
      countdown.textContent = "Respawning in " + Math.ceil(respawn) + "…";
      if (!respawn) {
        health(maxHP);
        cooldown = 0;
        immune = 3;
        spawnIn = 1.6;
        countdown.hidden = true;
        chime([523, 659, 784, 1047]);
      }
    } else {
      spawnIn -= dt;
      const slot = mobs.find((m) => !m.root.visible);
      if (slot && spawnIn <= 0) spawn(slot);
    }
    if (spinTime !== null) {
      spinTime += dt;
      if (spinTime >= spinDuration + 0.1) {
        spinTime = null;
        if (queued) attack();
      }
    }
    for (const m of mobs) {
      if (m.root.visible) encounter(m, dt, still);
      flash(m, dt, still);
    }
    const t = Math.min(1, (spinTime ?? 0) / spinDuration);
    const scale = smoothstep(t, 0, 0.24) * (1 - smoothstep(t, 0.78, 1));
    sweep.visible = scale > 0;
    if (sweep.visible) {
      sweep.position.copy(hero);
      sweep.position.y += 0.54;
      sweep.rotation.y = still ? 0 : t * Math.PI * 2;
      sweep.scale.setScalar(still ? 1 : scale);
    }
    waveTime = Math.max(0, waveTime - dt);
    wave.visible = waveTime > 0;
    if (wave.visible) {
      const progress = 1 - waveTime / 0.64;
      wave.scale.setScalar(still ? 6 : 0.7 + 5.3 * (1 - (1 - progress) ** 3));
      for (const part of wave.children) part.material.opacity = 1 - progress ** 2;
    }
    const seconds = cooldown ? String(Math.ceil(cooldown)) : "";
    if (novaButton.dataset.seconds !== seconds) {
      novaButton.dataset.seconds = seconds;
      novaButton.setAttribute("aria-disabled", String(!!cooldown));
    }
    life.classList.toggle("hurt", hurt > 0);
    life.classList.toggle("guard", immune > 0 && !hurt && !respawn);
  }

  const point = new T.Vector3();
  function project(camera, width, height, placed) {
    for (const m of mobs) {
      const bar = m.bar;
      bar.hidden = !m.root.visible || m.phase === "pop" || (m.phase === "exit" && m.age < 0.3);
      if (bar.hidden) continue;
      point.copy(m.pos);
      point.y += m.kind.height + m.body.position.y + 0.1;
      point.project(camera);
      const x = Math.round((point.x + 1) * width / 2);
      let y = Math.round((1 - point.y) * height / 2);
      bar.hidden = point.z > 1 || point.z < 0 || y < 74 || y > height || x < 0 || x > width;
      if (bar.hidden) continue;
      const half = width < 701 ? 16 : 23;
      while (placed.some((p) => Math.abs(p.x - x) < half + p.half && Math.abs(y - p.y) < 11)) y -= 12;
      bar.style.transform = "translate(" + x + "px," + y + "px)";
      bar.classList.toggle("ready", m.phase === "ready");
      placed.push({x, y, half});
    }
  }
  return {
    attack, nova, update, project,
    get spin() { return smoothstep((spinTime ?? 0) / spinDuration, 0, 1); },
    get flinch() { return Math.sin(hurt * Math.PI / 0.38); },
    get down() { return respawn > 0; },
    get active() { return respawn > 0 || mobs.some((m) => m.root.visible || m.sparks > 0) || spinTime !== null || waveTime > 0; },
  };
}
