import { outlines } from "./assets/lettering.js?v=5";
import * as T from "./assets/three-r170.js?v=3";

// Longitudinal coordinate u increases uphill. Each building sits on a flat
// shelf, joined to the next by a smooth ramp shared with the collision mesh.
export const interval = 12,
  start = -7,
  end = 65.35;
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
const bud = new T.SphereGeometry(1, 6, 4);
const sphere = new T.SphereGeometry(1, 10, 7);
const tube = new T.CylinderGeometry(1, 1, 1, 18);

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
  return part(p, Math.max(w, h, d) < 0.15 ? bud : sphere, c, x, y, z, w, h, d, m);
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
const detailClusters = [];
function batch(root, shadows = true, vegetation = false) {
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
    inst.castShadow =
      shadows &&
      inst.material !== mats.glow &&
      inst.material !== mats.spill &&
      inst.geometry !== bud &&
      inst.geometry !== tuft;
    if (vegetation && (inst.material === mats.leaves || inst.geometry === bud)) detailClusters.push(inst);
    inst.receiveShadow = shadows;
    ms.forEach((m, i) => {
      inst.setMatrixAt(i, m.matrixWorld.clone().premultiply(inv));
      inst.setColorAt(i, dye.set(m.userData.tint));
    });
    root.add(inst);
  }
}
// Project-specific letter outlines keep sign geometry independent of installed
// browser fonts. Each word is a single mesh including its counterforms.
const scriptFaces = new Map();
mats.letter = new T.MeshStandardMaterial({ roughness: 0.54, metalness: 0.08 });
mats.letter.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <opaque_fragment>",
    `
    float face=smoothstep(.63,.96,normal.z);
    outgoingLight=mix(outgoingLight*.59,diffuseColor.rgb,.725*face);
    #include <opaque_fragment>`,
  );
};
function lettering(p, key, x, y, z, w, h, color, arch = 0, slant = 0) {
  const cache = [key, w, h, arch, slant].join("/");
  if (!scriptFaces.has(cache)) {
    const forms = [];
    for (const glyph of outlines[key]) {
      const paths = glyph
        .map(([x, y, ...seq]) => {
          const path = new T.Shape();
          path.moveTo(x, y);
          for (let i = 0; i < seq.length; ) {
            const code = seq[i++];
            if (code === "L") path.lineTo(seq[i++], seq[i++]);
            else if (code === "Q") path.quadraticCurveTo(seq[i++], seq[i++], seq[i++], seq[i++]);
            else path.bezierCurveTo(seq[i++], seq[i++], seq[i++], seq[i++], seq[i++], seq[i++]);
          }
          path.closePath();
          const pts = path.getPoints(5);
          const area = pts.slice(1).reduce((sum, v, j) => sum + pts[j].x * v.y - pts[j].y * v.x, 0);
          return { path, area };
        })
        .sort((a, b) => Math.abs(b.area) - Math.abs(a.area));
      for (const { area, path } of paths) {
        if (area * paths[0].area < 0) paths[0].path.holes.push(path);
        else forms.push(path);
      }
    }
    const g = new T.ExtrudeGeometry(forms, {
      depth: 60,
      bevelThickness: 8,
      bevelSize: 7,
      bevelSegments: 1,
      curveSegments: 5,
    });
    g.center();
    g.computeBoundingBox();
    const size = g.boundingBox.getSize(new T.Vector3());
    g.scale(w / size.x, h / size.y, Math.min(0.122, h * 0.216) / size.z);
    const v = g.attributes.position;
    for (let i = 0; i < v.count; i++) {
      const a = v.getX(i),
        b = v.getY(i);
      v.setXYZ(i, a + b * slant, b - arch * ((2 * a) / w) ** 2, v.getZ(i));
    }
    g.computeVertexNormals();
    g.computeBoundingSphere();
    scriptFaces.set(cache, g);
  }
  return part(p, scriptFaces.get(cache), color, x, y, z, 1, 1, 1, "letter");
}
// A sign blank follows the outline of its own frame, rather than stretching
// texture coordinates around the ends of a box.
function relief(p, shape, color, x, y, z, depth, bevel = 0.018, finish = "matte") {
  const geo = new T.ExtrudeGeometry(shape, {
    depth,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 12,
  });
  return part(p, geo, color, x, y, z, 1, 1, 1, finish);
}
function cut(points) {
  const s = new T.Shape();
  s.moveTo(...points[0]);
  for (const pt of points.slice(1)) s.lineTo(...pt);
  s.closePath();
  return s;
}
function capsule(w, h, r = h / 2) {
  const a = w / 2,
    b = h / 2,
    s = new T.Shape();
  s.moveTo(-a + r, -b);
  s.lineTo(a - r, -b);
  s.quadraticCurveTo(a, -b, a, -b + r);
  s.lineTo(a, b - r);
  s.quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b);
  s.quadraticCurveTo(-a, b, -a, b - r);
  s.lineTo(-a, -b + r);
  s.quadraticCurveTo(-a, -b, -a + r, -b);
  return s;
}
function pennant(p, s) {
  const f = node(p, s * 2.338, 4.003, 1.857);
  f.scale.set(0.864, 0.807, 1);
  const cloth = cut([
    [-0.47, 0.932],
    [0.47, 0.932],
    [0.47, -0.468],
    [0, -0.92],
    [-0.47, -0.468],
  ]);
  relief(f, cloth, 0xf7b923, 0, 0, 0, 0.054);
  relief(f, cloth, 0x181825, 0, 0.042, 0.059, 0.024, 0.01).scale.set(0.89, 0.92, 1);
  lettering(f, "pennant", 0, 0.297, 0.14, 0.676, 0.537, 0xffdb55);
  for (const y of [-0.153, -0.381])
    for (const side of both)
      beam(f, 0xffcd43, [0, y - 0.154, 0.136], [side * 0.377, y + 0.065, 0.136], 0.079, 0.036, "letter");
  pole(f, brass, 0, 0.95, 0.023, 0.051, 1.195).rotation.z = pi / 2;
  for (const a of both) orb(f, gold, 0.603 * a, 0.95, 0.023, 0.079);
}
function collegeSign(p) {
  const f = node(p, 0, 3.579, 3.621);
  // Bow both edges to echo the fanlight and the curve of the clock.
  function ribbon(a, b) {
    const s = new T.Shape();
    s.moveTo(-a, -b - 0.12);
    s.quadraticCurveTo(0, -b + 0.213, a, -b - 0.12);
    s.lineTo(a, b - 0.12);
    s.quadraticCurveTo(0, b + 0.213, -a, b - 0.12);
    s.closePath();
    return s;
  }
  for (const side of both) {
    const end = node(f, side * 1.736, -0.127, -0.134);
    end.rotation.y = side * 0.36;
    relief(
      end,
      cut([
        [-0.318 * side, -0.321],
        [0.307 * side, -0.343],
        [0.168 * side, 0],
        [0.307 * side, 0.322],
        [-0.318 * side, 0.319],
      ]),
      0xffbf23,
      0,
      0,
      0,
      0.148,
      0.024,
      "iron",
    );
    part(f, ring, brass, side * 1.287, 0.357, 0.062, 0.112, 0.147, 0.266, "iron");
    box(f, brass, side * 1.287, 0.486, -0.166, 0.074, 0.093, 0.485, "iron");
    orb(f, 0xffc055, side * 1.287, 0.49, 0.07, 0.052);
    box(f, 0x493b2b, side * 1.399, 0, -0.202, 0.142, 0.253, 0.546, "iron");
  }
  relief(f, ribbon(1.827, 0.38), 0xf9b82d, 0, 0, 0, 0.126, 0.03, "iron");
  relief(f, ribbon(1.774, 0.337), 0x141926, 0, 0, 0.151, 0.032, 0.014);
  lettering(f, "college", 0, 0.061, 0.24, 3.127, 0.426, 0xffdc60, 0.126);
  for (const side of both) for (const y of [0.139, -0.262]) orb(f, cream, side * 1.694, y, 0.205, 0.035);
}
function visionSign(p) {
  const f = node(p, 0, 3.528, 3.188);
  const fin = cut([
    [-2.323, -0.426],
    [-2.117, 0.406],
    [2.317, 0.406],
    [2.109, -0.426],
  ]);
  relief(f, fin, 0x15243b, 0, 0, -0.132, 0.188, 0.028, "iron");
  relief(f, fin, 0x176577, 0, 0, 0.064, 0.062, 0.012).scale.set(0.978, 0.883, 1);
  for (const s of both) box(f, slate, s * 1.243, 0, -0.411, 0.147, 0.406, 0.907, "iron");
  lettering(f, "vision", -0.726, 0.008, 0.193, 1.419, 0.407, 0xfffffc, 0, 0.134);
  lettering(f, "spatial", 1.004, 0.008, 0.193, 1.718, 0.407, 0x85ffef, 0, 0.134);
  const badge = node(f, -2.148, 0.043, 0.182);
  badge.scale.setScalar(0.941);
  box(f, slate, -2.146, 0.031, -0.359, 0.203, 0.561, 0.921, "iron");
  for (const s of both) orb(f, brass, -2.146 + s * 0.253, 0.306, 0.292, 0.028);
  trim(badge, 0x173452, 0, 0, 0, 0.542, 0.148).rotation.x = pi / 2;
  part(badge, ring, 0x54e8e5, 0, 0, 0.069, 0.496, 0.496, 0.543, "letter");
  relief(
    badge,
    cut([
      [-0.382, -0.183],
      [-0.117, 0.251],
      [0.021, 0.043],
      [0.163, 0.228],
      [0.384, -0.183],
      [0.157, 0.021],
      [0.021, -0.149],
      [-0.116, 0.037],
    ]),
    0xf5ffff,
    0,
    0,
    0.072,
    0.061,
    0.009,
    "letter",
  );
  const signal = node(f, 2.155, -0.006, 0.152);
  relief(signal, capsule(0.39, 0.858, 0.084), 0x5b7991, 0, 0, -0.13, 0.102, 0.032, "iron");
  relief(signal, capsule(0.306, 0.776), 0x162c45, 0, 0, 0, 0.091, 0.017, "iron");
  for (const s of both) {
    pole(signal, 0x53647a, 0, s * 0.157, 0.118, 0.124, 0.057).rotation.x = pi / 2;
    orb(signal, s === 1 ? 0xe9663c : 0x5bffbf, 0, s * 0.157, 0.157, 0.096, 0.096, 0.052, s === 1 ? "iron" : "glow");
  }
}
function depotSign(p) {
  const f = node(p, 0, 4.481, 3.306);
  const navy = 0x172737;
  for (const s of both) {
    box(f, 0x43596d, s * 2.013, -0.071, -0.578, 0.169, 1.405, 0.174, "iron");
    beam(f, slate, [s * 2.013, 0.447, -0.107], [s * 2.013, -0.419, -0.62], 0.135, 0.146, "iron");
  }
  const panel = cut([
    [-2.231, -0.633],
    [-2.231, 0.49],
    [-2.02, 0.726],
    [1.996, 0.726],
    [2.231, 0.492],
    [2.231, -0.632],
  ]);
  relief(f, panel, 0x597390, 0, 0, -0.187, 0.181, 0.03, "iron");
  relief(f, panel, navy, 0, 0, 0.009, 0.091, 0.02).scale.set(0.962, 0.924, 1);
  lettering(f, "depot", 0, 0.231, 0.185, 3.316, 0.562, 0xffffff);
  const smile = new T.Shape();
  smile.moveTo(-1.738, -0.136);
  smile.bezierCurveTo(-1.216, -0.601, -0.11, -0.693, 0.694, -0.206);
  smile.quadraticCurveTo(0.756, -0.126, 0.662, -0.152);
  smile.bezierCurveTo(-0.137, -0.429, -1.11, -0.408, -1.719, -0.102);
  smile.quadraticCurveTo(-1.771, -0.096, -1.738, -0.136);
  const arrow = new T.Shape();
  arrow.moveTo(0.468, -0.116);
  arrow.bezierCurveTo(0.62, -0.023, 0.834, -0.044, 0.869, -0.092);
  arrow.quadraticCurveTo(0.941, -0.196, 0.725, -0.379);
  arrow.quadraticCurveTo(0.812, -0.2, 0.741, -0.141);
  arrow.quadraticCurveTo(0.696, -0.106, 0.468, -0.116);
  for (const a of [smile, arrow])
    relief(f, a, 0xff9f0f, 0, -0.013, 0.119, 0.068, 0.009, "letter").scale.set(0.916, 0.836, 1);
  for (const s of both) {
    for (let j = 0; j < 3; j++) box(f, 0xffb328, s * 2.276, -0.244 + j * 0.189, 0.057, 0.096, 0.088, 0.269, "letter");
    for (const h of [-0.423, 0.427]) orb(f, 0x9cacb1, s * 2.013, h, 0.122, 0.037);
  }
}
function postSign(p) {
  // A postmark with a scalloped postage-stamp edge and a wax seal.
  const f = node(p, 0, 3.845, 3.416);
  const a = 2.448,
    b = 0.501;
  const rim = new T.Shape();
  rim.moveTo(-a, -b);
  for (let i = 0; i < 25; i++) {
    const x = -a + (i * 2 * a) / 25;
    rim.quadraticCurveTo(x + 0.099, -b + 0.109, x + (2 * a) / 25, -b);
  }
  for (let i = 0; i < 5; i++)
    rim.quadraticCurveTo(a - 0.101, -b + ((i + 0.5) * 2 * b) / 5, a, -b + ((i + 1) * 2 * b) / 5);
  for (let i = 0; i < 25; i++) {
    const x = a - (i * 2 * a) / 25;
    rim.quadraticCurveTo(x - 0.099, b - 0.109, x - (2 * a) / 25, b);
  }
  for (let i = 0; i < 5; i++)
    rim.quadraticCurveTo(0.101 - a, b - ((i + 0.5) * 2 * b) / 5, -a, b - ((i + 1) * 2 * b) / 5);
  relief(f, capsule(5.06, 1.076, 0.12), 0x124c45, 0, 0, -0.203, 0.116, 0.032, "wood");
  relief(f, rim, 0xf8dda4, 0, 0, -0.063, 0.166, 0.012, "letter");
  relief(f, capsule(4.564, 0.776, 0.079), 0x88d8bc, 0, 0, 0.107, 0.065, 0.01, "letter");
  lettering(f, "post", 0.374, -0.004, 0.241, 3.297, 0.626, 0x112532);
  for (const s of both) {
    const h = part(f, ring, 0x0a313d, -1.812 + s * 0.095, 0.009, 0.223, 0.174, 0.305, 0.29, "letter");
    h.rotation.z = -s * 0.624;
  }
  box(f, 0x0a313d, -1.719, 0.01, 0.245, 0.153, 0.053, 0.045, "letter");
  for (const s of both) {
    box(f, 0x564133, s * 1.823, 0.194, -0.321, 0.097, 0.628, 0.706, "iron");
    orb(f, brass, s * 2.362, 0.004, 0.126, 0.064);
  }
}
function lodgeSign(p) {
  const f = node(p, 0, 3.458, 4.283);
  // The letters sit proud of a dark stained beam with split end caps.
  box(f, 0x663327, 0, 0, -0.057, 3.826, 0.896, 0.38, "wood");
  box(f, 0x482735, 0, 0, 0.141, 3.568, 0.822, 0.136, "wood");
  for (const s of both) {
    box(f, 0xab603c, 0, s * 0.425, 0.127, 3.906, 0.09, 0.217, "wood");
    box(f, 0x422531, s * 1.811, 0, 0.06, 0.193, 1.084, 0.384, "iron");
    for (const y of [-0.287, 0.287]) orb(f, brass, s * 1.811, y, 0.26, 0.052);
    beam(f, timber, [s * 1.693, -0.226, 0.099], [s * 1.994, -0.576, -0.647], 0.167, 0.164);
  }
  lettering(f, "lodge", 0, 0.025, 0.308, 2.337, 0.494, 0xfff5df);
}
function studioSign(p) {
  // Wrap the face of the cantilever and carry the blue trim around its return.
  const f = node(p, 0, 3.398, 4.035);
  for (const s of both) box(f, 0x2a3365, s * 1.837, -0.026, -0.821, 0.108, 0.706, 1.659, "iron");
  part(f, soft, 0x254a85, 0, 0, -0.558, 4.169, 0.864, 1.797, "iron");
  part(f, soft, 0xf1fdff, 0, 0.022, -0.354, 4.102, 0.738, 1.507, "letter");
  box(f, 0x4bd3e1, 0, -0.354, 0.365, 4.014, 0.066, 0.144, "letter");
  lettering(f, "studio", 0, 0.097, 0.476, 3.071, 0.417, 0x1d2c5c);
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
  mats[key] = new T.MeshBasicMaterial({ map, color: [0xffeed8, 0xffe3cf, 0xcbb1a8, 0xfff0db][n % 4] });
  return key;
}
let windowIndex = 0;
function windowBay(p, x, y, z, w = 1.24, h = 1.54, frame = cream, on = false) {
  box(p, 0x362e33, x, y, z, w + 0.24, h + 0.24, 0.15);
  box(p, frame, x, y, z + 0.073, w + 0.165, h + 0.18, 0.144, "wood");
  if (on)
    for (const side of both)
      part(p, poolPlane, 0xffdc9a, x + side * w * 0.408, y, z + 0.252, 0.631, h * 1.276, 1, "spill");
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
function entry(p, x, z, c, steps = true) {
  p.userData.exit = new T.Vector3(x, 0.33, z + 0.32);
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
  if (steps)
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
    orb(p, i % 2 ? 0x408e4c : 0x659437, dx, y + 0.26, z, 0.152, 0.153 + rnd() * 0.107, 0.192);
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
// Keep each moving pivot intact while its neighbours are batched. Inner
// pivots (e.g. the scope inside the dome) are registered first.
function movingPart(p, pivot, update, decorative = false) {
  const parent = pivot.parent;
  pivot.removeFromParent();
  batch(pivot, !decorative);
  if (decorative) pivot.traverse((part) => { part.raycast = () => {}; });
  p.userData.assemble.push(() => parent.add(pivot));
  p.userData.motion.push(update);
}

// All the puffs in a plume or lights in a string share one draw call.
function accents(p, geometry, material, count, place) {
  const mesh = new T.InstancedMesh(geometry, material, count);
  mesh.raycast = () => {};
  mesh.frustumCulled = false;
  const part = new T.Object3D();
  p.userData.assemble.push(() => p.add(mesh));
  p.userData.motion.push((time, still) => {
    mesh.visible = !still;
    if (still) return;
    for (let i = 0; i < count; i++) {
      place(part, i, time);
      part.updateMatrix();
      mesh.setMatrixAt(i, part.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
}

const steam = new T.MeshBasicMaterial({
  map: paint(64, 64, (c) => {
    const fade = c.createRadialGradient(32, 32, 2, 32, 32, 32);
    fade.addColorStop(0, "#fff7e9b0");
    fade.addColorStop(0.57, "#fff9ee72");
    fade.addColorStop(1, "#ffffff00");
    c.fillStyle = fade;
    c.fillRect(0, 0, 64, 64);
  }),
  transparent: true, opacity: 0.62, depthWrite: false,
});
function chimney(p, x, y, z) {
  box(p, 0xb36b51, x, y, z, 0.755, 2.41, 0.708, "brick");
  box(p, cream, x, y + 1.17, z, 0.847, 0.228, 0.81, "stone");
  for (const s of both) pole(p, 0x674644, x + 0.179 * s, y + 1.432, z, 0.147, 0.453);
  accents(p, poolPlane, steam, 8, (puff, i, t) => {
    const age = (t / 4.8 + i / 8 + x * 0.16 + 1) % 1;
    const wind = age * (1.26 + 0.32 * Math.sin(t * 1.6 - age * 6));
    puff.position.set(x + (i % 2 ? 0.17 : -0.17) + wind, y + 1.64 + 3.04 * age, z + 0.19 * Math.sin(i));
    puff.scale.setScalar((0.34 + age * 1.32) * (1 - T.MathUtils.smoothstep(age, 0.61, 1)));
  });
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
  const hands = new T.InstancedMesh(rounded, mats.matte, 3);
  hands.position.set(x, y, z);
  hands.scale.setScalar(r);
  const hand = new T.Object3D();
  const lengths = [0.41, 0.628, 0.763], widths = [0.095, 0.072, 0.032];
  for (let i = 0; i < 3; i++) hands.setColorAt(i, new T.Color(i === 2 ? 0xd74727 : slate));
  p.userData.assemble.push(() => p.add(hands));
  let lastSecond;
  p.userData.motion.push(() => {
    const second = Math.floor(Date.now() / 1000);
    if (lastSecond === second) return;
    lastSecond = second;
    const now = new Date(second * 1000);
    const seconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    for (let i = 0; i < 3; i++) {
      const angle = 2 * pi * seconds / [43200, 3600, 60][i];
      const radius = lengths[i] / 2;
      hand.position.set(Math.sin(angle) * radius, Math.cos(angle) * radius, 0.14 + i * 0.034);
      hand.rotation.z = -angle;
      hand.scale.set(widths[i], lengths[i], 0.032);
      hand.updateMatrix();
      hands.setMatrixAt(i, hand.matrix);
    }
    hands.instanceMatrix.needsUpdate = true;
    hands.boundingSphere = null;
  });
  orb(d, brass, 0, 0, 0.218, 0.091);
}
mats.cloth = new T.MeshStandardMaterial({ roughness: 1, side: T.DoubleSide });
function flag(p, x, y, z, c) {
  pole(p, brass, x, y, z, 0.047, 1.98);
  orb(p, gold, x, y + 1.02, z, 0.118);
  const fabric = new T.PlaneGeometry(1, 1, 22, 6);
  const { position: v, uv } = fabric.attributes;
  p.userData.motion.push((time) => {
    const wave = time * 4.4 + 0.69 * Math.sin(time * 1.83) + z;
    for (let i = 0; i < v.count; i++) {
      const u = uv.getX(i), t = uv.getY(i) - 0.5;
      const ripple = Math.sin(u * 7.8 + t - wave);
      v.setXYZ(
        i,
        u * 1.224 - 0.162 * u ** 4 * (1 - 2 * Math.abs(t)) - 0.05 * u * ripple ** 2,
        t * 0.708 + u * (0.103 * Math.sin(4 * u - wave) - 0.042),
        (0.19 * ripple + 0.074 * Math.sin(u * 12 - 1.4 * wave)) * u,
      );
    }
    v.needsUpdate = true;
    fabric.computeVertexNormals();
  });
  part(p, fabric, c, x, y + 0.549, z, 1, 1, 1, "cloth");
  box(p, cream, x + 0.143, y + 0.512, z, 0.049, 0.729, 0.041);
}

function ivy(p, x, y, z, depth) {
  for (let j = 0; j < depth; j++) {
    const dx = 0.095 * Math.sin(j * 1.64);
    for (const s of both) {
      const leaf = orb(p, j % 3 === 0 ? 0x8fa343 : 0x49753b, x + dx + s * 0.091, y - j * 0.149, z, 0.152, 0.115, 0.079);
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
// Turn a section through 360 degrees. Profile points are [radius, height].
// Fluting changes the silhouette, while the vertex tint shades recessed seams.
function turned(profile, sides = 48, folds = 0, wave = 0) {
  const mesh = new T.PlaneGeometry(1, 1, sides, profile.length - 1);
  const v = mesh.attributes.position,
    colors = [];
  for (let i = 0; i < v.count; i++) {
    const a = (2 * pi * (i % (sides + 1))) / sides,
      [r, y, t = 1] = profile[Math.floor(i / (sides + 1))];
    const k = Math.cos(folds * a),
      radius = r * (1 + wave * k);
    v.setXYZ(i, Math.sin(a) * radius, y, Math.cos(a) * radius);
    const shade = t * (1 + wave * k * 2);
    colors.push(shade, shade, shade);
  }
  mesh.setAttribute("color", new T.BufferAttribute(new Float32Array(colors), 3));
  mesh.computeVertexNormals();
  return mesh;
}
mats.enamel = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.24, roughness: 0.36 });
const cap = turned(
  [
    [0, 1],
    [0.11, 0.98],
    [0.17, 0.76],
    [0.28, 0.52],
    [0.48, 0.32],
    [0.78, 0.17],
    [1, 0.095],
    [1, 0.055],
    [0.98, 0.02, 0.64],
    [0.66, 0.02, 0.5],
    [0, 0.09],
  ],
  80,
  10,
  0.045,
);
const edging = turned([
  [0, 0.53],
  [0.92, 0.53],
  [0.99, 0.45],
  [1, 0.17],
  [0.99, -0.26],
  [0.96, -0.45, 0.75],
  [0.88, -0.5, 0.5],
  [0, -0.5],
]);
function trim(p, c, x, y, z, r, h) {
  return part(p, edging, c, x, y, z, r, h, r, "enamel");
}
function archivolt(p, x, y, z, r, b, depth, count = 11, col = cream) {
  const step = pi / count;
  const arc = new T.Shape();
  arc.absarc(0, 0, r + b, 0, step - 0.043, false);
  arc.absarc(0, 0, r, step - 0.043, 0, true);
  arc.closePath();
  const block = new T.ExtrudeGeometry(arc, {
    depth,
    bevelThickness: 0.022,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 6,
  });
  for (let j = 0; j < count; j++) {
    const key = j === Math.floor(count / 2);
    part(p, block, key ? 0xffdf95 : col, x, y, z, key ? 1.05 : 1, key ? 1.05 : 1, key ? 1.2 : 1, "stone").rotation.z =
      j * step + 0.0215;
  }
}
function college(p) {
  const red = 0xbd6049,
    roofColor = 0x305272;
  // Recess the two galleries; their corner bays are independent round towers.
  box(p, red, 0, 2.35, -0.46, 8.18, 4.8, 3.96, "brick");
  roof(p, 0, 4.71, -0.46, 9.12, 4.67, 1.89, roofColor);
  for (const y of [0.33, 2.61, 4.52]) box(p, cream, 0, y, -0.46, 8.429, 0.22, 4.23, "stone");
  for (const s of both) {
    chimney(p, s * 3.28, 5.58, -1.16);
    const wall = node(p, 4.101 * s, 0, -0.5);
    wall.rotation.y = s * pi * 0.5;
    for (const x of [-1.23, 0, 1.23]) for (const y of [1.51, 3.61]) windowBay(wall, x, y, 0, 0.8, 1.36);
    windowBay(p, s * 2.22, 1.42, 1.52, 0.87, 1.54, cream, true);
    planter(p, s * 2.22, 0.53, 1.85, 1.21);
    pennant(p, s);
    const bay = node(p, 3.774 * s, 0, 1.44);
    pole(bay, red, 0, 2.46, 0, 1, 4.98, "brick");
    for (const y of [0.23, 2.58, 4.77]) {
      trim(bay, 0xdbad78, 0, y - 0.12, 0, 1.045, 0.13);
      trim(bay, cream, 0, y, 0, 1.105, 0.18);
    }
    for (let j = -1; j <= 1; j++) {
      const face = node(bay);
      face.rotation.y = j * 0.96;
      for (const y of [1.4, 3.65]) {
        windowBay(face, 0, y, 0.96, 0.645, 1.32, cream, j === 0 || y < 2);
        box(face, 0x815243, 0, y + 0.78, 1.041, 0.735, 0.12, 0.27, "wood");
      }
    }
    part(bay, cap, roofColor, 0, 4.847, 0, 1.342, 2.034, 1.342, "enamel");
    const lip = turned(
      [
        [0.982, 0.103],
        [1.013, 0.093],
        [1.013, 0.054],
        [0.98, 0.045, 0.72],
      ],
      80,
      10,
      0.045,
    );
    part(bay, lip, brass, 0, 4.847, 0, 1.342, 2.034, 1.342, "enamel");
    orb(bay, gold, 0, 6.94, 0, 0.116);
    ivy(bay, s * 0.56, 4.78, 0.976, s > 0 ? 12 : 7);
    ivy(bay, s * 0.73, 4.78, 0.85, 4);
  }
  box(p, red, 0, 3.47, 1.467, 3.27, 7.04, 3.414, "brick");
  for (const y of [0.23, 3.974, 6.644, 6.97]) box(p, cream, 0, y, 1.5, 3.556, 0.22, 3.584, "stone");
  for (const s of both) {
    for (let i = 0; i < 15; i++)
      box(p, i % 2 ? 0xe4bb83 : cream, s * 1.515, 0.28 + i * 0.441, 3.188, i % 2 ? 0.274 : 0.438, 0.416, 0.202, "stone");
    ivy(p, s * 1.505, 6.73, 3.37, 6);
    ivy(p, s * 1.329, 6.69, 3.411, 3);
  }
  // Vaulted portal with a deep, shadowed reveal and a leaded fanlight.
  const portal = node(p, 0, 0, 3.214);
  p.userData.exit = new T.Vector3(0, 0.33, portal.position.z + 0.36);
  for (const s of both) {
    const x = s * 1.006;
    box(portal, 0x8e4c38, x, 1, 0.33, 0.33, 2, 0.86, "brick");
    for (let j = 0; j < 5; j++) box(portal, cream, x, 0.21 + j * 0.382, 0.726, 0.291, 0.361, 0.322, "stone");
    for (const y of [0.239, 1.894]) box(portal, 0xe8bb83, x, y, 0.716, 0.457, 0.278, 0.482, "stone");
    box(portal, timber, s * 0.423, 1.041, 0.114, 0.832, 1.943, 0.28, "wood");
    box(portal, 0x372c36, s * 0.43, 1.464, 0.268, 0.677, 0.864, 0.088);
    for (let j = -1; j <= 1; j++) box(portal, 0x42738b, s * 0.43 + j * 0.212, 1.461, 0.31, 0.179, 0.726, 0.048, "glass");
    box(portal, 0x623829, s * 0.423, 0.661, 0.262, 0.59, 0.549, 0.07, "wood");
    orb(portal, brass, s * 0.104, 0.994, 0.36, 0.072);
    lantern(portal, s * 1.447, 2.278, 0.273);
  }
  const fan = new T.CircleGeometry(0.924, 36, 0, pi);
  part(portal, fan, 0x356271, 0, 1.945, 0.223, 1, 1, 1, "glass");
  for (let j = 1; j < 8; j++) {
    const a = (j * pi) / 8;
    beam(portal, brass, [0, 1.945, 0.258], [0.87 * Math.cos(a), 1.945 + 0.87 * Math.sin(a), 0.258], 0.045, 0.05, "iron");
  }
  archivolt(portal, 0, 1.945, 0.052, 0.857, 0.289, 0.711, 13);
  for (let i = 0; i < 3; i++)
    box(portal, 0xdbb895, 0, 0.034 + i * 0.1, 1.41 - i * 0.315, 2.771 - i * 0.193, 0.182, 0.705, "stone");
  collegeSign(p);
  clock(p, 0, 5.319, 3.286, 1.135);
  // Bell chamber and a fluted ogee spire.
  trim(p, roofColor, 0, 7.159, 1.5, 1.85, 0.21);
  pole(p, 0x29374a, 0, 7.518, 1.5, 1.246, 0.84);
  for (let j = 0; j < 12; j++) {
    const a = (j * pi) / 6;
    pole(p, cream, Math.sin(a) * 1.307, 7.574, 1.5 + Math.cos(a) * 1.307, 0.102, 0.817, "stone");
  }
  trim(p, brass, 0, 7.877, 1.5, 1.724, 0.18);
  part(p, cap, roofColor, 0, 7.84, 1.5, 1.982, 2.086, 1.982, "enamel");
  flag(p, 0, 9.864, 1.5, 0xf8a91c);
}
mats.copper = new T.MeshStandardMaterial({ roughness: 0.39, metalness: 0.41 });
mats.copper.onBeforeCompile = (shader) => {
  shader.vertexShader =
    "varying vec3 copperPoint;\n" +
    shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n copperPoint=position;");
  shader.fragmentShader =
    "varying vec3 copperPoint;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
  #include <color_fragment>
  float worn = 1.-smoothstep(.03,.26,copperPoint.z+.034*sin(28.*copperPoint.y));
  float seams = smoothstep(.32,.5,abs(fract((copperPoint.y-1.17)/.397+.5)-.5));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.071,.235,.188),worn*.63);
  diffuseColor.rgb*=1.-.24*seams;
  `,
    );
};
function observatory(p) {
  const navy = 0x2d557b,
    copper = 0xd27945;
  box(p, 0xffc88c, 0, 1.941, 0, 7.56, 4, 4.47, "stone");
  for (const y of [0.24, 3.87, 4.226]) box(p, navy, 0, y, 0, 7.874, 0.298, 4.78);
  for (const s of both) {
    windowBay(p, s * 2.426, 1.94, 2.225, 1.574, 2.084, navy, s === 1);
    awning(p, s * 2.426, 3.172, 2.334, 2.129, navy);
    planter(p, s * 2.426, 0.756, 2.57, 1.83);
    const wall = node(p, s * 3.78, 0, 0);
    wall.rotation.y = (s * pi) / 2;
    for (const x of [-1.19, 1.19]) windowBay(wall, x, 1.938, 0, 1.57, 2.064, navy, s === 1);
  }
  entry(p, 0, 2.324, navy);
  visionSign(p);
  // The rotating dome runs on a captured rail. Two cut shells leave a
  // north-south opening for the telescope and its elevating cradle.
  trim(p, 0x1b3645, 0, 4.47, 0, 2.939, 0.253);
  trim(p, 0x669c91, 0, 4.61, 0, 2.872, 0.122);
  trim(p, navy, 0, 4.886, 0, 2.731, 0.481);
  trim(p, brass, 0, 5.172, 0, 2.855, 0.192);
  const carriage = node(p, 0, 5.249, 0);
  carriage.rotation.y = -0.418;
  for (let i = 0; i < 32; i++) {
    const a = (i * pi) / 16;
    const shoe = node(carriage);
    shoe.rotation.y = a;
    box(shoe, 0x588c94, 0, -0.392, 2.709, 0.441, 0.319, 0.129, "iron");
    orb(shoe, cream, 0, -0.39, 2.791, 0.044);
    if (i % 2 === 0) {
      pole(shoe, navy, 0, -0.506, 3.019, 0.042, 0.849);
      orb(shoe, brass, 0, -0.083, 3.019, 0.063);
    }
  }
  trim(p, navy, 0, 4.401, 0, 3.21, 0.157);
  const guard = new T.TorusGeometry(3.02, 0.048, 6, 64);
  for (const y of [-0.111, -0.391]) part(carriage, guard, brass, 0, y, 0, 1, 1, 1, "iron").rotation.x = pi / 2;
  const shell = new T.SphereGeometry(2.73, 48, 20, 0, pi, 0, 1.221);
  const hoop = new T.TorusGeometry(2.603, 0.091, 8, 52, pi);
  const band = new T.TorusGeometry(2.61, 0.027, 6, 42, pi);
  part(carriage, dome, 0x1c2d41, 0, 0, 0, 2.457, 2.421, 2.457, "iron");
  for (const s of both) {
    part(carriage, shell, copper, 0, 0, 0, 1, 1, 1, "copper").rotation.set(-pi / 2, 0, (-s * pi) / 2);
    part(carriage, hoop, 0x613b30, s * 0.939, 0, 0, 1, 1, 1, "iron").rotation.y = pi / 2;
    part(carriage, hoop, 0xe5a252, s * 0.896, 0.036, 0, 1, 1, 1, "iron").rotation.y = pi / 2;
    for (let i = 0; i < 4; i++) {
      const x = 1.17 + i * 0.397,
        r = Math.sqrt(2.74 ** 2 - x * x) / 2.61;
      part(carriage, band, 0x975539, x * s, 0, 0, r, r, 1, "iron").rotation.y = pi / 2;
    }
    for (let i = 1; i < 12; i++) {
      const a = (i * pi) / 12;
      orb(carriage, cream, s * 0.92, Math.sin(a) * 2.725, Math.cos(a) * 2.692, 0.044);
    }
    pole(carriage, 0x21546a, s * 0.715, 1.041, 2.121, 0.487, 0.207).rotation.z = pi / 2;
    pole(carriage, brass, s * 0.824, 1.041, 2.121, 0.298, 0.123).rotation.z = pi / 2;
  }
  const scope = node(carriage, 0, 1.041, 2.121);
  scope.rotation.x = pi / 2 - 0.401;
  trim(scope, 0x203b58, 0, 0.618, 0, 0.626, 2.252);
  trim(scope, 0x49798b, 0, 0.532, 0, 0.667, 0.785);
  for (const y of [0.063, 0.977, 1.394, 1.852]) trim(scope, brass, 0, y, 0, 0.718, 0.132);
  for (const s of both) {
    pole(scope, 0xffc06e, s * 0.552, 0.876, 0.405, 0.057, 1.64);
    box(scope, slate, s * 0.571, 1.028, 0.416, 0.158, 0.19, 0.16, "iron");
  }
  const hood = turned([
    [0.01, 3.18],
    [0.578, 3.18],
    [0.677, 3.212],
    [0.778, 3.184],
    [0.794, 3.094],
    [0.772, 3.027],
    [0.746, 2.909],
    [0.729, 2.763],
    [0.663, 2.601],
    [0.569, 2.491],
    [0.434, 2.486],
  ]);
  part(scope, hood, navy, 0, -1.065, 0, 1, 1, 1, "enamel");
  trim(scope, brass, 0, 2.066, 0, 0.817, 0.164);
  const bezel = node(scope, 0, -1.613, 0);
  bezel.scale.setScalar(1.187);
  pole(bezel, 0x263345, 0, 3.18, 0, 0.555, 0.064);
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
  bezel.add(lens);
  for (const [r, c] of [
    [0.647, 0x513c30],
    [0.551, 0x79532e],
    [0.463, 0xe1b060],
  ]) {
    part(bezel, ring, c, 0, 3.22, 0, r, r, 0.34, "iron").rotation.x = pi / 2;
  }
  for (let i = 0; i < 8; i++)
    orb(bezel, cream, 0.549 * Math.cos((i * pi) / 4), 3.266, 0.549 * Math.sin((i * pi) / 4), 0.029);
  // Pan on the dome rail and tilt about the two brass trunnions.
  movingPart(p, scope, (t) => {
    scope.rotation.x = pi / 2 - 0.401 - 0.16 * Math.sin(t * 0.7);
  });
  movingPart(p, carriage, (t) => {
    carriage.rotation.y = -0.418 + 0.36 * Math.sin(t * 0.41);
  });
}
// The busbars and colour variations sit under a single sky reflection.
const cells = paint(512, 896, (c) => {
  c.fillStyle = "#879fb2";
  c.fillRect(0, 0, 512, 896);
  for (let j = 0; j < 28; j++) {
    const x = (j % 4) * 128,
      y = Math.floor(j / 4) * 128;
    c.fillStyle = ["#173f66", "#244776", "#153863", "#244666", "#213958"][j % 5];
    c.beginPath();
    c.roundRect(x + 2, y + 2, 124, 124, 10);
    c.fill();
    c.fillStyle = "#a3d4e529";
    for (let k = 0; k < 16; k++) c.fillRect(x + 6 + k * 7.52, y + 9, 1.8, 110);
    c.fillStyle = "#b7d4e570";
    for (const bar of [38, 89]) c.fillRect(x + 6, y + bar, 116, 2);
  }
});
mats.solar = new T.MeshStandardMaterial({ map: cells, roughness: 0.24, metalness: 0.16 });
const sunGlint = { value: 0 };
mats.solar.onBeforeCompile = (shader) => {
  shader.uniforms.sunGlint = sunGlint;
  shader.fragmentShader = "uniform float sunGlint;\n" + shader.fragmentShader.replace(
    "#include <opaque_fragment>",
    `
    vec3 skyDir=reflect(-normalize(vViewPosition),normal);
    float p = vMapUv.x-.85*vMapUv.y+skyDir.x*.7+sunGlint;
    float glint = 1.-smoothstep(.055,.12,abs(p-.11));
    glint+=.5*(1.-smoothstep(.012,.045,abs(p-.32)));
    outgoingLight+=vec3(.12,.26,.42)*(.17+.34*vMapUv.y+.48*glint);
    #include <opaque_fragment>`,
  );
};
const glazing = new T.PlaneGeometry(1.76, 3.173);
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
  }
  for (const y of [0.147, 2.526, 4.74]) {
    part(p, soft, lilac, 0, y, 0, 8.039, 0.273, 5.286);
    part(p, soft, 0xf7eee2, 0, y + 0.164, 0, 7.83, 0.139, 5.103);
  }
  part(p, soft, lilac, 0, 2.866, 0.197, 2.767, 5.983, 4.915);
  // Dark photovoltaic glass and raised metal frames on the studio roof.
  for (const s of both) {
    const panel = node(p, s * 2.723, 5.742, 0);
    panel.rotation.x = 0.269;
    box(panel, slate, 0, 0, 0, 1.862, 0.232, 3.317, "iron");
    part(panel, glazing, 0xffffff, 0, 0.134, 0, 1, 1, 1, "solar").rotation.x = -pi / 2;
    for (const edge of both) {
      box(panel, 0xb0c8d0, edge * 0.904, 0.135, 0, 0.049, 0.073, 3.289, "iron");
      box(panel, 0x97b5c3, 0, 0.135, edge * 1.611, 1.812, 0.073, 0.049, "iron");
    }
  }
  // Glazed corner bays with a continuous curved curtain wall and sun fins.
  for (const s of both) {
    const bay = node(p, 2.902 * s, 0, 1.381);
    for (const y of [1.401, 3.628]) {
      pole(bay, lilac, 0, y, 0, 1.058, 2.024);
      pole(bay, 0x4989aa, 0, y, 0, 1.083, 1.694, "glass");
      for (let i = 0; i < 7; i++) {
        const a = (i * pi) / 10;
        pole(bay, cream, s * 1.087 * Math.sin(a), y, 1.087 * Math.cos(a), 0.045, 1.789);
      }
      for (const h of [-0.867, 0.863]) trim(bay, cream, 0, y + h, 0, 1.147, 0.097);
    }
    for (let j = 0; j < 3; j++) trim(bay, lilac, 0, 4.319 + j * 0.163, 0, 1.269, 0.066);
    for (const z of [-1.175, 1.175]) {
      beam(p, slate, [s * 3.266, 4.866, z], [s * 3.266, 5.645 - z * 0.26, z], 0.092, 0.103, "iron");
      beam(p, slate, [s * 2.088, 4.866, z], [s * 3.266, 5.645 - z * 0.26, z], 0.081, 0.093, "iron");
    }
  }
  entry(p, 0, 2.705, slate, false);
  part(p, soft, lilac, 0, 2.906, 3.443, 3.676, 0.218, 1.906, "iron");
  part(p, soft, cream, 0, 2.971, 3.445, 3.748, 0.134, 1.931);
  for (const s of both) {
    beam(p, 0x8b99ad, [s * 1.532, 3.833, 2.453], [s * 1.532, 3.018, 4.122], 0.067, 0.064, "iron");
    box(p, 0x8bc5b7, s * 1.476, 2.815, 3.432, 0.122, 0.043, 1.453, "glow");
  }

  studioSign(p);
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
  p.userData.motion.push((t) => { sunGlint.value = 0.93 * Math.sin(t * 0.76); });
  const mint = new T.MeshBasicMaterial({ color: 0x61fff1 });
  accents(p, sphere, mint, 12, (light, i, t) => {
    const angle = t * 1.46 - i * 0.128;
    light.position.set(0.829 * Math.sin(angle), 4.904 + 0.829 * Math.cos(angle), 2.906);
    light.scale.setScalar(0.101 - i * 0.007);
  });
  accents(p, rounded, mats.glow, 3, (light, i, t) => {
    const x = 1.78 * Math.sin(t * 1.46 - i * 0.08);
    light.position.set(x, 3.044, 4.486);
    light.scale.set(0.32 - 0.08 * i, 0.057, 0.032);
  });
}
function carton(p, x, y, z, s) {
  box(p, 0xd39353, x, y + s * 0.5, z, s, s, s, "wood");
  box(p, s > 0.7 ? 0x215284 : 0xefd199, x, y + s * 0.5, z, s * 0.246, s + 0.016, s + 0.015);
  for (let i = 0; i < 5; i++)
    box(p, slate, x - s * (0.341 - 0.037 * i), y + s * 0.701, z + s * 0.508 + 0.019, s * 0.017, s * 0.098, 0.01);
  box(p, cream, x - s * 0.267, y + s * 0.692, z + s * 0.508, s * 0.266, s * 0.188, 0.029);
}
function depot(p) {
  // Bay 2 opens onto the raised conveyor.
  p.userData.exit = new T.Vector3(0, 0.81, 2.68);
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
  // Cut the centre bay all the way through the front wall.
  for (const s of both) box(p, 0xb9664a, s * 2.613, 2.127, 0, 2.812, 4.35, 4.75, "brick");
  box(p, 0x744336, 0, 3.62, 0, 2.518, 1.4, 4.75, "brick");
  box(p, 0x293144, 0, 1.56, -2.3, 2.55, 3.26, 0.165);
  box(p, slate, 0, 0.06, 1, 2.48, 0.147, 6.48, "iron");
  for (const y of [0.264, 1.206, 2.043]) {
    box(p, brass, 0, y, 0.177, 2.369, 0.089, 0.914, "iron");
    for (let j = 0; j < 3; j++) carton(p, 0.679 * (j - 1), y + 0.054, 0.159, 0.552 + 0.084 * Math.sin(j * 4 + y * 2));
  }
  for (const s of both) box(p, navy, s * 1.097, 1.434, 0.494, 0.079, 2.834, 0.132, "iron");
  for (let j = 0; j < 16; j++) {
    const z = 1.193 + j * 0.217;
    pole(p, j % 3 ? 0x96b6c7 : 0x678494, 0, 0.703, z, 0.104, 1.261).rotation.z = pi / 2;
    for (const s of both) orb(p, 0x8e542e, s * 0.738, 0.708, z, 0.046);
  }
  for (const s of both) {
    box(p, gold, s * 0.674, 0.632, 2.826, 0.121, 0.251, 3.589, "iron");
    for (const z of [1.32, 2.723, 4.338]) {
      box(p, 0x47647c, s * 0.608, 0.333, z, 0.125, 0.668, 0.163, "iron");
      box(p, slate, s * 0.608, 0.094, z, 0.195, 0.153, 0.215);
    }
  }
  // Stagger the cartons so the next one emerges as the first tips off the belt.
  for (const side of both) {
    const parcel = node(p);
    carton(parcel, 0, 0, 0, side < 0 ? 0.82 : 0.584);
    movingPart(p, parcel, (t) => {
      const phase = (t / 5.6 + (side < 0 ? 0.51 : 0.17)) % 1;
      const fall = clamp((phase - 0.71) / 0.14, 0, 1);
      const settle = clamp((phase - 0.85) / 0.076, 0, 1);
      const bounce = 0.108 * Math.sin(settle * pi);
      const z = 1.237 + Math.min(phase, 0.71) * 4.63 + fall * 0.745;
      parcel.position.set(side * 0.102, 0.809 - fall * fall * 0.744 + bounce, z);
      parcel.rotation.x = 0.22 * Math.sin(fall * pi);
      const size = T.MathUtils.smoothstep(phase, 0, 0.074) * (1 - T.MathUtils.smoothstep(phase, 0.923, 1));
      parcel.scale.setScalar(size);
      parcel.visible = size > 0.01;
    });
  }
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 2.646;
    box(p, slate, x, 4.669, 0, 2.61, 0.994, 4.6, "iron");
    windowBay(p, x, 4.695, 2.281, 2.325, 0.552, navy, i === 0);
    box(p, navy, x, 5.32, 0, 2.94, 0.27, 5.104, "iron").rotation.z = 0.136;
    for (let k = -2; k <= 2; k++) box(p, 0x45647a, x + 0.518 * k, 5.46 + 0.071 * k, 0, 0.044, 0.059, 5.074, "iron");
    box(p, navy, x, 3.102, 2.446, 2.461, 0.664, 0.399, "iron");
    if (i !== 1) box(p, navy, x, 1.431, 2.42, 2.35, 2.862, 0.168);
    for (let j = i === 1 ? 9 : 0; j < 11; j++) {
      const y = 0.224 + j * 0.246;
      box(p, 0x628097, x, y, 2.56, 2.135, 0.213, 0.133, "iron");
      box(p, 0x91aabd, x, y + 0.067, 2.638, 2.085, 0.043, 0.046, "iron");
    }
    lettering(p, "bay" + (i + 1), x, 3.151, 2.689, 0.524, 0.267, 0xffe7b8);
    box(p, 0xffdb85, x, 2.83, 2.741, 0.868, 0.079, 0.103, "glow");
    for (const s of both) {
      const k = x + s * 1.135;
      box(p, navy, k, 1.492, 2.537, 0.222, 3.015, 0.367, "iron");
      box(p, 0xa0a9ae, k, 2.124, 2.722, 0.059, 1.563, 0.064, "iron");
      box(p, 0x192333, k, 0.639, 2.783, 0.244, 1.365, 0.229);
      for (let j = 0; j < 4; j++) box(p, gold, k, 0.205 + j * 0.316, 2.911, 0.256, 0.134, 0.056).rotation.z = -s * 0.43;
      orb(p, i === 1 ? 0x89ffb2 : 0xff6538, x + s * 0.889, 3.12, 2.691, 0.079, 0.079, 0.058, "glow");
    }
  }
  for (const x of [-2.676, 2.654]) {
    box(p, 0x566572, x, 5.654, -0.93, 1.374, 0.605, 1.155, "iron");
    for (let i = 0; i < 4; i++) box(p, navy, x, 5.501 + i * 0.108, -0.327, 1.204, 0.049, 0.075, "iron");
    pole(p, slate, x, 5.978, -0.938, 0.484, 0.104);
    for (let i = 0; i < 6; i++) box(p, 0x839392, x, 6.04, -1.284 + i * 0.129, 0.611, 0.046, 0.053, "iron");
  }
  box(p, navy, 0, 3.643, 2.718, 8.762, 0.205, 1.529, "iron");
  box(p, gold, 0, 3.638, 3.48, 8.763, 0.131, 0.142);
  depotSign(p);
  for (const s of both) {
    const wall = node(p, s * 4.011, 0, 0);
    wall.rotation.y = (s * pi) / 2;
    for (const x of [-1.27, 0, 1.27]) windowBay(wall, x, 2.61, 0, 0.93, 1.744, navy);
  }
  for (let i = 0; i < 5; i++) carton(p, -3.026 + (i % 3) * 0.831, Math.floor(i / 3) * 0.814, 3.741, 0.815);
  carton(p, 2.556, 0, 3.78, 1.176);
}
function deliveryBike(p) {
  const b = node(p, -2.68, 0.05, 4.04);
  b.rotation.y = 0.406;
  for (const s of both) {
    const x = s * 0.771;
    part(b, ring, 0x273141, x, 0.462, 0, 0.415, 0.415, 0.634);
    part(b, ring, cream, x, 0.462, 0, 0.368, 0.368, 0.392, "iron");
    for (let k = 0; k < 7; k++) {
      const a = (k * pi) / 7;
      box(b, 0xa6b1b2, x, 0.462, 0, 0.723, 0.015, 0.018, "iron").rotation.z = a;
    }
    pole(b, brass, x, 0.462, 0, 0.083, 0.236).rotation.x = pi / 2;
  }
  const red = 0xcf3c2f;
  for (const [x, y, u, v] of [
    [-0.77, 0.464, -0.217, 1.071],
    [-0.77, 0.464, 0, 0.391],
    [0, 0.391, 0.477, 0.938],
    [-0.199, 1.151, 0, 0.391],
    [0.77, 0.464, 0.396, 1.337],
    [-0.155, 0.858, 0.475, 1.061],
  ]) {
    beam(b, red, [x, y, 0.074], [u, v, 0.074], 0.073, 0.079, "iron");
  }
  part(b, ring, slate, 0, 0.393, 0.16, 0.176, 0.176, 0.39, "iron");
  part(b, soft, 0x563a30, -0.214, 1.148, 0, 0.406, 0.133, 0.293);
  pole(b, slate, 0.394, 1.312, 0, 0.041, 0.632).rotation.x = pi / 2;
  box(b, timber, 0.801, 1.186, 0, 0.609, 0.402, 0.581, "wood");
  for (let j = 0; j < 3; j++) box(b, 0xe1954a, 0.801, 1.052 + j * 0.148, 0, 0.662, 0.091, 0.635, "wood");
  for (const s of both) box(b, cream, 0.805 + 0.106 * s, 1.407, 0, 0.294, 0.296, 0.371).rotation.z = -s * 0.224;
}
mats.zinc = new T.MeshStandardMaterial({
  roughness: 0.55,
  metalness: 0.21,
  bumpMap: mats.plaster.map,
  bumpScale: 0.012,
});
function post(p) {
  const teal = 0x087567;
  box(p, 0xffdfa5, 0, 2.114, 0, 7.82, 4.325, 4.619, "plaster");
  for (const y of [0.244, 3.284, 4.188]) box(p, teal, 0, y, 0, 8.037, 0.225, 4.811, "wood");
  // Curved standing seam roof and a glazed arched transom.
  const sheet = new T.CylinderGeometry(1, 1, 1, 64, 1, true, -pi * 0.5, pi);
  const seam = new T.TorusGeometry(1, 0.009, 6, 64, pi);
  const rim = new T.TorusGeometry(1, 0.023, 8, 48, pi);
  // Rolled zinc sheets meet along folded seams. A separate fascia covers
  // the open end of the barrel at the street.
  for (let j = 0; j < 7; j++) {
    const z = -2.764 + j * 0.79;
    part(
      p,
      sheet,
      [0x187d72, 0x20766c, 0x16786c, 0x198072][j % 4],
      0,
      4.29,
      z + 0.395,
      4.296,
      0.792,
      2.025,
      "zinc",
    ).rotation.x = -pi / 2;
    part(p, seam, 0x31766c, 0, 4.29, z, 4.299, 2.039, 2.27, "iron");
  }
  const endFace = new T.CircleGeometry(1, 64, 0, pi);
  for (const s of both) {
    part(p, endFace, teal, 0, 4.29, s * 2.766, 4.296, 2.025, 1, "zinc").rotation.y = s < 0 ? pi : 0;
    part(p, rim, cream, 0, 4.29, s * 2.763, 4.284, 2.046, 2.14, "iron");
  }
  const glass = new T.CircleGeometry(1, 54, 0, pi);
  part(p, glass, 0x214758, 0, 4.263, 2.797, 3.928, 1.869, 1, "glass");
  for (let i = 1; i < 14; i++) {
    const a = (i * pi) / 14;
    beam(p, brass, [0, 4.28, 2.861], [3.953 * Math.cos(a), 4.28 + 1.84 * Math.sin(a), 2.861], 0.072, 0.082, "iron");
  }
  part(p, rim, brass, 0, 4.276, 2.858, 3.931, 1.872, 1.512, "iron");
  box(p, teal, 0, 4.208, 2.686, 8.521, 0.205, 0.734, "wood");
  for (const s of both) {
    const wall = node(p, s * 3.911, 0, 0);
    wall.rotation.y = (s * pi) / 2;
    for (const x of [-1.134, 1.134]) windowBay(wall, x, 1.989, 0, 1.651, 2.216, teal, s === 1);
    const x = 2.514 * s;
    if (s === 1) {
      windowBay(p, x, 1.73, 2.315, 1.899, 1.922, teal, true);
      planter(p, x, 0.638, 2.687, 2.166);
    } else {
      box(p, 0x432e2d, x, 1.85, 2.334, 2.329, 2.082, 0.263, "wood");
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          const dx = x + (i - 1.5) * 0.529,
            y = 1.132 + j * 0.484;
          box(p, (j + i) % 3 ? teal : 0x38907b, dx, y, 2.479, 0.506, 0.457, 0.129);
          box(p, brass, dx, y + 0.073, 2.559, 0.279, 0.085, 0.034, "iron");
          orb(p, cream, dx, y - 0.094, 2.574, 0.037);
        }
      box(p, timber, x, 0.866, 2.562, 2.526, 0.187, 0.722, "wood");
    }
    pole(p, teal, s * 3.901, 1.68, 3.448, 0.109, 3.38);
    for (const y of [0.233, 2.879, 3.194]) trim(p, brass, s * 3.901, y, 3.448, 0.174, 0.119);
    beam(p, teal, [s * 3.901, 2.364, 3.448], [s * 3.249, 3.123, 3.448], 0.131, 0.15);
    ivy(p, s * 3.821, 4.279, 2.707, s > 0 ? 5 : 8);
  }
  box(p, teal, 0, 3.163, 2.916, 8.325, 0.194, 1.767, "iron");
  for (let j = 0; j < 23; j++) {
    const x = (j - 11) * 0.359,
      c = j % 2 ? 0xffebbb : 0x219581;
    box(p, c, x, 3.212, 3.212, 0.361, 0.124, 1.675).rotation.x = 0.133;
    part(p, newValance, c, x, 3.087, 4.028, 0.178, 0.094, 0.258).rotation.x = pi / 2;
  }
  entry(p, 0, 2.352, teal);
  postSign(p);
  box(p, cream, 0, 5.012, 2.917, 1.932, 1.218, 0.192);
  for (const s of both) beam(p, teal, [0, 4.979, 3.038], [s * 0.893, 5.49, 3.038], 0.093, 0.062);
  orb(p, 0xc94535, 0, 4.973, 3.091, 0.18, 0.18, 0.093);
  const letter = node(p, 2.598, 0, 4.193);
  trim(letter, 0xc7382b, 0, 0.969, 0, 0.392, 1.779);
  trim(letter, slate, 0, 0.153, 0, 0.463, 0.29);
  for (const y of [0.364, 1.314, 1.797]) trim(letter, brass, 0, y, 0, 0.408, 0.064);
  trim(letter, 0xa32926, 0, 1.831, 0, 0.471, 0.111);
  orb(letter, 0xdf413b, 0, 1.89, 0, 0.431, 0.221, 0.431);
  box(letter, slate, 0, 1.554, 0.376, 0.479, 0.128, 0.086);
  box(letter, cream, 0, 1.012, 0.399, 0.32, 0.396, 0.059);
  for (let j = 0; j < 4; j++) box(letter, slate, 0, 1.104 - 0.059 * j, 0.436, 0.214, 0.014, 0.014);
  deliveryBike(p);

  // A stamped envelope drifts over the roof, banks past the awning and
  // turns edge-on to slip into the postbox.
  const mail = node(p);
  box(mail, 0xfff5dc, 0, 0, 0, 0.966, 0.641, 0.065);
  for (const s of both) {
    beam(mail, teal, [0, -0.054, 0.045], [s * 0.46, 0.278, 0.045], 0.046, 0.026);
    for (let i = 0; i < 6; i++)
      box(mail, i % 2 ? 0xe6554e : 0x326ba3, i * 0.146 - 0.366, s * 0.278, 0.041, 0.077, 0.06, 0.018).rotation.z = 0.42;
  }
  orb(mail, 0xe44b36, 0, -0.046, 0.072, 0.092, 0.092, 0.032);
  movingPart(p, mail, (t, still) => {
    const phase = (t % 8.5) / 6.9;
    mail.visible = !still && phase > 0 && phase < 1;
    if (!mail.visible) return;
    const flight = T.MathUtils.smoothstep(phase, 0, 0.84);
    const tilt = T.MathUtils.smoothstep(phase, 0.73, 0.9);
    const slot = T.MathUtils.smoothstep(phase, 0.89, 1);
    const flutter = Math.sin(phase * pi * 6);
    mail.position.set(
      2.598 - 5.41 * (1 - flight) ** 4 + 1.07 * Math.sin(pi * flight) ** 2 + 0.38 * flutter * (1 - flight),
      1.554 + 5.82 * (1 - flight) + 0.38 * Math.sin(phase * pi * 5) * (1 - flight),
      5.035 - 2.05 * (1 - flight) + 0.37 * Math.sin(flight * pi) - 0.65 * slot,
    );
    mail.rotation.set(tilt * pi / 2, 0.5 * Math.sin(phase * 13) * (1 - tilt), 0.38 * flutter * (1 - tilt));
    mail.scale.setScalar(T.MathUtils.smoothstep(phase, 0, 0.12) * (1 - 0.56 * flight));
  }, true);
}
const newValance = new T.CylinderGeometry(1, 1, 1, 16, 1, false, -pi / 2, pi);
const gleam = paint(64, 64, (c) => {
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#ffce70ad");
  g.addColorStop(0.31, "#ff993c4c");
  g.addColorStop(1, "#ff851100");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
});
mats.spill = new T.MeshBasicMaterial({ map: gleam, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
// Additive highlights must vanish in the distance instead of adding
// the fog colour again on top of the scene.
mats.spill.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <fog_fragment>",
    `
  #ifdef USE_FOG
    gl_FragColor.a *= 1. - smoothstep(fogNear, fogFar, vFogDepth);
  #endif`,
  );
};
const poolPlane = new T.PlaneGeometry(1, 1);
function lodge(p) {
  const coral = 0xc74936,
    cedar = 0x864126,
    chocolate = 0x542b22;
  box(p, 0xe5ac77, 0, 2.688, -0.296, 8.174, 5.439, 4.469, "wood");
  for (let i = 0; i < 16; i++)
    box(p, i % 2 ? 0xcd8151 : 0xb96943, 0, i * 0.333 + 0.191, 1.987, 8.231, 0.322, 0.206, "wood");
  roof(p, 0, 5.307, 0.097, 9.429, 5.827, 2.369, coral);
  chimney(p, 3.382, 6.384, -0.89);
  // A cross gable, trussed central portal and two recessed loggia bays.
  box(p, cedar, 0, 3.243, 2.01, 3.056, 6.582, 2.645, "wood");
  roof(p, 0, 6.447, 2.239, 4.518, 4.552, 2.082, coral);
  for (const s of both) {
    const y = s === 1 ? 5.428 : 5.079;
    for (const h of [1.46, 4.011]) windowBay(p, s * 2.822, h, 2.089, 1.724, 1.791, cream, s === 1 || h > 3);
    const wall = node(p, s * 4.092, 0, -0.284);
    wall.rotation.y = (s * pi) / 2;
    for (const x of [-1.168, 1.168]) for (const h of [1.48, 4.047]) windowBay(wall, x, h, 0, 1.563, 1.729, cream, h < 2);
    for (const x of [1.729, 4.024]) {
      box(p, chocolate, s * x, y / 2, 3.584, 0.258, y, 0.267, "wood");
      box(p, 0xb1a090, s * x, 0.396, 3.584, 0.461, 0.813, 0.476, "stone");
      for (const h of [0.819, 2.453, 2.921, 4.787]) box(p, cedar, s * x, h, 3.584, 0.332, 0.15, 0.367, "wood");
      for (const h of [2.447, y - 0.086]) {
        beam(p, cedar, [s * x, h - 0.719, 3.589], [s * (x + (x < 3 ? 0.661 : -0.661)), h, 3.589], 0.139, 0.151);
        orb(p, brass, s * x, h - 0.457, 3.732, 0.047);
      }
    }
    box(p, chocolate, s * 2.913, 2.595, 2.971, 2.866, 0.226, 2.09, "wood");
    for (let j = 0; j < 9; j++) box(p, cream, s * (1.889 + j * 0.249), 3.131, 3.845, 0.109, 0.901, 0.104, "wood");
    for (const h of [2.827, 3.571]) box(p, cedar, s * 2.916, h, 3.854, 2.755, 0.143, 0.179, "wood");
    planter(p, s * 2.956, 3.24, 3.963, 1.89);
    for (let j = 0; j < 4; j++) box(p, cedar, s * (1.922 + 0.577 * j), 2.37, 3.174, 0.201, 0.247, 2.053, "wood");
    const r = node(p, s * 3.024, y + 0.128, 2.956);
    r.rotation.z = -s * 0.219;
    box(r, chocolate, 0, -0.079, 0, 3.122, 0.299, 2.882, "wood");
    box(r, coral, 0, 0.164, 0, 3.303, 0.263, 2.907, "shingles");
    box(r, cream, 0, 0.042, 1.443, 3.347, 0.188, 0.195, "wood");
    for (let j = -3; j <= 3; j++) box(r, 0x862f21, j * 0.461, 0.281, 0, 0.071, 0.086, 2.954, "iron");
    box(p, chocolate, s * 1.412, 3.421, 3.478, 0.201, 6.091, 0.256, "wood");
    for (let j = 0; j < 8; j++) box(p, 0xb46638, s * 1.532, 3.881 + j * 0.304, 3.481, 0.319, 0.171, 0.275, "wood");
    beam(p, cream, [0, 8.192, 4.229], [s * 1.892, 6.401, 4.229], 0.147, 0.176);
    beam(p, chocolate, [s * 1.393, 6.16, 3.497], [s * 0.073, 6.963, 3.497], 0.159, 0.222);
    box(p, cedar, s * 1.379, 1.414, 4.191, 0.264, 2.857, 0.241, "wood");
    box(p, 0xbe9670, s * 1.379, 0.417, 4.191, 0.393, 0.865, 0.397, "stone");
    beam(p, cedar, [s * 1.379, 2.134, 4.172], [s * 0.903, 2.862, 4.172], 0.151, 0.184);
  }
  box(p, cream, 0, 6.432, 4.189, 4.194, 0.178, 0.258, "wood");
  for (let j = -6; j <= 6; j++) {
    const y = 6.259 + 0.129 * (j / 6) ** 2;
    box(p, slate, j * 0.304, y + 0.063, 4.233, 0.312, 0.033, 0.035).rotation.z = (0.134 * j) / 6;
    orb(p, j % 3 ? 0xffdb78 : 0xff8b53, j * 0.304, y - 0.018, 4.233, 0.053, 0.079, 0.053, "glow");
  }
  accents(p, poolPlane, mats.spill, 13, (halo, i, t) => {
    const j = i - 6;
    const wave = 0.5 + 0.5 * Math.sin(t * 2.2 - j * 0.86);
    halo.position.set(j * 0.304, 6.259 + 0.129 * (j / 6) ** 2, 4.368);
    halo.scale.setScalar(0.49 + 0.84 * wave ** 2);
  });
  entry(p, 0, 3.397, coral);
  box(p, chocolate, 0, 2.944, 3.904, 3.482, 0.209, 1.663, "wood");
  lodgeSign(p);
  trim(p, 0x592d32, 0, 5.074, 3.499, 1.036, 0.242).rotation.x = pi / 2;
  part(p, ring, brass, 0, 5.074, 3.632, 1.021, 1.021, 0.49, "iron");
  for (const [x, y, c] of [
    [-0.42, 4.77, 0xfd4f5d],
    [0.42, 4.77, 0xff8238],
    [0, 5.503, 0xf13b67],
  ])
    orb(p, c, x, y, 3.724, 0.364, 0.364, 0.153, "letter");
  flag(p, 0, 8.978, 2.146, coral);
}
export function building(scene, stop) {
  const p = node(scene, stop.x, stop.y, stop.z);
  const motion = [], assemble = [];
  p.userData = { motion, assemble };
  p.rotation.y = -stop.side * 0.328;
  box(p, 0x84796a, 0, -1.18, 0, 8.614, 2.34, 5.346, "stone");
  ({ school: college, camera: observatory, robot: studio, parcel: depot, mailbox: post, mushroom: lodge })[stop.model](
    p,
  );
  stop.exit = p.localToWorld(p.userData.exit);
  batch(p);
  for (const attach of assemble) attach();
  delete p.userData.assemble;
  delete p.userData.motion;
  let last;
  stop.ambience = (time, still) => {
    const t = still ? 0 : time;
    if (last === t) return;
    for (const update of motion) update(t, still);
    last = t;
  };
  stop.ambience(0, true);
  return p;
}

