/**
 * P0 Character Asset: SER (सेर), 38, Dock-Shift Worker & Mother of Two.
 * V2 hero redesign: ~7.5 heads tall adult anime proportions, contrapposto,
 * cropped rugged olive dock jacket with rolled sleeves & hi-vis tape strips,
 * fitted dark top, utility hook belt, cargo work pants, scuffed boots, fingerless gloves,
 * practical tied-up hair bun (not a disc) with swept tapered clumps & face-framing strands,
 * sharp almond eyes with 2-tone warm amber iris & 2 catchlights,
 * V-shaped lower face with lit-side plane & shaped cel shadow,
 * raised dull metal neck ring scar (no LEDs) & stamped collar ration tag.
 * Outer contour + fading one-sided rim light via silhouettePass (no neon outline).
 * Conforms strictly to CONTRACT.md, LOOK.md, and palette.mjs.
 */

import { PALETTE } from '../palette.mjs';
import { chainPose, drawStrand } from '../../kit/physics.mjs';
import {
  resolveOpts,
  drawGlow,
  drawSoftShadow,
  withDofBlur,
  drawRainOnSurface,
  drawSafeText,
  mulberry32,
  hashSeed,
  hexToRgba,
  mixHex,
  shadeHex,
  applyFogColor,
  clamp,
  clamp01,
  lerp,
  withCleanCtx,
  cel,
  fillMinusShift,
  rimSliver,
  capsule,
  drawSilhouettePass,
} from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'ser',
  name: 'Ser (सेर) — Dock-Shift Worker',
  category: 'characters',
  priority: 'P0',
  anchor: [0.5, 1.0],
  baseSize: [190, 405],
  views: ['3/4', 'front', 'profile', 'back', 'macro'],
  states: ['default', 'sleeve_stained', 'wet_soaked'],
  poses: [
    'stand_idle',
    'sit_stool',
    'stand_cross_arms',
    'grab_arm',
    'pull_shutter_chain',
    'climb_hatch',
    'hand_ration',
    'kneel_water_cool',
    'hostage_kneel',
    'pour_water_chest',
  ],
  expressions: [
    'tired_wry',
    'earnest',
    'laugh',
    'fear',
    'alarmed',
    'grief',
    'protective_fierce',
    'scream',
    'relieved_fragile',
  ],
  defaultView: '3/4',
  defaultState: 'default',
  defaultPose: 'stand_idle',
  defaultExpression: 'tired_wry',
  episodes: ['EP01', 'EP02', 'EP04', 'EP06', 'EP07', 'EP09', 'EP10'],
  extraViews: [
    'cu',
    'top',
    'macro_neck_ring_scar',
    'macro_hand_ration_tag',
    'macro_hand_switch',
    'macro_sleeve_wipe',
    'macro_hand_ration_grab',
  ],
  sheetExpressions: [
    'tired_wry',
    'earnest',
    'laugh',
    'fear',
    'alarmed',
    'grief',
    'protective_fierce',
    'scream',
    'relieved_fragile',
  ],
  sheetMacros: [
    { view: 'macro_neck_ring_scar', state: 'default', label: 'macro / neck_ring_scar' },
    { view: 'macro_hand_ration_tag', state: 'default', label: 'macro / hand_ration_tag' },
    { view: 'macro_neck_ring_scar', state: 'wet_soaked', label: 'macro / ring_scar (wet)' },
    { view: 'macro_hand_ration_tag', state: 'wet_soaked', label: 'macro / ration_tag (wet)' },
    { view: 'macro_sleeve_wipe', state: 'sleeve_stained', label: 'macro / sleeve_wipe' },
    { view: 'macro_hand_switch', state: 'default', label: 'macro / hand_switch' },
    { view: 'macro_hand_ration_grab', state: 'default', label: 'macro / hand_ration_grab' },
    { view: 'cu', state: 'default', expression: 'protective_fierce', label: 'cu / collar + ring_scar' },
  ],
};

function resolveDrawScale(opts = {}) {
  if (opts.scale != null) return opts.scale;
  const w = opts.width ?? 1080;
  const h = opts.height ?? 1920;
  return Math.min((w * 0.85) / META.baseSize[0], (h * 0.76) / META.baseSize[1]);
}

const ALL_VIEWS = [...META.views, ...META.extraViews];
const ALL_EXPRESSIONS = [...META.expressions, 'neutral'];

function resolveSer(opts = {}) {
  const o = resolveOpts(opts, META);
  o.view = ALL_VIEWS.includes(opts.view) ? opts.view : META.defaultView;
  o.expression = ALL_EXPRESSIONS.includes(opts.expression)
    ? opts.expression
    : META.defaultExpression;
  const kl = Math.hypot(o.light.keyDir[0], o.light.keyDir[1]) || 1;
  const f = o.facing;
  let rimSide = o.light.rimSide;
  if (f === -1) {
    rimSide = rimSide === 'left' ? 'right' : rimSide === 'right' ? 'left' : rimSide;
  }
  return {
    ...o,
    kx: (o.light.keyDir[0] / kl) * f,
    ky: o.light.keyDir[1] / kl,
    rimSide,
    d: opts.data || {},
    lw: 1.5,
    lwK: 1,
    isStained: o.state === 'sleeve_stained' || Boolean(opts.data?.sleeveStained),
    isWet: o.state === 'wet_soaked' || Boolean(opts.data?.wet),
    mouthOpen: opts.mouthOpen != null ? clamp01(opts.mouthOpen) : null,
    viseme: opts.viseme || null,
    expressionTo: opts.expressionTo && ALL_EXPRESSIONS.includes(opts.expressionTo) ? opts.expressionTo : null,
    expressionMix: opts.expressionMix != null ? clamp01(opts.expressionMix) : 0,
    browEmphasis: opts.browEmphasis != null ? clamp01(opts.browEmphasis) : 0,
    blink: opts.blink != null ? clamp01(opts.blink) : 0,
    gazeX: opts.gazeX != null ? clamp(opts.gazeX, -1, 1) : null,
    gazeY: opts.gazeY != null ? clamp(opts.gazeY, -1, 1) : null,
    breath: opts.breath && typeof opts.breath === 'object' ? opts.breath : null,
    headTilt: opts.headTilt ?? 0,
    headTurn: opts.headTurn != null ? clamp(opts.headTurn, -1, 1) : 0,
    hairSwing: opts.hairSwing != null ? clamp(opts.hairSwing, -1, 1) : 0,
    clothSway: opts.clothSway != null ? clamp(opts.clothSway, -1, 1) : 0,
    tagJiggle: opts.tagJiggle != null ? clamp(opts.tagJiggle, -1.5, 1.5) : 0,
    physics: opts.physics && typeof opts.physics === 'object' ? opts.physics : null,
  };
}

// ───────────────────────────── Local Path & Cel Helpers ─────────────────────────────
const cl = (c, R, add, base, sh, o = {}) => cel(c, R, add, base, sh, { rim: false, ...o });

function stroke(c, add, col, w, alpha = 1) {
  c.save();
  c.beginPath();
  add(c);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = hexToRgba(col, alpha);
  c.lineWidth = w;
  c.stroke();
  c.restore();
}

function fillA(c, add, col, alpha = 1, op = null) {
  c.save();
  if (op) c.globalCompositeOperation = op;
  c.beginPath();
  add(c);
  c.fillStyle = hexToRgba(col, alpha);
  c.fill();
  c.restore();
}

function limbPath(a, b, ra, rb, bend = 0, swell = 0) {
  return (c) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx);
    const nx = -dy / len;
    const ny = dx / len;
    const mx = (a[0] + b[0]) * 0.5 + nx * bend;
    const my = (a[1] + b[1]) * 0.5 + ny * bend;
    const rm = (ra + rb) * 0.5 + swell;

    c.moveTo(a[0] + nx * ra, a[1] + ny * ra);
    c.quadraticCurveTo(mx + nx * rm, my + ny * rm, b[0] + nx * rb, b[1] + ny * rb);
    c.arc(b[0], b[1], rb, ang + Math.PI / 2, ang - Math.PI / 2, true);
    c.quadraticCurveTo(mx - nx * rm, my - ny * rm, a[0] - nx * ra, a[1] - ny * ra);
    c.arc(a[0], a[1], ra, ang - Math.PI / 2, ang + Math.PI / 2, true);
    c.closePath();
  };
}

function bentLimbPath(a, m, b, ra, rm, rb) {
  return (c) => {
    const d0x = m[0] - a[0], d0y = m[1] - a[1], l0 = Math.hypot(d0x, d0y) || 1;
    const d1x = b[0] - m[0], d1y = b[1] - m[1], l1 = Math.hypot(d1x, d1y) || 1;
    const u0x = d0x / l0, u0y = d0y / l0;
    const u1x = d1x / l1, u1y = d1y / l1;
    const n0x = -u0y, n0y = u0x;
    const n1x = -u1y, n1y = u1x;
    let nmx = n0x + n1x, nmy = n0y + n1y;
    const nml = Math.hypot(nmx, nmy) || 1;
    nmx /= nml;
    nmy /= nml;
    const a0 = Math.atan2(d0y, d0x);
    const a1 = Math.atan2(d1y, d1x);

    c.moveTo(a[0] + n0x * ra, a[1] + n0y * ra);
    c.lineTo(m[0] + nmx * rm, m[1] + nmy * rm);
    c.lineTo(b[0] + n1x * rb, b[1] + n1y * rb);
    c.arc(b[0], b[1], rb, a1 + Math.PI / 2, a1 - Math.PI / 2, true);
    c.lineTo(m[0] - nmx * rm, m[1] - nmy * rm);
    c.lineTo(a[0] - n0x * ra, a[1] - n0y * ra);
    c.arc(a[0], a[1], ra, a0 - Math.PI / 2, a0 + Math.PI / 2, true);
    c.closePath();
  };
}

function poly(pts) {
  return (c) => {
    c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
  };
}

const rrect = (x, y, w, h, r) => (c) => { c.roundRect(x, y, w, h, r); };
const circ = (x, y, r) => (c) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, Math.PI * 2); };
const ell = (x, y, rx, ry, rot = 0) => (c) => { c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); };

function sway(R, k, amp = 1, speed = 1.6) {
  return Math.sin((R?.t || 0) * speed + k * 1.7) * amp;
}

// ───────────────────────────── Color System ─────────────────────────────
const COL = {
  skin: () => P.SKIN_SER,
  skinLit: () => mixHex(P.SKIN_SER, P.HEAT_WHITE_HOT, 0.14),
  skinHi: () => mixHex(P.SKIN_SER, P.HEAT_WHITE_HOT, 0.34),
  skinSh: () => P.SKIN_SER_SHADOW,
  hair: () => mixHex(P.HAIR_SER, P.RAIN_LIGHT, 0.14),
  hairSh: () => P.HAIR_SER,
  hairHi: () => mixHex(P.RAIN_STREAK, P.SYSTEM_SILVER, 0.28),
  hairUnder: () => mixHex(P.ROOT_CYAN_DIM, P.HAIR_SER, 0.28),
  hairUnderHi: () => mixHex(P.ROOT_CYAN, P.HAIR_SER, 0.45),
  lip: () => mixHex(P.DAWN_SKY_HORIZON, P.BLOOD_DARK, 0.28),
  lipSh: () => mixHex(P.SKIN_SER_SHADOW, P.BLOOD_DARK, 0.34),
  lipHi: () => mixHex(P.DAWN_SKY_HORIZON, P.PURE_WHITE, 0.55),
  jacket: (R) => (R.isWet ? shadeHex(P.SER_JACKET, 0.68) : P.SER_JACKET),
  jacketSh: (R) => (R.isWet ? shadeHex(P.SER_JACKET_SHADOW, 0.65) : P.SER_JACKET_SHADOW),
  jacketHi: (R) => (R.isWet ? P.RAIN_STREAK : mixHex(P.SER_JACKET, P.HEAT_WHITE_HOT, 0.2)),
  top: (R) => mixHex(P.VAL_HOODIE_SHADOW, P.INK_BLACK, R.isWet ? 0.55 : 0.38),
  topSh: () => mixHex(P.VAL_HOODIE_SHADOW, P.INK_BLACK, 0.78),
  pants: (R) => mixHex(P.VAL_HOODIE_SHADOW, P.INK_BLACK, R.isWet ? 0.52 : 0.34),
  pantsSh: () => mixHex(P.VAL_HOODIE_SHADOW, P.INK_BLACK, 0.76),
  leather: () => mixHex(P.SHOP_RUST, P.INK_BLACK, 0.26),
  leatherSh: () => P.INK_BLACK,
  glove: () => mixHex(P.SHOP_STEEL, P.INK_BLACK, 0.48),
  gloveSh: () => P.INK_BLACK,
  metal: () => P.RATION_TAG,
  metalSh: () => P.SHOP_STEEL,
  hiVis: () => P.HEAT_AMBER,
  hiVisRefl: () => P.SYSTEM_SILVER,
};

function getColors(R) {
  return {
    jBase: COL.jacket(R),
    jSh: COL.jacketSh(R),
    jHi: COL.jacketHi(R),
    pants: COL.pants(R),
    pantsSh: COL.pantsSh(),
  };
}

// ───────────────────────────── 7.7-Head Female Rig & Contrapposto Poses ─────────────────────────────
const HEAD_K = 0.96;

const BASE = {
  head: [4, -343],
  neck: [2, -315],
  pelvis: [0, -174],
  sh: [
    [-26, -289],
    [28, -294],
  ],
  el: [
    [-40, -236],
    [46, -238],
  ],
  ha: [
    [-38, -178],
    [33, -181],
  ],
  hip: [
    [-22, -178],
    [25, -170],
  ],
  kn: [
    [-13, -93],
    [13, -91],
  ],
  ft: [
    [-15, 0],
    [23, 0],
  ],
  chin: 0,
  tilt: 0.07,
  stool: false,
  ration: false,
  chain: false,
};

const POSES = {
  stand_idle: {},
  sit_stool: {
    head: [22, -296],
    neck: [15, -264],
    pelvis: [-6, -142],
    sh: [
      [-18, -252],
      [40, -248],
    ],
    el: [
      [16, -196],
      [54, -192],
    ],
    ha: [
      [42, -158],
      [60, -154],
    ],
    hip: [
      [-16, -142],
      [8, -140],
    ],
    kn: [
      [40, -144],
      [54, -138],
    ],
    ft: [
      [34, 0],
      [56, 0],
    ],
    tilt: 0.14,
    stool: true,
  },
  stand_cross_arms: {
    el: [
      [-34, -246],
      [34, -248],
    ],
    ha: [
      [16, -252],
      [-16, -246],
    ],
  },
  grab_arm: {
    head: [14, -352],
    neck: [8, -320],
    el: [
      [-26, -250],
      [72, -274],
    ],
    ha: [
      [24, -238],
      [110, -272],
    ],
    kn: [
      [-16, -102],
      [30, -104],
    ],
    ft: [
      [-28, 0],
      [38, 0],
    ],
    tilt: 0.1,
  },
  pull_shutter_chain: {
    head: [5, -354],
    el: [
      [-46, -244],
      [50, -352],
    ],
    ha: [
      [-40, -184],
      [34, -400],
    ],
    chain: true,
  },
  climb_hatch: {
    head: [10, -342],
    neck: [4, -312],
    pelvis: [-4, -184],
    el: [
      [-42, -338],
      [48, -302],
    ],
    ha: [
      [-26, -392],
      [42, -350],
    ],
    kn: [
      [-16, -122],
      [36, -138],
    ],
    ft: [
      [-18, -28],
      [28, -56],
    ],
  },
  hand_ration: {
    el: [
      [-46, -244],
      [62, -256],
    ],
    ha: [
      [-40, -184],
      [88, -264],
    ],
    ration: true,
  },
  kneel_water_cool: {
    head: [28, -268],
    neck: [18, -238],
    pelvis: [-22, -138],
    sh: [
      [-14, -226],
      [44, -220],
    ],
    el: [
      [12, -172],
      [68, -162],
    ],
    ha: [
      [36, -124],
      [88, -110],
    ],
    hip: [
      [-28, -138],
      [-6, -138],
    ],
    kn: [
      [-32, -14],
      [32, -88],
    ],
    ft: [
      [-74, -6],
      [34, 0],
    ],
    tilt: 0.2,
  },
  hostage_kneel: {
    head: [0, -274],
    neck: [0, -244],
    pelvis: [0, -126],
    sh: [
      [-28, -230],
      [28, -230],
    ],
    el: [
      [-52, -296],
      [52, -296],
    ],
    ha: [
      [-36, -346],
      [36, -346],
    ],
    hip: [
      [-20, -126],
      [20, -126],
    ],
    kn: [
      [-32, -14],
      [32, -14],
    ],
    ft: [
      [-50, -6],
      [50, -6],
    ],
  },
  pour_water_chest: {
    head: [26, -266],
    neck: [16, -236],
    pelvis: [-20, -136],
    sh: [
      [-14, -224],
      [42, -218],
    ],
    el: [
      [24, -196],
      [66, -166],
    ],
    ha: [
      [64, -180],
      [84, -136],
    ],
    hip: [
      [-26, -136],
      [-4, -136],
    ],
    kn: [
      [-30, -14],
      [32, -86],
    ],
    ft: [
      [-72, -6],
      [34, 0],
    ],
    tilt: 0.22,
  },
};

function getRig(pose, view, t = 0, R = null) {
  const p = POSES[pose] || {};
  const r = {
    ...BASE,
    ...p,
    sh: (p.sh || BASE.sh).map((v) => [...v]),
    el: (p.el || BASE.el).map((v) => [...v]),
    ha: (p.ha || BASE.ha).map((v) => [...v]),
    hip: (p.hip || BASE.hip).map((v) => [...v]),
    kn: (p.kn || BASE.kn).map((v) => [...v]),
    ft: (p.ft || BASE.ft).map((v) => [...v]),
    head: [...(p.head || BASE.head)],
    neck: [...(p.neck || BASE.neck)],
    pelvis: [...(p.pelvis || BASE.pelvis)],
  };

  if (R?.breath) {
    const shY = R.breath.shoulderY ?? 0;
    const hdY = R.breath.headY ?? 0;
    r.sh[0][1] += shY;
    r.sh[1][1] += shY;
    r.el[0][1] += shY * 0.5;
    r.el[1][1] += shY * 0.5;
    r.head[1] += hdY;
    r.neck[1] += hdY * 0.5;
  } else {
    // Steady living breathing sway (0.27 Hz)
    const breath = Math.sin(t * 0.27 * Math.PI * 2) * 1.2;
    r.sh[0][1] += breath;
    r.sh[1][1] += breath;
    r.head[1] += breath * 0.55;
  }

  const wf = view === 'profile' ? 0.44 : view === '3/4' ? 0.86 : 1;
  const squash = (pair, k) => {
    const mx = (pair[0][0] + pair[1][0]) / 2;
    pair[0][0] = mx + (pair[0][0] - mx) * k;
    pair[1][0] = mx + (pair[1][0] - mx) * k;
  };
  if (wf !== 1) {
    const sh0 = r.sh.map((v) => [...v]);
    squash(r.sh, wf);
    squash(r.hip, wf);
    for (let i = 0; i < 2; i++) {
      const dx = r.sh[i][0] - sh0[i][0];
      r.el[i][0] += dx * 0.78;
      r.ha[i][0] += dx * 0.62;
    }
    if (view === 'profile') squash(r.kn, 0.58);
  }
  if (view === 'front' || view === 'back') {
    r.head[0] *= 0.25;
    r.neck[0] *= 0.25;
  }
  return r;
}

