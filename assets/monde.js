// Portfolio 3D : le défilement déplace la caméra au-dessus d'un paysage calculé
// par le modèle d'attrition. Le contenu HTML reste le même que dans la version simple.
import * as THREE from './three.min.js';
const root = document.documentElement, A = new URL('.', import.meta.url).href, $ = s => document.querySelector(s);
const canvas = $('#monde'), touch = matchMedia('(pointer:coarse)').matches;
const C = { bg: 0x0a2a32, teal: 0x138a82, cream: 0xefe6cf, hot: 0xe06a2c, white: 0xf6faf9, dark: 0x061b21 };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); }, out = x => 1 - (1 - clamp(x)) ** 4;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio, touch ? 1.4 : 1.75); renderer.setPixelRatio(ratio);
renderer.shadowMap.enabled = !touch; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, .1, 160);
scene.background = new THREE.Color(C.bg); scene.fog = new THREE.Fog(C.bg, 22, 62);
scene.add(new THREE.HemisphereLight(0xdff3f1, 0x1c5059, 1.7));
const sun = new THREE.DirectionalLight(0xfff3e4, 2.5), aim = new THREE.Object3D(); sun.castShadow = true; sun.target = aim; scene.add(sun, aim);
sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .04; Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, far: 80 });
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .5, metalness: .08, ...o });

/* ---------- Texte 3D ---------- */
const GLYPH = await (await fetch(A + 'lettres.json')).json(), shapeOf = {};
function glyph(ch, depth) {
  const key = ch + depth; if (shapeOf[key]) return shapeOf[key];
  const path = new THREE.ShapePath(), o = GLYPH[ch][1];
  for (let i = 0; i < o.length;) {
    const c = o[i++];
    if (c === 'M') path.moveTo(o[i++], o[i++]); else if (c === 'L') path.lineTo(o[i++], o[i++]);
    else if (c === 'Q') path.quadraticCurveTo(o[i++], o[i++], o[i++], o[i++]); else path.bezierCurveTo(o[i++], o[i++], o[i++], o[i++], o[i++], o[i++]);
  }
  return shapeOf[key] = new THREE.ExtrudeGeometry(path.toShapes(false), { depth, curveSegments: 6, bevelEnabled: true, bevelSize: .008, bevelThickness: .012, bevelSegments: 2 });
}
function word(text, size, color, depth = .2, side = color) {
  const g = new THREE.Group(), m = [mat(color), mat(side)]; let x = 0;
  for (const ch of text) {
    if (ch !== ' ') { const l = new THREE.Mesh(glyph(ch, depth), m); l.position.x = x; l.castShadow = true; const h = new THREE.Group(); h.add(l); g.add(h); h.userData.mid = x; }
    x += ch === ' ' ? .28 : GLYPH[ch][0] * .97;
  }
  g.children.forEach(h => { h.children[0].position.x -= x / 2; }); g.scale.setScalar(size); g.userData.width = x * size; return g;
}

/* ---------- Écrans ---------- */
const loader = new THREE.TextureLoader();
const cover = (t, w, h, ratioBox) => { const r = w / h; if (r > ratioBox) t.repeat.set(ratioBox / r, 1); else { t.repeat.set(1, r / ratioBox); t.offset.y = 1 - r / ratioBox; } };
function texture(file, ratioBox) { const t = loader.load(A + file, x => { cover(x, x.image.width, x.image.height, ratioBox); }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function rounded(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
function panel(w, h, texs, { frame = C.dark, b = .16, stand = true } = {}) {
  const g = new THREE.Group(), body = new THREE.Mesh(new THREE.ExtrudeGeometry(rounded(w + b * 2, h + b * 2, .22), { depth: .22, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 3 }), mat(frame, { roughness: .35, metalness: .3 }));
  body.position.z = -.24; body.castShadow = true; g.add(body);
  const face = [0, 1].map(k => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texs[0], toneMapped: false, transparent: k === 1, opacity: k ? 0 : 1, fog: false })); m.position.z = .032 + k * .004; g.add(m); return m; });
  if (stand) { const p = new THREE.Mesh(new THREE.BoxGeometry(.5, 2.2, .22), mat(C.teal)); p.position.set(0, -h / 2 - 1.1, -.3); p.castShadow = true; g.add(p); }
  let i = 0, t0 = 0;
  g.userData.tick = (t, near) => {
    if (texs.length < 2 || near < .5) { t0 = t; return; }
    const d = t - t0;
    if (d > 3.4) { face[1].material.map = texs[(i + 1) % texs.length]; face[1].material.opacity = smooth((d - 3.4) / .8); }
    if (d > 4.3) { i = (i + 1) % texs.length; face[0].material.map = texs[i]; face[1].material.opacity = 0; t0 = t; }
  };
  return g;
}

