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
} from '../core.mjs';
import { createCanvas } from '../../../../skill/film-studio/engine/lib/canvas.mjs';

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

// ───────────────────────────── 7.5-Head Rig & Poses ─────────────────────────────
// Head center at -356 with HEAD_K = 1.0 (~51px tall -> 382 / 51 = 7.5 heads!)
const HEAD_K = 1.0;

const BASE = {
  head: [2, -356],
  neck: [0, -324],
  pelvis: [0, -194],
  sh: [
    [-34, -300],
    [33, -304],
  ],
  el: [
    [-45, -242],
    [43, -245],
  ],
  ha: [
    [-40, -184],
    [39, -187],
  ],
  hip: [
    [-16, -191],
    [19, -195],
  ],
  kn: [
    [-18, -102],
    [22, -100],
  ],
  ft: [
    [-20, 0],
    [27, 0],
  ],
  chin: 0,
  tilt: 0,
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
      [-45, -246],
      [45, -248],
    ],
    ha: [
      [20, -252],
      [-20, -246],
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
    head: [0, -276],
    neck: [0, -246],
    pelvis: [0, -126],
    sh: [
      [-36, -230],
      [36, -230],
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

function getRig(pose, view, t = 0) {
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

  // Steady living breathing sway (0.27 Hz)
  const breath = Math.sin(t * 0.27 * Math.PI * 2) * 1.2;
  r.sh[0][1] += breath;
  r.sh[1][1] += breath;
  r.head[1] += breath * 0.55;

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
  const T = typeof c.getTransform === 'function' ? c.getTransform() : null;
  const cw = c.canvas?.width;
  const ch = c.canvas?.height;
  if (!T || !cw || !ch) {
    bodyFn(c);
    return;
  }
  const cs = [
    [bounds[0], bounds[1]],
    [bounds[2], bounds[1]],
    [bounds[0], bounds[3]],
    [bounds[2], bounds[3]],
  ].map(([x, y]) => [T.a * x + T.c * y + T.e, T.b * x + T.d * y + T.f]);
  const bx = Math.max(0, Math.floor(Math.min(...cs.map((p) => p[0]))) - 8);
  const by = Math.max(0, Math.floor(Math.min(...cs.map((p) => p[1]))) - 8);
  const bx1 = Math.min(cw, Math.ceil(Math.max(...cs.map((p) => p[0]))) + 8);
  const by1 = Math.min(ch, Math.ceil(Math.max(...cs.map((p) => p[1]))) + 8);
  const bw = bx1 - bx;
  const bh = by1 - by;
  if (bw < 2 || bh < 2) return;

  const off = createCanvas(bw, bh);
  const o = off.getContext('2d');
  o.setTransform(T.a, T.b, T.c, T.d, T.e - bx, T.f - by);
  bodyFn(o);

  const ink = createCanvas(bw, bh);
  const ic = ink.getContext('2d');
  ic.drawImage(off, 0, 0);
  ic.globalCompositeOperation = 'source-in';
  ic.fillStyle = P.INK_BLACK;
  ic.fillRect(0, 0, bw, bh);

  const ow = clamp(2.0 * scale, 1.4, 5.2);
  withCleanCtx(c, (cc) => {
    cc.setTransform(1, 0, 0, 1, 0, 0);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      cc.drawImage(ink, bx + Math.cos(a) * ow, by + Math.sin(a) * ow);
    }
    cc.drawImage(off, bx, by);
  });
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

function facePath(view) {
  // V-shaped anime lower face with warm adult cheekbones
  if (view === 'profile') {
    return (cc) => {
      cc.moveTo(-14, -29);
      cc.quadraticCurveTo(13, -32, 21, -15);
      cc.quadraticCurveTo(24, -7, 24, -3);
      cc.quadraticCurveTo(26, 3, 29.5, 9.5);
      cc.lineTo(25, 12.5);
      cc.quadraticCurveTo(26, 16.5, 24, 18.5);
      cc.quadraticCurveTo(23, 23.5, 21, 26);
      cc.quadraticCurveTo(16, 29.5, 9, 28.5);
      cc.quadraticCurveTo(-2, 25, -8, 17);
      cc.quadraticCurveTo(-16, 5, -14, -29);
      cc.closePath();
    };
  }
  if (view === '3/4') {
    return (cc) => {
      cc.moveTo(-20, -19);
      cc.quadraticCurveTo(4, -27, 23, -17);
      cc.quadraticCurveTo(26.5, -9, 25.5, -3);
      cc.quadraticCurveTo(26.5, 5, 23.5, 8.5);
      cc.quadraticCurveTo(20, 19.5, 12, 26.5);
      cc.quadraticCurveTo(8, 29.5, 4, 28.5);
      cc.quadraticCurveTo(-8, 24, -18.5, 12.5);
      cc.quadraticCurveTo(-23, 0, -20, -19);
      cc.closePath();
    };
  }
  return (cc) => {
    cc.moveTo(-23, -19);
    cc.quadraticCurveTo(0, -29, 23, -19);
    cc.quadraticCurveTo(25, -4, 23, 6);
    cc.quadraticCurveTo(18.5, 19, 5.5, 27.5);
    cc.quadraticCurveTo(0, 29.8, -5.5, 27.5);
    cc.quadraticCurveTo(-18.5, 19, -23, 6);
    cc.quadraticCurveTo(-25, -4, -23, -19);
    cc.closePath();
  };
}

function buildSweptHairPath(clumps, R, basePts) {
  return (cc) => {
    cc.moveTo(basePts[0][0], basePts[0][1]);
    for (let i = 0; i < clumps.length; i++) {
      const [bx, by, tx, ty, cx, cy, cx2, cy2] = clumps[i];
      const wob = sway(R, i, 0.55, 1.8) * (R.isWet ? 0.5 : 1);
      cc.quadraticCurveTo(cx + wob * 0.4, cy, tx + wob, ty);
      cc.quadraticCurveTo(cx2 + wob * 0.3, cy2, bx, by);
    }
    for (let i = 1; i < basePts.length; i++) cc.lineTo(basePts[i][0], basePts[i][1]);
    cc.closePath();
  };
}

function hairLayers(view, R) {
  // Hair pulled smoothly back toward the tied-up bun (no spiky side tufts)
  const back = view === 'back';
  const prof = view === 'profile';
  const cx = prof ? 1 : 0;
  const cy = -10;
  const rx = prof ? 24 : 26;
  const ry = 27;
  if (back) {
    const skull = (cc) => {
      cc.moveTo(-22, 10);
      cc.quadraticCurveTo(-27, -14, -18, -30);
      cc.quadraticCurveTo(0, -40, 18, -30);
      cc.quadraticCurveTo(27, -14, 22, 10);
      cc.quadraticCurveTo(10, 6, 0, 11);
      cc.quadraticCurveTo(-10, 6, -22, 10);
      cc.closePath();
    };
    const nape = (cc) => {
      cc.moveTo(-22, 6);
      cc.quadraticCurveTo(-20, 17 + sway(R, 1, 0.5), -14, 10);
      cc.quadraticCurveTo(-6, 18, 0, 12);
      cc.quadraticCurveTo(8, 18, 14, 10);
      cc.quadraticCurveTo(20, 17 + sway(R, 2, 0.5), 22, 6);
      cc.lineTo(18, -4);
      cc.lineTo(-18, -4);
      cc.closePath();
    };
    return { backFn: nape, frontFn: skull, cx, cy, rx, ry };
  }
  if (prof) {
    const skull = (cc) => {
      cc.moveTo(-16, 12);
      cc.quadraticCurveTo(-25, -4, -22, -22);
      cc.quadraticCurveTo(-10, -39, 10, -36);
      cc.quadraticCurveTo(22, -30, 22, -16);
      cc.quadraticCurveTo(10, -18, 2, -12);
      cc.quadraticCurveTo(-4, -2, -6, 10);
      cc.closePath();
    };
    const backSweep = (cc) => {
      cc.moveTo(-17, 13);
      cc.quadraticCurveTo(-27, -2, -25, -20);
      cc.quadraticCurveTo(-12, -39, 8, -36);
      cc.lineTo(14, -26);
      cc.lineTo(-8, 12);
      cc.closePath();
    };
    return { backFn: backSweep, frontFn: skull, cx, cy, rx, ry };
  }
  // 3/4 and front: smooth pulled-back crown + subtle swept back locks toward bun
  const backClumps = [
    [-21, -2, -26, 6, -23, 3, -24, 0],
    [-22, -16, -28, -12, -25, -12, -26, -15],
    [-12, -28, -22, -28, -17, -26, -18, -28],
    [6, -32, -8, -35, -1, -31, 0, -34],
  ];
  const frontClumps = [
    [-19, -5, -23, 2, -21, 0, -22, -3],
    [-18, -17, -24, -15, -21, -13, -22, -16],
    [-4, -29, -14, -31, -9, -27, -10, -30],
    [14, -28, 4, -32, 9, -28, 11, -30],
  ];
  return {
    backFn: buildSweptHairPath(backClumps, R, [[-19, 6], [-14, 9], [20, 7], [25, -6]]),
    frontFn: buildSweptHairPath(frontClumps, R, [[-17, 2], [-12, 5], [16, 3], [24, -8]]),
    cx, cy, rx, ry,
  };
}

function hairFringePath(view, R) {
  // Lifted parted fringe + soft loose strands framing the face
  const w = (s) => sway(R, 20 + s, 0.45, 2.0);
  if (view === 'profile') {
    return [[-6, -36], [21, -28], [23, -13 + w(1)], [17, -18], [14, 3 + w(2)], [9, -15], [3, -20], [-9, -24]];
  }
  if (view === '3/4') {
    return [
      [-23, -17],
      [-21, 11 + w(1)], // soft loose framing strand (left)
      [-17, -14],
      [-10, -7 + w(2)],
      [-3, -16],
      [3, -4 + w(3)],
      [8, -16],
      [16, -7 + w(4)],
      [21, -14],
      [25, 9 + w(5)], // soft loose framing strand (right)
      [26, -24],
      [10, -37],
      [-17, -34],
    ];
  }
  return [
    [-25, -15],
    [-22, 11 + w(1)], // soft loose framing strand (left)
    [-18, -14],
    [-11, -7 + w(2)],
    [-4, -16],
    [0, -5 + w(3)],
    [4, -16],
    [11, -7 + w(4)],
    [18, -14],
    [22, 11 + w(5)], // soft loose framing strand (right)
    [25, -19],
    [0, -38],
    [-23, -29],
  ];
}

function drawPracticalBun(c, R, view, k, RR) {
  // Practical tied-up bun (small sculpted layered bun, NOT a disc!)
  const bx = view === 'back' ? 0 : view === 'profile' ? -24 : view === '3/4' ? -22 : 0;
  const by = view === 'back' ? -20 : view === 'profile' ? -22 : view === '3/4' ? -27 : -32;
  const rx = view === 'front' ? 9.5 : 10.5;
  const ry = view === 'front' ? 7.5 : 8.5;

  // Hair tie / olive work band
  if (view !== 'front') {
    cl(c, RR, ell(bx + (view === 'profile' ? 5 : 4), by + 3, 4.5, 6.2, 0.35), P.SER_JACKET, P.SER_JACKET_SHADOW, { off: 1.5, lw: 0.6 });
  } else {
    cl(c, RR, ell(bx, by + 4, 8.2, 3.2), P.SER_JACKET, P.SER_JACKET_SHADOW, { off: 1.5, lw: 0.6 });
  }

  // Sculpted bun base + wrapped top lock + small loose tail wisp
  const bunShape = (cc) => {
    cc.moveTo(bx - rx, by + 1);
    cc.quadraticCurveTo(bx - rx * 0.8, by - ry * 1.15, bx + rx * 0.1, by - ry);
    cc.quadraticCurveTo(bx + rx * 1.05, by - ry * 0.85, bx + rx * 0.9, by + 1);
    cc.quadraticCurveTo(bx + rx * 0.3, by + ry * 0.72, bx - rx * 0.2, by + ry * 0.68);
    cc.quadraticCurveTo(bx - rx * 0.95, by + ry * 0.55, bx - rx, by + 1);
    cc.closePath();
  };
  cl(c, RR, bunShape, COL.hair(), COL.hairSh(), { off: 2.8, lw: 0.78 });

  // Inner hair wrap curve + sheen highlight
  stroke(c, (cc) => {
    cc.moveTo(bx - rx * 0.55, by - ry * 0.25);
    cc.quadraticCurveTo(bx, by - ry * 0.65, bx + rx * 0.6, by - ry * 0.1);
  }, COL.hairHi(), 1.3 / Math.sqrt(k), 0.55);
  stroke(c, (cc) => {
    cc.moveTo(bx - rx * 0.45, by + ry * 0.18);
    cc.quadraticCurveTo(bx + rx * 0.1, by - ry * 0.15, bx + rx * 0.55, by + ry * 0.25);
  }, P.INK_BLACK, 0.8 / Math.sqrt(k), 0.75);

  // Small tapered bun tail wisp
  const tailDir = view === 'front' ? 1 : -1;
  const tail = (cc) => {
    cc.moveTo(bx + tailDir * rx * 0.35, by + ry * 0.35);
    cc.quadraticCurveTo(bx + tailDir * (rx + 3), by + ry * 0.7, bx + tailDir * (rx + 5.5), by + ry * 1.15 + sway(R, 9, 0.6));
    cc.quadraticCurveTo(bx + tailDir * (rx - 1), by + ry * 0.75, bx + tailDir * rx * 0.1, by + ry * 0.48);
    cc.closePath();
  };
  cl(c, RR, tail, COL.hairSh(), P.INK_BLACK, { off: 1.2, lw: 0.55 });
}

function drawEye2(c, R, ex, ey, k, E, wK, side, detail) {
  const w = 9.8 * wK;
  const open = Math.max(0, E.open ?? 0.88);
  const h = 5.9 * Math.min(1.48, open) * (E.roundEye ? 1.18 : 1);
  const tilt = (E.lidTilt ?? 0) * 3.2;
  const lw = Math.max(0.5, 0.55 * k);
  const inX = ex - side * w;
  const outX = ex + side * w;

  if (E.laugh || open < 0.08) {
    // Warm joyful crescent eye
    stroke(c, (cc) => {
      cc.moveTo(inX, ey + 0.5);
      cc.quadraticCurveTo(ex, ey - 5.8, outX + side * 1.4, ey + 0.2);
    }, P.INK_BLACK, 1.35 * lw, 1);
    stroke(c, (cc) => {
      cc.moveTo(outX - side * 0.8, ey - 0.5);
      cc.lineTo(outX + side * 2.8, ey - 1.8);
    }, P.INK_BLACK, 0.9 * lw, 1);
    return;
  }

  const topY = ey - h * 1.28;
  const upper = (cc) => {
    cc.moveTo(inX, ey + 0.6);
    cc.quadraticCurveTo(ex + side * w * 0.08, topY + tilt, outX + side * 1.0, ey - 1.6 + tilt * 0.35);
  };
  const lower = (cc) => {
    cc.quadraticCurveTo(ex + side * w * 0.12, ey + h * 0.9, inX, ey + 0.6);
  };
  const sclera = (cc) => { upper(cc); lower(cc); cc.closePath(); };
  fillA(c, sclera, mixHex(P.SYSTEM_WHITE, P.SKIN_SER, 0.08), 1);

  withCleanCtx(c, (cc) => {
    cc.beginPath();
    sclera(cc);
    cc.clip();
    const ix = ex + side * 0.25;
    const iy = ey - 0.3;
    const ir = 5.1 * (E.irisScale ?? 1) * Math.min(1, wK + 0.18);

    // 2-tone warm iris gradient (deep dark umber top -> warm amber-brown bottom)
    const g = cc.createLinearGradient(ix, iy - ir, ix, iy + ir);
    g.addColorStop(0, P.INK_BLACK);
    g.addColorStop(0.42, mixHex(P.HAIR_SER, P.COPPER_COLD, 0.45));
    g.addColorStop(0.78, P.COPPER_BRIGHT);
    g.addColorStop(1, P.HEAT_AMBER);
    cc.fillStyle = g;
    cc.beginPath();
    cc.ellipse(ix, iy, ir * 0.92, ir, 0, 0, Math.PI * 2);
    cc.fill();

    if (detail) {
      cc.strokeStyle = hexToRgba(P.HEAT_AMBER, 0.48);
      cc.lineWidth = ir * 0.06;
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
    cc.arc(ix, iy, ir * 0.38 * (E.pupil ?? 1), 0, Math.PI * 2);
    cc.fill();
    stroke(cc, (q) => q.ellipse(ix, iy, ir * 0.92, ir, 0, 0, Math.PI * 2), P.INK_BLACK, Math.max(0.7, ir * 0.14), 0.85);

    // Upper lid shadow across top of eye
    cc.fillStyle = hexToRgba(P.SKIN_SER_SHADOW, 0.34);
    cc.beginPath();
    cc.rect(ex - w - 2, topY - 4, w * 2 + 4, h * 0.45 + 1.2);
    cc.fill();

    // Two crisp anime catchlights
    cc.fillStyle = P.PURE_WHITE;
    cc.beginPath();
    cc.arc(ix + ir * 0.38, iy - ir * 0.38, ir * 0.25, 0, Math.PI * 2);
    cc.fill();
    cc.globalAlpha = 0.86;
    cc.beginPath();
    cc.arc(ix - ir * 0.35, iy + ir * 0.4, ir * 0.13, 0, Math.PI * 2);
    cc.fill();
    if (detail) {
      cc.globalAlpha = 0.55;
      cc.beginPath();
      cc.ellipse(ix + ir * 0.14, iy - ir * 0.46, ir * 0.15, ir * 0.07, -0.3, 0, Math.PI * 2);
      cc.fill();
    }
    if (E.tears) {
      fillA(cc, ell(ex, ey + h * 0.82, w * 0.86, h * 0.32), P.RAIN_FROZEN, 0.88);
      fillA(cc, ell(ex - w * 0.18, ey + h * 0.72, w * 0.36, h * 0.12), P.PURE_WHITE, 0.88);
    }
  });

  // Heavy black upper lash with sharp outer flick
  withCleanCtx(c, (cc) => {
    cc.beginPath();
    upper(cc);
    cc.lineTo(outX + side * 3.4, ey - 2.3 + tilt * 0.35);
    cc.lineTo(outX + side * 0.5, ey - 0.5 + tilt * 0.35);
    cc.quadraticCurveTo(ex + side * w * 0.08, topY + 1.5 + tilt, inX + side * 0.5, ey + 0.9);
    cc.closePath();
    cc.fillStyle = P.INK_BLACK;
    cc.fill();
    cc.strokeStyle = P.INK_BLACK;
    cc.lineWidth = 0.95 * lw;
    cc.lineJoin = 'round';
    cc.stroke();
  });

  // Subtle lower outer lash + lid crease
  stroke(c, (cc) => {
    cc.moveTo(outX + side * 0.4, ey - 0.4);
    cc.quadraticCurveTo(ex + side * w * 0.45, ey + h * 0.84, ex + side * w * 0.25, ey + h * 0.8);
  }, P.INK_BLACK, 0.35 * lw, 0.36);
  stroke(c, (cc) => {
    cc.moveTo(ex - side * w * 0.25, topY - 1.5);
    cc.quadraticCurveTo(ex + side * w * 0.45, topY - 2.1, outX + side * 1.2, ey - 2.6);
  }, P.SKIN_SER_SHADOW, 0.55 * lw, 0.65);

  if (E.eyeBag) {
    fillA(c, ell(ex + side * 0.6, ey + h + 2.0, w * 0.6, 1.25), P.SKIN_SER_SHADOW, 0.22);
  }
}

function drawBrow2(c, ex, ey, k, E, wK, side, lw) {
  const inner = ex - side * 8.2 * wK;
  const outer = ex + side * 9.2 * wK;
  const lift = -(E.browLift ?? 0) * 0.55;
  const inDrop = (E.browIn ?? 0) * 3.0;
  const yi = ey - 10.0 + lift + inDrop;
  const yo = ey - 11.2 + lift * 0.6;
  const th = 2.2;
  const path = (cc) => {
    cc.moveTo(inner, yi);
    cc.quadraticCurveTo((inner + outer) / 2, Math.min(yi, yo) - 1.2, outer, yo);
    cc.lineTo(outer - side * 0.5, yo + th * 0.5);
    cc.quadraticCurveTo((inner + outer) / 2, Math.min(yi, yo) + th - 0.6, inner, yi + th);
    cc.closePath();
  };
  fillA(c, path, P.HAIR_SER, 1);
  stroke(c, path, P.INK_BLACK, 0.4 * lw, 0.9);
}

function drawMouth2(c, mx, my, E, lw) {
  const m = E.mouth || 'earnest';
  const ink = (f, w = 1) => stroke(c, f, P.INK_BLACK, w * lw, 1);
  const lipSh = mixHex(P.SKIN_SER_SHADOW, P.BLOOD_DARK, 0.22);
  const openShape = (wd, ht, down = 0, teeth = true) => {
    const f = (cc) => {
      cc.moveTo(mx - wd, my + down);
      cc.quadraticCurveTo(mx, my - ht * 0.3, mx + wd, my + down);
      cc.quadraticCurveTo(mx, my + ht * 1.4, mx - wd, my + down);
      cc.closePath();
    };
    fillA(c, f, mixHex(P.INK_BLACK, P.BLOOD_DARK, 0.34), 1);
    if (teeth) {
      fillA(c, (cc) => {
        cc.moveTo(mx - wd * 0.8, my + down * 0.6);
        cc.quadraticCurveTo(mx, my - ht * 0.1, mx + wd * 0.8, my + down * 0.6);
        cc.lineTo(mx + wd * 0.6, my + ht * 0.25);
        cc.lineTo(mx - wd * 0.6, my + ht * 0.25);
        cc.closePath();
      }, P.SYSTEM_WHITE, 0.95);
    }
    ink(f, 0.8);
  };

  if (m === 'laugh') openShape(5.2, 4.4, -0.4, true);
  else if (m === 'scream') {
    openShape(6.2, 7.6, -0.2, true);
    fillA(c, ell(mx, my + 4.8, 3.2, 1.6), P.BLOOD_DARK, 0.7);
  } else if (m === 'fierce') {
    fillA(c, rrect(mx - 4.8, my - 1.2, 9.6, 3.2, 1.2), P.SYSTEM_WHITE, 1);
    stroke(c, rrect(mx - 4.8, my - 1.2, 9.6, 3.2, 1.2), P.INK_BLACK, 0.8 * lw, 1);
    ink((cc) => { cc.moveTo(mx - 4.8, my + 0.4); cc.lineTo(mx + 4.8, my + 0.4); }, 0.45);
  } else if (m === 'grief') openShape(4.0, 3.2, 1.4, false);
  else if (m === 'alarmed') openShape(2.8, 3.8, 0.3, false);
  else if (m === 'fear') openShape(3.2, 2.2, 0.8, false);
  else if (m === 'wry') {
    ink((cc) => { cc.moveTo(mx - 4.2, my + 0.4); cc.quadraticCurveTo(mx + 0.4, my + 0.9, mx + 4.8, my - 1.5); }, 1.0);
    ink((cc) => { cc.moveTo(mx + 4.8, my - 1.5); cc.lineTo(mx + 5.5, my - 2.3); }, 0.6);
  } else if (m === 'soft_smile') {
    ink((cc) => { cc.moveTo(mx - 4.4, my - 0.2); cc.quadraticCurveTo(mx, my + 2.2, mx + 4.4, my - 0.4); }, 1.0);
  } else {
    ink((cc) => { cc.moveTo(mx - 4.0, my + 0.2); cc.quadraticCurveTo(mx, my + 0.8, mx + 4.0, my + 0.1); }, 0.95);
  }

  if (!['laugh', 'scream', 'grief', 'alarmed', 'fear'].includes(m)) {
    stroke(c, (cc) => { cc.moveTo(mx - 1.8, my + 2.6); cc.quadraticCurveTo(mx, my + 3.1, mx + 1.8, my + 2.6); }, lipSh, 0.85 * lw, 0.55);
  }
}

function drawHairBand(cc, hl, R, a) {
  withCleanCtx(cc, (q) => {
    q.beginPath();
    hl.frontFn(q);
    q.clip();
    q.lineCap = 'round';
    q.strokeStyle = hexToRgba(COL.hairHi(), 0.46 * a);
    q.lineWidth = 2.4;
    for (const [a0, a1] of [[1.12, 1.26], [1.31, 1.47], [1.52, 1.64]]) {
      q.beginPath();
      q.ellipse(hl.cx - 1, hl.cy - 4, hl.rx * 0.84, hl.ry * 0.78, 0, Math.PI * a0, Math.PI * a1);
      q.stroke();
    }
  });
}

function drawHead2(c, R, hc, view, exprName, k = 1, detail = false) {
  const E = SER_EXPR[exprName] || SER_EXPR[META.defaultExpression];
  const v = view === 'top' ? '3/4' : view;
  withCleanCtx(c, (cc) => {
    cc.translate(hc[0], hc[1]);
    cc.scale(k, k);
    const lw = Math.max(0.45, 0.6 / Math.sqrt(k));
    const RR = { ...R, lw: (R.lw / k) * (detail ? 1.4 : 1.0), lwK: R.lwK / k };
    const hl = hairLayers(v, R);
    const kSide = keySideSign(R);
    const L = R.light || {};

    if (v === 'back') {
      for (const s of [-1, 1]) cl(cc, RR, ell(s * 24, 4, 4, 6.8), COL.skin(), COL.skinSh(), { off: 1.5, lw: 0.75 });
      cl(cc, RR, (q) => { q.moveTo(-10, 14); q.lineTo(10, 14); q.lineTo(9, 30); q.lineTo(-9, 30); q.closePath(); }, COL.skin(), COL.skinSh(), { off: 3, lw: 0.75 });
      drawNeckRingScar(cc, RR, 0, 22, 6.2, 5.5);
      const nape = poly([[-23, -4], [-20, 14 + sway(R, 1, 0.7)], [-10, 8], [0, 13], [10, 8], [18, 14 + sway(R, 4, 0.7)], [23, -4], [0, -20]]);
      cl(cc, RR, nape, COL.hairSh(), COL.hairSh(), { off: 4, lw: 0.85 });
      cl(cc, RR, hl.backFn, COL.hairSh(), mixHex(COL.hairSh(), P.INK_BLACK, 0.4), { off: 5, lw: 0.85 });
      cl(cc, RR, hl.frontFn, COL.hair(), COL.hairSh(), { off: 4, lw: 0.8 });
      drawPracticalBun(cc, R, v, k, RR);
      drawHairBand(cc, hl, R, 0.95);
      if ((L.keyIntensity ?? 1) > 0.05) {
        fillMinusShift(cc, hl.frontFn, -kSide * 2.0, 1.8, hexToRgba(L.key || P.HEAT_AMBER, 0.72 * (L.keyIntensity ?? 1)));
      }
      if (R.rimSide !== 'none' && (L.rimIntensity ?? 0) > 0.05) {
        fillMinusShift(cc, hl.frontFn, kSide * 1.0, 0.8, hexToRgba(L.rim || P.ROOT_CYAN_PALE, 0.35 * L.rimIntensity));
      }
      return;
    }

    const F = FACE[v] || FACE['3/4'];
    // Bun behind head in 3/4 / profile / front
    if (v === 'front' || v === '3/4' || v === 'profile') {
      drawPracticalBun(cc, R, v, k, RR);
    }
    // Back & front hair base
    cl(cc, RR, hl.backFn, COL.hairSh(), mixHex(COL.hairSh(), P.INK_BLACK, 0.4), { off: 5, lw: 0.85 });
    cl(cc, RR, hl.frontFn, COL.hair(), COL.hairSh(), { off: 4, lw: 0.8 });
    if ((L.keyIntensity ?? 1) > 0.05) {
      fillMinusShift(cc, hl.frontFn, -kSide * 2.0, 1.8, hexToRgba(L.key || P.HEAT_AMBER, 0.72 * (L.keyIntensity ?? 1)));
    }
    if (R.rimSide !== 'none' && (L.rimIntensity ?? 0) > 0.05) {
      fillMinusShift(cc, hl.frontFn, kSide * 1.0, 0.8, hexToRgba(L.rim || P.ROOT_CYAN_PALE, 0.35 * L.rimIntensity));
    }

    // Ear(s)
    for (const [ex, ey] of F.ear) {
      cl(cc, RR, ell(ex, ey, 4.0, 6.8), COL.skin(), COL.skinSh(), { off: 1.5, lw: 0.75 });
      stroke(cc, (q) => { q.moveTo(ex + (ex < 0 ? 1 : -1), ey - 3); q.quadraticCurveTo(ex + (ex < 0 ? -1.4 : 1.4), ey, ex, ey + 3); }, P.SKIN_SER_SHADOW, 0.8 * lw, 0.9);
    }

    // V-shaped face with lit-side skin plane + shaped cel shadow
    const face = facePath(v);
    cl(cc, RR, face, COL.skinLit(), COL.skinSh(), { off: 3.2, lw: 0.9 });
    withCleanCtx(cc, (q) => {
      q.beginPath();
      face(q);
      q.clip();
      const litS = kSide;
      const shS = -litS;
      fillA(q, (p) => {
        p.moveTo(litS * 27, -27);
        p.lineTo(litS * 14, -23);
        p.quadraticCurveTo(litS * 17, 2, litS * 11, 27);
        p.lineTo(litS * 29, 30);
        p.closePath();
      }, COL.skinHi(), 0.28);
      fillA(q, (p) => {
        p.moveTo(shS * 25, -10);
        p.quadraticCurveTo(shS * 15, 6, shS * 7, 27);
        p.lineTo(shS * 30, 30);
        p.closePath();
      }, P.SKIN_SER_SHADOW, 0.6);
      fillA(q, ell(0, -25, 32, 9), P.SKIN_SER_SHADOW, 0.34);
      if (E.blush) {
        for (const [ex] of F.eyes) fillA(q, ell(ex, 8.5, 5.5, 2.0), P.BLOOD_DARK, E.blush * 0.42);
      }
    });

    // Eyes & brows
    for (const [ex, ey, wK] of F.eyes) {
      const side = v === 'front' ? (ex < 0 ? -1 : 1) : ex < F.nose ? -1 : 1;
      drawEye2(cc, RR, ex, ey, k, E, wK, side, detail);
      drawBrow2(cc, ex, ey, k, E, wK, side, lw);
    }
    if (E.furrow && v !== 'profile') {
      stroke(cc, (q) => { q.moveTo(F.nose - 2, -8.5); q.lineTo(F.nose - 1, -4.5); }, P.SKIN_SER_SHADOW, 0.8 * lw, 0.9);
    }

    // Nose
    if (v !== 'profile') {
      const nx = F.nose;
      stroke(cc, (q) => { q.moveTo(nx + 0.5, 2.5); q.lineTo(nx + 1.1, 8.2); }, COL.skinHi(), 1.0 * lw, 0.68);
      stroke(cc, (q) => { q.moveTo(nx + 1.1, 3); q.quadraticCurveTo(nx + 2.2, 8, nx + 1, 10.6); q.lineTo(nx - 1.5, 11.0); }, P.SKIN_SER_SHADOW, 0.9 * lw, 1);
      fillA(cc, (q) => { q.moveTo(nx + 1, 10.6); q.lineTo(nx - 2.2, 11.2); q.lineTo(nx - 0.4, 12.2); q.closePath(); }, P.SKIN_SER_SHADOW, 0.58);
    } else {
      fillA(cc, (q) => { q.moveTo(27, 9.5); q.lineTo(24, 11.5); q.lineTo(26, 12); q.closePath(); }, P.SKIN_SER_SHADOW, 0.78);
    }

    drawMouth2(cc, F.mouth + (v === 'profile' ? -1 : 0), 18.5, v === 'profile' ? { ...E, mouth: E.mouth === 'scream' || E.mouth === 'laugh' ? 'alarmed' : E.mouth } : E, lw);
    stroke(cc, (q) => { q.moveTo(F.mouth - 2.3, 24.5); q.quadraticCurveTo(F.mouth, 25.5, F.mouth + 2.3, 24.5); }, P.SKIN_SER_SHADOW, 0.68 * lw, 0.52);

    if (E.tears) {
      for (const [ex] of F.eyes) {
        fillA(cc, (q) => { q.moveTo(ex - 1, 5); q.quadraticCurveTo(ex - 2.2, 13, ex - 1, 21); q.quadraticCurveTo(ex + 0.6, 13, ex + 0.6, 5); q.closePath(); }, P.ROOT_CYAN_PALE, 0.68);
      }
    }
    if (E.sweat) {
      fillA(cc, (q) => { q.moveTo(-16, -15); q.quadraticCurveTo(-19, -8, -16.5, -6); q.quadraticCurveTo(-14, -8, -16, -15); q.closePath(); }, P.ROOT_CYAN_PALE, 0.78);
    }

    // Fringe + face-framing wisps
    const fr = hairFringePath(v, R);
    cl(cc, RR, poly(fr), COL.hair(), COL.hairSh(), { off: 2.6, ink: false });
    stroke(cc, (q) => {
      q.moveTo(fr[0][0], fr[0][1]);
      for (let i = 1; i < fr.length - 3; i++) q.lineTo(fr[i][0], fr[i][1]);
    }, P.INK_BLACK, 0.9 * RR.lw, 0.95);
    if (R.isWet) {
      for (let s = 0; s < 3; s++) {
        stroke(cc, (q) => { q.moveTo(-10 + s * 9, -15); q.quadraticCurveTo(-11 + s * 9, -8, -8 + s * 9, -4); }, P.HAIR_SER, 0.95, 0.92);
      }
    }
    drawHairBand(cc, hl, R, 1);
  });
}

// ───────────────────────────── Neck, Collar, Ring Scar & Ration Tag ─────────────────────────────
function drawNeck2(c, R, rig, view) {
  const n = rig.neck;
  const hc = rig.head;
  const neck = (q) => {
    q.moveTo(hc[0] - 8.5, hc[1] + 20);
    q.lineTo(hc[0] + 8.5, hc[1] + 20);
    q.lineTo(n[0] + 10.5, n[1] + 8);
    q.lineTo(n[0] - 10.5, n[1] + 8);
    q.closePath();
  };
  cl(c, R, neck, COL.skin(), COL.skinSh(), { off: 4.5, lw: 0.85 });
  fillA(c, (q) => { q.moveTo(hc[0] - 8.5, hc[1] + 21); q.lineTo(hc[0] + 8.5, hc[1] + 21); q.lineTo(hc[0] + 7.5, hc[1] + 29); q.lineTo(hc[0] - 7.5, hc[1] + 29); q.closePath(); }, P.SKIN_SER_SHADOW, 0.58);
  if (view !== 'back') {
    const sx = view === 'profile' ? n[0] - 4 : n[0] - 8.2;
    drawNeckRingScar(c, R, sx, n[1] - 11.5, 5.2, 4.6);
  }
}

function drawCollar(c, R, rig, view) {
  const n = rig.neck;
  const jc = COL.jacket(R);
  const jsh = COL.jacketSh(R);
  const jhi = COL.jacketHi(R);
  if (view === 'back') {
    cl(c, R, (q) => {
      q.moveTo(n[0] - 22, n[1] + 24);
      q.lineTo(n[0] - 19, n[1] + 10);
      q.quadraticCurveTo(n[0] - 20, n[1] - 6, n[0] - 14, n[1] - 12);
      q.lineTo(n[0] + 14, n[1] - 12);
      q.quadraticCurveTo(n[0] + 20, n[1] - 6, n[0] + 19, n[1] + 10);
      q.lineTo(n[0] + 22, n[1] + 24);
      q.closePath();
    }, jc, jsh, { off: 4, lw: 0.85 });
    drawCollarRationTag(c, R, n[0] + 15, n[1] + 6, 0.12, 0.72);
    return;
  }

  const L = (q) => {
    q.moveTo(n[0] - 4, n[1] + 12);
    q.lineTo(n[0] - 20, n[1] + 11);
    q.quadraticCurveTo(n[0] - 21, n[1] - 3, n[0] - 16, n[1] - 8);
    q.lineTo(n[0] - 7, n[1] - 3);
    q.closePath();
  };
  const Rt = (q) => {
    q.moveTo(n[0] + 4, n[1] + 12);
    q.lineTo(n[0] + 20, n[1] + 11);
    q.quadraticCurveTo(n[0] + 21, n[1] - 3, n[0] + 16, n[1] - 9);
    q.lineTo(n[0] + 7, n[1] - 4);
    q.closePath();
  };
  if (view !== 'profile') {
    cl(c, R, L, jc, jsh, { off: 3.5, hi: jhi, hiA: 0.42, lw: 0.85 });
  }
  cl(c, R, Rt, jc, jsh, { off: 3.5, hi: jhi, hiA: 0.42, lw: 0.85 });
  const tagX = view === 'profile' ? n[0] + 11 : view === '3/4' ? n[0] + 14 : n[0] + 13;
  drawCollarRationTag(c, R, tagX, n[1] + 6, 0.1, 0.76);
}

// ───────────────────────────── Body: Cargo Pants, Scuffed Boots, Cropped Olive Jacket, Rolled Sleeves ─────────────────────────────
function drawLeg2(c, R, rig, i, view) {
  const hip = rig.hip[i];
  const kn = rig.kn[i];
  const ft = rig.ft[i];
  const dir = view === 'profile' || view === '3/4' ? 1 : i === 0 ? -1 : 1;

  // Tapered cargo work pants
  cl(c, R, bentLimbPath(hip, kn, [ft[0], ft[1] - 14], 14.5, 11.2, 8.8), COL.pants(R), COL.pantsSh(), { off: 6.5, lw: 0.9 });

  // Cargo pocket flap on outer thigh
  const px = lerp(hip[0], kn[0], 0.46) + (view === 'front' ? (i === 0 ? -7 : 7) : i === 1 ? 5 : -5);
  const py = lerp(hip[1], kn[1], 0.46);
  cl(c, R, rrect(px - 6, py - 9, 12, 16, 2.2), mixHex(COL.pants(R), P.SER_JACKET, 0.25), COL.pantsSh(), { off: 2.5, lw: 0.65 });
  stroke(c, (q) => { q.moveTo(px - 6, py - 3); q.lineTo(px + 6, py - 3); }, P.INK_BLACK, 0.8, 0.75);
  // Knee seam
  stroke(c, (q) => { q.moveTo(kn[0] - 6, kn[1]); q.quadraticCurveTo(kn[0], kn[1] + 3, kn[0] + 6, kn[1]); }, P.INK_BLACK, 0.85, 0.5);

  // Scuffed dock boots
  const bTop = [ft[0], ft[1] - 18];
  const bBot = [ft[0], ft[1] - 3];
  cl(c, R, limbPath(bTop, bBot, 8.8, 9.2), COL.leather(), COL.leatherSh(), { off: 4, lw: 0.85 });
  const toeX = ft[0] + dir * 13;
  const bootFoot = (q) => {
    q.moveTo(ft[0] - dir * 8, ft[1] - 9);
    q.lineTo(ft[0] + dir * 5, ft[1] - 9);
    q.quadraticCurveTo(toeX + dir * 4, ft[1] - 7, toeX + dir * 4, ft[1] - 1);
    q.lineTo(ft[0] - dir * 8, ft[1] - 1);
    q.closePath();
  };
  cl(c, R, bootFoot, COL.leather(), COL.leatherSh(), { off: 3.5, lw: 0.85 });
  // Tread sole + boot strap + scuff mark
  fillA(c, rrect(ft[0] - dir * 8, ft[1] - 2.5, dir * 20, 2.5, 1), P.INK_BLACK, 0.95);
  fillA(c, rrect(ft[0] - 7.5, ft[1] - 16, 15, 3, 1), COL.metalSh(), 0.9);
  stroke(c, (q) => { q.moveTo(ft[0] + dir * 4, ft[1] - 6); q.lineTo(ft[0] + dir * 9, ft[1] - 4); }, P.SHOP_STEEL_LIGHT, 1.0, 0.65);

  // Key-side fading rim on leg
  const kSide = keySideSign(R);
  const L = R.light || {};
  if (((kSide < 0 && i === 0) || (kSide > 0 && i === 1)) && (L.keyIntensity ?? 1) > 0.05) {
    drawFadingRim(c, R, [[hip[0] + kSide * 13, hip[1] + 6], [kn[0] + kSide * 10, kn[1]], [ft[0] + kSide * 8, ft[1] - 20]], 2.0, L.key || P.HEAT_AMBER, 0.6 * (L.keyIntensity ?? 1), 0);
  }
}

function drawHand2(c, R, ha, dir, stain = false) {
  // Fingerless dock work glove + exposed skin fingers
  cl(c, R, ell(ha[0], ha[1] + 2, 5.5, 6.2, dir * 0.18), COL.glove(), COL.gloveSh(), { off: 2.2, lw: 0.75 });
  cl(c, R, ell(ha[0] + dir * 1.2, ha[1] + 7.5, 4.4, 3.6, dir * 0.2), COL.skin(), COL.skinSh(), { off: 1.5, lw: 0.65 });
  fillA(c, circ(ha[0] - dir * 3.8, ha[1] + 3.5, 2.3), COL.skin(), 1);
  if (stain) {
    fillA(c, ell(ha[0] + dir * 1.5, ha[1] - 1, 3.8, 3.2), P.BLOOD_DARK, 0.85);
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

  // Rolled sleeve: jacket upper arm -> rolled cuff just below elbow
  const cuffPt = [lerp(el[0], ha[0], 0.24), lerp(el[1], ha[1], 0.24)];
  const midTape = [lerp(sh[0], el[0], 0.55), lerp(sh[1], el[1], 0.55)];
  cl(c, R, bentLimbPath(sh, el, cuffPt, 11.2, 9.2, 8.8), jc, jsh, { off: 5, hi: jhi, hiA: 0.35, lw: 0.85 });

  // Hi-vis accent strip on upper sleeve
  stroke(c, (q) => {
    const dx = el[0] - sh[0], dy = el[1] - sh[1], l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l * 8.2, ny = dx / l * 8.2;
    q.moveTo(midTape[0] - nx, midTape[1] - ny);
    q.lineTo(midTape[0] + nx, midTape[1] + ny);
  }, COL.hiVis(), 3.2, 0.92);
  stroke(c, (q) => {
    const dx = el[0] - sh[0], dy = el[1] - sh[1], l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l * 8.0, ny = dx / l * 8.0;
    q.moveTo(midTape[0] - nx, midTape[1] - ny);
    q.lineTo(midTape[0] + nx, midTape[1] + ny);
  }, COL.hiVisRefl(), 1.1, 0.85);

  // Rolled olive cuff (plus optional crimson wipe stain)
  cl(c, R, limbPath([lerp(el[0], ha[0], 0.16), lerp(el[1], ha[1], 0.16)], cuffPt, 9.8, 9.8), stain ? P.BLOOD_DARK : jc, jsh, { off: 2.5, hi: jhi, hiA: 0.3, lw: 0.8 });

  // Tapered bare forearm skin down to wrist
  cl(c, R, limbPath(cuffPt, ha, 7.0, 4.8), COL.skin(), COL.skinSh(), { off: 3.2, hi: COL.skinHi(), hiA: 0.35, lw: 0.8 });

  // Fading one-sided rim on key-side arm
  const kSide = keySideSign(R);
  const L = R.light || {};
  if (((kSide < 0 && i === 0) || (kSide > 0 && i === 1)) && (L.keyIntensity ?? 1) > 0.05) {
    drawFadingRim(c, R, [[sh[0] + kSide * 10, sh[1] - 2], [el[0] + kSide * 9, el[1]], [cuffPt[0] + kSide * 8, cuffPt[1]]], 2.0, L.key || P.HEAT_AMBER, 0.72 * (L.keyIntensity ?? 1), 0);
  }

  const dir = view === 'profile' ? 1 : i === 0 ? -1 : 1;
  drawHand2(c, R, ha, dir, stain);
}

function drawTorsoAndJacket(c, R, rig, view) {
  const shL = rig.sh[0], shR = rig.sh[1];
  const hipL = rig.hip[0], hipR = rig.hip[1];
  const cx = (shL[0] + shR[0]) * 0.5;
  const waistY = rig.pelvis[1] - 26;
  const hemY = rig.pelvis[1] - 20;

  // Fitted dark top inside jacket (covers torso down to pelvis)
  const topPoly = (q) => {
    q.moveTo(shL[0] + 6, shL[1] + 2);
    q.lineTo(shR[0] - 6, shR[1] + 2);
    q.quadraticCurveTo(shR[0] - 8, waistY, hipR[0] + 4, rig.pelvis[1] + 4);
    q.lineTo(hipL[0] - 4, rig.pelvis[1] + 4);
    q.quadraticCurveTo(shL[0] + 8, waistY, shL[0] + 6, shL[1] + 2);
    q.closePath();
  };
  cl(c, R, topPoly, COL.top(R), COL.topSh(), { off: 8, lw: 0.85 });

  // Utility hook belt at waist/hip
  const beltY = rig.pelvis[1] - 4;
  const beltW = Math.abs(hipR[0] - hipL[0]) + 10;
  cl(c, R, rrect(cx - beltW * 0.5, beltY - 5, beltW, 10, 2.5), COL.leather(), COL.leatherSh(), { off: 3, lw: 0.8 });
  // Metal buckle
  cl(c, R, rrect(cx - 6, beltY - 6, 12, 12, 2), COL.metal(), COL.metalSh(), { off: 2, hi: P.PURE_WHITE, hiA: 0.5, lw: 0.7 });
  // Utility pouch + cargo hook / carabiner loop on right hip
  if (view !== 'profile') {
    cl(c, R, rrect(hipL[0] - 4, beltY - 2, 11, 14, 2.5), COL.leather(), COL.leatherSh(), { off: 2, lw: 0.65 });
  }
  const hookX = hipR[0] + 2;
  stroke(c, (q) => {
    q.moveTo(hookX, beltY + 4);
    q.lineTo(hookX + 2, beltY + 14);
    q.arc(hookX - 1, beltY + 17, 4, 0, Math.PI * 1.35);
  }, COL.metal(), 2.2, 0.95);

  // Cropped rugged olive work jacket panels (open in front, stops cleanly above belt!)
  const jc = COL.jacket(R);
  const jsh = COL.jacketSh(R);
  const jhi = COL.jacketHi(R);

  if (view === 'back') {
    const backJ = (q) => {
      q.moveTo(shL[0] + 2, shL[1] - 2);
      q.lineTo(shR[0] - 2, shR[1] - 2);
      q.quadraticCurveTo(shR[0] - 2, waistY - 12, hipR[0] + 8, hemY);
      q.lineTo(hipL[0] - 8, hemY);
      q.quadraticCurveTo(shL[0] + 2, waistY - 12, shL[0] + 2, shL[1] - 2);
      q.closePath();
    };
    cl(c, R, backJ, jc, jsh, { off: 10, hi: jhi, hiA: 0.4, g: [cx, -270, 140], lw: 0.9 });
    // Hi-vis reflective back strip across shoulders & hem
    fillA(c, rrect(cx - 26, hemY - 10, 52, 5.5, 1.5), COL.hiVis(), 0.92);
    fillA(c, rrect(cx - 26, hemY - 8, 52, 1.8, 0.5), COL.hiVisRefl(), 0.88);
    fillA(c, rrect(cx - 24, shL[1] + 24, 48, 4.5, 1), COL.hiVis(), 0.88);
    fillA(c, rrect(cx - 24, shL[1] + 25.4, 48, 1.6, 0.5), COL.hiVisRefl(), 0.85);
    return;
  }

  for (const s of [0, 1]) {
    if (view === 'profile' && s === 0) continue;
    const sg = s === 0 ? -1 : 1;
    const sh = rig.sh[s];
    const hip = rig.hip[s];
    const inX = cx + sg * (view === 'profile' ? -4 : 6);
    const panel = (q) => {
      q.moveTo(rig.neck[0] + sg * 12, rig.neck[1] + 4);
      q.lineTo(sh[0] - sg * 2, sh[1] - 2);
      q.quadraticCurveTo(sh[0] - sg * 2, waistY - 10, hip[0] + sg * 6, hemY);
      q.lineTo(inX, hemY);
      q.quadraticCurveTo(inX + sg * 2, waistY - 14, rig.neck[0] + sg * 12, rig.neck[1] + 4);
      q.closePath();
    };
    cl(c, R, panel, jc, jsh, { off: 8, hi: jhi, hiA: 0.42, lw: 0.9 });

    // Hi-vis tape strip near cropped jacket hem + chest pocket
    withCleanCtx(c, (q) => {
      q.beginPath();
      panel(q);
      q.clip();
      q.fillStyle = COL.hiVis();
      q.fillRect(cx - 60, hemY - 11, 120, 5.2);
      q.fillStyle = COL.hiVisRefl();
      q.fillRect(cx - 60, hemY - 9.4, 120, 1.8);
      // Chest pocket
      const pkX = lerp(inX, sh[0], 0.48) - 6;
      const pkY = sh[1] + 24;
      q.strokeStyle = hexToRgba(P.INK_BLACK, 0.72);
      q.lineWidth = 1.0;
      q.strokeRect(pkX, pkY, 12, 13);
      q.beginPath();
      q.moveTo(pkX, pkY + 4);
      q.lineTo(pkX + 12, pkY + 4);
      q.stroke();
    });

    // Thin fading key-side rim on shoulder slope
    const kSide = keySideSign(R);
    const L = R.light || {};
    if (((kSide < 0 && s === 0) || (kSide > 0 && s === 1)) && (L.keyIntensity ?? 1) > 0.05) {
      drawFadingRim(
        c,
        R,
        [[rig.neck[0] + sg * 11, rig.neck[1] + 4], [lerp(rig.neck[0], sh[0], 0.55), sh[1] - 2], [sh[0] + sg * 4, sh[1] + 5]],
        2.4,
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
  const rig = getRig(R.pose, view, R.t);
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
  const hc = [CU_HEAD[0] + (cuView === '3/4' ? -5 : 0), CU_HEAD[1]];

  withCleanCtx(c, (cc) => {
    const g = cc.createRadialGradient(hc[0] + 60, hc[1] - 40, 20, hc[0], hc[1], 420);
    g.addColorStop(0, applyFogColor(mixHex(P.RAIN_LIGHT, R.light.key, 0.16), R.light));
    g.addColorStop(1, P.RAIN_BG);
    cc.fillStyle = g;
    cc.fillRect(-440, -560, 880, 720);
  });

  silhouettePass(c, R, scale, [-300, -560, 300, 20], (o) => {
    const shY = -36;
    const shoulders = (q) => {
      q.moveTo(-158, 20);
      q.quadraticCurveTo(-136, shY - 12, -54, shY - 40);
      q.lineTo(54, shY - 40);
      q.quadraticCurveTo(136, shY - 12, 158, 20);
      q.closePath();
    };
    cl(o, R, shoulders, COL.jacket(R), COL.jacketSh(R), { off: 18, hi: COL.jacketHi(R), hiA: 0.42, g: [0, -40, 150], lw: 1.2 });

    // Fitted dark top opening
    cl(o, R, poly([[-44, -82], [44, -82], [54, 20], [-54, 20]]), COL.top(R), COL.topSh(), { off: 14, lw: 1.0 });

    // Hi-vis shoulder strips
    for (const s of [-1, 1]) {
      fillA(o, (q) => {
        q.moveTo(s * 74, shY - 30);
        q.lineTo(s * 120, shY - 12);
        q.lineTo(s * 116, shY + 2);
        q.lineTo(s * 70, shY - 16);
        q.closePath();
      }, COL.hiVis(), 0.9);
      fillA(o, (q) => {
        q.moveTo(s * 72, shY - 24);
        q.lineTo(s * 118, shY - 6);
        q.lineTo(s * 117, shY - 1);
        q.lineTo(s * 71, shY - 19);
        q.closePath();
      }, COL.hiVisRefl(), 0.85);
    }

    const kSide = keySideSign(R);
    const L = R.light || {};
    if ((L.keyIntensity ?? 1) > 0.05) {
      drawFadingRim(o, R, [[kSide * 56, shY - 38], [kSide * 124, shY - 14], [kSide * 150, 12]], 3.8, L.key || P.HEAT_AMBER, 0.78 * (L.keyIntensity ?? 1), 0);
    }
    if (R.rimSide !== 'none' && (L.rimIntensity ?? 0) > 0.05) {
      drawFadingRim(o, R, [[-kSide * 56, shY - 38], [-kSide * 114, shY - 18]], 1.8, L.rim || P.ROOT_CYAN_PALE, 0.38 * L.rimIntensity, 0);
    }

    const local = (fn) =>
      withCleanCtx(o, (cc) => {
        cc.translate(hc[0], hc[1]);
        cc.scale(k, k);
        fn(cc, { ...R, lw: (R.lw / k) * 1.4, lwK: R.lwK / k }, { head: [0, 0], neck: [cuView === '3/4' ? -2 : 0, 44] });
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
    const neckLocal = [hc[0] + (cv === '3/4' ? -2 : 0) * CU_K, hc[1] + 44 * CU_K];
    return {
      head: tf(hc),
      eyeL: tf([hc[0] + e0[0] * CU_K, hc[1] + e0[1] * CU_K]),
      eyeR: tf([hc[0] + e1[0] * CU_K, hc[1] + e1[1] * CU_K]),
      mouth: tf([hc[0] + F.mouth * CU_K, hc[1] + 18.5 * CU_K]),
      neckPort: tf([neckLocal[0] - 7.5 * CU_K, neckLocal[1] - 9 * CU_K]),
      port: tf([neckLocal[0] - 7.5 * CU_K, neckLocal[1] - 9 * CU_K]),
      collarTag: tf([neckLocal[0] + 14 * CU_K, neckLocal[1] + 6 * CU_K]),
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
  const tagX = view === 'back' ? rig.neck[0] + 15 : view === 'profile' ? rig.neck[0] + 11 : rig.neck[0] + 14;
  const portLocal = [rig.neck[0] - (view === 'back' ? 0 : view === 'profile' ? 4 : 7.5), rig.neck[1] - 9];
  const cx = (rig.sh[0][0] + rig.sh[1][0]) * 0.5;

  return {
    head: tf(hc),
    eyeL: tf([hc[0] + eyeOff[0][0] * HEAD_K, hc[1] + eyeOff[0][1] * HEAD_K]),
    eyeR: tf([hc[0] + eyeOff[1][0] * HEAD_K, hc[1] + eyeOff[1][1] * HEAD_K]),
    mouth: tf([hc[0] + F.mouth * HEAD_K, hc[1] + 18.5 * HEAD_K]),
    neckPort: tf(portLocal),
    port: tf(portLocal),
    collarTag: tf([tagX, rig.neck[1] + 6]),
    handL: tf(rig.ha[0]),
    handR: tf(rig.ha[1]),
    chest: tf([cx, rig.sh[0][1] + 36]),
    feet: tf([rig.pelvis[0] * 0.4, 0]),
  };
}