// ───────────────────────────── Silhouette Pass & Fading Rim ─────────────────────────────
function silhouettePass(c, R, scale, bounds, bodyFn) {
  const ow = clamp(2.0 * scale, 1.4, 5.2);
  drawSilhouettePass(c, bounds, ow, P.INK_BLACK, bodyFn, false);
}

function keySideSign(R) {
  const kd = R?.light?.keyDir || [-0.65, -0.75];
  const facing = R?.facing === -1 ? -1 : 1;
  return kd[0] * facing <= 0 ? -1 : 1;
}

function drawFadingRim(c, R, pts, width, colorHex, alpha0 = 0.85, alpha1 = 0) {
  if (pts.length < 2) return;
  const p0 = pts[0];
  const p1 = pts[pts.length - 1];
  withCleanCtx(c, (cc) => {
    const g = cc.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
    g.addColorStop(0, hexToRgba(colorHex, alpha0));
    g.addColorStop(0.65, hexToRgba(colorHex, alpha0 * 0.45));
    g.addColorStop(1, hexToRgba(colorHex, alpha1));
    cc.strokeStyle = g;
    cc.lineWidth = width;
    cc.lineCap = 'round';
    cc.lineJoin = 'round';
    cc.beginPath();
    cc.moveTo(p0[0], p0[1]);
    if (pts.length === 3) {
      cc.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
    } else {
      for (let i = 1; i < pts.length; i++) cc.lineTo(pts[i][0], pts[i][1]);
    }
    cc.stroke();
  });
}

// ───────────────────────────── Collar Ration Tag & Neck Ring Scar ─────────────────────────────
function drawCollarRationTag(c, R, x, y, angle = 0.08, scale = 1.0) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);

  fillA(c, (cc) => cc.roundRect(-5.5, 1.5, 14, 21, 3), P.INK_BLACK, 0.42);
  fillA(c, (cc) => cc.roundRect(-6, -3.5, 12, 3.6, 1.2), P.SCAR_METAL, 1);
  stroke(c, (cc) => cc.roundRect(-6, -3.5, 12, 3.6, 1.2), P.INK_BLACK, 1.0);
  fillA(c, circ(-3.6, -1.7, 0.8), P.SYSTEM_WHITE, 0.7);

  const tagPath = (cc) => {
    cc.roundRect(-7.5, 0, 15, 22, 2.8);
  };
  cl(c, R, tagPath, P.RATION_TAG, P.SHOP_STEEL, {
    off: 2.8,
    hi: R.isWet ? P.RAIN_FROZEN : P.HEAT_WHITE_HOT,
    hiA: 0.7,
    lw: 0.7,
  });

  stroke(c, (cc) => cc.roundRect(-5.8, 1.8, 11.6, 18.4, 1.8), P.SYSTEM_SILVER, 0.8, 0.55);
  fillA(c, circ(0, 3.4, 1.3), P.INK_BLACK, 0.9);

  c.fillStyle = P.INK_BLACK;
  c.fillRect(-4.2, 6.8, 8.4, 2.0);
  c.fillRect(-4.2, 10.6, 5.8, 1.8);
  c.fillRect(-4.2, 14.2, 7.0, 1.8);
  fillA(c, (cc) => cc.roundRect(-4.2, 17.5, 8.4, 1.2, 0.5), P.COPPER_COLD, 0.55);
  c.restore();
}

function drawNeckRingScar(c, R, x, y, rx = 7.5, ry = 6.8) {
  c.save();
  c.translate(x, y);
  // Recessed skin ridge & pale healed scar halo around first-gen port (NO glowing LED!)
  fillA(c, ell(0, 1.0, rx + 2.6, ry + 2.6), P.SKIN_SER_SHADOW, 0.72);
  stroke(c, ell(0, 0.4, rx + 1.6, ry + 1.6), P.SCAR_PALE, 1.0, 0.36);
  const ringOuter = (cc) => {
    cc.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  };
  cl(c, R, ringOuter, P.SCAR_METAL, P.SHOP_STEEL, {
    off: 2.2,
    hi: P.SYSTEM_SILVER,
    hiA: 0.65,
    lw: 0.72,
  });
  fillA(c, ell(0, 0, rx * 0.48, ry * 0.48), P.INK_BLACK, 0.92);
  stroke(c, ell(0, 0, rx * 0.72, ry * 0.72), P.SYSTEM_SILVER, 0.9, 0.72);
  stroke(c, (cc) => cc.ellipse(0, 0, rx * 0.84, ry * 0.84, 0, -2.5, -0.7), P.PURE_WHITE, 0.85, 0.55);
  c.restore();
}

// ───────────────────────────── Head, Eyes, Hair Bun & Expressions ─────────────────────────────
const SER_EXPR = {
  tired_wry: { open: 0.74, lidTilt: -0.04, pupil: 0.92, browLift: -0.8, browIn: -0.08, eyeBag: true, mouth: 'wry' },
  earnest: { open: 0.96, lidTilt: 0.04, pupil: 1.04, browLift: 1.4, browIn: 0.25, blush: 0.18, mouth: 'earnest' },
  laugh: { open: 0, lidTilt: 0, pupil: 1.0, browLift: 2.2, browIn: 0.1, blush: 0.45, mouth: 'laugh', laugh: true },
  fear: { open: 1.15, lidTilt: -0.08, pupil: 0.52, irisScale: 0.72, roundEye: true, browLift: 4.5, browIn: -0.45, sweat: true, mouth: 'fear' },
  alarmed: { open: 1.12, lidTilt: -0.06, pupil: 0.6, irisScale: 0.76, roundEye: true, browLift: 4.0, browIn: -0.35, sweat: true, mouth: 'alarmed' },
  grief: { open: 0.68, lidTilt: -0.18, pupil: 0.95, browLift: 1.6, browIn: -0.55, tears: true, eyeBag: true, mouth: 'grief' },
  protective_fierce: { open: 0.86, lidTilt: 0.16, pupil: 0.84, browLift: -2.2, browIn: 0.65, furrow: true, mouth: 'fierce' },
  scream: { open: 1.18, lidTilt: 0.1, pupil: 0.68, irisScale: 0.78, roundEye: true, browLift: 3.2, browIn: 0.52, mouth: 'scream' },
  relieved_fragile: { open: 0.76, lidTilt: -0.1, pupil: 1.02, browLift: 1.4, browIn: -0.25, tears: true, blush: 0.22, eyeBag: true, mouth: 'soft_smile' },
  neutral: { open: 0.88, lidTilt: 0.02, pupil: 0.96, browLift: 0, browIn: 0.05, mouth: 'earnest' },
};

const FACE = {
  front: { eyes: [[-11.5, -1, 1], [11.5, -1, 1]], nose: 0, mouth: 0, ear: [[-23, 2], [23, 2]] },
  '3/4': { eyes: [[-6.5, -1, 1], [14.5, -1, 0.82]], nose: 8.5, mouth: 6.5, ear: [[-22, 3]] },
  profile: { eyes: [[14.5, -1, 0.62]], nose: 26, mouth: 21, ear: [[-6, 4]] },
};

function getSerJawDrop(R) {
  if (!R) return 0;
  if (R.viseme === 'closed' || R.viseme === 'M') return 0;
  if (R.viseme || R.mouthOpen != null) {
    const v = R.viseme || 'A';
    const open = R.mouthOpen != null ? R.mouthOpen : (v === 'A' ? 0.75 : v === 'O' ? 0.65 : v === 'E' ? 0.45 : 0);
    const visK = v === 'E' ? 0.65 : v === 'O' ? 0.85 : 1.0;
    return clamp01(open) * 3.2 * visK;
  }
  return 0;
}

function resolveSerExpression(exprName, R) {
  const base = SER_EXPR[exprName] || SER_EXPR[META.defaultExpression];
  const mix = R?.expressionMix || 0;
  const target = R?.expressionTo ? SER_EXPR[R.expressionTo] : null;
  let E;
  if (target && mix > 0) {
    const num = (k, def = 0) => lerp(base[k] ?? def, target[k] ?? def, mix);
    const pick = mix > 0.5 ? target : base;
    E = {
      ...pick,
      open: num('open', 0.88),
      lidTilt: num('lidTilt', 0),
      pupil: num('pupil', 1),
      irisScale: num('irisScale', 1),
      browLift: num('browLift', 0),
      browIn: num('browIn', 0),
      blush: num('blush', 0),
    };
  } else {
    E = { ...base };
  }
  if (R?.browEmphasis > 0) {
    E.browLift = (E.browLift ?? 0) + R.browEmphasis * 2.6;
    E.browIn = (E.browIn ?? 0) + R.browEmphasis * 0.25;
  }
  return E;
}

function facePath(view, jawDrop = 0) {
  // Mature 38-year-old woman's face: slightly longer proportions, sculpted cheekbones, soft feminine jaw
  if (view === 'profile') {
    return (cc) => {
      cc.moveTo(-13, -28);
      cc.quadraticCurveTo(12, -31, 19.5, -15);
      cc.quadraticCurveTo(21.5, -7, 21.5, -3);
      cc.quadraticCurveTo(23.5, 2.5, 25.5, 7.5);
      cc.lineTo(22, 10.5);
      cc.quadraticCurveTo(22.6, 15 + jawDrop * 0.3, 21.2, 18 + jawDrop * 0.5);
      cc.quadraticCurveTo(20.6, 22.8 + jawDrop * 0.85, 18.6, 26.0 + jawDrop);
      cc.quadraticCurveTo(13.6, 28.8 + jawDrop, 7.2, 27.2 + jawDrop * 0.9);
      cc.quadraticCurveTo(-1.5, 23.8 + jawDrop * 0.5, -7.5, 16.0 + jawDrop * 0.2);
      cc.quadraticCurveTo(-15, 4, -13, -28);
      cc.closePath();
    };
  }
  if (view === '3/4') {
    return (cc) => {
      cc.moveTo(-19, -19);
      cc.quadraticCurveTo(3, -27, 21, -17);
      cc.quadraticCurveTo(24.0, -7, 23.0, 1);
      cc.bezierCurveTo(22.8, 10.5, 18.2, 19.5 + jawDrop * 0.5, 10.2, 24.8 + jawDrop * 0.85);
      cc.quadraticCurveTo(5.4, 27.6 + jawDrop, 1.4, 26.8 + jawDrop);
      cc.bezierCurveTo(-8.2, 24.0 + jawDrop * 0.6, -16.0, 16.8 + jawDrop * 0.2, -18.8, 7.5);
      cc.quadraticCurveTo(-21.2, -2, -19, -19);
      cc.closePath();
    };
  }
  return (cc) => {
    cc.moveTo(-21, -19);
    cc.quadraticCurveTo(0, -28, 21, -19);
    cc.quadraticCurveTo(22.8, -2, 20.4, 8.2);
    cc.bezierCurveTo(17.2, 18.2 + jawDrop * 0.5, 9.0, 25.0 + jawDrop * 0.85, 3.2, 27.2 + jawDrop);
    cc.quadraticCurveTo(0, 28.0 + jawDrop, -3.2, 27.2 + jawDrop);
    cc.bezierCurveTo(-9.0, 25.0 + jawDrop * 0.85, -17.2, 18.2 + jawDrop * 0.5, -20.4, 8.2);
    cc.quadraticCurveTo(-22.8, -2, -21, -19);
    cc.closePath();
  };
}

// Layered hair geometry: backHair, ponytail, sideLocks, fringe (separate layers for swing physics)
function getHairGeometry(view, R) {
  const w = (s, amp = 0.7) => sway(R, 14 + s, amp, 1.8) * (R.isWet ? 0.45 : 1);
  const hs = (R.hairSwing || 0) * (R.isWet ? 0.55 : 1);
  const ptSwing = hs * 14;
  const ptLift = Math.abs(hs) * -3;
  const lockSwing = hs * 9;
  if (view === 'back') {
    return {
      crown: (cc) => {
        cc.moveTo(-22, 10);
        cc.quadraticCurveTo(-27, -14, -18, -31);
        cc.quadraticCurveTo(0, -40, 18, -31);
        cc.quadraticCurveTo(27, -14, 22, 10);
        cc.quadraticCurveTo(10, 6, 0, 11);
        cc.quadraticCurveTo(-10, 6, -22, 10);
        cc.closePath();
      },
      nape: (cc) => {
        cc.moveTo(-21, 6);
        cc.quadraticCurveTo(-18, 17 + w(1, 0.5), -11, 10);
        cc.quadraticCurveTo(-4, 18, 0, 11);
        cc.quadraticCurveTo(6, 18, 12, 10);
        cc.quadraticCurveTo(18, 17 + w(2, 0.5), 21, 6);
        cc.lineTo(17, -4);
        cc.lineTo(-17, -4);
        cc.closePath();
      },
      ponytailRoot: [0, -28],
      ponytailTip: [25 + w(3, 1.4) + ptSwing, 22 + ptLift],
      hairTipL: [-23 + w(4, 0.8) + lockSwing, 29],
      hairTipR: [23 + w(5, 0.8) + lockSwing, 29],
    };
  }
  if (view === 'profile') {
    return {
      crown: (cc) => {
        cc.moveTo(-16, 12);
        cc.quadraticCurveTo(-25, -5, -22, -23);
        cc.quadraticCurveTo(-11, -39, 9, -36);
        cc.quadraticCurveTo(21, -30, 21, -16);
        cc.quadraticCurveTo(9, -18, 2, -10);
        cc.quadraticCurveTo(-4, 0, -6, 12);
        cc.closePath();
      },
      nape: (cc) => {
        cc.moveTo(-17, 13);
        cc.quadraticCurveTo(-26, -2, -24, -21);
        cc.quadraticCurveTo(-11, -39, 8, -36);
        cc.lineTo(14, -22);
        cc.lineTo(-4, 13);
        cc.closePath();
      },
      ponytailRoot: [-19, -31],
      ponytailTip: [-42 + w(3, 1.5) + ptSwing, 22 + ptLift],
      hairTipL: [-1 + w(4, 0.8) + lockSwing, 28],
      hairTipR: [12 + w(5, 0.8) + lockSwing, 24],
    };
  }
  if (view === '3/4') {
    return {
      crown: (cc) => {
        cc.moveTo(-21, 6);
        cc.quadraticCurveTo(-25, -14, -18, -31);
        cc.quadraticCurveTo(0, -40, 19, -31);
        cc.quadraticCurveTo(25, -18, 22, -4);
        cc.quadraticCurveTo(10, -18, -6, -15);
        cc.quadraticCurveTo(-17, -8, -21, 6);
        cc.closePath();
      },
      nape: (cc) => {
        cc.moveTo(-22, 8);
        cc.quadraticCurveTo(-26, -10, -20, -28);
        cc.quadraticCurveTo(0, -39, 20, -29);
        cc.lineTo(18, 6);
        cc.closePath();
      },
      ponytailRoot: [-16, -33],
      ponytailTip: [-42 + w(3, 1.4) + ptSwing, 19 + ptLift],
      hairTipL: [-23 + w(4, 0.8) + lockSwing, 30],
      hairTipR: [22 + w(5, 0.8) + lockSwing, 27],
    };
  }
  // front
  return {
    crown: (cc) => {
      cc.moveTo(-23, 6);
      cc.quadraticCurveTo(-26, -15, -18, -32);
      cc.quadraticCurveTo(0, -40, 18, -32);
      cc.quadraticCurveTo(26, -15, 23, 6);
      cc.quadraticCurveTo(12, -16, 0, -18);
      cc.quadraticCurveTo(-12, -16, -23, 6);
      cc.closePath();
    },
    nape: (cc) => {
      cc.moveTo(-24, 8);
      cc.quadraticCurveTo(-26, -12, -19, -30);
      cc.quadraticCurveTo(0, -39, 19, -30);
      cc.quadraticCurveTo(26, -12, 24, 8);
      cc.closePath();
    },
    ponytailRoot: [-11, -35],
    ponytailTip: [-39 + w(3, 1.3) + ptSwing, 17 + ptLift],
    hairTipL: [-23 + w(4, 0.8) + lockSwing, 30],
    hairTipR: [23 + w(5, 0.8) + lockSwing, 30],
  };
}

