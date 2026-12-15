import * as T from "./assets/three-r170.js?v=3";

import { bunny } from "./plush.js?v=3";
const cream = 0xfff6dc;
const ink = 0x452c4b;

const sphere = new T.SphereGeometry(1, 20, 14);
const smallSphere = new T.SphereGeometry(1, 10, 8);
const cube = new T.RoundedBoxGeometry(1, 1, 1, 3, 0.16);
const tube = new T.CylinderGeometry(1, 1, 1, 32);
const baseMaterial = new T.MeshStandardMaterial({ roughness: 0.8 });
const materials = new Map();

function group(parent, x = 0, y = 0, z = 0) {
  const node = new T.Group();
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

function shape(parent, geometry, color, x, y, z, w, h, d) {
  if (!materials.has(color)) {
    const material = baseMaterial.clone();
    material.color.set(color);
    materials.set(color, material);
  }
  const mesh = new T.Mesh(geometry, materials.get(color));
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function ball(parent, color, x, y, z, w, h = w, d = w) {
  return shape(parent, w < 0.14 ? smallSphere : sphere, color, x, y, z, w, h, d);
}

function block(parent, color, x, y, z, w, h, d) {
  return shape(parent, cube, color, x, y, z, w, h, d);
}

function cylinder(parent, color, x, y, z, radius, height) {
  return shape(parent, tube, color, x, y, z, radius, height, radius);
}

function ring(parent, color, x, y, z, radius, width) {
  return shape(parent, new T.TorusGeometry(radius, width, 10, 32), color, x, y, z, 1, 1, 1);
}

function badge(parent, x, y, z, size) {
  const star = new T.Shape();
  for (let index = 0; index < 10; index++) {
    const angle = (index * Math.PI) / 5;
    const radius = index % 2 ? 0.55 : 1;
    star[index ? "lineTo" : "moveTo"](Math.sin(angle) * radius, Math.cos(angle) * radius);
  }
  star.closePath();
  const geometry = new T.ExtrudeGeometry(star, {
    depth: 0.22,
    bevelThickness: 0.1,
    bevelSize: 0.1,
    bevelSegments: 3,
  });
  const starMesh = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({ color: 0xffbd24, roughness: 0.35, metalness: 0.2 }),
  );
  starMesh.position.set(x, y, z);
  starMesh.scale.setScalar(size);
  parent.add(starMesh);
  return starMesh;
}

export function makePlayer(scene) {
  return bunny(scene, badge);
}

// Batch identical shapes, including differently colored parts, in local coordinates.
function batch(root) {
  const batches = new Map();
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    if (!batches.has(mesh.geometry)) batches.set(mesh.geometry, []);
    batches.get(mesh.geometry).push(mesh);
  });
  root.clear();
  for (const [geometry, meshes] of batches) {
    const instances = new T.InstancedMesh(geometry, baseMaterial, meshes.length);
    instances.castShadow = instances.receiveShadow = true;
    meshes.forEach((mesh, index) => {
      instances.setMatrixAt(index, mesh.matrixWorld.clone().premultiply(inverse));
      instances.setColorAt(index, mesh.material.color);
    });
    root.add(instances);
  }
}

// Build raised marks in the same local coordinates as the toy they sit on.
function line(root, color, x1, y1, x2, y2, z, width) {
  const bar = block(
    root,
    color,
    (x1 + x2) / 2,
    (y1 + y2) / 2,
    z,
    Math.hypot(x2 - x1, y2 - y1) + width * 0.5,
    width,
    width * 0.66,
  );
  bar.rotation.z = Math.atan2(y2 - y1, x2 - x1);
}

function check(root, x, y, z, s, color = cream) {
  line(root, color, x - s * 0.54, y, x - s * 0.15, y - s * 0.35, z, s * 0.22);
  line(root, color, x - s * 0.15, y - s * 0.35, x + s * 0.53, y + s * 0.39, z, s * 0.22);
}

function letter(root, x, y, z, s, color) {
  const envelope = group(root, x, y, z);
  envelope.scale.setScalar(s);
  block(envelope, cream, 0, 0, 0, 1, 0.64, 0.12);
  for (const side of [-1, 1]) line(envelope, color, 0, -0.06, 0.46 * side, 0.26, 0.068, 0.058);
  ball(envelope, color, 0, -0.06, 0.085, 0.086, 0.086, 0.028);
  return envelope;
}

