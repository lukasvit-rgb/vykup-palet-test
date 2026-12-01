// 3D příběh svozu palet řízený scrollem: dvůr se stohy, kamion přijede, naloží, odjede.
// Jednotka: 1 = 100 mm (paleta 12 × 8 × 1,44).
import * as THREE from './three.module.min.js';
import { RoomEnvironment } from './RoomEnvironment.js';
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js';
import { RGBELoader } from './RGBELoader.js';
import { GLTFLoader } from './GLTFLoader.js';
import { MeshoptDecoder } from './meshopt_decoder.module.js';

const section = document.getElementById('pribeh');
const canvas = document.getElementById('cvstory');
const stick = section.querySelector('.stick');
const $ = id => document.getElementById(id);
const chaps = [...section.querySelectorAll('.chap')];
const sbs = [...section.querySelectorAll('.sb')], sbFill = sbs.map(el => el.querySelector('u'));
const QP = new URLSearchParams(location.search).get('p');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: QP !== null });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.75;
// skutečná obloha (Poly Haven, CC0) jako zdroj světla, odlesků a pozadí
{ const pm0 = new THREE.PMREMGenerator(renderer);
  new RGBELoader().load('tex/ph/sky.hdr', hdr => { hdr.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = pm0.fromEquirectangular(hdr).texture; scene.environmentIntensity = 0.9;
    scene.background = hdr; scene.backgroundBlurriness = 0.06; scene.backgroundIntensity = 0.85;
    scene.fog.color.set(0xdfe6ea); dirty = true; }); }
scene.fog = new THREE.Fog(0xe4dfd6, 330, 720);
const camera = new THREE.PerspectiveCamera(28, 1, 1, 900);

scene.add(new THREE.HemisphereLight(0xdcE8f4, 0x8f877a, 0.3));
const key = new THREE.DirectionalLight(0xfff1dc, 3.1);
key.position.set(-70, 120, 90);
key.castShadow = true;
key.shadow.mapSize.set(innerWidth < 760 ? 2048 : 4096, innerWidth < 760 ? 2048 : 4096);
Object.assign(key.shadow.camera, { left: -190, right: 150, top: 130, bottom: -130, near: 10, far: 460 });
key.shadow.bias = -0.0006; key.shadow.normalBias = 0.25; key.shadow.radius = 3.5; key.shadow.blurSamples = 12;
scene.add(key); scene.add(key.target);
const rim = new THREE.DirectionalLight(0xffe9d0, 0.8);
rim.position.set(90, 50, -110);
scene.add(rim);

