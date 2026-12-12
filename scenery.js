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

function mushroom(root) {
  cylinder(root, 0xffedc3, 0, 0.81, 0, 0.98, 1.62);
  ball(root, 0xffe6b7, 0, 1.53, 0, 1.44, 0.29, 1.44);
  ball(root, 0xf54f75, 0, 1.76, 0, 1.48, 0.91, 1.48);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    ball(root, 0xffb5ad, Math.sin(angle) * 1.06, 2.31, Math.cos(angle) * 1.06, 0.225, 0.129, 0.225);
  }
  block(root, 0xbc5e53, 0, 0.59, 0.9, 0.89, 1.19, 0.25);
  ball(root, 0xbc5e53, 0, 1.08, 0.9, 0.446, 0.39, 0.127);
  for (const side of [-1, 1]) {
    ball(root, 0x69cde6, side * 0.73, 0.88, 0.63, 0.235);
    ball(root, gold, side * 0.73, 0.88, 0.59, 0.27);
  }
  face(root, 0, 0.92, 1.043, 0.69);
  ball(root, gold, 0.27, 0.36, 1.07, 0.07);
  leaves(root, 2.82, 0.43);
}

function mailbox(root) {
  for (const side of [-1, 1]) {
    block(root, bark, side * 0.45, 0.44, 0, 0.24, 0.88, 0.27);
    ball(root, 0x159e9e, side * 0.45, 0.13, 0.08, 0.26, 0.14, 0.3);
  }
  block(root, 0x21b8b2, 0, 1.32, 0, 1.84, 1.56, 1.36);
  block(root, 0x84f0d0, 0, 2.03, 0, 2.02, 0.34, 1.55);
  block(root, 0x365564, 0, 1.67, 0.683, 1.24, 0.178, 0.088);
  block(root, cream, 0, 1.57, 0.78, 0.92, 0.35, 0.07).rotation.x = -0.36;
  ball(root, berry, 0, 1.58, 0.84, 0.075);
  face(root, 0, 1.03, 0.69);
  cylinder(root, bark, 0.72, 2.44, -0.2, 0.056, 0.96);
  block(root, berry, 1, 2.74, -0.2, 0.61, 0.38, 0.12);
  ball(root, gold, 0.72, 2.98, -0.2, 0.103);
}

function parcel(root) {
  block(root, 0xe79a4e, 0, 1.01, 0, 1.91, 1.63, 1.6);
  block(root, 0xffc166, 0, 1.68, 0, 2.02, 0.41, 1.71);
  block(root, cream, 0, 1.83, 0, 0.4, 0.14, 1.75);
  block(root, cream, 0, 1.61, 0.853, 0.4, 0.48, 0.05);
  face(root, 0, 0.98, 0.808, 1.2);
  for (const side of [-1, 1]) {
    ball(root, bark, side * 0.48, 0.18, 0.13, 0.3, 0.18, 0.37);
    ball(root, 0xf9ac4a, side * 1, 0.77, 0.05, 0.21, 0.26, 0.22);
    ring(root, 0xff7058, side * 0.225, 2.08, 0, 0.218, 0.072).scale.y = 0.78;
  }
  ball(root, 0xff6954, 0, 2.02, 0, 0.15);
}

function robot(root) {
  ball(root, 0xae8aff, 0, 0.69, 0, 0.72, 0.65, 0.66);
  block(root, 0xeadbff, 0, 1.51, 0, 1.88, 1.25, 1.43);
  block(root, 0x564584, 0, 1.54, 0.67, 1.52, 0.89, 0.25);
  for (const side of [-1, 1]) {
    ball(root, 0x7cf6f2, side * 0.304, 1.56, 0.82, 0.095, 0.16, 0.042);
    ball(root, 0x9962ea, side * 0.97, 1.45, 0, 0.246, 0.42, 0.41);
    ball(root, 0x9578e2, side * 0.43, 0.165, 0.08, 0.31, 0.17, 0.35);
  }
  cylinder(root, ink, 0, 2.32, 0, 0.05, 0.47);
  ball(root, 0xff87af, 0, 2.6, 0, 0.189);
  badge(root, 0, 0.58, 0.67, 0.2);
}

function school(root) {
  block(root, 0xfba479, 0, 0.77, 0, 2.53, 1.53, 1.5);
  block(root, 0x587cd2, 0, 1.55, 0, 2.85, 0.31, 1.86);
  for (const side of [-1, 1]) {
    block(root, cream, side * 0.86, 0.91, 0.756, 0.42, 0.62, 0.092);
    block(root, 0x539bbd, side * 0.86, 0.91, 0.811, 0.31, 0.49, 0.04);
  }
  block(root, 0xffd160, 0, 1.16, 0.32, 1.09, 2.3, 1.18);
  block(root, 0x975040, 0, 0.49, 0.935, 0.52, 0.98, 0.075);
  ball(root, cream, 0, 1.63, 0.933, 0.42, 0.42, 0.08);
  face(root, 0, 1.66, 1.022, 0.61);
  block(root, 0x4562a8, 0, 2.39, 0.32, 1.45, 0.24, 1.46);
  shape(root, new T.CylinderGeometry(0.11, 0.9, 0.8, 4), 0x6288de, 0, 2.88, 0.32, 1, 1, 1).rotation.y = Math.PI / 4;
  ball(root, gold, 0, 3.34, 0.32, 0.14);
}

function camera(root) {
  for (const side of [-1, 1]) {
    block(root, bark, side * 0.46, 0.5, 0, 0.163, 1, 0.23).rotation.z = side * 0.45;
    ball(root, 0xdd6b54, side * 0.69, 0.11, 0, 0.226, 0.11, 0.27);
  }
  block(root, 0xff8861, 0, 1.49, 0, 2.08, 1.42, 1.19);
  block(root, 0xffeda9, 0, 1.9, 0, 2.11, 0.59, 1.24);
  block(root, 0xffe991, 0, 2.28, 0, 0.81, 0.43, 0.81);
  cylinder(root, 0xe35556, 0.7, 2.26, 0, 0.17, 0.16);
  ring(root, 0x563c70, 0, 1.48, 0.654, 0.53, 0.137);
  ball(root, 0x29649c, 0, 1.48, 0.696, 0.48, 0.48, 0.18);
  ball(root, 0x8eecf4, -0.14, 1.64, 0.866, 0.115, 0.12, 0.04);
  ball(root, cream, 0.11, 1.4, 0.878, 0.051);
  ball(root, 0x593850, -0.75, 1.97, 0.62, 0.085);
}

export function makeStation(scene, stop) {
  const root = group(scene, stop.x, 0, stop.z);
  root.rotation.y = -stop.x * 0.075;
  const build = { mushroom, mailbox, parcel, robot, school, camera };
  build[stop.model](root);
  batch(root);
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
