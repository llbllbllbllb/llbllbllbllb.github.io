import * as T from "./assets/three-r170.js?v=3";

// Longitudinal coordinate u increases uphill. Each building sits on a flat
// shelf, joined to the next by a smooth ramp shared with the collision mesh.
export const interval = 12,
  start = -7,
  end = 63;
const clamp = T.MathUtils.clamp;
export const trail = (u) => -2.65 * Math.cos((u * Math.PI) / interval) + 0.52 * Math.sin(u * 0.62);
export function grade(u) {
  const i = Math.floor(u / interval);
  if (i < 0) return 0;
  if (i >= 5) return 16;
  return (i + T.MathUtils.smoothstep(u - i * interval, 1.2, 9.7)) * 3.2;
}
export function address(stop, i) {
  stop.u = i * interval;
  stop.side = i % 2 ? 1 : -1;
  stop.x = stop.side * 7.65;
  stop.y = grade(stop.u);
  stop.z = -stop.u - 3.42;
}
const pi = Math.PI;
const cream = 0xffe7b8,
  slate = 0x2b4054,
  timber = 0x885136,
  gold = 0xf6aa36,
  brass = 0xd28b39,
  stone = 0xa69a87;
const both = [-1, 1];
let seed = 33452;
function rnd() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function node(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function paint(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const tex = new T.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// Authored tiling albedo / relief maps. Keep the same grain scale across
// beams, large walls and small trim using the local panel dimensions.
function swatch(kind) {
  return paint(512, 512, (c, w, h) => {
    c.fillStyle = "#eeeeee";
    c.fillRect(0, 0, w, h);
    const wood = kind === "wood",
      brick = kind === "brick",
      tile = kind === "shingles";
    if (brick || tile || kind === "stone") {
      const rows = brick ? 12 : tile ? 8 : 6;
      const cols = brick ? 6 : tile ? 7 : 4;
      const dx = w / cols,
        dy = h / rows;
      c.fillStyle = brick ? "#b0a59a" : "#998e88";
      c.fillRect(0, 0, w, h);
      for (let j = 0; j < rows; j++)
        for (let i = -1; i < cols; i++) {
          const x = dx * (i + (j % 2) * 0.5),
            y = j * dy;
          const g = 202 + Math.floor(rnd() * 50);
          c.fillStyle = "rgba(42,29,36,.34)";
          c.beginPath();
          c.roundRect(x + 1, y + 3, dx - 1, dy - 2, 5);
          c.fill();
          const grad = c.createLinearGradient(0, y, 0, y + dy);
          for (const [p, t] of [
            [0, 1.16],
            [0.08, 1.04],
            [0.79, 1],
            [1, tile ? 0.68 : 0.86],
          ])
            grad.addColorStop(p, "rgb(" + [g * t, g * t, g * t] + ")");
          c.fillStyle = grad;
          c.beginPath();
          c.roundRect(x + 1, y + 1, dx - 3, dy - 3, tile ? [2, 2, 13, 13] : brick ? 4 : 9);
          c.fill();
        }
    }
    if (wood) {
      for (let i = 0; i < 420; i++) {
        const y = rnd() * h,
          amp = 1 + rnd() * 3;
        c.beginPath();
        c.moveTo(0, y);
        for (let x = 0; x <= w; x += 8)
          c.lineTo(x, y + amp * Math.sin((x * pi) / 128 + y) + 2 * Math.cos((x * pi) / 64));
        c.strokeStyle = i % 3 ? "#6d42301a" : "#ffffff99";
        c.lineWidth = rnd() * 2 + 0.3;
        c.stroke();
      }
      for (let i = 0; i < 9; i++) {
        c.strokeStyle = "#7952393d";
        const x = rnd() * 400 + 56,
          y = rnd() * 465 + 23;
        for (let n = 1; n < 5; n++) {
          c.beginPath();
          c.ellipse(x, y, n * 9, n * 2.3, 0, 0, 2 * pi);
          c.stroke();
        }
      }
    }
    for (let i = 0; i < 2300; i++) {
      const x = rnd() * w,
        y = rnd() * h,
        r = rnd() ** 4 * 19 + 1;
      c.fillStyle = i % 2 ? "#66483b09" : "#ffffff1a";
      c.beginPath();
      c.arc(x, y, r, 0, 2 * pi);
      c.fill();
    }
    const pixels = c.getImageData(0, 0, w, h);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const n = (rnd() - 0.5) * (kind === "plaster" ? 32 : 19);
      for (let k = 0; k < 3; k++) pixels.data[i + k] += n;
    }
    c.putImageData(pixels, 0, 0);
  });
}
const mats = {};
for (const kind of ["brick", "wood", "stone", "shingles", "plaster"]) {
  const map = swatch(kind);
  map.wrapS = map.wrapT = 1000; // RepeatWrapping in Three r170
  const mat = new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: kind === "wood" ? 0.023 : 0.058,
    roughness: 0.83,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `
      #include <uv_vertex>
      #ifdef USE_INSTANCING
        vec3 dim = vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec3 n = abs(normal);
        vec2 panel = n.y>.69 ? dim.xz : n.x>.69 ? dim.zy : dim.xy;
        vMapUv=uv*panel/3.0;
        vBumpMapUv=vMapUv;
      #endif`,
    );
  };
  mats[kind] = mat;
}
mats.matte = new T.MeshStandardMaterial({ roughness: 0.74 });
mats.iron = new T.MeshStandardMaterial({ roughness: 0.42, metalness: 0.33 });
mats.glass = new T.MeshStandardMaterial({
  roughness: 0.17,
  metalness: 0.15,
  emissive: 0x183243,
  emissiveIntensity: 0.55,
});
// The moving reflection bands follow the camera, independently of the
// room behind the glazing. The bevels pick up a strip of sky.
mats.glass.onBeforeCompile = (shader) => {
  shader.vertexShader =
    "varying vec2 panelUV;\n" +
    shader.vertexShader.replace("#include <uv_vertex>", "#include <uv_vertex>\n panelUV=uv;");
  shader.fragmentShader =
    "varying vec2 panelUV;\n" +
    shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
    vec3 r = reflect(-normalize(vViewPosition),normal);
    float stripe=fract(panelUV.x-.46*panelUV.y+1.12*r.x);
    float glint=(1.-smoothstep(.05,.085,abs(stripe-.4)))+.52*(1.-smoothstep(.009,.022,abs(stripe-.55)));
    outgoingLight*=.65+.55*panelUV.y;
    outgoingLight+=vec3(.28,.53,.67)*(.085*glint+.19*smoothstep(.25,.91,panelUV.y)+.15*abs(r.x));
    #include <opaque_fragment>`,
    );
};
mats.glow = new T.MeshBasicMaterial();
const rounded = new T.RoundedBoxGeometry(1, 1, 1, 1, 0.079);
const soft = new T.RoundedBoxGeometry(1, 1, 1, 2, 0.21);
const sphere = new T.SphereGeometry(1, 10, 7);
const tube = new T.CylinderGeometry(1, 1, 1, 18);
const pine = new T.CylinderGeometry(0.04, 1, 1, 11);
const cone = new T.CylinderGeometry(0.06, 1, 1, 4);
const dome = new T.SphereGeometry(1, 32, 16, 0, 2 * pi, 0, pi / 2);
const ring = new T.TorusGeometry(1, 0.11, 8, 32);
function part(parent, geo, color, x, y, z, w, h, d, material = "matte") {
  const m = new T.Mesh(geo, mats[material]);
  m.userData.tint = color;
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  parent.add(m);
  return m;
}
function box(p, c, x, y, z, w, h, d, m = "matte") {
  return part(p, rounded, c, x, y, z, w, h, d, m);
}
function orb(p, c, x, y, z, w, h = w, d = w, m = "matte") {
  return part(p, sphere, c, x, y, z, w, h, d, m);
}
function pole(p, c, x, y, z, r, h, m = "iron") {
  return part(p, tube, c, x, y, z, r, h, r, m);
}
function beam(p, c, a, b, w, d, m = "wood") {
  const v = new T.Vector3(...b).sub(new T.Vector3(...a));
  const mid = v
    .clone()
    .multiplyScalar(0.5)
    .add(new T.Vector3(...a));
  const o = box(p, c, ...mid.toArray(), v.length() + 0.018, w, d, m);
  o.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), v.normalize());
  return o;
}
// Static instancing stays local to each building for frustum culling and picks.
function batch(root, shadows = true) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert(),
    sets = new Map(),
    keep = [];
  root.traverse((m) => {
    if (!m.isMesh) return;
    if (m.userData.tint === undefined) {
      keep.push(m);
      return;
    }
    const id = m.geometry.id + "-" + m.material.id;
    if (!sets.has(id)) sets.set(id, []);
    sets.get(id).push(m);
  });
  for (const mesh of keep) root.attach(mesh);
  for (const child of [...root.children]) if (!keep.includes(child)) root.remove(child);
  const dye = new T.Color();
  for (const ms of sets.values()) {
    const inst = new T.InstancedMesh(ms[0].geometry, ms[0].material, ms.length);
    inst.castShadow = shadows && inst.material !== mats.glow;
    inst.receiveShadow = shadows;
    ms.forEach((m, i) => {
      inst.setMatrixAt(i, m.matrixWorld.clone().premultiply(inv));
      inst.setColorAt(i, dye.set(m.userData.tint));
    });
    root.add(inst);
  }
}
function print(p, text, x, y, z, w, h, ink = "#fff2cd", bg = "", round = false) {
  const map = paint(768, Math.ceil((768 * h) / w), (c, W, H) => {
    if (bg) {
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);
    }
    c.fillStyle = ink;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "900 " + Math.floor(H * 0.78) + "px " + (round ? "Arial Rounded MT Bold, Arial" : "Georgia, serif");
    c.fillText(text, W * 0.5, H * 0.54, W * 0.94);
  });
  const m = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  m.position.set(x, y, z);
  p.add(m);
  return m;
}
function plaque(p, name, x, y, z, w, h, c) {
  box(p, timber, x, y, z, w + 0.14, h + 0.14, 0.19, "wood");
  box(p, brass, x, y, z + 0.076, w + 0.08, h + 0.08, 0.126, "iron");
  box(p, c, x, y, z + 0.132, w, h, 0.083);
  print(p, name, x, y, z + 0.178, w - 0.32, h * 0.87);
  for (const s of both) orb(p, cream, x + s * (w / 2 - 0.104), y, z + 0.185, 0.035);
}
// A recessed room behind the outer mullions. Windows sharing a finish
// share a texture, including in the map view.
function room(key) {
  if (mats[key]) return key;
  const n = Number(key.slice(4)),
    warm = n < 4;
  const map = paint(256, 256, (c, w, h) => {
    const glow = c.createRadialGradient(56 + (n % 4) * 46, 116, 12, 128, 130, 180);
    glow.addColorStop(0, warm ? "#fff8ad" : "#a9e1eb");
    glow.addColorStop(0.54, warm ? "#ffbd64" : "#447c96");
    glow.addColorStop(1, warm ? "#a64c38" : "#203b53");
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);
    c.fillStyle = warm ? "#882c247a" : "#08213798";
    c.fillRect(0, 0, 256, 14);
    for (const x of [0, 256]) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + (x ? -1 : 1) * (37 + (n % 3) * 11), 0);
      c.quadraticCurveTo(x + (x ? -1 : 1) * 44, 90, x + (x ? -1 : 1) * 15, 153);
      c.lineTo(x + (x ? -1 : 1) * 39, 256);
      c.lineTo(x, 256);
      c.fill();
    }
    const sx = [69, 183, 88, 159][n % 4];
    if (n % 4 === 2) {
      for (let j = 0; j < 7; j++) c.fillRect(0, j * 12, 256, 7);
    } else {
      const drop = 52 + (n % 3) * 17;
      c.fillRect(sx, 0, 3, drop);
      c.beginPath();
      c.arc(sx, drop + 28, 29, Math.PI, 2 * Math.PI);
      c.fill();
    }
    if (n % 4 === 3) {
      c.fillRect(179, 164, 38, 44);
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.ellipse(195 + Math.cos(i * 2) * 18, 147 + i * 4, 9, 27, i * 1.2, 0, 2 * pi);
        c.fill();
      }
    }
    c.fillRect(0, 211, 256, 11);
    for (let j = 0; j < 6; j++) c.fillRect((n % 2 ? 140 : 24) + j * 14, 211, 11, -22 - ((j * 31 + n * 17) % 43));
    c.fillStyle = "#fffde44a";
    c.beginPath();
    c.moveTo(116 + n * 7, 0);
    c.lineTo(186 + n * 7, 0);
    c.lineTo(54 + n * 7, 188);
    c.closePath();
    c.fill();
  });
  mats[key] = new T.MeshBasicMaterial({ map, color: [0xffeed8, 0xffffff, 0xf2cfb9, 0xfff4ef][n % 4] });
  return key;
}
let windowIndex = 0;
function windowBay(p, x, y, z, w = 1.24, h = 1.54, frame = cream, on = false) {
  box(p, 0x362e33, x, y, z, w + 0.24, h + 0.24, 0.15);
  box(p, frame, x, y, z + 0.073, w + 0.165, h + 0.18, 0.144, "wood");
  const style = room("room" + ((windowIndex++ % 4) + (on ? 0 : 4)));
  box(p, 0xffffff, x, y, z + 0.152, w, h, 0.038, style);
  for (const s of both) box(p, 0x654634, x + s * (w * 0.5 - 0.036), y, z + 0.187, 0.055, h, 0.117, "wood");
  for (const s of both) box(p, frame, x + s * w * 0.5, y, z + 0.205, 0.064, h, 0.07);
  box(p, frame, x, y, z + 0.203, 0.069, h, 0.073);
  box(p, frame, x, y + h * 0.041, z + 0.205, w, 0.064, 0.073);
  box(p, cream, x, y - h * 0.5 - 0.112, z + 0.12, w + 0.4, 0.147, 0.46, "stone");
}
function lantern(p, x, y, z) {
  box(p, slate, x, y + 0.34, z, 0.079, 0.094, 0.53, "iron");
  pole(p, slate, x, y + 0.24, z + 0.22, 0.046, 0.25);
  pole(p, 0xffdf82, x, y, z + 0.22, 0.138, 0.36, "glow");
  for (const s of both) pole(p, slate, x, y + s * 0.186, z + 0.22, 0.192, 0.078);
  for (const s of both) pole(p, slate, x + s * 0.117, y, z + 0.288, 0.018, 0.36);
}
function entry(p, x, z, c) {
  box(p, 0x372933, x, 1.38, z, 1.94, 2.84, 0.26);
  box(p, c, x, 1.35, z + 0.111, 1.66, 2.64, 0.21, "wood");
  for (const s of both) {
    box(p, cream, x + s * 0.932, 1.4, z + 0.222, 0.166, 2.85, 0.29, "stone");
    box(p, 0x224556, x + s * 0.364, 1.759, z + 0.24, 0.59, 1.354, 0.076, "glass");
    box(p, 0x558ca3, x + s * 0.364, 2.11, z + 0.282, 0.51, 0.57, 0.025, "glass");
    box(p, c, x + s * 0.364, 0.605, z + 0.236, 0.54, 0.572, 0.108, "wood");
    pole(p, gold, x + s * 0.112, 1.174, z + 0.339, 0.038, 0.369);
    lantern(p, x + s * 1.255, 2.3, z + 0.188);
  }
  box(p, cream, x, 2.817, z + 0.197, 2.24, 0.22, 0.48, "stone");
  for (let i = 0; i < 3; i++)
    box(p, 0xc4ae91, x, 0.055 + i * 0.097, z + 0.858 - i * 0.29, 2.57 - i * 0.18, 0.164, 0.606, "stone");
}
function awning(p, x, y, z, w, c) {
  const n = Math.round(w / 0.353);
  for (let i = 0; i < n; i++) {
    const a = x - w / 2 + ((i + 0.5) * w) / n;
    const col = i % 2 ? cream : c;
    box(p, col, a, y, z + 0.446, w / n + 0.012, 0.119, 1.16).rotation.x = 0.285;
    part(p, soft, col, a, y - 0.225, z + 1, w / n, 0.272, 0.128);
  }
}
function planter(p, x, y, z, w) {
  box(p, timber, x, y, z, w, 0.38, 0.474, "wood");
  box(p, 0xb97644, x, y + 0.151, z, w + 0.071, 0.102, 0.547, "wood");
  const colors = [
    [0xe74438, 0xf57655, cream],
    [0xffc534, cream, 0xffdc5a],
    [0xeb708c, 0xd33b4f, 0xffbbaa],
  ];
  const buds = colors[Math.abs(Math.floor(x * 8 + y * 13)) % 3];
  for (let i = 0; i < 9; i++) {
    const dx = x + w * (i / 9 - 0.445) + 0.039 * Math.sin(x * i * 35);
    orb(p, i % 2 ? 0x438044 : 0x659437, dx, y + 0.26, z, 0.152, 0.153 + rnd() * 0.107, 0.192);
    const dy = y + 0.375 + rnd() * 0.16;
    if (Math.sin(dx * 26) > 0.2) {
      orb(p, 0x7cab44, dx, dy - 0.026, z + 0.109, 0.068, 0.143, 0.063).rotation.z = Math.sin(dx * 9);
      orb(p, 0x4c8d38, dx, dy - 0.226, z + 0.29, 0.058, 0.17, 0.048).rotation.z = 0.53;
    } else {
      for (let j = 0; j < 4; j++) {
        const a = j * pi * 0.5 + dx;
        orb(p, buds[i % 3], dx + 0.065 * Math.cos(a), dy + 0.06 * Math.sin(a), z + 0.17, 0.068, 0.067, 0.042);
      }
      orb(p, gold, dx, dy, z + 0.21, 0.043);
    }
  }
}
function roof(p, x, y, z, w, d, h, c) {
  const angle = Math.atan2(h, w / 2),
    len = Math.hypot(w / 2, h);
  const gable = new T.Shape();
  gable.moveTo(-w * 0.46, -0.08);
  gable.lineTo(0, h - 0.09);
  gable.lineTo(w * 0.46, -0.08);
  gable.closePath();
  const core = new T.ExtrudeGeometry(gable, {
    depth: d - 0.61,
    bevelThickness: 0.034,
    bevelSize: 0.032,
    bevelSegments: 2,
  });
  part(p, core, 0x945535, x, y, z - d * 0.5 + 0.305, 1, 1, 1, "wood");
  for (const s of both) {
    beam(
      p,
      0x593529,
      [x, y + 0.11, z + d * 0.5 - 0.211],
      [x + s * w * 0.241, y + h * 0.41, z + d * 0.5 - 0.211],
      0.131,
      0.142,
    );
  }
  for (const s of both) {
    const r = node(p, x + (s * w) / 4, y + h / 2, z);
    r.rotation.z = -s * angle;
    box(r, timber, 0, -0.093, 0, len + 0.14, 0.26, d, "wood");
    box(r, c, 0, 0.035, 0, len + 0.12, 0.216, d + 0.09, "shingles");
    for (const side of both) box(r, cream, 0, -0.029, side * d * 0.5, len + 0.217, 0.252, 0.165, "wood");
    const gutterX = s * (len * 0.5 + 0.047);
    pole(r, 0x584440, gutterX, -0.072, 0, 0.105, d + 0.12).rotation.x = pi / 2;
    for (const end of both) orb(r, brass, gutterX, -0.072, end * (d * 0.5 + 0.058), 0.115, 0.115, 0.056);
    for (let j = 0; j < 5; j++) pole(r, brass, gutterX, -0.072, ((j - 2) * d) / 5, 0.12, 0.084).rotation.x = pi / 2;
    for (let i = 0; i < 7; i++)
      box(r, 0x513534, s * (len * 0.5 - 0.157), -0.243, ((i - 3) * d) / 7, 0.51, 0.196, 0.171, "wood");
  }
  box(p, c, x, y + h + 0.121, z, 0.303, 0.25, d + 0.38, "shingles");
}
function chimney(p, x, y, z) {
  box(p, 0xb36b51, x, y, z, 0.755, 2.41, 0.708, "brick");
  box(p, cream, x, y + 1.17, z, 0.847, 0.228, 0.81, "stone");
  for (const s of both) pole(p, 0x674644, x + 0.179 * s, y + 1.432, z, 0.147, 0.453);
}
function clock(p, x, y, z, r) {
  const d = node(p, x, y, z);
  d.scale.setScalar(r);
  pole(d, cream, 0, 0, 0, 1, 0.137).rotation.x = pi / 2;
  part(d, ring, brass, 0, 0, 0.07, 0.966, 0.966, 1, "iron");
  for (let i = 0; i < 12; i++) {
    const a = (i * pi) / 6;
    box(d, slate, Math.sin(a) * 0.723, Math.cos(a) * 0.723, 0.09, 0.048, 0.152, 0.063).rotation.z = -a;
  }
  beam(d, slate, [0, 0, 0.14], [0.516, 0.326, 0.14], 0.071, 0.037);
  beam(d, slate, [0, 0, 0.14], [-0.293, 0.272, 0.14], 0.094, 0.043);
  orb(d, brass, 0, 0, 0.159, 0.101);
}
function flag(p, x, y, z, c) {
  pole(p, brass, x, y, z, 0.047, 1.98);
  orb(p, gold, x, y + 1.02, z, 0.118);
  box(p, c, x + 0.605, y + 0.534, z, 1.221, 0.734, 0.05);
  box(p, cream, x + 0.283, y + 0.534, z + 0.031, 0.07, 0.724, 0.029);
}