function drawPonytailLayer(c, R, view, k, RR, hg) {
  const [rx, ry] = hg.ponytailRoot;
  const [tx, ty] = hg.ponytailTip;
  const dir = tx >= rx ? 1 : -1;
  const phys = R.physics;

  if (phys) {
    const pt = phys.t ?? R.t ?? 0;
    const facing = R.facing || 1;
    const vx = (phys.vel?.x ?? 0) * facing * 0.55;
    const vy = (phys.vel?.y ?? 0) * 0.55;
    const rawWind = phys.wind;
    const pWind = rawWind
      ? typeof rawWind.x === 'number'
        ? { x: rawWind.x * facing * 0.85, y: (rawWind.y ?? 0) * 0.85 }
        : { ...rawWind, dir: facing < 0 ? Math.PI - (rawWind.dir ?? 0) : (rawWind.dir ?? 0), strength: (rawWind.strength ?? 1) * 0.85 }
      : undefined;
    const pSeed = phys.seed ?? R.seed ?? 1;

    // Hair tie / olive work band
    cl(c, RR, ell(rx + dir * 1.5, ry + 0.5, 4.6, 5.2, dir * 0.4), P.SER_JACKET, P.SER_JACKET_SHADOW, { off: 1.4, lw: 0.6 });

    // Physics-driven ponytail spine (6 segments × 9.5 = 57u) so tip trails ~30-50% on fast turns
    const ax = rx + dir * 4;
    const ay = ry - 2;
    const pts = chainPose(pt, {
      anchor: { x: ax, y: ay },
      anchorMotion: (tt) => ({ x: ax + vx * (tt - pt), y: ay + vy * (tt - pt) }),
      segments: 6,
      segLen: 9.5,
      stiffness: 0.44,
      damping: 0.34,
      gravity: 1.0,
      wind: pWind,
      seed: hashSeed(pSeed, 'ser_ponytail_main'),
    });
    // Slight initial arch lift on first 2 joints so the high ponytail silhouette still reads above the tie
    pts[1] = { x: pts[1].x + dir * 6, y: pts[1].y - 6 };
    pts[2] = { x: pts[2].x + dir * 4, y: pts[2].y - 3 };

    const underPts = pts.map((p, idx) => ({
      x: p.x + dir * (idx === 0 ? 0 : 2.5),
      y: p.y + (idx === 0 ? 1.5 : 2.0),
    }));
    drawStrand(c, underPts, {
      widthStart: 9.5,
      widthEnd: 1.6,
      color: COL.hairUnder(),
      outline: P.INK_BLACK,
    });
    drawStrand(c, pts, {
      widthStart: 12.5,
      widthEnd: 1.8,
      color: COL.hair(),
      outline: P.INK_BLACK,
    });
    // Clean highlight band along upper-mid ponytail
    stroke(c, (cc) => {
      cc.moveTo(pts[1].x, pts[1].y - 1.5);
      cc.quadraticCurveTo(pts[2].x, pts[2].y - 1.5, pts[3].x, pts[3].y - 1.0);
    }, COL.hairHi(), 1.5 / Math.sqrt(k), 0.55);

    // 2 loose strands escaping the bun with ~35-50% tip displacement
    const svx = (phys.vel?.x ?? 0) * facing * 0.45;
    const svy = (phys.vel?.y ?? 0) * 0.45;
    const strandSpecs = [
      { ax: rx - dir * 1, ay: ry + 4, segs: 5, len: 6.6, ws: 2.6, we: 0.6, sOff: 11 },
      { ax: rx + dir * 3, ay: ry + 5, segs: 5, len: 7.2, ws: 2.2, we: 0.5, sOff: 29 },
    ];
    for (const st of strandSpecs) {
      const sPts = chainPose(pt, {
        anchor: { x: st.ax, y: st.ay },
        anchorMotion: (tt) => ({ x: st.ax + svx * (tt - pt), y: st.ay + svy * (tt - pt) }),
        segments: st.segs,
        segLen: st.len,
        stiffness: 0.42,
        damping: 0.32,
        gravity: 1.0,
        wind: pWind,
        seed: hashSeed(pSeed, 'ser_bun_strand', st.sOff),
      });
      drawStrand(c, sPts, {
        widthStart: st.ws,
        widthEnd: st.we,
        color: COL.hair(),
        outline: P.INK_BLACK,
      });
    }
    return;
  }

  // High-arching apex above/behind the root so ponytail silhouette pops in front & 3/4
  const ax = rx + dir * 18;
  const ay = ry - 11;

  // Hair tie / olive work band
  cl(c, RR, ell(rx + dir * 1.5, ry + 0.5, 4.6, 5.2, dir * 0.4), P.SER_JACKET, P.SER_JACKET_SHADOW, { off: 1.4, lw: 0.6 });

  // Teal underlayer strand behind main ponytail
  const underTail = (cc) => {
    cc.moveTo(rx, ry + 1);
    cc.quadraticCurveTo(ax + dir * 3, ay + 4, tx + dir * 3, ty + 2);
    cc.quadraticCurveTo(rx + dir * 9, lerp(ry, ty, 0.52), rx - dir * 1, ry + 5);
    cc.closePath();
  };
  cl(c, RR, underTail, COL.hairUnder(), COL.hairSh(), { off: 1.8, hi: COL.hairUnderHi(), hiA: 0.45, lw: 0.65 });

  // Main high-arching ponytail sweeping up, out, and down to a tapered tip
  const mainTail = (cc) => {
    cc.moveTo(rx - dir * 2, ry - 1);
    cc.bezierCurveTo(rx + dir * 9, ry - 14, ax + dir * 8, ay + 2, tx, ty);
    cc.quadraticCurveTo(rx + dir * 12, lerp(ry, ty, 0.55), rx + dir * 4, ry + 6);
    cc.closePath();
  };
  cl(c, RR, mainTail, COL.hair(), COL.hairSh(), { off: 3.0, lw: 0.8 });

  // Secondary clumped outer wisp
  const wisp = (cc) => {
    cc.moveTo(rx + dir * 4, ry - 1);
    cc.quadraticCurveTo(ax + dir * 10, ay + 7, tx + dir * 5, ty - 11);
    cc.quadraticCurveTo(ax + dir * 2, lerp(ay, ty, 0.48), rx + dir * 3, ry + 5);
    cc.closePath();
  };
  cl(c, RR, wisp, COL.hairSh(), P.INK_BLACK, { off: 1.5, lw: 0.6 });

  // Ponytail highlight band along the upper arch
  stroke(c, (cc) => {
    cc.moveTo(rx + dir * 5, ry - 4);
    cc.quadraticCurveTo(ax + dir * 1, ay + 3, lerp(ax, tx, 0.48), lerp(ay, ty, 0.44));
  }, COL.hairHi(), 1.8 / Math.sqrt(k), 0.65);

  // Loose strands escaping the tied-up bun
  stroke(c, (cc) => {
    cc.moveTo(rx - dir * 1, ry + 4);
    cc.quadraticCurveTo(rx - dir * 5, ry + 14, rx - dir * 3 + sway(R, 31, 1.2, 1.9), ry + 24);
    cc.moveTo(rx + dir * 3, ry + 5);
    cc.quadraticCurveTo(rx + dir * 8, ry + 15, rx + dir * 5 + sway(R, 37, 1.4, 2.1), ry + 26);
  }, COL.hair(), 1.15 / Math.sqrt(k), 0.9);
}

function drawSideLocksLayer(c, R, view, RR, hg) {
  if (view === 'back') {
    for (const [tip, s] of [[hg.hairTipL, -1], [hg.hairTipR, 1]]) {
      const lock = (cc) => {
        cc.moveTo(s * 19, -4);
        cc.quadraticCurveTo(s * 26, 12, tip[0], tip[1]);
        cc.quadraticCurveTo(s * 17, 16, s * 14, 4);
        cc.closePath();
      };
      cl(c, RR, lock, COL.hair(), COL.hairSh(), { off: 2.0, lw: 0.7 });
    }
    return;
  }
  if (view === 'profile') {
    // Side/temple hair covering cranium behind the face up to the ear & soft clumped side lock
    const sideSkull = (cc) => {
      cc.moveTo(-16, 10);
      cc.quadraticCurveTo(-22, -8, -18, -26);
      cc.quadraticCurveTo(-6, -37, 8, -32);
      cc.quadraticCurveTo(6, -18, 0, -10);
      cc.quadraticCurveTo(-6, -2, -8, 10);
      cc.closePath();
    };
    cl(c, RR, sideSkull, COL.hair(), COL.hairSh(), { off: 2.5, lw: 0.72 });
    const lock = (cc) => {
      cc.moveTo(-4, -14);
      cc.quadraticCurveTo(4, 8, hg.hairTipL[0], hg.hairTipL[1]);
      cc.quadraticCurveTo(-5, 14, -9, -6);
      cc.closePath();
    };
    cl(c, RR, lock, COL.hairUnder(), COL.hairSh(), { off: 1.6, hi: COL.hairUnderHi(), hiA: 0.35, lw: 0.65 });
    const lockTop = (cc) => {
      cc.moveTo(-2, -16);
      cc.quadraticCurveTo(6, 7, hg.hairTipL[0] + 1.5, hg.hairTipL[1] - 3);
      cc.quadraticCurveTo(-3, 12, -7, -8);
      cc.closePath();
    };
    cl(c, RR, lockTop, COL.hair(), COL.hairSh(), { off: 2.0, lw: 0.72 });
    stroke(c, (cc) => {
      cc.moveTo(-1, -4);
      cc.quadraticCurveTo(2.5, 6, hg.hairTipL[0] + 0.5, hg.hairTipL[1] - 11);
    }, COL.hairHi(), 1.2, 0.55);
  } else {
    // Front & 3/4: soft 2-3 clumped collarbone-length strands per side with highlight bands
    const specs = view === '3/4'
      ? [[-20, -14, hg.hairTipL, -1], [20, -12, hg.hairTipR, 1]]
      : [[-21, -14, hg.hairTipL, -1], [21, -14, hg.hairTipR, 1]];
    for (const [bx, by, tip, s] of specs) {
      // 1. Soft teal-tinted under-clump peeking behind
      const under = (cc) => {
        cc.moveTo(bx, by + 2);
        cc.quadraticCurveTo(bx + s * 6, 8, tip[0] + s * 3.2, tip[1] - 3);
        cc.quadraticCurveTo(bx + s * 1, 13, bx - s * 2, by + 8);
        cc.closePath();
      };
      cl(c, RR, under, COL.hairUnder(), COL.hairSh(), { off: 1.5, hi: COL.hairUnderHi(), hiA: 0.35, lw: 0.6 });

      // 2. Main fuller curved clump curving past cheek to collarbone
      const main = (cc) => {
        cc.moveTo(bx - s * 2.5, by);
        cc.bezierCurveTo(bx + s * 5.5, 4, bx + s * 4.5, 16, tip[0], tip[1]);
        cc.quadraticCurveTo(bx - s * 2.5, 14, bx - s * 5, by + 8);
        cc.closePath();
      };
      cl(c, RR, main, COL.hair(), COL.hairSh(), { off: 2.2, lw: 0.72 });

      // 3. Soft inner/second tapered wisp
      const inner = (cc) => {
        cc.moveTo(bx - s * 3.2, by + 4);
        cc.quadraticCurveTo(bx + s * 1.5, 11, tip[0] - s * 4.2, tip[1] - 4);
        cc.quadraticCurveTo(bx - s * 3.8, 12, bx - s * 5.2, by + 9);
        cc.closePath();
      };
      cl(c, RR, inner, COL.hair(), COL.hairSh(), { off: 1.4, lw: 0.62 });

      // Highlight band along the curve of the main clump
      stroke(c, (cc) => {
        cc.moveTo(bx + s * 0.8, 1);
        cc.quadraticCurveTo(bx + s * 2.5, 9, tip[0] - s * 0.5, tip[1] - 11);
      }, COL.hairHi(), 1.35, 0.56);
    }
  }

  // Loose physics-driven strands escaping from the temple/side-locks when opts.physics is active (all non-back views)
  const phys = R.physics;
  if (phys) {
    const pt = phys.t ?? R.t ?? 0;
    const facing = R.facing || 1;
    const vx = (phys.vel?.x ?? 0) * facing * 0.45;
    const vy = (phys.vel?.y ?? 0) * 0.45;
    const rawWind = phys.wind;
    const pWind = rawWind
      ? typeof rawWind.x === 'number'
        ? { x: rawWind.x * facing * 0.85, y: (rawWind.y ?? 0) * 0.85 }
        : { ...rawWind, dir: facing < 0 ? Math.PI - (rawWind.dir ?? 0) : (rawWind.dir ?? 0), strength: (rawWind.strength ?? 1) * 0.85 }
      : undefined;
    const pSeed = phys.seed ?? R.seed ?? 1;
    const lockSpecs = view === 'profile'
      ? [
          { ax: -2, ay: 10, segs: 5, len: 6.5, ws: 2.6, we: 0.55, sOff: 41 },
          { ax: 8, ay: 4, segs: 5, len: 6.0, ws: 2.3, we: 0.5, sOff: 53 },
        ]
      : view === '3/4'
        ? [
            { ax: -21, ay: 14, segs: 5, len: 6.6, ws: 2.7, we: 0.55, sOff: 41 },
            { ax: 22, ay: 12, segs: 5, len: 6.4, ws: 2.5, we: 0.5, sOff: 53 },
          ]
        : [
            { ax: -23, ay: 14, segs: 5, len: 6.6, ws: 2.7, we: 0.55, sOff: 41 },
            { ax: 23, ay: 14, segs: 5, len: 6.6, ws: 2.7, we: 0.55, sOff: 53 },
          ];
    for (const st of lockSpecs) {
      const pts = chainPose(pt, {
        anchor: { x: st.ax, y: st.ay },
        anchorMotion: (tt) => ({ x: st.ax + vx * (tt - pt), y: st.ay + vy * (tt - pt) }),
        segments: st.segs,
        segLen: st.len,
        stiffness: 0.42,
        damping: 0.32,
        gravity: 1.0,
        wind: pWind,
        seed: hashSeed(pSeed, 'ser_side_strand', st.sOff),
      });
      drawStrand(c, pts, {
        widthStart: st.ws,
        widthEnd: st.we,
        color: COL.hair(),
        outline: P.INK_BLACK,
      });
    }
  }
}

function drawFringeLayer(c, R, view, RR) {
  // Smooth, curved side-swept fringe (completely distinct from Val's spiky bangs!)
  const w = (s) => sway(R, 20 + s, 0.45, 2.0) * (R.isWet ? 0.5 : 1);
  const fsw = (R.hairSwing || 0) * (R.isWet ? 1.8 : 3.4);
  let fringe;
  if (view === 'profile') {
    fringe = (cc) => {
      cc.moveTo(-4, -35);
      cc.quadraticCurveTo(16, -32, 22, -16);
      cc.quadraticCurveTo(23, -6, 17 + fsw, 3 + w(1));
      cc.quadraticCurveTo(15, -11, 8, -16);
      cc.quadraticCurveTo(1, -20, -8, -23);
      cc.closePath();
    };
  } else if (view === '3/4') {
    fringe = (cc) => {
      cc.moveTo(-21, -14);
      cc.quadraticCurveTo(-19, -31, -4, -36);
      cc.quadraticCurveTo(14, -37, 23, -18);
      // Side-swept main curtain sweeping right-to-left across forehead & grazing outer eye
      cc.quadraticCurveTo(22, -6, 16 + fsw, 0 + w(1));
      cc.quadraticCurveTo(14, -11, 5, -15);
      // Soft parted gap + delicate center wisp
      cc.quadraticCurveTo(0, -12, -2 + fsw * 0.8, -7 + w(2));
      cc.quadraticCurveTo(-5, -13, -10, -15);
      cc.quadraticCurveTo(-16, -12, -21, -14);
      cc.closePath();
    };
  } else {
    fringe = (cc) => {
      cc.moveTo(-23, -14);
      cc.quadraticCurveTo(-20, -33, 0, -37);
      cc.quadraticCurveTo(20, -33, 23, -14);
      // Smooth asymmetrical side-swept curve over right eye
      cc.quadraticCurveTo(18, -6, 13 + fsw, 0 + w(1));
      cc.quadraticCurveTo(11, -12, 4, -15);
      cc.quadraticCurveTo(-1, -12, -3 + fsw * 0.8, -7 + w(2));
      cc.quadraticCurveTo(-6, -14, -13, -15);
      cc.quadraticCurveTo(-19, -11, -23, -14);
      cc.closePath();
    };
  }
  cl(c, RR, fringe, COL.hair(), COL.hairSh(), { off: 2.4, lw: 0.78 });
}

