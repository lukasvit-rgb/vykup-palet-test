// 3D model EUR palety (EPAL 1200 × 800 × 144 mm), rozklad řízený scrollem.
// Jednotka: 1 = 100 mm. Osa x = délka 1200, osa z = šířka 800, osa y = výška.
import * as THREE from './three.module.min.js';
import { RoomEnvironment } from './RoomEnvironment.js';
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js';

const section = document.querySelector('#paleta');
const stick = section.querySelector('.stick');
const canvas = document.getElementById('cv3d');
const bar = document.getElementById('bar');
const head = section.querySelector('.head');
const labelEls = [...section.querySelectorAll('.lbl')];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: location.search.includes('snap') });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.78;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.4;
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200);

// světla: měkké studiové
scene.add(new THREE.HemisphereLight(0xfff4e6, 0x2a2420, 0.35));
const key = new THREE.DirectionalLight(0xfff6ea, 2.0);
key.position.set(-9, 16, 11);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 });
key.shadow.bias = -0.0004;
scene.add(key);
const rim = new THREE.DirectionalLight(0xfff4e8, 0.7);
rim.position.set(10, 6, -12);
scene.add(rim);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.42 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// textury: smrková prkna, lisované špalíky a vypálené značky z fotografie nové EPAL palety
// (foto Oliver Eltinger, Wikimedia Commons, CC BY-SA 4.0), čísla licence nahrazena xxx
const loader = new THREE.TextureLoader();
const tex = (f, wrap) => { const t = loader.load('tex/' + f, () => (dirty = true)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const T = { a: tex('board_a.jpg'), b: tex('board_b.jpg'), end: tex('board_end.jpg'), chip: tex('block_chip.jpg', true), epal: tex('block_epal.jpg'), center: tex('block_center.jpg') };
const std = (map, rough = 0.82, color = 0xf7ead2) => new THREE.MeshStandardMaterial({ map, roughness: rough, metalness: 0, color });
const M = { end: std(T.end), chip: std(T.chip, 0.95), epal: std(T.epal, 0.95), center: std(T.center, 0.95) };
const headMat = new THREE.MeshStandardMaterial({ color: 0x4a4744, roughness: 0.55, metalness: 0.6 });
const steel = new THREE.MeshStandardMaterial({ color: 0x8e9196, roughness: 0.35, metalness: 0.85 });

const pallet = new THREE.Group();
scene.add(pallet);
const parts = []; // {mesh, base:Vector3, layer, delay}

// obdélník se sraženými rohy (cuts = rohy ve tvaru [±1, ±1]); c = 22 mm
const C = 0.22;
function cutShape(L, W, cuts) {
  const has = (a, b) => cuts.some(([x, y]) => x === a && y === b);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // směr hrany vycházející z rohu i
  const pts = [];
  corners.forEach(([a, b], i) => {
    const X = a * L, Y = b * W, din = dirs[(i + 3) % 4], dout = dirs[i];
    if (has(a, b)) pts.push([X - C * din[0], Y - C * din[1]], [X + C * dout[0], Y + C * dout[1]]);
    else pts.push([X, Y]);
  });
  const s = new THREE.Shape();
  s.moveTo(...pts[0]); pts.slice(1).forEach((q) => s.lineTo(...q)); s.closePath();
  return s;
}
function extrudeXZ(shape, h, bev) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: h - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 1 });
  g.translate(0, 0, -(h - bev * 2) / 2);
  g.rotateX(-Math.PI / 2); // tvar v rovině x–z (tvar y = −z), tloušťka v ose y
  return g;
}
function boardGeo(len, w, h, cuts) { return extrudeXZ(cutShape(len / 2 - 0.018, w / 2 - 0.018, cuts), h, 0.018); }
function woodMat(t, len, w) {
  const m = t.clone(); m.wrapS = m.wrapT = THREE.ClampToEdgeWrapping;
  m.repeat.set(1 / len, -1 / w); m.offset.set(0.5, 0.5); m.needsUpdate = true;
  return std(m);
}
function sideMat(t, len) {
  const m = t.clone(); m.wrapS = m.wrapT = THREE.ClampToEdgeWrapping;
  m.repeat.set(1 / len, 0.6); m.offset.set(0.5, 0.2); m.needsUpdate = true;
  const mat = std(m); mat.color.setHex(0xe9dcc4); return mat;
}
// worldCuts: rohy palety ve světových osách [sign x, sign z]
function board(len, w, h, alongX, src, pos, layer, delay, worldCuts = []) {
  const cuts = worldCuts.map(([wx, wz]) => (alongX ? [wx, -wz] : [-wz, -wx]));
  const g = boardGeo(len, w, h, cuts);
  const m = new THREE.Mesh(g, [woodMat(src, len, w), sideMat(src, len)]);
  if (!alongX) m.rotation.y = Math.PI / 2;
  m.castShadow = m.receiveShadow = true;
  m.position.copy(pos);
  pallet.add(m);
  parts.push({ mesh: m, base: pos.clone(), layer, delay });
  return m;
}

