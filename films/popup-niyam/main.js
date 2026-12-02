// Main entry for "Kitaab ke 3 Niyam" — 18 s 9:16 Lemo Paper Pop-up Book horror Reel
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clamp, lerp, seg, ss, eio, back, track } from './lib/lib.js';
import { makeBook, texOf, PG } from './lib/book.js';
import { makePost } from './lib/post.js';
import { makeCoverCanvases } from './art.js';
import { OPEN, TURNS, RISE, FOLD, pages, buildSets, buildEntity, updatePops } from './sets.js';
import { drawRuleCards, drawCaptions } from './hud.js';

const W = innerWidth, H = innerHeight;
const s = W / 1080;

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance'
});
renderer.setSize(W, H);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('stage').appendChild(renderer.domElement);

const ov = document.getElementById('ov');
ov.width = W;
ov.height = H;
const OX = ov.getContext('2d');

const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(50, W / H, 0.004, 30);
const post = makePost(renderer, scene, cam, W, H);

// ---------- Fonts & Real-World Assets ----------
await Promise.all([
  document.fonts.load('600 46px Fredoka', 'Is kitaab ke 3 niyam hain.'),
  document.fonts.load('42px "Lilita One"', 'KITAAB KE 3 NIYAM')
]);

const hdr = await new RGBELoader().loadAsync('/core/assets/polyhaven/lythwood_lounge_2k.hdr');
hdr.mapping = THREE.EquirectangularReflectionMapping;
scene.environment = hdr;
scene.background = hdr;
scene.backgroundBlurriness = 0.35;
scene.backgroundRotation.set(0, 5.2, 0);
scene.environmentRotation.set(0, 5.2, 0);
scene.fog = new THREE.FogExp2('#07070c', 0.25);

const tl = new THREE.TextureLoader();
const loadWalnut = (name, srgb = false) => tl.loadAsync(`/core/assets/polyhaven/walnut_${name}.jpg`).then(t => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2.4, 1.8);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
});
const [wDiff, wNor, wRough] = await Promise.all([
  loadWalnut('diff', true),
  loadWalnut('nor'),
  loadWalnut('rough')
]);

const desk = new THREE.Mesh(
  new THREE.BoxGeometry(2.6, 0.04, 1.8),
  new THREE.MeshStandardMaterial({
    map: wDiff,
    normalMap: wNor,
    roughnessMap: wRough,
    color: '#9e7858',
    roughness: 0.72,
    envMapIntensity: 0.55
  })
);
desk.position.set(0, -0.02, 0.22);
desk.receiveShadow = true;
scene.add(desk);

// Real-world desk props (lamp, teacup in soft background, pencil)
const gltf = new GLTFLoader();
async function addProp(url, x, z, scale, ry) {
  const m = (await gltf.loadAsync(url)).scene;
  m.position.set(x, 0, z);
  m.scale.setScalar(scale);
  m.rotation.y = ry;
  m.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  scene.add(m);
  return m;
}

const lamp = await addProp('/core/assets/polyhaven/desk_lamp_arm_01/desk_lamp_arm_01.gltf', -0.27, 0.14, 0.56, -0.58);
const lampEmissives = [];
lamp.traverse(o => {
  if (o.isMesh && o.material.name.includes('light')) {
    o.material = o.material.clone();
    o.material.emissive = new THREE.Color('#ffd394');
    o.material.emissiveIntensity = 5.5;
    lampEmissives.push(o.material);
  }
});

// Keep only cup + saucer softly behind left corner of the book
const tea = await addProp('/core/assets/polyhaven/tea_set_01/tea_set_01.gltf', 0, 0, 1, 0);
{
  const keep = {
    tea_set_01_cup_small_01: [-0.26, -0.08, 1.8],
    tea_set_01_saucer_circular_04: [-0.26, -0.08, 0]
  };
  const dead = [];
  tea.traverse(o => {
    if (!o.name.startsWith('tea_set_01_')) return;
    const k = keep[o.name];
    if (!k) dead.push(o);
    else {
      o.position.x = k[0];
      o.position.z = k[1];
      o.rotation.y = k[2];
      if (o.name.includes('cup_small')) o.position.y += 0.012;
    }
  });
  dead.forEach(o => o.parent.remove(o));
}