// Continuous longitudinal joints: warp each course through the bend, including
// the vertical profile, so that the paving never floats above a steep ramp.
function paving(scene) {
  const base = new T.RoundedBoxGeometry(1, 0.19, 1, 1, 0.074).attributes.position;
  const last = seed;
  for (let section = -2; section < 6; section++) {
    const points = [],
      colors = [],
      uv = [];
    let u = 12 * section;
    for (let j = 0; j < 18; j++) {
      const t = 12 * section + ((j + 1) * 2) / 3;
      const n = j % 2 ? 4 : 3;
      let a = -1.83 + rnd() * 0.284;
      for (let i = 0; i < n; i++) {
        const b = i === n - 1 ? 1.83 - rnd() * 0.284 : 3.45 * ((i + 1) / n - 0.5) + 0.28 * (rnd() - 0.5);
        const col = new T.Color([0xe3bf8e, 0xdab281, 0xead29e, 0xe6c899, 0xd9bb8d][Math.floor(rnd() * 5)]);
        const rise = 0.044 + 0.022 * rnd(),
          slope = (rnd() - 0.5) * 0.017;
        for (let k = 0; k < base.count; k++) {
          const x = base.getX(k),
            y = base.getY(k),
            z = base.getZ(k);
          const station = 0.5 * (u + t) - z * (t - u - 0.029);
          const offset = (a + b) * 0.5 + x * (b - a - 0.034);
          // Ease the cross joints towards the normal of the path.
          // The bounded shear keeps the inner edge clear at switchbacks.
          const dx = (trail(station + 0.36) - trail(station - 0.36)) / 0.72;
          const v = station - (0.724 * offset * dx) / (1 + dx * dx);
          uv.push((trail(v) + offset) * 0.44, v * 0.44);
          points.push(trail(v) + offset, grade(v) + y - 0.095 + rise + x * slope, -v);
          const f = 0.73 + 0.29 * Math.tanh(y * 18) + 0.034 * Math.cos(30 * (offset + v));
          colors.push(col.r * f, col.g * f, col.b * f);
        }
        a = b;
      }
      u = t;
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(points), 3));
    g.setAttribute("color", new T.BufferAttribute(new Float32Array(colors), 3));
    g.setAttribute("uv", new T.BufferAttribute(new Float32Array(uv), 2));
    g.computeVertexNormals();
    const stones = new T.Mesh(g, mats.pavers);
    stones.receiveShadow = true;
    scene.add(stones);
  }
  const landing = node(scene);
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1;
    for (let j = 0; j < 3; j++) {
      const x = side * (4.114 + j * 0.696);
      for (let k = -1; k <= 1; k++) {
        const t = 12 * i + 0.57 * k;
        box(landing, (j + k) % 2 ? 0xdec39c : 0xdab689, x, grade(t) - 0.031, -t, 0.679, 0.146, 0.547, "plaster");
      }
    }
  }
  batch(landing);
  seed = last;
}
mats.pavers = new T.MeshStandardMaterial({
  vertexColors: true,
  map: mats.plaster.map,
  bumpMap: mats.plaster.map,
  bumpScale: 0.068,
  roughness: 0.88,
});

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
    // Pull sparse brush strokes into both edges of the dirt track.
    for (let k = 0; k < 12300; k++) {
      const t = -23 + k * 0.00768,
        side = k % 2 ? 1 : -1;
      const station = Math.round(t / 12);
      if (Math.abs(t - station * 12) < 2.66 && side === (station % 2 ? 1 : -1)) continue;
      const dx = (trail(t + 0.09) - trail(t - 0.09)) / 0.18;
      const width = side * (2.855 + 0.13 * Math.sin(t * 8.16) + 0.258 * Math.sin(k * 2.381));
      const dd = width / Math.hypot(1, dx);
      const x = trail(t) + dd,
        z = -t + dd * dx;
      c.strokeStyle = ["#46794057", "#9ab74bb2", "#d4c66eb4", "#dba96667"][k % 4];
      c.lineWidth = 0.022 + 0.013 * Math.sin(k * 3.1);
      c.beginPath();
      c.moveTo(x, z);
      c.lineTo(x + 0.084 * Math.sin(k * 2.23), z - 0.077 - 0.06 * Math.cos(k * 5.84));
      c.stroke();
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

// Coarse fracture planes and irregular, lichen-stained contact edges.
const granite = new T.SphereGeometry(1, 12, 9);
{
  const points = granite.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i),
      z = points.getZ(i);
    const r = 1 + 0.085 * Math.sin(x * 7 + y * 5 + z * 6);
    points.setXYZ(i, x * r * 0.54, Math.min(0.42, y * r * 0.55), z * r * 0.51);
  }
  granite.computeVertexNormals();
  const remember = seed,
    map = swatch("granite");
  seed = remember;
  mats.rock = new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.076, flatShading: false, roughness: 0.94 });
}
// A single indexed branch cluster, shared between trees. Each blade bends
// over its spine, darkens at the root and curls down at the tip.
function foliage(type) {
  const pos = [],
    colors = [],
    indices = [];
  function blade(a, x, y, z, length, width, lift, drop, tint) {
    const start = pos.length / 3,
      c = Math.cos(a),
      s = Math.sin(a);
    for (let j = 0; j <= 5; j++) {
      const t = j / 5;
      const w = width * [0.12, 0.78, 1, 0.89, 0.57, 0.035][j];
      for (let k = -1; k <= 1; k++) {
        const u = k * w,
          v = length * t;
        const h = lift * t - drop * t * t - w * 0.41 * k * k;
        pos.push(x + c * u + s * v, y + h, z - s * u + c * v);
        const light = tint * (0.52 + 0.67 * t) * (1 - 0.125 * k * k);
        colors.push(light * (0.83 + 0.28 * t), light, light * (1.28 - 0.36 * t));
        const n = start + 3 * j + k + 1;
        if (j && k < 1) indices.push(n - 3, n, n + 1, n - 3, n + 1, n - 2);
      }
    }
  }
  if (type === "fir") {
    for (let j = 0; j < 10; j++) {
      const a = j * pi * 0.2,
        l = 0.858 + 0.121 * Math.cos(j * 18.3);
      const h = 0.065 * Math.cos(j * 1.741),
        shade = 0.94 + 0.14 * Math.sin(j * 4.311);
      blade(a, 0, h, 0, l, 0.239, -0.25, 0.294, shade);
      for (const s of both) {
        const d = l * 0.33;
        blade(a + s * 0.317, d * Math.sin(a), h - 0.16, d * Math.cos(a), l * 0.57, 0.156, -0.208, 0.258, shade * 0.92);
      }
    }
  } else if (type === "bush") {
    for (let j = 0; j < 29; j++) {
      const a = j * 2.4,
        t = Math.sqrt(j / 29),
        r = 0.59 * t;
      blade(
        a + 0.38 * Math.cos(j * 7),
        r * Math.sin(a),
        0.79 - t * t * 0.791,
        r * Math.cos(a),
        0.396 + 0.16 * Math.sin(j * 7),
        0.19,
        0.483 - 0.24 * t,
        0.433 + 0.081 * Math.sin(j),
        0.88 + 0.15 * Math.sin(j * 7),
      );
    }
  } else {
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4,
        t = j / 7;
      blade(
        a,
        0,
        0,
        0,
        0.23 + t * 0.76,
        0.13 + 0.023 * Math.sin(j),
        1.36 - t * 0.68,
        0.43 + 0.14 * Math.sin(j * 3.82),
        0.93 + 0.24 * Math.sin(j),
      );
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("color", new T.BufferAttribute(new Float32Array(colors), 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
const sprays = foliage("fir"),
  leaves = foliage("bush"),
  tuft = foliage("grass");
mats.leaves = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
const trunk = new T.CylinderGeometry(0.013, 0.057, 0.96, 12);
function fir(root, x, y, z, h) {
  const p = node(root, x, y - 0.12, z);
  p.scale.setScalar(h);
  const broad = Math.sin(x * 4 + z * 3) > 0.21;
  if (Math.abs(x) > 10 && z < -54 && x > 0 && z > -66) p.position.x += 1.81;
  part(p, trunk, 0x74412e, 0, broad ? 0.31 : 0.446, 0, 1, broad ? 0.78 : 1, 1, "wood");
  for (let i = 0; i < 4; i++) {
    const a = i * 2.4;
    beam(p, 0x754633, [0, 0.12, 0], [0.123 * Math.cos(a), -0.037, 0.123 * Math.sin(a)], 0.047, 0.052);
  }
  const blue = rnd() > 0.53;
  p.rotation.y = x + z;
  p.rotation.z = 0.061 * Math.sin(z + 3 * x);
  if (broad) {
    const autumn = Math.sin(z * 0.89 + x * 2.3) > 0.68;
    for (let j = 0; j < 7; j++) {
      const a = 2.4 * j + x,
        d = 0.257 * Math.sqrt(j / 7);
      const cy = 0.77 - j * 0.051 + 0.048 * Math.cos(a * 1.4),
        cx = d * Math.sin(a),
        cz = d * Math.cos(a);
      beam(p, timber, [0, 0.243, 0], [cx, cy, cz], 0.053, 0.051);
      const size = 0.198 + 0.036 * Math.sin(a);
      const c = (autumn ? [0xffb445, 0xe77a29, 0xb74430] : [0x98b942, 0x679b3f, 0x38794b])[Math.floor(j / 2.4)];
      orb(p, c, cx, cy, cz, size * 0.859, size * 0.708, size * 0.892);
      part(p, leaves, c, cx, cy, cz, size * 1.14, size, size * 1.16, "leaves").rotation.y = a;
    }
  } else {
    const colors = blue
      ? [0x1e5354, 0x216354, 0x317966, 0x388977, 0x469664, 0x61a953, 0x8eb84f]
      : [0x2a5945, 0x347341, 0x478743, 0x56954b, 0x72a743, 0x8abe4a, 0xa9c950];
    for (let j = 0; j < 7; j++) {
      const t = j / 6,
        r = (0.374 - 0.285 * t) * (1 + 0.121 * Math.sin(x * 5 + z) + 0.063 * Math.cos(z + j));
      part(p, sprays, colors[j], 0, 0.403 + 0.098 * j, 0, r, 0.293 - 0.123 * t, r, "leaves").rotation.y = j * 0.877;
    }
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
  if (r > 1.17) {
    b.position.y -= 0.056 * r;
    const moss = part(p, granite, 0x719547, x, y, z, r * 1.298, r * 0.513, r * 0.971, "rock");
    moss.rotation.copy(b.rotation);
    moss.position.copy(b.position);
    moss.translateY(r * 0.274);
  }
}
function bloom(p, x, y, z) {
  contacts.push([x + 0.2, z + 0.15, 0.36, 0.47]);
  const col = [0xf6c64c, cream, 0xff7657, 0xb2a6ef][Math.floor(rnd() * 4)];
  for (let j = 0; j < 4; j++) {
    const dx = x + 0.43 * rnd(),
      dz = z + 0.384 * rnd(),
      h = 0.137 + rnd() * 0.263;
    orb(p, 0x508041, dx, y + h / 2, dz, 0.039, h * 0.55, 0.042);
    for (let k = 0; k < 5; k++) {
      const a = k * 1.257 + dx;
      orb(p, col, dx + 0.066 * Math.cos(a), y + h + 0.042 * Math.sin(a), dz - 0.042 * Math.sin(a), 0.055, 0.042, 0.047);
    }
    orb(p, gold, dx, y + h + 0.023, dz + 0.027, 0.045);
    part(p, tuft, 0x7faa45, dx, y, dz, 0.16, 0.23, 0.16, "leaves").rotation.y = dx;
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
    const geo = new T.PlaneGeometry(1, 1, 348, 42);
    const v = geo.attributes.position,
      colors = new Float32Array(3 * v.count);
    const rock = new T.Color([0x5e9299, 0x5085aa, 0x5b87ad][layer]);
    const light = new T.Color(0xffefd9),
      snow = new T.Color(0xfff9f2);
    for (let i = 0; i < v.count; i++) {
      const a = v.getX(i) * pi * 2,
        t = v.getY(i) + 0.5,
        k = a + layer * 2.18;
      const r = 30 + layer * 8 + 17 * (1 - t) + Math.sin(7 * k) * 3 + Math.sin(k * 25) * 1.9 + Math.cos(k * 53) * 1.2;
      const crag = r + (1 - t) * (Math.cos(a * 71 + 2 * t) * 3 + Math.sin(a * 112 + 7 * t) * 2);
      const x = Math.sin(a) * crag,
        z = -28 + Math.cos(a) * crag * 1.704;
      const peak =
        grade(-z) +
        2 +
        layer * 3 +
        Math.sin(9 * k) * 3 +
        Math.cos(k * 19) * 2 +
        Math.cos(38 * k) * 0.99 +
        Math.sin(74 * k) * 0.63 +
        Math.sin(141 * k) * 0.44;
      // Leave the downhill end open so the camera cannot cross a
      // ridge as it backs away on tall displays.
      const open = T.MathUtils.smoothstep(z, 1, 12);
      const y = -19 + (peak + 19) * t - open * 28;
      v.setXYZ(i, x, y, z);
      const line = grade(-z) + 5.27 + Math.sin(k * 31) * 0.79 + Math.sin(k * 56) * 0.62;
      rock
        .clone()
        .lerp(light, 0.108 * (1 + Math.sin(k * 33 + 5 * t)))
        .lerp(snow, T.MathUtils.smoothstep(y, line - 0.48, line + 0.64))
        .toArray(colors, i * 3);
    }
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    parent.add(
      new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, flatShading: false })),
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
    for (let k = 0; k < 89; k++) {
      const t = u - 6 + k * 0.136,
        side = k % 2 ? 1 : -1;
      if ((Math.abs(t - u) < 3.19 && side === sign) || (t > 56 && side === -1)) continue;
      const dx = (trail(t + 0.09) - trail(t - 0.09)) / 0.18;
      const d = (side * (2.978 + 0.174 * Math.cos(k * 3.239) + 0.128 * Math.sin(5 * t))) / Math.hypot(1, dx);
      const x = trail(t) + d,
        v = t - d * dx;
      const r = 0.163 + 0.078 * Math.cos(k * 7.39);
      part(p, tuft, k % 3 ? 0x86a939 : 0xabbc4f, x, terrainY(x, v) - 0.022, -v, r, r * 0.879, r, "leaves").rotation.y =
        k;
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
      else if (j % 5 === 0) {
        const r = 0.494 + 0.184 * Math.sin(x * 3 + v);
        part(p, leaves, j % 3 ? 0x72a639 : 0x519448, x, y + 0.026, -v, r, r, r, "leaves").rotation.y = v;
      } else {
        const r = 0.196 + rnd() * 0.277;
        part(
          p,
          tuft,
          j % 4 ? 0x73a63c : 0x9fbf41,
          x,
          y - 0.018,
          -v,
          r,
          r * (0.6 + rnd() * 0.6),
          r,
          "leaves",
        ).rotation.y = rnd() * pi;
      }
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
    batch(p, true, true);
  }
  const summit = node(scene),
    meadow = node(scene);
  for (let i = 0; i < 25; i++) {
    const x = rnd() * 25 - 12.5,
      v = 67.8 + rnd() * 3.7;
    boulder(summit, x, 16.24, -v, 1.8 + rnd() * 1.68);
    if (i % 2) fir(summit, x, 16.5, -v, 3.06 + rnd() * 4.08);
  }
  for (let j = 0; j < 2; j++) rail(summit, -5 + j * 2, 65.84, -3 + j * 2, 65.84);
  for (const s of both) {
    rail(meadow, s * 3.65, -10.78, s * 4.36, -8.12);
    rail(meadow, s * 4.36, -8.12, s * 4.86, -6.47);
    rail(meadow, s * 3.65, -10.78, s * 3.86, -13);
    for (let j = 0; j < 25; j++) {
      const x = s * (4.43 + rnd() * 6),
        v = -12 - rnd() * 6;
      if (j % 4) bloom(meadow, x, 0, -v);
      else fir(meadow, x, 0, -v, 1.214 + rnd() * 1.3);
    }
    for (let j = 0; j < 33; j++) {
      const x = s * (4.72 + rnd() * 6.69),
        v = -6.18 - rnd() * 5.78;
      if (j % 3 === 0) bloom(meadow, x, 0, -v);
      else boulder(meadow, x, 0, -v, rnd() * 0.864);
    }
  }
  bench(meadow, 4.864, -1.54);

  for (const s of both) {
    for (let i = 0; i < 10; i++) bloom(meadow, s * (4.73 + rnd() * 1.424), 0, 3.12 + rnd() * 1.61);
  }
  const board = node(meadow, -8.6, 0, 3.25);
  board.rotation.y = 0.34;
  for (const s of both) box(board, timber, 0.853 * s, 0.916, 0, 0.127, 1.832, 0.145, "wood");
  box(board, timber, 0, 1.33, 0, 2.118, 1.214, 0.224, "wood");
  box(board, 0x185450, 0, 1.334, 0.115, 1.949, 1.038, 0.059);
  box(board, slate, 0, 2.022, 0, 2.345, 0.155, 0.527);
  lettering(board, "campus", 0, 1.681, 0.179, 1.333, 0.218, cream);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.423,
      y = 1.186 + 0.003 * i;
    box(board, [cream, 0xffc23f, 0xffccac, cream][i], x, y, 0.166, 0.374, 0.519, 0.024).rotation.z =
      0.14 * Math.cos(i * 3);
    orb(board, 0xe35429, x, y + 0.216, 0.19, 0.036);
    for (let j = 0; j < 3; j++) box(board, 0x9e673e, x, y - j * 0.077, 0.195, 0.205, 0.019, 0.014);
  }
  batch(meadow, true, true);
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
  for (let i = 0; i < 3; i++)
    box(deck, 0xc9af86, 3.517 - 0.279 * i, 0.016 + i * 0.052, 0.644, 0.521, 0.103, 2.182, "stone");
  for (let j = -2; j <= 2; j++) {
    const x = j * 1.32;
    pole(deck, 0x844929, x, 0.601, -2, 0.115, 1.267, "wood");
    for (const y of [0.304, 0.991, 1.066]) trim(deck, 0xffc879, x, y, -2, 0.124, 0.052);
    if (j < 2)
      for (let k = 0; k < 6; k++) {
        const offset = (t) => 1.047 - 0.259 * Math.sin((pi * t) / 6);
        beam(deck, 0xd7ac79, [x + k * 0.22, offset(k), -2], [x + (k + 1) * 0.22, offset(k + 1), -2], 0.064, 0.064);
      }
  }
  const viewer = node(deck, 0.281, 0.168, -0.141);
  viewer.rotation.y = -1.081;
  trim(viewer, slate, 0, 0.063, 0, 0.529, 0.173);
  trim(viewer, brass, 0, 0.197, 0, 0.241, 0.172);
  pole(viewer, slate, 0, 0.912, 0, 0.118, 1.431);
  for (const y of [0.339, 1.168, 1.413]) trim(viewer, brass, 0, y, 0, 0.164, 0.093);
  for (const s of both) {
    beam(viewer, slate, [0, 1.529, 0], [s * 0.433, 1.876, 0], 0.192, 0.156, "iron");
    pole(viewer, brass, s * 0.415, 1.889, 0, 0.155, 0.174).rotation.z = pi / 2;
  }
  const telescope = node(viewer, 0, 1.911, 0);
  telescope.rotation.x = 1.274;
  trim(telescope, 0x24668a, 0, 0.191, 0, 0.357, 1.36);
  trim(telescope, brass, 0, 0.827, 0, 0.419, 0.213);
  trim(telescope, 0x214459, 0, 0.941, 0, 0.356, 0.039);
  trim(telescope, brass, 0, -0.474, 0, 0.311, 0.118);
  trim(telescope, slate, 0, -0.648, 0, 0.186, 0.273);
  trim(telescope, 0x26283b, 0, -0.781, 0, 0.219, 0.089);
  batch(summit, true, true);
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
      4.1 * Math.sin(x * 0.18 + z * 0.094) + 1.68 * Math.sin(z * 0.31 - x * 0.15) + 0.65 * Math.cos(z * 0.72 + x * 0.22);
    return grade(-z) - 9.2 + hill;
  }
  for (let i = 0; i < vv.count; i++) vv.setY(i, valleyY(vv.getX(i), vv.getZ(i)));
  valleyFloor.computeVertexNormals();
  const low = new T.Mesh(valleyFloor, new T.MeshLambertMaterial({ color: 0x81abb1, flatShading: false }));
  scene.add(low);
  // The far forest uses a compact stepped profile, leaving the individual
  // sculpted sprays for trees close enough to show daylight between them.
  const farTree = turned(
    [
      [0.015, 1, 1.45],
      [0.64, 0.592, 1.1],
      [0.34, 0.613, 0.69],
      [0.84, 0.324, 1],
      [0.47, 0.386, 0.64],
      [1, 0.039, 0.86],
      [0.07, 0, 0.57],
    ],
    7,
    3,
    0.083,
  );
  mats.forest = new T.MeshLambertMaterial({ vertexColors: true });
  for (let j = 0; j < 184; j++) {
    const x = (j % 2 ? 1 : -1) * (16 + rnd() * 64),
      z = 24 - rnd() * 114;
    const size = 1.1 + 1.31 * rnd();
    for (let k = 0; k < 14; k++) {
      const d = size * Math.sqrt(k) * 0.849;
      const dx = x + d * Math.sin(k * 2.4),
        dz = z + d * Math.cos(k * 2.4),
        r = size * (0.56 + 0.659 * rnd());
      part(
        valley,
        farTree,
        k % 3 ? 0x568682 : 0x739d85,
        dx,
        valleyY(dx, dz) - 0.469,
        dz,
        r,
        2.66 * r,
        r,
        "forest",
      ).rotation.y = k;
    }
  }
  for (let j = 0; j < 187; j++) {
    const z = 15 - rnd() * 91,
      x = (j % 2 ? 1 : -1) * (14.41 + rnd() * 4.34);
    const size = 0.9 + rnd() * 1.217;
    part(valley, farTree, j % 3 ? 0x3c7465 : 0x548d73, x, grade(-z) - 6.13, z, size, 3.8 * size, size, "forest");
    if (j % 3 === 0)
      part(
        valley,
        granite,
        j % 2 ? 0x849699 : 0x657785,
        x,
        grade(-z) - 6.984,
        z,
        5.848,
        7.918,
        5.793,
        "rock",
      ).rotation.y = j;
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
  const skyLight = new T.HemisphereLight(0x99bfff, 0xc1b3d4, 1.49);
  scene.add(skyLight);
  const warm = new T.Color(0xffddaf),
    peach = new T.Color(0xffca9f);
  const skyBlue = new T.Color(0xb3d3ed),
    haze = new T.Color(0xbcd7f2);
  const sun = new T.DirectionalLight(0xffddaf, 3.34);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 0.2, far: 78 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00029;
  sun.shadow.normalBias = 0.072;
  sun.shadow.radius = 4.21;
  scene.add(sun, sun.target);
  const bounce = new T.DirectionalLight(0xffe1bc, 1.45);
  bounce.position.set(-4, 5, -7);
  scene.add(bounce);
  const skylight = new T.DirectionalLight(0x97bbff, 0.791);
  skylight.position.set(-7, 2, 6);
  scene.add(skylight);
  const ground = terrain(scene);
  paving(scene);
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
    new T.PlaneGeometry(1.38, 1.38),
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
  lights.material.onBeforeCompile = mats.spill.onBeforeCompile;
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
      if (zoom > 0.02) for (const cluster of detailClusters) cluster.visible = true;
      distant.visible = zoom < 0.54;
      valley.visible = zoom > 0.04;
    },
    update(pos, hop, t) {
      const altitude = T.MathUtils.smoothstep(-pos.z, 27, 59);
      sun.color.copy(warm).lerp(peach, altitude);
      skyLight.intensity = 1.49 + 0.32 * altitude;
      bounce.intensity = 1.41 + 0.58 * altitude;
      scene.fog.color.copy(skyBlue).lerp(haze, altitude);
      for (const cluster of detailClusters) {
        if (!cluster.boundingSphere) cluster.computeBoundingSphere();
        const range = cluster.boundingSphere.center.z - pos.z;
        const limit = cluster.geometry === sprays || cluster.geometry === leaves ? 47 : 29;
        cluster.visible = range < 15 && range > -limit;
      }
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
      sun.position.set(17, y + 17, z + 9);
      shadow.position.set(pos.x, 0, pos.z);
      const v = shadow.geometry.attributes.position;
      for (let i = 0; i < v.count; i++) v.setZ(i, grade(v.getY(i) - pos.z) + 0.093);
      v.needsUpdate = true;
      shadow.material.opacity = 1 - hop * 0.53;
      shadow.frustumCulled = false;
    },
  };
}