// --- geometrie podle EPAL TR, oddíl 2 ---
const H_B = 0.22, H_K = 0.78;            // tloušťka prken 22 mm, výška špalíků 78 mm
const xs = [-5.275, 0, 5.275];           // osy sloupců špalíků (špalík 145 mm)
const ROWS = [[-3.5, 1.0], [0, 1.45], [3.5, 1.0]]; // řady: krajní 100 mm, střední 145 mm
const sg = (v) => Math.sign(v);
ROWS.forEach(([z, w], i) => board(12, w, H_B, true, i === 1 ? T.a : T.b, new THREE.Vector3(0, H_B / 2, z), 0, i * .04, z ? [[-1, sg(z)], [1, sg(z)]] : []));

// 9 lisovaných špalíků; ovál EPAL na rohových, razítko na středním (podélná strana)
const yK = H_B + H_K / 2;
let bi = 0;
const stampTex = loader.load('tex/stamp_epal.png', () => (dirty = true)); stampTex.colorSpace = THREE.SRGBColorSpace; stampTex.anisotropy = 8;
const M_STAMP = new THREE.MeshStandardMaterial({ map: stampTex, transparent: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 });
ROWS.forEach(([z, depth]) => {
  xs.forEach((x, ix) => {
    const corner = z !== 0 && ix !== 1;
    let m;
    if (corner) {
      // rohový špalík: sražená svislá hrana v rohu palety, zkosené hrany
      const g = extrudeXZ(cutShape(0.705, depth / 2 - 0.02, [[sg(x), -sg(z)]]), H_K, 0.02);
      m = new THREE.Mesh(g, [M.chip, M.chip]);
      // vypálený ovál EPAL na čele (podélná strana), mimo sražený roh
      const fw = 1.45 - C - 0.08, decal = new THREE.Mesh(new THREE.PlaneGeometry(fw, fw * 312 / 580), M_STAMP);
      decal.position.set(-sg(x) * (C / 2 + 0.02), 0, sg(z) * (depth / 2 + 0.003));
      if (z < 0) decal.rotation.y = Math.PI;
      m.add(decal);
    } else {
      const g = new RoundedBoxGeometry(1.45, H_K, depth, 2, 0.022);
      const mark = z === 0 ? M.chip : M.center;
      m = new THREE.Mesh(g, [M.chip, M.chip, M.chip, M.chip, z > 0 ? mark : M.chip, z < 0 ? mark : M.chip]);
      if (z !== 0) { // kontrolní svorka EPAL
        const clip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.015), steel);
        clip.position.set(-0.5, -0.27, sg(z) * (depth / 2 + 0.008));
        m.add(clip);
      }
    }
    m.castShadow = m.receiveShadow = true;
    const p = new THREE.Vector3(x, yK, z);
    m.position.copy(p);
    pallet.add(m);
    parts.push({ mesh: m, base: p, layer: 1, delay: (bi++) * .025 });
  });
});

