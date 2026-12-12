import * as T from "./assets/three-r170.js";

const cream = 0xfff6dc;
const berry = 0xff7386;
const ink = 0x452c4b;
const gold = 0xffbb34;
const bark = 0xa96843;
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
    const angle = index * Math.PI / 5;
    const radius = index % 2 ? 0.55 : 1;
    star[index ? "lineTo" : "moveTo"](Math.sin(angle) * radius, Math.cos(angle) * radius);
  }
  star.closePath();
  const geometry = new T.ExtrudeGeometry(star, {
    depth: 0.22, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: 3
  });
  return shape(parent, geometry, gold, x, y, z, size, size, size);
}

// Batch identical shapes, including differently colored parts, in local coordinates.
function batch(root) {
  const batches = new Map();
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  root.traverse(mesh => {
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

function face(parent, x, y, z, scale = 1) {
  const head = group(parent, x, y, z);
  head.scale.setScalar(scale);
  for (const side of [-1, 1]) {
    ball(head, ink, side * 0.26, 0, 0, 0.073, 0.117, 0.053);
    ball(head, 0xffffff, side * 0.26 - 0.017, 0.046, 0.045, 0.023);
    ball(head, 0xff8793, side * 0.42, -0.11, -0.021, 0.106, 0.055, 0.032);
  }
  ball(head, ink, 0, -0.1, 0.017, 0.074, 0.056, 0.025);
  ball(head, berry, 0, -0.124, 0.038, 0.044, 0.022, 0.012);
  return head;
}

function leaves(parent, y, size) {
  for (const side of [-1, 1]) {
    const leaf = ball(parent, side > 0 ? 0x7acb46 : 0xb5e638, side * size * 0.6, y, 0, size, size * 0.46, size * 0.5);
    leaf.rotation.z = side * 0.57;
  }
}

export function makePlayer(scene) {
  const player = group(scene);
  const body = group(player);
  const feet = [];
  for (const side of [-1, 1]) {
    const foot = ball(player, 0xec9350, side * 0.22, 0.125, 0.09, 0.186, 0.123, 0.24);
    feet.push(foot);
    ball(body, cream, side * 0.43, 0.49, 0.02, 0.15, 0.2, 0.17).rotation.z = side * 0.45;
    ball(body, cream, side * 0.245, 1.48, -0.05, 0.16, 0.41, 0.14).rotation.z = -side * 0.27;
    ball(body, 0xffada5, side * 0.257, 1.54, 0.048, 0.085, 0.28, 0.06).rotation.z = -side * 0.27;
  }
  ball(body, cream, 0, 0.51, 0, 0.44, 0.43, 0.4);
  block(body, 0xbf723c, 0, 0.5, -0.36, 0.62, 0.58, 0.33);
  block(body, 0xf4ab4b, 0, 0.61, -0.54, 0.56, 0.24, 0.1);
  ball(body, 0x37a8ee, 0, 0.71, 0, 0.53, 0.18, 0.5);
  block(body, 0x2994df, -0.32, 0.59, 0.31, 0.17, 0.37, 0.13).rotation.z = -0.36;
  ball(body, 0xfff8ea, 0, 1.08, 0, 0.61, 0.56, 0.56);
  face(body, 0, 1.11, 0.533, 0.86);
  leaves(body, 1.72, 0.234);
  batch(body);
  // Draw a flat shape after the landscape and before the character. Only
  // the parts hidden by a tree or a building will keep the silhouette.
  const outline = new T.MeshBasicMaterial({ color: 0xfff6d0, depthTest: false, depthWrite: false });
  for (const part of [...body.children]) {
    const mask = part.clone();
    mask.instanceColor = null;
    mask.material = outline;
    mask.renderOrder = 1;
    part.renderOrder = 2;
    body.add(mask);
  }
  for (const foot of feet) foot.renderOrder = 2;
  const reward = badge(player, 0, 2.4, 0, 0.27);
  return { player, body, feet, reward };
}

// Build raised marks in the same local coordinates as the toy they sit on.
function line(root, color, x1, y1, x2, y2, z, width) {
  const bar = block(root, color, (x1 + x2) / 2, (y1 + y2) / 2, z,
    Math.hypot(x2 - x1, y2 - y1) + width * 0.5, width, width * 0.66);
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

// Keep the old model keys for saved journals.
function taskBoard(root) {
  for (const side of [-1, 1]) {
    ball(root, 0xdb375e, side * 0.56, 0.19, 0.09, 0.32, 0.2, 0.35);
    ball(root, 0xff7281, side * 1.12, 0.93, 0.04, 0.22, 0.27, 0.22);
  }
  block(root, 0xf94c71, 0, 1.12, 0, 2.27, 1.73, 1.22);
  block(root, 0xfff9f0, 0, 1.12, 0.58, 2.06, 1.5, 0.32);
  face(root, 0, 1.47, 0.749, 1.06);
  for (const [y, w, color] of [[1.01, 1.18, 0x15c7ae], [0.64, 0.8, 0xfe6686]]) {
    ball(root, color, -0.69, y, 0.756, 0.16, 0.16, 0.05);
    check(root, -0.69, y, 0.812, 0.17);
    block(root, color, -0.38 + w / 2, y, 0.75, w, 0.115, 0.066);
  }
  for (const [x, y, color] of [[-0.48, 2.29, 0xff456c], [0.48, 2.29, 0xff6648], [0, 3.08, 0xff496b]]) {
    ball(root, color, x, y, 0, 0.44);
    ball(root, 0xffbda5, x - 0.13, y + 0.25, 0.31, 0.083, 0.068, 0.06);
  }
}

function mailbox(root) {
  const teal = 0x007d78;
  for (const side of [-1, 1]) {
    block(root, teal, side * 0.45, 0.44, 0, 0.24, 0.88, 0.27);
    ball(root, teal, side * 0.45, 0.13, 0.08, 0.26, 0.14, 0.3);
  }
  block(root, 0x00c8be, 0, 1.32, 0, 1.96, 1.64, 1.44);
  block(root, 0x6bf4da, 0, 2.09, 0, 2.16, 0.28, 1.62);
  block(root, 0x184855, 0, 1.84, 0.715, 1.43, 0.178, 0.088);
  letter(root, 0, 1.58, 0.87, 1.08, teal).rotation.x = -0.38;
  face(root, 0, 0.964, 0.73, 1.05);
  // Two looping strokes form a heart over the inbox.
  for (const side of [-1, 1]) {
    const loop = ring(root, side > 0 ? 0x03dfcb : teal, side * 0.206, 2.69, 0.09 * side, 0.424, 0.111);
    loop.scale.y = 1.37;
    loop.rotation.z = -side * 0.64;
  }
  line(root, 0x03dfcb, 0.09, 2.68, 0.495, 2.68, 0.198, 0.135);
  cylinder(root, teal, 0.94, 1.8, 0, 0.075, 1.86);
  block(root, 0xff7350, 1.22, 2.59, 0, 0.63, 0.4, 0.13);
}

function parcel(root) {
  const tape = 0x048deb;
  block(root, 0xe7a65e, 0, 1.12, 0, 2.26, 1.76, 1.84);
  block(root, tape, 0, 1.986, 0, 0.62, 0.068, 1.85);
  block(root, tape, 0, 1.757, 0.92, 0.62, 0.51, 0.045);
  block(root, 0xfff8e6, -0.655, 2.01, 0.104, 0.516, 0.036, 0.832);
  for (let i = 0; i < 8; i++) {
    block(root, ink, -0.83 + i * 0.05, 2.032, 0.311, i % 3 ? 0.021 : 0.041, 0.012, 0.188);
  }
  for (let i = 0; i < 3; i++) {
    block(root, 0x916654, -0.664, 2.033, -0.156 + i * 0.1, 0.354, 0.011, 0.033);
  }
  for (const side of [-1, 1]) {
    ball(root, bark, side * 0.56, 0.18, 0.13, 0.3, 0.18, 0.37);
    ball(root, 0xf9ac4a, side * 1.14, 0.82, 0.05, 0.21, 0.26, 0.22);
    ball(root, 0x242336, side * 0.535, 1.23, 0.931, 0.096, 0.153, 0.048);
    ball(root, cream, side * 0.535 - 0.02, 1.282, 0.978, 0.032);
    ball(root, 0xff817d, side * 0.795, 1.063, 0.925, 0.108, 0.062, 0.021);
  }
  const smile = new T.Shape();
  smile.moveTo(-0.76, 0.143);
  smile.quadraticCurveTo(-0.15, -0.42, 0.65, 0.12);
  smile.quadraticCurveTo(0.04, -0.13, -0.76, 0.143);
  const arrow = new T.Shape();
  arrow.moveTo(0.43, 0.18);
  arrow.quadraticCurveTo(0.65, 0.28, 0.74, 0.19);
  arrow.quadraticCurveTo(0.77, 0.075, 0.61, -0.06);
  arrow.lineTo(0.66, 0.15);
  arrow.closePath();
  for (const path of [smile, arrow]) {
    const mark = new T.ExtrudeGeometry(path, { depth: 0.032, bevelThickness: 0.009, bevelSize: 0.012, bevelSegments: 2 });
    shape(root, mark, 0x222334, 0, 0.738, 0.925, 1, 1, 1);
  }
}

// Print both sides of the tape at texture resolution independent of screen DPI.
function printTape(root) {
  const map = texture(256, c => {
    c.fillStyle = "white";
    c.font = "bold 82px Arial, sans-serif";
    c.textAlign = "center";
    c.fillText("prime", 128, 130);
    c.beginPath();
    c.moveTo(50, 156);
    c.quadraticCurveTo(126, 222, 211, 149);
    c.quadraticCurveTo(130, 184, 50, 156);
    c.fill();
  });
  const material = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  for (const z of [-0.56, 0, 0.56, 0.949]) {
    const stamp = new T.Mesh(new T.PlaneGeometry(0.58, 0.51), material);
    if (z < 0.94) {
      stamp.rotation.x = -Math.PI / 2;
      stamp.position.set(0, 2.026, z);
    } else stamp.position.set(0, 1.76, z);
    root.add(stamp);
  }
}

function robot(root) {
  block(root, 0x6551c0, 0, 0.69, 0, 1.23, 0.93, 0.91);
  block(root, 0xe8eeff, 0, 1.63, 0, 2.06, 1.62, 1.29);
  block(root, 0x344475, 0, 1.47, 0.64, 1.87, 1.04, 0.18);
  for (const side of [-1, 1]) {
    ball(root, 0x7cf6f2, side * 0.29, 1.51, 0.74, 0.097, 0.164, 0.049);
    ball(root, 0x7963de, side * 1.045, 1.51, 0, 0.24, 0.4, 0.41);
    ball(root, 0x7963de, side * 0.43, 0.165, 0.08, 0.31, 0.17, 0.35);
  }
  [0xff657c, gold, 0x0cb9bc].forEach((color, i) => ball(root, color, -0.724 + i * 0.207, 2.184, 0.659, 0.076));
  block(root, 0x9da2cd, 0.39, 2.184, 0.65, 0.87, 0.1, 0.05);
  const icon = group(root, 0, 2.91, 0);
  cylinder(icon, 0x3a61e9, 0, 0, 0, 0.57, 0.18).rotation.x = Math.PI / 2;
  ring(icon, cream, 0, 0, 0.092, 0.51, 0.04);
  ball(icon, cream, 0, 0.263, 0.11, 0.098);
  line(icon, cream, 0, 0.12, 0, -0.104, 0.13, 0.113);
  for (const side of [-1,1]) {
    line(icon, cream, 0, 0.085, 0.33 * side, 0.15, 0.13, 0.087);
    line(icon, cream, 0, -0.035, 0.188 * side, -0.33, 0.13, 0.088);
  }
  check(root, 0, 0.56, 0.475, 0.34, 0x6dffe3);
}

function school(root) {
  const black = 0x29243b;
  block(root, 0xffbd16, 0, 0.88, 0, 2.62, 1.76, 1.58);
  block(root, black, 0, 1.72, 0, 2.81, 0.24, 1.73);
  for (const side of [-1, 1]) {
    block(root, cream, side * 0.904, 0.91, 0.795, 0.457, 0.81, 0.105);
    block(root, 0x42729d, side * 0.904, 0.91, 0.862, 0.34, 0.68, 0.051);
    block(root, cream, side * 0.904, 0.91, 0.891, 0.35, 0.055, 0.04);
  }
  block(root, 0xffdc55, 0, 1.36, 0.253, 1.19, 2.72, 1.42);
  block(root, 0xfff3ce, 0, 0.52, 0.976, 0.68, 1.04, 0.075);
  face(root, 0, 0.68, 1.02, 0.56);
  block(root, black, 0, 1.769, 0.96, 0.938, 1.01, 0.1);
  for (let i = 0; i < 4; i++) {
    line(root, 0xffd326, -0.355 + i * 0.1775, 2 - i % 2 * 0.48,
      -0.355 + (i + 1) * 0.1775, 2 - (i + 1) % 2 * 0.48, 1.032, 0.093);
  }
  cylinder(root, black, 0, 2.647, 0.22, 0.85, 0.42);
  block(root, black, 0, 2.932, 0.22, 1.99, 0.196, 1.99).rotation.y = Math.PI / 4;
  ball(root, gold, 0, 3.046, 0.22, 0.123, 0.08, 0.123);
  block(root, gold, 0.624, 3.037, 0.22, 1.25, 0.048, 0.075);
  cylinder(root, gold, 1.237, 2.737, 0.228, 0.044, 0.625);
  ball(root, gold, 1.237, 2.367, 0.228, 0.106, 0.217, 0.106);
}

function camera(root) {
  for (const side of [-1, 1]) {
    block(root, 0x2d5f8e, side * 0.46, 0.5, 0, 0.163, 1, 0.23).rotation.z = side * 0.45;
    block(root, 0xf34654, side * 0.66, 0.128, 0.08, 0.303, 0.16, 1.99);
    ball(root, 0xf34654, side * 0.66, 0.217, 1.03, 0.152, 0.107, 0.29).rotation.x = -0.57;
  }
  block(root, 0x1476aa, 0, 1.4, 0, 2.014, 1.44, 1.27);
  block(root, 0xd9faff, 0, 1.94, 0, 2.09, 0.54, 1.31);
  ball(root, 0xffffff, 0.014, 2.193, -0.013, 1.034, 0.213, 0.671);
  ring(root, 0x1e3657, 0, 1.456, 0.714, 0.548, 0.147);
  ball(root, 0x277dc6, 0, 1.456, 0.736, 0.48, 0.48, 0.184);
  ball(root, 0x8eecf4, -0.14, 1.623, 0.911, 0.115, 0.12, 0.04);
  ball(root, cream, 0.11, 1.355, 0.913, 0.051);
  block(root, 0x232c49, -0.757, 2.426, 0.542, 0.64, 1.176, 0.487);
  for (const y of [2.19, 2.69]) ball(root, 0x19233a, -0.757, y, 0.794, 0.235, 0.235, 0.104);
}

export function makeStation(scene, stop) {
  const root = group(scene, stop.x, 0, stop.z);
  root.rotation.y = -stop.x * 0.059;
  const build = { mushroom: taskBoard, mailbox, parcel, robot, school, camera };
  build[stop.model](root);
  batch(root);
  if (stop.model === "parcel") printTape(root);
  return root;
}

let seed = 471;
function random() {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 4294967296;
}

function texture(size, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  draw(canvas.getContext("2d"), size);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

const shadowMap = texture(128, context => {
  const shade = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  shade.addColorStop(0, "#4e352bd1");
  shade.addColorStop(0.52, "#572e2670");
  shade.addColorStop(1, "#57342500");
  context.fillStyle = shade;
  context.fillRect(0, 0, 128, 128);
});

export function shadow(scene, x, z, radius) {
  const shade = new T.Mesh(new T.PlaneGeometry(radius * 2, radius * 2),
    new T.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, opacity: 0.56 }));
  shade.rotation.x = -Math.PI / 2;
  shade.position.set(x, 0.018, z);
  scene.add(shade);
  return shade;
}

function grassMap(stops) {
  return texture(2048, (context, size) => {
    const scale = size / 22;
    context.translate(size / 2, size / 2);
    context.scale(scale, scale);
    context.fillStyle = "#a4db61";
    context.fillRect(-11, -11, 22, 22);
    for (let i = 0; i < 5000; i++) {
      context.fillStyle = random() < 0.5 ? "#7dc2525c" : "#d9ef784a";
      context.beginPath();
      context.ellipse(22 * random() - 11, 22 * random() - 11, random() * 0.14 + 0.025, random() * 0.072, random(), 0, 2 * Math.PI);
      context.fill();
    }
    const path = new Path2D();
    path.arc(0, 0, 5.6, 0, 2 * Math.PI);
    for (const {x, z} of stops) {
      path.moveTo(0, 0);
      path.quadraticCurveTo(x / 2 + z * 0.08, z / 2 - x * 0.07, x, z);
    }
    path.moveTo(0, 0);
    path.bezierCurveTo(-1, 3, 1.6, 6, 0.5, 11);
    context.lineCap = "round";
    for (const [width, color] of [[1.96, "#dae579"], [1.72, "#f2ce83"], [1.57, "#ffe19c"]]) {
      context.lineWidth = width;
      context.strokeStyle = color;
      context.stroke(path);
      context.fillStyle = color;
      for (const {x, z} of [...stops, { x: 0, z: 0 }]) {
        context.beginPath();
        context.arc(x, z, width * 0.5 + (x ? 0.7 : 1.22), 0, Math.PI * 2);
        context.fill();
      }
    }
    for (let i = 0; i < 1800; i++) {
      const x = 22 * random() - 11;
      const z = 22 * random() - 11;
      if (!context.isPointInStroke(path, (x + 11) * scale, (z + 11) * scale)) continue;
      context.fillStyle = random() < 0.5 ? "#efbd76a0" : "#fff0bf";
      context.beginPath();
      context.ellipse(x, z, random() * 0.09 + 0.03, 0.045, random(), 0, 2 * Math.PI);
      context.fill();
    }
  });
}

function tree(root, x, z, scale, variety) {
  const trunk = group(root, x, 0, z);
  trunk.scale.setScalar(scale);
  cylinder(trunk, bark, 0, 0.65, 0, 0.24, 1.3);
  if (variety === 1) {
    for (let level = 0; level < 3; level++) {
      const radius = 1.04 - level * 0.2;
      ball(trunk, [0x289879, 0x45ba78, 0x78d477][level], 0, 1.18 + level * 0.66, 0, radius, 0.86, radius);
    }
  } else {
    const color = variety === 2 ? 0xff9bb6 : 0x6dce59;
    ball(trunk, color, 0, 2.12, 0, 1.04, 1.19, 1);
    for (let index = 0; index < 5; index++) {
      const a = index * Math.PI * 0.4;
      const cx = Math.sin(a), cz = Math.cos(a);
      ball(trunk, color, cx * 0.63, 1.69, cz * 0.63, 0.66, 0.72, 0.66);
      if (index % 2 === 0) ball(trunk, variety === 2 ? 0xffd8be : 0xff7246, cx * 1.19, 1.99, cz * 1.19, 0.155);
    }
  }
}

function flower(root, x, z) {
  const bloom = group(root, x, 0.16, z);
  const color = [cream, 0xff7b9b, 0xffde43, 0xa683fb][Math.floor(random() * 4)];
  bloom.rotation.x = -0.68 - random() * 0.5;
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4;
    ball(bloom, color, Math.cos(a) * 0.112, Math.sin(a) * 0.112, 0, 0.086, 0.086, 0.063);
  }
  ball(bloom, gold, 0, 0, 0.052, 0.08);
}

function fence(root, x, z, angle) {
  const row = group(root, x, 0, z);
  row.rotation.y = angle;
  for (let i = -1; i <= 1; i++) {
    block(row, 0xffe4a1, i * 0.67, 0.36, 0, 0.16, 0.73, 0.18);
  }
  for (const y of [0.23, 0.54]) block(row, 0xe4a55a, 0, y, -0.08, 1.9, 0.13, 0.12);
}

export function makeIsland(scene, stops, obstacles) {
  scene.background = new T.Color(0x9ee8fc);
  scene.fog = new T.Fog(0xb9edfc, 24, 54);
  scene.add(new T.HemisphereLight(0xfff9f3, 0xffe2ed, 1.79));
  const sun = new T.DirectionalLight(0xfff0d6, 2.04);
  sun.position.set(-8, 15, 6);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.2, far: 40 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.034;
  sun.shadow.radius = 3;
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  scene.add(sun);

  const land = new T.Mesh(new T.CircleGeometry(11, 128), new T.MeshLambertMaterial({ map: grassMap(stops) }));
  land.rotation.x = -Math.PI / 2;
  land.receiveShadow = true;
  scene.add(land);
  const scenery = group(scene);
  cylinder(scenery, 0x8dce56, 0, -0.23, 0, 11, 0.445);
  cylinder(scenery, 0xffcb80, 0, -0.61, 0, 11.26, 0.63);
  ring(scenery, 0xffde9c, 0, -0.71, 0, 11.17, 0.39).rotation.x = Math.PI / 2;
  const sea = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshBasicMaterial({ color: 0x58d7e4 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.89;
  scene.add(sea);
  const foam = ring(scene, 0xccfff5, 0, -0.917, 0, 11.75, 0.14);
  foam.rotation.x = Math.PI / 2;
  foam.castShadow = false;

  const background = group(scene);
  for (let n = 0; n < 260; n++) {
    const x = random() * 63 - 31.5, z = random() * 41 - 29;
    if (Math.hypot(x, z) < 11.95) continue;
    ball(background, n % 3 ? 0x84ebef : 0xd3fff3, x, -0.896, z, 0.13 + random() * 0.34, 0.022, 0.058);
  }
  for (const [x, z, s] of [[-15,-9,1.24],[13,-12,1.32],[-6,-18,1],[4,-23,1.36],[-21,0,1],[21,1,1]]) {
    const island = group(background, x, -0.91, z);
    island.scale.setScalar(s);
    ball(island, 0xffe4a8, 0, 0, 0, 3.3, 0.6, 2.54);
    ball(island, 0x6bd489, 0, 0.18, 0, 2.66, 1.08, 1.86);
    tree(island, -0.6, 0, 0.86, 1);
    tree(island, 0.86, -0.18, 0.67, 0);
  }
  for (let i = 0; i < 17; i++) {
    const x = random() * 75 - 37, y = random() * 5 + 1.65, z = -18 - random() * 15;
    for (let j = -1; j <= 1; j++) {
      ball(background, 0xffffff, x + j * 1.58, y, z, 2, j ? 0.91 : 1.49, 1.14);
    }
  }
  batch(background);
  for (const mesh of background.children) mesh.castShadow = false;

  for (const [x, z, size, kind] of [
    [-8.65,-4.65,0.92,0],[-7.3,-6.63,0.78,1],[-5.2,-8.6,0.95,2],
    [-1.8,-9.26,1.07,1],[0.35,-8.98,0.88,0],[2.06,-9.44,0.65,1],
    [6,-7.65,1.08,0],[7.8,-5.93,0.84,2],[9.5,-2.98,0.9,1],
    [-9.82,0.73,0.87,2],[9.71,1.2,1.06,0],[-8.32,4.84,0.83,1],
    [8.22,5.02,0.87,1],[-6.47,7.0,0.66,0],[6.4,7.4,0.72,2],
    [-3.26,9.16,0.69,1],[3.28,9.28,0.67,0]
  ]) {
    tree(scenery, x, z, size, kind);
    obstacles.push({x, z, r: size * 0.52 + 0.32});
    shadow(scene, x, z, 1.23 * size);
  }
  for (const [x,z,yaw] of [[-6.1,-5.22,-0.83],[6.2,-5,0.82],[-7.7,2.57,1.3],[7.8,2.62,-1.3],[-2.6,7.58,-0.26],[3.3,7.48,0.3]]) {
    fence(scenery, x, z, yaw);
    for (const end of [-0.64,0,0.64]) obstacles.push({x:x+end*Math.cos(yaw),z:z-end*Math.sin(yaw),r:0.49});
  }
  for (let i = 0; i < 92; i++) {
    const angle = random() * Math.PI * 2;
    const r = 8.4 + random() * 2.38;
    const x = r * Math.cos(angle), z = r * Math.sin(angle);
    if (Math.abs(x) < 1.52 && z > 0) continue;
    if (i % 3 === 0) {
      ball(scenery, 0x58bd68, x, 0.12, z, 0.56, 0.5, 0.48);
      ball(scenery, 0x83d451, x + 0.32, 0.1, z + 0.16, 0.47, 0.39, 0.44);
    } else flower(scenery, x, z);
  }
  for (let i = 0; i < 225; i++) {
    const x = random() * 18 - 9, z = random() * 18 - 9;
    const r = Math.hypot(x, z);
    if (r > 9 || r < 2.2 || Math.abs(r - 5.6) < 1 || (z > 0 && Math.abs(x - 0.38) < 1.38)) continue;
    if (stops.some(stop => Math.hypot(x - stop.x, z - stop.z) < 1.77)) continue;
    if (i % 3 === 0) {
      flower(scenery, x, z);
      flower(scenery, x + 0.35, z + 0.26);
    } else {
      for (const side of [-1, 1]) {
        ball(scenery, 0x7ec33c, x + side * 0.05, 0.084, z, 0.06, 0.16, 0.05).rotation.z = -side * 0.52;
      }
    }
  }
  batch(scenery);
  return foam;
}

// Each station owns one reusable set of props. They stay outside the station
// hit boxes, so a flying letter or coin can't intercept a click on the ground.
function coin(parent) {
  const token = group(parent);
  cylinder(token, 0xff9e0e, 0, 0, 0, 0.286, 0.10).rotation.x = Math.PI / 2;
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
  let scan, red, green;
  if (model === "camera") {
    red = ball(station, 0xff292f, -0.757, 2.69, 0.864, 0.192, 0.192, 0.092);
    green = ball(station, 0x087d6c, -0.757, 2.19, 0.864, 0.192, 0.192, 0.092);
  }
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
  root.traverse(child => { child.castShadow = child.receiveShadow = false; });
  root.visible = false;
  const clamp = n => Math.max(0, Math.min(1, n));
  const pulse = t => clamp(t * 8) * clamp((1 - t) * 5);
  function update(t) {
    root.visible = t >= 0 && t < 1;
    if (green) {
      const clear = t > 0.18 && t < 0.97;
      green.material.color.set(clear ? 0x31ff83 : 0x087d6c);
      green.material.emissive.set(clear ? 0x00c43a : 0x000000);
      red.material.color.set(clear ? 0x6c2335 : 0xff292f);
    }
    if (!root.visible) return;
    if (scan) {
      scan.position.set(0, 0.39 + 2.38 * Math.sin(Math.PI * clamp(t * 1.32)), 0.97);
      scan.rotation.y = station.rotation.y;
      scan.scale.setScalar(pulse(t));
    }
    icons.forEach((item, i) => {
      const lane = 2 * i / (count - 1) - 1;
      const side = i % 2 ? -1 : 1;
      let u = clamp((t - i / count * 0.24) / 0.76);
      let scale = pulse(u);
      item.rotation.set(-0.42, 0, 0);
      if (model === "parcel") {
        const angle = i * 2.4;
        const spread = 0.23 + u * 2.61;
        item.position.set(Math.cos(angle) * spread, 2.03 + u * (8.6 + i % 3 * 1.23) - 10.45 * u * u,
          Math.sin(angle) * spread * 0.66 + 0.32);
        item.rotation.y = u * Math.PI * 4 + i;
        item.rotation.z = Math.sin(angle) * 0.23;
        scale *= 1.15;
      } else if (model === "mailbox" || model === "camera") {
        item.position.set(side * (0.21 + u * 2.19), 1.54 + u * 2.56 + 0.79 * Math.sin(u * Math.PI * 1.35 + i * 0.7),
          1.14 + 0.54 * Math.sin(Math.PI * u * 2 + i));
        item.rotation.z = side * (0.22 + 0.24 * Math.cos(u * 7));
        item.rotation.y = Math.sin(5 * u + i) * 0.56;
        scale *= model === "mailbox" && i % 2 ? 1.24 : 0.91;
      } else if (model === "school") {
        const a = t * Math.PI * 2 + i * Math.PI * 2 / count;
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
      piece.position.set(Math.sin(angle) * r, 1.98 + (6.9 + i % 4) * u - 9.1 * u * u, Math.cos(angle) * r);
      if (model === "camera") piece.position.y = 4.1 - u * 3.85;
      piece.rotation.z = angle + u * 4.6;
      piece.visible = u > 0 && u < 1;
      if (piece.isGroup) piece.scale.setScalar(pulse(u) * (0.83 + Math.sin(u * 23 + i) * 0.44));
    });
  }
  return {root, update};
}

export function reactions(scene, stop) {
  const effect = makeEffect(stop.root, stop.model);
  effect.root.position.set(stop.x, 0, stop.z);
  scene.add(effect.root);
  return effect.update;
}
