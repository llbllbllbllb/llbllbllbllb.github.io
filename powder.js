import * as T from "./assets/three-r170.js?v=3";
import { group, shape, block, ball, badge, batch } from "./scenery.js?v=8";

export const finish = 720;
export const center = d => 5.5 * Math.sin(d / 34) - 3 * Math.sin(d / 21);
export const grade = d => -0.175 * d;
export const pitch = Math.atan(grade(1));
const sides = [-1, 1], snow = 0xeaf7ff, red = 0xf33f44, ink = 0x253953;
const cone = new T.CylinderGeometry(0.04, 1, 1, 10);
const pole = new T.CylinderGeometry(1, 1, 1, 8);
const pebble = new T.SphereGeometry(1, 9, 6);

function texture(w, h, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d"), w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function sky(random) {
  return texture(2048, 1024, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, 440);
    g.addColorStop(0, "#429de5");
    g.addColorStop(0.53, "#a7e4ff");
    g.addColorStop(1, "#fff3e1");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const glow = c.createRadialGradient(1210, 114, 33, 1210, 114, 220);
    glow.addColorStop(0, "#fffbd7");
    glow.addColorStop(0.05, "#fff2c480");
    glow.addColorStop(1, "#fff8cc00");
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);
    function face(color, ...points) {
      c.fillStyle = color;
      c.beginPath();
      for (const [x, y] of points) c.lineTo(x, y);
      c.fill();
    }
    for (let i = 0; i < 3; i++) {
      for (let x = -110; x < w + 200; x += 185 + random() * 220) {
        const y = 85 + i * 68 + random() * 92 + 74 * Math.exp(-(((x - 1210) / 163) ** 2));
        const peak = [x, y], left = [x - 360, 446], right = [x + 370, 446];
        face(["#b9d8f0", "#8bb7e1", "#6095c9"][i], left, peak, right);
        const fold = [x + 20, y + 80];
        face("#d8efff", peak, fold, [x - 30, y + 54], [x - 46, y + 81],
          [x - 53, y + 61], [x - 100, y + 105]);
        face("#ffffff", peak, [x + 147, y + 149], [x + 98, y + 127], [x + 60, y + 83],
          [x + 65, y + 127], fold, [x + 45, y + 198], [x - 9, y + 110]);
        face("#ffffff77", peak, [x - 64, y + 81], [x - 15, y + 43], fold);
      }
    }
    for (let i = 0; i < 4; i++) {
      c.fillStyle = ["#a4cbe8", "#95bde3", "#739cca", "#507da2"][i];
      c.beginPath();
      c.moveTo(0, 480);
      for (let x = 0; x <= w; x += 4) {
        const y = 258 + i * 32 + Math.sin(x / 168 + 2 * i) * 34;
        c.lineTo(x, y - random() * 9);
      }
      c.lineTo(w, 480);
      c.fill();
    }
    const haze = c.createLinearGradient(0, 136, 0, 350);
    haze.addColorStop(0, "#c5e5ff00");
    haze.addColorStop(1, "#c5e5ff");
    c.fillStyle = haze;
    c.fillRect(0, 0, w, h);
  });
}

