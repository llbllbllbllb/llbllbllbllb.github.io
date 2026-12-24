import * as T from "./assets/three-r170.js?v=3";

// The compact Three build only exports CanvasTexture. Start with a one-pixel
// fallback so the trail never has to wait for the optional mountain textures.
const repeatWrapping = 1000;
let assets, loading = 0;
export const loadingAlpine = () => loading > 0;
function load(name, fallback, tile = false) {
  const pixel = document.createElement("canvas");
  pixel.width = pixel.height = 1;
  const ctx = pixel.getContext("2d");
  ctx.fillStyle = fallback;
  ctx.fillRect(0, 0, 1, 1);
  // Keep every tree obstacle visible even if the texture request fails.
  if (name === "spruce") {
    pixel.width = 256;
    pixel.height = 128;
    for (let i = 0; i < 4; i++) {
      const x = 32 + i * 64;
      ctx.fillStyle = "#44382d";
      ctx.fillRect(x - 3, 20, 6, 108);
      for (let j = 4; j >= 0; j--) {
        ctx.fillStyle = j % 2 ? "#416659" : "#314b42";
        ctx.beginPath();
        ctx.moveTo(x, 18 * j);
        ctx.lineTo(x - 11 - j * 4, 43 + 18 * j);
        ctx.lineTo(x + 11 + j * 4, 43 + 18 * j);
        ctx.fill();
      }
    }
  }
  const map = new T.CanvasTexture(pixel);
  if (!name.includes("nor_gl")) map.colorSpace = T.SRGBColorSpace;
  if (tile) map.wrapS = map.wrapT = repeatWrapping;
  map.anisotropy = tile ? 8 : 4;
  const image = new Image();
  loading++;
  image.onerror = () => loading--;
  image.onload = () => {
    loading--;
    map.image = image;
    map.needsUpdate = true;
  };
  image.src = new URL("./assets/alpine/" + name + ".webp", import.meta.url).href;
  return map;
}

export function alpineAssets() {
  return assets ??= {
    range: load("range", "#98b7d3"),
    spruce: load("spruce", "transparent"),
    snow: load("snow_02_diff", "#acacac", true),
    relief: load("snow_02_nor_gl", "#8080ff", true),
    granite: load("rock_face_03_diff", "#66717a", true),
  };
}

function snowMaterial() {
  const { snow, relief } = alpineAssets();
  const surface = new T.MeshStandardMaterial({
    map: snow, normalMap: relief, normalScale: new T.Vector2(0.64, 0.64),
    roughness: 0.84, vertexColors: true,
  });
  surface.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `
      #include <map_fragment>
      // A second scale breaks up the scan's tiling. The piste carries fine
      // grooming grooves interrupted by the tracks of earlier descents.
      vec2 p = vMapUv * 4.;
      float wear = texture2D(map, vMapUv * 0.277 + .32).r;
      float groove = sin(95. * p.x) * (1. - smoothstep(.012,.075,fwidth(p.x)));
      float cut = 0.;
      for(int j=0; j<4; j++){
        float k=float(j);
        float line = p.x + 2.6*sin(p.y*(.12+.024*k)+k*2.) + k*1.86;
        float r = abs(fract(line/7.)-.5)*7.;
        cut += 1.-smoothstep(.018,.05+fwidth(line),abs(r-.136));
      }
      vec3 clean = mix(diffuseColor.rgb, vec3(.38), .52);
      diffuseColor.rgb = clean * vec3(1.64, 1.80, 1.93) * (1. + .35*(wear-.38))
        * (1.+.053*groove - .124*cut);
    `);
  };
  return surface;
}

function bank(x, d) {
  const edge = Math.max(0, Math.abs(x) - 6.55);
  const drift = Math.sin(d * 0.22 + x) + 0.6 * Math.sin(d * 0.63 - x * 1.4) +
    0.22 * Math.sin(d * 1.45 + x * 3.4);
  return edge * (0.19 + 0.075 * Math.sin(0.13 * d + x * 0.27)) +
    Math.min(1, edge) * (0.22 + 0.158 * drift);
}