// 3 příčná prkna (800 mm × 145 mm)
const yS = H_B + H_K + H_B / 2;
xs.forEach((x, i) => board(8, 1.45, H_B, false, i % 2 ? T.a : T.b, new THREE.Vector3(x, yS, 0), 2, i * .05, x ? [[sg(x), -1], [sg(x), 1]] : []));

// 5 horních prken: krajní (sražené rohy) a střední 145 mm, mezilehlá 100 mm
const yT = H_B * 2 + H_K + H_B / 2;
const TOP = [[-3.275, 1.45, 'o'], [-1.64, 1.0, 'n'], [0, 1.45, 'c'], [1.64, 1.0, 'n'], [3.275, 1.45, 'o']];
TOP.forEach(([z, w, k], i) => board(12, w, H_B, true, i % 2 ? T.b : T.a, new THREE.Vector3(0, yT, z), 3, i * .045, k === 'o' ? [[-1, sg(z)], [1, sg(z)]] : []));

// --- 78 hřebíků, obrazec podle fotografie nové EPAL palety ---
// shora 51: krajní prkna 4 / spoj (3 + 1 u vnější hrany), střední 3 (špička vzadu), mezilehlá 3 (× 3 sloupce)
// zespodu 27: 3 na každý špalík
const headGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.012, 16);
const shaftGeo = (len) => new THREE.CylinderGeometry(0.0155, 0.0155, len, 6);
const SH = { 90: shaftGeo(0.9), 70: shaftGeo(0.7), 55: shaftGeo(0.55) };
let nailCount = 0, ni = 0;
function nail(x, y, z, len, up, layer) {
  const g = new THREE.Group();
  const s = new THREE.Mesh(SH[len], steel); s.position.y = (up ? -1 : 1) * len / 200;
  const h = new THREE.Mesh(headGeo, headMat);
  g.add(s, h);
  const p = new THREE.Vector3(x, y, z);
  g.position.copy(p); pallet.add(g);
  parts.push({ mesh: g, base: p, layer, delay: (ni++ % 17) * .01 });
  nailCount++;
}
const P_OUT = [[-0.40, -0.52], [-0.40, 0.50], [0.18, -0.07], [0.40, 0.36]]; // krajní 145 mm: 4 (+z = vnější hrana)
const P_CEN = [[0, -0.47], [-0.42, 0.44], [0.42, 0.44]];                    // střední 145 mm: 3
const P_INT = [[0.32, -0.26], [-0.38, 0.26], [-0.02, 0.26]];                // mezilehlé 100 mm: 3
const yTop = yT + H_B / 2 + 0.002;
TOP.forEach(([z, w, k]) => xs.forEach((x) => {
  const pat = k === 'o' ? P_OUT : k === 'c' ? P_CEN : P_INT;
  const flip = k === 'o' && z < 0 ? -1 : 1; // krajní prkna zrcadlíme k vnější hraně
  pat.forEach(([dx, dz]) => nail(x + dx, yTop, z + dz * flip, k === 'n' ? 70 : 90, true, 4));
}));
const P_BOT_N = [[0, -0.3], [-0.42, 0.28], [0.42, 0.28]], P_BOT_W = [[0, -0.47], [-0.42, 0.44], [0.42, 0.44]];
ROWS.forEach(([z, w]) => xs.forEach((x) => {
  (w > 1.2 ? P_BOT_W : P_BOT_N).forEach(([dx, dz]) => nail(x + dx, -0.002, z + dz * (z < 0 ? -1 : 1), 55, false, 5));
}));
console.info('EPAL hřebíků:', nailCount);
pallet.position.y = 0.002;