function drawEye2(c, R, ex, ey, k, E, wK, side, detail) {
  const w = 9.0 * wK;
  const open = Math.max(0, E.open ?? 0.86);
  const blink = clamp01(R.blink ?? 0);
  const h = 5.7 * Math.min(1.35, open) * (E.roundEye ? 1.12 : 1);
  const tilt = (E.lidTilt ?? 0) * 2.8;
  const lw = Math.max(0.5, 0.55 * k);
  const inX = ex - side * w;
  const outX = ex + side * w;

  if (E.laugh || open < 0.08) {
    // Warm joyful crescent eye with outer lash flick
    stroke(c, (cc) => {
      cc.moveTo(inX, ey + 0.5);
      cc.quadraticCurveTo(ex, ey - 6.2, outX + side * 1.6, ey + 0.2);
    }, P.INK_BLACK, 1.45 * lw, 1);
    stroke(c, (cc) => {
      cc.moveTo(outX - side * 0.6, ey - 0.6);
      cc.lineTo(outX + side * 3.2, ey - 2.4);
      cc.moveTo(outX - side * 1.2, ey - 1.4);
      cc.lineTo(outX + side * 2.2, ey - 3.6);
    }, P.INK_BLACK, 0.85 * lw, 1);
    return;
  }

  if (blink >= 0.92) {
    // Closed blink lid respecting expression's lidTilt
    const cy = ey + h * 0.34;
    stroke(c, (cc) => {
      cc.moveTo(inX, ey + 0.9);
      cc.quadraticCurveTo(ex + side * w * 0.08, cy + tilt * 0.45, outX + side * 1.4, ey + 0.4 + tilt * 0.25);
    }, P.INK_BLACK, 1.55 * lw, 1);
    stroke(c, (cc) => {
      cc.moveTo(outX - side * 0.4, ey + 0.3 + tilt * 0.25);
      cc.lineTo(outX + side * 3.2, ey - 1.2 + tilt * 0.2);
      cc.moveTo(outX - side * 1.4, ey + 0.5 + tilt * 0.25);
      cc.lineTo(outX + side * 2.0, ey - 0.5 + tilt * 0.2);
    }, P.INK_BLACK, 0.82 * lw, 0.95);
    return;
  }

  const baseTopY = ey - h * 1.24;
  const closedMidY = ey + h * 0.34;
  const topCtrlY = lerp(baseTopY + tilt, closedMidY + tilt * 0.45, blink);
  const inY = lerp(ey + 0.8, ey + 0.9, blink);
  const outY = lerp(ey - 1.4 + tilt * 0.35, ey + 0.4 + tilt * 0.25, blink);
  const upper = (cc) => {
    cc.moveTo(inX, inY);
    cc.quadraticCurveTo(ex + side * w * 0.06, topCtrlY, outX + side * 1.0, outY);
  };
  const lower = (cc) => {
    cc.quadraticCurveTo(ex + side * w * 0.1, ey + h * 0.88, inX, inY);
  };
  const sclera = (cc) => { upper(cc); lower(cc); cc.closePath(); };
  fillA(c, sclera, mixHex(P.SYSTEM_WHITE, P.SKIN_SER, 0.06), 1);

  withCleanCtx(c, (cc) => {
    cc.beginPath();
    sclera(cc);
    cc.clip();
    const gx = (R.gazeX ?? 0) * 2.8 * wK;
    const gy = (R.gazeY ?? 0) * 1.9;
    const ix = ex + side * 0.2 + gx;
    const iy = ey - 0.2 + gy;
    const ir = 4.65 * (E.irisScale ?? 1) * Math.min(1, wK + 0.18);

    // 2-tone warm iris gradient (deep dark umber top -> warm amber-brown bottom)
    const g = cc.createLinearGradient(ix, iy - ir, ix, iy + ir);
    g.addColorStop(0, P.INK_BLACK);
    g.addColorStop(0.4, mixHex(P.HAIR_SER, P.COPPER_COLD, 0.45));
    g.addColorStop(0.76, P.COPPER_BRIGHT);
    g.addColorStop(1, P.HEAT_AMBER);
    cc.fillStyle = g;
    cc.beginPath();
    cc.ellipse(ix, iy, ir * 0.9, ir, 0, 0, Math.PI * 2);
    cc.fill();

    if (detail) {
      cc.strokeStyle = hexToRgba(P.HEAT_AMBER, 0.48);
      cc.lineWidth = ir * 0.055;
      for (let q = 0; q < 12; q++) {
        const a = (q / 12) * Math.PI * 2;
        cc.beginPath();
        cc.moveTo(ix + Math.cos(a) * ir * 0.45, iy + Math.sin(a) * ir * 0.5);
        cc.lineTo(ix + Math.cos(a) * ir * 0.82, iy + Math.sin(a) * ir * 0.86);
        cc.stroke();
      }
    }

    // Dark pupil + limbal ring
    cc.fillStyle = P.INK_BLACK;
    cc.beginPath();
    cc.arc(ix, iy, ir * 0.36 * (E.pupil ?? 1), 0, Math.PI * 2);
    cc.fill();
    stroke(cc, (q) => q.ellipse(ix, iy, ir * 0.9, ir, 0, 0, Math.PI * 2), P.INK_BLACK, Math.max(0.7, ir * 0.13), 0.85);

    // Upper lid shadow across top of eye
    cc.fillStyle = hexToRgba(P.SKIN_SER_SHADOW, 0.32);
    cc.beginPath();
    cc.rect(ex - w - 2, topCtrlY - 4, w * 2 + 4, h * 0.42 + 4.2);
    cc.fill();

    // Two crisp anime catchlights
    cc.fillStyle = P.PURE_WHITE;
    cc.beginPath();
    cc.arc(ix + ir * 0.36, iy - ir * 0.36, ir * 0.25, 0, Math.PI * 2);
    cc.fill();
    cc.globalAlpha = 0.86;
    cc.beginPath();
    cc.arc(ix - ir * 0.34, iy + ir * 0.38, ir * 0.13, 0, Math.PI * 2);
    cc.fill();
    if (detail) {
      cc.globalAlpha = 0.55;
      cc.beginPath();
      cc.ellipse(ix + ir * 0.14, iy - ir * 0.45, ir * 0.15, ir * 0.07, -0.3, 0, Math.PI * 2);
      cc.fill();
    }
    if (E.tears) {
      fillA(cc, ell(ex, ey + h * 0.78, w * 0.84, h * 0.28), P.RAIN_FROZEN, 0.88);
      fillA(cc, ell(ex - w * 0.18, ey + h * 0.68, w * 0.34, h * 0.11), P.PURE_WHITE, 0.88);
    }
  });

  // Thick upper lash line + graceful eyeliner flick
  withCleanCtx(c, (cc) => {
    cc.beginPath();
    upper(cc);
    cc.lineTo(outX + side * 3.8, outY - 1.5);
    cc.lineTo(outX + side * 0.6, outY + 0.9);
    cc.quadraticCurveTo(ex + side * w * 0.06, topCtrlY + 1.8, inX + side * 0.4, inY + 0.3);
    cc.closePath();
    cc.fillStyle = P.INK_BLACK;
    cc.fill();
    cc.strokeStyle = P.INK_BLACK;
    cc.lineWidth = 1.05 * lw;
    cc.lineJoin = 'round';
    cc.stroke();
  });

  // 3 delicate outer-corner upper lash strokes
  for (let l = 0; l < 3; l++) {
    const lx0 = outX - side * (0.4 + l * 2.0) * wK;
    const ly0 = lerp(outY - 0.1, topCtrlY + 0.4, l * 0.24);
    stroke(c, (cc) => {
      cc.moveTo(lx0, ly0);
      cc.quadraticCurveTo(lx0 + side * 1.8, ly0 - 1.6, lx0 + side * (3.1 - l * 0.4), ly0 - (2.4 + l * 0.4));
    }, P.INK_BLACK, 0.72 * lw, 0.95);
  }

  // Lighter delicate lower lash line + lid crease
  stroke(c, (cc) => {
    cc.moveTo(outX + side * 0.4, outY + 1.1);
    cc.quadraticCurveTo(ex + side * w * 0.2, ey + h * 0.86, inX + side * 1.5, inY + 0.6);
  }, P.INK_BLACK, 0.32 * lw, 0.34);
  stroke(c, (cc) => {
    cc.moveTo(ex - side * w * 0.35, topCtrlY - 1.6 - tilt * 0.3);
    cc.quadraticCurveTo(ex + side * w * 0.35, topCtrlY - 2.4 - tilt * 0.3, outX + side * 1.2, outY - 1.4);
  }, P.SKIN_SER_SHADOW, 0.48 * lw, 0.62);
}

function drawBrow2(c, ex, ey, k, E, wK, side, lw) {
  const inner = ex - side * 7.6 * wK;
  const outer = ex + side * 9.0 * wK;
  const archX = lerp(inner, outer, 0.62);
  const lift = -(E.browLift ?? 0) * 0.55;
  const inDrop = (E.browIn ?? 0) * 2.8;
  const yi = ey - 11.0 + lift + inDrop;
  const ya = ey - 12.6 + lift * 0.85;
  const yo = ey - 11.4 + lift * 0.5;
  const th = 1.15;
  const path = (cc) => {
    cc.moveTo(inner, yi);
    cc.quadraticCurveTo(archX, ya, outer, yo);
    cc.lineTo(outer - side * 0.4, yo + th * 0.4);
    cc.quadraticCurveTo(archX, ya + th * 0.85, inner, yi + th);
    cc.closePath();
  };
  fillA(c, path, P.HAIR_SER, 0.95);
  stroke(c, path, P.INK_BLACK, 0.28 * lw, 0.75);
}

function drawMouth2(c, mx, my, E, lw, R = null, view = 'front') {
  const vis = R?.viseme;
  const hasLipSync = Boolean(vis && vis !== 'closed') || (R?.mouthOpen != null && vis !== 'closed');
  const lipCol = COL.lip();
  const lipHi = COL.lipHi();
  const ink = (f, w = 1) => stroke(c, f, P.INK_BLACK, w * lw, 1);

  if (hasLipSync) {
    const v = vis || 'A';
    const open = clamp01(R.mouthOpen != null ? R.mouthOpen : (v === 'A' ? 0.75 : v === 'O' ? 0.65 : v === 'E' ? 0.45 : 0));
    const profK = view === 'profile' ? 0.75 : 1;

    if (v === 'M' || (open < 0.06 && v !== 'O')) {
      // Pressed rose lips + lower-lip highlight
      const wd = 4.6 * profK;
      const upperLip = (cc) => {
        cc.moveTo(mx - wd, my + 0.2);
        cc.quadraticCurveTo(mx - wd * 0.35, my - 0.9, mx, my - 0.35);
        cc.quadraticCurveTo(mx + wd * 0.35, my - 0.9, mx + wd, my + 0.2);
        cc.quadraticCurveTo(mx, my + 0.75, mx - wd, my + 0.2);
        cc.closePath();
      };
      const lowerLip = (cc) => {
        cc.moveTo(mx - wd * 0.85, my + 0.35);
        cc.quadraticCurveTo(mx, my + 0.9, mx + wd * 0.85, my + 0.35);
        cc.quadraticCurveTo(mx, my + 2.8, mx - wd * 0.85, my + 0.35);
        cc.closePath();
      };
      fillA(c, upperLip, mixHex(lipCol, P.SKIN_SER_SHADOW, 0.18), 0.85);
      fillA(c, lowerLip, lipCol, 0.92);
      fillA(c, ell(mx, my + 1.65, 1.7 * profK, 0.52), lipHi, 0.88);
      ink((cc) => { cc.moveTo(mx - wd, my + 0.25); cc.quadraticCurveTo(mx, my + 0.5, mx + wd, my + 0.25); }, 0.95);
      stroke(c, (cc) => { cc.moveTo(mx - 1.8 * profK, my + 2.5); cc.quadraticCurveTo(mx, my + 2.9, mx + 1.8 * profK, my + 2.5); }, COL.lipSh(), 0.65 * lw, 0.45);
      return;
    }

    let wd, ht, topY, botY, teethH, hasTongue;
    if (v === 'E') {
      wd = lerp(4.2, 6.0, open) * profK;
      ht = lerp(1.6, 3.3, open);
      topY = my - ht * 0.28;
      botY = my + ht * 1.1;
      teethH = ht * 0.42;
      hasTongue = open > 0.35;
    } else if (v === 'O') {
      wd = lerp(2.0, 3.2, open) * profK;
      ht = lerp(2.1, 4.3, open);
      topY = my - ht * 0.32;
      botY = my + ht * 1.15;
      teethH = ht * 0.22;
      hasTongue = open > 0.4;
    } else {
      // 'A'
      wd = lerp(3.4, 5.1, open) * profK;
      ht = lerp(2.0, 5.8, open);
      topY = my - ht * 0.24;
      botY = my + ht * 1.28;
      teethH = ht * 0.32;
      hasTongue = open > 0.25;
    }

    const mouthShape = (cc) => {
      if (v === 'O') {
        cc.ellipse(mx, (topY + botY) * 0.5, wd, (botY - topY) * 0.52, 0, 0, Math.PI * 2);
      } else {
        cc.moveTo(mx - wd, my + 0.1);
        cc.quadraticCurveTo(mx, topY, mx + wd, my + 0.1);
        cc.quadraticCurveTo(mx + wd * 0.72, botY, mx, botY);
        cc.quadraticCurveTo(mx - wd * 0.72, botY, mx - wd, my + 0.1);
        cc.closePath();
      }
    };
    stroke(c, mouthShape, lipCol, 1.9 * lw, 0.9);
    fillA(c, mouthShape, mixHex(P.INK_BLACK, P.BLOOD_DARK, 0.34), 1);
    withCleanCtx(c, (cc) => {
      cc.beginPath();
      mouthShape(cc);
      cc.clip();
      // Upper teeth line
      fillA(cc, (q) => {
        q.rect(mx - wd * 0.9, topY - 0.5, wd * 1.8, teethH + 0.7);
      }, P.SYSTEM_WHITE, 0.94);
      // Tongue hint
      if (hasTongue) {
        fillA(cc, ell(mx, botY - ht * 0.12, wd * 0.58, ht * 0.36), mixHex(P.DAWN_SKY_HORIZON, P.BLOOD_DARK, 0.42), 0.9);
      }
    });
    ink(mouthShape, 0.72);
    // Ser's rose lower-lip fullness + highlight
    fillA(c, ell(mx, botY + 0.9, wd * 0.56, 0.9), lipCol, 0.72);
    fillA(c, ell(mx, botY + 0.85, wd * 0.34, 0.52), lipHi, 0.85);
    return;
  }

  const m = E.mouth || 'earnest';
  const openShape = (wd, ht, down = 0, teeth = true) => {
    const f = (cc) => {
      cc.moveTo(mx - wd, my + down);
      cc.quadraticCurveTo(mx, my - ht * 0.25, mx + wd, my + down);
      cc.quadraticCurveTo(mx, my + ht * 1.35, mx - wd, my + down);
      cc.closePath();
    };
    stroke(c, f, lipCol, 1.8 * lw, 0.88);
    fillA(c, f, mixHex(P.INK_BLACK, P.BLOOD_DARK, 0.34), 1);
    if (teeth) {
      fillA(c, (cc) => {
        cc.moveTo(mx - wd * 0.78, my + down * 0.6);
        cc.quadraticCurveTo(mx, my - ht * 0.08, mx + wd * 0.78, my + down * 0.6);
        cc.lineTo(mx + wd * 0.58, my + ht * 0.24);
        cc.lineTo(mx - wd * 0.58, my + ht * 0.24);
        cc.closePath();
      }, P.SYSTEM_WHITE, 0.95);
    }
    ink(f, 0.68);
    // Small highlight on lower lip
    fillA(c, ell(mx, my + ht * 1.35 + down * 0.4, wd * 0.34, 0.55), lipHi, 0.78);
  };

  if (m === 'laugh') openShape(5.0, 4.2, -0.4, true);
  else if (m === 'scream') {
    openShape(5.8, 7.2, -0.2, true);
    fillA(c, ell(mx, my + 4.4, 3.0, 1.5), P.BLOOD_DARK, 0.7);
  } else if (m === 'fierce') {
    fillA(c, ell(mx, my + 0.6, 5.4, 2.6), lipCol, 0.75);
    fillA(c, rrect(mx - 4.4, my - 1.1, 8.8, 2.9, 1.1), P.SYSTEM_WHITE, 1);
    stroke(c, rrect(mx - 4.4, my - 1.1, 8.8, 2.9, 1.1), P.INK_BLACK, 0.75 * lw, 1);
    ink((cc) => { cc.moveTo(mx - 4.4, my + 0.35); cc.lineTo(mx + 4.4, my + 0.35); }, 0.42);
  } else if (m === 'grief') openShape(3.8, 2.9, 1.3, false);
  else if (m === 'alarmed') openShape(2.6, 3.5, 0.3, false);
  else if (m === 'fear') openShape(3.0, 2.1, 0.7, false);
  else {
    // Closed / smiling expressions: fuller muted rose lips + lower-lip highlight
    const upY = m === 'wry' ? -0.3 : m === 'soft_smile' ? 0.1 : 0.0;
    const upperLip = (cc) => {
      cc.moveTo(mx - 4.3, my + 0.2);
      cc.quadraticCurveTo(mx - 1.6, my - 1.2 + upY, mx, my - 0.5 + upY);
      cc.quadraticCurveTo(mx + 1.6, my - 1.2 + upY, mx + 4.3, my + (m === 'wry' ? -1.2 : 0.1));
      cc.quadraticCurveTo(mx, my + (m === 'soft_smile' ? 1.6 : 0.8), mx - 4.3, my + 0.2);
      cc.closePath();
    };
    const lowerLip = (cc) => {
      cc.moveTo(mx - 3.6, my + 0.5);
      cc.quadraticCurveTo(mx, my + (m === 'soft_smile' ? 2.2 : 1.1), mx + 3.6, my + (m === 'wry' ? -0.6 : 0.4));
      cc.quadraticCurveTo(mx, my + 3.4, mx - 3.6, my + 0.5);
      cc.closePath();
    };
    fillA(c, upperLip, mixHex(lipCol, P.SKIN_SER_SHADOW, 0.18), 0.78);
    fillA(c, lowerLip, lipCol, 0.88);
    fillA(c, ell(mx, my + 1.9, 1.6, 0.55), lipHi, 0.82);

    if (m === 'wry') {
      ink((cc) => { cc.moveTo(mx - 4.1, my + 0.3); cc.quadraticCurveTo(mx + 0.4, my + 0.8, mx + 4.6, my - 1.3); }, 0.88);
      ink((cc) => { cc.moveTo(mx + 4.6, my - 1.3); cc.lineTo(mx + 5.2, my - 2.0); }, 0.55);
    } else if (m === 'soft_smile') {
      ink((cc) => { cc.moveTo(mx - 4.2, my - 0.1); cc.quadraticCurveTo(mx, my + 1.9, mx + 4.2, my - 0.3); }, 0.85);
    } else {
      ink((cc) => { cc.moveTo(mx - 4.0, my + 0.2); cc.quadraticCurveTo(mx, my + 0.8, mx + 4.0, my + 0.1); }, 0.82);
    }
    stroke(c, (cc) => { cc.moveTo(mx - 1.8, my + 2.9); cc.quadraticCurveTo(mx, my + 3.3, mx + 1.8, my + 2.9); }, COL.lipSh(), 0.65 * lw, 0.45);
  }
}

function drawHairBand(cc, crownFn, R, a) {
  // Clean 1-2 subtle anime shine bands tucked inside the hair silhouette (never stray arcs at the top edge)
  withCleanCtx(cc, (q) => {
    q.beginPath();
    crownFn(q);
    q.clip();
    q.fillStyle = hexToRgba(COL.hairHi(), 0.22 * a);
    q.beginPath();
    q.moveTo(-14, -22);
    q.quadraticCurveTo(0, -26.5, 14, -21);
    q.quadraticCurveTo(0, -24.2, -14, -20.2);
    q.closePath();
    q.fill();

    q.fillStyle = hexToRgba(COL.hairHi(), 0.14 * a);
    q.beginPath();
    q.moveTo(-8, -17.5);
    q.quadraticCurveTo(2, -20.5, 10, -17);
    q.quadraticCurveTo(2, -19.0, -8, -16.4);
    q.closePath();
    q.fill();
  });
}

