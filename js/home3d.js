// 3D příběh pro soukromníky: palety za garáží → vozík → náš areál → přebrání → hotovost.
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
const CNT_FIX = 0;

const unit = new THREE.BoxGeometry(1, 1, 1);
const stampMat = f => new THREE.MeshStandardMaterial({ map: tex(f), roughness: 0.95, color: 0xf7ead2 });
const epalM = stampMat('block_epal.jpg'), centM = stampMat('block_center.jpg');
const MAXP = 16, PH = 1.44;
const mk = (mat, n) => { const m = new THREE.InstancedMesh(unit, mat, MAXP * n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
const M_B = mk(woodMat, CNT[0]);
const M_CE = mk([chipMat, chipMat, chipMat, chipMat, epalM, epalM], CNT[1]), M_CP = mk(chipMat, CNT[1]);
const M_ME = mk([chipMat, chipMat, chipMat, chipMat, centM, centM], CNT[2]), M_MP = mk(chipMat, CNT[2]);
const ALL = [M_B, M_CE, M_CP, M_ME, M_MP];
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0), pm = new THREE.Matrix4();
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---------- palety podle kalkulačky (nebo ukázkových 12)
// skupiny po přebrání: 0 světlé, 1 tmavé, 2 k opravě, 3 ostatní
const SPEC = {
  'eur-a': { tone: [0xfff0d6, 0xf6e3c2, 0xf9e8cc], eur: 1, grp: 0 },
  'eur-b': { tone: [0xcaa97c, 0xb7996f, 0xc2a37a, 0xa88c69], eur: 1, grp: 1 },
  'eur-x': { tone: [0xa88c69, 0x9a8e80, 0x8b7559, 0x95876f], eur: 1, grp: 2, dmg: 1 },
  'std-s': { tone: [0xf6e3c2, 0xe9d3ad], sc: [1, 0.92, 1], grp: 3 },
  'std-w': { tone: [0xf9e8cc, 0xecd9b6], sc: [1, 0.8, 1], grp: 3 },
  'std-x': { tone: [0xcaa97c, 0xb7996f], sc: [1, 0.85, 1], grp: 3, dmg: 1 },
  'p1210': { tone: [0xf6e3c2, 0xdcbf94], sc: [1, 1, 1.25], grp: 3 },
  'p1210-x': { tone: [0xb7996f, 0xa88c69], sc: [1, 1, 1.25], grp: 3, dmg: 1 },
  'cp3': { tone: [0xf6e3c2, 0xdcbf94], sc: [0.95, 1, 1.42], grp: 3 },
  'cp3-x': { tone: [0xb7996f, 0xa88c69], sc: [0.95, 1, 1.42], grp: 3, dmg: 1 },
  'ctv': { tone: [0xf6e3c2, 0xdcbf94], sc: [0.92, 1, 1.38], grp: 3 },
  'ctv-x': { tone: [0xb7996f, 0xa88c69], sc: [0.92, 1, 1.38], grp: 3, dmg: 1 },
};
const SAMPLE = { 'eur-a': 6, 'eur-b': 3, 'eur-x': 2, 'std-s': 1 };
const SX = -900;                                  // posun našeho areálu
const HOME_PILE = [[-30, -11], [-16.5, -11.4]];   // dva stohy u garáže
let TR_X = [39.8, 48.2], TR_Y = 5.75;            // místa na přívěsu (vůči autu); palety delší stranou napříč
const DROP = [[SX + 35.6, 56], [SX + 22, 56]];     // první složený stoh (zadní z vozíku) jde dál, druhý se postaví před něj, takže vozík přes nic nejede
const PILE_X = [SX - 10, SX + 4, SX + 18, SX + 32], PILE_Z = 82;
let P = [], NP = 0, total = 0, sample = true, GCOUNT = [0, 0, 0, 0];
const col = new THREE.Color(), outerIdx = PARTS.map((p, i) => (p.outer ? i : -1)).filter(i => i >= 0);
function setPallets() {
  const c = window.__calc, has = c && c.count > 0, src = has ? c.qty : SAMPLE;
  sample = !has; total = has ? c.total : 0;
  const ids = []; Object.keys(SPEC).forEach(id => { for (let i = 0; i < (src[id] || 0); i++) ids.push(id); });
  // promíchat, ať nejsou na hromadě seřazené, ale pořád stejně
  seed = 11; for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  ids.length = Math.min(ids.length, MAXP); NP = ids.length;
  const h0 = Math.ceil(NP / 2); P = []; GCOUNT = [0, 0, 0, 0];
  const pileY = [0, 0], trY = [0, 0], grpY = [0, 0, 0, 0];
  // i = pořadí nakládání: bere se shora z hromady, na vozík se skládá odspodu
  const hs = ids.map(id => PH * (SPEC[id].sc ? SPEC[id].sc[1] : 1));
  const pileH = [hs.slice(0, h0).reduce((a, b) => a + b, 0), hs.slice(h0).reduce((a, b) => a + b, 0)];
  ids.forEach((id, i) => { const S = SPEC[id], st = i < h0 ? 0 : 1, ph = hs[i];
    pileY[st] += ph; const hy = pileH[st] - pileY[st];
    const d = { id, st, sc: new THREE.Vector3(...(S.sc || [1, 1, 1])), ph, eur: !!S.eur, grp: S.grp, hide: 0,
      hx: HOME_PILE[st][0] + (rnd() - .5) * 0.9, hy, hz: HOME_PILE[st][1] + (rnd() - .5) * 0.9, ha: (rnd() - .5) * 0.22,
      ty: trY[st], ja: (rnd() - .5) * 0.04 };
    trY[st] += ph;
    if (S.dmg) { const w = rnd(); if (w < 0.75) d.hide |= 1 << outerIdx[Math.floor(rnd() * outerIdx.length)]; if (w > 0.5) d.hide |= 1 << (14 + Math.floor(rnd() * 5)); }
    const tone = S.tone[Math.floor(rnd() * S.tone.length)];
    PARTS.forEach(Q => { col.setHex(tone).multiplyScalar(1.02 - rnd() * (S.grp ? 0.24 : 0.13)); if (Q.t) col.lerp(new THREE.Color(0xd9c9ad), 0.35);
      const idx = i * CNT[Q.t] + Q.i; if (Q.t === 0) M_B.setColorAt(idx, col); else if (Q.t === 1) { M_CE.setColorAt(idx, col); M_CP.setColorAt(idx, col); } else { M_ME.setColorAt(idx, col); M_MP.setColorAt(idx, col); } });
    P.push(d); });
  // třídění: shora ze složených stohů na hromádky podle skupiny
  let o = 0; const inSt = [0, 0]; P.forEach(d => inSt[d.st]++); [1, 0].forEach(st => { let si = 0; for (let i = NP - 1; i >= 0; i--) { const d = P[i]; if (d.st !== st) continue;
    d.so = o++; d.si = si++ / Math.max(1, inSt[st]); d.gy = grpY[d.grp]; grpY[d.grp] += d.ph; GCOUNT[d.grp]++; d.ga = (rnd() - .5) * 0.05; } });
  STACK_H[0] = trY[0]; STACK_H[1] = trY[1];
  ALL.forEach(m => { if (m.instanceColor) m.instanceColor.needsUpdate = true; });
  dirty = true;
}
const STACK_H = [0, 0];
function put(i, M) {
  const d = P[i];
  for (let k = 0; k < PARTS.length; k++) { const Q = PARTS[k], gone = !d || (d.hide >> k & 1), idx = i * CNT[Q.t] + Q.i;
    if (!gone) pm.multiplyMatrices(M, Q.L);
    if (Q.t === 0) M_B.setMatrixAt(idx, gone ? ZERO : pm);
    else if (Q.t === 1) { M_CE.setMatrixAt(idx, !gone && d.eur ? pm : ZERO); M_CP.setMatrixAt(idx, !gone && !d.eur ? pm : ZERO); }
    else { M_ME.setMatrixAt(idx, !gone && d.eur ? pm : ZERO); M_MP.setMatrixAt(idx, !gone && !d.eur ? pm : ZERO); } }
}

const HOME_PROPS = []; let HOME_HALL = null;
// ---------- doma: trávník, příjezd, garáž, strom
{
  const lawn = new THREE.Mesh(new THREE.CircleGeometry(330, 40), new THREE.MeshStandardMaterial({ map: phTex('grass_diff.jpg', 10, 10, true), color: 0xd8f0a8, roughness: 1 })); lawn.rotation.x = -Math.PI / 2; lawn.position.y = 0.03; lawn.receiveShadow = true; scene.add(lawn);
  const drive = new THREE.Mesh(new THREE.PlaneGeometry(700, 34), new THREE.MeshStandardMaterial({ color: 0xbfb9ae, roughness: 0.95 })); drive.rotation.x = -Math.PI / 2; drive.position.set(0, 0.06, 24); drive.receiveShadow = true; scene.add(drive);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(74, 30), new THREE.MeshStandardMaterial({ color: 0xc9c3b8, roughness: 0.95 })); pad.rotation.x = -Math.PI / 2; pad.position.set(4, 0.05, -4); pad.receiveShadow = true; scene.add(pad);
  const wall = new THREE.MeshStandardMaterial({ color: 0xece4d6, roughness: 0.9 }), roofM = new THREE.MeshStandardMaterial({ color: 0x5b3f33, roughness: 0.8 });
  const B = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); HOME_PROPS.push(o); return o; };
  B(new THREE.BoxGeometry(62, 27, 44), wall, 10, 13.5, -41);                                   // garáž
  { const r = B(new THREE.CylinderGeometry(0.1, 34, 14, 4, 1), roofM, 10, 34, -41); r.rotation.y = Math.PI / 4; r.scale.set(1.05, 1, 0.75); }
  const door = (() => { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#8d949b'; g.fillRect(0, 0, 64, 128); for (let y = 0; y < 128; y += 16) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, y, 64, 2); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  B(new THREE.BoxGeometry(28, 21, 0.6), new THREE.MeshStandardMaterial({ map: door, roughness: 0.6, metalness: 0.3 }), 20, 10.5, -18.8);
  B(new THREE.BoxGeometry(110, 24, 3), new THREE.MeshStandardMaterial({ color: 0x4f6b3a, roughness: 1 }), -80, 7, -52).scale.y = 0.6;   // živý plot
  [[-62, -30, 1], [70, -44, 1.25], [96, -8, 0.9]].forEach(([x, z, s]) => { B(new THREE.CylinderGeometry(1.4, 1.8, 14 * s, 8), new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 1 }), x, 7 * s, z);
    B(new THREE.SphereGeometry(11 * s, 14, 10), new THREE.MeshStandardMaterial({ color: 0x5d7f43, roughness: 1 }), x, 20 * s, z); });
}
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
const LOW = innerWidth < 760;      // na mobilu zůstává jednodušší kulisa kvůli výkonu
// ---------- náš areál: hala s logem, brána, stohy palet
{
  const rib = (() => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = '#343a40'; g.fillRect(0, 0, 256, 64);
    for (let x = 0; x < 256; x += 16) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, 0, 3, 64); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x + 3, 0, 2, 64); }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 1); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const hall = new THREE.Mesh(new THREE.BoxGeometry(330, 44, 80), new THREE.MeshStandardMaterial({ map: rib, roughness: 0.6, metalness: 0.35 })); hall.position.set(SX - 10, 22, -86); hall.castShadow = hall.receiveShadow = true; scene.add(hall); HOME_HALL = hall;
  { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 386; const g = cv.getContext('2d'); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    LOGO_W.then(im => { g.drawImage(im, 0, 0, 1024, 386); t.needsUpdate = true; dirty = true; });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(58, 21.9), new THREE.MeshBasicMaterial({ map: t, transparent: true })); m.position.set(SX + 30, 24, -45.6); scene.add(m);
    // brána s logem na příjezdu
    const post = new THREE.MeshStandardMaterial({ color: 0x23272b, roughness: 0.6, metalness: 0.4 });
    [[4], [44]].forEach(([z]) => { const p = new THREE.Mesh(new THREE.BoxGeometry(2.4, 30, 2.4), post); p.position.set(SX + 150, 15, z); p.castShadow = true; scene.add(p); });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.4, 9, 42.4), post); beam.position.set(SX + 150, 31, 24); beam.castShadow = true; scene.add(beam);
    const s2 = new THREE.Mesh(new THREE.PlaneGeometry(20, 7.55), new THREE.MeshBasicMaterial({ map: t, transparent: true })); s2.rotation.y = Math.PI / 2; s2.position.set(SX + 151.3, 31, 24); scene.add(s2); }
  const layer = (() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 512; const g = cv.getContext('2d'); let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 16; i++) { const y = i * 32, v = 150 + r() * 80 | 0; g.fillStyle = `rgb(${v + 20},${v - 8},${v - 60})`; g.fillRect(0, y, 128, 32); g.fillStyle = '#2b2118'; g.fillRect(0, y + 6, 128, 20); g.fillStyle = `rgb(${v},${v - 28},${v - 78})`; [2, 54, 106].forEach(x => g.fillRect(x, y + 6, 20, 20)); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const spots = [];
  for (let x = -170; x <= -70; x += 14.5) for (let z = -28; z <= 66; z += 10.2) spots.push([x, z]);
  for (let x = -54; x <= 120; x += 14.5) for (let z = -28; z <= -18; z += 10.2) spots.push([x, z]);
  const real = LOW ? [] : spots.splice(0, spots.length);     // na počítači jsou všechny stohy ze skutečných palet
  const bg = new THREE.InstancedMesh(new THREE.BoxGeometry(12, 1, 8), new THREE.MeshStandardMaterial({ map: layer, roughness: 0.9 }), Math.max(1, spots.length)); bg.count = spots.length;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), c2 = new THREE.Color(); let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  spots.forEach(([x, z], i) => { const hh = (10 + Math.floor(r() * 9)) * 1.44; Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (r() - .5) * 0.06);
    M.compose(new THREE.Vector3(SX + x + (r() - .5), hh / 2, z + (r() - .5)), Q, new THREE.Vector3(1, hh, 1)); bg.setMatrixAt(i, M); bg.setColorAt(i, c2.setScalar(0.72 + r() * 0.28)); });
  bg.castShadow = bg.receiveShadow = true; scene.add(bg);
  if (real.length) {   // stohy ze skutečných palet (prkna a špalíky), namíchané odstíny, různé výšky
    const bake = t => { const list = PARTS.filter(P => (t ? P.t > 0 : P.t === 0)).map(P => { const g = new THREE.BoxGeometry(...P.s).translate(...P.p);
        const k = 0.8 + r() * 0.2, c = new Float32Array(g.attributes.position.count * 3).fill(k); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; });
      const m = merge(list), colr = []; list.forEach(g => colr.push(...g.attributes.color.array)); m.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3)); return m; };
    const hs = real.map(() => 9 + Math.floor(r() * 9)), tot = hs.reduce((a, b) => a + b, 0);
    const wm = woodMat.clone(); wm.vertexColors = true; const cm = chipMat.clone(); cm.vertexColors = true;
    const rb = new THREE.InstancedMesh(bake(0), wm, tot), rk = new THREE.InstancedMesh(bake(1), cm, tot);
    const tones = [0xfff0d6, 0xf6e3c2, 0xf9e8cc, 0xdcbf94, 0xcaa97c, 0xd3b58b, 0xc2a37a, 0xb7996f, 0xc6b79d, 0xa88c69, 0x9a8e80, 0x8b7559], Y = new THREE.Vector3(0, 1, 0), I = new THREE.Vector3(1, 1, 1); let n = 0;
    real.forEach(([x, z], i) => { const yaw = (r() - .5) * 0.08 + (r() < .5 ? Math.PI : 0), bias = Math.floor(r() * tones.length);
      for (let j = 0; j < hs[i]; j++) { Q.setFromAxisAngle(Y, yaw + (r() - .5) * 0.05);
        M.compose(new THREE.Vector3(SX + x + (r() - .5) * 0.5, j * 1.44, z + (r() - .5) * 0.5), Q, I); rb.setMatrixAt(n, M); rk.setMatrixAt(n, M);
        c2.setHex(tones[r() < 0.55 ? bias : Math.floor(r() * tones.length)]).multiplyScalar(0.9 + r() * 0.12); rb.setColorAt(n, c2); rk.setColorAt(n, c2.lerp(new THREE.Color(0xd9c9ad), 0.35)); n++; } });
    [rb, rk].forEach(m => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); });
  }
  // místa na hromádky s popisem
  ['Světlé', 'Tmavé', 'K opravě', 'Ostatní'].forEach((name, k) => {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(13, 9.4), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12 })); pad.rotation.x = -Math.PI / 2; pad.position.set(PILE_X[k], 0.04, PILE_Z); scene.add(pad);
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d');
    const draw = () => { g.clearRect(0, 0, 256, 64); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 34px Archivo, Arial Black, Arial, sans-serif'; g.fillText(name.toUpperCase(), 128, 34); };
    draw(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; if (document.fonts) document.fonts.ready.then(() => { draw(); t.needsUpdate = true; dirty = true; });
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(13.6, 3.4), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.9 })); lab.rotation.x = -Math.PI / 2; lab.position.set(PILE_X[k], 0.06, PILE_Z + 8); scene.add(lab); });
}
const truck = scene;
const paint = new THREE.MeshPhysicalMaterial({ color: 0xe4e1da, roughness: 0.38, metalness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.18 });
const dark = new THREE.MeshStandardMaterial({ color: 0x1d1b1a, roughness: 0.65, metalness: 0.3 });
const alu = new THREE.MeshStandardMaterial({ color: 0x9a9da1, roughness: 0.45, metalness: 0.8 });
const glass = new THREE.MeshPhysicalMaterial({ color: 0x0c1216, roughness: 0.04, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.2 });
const tire = new THREE.MeshStandardMaterial({ color: 0x121111, roughness: 0.92 });
const rimM = new THREE.MeshStandardMaterial({ color: 0xc3c6ca, roughness: 0.28, metalness: 0.95 });
const lampM = new THREE.MeshStandardMaterial({ color: 0xfff6dd, emissive: 0xffe9b8, emissiveIntensity: 1.4 });
const tailM = new THREE.MeshStandardMaterial({ color: 0xb3261a, emissive: 0xa01208, emissiveIntensity: 0.9 });
const add = (geo, mat, x, y, z, parent = truck) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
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