// Each station owns one reusable set of props. They stay outside the station
// hit boxes, so a flying letter or coin can't intercept a click on the ground.
function coin(parent) {
  const token = group(parent);
  cylinder(token, 0xff9e0e, 0, 0, 0, 0.286, 0.1).rotation.x = Math.PI / 2;
  cylinder(token, 0xffdd32, 0, 0, 0, 0.241, 0.116).rotation.x = Math.PI / 2;
  ring(token, 0xffed6b, 0, 0, 0.04, 0.26, 0.026);
  const dollar = new T.Shape();
  dollar.moveTo(0.096, 0.086);
  dollar.bezierCurveTo(-0.115, 0.2, -0.16, 0.016, 0, 0);
  dollar.bezierCurveTo(0.16, -0.016, 0.115, -0.2, -0.096, -0.086);
  dollar.lineTo(-0.085, -0.049);
  dollar.bezierCurveTo(0.085, -0.13, 0.095, -0.045, 0, -0.028);
  dollar.bezierCurveTo(-0.21, 0, -0.16, 0.23, 0.104, 0.126);
  dollar.closePath();
  const mark = new T.ExtrudeGeometry(dollar, { depth: 0.012, bevelEnabled: false });
  for (const side of [-1, 1]) {
    shape(token, mark, 0xc96806, 0, 0, 0.062 * side, 1, 1, 1).rotation.y = side < 0 ? Math.PI : 0;
    block(token, 0xc96806, 0, 0, 0.069 * side, 0.037, 0.35, 0.015);
  }
  batch(token);
  return token;
}

function lock(parent) {
  const padlock = group(parent);
  ring(padlock, 0x364673, 0, 0.148, 0, 0.174, 0.057);
  block(padlock, 0xffc614, 0, -0.093, 0, 0.54, 0.438, 0.22);
  ball(padlock, ink, 0, -0.05, 0.12, 0.062);
  block(padlock, ink, 0, -0.126, 0.128, 0.057, 0.125, 0.03);
  batch(padlock);
  return padlock;
}

function tick(parent, color) {
  const disc = group(parent);
  cylinder(disc, color, 0, 0, 0, 0.364, 0.118).rotation.x = Math.PI / 2;
  check(disc, 0, 0, 0.073, 0.4);
  batch(disc);
  return disc;
}

function bit(parent, index) {
  const digit = group(parent);
  const color = index % 2 ? 0xffc51d : 0xffffff;
  if (index % 2) {
    block(digit, color, 0, 0, 0, 0.126, 0.59, 0.121);
    line(digit, color, -0.139, 0.133, 0, 0.223, 0, 0.106);
    block(digit, color, 0, -0.239, 0, 0.34, 0.107, 0.121);
  } else {
    ring(digit, color, 0, 0, 0, 0.169, 0.063).scale.y = 1.39;
  }
  batch(digit);
  return digit;
}

