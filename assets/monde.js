// Portfolio 3D : une pièce modélisée et éclairée dans Blender (lumière précalculée, jour et nuit).
// Le défilement déplace la caméra d'un objet à l'autre ; le texte reste du HTML.
import * as THREE from './three.min.js';
const root = document.documentElement, A = new URL('.', import.meta.url).href, V = new URL(import.meta.url).search, $ = s => document.querySelector(s), en = root.lang === 'en';
const canvas = $('#monde'), touch = matchMedia('(pointer:coarse)').matches, small = Math.min(screen.width, screen.height) < 800;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); }, out = x => 1 - (1 - clamp(x)) ** 4;
const spring = x => { x = clamp(x); return x === 0 ? 0 : x === 1 ? 1 : 1 - Math.pow(2, -9 * x) * Math.cos(x * 9.5); };
// Blender (x droite, y fond, z haut) vers three.js
const P = (x, y, z) => new THREE.Vector3(x, z, -y);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio, touch ? 1.75 : 2); renderer.setPixelRatio(ratio);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 60);
const loader = new THREE.TextureLoader(), load = f => new Promise((ok, no) => loader.load(A + f, ok, undefined, no));
const bar = document.createElement('div'); bar.id = 'charge'; bar.innerHTML = '<i></i>'; document.body.append(bar);
let done = 0; const track = p => p.then(r => { bar.firstChild.style.transform = `scaleX(${++done / 4})`; return r; });
const size = small ? '2k' : '4k';
const [meta, bin, day, night] = await Promise.all([track(fetch(A + 'piece.json' + V).then(r => r.json())), track(fetch(A + 'piece.bin' + V).then(r => r.arrayBuffer())), track(load(`jour-${size}.webp${V}`)), track(load(`nuit-${size}.webp${V}`)), document.fonts.load('800 40px Schibsted')]);
for (const t of [day, night]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); }
const uNight = { value: 0 };
const mix2 = (a, b) => new THREE.ShaderMaterial({ uniforms: { a: { value: a }, b: { value: b }, k: uNight }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D a,b;uniform float k;varying vec2 u;void main(){gl_FragColor=vec4(mix(texture2D(a,u).rgb,texture2D(b,u).rgb,k),1.);\n#include <colorspace_fragment>\n}' });
const baked = mix2(day, night), ink = mix2(day, night); // les lettres claires deviennent bleu nuit en plein jour, pour rester lisibles
ink.fragmentShader = ink.fragmentShader.replace('gl_FragColor=vec4(mix(texture2D(a,u).rgb,', 'gl_FragColor=vec4(mix(texture2D(a,u).rgb*vec3(.05,.075,.26),');

/* ---------- Pièce ---------- */
const nv = meta.nv, pos = new Int16Array(bin, 0, nv * 3), uvs = new Uint16Array(bin, nv * 6, nv * 2), off = nv * 10 + (4 - nv * 10 % 4) % 4, room = new THREE.Group(); scene.add(room);
const obj = {}, objects = [];
for (const [name, [v0, vn, i0, inn, c]] of Object.entries(meta.groups)) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(vn * 3); for (let i = 0; i < p.length; i++) p[i] = pos[v0 * 3 + i] / 6000;
  const piv = meta.piv[name] ? P(...meta.piv[name]) : name === 'chair' ? P(1.2, .98, 0) : name === 'pend' ? P(.1, -.65, 3.85) : name === 'ball' ? P(-1.62, -1.15, .16) : name[0] === 'L' ? new THREE.Vector3(c[0], c[1], c[2]) : new THREE.Vector3(...c);
  for (let i = 0; i < p.length; i += 3) { p[i] -= piv.x; p[i + 1] -= piv.y; p[i + 2] -= piv.z; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvs.slice(v0 * 2, (v0 + vn) * 2), 2, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(bin, off + i0 * 4, inn).slice(), 1));
  const h = new THREE.Group(), m = new THREE.Mesh(g, /^L0\d$/.test(name) ? ink : baked); h.position.copy(piv); h.add(m); h.userData = { name, home: piv.clone(), pop: 0, hover: 0 }; m.userData.g = name; room.add(h); obj[name] = h; objects.push(h);
}
// éléments posés sur un meuble : ils suivent son apparition
const nest = (a, b) => { const p = obj[b].position; obj[a].position.sub(p); obj[a].userData.home.copy(obj[a].position); obj[b].add(obj[a]); };
nest('arm4', 'arm3'); nest('arm3', 'arm2'); nest('arm2', 'arm1'); nest('arm1', 'bench');
const attach = (o, name, p) => { o.position.copy(p).sub(obj[name].getWorldPosition(new THREE.Vector3())); obj[name].add(o); return o; };
room.updateMatrixWorld(true);

const hemi = new THREE.HemisphereLight(0xffffff, 0xb9a58c, 2.2), sun = new THREE.DirectionalLight(0xfff1dc, 2); sun.position.set(4, 7, 6); scene.add(hemi, sun);
const lit = c => new THREE.MeshLambertMaterial({ color: c });

/* ---------- Écrans et images ---------- */
const cover = (t, r, box) => { if (r > box) t.repeat.set(box / r, 1); else { t.repeat.set(1, r / box); t.offset.y = 1 - r / box; } };
const picture = (f, box) => { const t = loader.load(A + f, x => cover(x, x.image.width / x.image.height, box)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const flat = (map, o = {}) => new THREE.MeshBasicMaterial({ map, ...o });
function show(name, files, parent, rotY = 0, tilt = 0, real = 0) {
  let [c, w, h] = meta.screens[name]; if (real) h = Math.min(h, w / real); const g = new THREE.Group(), texs = files.map(f => picture(f, w / h));
  const face = [0, 1].map(k => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), flat(texs[0], { transparent: !!k, opacity: k ? 0 : 1 })); m.position.z = .003 + k * .0015; m.userData.g = parent; screens.push(m.material); g.add(m); return m; });
  g.rotation.order = 'YXZ'; g.rotation.set(tilt, rotY, 0); attach(g, parent, P(...c)); let i = 0, t0 = 0;
  g.userData = { face, tick(t, near) { if (texs.length < 2) return; const d = t - t0; if (near < .5) { if (d > 4.3) t0 = t - 1; if (d < 3.4) return; } if (d > 3.4) { face[1].material.map = texs[(i + 1) % texs.length]; face[1].material.opacity = smooth((d - 3.4) / .8); } if (d > 4.3) { i = (i + 1) % texs.length; face[0].material.map = texs[i]; face[1].material.opacity = 0; t0 = t; } } };
  return g;
}
const D = Math.PI / 180, screens = [];
const sAgri = show('agri', ['agrismart-finances.jpg', 'agrismart-parcelles.jpg', 'agrismart-stocks.jpg', 'agrismart-assistant.jpg', 'agrismart-calendrier.jpg'], 'desk');
const sSarah = show('sarah', ['sarah-parle.jpg'], 'tv', 90 * D), sGmao = show('gmao', ['gmao-tableau.jpg', 'gmao-equipements.jpg', 'gmao-pannes.jpg', 'gmao-utilisateurs.jpg'], 'bench');
const sChurn = show('churn', ['attrition.jpg', 'attrition-csv.jpg'], 'laptop', -12 * D, -14 * D), sCert = show('cert', ['certification.jpg'], 'cert', 90 * D, 0, 1200 / 638), sPhoto = show('photo', ['photo.jpg'], 'photo');
const video = document.createElement('video'); Object.assign(video, { src: A + 'sarah.mp4', muted: true, loop: true, playsInline: true, preload: 'none' });
const vt = new THREE.VideoTexture(video); vt.colorSpace = THREE.SRGBColorSpace; video.addEventListener('loadedmetadata', () => cover(vt, video.videoWidth / video.videoHeight, 1.64 / .861));
{ const [pd, pn] = ['d', 'n'].map(k => { const t = loader.load(A + `paris-${k}.webp`); t.colorSpace = THREE.SRGBColorSpace; return t; }), m = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.97), mix2(pd, pn)); attach(m, 'shell', P(-1.2, 2.98, 1.78)); }
// ombre douce sous la maquette
{ const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 40, 128, 128, 128); g.addColorStop(0, '#0b1030aa'); g.addColorStop(1, '#0b103000'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); const m = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 7.6), flat(new THREE.CanvasTexture(c), { transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; attach(m, 'shell', P(0, 0, -.45)); }
function label(text, w, h, col, parent, p, rotY = 0, align = 'left') {
  const c = document.createElement('canvas'), s = 256 / h * .5; c.width = w * s * 2; c.height = h * s * 2; const x = c.getContext('2d'); x.font = `800 ${c.height * .74}px Schibsted`; x.fillStyle = col; x.textBaseline = 'middle'; x.textAlign = align; x.fillText(text, align === 'left' ? 4 : c.width / 2, c.height * .53, c.width - 8);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), flat(t, { transparent: true })); m.rotation.y = rotY; m.userData.g = parent; return attach(m, parent, p);
}
const SK = ['Git', 'Docker', 'ASP.NET', 'MySQL', 'FastAPI', 'SQL', 'Python'];
SK.forEach((s, i) => label(s, .36, .1, i % 2 ? '#ffffff' : '#ffd257', 'rack', P(-2.78 - .12, 1.675, .27 + i * .28)));
label('Maison Delorme', .62, .066, '#fff4dc', 'bakery', P(-2.83 + .178, -1.55, 1.13), 90 * D, 'center');
const leds = new THREE.InstancedMesh(new THREE.CircleGeometry(.011, 10), new THREE.MeshBasicMaterial(), 35); { const m = new THREE.Matrix4(); for (let i = 0; i < 7; i++) for (let k = 0; k < 5; k++) { leds.setMatrixAt(i * 5 + k, m.makeTranslation(-.13 + k * .045 + .14, .27 + i * .28 - 1.08 + .07, 0)); leds.setColorAt(i * 5 + k, new THREE.Color(1, 1, 1)); } } attach(leds, 'rack', P(-2.78, 1.674, 1.08));