function drawHead2(c, R, hc, view, exprName, k = 1, detail = false) {
  const E = resolveSerExpression(exprName, R);
  const v = view === 'top' ? '3/4' : view;
  const jawDrop = getSerJawDrop(R);
  const turnOff = (R.headTurn || 0) * 3.5;
  withCleanCtx(c, (cc) => {
    cc.translate(hc[0], hc[1]);
    if (R.headTilt) {
      cc.translate(0, 20 * k);
      cc.rotate(R.headTilt);
      cc.translate(0, -20 * k);
    }
    cc.scale(k, k);
    const lw = Math.max(0.45, 0.6 / Math.sqrt(k));
    const RR = { ...R, lw: (R.lw / k) * (detail ? 1.4 : 1.0), lwK: R.lwK / k };
    const hg = getHairGeometry(v, R);
    const kSide = keySideSign(R);
    const L = R.light || {};

    if (v === 'back') {
      for (const s of [-1, 1]) cl(cc, RR, ell(s * 22, 4, 3.6, 6.2), COL.skin(), COL.skinSh(), { off: 1.5, lw: 0.72 });
      cl(cc, RR, (q) => { q.moveTo(-7.5, 14); q.lineTo(7.5, 14); q.lineTo(7, 30); q.lineTo(-7, 30); q.closePath(); }, COL.skin(), COL.skinSh(), { off: 2.5, lw: 0.75 });
      drawNeckRingScar(cc, RR, 0, 22, 5.8, 5.2);
      const nape = poly([[-21, -4], [-18, 13 + sway(R, 1, 0.7)], [-9, 8], [0, 12], [9, 8], [17, 13 + sway(R, 4, 0.7)], [21, -4], [0, -20]]);
      cl(cc, RR, nape, COL.hairUnder(), COL.hairSh(), { off: 3.5, lw: 0.8 });
      drawSideLocksLayer(cc, R, v, RR, hg);
      cl(cc, RR, hg.nape, COL.hairSh(), mixHex(COL.hairSh(), P.INK_BLACK, 0.4), { off: 4.5, lw: 0.85 });
      cl(cc, RR, hg.crown, COL.hair(), COL.hairSh(), { off: 4, lw: 0.8 });
      drawPonytailLayer(cc, R, v, k, RR, hg);
      drawHairBand(cc, hg.crown, R, 0.95);
      if ((L.keyIntensity ?? 1) > 0.05) {
        fillMinusShift(cc, hg.crown, -kSide * 1.1, 1.0, hexToRgba(L.key || P.HEAT_AMBER, 0.26 * (L.keyIntensity ?? 1)));
      }
      if (R.rimSide !== 'none' && (L.rimIntensity ?? 0) > 0.05) {
        fillMinusShift(cc, hg.crown, kSide * 0.9, 0.7, hexToRgba(L.rim || P.ROOT_CYAN_PALE, 0.28 * L.rimIntensity));
      }
      return;
    }

    const F = FACE[v] || FACE['3/4'];
    // Layer 1: High ponytail behind head (front, 3/4, profile)
    drawPonytailLayer(cc, R, v, k, RR, hg);
    // Layer 2: Back hair & crown
    cl(cc, RR, hg.nape, COL.hairUnder(), mixHex(COL.hairSh(), P.INK_BLACK, 0.4), { off: 4.5, lw: 0.82 });
    cl(cc, RR, hg.crown, COL.hair(), COL.hairSh(), { off: 4, lw: 0.8 });
    if ((L.keyIntensity ?? 1) > 0.05) {
      fillMinusShift(cc, hg.crown, -kSide * 1.1, 1.0, hexToRgba(L.key || P.HEAT_AMBER, 0.26 * (L.keyIntensity ?? 1)));
    }
    if (R.rimSide !== 'none' && (L.rimIntensity ?? 0) > 0.05) {
      fillMinusShift(cc, hg.crown, kSide * 0.9, 0.7, hexToRgba(L.rim || P.ROOT_CYAN_PALE, 0.28 * L.rimIntensity));
    }

    // Ear(s)
    for (const [ex, ey] of F.ear) {
      cl(cc, RR, ell(ex, ey, 3.6, 6.2), COL.skin(), COL.skinSh(), { off: 1.4, lw: 0.72 });
      stroke(cc, (q) => { q.moveTo(ex + (ex < 0 ? 1 : -1), ey - 2.6); q.quadraticCurveTo(ex + (ex < 0 ? -1.2 : 1.2), ey, ex, ey + 2.6); }, P.SKIN_SER_SHADOW, 0.75 * lw, 0.85);
    }

    // Soft, narrower feminine face with lit-side skin plane + shaped cel shadow
    const face = facePath(v, jawDrop);
    cl(cc, RR, face, COL.skinLit(), COL.skinSh(), { off: 2.8, lw: 0.85 });
    withCleanCtx(cc, (q) => {
      q.beginPath();
      face(q);
      q.clip();
      const litS = kSide;
      const shS = -litS;
      fillA(q, (p) => {
        p.moveTo(litS * 25, -26);
        p.lineTo(litS * 13, -22);
        p.quadraticCurveTo(litS * 16, 2, litS * 10, 26);
        p.lineTo(litS * 27, 28);
        p.closePath();
      }, COL.skinHi(), 0.26);
      fillA(q, (p) => {
        p.moveTo(shS * 23, -10);
        p.quadraticCurveTo(shS * 14, 6, shS * 6, 26);
        p.lineTo(shS * 28, 28);
        p.closePath();
      }, P.SKIN_SER_SHADOW, 0.56);
      fillA(q, ell(0, -24, 30, 8), P.SKIN_SER_SHADOW, 0.3);
      // Soft cheek warmth (feminine blush)
      const bAlpha = E.blush ? E.blush * 0.45 : detail ? 0.2 : 0.14;
      const blushCol = mixHex(P.DAWN_SKY_HORIZON, P.BLOOD_DARK, 0.32);
      for (const [ex] of F.eyes) {
        fillA(q, ell(ex, 8.2, 5.2, 2.2), blushCol, bAlpha);
      }
    });

    // Eyes & arched brows
    for (const [ex0, ey, wK] of F.eyes) {
      const ex = ex0 + turnOff;
      const side = v === 'front' ? (ex0 < 0 ? -1 : 1) : ex0 < F.nose ? -1 : 1;
      drawEye2(cc, RR, ex, ey, k, E, wK, side, detail);
      drawBrow2(cc, ex, ey, k, E, wK, side, lw);
      // One faint tired under-eye line per eye in the skin shade colour (38yo dock-worker)
      const bagAlpha = E.eyeBag ? 0.38 : 0.32;
      stroke(cc, (q) => {
        q.moveTo(ex - side * 4.6 * wK, ey + 5.2);
        q.quadraticCurveTo(ex + side * 0.4 * wK, ey + 6.1, ex + side * 4.8 * wK, ey + 5.0);
      }, P.SKIN_SER_SHADOW, 0.40 * lw, bagAlpha);
    }

    // Small delicate anime female nose (tiny highlight + small shadow tick)
    if (v !== 'profile') {
      const nx = F.nose + turnOff * 1.25;
      stroke(cc, (q) => { q.moveTo(nx + 0.3, 5.2); q.lineTo(nx + 0.7, 8.0); }, COL.skinHi(), 0.85 * lw, 0.58);
      stroke(cc, (q) => { q.moveTo(nx + 0.7, 8.5); q.quadraticCurveTo(nx + 1.1, 10.2, nx - 0.8, 10.5); }, P.SKIN_SER_SHADOW, 0.85 * lw, 0.92);
      fillA(cc, ell(nx - 0.3, 10.7, 1.1, 0.55), P.SKIN_SER_SHADOW, 0.45);
      // One short faint nasolabial line per side in the skin shade colour
      const nlAlpha = detail ? 0.35 : 0.28;
      if (v === 'front') {
        for (const s of [-1, 1]) {
          stroke(cc, (q) => {
            q.moveTo(nx + s * 4.4, 11.4);
            q.quadraticCurveTo(nx + s * 5.6, 12.9, nx + s * 6.0, 14.2);
          }, P.SKIN_SER_SHADOW, 0.40 * lw, nlAlpha);
        }
      } else {
        stroke(cc, (q) => {
          q.moveTo(nx - 4.5, 11.4);
          q.quadraticCurveTo(nx - 5.6, 12.9, nx - 6.0, 14.2);
        }, P.SKIN_SER_SHADOW, 0.40 * lw, nlAlpha);
      }
    } else {
      fillA(cc, (q) => { q.moveTo(24.5, 7.6); q.lineTo(22.2, 9.2); q.lineTo(23.6, 9.8); q.closePath(); }, P.SKIN_SER_SHADOW, 0.72);
      stroke(cc, (q) => {
        q.moveTo(20.0, 11.5);
        q.quadraticCurveTo(18.8, 13.0, 18.2, 14.3);
      }, P.SKIN_SER_SHADOW, 0.40 * lw, detail ? 0.35 : 0.28);
    }

    const mouthX = F.mouth + (v === 'profile' ? -1 : turnOff * 1.05);
    drawMouth2(cc, mouthX, 17.5, v === 'profile' ? { ...E, mouth: E.mouth === 'scream' || E.mouth === 'laugh' ? 'alarmed' : E.mouth } : E, lw, R, v);

    if (E.tears) {
      for (const [ex] of F.eyes) {
        fillA(cc, (q) => { q.moveTo(ex - 1, 5); q.quadraticCurveTo(ex - 2.2, 13, ex - 1, 20); q.quadraticCurveTo(ex + 0.6, 13, ex + 0.6, 5); q.closePath(); }, P.ROOT_CYAN_PALE, 0.68);
      }
    }
    if (E.sweat) {
      fillA(cc, (q) => { q.moveTo(-15, -14); q.quadraticCurveTo(-18, -7, -15.5, -5); q.quadraticCurveTo(-13, -7, -15, -14); q.closePath(); }, P.ROOT_CYAN_PALE, 0.78);
    }

    // Layer 3: Face-framing side locks (shoulder/collarbone length)
    drawSideLocksLayer(cc, R, v, RR, hg);
    // Layer 4: Smooth side-swept fringe
    drawFringeLayer(cc, R, v, RR);
    if (R.isWet) {
      for (let s = 0; s < 3; s++) {
        stroke(cc, (q) => { q.moveTo(-9 + s * 8, -14); q.quadraticCurveTo(-10 + s * 8, -7, -7 + s * 8, -3); }, P.HAIR_SER, 0.9, 0.9);
      }
    }
    drawHairBand(cc, hg.crown, R, 1);
  });
}

// ───────────────────────────── Neck, Collar, Ring Scar & Ration Tag ─────────────────────────────
function drawNeck2(c, R, rig, view) {
  const n = rig.neck;
  const hc = rig.head;
  const topW = view === 'profile' ? 5.8 : 6.2;
  const botW = view === 'profile' ? 7.2 : 7.8;
  const neck = (q) => {
    q.moveTo(hc[0] - topW, hc[1] + 18);
    q.lineTo(hc[0] + topW, hc[1] + 18);
    q.quadraticCurveTo(n[0] + botW * 0.9, lerp(hc[1] + 18, n[1] + 8, 0.55), n[0] + botW, n[1] + 9);
    q.lineTo(n[0] - botW, n[1] + 9);
    q.quadraticCurveTo(n[0] - botW * 0.9, lerp(hc[1] + 18, n[1] + 8, 0.55), hc[0] - topW, hc[1] + 18);
    q.closePath();
  };
  cl(c, R, neck, COL.skin(), COL.skinSh(), { off: 3.5, lw: 0.8 });
  fillA(c, (q) => {
    q.moveTo(hc[0] - topW, hc[1] + 19);
    q.lineTo(hc[0] + topW, hc[1] + 19);
    q.lineTo(hc[0] + topW * 0.85, hc[1] + 27);
    q.lineTo(hc[0] - topW * 0.85, hc[1] + 27);
    q.closePath();
  }, P.SKIN_SER_SHADOW, 0.55);
  if (view === 'front' || view === '3/4') {
    // Delicate collarbone hint
    stroke(c, (q) => {
      q.moveTo(n[0] - 12, n[1] + 13);
      q.quadraticCurveTo(n[0] - 5, n[1] + 15.5, n[0] - 1.5, n[1] + 15);
      q.moveTo(n[0] + 1.5, n[1] + 15);
      q.quadraticCurveTo(n[0] + 5, n[1] + 15.5, n[0] + 12, n[1] + 13);
    }, P.SKIN_SER_SHADOW, 0.75, 0.55);
  }
  if (view !== 'back') {
    const sx = view === 'profile' ? n[0] - 3.5 : n[0] - 6.8;
    drawNeckRingScar(c, R, sx, n[1] - 11.5, 4.8, 4.3);
  }
}

function drawCollar(c, R, rig, view) {
  const n = rig.neck;
  const jc = COL.jacket(R);
  const jsh = COL.jacketSh(R);
  const jhi = COL.jacketHi(R);
  const tagRot = (R.tagJiggle || 0) * 0.28 + (R.clothSway || 0) * 0.06;
  if (view === 'back') {
    cl(c, R, (q) => {
      q.moveTo(n[0] - 18, n[1] + 23);
      q.lineTo(n[0] - 15.5, n[1] + 10);
      q.quadraticCurveTo(n[0] - 16, n[1] - 5, n[0] - 11, n[1] - 10);
      q.lineTo(n[0] + 11, n[1] - 10);
      q.quadraticCurveTo(n[0] + 16, n[1] - 5, n[0] + 15.5, n[1] + 10);
      q.lineTo(n[0] + 18, n[1] + 23);
      q.closePath();
    }, jc, jsh, { off: 3.5, lw: 0.8 });
    drawCollarRationTag(c, R, n[0] + 13, n[1] + 6, 0.12 + tagRot, 0.68);
    return;
  }

  const L = (q) => {
    q.moveTo(n[0] - 3.5, n[1] + 12);
    q.lineTo(n[0] - 16.5, n[1] + 10.5);
    q.quadraticCurveTo(n[0] - 17, n[1] - 2, n[0] - 13, n[1] - 7);
    q.lineTo(n[0] - 5.5, n[1] - 2);
    q.closePath();
  };
  const Rt = (q) => {
    q.moveTo(n[0] + 3.5, n[1] + 12);
    q.lineTo(n[0] + 16.5, n[1] + 10.5);
    q.quadraticCurveTo(n[0] + 17, n[1] - 2, n[0] + 13, n[1] - 8);
    q.lineTo(n[0] + 5.5, n[1] - 3);
    q.closePath();
  };
  if (view !== 'profile') {
    cl(c, R, L, jc, jsh, { off: 3, hi: jhi, hiA: 0.42, lw: 0.8 });
  }
  cl(c, R, Rt, jc, jsh, { off: 3, hi: jhi, hiA: 0.42, lw: 0.8 });
  const tagX = view === 'profile' ? n[0] + 9 : view === '3/4' ? n[0] + 12 : n[0] + 11;
  drawCollarRationTag(c, R, tagX, n[1] + 6, 0.1 + tagRot, 0.72);
}

// ───────────────────────────── Body: Slim Cargo Pants, Fitted Boots, Cropped Olive Jacket ─────────────────────────────
function fittedLegPath(hip, kn, ankle, dir, prof) {
  return (c) => {
    const d0x = kn[0] - hip[0], d0y = kn[1] - hip[1], l0 = Math.hypot(d0x, d0y) || 1;
    const d1x = ankle[0] - kn[0], d1y = ankle[1] - kn[1], l1 = Math.hypot(d1x, d1y) || 1;
    const u0x = d0x / l0, u0y = d0y / l0;
    const u1x = d1x / l1, u1y = d1y / l1;
    const n0x = -u0y, n0y = u0x;
    const n1x = -u1y, n1y = u1x;
    let nmx = n0x + n1x, nmy = n0y + n1y;
    const nml = Math.hypot(nmx, nmy) || 1;
    nmx /= nml;
    nmy /= nml;
    const a0 = Math.atan2(d0y, d0x);
    const a1 = Math.atan2(d1y, d1x);

    const ra = prof ? 15.8 : 18.0;
    const rm = 7.8;
    const rb = 4.8;
    const rThighMid = prof ? 15.2 : 16.8;
    const rCalfMid = 9.6;

    // Mid-thigh and mid-calf control points with fuller feminine curve & knee/ankle taper
    const tMx = lerp(hip[0], kn[0], 0.38);
    const tMy = lerp(hip[1], kn[1], 0.38);
    const cMx = lerp(kn[0], ankle[0], 0.36);
    const cMy = lerp(kn[1], ankle[1], 0.36);
    const outS = prof ? -0.6 : -dir; // +n0 is screen-left when leg goes down

    c.moveTo(hip[0] + n0x * ra, hip[1] + n0y * ra);
    c.quadraticCurveTo(tMx + n0x * (rThighMid + (outS > 0 ? 4.8 : 0.4)), tMy + n0y * rThighMid, kn[0] + nmx * rm, kn[1] + nmy * rm);
    c.quadraticCurveTo(cMx + n1x * (rCalfMid + (outS > 0 ? 2.8 : 1.0)), cMy + n1y * rCalfMid, ankle[0] + n1x * rb, ankle[1] + n1y * rb);
    c.arc(ankle[0], ankle[1], rb, a1 + Math.PI / 2, a1 - Math.PI / 2, true);
    c.quadraticCurveTo(cMx - n1x * (rCalfMid + (outS < 0 ? 2.8 : 1.0)), cMy - n1y * rCalfMid, kn[0] - nmx * rm, kn[1] - nmy * rm);
    c.quadraticCurveTo(tMx - n0x * (rThighMid + (outS < 0 ? 4.8 : 0.4)), tMy - n0y * rThighMid, hip[0] - n0x * ra, hip[1] - n0y * ra);
    c.arc(hip[0], hip[1], ra, a0 - Math.PI / 2, a0 + Math.PI / 2, true);
    c.closePath();
  };
}

function drawLeg2(c, R, rig, i, view) {
  const hip = rig.hip[i];
  const kn = rig.kn[i];
  const ft = rig.ft[i];
  const dir = view === 'profile' || view === '3/4' ? 1 : i === 0 ? -1 : 1;
  const prof = view === 'profile';

  // Fitted curved female cargo work pants (outer thigh curve, slim knee, tapered ankle)
  cl(c, R, fittedLegPath(hip, kn, [ft[0], ft[1] - 11], dir, prof), COL.pants(R), COL.pantsSh(), { off: 5.0, lw: 0.85 });

  // Compact cargo pocket flap on outer thigh
  const px = lerp(hip[0], kn[0], 0.42) + (view === 'front' ? (i === 0 ? -5.4 : 5.4) : i === 1 ? 3.8 : -3.8);
  const py = lerp(hip[1], kn[1], 0.42);
  cl(c, R, rrect(px - 4.4, py - 6.5, 8.8, 11.5, 2.0), mixHex(COL.pants(R), P.SER_JACKET, 0.25), COL.pantsSh(), { off: 2.0, lw: 0.6 });
  stroke(c, (q) => { q.moveTo(px - 4.4, py - 2.0); q.lineTo(px + 4.4, py - 2.0); }, P.INK_BLACK, 0.75, 0.75);
  // Knee seam
  stroke(c, (q) => { q.moveTo(kn[0] - 4.2, kn[1]); q.quadraticCurveTo(kn[0], kn[1] + 2.2, kn[0] + 4.2, kn[1]); }, P.INK_BLACK, 0.75, 0.45);

  // Smaller, trimmer scuffed dock boots
  const bTop = [ft[0], ft[1] - 13];
  const bBot = [ft[0], ft[1] - 2.5];
  cl(c, R, limbPath(bTop, bBot, 5.1, 5.5), COL.leather(), COL.leatherSh(), { off: 2.8, lw: 0.78 });
  const toeX = ft[0] + dir * 8.2;
  const bootFoot = (q) => {
    q.moveTo(ft[0] - dir * 5.0, ft[1] - 6.8);
    q.lineTo(ft[0] + dir * 3.0, ft[1] - 6.8);
    q.quadraticCurveTo(toeX + dir * 2.2, ft[1] - 5.0, toeX + dir * 2.2, ft[1] - 1);
    q.lineTo(ft[0] - dir * 5.0, ft[1] - 1);
    q.closePath();
  };
  cl(c, R, bootFoot, COL.leather(), COL.leatherSh(), { off: 2.6, lw: 0.78 });
  // Tread sole + boot strap + scuff mark
  fillA(c, rrect(ft[0] - dir * 5.0, ft[1] - 1.9, dir * 12.6, 1.9, 0.7), P.INK_BLACK, 0.95);
  fillA(c, rrect(ft[0] - 4.8, ft[1] - 11.8, 9.6, 2.0, 0.7), COL.metalSh(), 0.9);
  stroke(c, (q) => { q.moveTo(ft[0] + dir * 2.5, ft[1] - 4.6); q.lineTo(ft[0] + dir * 6.0, ft[1] - 3.2); }, P.SHOP_STEEL_LIGHT, 0.85, 0.65);

  // Key-side fading rim on leg
  const kSide = keySideSign(R);
  const L = R.light || {};
  if (((kSide < 0 && i === 0) || (kSide > 0 && i === 1)) && (L.keyIntensity ?? 1) > 0.05) {
    drawFadingRim(c, R, [[hip[0] + kSide * 10, hip[1] + 6], [kn[0] + kSide * 7, kn[1]], [ft[0] + kSide * 4.8, ft[1] - 15]], 1.7, L.key || P.HEAT_AMBER, 0.6 * (L.keyIntensity ?? 1), 0);
  }
}

