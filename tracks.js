import * as T from "./assets/three-r170.js?v=3";

// Record the loaded edge in world space. On takeoff break the strip and
// leave existing snow particles travelling under their own momentum.
export function makeTracks(scene, grade) {
  const max = 88, history = [];
  const geo = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(max * 4 * 3), 3);
  const colors = new T.BufferAttribute(new Float32Array(max * 4 * 4), 4);
  const indices = [];
  for (let i = 0; i < max - 1; i++) for (let j = 0; j < 3; j++) {
    const a = 4 * i + j;
    indices.push(a, a + 1, a + 4, a + 4, a + 1, a + 5);
  }
  geo.setAttribute("position", positions);
  geo.setAttribute("color", colors);
  geo.setIndex(indices);
  const groove = new T.Mesh(geo, new T.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide,
  }));
  groove.frustumCulled = false;
  scene.add(groove);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const c = canvas.getContext("2d");
  const mist = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  mist.addColorStop(0, "#fffffff0");
  mist.addColorStop(0.36, "#ffffff78");
  mist.addColorStop(1, "#ffffff00");
  c.fillStyle = mist;
  c.fillRect(0, 0, 32, 32);
  const spray = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false,
  }), 140);
  spray.frustumCulled = false;
  scene.add(spray);
  const flakes = [], puff = new T.Object3D();
  puff.rotation.x = -0.34;
  function update(x, d, heading, edge, t, height, landing, still) {
    const load = Math.min(1, Math.abs(edge) * 1.55);
    const side = Math.sign(edge);
    const offset = -0.37 * Math.tanh(edge * 7);
    const px = x + offset * Math.cos(heading), pd = d - offset * Math.sin(heading);
    if (t > 0 && (!history.length || d - history.at(-1).d > 0.14)) {
      history.push({ d, px, pd, load, contact: height === 0 });
      if (history.length > max) history.shift();
      if (!still && !height) {
        const count = Math.floor(1 + 7 * load + 11 * landing);
        for (let k = 0; k < count; k++) {
          const vx = (load > 0.12 ? side : Math.random() - 0.5) * (1 + Math.random() * 4);
          flakes.push({ px, pd, t, vx: vx + Math.sin(heading) * 5, vz: 2 + Math.random() * 6,
            up: Math.random() * (1.1 + 3 * load + 3 * landing), size: k % 3 ? 0.036 + Math.random() * 0.08 : 0.34 + Math.random() * 0.55 });
        }
      }
    }
    history.forEach(({ px, pd, contact, load }, i) => {
      const w = 0.21 - 0.136 * load;
      const opacity = contact ? 0.24 + load * 0.35 : 0;
      for (let j = 0; j < 4; j++) {
        const index = i * 4 + j;
        positions.setXYZ(index, px + (j - 1.5) * w, grade(pd) + 0.01, -pd);
        if (j === 2) colors.setXYZW(index, 1, 1, 1, opacity * 0.8);
        else colors.setXYZW(index, 0.08, 0.19, 0.37, j === 1 ? opacity : 0);
      }
    });
    positions.needsUpdate = colors.needsUpdate = true;
    geo.setDrawRange(0, Math.max(0, history.length - 1) * 18);
    while (flakes.length && (flakes.length > 140 || t - flakes[0].t > 0.52)) flakes.shift();
    spray.count = 0;
    for (const f of flakes) {
      const age = t - f.t;
      const dist = f.pd + age * f.vz - 0.48;
      const h = 0.08 + age * (f.up - age * 6);
      if (h < 0) continue;
      puff.position.set(f.px + age * f.vx, grade(dist) + h, -dist);
      puff.scale.setScalar(f.size * Math.sin(0.3 + age * 5.4));
      puff.updateMatrix();
      spray.setMatrixAt(spray.count++, puff.matrix);
    }
    spray.instanceMatrix.needsUpdate = true;
  }
  return { update, clear() { history.length = flakes.length = 0; } };
}