/* ---------- Le modèle d'attrition, posé sur la table ---------- */
const NX = 36, NZ = 16, risk = new Float32Array(NX * NZ), from = new Float32Array(NX * NZ), goal = new Float32Array(NX * NZ);
const PLAIN = { gender: 'Female', SeniorCitizen: 'No', Partner: 'No', Dependents: 'No', PhoneService: 'Yes', MultipleLines: 'No', InternetService: 'Fiber optic', Contract: 'Month-to-month', PaperlessBilling: 'Yes', PaymentMethod: 'Electronic check', OnlineSecurity: 'No', OnlineBackup: 'No', DeviceProtection: 'No', TechSupport: 'No', StreamingTV: 'No', StreamingMovies: 'No', tenure: 2, MonthlyCharges: 85 };
let morph = 1, morphStart = 0, client = PLAIN; const cw = 1.48 / NX, cd = .8 / NZ, bg = new THREE.BoxGeometry(cw * .88, 1, cd * .88); bg.translate(0, .5, 0);
const bars = attach(new THREE.InstancedMesh(bg, new THREE.MeshLambertMaterial(), NX * NZ), 'table', P(.1, -.75, .463)); bars.frustumCulled = false;
const low = new THREE.Color('#4f74e8'), mid = new THREE.Color('#ffe9b8'), high = new THREE.Color('#f0452c'), tint = new THREE.Color(), mm = new THREE.Matrix4();
const pin = attach(new THREE.Mesh(new THREE.ConeGeometry(.035, .1, 24), lit('#ffffff')), 'table', P(.1, -.75, 1)); pin.rotation.x = Math.PI;
const bx = i => (i - (NX - 1) / 2) * cw, bz = j => (j - (NZ - 1) / 2) * cd; let pinX = 0, pinZ = 0, pinY = .3;
function compute(c, now) { client = { ...PLAIN, ...c }; from.set(risk); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const ten = i * 72 / (NX - 1), bill = 120 - j / (NZ - 1) * 100; goal[j * NX + i] = Churn.risk({ ...client, tenure: ten, MonthlyCharges: bill, TotalCharges: ten ? ten * bill : null }); } morphStart = now; morph = 0; }
compute(PLAIN, 0);
function drawBars(t, grow) {
  if (morph < 1) { morph = clamp((t - morphStart) / .9); const e = smooth(morph); for (let i = 0; i < risk.length; i++) risk[i] = from[i] + (goal[i] - from[i]) * e; }
  const th = Churn.threshold; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, r = risk[k], w = Math.sin(i * .4 + t * 1.6 + j * .3) * .006; mm.makeScale(1, Math.max(.004, (.02 + r * .5 + w) * out(grow * 1.8 - (i + j) / (NX + NZ) * .8)), 1).setPosition(bx(i), 0, bz(j)); bars.setMatrixAt(k, mm); r < th ? tint.lerpColors(low, mid, (r / th) ** 2) : tint.lerpColors(mid, high, clamp((r - th) / .3 + .15)); bars.setColorAt(k, tint); }
  bars.instanceMatrix.needsUpdate = true; bars.instanceColor.needsUpdate = true;
  const ci = clamp(client.tenure / 72 * (NX - 1), 0, NX - 1), cj = clamp((120 - client.MonthlyCharges) / 100 * (NZ - 1), 0, NZ - 1), top = .02 + risk[Math.round(cj) * NX + Math.round(ci)] * .5; pinX += (bx(ci) - pinX) * .12; pinZ += (bz(cj) - pinZ) * .12; pinY += (top - pinY) * .12;
  pin.position.set(pinX, bars.position.y + pinY + .1 + Math.abs(Math.sin(t * 2.6)) * .07, pinZ + bars.position.z); pin.scale.setScalar(Math.max(.01, out(grow)));
}