// ---------- auto s přívěsným vozíkem (jede ve směru −x), počátek = střed auta
const rig = new THREE.Group(); scene.add(rig);
const RZ = 24;
rig.position.z = RZ;
const carP = new THREE.MeshPhysicalMaterial({ color: 0x2f4a66, roughness: 0.3, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.08 });
const wheelsR = []; let carEnd = 0, trEnd = 0;
{
  const A = (g, m, x, y, z) => add(g, m, x, y, z, rig);
  const s = new THREE.Shape(); s.moveTo(-21, 3.4); s.lineTo(-21.6, 7.6); s.lineTo(-10.5, 9.4); s.lineTo(-4.5, 14.4); s.lineTo(11, 14.6); s.lineTo(18.5, 10); s.lineTo(21.4, 9.4); s.lineTo(21.4, 3.4); s.closePath();
  A(new THREE.ExtrudeGeometry(s, { depth: 15.6, bevelEnabled: true, bevelThickness: 0.9, bevelSize: 0.9, bevelSegments: 4 }).translate(0, 0, -7.8), carP, 0, 0, 0);
  const w = new THREE.Shape(); w.moveTo(-8.6, 9.9); w.lineTo(-4.1, 13.6); w.lineTo(10.6, 13.8); w.lineTo(16.2, 10.2); w.closePath();
  A(new THREE.ExtrudeGeometry(w, { depth: 17.7, bevelEnabled: false }).translate(0, 0, -8.85), glass, 0, 0, 0);
  { const g = A(new THREE.BoxGeometry(0.3, 5.6, 14.4), glass, -8.2, 11.6, 0); g.rotation.z = -0.88; }
  [6.2, -6.2].forEach(z => { A(new THREE.BoxGeometry(0.5, 1.2, 3.2), lampM, -21.9, 7, z); A(new THREE.BoxGeometry(0.5, 1.2, 3), tailM, 22.3, 8, z); });
  A(new THREE.BoxGeometry(1, 1.6, 16.4), dark, -21.6, 4.2, 0); A(new THREE.BoxGeometry(1, 1.6, 16.4), dark, 21.8, 4.2, 0);
  carEnd = rig.children.length;
  // tažné oj a přívěs
  A(new THREE.BoxGeometry(11, 0.7, 0.9), dark, 27, 4.2, 0);
  A(new THREE.BoxGeometry(27.6, 0.8, 15.4), alu, 44, 5.3, 0);
  A(new THREE.BoxGeometry(27, 0.25, 14.8), woodMat, 44, 5.72, 0);
  [7.6, -7.6].forEach(z => A(new THREE.BoxGeometry(27.6, 3.4, 0.4), alu, 44, 7, z));
  [30.3, 57.7].forEach(x => A(new THREE.BoxGeometry(0.4, 3.4, 15.4), alu, x, 7, 0));
  [8.6, -8.6].forEach(z => { A(new THREE.BoxGeometry(8, 0.6, 2.4), dark, 45, 6.4, z); A(new THREE.BoxGeometry(0.4, 1, 1.6), tailM, 58, 6.6, z * 0.75); });
  trEnd = rig.children.length;
  const tg = new THREE.CylinderGeometry(3.3, 3.3, 2.4, 28).rotateX(Math.PI / 2), hg = new THREE.CylinderGeometry(1.9, 1.9, 2.6, 16).rotateX(Math.PI / 2), tg2 = new THREE.CylinderGeometry(2.8, 2.8, 2, 24).rotateX(Math.PI / 2);
  [[-13.5, 7.9, tg], [-13.5, -7.9, tg], [13.5, 7.9, tg], [13.5, -7.9, tg], [45, 8.6, tg2], [45, -8.6, tg2]].forEach(([x, z, g]) => { const G = new THREE.Group(); G.position.set(x, g === tg ? 3.3 : 2.8, z); rig.add(G);
    add(g, tire, 0, 0, 0, G); add(hg, rimM, 0, 0, 0, G); add(new THREE.BoxGeometry(0.5, 3.4, 2.7), dark, 0, 0, 0, G); wheelsR.push(G); });
}
// kurta přes náklad (po naložení)
const strapM = new THREE.MeshStandardMaterial({ color: 0xd98a1c, roughness: 0.6 });
const STRAPS = [0, 1].map(st => [0, 1, 2].map(() => { const m = new THREE.Mesh(unit, strapM); rig.add(m); return m; }));
// majitel u vozíku a náš člověk s penězi
const owner = person(jacket, false); scene.add(owner);
const cashier = person(vest, false); scene.add(cashier);
// mince nad paletami (doma) a bankovky (u nás)
const coinM = new THREE.MeshStandardMaterial({ color: 0xe8b93a, roughness: 0.28, metalness: 0.9, emissive: 0x5a3d00, emissiveIntensity: 0.35 });
const coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.5, 1.5, 0.34, 24).rotateX(Math.PI / 2), coinM, MAXP); coins.frustumCulled = false; coins.castShadow = true; scene.add(coins);
const NOTE_T = (() => { const t = new THREE.TextureLoader().load('tex/dollar.jpg', () => (dirty = true)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
const notes = []; for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.25), new THREE.MeshStandardMaterial({ map: NOTE_T, side: THREE.DoubleSide, roughness: 0.75 })); m.castShadow = true; scene.add(m); notes.push(m); }