/* ---------- Sol : le paysage du modèle ---------- */
const N = touch ? 56 : 84, STEP = 1.05, COUNT = N * N, TW = 72, TZ = 26, risk = new Float32Array(TW * TZ), from = new Float32Array(TW * TZ), goal = new Float32Array(TW * TZ);
const PLAIN = { gender: 'Female', SeniorCitizen: 'No', Partner: 'No', Dependents: 'No', PhoneService: 'Yes', MultipleLines: 'No', InternetService: 'Fiber optic', Contract: 'Month-to-month', PaperlessBilling: 'Yes', PaymentMethod: 'Electronic check', OnlineSecurity: 'No', OnlineBackup: 'No', DeviceProtection: 'No', TechSupport: 'No', StreamingTV: 'No', StreamingMovies: 'No' };
let morph = 1, morphStart = -9;
function compute(client, now) {
  from.set(risk);
  for (let j = 0; j < TZ; j++) for (let i = 0; i < TW; i++) { const bill = 120 - j / (TZ - 1) * 100; goal[j * TW + i] = Churn.risk({ ...client, tenure: i, MonthlyCharges: bill, TotalCharges: i ? i * bill : null }); }
  morphStart = now; morph = 0;
}
compute(PLAIN, 0); risk.set(goal); morph = 1;
const barGeo = new THREE.BoxGeometry(STEP * .95, 1, STEP * .95); barGeo.translate(0, .5, 0);
const bars = new THREE.InstancedMesh(barGeo, mat(0xffffff, { roughness: .6 }), COUNT); bars.frustumCulled = false; bars.receiveShadow = true; bars.castShadow = !touch; scene.add(bars);
bars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
const M = bars.instanceMatrix.array, K = (bars.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 3), 3)).array; bars.instanceColor.setUsage(THREE.DynamicDrawUsage);
for (let k = 0; k < COUNT; k++) { M[k * 16] = M[k * 16 + 10] = M[k * 16 + 15] = 1; }
const teal = new THREE.Color(C.teal), cream = new THREE.Color(C.cream), hot = new THREE.Color(C.hot), tint = new THREE.Color();
const wrap = (v, n) => { v = ((v % (2 * n)) + 2 * n) % (2 * n); return v < n ? v : 2 * n - 1 - v; };
const FLOOR = -4.2;
function ground(t, amp, open) {
  const cx = Math.round(cam.position.x / STEP), cz = Math.round((cam.position.z - 17) / STEP), h = N / 2, th = Churn.threshold;
  if (morph < 1) { morph = clamp((t - morphStart) / .9); const e = smooth(morph); for (let i = 0; i < risk.length; i++) risk[i] = from[i] + (goal[i] - from[i]) * e; }
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
    const gx = cx + i - h, gz = cz + j - h, r = risk[wrap(gz, TZ) * TW + wrap(gx + 30, TW)], x = gx * STEP, z = gz * STEP, d = Math.hypot(x - cam.position.x, z - cam.position.z + 17) / (h * STEP);
    const wave = Math.sin(gx * .35 + t * .9) * Math.cos(gz * .3 - t * .7) * .16, y = Math.max(.05, (.3 + r * 4.2 * amp + wave) * smooth((1 - d) * 3) * smooth(open * 2.2 - d));
    const o = k * 16; M[o + 5] = y; M[o + 12] = x; M[o + 13] = FLOOR; M[o + 14] = z;
    r < th ? tint.lerpColors(teal, cream, (r / th) ** 3.2) : tint.lerpColors(cream, hot, clamp((r - th) / .34 + .12));
    K[k * 3] = tint.r; K[k * 3 + 1] = tint.g; K[k * 3 + 2] = tint.b;
  }
  bars.instanceMatrix.needsUpdate = bars.instanceColor.needsUpdate = true;
}

