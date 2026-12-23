// Paysage 3D : chaque barre est le risque de départ calculé par le modèle
// pour une ancienneté (x) et une facture mensuelle (z) données.
import * as THREE from './three.min.js';
const en = document.documentElement.lang === 'en', still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const PLAIN = { gender: 'Female', SeniorCitizen: 'No', Partner: 'No', Dependents: 'No', PhoneService: 'Yes', MultipleLines: 'No', InternetService: 'Fiber optic', Contract: 'Month-to-month', PaperlessBilling: 'Yes', PaymentMethod: 'Electronic check',
  OnlineSecurity: 'No', OnlineBackup: 'No', DeviceProtection: 'No', TechSupport: 'No', StreamingTV: 'No', StreamingMovies: 'No' };

function landscape(box, o) {
  const canvas = box.querySelector('canvas'), { nx, nz, step, high } = o, N = nx * nz;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { return; }
  box.classList.add('on');
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(o.fov, 1, .1, 200);
  scene.fog = new THREE.Fog(o.bg, o.fog[0], o.fog[1]);
  scene.add(new THREE.HemisphereLight(0xffffff, o.ground, 1.9));
  const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(-14, 20, 12); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  const W = nx * step / 2 + 2, c = sun.shadow.camera; c.left = -W; c.right = W; c.top = W; c.bottom = -W; c.far = 70; scene.add(sun);
  const geo = new THREE.BoxGeometry(step * .93, 1, step * .93); geo.translate(0, .5, 0);
  const bars = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: .55, metalness: .05 }), N);
  bars.castShadow = bars.receiveShadow = true; bars.frustumCulled = false; scene.add(bars);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(nx * step, .5, nz * step), new THREE.MeshStandardMaterial({ color: o.low, roughness: .8 })); slab.position.y = -.16; scene.add(slab);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  const low = new THREE.Color(o.low), mid = new THREE.Color(o.mid), hot = new THREE.Color(o.hot), pin = new THREE.Color(0xffffff);
  const ten = i => Math.round(i / (nx - 1) * 72), bill = j => 120 - j / (nz - 1) * 100;
  const cur = new Float32Array(N), from = new Float32Array(N), to = new Float32Array(N), risk = new Float32Array(N);
  let t0 = 0, busy = false, mark = -1;
  const target = client => {
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, a = ten(i), b = bill(j);
      risk[k] = Churn.risk({ ...client, tenure: a, MonthlyCharges: b, TotalCharges: a ? a * b : null });
      to[k] = .12 + risk[k] * high; from[k] = cur[k];
    }
    mark = o.pin && client.tenure !== undefined ? Math.round((120 - client.MonthlyCharges) / 100 * (nz - 1)) * nx + Math.round(client.tenure / 72 * (nx - 1)) : -1;
    t0 = performance.now(); busy = true;
    for (let k = 0; k < N; k++) { const r = risk[k], h = Churn.threshold; r < h ? col.lerpColors(low, mid, (r / h) ** 3.4) : col.lerpColors(mid, hot, Math.min(1, (r - h) / .34 + .12)); bars.setColorAt(k, k === mark ? pin : col); }
    bars.instanceColor.needsUpdate = true;
  };
  const place = now => {
    const T = (now - t0) / (o.pin ? 500 : 1500); let run = false;
    for (let k = 0; k < N; k++) {
      const i = k % nx, j = k / nx | 0, d = o.pin ? 0 : (i / nx + j / nz) * .35, u = still ? 1 : Math.min(1, Math.max(0, (T - d) / .6)), e = 1 - (1 - u) ** 3;
      if (u < 1) run = true;
      cur[k] = from[k] + (to[k] - from[k]) * e;
      P.set((i - (nx - 1) / 2) * step, 0, (j - (nz - 1) / 2) * step); S.set(1, Math.max(.02, cur[k] + (k === mark ? 1.7 : 0)), 1); bars.setMatrixAt(k, m.compose(P, q, S));
    }
    bars.instanceMatrix.needsUpdate = true; bars.computeBoundingSphere(); renderer.shadowMap.needsUpdate = true; busy = run;
  };
  let mx = 0, my = 0, sx = 0, sy = 0, yaw = o.yaw, drag = null, seen = false, raf = 0, w = 0, hgt = 0;
  const size = () => { const b = canvas.getBoundingClientRect(); if (b.width && (b.width !== w || b.height !== hgt)) { w = b.width; hgt = b.height; renderer.setSize(w, hgt, false); cam.aspect = w / hgt; cam.updateProjectionMatrix(); } };
  const frame = now => {
    raf = 0; size(); if (busy) place(now);
    sx += (mx - sx) * .05; sy += (my - sy) * .05;
    const a = yaw + (still || o.pin ? 0 : Math.sin(now / 9000) * .12) + (o.pin ? 0 : sx * .16), far = o.dist * Math.max(1, (o.fit || 1.5) / cam.aspect);
    cam.position.set(Math.sin(a) * far, o.y + sy * .8, Math.cos(a) * far); cam.lookAt(0, o.look, 0);
    renderer.render(scene, cam);
    if (seen && (!still || busy)) raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (!raf && seen) raf = requestAnimationFrame(frame); };
  new IntersectionObserver(e => { seen = e[0].isIntersecting; wake(); }).observe(box);
  new ResizeObserver(wake).observe(canvas);
  const tip = document.createElement('div'), ray = new THREE.Raycaster(), v = new THREE.Vector2(); tip.className = 'tip'; box.append(tip);
  let last = 0;
  canvas.addEventListener('pointermove', e => {
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    if (drag) { yaw = drag.yaw - (e.clientX - drag.x) * .006; tip.classList.remove('v'); wake(); return; }
    mx = x / b.width * 2 - 1; my = y / b.height * 2 - 1;
    if (e.timeStamp - last < 60 || e.pointerType === 'touch') return; last = e.timeStamp;
    v.set(mx, -my); ray.setFromCamera(v, cam); const hit = ray.intersectObject(bars)[0];
    tip.classList.toggle('v', !!hit);
    if (hit) { const k = hit.instanceId, a = ten(k % nx), d = Math.round(bill(k / nx | 0)); tip.style.left = Math.min(b.width - 110, Math.max(110, x)) + 'px'; tip.style.top = y + 'px';
      tip.textContent = en ? `${a} months, $${d} a month: ${Math.round(risk[k] * 100)}% risk` : `${a} mois, ${d}\u00a0$ par mois : ${Math.round(risk[k] * 100)}\u00a0% de risque`; }
    wake();
  });
  canvas.addEventListener('pointerleave', () => { tip.classList.remove('v'); mx = my = 0; });
  if (o.pin) { canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, yaw }; canvas.setPointerCapture(e.pointerId); }); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { drag = null; }); }
  return { set: c => { target(c); wake(); } };
}
const d3 = document.documentElement.classList.contains('d3'), hero = !d3 && document.getElementById('land-hero'), demo = !d3 && document.getElementById('land-demo');
if (hero) landscape(hero, { nx: 84, nz: 24, step: .62, high: 5, fov: 24, dist: 31, y: 9.5, look: 1.9, yaw: -.2, fit: 1.4, bg: 0xffffff, fog: [33, 50], ground: 0xc9dcd9, low: 0x0f7a74, mid: 0xe9e2cf, hot: 0xd9622b })?.set(PLAIN);
if (demo) {
  const l = landscape(demo, { nx: 37, nz: 21, step: .62, high: 5.4, fov: 30, dist: 28.5, y: 14.5, look: .1, yaw: -.42, fit: 1.95, bg: 0x0a3038, fog: [40, 70], ground: 0x2a5c64, low: 0x138a82, mid: 0xefe6cf, hot: 0xe06a2c, pin: true });
  let wait = 0; const go = () => { clearTimeout(wait); wait = setTimeout(() => l?.set(window.churnClient || PLAIN), 60); };
  addEventListener('churn-change', go); go();
}