// modely auta (Škoda Octavia) a přívěsného vozíku nahradí moje kvádry
const CAR_ROT = -Math.PI / 2, TRL_ROT = -Math.PI / 2;
loadModel('auto-skoda-octavia-2000-tonielpro520.glb', 10, CAR_ROT, (w, size) => { for (let i = 0; i < carEnd; i++) rig.children[i].visible = false; wheelsR.slice(0, 4).forEach(c => (c.visible = false));
  w.position.set(0, 0, 0); rig.add(w); CAR_LEN = size.x; });
let CAR_LEN = 44;
loadModel('privesny-vozik-kzap-8140-denis-petrushin.glb', 10, TRL_ROT, (w, size, o) => { for (let i = carEnd; i < trEnd; i++) rig.children[i].visible = false; wheelsR.slice(4).forEach(c => (c.visible = false));
  // tyrkysový lak → šedý kov: textury převedu do odstínů šedi (světla nechávám)
  o.traverse(m => { if (!m.isMesh) return; const mat = m.material; if (/fara/i.test(mat.name) || !mat.map || !mat.map.image || mat.userData.grey) return;
    const im = mat.map.image, cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d'); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, cv.width, cv.height), a = d.data; for (let i = 0; i < a.length; i += 4) { const v = Math.min(255, (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) * 1.3 + 12); a[i] = v; a[i + 1] = v; a[i + 2] = v + 3; } g.putImageData(d, 0, 0);
    const t = new THREE.CanvasTexture(cv); t.flipY = mat.map.flipY; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = mat.map.wrapS; t.wrapT = mat.map.wrapT; t.channel = mat.map.channel; mat.map = t; mat.userData.grey = 1; mat.metalness = Math.max(mat.metalness, 0.55); mat.roughness = Math.min(mat.roughness, 0.5); mat.needsUpdate = true; });
  const cx = 22.9 + size.x / 2; w.position.set(cx, 0, 0); rig.add(w); rig.updateMatrixWorld(true);
  // model stojí nakloněný na oji: změřím sklon podlahy korby a srovnám ho do roviny (otáčím kolem nápravy)
  const down = new THREE.Vector3(0, -1, 0), floorY = fx => { const r = new THREE.Raycaster(new THREE.Vector3(rig.position.x + cx + fx * size.x, 60, rig.position.z), down), hh = r.intersectObject(w, true)[0]; return hh ? hh.point.y : null; };
  for (let it = 0; it < 3; it++) { const y1 = floorY(0.02), y2 = floorY(0.34); if (y1 === null || y2 === null) break;
    w.rotation.z -= Math.atan2(y2 - y1, 0.32 * size.x); w.position.y = 0; rig.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(w); w.position.y = -bb.min.y; rig.updateMatrixWorld(true); }
  window.__trailerTilt = w.rotation.z;
  // tažné zařízení: koule na autě ve výšce oje, aby byl vozík opravdu zapojený
  { const r0 = new THREE.Raycaster(new THREE.Vector3(rig.position.x + cx - size.x / 2 + 0.9, 60, rig.position.z), new THREE.Vector3(0, -1, 0)), h0 = r0.intersectObject(w, true)[0], hy = h0 ? h0.point.y : 4.4;
    add(new THREE.BoxGeometry(3.6, 0.5, 0.7), dark, 22.6, hy - 0.75, 0, rig); add(new THREE.BoxGeometry(0.5, 1.6, 0.7), dark, 21.2, hy - 0.1, 0, rig); add(new THREE.SphereGeometry(0.55, 12, 10), alu, 24, hy - 0.35, 0, rig); }
  // výška podlahy korby: paprsek shora na střed zadních dvou třetin vozíku
  const bx = cx + size.x * 0.17, ray = new THREE.Raycaster(new THREE.Vector3(rig.position.x + bx, 60, rig.position.z), new THREE.Vector3(0, -1, 0));
  const hit = ray.intersectObject(w, true)[0]; if (hit) TR_Y = hit.point.y + 0.06;
  TR_X = [bx - 4.2, bx + 4.2]; });

