import * as T from "./assets/three-r170.js?v=3";
import { grade } from "./village.js?v=7";

// The warning and the attack share a fixed origin, target and clock.
// Moving after the warning, jumping, or interrupting the caster all work.
export const moves = {
  school:   { name: "Book Drop",   windup: 0.64, duration: 0.52, tip: "Step out of the book’s shadow." },
  camera:   { name: "Flash Beam",  windup: 0.81, duration: 0.24, tip: "Sidestep the blue line." },
  robot:    { name: "Pulse Ring",  windup: 0.56, duration: 0.79, tip: "Jump over the expanding ring." },
  parcel:   { name: "Box Roll",    windup: 0.56, duration: 0.70, tip: "Dodge the rolling parcel." },
  mailbox:  { name: "Air Mail",    windup: 0.52, duration: 0.88, tip: "Slip between the three letters." },
  mushroom: { name: "Triple Bloom", windup: 0.63, duration: 0.95, tip: "Avoid the three bursting buds." },
};

const pi = Math.PI;
const disc = new T.CircleGeometry(1, 40);
const hoop = new T.TorusGeometry(1, 0.041, 6, 48);
const stripe = new T.PlaneGeometry(1, 1);
const orb = new T.SphereGeometry(1, 12, 8);
const box = new T.RoundedBoxGeometry(1, 1, 1, 2, 0.09);
const paints = new Map();

function mesh(parent, geometry, color, opacity = 1) {
  const key = color + "/" + opacity;
  if (!paints.has(key)) paints.set(key, new T.MeshBasicMaterial({
    color, opacity, transparent: opacity < 1, side: T.DoubleSide, depthWrite: opacity === 1,
  }));
  const part = new T.Mesh(geometry, paints.get(key));
  parent.add(part);
  return part;
}

function book(parent) {
  const prop = new T.Group();
  parent.add(prop);
  for (const side of [-1, 1]) {
    const page = mesh(prop, box, 0xffedbc);
    page.scale.set(0.67, 0.19, 1.02);
    page.position.set(side * 0.33, 0.11, 0);
    const cover = mesh(prop, box, 0x702fbb);
    cover.scale.set(0.73, 0.1, 1.12);
    cover.position.x = side * 0.35;
    for (let i = 0; i < 4; i++) {
      const rule = mesh(prop, box, 0x9f633c);
      rule.position.set(side * 0.34, 0.213, 0.18 * i - 0.28);
      rule.scale.set(0.41, 0.015, 0.045);
    }
  }
  const ribbon = mesh(prop, box, 0xff485a);
  ribbon.scale.set(0.089, 0.04, 1.23);
  ribbon.position.set(0, 0.215, 0.13);
  return prop;
}

function mail(parent) {
  const prop = new T.Group();
  parent.add(prop);
  mesh(prop, box, 0xfff4c8).scale.set(0.82, 0.52, 0.13);
  for (const s of [-1, 1]) {
    const fold = mesh(prop, box, 0x006d74);
    fold.position.set(s * 0.177, 0.076, 0.077);
    fold.scale.set(0.43, 0.06, 0.03);
    fold.rotation.z = s * 0.58;
  }
  const seal = mesh(prop, orb, 0xff536b);
  seal.position.set(0, -0.04, 0.1);
  seal.scale.setScalar(0.09);
  return prop;
}

function onTrail(object, x, z) {
  object.position.set(x, grade(-z) + 0.13, z);
  const slope = (grade(-z + 0.66) - grade(-z - 0.66)) / 1.32;
  object.rotation.x = -pi / 2 + Math.atan(slope);
}

function area(parent, color) {
  const mark = new T.Group();
  parent.add(mark);
  mesh(mark, disc, color, 0.24);
  mesh(mark, hoop, color, 0.94);
  return mark;
}

function lane(parent, color, width, length, origin, angle) {
  const line = mesh(parent, stripe, color, 0.48);
  const x = Math.sin(angle) * length, z = Math.cos(angle) * length;
  const dy = grade(-origin.z - z) - grade(-origin.z);
  line.scale.set(width, Math.hypot(length, dy), 1);
  line.rotation.set(pi / 2 - Math.atan2(dy, length), angle, 0, "YXZ");
  line.position.set(origin.x + x / 2, origin.y + dy / 2 + 0.16, origin.z + z / 2);
  return line;
}

