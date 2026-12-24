import * as T from "./assets/three-r170.js?v=3";
import { group, block, ball, line, ring, batch } from "./scenery.js?v=8";
import { end, grade, trail } from "./village.js?v=8";

// A little window onto the next mountain, behind the two hinged doors.
function vista() {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 448;
  const c = canvas.getContext("2d");
  const sky = c.createLinearGradient(0, 0, 0, 448);
  ["#1779e3", "#6adfff", "#fff3cb", "#ecfcff"].forEach((color, i) => sky.addColorStop(i / 3, color));
  c.fillStyle = sky;
  c.fillRect(0, 0, 384, 448);
  c.fillStyle = "#fffbdd";
  c.beginPath();
  c.arc(246, 116, 41, 0, 2 * Math.PI);
  c.fill();
  function triangle(color, x, y, l, r, base) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(l, base);
    c.lineTo(r, base);
    c.fill();
  }
  for (const [x, y] of [[192, 151], [79, 113], [348, 91]]) {
    triangle("#fffdf5", x, y, x - 193, x + 173, 320);
    triangle("#8bbfed", x, y, x - 36, x + 173, 320);
  }
  c.fillStyle = "#effcff";
  c.fillRect(0, 286, 384, 162);
  for (const [x, bottom, size] of [[116, 294, 14], [269, 296, 16], [67, 326, 27], [318, 332, 30],
    [4, 389, 40], [383, 383, 42]]) {
    c.fillStyle = "#26405b";
    c.fillRect(x - 0.13 * size, bottom - size, size * 0.26, size * 1.35);
    for (let j = 0; j < 3; j++) {
      const y = bottom - j * size * 1.05, w = size * (1.18 - j * 0.17);
      triangle("#146381", x, y - 2.1 * size, x - w, x + w, y);
      triangle("#caefff", x, y - 2.1 * size, x - w * 0.78, x + w * 0.78, y - 0.5 * size);
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(3.64, 4.2), new T.MeshBasicMaterial({ map }));
}

export function makeGate(scene) {
  const root = group(scene, trail(end), grade(end), -end);
  const frame = group(root), doors = [], sides = [-1, 1];
  const snow = 0xf4fcff, wood = 0x824332, brass = 0xffb436, blue = 0x195887;
  const portal = vista();
  portal.position.set(0, 2.08, -0.29);
  root.add(portal);
  for (const s of sides) {
    const x = s * 2;
    block(frame, wood, x, 2.18, 0, 0.52, 4.52, 0.57);
    block(frame, 0x795d64, x, 0.34, 0, 0.74, 0.76, 0.76);
    for (const y of [0.79, 3.84]) block(frame, brass, x, y, 0, 0.64, 0.14, 0.66);
    for (const y of [2.57, 3.18]) block(frame, 0x463049, x, y, 0.45, 0.48, 0.13, 0.49);
    block(frame, 0xffdc68, x, 2.88, 0.45, 0.34, 0.52, 0.37);
    ball(frame, snow, x, 3.27, 0.45, 0.26, 0.11, 0.26);
    for (const [y, color, thickness] of [[4.74, 0xc5353d, 0.41], [4.99, snow, 0.3]])
      block(frame, color, s * 1.26, y, 0, 2.97, thickness, 1.4).rotation.z = -s * 0.38;
    for (let j = 0; j < 4; j++)
      ball(frame, snow, x + s * (j * 0.28 - 0.42), 0.04, 0.5, 0.43, 0.24 + 0.12 * Math.sin(j * 3.6), 0.5);
    const door = group(root, 1.79 * s, 0, 0);
    doors.push(door);
    for (let i = 0; i < 5; i++)
      block(door, i % 2 ? blue : 0x22739a, -s * (i + 0.5) * 0.358, 2.1, 0, 0.354, 4.2, 0.21);
    for (const y of [0.54, 3.52]) {
      block(door, 0x273756, -s * 0.86, y, 0.15, 1.71, 0.24, 0.12);
      for (const k of [0.24, 1.43]) ball(door, brass, -s * k, y, 0.22, 0.07);
    }
    ring(door, brass, -s * 1.43, 1.76, 0.24, 0.174, 0.056);
    ball(door, brass, -s * 1.43, 1.94, 0.23, 0.109);
    batch(door);
  }
  block(frame, wood, 0, 4.29, 0, 4.52, 0.5, 0.7);
  block(frame, wood, 0, 4.64, 0, 2.91, 0.45, 0.7);
  ball(frame, blue, 0, 4.57, 0.61, 0.84, 0.84, 0.22);
  ring(frame, brass, 0, 4.57, 0.69, 0.81, 0.085);
  block(frame, brass, 0, 4.31, 0.87, 0.87, 0.18, 0.11);
  for (const x of [-0.46, 0, 0.46]) {
    const y = x ? 4.78 : 4.99;
    line(frame, brass, x * 0.63, 4.36, x, y, 0.87, 0.18);
    ball(frame, 0xffea68, x, y, 0.89, 0.115);
  }
  batch(frame);
  const sparkles = Array.from({ length: 20 }, () => ball(root, snow, 0, 0, 0, 0.04));
  let progress = 0;
  return {
    root,
    get open() { return progress === 1; },
    update(won, u, dt, t, still) {
      if (won && u > end - 12) progress = still ? 1 : Math.min(1, progress + dt / 1.15);
      const angle = T.MathUtils.smoothstep(progress, 0, 1) * 1.55;
      doors.forEach((door, i) => door.rotation.y = sides[i] * angle);
      sparkles.forEach((flake, i) => {
        flake.visible = progress > 0 && !still;
        if (flake.visible) flake.position.set(1.62 * Math.sin(7 * i + t * 0.6), 4 - (i * 1.72 + t) % 4, 0.2 + i % 4 * 0.3);
      });
    },
  };
}