function drawHand2(c, R, ha, dir, stain = false) {
  // Smaller, slimmer hand with fingerless glove & relaxed curled fingers
  cl(c, R, ell(ha[0], ha[1] + 0.5, 3.4, 3.8, dir * 0.16), COL.glove(), COL.gloveSh(), { off: 1.4, lw: 0.65 });
  const fingers = (q) => {
    q.moveTo(ha[0] - dir * 2.0, ha[1] + 3.2);
    q.quadraticCurveTo(ha[0] - dir * 1.4, ha[1] + 7.2, ha[0] + dir * 1.2, ha[1] + 7.0);
    q.quadraticCurveTo(ha[0] + dir * 3.2, ha[1] + 5.6, ha[0] + dir * 2.4, ha[1] + 2.8);
    q.closePath();
  };
  cl(c, R, fingers, COL.skin(), COL.skinSh(), { off: 1.0, lw: 0.55 });
  fillA(c, ell(ha[0] - dir * 2.4, ha[1] + 2.6, 1.3, 1.8, -dir * 0.3), COL.skin(), 1);
  if (stain) {
    fillA(c, ell(ha[0] + dir * 1.0, ha[1] - 0.6, 2.6, 2.2), P.BLOOD_DARK, 0.85);
  }
}

function drawArm2(c, R, rig, i, view) {
  const sh = rig.sh[i];
  const el = rig.el[i];
  const ha = rig.ha[i];
  const jc = COL.jacket(R);
  const jsh = COL.jacketSh(R);
  const jhi = COL.jacketHi(R);
  const stain = R.isStained && i === 0;

  // Slimmer rolled sleeve pushed up to upper forearm with soft forearm taper
  const cuffPt = [lerp(el[0], ha[0], 0.30), lerp(el[1], ha[1], 0.30)];
  const midTape = [lerp(sh[0], el[0], 0.54), lerp(sh[1], el[1], 0.54)];
  cl(c, R, bentLimbPath(sh, el, cuffPt, 7.2, 5.5, 5.3), jc, jsh, { off: 3.6, hi: jhi, hiA: 0.35, lw: 0.78 });

  // Hi-vis accent strip on upper sleeve
  stroke(c, (q) => {
    const dx = el[0] - sh[0], dy = el[1] - sh[1], l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l * 5.2, ny = dx / l * 5.2;
    q.moveTo(midTape[0] - nx, midTape[1] - ny);
    q.lineTo(midTape[0] + nx, midTape[1] + ny);
  }, COL.hiVis(), 2.4, 0.92);
  stroke(c, (q) => {
    const dx = el[0] - sh[0], dy = el[1] - sh[1], l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l * 5.0, ny = dx / l * 5.0;
    q.moveTo(midTape[0] - nx, midTape[1] - ny);
    q.lineTo(midTape[0] + nx, midTape[1] + ny);
  }, COL.hiVisRefl(), 0.9, 0.85);

  // Rolled olive cuff (plus optional crimson wipe stain)
  cl(c, R, limbPath([lerp(el[0], ha[0], 0.21), lerp(el[1], ha[1], 0.21)], cuffPt, 6.4, 6.4), stain ? P.BLOOD_DARK : jc, jsh, { off: 1.8, hi: jhi, hiA: 0.3, lw: 0.72 });

  // Slim tapered bare forearm down to delicate wrist
  cl(c, R, limbPath(cuffPt, ha, 4.8, 3.0, 0, 0.55), COL.skin(), COL.skinSh(), { off: 2.2, hi: COL.skinHi(), hiA: 0.35, lw: 0.72 });

  // Fading one-sided rim on key-side arm
  const kSide = keySideSign(R);
  const L = R.light || {};
  if (((kSide < 0 && i === 0) || (kSide > 0 && i === 1)) && (L.keyIntensity ?? 1) > 0.05) {
    drawFadingRim(c, R, [[sh[0] + kSide * 6.5, sh[1] - 2], [el[0] + kSide * 5.6, el[1]], [cuffPt[0] + kSide * 5.2, cuffPt[1]]], 1.7, L.key || P.HEAT_AMBER, 0.72 * (L.keyIntensity ?? 1), 0);
  }

  const dir = view === 'profile' ? 1 : i === 0 ? -1 : 1;
  drawHand2(c, R, ha, dir, stain);
}

function drawTorsoAndJacket(c, R, rig, view) {
  const shL = rig.sh[0], shR = rig.sh[1];
  const hipL = rig.hip[0], hipR = rig.hip[1];
  const cx = (shL[0] + shR[0]) * 0.5;
  const hipCx = (hipL[0] + hipR[0]) * 0.5;
  const waistY = rig.pelvis[1] - 42;
  const bustY = lerp((shL[1] + shR[1]) * 0.5, waistY, 0.44);
  const hemY = waistY + 9;
  const prof = view === 'profile';
  const chestK = R.breath?.chestScale ?? 1;
  const wHalf = (prof ? 8.8 : view === '3/4' ? 9.4 : 10.2) * chestK;
  const wCx = lerp(cx, hipCx, 0.48);
  const cSway = (R.clothSway || 0) * 5.5;

  // Fitted dark top inside jacket: clear hourglass bust -> pinched waist -> wide feminine hip flare
  const topPoly = (q) => {
    if (prof) {
      q.moveTo(shL[0] + 2, shL[1] + 2);
      q.lineTo(shR[0] + 4, shR[1] + 4);
      q.quadraticCurveTo(cx + 25, bustY - 4, cx + 21.5, bustY + 2);
      q.quadraticCurveTo(cx + 15, bustY + 12, cx + wHalf, waistY);
      q.quadraticCurveTo(cx + 18, rig.pelvis[1] - 16, hipR[0] + 8, rig.pelvis[1] + 5);
      q.lineTo(hipL[0] - 10, rig.pelvis[1] + 5);
      q.quadraticCurveTo(cx - 11.5, waistY + 4, shL[0] + 2, shL[1] + 2);
      q.closePath();
      return;
    }
    const bustApexL = Math.min(shL[0] + 1, wCx - (view === '3/4' ? 21.5 : 26.0));
    const bustApexR = Math.max(shR[0] - 1, wCx + (view === '3/4' ? 27.0 : 26.0));
    const hipOutL = hipL[0] - 11.5;
    const hipOutR = hipR[0] + 11.5;
    q.moveTo(shL[0] + 5, shL[1] + 2);
    q.lineTo(shR[0] - 5, shR[1] + 2);
    q.quadraticCurveTo(bustApexR + 2, bustY - 6, bustApexR, bustY + 2);
    q.quadraticCurveTo(bustApexR - 3, bustY + 12, wCx + wHalf, waistY);
    q.quadraticCurveTo(lerp(wCx + wHalf, hipOutR, 0.72), rig.pelvis[1] - 18, hipOutR, rig.pelvis[1] + 5);
    q.lineTo(hipOutL, rig.pelvis[1] + 5);
    q.quadraticCurveTo(lerp(wCx - wHalf, hipOutL, 0.72), rig.pelvis[1] - 18, wCx - wHalf, waistY);
    q.quadraticCurveTo(bustApexL + 3, bustY + 12, bustApexL, bustY + 2);
    q.quadraticCurveTo(bustApexL - 2, bustY - 6, shL[0] + 5, shL[1] + 2);
    q.closePath();
  };
  cl(c, R, topPoly, COL.top(R), COL.topSh(), { off: 6.5, lw: 0.85 });

  // Bust volume shading & under-bust contour on fitted dark top (front & 3/4)
  if (view === 'front' || view === '3/4') {
    const bustW = view === '3/4' ? 16.0 : 18.0;
    const bxOff = view === '3/4' ? 3.5 : 0;
    fillA(c, ell(cx + bxOff - bustW * 0.48, bustY - 1.5, 5.2, 3.6, -0.15), P.SHOP_STEEL, 0.36);
    fillA(c, ell(cx + bxOff + bustW * 0.48, bustY - 1.5, 5.2, 3.6, 0.15), P.SHOP_STEEL, 0.36);
    fillA(c, (q) => {
      q.moveTo(cx + bxOff - bustW * 0.92, bustY + 4.5);
      q.quadraticCurveTo(cx + bxOff - bustW * 0.35, bustY + 14.5, cx + bxOff - 1.5, bustY + 8);
      q.quadraticCurveTo(cx + bxOff - bustW * 0.35, bustY + 10.5, cx + bxOff - bustW * 0.92, bustY + 4.5);
      q.moveTo(cx + bxOff + 1.5, bustY + 8);
      q.quadraticCurveTo(cx + bxOff + bustW * 0.35, bustY + 14.5, cx + bxOff + bustW * 0.92, bustY + 4.5);
      q.quadraticCurveTo(cx + bxOff + bustW * 0.35, bustY + 10.5, cx + bxOff + 1.5, bustY + 8);
      q.closePath();
    }, P.INK_BLACK, 0.65);
    stroke(c, (q) => {
      q.moveTo(cx + bxOff - bustW * 0.88, bustY + 4.5);
      q.quadraticCurveTo(cx + bxOff - bustW * 0.34, bustY + 12.2, cx + bxOff - 1.5, bustY + 8);
      q.moveTo(cx + bxOff + 1.5, bustY + 8);
      q.quadraticCurveTo(cx + bxOff + bustW * 0.38, bustY + 12.2, cx + bxOff + bustW * 0.88, bustY + 4.3);
    }, P.INK_BLACK, 1.05, 0.72);
  }

  // Utility hook belt sitting on the hips, angled with hip tilt in contrapposto
  const beltCx = hipCx;
  const beltCy = (hipL[1] + hipR[1]) * 0.5 - 2;
  const beltAng = prof ? 0 : Math.atan2(hipR[1] - hipL[1], hipR[0] - hipL[0]);
  const beltW = Math.abs(hipR[0] - hipL[0]) + (prof ? 12 : 14);
  withCleanCtx(c, (q) => {
    q.translate(beltCx, beltCy);
    q.rotate(beltAng);
    cl(q, R, rrect(-beltW * 0.5, -4.0, beltW, 8, 2.2), COL.leather(), COL.leatherSh(), { off: 2.4, lw: 0.78 });
    cl(q, R, rrect(-5.0, -5.0, 10, 10, 2), COL.metal(), COL.metalSh(), { off: 1.6, hi: P.PURE_WHITE, hiA: 0.5, lw: 0.62 });
    if (!prof) {
      cl(q, R, rrect(-beltW * 0.5 + 1.5, -1.5, 9, 11.5, 2.2), COL.leather(), COL.leatherSh(), { off: 1.8, lw: 0.62 });
    }
    const hookX = beltW * 0.5 - 5;
    stroke(q, (p) => {
      p.moveTo(hookX, 3.5);
      p.lineTo(hookX + 2, 12);
      p.arc(hookX - 1, 14.5, 3.2, 0, Math.PI * 1.35);
    }, COL.metal(), 1.8, 0.95);
  });

  // Cropped fitted rugged olive work jacket (tapers in at waist, slightly flared hem at waist/upper hip)
  const jc = COL.jacket(R);
  const jsh = COL.jacketSh(R);
  const jhi = COL.jacketHi(R);

  if (view === 'back') {
    const backJ = (q) => {
      q.moveTo(shL[0] + 2, shL[1] - 2);
      q.lineTo(shR[0] - 2, shR[1] - 2);
      q.quadraticCurveTo(wCx + wHalf + 2.5 + cSway * 0.4, waistY - 2, wCx + wHalf + 4.8 + cSway, hemY);
      q.lineTo(wCx - wHalf - 4.8 + cSway, hemY);
      q.quadraticCurveTo(wCx - wHalf - 2.5 + cSway * 0.4, waistY - 2, shL[0] + 2, shL[1] - 2);
      q.closePath();
    };
    cl(c, R, backJ, jc, jsh, { off: 8, hi: jhi, hiA: 0.4, g: [cx, -270, 130], lw: 0.85 });
    withCleanCtx(c, (q) => {
      q.beginPath();
      backJ(q);
      q.clip();
      fillA(q, rrect(wCx - 22, hemY - 7, 44, 3.4, 1), COL.hiVis(), 0.92);
      fillA(q, rrect(wCx - 22, hemY - 5.9, 44, 1.1, 0.4), COL.hiVisRefl(), 0.88);
      fillA(q, rrect(cx - 22, shL[1] + 22, 44, 3.8, 1), COL.hiVis(), 0.88);
      fillA(q, rrect(cx - 22, shL[1] + 23.2, 44, 1.2, 0.4), COL.hiVisRefl(), 0.85);
    });
    return;
  }

  for (const s of [0, 1]) {
    if (prof && s === 0) continue;
    const sg = s === 0 ? -1 : 1;
    const sh = rig.sh[s];
    const inX = cx + sg * (prof ? -3 : 4.8);
    const hemOutX = wCx + sg * (wHalf + 6.8) + cSway;
    const waistOutX = wCx + sg * (wHalf + 1.6) + cSway * 0.35;
    const bustApexX = cx + sg * (view === '3/4' ? (s === 1 ? 27.5 : 19.5) : 28.2);
    const lapelOutX = inX + sg * (view === '3/4' ? (s === 1 ? 9.5 : 5.5) : 9.2);
    const panel = (q) => {
      q.moveTo(rig.neck[0] + sg * 9.0, rig.neck[1] + 5);
      // softer rounded shoulder slope
      q.quadraticCurveTo(lerp(rig.neck[0] + sg * 9.0, sh[0], 0.55), sh[1] - 3, sh[0] - sg * 0.5, sh[1] - 1);
      if (prof) {
        q.quadraticCurveTo(cx + 26.0, bustY - 4, cx + 22.8, bustY + 2);
        q.quadraticCurveTo(cx + 16.0, bustY + 12, cx + 9.2, waistY);
        q.quadraticCurveTo(cx + 11.2 + cSway * 0.35, waistY + 7, cx + 14.0 + cSway, hemY);
        q.lineTo(shL[0] + 1 + cSway, hemY);
        q.quadraticCurveTo(cx - 9 + cSway * 0.35, waistY + 2, rig.neck[0] + sg * 9.0, rig.neck[1] + 5);
      } else {
        q.quadraticCurveTo(bustApexX + sg * 1.5, bustY - 6, bustApexX, bustY + 2);
        q.quadraticCurveTo(bustApexX - sg * 2.5, bustY + 12, waistOutX, waistY - 1);
        q.quadraticCurveTo(wCx + sg * (wHalf + 4.8) + cSway * 0.7, waistY + 5, hemOutX, hemY);
        q.lineTo(inX + sg * 2.0 + cSway * 0.75, hemY);
        q.quadraticCurveTo(inX + sg * 1.0, waistY - 4, lapelOutX, bustY + 2);
        q.quadraticCurveTo(lapelOutX - sg * 1.5, bustY - 12, rig.neck[0] + sg * 9.0, rig.neck[1] + 5);
      }
      q.closePath();
    };
    cl(c, R, panel, jc, jsh, { off: 7, hi: jhi, hiA: 0.45, lw: 0.85 });

    // Under-bust shade, jacket fold lines over bust, hi-vis tape strip & chest pocket
    withCleanCtx(c, (q) => {
      q.beginPath();
      panel(q);
      q.clip();
      // Upper-bust highlight + clear shade under the bust
      if (!prof) {
        q.fillStyle = hexToRgba(jhi, 0.45);
        q.beginPath();
        q.ellipse(lerp(lapelOutX, bustApexX, 0.5), bustY - 4, 7.5, 4.8, sg * 0.15, 0, Math.PI * 2);
        q.fill();
      }
      q.fillStyle = jsh;
      q.beginPath();
      if (prof) {
        q.moveTo(cx + 6, bustY + 4);
        q.quadraticCurveTo(cx + 21, bustY + 11, cx + 13, bustY + 16);
        q.lineTo(cx + 4, bustY + 11);
      } else {
        q.moveTo(lapelOutX - sg * 1, bustY + 5);
        q.quadraticCurveTo(lerp(lapelOutX, bustApexX, 0.52), bustY + 14.5, bustApexX - sg * 1.5, bustY + 5);
        q.quadraticCurveTo(lerp(lapelOutX, bustApexX, 0.52), bustY + 8.5, lapelOutX - sg * 1, bustY + 5);
      }
      q.closePath();
      q.fill();
      // Jacket lapel & fold lines shaping the bust
      q.strokeStyle = hexToRgba(P.INK_BLACK, 0.65);
      q.lineWidth = 0.95;
      q.beginPath();
      if (prof) {
        q.moveTo(cx + 7, bustY + 5);
        q.quadraticCurveTo(cx + 19, bustY + 10, cx + 10, waistY - 1);
      } else {
        q.moveTo(bustApexX - sg * 1.5, bustY + 2);
        q.quadraticCurveTo(lerp(lapelOutX, bustApexX, 0.5), bustY + 10.5, lapelOutX, bustY + 6);
        q.moveTo(lerp(lapelOutX, bustApexX, 0.48), bustY + 10);
        q.quadraticCurveTo(lerp(inX, waistOutX, 0.65), waistY - 8, waistOutX - sg * 2, waistY);
      }
      q.stroke();

      q.fillStyle = COL.hiVis();
      q.fillRect(cx - 50, hemY - 7, 100, 3.4);
      q.fillStyle = COL.hiVisRefl();
      q.fillRect(cx - 50, hemY - 5.9, 100, 1.1);
      // Chest pocket
      const pkX = lerp(inX, sh[0], 0.48) - 4.5;
      const pkY = sh[1] + 20;
      q.strokeStyle = hexToRgba(P.INK_BLACK, 0.72);
      q.lineWidth = 0.85;
      q.strokeRect(pkX, pkY, 9, 10);
      q.beginPath();
      q.moveTo(pkX, pkY + 3.2);
      q.lineTo(pkX + 9, pkY + 3.2);
      q.stroke();
    });

    // Thin fading key-side rim on shoulder slope
    const kSide = keySideSign(R);
    const L = R.light || {};
    if (((kSide < 0 && s === 0) || (kSide > 0 && s === 1)) && (L.keyIntensity ?? 1) > 0.05) {
      drawFadingRim(
        c,
        R,
        [[rig.neck[0] + sg * 9, rig.neck[1] + 5], [lerp(rig.neck[0], sh[0], 0.55), sh[1] - 2], [sh[0] + sg * 3, sh[1] + 5]],
        2.1,
        L.key || P.HEAT_AMBER,
        0.78 * (L.keyIntensity ?? 1),
        0.05
      );
    }
  }
}