// The snow, boundary poles and collision rows use the same downhill coordinates.
function piste(scene, random) {
  const map = texture(1024, 2048, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    for (const [stop, color] of [[0, "#95b7dc"], [0.18, "#c4dbf3"], [0.28, "#f2f9ff"],
      [0.7, "#edf6ff"], [0.82, "#c0d9f4"], [1, "#85a8ce"]]) g.addColorStop(stop, color);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = random() < 0.6 ? "#7ca8c526" : "#ffffffbd";
      c.beginPath();
      c.ellipse(random() * w, random() * h, random() * 3, random() * 9, 0, 0, 7);
      c.fill();
    }
    for (let k = 0; k < 8; k++) {
      const x = 190 + random() * 620;
      for (const side of sides) {
        c.beginPath();
        for (let y = 0; y <= h; y += 4)
          c.lineTo(x + side * 5 + 84 * Math.sin(2 * Math.PI * y / h + k), y);
        c.lineWidth = 2;
        c.strokeStyle = "#649acf33";
        c.stroke();
      }
    }
  });
  const surface = new T.MeshStandardMaterial({ map });
  const edges = [-26, -12, -9, -7.4, -6, 0, 6, 7.4, 9, 12, 26];
  for (let start = -64; start < finish + 100; start += 64) {
    const pos = [], uv = [], index = [];
    for (let k = 0; k <= 32; k++) {
      const d = start + 2 * k;
      for (let j = 0; j < edges.length; j++) {
        const x = edges[j];
        const bank = Math.max(0, Math.abs(x) - 7) * (0.36 + 0.13 * Math.sin(d / 5 + x));
        pos.push(center(d) + x, grade(d) + bank, -d);
        uv.push(T.MathUtils.clamp(x / 24 + 0.5, 0, 1), k / 32);
        const a = k * edges.length + j, b = a + edges.length;
        if (k < 32 && j < edges.length - 1) index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3));
    geometry.setAttribute("uv", new T.BufferAttribute(new Float32Array(uv), 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const part = new T.Mesh(geometry, surface);
    part.receiveShadow = true;
    scene.add(part);
  }
}

function fir(parent, x, y, z, size) {
  const p = group(parent, x, y, z);
  p.scale.setScalar(size);
  p.rotation.y = x * 1.37;
  shape(p, pole, 0x573e45, 0, 0.51, 0, 0.18, 1.35, 0.18);
  for (let j = 0; j < 3; j++) {
    const radius = 1.26 - 0.22 * j, h = 1.55 + 0.89 * j;
    shape(p, cone, j % 2 ? 0x157576 : 0x175066, 0, h, 0, radius, 1.97, radius);
    shape(p, cone, snow, 0, h + 0.33, 0, radius * 0.95, 1.82, radius * 0.95);
    shape(p, pebble, snow, 0, h - 0.48, 0, radius * 0.97, 0.21, radius * 0.97);
    for (let k = 0; k < 4; k++) {
      const a = k * 1.57 + j;
      const offset = radius * 0.61;
      shape(p, pebble, snow, offset * Math.cos(a), h - 0.54, offset * Math.sin(a), radius * 0.37, 0.26, radius * 0.37);
    }
  }
}

function rock(parent, x, y, z) {
  const b = shape(parent, pebble, 0x536080, x, y + 0.32, z, 1.11, 0.77, 0.83);
  b.rotation.z = 0.23;
  shape(parent, pebble, snow, x + 0.06, y + 0.87, z, 0.86, 0.29, 0.65).rotation.z = 0.23;
  shape(parent, pebble, 0x7988a6, x - 0.83, y + 0.14, z + 0.32, 0.46, 0.38, 0.43);
}

function ramp(parent, x, y, z) {
  const p = group(parent, x, y - 0.05, z + 1.71);
  p.rotation.x = 0.12;
  block(p, 0x108da8, 0, 0, 0, 3.42, 1.1, 3.52);
  for (const s of sides) {
    block(p, 0xff703d, s * 1.65, 0.54, 0, 0.13, 0.1, 3.56);
    for (const d of [-0.68, 0.55])
      block(p, 0xffed7c, s * 0.48, 0.56, d, 1.24, 0.06, 0.25).rotation.y = -0.52 * s;
  }
}

function finishLine(scene) {
  const end = group(scene, center(finish), grade(finish), -finish);
  for (const s of sides) block(end, red, s * 7, 3.2, 0, 0.43, 6.8, 0.44);
  block(end, ink, 0, 6, 0, 14.8, 1.93, 0.43);
  for (const s of sides) for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++)
    if ((i + j) % 2) block(end, snow, s * (4.64 + i * 0.46), 5.31 + j * 0.46, 0.23, 0.46, 0.46, 0.05);
  batch(end);
  const map = texture(768, 192, c => {
    c.font = "1000 160px Nunito, sans-serif";
    c.textAlign = "center";
    c.fillStyle = "#ffdc56";
    c.fillText("FINISH", 384, 150);
  });
  const label = new T.Mesh(new T.PlaneGeometry(7.6, 1.9), new T.MeshBasicMaterial({ map, transparent: true }));
  label.position.set(0, 6, 0.27);
  end.add(label);
}