/* ---------- Petits objets animés ---------- */
const GLYPH = await (await fetch(A + 'lettres.json')).json();
function word(text, sz, color, depth = .2) {
  const g = new THREE.Group(), m = lit(color); let x = 0; for (const ch of text) { const path = new THREE.ShapePath(), o = GLYPH[ch][1]; for (let i = 0; i < o.length;) { const c = o[i++]; c === 'M' ? path.moveTo(o[i++], o[i++]) : c === 'L' ? path.lineTo(o[i++], o[i++]) : path.quadraticCurveTo(o[i++], o[i++], o[i++], o[i++]); } const l = new THREE.Mesh(new THREE.ExtrudeGeometry(path.toShapes(false), { depth, curveSegments: 5, bevelSize: .012, bevelThickness: .015, bevelSegments: 2 }), m); l.position.x = x; g.add(l); x += GLYPH[ch][0]; }
  g.children.forEach(l => { l.position.x -= x / 2; }); g.scale.setScalar(sz); return g;
}
const years = [['2023', .62], ['2024', .8], ['2026', 1.12]].map(([y, z], i) => { const w = word(y, .17, ['#e8503a', '#ffffff', '#ffbf2e'][i]); return attach(w, 'steps', P(1.85 + i * .5, -1.25, z)); });
const hands = [[.105, .012], [.15, .008]].map(([l, w], k) => { const g = new THREE.BoxGeometry(w, l, .006); g.translate(0, l / 2 - .01, 0); return attach(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: k ? '#e8503a' : '#22242c' })), 'photo', P(2.68, 2.335 - k * .006, 2.5)); });
const env = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 176; const x = c.getContext('2d'); x.fillStyle = '#fffdf6'; x.fillRect(0, 0, 256, 176); x.strokeStyle = '#c9c3b4'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 0); x.lineTo(128, 96); x.lineTo(256, 0); x.stroke(); x.fillStyle = '#e8503a'; x.beginPath(); x.arc(128, 92, 20, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return attach(new THREE.Mesh(new THREE.BoxGeometry(.26, .18, .012), flat(t)), 'mail', P(2.78, .0, 1.5)); })();
const puff = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#ffffffff'); g.addColorStop(1, '#ffffff00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const steam = Array.from({ length: 5 }, () => attach(new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false })), 'desk', P(-.12, 1.72, .93)));
const halo = (n, p, s) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: '#ffc36e', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.scale.setScalar(s); return attach(m, n, p); };
const halos = [halo('lamp', P(-2.2, 1.35, 1.66), 1.7), halo('desk', P(-.2, 1.9, 1.35), .7), halo('pend', P(.1, -.65, 2.38), 1.3), halo('bakery', P(-2.6, -1.55, .98), 1.1)];
const DN = touch ? 60 : 130, dp = new Float32Array(DN * 3); for (let i = 0; i < DN; i++) { dp[i * 3] = Math.random() * 6 - 3; dp[i * 3 + 1] = Math.random() * 3; dp[i * 3 + 2] = Math.random() * 4.6 - 2.3; }
const dgeo = new THREE.BufferGeometry(); dgeo.setAttribute('position', new THREE.BufferAttribute(dp, 3)); const motes = new THREE.Points(dgeo, new THREE.PointsMaterial({ map: puff, size: .035, transparent: true, opacity: .6, depthWrite: false })); scene.add(motes);