// skutečný dům se zahradou místo garáže z kvádrů, a hala v našem areálu
const HOUSE = { scale: 10, rot: 0, x: 6, y: -32.4, z: -158 };
loadModel('dum.glb', HOUSE.scale, HOUSE.rot, (w, size) => { HOME_PROPS.forEach(c => (c.visible = false)); w.position.set(HOUSE.x, HOUSE.y, HOUSE.z); scene.add(w); window.__house = w; });
loadModel('hala.glb', 41, Math.PI / 2, (w, size, o) => { if (HOME_HALL) HOME_HALL.visible = false;
  o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.multiplyScalar(0.4); } });
  w.position.set(SX - 10, 0, -48 - size.z / 2); scene.add(w); });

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
realPerson(owner, 'postava-civil.glb', 0.094, 0.05, 0.9);
realPerson(cashier, 'postava-delnik.glb', 9.2, 8.74);

// ---------- animace
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const outC = t => 1 - Math.pow(1 - t, 3), inC = t => t * t * t;
const seg = (p, a, b) => clamp((p - a) / (b - a));
const smooth = t => t * t * (3 - 2 * t);
// časová osa
const T_COIN = [0.03, 0.12], T_HOP = [0.2, 0.345], T_GO = [0.36, 0.43], P_SW = 0.43, T_ARR = [0.43, 0.515];
const T_FORK = [[0.525, 0.575], [0.575, 0.625]], T_SORT = [0.65, 0.80], T_CASH = [0.84, 0.92], T_BYE = [0.935, 1];
const CAM = [
  [0.00, -0.70, 0.24, 74, -23, 7, -9],
  [0.13, -0.30, 0.30, 110, -18, 6, -2],
  [0.19, 0.42, 0.34, 172, 10, 6, 8],
  [0.36, 0.46, 0.36, 176, 12, 6, 10],
  [0.4299, 0.40, 0.36, 190, -6, 6, 12],
  [0.4301, 0.52, 0.40, 235, SX + 46, 6, 34],
  [0.63, 0.46, 0.46, 215, SX + 26, 6, 52],
  [0.82, 0.42, 0.50, 190, SX + 14, 5, 62],
  [0.90, 0.50, 0.42, 150, SX + 4, 7, 32],
  [1.00, 0.44, 0.42, 200, SX + 40, 8, 30],
];
function camAt(p) { let i = 0; while (i < CAM.length - 2 && p > CAM[i + 1][0]) i++; const a = CAM[i], b = CAM[i + 1], k = seg(p, a[0], b[0]), e = k * k * (3 - 2 * k); return a.map((v, j) => v + (b[j] - v) * e); }
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
let narrow = false, loadedN = 0, sortedG = [0, 0, 0, 0];
const pose = { x: 0, z: 0, a: 0 };
function path(A, B, s, out) { const x1 = A.x, z1 = A.z + 20, x2 = B.x + 24, z2 = B.z, u = 1 - s;
  out.x = u * u * u * A.x + 3 * u * u * s * x1 + 3 * u * s * s * x2 + s * s * s * B.x; out.z = u * u * u * A.z + 3 * u * u * s * z1 + 3 * u * s * s * z2 + s * s * s * B.z;
  out.a = A.a + (B.a - A.a) * smooth(clamp((s - 0.15) / 0.7)); return out; }