function makeEffect(station, model) {
  const root = new T.Group();
  const icons = [];
  const extras = [];
  const count = { mushroom: 4, mailbox: 5, parcel: 11, robot: 3, school: 10, camera: 3 }[model];
  const colors = [0x00ba93, 0xff4567, 0x7768ed, 0xff812e];
  let scan;
  if (model === "robot") {
    scan = group(root);
    block(scan, 0x00ffd3, 0, 0, 0, 2.76, 0.09, 0.12);
    for (const side of [-1, 1]) ball(scan, 0xecffff, side * 1.36, 0, 0, 0.12);
    batch(scan);
  }
  for (let i = 0; i < count; i++) {
    let prop;
    if (model === "parcel") {
      prop = i ? icons[0].clone() : coin(root);
      if (i) root.add(prop);
    } else if (model === "school") prop = bit(root, i);
    else if (model === "mushroom" || model === "robot") {
      prop = tick(root, model === "robot" ? 0x00c6a0 : colors[i]);
    } else if (model === "mailbox" && i % 2 === 1) prop = lock(root);
    else {
      prop = letter(root, 0, 0, 0, 1, model === "mailbox" ? 0x078888 : 0x2677dc);
      batch(prop);
    }
    icons.push(prop);
  }
  for (let i = 0; i < 16; i++) {
    let piece;
    if (model === "camera") piece = ball(root, 0xffffff, 0, 0, 0, 0.087);
    else if (model === "parcel" || model === "school") {
      piece = group(root);
      ball(piece, 0xffffae, 0, 0, 0, 0.045, 0.171, 0.044);
      ball(piece, 0xfff9af, 0, 0, 0, 0.139, 0.044, 0.042);
    } else piece = block(root, colors[i % 4], 0, 0, 0, 0.104, 0.21, 0.068);
    extras.push(piece);
  }
  root.traverse((child) => {
    child.castShadow = child.receiveShadow = false;
  });
  root.visible = false;
  const clamp = (n) => Math.max(0, Math.min(1, n));
  const pulse = (t) => clamp(t * 8) * clamp((1 - t) * 5);
  function update(t) {
    root.visible = t >= 0 && t < 1;
    if (!root.visible) return;
    if (scan) {
      scan.position.set(0, 0.39 + 2.38 * Math.sin(Math.PI * clamp(t * 1.32)), 0.97);
      scan.rotation.y = station.rotation.y;
      scan.scale.setScalar(pulse(t));
    }
    icons.forEach((item, i) => {
      const lane = (2 * i) / (count - 1) - 1;
      const side = i % 2 ? -1 : 1;
      let u = clamp((t - (i / count) * 0.24) / 0.76);
      let scale = pulse(u);
      item.rotation.set(-0.42, 0, 0);
      if (model === "parcel") {
        const angle = i * 2.4;
        const spread = 0.23 + u * 2.61;
        item.position.set(
          Math.cos(angle) * spread,
          2.03 + u * (8.6 + (i % 3) * 1.23) - 10.45 * u * u,
          Math.sin(angle) * spread * 0.66 + 0.32,
        );
        item.rotation.y = u * Math.PI * 4 + i;
        item.rotation.z = Math.sin(angle) * 0.23;
        scale *= 1.15;
      } else if (model === "mailbox" || model === "camera") {
        item.position.set(
          side * (0.21 + u * 2.19),
          1.54 + u * 2.56 + 0.79 * Math.sin(u * Math.PI * 1.35 + i * 0.7),
          1.14 + 0.54 * Math.sin(Math.PI * u * 2 + i),
        );
        item.rotation.z = side * (0.22 + 0.24 * Math.cos(u * 7));
        item.rotation.y = Math.sin(5 * u + i) * 0.56;
        scale *= model === "mailbox" && i % 2 ? 1.24 : 0.91;
      } else if (model === "school") {
        const a = t * Math.PI * 2 + (i * Math.PI * 2) / count;
        item.position.set(Math.cos(a) * 2.02, 2.5 + Math.sin(a * 2) * 0.54 + t * 1.32, 1.45 * Math.sin(a));
        scale = pulse(t);
      } else if (model === "robot") {
        u = clamp((t - 0.17 - i * 0.12) / 0.58);
        item.position.set(lane * 1.48, 1.76 + u * 2.44 + Math.cos(lane * 2) * 0.38, 1.05);
        scale = pulse(u) * 1.16;
      } else {
        item.position.set(lane * 1.93, 1.63 + 2.62 * u + Math.sin(u * Math.PI), 1.1);
        item.rotation.z = -0.25 * lane;
        scale *= 1.12;
      }
      item.visible = scale > 0;
      if (item.visible) item.scale.setScalar(scale);
    });
    extras.forEach((piece, i) => {
      const angle = i * 2.4;
      const u = clamp((t - (i % 5) * 0.047) / 0.81);
      const r = 0.91 + u * 1.7;
      piece.position.set(Math.sin(angle) * r, 1.98 + (6.9 + (i % 4)) * u - 9.1 * u * u, Math.cos(angle) * r);
      if (model === "camera") piece.position.y = 4.1 - u * 3.85;
      piece.rotation.z = angle + u * 4.6;
      piece.visible = u > 0 && u < 1;
      if (piece.isGroup) piece.scale.setScalar(pulse(u) * (0.83 + Math.sin(u * 23 + i) * 0.44));
    });
  }
  return { root, update };
}

export function reactions(scene, stop) {
  const effect = makeEffect(stop.root, stop.model);
  effect.root.position.set(stop.x - stop.side * 1.33, stop.y + 0.4, stop.z + 4.26);
  scene.add(effect.root);
  return effect.update;
}
