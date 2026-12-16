/*
  The signature: one solid piece of metal that is an R from the front and a Z from
  the side. Ruhin Zaidi's initials, in a single object.

  How it is made: take a block, cut the outline of an R through it from the front,
  then cut the outline of a Z through it from the side. What is left shows both.

  "lattice" (0 to 1) opens the metal from the top and shows the grid of points inside.
  Lattices are the maths behind Kyber and Dilithium, which the research papers use.
  "twist" turns the top against the bottom while the object travels.

  site.js calls: setPose(), turnOver(), highlight(), kick()
*/

function createSignature(canvas) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(14, 1, 0.1, 60);   // a long lens keeps the letters true
  camera.position.z = 20;

  // ---------- The studio: everything the metal reflects ----------

  const studio = new THREE.Scene();
  const panel = (colour, power, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    studio.add(m);
  };
  // Walls fade from bright at the top, to dark at eye level, to violet at the floor
  const walls = new THREE.SphereGeometry(20, 48, 32), shades = [], height = walls.attributes.position;
  const stops = [[-1, "#2b1470"], [-0.35, "#1a1428"], [0.05, "#7d7a8c"], [0.35, "#3a3746"], [1, "#c8c5d4"]].map(([y, c]) => [y, new THREE.Color(c)]);
  for (let i = 0; i < height.count; i++) {
    const y = height.getY(i) / 20, k = Math.max(1, stops.findIndex(([s]) => s >= y)), [y0, c0] = stops[k - 1], [y1, c1] = stops[k];
    const c = c0.clone().lerp(c1, clamp((y - y0) / (y1 - y0)));
    shades.push(c.r, c.g, c.b);
  }
  walls.setAttribute("color", new THREE.Float32BufferAttribute(shades, 3));
  studio.add(new THREE.Mesh(walls, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  panel("#ffffff", 5, 13, 6, 0, 12, 3);        // soft light above
  panel("#f4f2ff", 4, 4, 14, -10, 2, 6);       // tall strip on the left
  panel("#ffffff", 2.6, 1.4, 13, 5, 1, 10);    // thin strip near the camera
  panel("#6a35ff", 3.2, 6, 10, 12, -1, 1);     // violet on the right
  panel("#4a1fe0", 3.5, 9, 6, -5, -10, -3);    // violet from below
  panel("#d6d3e4", 1.1, 11, 4, -1, -3, 12);    // low silver card in front
  panel("#07050d", 1, 5, 16, 11, 2, 8);        // dark card, so the silver has contrast
  panel("#07050d", 1, 16, 4, 0, 5, 12);        // and one above the camera
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio, 0.02).texture;

  // ---------- The two letters ----------
  // Each is a distance: negative inside the letter, positive outside.

  const box = (x, y, cx, cy, hx, hy, r = 0) => {
    const dx = Math.abs(x - cx) - hx + r, dy = Math.abs(y - cy) - hy + r;
    return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
  };
  // A slanted bar from (x0,y0) to (x1,y1), with flat top and bottom
  const slant = (x, y, x0, y0, x1, y1, half) => {
    const k = (x1 - x0) / (y1 - y0), side = (Math.abs(x - x0 - k * (y - y0)) - half) / Math.hypot(1, k);
    return Math.max(side, y - Math.max(y0, y1), Math.min(y0, y1) - y);
  };
  const R = (x, y) => {
    const outer = x > 0.1 ? box(x, y, 0.1, 0.41, 0.7, 0.59, 0.5) : box(x, y, 0, 0.41, 0.85, 0.59);
    const hole = box(x, y, -0.02, 0.42, 0.4, 0.2, 0.18);
    return Math.min(box(x, y, -0.625, 0, 0.225, 1), Math.max(outer, -hole), slant(x, y, 0.12, -0.1, 0.6, -1, 0.27));
  };
  const Z = (x, y) => Math.min(box(x, y, 0, 0.79, 0.84, 0.21), box(x, y, 0, -0.79, 0.84, 0.21), slant(x, y, 0.52, 0.7, -0.52, -0.7, 0.32));

  // Work each letter out once, on a fine sheet, and soften it so inner corners are smooth.
  // Reading from the sheet is about ten times faster than repeating the sums.
  const SHEET = 360, REACH = 1.2, CELL = (2 * REACH) / (SHEET - 1);
  function sheet(letter) {
    let from = new Float32Array(SHEET * SHEET), to = new Float32Array(SHEET * SHEET);
    for (let j = 0, n = 0; j < SHEET; j++) for (let i = 0; i < SHEET; i++) from[n++] = letter(i * CELL - REACH, j * CELL - REACH);
    for (const stride of [1, SHEET, 1, SHEET]) {
      for (let n = 0; n < from.length; n++) {
        let sum = 0;
        for (let d = -6; d <= 6; d++) sum += from[clamp(n + d * stride, 0, from.length - 1)];
        to[n] = sum / 13;
      }
      [from, to] = [to, from];
    }
    return (x, y) => {
      const u = clamp((x + REACH) / CELL, 0, SHEET - 1.001), v = clamp((y + REACH) / CELL, 0, SHEET - 1.001);
      const i = u | 0, j = v | 0, a = u - i, b = v - j, n = j * SHEET + i;
      return (from[n] * (1 - a) + from[n + 1] * a) * (1 - b) + (from[n + SHEET] * (1 - a) + from[n + SHEET + 1] * a) * b;
    };
  }
  const sheetR = sheet(R), sheetZ = sheet(Z);

  // Both cuts together, with a rounded edge where they meet
  const ROUND = 0.075;
  const solid = (x, y, z) => {
    const a = sheetR(x, y) + ROUND, b = sheetZ(-z, y) + ROUND, c = Math.abs(y) - 1 + ROUND;
    const p = a > 0 ? a : 0, q = b > 0 ? b : 0, r = c > 0 ? c : 0, out = Math.sqrt(p * p + q * q + r * r);
    return (out > 0 ? out : Math.max(a, b, c)) - ROUND;
  };

  // ---------- Turn the shape into a surface ("surface nets") ----------

  function carve() {
    const N = [112, 126, 112], low = [-0.95, -1.08, -0.95], step = 0.0171;
    const X = N[0], XY = N[0] * N[1], field = new Float32Array(XY * N[2]);
    const at = (i, axis) => low[axis] + i * step;
    for (let k = 0, n = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) field[n++] = solid(at(i, 0), at(j, 1), at(k, 2));

    const id = new Int32Array(field.length).fill(-1), pos = [], nor = [], index = [];
    const e = 0.024, slope = (x, y, z) => {
      const g = [solid(x + e, y, z) - solid(x - e, y, z), solid(x, y + e, z) - solid(x, y - e, z), solid(x, y, z + e) - solid(x, y, z - e)];
      const l = Math.sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) || 1;
      g[0] /= l; g[1] /= l; g[2] /= l;
      return g;
    };
    for (let k = 0; k < N[2] - 1; k++) for (let j = 0; j < N[1] - 1; j++) for (let i = 0; i < N[0] - 1; i++) {
      const n = i + j * X + k * XY;
      let inside = 0, hits = 0, p = [0, 0, 0];
      const f = [];
      for (let c = 0; c < 8; c++) { f[c] = field[n + (c & 1) + ((c >> 1) & 1) * X + (c >> 2) * XY]; if (f[c] < 0) inside++; }
      if (inside === 0 || inside === 8) continue;
      for (let c = 0; c < 8; c++) for (let axis = 0; axis < 3; axis++) {
        const d = c | (1 << axis);
        if (d === c || f[c] < 0 === f[d] < 0) continue;
        const t = f[c] / (f[c] - f[d]);
        for (let a = 0; a < 3; a++) p[a] += ((c >> a) & 1) + (a === axis ? t : 0);
        hits++;
      }
      let q = [at(i + p[0] / hits, 0), at(j + p[1] / hits, 1), at(k + p[2] / hits, 2)], g;
      for (let r = 0; r < 2; r++) { g = slope(...q); const d = solid(...q); q = q.map((v, a) => v - g[a] * clamp(d, -0.01, 0.01)); }
      id[n] = pos.length / 3;
      pos.push(...q);
      // Lean each face slightly outwards, like polished metal, so flat sides catch the light
      const bend = g.map((v, a) => v + q[a] * 0.34), l = Math.hypot(...bend);
      nor.push(bend[0] / l, bend[1] / l, bend[2] / l);
    }
    const strides = [1, X, XY];
    for (let k = 1; k < N[2] - 1; k++) for (let j = 1; j < N[1] - 1; j++) for (let i = 1; i < N[0] - 1; i++) {
      const n = i + j * X + k * XY;
      for (let axis = 0; axis < 3; axis++) {
        const a = field[n] < 0, b = field[n + strides[axis]] < 0;
        if (a === b) continue;
        const u = strides[(axis + 1) % 3], v = strides[(axis + 2) % 3];
        const quad = [id[n], id[n - u], id[n - u - v], id[n - v]];
        if (a) index.push(quad[0], quad[1], quad[2], quad[0], quad[2], quad[3]);
        else index.push(quad[0], quad[2], quad[1], quad[0], quad[3], quad[2]);
      }
    }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    shape.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    shape.setIndex(index);
    return shape;
  }

  // ---------- Materials ----------

  const object = new THREE.Group();      // position and size on the page
  const body = new THREE.Group();        // rotation
  object.add(body);
  scene.add(object);

  const shared = { cut: { value: 2 }, twist: { value: 0 }, band: { value: -1 }, glow: { value: 0 } };
  // Both the metal and the lattice twist, and both know where the opening is
  const prepare = (material, isMetal) => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, shared);
      const turn = "float a = twist * rawY; float c = cos(a), s = sin(a);";
      shader.vertexShader = "uniform float twist; varying float rawY;\n" + (isMetal
        ? shader.vertexShader
          .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
            rawY = position.y;
            { ${turn}
              vec3 n = objectNormal;
              n.y -= twist * (position.z * n.x - position.x * n.z);
              objectNormal = normalize(vec3(c * n.x + s * n.z, n.y, -s * n.x + c * n.z)); }`)
          .replace("#include <begin_vertex>", `#include <begin_vertex>
            { ${turn} transformed.xz = vec2(c * transformed.x + s * transformed.z, -s * transformed.x + c * transformed.z); }`)
        : shader.vertexShader.replace("#include <project_vertex>", `
            vec4 p = instanceMatrix * vec4(transformed, 1.);
            rawY = p.y;
            { ${turn} p.xz = vec2(c * p.x + s * p.z, -s * p.x + c * p.z); }
            vec4 mvPosition = modelViewMatrix * p;
            gl_Position = projectionMatrix * mvPosition;`));
      shader.fragmentShader = "uniform float cut, band, glow; varying float rawY;\n" + shader.fragmentShader
        .replace("#include <clipping_planes_fragment>", isMetal ? "if (rawY > cut) discard;" : "if (rawY < cut - .05) discard;")
        .replace("#include <emissivemap_fragment>", isMetal ? `
            float edge = smoothstep(.07, 0., cut - rawY);
            float lit = band < 0. ? 0. : smoothstep(.27, .2, abs(rawY - (.75 - band * .5)));
            totalEmissiveRadiance += vec3(.36, .16, 1.) * (edge * 2.2 + lit * glow * .3);` : "");
    };
    return material;
  };

  const metal = prepare(new THREE.MeshPhysicalMaterial({ color: "#dcd9ea", metalness: 1, roughness: 0.13, clearcoat: 0.5, clearcoatRoughness: 0.05, side: THREE.DoubleSide }), true);
  const sculpture = new THREE.Mesh(carve(), metal);
  sculpture.frustumCulled = false;
  body.add(sculpture);

  // ---------- The lattice inside ----------

  const GAP = 0.145, points = [], links = [];
  const key = (i, j, k) => `${i},${j},${k}`, found = new Set();
  const inside = (i, j, k) => solid(i * GAP, j * GAP, k * GAP) < -0.015;
  for (let i = -6; i <= 6; i++) for (let j = -7; j <= 7; j++) for (let k = -6; k <= 6; k++) if (inside(i, j, k)) { points.push([i, j, k]); found.add(key(i, j, k)); }
  for (const [i, j, k] of points) for (const [a, b, c] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [0, 1, 1]]) {
    if (found.has(key(i + a, j + b, k + c))) links.push([[i, j, k], [i + a, j + b, k + c]]);
  }
  const instanced = (shape, material, count) => {
    const mesh = new THREE.InstancedMesh(shape, prepare(material, false), count);
    mesh.frustumCulled = false;
    body.add(mesh);
    return mesh;
  };
  const nodes = instanced(new THREE.SphereGeometry(0.03, 14, 10), new THREE.MeshStandardMaterial({ color: "#8d5cff", metalness: 0.4, roughness: 0.25, emissive: "#5a22ff", emissiveIntensity: 0.9 }), points.length);
  const bars = instanced(new THREE.CylinderGeometry(0.0065, 0.0065, 1, 6, 1, true), new THREE.MeshStandardMaterial({ color: "#f1eeff", metalness: 1, roughness: 0.2 }), links.length);
  const helper = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), vec = (p) => new THREE.Vector3(...p).multiplyScalar(GAP);
  points.forEach((p, i) => { helper.position.copy(vec(p)); helper.updateMatrix(); nodes.setMatrixAt(i, helper.matrix); });
  links.forEach(([p, q], i) => {
    const a = vec(p), way = vec(q).sub(a), length = way.length();
    helper.position.copy(a).addScaledVector(way, 0.5);
    helper.quaternion.setFromUnitVectors(up, way.normalize());
    helper.scale.set(1, length, 1);
    helper.updateMatrix();
    bars.setMatrixAt(i, helper.matrix);
  });

  // ---------- Movement ----------

  // x and y: place on the screen, -0.5 to 0.5. size: height, as a share of the screen's shorter side.
  // turn: 0 shows the R, 1 shows the Z. show: 1 lets it turn from one letter to the other by itself.
  const goal = { x: 0.25, y: 0, size: 0.7, turn: 0.4, tilt: 0.05, lattice: 0, show: 0 };
  const now = { ...goal, size: 0.01 };
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let picked = -1, energy = 0, twist = calm ? 0 : 2.4, viewW = 1, viewH = 1, time = 0;
  let letter = 0, letterNow = 0, lastTurn = 0;              // the letter on show at the top and the end

  window.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    viewH = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
    viewW = viewH * camera.aspect;
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  const timer = new THREE.Clock();
  function frame() {
    const dt = Math.min(timer.getDelta(), 0.05), ease = (rate) => (calm ? 1 : 1 - Math.exp(-dt * rate));
    const before = now.x;
    for (const k in goal) now[k] += (goal[k] - now[k]) * ease(k === "size" ? 3 : 4.5);
    pointer.sx += (pointer.x - pointer.sx) * ease(3.5);
    pointer.sy += (pointer.y - pointer.sy) * ease(3.5);
    energy *= Math.exp(-dt * 2.2);
    time += dt;
    const follow = calm ? 0 : 1;

    // Hold each letter for a few seconds, then turn to the other
    if (!calm && now.show > 0.5 && time - lastTurn > 4.2) { letter = 1 - letter; lastTurn = time; }
    letterNow += (letter - letterNow) * ease(2.6);
    const turn = now.turn * (1 - now.show) + letterNow * now.show;

    object.position.set(now.x * viewW + pointer.sx * 0.08 * follow, -now.y * viewH - pointer.sy * 0.06 * follow + Math.sin(time * 0.8) * 0.03 * follow, 0);
    object.scale.setScalar((now.size * Math.min(viewW, viewH)) / 2);
    const sway = Math.sin(time * 0.5) * 0.07 * follow;
    body.rotation.set(now.tilt + pointer.sy * 0.22 * follow, -turn * Math.PI / 2 + sway + pointer.sx * 0.38 * follow, 0);
    scene.environmentRotation.set(pointer.sy * 0.4 * follow, time * 0.06 * follow + pointer.sx * 0.7 * follow, 0);

    // Travelling, changing letter and fast scrolling all wring the metal
    const speed = Math.abs(now.x - before) / Math.max(dt, 0.001), changing = Math.abs(letter - letterNow) * now.show;
    const wanted = calm ? 0 : Math.min(2.2, speed * 2.6 + smooth(changing * 2) * 0.9 + energy);
    twist += (wanted - twist) * ease(4);
    shared.twist.value = twist;

    shared.cut.value = now.lattice < 0.004 ? 2 : 1.06 - now.lattice * 2.12;
    nodes.visible = bars.visible = now.lattice >= 0.004;
    if (picked >= 0) shared.band.value = picked;
    shared.glow.value += ((picked >= 0 ? 1 : 0) - shared.glow.value) * ease(7);
    renderer.render(scene, camera);
  }
  const play = () => renderer.setAnimationLoop(document.hidden ? null : frame);
  document.addEventListener("visibilitychange", play);
  play();

  return {
    setPose(pose) { Object.assign(goal, pose); },
    turnOver() { letter = 1 - letter; lastTurn = time; },
    highlight(i) { picked = i; },
    kick(power) { energy = Math.min(1.4, energy + power); },
    current: now,
    detail: { points: points.length, links: links.length, corners: sculpture.geometry.attributes.position.count },
  };
}