function drawStool2(c, R, rig) {
  const p = rig.pelvis;
  cl(c, R, rrect(p[0] - 26, p[1] + 6, 52, 8, 3), P.SHOP_STEEL, P.SHOP_RUST, { off: 2, lw: 0.8 });
  for (const s of [-1, 1]) cl(c, R, capsule([p[0] + s * 18, p[1] + 13], [p[0] + s * 26, 0], 3, 3), P.SHOP_STEEL, P.SHOP_RUST, { off: 1.5, lw: 0.7 });
}

// ───────────────────────────── Full Figure ─────────────────────────────
function drawFigure(c, R, scale) {
  let view = R.view === 'top' ? '3/4' : R.view;
  const rig = getRig(R.pose, view, R.t, R);
  const top = rig.head[1] - 58;
  drawSoftShadow(c, rig.pelvis[0] * 0.4, 0, 68, 12, 0.52, P.INK_BLACK);

  silhouettePass(c, R, scale, [-180, top - 30, 180, 30], (o) => {
    if (rig.stool) drawStool2(o, R, rig);
    if (rig.chain) {
      stroke(o, (q) => {
        q.moveTo(rig.ha[1][0], rig.ha[1][1]);
        q.lineTo(rig.ha[1][0] + 2, rig.ha[1][1] - 90);
      }, P.SCAR_METAL, 3.0, 0.9);
    }

    if (view === 'back') {
      drawLeg2(o, R, rig, 0, view);
      drawLeg2(o, R, rig, 1, view);
      drawArm2(o, R, rig, 0, view);
      drawArm2(o, R, rig, 1, view);
      drawTorsoAndJacket(o, R, rig, view);
      drawCollar(o, R, rig, view);
      drawHead2(o, R, [rig.head[0], rig.head[1] + rig.chin * 0.4], 'back', R.expression, HEAD_K);
      return;
    }

    drawLeg2(o, R, rig, 0, view);
    drawLeg2(o, R, rig, 1, view);
    if (view === '3/4' || view === 'profile') drawArm2(o, R, rig, 0, view);
    drawTorsoAndJacket(o, R, rig, view);
    if (view === 'front') drawArm2(o, R, rig, 0, view);
    drawArm2(o, R, rig, 1, view);
    drawNeck2(o, R, rig, view);
    drawHead2(o, R, [rig.head[0], rig.head[1] + rig.chin * 0.5], view, R.expression, HEAD_K);
    drawCollar(o, R, rig, view);

    if (rig.ration) {
      const hx = rig.ha[1][0] + 10;
      const hy = rig.ha[1][1] - 3;
      o.save();
      o.translate(hx, hy);
      o.rotate(-0.2);
      cl(o, R, rrect(-13, -7, 26, 14, 2.5), P.SYSTEM_SILVER, P.SHOP_STEEL, { off: 3, hi: P.PURE_WHITE, hiA: 0.65, lw: 0.7 });
      fillA(o, rrect(5, -5.5, 7, 11, 1.2), P.SHOP_RUST, 0.9);
      o.restore();
    }
  });

  if (R.isWet) {
    drawRainOnSurface(c, { x: -110, y: -380, w: 220, h: 370 }, { t: R.t, seed: R.seed, count: 24 });
  }
}

// ───────────────────────────── Macro Sub-Draws (Preserved) ─────────────────────────────
function macroBg(c, R, colA, colB) {
  c.save();
  const g = c.createRadialGradient(0, -210, 20, 0, -210, 380);
  g.addColorStop(0, colA);
  g.addColorStop(1, P.RAIN_BG);
  c.fillStyle = g;
  c.fillRect(-440, -560, 880, 720);
  if (colB) {
    const g2 = c.createLinearGradient(-280, -520, 280, 100);
    g2.addColorStop(0, hexToRgba(colB, 0.24));
    g2.addColorStop(1, hexToRgba(colB, 0));
    c.fillStyle = g2;
    c.fillRect(-440, -560, 880, 720);
  }
  const rng = mulberry32(hashSeed(R.seed, 'ser_bokeh'));
  for (let k = 0; k < 8; k++) {
    drawGlow(c, -180 + rng() * 360, -440 + rng() * 420, 18 + rng() * 34, k % 2 ? colB || P.HEAT_AMBER : P.ROOT_CYAN_DIM, 0.12);
  }
  c.restore();
}

function drawSkinTexture(c, x, y, w, h, seed, count = 36) {
  const rng = mulberry32(hashSeed(seed, 'ser_skin_tex'));
  for (let k = 0; k < count; k++) {
    const px = x + rng() * w;
    const py = y + rng() * h;
    fillA(c, circ(px, py, 0.55 + rng() * 0.8), P.SKIN_SER_SHADOW, 0.08 + rng() * 0.08);
  }
}

function drawSerMacroHand(c, R, o) {
  const { x, y, rot = 0, s = 1, curl = [0, 0, 0, 0, 0], spread = 0.12, back = true, rng } = o;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s, s);
  const skin = P.SKIN_SER;
  const skinSh = P.SKIN_SER_SHADOW;
  const skinHi = mixHex(P.SKIN_SER, P.HEAT_WHITE_HOT, 0.28);

  if (o.sleeve) {
    cel(c, R, capsule([0, 210], [0, 115], 44, 42), o.sleeve, o.sleeveSh, { off: 12, hi: P.SER_JACKET, hiA: 0.4, rimW: 3.5, lw: 1.5 });
  }
  cel(c, R, capsule([0, 130], [0, 62], 32, 36), skin, skinSh, { off: 10, hi: skinHi, lw: 1.5, rimW: 3.5 });

  const palm = (cc) => {
    cc.moveTo(-42, -6);
    cc.quadraticCurveTo(-46, 48, -30, 76);
    cc.quadraticCurveTo(0, 94, 32, 74);
    cc.quadraticCurveTo(48, 38, 42, -10);
    cc.quadraticCurveTo(0, -22, -42, -6);
    cc.closePath();
  };

  const roots = [[-32, -6], [-11, -14], [11, -14], [31, -8]];
  const lens = [44, 58, 64, 58];
  for (let fi = 0; fi < 4; fi++) {
    const k = curl[fi + 1] ?? 0;
    let [px, py] = roots[fi];
    let ang = -Math.PI / 2 + (fi - 1.5) * spread;
    const segs = [0.45, 0.32, 0.27];
    const width = [10.5, 9.8, 9.5, 9.8][fi];
    const pts = [[px, py]];
    const angs = [];
    for (let sI = 0; sI < 3; sI++) {
      const L = lens[fi] * segs[sI] * (1 - 0.45 * k);
      ang += k * 0.55 * (back ? 1 : -1) * 0.6;
      px += Math.cos(ang) * L;
      py += Math.sin(ang) * L;
      pts.push([px, py]);
      angs.push(ang);
    }
    const line = (dx = 0, dy = 0) => (cc) => {
      cc.moveTo(pts[0][0] + dx, pts[0][1] + dy);
      for (let j = 1; j < pts.length; j++) cc.lineTo(pts[j][0] + dx, pts[j][1] + dy);
    };
    stroke(c, line(0, 0), P.INK_BLACK, width * 2 + R.lw * 1.2);
    stroke(c, line(0, 0), skin, width * 2);
    const d = width * 0.42;
    stroke(c, line(-R.kx * d, -R.ky * d), skinSh, width * 2 - 2 * d);
    stroke(c, line(R.kx * d * 0.3, R.ky * d * 0.3), skin, width * 2 - 2 * d - 2);
    stroke(c, line(R.kx * d * 1.05, R.ky * d * 1.05), skinHi, width * 0.45, 0.68);

    for (let j = 1; j < 3; j++) {
      const [jx, jy] = pts[j];
      const a = angs[j - 1] + Math.PI / 2;
      stroke(
        c,
        (cc) => {
          cc.moveTo(jx - Math.cos(a) * width * 0.55, jy - Math.sin(a) * width * 0.55);
          cc.lineTo(jx + Math.cos(a) * width * 0.48, jy + Math.sin(a) * width * 0.48);
        },
        skinSh,
        1.5,
        0.85
      );
    }
    if (back) {
      const na = angs[2];
      const [tx, ty] = pts[3];
      c.save();
      c.translate(tx - Math.cos(na) * 6.5, ty - Math.sin(na) * 6.5);
      c.rotate(na + Math.PI / 2);
      cel(c, R, (cc) => cc.roundRect(-5.5, -6.5, 11, 11, 4.5), mixHex(P.SKIN_SER, P.SYSTEM_WHITE, 0.35), skinSh, { off: 2, lw: 0.8, rim: false });
      fillA(c, (cc) => cc.roundRect(-4.5, -6.5, 9, 2.2, 1), P.INK_BLACK, 0.45);
      c.restore();
    }
  }

  cel(c, R, palm, skin, skinSh, { off: 12, g: [0, 30, 60], hi: skinHi, hiK: 0.3, lw: 1.5, rimW: 3.5 });
  for (const [rx, ry] of roots) {
    fillA(c, ell(rx, ry + 6, 5.5, 3.2), skinHi, 0.45);
    stroke(c, (cc) => { cc.moveTo(rx * 0.4, 68); cc.quadraticCurveTo(rx * 0.7, 38, rx, ry + 10); }, skinSh, 1.2, 0.35);
  }
  const tc = curl[0] ?? 0;
  const t0 = [36, 40], t1 = [60 - tc * 16, 6 + tc * 4], t2 = [68 - tc * 32, -20 + tc * 12];
  cel(c, R, capsule(t0, t1, 14, 11.5), skin, skinSh, { off: 5, hi: skinHi, lw: 1.4, rimW: 3 });
  cel(c, R, capsule(t1, t2, 11.5, 9.5), skin, skinSh, { off: 4, hi: skinHi, lw: 1.4, rimW: 3 });

  const r2 = rng || mulberry32(1);
  for (let k = 0; k < 12; k++) {
    fillA(c, ell(-28 + r2() * 56, 8 + r2() * 58, 2.5 + r2() * 4.5, 1.2 + r2() * 2.5, r2()), P.SKIN_SER_SHADOW, 0.25 + r2() * 0.2);
  }
  stroke(c, (cc) => { cc.moveTo(-16, 28); cc.lineTo(8, 22); }, P.SCAR_PALE, 1.4, 0.45);
  c.restore();
}

function drawMacroNeckRingScar(c, R) {
  macroBg(c, R, P.SHOP_RUST, P.HEAT_AMBER);
  const skinHi = mixHex(P.SKIN_SER, P.HEAT_WHITE_HOT, 0.28);
  drawGlow(c, -30, -240, 170, R.isWet ? P.ROOT_CYAN_DIM : P.HEAT_AMBER, 0.26);

  const neckShape = (cc) => {
    cc.moveTo(-102, -395);
    cc.quadraticCurveTo(-70, -270, -76, -168);
    cc.quadraticCurveTo(-96, -108, -148, -70);
    cc.lineTo(156, -70);
    cc.quadraticCurveTo(96, -118, 72, -195);
    cc.quadraticCurveTo(62, -290, 90, -395);
    cc.closePath();
  };
  cel(c, R, neckShape, P.SKIN_SER, P.SKIN_SER_SHADOW, { off: 26, g: [0, -230, 140], hi: skinHi, hiA: 0.36, rimW: 4.5 });

  c.save();
  c.beginPath();
  neckShape(c);
  c.clip();
  fillA(c, ell(-14, -366, 108, 44), P.SKIN_SER_SHADOW, 0.62);
  stroke(c, (cc) => { cc.moveTo(-54, -330); cc.quadraticCurveTo(-20, -230, -8, -118); }, P.SKIN_SER_SHADOW, 6.0, 0.55);
  stroke(c, (cc) => { cc.moveTo(46, -320); cc.quadraticCurveTo(22, -230, 16, -125); }, P.SKIN_SER_SHADOW, 3.8, 0.42);
  stroke(c, (cc) => { cc.moveTo(-48, -120); cc.quadraticCurveTo(0, -102, 52, -122); }, P.SKIN_SER_SHADOW, 3.2, 0.45);
  drawSkinTexture(c, -95, -360, 190, 260, R.seed, 68);
  c.restore();

  cel(c, R, ell(-82, -328, 16, 28, -0.15), P.SKIN_SER, P.SKIN_SER_SHADOW, { off: 6, hi: skinHi, rimW: 3 });
  stroke(c, (cc) => cc.arc(-82, -328, 10, -1.0, 1.5), P.SKIN_SER_SHADOW, 2.4, 0.72);

  cel(c, R, circ(12, -342, 46), P.HAIR_SER, P.INK_BLACK, { off: 11, hi: P.SHOP_STEEL_LIGHT, hiA: 0.34, rimW: 3.5 });
  stroke(c, (cc) => cc.arc(12, -342, 30, -2.4, 0.5), P.SHOP_STEEL_LIGHT, 2.2, 0.52);
  stroke(c, circ(12, -342, 44.5), P.SER_JACKET_SHADOW, 4.0, 0.9);
  const scalp = (cc) => {
    cc.moveTo(-102, -368);
    cc.lineTo(94, -368);
    cc.lineTo(84, -310);
    cc.quadraticCurveTo(24, -324, -24, -308);
    cc.quadraticCurveTo(-68, -318, -94, -302);
    cc.closePath();
  };
  cel(c, R, scalp, P.HAIR_SER, P.INK_BLACK, { off: 12, hi: P.SHOP_STEEL_LIGHT, hiA: 0.3, rimW: 3.5 });
  for (const [wx, wy, ex, ey] of [[-48, -314, -55, -278], [-18, -310, -20, -272], [32, -316, 38, -280]]) {
    stroke(c, (cc) => { cc.moveTo(wx, wy); cc.quadraticCurveTo(wx + 4, (wy + ey) * 0.5, ex, ey); }, P.HAIR_SER, 3.6, 0.94);
    stroke(c, (cc) => { cc.moveTo(wx + 1, wy); cc.quadraticCurveTo(wx + 4, (wy + ey) * 0.5, ex, ey); }, P.INK_BLACK, 1.2, 0.65);
  }

  const rx = -8, ry = -218;
  fillA(c, ell(rx, ry + 3, 52, 46), P.SKIN_SER_SHADOW, 0.82);
  stroke(c, ell(rx, ry, 47, 42), P.SCAR_PALE, 3.5, 0.42);
  stroke(c, ell(rx, ry, 43, 38), P.BLOOD_DARK, 2.5, 0.22);
  cel(c, R, ell(rx, ry, 40, 35), P.SCAR_METAL, P.SHOP_STEEL, { off: 9, hi: P.SYSTEM_SILVER, hiA: 0.72, lw: 1.5 });
  fillA(c, ell(rx, ry, 21, 18.5), P.INK_BLACK, 0.94);
  stroke(c, ell(rx, ry, 29, 25.5), P.SYSTEM_SILVER, 2.4, 0.8);
  stroke(c, (cc) => cc.ellipse(rx, ry, 34, 30, 0, -2.6, -0.6), P.PURE_WHITE, 2.6, 0.68);
  for (let a = 0; a < 6; a++) {
    const ang = a * (Math.PI / 3) + 0.3;
    fillA(c, circ(rx + Math.cos(ang) * 32, ry + Math.sin(ang) * 28, 2.3), P.SHOP_STEEL, 0.88);
    stroke(c, (cc) => {
      cc.moveTo(rx + Math.cos(ang) * 41, ry + Math.sin(ang) * 36);
      cc.lineTo(rx + Math.cos(ang) * 51, ry + Math.sin(ang) * 45);
    }, P.SKIN_SER_SHADOW, 1.6, 0.48);
  }

  const { jBase, jSh, jHi } = getColors(R);
  const collarPoly = (cc) => {
    cc.moveTo(-260, -142);
    cc.quadraticCurveTo(0, -96, 260, -146);
    cc.lineTo(280, 60);
    cc.lineTo(-280, 60);
    cc.closePath();
  };
  cel(c, R, collarPoly, jBase, jSh, { off: 20, g: [0, -60, 180], hi: jHi, hiA: 0.34, lw: 1.5, rimW: 4 });
  stroke(c, (cc) => { cc.moveTo(-240, -128); cc.quadraticCurveTo(0, -82, 240, -132); }, P.INK_BLACK, 2.2, 0.5);
  stroke(c, (cc) => { cc.moveTo(-235, -120); cc.quadraticCurveTo(0, -74, 235, -124); }, jHi, 1.6, 0.35);

  drawCollarRationTag(c, R, 64, -92, 0.12, 3.1);

  if (R.isWet) {
    drawRainOnSurface(c, { x: -160, y: -360, w: 320, h: 350 }, { t: R.t, seed: R.seed, count: 30 });
  }
}