const FPARK = { x: SX + 96, z: 70, a: -Math.PI / 2 };
const RIG_FIRM = SX + 14;

function update(p) {
  const firm = p >= P_SW;
  // auto s vozíkem
  let rx;
  if (!firm) rx = -300 * inC(seg(p, ...T_GO));
  else rx = RIG_FIRM + 250 * (1 - outC(seg(p, ...T_ARR))) + 300 * inC(seg(p, ...T_BYE));      // odjíždí couváním bránou, kudy přijel
  rig.position.x = rx; wheelsR.forEach(w => (w.rotation.z = -rx / 3.3));
  // majitel chodí: doma od vozíku ke dveřím řidiče, u nás ode dveří k našemu člověku a před odjezdem zpět
  { const W = firm
      ? [[T_ARR[1] + 0.004, RIG_FIRM - 4, RZ + 11.5], [T_ARR[1] + 0.03, RIG_FIRM - 9, RZ + 17], [T_BYE[0] - 0.03, RIG_FIRM - 9, RZ + 17], [T_BYE[0] - 0.006, RIG_FIRM - 4, RZ + 11.5]]
      : [[0, 31, RZ + 15], [T_HOP[1] + 0.004, 31, RZ + 15], [T_HOP[1] + 0.022, -4, RZ + 11.5]];
    let n = 0; while (n < W.length - 2 && p > W[n + 1][0]) n++;
    const a = W[n], b = W[n + 1], k = seg(p, a[0], b[0]), dx = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dz);
    owner.position.set(a[1] + dx * k, 8.2, a[2] + dz * k);
    owner.visible = p >= W[0][0] && p <= W[W.length - 1][0];
    const moving = len > 0.5 && k > 0 && k < 1;
    if (moving) owner.rotation.y = Math.atan2(dz, -dx); else if (firm) owner.rotation.y = 0.15; else if (p < T_HOP[1]) owner.rotation.y = Math.PI / 2 + 0.4;   // doma se dívá na vozík, u nás na našeho člověka
    if (owner.userData.mx) owner.userData.mx.setTime(moving ? ((len * k) / 13) % owner.userData.dur : 0.92); }
  cashier.position.set(RIG_FIRM - 17.5, 8.2, RZ + 17.6); cashier.rotation.y = Math.PI + 0.1; cashier.visible = firm && p > T_SORT[1] - 0.02 && p < T_BYE[0] + 0.03;

  // vozík: dvě jízdy, z přívěsu na zem
  let fy = 0.3;
  Object.assign(pose, FPARK);
  const pickPose = st => ({ x: RIG_FIRM + TR_X[st], z: RZ + 10, a: -Math.PI / 2 });
  if (firm && p < T_FORK[0][0]) {                         // najíždí od haly k vozíku
    const k = ease(seg(p, T_ARR[1] - 0.03, T_FORK[0][0])), A0 = pickPose(1);
    pose.x = FPARK.x + (A0.x - FPARK.x) * k; pose.z = FPARK.z + (A0.z - FPARK.z) * k; fy = 0.3 + TR_Y * smooth(k);
  } else if (firm && p >= T_FORK[0][1] && p < T_FORK[1][0]) {   // čeká u vozíku, než se první stoh přebere
    Object.assign(pose, pickPose(0)); fy = 0.3 + TR_Y;
  } else if (firm && p < T_FORK[1][1]) {
    const n = p < T_FORK[0][1] ? 0 : 1, st = 1 - n, [a, b] = T_FORK[n], u = (p - a) / (b - a);
    const A = pickPose(st), B = { x: DROP[st][0] + 10, z: DROP[st][1], a: 0 };
    if (u < 0.14) { Object.assign(pose, A); fy = TR_Y + 0.3 + 2.4 * ease(u / 0.14); }
    else if (u < 0.62) { const s = ease((u - 0.14) / 0.48); path(A, B, s, pose); fy = TR_Y + 2.7 - (TR_Y + 0.4) * smooth(clamp((s - 0.25) / 0.6)); }
    else if (u < 0.72) { Object.assign(pose, B); fy = 2.3 - 2 * ease((u - 0.62) / 0.1); }
    else { const s = ease((u - 0.72) / 0.28); path(n === 0 ? pickPose(0) : FPARK, B, 1 - s, pose); fy = 0.3 + (n === 0 ? TR_Y * smooth(s) : 0); }
  }
  if (firm && p >= T_FORK[1][1]) Object.assign(pose, FPARK);
  fork.position.set(pose.x, 0, pose.z); fork.rotation.y = pose.a; carriage.position.y = fy;
  { const nx = Math.cos(pose.a), nz = -Math.sin(pose.a); forkClip.normal.set(nx, 0, nz); forkClip.constant = -(nx * (pose.x + FORK_CLIP_X * nx) + nz * (pose.z + FORK_CLIP_X * nz)); }
  key.position.set((firm ? SX : 0) - 70, 120, 90); key.target.position.set(firm ? SX + 20 : 0, 0, firm ? 30 : 0); key.target.updateMatrixWorld();

  // palety
  loadedN = 0; sortedG = [0, 0, 0, 0];
  const hopN = Math.max(1, NP), ss = seg(p, ...T_SORT);
  for (let i = 0; i < MAXP; i++) {
    const d = P[i]; if (!d) { put(i, m4); continue; }
    let x, y, z, a;
    const t0 = T_HOP[0] + (i / hopN) * (T_HOP[1] - T_HOP[0] - 0.03), k = ease(seg(p, t0, t0 + 0.03));
    if (k >= 1) loadedN++;
    const stDone = firm && p >= T_FORK[1 - d.st][0] + (T_FORK[1 - d.st][1] - T_FORK[1 - d.st][0]) * 0.72;
    if (!firm || p < T_FORK[1 - d.st][0]) {                         // doma, nebo ještě na vozíku
      const tx = rx + TR_X[d.st], ty = TR_Y + d.ty;
      x = d.hx + (tx - d.hx) * k; y = d.hy + (ty - d.hy) * k + Math.sin(Math.PI * k) * 9; z = d.hz + (RZ - d.hz) * k; a = d.ha + (Math.PI / 2 + d.ja - d.ha) * k;
    } else if (!stDone) {                                             // na vidlicích
      x = pose.x - 10 * Math.cos(pose.a); z = pose.z + 10 * Math.sin(pose.a); y = Math.max(0, fy - 0.3) + d.ty; a = pose.a + Math.PI + d.ja;
    } else {                                                          // složeno, pak třídění
      const ks = ease(clamp((ss - (d.so / hopN) * 0.82) / 0.18)); if (ks >= 1) sortedG[d.grp]++;
      const sx = DROP[d.st][0], sz = DROP[d.st][1];
      x = sx + (PILE_X[d.grp] - sx) * ks; y = d.ty + (d.gy - d.ty) * ks + Math.sin(Math.PI * ks) * (7 + Math.abs(d.gy - d.ty) * 0.3); z = sz + (PILE_Z - sz) * ks; a = Math.PI + d.ja + (d.ga - Math.PI - d.ja) * ks;
    }
    q.setFromAxisAngle(up, a); v.set(x, y, z); m4.compose(v, q, d.sc); put(i, m4);
    // mince nad paletou: objeví se doma, zmizí při naložení
    const ck = ease(seg(p, T_COIN[0] + (i / hopN) * 0.07, T_COIN[0] + (i / hopN) * 0.07 + 0.02)) * (1 - seg(k, 0, 0.5)) * (firm ? 0 : 1);
    const top = (d.st === 0 ? STACK_H[0] : STACK_H[1]);
    q.setFromAxisAngle(up, p * 60 + i); v.set(HOME_PILE[d.st][0] - 4 + (i % 3) * 4, top + 7 + Math.floor((d.st ? i - Math.ceil(NP / 2) : i) / 3) * 4.2 + Math.sin(p * 90 + i) * 0.5, HOME_PILE[d.st][1]);
    m4.compose(v, q, one.clone().multiplyScalar(ck)); coins.setMatrixAt(i, m4);
  }
  for (let i = NP; i < MAXP; i++) coins.setMatrixAt(i, ZERO);
  ALL.forEach(m => (m.instanceMatrix.needsUpdate = true)); coins.instanceMatrix.needsUpdate = true;
  // kurta přes náklad, jen když je naloženo a než vozík začne skládat
  const strapOn = (p > T_HOP[1] + 0.005 && (!firm || p < T_FORK[0][0])) ? 1 : 0;
  STRAPS.forEach((arr, st) => { const H = STACK_H[st], on = strapOn && H > 0 && (!firm || p < T_FORK[1 - st][0]);
    [[4.3, H / 2, 0, 0.08, H, 0.5], [-4.3, H / 2, 0, 0.08, H, 0.5], [0, H + 0.05, 0, 8.7, 0.08, 0.5]].forEach((b, j) => { arr[j].visible = !!on; arr[j].position.set(TR_X[st] + b[0], TR_Y + b[1], b[2]); arr[j].scale.set(b[3], Math.max(b[4], 0.01), b[5]); }); });
  // bankovky: letí od našeho člověka k okénku auta
  notes.forEach((n, i) => { const k = seg(p, T_CASH[0] + i * 0.008, T_CASH[0] + i * 0.008 + 0.022), vis = p > T_SORT[1] + 0.006 && p < T_BYE[0] - 0.03;
    n.visible = vis; if (!vis) return; const e = ease(k), f = (i - 4) / 4;                                   // f = místo ve vějíři
    const ax = RIG_FIRM - 15.2 + f * 1.0, ay = 13.3 - Math.abs(f) * 0.6, az = RZ + 18.2, bx = RIG_FIRM - 11.1 + f * 0.35, by = 12.4 + i * 0.04, bz = RZ + 17.8;   // z ruky do ruky
    n.position.set(ax + (bx - ax) * e, ay + (by - ay) * e + Math.sin(Math.PI * e) * 1.2, az + (bz - az) * e);
    n.rotation.set(-0.15, 0.3, -f * 0.75 * (1 - e * 0.6)); n.scale.setScalar(1 - 0.15 * e); });
  // kamera
  const c = window.__cam || camAt(p), dd = c[3] * (narrow ? 1.9 : 1), ty = c[5] + (narrow ? 5 : 0);
  camera.position.set(c[4] + dd * Math.sin(c[1]) * Math.cos(c[2]), ty + dd * Math.sin(c[2]), c[6] + dd * Math.cos(c[1]) * Math.cos(c[2]));
  camera.lookAt(c[4], ty, c[6]);
}