function ivy(p, x, y, z, depth) {
  for (let j = 0; j < depth; j++) {
    const dx = 0.095 * Math.sin(j * 1.64);
    for (const s of both) {
      const leaf = orb(p, j % 3 === 0 ? 0x7b9e37 : 0x49753b, x + dx + s * 0.091, y - j * 0.149, z, 0.152, 0.115, 0.079);
      leaf.rotation.z = s * 0.644;
    }
  }
}
function bench(p, x, u) {
  const seat = node(p, x, terrainY(x, u) + (u > 50 ? 0.161 : 0), -u);
  seat.rotation.y = -0.42 * Math.sign(x);
  for (const s of both) {
    for (const z of [-0.33, 0.33]) box(seat, slate, s * 0.869, 0.272, z, 0.102, 0.568, 0.103, "iron");
    box(seat, slate, s * 0.869, 0.756, -0.33, 0.114, 1.093, 0.116, "iron");
    box(seat, slate, s * 0.869, 0.501, 0, 0.12, 0.144, 0.918, "iron");
  }
  for (let i = 0; i < 4; i++) box(seat, 0xc47838, 0, 0.576, -0.297 + i * 0.223, 2.42, 0.115, 0.199, "wood");
  for (let i = 0; i < 2; i++) box(seat, 0xd99345, 0, 0.93 + i * 0.244, -0.262, 2.42, 0.21, 0.104, "wood");
  for (const s of both) for (let i = 0; i < 2; i++) orb(seat, brass, s * 0.869, 0.93 + i * 0.244, -0.197, 0.044);
}
function college(p) {
  const red = 0xad5642;
  box(p, red, 0, 2.48, 0, 8.18, 5.1, 4.48, "brick");
  roof(p, 0, 5, 0, 8.88, 5.26, 1.63, slate);
  for (const s of both) {
    chimney(p, s * 3.28, 5.95, -0.74);
    for (const y of [0.27, 2.63, 4.82]) box(p, cream, 0, y, 0, 8.39, 0.219, 4.63, "stone");
    for (const x of [2.18, 3.405]) {
      for (const y of [1.537, 3.749]) windowBay(p, x * s, y, 2.244, 0.837, 1.474, cream, x < 3);
    }
    const wall = node(p, 4.101 * s, 0, 0);
    wall.rotation.y = s * pi * 0.5;
    for (const x of [-1.23, 0, 1.23]) for (const y of [1.51, 3.7]) windowBay(wall, x, y, 0, 0.811, 1.423);
    for (const x of [2.18, 3.405]) planter(p, s * x, 0.68, 2.545, 1.02);
    box(p, 0xecaf2d, s * 2.121, 3.988, 2.668, 0.916, 1.723, 0.064);
    box(p, 0x292632, s * 2.121, 3.988, 2.719, 0.776, 1.588, 0.054);
    print(p, "W", s * 2.121, 4.046, 2.761, 0.73, 0.684, "#ffd456");
    pole(p, brass, s * 2.121, 4.868, 2.716, 0.045, 1.165).rotation.z = pi / 2;
  }
  for (const s of both) {
    ivy(p, s * 3.958, 4.898, 2.464, s > 0 ? 14 : 8);
    ivy(p, s * 3.726, 4.921, 2.491, 4);
    ivy(p, s * 1.498, 6.623, 3.283, 6);
    box(p, 0x674537, s * 3.996, 2.406, 2.321, 0.11, 4.62, 0.11, "iron");
    for (const y of [0.86, 2.462, 4.418]) pole(p, brass, s * 3.996, y, 2.321, 0.092, 0.105);
  }
  box(p, red, 0, 3.617, 1.85, 3.04, 7.397, 2.58, "brick");
  for (const s of both)
    for (let i = 0; i < 15; i++)
      box(
        p,
        i % 2 ? 0xd2ae81 : 0xffdcaa,
        1.402 * s,
        0.262 + i * 0.447,
        3.151,
        i % 2 ? 0.309 : 0.446,
        0.416,
        0.213,
        "stone",
      );
  for (const y of [0.284, 3.953, 6.64, 7.099]) box(p, cream, 0, y, 1.85, 3.334, 0.217, 2.843, "stone");
  entry(p, 0, 3.198, 0x74442c);
  plaque(p, "Waterloo", 0, 3.392, 3.27, 2.981, 0.712, 0x243241);
  clock(p, 0, 5.335, 3.218, 1.041);
  part(p, cone, slate, 0, 8.338, 1.85, 2.61, 2.365, 2.332, "shingles").rotation.y = pi / 4;
  flag(p, 0, 9.792, 1.85, 0xf2ad24);
}
function observatory(p) {
  const navy = 0x2d557b,
    copper = 0xd27945;
  box(p, 0xffc88c, 0, 1.941, 0, 7.56, 4, 4.47, "stone");
  for (const y of [0.24, 3.87, 4.226]) box(p, navy, 0, y, 0, 7.874, 0.298, 4.78);
  for (const s of both) {
    windowBay(p, s * 2.426, 1.94, 2.225, 1.574, 2.084, navy, true);
    awning(p, s * 2.426, 3.172, 2.334, 2.129, navy);
    planter(p, s * 2.426, 0.756, 2.57, 1.83);
    const wall = node(p, s * 3.78, 0, 0);
    wall.rotation.y = (s * pi) / 2;
    for (const x of [-1.19, 1.19]) windowBay(wall, x, 1.938, 0, 1.57, 2.064, navy, true);
  }
  entry(p, 0, 2.324, navy);
  plaque(p, "Vision Spatial", 0, 3.412, 2.697, 3.99, 0.702, navy);
  pole(p, navy, 0, 4.673, 0, 2.55, 0.814);
  for (let i = 0; i < 24; i++) {
    const a = (i * pi) / 12;
    box(p, brass, 2.525 * Math.sin(a), 4.706, 2.525 * Math.cos(a), 0.098, 0.797, 0.127, "iron").rotation.y = a;
  }
  part(p, dome, copper, 0, 5.023, 0, 2.623, 2.574, 2.623, "iron");
  for (const y of [5.045, 5.78, 6.643]) pole(p, 0xf5a657, 0, y, 0, Math.sqrt(2.66 ** 2 - (y - 5) ** 2), 0.093);
  // Standing seams around the segmented copper dome.
  const seam = new T.TorusGeometry(2.636, 0.036, 6, 18, pi * 0.5);
  for (let i = 0; i < 16; i++) part(p, seam, 0x91512d, 0, 5.024, 0, 1, 0.984, 1, "iron").rotation.y = (i * pi) / 8;
  const scope = node(p, 0, 6.304, 1.28);
  scope.rotation.set(pi / 2 - 0.37, -0.418, 0, "YXZ");
  pole(scope, navy, 0, 1.545, 0, 0.568, 3.08);
  for (const y of [0.9, 1.981, 2.786, 3.1]) pole(scope, brass, 0, y, 0, 0.669, 0.204);
  pole(scope, 0x263345, 0, 3.18, 0, 0.555, 0.064);
  const optic = paint(256, 256, (c) => {
    const sky = c.createLinearGradient(65, 12, 147, 249);
    for (const [k, color] of [
      [0, "#151c42"],
      [0.36, "#164d94"],
      [0.62, "#267bb0"],
      [0.77, "#56ddd7"],
      [0.94, "#1473a3"],
      [1, "#102f58"],
    ])
      sky.addColorStop(k, color);
    c.fillStyle = sky;
    c.fillRect(0, 0, 256, 256);
    for (const [x, y, r, alpha] of [
      [86, 72, 39, 0.32],
      [70, 66, 16, 0.88],
      [139, 93, 6, 0.7],
      [183, 194, 17, 0.21],
    ]) {
      c.fillStyle = "rgba(236,255,255," + alpha + ")";
      c.beginPath();
      c.arc(x, y, r, 0, 2 * pi);
      c.fill();
    }
    c.strokeStyle = "#c7ffffa0";
    c.lineWidth = 6;
    c.beginPath();
    c.arc(128, 128, 101, 0.2, 1.54);
    c.stroke();
  });
  const lens = new T.Mesh(new T.CircleGeometry(0.455, 48), new T.MeshBasicMaterial({ map: optic }));
  lens.position.set(0, 3.242, 0);
  lens.rotation.x = -pi / 2;
  scope.add(lens);
  for (const [r, c] of [
    [0.647, 0x513c30],
    [0.551, 0x79532e],
    [0.463, 0xe1b060],
  ]) {
    part(scope, ring, c, 0, 3.22, 0, r, r, 0.34, "iron").rotation.x = pi / 2;
  }
  for (let i = 0; i < 8; i++)
    orb(scope, cream, 0.549 * Math.cos((i * pi) / 4), 3.266, 0.549 * Math.sin((i * pi) / 4), 0.029);
}
function studio(p) {
  const lilac = 0x64529b;
  for (const s of both) {
    box(p, cream, s * 2.285, 2.32, 0, 2.857, 4.805, 4.474, "plaster");
    for (const y of [1.486, 3.643]) {
      windowBay(p, s * 2.255, y, 2.261, 2.088, 1.44, lilac);
      const side = node(p, s * 3.716, y, 0);
      side.rotation.y = (s * pi) / 2;
      for (const x of [-1.065, 1.065]) windowBay(side, x, 0, 0, 1.653, 1.432, lilac);
    }
    planter(p, s * 2.285, 0.641, 2.643, 2.143);
    planter(p, s * 2.285, 2.801, 2.643, 2.143);
  }
  for (const y of [0.147, 2.526, 4.74]) {
    part(p, soft, lilac, 0, y, 0, 8.039, 0.273, 5.286);
    part(p, soft, 0xf7eee2, 0, y + 0.164, 0, 7.83, 0.139, 5.103);
  }
  part(p, soft, lilac, 0, 2.866, 0.197, 2.767, 5.983, 4.915);
  // Dark photovoltaic glass and raised metal frames on the studio roof.
  for (const s of both) {
    const panel = node(p, s * 2.723, 5.13, 0);
    panel.rotation.x = 0.185;
    box(panel, slate, 0, 0, 0, 1.862, 0.232, 3.317, "iron");
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 7; j++)
        box(panel, 0x21466f, (i - 1.5) * 0.446, 0.146, (j - 3) * 0.453, 0.415, 0.06, 0.418, "glass");
  }
  entry(p, 0, 2.705, slate);
  plaque(p, "eSSENTIAL", 0, 3.436, 2.752, 3.41, 0.702, lilac);
  pole(p, 0x276abb, 0, 4.904, 2.698, 0.905, 0.153).rotation.x = pi / 2;
  part(p, ring, cream, 0, 4.904, 2.803, 0.826, 0.826, 0.64);
  orb(p, cream, 0, 5.282, 2.876, 0.143);
  box(p, cream, 0, 4.841, 2.865, 0.129, 0.409, 0.084);
  for (const s of both) {
    beam(p, cream, [0, 5, 2.876], [s * 0.491, 5.108, 2.876], 0.114, 0.067);
    beam(p, cream, [0, 4.716, 2.876], [s * 0.283, 4.402, 2.876], 0.126, 0.071);
    for (let i = 0; i < 4; i++) pole(p, slate, s * 1.087, 0.448 + i * 0.063, 4.681 - i * 0.474, 0.038, 0.836);
    beam(p, brass, [s * 1.087, 0.854, 4.767], [s * 1.087, 1.073, 3.173], 0.073, 0.077);
  }
  box(p, stone, 0, 0.127, 3.974, 2.029, 0.17, 1.94, "stone").rotation.x = 0.158;
}
function carton(p, x, y, z, s) {
  box(p, 0xd39353, x, y + s * 0.5, z, s, s, s, "wood");
  box(p, 0x135b9f, x, y + s * 0.5, z, s * 0.246, s + 0.016, s + 0.015);
  box(p, cream, x - s * 0.267, y + s * 0.692, z + s * 0.508, s * 0.266, s * 0.188, 0.029);
}
function depot(p) {
  const navy = 0x223950;
  const trolley = node(p, 2.486, 0, 4.32);
  trolley.rotation.y = -0.58;
  for (const s of both) {
    pole(trolley, slate, s * 0.426, 0.226, 0, 0.207, 0.13).rotation.z = pi / 2;
    pole(trolley, brass, s * 0.35, 0.999, 0, 0.053, 1.59);
  }
  box(trolley, gold, 0, 1.813, 0, 0.91, 0.112, 0.144);
  box(trolley, gold, 0, 0.218, 0.313, 0.902, 0.114, 0.784);
  carton(trolley, 0, 0.281, 0.38, 0.685);
  carton(trolley, 0, 0.968, 0.38, 0.609);
  box(p, 0xbb6649, 0, 2.127, 0, 8.034, 4.349, 4.75, "brick");
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 2.646;
    box(p, slate, x, 4.669, 0, 2.61, 0.994, 4.6, "iron");
    windowBay(p, x, 4.695, 2.281, 2.325, 0.552, navy, true);
    box(p, navy, x, 5.32, 0, 2.94, 0.27, 5.104, "iron").rotation.z = 0.136;
    box(p, navy, x, 1.725, 2.413, 2.46, 3.39, 0.18, "iron");
    for (let j = 0; j < 11; j++) box(p, 0x7291a4, x, 0.224 + j * 0.246, 2.56, 2.135, 0.216, 0.144, "iron");
    print(p, "0" + (i + 1), x, 3.1, 2.526, 1.1, 0.477);
    for (const s of both) pole(p, gold, x + s * 0.996, 0.46, 2.971, 0.09, 0.92);
  }
  for (const x of [-2.676, 2.654]) {
    box(p, 0x566572, x, 5.654, -0.93, 1.374, 0.605, 1.155, "iron");
    for (let i = 0; i < 4; i++) box(p, navy, x, 5.501 + i * 0.108, -0.327, 1.204, 0.049, 0.075, "iron");
    pole(p, slate, x, 5.978, -0.938, 0.484, 0.104);
    for (let i = 0; i < 6; i++) box(p, 0x839392, x, 6.04, -1.284 + i * 0.129, 0.611, 0.046, 0.053, "iron");
  }
  box(p, navy, 0, 3.643, 2.718, 8.762, 0.205, 1.529, "iron");
  box(p, gold, 0, 3.638, 3.48, 8.763, 0.131, 0.142);
  plaque(p, "amazon", 0, 4.432, 3.286, 3.876, 1.44, navy);
  for (let i = 0; i < 12; i++) {
    const x = i / 6 - 1;
    box(p, gold, x, 3.857 + 0.131 * x * x, 3.49, 0.191, 0.068, 0.065).rotation.z = 0.28 * x;
  }
  for (const s of both) {
    const wall = node(p, s * 4.011, 0, 0);
    wall.rotation.y = (s * pi) / 2;
    for (const x of [-1.27, 0, 1.27]) windowBay(wall, x, 2.61, 0, 0.93, 1.744, navy);
  }
  for (let i = 0; i < 5; i++) carton(p, -3.026 + (i % 3) * 0.831, Math.floor(i / 3) * 0.814, 3.741, 0.815);
  carton(p, 2.556, 0, 3.78, 1.176);
}
function post(p) {
  const teal = 0x00796c;
  box(p, 0xffdfa5, 0, 2.202, 0, 7.428, 4.444, 4.519, "plaster");
  roof(p, 0, 4.436, 0, 8.387, 5.662, 2.337, teal);
  chimney(p, 2.555, 5.867, -0.255);
  for (const s of both) {
    for (const y of [0.416, 3.012, 4.267]) box(p, teal, 0, y, 0, 7.642, 0.218, 4.681, "wood");
    windowBay(p, 2.326 * s, 1.745, 2.265, 1.769, 1.674, teal, true);
    planter(p, 2.33 * s, 0.801, 2.569, 1.966);
    awning(p, 2.33 * s, 2.897, 2.461, 2.192, teal);
    const wall = node(p, s * 3.721, 0, 0);
    wall.rotation.y = (s * pi) / 2;
    for (const x of [-1.134, 1.134]) windowBay(wall, x, 1.989, 0, 1.651, 2.216, teal, true);
  }
  for (const s of both) {
    ivy(p, s * 3.477, 4.329, 2.522, s > 0 ? 7 : 10);
    ivy(p, s * 3.197, 4.336, 2.543, 4);
  }
  entry(p, 0, 2.348, teal);
  plaque(p, "GoDaddy", 0, 3.693, 2.517, 3.902, 0.863, teal);
  box(p, teal, 0, 5.082, 1.183, 2.533, 1.914, 2.568, "wood");
  roof(p, 0, 5.993, 1.17, 3.137, 3.078, 0.845, 0x245869);
  box(p, cream, 0, 5.073, 2.527, 1.714, 1.099, 0.19);
  for (const s of both) beam(p, teal, [0, 5, 2.657], [s * 0.789, 5.481, 2.657], 0.095, 0.061);
  orb(p, 0xc94535, 0, 4.997, 2.697, 0.172, 0.172, 0.091);
  pole(p, 0xb6382d, 2.986, 0.879, 3.773, 0.378, 1.744);
  pole(p, slate, 2.986, 0.164, 3.773, 0.455, 0.252);
  orb(p, 0xe1463a, 2.986, 1.765, 3.773, 0.439, 0.192, 0.439);
  box(p, slate, 2.986, 1.393, 4.128, 0.433, 0.093, 0.073);
}
function lodge(p) {
  const coral = 0xd54d45;
  box(p, 0xffb575, 0, 2.65, 0, 8.036, 5.444, 4.621, "wood");
  roof(p, 0, 5.303, 0, 9.091, 5.74, 2.534, coral);
  for (const s of both) {
    chimney(p, s * 3.226, 6.76, -0.14);
    for (const y of [1.484, 4.043]) windowBay(p, s * 2.769, y, 2.302, 1.608, 1.733, cream, true);
    for (const x of [1.696, 3.853]) box(p, timber, s * x, 2.69, 2.413, 0.214, 5.4, 0.252, "wood");
    planter(p, s * 2.77, 3.143, 3.62, 1.829);
    planter(p, s * 2.77, 0.498, 2.656, 1.843);
    const wall = node(p, s * 4.021, 0, 0);
    wall.rotation.y = (s * pi) / 2;
    for (const x of [-1.174, 1.174]) for (const y of [1.48, 4.047]) windowBay(wall, x, y, 0, 1.563, 1.729, cream, true);
  }
  box(p, timber, 0, 2.827, 2.885, 8.364, 0.245, 1.459, "wood");
  for (let i = -13; i <= 13; i++) box(p, cream, i * 0.311, 3.348, 3.456, 0.077, 0.951, 0.097, "wood");
  box(p, timber, 0, 3.824, 3.476, 8.453, 0.126, 0.153, "wood");
  box(p, cream, 0, 3.122, 2.057, 3.296, 6.4, 3.436, "plaster");
  roof(p, 0, 6.324, 2.044, 4.125, 4.193, 1.687, coral);
  entry(p, 0, 3.772, coral);
  plaque(p, "Asana", 0, 3.533, 3.936, 3.642, 0.843, 0x373146);
  for (const [x, y, c] of [
    [-0.477, 4.852, 0xf54c65],
    [0.477, 4.852, 0xff7643],
    [0, 5.706, 0xee3466],
  ])
    orb(p, c, x, y, 3.889, 0.447, 0.447, 0.21);
  flag(p, 0, 8.646, 2.146, coral);
}