// Wooden pencil on desk front-left for macro scale
{
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.0036, .0036, .14, 6), new THREE.MeshStandardMaterial({ color: '#c88c32', roughness: .55 }));
  const wood = new THREE.Mesh(new THREE.CylinderGeometry(.0036, .0008, .016, 6), new THREE.MeshStandardMaterial({ color: '#dec096', roughness: .8 }));
  const lead = new THREE.Mesh(new THREE.CylinderGeometry(.0008, .0001, .004, 6), new THREE.MeshStandardMaterial({ color: '#2b2b2b', roughness: .4 }));
  const ferr = new THREE.Mesh(new THREE.CylinderGeometry(.0038, .0038, .011, 10), new THREE.MeshStandardMaterial({ color: '#b5ae9c', metalness: .9, roughness: .35 }));
  const eras = new THREE.Mesh(new THREE.CylinderGeometry(.0037, .0037, .009, 10), new THREE.MeshStandardMaterial({ color: '#c96f6f', roughness: .9 }));
  wood.position.y = .078; lead.position.y = .088; ferr.position.y = -.075; eras.position.y = -.085;
  g.add(body, wood, lead, ferr, eras);
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  g.rotation.set(0, 0.35, Math.PI / 2);
  g.position.set(-0.14, 0.0036, 0.37);
  scene.add(g);
}

// ---------- Book & Pop-up Spreads ----------
const cover = makeCoverCanvases();
const book = makeBook(cover, { clothCol: '#271b2b' });
scene.add(book.root);

const P = pages();
const PT = {};
for (const k in P) PT[k] = texOf(P[k]);
const SPREADS = [
  { sky: PT.sky0, ground: PT.ground0 },
  { sky: PT.sky1, ground: PT.ground1 },
  { sky: PT.sky2, ground: PT.ground2 }
];
const { L: POPS, ex: EX } = buildSets(book);

// ---------- Entity (raw grey cardboard + red eyes) ----------
const figureBook = buildEntity();
figureBook.position.set(0.055, 0, 0.076);
figureBook.scale.setScalar(1.08);
book.stage.add(figureBook);

const figureDesk = buildEntity();
figureDesk.position.set(0.225, 0, 0.36);
figureDesk.rotation.y = -0.22;
figureDesk.scale.setScalar(1.06);
scene.add(figureDesk);

// ---------- Lights ----------
const lampHead = new THREE.Vector3(-0.21, 0.38, 0.22);
const spot = new THREE.SpotLight('#ffdcb3', 0, 3.6, 1.08, 0.35, 1.35);
spot.position.copy(lampHead);
spot.target.position.set(0.08, 0.02, 0.20);
spot.castShadow = true;
spot.shadow.mapSize.set(1024, 1024);
spot.shadow.bias = -0.0001;
spot.shadow.normalBias = 0.0005;
spot.shadow.radius = 2.5;
spot.shadow.camera.near = 0.06;
spot.shadow.camera.far = 2.4;
scene.add(spot, spot.target);

const bulb = new THREE.PointLight('#ffca88', 0, 0.9, 1.8);
bulb.position.copy(lampHead).add(new THREE.Vector3(0, -0.02, 0));
scene.add(bulb);

const moonFill = new THREE.DirectionalLight('#93abff', 0.45);
moonFill.position.set(0.25, 0.45, 0.65);
moonFill.castShadow = false;
scene.add(moonFill);

const hemi = new THREE.HemisphereLight('#7a8cc7', '#3a2b20', 0.22);
scene.add(hemi);