/* ---------- Particules ---------- */
const PC = touch ? 260 : 700, dust = new Float32Array(PC * 3); for (let i = 0; i < PC; i++) { dust[i * 3] = (Math.random() - .5) * 70; dust[i * 3 + 1] = Math.random() * 20 - 3; dust[i * 3 + 2] = (Math.random() - .5) * 70; }
const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dust, 3));
const motes = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xbfe9e3, size: .07, transparent: true, opacity: .75, depthWrite: false })); scene.add(motes);

/* ---------- Étapes du voyage ---------- */
const stops = [], GAP = 30;
function stop(el, o) { if (!el) return; const i = stops.length, g = new THREE.Group(); g.position.set(i ? (i % 2 ? 8.4 : -8.4) : 0, 0, -i * GAP); scene.add(g); const s = { el, g, i, w: 8, h: 5, y: 0, side: i % 2 ? -1 : 1, amp: .55, near: 0, seen: 0, ...o }; stops.push(s); return s; }

// Accueil
const hero = stop($('.hero'), { w: 18.6, h: 7, y: .2, side: 0, up: .1, amp: .7 });
const n1 = word('Abdelkarim', 2.75, C.white, .22, C.teal), n2 = word('Lazar', 2.75, C.hot, .22, 0x8f3d14), me = panel(4.3, 5.5, [texture('photo.jpg', 4.3 / 5.5)], { frame: C.teal, b: .14, stand: false });
hero.g.add(n1, n2, me);
hero.layout = tall => { hero.g.position.y = tall ? 2.6 : 0; hero.y = tall ? 2.8 : .2; if (tall) { hero.w = 11; hero.h = 13.6; me.position.set(0, 4.1, -.6); me.scale.setScalar(1.18); n1.position.set(0, -1.3, .3); n2.position.set(0, -3.1, .3); n1.scale.setScalar(1.85); n2.scale.setScalar(1.85); }
  else { hero.w = 18.6; hero.h = 7; me.scale.setScalar(1); me.position.set(6.7, .55, -.4); n1.position.set(-9 + n1.userData.width / 2 * 2.15 / 2.75, .75, 0); n2.position.set(-9 + n2.userData.width / 2 * 2.15 / 2.75, -1.3, 0); n1.scale.setScalar(2.15); n2.scale.setScalar(2.15); } };
hero.tick = (t, s) => { [n1, n2].forEach((n, k) => n.children.forEach((h, i) => { const e = out((intro - .5 - k * .35 - i * .06) / 1.1); h.position.y = (1 - e) * -3.2 + Math.sin(t * 1.1 + i * .5 + k) * .012; h.rotation.x = (1 - e) * 1.6; })); const e = out((intro - .9) / 1.4); me.rotation.y = -.3 + (1 - e) * 3.4 + Math.sin(t * .6) * .08; me.visible = e > .01; };

// Projets
const R = 1440 / 756, shots = (...f) => f.map(x => texture(x + '.jpg', R));
const video = document.createElement('video'); Object.assign(video, { src: A + 'sarah.mp4', muted: true, loop: true, playsInline: true, preload: 'none', crossOrigin: 'anonymous' });
const vt = new THREE.VideoTexture(video); vt.colorSpace = THREE.SRGBColorSpace; video.addEventListener('loadedmetadata', () => cover(vt, video.videoWidth, video.videoHeight, R));
const PROJ = [
  () => shots('agrismart-finances', 'agrismart-parcelles', 'agrismart-stocks', 'agrismart-assistant', 'agrismart-calendrier'),
  () => shots('sarah-parle'), () => shots('attrition', 'attrition-csv'), () => shots('gmao-tableau', 'gmao-equipements', 'gmao-pannes', 'gmao-utilisateurs')];