// ---------- vrstva s textem
const CH = [0, 0.16, 0.43, 0.64, 0.83, 1.01];
let lastCh = -1, lastShow = -2;
const kc = n => Math.round(n).toLocaleString('cs-CZ') + ' Kč';
const pl = n => n === 1 ? 'paleta' : n > 1 && n < 5 ? 'palety' : 'palet';
function overlay(p) {
  const ch = CH.findIndex((a, i) => p >= a && p < CH[i + 1]);
  const show = ch === 0 && p < 0.035 ? -1 : ch;
  if (show !== lastShow) { chaps.forEach((el, i) => el.classList.toggle('on', i === show)); lastShow = show; }
  if (ch !== lastCh) { sbs.forEach((el, i) => { el.classList.toggle('on', i === ch); el.classList.toggle('done', i < ch); }); lastCh = ch; }
  sbFill.forEach((el, i) => (el.style.width = clamp((p - CH[i]) / (Math.min(CH[i + 1], 1) - CH[i])) * 100 + '%'));
  $('sfade').style.opacity = clamp(1 - Math.abs(p - P_SW) / 0.02);
  // počítadlo peněz
  const hud = $('hud'), frac = NP ? loadedN / NP : 0, paid = p > T_CASH[0] + 0.05;
  hud.classList.toggle('on', p > 0.03); hud.classList.toggle('final', p > T_SORT[1] && !paid); hud.classList.toggle('paid', paid);
  $('hudk').textContent = paid ? 'Vyplaceno hotově' : p < T_HOP[0] ? 'Leží vám za garáží' : p < P_SW ? 'Na vozíku' : p < T_SORT[1] ? 'Vezete k nám' : 'Dostanete';
  const cnt = p < T_HOP[0] ? NP : p < P_SW ? loadedN : NP;
  $('hudv').textContent = sample ? `${cnt} ${pl(cnt)}` : kc(p < T_HOP[0] ? 0 : p < P_SW ? total * frac : total);
  $('huds').textContent = sample ? 'Ukázka. Svoji částku si spočítejte nahoře.' : `${cnt} ${pl(cnt)} z vaší kalkulačky`;
  ['g0', 'g1', 'g2', 'g3'].forEach((id, k) => { $(id).textContent = sortedG[k]; $(id).parentElement.style.display = GCOUNT[k] ? '' : 'none'; });
}
setPallets();
addEventListener('calcchange', () => { setPallets(); dirty = true; });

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
const JUMP = [0.09, 0.26, 0.5, 0.72, 0.95];
sbs.forEach((el, i) => el.addEventListener('click', () => {
  const top = section.getBoundingClientRect().top + scrollY;
  scrollTo({ top: top + JUMP[i] * (section.offsetHeight - innerHeight), behavior: 'smooth' });
}));
window.__story = p => { progress = shown = p; resize(); draw(); return loadedN; };
resize(); draw();
requestAnimationFrame(frame);
window.__dbg = { THREE, scene, camera, renderer };