// zem: beton se stínem a světlejší obdélníky tam, kde stohy stály
const floorTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d');
  g.fillStyle = '#8c8680'; g.fillRect(0, 0, 512, 512); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9000; i++) { const v = 90 + r() * 90 | 0; g.fillStyle = `rgba(${v},${v - 4},${v - 8},${0.25 + r() * 0.4})`; g.fillRect(r() * 512, r() * 512, 1 + r() * 2.2, 1 + r() * 2.2); }
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(40,36,33,${0.015 + r() * 0.03})`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 10 + r() * 34, 8 + r() * 22, r() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(27, 12); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
const phTex = (f, rx, ry, srgb) => { const t = new THREE.TextureLoader().load('tex/ph/' + f, () => (dirty = true)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const floor = new THREE.Mesh(new THREE.PlaneGeometry(3200, 1400).translate(-450, 0, 0), new THREE.MeshStandardMaterial({ map: phTex('asphalt_diff.jpg', 80, 35, true), normalMap: phTex('asphalt_nor.jpg', 80, 35), roughnessMap: phTex('asphalt_rough.jpg', 80, 35), color: 0xffffff, roughness: 1, normalScale: new THREE.Vector2(0.7, 0.7) }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

const loader = new THREE.TextureLoader();
let dirty = true;
const tex = (f, wrap) => { const t = loader.load('tex/' + f, () => (dirty = true)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
// skutečné logo firmy (tvar palety) jako obrázek pro plachtu, dveře kabiny a halu
const loadLogo = f => fetch('img/' + f).then(r => r.text()).then(s => new Promise(res => { const im = new Image(); im.onload = () => res(im);
  im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.replace('<svg ', '<svg width="677" height="256" ')); }));
const LOGO_B = loadLogo('palety_logo_black.svg'), LOGO_W = loadLogo('palety_logo_white.svg');
const woodMat = new THREE.MeshStandardMaterial({ map: tex('board_a.jpg'), roughness: 0.85, color: 0xf7ead2 });
const chipMat = new THREE.MeshStandardMaterial({ map: tex('block_chip.jpg', true), roughness: 0.95, color: 0xf7ead2 });

// sloučení kvádrů do jedné geometrie
function merge(list) {
  const pos = [], nor = [], uv = [], idx = []; let off = 0;
  for (const g of list) {
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array);
    for (const i of g.index.array) idx.push(i + off);
    off += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setIndex(idx);
  return out;
}
// EUR paleta po jednotlivých dílech (každé prkno a špalík je vlastní instance),
// aby šlo míchat odstíny, ukázat opravená prkna, chybějící špalíky a značky na špalících
const XS = [-5.275, 0, 5.275];
const PARTS = [];   // t: 0 prkno, 1 krajní špalík (značka EPAL), 2 střední špalík (razítko)
[[-3.5, 1.0], [0, 1.45], [3.5, 1.0]].forEach(([z, w]) => {
  PARTS.push({ t: 0, s: [12, 0.22, w], p: [0, 0.11, z] });
  XS.forEach(x => PARTS.push({ t: x === 0 ? 2 : 1, s: [1.45, 0.78, w], p: [x, 0.61, z], outer: z !== 0 }));
});
XS.forEach(x => PARTS.push({ t: 0, s: [1.45, 0.22, 8], p: [x, 1.11, 0] }));
[[-3.275, 1.45], [-1.64, 1.0], [0, 1.45], [1.64, 1.0], [3.275, 1.45]].forEach(([z, w]) => PARTS.push({ t: 0, s: [12, 0.22, w], p: [0, 1.33, z], top: true }));
const CNT = [0, 0, 0];
PARTS.forEach(P => { P.i = CNT[P.t]++; P.L = new THREE.Matrix4().compose(new THREE.Vector3(...P.p), new THREE.Quaternion(), new THREE.Vector3(...P.s)); });

const STACKS = 24, ROWS_Y = 4, PH = 1.44;
const HGT = [15, 16, 14, 15, 17, 13, 15, 16, 14, 15, 16, 14, 15, 16, 14, 15, 17, 13, 15, 16, 14, 15, 16, 14];   // různě vysoké stohy, dohromady 360
const BASE = HGT.map((_, i) => HGT.slice(0, i).reduce((a, b) => a + b, 0));
const N = HGT.reduce((a, b) => a + b, 0);
const unit = new THREE.BoxGeometry(1, 1, 1);
const stampMat = f => new THREE.MeshStandardMaterial({ map: tex(f), roughness: 0.95, color: 0xf7ead2 });
const epalM = stampMat('block_epal.jpg'), centM = stampMat('block_center.jpg'), eurM = stampMat('block_eur.jpg'), uicM = stampMat('block_uic.jpg');
// Značky na rohových špalících (při pohledu na delší stranu): EPAL nová = EPAL vlevo i vpravo,
// EPAL starší = EPAL vlevo + EUR vpravo, UIC = UIC vlevo + EUR vpravo.
// Kombinace [přední stěna +z, zadní stěna −z]: 0 EPAL/EPAL, 1 EPAL/EUR, 2 EUR/EPAL, 3 UIC/EUR, 4 EUR/UIC
const corner = (f, b) => new THREE.InstancedMesh(unit, [chipMat, chipMat, chipMat, chipMat, f, b], N * CNT[1]);
const MESH = [
  new THREE.InstancedMesh(unit, woodMat, N * CNT[0]),
  null,
  new THREE.InstancedMesh(unit, [chipMat, chipMat, chipMat, chipMat, centM, centM], N * CNT[2]),
  corner(epalM, epalM), corner(epalM, eurM), corner(eurM, epalM), corner(uicM, eurM), corner(eurM, uicM),
];
MESH.push(new THREE.InstancedMesh(unit, chipMat, N * CNT[1]));            // rohové špalíky bez značky (jiné typy palet)
const CPLAIN = new THREE.InstancedMesh(unit, chipMat, N * CNT[2]);        // střední špalíky bez razítka
const ALL = MESH.filter(Boolean).concat(CPLAIN), CORNERS = MESH.slice(3);
const COMBO = [[0, 0], [1, 2], [3, 4]];          // [typ palety][špalík vlevo (x<0) / vpravo (x>0)]
const TYPE = new Uint8Array(N);                  // 0 EPAL nová, 1 EPAL starší, 2 UIC
// jiné typy palet: stoh 4 = 1200 × 1000, stoh 9 = jednorázové (lehčí, nižší). [měřítko x, y, z]
const SKIND = { 4: 1, 9: 2, 16: 1, 21: 2 }, KS = [[1, 1, 1], [1, 1, 1.25], [1, 0.85, 1]].map(a => new THREE.Vector3(...a));
const KIND = new Uint8Array(N);
ALL.forEach(m => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); });

// pseudonáhoda se stálým výsledkem
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// jakosti: A světlá, B tmavší, C tmavá/zašedlá (k opravě)
const GRADE = [[0xfff0d6, 0xf6e3c2, 0xf9e8cc], [0xdcbf94, 0xcaa97c, 0xd3b58b, 0xc2a37a, 0xb7996f, 0xc6b79d, 0xbfa888], [0xa88c69, 0x9a8e80, 0x8b7559, 0x7c6a56, 0x95876f, 0xb19b7b, 0x6f6253, 0x86735e]];
const col = new THREE.Color(), cA = new THREE.Color(0xfff0d6);
const stacks = [], HIDE = new Uint32Array(N);
const GR = new Array(N);
{ const pool = []; let eur = 0; for (let s = 0; s < STACKS; s++) if (!SKIND[s]) eur += HGT[s];
  for (let i = 0; i < eur; i++) pool.push(i < 160 ? 0 : i < 248 ? 1 : 2);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  let k = 0; for (let s = 0; s < STACKS; s++) for (let j = 0; j < HGT[s]; j++) { const g = BASE[s] + j; KIND[g] = SKIND[s] || 0; GR[g] = SKIND[s] ? 3 : pool[k++]; } }
for (let s = 0; s < STACKS; s++) {
  const r = s % ROWS_Y, c = Math.floor(s / ROWS_Y);
  const yard = new THREE.Vector3(-35 + c * 14 + (rnd() - .5) * 0.8, 0, 20 + r * 11 + (rnd() - .5) * 0.8);
  const yaw = (rnd() - .5) * 0.07;
  const slot = new THREE.Vector3();
  const bias = (rnd() - .5) * 0.5;                       // některé stohy jsou světlejší, jiné tmavší, ale žádný není čistý
  const jit = [];
  for (let k = 0; k < HGT[s]; k++) {
    const g = BASE[s] + k;
    jit.push([(rnd() - .5) * 0.5, (rnd() - .5) * 0.5, (rnd() - .5) * 0.05]);
    const gr = GR[g];
    const TG = gr === 3 ? (SKIND[s] === 2 ? GRADE[0] : GRADE[0].concat(GRADE[1])) : GRADE[gr];
    const tone = TG[Math.floor(rnd() * TG.length)];
    { const w = rnd(); TYPE[g] = gr === 0 ? (w < 0.6 ? 0 : w < 0.8 ? 1 : 2) : (w < 0.25 ? 0 : w < 0.55 ? 1 : 2); }
    const spread = gr === 0 ? 0.14 : 0.26;
    const fresh = gr > 0 && rnd() < 0.22 ? 14 + Math.floor(rnd() * 5) : -1;       // vyměněné (nové) horní prkno
    PARTS.forEach((P, pi) => {
      col.setHex(tone).multiplyScalar(1.02 - rnd() * spread);
      if (gr && rnd() < 0.12) col.lerp(new THREE.Color(0x8d8a84), 0.45);          // zašedlé prkno
      if (pi === fresh) col.copy(cA);
      if (P.t) col.lerp(new THREE.Color(0xd9c9ad), 0.35);                           // špalíky drží víc svoji barvu
      if (P.t === 1) CORNERS.forEach(m => m.setColorAt(g * CNT[1] + P.i, col)); else { MESH[P.t].setColorAt(g * CNT[P.t] + P.i, col); if (P.t === 2) CPLAIN.setColorAt(g * CNT[2] + P.i, col); }
    });
    // poškození: chybějící špalík nebo prkno, častěji u tmavých palet
    // k opravě = vždy něco chybí (špalík, prkno nebo obojí); A a B jsou celé
    if (gr === 2) {
      const outer = PARTS.map((P, i) => (P.outer ? i : -1)).filter(i => i >= 0), w = rnd();
      if (w < 0.75) HIDE[g] |= 1 << outer[Math.floor(rnd() * outer.length)];
      if (w > 0.5) HIDE[g] |= 1 << (14 + Math.floor(rnd() * 5));
    }
  }
  const kind = SKIND[s] || 0;
  stacks.push({ yard, yaw, slot, jit, h: HGT[s], base: BASE[s], kind, sc: KS[kind], ph: PH * KS[kind].y });
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 8.4), new THREE.MeshBasicMaterial({ color: 0x3a342e, transparent: true, opacity: 0.09 }));
  mark.rotation.x = -Math.PI / 2; mark.rotation.z = -yaw; mark.position.set(yard.x, 0.03, yard.z); scene.add(mark);
}
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0), pm = new THREE.Matrix4();
// položí paletu g podle matice M (díly, které chybí, a značky jiného typu dostanou nulové měřítko)
function put(g, M) {
  const hide = HIDE[g], ty = TYPE[g];
  for (let k = 0; k < PARTS.length; k++) {
    const P = PARTS[k], gone = hide >> k & 1;
    if (P.t === 0) { MESH[0].setMatrixAt(g * CNT[0] + P.i, gone ? ZERO : pm.multiplyMatrices(M, P.L)); continue; }
    if (!gone) pm.multiplyMatrices(M, P.L);
    if (P.t === 2) { const idx = g * CNT[2] + P.i, plain = KIND[g] > 0; MESH[2].setMatrixAt(idx, gone || plain ? ZERO : pm); CPLAIN.setMatrixAt(idx, !gone && plain ? pm : ZERO); continue; }
    const want = KIND[g] ? 5 : COMBO[ty][P.p[0] < 0 ? 0 : 1], idx = g * CNT[1] + P.i;
    for (let c = 0; c < 6; c++) CORNERS[c].setMatrixAt(idx, !gone && c === want ? pm : ZERO);
  }
}
// pořadí nakládky: VZV bere sloupce od zadní části kamionu, vždy nejdřív přední stoh, pak ten za ním.
// Na korbě se plní od čela dozadu.
const ORDER = [];
for (let c = 5; c >= 0; c--) for (let r = ROWS_Y - 1; r >= 0; r--) ORDER.push(c * ROWS_Y + r);
const BED = 11.2;
const TRAILER = { len: 0, front: 0, mid: 0 };      // délka ložné plochy podle nákladu; záď je vždy na x = +26
{ const rows = STACKS / 2, ds = [];
  for (let r = 0; r < rows; r++) ds.push(8 * Math.max(stacks[ORDER[r * 2]].sc.z, stacks[ORDER[r * 2 + 1]].sc.z) + 0.2);
  const L = ds.reduce((a, b) => a + b, 0); let x = 25.6 - L;
  TRAILER.len = L + 1.6; TRAILER.front = 26 - TRAILER.len; TRAILER.mid = 26 - TRAILER.len / 2;
  for (let r = 0; r < rows; r++) { stacks[ORDER[r * 2]].slot.set(x + ds[r] / 2, BED, 6.1); stacks[ORDER[r * 2 + 1]].slot.set(x + ds[r] / 2, BED, -6.1); x += ds[r]; } }

// ---------- areál: hala v pozadí a další stohy palet kolem (jen kulisa, nehýbe se)
const LOW = innerWidth < 760;      // na mobilu zůstává vlevo jednodušší kulisa kvůli výkonu
const HALLS = [];
function area(ox, sign) {
  const own = sign; const HG = new THREE.Group(); scene.add(HG); HALLS.push({ g: HG, ox, own });      // true = třídírna Palety Vít, false = areál zákazníka
  const rib = (() => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d');
    g.fillStyle = own ? '#343a40' : '#d3d6d9'; g.fillRect(0, 0, 256, 64); for (let x = 0; x < 256; x += 16) { g.fillStyle = own ? 'rgba(0,0,0,.28)' : 'rgba(0,0,0,.10)'; g.fillRect(x, 0, 3, 64); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x + 3, 0, 2, 64); }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 1); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const wall = new THREE.MeshStandardMaterial({ map: rib, roughness: 0.6, metalness: 0.35 });
  const hall = new THREE.Mesh(new THREE.BoxGeometry(330, 44, 80), wall); hall.position.set(ox - 10, 22, -104); hall.castShadow = hall.receiveShadow = true; HG.add(hall);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(336, 1.5, 86), new THREE.MeshStandardMaterial({ color: 0x23272b, roughness: 0.7 })); roof.position.set(ox - 10, 44.7, -104); HG.add(roof);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(330.4, 5, 80.4), new THREE.MeshStandardMaterial({ color: 0x9c968c, roughness: 0.95 })); plinth.position.set(ox - 10, 2.5, -104); HG.add(plinth);
  const gateM = new THREE.MeshStandardMaterial({ color: own ? 0xc9ccd0 : 0x8f969d, roughness: 0.5, metalness: 0.6 });
  if (!own) {   // sklad zákazníka: modrý pruh a žluté čáry na ploše
    const band = new THREE.Mesh(new THREE.BoxGeometry(330.6, 5, 80.6), new THREE.MeshStandardMaterial({ color: 0x2d5f92, roughness: 0.6 })); band.position.set(ox - 10, 37, -104); HG.add(band);
    const yl = new THREE.MeshBasicMaterial({ color: 0xe0b63a, transparent: true, opacity: 0.7 });
    [[0, -8, 300, 0.9], [0, -40, 300, 0.9], [-47, 36.5, 0.9, 53], [47, 36.5, 0.9, 53], [0, 10, 95, 0.9], [0, 63, 95, 0.9]].forEach(([x, z, w, d]) => { const l = new THREE.Mesh(new THREE.PlaneGeometry(w, d), yl); l.rotation.x = -Math.PI / 2; l.position.set(ox + x, 0.035, z); scene.add(l); });
  }
  (own ? [[-70, 34], [40, 34]] : [[-110, 22], [-70, 22], [-30, 22], [10, 22], [50, 22], [90, 22]]).forEach(([x, w]) => { const g = new THREE.Mesh(new THREE.BoxGeometry(w, 32, 0.6), gateM); g.position.set(ox + x, 16, -63.8); HG.add(g);
    for (let y = 4; y < 32; y += 4) { const l = new THREE.Mesh(new THREE.BoxGeometry(w, 0.25, 0.7), new THREE.MeshStandardMaterial({ color: 0x8f9398, roughness: 0.6 })); l.position.set(ox + x, y, -63.8); HG.add(l); } });
  // kulisové stohy: kvádr s nakreslenými vrstvami palet
  const layer = (() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 512; const g = cv.getContext('2d'); let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 16; i++) { const y = i * 32, v = 150 + r() * 80 | 0; g.fillStyle = `rgb(${v + 20},${v - 8},${v - 60})`; g.fillRect(0, y, 128, 32);
      g.fillStyle = '#2b2118'; g.fillRect(0, y + 6, 128, 20); g.fillStyle = `rgb(${v},${v - 28},${v - 78})`; [2, 54, 106].forEach(x => g.fillRect(x, y + 6, 20, 20)); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const spots = [], real = [];
  if (own) {    // u nás: palety všude kolem
    for (let x = -170; x <= -92; x += 14.5) for (let z = -52; z <= 96; z += 10.2) (LOW ? spots : real).push([x, z]);   // vlevo: skutečné palety
    for (let x = 96; x <= 190; x += 14.5) for (let z = -52; z <= 96; z += 10.2) spots.push([x, z]);
    for (let x = -74; x <= 82; x += 14.5) for (let z = -58; z <= -48; z += 10.2) spots.push([x, z]);
  } else {      // u zákazníka: jen pár stohů stranou, mimo cestu kamionu
    for (let x = -170; x <= -126; x += 14.5) for (let z = 30; z <= 72; z += 10.2) spots.push([x, z]);
  }
  const bg = new THREE.InstancedMesh(new THREE.BoxGeometry(12, 1, 8), new THREE.MeshStandardMaterial({ map: layer, roughness: 0.9 }), spots.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), c2 = new THREE.Color(); let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  spots.forEach(([x, z], i) => { const hh = (10 + Math.floor(r() * 9)) * 1.44; Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (r() - .5) * 0.06);
    M.compose(new THREE.Vector3(ox + x + (r() - .5), hh / 2, z + (r() - .5)), Q, new THREE.Vector3(1, hh, 1)); bg.setMatrixAt(i, M); bg.setColorAt(i, c2.setScalar(0.72 + r() * 0.28)); });
  bg.castShadow = bg.receiveShadow = true; scene.add(bg);
  if (real.length) {   // stohy ze skutečných palet (prkna a špalíky), namíchané odstíny, různé výšky
    const bake = t => { const list = PARTS.filter(P => (t ? P.t > 0 : P.t === 0)).map(P => { const g = new THREE.BoxGeometry(...P.s).translate(...P.p);
        const k = 0.8 + r() * 0.2, n = g.attributes.position.count, c = new Float32Array(n * 3).fill(k); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; });
      const m = merge(list); const col = []; list.forEach(g => col.push(...g.attributes.color.array)); m.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return m; };
    const hs = real.map(() => 9 + Math.floor(r() * 9)), total = hs.reduce((a, b) => a + b, 0);
    const wm = woodMat.clone(); wm.vertexColors = true; const cm = chipMat.clone(); cm.vertexColors = true;
    const rb = new THREE.InstancedMesh(bake(0), wm, total), rk = new THREE.InstancedMesh(bake(1), cm, total);
    const tones = GRADE[0].concat(GRADE[1], GRADE[1], GRADE[2]), Y = new THREE.Vector3(0, 1, 0), I = new THREE.Vector3(1, 1, 1); let n = 0;
    real.forEach(([x, z], i) => { const yaw = (r() - .5) * 0.08 + (r() < .5 ? Math.PI : 0), bias = Math.floor(r() * tones.length);
      for (let j = 0; j < hs[i]; j++) { Q.setFromAxisAngle(Y, yaw + (r() - .5) * 0.05);
        M.compose(new THREE.Vector3(ox + x + (r() - .5) * 0.5, j * PH, z + (r() - .5) * 0.5), Q, I); rb.setMatrixAt(n, M); rk.setMatrixAt(n, M);
        c2.setHex(tones[r() < 0.55 ? bias : Math.floor(r() * tones.length)]).multiplyScalar(0.9 + r() * 0.12); rb.setColorAt(n, c2); rk.setColorAt(n, c2.lerp(new THREE.Color(0xd9c9ad), 0.35)); n++; } });
    [rb, rk].forEach(m => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); });
  }
  if (sign) {   // nápis na hale třídírny
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 386; const g = cv.getContext('2d');
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    LOGO_W.then(im => { g.drawImage(im, 0, 0, 1024, 386); t.needsUpdate = true; dirty = true; });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(58, 21.9), new THREE.MeshBasicMaterial({ map: t, transparent: true })); m.position.set(ox - 14, 28, -63.6); scene.add(m);
  }
}
const SX = -900;                 // posun druhého areálu (třídírna Palety Vít)
area(0, false); area(SX, true);
// třídírna: tři místa na zemi s popisem
const ZONES = [
  { name: 'A · světlé', cols: [-60, -46, -32], cap: 20 },
  { name: 'B · tmavé', cols: [-10, 4], cap: 20 },
  { name: 'K opravě', cols: [26], cap: 16 },
  { name: 'Ostatní', cols: [48, 62], cap: 17 },
];
ZONES.forEach(Z => {
  const cx = (Z.cols[0] + Z.cols[Z.cols.length - 1]) / 2, w = (Z.cols.length - 1) * 14 + 16;
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(w + 4, 37), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1 }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(SX + cx, 0.04, 81); scene.add(pad);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const g = cv.getContext('2d');
  const draw = () => { g.clearRect(0, 0, 512, 96); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 62px Archivo, Arial Black, Arial, sans-serif'; g.fillText(Z.name.toUpperCase(), 256, 52); };
  draw(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (document.fonts) document.fonts.ready.then(() => { draw(); t.needsUpdate = true; dirty = true; });
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(Z.cols.length > 1 ? 34 : 23, Z.cols.length > 1 ? 6.4 : 4.3), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.85 }));
  lab.rotation.x = -Math.PI / 2; lab.position.set(SX + cx, 0.06, 104); scene.add(lab);
});
// plán třídění: každá paleta ví, odkud a kam jde a kdy
const SORT = []; const CNT_GR = [0, 0, 0, 0];
{
  let o = 0; const fill = [0, 0, 0, 0];
  for (let i = 0; i < STACKS; i++) { const s = stacks[i];
    for (let j = s.h - 1; j >= 0; j--) { const g = s.base + j, gr = GR[g], Z = ZONES[gr], k = fill[gr]++;
      const si = Math.floor(k / Z.cap), lev = k % Z.cap;
      SORT[g] = { gr, t: (o++ / N) * 0.88, sx: SX + s.yard.x + s.jit[j][0], sy: j * s.ph, sc: s.sc, sz: s.yard.z + s.jit[j][1], sa: s.yaw,
        dx: SX + Z.cols[Math.floor(si / 3)] + (rnd() - .5) * 0.3, dy: lev * s.ph, dz: 70 + (si % 3) * 11 + (rnd() - .5) * 0.3, da: (rnd() - .5) * 0.04 };
    } }
}
// páskování stohů: dvě pásky kolem každého stohu
const STRAP = new THREE.InstancedMesh(unit, new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.45 }), STACKS * 6);
STRAP.frustumCulled = false; scene.add(STRAP);
const sm = new THREE.Matrix4(), sl = new THREE.Matrix4(), sv = new THREE.Vector3(), ss = new THREE.Vector3(), sq0 = new THREE.Quaternion();

// ---------- kamion (valník), jede ve směru −x
const truck = new THREE.Group(); scene.add(truck);
const TZ = -24;
truck.position.z = TZ;
const paint = new THREE.MeshPhysicalMaterial({ color: 0xe4e1da, roughness: 0.38, metalness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.18 });
const dark = new THREE.MeshStandardMaterial({ color: 0x1d1b1a, roughness: 0.65, metalness: 0.3 });
const alu = new THREE.MeshStandardMaterial({ color: 0x9a9da1, roughness: 0.45, metalness: 0.8 });
const glass = new THREE.MeshPhysicalMaterial({ color: 0x0c1216, roughness: 0.04, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.2 });
const tire = new THREE.MeshStandardMaterial({ color: 0x121111, roughness: 0.92 });
const rimM = new THREE.MeshStandardMaterial({ color: 0xc3c6ca, roughness: 0.28, metalness: 0.95 });
const lampM = new THREE.MeshStandardMaterial({ color: 0xfff6dd, emissive: 0xffe9b8, emissiveIntensity: 1.4 });
const tailM = new THREE.MeshStandardMaterial({ color: 0xb3261a, emissive: 0xa01208, emissiveIntensity: 0.9 });
const add = (geo, mat, x, y, z, parent = truck) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
const TL = TRAILER.len, TF = TRAILER.front, TM = TRAILER.mid;       // návěs: délka, přední hrana, střed
// rám návěsu, příčníky, podpěrné nohy, točnice
[4.2, -4.2].forEach(z => add(new THREE.BoxGeometry(TL - 4, 1.8, 2), dark, TM + 2, 7.6, z));
for (let x = TF + 4; x <= 24; x += 8) add(new THREE.BoxGeometry(1.2, 1.2, 24), dark, x, 9.1, 0);
[7, -7].forEach(z => { add(new THREE.BoxGeometry(1.2, 8, 1.2), alu, TF + 26, 4.6, z); add(new THREE.BoxGeometry(2.6, 0.5, 2.6), alu, TF + 26, 0.3, z); });
add(new THREE.CylinderGeometry(4.2, 4.2, 0.8, 24), dark, TF + 8, 9.6, 0);
// plachtová nástavba: podlaha, čelo, střecha, rám, zadní dveře, plachty
add(new THREE.BoxGeometry(TL + 0.6, 1.2, 25), alu, TM, 10.3, 0);
add(new THREE.BoxGeometry(TL, 0.35, 24.2), woodMat, TM, 11.02, 0);
const BH = 27.5, TOP = 11.2 + BH;
add(new THREE.BoxGeometry(0.8, BH, 25), paint, TF - 0.6, 11.2 + BH / 2, 0);                    // čelo
{ const r = add(new THREE.BoxGeometry(TL + 1.6, 0.6, 25.4), paint, TM, TOP + 0.3, 0); r.castShadow = false; }   // střecha (nestíní náklad)
[12.4, -12.4].forEach(z => { add(new THREE.BoxGeometry(TL + 1.6, 1.1, 0.7), alu, TM, TOP - 0.5, z);   // horní vedení plachty
  add(new THREE.BoxGeometry(1, BH, 1), alu, 26.3, 11.2 + BH / 2, z); add(new THREE.BoxGeometry(1, BH, 1), alu, TF - 0.1, 11.2 + BH / 2, z);
  for (let x = TF + TL / 4; x < 20; x += TL / 4) add(new THREE.BoxGeometry(0.7, BH, 0.5), alu, x, 11.2 + BH / 2, z * 0.985); });   // středové sloupky
add(new THREE.BoxGeometry(1, 1.1, 25.4), alu, 26.3, TOP - 0.5, 0);
// plachta: plátno se svislými přezkami a logem
const tarpTex = (() => {
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 512; const g = cv.getContext('2d');
  const paintIt = () => { g.fillStyle = '#E1D6C4'; g.fillRect(0, 0, 2048, 512);
    for (let x = 32; x < 2048; x += 64) { g.fillStyle = 'rgba(35,31,32,.10)'; g.fillRect(x - 1, 0, 2, 512); g.fillStyle = 'rgba(35,31,32,.55)'; g.fillRect(x - 5, 486, 10, 26); }
    if (logo) g.drawImage(logo, 706, 96, 636, 240);
    g.fillStyle = '#C9A46E'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 40px Archivo, Arial, sans-serif'; g.fillText('CO ŘEKNEME, PLATÍ.', 1024, 410); };
  let logo = null;
  paintIt(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (document.fonts) document.fonts.ready.then(() => { paintIt(); t.needsUpdate = true; dirty = true; });
  LOGO_B.then(im => { logo = im; paintIt(); t.needsUpdate = true; dirty = true; });
  return t; })();
const tarpMat = new THREE.MeshStandardMaterial({ map: tarpTex, roughness: 0.7, side: THREE.DoubleSide });
const tarpPlain = new THREE.MeshStandardMaterial({ color: 0xE1D6C4, roughness: 0.7, side: THREE.DoubleSide });
{ const far = new THREE.Mesh(new THREE.PlaneGeometry(TL, BH - 1.2), tarpPlain); far.position.set(TM, 11.2 + (BH - 1.2) / 2, -12.45); far.receiveShadow = true; truck.add(far); }
// přední plachta se shrnuje k čelu (kotva u čela)
const curtain = new THREE.Mesh(new THREE.PlaneGeometry(TL, BH - 1.2).translate(TL / 2, 0, 0), tarpMat);
curtain.position.set(TF, 11.2 + (BH - 1.2) / 2, 12.45); curtain.castShadow = true; truck.add(curtain);
// zadní dveře na pantech
const doors = [12.4, -12.4].map(z => { const g = new THREE.Group(); g.position.set(26.9, 11.2 + BH / 2, z); truck.add(g);
  add(new THREE.BoxGeometry(0.5, BH - 0.6, 12.2), paint, 0, 0, -Math.sign(z) * 6.15, g);
  add(new THREE.BoxGeometry(0.3, BH - 3, 0.5), alu, 0.35, 0, -Math.sign(z) * 9, g); return g; });
// zadní nárazník a světla, boční zábrany, nádrž
add(new THREE.BoxGeometry(1, 1.6, 24.6), dark, 26.4, 5.6, 0);
[9.6, -9.6].forEach(z => add(new THREE.BoxGeometry(0.4, 1.2, 3.6), tailM, 27, 5.6, z));
[12.2, -12.2].forEach(z => { add(new THREE.BoxGeometry(TL * 0.42, 0.8, 0.4), alu, TM - 4, 6.6, z); add(new THREE.BoxGeometry(TL * 0.42, 0.8, 0.4), alu, TM - 4, 4.6, z); });
// tahač: díly kabiny se staví na původních souřadnicích a pak se celé posunou před návěs
const CABX = TF - 9.5 + 29.5, cabStart = truck.children.length;
[4.2, -4.2].forEach(z => add(new THREE.BoxGeometry(40, 1.8, 2), dark, -30, 7.6, z));
add(new THREE.CylinderGeometry(2.6, 2.6, 9, 20).rotateZ(Math.PI / 2), alu, -22, 5.6, 9.4);
add(new THREE.CylinderGeometry(2.6, 2.6, 9, 20).rotateZ(Math.PI / 2), alu, -22, 5.6, -9.4);
// kabina: boční profil vytažený do šířky
{
  const s = new THREE.Shape();
  s.moveTo(-29.5, 6.5); s.lineTo(-29.5, 30); s.quadraticCurveTo(-29.5, 31.2, -30.8, 31.2); s.lineTo(-44, 31.2); s.quadraticCurveTo(-45.6, 31.2, -46, 29.8);
  s.lineTo(-48.4, 19.5); s.lineTo(-48.8, 8); s.quadraticCurveTo(-48.8, 6.5, -47.4, 6.5); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 23, bevelEnabled: true, bevelThickness: 0.7, bevelSize: 0.7, bevelSegments: 4, curveSegments: 8 }).translate(0, 0, -11.5);
  add(g, paint, 0, 0, 0);
}
{ const w = add(new THREE.BoxGeometry(0.35, 9.6, 21), glass, -47.55, 25, 0); w.rotation.z = -0.229; }   // čelní sklo
add(new THREE.BoxGeometry(2.4, 0.5, 23), dark, -46.6, 30.9, 0);                                         // clona
[12.25, -12.25].forEach(z => { add(new THREE.BoxGeometry(10.5, 7.6, 0.3), glass, -40.2, 24.8, z);       // boční okno
  add(new THREE.BoxGeometry(0.25, 16, 0.3), dark, -33.6, 19.5, z); add(new THREE.BoxGeometry(1.6, 0.4, 0.4), dark, -35.6, 19.2, z); // spára dveří, klika
  add(new THREE.BoxGeometry(0.5, 4.2, 0.5), dark, -46.4, 24, z * 1.07); add(new THREE.BoxGeometry(0.7, 3.8, 1.6), dark, -46.6, 25.5, z * 1.13); // zrcátko
  add(new THREE.BoxGeometry(5, 0.5, 1.6), dark, -40, 7.2, z * 0.98); });                                 // schůdek
for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.4, 0.7, 17), dark, -48.75, 11.2 + i * 1.5, 0);   // maska
add(new THREE.BoxGeometry(2.2, 3.2, 24.6), dark, -48, 6.2, 0);                                           // přední nárazník
[9.2, -9.2].forEach(z => add(new THREE.BoxGeometry(0.4, 1.5, 3.6), lampM, -49.15, 6.6, z));
// nápis na dveřích
{
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160;
  const g = cv.getContext('2d'); g.fillStyle = '#231F20'; g.textAlign = 'center'; g.textBaseline = 'middle';

  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -4 });
  const a = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 3.25), m); a.position.set(-40.4, 14.2, 12.24); truck.add(a);
  const b = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 3.25), m); b.position.set(-40.4, 14.2, -12.24); b.rotation.y = Math.PI; truck.add(b);
  LOGO_B.then(im => { g.clearRect(0, 0, 512, 160); g.drawImage(im, 58, 5, 396, 150); t.needsUpdate = true; dirty = true; });
}
for (let i = truck.children.length - 1; i >= cabStart; i--) truck.children[i].position.x += CABX;
const cabParts = truck.children.slice(cabStart), cabGuards = [];
// kola: tahač vpředu jednoduchá a hnací dvojmontáž, návěs tři nápravy
const wheels = [];
const lug = new THREE.CylinderGeometry(0.28, 0.28, 0.5, 6).rotateX(Math.PI / 2);
[[CABX - 40, 10.3, 3.2], [CABX - 40, -10.3, 3.2], [CABX - 13, 9.6, 5.6], [CABX - 13, -9.6, 5.6], [-3, 10.2, 3.8], [-3, -10.2, 3.8], [8.5, 10.2, 3.8], [8.5, -10.2, 3.8], [20, 10.2, 3.8], [20, -10.2, 3.8]].forEach(([x, z, wd]) => {
  const w = new THREE.Group(); w.position.set(x, 5, z); truck.add(w);
  const sg = Math.sign(z);
  add(new THREE.CylinderGeometry(5, 5, wd, 36).rotateX(Math.PI / 2), tire, 0, 0, 0, w);
  add(new THREE.CylinderGeometry(3.1, 3.1, 0.6, 28).rotateX(Math.PI / 2), rimM, 0, 0, sg * (wd / 2 - 0.1), w);
  add(new THREE.CylinderGeometry(1.1, 1.3, 0.9, 16).rotateX(Math.PI / 2), dark, 0, 0, sg * (wd / 2 + 0.2), w);
  for (let i = 0; i < 8; i++) add(lug, dark, Math.cos(i * Math.PI / 4) * 2.1, Math.sin(i * Math.PI / 4) * 2.1, sg * (wd / 2 + 0.25), w);
  wheels.push(w);
  // blatník
  const f = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, wd + 0.8, 24, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1d1b1a, roughness: 0.7, side: THREE.DoubleSide }));
  f.position.set(x, 5.2, z); if (x > CABX - 30) { truck.add(f); if (x < TF + 12) cabGuards.push(f); }
});

// ---------- postavy: jednoduché figury (výška asi 175 cm)
const skin = new THREE.MeshStandardMaterial({ color: 0xd9a983, roughness: 0.8 }), vest = new THREE.MeshStandardMaterial({ color: 0xd4e03a, roughness: 0.7 }),
  jeans = new THREE.MeshStandardMaterial({ color: 0x2c3442, roughness: 0.85 }), jacket = new THREE.MeshStandardMaterial({ color: 0x3b4a5c, roughness: 0.8 }), capM = new THREE.MeshStandardMaterial({ color: 0x23272b, roughness: 0.8 });
function person(top, seated) {
  const g = new THREE.Group(), A = (geo, m, x, y, z) => add(geo, m, x, y, z, g);
  if (seated) { [1.05, -1.05].forEach(z => { A(new THREE.BoxGeometry(4.4, 1.5, 1.5), jeans, -2, 0.2, z); A(new THREE.BoxGeometry(1.4, 4, 1.4), jeans, -4, -1.8, z); }); }
  else [1.05, -1.05].forEach(z => A(new THREE.BoxGeometry(1.5, 8.2, 1.5), jeans, 0, -4.1, z));
  A(new RoundedBoxGeometry(2.3, 6, 4.2, 2, 0.7), top, 0, 3.2, 0);
  [2.6, -2.6].forEach(z => { const a = A(new RoundedBoxGeometry(1.2, 5.4, 1.2, 2, 0.4), top, seated ? -1.6 : 0, seated ? 4 : 3.2, z); if (seated) a.rotation.z = -1.0; });
  A(new THREE.SphereGeometry(1.25, 16, 12), skin, 0, 7.6, 0);
  A(new THREE.CylinderGeometry(1.32, 1.32, 0.7, 16), capM, 0, 8.5, 0); A(new THREE.BoxGeometry(1.4, 0.2, 2), capM, -1.5, 8.2, 0);
  return g;
}
const driver = person(jacket, false); scene.add(driver);                       // řidič kamionu stojí u kabiny
const sorters = [person(vest, false), person(vest, false)]; sorters.forEach(s => scene.add(s));
sorters[0].position.set(SX - 22, 8.2, 62); sorters[0].rotation.y = 0.6; sorters[1].position.set(SX + 16, 8.2, 64); sorters[1].rotation.y = -0.8;


// ---------- hotové 3D modely (Sketchfab, CC Attribution), viz patička webu
const gltfLoader = new GLTFLoader(); gltfLoader.setMeshoptDecoder(MeshoptDecoder);
renderer.localClippingEnabled = true;
// načte model, zmenší, otočí, postaví na zem a vystředí v osách x a z
function loadModel(file, scale, rotY, done) {
  gltfLoader.load('mdl/' + file, g => { const o = g.scene, w = new THREE.Group(); o.scale.setScalar(scale); o.rotation.y = rotY; w.add(o);
    o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; } });
    const b = new THREE.Box3().setFromObject(w), c = b.getCenter(new THREE.Vector3()); o.position.set(-c.x, -b.min.y, -c.z);
    done(w, b.getSize(new THREE.Vector3()), o); dirty = true; });
}
const FORK_ROT = 0, FORK_DX = 5.2;
// ---------- vysokozdvižný vozík (vidlice míří ve směru −x modelu)
const fork = new THREE.Group(); scene.add(fork);
const redP = new THREE.MeshStandardMaterial({ color: 0xc8361f, roughness: 0.45, metalness: 0.2 });
const FL = 10;                                   // vzdálenost středu nákladu od osy vozíku
{
  const A = (g, m, x, y, z, par = fork) => add(g, m, x, y, z, par);
  A(new RoundedBoxGeometry(15, 6.5, 10.4, 3, 1.2), redP, 6.5, 6.2, 0);          // tělo
  A(new RoundedBoxGeometry(5, 8.5, 10.6, 3, 1.6), dark, 14.2, 6.6, 0);          // protizávaží
  A(new THREE.BoxGeometry(6, 1.2, 9.6), dark, 3.5, 3.2, 0);                     // podlaha
  A(new RoundedBoxGeometry(5, 2, 5.4, 2, 0.6), dark, 8.2, 10.4, 0);             // sedák
  A(new RoundedBoxGeometry(1.4, 6, 5.4, 2, 0.5), dark, 10.6, 13, 0);            // opěradlo
  { const c = A(new THREE.CylinderGeometry(0.35, 0.35, 6, 8), dark, 2.6, 11.5, 0); c.rotation.z = 0.5; const w = A(new THREE.TorusGeometry(1.5, 0.25, 8, 20), dark, 4.1, 14.2, 0); w.rotation.y = Math.PI / 2; w.rotation.x = 0.5; }
  [[0.5, 4.9], [0.5, -4.9], [11.5, 4.9], [11.5, -4.9]].forEach(([x, z]) => A(new THREE.BoxGeometry(0.7, 13.5, 0.7), dark, x, 15.6, z));   // ochranný rám
  A(new THREE.BoxGeometry(12.4, 0.5, 10.6), dark, 6, 22.5, 0);
  for (let z = -3.6; z <= 3.6; z += 1.8) A(new THREE.BoxGeometry(12, 0.3, 0.3), dark, 6, 22.9, z);
  [3.7, -3.7].forEach(z => { A(new THREE.BoxGeometry(1.3, 24, 1.5), dark, -3.6, 13.4, z); });                                      // stožár
  A(new THREE.BoxGeometry(1, 1, 8.8), dark, -3.6, 25, 0); A(new THREE.BoxGeometry(1, 1, 8.8), dark, -3.6, 8, 0);
  const tg = new THREE.CylinderGeometry(3.3, 3.3, 2.6, 28).rotateX(Math.PI / 2), tg2 = new THREE.CylinderGeometry(2.6, 2.6, 2.2, 24).rotateX(Math.PI / 2);
  const hg = new THREE.CylinderGeometry(1.5, 1.5, 2.8, 16).rotateX(Math.PI / 2);
  [[-0.5, 5.2, tg], [-0.5, -5.2, tg], [12, 4.6, tg2], [12, -4.6, tg2]].forEach(([x, z, g]) => { A(g, tire, x, g === tg ? 3.3 : 2.6, z); A(hg, redP, x, g === tg ? 3.3 : 2.6, z); });
  A(new THREE.BoxGeometry(0.5, 0.8, 1.6), lampM, -3.2, 20, 5.4);
}
{ const op = person(vest, true); op.position.set(8.6, 11.6, 0); fork.add(op); }                 // obsluha vozíku
// nosič vidlic a vidlice (jezdí nahoru a dolů)
const carriage = new THREE.Group(); fork.add(carriage);
add(new THREE.BoxGeometry(0.8, 5, 9.4), dark, -4.7, 2.6, 0, carriage);
[4.2, -4.2, 0].forEach(z => add(new THREE.BoxGeometry(0.4, 8, 0.5), dark, -4.9, 7, z, carriage)); add(new THREE.BoxGeometry(0.4, 0.5, 9), dark, -4.9, 11, 0, carriage);   // opěrná mříž
[2.7, -2.7].forEach(z => add(new THREE.BoxGeometry(11.5, 0.45, 1.3), alu, -10.4, 0, z, carriage));

// model tahače nahradí moji kabinu, rám tahače a jeho kola
const TRUCK_ROT = -Math.PI / 2;
const brandPaint = new THREE.MeshPhysicalMaterial({ color: 0x2b2725, roughness: 0.32, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.12 });   // barva loga
loadModel('tahac-man-tgx-devpoly3d.glb', 1.17, TRUCK_ROT, (w, size, o) => { cabParts.forEach(c => (c.visible = false)); cabGuards.forEach(c => (c.visible = false)); wheels.slice(0, 4).forEach(c => (c.visible = false));
  o.traverse(m => { if (m.isMesh && m.material && m.material.name === 'Grey') m.material = brandPaint; });      // modrý lak → barva loga
  // přední kola modelu jsou natočená: najdu otočení, při kterém stojí rovně
  ['Object_3001', 'Object_3002'].forEach(n => { const nd = o.getObjectByName(n); if (!nd) return; const e0 = nd.rotation.clone(); let best = 1e9, be = e0.clone();
    ['x', 'y', 'z', null].forEach(ax => { nd.rotation.copy(e0); if (ax) nd.rotation[ax] = 0; w.updateMatrixWorld(true); const s = new THREE.Box3().setFromObject(nd).getSize(new THREE.Vector3()), v = Math.min(s.x, s.z); if (v < best - 0.01) { best = v; be = nd.rotation.clone(); } });
    nd.rotation.copy(be); });
  w.position.set(TF + 14 - size.x / 2, 0, 0); truck.add(w); truck.updateMatrixWorld(true);
  // kola návěsu: tři kopie zadní nápravy z modelu tahače
  const ax = o.getObjectByName('Object_3');
  if (ax) { const cx = new THREE.Box3().setFromObject(ax).getCenter(new THREE.Vector3()).x - truck.position.x;
    [-3, 8.5, 20].forEach(x => { const c = ax.clone(); ax.parent.add(c); truck.attach(c); c.position.x += x - cx; });
    wheels.slice(4).forEach(c => (c.visible = false)); } });

// model haly nahradí moje kvádry u zákazníka i v třídírně (ta je ztmavená do antracitu)
const HALL_SCALE = 41, HALL_ROT = Math.PI / 2;
HALLS.forEach(H => loadModel('hala.glb', HALL_SCALE, HALL_ROT, (w, size, o) => { H.g.visible = false;
  if (H.own) o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.multiplyScalar(0.4); } });
  w.position.set(H.ox - 10, 0, -66 - size.z / 2); scene.add(w); }));

// model vozíku: tělo a stožár z hotového modelu, vidlice zůstávají moje, aby se mohly zvedat
const forkOwn = fork.children.filter(c => c !== carriage);
const forkClip = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0); let forkModel = null;
loadModel('vozik-forklift-tasraven.glb', 0.162, FORK_ROT, (w, size, o) => { forkOwn.forEach(c => (c.visible = false)); w.position.set(FORK_DX, 0, 0); fork.add(w); forkModel = w;
  o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.clippingPlanes = [forkClip]; m.material.clipShadows = true; } }); });
const FORK_CLIP_X = -4.9;      // před touto rovinou (směrem k vidlicím) se model ořízne


// skutečné postavy (skeny lidí) místo figurek z kvádrů
function realPerson(grp, file, scale, yoff, t) {
  gltfLoader.load('mdl/' + file, g => { const o = g.scene, w = new THREE.Group();
    o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; } });
    if (g.animations.length) { const mx = new THREE.AnimationMixer(o); mx.clipAction(g.animations[0]).play(); mx.setTime(t || 0.5); grp.userData.mx = mx; grp.userData.dur = g.animations[0].duration; }
    grp.children.forEach(c => (c.visible = false));
    o.scale.multiplyScalar(scale); w.add(o); w.rotation.y = PERSON_ROT; w.position.y = -8.2 + yoff; grp.add(w); dirty = true; });
}
const PERSON_ROT = -Math.PI / 2;
realPerson(driver, 'postava-civil.glb', 0.094, 0.05, 0.9);
sorters.forEach(s => realPerson(s, 'postava-delnik.glb', 9.2, 8.74));

// ---------- animace
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const outC = t => 1 - Math.pow(1 - t, 3), inC = t => t * t * t;
const seg = (p, a, b) => clamp((p - a) / (b - a));
const T_IN = [0.19, 0.29], T_OPEN = [0.29, 0.315], T_LOAD = 0.32, T_CLOSE = [0.47, 0.50], T_OUT = [0.50, 0.58];
// nakládka: první tři jízdy vozíku v klidném tempu, zbytek zrychleně, ať nikoho nezdržuje
const TS = [], TD = []; { let t = T_LOAD; for (let n = 0; n < STACKS; n++) { const d = n < 3 ? 0.019 : 0.0042; TS.push(t); TD.push(d); t += d; } }
const T_LOADED = TS[STACKS - 1] + TD[STACKS - 1];
const P_SW = 0.585, S0 = 0.60, S1 = 0.93;      // střih do třídírny a průběh třídění
// klidná kamera: jedna kompozice, pomalé otáčení. [p, theta, phi, vzdálenost, cíl x, y, z]
const CAM = [
  [0.00, 0.34, 0.13, 66, -4, 11, 53],     // detail: značky na špalících, chybějící díly
  [0.10, 0.52, 0.36, 285, -10, 8, 26],
  [0.19, 0.50, 0.38, 330, -30, 9, 10],
  [0.47, 0.42, 0.40, 330, -30, 9, 10],
  [0.5849, 0.48, 0.42, 330, -12, 9, 10],
  [0.5851, 0.40, 0.52, 372, SX - 2, 6, 62],   // třídírna
  [1.00, 0.20, 0.58, 356, SX - 2, 6, 66],
];
function camAt(p) {
  let i = 0; while (i < CAM.length - 2 && p > CAM[i + 1][0]) i++;
  const a = CAM[i], b = CAM[i + 1], k = seg(p, a[0], b[0]), e = k * k * (3 - 2 * k);
  return a.map((v, j) => v + (b[j] - v) * e);
}
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
const sp = new THREE.Vector3();
let narrow = false, loaded = 0;

// polohy vozíku: nabírání u stohu (čelem k −z), skládání u zádi kamionu (čelem k −x), parkování
const PARK = { x: 46, z: 4, a: -Math.PI / 2 };
const pick = n => { const s = stacks[ORDER[n]]; return { x: s.yard.x, z: s.yard.z + FL, a: -Math.PI / 2 }; };
const drop = n => { const s = stacks[ORDER[n]]; return { x: 20.5 + FL, z: s.slot.z + TZ, a: 0 }; };
const smooth = t => t * t * (3 - 2 * t);
// jízda od stohu k zádi: vycouvat, otočit, najet rovně
function path(A, B, s, out) {
  const x1 = A.x, z1 = A.z + 18, x2 = B.x + 26, z2 = B.z, u = 1 - s;
  out.x = u * u * u * A.x + 3 * u * u * s * x1 + 3 * u * s * s * x2 + s * s * s * B.x;
  out.z = u * u * u * A.z + 3 * u * u * s * z1 + 3 * u * s * s * z2 + s * s * s * B.z;
  out.a = A.a + (B.a - A.a) * smooth(clamp((s - 0.15) / 0.7));
  return out;
}
const pose = { x: 0, z: 0, a: 0 }, tmp = { x: 0, z: 0, a: 0 };
const U_LIFT = 0.12, U_DRIVE = 0.58, U_PLACE = 0.68;

function sortUpdate(p) {
  const s = seg(p, S0, S1);
  CNT_GR[0] = CNT_GR[1] = CNT_GR[2] = CNT_GR[3] = 0;
  for (let g = 0; g < N; g++) {
    const d = SORT[g], k = ease(clamp((s - d.t) / 0.12)), hide = HIDE[g];
    if (k >= 1) CNT_GR[d.gr]++;
    v.set(d.sx + (d.dx - d.sx) * k, d.sy + (d.dy - d.sy) * k + Math.sin(Math.PI * k) * (7 + Math.abs(d.dy - d.sy) * 0.25), d.sz + (d.dz - d.sz) * k);
    q.setFromAxisAngle(up, d.sa + (d.da - d.sa) * k);
    m4.compose(v, q, d.sc);
    put(g, m4);
  }
  for (let i = 0; i < STACKS * 6; i++) STRAP.setMatrixAt(i, ZERO);
}
function update(p) {
  // kamion
  const kin = outC(seg(p, ...T_IN)), kout = inC(seg(p, ...T_OUT));
  const tx = 440 * (1 - kin) + 440 * kout;      // odjíždí couváním, kudy přijel
  const sorting = p >= P_SW;
  truck.position.x = sorting ? SX + 34 : tx;
  driver.visible = !sorting && kin >= 1 && kout <= 0; driver.position.set(CABX - 36, 8.2, TZ + 21); driver.rotation.y = -Math.PI / 2 - 0.3;
  wheels.forEach(w => (w.rotation.z = -tx / 5));
  const open = sorting ? 1 : ease(seg(p, ...T_OPEN)) * (1 - ease(seg(p, ...T_CLOSE)));
  curtain.scale.x = 1 - open * 0.9;
  doors[0].rotation.y = -2.95 * open; doors[1].rotation.y = 2.95 * open;

  // vozík: která jízda právě běží
  let n = STACKS, u = 0;
  if (p < T_LOADED) { n = 0; while (n < STACKS - 1 && p >= TS[n] + TD[n]) n++; u = clamp((p - TS[n]) / TD[n]); if (p < T_LOAD) n = -1; }
  let fy = 0.3;
  if (p < T_LOAD) {                                   // před nakládkou: z parkoviště k prvnímu stohu
    const k = ease(seg(p, T_OPEN[0] - 0.02, T_LOAD)), P0 = pick(0);
    pose.x = PARK.x + (P0.x - PARK.x) * k; pose.z = PARK.z + (P0.z - PARK.z) * k; pose.a = PARK.a;
  } else if (n >= STACKS) { pose.x = PARK.x; pose.z = PARK.z; pose.a = PARK.a; }
  else if (u < U_LIFT) { Object.assign(pose, pick(n)); fy = 0.3 + 2 * ease(u / U_LIFT); }
  else if (u < U_DRIVE) { const s = ease((u - U_LIFT) / (U_DRIVE - U_LIFT)); path(pick(n), drop(n), s, pose); fy = 2.3 + (BED + 0.9 - 2.3) * smooth(clamp((s - 0.55) / 0.4)); }
  else if (u < U_PLACE) { Object.assign(pose, drop(n)); fy = BED + 0.9 - 0.6 * ease((u - U_DRIVE) / (U_PLACE - U_DRIVE)); }
  else { const s = ease((u - U_PLACE) / (1 - U_PLACE)); path(n + 1 < STACKS ? pick(n + 1) : PARK, drop(n), 1 - s, pose); fy = BED + 0.3 - (BED) * smooth(clamp(s / 0.6)); }
  if (sorting) { pose.x = SX + 92; pose.z = 4; pose.a = -Math.PI / 2; fy = 0.3; }
  fork.position.set(pose.x, 0, pose.z); fork.rotation.y = pose.a; carriage.position.y = fy;
  { const nx = Math.cos(pose.a), nz = -Math.sin(pose.a); forkClip.normal.set(nx, 0, nz); forkClip.constant = -(nx * (pose.x + FORK_CLIP_X * nx) + nz * (pose.z + FORK_CLIP_X * nz)); }
  key.position.set((sorting ? SX : 0) - 70, 120, 90); key.target.position.set(sorting ? SX : 0, 0, sorting ? 30 : 0); key.target.updateMatrixWorld();

  // stohy
  loaded = 0;
  if (sorting) sortUpdate(p); else
  for (let m = 0; m < STACKS; m++) {
    const i = ORDER[m], s = stacks[i];
    let yaw = s.yaw, tight = 0;
    if (m > n || p < T_LOAD) sp.set(s.yard.x, 0, s.yard.z);                                       // čeká na dvoře
    else if (m < n || u >= U_PLACE) {                                                              // na korbě, dojíždí na místo
      const k = m < n ? 1 : ease((u - U_PLACE) / (1 - U_PLACE));
      sp.set(tx + 20.5 + (s.slot.x - 20.5) * k, BED, s.slot.z + TZ); yaw += Math.PI / 2; tight = 1; if (k >= 1) loaded += s.h;
    } else {                                                                                       // na vidlicích
      sp.set(pose.x - FL * Math.cos(pose.a), Math.max(0, fy - 0.3), pose.z + FL * Math.sin(pose.a));
      if (u >= U_DRIVE) sp.y = BED + 0.6 * (1 - ease((u - U_DRIVE) / (U_PLACE - U_DRIVE)));
      yaw += pose.a + Math.PI / 2; tight = clamp((u - U_LIFT) * 6);
    }
    {
      const H = s.h * s.ph, hz = 4.2 * s.sc.z;
      q.setFromAxisAngle(up, yaw); sm.compose(sp, q, one);
      [-3.1, 3.1].forEach((x0, e) => [[x0, H / 2, hz, 0.15, H, 0.04], [x0, H / 2, -hz, 0.15, H, 0.04], [x0, H + 0.02, 0, 0.15, 0.04, hz * 2 + 0.04]].forEach((a, b) => {
        sl.compose(sv.set(a[0], a[1], a[2]), sq0, ss.set(a[3], a[4], a[5])); STRAP.setMatrixAt(i * 6 + e * 3 + b, pm.multiplyMatrices(sm, sl)); }));
    }
    for (let j = 0; j < s.h; j++) {
      const [jx, jz, jr] = s.jit[j], f = 1 - tight * 0.5, g = s.base + j, hide = HIDE[g];
      q.setFromAxisAngle(up, yaw + jr * f);
      v.set(sp.x + jx * f, sp.y + j * s.ph, sp.z + jz * f);
      m4.compose(v, q, s.sc);
      put(g, m4);
    }
  }
  ALL.forEach(m => (m.instanceMatrix.needsUpdate = true)); STRAP.instanceMatrix.needsUpdate = true;
  // kamera
  const c = camAt(p), d = c[3] * (narrow ? 2.1 : 1);
  const ty = c[5] + (narrow ? 6 : 0);
  camera.position.set(c[4] + d * Math.sin(c[1]) * Math.cos(c[2]), ty + d * Math.sin(c[2]), c[6] + d * Math.cos(c[1]) * Math.cos(c[2]));
  camera.lookAt(c[4], ty, c[6]);
}

// ---------- vrstva s textem
const CH = [0, 0.10, 0.19, 0.585, 1.01];
let lastCh = -1, lastShow = -2;
function overlay(p) {
  const ch = CH.findIndex((a, i) => p >= a && p < CH[i + 1]);
  const show = ch === 0 && p < 0.06 ? -1 : ch;        // karta kroku 01 najede až po úvodním detailu
  if (show !== lastShow) { chaps.forEach((el, i) => el.classList.toggle('on', i === show)); lastShow = show; }
  if (ch !== lastCh) { sbs.forEach((el, i) => { el.classList.toggle('on', i === ch); el.classList.toggle('done', i < ch); }); lastCh = ch; }
  sbFill.forEach((el, i) => (el.style.width = clamp((p - CH[i]) / (Math.min(CH[i + 1], 1) - CH[i])) * 100 + '%'));
  // 04: živé počty v protokolu, střih do třídírny, platba
  const srt = p >= P_SW, a = srt ? CNT_GR[0] : 0, b = srt ? CNT_GR[1] : 0, c = srt ? CNT_GR[2] : 0, o = srt ? CNT_GR[3] : 0;
  $('cA').textContent = a; $('cB').textContent = b; $('cC').textContent = c; $('cO').textContent = o; $('cT').textContent = a + b + c + o;
  $('pay').classList.toggle('on', p > 0.945);
  $('sfade').style.opacity = clamp(1 - Math.abs(p - P_SW) / 0.022);
}

let progress = QP !== null ? +QP : 0, shown = progress, last = 0, visible = true, lastW = 0, lastH = 0;
function resize() {
  const w = stick.clientWidth, h = stick.clientHeight;
  if (w === lastW && h === lastH) return;
  lastW = w; lastH = h; narrow = w < 760;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  if (narrow) camera.setViewOffset(w, h, 0, -h * 0.2, w, h); else camera.setViewOffset(w, h, -w * 0.2, -h * 0.02, w, h);
  scene.fog.near = narrow ? 700 : 330; scene.fog.far = narrow ? 1400 : 720; camera.far = narrow ? 1800 : 1000; // scéna vpravo, text vlevo
  camera.updateProjectionMatrix(); dirty = true;
}
function readScroll() {
  if (QP !== null) return;
  const r = section.getBoundingClientRect();
  progress = clamp(-r.top / (r.height - innerHeight));
  visible = r.bottom > -100 && r.top < innerHeight + 100;
}
function draw() { update(shown); overlay(shown); renderer.render(scene, camera); dirty = false; }
// nápověda ke scrollování: objeví se, když člověk v příběhu chvíli stojí, a zmizí při pohybu
const cue = $('scue'); let lastMove = performance.now(), lastP = -1;
function cueTick(now) {
  if (!cue || QP !== null) return;
  if (Math.abs(progress - lastP) > 0.0008) { lastP = progress; lastMove = now; cue.classList.remove('on'); return; }
  const r = section.getBoundingClientRect(), inside = r.top <= 4 && r.bottom >= innerHeight - 4;
  cue.classList.toggle('on', inside && progress < 0.975 && now - lastMove > (progress < 0.02 ? 1200 : 3500));
}
function frame(now) {
  requestAnimationFrame(frame);
  resize(); readScroll(); cueTick(now);
  if (!visible) return;
  const dt = Math.min(64, now - last); last = now;
  const next = shown + (progress - shown) * (1 - Math.exp(-dt / 120));
  if (Math.abs(next - shown) > 0.00005 || dirty) { shown = Math.abs(progress - next) < 0.0002 ? progress : next; draw(); }
}
// kliknutím na krok v liště se stránka posune na jeho místo v příběhu
const JUMP = [0.075, 0.15, 0.40, 0.985];
sbs.forEach((el, i) => el.addEventListener('click', () => {
  const top = section.getBoundingClientRect().top + scrollY;
  scrollTo({ top: top + JUMP[i] * (section.offsetHeight - innerHeight), behavior: 'smooth' });
}));
window.__story = p => { progress = shown = p; resize(); draw(); return loaded; };
resize(); draw();
requestAnimationFrame(frame);