document.querySelectorAll('.pj').forEach((el, k) => {
  const s = stop(el, { w: 9.2, h: 5.6, y: .5 }), link = el.querySelector('a.arrow')?.href; let p = null;
  s.load = () => { p = panel(8.6, 8.6 / R, PROJ[k]()); s.g.add(p); p.position.y = .5; p.traverse(o => { if (o.isMesh) o.userData.link = link; });
    // éclats de données autour de l'écran
    s.bits = Array.from({ length: 9 }, (_, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.42, .42, .42), mat([C.teal, C.cream, C.hot][i % 3])); m.userData.a = i / 9 * Math.PI * 2; m.castShadow = true; s.g.add(m); return m; }); };
  s.tick = (t, q) => { if (!p) return; const e = out(s.seen * 1.15), dir = s.side; p.rotation.y = -dir * .26 + (1 - e) * -dir * 2.4 + Math.sin(t * .5 + k) * .05 + mx * .1; p.rotation.x = Math.sin(t * .4 + k) * .02 - my * .05; p.position.y = .5 - (1 - e) * 7 + Math.sin(t * .8 + k) * .08; p.userData.tick(t, s.near);
    s.bits.forEach((m, i) => { const a = m.userData.a + t * .12, rr = 5.6 + Math.sin(t * .5 + i) * .4; m.position.set(Math.cos(a) * rr, .5 + Math.sin(a) * rr * .62, -1.4 + Math.sin(a * 2) * .9); m.rotation.set(t * .5 + i, t * .4 + i, 0); m.scale.setScalar(e * (.6 + (i % 3) * .3)); });
    if (k === 1) { if (s.near > .4) { if (video.paused) video.play().then(() => { p.children[1].material.map = vt; p.children[1].material.needsUpdate = true; }).catch(() => {}); } else if (!video.paused) video.pause(); } };
});
stop($('.two'), { w: 9, h: 5, y: .3, amp: 1, build(g) {
  this.b = Array.from({ length: 62 }, (_, i) => { const h = .5 + ((i * 37) % 23) / 23 * 2.6, m = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, h, 20), mat(i === 40 ? C.hot : i % 4 ? C.cream : C.teal)); const a = i * 2.4, r = .52 * Math.sqrt(i); m.position.set(Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r); m.userData.h = h; m.castShadow = true; g.add(m); return m; }); },
  tick(t) { this.g.rotation.y = t * .16; this.b.forEach((m, i) => { const e = out(this.seen * 1.6 - i * .009); m.scale.y = Math.max(.01, e); m.position.y = -2 + m.userData.h * e / 2; }); } });
// Démo : vue d'ensemble du paysage
const demo = stop($('#demo'), { w: 24, h: 13, y: -3, high: 13, amp: 1.5, side: 0 });
// Profil : base de données, API, interface
stop($('#profil'), { w: 10, h: 6, y: .2, build(g) {
  const db = new THREE.Group(); for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, .62, 40), mat(i === 1 ? C.cream : C.teal)); m.position.y = (i - 1) * .74; m.castShadow = true; db.add(m); } db.position.x = -3.7;
  const api = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, 0), mat(C.hot, { flatShading: true })); api.castShadow = true;
  const ui = panel(2.7, 1.9, [texture('agrismart-finances.jpg', 2.7 / 1.9)], { b: .1, stand: false }); ui.position.x = 3.7; ui.rotation.y = -.35;
  this.p = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 10), new THREE.MeshBasicMaterial({ color: C.cream })); g.add(m); return m; }); g.add(db, api, ui); Object.assign(this, { db, api, ui }); },
  tick(t) { const e = out(this.seen * 1.3); this.db.rotation.y = t * .5; this.api.rotation.set(t * .4, t * .6, 0); [this.db, this.api, this.ui].forEach((m, i) => { m.scale.setScalar(Math.max(.01, out(this.seen * 1.8 - i * .25))); m.position.y = Math.sin(t * .9 + i) * .12; }); this.p.forEach((m, i) => { const u = (t * .22 + i / 10) % 1; m.position.set(-3.7 + u * 7.4, Math.sin(u * Math.PI * 2) * .7, .9 * Math.sin(u * Math.PI)); m.scale.setScalar(e); }); } });
