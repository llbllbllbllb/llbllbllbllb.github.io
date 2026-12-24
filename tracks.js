import * as T from "./assets/three-r170.js?v=3";

// A turbulent edge and several scales of detail keep the lofted snow soft
// at the edges. The same small density map is reused for every puff.
function densityMap() {
  const n = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext("2d");
  const pixels = ctx.createImageData(n, n);
  const field = new Float32Array(n * n);
  for (let count = 4; count <= n; count *= 2) {
    const grid = Float32Array.from({ length: (count + 1) ** 2 }, () => Math.random() - 0.5);
    for (let i = 0; i < field.length; i++) {
      const x = i % n * count / n, y = Math.floor(i / n) * count / n;
      const p = Math.floor(y) * (count + 1) + Math.floor(x);
      const u = T.MathUtils.smoothstep(x % 1, 0, 1), v = T.MathUtils.smoothstep(y % 1, 0, 1);
      const a = grid[p] * (1 - u) + grid[p + 1] * u;
      const b = grid[p + count + 1] * (1 - u) + grid[p + count + 2] * u;
      field[i] += (a * (1 - v) + b * v) / Math.sqrt(count);
    }
  }
  for (let i = 0; i < field.length; i++) {
    const r = Math.hypot(i % n - 63.5, Math.floor(i / n) - 63.5) / 64;
    const falloff = 1 - T.MathUtils.smoothstep(r, 0.04, 1);
    pixels.data[4 * i] = 255 * falloff * (0.65 + field[i] * 1.93);
    pixels.data[4 * i + 1] = 255 * (1 - T.MathUtils.smoothstep(r, 0.42, 1));
    pixels.data[4 * i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  return new T.CanvasTexture(canvas);
}

export function makeTracks(scene, grade) {
  const capacity = 1152;
  const material = new T.ShaderMaterial({
    uniforms: { density: { value: densityMap() } },
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vSnow;
      void main() {
        vUv = uv;
        vSnow = instanceColor;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D density;
      varying vec2 vUv;
      varying vec3 vSnow;
      void main() {
        vec2 layers = texture2D(density, vUv).rg;
        float alpha = mix(layers.r, layers.g, vSnow.y) * vSnow.x;
        vec3 light = mix(vec3(.54,.69,.92), vec3(1.,.995,.97), vSnow.z);
        gl_FragColor = vec4(light, alpha);
        #include <colorspace_fragment>
      }`,
  });
  const spray = new T.InstancedMesh(new T.PlaneGeometry(1, 1), material, capacity);
  spray.frustumCulled = false;
  spray.renderOrder = 3;
  scene.add(spray);
  const particles = [], puff = new T.Object3D(), tint = new T.Color();
  const random = Math.random;
  let last;

  function emit(x, d, surface, heading, edge, time, landing, speed) {
    const load = Math.min(1, Math.abs(edge) * 1.5);
    const pressure = Math.max(load, landing);
    const sin = Math.sin(heading), cos = Math.cos(heading);
    const count = Math.round(9 + 20 * load + 28 * landing);
    for (let i = 0; i < count; i++) {
      const grain = i % 3 !== 0;
      // A carve sends a fan of powder outside the turn. Landings spread
      // the impact across both edges. A low wake follows the tail.
      const side = random() < load * (1 - landing) ? Math.sign(edge) : random() < 0.5 ? -1 : 1;
      const tail = random() * 1.1 - (0.84 * landing + 0.35 * load);
      const across = side * (0.32 + 0.15 * random());
      const fan = side * (0.45 + random() * (2.25 + 8.1 * pressure));
      const forward = speed * (0.36 + 0.45 * random());
      const radius = grain ? 0.012 + random() ** 3 * 0.061 : 0.41 + random() * 0.62 + pressure * 0.52;
      particles.push({
        x: x + across * cos - tail * sin, d: d - tail * cos - across * sin,
        vx: forward * sin + fan * cos, vz: forward * cos - fan * sin,
        vy: (0.65 + 2.3 * pressure + random() * (1.95 + 5.7 * pressure)) * (grain ? 1.26 : 1),
        spin: random() * Math.PI * 2, time, surface, radius, grain,
        opacity: grain ? 0.66 + random() * 0.34 : 0.14 + 0.18 * pressure + random() * 0.09,
      });
    }
  }

  function update(x, d, surface, heading, edge, time, height, landing, still) {
    if (still || time <= 0) return clear();
    // Emit per distance, interpolating the launch point on slower devices.
    const distance = last ? d - last.d : 0;
    if (!height && last && distance >= 0.16) {
      const steps = last.air ? 1 : Math.max(1, Math.round(distance / 0.18));
      const speed = distance / (time - last.time);
      for (let i = 1; i <= steps; i++) {
        const f = i / steps;
        emit(last.x + f * (x - last.x), last.d + f * distance, surface, heading, edge,
          last.time + f * (time - last.time), landing, speed);
      }
    }
    if (!last || distance >= 0.16 || height) last = { x, d, time, air: height > 0 };

    let first = Math.max(0, particles.length - capacity);
    while (first < particles.length && time - particles[first].time > 0.68) first++;
    if (first) particles.splice(0, first);
    spray.count = 0;
    for (const p of particles) {
      const age = time - p.time;
      const travel = age / (1 + age * (p.grain ? 0.8 : 1.6));
      const dist = p.d + p.vz * travel;
      const h = 0.04 + p.vy * travel - age * age * (p.grain ? 6.8 : 3.9);
      if (h < -0.08 || d - dist > 7) continue;
      const fade = 1 - T.MathUtils.smoothstep(age, 0.09, 0.64);
      const size = p.radius * (p.grain ? 1 : 0.46 + 3 * age);
      puff.position.set(p.x + p.vx * travel, grade(dist) + p.surface + h, -dist);
      puff.rotation.set(-0.45, 0, p.spin + age * 1.8);
      puff.scale.set(size, size * (p.grain ? 1.4 : 0.94), 1);
      puff.updateMatrix();
      tint.setRGB(p.opacity * fade, p.grain ? 1 : 0, Math.min(1, 0.24 + 0.49 * h + (p.grain ? 0.32 : 0)));
      spray.setColorAt(spray.count, tint);
      spray.setMatrixAt(spray.count++, puff.matrix);
    }
    if (spray.count) spray.instanceMatrix.needsUpdate = spray.instanceColor.needsUpdate = true;
  }
  function clear() {
    last = null;
    particles.length = spray.count = 0;
  }
  // Reserve the color attribute before the first render compiles the shader.
  spray.setColorAt(0, tint);
  clear();
  return { update, clear };
}