// Allocate once per slot. The same pieces are rearranged on each cast.
export function makeMove(scene) {
  const root = new T.Group();
  root.visible = false;
  scene.add(root);
  const tome = book(root);
  const pulse = mesh(root, hoop, 0x81fff6);
  const beam = mesh(root, box, 0xbfffff);
  const marks = [0xff5447, 0xff6875, 0xff9b38].map((color) => area(root, color));
  const petals = marks.map((_, i) => mesh(root, orb, [0xff4662, 0xff7182, 0xffae49][i]));
  const letters = marks.map(() => mail(root));
  const guides = new T.Group();
  root.add(guides);
  const direction = new T.Vector3();
  const points = marks.map(() => new T.Vector3());
  let angle, type, length;

  function prepare(model, from, to) {
    type = model;
    for (const child of root.children) child.visible = false;
    root.visible = guides.visible = true;
    guides.clear();
    angle = Math.atan2(to.x - from.x, to.z - from.z);
    direction.set(Math.sin(angle), 0, Math.cos(angle));
    length = Math.hypot(to.x - from.x, to.z - from.z);
    if (type === "camera" || type === "parcel") {
      const flash = type === "camera";
      length = flash ? 5.6 : length + 1.25;
      lane(guides, flash ? 0x33afff : 0xff5925, flash ? 1.04 : 1.52, length, from, angle);
    } else if (type === "mailbox") {
      length = 5.45;
      for (let i = -1; i <= 1; i++) lane(guides, 0xff672c, 0.23, length, from, angle + 0.62 * i);
    } else {
      const count = type === "mushroom" ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const p = points[i].copy(type === "robot" ? from : to);
        if (i) {
          p.x += direction.z * (i === 1 ? -1.68 : 1.68);
          p.z -= direction.x * (i === 1 ? -1.68 : 1.68);
        }
        onTrail(marks[i], p.x, p.z);
        marks[i].visible = true;
        marks[i].scale.setScalar(type === "school" ? 1.28 : type === "robot" ? 1 : 0.97);
      }
    }
  }

  function cast(m, t, hero, hit, still) {
    const { from, pos, body } = m;
    const dx = hero.x - from.x, dz = hero.z - from.z;
    const inside = (p, r) => Math.hypot(hero.x - p.x, hero.z - p.z) <= r;
    guides.visible = false;
    if (type === "school") {
      tome.visible = true;
      tome.position.copy(m.to);
      tome.position.y += 0.2 + 3.5 * (1 - Math.min(1, t / 0.69) ** 2);
      tome.rotation.set(0.68, still ? 0 : t * 0.65, 0);
      if (t >= 0.69) {
        marks[0].scale.setScalar(1.28 + (t - 0.69) * 0.58);
        if (inside(m.to, 1.28)) hit();
      }
    } else if (type === "camera") {
      beam.visible = true;
      const rise = grade(-from.z - direction.z * length) - from.y;
      beam.position.copy(from).addScaledVector(direction, length / 2);
      beam.position.y += 0.78 + rise / 2;
      beam.scale.set(0.98, 0.31, Math.hypot(length, rise));
      beam.rotation.set(-Math.atan2(rise, length), angle, 0, "YXZ");
      const along = dx * direction.x + dz * direction.z;
      if (along >= 0 && along <= length && Math.abs(dx * direction.z - dz * direction.x) <= 0.52) hit();
    } else if (type === "robot") {
      marks[0].visible = false;
      pulse.visible = true;
      const radius = 0.68 + 4.07 * t;
      onTrail(pulse, from.x, from.z);
      pulse.scale.set(radius, radius, 2.8);
      if (Math.abs(Math.hypot(dx, dz) - radius) < 0.37) hit();
    } else if (type === "parcel") {
      pos.copy(from).addScaledVector(direction, length * t);
      pos.y = grade(-pos.z);
      if (!still) body.rotation.set(2 * pi * t, angle, 0, "YXZ");
      if (inside(pos, 0.8)) hit();
    } else if (type === "mailbox") {
      letters.forEach((letter, i) => {
        const a = angle + (i - 1) * 0.62;
        letter.visible = true;
        letter.position.set(from.x + Math.sin(a) * t * length, 0, from.z + Math.cos(a) * t * length);
        letter.position.y = grade(-letter.position.z) + 0.68;
        letter.rotation.z = still ? 0 : 0.37 * Math.sin(t * 8 + i);
        if (inside(letter.position, 0.5)) hit();
      });
    } else if (type === "mushroom") {
      petals.forEach((bud, i) => {
        const age = t - 0.1 - i * 0.27;
        bud.visible = age >= 0 && age < 0.31;
        marks[i].visible = age < 0.31;
        if (!bud.visible) return;
        bud.position.copy(marks[i].position);
        const size = Math.sin(pi * age / 0.31);
        bud.scale.set(size * 0.85, size * 1.48, size * 0.85);
        if (inside(bud.position, 0.97)) hit();
      });
    }
  }
  return { root, prepare, cast };
}