export function building(scene, stop) {
  const p = node(scene, stop.x, stop.y, stop.z);
  p.rotation.y = -stop.side * 0.328;
  box(p, 0x84796a, 0, -1.18, 0, 8.614, 2.34, 5.346, "stone");
  ({ school: college, camera: observatory, robot: studio, parcel: depot, mailbox: post, mushroom: lodge })[stop.model](
    p,
  );
  batch(p);
  return p;
}

function groundMap() {
  return paint(1536, 4096, (c, W, H) => {
    c.translate(W / 2, (H * 72) / 96);
    c.scale(W / 38, H / 96);
    c.fillStyle = "#83ae55";
    c.fillRect(-19, -72, 38, 96);
    for (let i = 0; i < 31000; i++) {
      const x = rnd() * 38 - 19,
        z = rnd() * 96 - 72,
        r = 0.023 + rnd() ** 5 * 1.37;
      c.fillStyle = ["#376b4224", "#284f3615", "#e4e46b24", "#f2ed9a2a"][i % 4];
      c.beginPath();
      c.ellipse(x, z, r, r * 0.63, rnd() * pi, 0, pi * 2);
      c.fill();
    }
    const path = new Path2D();
    for (let u = -24; u <= 72; u += 0.125) path.lineTo(trail(u), -u);
    c.lineJoin = c.lineCap = "round";
    for (const [w, color] of [
      [5.85, "#a8ba65"],
      [5.36, "#c8ae71"],
      [5.1, "#ddba7c"],
      [4.78, "#e9c689"],
    ]) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.stroke(path);
      for (let i = 0; i < 6; i++) {
        const x = i % 2 ? 1 : -1;
        c.fillStyle = color;
        c.beginPath();
        c.ellipse(x * 6.4, -i * 12 - 1.4, 4.446, w * 0.658, 0, 0, pi * 2);
        c.fill();
      }
    }
    for (let i = 0; i < 15500; i++) {
      const u = rnd() * 95 - 23,
        x = trail(u) + (rnd() - 0.5) * 6.6;
      c.fillStyle = ["#cd96542a", "#91663423", "#fff0b34a", "#f7da9145"][i % 4];
      c.beginPath();
      c.ellipse(x, -u, 0.039 + rnd() ** 4 * 0.364, 0.025 + rnd() * 0.096, rnd(), 0, pi * 2);
      c.fill();
    }
    // Irregular courses of inset trail stones. Follow the tangent of each bend.
    for (let u = -23; u < 71; ) {
      const dx = (trail(u + 0.1) - trail(u - 0.1)) * 5;
      const n = rnd() > 0.56 ? 3 : 4;
      c.save();
      c.translate(trail(u), -u);
      c.rotate(Math.atan(dx));
      for (let j = 0; j < n; j++) {
        if (rnd() < 0.126) continue;
        const w = 3.28 / n - 0.038;
        const x = (j / n - 0.5) * 3.28,
          y = (rnd() - 0.5) * 0.074;
        c.fillStyle = "#aa7f4f88";
        c.beginPath();
        c.roundRect(x, y + 0.045, w, 0.54, 0.112);
        c.fill();
        c.fillStyle = ["#eac592", "#efd3a2", "#e5bd89", "#ecc998", "#f1cd9b"][Math.floor(rnd() * 5)];
        c.beginPath();
        c.roundRect(x, y, w, 0.513, 0.113);
        c.fill();
        c.fillStyle = "#fff3cc7d";
        c.fillRect(x + 0.098, y + 0.027, w - 0.214, 0.032);
      }
      c.restore();
      u += 0.608 / Math.hypot(dx, 1);
    }
    // Feather the road shoulder with irregular soil, moss and gravel.
    for (let j = 0; j < 6900; j++) {
      const t = ((j * 0.6179) % 95) - 23,
        side = j % 2 ? 1 : -1;
      if (Math.abs(t - 12 * Math.round(t / 12)) < 2.72 && side === (Math.round(t / 12) % 2 ? 1 : -1)) continue;
      const dx = (trail(t + 0.1) - trail(t - 0.1)) * 5,
        norm = Math.hypot(1, dx);
      const d = side * (2.785 + 0.228 * Math.sin(t * 3) + 0.34 * Math.cos(j * 33.431));
      const x = trail(t) + d / norm,
        z = -t + (dx * d) / norm;
      c.fillStyle = ["#7294434a", "#b0925d57", "#afbf6b5d", "#d7b07789", "#9a944847"][j % 5];
      c.beginPath();
      c.ellipse(x, z, 0.028 + 0.15 * Math.abs(Math.sin(j)), 0.031 + 0.092 * Math.abs(Math.cos(j)), j, 0, pi * 2);
      c.fill();
    }
    // Baked contact shading under foundations, window boxes and conifers.
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? 1 : -1;
      c.save();
      c.translate(7.65 * s, -3.42 - 12 * i);
      c.rotate(s * 0.328);
      for (let j = 0; j < 28; j++) {
        const r = j * 0.071;
        c.fillStyle = "#3c212409";
        c.beginPath();
        c.roundRect(-4 - r, -2.5 - r, 8 + 2 * r, 5.2 + 2 * r, r + 0.21);
        c.fill();
      }
      c.restore();
    }
    for (const s of both) {
      const g = c.createLinearGradient(s * 5, 0, s * 13, 0);
      g.addColorStop(0, "#16473000");
      g.addColorStop(1, "#18442ebb");
      c.fillStyle = g;
      c.fillRect(0, -72, 18 * s, 96);
    }
    const pool = (x, z, r, color) => {
      const g = c.createRadialGradient(x, z, 0, x, z, r);
      g.addColorStop(0, color);
      g.addColorStop(1, "#00000000");
      c.fillStyle = g;
      c.fillRect(x - r, z - r, 2 * r, 2 * r);
    };
    for (let i = 0; i < 6; i++) {
      const u = i * 12 - 1.42,
        x = trail(u) - (i % 2 ? 1 : -1) * 4.94;
      pool(x, -u, 1.93, "#ffba54c4");
      pool(x, -u, 0.46, "#442329ad");
    }
    pool(4.864, 1.54, 1.7, "#3223329e");
    pool(-4.295, -59.48, 1.7, "#3223329e");
    const pixels = c.getImageData(0, 0, W, H);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const v = (rnd() - 0.5) * 25;
      for (let k = 0; k < 3; k++) pixels.data[i + k] += v;
    }
    c.putImageData(pixels, 0, 0);
  });
}
function terrainY(x, u) {
  const edge = T.MathUtils.smoothstep(
    Math.abs(x) + 0.88 * Math.sin(u * 0.52 + x * 0.18) + 0.49 * Math.cos(u * 1.21),
    10.8,
    17.9,
  );
  const shelf = Math.floor((u + 3.96) / 12);
  const blend =
    T.MathUtils.smoothstep(Math.abs(x), 4.9, 7.4) *
    clamp(x * (shelf % 2 ? 1 : -1), 0, 1) *
    (1 - T.MathUtils.smoothstep(u - shelf * 12, 5.97, 7.98));
  const flat = T.MathUtils.lerp(grade(u), clamp(shelf, 0, 5) * 3.2, blend);
  return flat + edge * (0.92 * Math.sin(x * 2) + 1.24 * Math.sin(u * 0.73 + x) - 16 * edge);
}
const contacts = [];
function bakeContacts(ground) {
  const map = ground.material.map,
    c = map.image.getContext("2d");
  const stamp = paint(64, 64, (ctx) => {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "#351821ae");
    grad.addColorStop(0.42, "#37201b55");
    grad.addColorStop(1, "#4b2b2500");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  });
  c.save();
  c.resetTransform();
  c.translate(map.image.width / 2, map.image.height * 0.75);
  c.scale(map.image.width / 38, map.image.height / 96);
  for (const [x, z, r, opacity = 0.77] of contacts) {
    c.globalAlpha = opacity;
    c.drawImage(stamp.image, x - r, z - r, r * 2, r * 2);
  }
  c.restore();
  map.needsUpdate = true;
  contacts.length = 0;
}
function terrain(scene) {
  const geo = new T.PlaneGeometry(38, 96, 120, 354);
  geo.rotateX(-pi / 2);
  geo.translate(0, 0, -24);
  const v = geo.attributes.position;
  for (let i = 0; i < v.count; i++) v.setY(i, terrainY(v.getX(i), -v.getZ(i)));
  geo.computeVertexNormals();
  const map = groundMap();
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ map, roughness: 1, bumpMap: map, bumpScale: 0.058 }));
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
// Sculpt a draping, scalloped crown with a rolled lower lip.
// Coarse fracture planes and irregular, lichen-stained contact edges.
const granite = new T.SphereGeometry(1, 9, 6);
{
  const points = granite.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i),
      z = points.getZ(i);
    const r = 1 + 0.13 * Math.sin(x * 11 + y * 8 + z * 7);
    points.setXYZ(i, x * r * 0.54, Math.min(0.42, y * r * 0.55), z * r * 0.51);
  }
  granite.computeVertexNormals();
  const remember = seed,
    map = swatch("granite");
  seed = remember;
  mats.rock = new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.076, flatShading: true, roughness: 0.94 });
}
const crown = new T.SphereGeometry(1, 24, 10);
{
  const v = crown.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const y = v.getY(i),
      a = Math.atan2(v.getX(i), v.getZ(i));
    const roll = (1 - y) * 0.5,
      t = Math.pow(roll, 0.83);
    const r = Math.sin(t * 2.11) * Math.min(1, Math.sqrt(1 + y) * 2.76) * (1 + 0.056 * Math.sin(8 * a) * t);
    v.setXYZ(i, r * Math.sin(a), 0.51 - t + 0.049 * Math.cos(8 * a) * r, r * Math.cos(a));
  }
  crown.computeVertexNormals();
}
const canopy = new T.SphereGeometry(1, 22, 14);
{
  const v = canopy.attributes.position,
    colors = new Float32Array(v.count * 3);
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = v.getY(i),
      z = v.getZ(i);
    const wave = Math.sin(x * 6 + y * 4) * Math.sin(5 * z + y * 7) + 0.36 * Math.cos(8 * x - 9 * z);
    const radius = 1 + 0.041 * wave;
    v.setXYZ(i, x * radius, y * radius, z * radius);
    new T.Color(0.89 + 0.26 * y + 0.05 * wave, 0.91 + 0.17 * y, 0.98 - 0.22 * y).toArray(colors, 3 * i);
  }
  canopy.setAttribute("color", new T.BufferAttribute(colors, 3));
  canopy.computeVertexNormals();
  mats.leaves = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.87 });
}
function fir(root, x, y, z, h) {
  const p = node(root, x, y, z);
  p.scale.setScalar(h);
  pole(p, 0x795034, 0, 0.249, 0, 0.056, 0.518, "wood");
  const broad = Math.sin(x * 4 + z * 3) > 0.21;
  if (Math.abs(x) > 10 && z < -54 && x > 0 && z > -66) p.position.x += 1.81;
  for (let i = 0; i < 4; i++) {
    const a = i * 2.4;
    beam(p, 0x6e4635, [0, 0.12, 0], [0.146 * Math.cos(a), -0.041, 0.146 * Math.sin(a)], 0.054, 0.046);
  }
  const cols = rnd() > 0.54 ? [0x256053, 0x277869, 0x43915e, 0x69ac61] : [0x325b47, 0x428550, 0x59a053, 0x8bbb4e];
  if (broad) {
    const palette = z % 4 > 1 ? [0xa2472d, 0xdc6730, 0xf3aa41] : [0x2e6845, 0x51882f, 0x8caf3d];
    const lean = 0.16 * Math.sin(x * 5 + z);
    pole(p, 0x78432c, 0, -0.035, 0, 0.06, 0.236, "wood");
    for (let j = 0; j < 5; j++) {
      const a = 2.4 * j + x,
        d = j === 0 ? 0 : 0.194 + 0.044 * Math.sin(j * 9),
        top = j === 0 ? 0.757 : 0.588 + 0.091 * Math.cos(a * 2.07);
      const cx = d * Math.sin(a) + lean * top,
        cz = d * Math.cos(a),
        size = 0.175 + 0.03 * Math.sin(a);
      beam(p, timber, [0, 0.22, 0], [cx, top, cz], 0.055, 0.058);
      for (let k = 0; k < 3; k++) {
        const az = a + k * 2.1;
        const leaves = orb(
          p,
          palette[((k + j) % 2) + 1],
          cx + size * 0.78 * Math.sin(az),
          top + 0.37 * size,
          cz + size * 0.78 * Math.cos(az),
          size * 0.51,
          size * 0.134,
          size * 0.25,
        );
        leaves.rotation.set(0.34 * Math.sin(az), az + 0.64, 0.48 * Math.cos(az));
      }
      part(
        p,
        canopy,
        palette[j === 0 ? 2 : top > 0.44 ? 1 : 0],
        cx,
        top,
        cz,
        size * 1.14,
        size * (1 + 0.28 * Math.cos(x * 8)),
        size,
        "leaves",
      ).rotation.y = a;
    }
    return;
  }
  for (let i = 0; i < 4; i++) {
    const r = (0.306 - i * 0.048) * (1 + 0.19 * Math.sin(x * 5 + z) + 0.058 * Math.cos(z + i));
    p.rotation.z = 0.096 * Math.sin(z + 3 * x);
    if (i < 3)
      for (let j = 0; j < 7; j++) {
        const a = (2 * pi * j) / 7 + i * 0.71;
        const twig = orb(
          p,
          cols[i],
          r * 0.77 * Math.cos(a),
          0.248 + i * 0.16,
          r * 0.77 * Math.sin(a),
          r * 0.37,
          0.108,
          r * 0.354,
        );
        twig.rotation.z = 0.49 * Math.cos(a);
      }
    part(p, crown, cols[i], 0, 0.337 + 0.16 * i, 0, r, 0.432, r).rotation.y = i * 0.56;
  }
}
function boulder(p, x, y, z, r) {
  contacts.push([x, z, r * 1.19]);
  const b = part(
    p,
    granite,
    [0x999893, 0x807675, 0xb7a697][Math.floor(rnd() * 3)],
    x,
    y,
    z,
    r * 1.476,
    r * 1.087,
    r * 1.122,
    "rock",
  );
  b.rotation.set(rnd() * 0.351, rnd() * pi, rnd() * 0.44);
  if (r > 1.17) part(p, granite, 0x779843, x, y + r * 0.4, z, r * 1.24, r * 0.34, r * 1.05).rotation.copy(b.rotation);
}
function bloom(p, x, y, z) {
  contacts.push([x + 0.2, z + 0.15, 0.36, 0.47]);
  const col = [0xf6c64c, cream, 0xff7657, 0xb2a6ef][Math.floor(rnd() * 4)];
  for (let j = 0; j < 4; j++) {
    const dx = x + 0.43 * rnd(),
      dz = z + 0.384 * rnd(),
      h = 0.137 + rnd() * 0.263;
    orb(p, 0x508041, dx, y + h / 2, dz, 0.039, h * 0.55, 0.042);
    orb(p, col, dx, y + h, dz, 0.083, 0.075, 0.086);
  }
}
function rail(p, x0, u0, x1, u1) {
  const y0 = terrainY(x0, u0),
    y1 = terrainY(x1, u1);
  for (const [x, y, u] of [
    [x0, y0, u0],
    [x1, y1, u1],
  ]) {
    contacts.push([x, -u, 0.458]);
    box(p, timber, x, y + 0.458, -u, 0.188, 1.033, 0.198, "wood");
    box(p, 0xffdc8b, x, y + 0.96, -u, 0.207, 0.096, 0.219);
  }
  for (const h of [0.291, 0.748]) beam(p, 0xb5753e, [x0, y0 + h, -u0], [x1, y1 + h, -u1], 0.148, 0.122);
}
function lampX(i) {
  return i === 5 ? -1.23 : trail(i * 12 - 1.42) - (i % 2 ? 1 : -1) * 4.94;
}
function lamp(p, x, u) {
  const y = terrainY(x, u);
  pole(p, slate, x, y + 1.36, -u, 0.078, 2.77);
  pole(p, slate, x, y + 0.259, -u, 0.164, 0.578);
  for (const dy of [0.567, 2.568, 3.196]) pole(p, brass, x, y + dy, -u, 0.198, 0.095);
  pole(p, 0xffffcb, x, y + 2.889, -u, 0.191, 0.562, "glow");
  for (const s of both) pole(p, slate, x + s * 0.148, y + 2.889, -u + 0.092, 0.025, 0.574);
  part(p, cone, slate, x, y + 3.302, -u, 0.448, 0.32, 0.448, "iron").rotation.y = pi / 4;
  orb(p, brass, x, y + 3.485, -u, 0.085);
}
// Radial mountain belts share the same horizon. Each belt has a different
// silhouette; the snow line is based on slope and elevation.
function ridges(parent) {
  for (let layer = 0; layer < 3; layer++) {
    const geo = new T.PlaneGeometry(1, 1, 224, 22);
    const v = geo.attributes.position,
      colors = new Float32Array(3 * v.count);
    const rock = new T.Color([0x567e7b, 0x567894, 0x688399][layer]);
    const light = new T.Color(0xffefd9),
      snow = new T.Color(0xfff9f2);
    for (let i = 0; i < v.count; i++) {
      const a = v.getX(i) * pi * 2,
        t = v.getY(i) + 0.5,
        k = a + layer * 2.18;
      const r = 30 + layer * 8 + 17 * (1 - t) + Math.sin(7 * k) * 3 + Math.sin(k * 25) * 1.9 + Math.cos(k * 53) * 1.2;
      const x = Math.sin(a) * r,
        z = -28 + Math.cos(a) * r * 1.86;
      const peak =
        grade(-z) +
        2 +
        layer * 3 +
        Math.sin(9 * k) * 3 +
        Math.cos(k * 19) * 2 +
        Math.cos(38 * k) * 0.99 +
        Math.sin(74 * k) * 0.63;
      const y = -19 + (peak + 19) * t;
      v.setXYZ(i, x, y, z);
      const line = grade(-z) + 8.8 + Math.sin(k * 31) * 0.79 + Math.sin(k * 56) * 0.62;
      rock
        .clone()
        .lerp(light, 0.08 * (1 + Math.sin(k * 18)))
        .lerp(snow, T.MathUtils.smoothstep(y, line - 0.48, line + 0.64))
        .toArray(colors, i * 3);
    }
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    parent.add(
      new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, flatShading: true })),
    );
  }
}