/* ---------- Étapes ---------- */
const stops = [];
// t : point visé, d : direction de la caméra, w/h : cadre à montrer, side : place du texte (1 = à droite)
const stop = (el, o) => { if (el) stops.push({ el, i: stops.length, near: 0, seen: 0, side: 1, ...o, t: P(...o.t), d: P(...o.d).normalize() }); };
const pj = document.querySelectorAll('.pj');
stop($('.hero'), { t: [-.05, .2, 1.55], d: [.50, -1, .37], w: 8.1, h: 5.1, side: 0 });
stop(pj[0], { t: [.42, 2.05, 1.27], d: [.16, -1, .1], w: 1.55, h: 1.15, on: 'desk', name: 'AgriSmart' });
stop(pj[1], { t: [-3.15, .22, 1.4], d: [1, -.12, .06], w: 2.1, h: 1.5, side: -1, on: 'tv,tvcab,eiffel', name: en ? 'Sarah, Paris guide' : 'Sarah, guide de Paris', tick(t) { if (this.near > .4) { if (video.paused) video.play().then(() => { sSarah.userData.face[0].material.map = vt; }).catch(() => {}); } else if (!video.paused) video.pause(); } });
stop(pj[2], { t: [1.62, 1.85, .97], d: [-.1, -1, .34], w: .92, h: .74, on: 'laptop', name: en ? 'Customer churn' : 'Attrition client' });
stop(pj[3], { t: [2.66, 2.1, 1.42], d: [-.34, -1, .12], w: 1.25, h: 1.62, side: -1, on: 'bench,arm1,arm2,arm3,arm4', name: 'GMAO' });
stop($('.two'), { t: [-2.8, -1.55, 1.05], d: [1, -.22, .3], w: 1.15, h: .95, on: 'bakery,console', name: 'Maison Delorme' });
stop($('#demo'), { t: [.1, -.75, .55], d: [.28, -1, .72], w: 2.3, h: 1.5, side: 0, on: 'table,rug', name: en ? 'Live model' : 'Modèle en direct' });
stop($('#profil'), { t: [1.5, 2.3, 2.02], d: [-.12, -1, -.02], w: 1.5, h: 1.25, on: 'photo,shelf', name: en ? 'About me' : 'Profil' });
stop($('#parcours'), { t: [2.35, -1.25, .68], d: [-.22, -1, .24], w: 1.75, h: 1.25, side: -1, on: 'steps,cap', name: en ? 'Education' : 'Parcours' });
stop($('#certification'), { t: [-3.15, -1.5, 2.12], d: [1, -.1, .02], w: 1.4, h: 1.0, on: 'cert', name: 'Certification' });
stop($('#competences'), { t: [-2.78, 1.68, 1.12], d: [.22, -1, .08], w: 1.0, h: 2.15, side: -1, on: 'rack', name: en ? 'Skills' : 'Compétences' });
stop($('#contact'), { t: [2.78, .2, 1.17], d: [-.22, -1, .16], w: .95, h: .95, on: 'mail', name: 'Contact' });
stops.forEach(s => { if (s.side === 1) s.el.querySelector('.t,.c')?.classList.add('droite'); });
const where3d = {}; stops.forEach(s => s.on?.split(',').forEach(n => { where3d[n] = s; }));
const tip = document.createElement('div'); tip.id = 'bulle'; document.body.append(tip);