// výšky rozkladu jednotlivých vrstev (5 = spodní hřebíky jdou dolů)
const START = [0, 0.56, 0.38, 0.19, 0, 0.72], DUR = 0.24; // začátky pohybu vrstev (0 = lyžiny stojí)
const LIFT = [0, 2.3, 4.6, 6.9, 9.6, -1.6];
const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// popisky: kotva = vrstva, bod v prostoru (pravý konec vrstvy)
const anchors = [
  { layer: 4, pt: new THREE.Vector3(5.3, yT + .5, 0) },
  { layer: 3, pt: new THREE.Vector3(6, yT, 3.3) },
  { layer: 2, pt: new THREE.Vector3(5.3, yS, 4) },
  { layer: 1, pt: new THREE.Vector3(5.3, yK, 4) },
  { layer: 0, pt: new THREE.Vector3(6, H_B / 2, 3.5) },
];

let progress = 0, shown = 0, dirty = true, visible = false, t0 = performance.now(), lastT = performance.now();
window.__pal = (x) => { progress = shown = x; dirty = true; };
const QP = new URLSearchParams(location.search).get('p');
window.__snap = async (name, p) => { progress = shown = p; for (let i = 0; i < 3; i++) await new Promise(r => requestAnimationFrame(r)); return fetch('/snap/' + name, { method: 'POST', body: canvas.toDataURL('image/jpeg', 0.92) }).then(r => r.text()); };
function measure() {
  const r = section.getBoundingClientRect();
  progress = QP !== null ? +QP : clamp(-r.top / (r.height - innerHeight));
  visible = QP !== null || (r.top < innerHeight && r.bottom > 0);
  if (QP !== null) shown = progress;
}
function resize() {
  const w = stick.clientWidth, h = stick.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  dirty = true;
}
addEventListener('resize', resize);
addEventListener('scroll', () => { measure(); dirty = true; }, { passive: true });

const v = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame);
  if (!visible) return;
  // plynulé dobíhání za scrollem
  const dt = Math.min(200, now - lastT); lastT = now;
  shown += (progress - shown) * (RM ? 1 : 1 - Math.exp(-dt / 110));
  const idle = RM ? 0 : Math.sin((now - t0) / 2600) * 0.05;
  if (Math.abs(progress - shown) < 0.0005 && !dirty && RM) return;
  dirty = false;

  const p = shown;
  const e = clamp((p - .08) / .64); // rozklad postupně po vrstvách
  // pořadí: horní hřebíky → záklop (horní prkna) → svlaky → špalíky → spodní hřebíky
  const kOf = (layer, delay = 0) => ease(clamp((e - START[layer] - delay * 0.25) / DUR));
  parts.forEach((o) => {
    const k = kOf(o.layer, o.delay);
    o.mesh.position.set(o.base.x, o.base.y + LIFT[o.layer] * k, o.base.z);
  });
  ground.position.y = -2.3 * ease(e);

  // kamera: pomalý oblet + mírné klesání
  const narrow = camera.aspect < .9;
  const theta = -0.62 + p * 1.25 + idle;
  const phi = 0.42 - e * 0.2;
  const dist = (narrow ? 44 : 29) + e * (narrow ? 19 : 13);
  const ty = 0.7 + e * 4.1;
  camera.position.set(Math.sin(theta) * Math.cos(phi) * dist, ty + Math.sin(phi) * dist, Math.cos(theta) * Math.cos(phi) * dist);
  camera.lookAt(0, ty, 0);
  renderer.render(scene, camera);

  // popisky
  const la = clamp((e - .9) / .1); // popisky zůstávají až do konce
  const w = stick.clientWidth, h = stick.clientHeight;
  anchors.forEach((a, i) => {
    const el = labelEls[i]; if (!el) return;
    const k = kOf(a.layer);
    v.copy(a.pt); v.y += LIFT[a.layer] * k; v.project(camera);
    const x = (v.x * .5 + .5) * w, y = (-v.y * .5 + .5) * h;
    el.style.transform = `translate(${x}px, ${y}px)`;
    el.style.opacity = narrow ? 0 : clamp(la * 1.4 - i * .12);
  });
  if (bar) bar.style.width = (p * 100) + '%';
  if (head) head.style.opacity = 1 - clamp((p - .12) * 5);
}
resize(); measure();
requestAnimationFrame(frame);