function drawMacroHandRationTag(c, R) {
  macroBg(c, R, P.RAIN_MID, R.isWet ? P.ROOT_CYAN : P.HEAT_AMBER);
  const { jBase, jSh, jHi } = getColors(R);
  drawGlow(c, -10, -210, 165, R.isWet ? P.ROOT_CYAN : P.HEAT_AMBER, 0.22);

  const collarBack = (cc) => {
    cc.moveTo(-280, -450);
    cc.lineTo(135, -450);
    cc.lineTo(95, 25);
    cc.lineTo(-280, 25);
    cc.closePath();
  };
  cel(c, R, collarBack, jSh, P.INK_BLACK, { off: 18, ink: false, rim: false });

  const collarShape = (cc) => {
    cc.moveTo(-280, -450);
    cc.lineTo(76, -450);
    cc.quadraticCurveTo(98, -245, 18, -24);
    cc.lineTo(-280, 25);
    cc.closePath();
  };
  cel(c, R, collarShape, jBase, jSh, { off: 22, g: [-80, -220, 180], hi: jHi, hiA: 0.36, lw: 1.6, rimW: 4 });
  stroke(c, (cc) => { cc.moveTo(58, -445); cc.quadraticCurveTo(78, -250, 2, -30); }, P.INK_BLACK, 2.4, 0.58);
  stroke(c, (cc) => { cc.moveTo(50, -445); cc.quadraticCurveTo(70, -250, -6, -30); }, jHi, 1.5, 0.34);
  stroke(c, (cc) => { cc.moveTo(-90, -340); cc.quadraticCurveTo(-20, -240, -56, -110); }, jSh, 3.2, 0.55);
  stroke(c, (cc) => { cc.moveTo(-140, -260); cc.quadraticCurveTo(-60, -180, -110, -50); }, jSh, 2.6, 0.45);

  fillA(c, (cc) => cc.roundRect(-42, -264, 72, 108, 9), P.INK_BLACK, 0.48);
  drawCollarRationTag(c, R, -16, -278, -0.06, 4.9);

  c.save();
  c.translate(-16, -278);
  c.rotate(-0.06);
  drawSafeText(c, 'D4', 0, 96, {
    s: 1,
    size: 16,
    color: P.INK_BLACK,
    strokeWidth: 0,
    align: 'center',
  });
  c.restore();

  const rng = mulberry32(hashSeed(R.seed, 'ser_hand_tag'));
  drawSerMacroHand(c, R, {
    x: 68,
    y: -116,
    rot: -0.28,
    s: 1.08,
    curl: [0.35, 0.15, 0.1, 0.25, 0.42],
    spread: 0.14,
    back: true,
    rng,
    sleeve: jBase,
    sleeveSh: jSh,
  });

  if (R.isWet) {
    drawRainOnSurface(c, { x: -160, y: -380, w: 320, h: 360 }, { t: R.t, seed: R.seed, count: 28 });
  }
}

function drawMacroSleeveWipe(c, R) {
  macroBg(c, R, P.SHOP_RUST, P.HEAT_AMBER);
  const { jBase, jSh, jHi } = getColors(R);

  cel(
    c,
    R,
    (cc) => {
      cc.moveTo(-78, -250);
      cc.lineTo(78, -250);
      cc.lineTo(88, -80);
      cc.lineTo(-88, -80);
      cc.closePath();
    },
    P.SKIN_VAL,
    P.SKIN_VAL_SHADOW,
    { off: 16 }
  );
  const jawShape = (cc) => {
    cc.moveTo(-132, -450);
    cc.lineTo(132, -450);
    cc.lineTo(126, -305);
    cc.quadraticCurveTo(96, -230, 0, -214);
    cc.quadraticCurveTo(-96, -230, -126, -305);
    cc.closePath();
  };
  cel(c, R, jawShape, P.SKIN_VAL, P.SKIN_VAL_SHADOW, { off: 20, hi: P.HEAT_WHITE_HOT, hiA: 0.16 });
  const rng = mulberry32(hashSeed(R.seed, 'ser_wipe_tex'));
  for (let k = 0; k < 50; k++) {
    fillA(c, circ(-90 + rng() * 180, -300 + rng() * 80, 0.8), P.HAIR_BLACK, 0.25);
  }
  const lipCol = mixHex(P.SKIN_VAL, P.BLOOD_DARK, 0.25);
  cel(c, R, ell(0, -290, 38, 12), lipCol, P.SKIN_VAL_SHADOW, { off: 5, rim: false });
  stroke(c, (cc) => { cc.moveTo(-36, -292); cc.quadraticCurveTo(0, -287, 36, -292); }, P.INK_BLACK, 3.2);
  stroke(c, (cc) => { cc.moveTo(-24, -245); cc.quadraticCurveTo(0, -236, 24, -245); }, P.SKIN_VAL_SHADOW, 3.0, 0.7);
  cel(
    c,
    R,
    (cc) => {
      cc.moveTo(10, -372);
      cc.quadraticCurveTo(18, -334, 12, -296);
      cc.quadraticCurveTo(22, -294, 24, -300);
      cc.quadraticCurveTo(26, -334, 18, -372);
      cc.closePath();
    },
    P.BLOOD_DARK,
    shadeHex(P.BLOOD_DARK, 0.6),
    { off: 3, hi: P.ALERT_RED, hiA: 0.5, rim: false }
  );

  cel(
    c,
    R,
    (cc) => {
      cc.moveTo(-260, -70);
      cc.lineTo(36, -264);
      cc.lineTo(102, -168);
      cc.lineTo(-220, 60);
      cc.closePath();
    },
    jBase,
    jSh,
    { off: 16, hi: jHi, hiA: 0.28 }
  );
  cel(
    c,
    R,
    (cc) => {
      cc.moveTo(6, -244);
      cc.lineTo(44, -270);
      cc.lineTo(108, -174);
      cc.lineTo(70, -148);
      cc.closePath();
    },
    P.BLOOD_DARK,
    shadeHex(P.BLOOD_DARK, 0.6),
    { off: 8, hi: P.ALERT_RED, hiA: 0.35 }
  );
  drawSerMacroHand(c, R, { x: 96, y: -215, rot: -0.45, s: 0.88, curl: [0.3, 0.35, 0.4, 0.55, 0.7], back: true, rng });
}

function drawMacroHandSwitch(c, R) {
  macroBg(c, R, P.SHOP_RUST, P.HEAT_AMBER);
  cel(c, R, (cc) => cc.roundRect(-86, -340, 172, 240, 14), P.SHOP_STEEL, P.VAL_HOODIE_SHADOW, { off: 14, hi: P.SHOP_STEEL_LIGHT, hiA: 0.35 });
  cel(c, R, (cc) => cc.roundRect(-64, -312, 128, 184, 8), P.COPPER_COLD, P.SHOP_RUST, { off: 8, hi: P.COPPER_BRIGHT, hiA: 0.55 });
  for (const [bx, by] of [[-48, -296], [48, -296], [-48, -144], [48, -144]]) {
    cel(c, R, circ(bx, by, 7), P.SCAR_METAL, P.SHOP_STEEL, { off: 2, lw: 0.8 });
  }
  cel(c, R, capsule([0, -220], [32, -286], 10, 14), P.COPPER_BRIGHT, P.COPPER_COLD, { off: 6, hi: P.HEAT_WHITE_HOT, hiA: 0.6 });

  const { jBase, jSh } = getColors(R);
  const rng = mulberry32(hashSeed(R.seed, 'ser_hand_sw'));
  drawSerMacroHand(c, R, { x: -38, y: -120, rot: 0.52, s: 0.96, curl: [0.25, 0.15, 0.65, 0.8, 0.85], back: true, rng, sleeve: jBase, sleeveSh: jSh });
}

function drawMacroHandRationGrab(c, R) {
  macroBg(c, R, P.DRAIN_MOSS, P.HEAT_AMBER);
  cel(c, R, (cc) => cc.roundRect(-78, -264, 156, 86, 10), P.SYSTEM_SILVER, P.SHOP_STEEL, { off: 12, hi: P.PURE_WHITE, hiA: 0.72 });
  fillA(c, (cc) => cc.roundRect(38, -254, 34, 66, 4), P.SHOP_RUST, 0.88);
  const { jBase, jSh } = getColors(R);
  const rng = mulberry32(hashSeed(R.seed, 'ser_hand_grab'));
  drawSerMacroHand(c, R, { x: -82, y: -156, rot: 0.85, s: 0.92, curl: [0.5, 0.3, 0.45, 0.6, 0.75], back: true, rng, sleeve: jBase, sleeveSh: jSh });
}

// ───────────────────────────── Close-Up (Shared Head/Hair/Collar at k = 3.2) ─────────────────────────────
const CU_K = 3.2;
const CU_HEAD = [0, -224];

function drawCU2(c, R, scale) {
  const cuView = R.d.cuView === 'front' ? 'front' : R.d.cuView === 'profile' ? 'profile' : '3/4';
  const k = CU_K;
  const headYOff = R.breath?.headY ?? 0;
  const shYOff = R.breath?.shoulderY ?? 0;
  const hc = [CU_HEAD[0] + (cuView === '3/4' ? -5 : 0), CU_HEAD[1] + headYOff];

  withCleanCtx(c, (cc) => {
    const g = cc.createRadialGradient(hc[0] + 60, hc[1] - 40, 20, hc[0], hc[1], 420);
    g.addColorStop(0, applyFogColor(mixHex(P.RAIN_LIGHT, R.light.key, 0.16), R.light));
    g.addColorStop(1, P.RAIN_BG);
    cc.fillStyle = g;
    cc.fillRect(-440, -560, 880, 720);
  });

  silhouettePass(c, R, scale, [-300, -560, 300, 20], (o) => {
    const shY = -54 + shYOff;
    const shoulders = (q) => {
      q.moveTo(-124, 20);
      q.quadraticCurveTo(-108, shY - 12, -44, shY - 38);
      q.lineTo(44, shY - 38);
      q.quadraticCurveTo(108, shY - 12, 124, 20);
      q.closePath();
    };
    cl(o, R, shoulders, COL.jacket(R), COL.jacketSh(R), { off: 16, hi: COL.jacketHi(R), hiA: 0.42, g: [0, -36, 135], lw: 1.2 });

    // Fitted dark top opening with subtle clavicle/bust contour
    cl(o, R, poly([[-38, -76], [38, -76], [46, 20], [-46, 20]]), COL.top(R), COL.topSh(), { off: 12, lw: 1.0 });

    // Hi-vis shoulder strips
    for (const s of [-1, 1]) {
      fillA(o, (q) => {
        q.moveTo(s * 60, shY - 30);
        q.lineTo(s * 98, shY - 12);
        q.lineTo(s * 94, shY + 2);
        q.lineTo(s * 56, shY - 16);
        q.closePath();
      }, COL.hiVis(), 0.9);
      fillA(o, (q) => {
        q.moveTo(s * 58, shY - 24);
        q.lineTo(s * 96, shY - 6);
        q.lineTo(s * 95, shY - 1);
        q.lineTo(s * 57, shY - 19);
        q.closePath();
      }, COL.hiVisRefl(), 0.85);
    }

    const kSide = keySideSign(R);
    const L = R.light || {};
    if ((L.keyIntensity ?? 1) > 0.05) {
      drawFadingRim(o, R, [[kSide * 46, shY - 38], [kSide * 100, shY - 14], [kSide * 120, 12]], 3.6, L.key || P.HEAT_AMBER, 0.78 * (L.keyIntensity ?? 1), 0);
    }
    if (R.rimSide !== 'none' && (L.rimIntensity ?? 0) > 0.05) {
      drawFadingRim(o, R, [[-kSide * 46, shY - 38], [-kSide * 92, shY - 18]], 1.8, L.rim || P.ROOT_CYAN_PALE, 0.38 * L.rimIntensity, 0);
    }

    const local = (fn) =>
      withCleanCtx(o, (cc) => {
        cc.translate(hc[0], hc[1]);
        cc.scale(k, k);
        fn(cc, { ...R, lw: (R.lw / k) * 1.4, lwK: R.lwK / k }, { head: [0, 0], neck: [cuView === '3/4' ? -2 : 0, 36] });
      });
    local((cc, RR, rig) => drawNeck2(cc, RR, rig, cuView));
    drawHead2(o, R, hc, cuView, R.expression, k, true);
    local((cc, RR, rig) => drawCollar(cc, RR, rig, cuView));
  });

  if (R.isWet) {
    drawRainOnSurface(c, { x: -160, y: -380, w: 320, h: 380 }, { t: R.t, seed: R.seed, count: 28 });
  }
}

// ───────────────────────────── Public API ─────────────────────────────
export function draw(ctx, opts = {}) {
  const scale = resolveDrawScale(opts);
  if (!(scale > 0)) return;
  const R = resolveSer(opts);
  R.lw = Math.max(1.25, 0.9 / scale);
  R.lwK = R.lw / 2.6;

  const prevFill = ctx.fillStyle;
  const prevStroke = ctx.strokeStyle;
  ctx.save();
  try {
    withDofBlur(ctx, opts.width ?? R.width, opts.height ?? R.height, R.dof, (c) => {
      c.save();
      c.translate(R.x, R.y);
      c.scale(scale * R.facing, scale);

      const isMacro = R.view === 'macro' || R.view.startsWith('macro_');
      if (isMacro || R.view === 'cu') {
        const [bw, bh] = META.baseSize;
        c.beginPath();
        c.rect(-bw * 2.2, -bh * 1.25, bw * 4.4, bh * 1.5);
        c.clip();
      }

      if (isMacro) {
        let m = R.d.macro || R.view.replace(/^macro_/, '');
        if (m === 'macro') {
          m = R.isStained ? 'sleeve_wipe' : R.isWet ? 'hand_ration_tag' : 'neck_ring_scar';
        }
        if (m === 'hand_ration_tag') drawMacroHandRationTag(c, R);
        else if (m === 'sleeve_wipe') drawMacroSleeveWipe(c, R);
        else if (m === 'hand_switch') drawMacroHandSwitch(c, R);
        else if (m === 'hand_ration_grab') drawMacroHandRationGrab(c, R);
        else drawMacroNeckRingScar(c, R);
      } else if (R.view === 'cu') {
        drawCU2(c, R, scale);
      } else {
        drawFigure(c, R, scale);
      }
      c.restore();
    });
  } finally {
    ctx.restore();
    ctx.fillStyle = prevFill;
    ctx.strokeStyle = prevStroke;
  }
}

export function getAnchors(opts = {}) {
  const R = resolveSer(opts);
  const s = resolveDrawScale(opts);
  const tf = (p) => [R.x + p[0] * s * R.facing, R.y + p[1] * s];

  if (R.view === 'macro' || R.view.startsWith('macro_')) {
    const portPos = tf([-6, -224]);
    return {
      head: tf([0, -340]),
      eyeL: tf([-10, -340]),
      eyeR: tf([10, -340]),
      mouth: tf([0, -295]),
      neckPort: portPos,
      port: portPos,
      collarTag: tf([70, -92]),
      handL: tf([-82, -156]),
      handR: tf([68, -120]),
      feet: tf([0, 0]),
    };
  }

  if (R.view === 'cu') {
    const cv = R.d.cuView === 'front' ? 'front' : R.d.cuView === 'profile' ? 'profile' : '3/4';
    const F = FACE[cv];
    const hc = [CU_HEAD[0] + (cv === '3/4' ? -5 : 0), CU_HEAD[1]];
    const e0 = F.eyes[0];
    const e1 = F.eyes[F.eyes.length - 1];
    const neckLocal = [hc[0] + (cv === '3/4' ? -2 : 0) * CU_K, hc[1] + 36 * CU_K];
    const hg = getHairGeometry(cv, R);
    return {
      head: tf(hc),
      eyeL: tf([hc[0] + e0[0] * CU_K, hc[1] + e0[1] * CU_K]),
      eyeR: tf([hc[0] + e1[0] * CU_K, hc[1] + e1[1] * CU_K]),
      mouth: tf([hc[0] + F.mouth * CU_K, hc[1] + 17.5 * CU_K]),
      neckPort: tf([neckLocal[0] - 6.8 * CU_K, neckLocal[1] - 11.5 * CU_K]),
      port: tf([neckLocal[0] - 6.8 * CU_K, neckLocal[1] - 11.5 * CU_K]),
      collarTag: tf([neckLocal[0] + 12 * CU_K, neckLocal[1] + 6 * CU_K]),
      ponytailRoot: tf([hc[0] + hg.ponytailRoot[0] * CU_K, hc[1] + hg.ponytailRoot[1] * CU_K]),
      ponytailTip: tf([hc[0] + hg.ponytailTip[0] * CU_K, hc[1] + hg.ponytailTip[1] * CU_K]),
      hairTipL: tf([hc[0] + hg.hairTipL[0] * CU_K, hc[1] + hg.hairTipL[1] * CU_K]),
      hairTipR: tf([hc[0] + hg.hairTipR[0] * CU_K, hc[1] + hg.hairTipR[1] * CU_K]),
      handL: tf([-110, 0]),
      handR: tf([110, 0]),
      chest: tf([0, -40]),
      feet: tf([0, 0]),
    };
  }

  const view = R.view === 'top' ? '3/4' : R.view;
  const rig = getRig(R.pose, view, R.t);
  const hc = [rig.head[0], rig.head[1] + rig.chin * 0.5];
  const F = FACE[view] || FACE['3/4'];
  const eyeOff = view === 'back' ? [[-11.5, -1], [11.5, -1]] : [F.eyes[0], F.eyes[F.eyes.length - 1]];
  const tagX = view === 'back' ? rig.neck[0] + 13 : view === 'profile' ? rig.neck[0] + 9 : rig.neck[0] + 12;
  const portLocal = [rig.neck[0] - (view === 'back' ? 0 : view === 'profile' ? 3.5 : 6.8), rig.neck[1] - 11.5];
  const cx = (rig.sh[0][0] + rig.sh[1][0]) * 0.5;
  const hg = getHairGeometry(view, R);

  return {
    head: tf(hc),
    eyeL: tf([hc[0] + eyeOff[0][0] * HEAD_K, hc[1] + eyeOff[0][1] * HEAD_K]),
    eyeR: tf([hc[0] + eyeOff[1][0] * HEAD_K, hc[1] + eyeOff[1][1] * HEAD_K]),
    mouth: tf([hc[0] + F.mouth * HEAD_K, hc[1] + 17.5 * HEAD_K]),
    neckPort: tf(portLocal),
    port: tf(portLocal),
    collarTag: tf([tagX, rig.neck[1] + 6]),
    ponytailRoot: tf([hc[0] + hg.ponytailRoot[0] * HEAD_K, hc[1] + hg.ponytailRoot[1] * HEAD_K]),
    ponytailTip: tf([hc[0] + hg.ponytailTip[0] * HEAD_K, hc[1] + hg.ponytailTip[1] * HEAD_K]),
    hairTipL: tf([hc[0] + hg.hairTipL[0] * HEAD_K, hc[1] + hg.hairTipL[1] * HEAD_K]),
    hairTipR: tf([hc[0] + hg.hairTipR[0] * HEAD_K, hc[1] + hg.hairTipR[1] * HEAD_K]),
    handL: tf(rig.ha[0]),
    handR: tf(rig.ha[1]),
    chest: tf([cx, rig.sh[0][1] + 34]),
    feet: tf([rig.pelvis[0] * 0.4, 0]),
  };
}