export function mountain() {
  let seed = 186;
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const scene = new T.Scene(), items = [];
  scene.background = sky(random);
  scene.fog = new T.Fog(0xc5e5ff, 26, 86);
  const sun = new T.DirectionalLight(0xffeed2, 2.42);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 100 });
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.045;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target, new T.HemisphereLight(0xc0dbff, 0xc1beff, 1.72));
  piste(scene, random);
  for (let base = -16; base < finish + 80; base += 40) {
    const woods = group(scene);
    for (let d = base; d < base + 40; d += 8) {
      for (const s of sides) {
        const x = center(d) + s * 7.3;
        shape(woods, pole, ink, x, grade(d) + 1, -d, 0.067, 2.35, 0.067);
        shape(woods, pole, red, x, grade(d) + 1.57, -d, 0.09, 0.93, 0.09);
        shape(woods, pebble, snow, x, grade(d) + 2.16, -d, 0.12, 0.12, 0.12);
        if (d % 16 === 0) {
          block(woods, s < 0 ? red : 0x008ece, x + s * 0.56, grade(d) + 1.61, -d, 1.12, 0.78, 0.07);
          block(woods, snow, x + s * 0.85, grade(d) + 1.61, -d + 0.04, 0.19, 0.78, 0.04);
        }
        for (let j = 0; j < 4; j++) {
          const t = d + 7 * random(), offset = 8.8 + 2.7 * j + random();
          fir(woods, center(t) + s * offset, grade(t) + (offset - 8) * 0.26, -t, 0.84 + random() * 1.04);
        }
      }
    }
    batch(woods);
  }
  // Each row leaves a clear line marked by three stars. Rocks can also be jumped.
  const rows = [
    [18, 0], [45, -3.8, 0, 4], [73, 0, -4, 4], [102, 3.8, 0, -4],
    [132, 0, -4, 4], [161, -3.8, 0], [191, 0, -4, 4], [221, 3.8, -4, 0],
    [252, 3.8, 0, -4], [281, 0, 4], [310, -3.8, 0, 4], [341, 0, -4, 4],
    [373, 3.8, -4, 0], [403, 0, 4, -4], [432, -3.8, 0, 4], [462, -3.8, 0],
    [491, 0, 4, -4], [522, 3.8, 0], [552, 0, 4, -4], [583, -3.8, 0, 4],
    [613, 0, -4, 4], [644, 3.8, 0, -4], [675, 0, 4, -4], [701, 0],
  ];
  const star = badge(scene, 0, 0, 0, 0.55);
  star.material.emissive.set(0xff9b00);
  star.material.emissiveIntensity = 0.62;
  scene.remove(star);
  rows.forEach(([d, path, ...obstacles], i) => {
    const row = group(scene);
    for (const lane of obstacles) {
      const tree = i > 1 && (i + lane / 4) % 3 === 0;
      const x = center(d) + lane;
      if (tree) fir(row, x, grade(d), -d, 0.91);
      else rock(row, x, grade(d), -d);
      items.push({ d, lane, type: tree ? "tree" : "rock" });
      if (lane && i % 2 === 0) {
        const edge = Math.sign(lane) * 6.28;
        fir(row, center(d) + edge, grade(d), -d, 0.76);
        items.push({ d, lane: edge, type: "tree" });
      }
    }
    const boost = i % 5 === 2;
    if (boost) {
      ramp(row, center(d) + path, grade(d), -d);
      items.push({ d, lane: path, type: "ramp" });
    }
    batch(row);
    for (let k = 0; k < 3; k++) {
      const t = d + 5 * k - (boost ? 0 : 6);
      const mesh = star.clone();
      mesh.position.set(center(t) + path, grade(t) + (boost ? [2, 3.4, 3.8][k] : 1.1), -t);
      mesh.castShadow = true;
      scene.add(mesh);
      items.push({ d: t, lane: path, type: "star", mesh });
    }
  });
  finishLine(scene);
  const lifts = [55, 238, 414, 633].map(crossing => {
    const cable = group(scene, center(crossing), grade(crossing) + 12, -crossing);
    block(cable, ink, 0, 0, 0, 76, 0.08, 0.08).rotation.z = Math.atan(0.13);
    const car = group(scene, 0, 0, -crossing);
    block(car, ink, 0, -0.59, 0, 0.15, 1.25, 0.15);
    block(car, ink, 0, 0, 0, 1.06, 0.24, 0.34).rotation.z = Math.atan(0.13);
    block(car, red, 0, -2.16, 0, 2.8, 2.42, 2.24);
    block(car, snow, 0, -1.03, 0, 2.92, 0.29, 2.35);
    for (const s of sides) {
      block(car, 0x284563, 0.66 * s, -1.96, 1.06, 1.13, 1.18, 0.29);
      block(car, 0x72b6ce, 0.66 * s, -1.67, 1.21, 0.96, 0.14, 0.02);
      block(car, 0x284563, 1.37 * s, -1.96, 0, 0.26, 1.18, 1.7);
    }
    batch(car);
    return { crossing, car };
  });
  return { scene, items, sun, lifts };
}