// Parcours : trois paliers
stop($('#parcours'), { w: 10.5, h: 7, y: .3, build(g) { this.c = ['2023', '2024', '2026'].map((y, i) => { const h = 1.8 + i * 1.4, m = new THREE.Mesh(new THREE.BoxGeometry(2.9, h, 2.4), mat([C.teal, C.cream, C.hot][i])), n = word(y, 1.15, C.white, .25, C.teal); m.castShadow = n.castShadow = true; m.position.x = n.position.x = (i - 1) * 3.25; m.userData.h = h; g.add(m, n); return [m, n]; }); },
  tick(t) { this.g.rotation.y = -.32 + Math.sin(t * .35) * .1; this.c.forEach(([m, n], i) => { const e = out(this.seen * 1.7 - i * .3), h = m.userData.h; m.scale.y = Math.max(.01, e); m.position.y = -2.7 + h * e / 2; n.position.y = -2.55 + h * e + Math.sin(t + i) * .04; n.scale.setScalar(Math.max(.01, 1.15 * e)); }); } });
stop($('#certification'), { w: 9, h: 5, y: .5, build(g) { this.p = panel(8, 4.26, [texture('certification.jpg', 8 / 4.26)], { frame: 0xc9a24b, b: .2 }); this.p.traverse(o => { if (o.isMesh) o.userData.link = $('#certification a.btn').href; }); g.add(this.p); },
  tick(t) { const e = out(this.seen * 1.15); this.p.rotation.y = -this.side * .24 + (1 - e) * 3.4 + mx * .1 + Math.sin(t * .5) * .05; this.p.position.y = .5 - (1 - e) * 6 + Math.sin(t * .8) * .08; } });
// Compétences : mots en orbite
stop($('#competences'), { w: 11, h: 8, y: .5, build(g) { this.l = [['Python', C.hot], ['SQL', C.cream], ['FastAPI', C.white], ['Docker', C.teal], ['MySQL', C.cream], ['ASP.NET', C.hot], ['Git', C.white], ['Power BI', C.cream], ['JWT', C.teal]].map(([w, c], i) => { const m = word(w, .95, c, .22, C.dark); m.userData.a = i / 9 * Math.PI * 2; g.add(m); return m; }); },
  tick(t) { this.l.forEach((m, i) => { const a = m.userData.a + t * .22, e = out(this.seen * 1.7 - i * .07); m.position.set(Math.cos(a) * 3.9, 3.5 - i * .8 + Math.sin(t * .7 + i) * .08, Math.sin(a) * 2.6); m.rotation.y = Math.cos(a) * -.35 + mx * .15; m.scale.setScalar(Math.max(.01, .95 * e)); }); } });
stop($('#contact'), { w: 6.6, h: 6.4, y: .5, amp: 1, build(g) { this.a = word('@', 6, C.hot, .22, 0x8f3d14); this.a.position.y = -1.6; g.add(this.a); }, tick(t) { const e = out(this.seen * 1.2); this.g.rotation.y = Math.sin(t * .5) * .45 + (1 - e) * 4 + mx * .2; this.a.scale.setScalar(Math.max(.01, 6 * e)); } });
stops.forEach(s => { s.build?.(s.g); if (s.side === -1) s.el.querySelector('.t,.c')?.classList.add('droite'); });