export function piste(scene, center, grade, finish) {
  const material = snowMaterial();
  const edges = [-40, -22, -18, -15, -13, -11, -10, -9, -8.5, -8, -7.6, -7.25, -6.95, -6.7, -6.55, -6, -3,
    0, 3, 6, 6.55, 6.7, 6.95, 7.25, 7.6, 8, 8.5, 9, 10, 11, 13, 15, 18, 22, 40];
  for (let start = -64; start < finish + 120; start += 64) {
    const pos = [], uv = [], colors = [], index = [];
    for (let k = 0; k <= 128; k++) {
      const d = start + k * 0.5;
      for (let j = 0; j < edges.length; j++) {
        const x = edges[j];
        const shade = T.MathUtils.smoothstep(Math.abs(x), 6.8, 13);
        pos.push(center(d) + x, grade(d) + bank(x, d), -d);
        uv.push(x / 4, d / 4);
        colors.push(1 - shade * 0.23, 1 - shade * 0.14, 1 - shade * 0.045);
        const a = k * edges.length + j, b = a + edges.length;
        if (k < 128 && j < edges.length - 1) index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3));
    geometry.setAttribute("uv", new T.BufferAttribute(new Float32Array(uv), 2));
    geometry.setAttribute("color", new T.BufferAttribute(new Float32Array(colors), 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const part = new T.Mesh(geometry, material);
    part.receiveShadow = true;
    scene.add(part);
  }
}

// Two curved, intersecting branch layers per spruce give the crown depth.
// Group by stretch of piste so both camera and shadow pass can cull the rest.
export function forest(scene, center, grade, random) {
  const sections = new Map();
  const leaves = new T.MeshBasicMaterial({
    map: alpineAssets().spruce, vertexColors: true, side: T.DoubleSide,
    alphaTest: 0.42, alphaToCoverage: true,
  });
  // Fade distant crowns into the blue of the valley without losing their
  // branches against the bright mountain behind them.
  leaves.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <fog_fragment>", `
      float haze = smoothstep(18., 151., vFogDepth);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.102, .192, .319), haze*.86);
    `);
  };
  const bounds = [[0, 478], [484, 893], [903, 1346], [1360, 1774]];
  function fir(d, offset, height) {
    const id = Math.floor(d / 36);
    if (!sections.has(id)) sections.set(id, { pos: [], uv: [], color: [], index: [] });
    const { pos, uv, color, index } = sections.get(id);
    const x = center(d) + offset, y = grade(d) + bank(offset, d) - 0.18;
    const lean = (random() - 0.5) * 0.085;
    const azimuth = Math.sign(offset) * (-0.42 + random() * 0.4);
    const w = height * (0.37 + 0.17 * random());
    const tint = 0.74 + random() * 0.29;
    for (let layer = 0; layer < 2; layer++) {
      const [l, r] = bounds[Math.floor(random() * 4)];
      const angle = azimuth + layer * 1.48;
      for (let k = 0; k <= 4; k++) {
        const u = k * 0.25;
        const across = (u - 0.5) * w, bend = -Math.abs(across) * 0.49;
        const a = pos.length / 3;
        for (const v of [0, 1]) {
          const h = v * height * (1 - layer * 0.031);
          pos.push(x + h * lean + across * Math.cos(angle) + bend * Math.sin(angle), y + h,
            -d - across * Math.sin(angle) + bend * Math.cos(angle));
          uv.push((l + 2 + (r - l - 4) * u) / 1774, 0.002 + 0.996 * v);
          color.push(tint * (v ? 1.05 : 0.68), tint * (v ? 1.04 : 0.78), tint * (v ? 1.04 : 0.94));
        }
        if (k) index.push(a - 2, a, a + 1, a - 2, a + 1, a - 1);
      }
    }
  }
  function build() {
    for (const { pos, uv, color, index } of sections.values()) {
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3));
      geo.setAttribute("uv", new T.BufferAttribute(new Float32Array(uv), 2));
      geo.setAttribute("color", new T.BufferAttribute(new Float32Array(color), 3));
      geo.setIndex(index);
      const mesh = new T.Mesh(geo, leaves);
      mesh.castShadow = true;
      scene.add(mesh);
    }
  }
  return { fir, build };
}

export function rockMaterial() {
  const granite = new T.MeshStandardMaterial({ map: alpineAssets().granite, roughness: 0.9, color: 0x8d9caa });
  const cap = snowMaterial();
  cap.vertexColors = false;
  return function rock(parent, x, y, z) {
    for (const [dx, dy, size] of [[0, 0.28, 1], [-0.78, 0.1, 0.49]]) {
      for (const top of [false, true]) {
        const geo = new T.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, top ? 1.35 : Math.PI);
        const v = geo.attributes.position;
        for (let i = 0; i < v.count; i++) {
          const a = v.getX(i), b = v.getY(i), c = v.getZ(i);
          const r = 1 + 0.125 * Math.sin(a * 6 + b * 4 + z) * Math.cos(c * 7 - b * 3) + 0.047 * Math.sin(21 * a + 7 * c);
          const rough = top ? r * 0.3 + 0.64 : r;
          const slope = 0.26 * Math.cos(z * 0.28);
          const rx = Math.sign(a) * Math.pow(Math.abs(a), 0.7);
          const ry = Math.sign(b) * Math.pow(Math.abs(b), 0.73);
          const rz = Math.sign(c) * Math.pow(Math.abs(c), 0.75);
          v.setXYZ(i, rx * rough, ry * rough * (top ? 0.42 : 0.75) + a * slope, rz * rough * 0.85);
        }
        geo.computeVertexNormals();
        const boulder = new T.Mesh(geo, top ? cap : granite);
        boulder.position.set(x + dx, y + dy + (top ? size * 0.41 : 0), z);
        boulder.scale.setScalar(size);
        boulder.castShadow = boulder.receiveShadow = true;
        parent.add(boulder);
      }
    }
  };
}
