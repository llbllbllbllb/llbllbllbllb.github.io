import * as T from "./assets/three-r170.js?v=3";

import { bunny } from "./plush.js?v=7";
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
  return bunny(scene, badge, makeCrown);
}

function makeCrown(head) {
  const crown = group(head, 0, 0.593, 0.157);
  crown.rotation.x = 0.13;
  cylinder(crown, 0xffad15, 0, 0.067, 0, 0.342, 0.157);
  for (const h of [0, 0.134])
    ring(crown, 0xffdf4a, 0, h, 0, 0.344, 0.03).rotation.x = Math.PI / 2;
  const tip = new T.CylinderGeometry(0.024, 0.179, 0.293, 5);
  for (let i = 0; i < 6; i++) {
    const pivot = group(crown);
    pivot.rotation.y = i * Math.PI / 3;
    shape(pivot, tip, 0xffca16, 0, 0.215, 0.283, 1, 1, 0.48).rotation.x = 0.34;
    ball(pivot, 0xffed8a, 0, 0.359, 0.337, 0.046);
    ball(pivot, i % 2 ? 0x11bfcf : 0xff315c, 0, 0.104, 0.336, 0.057, 0.081, 0.041);
  }
  batch(crown);
  crown.visible = false;
  return crown;
}

// Each landmark has its own silhouette. Batch the little details once and
// share the geometry between visitors of the same kind.
function critterModel(model) {
  const body = new T.Group();
  const dark = 0x26213f, gold = 0xffb42d, mint = 0x00c6a0;
  const sides = [-1, 1];
  function eyes(z, iris, pupil, curve = 0) {
    for (const s of sides) {
      const eye = group(body, s * 0.236, 0.804, z);
      eye.rotation.y = s * curve;
      ball(eye, 0xfff9ed, 0, 0, 0, 0.157, 0.175, 0.074);
      ball(eye, iris, -s * 0.012, 0, 0.05, 0.118, 0.136, 0.055);
      ball(eye, pupil, -s * 0.014, 0.018, 0.085, 0.085, 0.096, 0.036);
      // Keep the catchlights on the same side in both eyes.
      ball(eye, 0xffffff, -0.044, 0.066, 0.114, 0.04, 0.041, 0.017);
      ball(eye, cream, 0.037, -0.039, 0.108, 0.018);
      ball(eye, 0xff9a9d, s * 0.129, -0.207, -0.006, 0.085, 0.043, 0.037);
    }
  }
  const joints = [];
  function wings(color) {
    for (const s of sides) {
      const wing = new T.Group();
      wing.name = "wing";
      for (let i = 0; i < 4; i++) {
        const x = s * (0.137 + 0.083 * i), y = 0.129 * i;
        const angle = s * (0.12 + 0.155 * i);
        ball(wing, color, x, y, 0, 0.313, 0.124, 0.108).rotation.z = angle;
        ball(wing, model === "camera" ? 0x8980ff : 0xffd676, x, y + 0.04, 0.086, 0.23, 0.033, 0.026).rotation.z = angle;
      }
      ball(wing, model === "camera" ? 0x37489a : 0xffc143, 0, 0.093, 0.044, 0.123);
      batch(wing);
      wing.position.set(s * 0.62, 0.526, -0.078);
      joints.push(wing);
    }
  }
  if (model === "school") {
    // Night owl in Waterloo's black and gold.
    ball(body, 0x7240b5, 0, 0.72, 0, 0.69, 0.65, 0.58);
    ball(body, 0xb78deb, 0, 0.5, 0.37, 0.45, 0.39, 0.22);
    for (const s of sides) {
      ball(body, 0x522688, s * 0.615, 0.56, 0, 0.18, 0.37, 0.22).rotation.z = s * 0.42;
      ball(body, cream, s * 0.27, 0.84, 0.464, 0.267, 0.28, 0.11);
      ring(body, dark, s * 0.27, 0.84, 0.54, 0.241, 0.038);
      ball(body, dark, s * 0.232, 0.83, 0.566, 0.102, 0.127, 0.045);
      ball(body, cream, s * 0.232 - 0.032, 0.875, 0.61, 0.03);
      line(body, dark, s * 0.05, 0.92, s * 0.41, 1.073, 0.6, 0.076);
    }
    // Brass spectacle rims, scalloped breast feathers, toes and a bow tie.
    for (const s of sides) {
      ring(body, 0xffc448, s * 0.27, 0.84, 0.565, 0.218, 0.016);
      ball(body, 0xffd069, s * 0.125, 0.426, 0.596, 0.144, 0.105, 0.061).rotation.z = s * 0.19;
      for (let i = 0; i < 3; i++) {
        ball(body, 0xaf87fa, s * (0.519 + i * 0.067), 0.474 + i * 0.072, 0.191, 0.063, 0.145, 0.041).rotation.z = s * 0.44;
        ball(body, gold, s * (0.234 + i * 0.102), 0.107, 0.342, 0.064, 0.062, 0.107);
      }
    }
    ball(body, 0xff6633, 0, 0.427, 0.642, 0.078);
    ball(body, gold, 0, 0.636, 0.596, 0.101, 0.144, 0.109);
    cylinder(body, dark, 0, 1.277, 0, 0.43, 0.21);
    block(body, dark, 0, 1.416, 0, 1.15, 0.1, 1.15).rotation.y = Math.PI / 4;
    ball(body, gold, 0, 1.495, 0, 0.073);
    block(body, gold, 0.34, 1.473, 0.033, 0.69, 0.038, 0.048);
    cylinder(body, gold, 0.68, 1.228, 0.07, 0.036, 0.438);
    ball(body, gold, 0.68, 1.044, 0.07, 0.088, 0.127, 0.088);
  } else if (model === "camera") {
    // A flying camera with a blue glass iris.
    wings(0x5144ae);
    block(body, 0x253870, 0, 0.73, 0, 1.41, 0.95, 0.82);
    block(body, 0x65defa, 0, 1.215, 0, 0.69, 0.233, 0.46);
    ball(body, 0xff4f46, 0.51, 1.021, 0.42, 0.084);
    for (const [r, z, color] of [[0.51, 0.43, dark], [0.42, 0.53, 0x65defa], [0.337, 0.628, 0x0262ab], [0.23, 0.72, dark]])
      cylinder(body, color, 0, 0.723, z, r, 0.14).rotation.x = Math.PI / 2;
    // Focus marks, shutter dial and a raised iris.
    block(body, 0x132955, 0, 1.209, 0.21, 0.49, 0.146, 0.126);
    block(body, 0xc3faff, 0, 1.212, 0.287, 0.308, 0.087, 0.041);
    cylinder(body, 0xff595f, -0.493, 1.237, 0, 0.11, 0.094);
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8;
      block(body, i % 4 ? 0x176695 : cream, Math.sin(a) * 0.384, 0.723 + Math.cos(a) * 0.384,
        0.606, 0.031, i % 4 ? 0.04 : 0.077, 0.028).rotation.z = -a;
    }
    ball(body, 0x152347, 0, 0.723, 0.791, 0.215, 0.215, 0.065);
    ball(body, cream, -0.119, 0.85, 0.85, 0.088);
    ball(body, 0x69f9fc, 0.091, 0.65, 0.858, 0.044);
  } else if (model === "robot") {
    // Accessibility studio bot with a raised human figure on its chest.
    block(body, 0x8a6fdc, 0, 0.466, 0, 0.94, 0.66, 0.74);
    block(body, 0xe5eaff, 0, 1.06, 0, 1.45, 0.82, 0.88);
    block(body, dark, 0, 1.06, 0.392, 1.19, 0.586, 0.26);
    cylinder(body, dark, 0, 1.557, 0, 0.041, 0.21);
    ball(body, mint, 0, 1.673, 0, 0.112);
    ball(body, cream, 0, 0.541, 0.404, 0.068);
    for (const s of sides) {
      for (let i = 0; i < 3; i++)
        block(body, 0x5c4d94, s * 0.51, 0.957 + 0.078 * i, 0.532, 0.051, 0.032, 0.023);
      ball(body, 0x6c59b6, s * 0.636, 0.435, 0.197, 0.218, 0.189, 0.167);
      ball(body, 0x8dfff2, s * 0.636, 0.44, 0.351, 0.103, 0.096, 0.043);
      block(body, 0xc2faff, s * 0.338, 0.94, 0.529, 0.092, 0.043, 0.027);
      block(body, 0x3cffe4, s * 0.218, 1.06, 0.536, 0.113, 0.244, 0.042);
      ball(body, 0x8262ce, s * 0.72, 1.05, 0, 0.149, 0.244, 0.265);
      ball(body, mint, s * 0.59, 0.475, 0.14, 0.195);
      line(body, cream, 0, 0.403, s * 0.174, 0.451, 0.401, 0.051);
      line(body, cream, 0, 0.403, s * 0.112, 0.239, 0.401, 0.051);
    }
  } else if (model === "parcel") {
    block(body, 0xe58a39, 0, 0.775, 0, 1.37, 1.184, 1.084);
    block(body, 0x333449, 0, 1.209, 0, 0.287, 0.339, 1.103);
    block(body, cream, -0.397, 1.13, 0.545, 0.314, 0.207, 0.025).rotation.z = 0.12;
    for (const s of sides) {
      block(body, 0xffb356, s * 0.569, 1.38, -0.107, 0.615, 0.083, 0.829).rotation.z = s * 0.45;
      ball(body, 0x784324, s * 0.684, 0.594, 0.089, 0.144, 0.221, 0.224);
      line(body, dark, 0, 0.419, s * 0.175, 0.479, 0.56, 0.05);
    }
    // Printed packing label, corrugated flap edges and taped corners.
    for (let i = 0; i < 7; i++) {
      block(body, dark, -0.492 + i * 0.032, 1.13 + i * 0.004, 0.562, i % 2 ? 0.009 : 0.021, 0.11, 0.014);
    }
    for (const s of sides) {
      block(body, 0xbc5e27, s * 0.575, 1.378, 0.313, 0.61, 0.044, 0.025).rotation.z = s * 0.45;
      block(body, 0xffcb73, s * 0.574, 0.321, 0.526, 0.162, 0.153, 0.059);
      for (const y of [0.448, 0.525, 0.602])
        block(body, 0xffc078, s * 0.694, y, -0.23, 0.018, 0.028, 0.289);
    }
    eyes(0.549, 0xd67b23, 0x713627);
  } else if (model === "mailbox") {
    wings(cream);
    ball(body, 0x007c70, 0, 0.746, 0, 0.686, 0.68, 0.484);
    block(body, mint, 0, 0.716, 0.306, 1.355, 0.896, 0.457);
    for (const s of sides) line(body, cream, 0, 0.522, s * 0.606, 1.066, 0.55, 0.081);
    ball(body, 0xffb72d, 0, 0.498, 0.588, 0.113);
    ring(body, 0xffdf8c, 0, 0.5, 0.647, 0.121, 0.026);
    ball(body, 0xff5645, 0, 0.5, 0.702, 0.085, 0.085, 0.037);
    block(body, 0x16455d, 0, 1.255, 0.11, 0.092, 0.612, 0.118);
    block(body, 0xff5c45, 0.167, 1.495, 0.11, 0.406, 0.24, 0.134);
    for (const s of sides) {
      line(body, 0x006e69, s * 0.608, 0.339, s * 0.287, 0.56, 0.549, 0.046);
      for (let i = 0; i < 3; i++)
        block(body, i % 2 ? cream : 0x165191, s * (0.271 + 0.107 * i), 0.328, 0.538, 0.074, 0.063, 0.029).rotation.z = -0.42;
    }
    eyes(0.562, 0x23baf1, 0x175889);
  } else if (model === "mushroom") {
    // A task sprite carrying a three-berry crown and a completed task.
    ball(body, 0xbb2762, 0, 0.661, 0, 0.656, 0.596, 0.51);
    ball(body, 0xff645b, 0, 0.676, 0.265, 0.558, 0.459, 0.268);
    for (const s of sides) {
      ball(body, 0xff647b, s * 0.414, 1.149, 0, 0.34);
      ball(body, 0xff9c74, s * 0.65, 0.529, 0, 0.178);
    }
    ball(body, 0xff9351, 0, 1.588, 0, 0.301);
    for (const s of sides) {
      ball(body, 0x40b886, s * 0.561, 1.438, -0.07, 0.119, 0.268, 0.08).rotation.z = -s * 0.88;
      ball(body, 0xffc39c, s * 0.414 - 0.092, 1.259, 0.299, 0.077, 0.052, 0.033);
      for (let i = 0; i < 3; i++)
        ball(body, cream, s * (0.245 + 0.075 * i), 1.084, 0.328, 0.023);
    }
    ball(body, 0xffebaa, -0.089, 1.682, 0.267, 0.072, 0.055, 0.03);
    ring(body, 0xffc465, 0, 0.455, 0.509, 0.194, 0.023);
    check(body, 0, 0.455, 0.532, 0.265);
    eyes(0.502, 0xb66cee, 0x692b74, 0.25);
  }
  for (const s of sides) ball(body, model === "school" ? gold : dark, s * 0.339, 0.16, 0.122, 0.244, 0.156, 0.274);
  batch(body);
  for (const wing of joints) body.add(wing);
  return body;
}