function countryside(scene) {
  for (let i = 0; i < 6; i++) {
    const p = node(scene),
      sign = i % 2 ? 1 : -1;
    const u = i * 12;
    for (const s of both) {
      for (let j = 0; j < 6; j++) {
        const x = s * (12.3 + rnd() * 2.49),
          v = u - 4.4 + j * 2.217;
        boulder(p, x, terrainY(x, v), -v, 2 + rnd() * 1.472);
        if (j % 2 === 1) fir(p, x, terrainY(x, v) + 0.4, -v, 4.6 + rnd() * 4.628);
      }
      for (let j = 0; j < 3; j++) {
        const x = s * (11.61 + rnd() * 1.38),
          v = u + (s === sign ? -3.47 + j * 0.77 : 1.53 + j * 2.7);
        fir(p, x, terrainY(x, v), -v, 2.92 + rnd() * 2.697);
        boulder(p, x + 0.57, terrainY(x, v), -v, 0.8 + rnd() * 1.26);
      }
    }
    // Stone embankments alternate with the outside of the switchbacks.
    for (let j = 0; j < 7 && i < 5; j++) {
      const x = sign * (5.63 + j * 1.139),
        v = u + 6.95;
      for (let k = 0; k < 4; k++)
        part(p, soft, k === 3 ? 0xb5ad98 : 0x928474, x, grade(u) + 0.21 + k * 0.576, -v, 1.14, 0.628, 0.825, "stone");
      if (j % 2 === 0) bloom(p, x, grade(u) + 2.283, -v + 0.27);
    }
    for (let j = 0; j < 6; j++) {
      const v = u + 1 + j * 1.62;
      const px = (t) => trail(t) - sign * (3.51 + 0.26 * Math.sin(t));
      rail(p, px(v), v, px(v + 1.62), v + 1.62);
    }
    lamp(p, lampX(i), u - 1.42);
    for (let j = 0; j < 208; j++) {
      const v = u - 3.89 + rnd() * 12;
      const s = rnd() < 0.5 ? 1 : -1,
        x = trail(v) + s * (3.04 + rnd() ** 1.9 * 7.288);
      if ((Math.abs(x) < 2.7 && Math.abs(x - trail(v)) < 3.58) || (s === sign && v > u - 1.02 && v < u + 6.657))
        continue;
      if (
        (x > -7.82 && x < -1.02 && v > 57.02 && v < 62.84) ||
        (x > 3.1 && x < 6.51 && Math.abs(v + 1.54) < 1.3) ||
        (x < -7.38 && x > -9.74 && v < -2.9)
      )
        continue;
      const y = terrainY(x, v);
      if (j % 7 !== 0 && j % 9 !== 0) contacts.push(j % 5 === 0 ? [x, -v, 0.694, 0.55] : [x + 0.09, -v, 0.225, 0.42]);
      if (j % 9 === 0) bloom(p, x, y, -v);
      else if (j % 7 === 0) boulder(p, x, y, -v, 0.245 + rnd() * 0.594);
      else if (j % 5 === 0) orb(p, 0x669836, x, y + 0.129, -v, 0.497, 0.344, 0.47);
      else
        for (let k = 0; k < 3; k++)
          orb(
            p,
            k % 2 ? 0x91b73e : 0x548538,
            x + 0.092 * k,
            y + 0.124,
            -v,
            0.063,
            0.213 + rnd() * 0.104,
            0.066,
          ).rotation.z = (1 - k) * 0.624;
    }
    for (let j = 0; j < 27; j++) {
      const t = u + 1.12 + Math.floor(j / 7) * 2.07 + 0.71 * Math.sin(24.74 * j),
        side = Math.cos(j * 7.17) > 0 ? 1 : -1;
      const x = trail(t) + side * (2.061 + 0.427 * Math.sin(j * 2.245));
      const rock = part(
        p,
        granite,
        j % 3 ? 0xd4ad75 : 0xe9cd8e,
        x,
        grade(t) - 0.019,
        -t,
        0.278 + 0.14 * Math.cos(j),
        0.183,
        0.47,
        "plaster",
      );
      rock.rotation.y = t * 0.73;
    }
    if (i < 5) {
      for (let j = 0; j < 8; j++) {
        const t = u + 4.27 + 0.703 * j;
        const x = trail(t) - sign * (4.01 + 0.281 * Math.sin(t));
        contacts.push([x, -t, 0.832, 0.54]);
        for (let k = 0; k < (j < 2 || j > 5 ? 1 : 2); k++) {
          const b = part(
            p,
            soft,
            k ? 0xb2aa8f : 0x8f816e,
            x,
            grade(t) + 0.084 + 0.365 * k,
            -t,
            0.694,
            0.41,
            0.847,
            "plaster",
          );
          b.rotation.y = -Math.atan((trail(t + 0.25) - trail(t - 0.25)) * 2);
          b.rotation.x = 0.11;
        }
      }
    }
    // The uphill side of the bend exposes the edge of the paving.
    for (let j = 0; j < 13; j++) {
      const t = u + 0.96 + j * 0.675,
        side = -sign;
      const x = trail(t) + side * 2.88;
      const dx = trail(t + 0.34) - trail(t - 0.34);
      const v = grade(t + 0.34) - grade(t - 0.34);
      const curb = box(
        p,
        [0xac9b86, 0xd0ba94, 0xb9aa95][j % 3],
        x,
        grade(t) - 0.091,
        -t,
        0.365,
        0.39,
        Math.hypot(0.675, dx, v) - 0.029,
        "plaster",
      );
      curb.rotation.set(Math.atan2(v, Math.hypot(0.675, dx)), Math.atan2(-dx, 0.675), 0, "YXZ");
      if (j % 4 === 0)
        for (let k = 0; k < 7; k++) {
          const a = 2.4 * k;
          orb(
            p,
            k % 2 ? 0x85aa39 : 0x528245,
            x + 0.46 * side + 0.25 * Math.cos(a),
            grade(t) + 0.19,
            -t + 0.23 * Math.sin(a),
            0.135,
            0.31,
            0.115,
          ).rotation.z = 0.86 * Math.sin(a);
        }
    }
    batch(p);
  }
  const summit = node(scene);
  for (let i = 0; i < 25; i++) {
    const x = rnd() * 25 - 12.5,
      v = 67.8 + rnd() * 3.7;
    boulder(summit, x, 16.24, -v, 1.8 + rnd() * 1.68);
    if (i % 2) fir(summit, x, 16.5, -v, 3.06 + rnd() * 4.08);
  }
  for (let j = 0; j < 4; j++) rail(summit, -5 + j * 2, 65.84, -3 + j * 2, 65.84);
  for (const s of both) {
    rail(summit, s * 3.65, -10.78, s * 4.36, -8.12);
    rail(summit, s * 4.36, -8.12, s * 4.86, -6.47);
    rail(summit, s * 3.65, -10.78, s * 3.86, -13);
    for (let j = 0; j < 25; j++) {
      const x = s * (4.43 + rnd() * 6),
        v = -12 - rnd() * 6;
      if (j % 4) bloom(summit, x, 0, -v);
      else fir(summit, x, 0, -v, 1.214 + rnd() * 1.3);
    }
    for (let j = 0; j < 33; j++) {
      const x = s * (4.72 + rnd() * 6.69),
        v = -6.18 - rnd() * 5.78;
      if (j % 3 === 0) bloom(summit, x, 0, -v);
      else boulder(summit, x, 0, -v, rnd() * 0.864);
    }
  }
  bench(summit, 4.864, -1.54);
  bench(summit, -4.295, 59.48);
  for (const s of both) {
    for (let i = 0; i < 10; i++) bloom(summit, s * (4.73 + rnd() * 1.424), 0, 3.12 + rnd() * 1.61);
  }
  const board = node(summit, -8.6, 0, 3.25);
  board.rotation.y = 0.34;
  for (const s of both) box(board, timber, 0.853 * s, 0.916, 0, 0.127, 1.832, 0.145, "wood");
  box(board, timber, 0, 1.33, 0, 2.118, 1.214, 0.224, "wood");
  box(board, 0x185450, 0, 1.334, 0.115, 1.949, 1.038, 0.059);
  box(board, slate, 0, 2.022, 0, 2.345, 0.155, 0.527);
  print(board, "CAMPUS", 0, 1.688, 0.168, 1.543, 0.321);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.423,
      y = 1.186 + 0.003 * i;
    box(board, [cream, 0xffc23f, 0xffccac, cream][i], x, y, 0.166, 0.374, 0.519, 0.024).rotation.z =
      0.14 * Math.cos(i * 3);
    orb(board, 0xe35429, x, y + 0.216, 0.19, 0.036);
    for (let j = 0; j < 3; j++) box(board, 0x9e673e, x, y - j * 0.077, 0.195, 0.205, 0.019, 0.014);
  }
  const deck = node(summit, -4.3, 16, -60.14);
  for (let j = 0; j < 11; j++) {
    box(deck, [0xb77641, 0xc68453, 0xb7733c][j % 3], 0, 0.088, j * 0.41 - 2, 5.6, 0.146, 0.393, "wood");
    for (const s of both) orb(deck, slate, s * 2.631, 0.169, j * 0.41 - 2, 0.025, 0.009, 0.025);
  }
  box(deck, 0x82442d, 0, 0.034, 2.312, 5.685, 0.25, 0.168, "wood");
  for (const s of both) box(deck, timber, s * 2.772, 0.031, 0.08, 0.138, 0.238, 4.45, "wood");
  for (const x of [-2.666, -1.358, 0, 1.358, 2.666]) {
    box(deck, 0x703725, x, -0.067, 2.23, 0.204, 0.421, 0.297, "wood");
    orb(deck, brass, x, 0.071, 2.411, 0.047);
  }
  for (const c of [-2.64, -1.32, 0, 1.32, 2.64]) box(deck, timber, c, 0.586, -2, 0.127, 1.151, 0.127, "wood");
  for (const h of [0.483, 1.129]) box(deck, timber, 0, h, -2, 5.553, 0.135, 0.124, "wood");
  batch(summit);
  const distant = node(scene);
  ridges(distant);
  for (let i = 0; i < 32; i++) {
    const x = (i % 2 ? 1 : -1) * (24 + rnd() * 29),
      z = -rnd() * 97,
      y = grade(-z) + 11 + rnd() * 10;
    for (let k = -1; k <= 1; k++) orb(distant, 0xfff6e9, x + k * 2.327, y, z, 3.54, k ? 1.278 : 2.328, 1.923);
  }
  batch(distant, false);
  // A continuous forest floor around the ridge avoids a hard rectangular
  // edge when the entire itinerary is framed from above.
  const valley = node(scene);
  const valleyFloor = new T.PlaneGeometry(280, 195, 168, 145);
  valleyFloor.rotateX(-pi / 2);
  valleyFloor.translate(0, 0, -30);
  const vv = valleyFloor.attributes.position;
  function valleyY(x, z) {
    const hill =
      2.8 * Math.sin(x * 0.18 + z * 0.094) + 1.68 * Math.sin(z * 0.31 - x * 0.15) + 0.65 * Math.cos(z * 0.72 + x * 0.22);
    return grade(-z) - 9.2 + hill;
  }
  for (let i = 0; i < vv.count; i++) vv.setY(i, valleyY(vv.getX(i), vv.getZ(i)));
  valleyFloor.computeVertexNormals();
  const low = new T.Mesh(valleyFloor, new T.MeshLambertMaterial({ color: 0x89b8a6, flatShading: false }));
  valley.add(low);
  for (let j = 0; j < 132; j++) {
    const side = j % 2 ? 1 : -1;
    const x = side * (17 + rnd() * 68),
      z = 26 - rnd() * 118;
    const y = valleyY(x, z);
    const r = 0.65 + rnd() * 1.47;
    for (let n = 0; n < 9; n++) {
      const dx = x + Math.cos(n * 2.4) * Math.sqrt(n) * r * 0.88,
        dz = z + Math.sin(n * 2.4) * Math.sqrt(n) * r * 0.92;
      const size = r * (0.45 + 0.53 * rnd());
      part(
        valley,
        sphere,
        n % 2 ? 0x83ac9d : 0x90b8ac,
        dx,
        valleyY(dx, dz) - 0.168 * size,
        dz,
        size * 1.73,
        0.89 * size,
        size * 1.49,
      );
    }
  }
  for (let j = 0; j < 220; j++) {
    const z = 15 - rnd() * 94,
      x = (j % 2 ? 1 : -1) * (14.41 + rnd() * 6.45);
    orb(valley, j % 3 ? 0x568467 : 0x44686c, x, grade(-z) - 4.56, z, 2.2, 2.5 + rnd() * 3.17, 2.2);
  }
  batch(valley, false);
  return { valley, distant };
}
export function landscape(scene) {
  scene.background = paint(8, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "#6bc5ee");
    g.addColorStop(0.57, "#ffedc9");
    g.addColorStop(1, "#b9e1ee");
    c.fillStyle = g;
    c.fillRect(0, 0, 8, 256);
  });
  scene.fog = new T.Fog(0xc9e4f8, 18, 53);
  scene.add(new T.HemisphereLight(0xbfdfff, 0xf2b3a4, 1.34));
  const sun = new T.DirectionalLight(0xffddad, 3.05);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 0.2, far: 78 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00029;
  sun.shadow.normalBias = 0.072;
  sun.shadow.radius = 2.72;
  scene.add(sun, sun.target);
  const bounce = new T.DirectionalLight(0xffefd2, 1.11);
  bounce.position.set(-4, 5, -7);
  scene.add(bounce);
  const ground = terrain(scene);
  // Soft lantern halos, drawn in a single batch over the opaque pass.
  const halo = paint(96, 96, (c) => {
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, "#ffdf8499");
    g.addColorStop(0.31, "#ffa32642");
    g.addColorStop(1, "#ffac2c00");
    c.fillStyle = g;
    c.fillRect(0, 0, 96, 96);
  });
  const lights = new T.InstancedMesh(
    new T.PlaneGeometry(1.74, 1.74),
    new T.MeshBasicMaterial({
      map: halo,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    6,
  );
  for (let i = 0; i < 6; i++) {
    const u = i * 12 - 1.42,
      x = lampX(i);
    lights.setMatrixAt(i, new T.Matrix4().makeTranslation(x, terrainY(x, u) + 2.907, -u + 0.224));
  }
  scene.add(lights);
  const { valley, distant } = countryside(scene);
  bakeContacts(ground);
  const shade = paint(128, 128, (c) => {
    const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "#421a17c9");
    grad.addColorStop(0.46, "#60342b64");
    grad.addColorStop(1, "#74332400");
    c.fillStyle = grad;
    c.fillRect(0, 0, 128, 128);
  });
  const motes = new T.InstancedMesh(sphere, new T.MeshBasicMaterial({ color: 0xffe5a2 }), 64);
  motes.frustumCulled = false;
  const drift = new T.Object3D();
  scene.add(motes);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(2.18, 2.18, 6, 12),
    new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -pi / 2;
  scene.add(shadow);
  return {
    ground,
    backdrop(zoom) {
      distant.visible = zoom < 0.54;
      valley.visible = true;
    },
    update(pos, hop, t) {
      motes.visible = !!t;
      if (t)
        for (let i = 0; i < motes.count; i++) {
          const u = ((i * 13.37) % 78) - 8;
          const phase = t * 0.56 + i * 2.207;
          drift.position.set(
            Math.sin(i * 22.36) * 9 + Math.sin(phase) * 1.2,
            grade(u) + 0.62 + ((i * 7.31 + t * 0.36) % 3.81),
            -u + Math.cos(phase),
          );
          drift.scale.setScalar(0.028 * (1 + Math.cos(phase * 1.688)) * 0.5);
          drift.updateMatrix();
          motes.setMatrixAt(i, drift.matrix);
        }
      motes.instanceMatrix.needsUpdate = true;
      const z = Math.round(pos.z / 3) * 3 - 5,
        y = grade(-z);
      sun.target.position.set(0, y, z);
      sun.position.set(17, y + 21, z + 10);
      shadow.position.set(pos.x, 0, pos.z);
      const v = shadow.geometry.attributes.position;
      for (let i = 0; i < v.count; i++) v.setZ(i, grade(v.getY(i) - pos.z) + 0.023);
      v.needsUpdate = true;
      shadow.material.opacity = 1 - hop * 0.53;
      shadow.frustumCulled = false;
    },
  };
}