// ---------- Camera Keyframes (9:16 vertical framing) ----------
// [t, px, py, pz, tx, ty, tz, fov, aper, focusOverride]
const SH = [
  // Hook + Spread 1 + Page Turn 0 + Spread 2 + Page Turn 1 + Spread 3
  [
    [0.00,  0.04, 0.37, 1.14,  0.00, 0.04, 0.14, 52, 2.6, 0.0],
    [1.60,  0.02, 0.30, 1.02,  0.00, 0.08, 0.13, 50, 2.5, 0.0],
    [2.50,  0.01, 0.25, 0.98,  0.00, 0.09, 0.12, 50, 2.4, 0.0],
    [4.20,  0.00, 0.22, 0.94,  0.00, 0.09, 0.11, 50, 2.3, 0.0],
    [6.65,  0.00, 0.18, 0.86,  0.00, 0.08, 0.11, 48, 2.4, 0.0],
    [7.35,  0.01, 0.26, 0.96,  0.00, 0.09, 0.13, 50, 2.2, 0.0],
    [8.30,  0.00, 0.17, 0.86,  0.00, 0.09, 0.05, 48, 2.3, 0.0],
    [11.20, 0.00, 0.14, 0.72,  0.00, 0.09, 0.02, 46, 2.5, 0.0],
    [11.75, 0.01, 0.25, 0.94,  0.00, 0.09, 0.12, 50, 2.2, 0.0],
    [12.80, 0.00, 0.19, 0.84,  0.00, 0.08, 0.10, 48, 2.4, 0.0],
    [14.20, 0.01, 0.17, 0.68,  0.01, 0.10, 0.075, 46, 2.6, 0.60],
    [15.95, 0.01, 0.17, 0.64,  0.01, 0.105, 0.075, 46, 2.6, 0.56]
  ],
  // Reveal pull-back to real walnut desk (16.0 - 18.0 s)
  [
    [15.95, 0.03, 0.20, 0.84,  0.04, 0.09, 0.12, 50, 2.8, 0.72],
    [16.55, 0.08, 0.32, 1.42,  0.06, 0.07, 0.16, 52, 3.0, 1.28],
    [17.85, 0.09, 0.33, 1.45,  0.06, 0.07, 0.16, 52, 3.0, 1.31]
  ]
];
const SHOTS = SH.map(keys => ({
  t0: keys[0][0],
  t1: keys[keys.length - 1][0],
  f: track(keys.map(k => [k[0], k.slice(1)]))
}));

function camAt(t) {
  let s0 = SHOTS[0];
  for (const S of SHOTS) if (t >= S.t0) s0 = S;
  const v = s0.f(t);
  return {
    pos: new THREE.Vector3(v[0], v[1], v[2]),
    tgt: new THREE.Vector3(v[3], v[4], v[5]),
    fov: v[6],
    aper: v[7],
    focus: v[8]
  };
}

function lampFlicker(t) {
  if (t < 16.0) return 1.0;
  // Two sharp flickers at 16.66 s and 17.26 s (0.60 s apart = 1.67 Hz <= 3 flashes/s)
  const f1 = seg(t, 16.62, 16.66) * (1 - seg(t, 16.74, 16.79));
  const f2 = seg(t, 17.22, 17.26) * (1 - seg(t, 17.34, 17.39));
  return 1.0 - 0.97 * Math.max(f1, f2);
}

window.DUR = 18.0;