const critters = new Map();
export function makeCritter(model) {
  if (!critters.has(model)) critters.set(model, critterModel(model));
  return critters.get(model).clone();
}

export function makeNova(scene) {
  const wave = group(scene);
  for (const [radius, thickness, color] of [[1, 0.019, 0x48fff8], [0.91, 0.009, 0xffffff]]) {
    const hoop = ring(wave, color, 0, 0, 0, radius, thickness);
    hoop.rotation.x = Math.PI / 2;
    hoop.material = new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false });
  }
  const spark = badge(wave, 0, 0, 0, 0.05);
  spark.material = new T.MeshBasicMaterial({color: 0xd7ffff, transparent: true, depthWrite: false});
  for (let i = 1; i < 12; i++) wave.add(spark.clone());
  wave.children.slice(2).forEach((star, i) => {
    const a = i * Math.PI / 6;
    star.position.set(0.964 * Math.cos(a), 0.04, 0.964 * Math.sin(a));
    star.rotation.z = a;
  });
  wave.visible = false;
  return wave;
}

export function makeSpin(scene) {
  const sweep = group(scene);
  // Two tapered ribbons trace the reach of the bunny's outstretched paws.
  for (const side of [0, Math.PI]) {
    const arc = group(sweep);
    arc.rotation.y = side;
    for (const [radius, width, color] of [[1.84, 0.28, 0xffb11e], [1.99, 0.115, 0xfffdcf]]) {
      const points = [], indices = [];
      for (let i = 0; i <= 32; i++) {
        const t = i / 32, a = 2.58 * t, w = width * Math.sin(t * Math.PI);
        for (const s of [-1, 1]) {
          const r = radius + s * w;
          points.push(r * Math.sin(a), 0.32 * t - s * w * 0.38, r * Math.cos(a));
        }
        const j = i * 2;
        if (i) indices.push(j - 2, j - 1, j, j, j - 1, j + 1);
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute("position", new T.BufferAttribute(new Float32Array(points), 3));
      geometry.setIndex(indices);
      arc.add(new T.Mesh(geometry, new T.MeshBasicMaterial({ color, side: T.DoubleSide })));
    }
    badge(arc, 1.12, 0.33, -1.56, 0.21);
  }
  const burst = group(scene);
  const spark = badge(burst, 0, 0, 0, 1);
  for (let i = 1; i < 8; i++) burst.add(spark.clone());
  sweep.visible = burst.visible = false;
  return { sweep, burst };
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

export { group, shape, ball, block, cylinder, ring, badge, batch, line };
