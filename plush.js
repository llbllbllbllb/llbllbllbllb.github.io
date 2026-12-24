import * as T from "./assets/three-r170.js?v=3";

// Shaped fabric panels and guard hairs use the same vertex dyes and lighting.
const wool = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
wool.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <opaque_fragment>",
    `
    float nap = pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.), 2.5);
    outgoingLight += nap * (0.12 + 0.36 * max(0., normal.y - normal.x * 0.65))
                   * (0.24 + diffuseColor.rgb) * vec3(1.,0.84,0.66);
    #include <opaque_fragment>`,
  );
};
const fibers = wool.clone();
fibers.onBeforeCompile = (shader) => {
  wool.onBeforeCompile(shader);
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <normal_fragment_begin>",
    "#include <normal_fragment_begin>\n normal *= faceDirection;",
  );
};
fibers.side = T.DoubleSide;
const cotton = 0xfff4e3,
  cocoa = 0x452638,
  pink = 0xff9795,
  blue = 0x167bcc;
const candy = new Map();
const bead = new T.SphereGeometry(1, 24, 16);
const white = new T.MeshBasicMaterial({ color: 0xffffff });
const sides = [-1, 1];
let seed = 1892;
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function at(parent, node, x, y, z) {
  parent.add(node);
  node.position.set(x, y, z);
  return node;
}
function joint(parent, x = 0, y = 0, z = 0) {
  return at(parent, new T.Group(), x, y, z);
}
function piece(parent, geo, mat, x, y, z) {
  const mesh = at(parent, new T.Mesh(geo, mat), x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
function dot(parent, color, x, y, z, w, h = w, d = w) {
  if (!candy.has(color))
    candy.set(
      color,
      new T.MeshStandardMaterial({
        color,
        roughness: color === cocoa ? 0.23 : 0.68,
      }),
    );
  const mesh = piece(parent, bead, color === 0xffffff ? white : candy.get(color), x, y, z);
  mesh.scale.set(w, h, d);
  return mesh;
}

// A strand grows along the interpolated panel normal, with a small comb
// towards the ground. These are real triangles so the outline stays soft.
function pile(mesh, count, length) {
  const { position, normal, color } = mesh.geometry.attributes;
  const faces = mesh.geometry.index.array;
  const pos = new Float32Array(count * 9),
    normals = new Float32Array(count * 9),
    dye = new Float32Array(count * 9);
  const p = new T.Vector3(),
    n = new T.Vector3(),
    c = new T.Vector3(),
    v = new T.Vector3();
  for (let i = 0; i < count; i++) {
    const k = 3 * Math.floor((rand() * faces.length) / 3);
    const a = Math.sqrt(rand()),
      b = rand();
    p.setScalar(0);
    n.setScalar(0);
    c.setScalar(0);
    for (let j = 0; j < 3; j++) {
      const weight = j === 0 ? 1 - a : j === 1 ? a * (1 - b) : a * b;
      const id = faces[k + j];
      p.addScaledVector(v.fromBufferAttribute(position, id), weight);
      n.addScaledVector(v.fromBufferAttribute(normal, id), weight);
      c.addScaledVector(v.fromBufferAttribute(color, id), weight);
    }
    const l = length * (0.48 + 0.65 * rand());
    n.normalize();
    v.set(rand() - 0.5, rand() - 0.5, rand() - 0.5)
      .cross(n)
      .setLength(l * 0.31);
    c.multiplyScalar(0.8 + rand() * 0.36);
    p.addScaledVector(n, -0.002)
      .sub(v)
      .toArray(pos, i * 9);
    p.addScaledVector(v, 2).toArray(pos, i * 9 + 3);
    p.addScaledVector(v, rand() - 1.5).addScaledVector(n, l);
    p.y -= l * 0.54;
    p.toArray(pos, i * 9 + 6);
    n.addScaledVector(v, 6).normalize();
    for (let j = i * 9; j < i * 9 + 9; j += 3) {
      n.toArray(normals, j);
      c.toArray(dye, j);
    }
  }
  const geo = new T.BufferGeometry();
  for (const [name, data] of Object.entries({ position: pos, normal: normals, color: dye }))
    geo.setAttribute(name, new T.BufferAttribute(data, 3));
  const tufts = piece(mesh, geo, fibers, 0, 0, 0);
  tufts.castShadow = false;
  tufts.raycast = () => {}; // The solid panel already handles taps.
}
function plush(parent, color, x, y, z, w, h, d, { power = 1, taper = 0, hairs = 0, paint, bend = 0 } = {}) {
  const geo = new T.SphereGeometry(1, hairs ? 56 : 28, hairs ? 40 : 18);
  const points = geo.attributes.position,
    colors = new Float32Array(points.count * 3);
  const dye = new T.Color();
  const round = (t) => Math.sign(t) * Math.pow(Math.abs(t), power);
  for (let i = 0; i < points.count; i++) {
    const u = round(points.getX(i)),
      v = round(points.getY(i)),
      f = round(points.getZ(i));
    points.setXYZ(i, u * w * (1 - v * taper), v * h, f * d * (1 - v * taper) + bend * v * v);
    dye.set(color);
    if (paint) paint(dye, u, v, f);
    dye.multiplyScalar(0.8 + 0.2 * Math.min(1, 1 + v)).toArray(colors, 3 * i);
  }
  geo.setAttribute("color", new T.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = piece(parent, geo, wool, x, y, z);
  if (hairs) pile(mesh, hairs, 0.026);
  return mesh;
}

function eye(head, side, x, y, z, r) {
  const socket = joint(head, side * x, y, z);
  socket.rotation.y = side * 0.3;
  dot(socket, 0x512e32, 0, 0, 0, r, r * 1.09, r * 0.65);
  dot(socket, cocoa, 0, 0.008, 0.01, r * 0.97, r, r * 0.66);
  dot(socket, 0xffffff, -r * 0.28, r * 0.42, r * 0.66, r * 0.215);
  dot(socket, 0xffdeb0, r * 0.36, -r * 0.39, r * 0.62, r * 0.095);
  return socket;
}
function muzzle(head, y, z, scale) {
  const snout = joint(head, 0, y, z);
  snout.scale.setScalar(scale);
  for (const s of sides) {
    dot(snout, 0xfff5e5, s * 0.068, -0.015, 0, 0.107, 0.083, 0.061);
    const arc = new T.TorusGeometry(0.046, 0.011, 8, 16, Math.PI * 0.91);
    piece(snout, arc, candy.get(cocoa), s * 0.045, -0.014, 0.062).rotation.z = Math.PI * 1.045;
  }
  plush(snout, 0x713c41, 0, 0.038, 0.066, 0.067, 0.046, 0.045, { taper: -0.38 });
}
function sprout(head) {
  const stem = joint(head, 0, 0.55, 0.05);
  dot(stem, 0x599135, 0, 0.087, 0, 0.029, 0.136, 0.03).rotation.z = -0.19;
  for (const s of sides) {
    const leaf = plush(stem, s === 1 ? 0x72c630 : 0xb3de3e, s * 0.142, 0.237, 0, 0.093, 0.199, 0.071, {
      taper: 0.2,
      bend: 0.046,
    });
    leaf.rotation.z = -s * 1.05;
    leaf.rotation.x = s * 0.18;
  }
  return stem;
}

export function bunny(scene, badge, makeCrown) {
  const player = joint(scene),
    pivot = joint(player),
    body = joint(pivot),
    head = joint(body, 0, 1.36, 0.025);
  const eyes = [],
    ears = [],
    feet = [],
    arms = [];
  const blush = new T.Color(0xff8882),
    inner = new T.Color(0xff9587);
  plush(body, cotton, 0, 0.663, 0, 0.51, 0.56, 0.451, {
    taper: 0.2,
    hairs: 7200,
    paint(c, u, v) {
      c.multiplyScalar(1 - 0.54 * Math.max(0, v));
    },
  });
  plush(head, cotton, 0, 0, 0, 0.745, 0.623, 0.622, {
    power: 0.87,
    taper: 0.095,
    hairs: 41500,
    paint(c, u, v, f) {
      if (f > 0) {
        const dx = Math.abs(u);
        c.lerp(blush, 0.88 * Math.exp(-((dx - 0.695) ** 2 * 37 + (v + 0.201) ** 2 * 59)));
        c.multiplyScalar(1 - 0.38 * Math.exp(-((dx - 0.433) ** 2 * 52 + (v - 0.02) ** 2 * 51)));
      }
    },
  });
  for (const s of sides) {
    const ear = joint(head, s * 0.323, 0.4, -0.121);
    ears.push(ear);
    plush(ear, cotton, 0, 0.352, 0, 0.185, 0.49, 0.154, {
      bend: 0.082,
      taper: -0.12,
      hairs: 7600,
      paint(c, u, v, f) {
        if (f > 0) c.lerp(inner, 1 - T.MathUtils.smoothstep(u * u * 2.36 + v * v * 1.57, 0.66, 1.06));
        c.multiplyScalar(0.8 + 0.2 * v);
      },
    });
    eyes.push(eye(head, s, 0.316, 0.012, 0.58, 0.088));
    const foot = joint(pivot, s * 0.278, 0.189, 0.071);
    plush(foot, cotton, 0, 0, 0.06, 0.217, 0.19, 0.29, { power: 0.87, hairs: 2800 });
    feet.push(foot);
    for (const k of [-1, 0, 1]) dot(foot, pink, k * 0.077, -0.134, 0.203, 0.034, 0.027, 0.043);
    dot(foot, pink, 0, -0.18, 0.065, 0.088, 0.024, 0.078);
    const arm = joint(body, s * 0.44, 0.823, 0);
    plush(arm, cotton, 0, -0.235, 0, 0.168, 0.317, 0.182, { hairs: 3800, taper: 0.11 });
    arms.push(arm);
    dot(body, 0xc67632, s * 0.334, 0.71, -0.219, 0.085, 0.33, 0.154).rotation.x = -0.56;
  }
  muzzle(head, -0.082, 0.618, 1);
  const bud = sprout(head);
  const crown = makeCrown(head);
  plush(body, 0x1661a7, 0, 0.858, 0, 0.574, 0.16, 0.535, { power: 0.8 });
  plush(body, blue, 0, 0.911, 0, 0.599, 0.144, 0.553, { power: 0.82 }).rotation.z = 0.074;
  const scarf = joint(body, -0.365, 0.823, 0.383);
  plush(scarf, blue, 0, -0.193, 0, 0.122, 0.274, 0.076, { power: 0.59, bend: 0.024 });
  for (const y of [-0.35, -0.29]) dot(scarf, 0x84ddff, 0, y, 0.02, 0.12, 0.019, 0.061);
  badge(body, -0.323, 0.827, 0.473, 0.117).rotation.y = -0.35;
  const bag = joint(body, 0, 0.642, -0.438);
  plush(bag, 0xb65820, 0, 0, 0, 0.435, 0.385, 0.224, { power: 0.55 });
  plush(bag, 0xf59b29, 0, 0.086, -0.084, 0.429, 0.261, 0.181, { power: 0.58 });
  for (const s of sides) dot(bag, 0x854833, s * 0.24, -0.038, -0.257, 0.047, 0.1, 0.022);
  plush(body, cotton, 0, 0.365, -0.59, 0.187, 0.182, 0.173, { hairs: 2400 });
  const reward = badge(player, 0, 3.16, 0, 0.238);
  // A single silhouette pass keeps the player visible behind scenery.
  const outline = new T.MeshBasicMaterial({ color: 0xffefca, depthTest: false, depthWrite: false });
  for (const mesh of [head.children[0], body.children[1], ...ears.map((e) => e.children[0])]) {
    const mask = piece(mesh, mesh.geometry, outline, 0, 0, 0);
    mask.renderOrder = 1;
    mask.castShadow = false;
  }
  player.traverse((m) => {
    if (m.isMesh && m.material !== outline) m.renderOrder = 2;
  });
  let sway = 0,
    velocity = 0,
    step = 0;
  function pose(dt, time, stride, walking, jump, look, still, combat) {
    const damp = 1 - Math.exp(-dt * 14);
    step = still ? Number(walking) : step + ((walking ? 1 : 0) - step) * damp;
    const t = still ? 0 : time,
      beat = Math.sin(stride) * step;
    const air = Math.sin(jump * Math.PI);
    const spin = Math.sin(combat.spin * Math.PI);
    const flinch = combat.flinch;
    pivot.rotation.z = combat.down ? -1.43 : 0;
    pivot.rotation.y = still ? 0 : combat.spin * 2 * Math.PI;
    pivot.rotation.x = still ? 0 : -0.23 * flinch;
    pivot.position.y = combat.down ? 0.57 : still ? 0 : 0.18 * spin + 0.24 * flinch;
    const bounce = still ? 0 : Math.abs(beat) * 0.12 + 0.022 * Math.sin(t * 3);
    const squash = still ? 0 : 0.048 * air - 0.07 * Math.abs(beat) - 0.115 * Math.max(0, 1 - jump * 8) * (jump > 0);
    const target = still ? 0 : 0.14 * beat + 0.08 * Math.sin(t * 3) + air * 0.48;
    velocity += ((target - sway) * 145 - velocity * 13) * dt;
    sway += velocity * dt;
    body.scale.set(1 - squash * 0.45, 1 + squash, 1 - squash * 0.45);
    body.position.y = bounce;
    body.rotation.set(step * 0.13, 0, -beat * 0.097);
    head.rotation.set(-0.103 + look.y * 0.19 - 0.05 * sway, look.x * 0.43, 0.044 * Math.sin(t * 1.78) + beat * 0.058);
    bud.rotation.z = sway * 0.7;
    scarf.rotation.set(-0.28 - step * 0.45, 0, -0.39 + sway);
    const blink = still ? 1 : 1 - 0.95 * Math.pow(Math.max(0, Math.cos(t * 1.76 - 3.2)), 165);
    for (let i = 0; i < 2; i++) {
      const s = sides[i],
        swing = beat * s;
      eyes[i].scale.y = combat.down ? 0.06 : blink * (1 - 0.92 * flinch);
      ears[i].rotation.set(-0.12 - sway * 0.84 - step * 0.37 + s * beat * 0.22, 0, -s * (i ? 0.34 : 0.57) + sway * 0.56);
      arms[i].rotation.set(-swing * 0.85 - 0.23 - air * 0.68, 0, s * (0.32 + 0.13 * sway + air * 0.9));
      arms[i].rotation.z += s * spin * 1.36;
      feet[i].position.set(
        s * 0.278,
        0.189 + 0.223 * Math.max(0, swing) + air * 0.086,
        0.071 + s * 0.197 * Math.cos(stride) * step,
      );
      feet[i].rotation.x = -0.37 * Math.cos(stride) * step * s + air * s * 0.46;
    }
  }
  // The feet stay in the bindings. Let the ankles absorb part of the
  // board angle, with more hip flexion on the heel edge.
  function ride(edge, lead, air, landing, time) {
    pivot.rotation.set(0, 0, 0);
    pivot.position.y = 0;
    const heel = Math.max(0, -edge), toe = Math.max(0, edge);
    const pressure = Math.abs(edge);
    const flex = 0.13 * heel + 0.07 * toe + 0.15 * landing + 0.08 * air;
    body.scale.set(1, 0.95 - flex, 1);
    body.position.set(-0.048 * Math.abs(lead), -0.03 * flex, 0.07 * lead - 0.1 * heel);
    body.rotation.set(0.06 - 0.36 * toe + 0.58 * heel, -0.24, 0.046 + 0.065 * Math.abs(lead));
    head.rotation.set(-0.17 - 0.21 * edge, -0.57 + lead * 0.18, 0.025 * Math.sin(time * 3));
    scarf.rotation.set(-0.65, 0, -0.65);
    for (let i = 0; i < 2; i++) {
      const s = sides[i];
      feet[i].position.set(s * 0.278, 0.189, 0.071);
      feet[i].rotation.x = 0;
      eyes[i].scale.y = 1;
      ears[i].rotation.set(-0.31 + 0.07 * Math.sin(time * 7), 0, -s * 0.44 - 0.1 * lead);
      arms[i].rotation.set(-0.22 - 0.34 * heel + 0.25 * toe, 0, s * (0.85 + air * 0.61 + 0.31 * pressure) + 0.24 * lead);
    }
  }
  return { player, reward, pose, ride, wearCrown() { crown.visible = true; bud.visible = false; } };
}