window.render = function (t) {
  // Hard cut to near-black on final 0.2 s (17.80 - 18.00 s)
  const blackOut = t >= 17.80;

  // Book opening + subtle tremble right before it lifts
  const op = eio(seg(t, OPEN[0], OPEN[1]));
  const wob = t > 0.32 && t < OPEN[0] ? Math.sin(t * 58) * 0.005 * seg(t, 0.32, OPEN[0]) : 0;
  const settleBounce = Math.sin(seg(t, OPEN[1] - 0.15, OPEN[1] + 0.45) * Math.PI) * -0.025;
  book.setOpen(Math.PI / 2 * op + wob + settleBounce);

  // Page turns
  let spread = 0;
  for (let i = 0; i < TURNS.length; i++) if (t >= TURNS[i][0]) spread = i + 1;
  let turning = -1;
  for (let i = 0; i < TURNS.length; i++) if (t >= TURNS[i][0] && t < TURNS[i][1]) turning = i;

  book.groundMat.map = SPREADS[spread].ground;
  book.groundMat.needsUpdate = true;
  const skyIdx = turning >= 0 ? turning : spread;
  book.backMat.map = SPREADS[skyIdx].sky;
  book.backMat.needsUpdate = true;

  if (turning >= 0) {
    const u = eio(seg(t, TURNS[turning][0], TURNS[turning][1]));
    book.leafFront.material.map = SPREADS[turning].ground;
    book.leafBack.material.map = SPREADS[turning + 1].sky;
    book.leafFront.material.emissiveMap = book.leafFront.material.map;
    book.leafBack.material.emissiveMap = book.leafBack.material.map;
    book.leafFront.material.needsUpdate = book.leafBack.material.needsUpdate = true;
    book.setLeaf(u);
  } else {
    book.setLeaf(0);
  }

  // Spread pop-ups
  updatePops(POPS, t);

  // Spread 0 sleeping child gentle breathing
  if (EX.child.g.visible) {
    EX.child.m.position.y = Math.sin(t * 2.4) * 0.0012;
  }

  // Spread 1 corridor door slowly opening onto darkness (8.8 - 11.1 s)
  if (EX.door) {
    const dk = ss(seg(t, 8.80, 11.10));
    EX.door.rotation.y = -1.18 * dk;
  }

  // Spread 2 entity popping up behind empty bed (13.30 - 15.95 s)
  const figRise = back(seg(t, 13.30, 13.95), 1.55);
  figureBook.visible = t >= 13.30 && t < 15.96 && figRise > 0.002;
  if (figureBook.visible) {
    figureBook.rotation.x = -(Math.PI / 2) * (1 - figRise);
    figureBook.rotation.z = Math.sin(t * 2.8) * 0.015 * figRise;
  }

  // Reveal entity standing on the real walnut desk outside the book (16.00 - 18.00 s)
  figureDesk.visible = t >= 15.96 && !blackOut;
  if (figureDesk.visible) {
    figureDesk.rotation.z = Math.sin(t * 2.2) * 0.012;
  }

  // Lighting: night room + warm practical desk lamp + double flicker in reveal
  const flick = lampFlicker(t);
  const inBook = seg(t, 1.5, 2.6) * (1 - seg(t, 15.9, 16.4));
  const onSketch = seg(t, 11.6, 12.1) * (1 - seg(t, 15.9, 16.4));
  const inReveal = seg(t, 15.9, 16.4);

  spot.intensity = (1.80 - 0.20 * inBook + 1.25 * inReveal) * flick;
  spot.target.position.set(lerp(0.06, 0.15, inReveal), 0.02, lerp(0.18, 0.24, inReveal));
  spot.target.updateMatrixWorld();
  bulb.intensity = (0.32 + 0.12 * inReveal) * flick;
  for (const m of lampEmissives) m.emissiveIntensity = 5.5 * flick;
  moonFill.intensity = (0.40 + 0.30 * inBook - 0.12 * onSketch - 0.26 * inReveal) * (0.12 + 0.88 * flick);
  hemi.intensity = (0.16 + 0.16 * inBook + 0.08 * onSketch - 0.08 * inReveal) * (0.12 + 0.88 * flick);
  scene.environmentIntensity = (0.14 + 0.06 * inBook - 0.06 * inReveal) * (0.12 + 0.88 * flick);
  scene.backgroundIntensity = 0.035 * (0.12 + 0.88 * flick);

  // Camera & Post
  const C = camAt(t);
  cam.position.copy(C.pos);
  cam.fov = C.fov;
  cam.lookAt(C.tgt);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();

  post.dof.focus = C.focus > 0.001 ? C.focus : C.pos.distanceTo(C.tgt);
  post.dof.aper = C.aper;
  post.vig.uniforms.fade.value = blackOut ? 0.0 : 1.0;

  scene.updateMatrixWorld(true);
  post.composer.render();

  // 2D Overlay (rule cards & captions)
  OX.clearRect(0, 0, W, H);
  if (blackOut) {
    OX.fillStyle = '#060505';
    OX.fillRect(0, 0, W, H);
    return;
  }
  drawRuleCards(OX, t, s);
  drawCaptions(OX, t, s);
};

window.render(0);
window.READY = true;
