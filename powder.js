import { alpineAssets, forest, piste, rockMaterial } from "./alpine.js?v=2";
import * as T from "./assets/three-r170.js?v=3";
import { group, shape, block, badge, batch } from "./scenery.js?v=9";

export const finish = 720;
export const center = d => 5.5 * Math.sin(d / 34) - 3 * Math.sin(d / 21);
export const grade = d => -0.175 * d;
export const pitch = Math.atan(grade(1));
const sides = [-1, 1], snow = 0xeaf7ff, red = 0xf33f44, ink = 0x253953;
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

function raceFlags() {
  const cloth = new T.PlaneGeometry(1.04, 0.68, 14, 6);
  const v = cloth.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const u = v.getX(i) + 0.52, y = v.getY(i);
    v.setXYZ(i, u, y - 0.13 * u * u, u * (0.13 * Math.sin(8 * u + y) + 0.17));
  }
  cloth.computeVertexNormals();
  const materials = sides.map(side => {
    const map = texture(256, 128, c => {
      c.fillStyle = side < 0 ? "#dd2032" : "#0060a8";
      c.fillRect(0, 0, 256, 128);
      c.fillStyle = "#fcf9e8";
      c.fillRect(0, 0, 18, 128);
      c.fillRect(199, 0, 10, 128);
      c.fillRect(216, 0, 4, 128);
    });
    return new T.MeshStandardMaterial({ map, side: T.DoubleSide, roughness: 0.92 });
  });
  return (scene, x, y, z, side) => {
    const flag = new T.Mesh(cloth, materials[side > 0 ? 1 : 0]);
    flag.scale.x = side;
    flag.position.set(x, y, z);
    flag.rotation.y = Math.sin(z) * 0.22;
    flag.castShadow = flag.receiveShadow = true;
    scene.add(flag);
  };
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
  scene.background = alpineAssets().range;
  const { fir, build } = forest(scene, center, grade, random);
  const rock = rockMaterial();
  scene.fog = new T.Fog(0x7797b9, 25, 139);
  const sun = new T.DirectionalLight(0xffe8cc, 3.25);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 100 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.045;
  sun.shadow.radius = 2.3;
  scene.add(sun, sun.target, new T.HemisphereLight(0xacc9f4, 0xd3e4ff, 1.84));
  const snowpack = piste(scene, center, grade, finish);
  const flag = raceFlags();
  for (let base = -16; base < finish + 80; base += 40) {
    const woods = group(scene);
    for (let d = base; d < base + 40; d += 8) {
      for (const s of sides) {
        const x = center(d) + s * 7.3;
        shape(woods, pole, ink, x, grade(d) + 1, -d, 0.047, 2.35, 0.047);
        shape(woods, pole, red, x, grade(d) + 1.57, -d, 0.056, 0.93, 0.056);
        shape(woods, pebble, snow, x, grade(d) + 2.16, -d, 0.068, 0.068, 0.068);
        if (d % 16 === 0) flag(scene, x, grade(d) + 1.68, -d, s);
        for (let j = 0; j < 7; j++) {
          const t = d + 8 * random(), offset = 9.1 + 2.6 * j + 2.3 * random();
          const glade = 0.79 + 0.24 * Math.sin(t / 29 + s * 2.1);
          fir(t, s * offset, (5 + 9 * random() + j * 0.55) * glade);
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
      if (tree) fir(d, lane, 5.2);
      else rock(scene, x, grade(d), -d);
      items.push({ d, lane, type: tree ? "tree" : "rock" });
      if (lane && i % 2 === 0) {
        const edge = Math.sign(lane) * 6.28;
        fir(d, edge, 4.35);
        items.push({ d, lane: edge, type: "tree" });
      }
    }
    const boost = i % 5 === 2;
    if (boost) {
      ramp(row, center(d) + path, grade(d), -d);
      items.push({ d, lane: path, type: "ramp" });
    }
    if (boost) batch(row);
    for (let k = 0; k < 3; k++) {
      const t = d + 5 * k - (boost ? 0 : 6);
      const mesh = star.clone();
      mesh.position.set(center(t) + path, grade(t) + (boost ? [2, 3.4, 3.8][k] : 1.1), -t);
      mesh.castShadow = true;
      scene.add(mesh);
      items.push({ d: t, lane: path, type: "star", mesh });
    }
  });
  build();
  finishLine(scene);
  const glass = new T.MeshStandardMaterial({ map: scene.background.clone(), color: 0x85a6be, roughness: 0.25 });
  glass.map.repeat.set(0.22, 0.87);
  const lifts = [55, 238, 414, 633].map(crossing => {
    const cable = group(scene, center(crossing), grade(crossing) + 12, -crossing);
    const steel = 0x3e464e;
    for (const s of sides) {
      shape(cable, pole, steel, 0, 0, 0.17 * s, 0.034, 76, 0.034).rotation.z = Math.atan(0.13) - Math.PI / 2;
      const tower = group(cable, s * 17, s * 17 * 0.13, 0);
      shape(tower, pole, 0x67707b, 0, -7.5, 0, 0.27, 14.8, 0.27);
      block(tower, steel, 0, -0.55, 0, 2.75, 0.21, 1.09).rotation.z = 0.13;
      for (let i = -2; i <= 2; i++)
        shape(tower, pole, ink, i * 0.52, i * 0.068 - 0.23, 0, 0.21, 0.6, 0.21).rotation.x = Math.PI / 2;
    }
    batch(cable);
    const car = group(scene, 0, 0, -crossing);
    car.rotation.y = 0.24;
    block(car, steel, 0.12, -0.72, 0, 0.13, 1.44, 0.2).rotation.z = 0.16;
    block(car, ink, 0, 0, 0, 1.06, 0.21, 0.44).rotation.z = Math.atan(0.13);
    block(car, steel, 0.2, -1.23, 0, 1.12, 0.16, 0.64);
    block(car, 0x252934, 0, -2.5, 0, 3.04, 2.48, 2.28);
    block(car, 0xc82d20, 0, -3.32, 0, 3.05, 0.72, 2.31);
    block(car, 0x222228, 0, -3.72, 0, 2.64, 0.2, 1.99);
    block(car, 0xe1e2df, 0, -1.42, 0, 3.15, 0.21, 2.39);
    block(car, snow, 0, -1.33, 0, 3, 0.16, 2.18);
    for (const s of sides) {
      block(car, 0xe6e2d9, 0, -3.16, s * 1.157, 2.94, 0.062, 0.035);
      block(car, ink, 0, -3.32, s * 1.16, 0.04, 0.73, 0.03);
      block(car, 0x535a60, 0, -3.46, s * 1.2, 2.92, 0.057, 0.07);
      for (let j = -1; j <= 1; j++) {
        block(car, steel, j * 0.71, -3.37, s * 1.19, 0.042, 0.26, 0.075);
        block(car, 0x2b2a2d, j * 0.71, -3.75, s * 1.26, 0.39, 0.42, 0.27);
      }
    }
    batch(car);
    for (const s of sides) {
      for (const face of [0, 1]) {
        const pane = new T.Mesh(new T.RoundedBoxGeometry(face ? 0.17 : 1.29, 1.28, face ? 1.9 : 0.16, 3, 0.08), glass);
        pane.position.set(face ? 1.45 * s : 0.7 * s, -2.23, face ? 0 : 1.12);
        car.add(pane);
      }
    }
    return { crossing, car };
  });
  return { scene, items, sun, lifts, snowpack };
}