/* ---------- Caméra et défilement ---------- */
let W = 1, H = 1, zones = [], mx = 0, my = 0, tx = 0, ty = 0, intro = 0, cur = null;
function measure() {
  W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); hero.layout(W / H < .95); scene.fog.near = W / H < .95 ? 36 : 22;
  zones = stops.map(s => { const b = s.el.getBoundingClientRect(), top = b.top + scrollY, pad = Math.min(H * .32, b.height * .3); return [s.i ? top + pad : -1e6, s.i === stops.length - 1 ? 1e9 : top + b.height - pad]; });
}
function view(s) {
  const tall = W / H < .95, t = Math.tan(cam.fov * Math.PI / 360), fw = s.side === 0 ? .92 : tall ? .9 : .5, fh = s.side === 0 && s.i === 0 ? (tall ? .62 : .66) : tall ? .4 : .72, d = Math.max(s.w / (2 * t * cam.aspect * fw), s.h / (2 * t * fh)), g = s.g.position;
  return { p: [g.x, s.high ?? s.y + 1.1, g.z + (s.high ? 24 : d)], l: [g.x, s.y, g.z], o: [s.side === 0 || tall ? 0 : -s.side * .225, s.i === 0 ? (tall ? .145 : .1) : tall && s.side ? .235 : 0], a: s.amp };
}
function where(y) {
  for (let i = 0; i < zones.length; i++) { if (y <= zones[i][1]) { if (y >= zones[i][0] || !i) return [i, i, 0]; return [i - 1, i, (y - zones[i - 1][1]) / Math.max(1, zones[i][0] - zones[i - 1][1])]; } }
  return [zones.length - 1, zones.length - 1, 0];
}
const mix = (a, b, e) => a.map((v, i) => v + (b[i] - v) * e);
const clock = new THREE.Clock(); let frames = 0, slow = 0;
let t = 0;
function step(dt, draw = true) {
  t += dt; intro += dt;
  const [i, j, u] = where(scrollY + H * .5), e = smooth(u), a = view(stops[i]), b = i === j ? a : view(stops[j]);
  const v = { p: mix(a.p, b.p, e), l: mix(a.l, b.l, e), o: mix(a.o, b.o, e), a: a.a + (b.a - a.a) * e }; v.p[1] += Math.sin(Math.PI * u) * (i === 0 || j === 6 ? 5 : 3.4); v.l[1] += Math.sin(Math.PI * u) * .6;
  if (!cur) { cur = v; cur.p = [v.p[0], v.p[1] + 9, v.p[2] + 16]; }
  const k = 1 - Math.exp(-dt * (intro < 3 ? 1.9 : 5)); for (const n of ['p', 'l', 'o']) cur[n] = mix(cur[n], v[n], k); cur.a += (v.a - cur.a) * k;
  mx += (tx - mx) * k * .6; my += (ty - my) * k * .6;
  cam.position.set(cur.p[0] + mx * .9 + Math.sin(t * .3) * .12, cur.p[1] - my * .5, cur.p[2]); cam.lookAt(cur.l[0], cur.l[1], cur.l[2]); cam.setViewOffset(W, H, cur.o[0] * W, cur.o[1] * H, W, H);
  sun.position.set(cur.l[0] - 11, 18, cur.l[2] + 13); aim.position.set(cur.l[0], 0, cur.l[2] - 2);
  for (const s of stops) {
    const near = s.i === i ? 1 - e : s.i === j ? e : 0, d = Math.abs(cam.position.z - s.g.position.z); s.near = near; s.g.visible = d < 66;
    if (near > .12) s.seen = Math.min(1, s.seen + dt / 1.5); else if (near === 0 && d > 50) s.seen = 0;
    if (s.load && Math.abs(s.i - i) < 3) { s.load(); s.load = null; }
    if (s.g.visible) s.tick?.(t, s.near);
    s.el.classList.toggle('ici', near > .55);
  }
  ground(t, cur.a, clamp(intro / 2.4)); motes.position.set(cam.position.x, Math.sin(t * .2) * .6, cam.position.z - 16); motes.rotation.y = t * .015;
  if (!draw) return;
  renderer.render(scene, cam);
  // allège l'image si l'appareil peine
  if (intro > 4 && frames++ < 400) { slow += dt > .034 ? 1 : 0; if (frames % 60 === 0) { if (slow > 30 && ratio > .8) { ratio = Math.max(.8, ratio * .8); renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); if (ratio < 1.1) renderer.shadowMap.enabled = false; } slow = 0; } }
}
const frame = () => step(Math.min(.1, clock.getDelta()));
addEventListener('resize', measure); addEventListener('load', measure); new ResizeObserver(measure).observe(document.body);
if (!touch) addEventListener('pointermove', e => { tx = e.clientX / W * 2 - 1; ty = e.clientY / H * 2 - 1; });
addEventListener('churn-change', () => compute(window.churnClient || PLAIN, t));
const ray = new THREE.Raycaster(), pt = new THREE.Vector2(), pick = e => { pt.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(pt, cam); return ray.intersectObjects(stops.filter(s => s.near > .5).map(s => s.g), true)[0]?.object.userData.link; };
canvas.addEventListener('pointermove', e => { canvas.style.cursor = pick(e) ? 'pointer' : ''; });
canvas.addEventListener('click', e => { const l = pick(e); if (l) location.href = l; });
canvas.addEventListener('webglcontextlost', () => window.sans3d?.());
root.classList.add('pret'); measure(); renderer.setAnimationLoop(frame);
document.addEventListener('visibilitychange', () => renderer.setAnimationLoop(document.hidden ? null : frame));
window.__monde = { stops, step, stop: () => renderer.setAnimationLoop(null), info: renderer.info };