/* ---------- Jour / nuit ---------- */
let dark = false; try { dark = localStorage.getItem('nuit') === '1'; } catch {}
const btn = document.createElement('button'); btn.id = 'jour'; btn.type = 'button'; $('#version')?.before(btn);
const theme = () => { root.classList.toggle('nuit', dark); btn.textContent = dark ? (en ? 'Switch to day' : 'Passer au jour') : (en ? 'Switch to night' : 'Passer à la nuit'); }; theme(); uNight.value = dark ? 1 : 0;
btn.onclick = () => { dark = !dark; theme(); try { localStorage.setItem('nuit', dark ? '1' : '0'); } catch {} };

/* ---------- Caméra ---------- */
let W = 1, H = 1, zones = [], mx = 0, my = 0, tx = 0, ty = 0, intro = 0, cur = null, hover = null;
function measure() { W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); cam.aspect = W / H; zones = stops.map(s => { const b = s.el.getBoundingClientRect(), top = b.top + scrollY, pad = Math.min(H * .32, b.height * .3); return [s.i ? top + pad : -1e6, s.i === stops.length - 1 ? 1e9 : top + b.height - pad]; }); }
function view(s) {
  const tall = W / H < .95, k = Math.tan(cam.fov * Math.PI / 360), hero = !s.i, fw = s.side === 0 ? (hero && !tall ? .7 : .96) : tall ? .94 : .56, fh = hero ? (tall ? .5 : .86) : s.side === 0 ? (tall ? .4 : .5) : tall ? .4 : .8;
  const d = Math.max(s.w * (hero && tall ? 1.02 : 1) / (2 * k * cam.aspect * fw), s.h / (2 * k * fh));
  return { p: s.t.clone().addScaledVector(s.d, d), l: s.t.clone(), o: hero ? (tall ? [0, .2] : [-.125, .0]) : s.side === 0 ? [0, tall ? .27 : .22] : tall ? [0, .24] : [s.side * .19, 0], r: d };
}
function where(y) { for (let i = 0; i < zones.length; i++) if (y <= zones[i][1]) { if (y >= zones[i][0] || !i) return [i, i, 0]; return [i - 1, i, (y - zones[i - 1][1]) / Math.max(1, zones[i][0] - zones[i - 1][1])]; } return [zones.length - 1, zones.length - 1, 0]; }
const order = objects.filter(o => !['shell'].includes(o.userData.name) && !/^arm/.test(o.userData.name)).sort((a, b) => a.userData.home.x - a.userData.home.z * .3 - (b.userData.home.x - b.userData.home.z * .3));
let li = 0; order.forEach((o, i) => { const n = o.userData.name; o.userData.at = n === 'letters_rail' ? 1.5 : n[0] === 'L' ? 1.7 + li++ * .07 : .55 + i * .03; });
const clock = new THREE.Clock(); let t = 0, frames = 0, slow = 0;
function step(dt, draw = true) {
  t += dt; intro += dt; const [i, j, u] = where(scrollY + H * .5), e = smooth(u), a = view(stops[i]), b = i === j ? a : view(stops[j]);
  const v = { p: a.p.clone().lerp(b.p, e), l: a.l.clone().lerp(b.l, e), o: [a.o[0] + (b.o[0] - a.o[0]) * e, a.o[1] + (b.o[1] - a.o[1]) * e], r: a.r + (b.r - a.r) * e };
  if (i && i !== j) { const m = Math.sin(Math.PI * u), far = a.l.distanceTo(b.l); v.p.x += m * far * .1; v.p.y += m * far * .16; v.p.z += m * far * .42; } // recul entre deux objets
  if (!cur) { cur = { p: v.p.clone().add(new THREE.Vector3(-9, 5, 5)), l: v.l.clone(), o: [...v.o], r: v.r }; }
  const k = 1 - Math.exp(-dt * (intro < 3 ? 2 : 4.5)); cur.p.lerp(v.p, k); cur.l.lerp(v.l, k); cur.r += (v.r - cur.r) * k; for (const q of [0, 1]) cur.o[q] += (v.o[q] - cur.o[q]) * k;
  mx += (tx - mx) * k * .6; my += (ty - my) * k * .6;
  const swing = cur.r * .1, right = new THREE.Vector3().subVectors(cur.p, cur.l).cross(cam.up).normalize(); // parallaxe à la souris et léger balancement
  cam.position.copy(cur.p).addScaledVector(right, -(mx + Math.sin(t * .35) * .35) * swing); cam.position.y += (-my * .6 + Math.sin(t * .28) * .15) * swing; cam.lookAt(cur.l);
  cam.setViewOffset(W, H, cur.o[0] * W, cur.o[1] * H, W, H);
  uNight.value += ((dark ? 1 : 0) - uNight.value) * (1 - Math.exp(-dt * 3.2)); const n = uNight.value;
  hemi.intensity = 2.3 - n * 1.1; sun.intensity = 2 - n * .9; sun.color.setHex(n > .5 ? 0xffc98a : 0xfff1dc); halos.forEach((h, q) => { h.material.opacity = n * (.42 + Math.sin(t * 2 + q) * .02); h.visible = n > .02; });
  obj.shell.scale.setScalar(Math.max(.001, out(intro / 1.1)));
  for (const o of order) {
    const d = o.userData, L = d.name[0] === 'L', q = (intro - d.at) / (L ? .9 : 1), s = spring(q), hv = d.hover += ((hover && where3d[d.name] === hover ? 1 : 0) - d.hover) * k;
    o.scale.setScalar(Math.max(.001, s) * (1 + hv * .05)); o.position.copy(d.home); if (d.name !== 'letters_rail') o.position.y += hv * .04;
    if (L && d.name !== 'letters_rail') { o.position.y += (1 - out(q)) * 1.6 + Math.max(0, Math.sin(t * .9 - o.userData.home.x * .55) - .93) * 1.2; o.rotation.y = (1 - out(q)) * -5; }
  }
  for (const s of stops) { s.near = s.i === i ? 1 - e : s.i === j ? e : 0; if (s.near > .3) s.seen = Math.min(1, s.seen + dt / 1.4); else if (!s.near) s.seen = 0; s.tick?.(t); s.el.classList.toggle('ici', s.near > .55); }
  const near = q => stops.find(s => s.on?.includes(q)).near, seen = q => stops.find(s => s.on?.includes(q)).seen;
  sAgri.userData.tick(t, near('desk')); sGmao.userData.tick(t, near('bench')); sChurn.userData.tick(t, near('laptop'));
  // robot, chaise, ballon, suspension, toque, courrier, plantes
  obj.arm1.rotation.y = Math.sin(t * .7) * .75; obj.arm2.rotation.z = Math.sin(t * .9 + 1) * .22 + .06; obj.arm3.rotation.z = Math.sin(t * 1.1) * .24; obj.arm4.rotation.z = -obj.arm2.rotation.z - obj.arm3.rotation.z;
  obj.chair.rotation.y = Math.sin(t * .4) * .35; obj.pend.rotation.z = Math.sin(t * .8) * .018;
  const hop = Math.abs(Math.sin(t * 2.1)) * (.5 + .5 * Math.sin(t * .35)) * .1; obj.ball.position.y += hop; obj.ball.rotation.y = t * .5;
  const c = seen('cap'), toss = Math.sin(clamp(c * 1.3) * Math.PI); obj.cap.position.y += toss * .55; obj.cap.rotation.y = out(c) * Math.PI * 2; obj.cap.rotation.z = toss * .5;
  years.forEach((w, q) => { w.rotation.y = Math.sin(t * .8 + q) * .28; const s = near('steps') > .05 || i === 0 ? 1 : .001; w.scale.setScalar(.17 * Math.max(.01, i === 0 && j === 0 ? 1 : out(c * 1.6 - q * .25) || .01)); w.position.y += Math.sin(t * 1.3 + q) * .0004; });
  const m = (t * .3) % 1, f = smooth(m / .7), ey = obj.mail.userData.home; env.position.set(Math.sin(m * 6) * .12 * (1 - f), P(0, 0, 1.75 - f * .58).y - ey.y, .75 - f * .55 + ey.z * 0); env.rotation.set(-1.45 * f, Math.sin(m * 5) * .5 * (1 - f), Math.sin(m * 7) * .25 * (1 - f)); env.scale.setScalar(m > .74 ? .001 : Math.min(1, m * 8) * (1 - clamp((m - .62) / .12) * .5)); env.visible = near('mail') > .02;
  obj.bigplant.rotation.z = Math.sin(t * .9) * .02; obj.plants.rotation.x = Math.sin(t) * .004;
  const now = new Date(), mn = now.getMinutes() + now.getSeconds() / 60; hands[0].rotation.z = -((now.getHours() % 12) + mn / 60) * Math.PI / 6; hands[1].rotation.z = -mn * Math.PI / 30;
  steam.forEach((s, q) => { const r = (t * .28 + q / 5) % 1; s.position.y = .93 - obj.desk.userData.home.y + r * .3; s.position.x += Math.sin(t * 2 + q * 2) * .0002; s.scale.setScalar(.05 + r * .11); s.material.opacity = Math.sin(r * Math.PI) * .3; });
  for (let q = 0; q < 35; q++) leds.setColorAt(q, tint.set(Math.sin(t * (2 + q % 7) + q * 1.7) > -.2 ? (q % 5 === 4 ? '#ffb52e' : '#45e08a') : '#1b2a2a')); leds.instanceColor.needsUpdate = true;
  drawBars(t, i === 0 && j === 0 ? clamp((intro - 1.6) / 1.4) : 1); motes.rotation.y = Math.sin(t * .05) * .2; motes.position.y = Math.sin(t * .2) * .12; motes.material.opacity = .25 + n * .4;
  screens.forEach(m => m.color.setScalar(1 - n * .16));
  if (!draw) return; renderer.render(scene, cam);
  if (intro > 5 && frames++ < 400) { slow += dt > .034 ? 1 : 0; if (frames % 60 === 0) { if (slow > 30 && ratio > .85) { ratio = Math.max(.85, ratio * .8); renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); } slow = 0; } }
}
const frame = () => step(Math.min(.1, clock.getDelta()));
addEventListener('resize', measure); addEventListener('load', measure); new ResizeObserver(measure).observe(document.body);
const ray = new THREE.Raycaster(), pt = new THREE.Vector2(), pick = e => { pt.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(pt, cam); for (const h of ray.intersectObject(room, true)) { const s = where3d[h.object.userData.g]; if (s) return s; if (h.object.userData.g) return null; } return null; };
if (!touch) { addEventListener('pointermove', e => { tx = e.clientX / W * 2 - 1; ty = e.clientY / H * 2 - 1; }); let last = 0;
  canvas.addEventListener('pointermove', e => { if (e.timeStamp - last < 50) return; last = e.timeStamp; hover = pick(e); canvas.style.cursor = hover ? 'pointer' : ''; tip.textContent = hover?.name || ''; tip.style.transform = `translate(${Math.min(e.clientX + 16, W - 190)}px,${e.clientY + 18}px)`; tip.classList.toggle('vu', !!hover); });
  canvas.addEventListener('pointerleave', () => { hover = null; tip.classList.remove('vu'); }); }
// clic sur un objet : on y va ; second clic sur un projet : on l'ouvre
canvas.addEventListener('click', e => { const s = pick(e); if (!s) return; if (s.near > .6) { const l = s.el.querySelector('a.arrow'); if (l) location.href = l.href; return; } const b = s.el.getBoundingClientRect(); scrollTo({ top: b.top + scrollY + (W < 821 ? b.height - H - 30 : b.height / 2 - H / 2), behavior: 'smooth' }); });
addEventListener('churn-change', () => compute(window.churnClient || PLAIN, t));
canvas.addEventListener('webglcontextlost', () => window.sans3d?.());
measure(); renderer.compile(scene, cam); root.classList.add('pret'); bar.remove(); clock.getDelta(); renderer.setAnimationLoop(frame);
document.addEventListener('visibilitychange', () => { clock.getDelta(); renderer.setAnimationLoop(document.hidden ? null : frame); });
window.__monde = { stops, step, stop: () => renderer.setAnimationLoop(null), info: renderer.info, nuit: v => { dark = v; theme(); } };
