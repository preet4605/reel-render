/**
 * GRUNTS — Warden Troopers rig for ROOT ACCESS – Arc 1 (WP3, P0 + P2 states).
 * 1.04x Val height, bulky matte-black armor blocks, flat horizontal visor bar with paired
 * amber dots (never an eye-ring), 4 consistent tactical variants via seed, helmeted &
 * unhelmeted Cut-born reveal (EP10 S21), jolted/fleeing poses, boots_water macro (EP01 S22).
 *
 * Conforms strictly to CONTRACT.md, LOOK.md, and palette.mjs (zero hardcoded hex, deterministic PRNG).
 */

import { PALETTE } from '../palette.mjs';
import {
  resolveOpts,
  drawGlow,
  drawSoftShadow,
  withDofBlur,
  drawRainOnSurface,
  mulberry32,
  hashSeed,
  hexToRgba,
  applyFogColor,
  clamp01,
  lerp,
} from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'grunts',
  name: 'Warden Grunts — Riot Troopers',
  category: 'characters',
  priority: 'P0',
  anchor: [0.5, 1.0],
  baseSize: [215, 475],
  views: ['front', '3/4', 'profile', 'back', 'macro'],
  states: ['patrol', 'shield_wall', 'stunned_dark', 'unhelmeted_cut'],
  poses: [
    'march_unison',
    'charge_baton',
    'shield_advance',
    'jolted',
    'fleeing',
    'remove_helmet',
  ],
  expressions: ['visored_blank', 'visored_off', 'young_awe'],
  defaultView: '3/4',
  defaultState: 'patrol',
  defaultPose: 'march_unison',
  defaultExpression: 'visored_blank',
  episodes: ['EP01', 'EP02', 'EP03', 'EP08', 'EP09', 'EP10'],
  extraViews: ['cu', 'top', 'boots_water', 'boots_low'],
  laterPoses: ['boots_splash', 'corner_lift_kael', 'stunned_fall', 'retreat_ramp', 'hold_hostage_rifle', 'thrown_shockwave'],
};

const ALL_VIEWS = [...META.views, ...META.extraViews];
const ALL_STATES = [...META.states];
const ALL_POSES = [...META.poses, ...META.laterPoses];
const ALL_EXPRESSIONS = [...META.expressions];

// ───────────────────────── local cel helpers ─────────────────────────
function fillMinusShift(c, add, dx, dy, style) {
  c.save();
  c.beginPath();
  add(c);
  c.clip();
  c.beginPath();
  c.rect(-1e4, -1e4, 2e4, 2e4);
  c.translate(dx, dy);
  add(c);
  c.fillStyle = style;
  c.fill('evenodd');
  c.restore();
}

function rimSliver(c, R, add, w, k = 1) {
  const side = R.rimSide;
  if (side === 'none' || R.light.rimIntensity <= 0.01) return;
  const a = clamp01(R.light.rimIntensity * k);
  const style = hexToRgba(R.light.rim, a);
  if (side === 'left' || side === 'both') fillMinusShift(c, add, w, 0, style);
  if (side === 'right' || side === 'both') fillMinusShift(c, add, -w, 0, style);
  if (side === 'top') fillMinusShift(c, add, 0, w, style);
}

function cel(c, R, add, base, shadow, o = {}) {
  const L = R.light;
  const kx = R.kx;
  const ky = R.ky;
  const off = o.off ?? 7;
  const b = applyFogColor(base, L);
  c.save();
  c.beginPath();
  add(c);
  c.fillStyle = b;
  c.fill();

  if (o.g) {
    const [gx, gy, gr] = o.g;
    const grad = c.createLinearGradient(gx + kx * gr, gy + ky * gr, gx - kx * gr, gy - ky * gr);
    grad.addColorStop(0, hexToRgba(L.key, 0.14 * L.keyIntensity));
    grad.addColorStop(0.55, hexToRgba(L.key, 0));
    grad.addColorStop(1, hexToRgba(P.INK_BLACK, 0.24));
    c.beginPath();
    add(c);
    c.fillStyle = grad;
    c.fill();
  }

  fillMinusShift(c, add, kx * off, ky * off, applyFogColor(shadow, L));
  if (o.hi) {
    fillMinusShift(
      c,
      add,
      -kx * off * (o.hiK ?? 0.34),
      -ky * off * (o.hiK ?? 0.34),
      hexToRgba(applyFogColor(o.hi, L), o.hiA ?? 0.42),
    );
  }
  if (o.rim !== false) rimSliver(c, R, add, (o.rimW ?? 2.6) * R.lwK, o.rimK ?? 1);
  if (o.ink !== false) {
    c.beginPath();
    add(c);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.strokeStyle = P.INK_BLACK;
    c.lineWidth = (o.lw ?? 1) * R.lw;
    c.stroke();
  }
  c.restore();
}

function strokePath(c, add, col, w, alpha = 1) {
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

function fillPath(c, add, col, alpha = 1, op = null) {
  c.save();
  if (op) c.globalCompositeOperation = op;
  c.beginPath();
  add(c);
  c.fillStyle = hexToRgba(col, alpha);
  c.fill();
  c.restore();
}

function capsule(a, b, ra, rb) {
  return (c) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const ang = Math.atan2(dy, dx);
    c.moveTo(a[0] + Math.cos(ang + Math.PI / 2) * ra, a[1] + Math.sin(ang + Math.PI / 2) * ra);
    c.arc(a[0], a[1], ra, ang + Math.PI / 2, ang - Math.PI / 2, false);
    c.arc(b[0], b[1], rb, ang - Math.PI / 2, ang + Math.PI / 2, false);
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

const rrect = (x, y, w, h, r) => (c) => {
  c.roundRect(x, y, w, h, r);
};
const circ = (x, y, r) => (c) => {
  c.moveTo(x + r, y);
  c.arc(x, y, r, 0, Math.PI * 2);
};
const ell = (x, y, rx, ry, rot = 0) => (c) => {
  c.moveTo(x + Math.cos(rot) * rx, y + Math.sin(rot) * rx);
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
};

// ───────────────────────── resolution & seeded variants ─────────────────────────
function resolveGrunt(opts = {}) {
  const o = resolveOpts(opts, META);
  o.view = ALL_VIEWS.includes(opts.view) ? opts.view : META.defaultView;
  o.state = ALL_STATES.includes(opts.state) ? opts.state : META.defaultState;
  o.pose = ALL_POSES.includes(opts.pose) ? opts.pose : META.defaultPose;
  o.expression = ALL_EXPRESSIONS.includes(opts.expression) ? opts.expression : META.defaultExpression;

  let st = o.state;
  if (o.expression === 'young_awe' && st === 'patrol') st = 'unhelmeted_cut';
  if (o.expression === 'visored_off' && st === 'patrol') st = 'stunned_dark';

  const d = opts.data || {};
  const variant = d.variant ?? (o.seed % 4);
  const f = o.facing;
  const kl = Math.hypot(o.light.keyDir[0], o.light.keyDir[1]) || 1;
  let rimSide = o.light.rimSide;
  if (f === -1) {
    rimSide = rimSide === 'left' ? 'right' : rimSide === 'right' ? 'left' : rimSide;
  }

  return {
    ...o,
    state: st,
    variant: ((variant % 4) + 4) % 4,
    unhelmeted: st === 'unhelmeted_cut',
    stunned: st === 'stunned_dark' || o.pose === 'jolted' || o.pose === 'stunned_fall',
    hasShield: st === 'shield_wall' || o.pose === 'shield_advance',
    kx: (o.light.keyDir[0] / kl) * f,
    ky: o.light.keyDir[1] / kl,
    rimSide,
    d,
    lw: 2.5,
    lwK: 1,
  };
}

// ───────────────────────── rig & poses (1.04x Val = ~448 px) ─────────────────────────
const BASE_RIG = {
  head: [0, -408],
  neck: [0, -364],
  pelvis: [0, -220],
  sh: [[-62, -342], [62, -342]],
  el: [[-74, -266], [74, -266]],
  ha: [[-68, -194], [68, -194]],
  hip: [[-28, -218], [28, -218]],
  kn: [[-34, -112], [34, -112]],
  ft: [[-38, 0], [38, 0]],
  tilt: 0.05,
  batonActive: true,
  holdingHelmet: false,
};

const POSES = {
  march_unison: {
    head: [6, -405],
    el: [[-56, -268], [62, -270]],
    ha: [[-44, -206], [76, -214]],
    kn: [[-18, -114], [34, -118]],
    ft: [[-38, -4], [42, 0]],
    tilt: 0.08,
  },
  boots_splash: {
    kn: [[-14, -116], [38, -124]],
    ft: [[-36, -6], [44, 0]],
  },
  charge_baton: {
    head: [14, -398],
    neck: [8, -356],
    el: [[-52, -268], [84, -344]],
    ha: [[-36, -204], [102, -402]],
    kn: [[-24, -112], [44, -118]],
    ft: [[-48, -2], [50, 0]],
    tilt: 0.14,
  },
  shield_advance: {
    head: [4, -404],
    el: [[-38, -272], [56, -272]],
    ha: [[8, -260], [66, -212]],
    kn: [[-20, -112], [32, -114]],
    ft: [[-36, 0], [38, 0]],
    tilt: 0.05,
  },
  jolted: {
    head: [-14, -372],
    neck: [-8, -332],
    pelvis: [-4, -192],
    sh: [[-52, -312], [48, -310]],
    el: [[-76, -284], [78, -278]],
    ha: [[-92, -242], [94, -236]],
    kn: [[-34, -96], [30, -94]],
    ft: [[-38, 0], [36, 0]],
    tilt: -0.14,
    batonActive: false,
  },
  stunned_fall: {
    head: [-16, -366],
    neck: [-10, -328],
    pelvis: [-4, -188],
    el: [[-74, -278], [76, -274]],
    ha: [[-88, -234], [90, -230]],
    kn: [[-34, -94], [32, -92]],
    ft: [[-40, 0], [36, 0]],
    tilt: -0.18,
    batonActive: false,
  },
  fleeing: {
    head: [26, -372],
    neck: [16, -334],
    pelvis: [-6, -206],
    sh: [[-34, -318], [52, -320]],
    el: [[-64, -264], [78, -254]],
    ha: [[-76, -220], [92, -218]],
    kn: [[-34, -108], [46, -120]],
    ft: [[-68, -26], [56, 0]],
    tilt: 0.28,
    batonActive: false,
  },
  retreat_ramp: {
    head: [18, -392],
    neck: [12, -350],
    el: [[-24, -264], [74, -268]],
    ha: [[12, -220], [88, -238]],
    kn: [[-14, -114], [46, -124]],
    ft: [[-54, -12], [54, 0]],
    tilt: 0.22,
    batonActive: false,
  },
  remove_helmet: {
    head: [0, -408],
    el: [[-64, -272], [56, -274]],
    ha: [[-58, -214], [52, -212]],
    holdingHelmet: true,
    batonActive: false,
  },
  corner_lift_kael: {
    el: [[-52, -272], [80, -330]],
    ha: [[-42, -210], [92, -374]],
    batonActive: false,
  },
  hold_hostage_rifle: {
    el: [[-32, -274], [54, -276]],
    ha: [[22, -284], [44, -286]],
    batonActive: false,
  },
  thrown_shockwave: {
    head: [-22, -384],
    el: [[-78, -320], [74, -310]],
    ha: [[-94, -280], [90, -270]],
    kn: [[-20, -114], [38, -128]],
    ft: [[-34, -8], [46, -14]],
    tilt: -0.24,
    batonActive: false,
  },
};

function projectPose(R) {
  const raw = POSES[R.pose] || {};
  const p = {
    head: raw.head || BASE_RIG.head,
    neck: raw.neck || BASE_RIG.neck,
    pelvis: raw.pelvis || BASE_RIG.pelvis,
    sh: raw.sh || BASE_RIG.sh,
    el: raw.el || BASE_RIG.el,
    ha: raw.ha || BASE_RIG.ha,
    hip: raw.hip || BASE_RIG.hip,
    kn: raw.kn || BASE_RIG.kn,
    ft: raw.ft || BASE_RIG.ft,
    tilt: raw.tilt ?? BASE_RIG.tilt,
    batonActive: raw.batonActive ?? !R.stunned,
    holdingHelmet: raw.holdingHelmet ?? R.unhelmeted,
  };

  const xScale = R.view === 'front' || R.view === 'back' ? 1.0 : R.view === '3/4' ? 0.72 : 0.3;
  const jit = R.pose === 'jolted' ? Math.sin(R.t * 42) * 3 : 0;

  const mapPt = (pt, sideIdx = -1) => {
    let x = pt[0] * xScale + jit * (sideIdx === 0 ? -1 : 1);
    const y = pt[1];
    if (sideIdx === 0 && R.view === 'profile') x -= 4;
    if (sideIdx === 1 && R.view === 'profile') x += 6;
    return [x, y];
  };

  return {
    head: [p.head[0] * (R.view === 'front' || R.view === 'back' ? 0.15 : 0.85), p.head[1]],
    neck: [p.neck[0] * (R.view === 'front' || R.view === 'back' ? 0.15 : 0.85), p.neck[1]],
    pelvis: [p.pelvis[0] * xScale, p.pelvis[1]],
    sh: [mapPt(p.sh[0], 0), mapPt(p.sh[1], 1)],
    el: [mapPt(p.el[0], 0), mapPt(p.el[1], 1)],
    ha: [mapPt(p.ha[0], 0), mapPt(p.ha[1], 1)],
    hip: [mapPt(p.hip[0], 0), mapPt(p.hip[1], 1)],
    kn: [mapPt(p.kn[0], 0), mapPt(p.kn[1], 1)],
    ft: [mapPt(p.ft[0], 0), mapPt(p.ft[1], 1)],
    tilt: p.tilt,
    batonActive: p.batonActive,
    holdingHelmet: p.holdingHelmet,
  };
}

// ───────────────────────── armor limbs, torso & equipment ─────────────────────────
function drawLimb(c, R, a, b, ra, rb, isArm) {
  cel(c, R, capsule(a, b, ra, rb), P.GRUNT_ARMOR, P.GRUNT_ARMOR_SHADOW, {
    off: 6.5,
    hi: P.SHOP_STEEL,
    hiA: 0.35,
    g: [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, ra * 2],
    lw: 1.0,
  });

  if (!isArm) {
    // Contoured hexagonal hard-shell knee pad + strap band
    const kx = b[0];
    const ky = b[1];
    const kw = rb * 1.25;
    const kh = rb * 1.15;
    strokePath(c, (ctx) => {
      ctx.moveTo(kx - kw * 0.9, ky - kh * 0.25);
      ctx.lineTo(kx + kw * 0.9, ky - kh * 0.25);
      ctx.moveTo(kx - kw * 0.9, ky + kh * 0.3);
      ctx.lineTo(kx + kw * 0.9, ky + kh * 0.3);
    }, P.INK_BLACK, 3.2, 0.85);
    const kneePoly = poly([
      [kx - kw * 0.72, ky - kh],
      [kx + kw * 0.72, ky - kh],
      [kx + kw, ky - kh * 0.25],
      [kx + kw * 0.82, ky + kh * 0.85],
      [kx, ky + kh],
      [kx - kw * 0.82, ky + kh * 0.85],
      [kx - kw, ky - kh * 0.25],
    ]);
    cel(c, R, kneePoly, P.GRUNT_ARMOR, P.INK_BLACK, {
      off: 4.5,
      hi: P.SHOP_STEEL_LIGHT,
      hiA: 0.42,
      lw: 0.95,
    });
    strokePath(c, (ctx) => {
      ctx.moveTo(kx - kw * 0.55, ky - kh * 0.45);
      ctx.lineTo(kx + kw * 0.55, ky - kh * 0.45);
    }, P.SHOP_STEEL_LIGHT, 1.4, 0.6);
  } else {
    // Forearm tactical vambrace guard
    const mx = lerp(a[0], b[0], 0.52);
    const my = lerp(a[1], b[1], 0.52);
    strokePath(
      c,
      (ctx) => {
        ctx.moveTo(mx - ra * 0.78, my);
        ctx.lineTo(mx + ra * 0.78, my);
      },
      P.SHOP_STEEL_LIGHT,
      1.8,
      0.65,
    );
  }
}

function drawGlovedHand(c, R, ha, el, near = true) {
  const dx = ha[0] - el[0];
  const dy = ha[1] - el[1];
  const ang = Math.atan2(dy, dx);
  c.save();
  c.translate(ha[0], ha[1]);
  c.rotate(ang - Math.PI / 2);
  const k = near ? 1.0 : 0.92;
  c.scale(k, k);
  // Tactical gloved fist/grip with armored knuckle plate
  const glovePoly = poly([
    [-9.5, -3],
    [9.5, -3],
    [11, 8],
    [8.5, 16],
    [-8.5, 16],
    [-11, 8],
  ]);
  cel(c, R, glovePoly, P.GRUNT_ARMOR, P.INK_BLACK, {
    off: 3.5,
    hi: P.SHOP_STEEL_LIGHT,
    hiA: 0.4,
    lw: 0.9,
  });
  // Armored knuckle ridge
  cel(c, R, rrect(-9.5, 2, 19, 6, 2), P.SHOP_STEEL, P.INK_BLACK, {
    off: 2,
    rim: false,
    lw: 0.7,
  });
  // Thumb guard
  cel(c, R, rrect(-12, 1, 5, 10, 2), P.GRUNT_ARMOR, P.INK_BLACK, {
    off: 1.5,
    rim: false,
    lw: 0.7,
  });
  c.restore();
}

function drawBoot(c, R, ft) {
  const dir = R.view === 'front' || R.view === 'back' ? 0 : 14;
  const x = ft[0];
  const y = ft[1];
  const bootPoly = poly([
    [x - 16, y - 38],
    [x + 16, y - 38],
    [x + 20 + dir, y - 7],
    [x + 19 + dir, y],
    [x - 18, y],
    [x - 18, y - 9],
  ]);
  cel(c, R, bootPoly, P.GRUNT_ARMOR, P.INK_BLACK, {
    off: 6,
    hi: P.SHOP_STEEL,
    hiA: 0.35,
    lw: 1.0,
  });
  strokePath(
    c,
    (ctx) => {
      ctx.moveTo(x - 17, y - 8);
      ctx.lineTo(x + 18 + dir, y - 8);
    },
    P.SHOP_STEEL_LIGHT,
    1.6,
    0.55,
  );
}

function drawTorso(c, R, rig) {
  const neck = rig.neck;
  const pel = rig.pelvis;
  const isFront = R.view === 'front' || R.view === 'back';
  const isBack = R.view === 'back';
  const isProf = R.view === 'profile';

  const topHalfW = isProf ? 34 : R.view === '3/4' ? 50 : 66;
  const hipHalfW = isProf ? 27 : R.view === '3/4' ? 38 : 48;
  const cxOffset = isFront ? 0 : R.view === '3/4' ? 12 : 20;

  // Neck guard
  cel(c, R, rrect(neck[0] - 15, neck[1] - 24, 30, 36, 6), P.GRUNT_ARMOR_SHADOW, P.INK_BLACK, {
    off: 4,
    rim: false,
    lw: 0.9,
  });

  if (R.unhelmeted) {
    // Exposed skin neck; healed circular port scar is at the back of the neck only (EP10 S21)
    cel(c, R, rrect(neck[0] - 12, neck[1] - 26, 24, 28, 6), P.SKIN_VAL, P.SKIN_VAL_SHADOW, {
      off: 4,
      rim: false,
      lw: 0.85,
    });
    if (isBack) {
      const sx = neck[0];
      const sy = neck[1] - 11;
      cel(c, R, ell(sx, sy, 5.2, 4.4), P.SCAR_PALE, P.SKIN_VAL_SHADOW, {
        off: 2,
        rim: false,
        lw: 0.7,
      });
      strokePath(c, ell(sx, sy, 3.0, 2.5), P.SCAR_METAL, 0.9, 0.7);
    }
  }

  // Tapered armored soldier torso (broad shoulders, tapered waist, flared hip tassets)
  const torsoPoly = poly([
    [neck[0] - topHalfW, neck[1] + 6],
    [neck[0] + topHalfW, neck[1] + 6],
    [neck[0] + topHalfW * 0.86, lerp(neck[1], pel[1], 0.55)],
    [pel[0] + hipHalfW * 0.92, pel[1] - 18],
    [pel[0] + hipHalfW, pel[1] + 8],
    [pel[0] - hipHalfW, pel[1] + 8],
    [pel[0] - hipHalfW * 0.92, pel[1] - 18],
    [neck[0] - topHalfW * 0.86, lerp(neck[1], pel[1], 0.55)],
  ]);

  cel(c, R, torsoPoly, P.GRUNT_ARMOR, P.GRUNT_ARMOR_SHADOW, {
    off: 10,
    hi: P.SHOP_STEEL,
    hiA: 0.38,
    g: [neck[0], (neck[1] + pel[1]) * 0.5, 95],
    lw: 1.1,
  });

  // Armor blocks & seeded variant details
  c.save();
  c.beginPath();
  torsoPoly(c);
  c.clip();

  // Segmented tactical utility belt with pouches & center buckle
  cel(c, R, rrect(pel[0] - hipHalfW, pel[1] - 26, hipHalfW * 2, 20, 3), P.SHOP_STEEL, P.INK_BLACK, {
    off: 4,
    hi: P.SHOP_STEEL_LIGHT,
    hiA: 0.35,
    rim: false,
    lw: 0.9,
  });
  for (const px of [-26, -14, 14, 26]) {
    cel(c, R, rrect(pel[0] + cxOffset * 0.5 + px - 5, pel[1] - 28, 10, 22, 2), P.GRUNT_ARMOR, P.INK_BLACK, {
      off: 2,
      rim: false,
      lw: 0.7,
    });
  }
  cel(c, R, rrect(pel[0] + cxOffset - 11, pel[1] - 24, 22, 16, 2), P.SHOP_STEEL_LIGHT, P.INK_BLACK, {
    off: 2,
    rim: false,
    lw: 0.75,
  });

  if (!isBack) {
    // Angled tactical chest rig / ballistic carrier + shoulder harness straps
    for (const s of [-1, 1]) {
      strokePath(c, (ctx) => {
        ctx.moveTo(neck[0] + s * topHalfW * 0.45, neck[1] + 4);
        ctx.lineTo(neck[0] + cxOffset + s * topHalfW * 0.38, neck[1] + 30);
      }, P.SHOP_STEEL, 7.5, 0.92);
    }
    const chestRig = poly([
      [neck[0] + cxOffset - topHalfW * 0.56, neck[1] + 18],
      [neck[0] + cxOffset + topHalfW * 0.56, neck[1] + 18],
      [neck[0] + cxOffset + topHalfW * 0.62, neck[1] + 48],
      [neck[0] + cxOffset + topHalfW * 0.46, neck[1] + 88],
      [neck[0] + cxOffset - topHalfW * 0.46, neck[1] + 88],
      [neck[0] + cxOffset - topHalfW * 0.62, neck[1] + 48],
    ]);
    cel(c, R, chestRig, P.GRUNT_ARMOR, P.INK_BLACK, { off: 5, hi: P.SHOP_STEEL_LIGHT, hiA: 0.36, rim: false, lw: 0.95 });
    // Abdominal armor segment lines
    strokePath(c, (ctx) => {
      ctx.moveTo(neck[0] + cxOffset - topHalfW * 0.44, neck[1] + 98);
      ctx.lineTo(neck[0] + cxOffset + topHalfW * 0.44, neck[1] + 98);
    }, P.SHOP_STEEL_LIGHT, 1.6, 0.55);

    if (R.variant === 0) {
      // Vertical chest vent ribs
      for (let i = -1; i <= 1; i++) {
        strokePath(
          c,
          (ctx) => {
            ctx.moveTo(neck[0] + cxOffset + i * 10, neck[1] + 32);
            ctx.lineTo(neck[0] + cxOffset + i * 10, neck[1] + 72);
          },
          P.SHOP_STEEL_LIGHT,
          2.0,
          0.5,
        );
      }
    } else if (R.variant === 1) {
      // Heavy breacher chest comms block
      cel(c, R, rrect(neck[0] + cxOffset - 18, neck[1] + 30, 20, 26, 3), P.SHOP_STEEL, P.INK_BLACK, {
        off: 3,
        rim: false,
        lw: 0.8,
      });
      fillPath(c, circ(neck[0] + cxOffset - 8, neck[1] + 38, 2.2), R.stunned ? P.SINK_DEAD : P.GRUNT_AMBER, 0.9);
    } else if (R.variant === 2) {
      // Squad lead diagonal tactical strap & crimson squad tick
      strokePath(
        c,
        (ctx) => {
          ctx.moveTo(neck[0] - topHalfW * 0.7, neck[1] + 12);
          ctx.lineTo(pel[0] + hipHalfW * 0.6, pel[1] - 26);
        },
        P.SHOP_STEEL,
        5.5,
        0.9,
      );
      fillPath(c, rrect(neck[0] + cxOffset + 12, neck[1] + 32, 12, 5, 1), P.WARDEN_CRIMSON, 0.9);
    } else {
      // Variant 3 angled mag pouches on belt
      fillPath(c, rrect(pel[0] + cxOffset - 28, pel[1] - 28, 12, 20, 2), P.SHOP_STEEL_LIGHT, 0.7);
      fillPath(c, rrect(pel[0] + cxOffset + 16, pel[1] - 28, 12, 20, 2), P.SHOP_STEEL_LIGHT, 0.7);
    }
  } else {
    // Heavy rear battery pack block (power-hungry armor)
    cel(c, R, rrect(neck[0] - 24, neck[1] + 22, 48, 78, 6), P.SHOP_STEEL, P.INK_BLACK, {
      off: 6,
      rim: false,
      lw: 0.95,
    });
    fillPath(c, rrect(neck[0] - 10, neck[1] + 36, 20, 6, 2), R.stunned ? P.SINK_DEAD : P.GRUNT_AMBER, 0.85);
  }
  c.restore();

  // Layered, angled tactical shoulder pauldrons
  for (let s = 0; s < 2; s++) {
    if (isProf && s === 0) continue;
    const sp = rig.sh[s];
    const dir = s === 0 ? -1 : 1;
    const pw = R.variant === 1 ? 44 : 40;
    const pauldron = poly([
      [sp[0] - dir * pw * 0.35, sp[1] - 20],
      [sp[0] + dir * pw * 0.52, sp[1] - 12],
      [sp[0] + dir * pw * 0.58, sp[1] + 12],
      [sp[0] + dir * pw * 0.15, sp[1] + 22],
      [sp[0] - dir * pw * 0.48, sp[1] + 14],
    ]);
    cel(c, R, pauldron, P.GRUNT_ARMOR, P.GRUNT_ARMOR_SHADOW, {
      off: 5,
      hi: P.SHOP_STEEL_LIGHT,
      hiA: 0.42,
      lw: 1.0,
    });
    // Beveled upper shoulder ridge
    strokePath(c, (ctx) => {
      ctx.moveTo(sp[0] - dir * pw * 0.25, sp[1] - 12);
      ctx.lineTo(sp[0] + dir * pw * 0.42, sp[1] - 4);
    }, P.SHOP_STEEL_LIGHT, 1.8, 0.65);
  }
}

// ───────────────────────── helmeted & unhelmeted head ─────────────────────────
function drawHelmetHead(c, R, hx, hy, headScale = 1.0) {
  const isFront = R.view === 'front';
  const isBack = R.view === 'back';
  const isProf = R.view === 'profile';

  const rw = (isProf ? 30 : isFront ? 30 : 29) * headScale;
  const rh = 34 * headScale;

  // Sculpted armored soldier helmet silhouette (sloped brow crest, cheek guards, jaw bevel)
  const helmPoly = poly([
    [hx - rw * 0.68, hy - rh * 1.04],
    [hx + rw * 0.68, hy - rh * 1.04],
    [hx + rw * 0.98, hy - rh * 0.42],
    [hx + rw * 1.02, hy + rh * 0.22],
    [hx + rw * 0.78, hy + rh * 0.82],
    [hx + rw * 0.35, hy + rh],
    [hx - rw * 0.35, hy + rh],
    [hx - rw * 0.78, hy + rh * 0.82],
    [hx - rw * 1.02, hy + rh * 0.22],
    [hx - rw * 0.98, hy - rh * 0.42],
  ]);

  cel(c, R, helmPoly, P.GRUNT_ARMOR, P.GRUNT_ARMOR_SHADOW, {
    off: 8 * headScale,
    hi: P.SHOP_STEEL_LIGHT,
    hiA: 0.44,
    g: [hx, hy, rh * 1.2],
    lw: 1.05,
  });

  // Ear comms pod on side of helmet
  if (!isBack) {
    const ex = isProf ? hx - rw * 0.25 : hx - rw * 0.92;
    cel(c, R, rrect(ex - 5 * headScale, hy - 6 * headScale, 10 * headScale, 18 * headScale, 3 * headScale), P.SHOP_STEEL, P.INK_BLACK, {
      off: 2 * headScale,
      rim: false,
      lw: 0.8,
    });
  }

  // Variant 2 squad-lead helmet ear antenna
  if (R.variant === 2) {
    const ax = isProf ? hx - rw * 0.3 : hx - rw * 0.95;
    strokePath(
      c,
      (ctx) => {
        ctx.moveTo(ax, hy - rh * 0.1);
        ctx.lineTo(ax, hy - rh * 1.38);
      },
      P.SHOP_STEEL_LIGHT,
      2.6 * headScale,
      0.95,
    );
    fillPath(c, circ(ax, hy - rh * 1.38, 2.6 * headScale), R.stunned ? P.SINK_DEAD : P.GRUNT_AMBER, 0.9);
  }

  if (isBack) {
    strokePath(
      c,
      (ctx) => {
        ctx.moveTo(hx - rw * 0.55, hy + rh * 0.45);
        ctx.lineTo(hx + rw * 0.55, hy + rh * 0.45);
      },
      P.SHOP_STEEL,
      2.0 * headScale,
      0.6,
    );
    return;
  }

  // Wrap-around recessed dark visor band (INK_BLACK) with paired amber dots (GRUNT_AMBER, NEVER a ring)
  const vx = hx + (isFront ? 0 : isProf ? rw * 0.28 : rw * 0.16);
  const vw = (isProf ? 36 : isFront ? 54 : 48) * headScale;
  const vh = 14 * headScale;
  const vy = hy - 8 * headScale;

  const visorBand = poly([
    [vx - vw * 0.5, vy],
    [vx + vw * 0.5, vy],
    [vx + vw * 0.44, vy + vh],
    [vx - vw * 0.44, vy + vh],
  ]);
  cel(c, R, visorBand, P.INK_BLACK, P.RAIN_BG, {
    off: 3 * headScale,
    rim: false,
    lw: 0.95,
  });
  strokePath(c, (ctx) => {
    ctx.moveTo(vx - vw * 0.5, vy);
    ctx.lineTo(vx + vw * 0.5, vy);
  }, P.SHOP_STEEL_LIGHT, 1.8 * headScale, 0.75);

  const dotCol = R.stunned ? P.SINK_DEAD : P.GRUNT_AMBER;
  const dotAlpha = R.stunned ? 0.75 : 0.98;
  const dSep = isProf ? 7 * headScale : 9.5 * headScale;
  const dy = vy + vh * 0.5;
  const dxL = isProf ? vx - 2 * headScale : vx - dSep;
  const dxR = isProf ? vx + 7 * headScale : vx + dSep;

  if (!R.stunned) {
    if (!isProf) drawGlow(c, dxL, dy, 12 * headScale, P.GRUNT_AMBER, 0.55);
    drawGlow(c, dxR, dy, 12 * headScale, P.GRUNT_AMBER, 0.55);
  }
  if (!isProf) fillPath(c, circ(dxL, dy, 3.3 * headScale), dotCol, dotAlpha);
  fillPath(c, circ(dxR, dy, 3.3 * headScale), dotCol, dotAlpha);

  // Lower respirator grille
  cel(c, R, rrect(vx - vw * 0.28, hy + 12 * headScale, vw * 0.56, 13 * headScale, 3), P.SHOP_STEEL, P.INK_BLACK, {
    off: 3,
    rim: false,
    lw: 0.85,
  });
}

function drawYoungCutFace(c, R, hx, hy, headScale = 1.0) {
  const isFront = R.view === 'front';
  const isBack = R.view === 'back';
  const isProf = R.view === 'profile';

  const rw = (isProf ? 22 : 24) * headScale;
  const rh = 28 * headScale;
  const skinBase = R.variant % 2 === 0 ? P.SKIN_VAL : P.SKIN_SER;
  const skinShad = R.variant % 2 === 0 ? P.SKIN_VAL_SHADOW : P.SKIN_SER_SHADOW;

  if (isBack) {
    cel(c, R, ell(hx, hy - 2 * headScale, rw * 1.05, rh * 1.05), P.HAIR_BLACK, P.INK_BLACK, {
      off: 7 * headScale,
      lw: 1.0,
    });
    return;
  }

  // Young Cut-born face (early 20s)
  const facePoly = poly([
    [hx - rw * 0.86, hy - rh * 0.85],
    [hx + rw * 0.86, hy - rh * 0.85],
    [hx + rw * 0.84, hy + rh * 0.35],
    [hx + rw * 0.4, hy + rh * 0.86],
    [hx, hy + rh * 1.02],
    [hx - rw * 0.4, hy + rh * 0.86],
    [hx - rw * 0.84, hy + rh * 0.35],
  ]);
  cel(c, R, facePoly, skinBase, skinShad, { off: 6 * headScale, lw: 0.95 });

  // Close-cropped dark Cut hair
  cel(
    c,
    R,
    poly([
      [hx - rw * 0.98, hy - rh * 0.3],
      [hx - rw * 0.86, hy - rh * 1.08],
      [hx, hy - rh * 1.18],
      [hx + rw * 0.86, hy - rh * 1.08],
      [hx + rw * 0.98, hy - rh * 0.3],
      [hx + rw * 0.6, hy - rh * 0.56],
      [hx, hy - rh * 0.42],
      [hx - rw * 0.55, hy - rh * 0.58],
    ]),
    P.HAIR_BLACK,
    P.INK_BLACK,
    { off: 5 * headScale, hi: P.SHOP_STEEL, hiA: 0.25, lw: 0.95 },
  );

  // Eyes in awe looking slightly up (EP10 S21 watching billboards)
  const offX = isFront ? 0 : isProf ? 8 * headScale : 5 * headScale;
  const ey = hy - rh * 0.08;
  const drawEye = (ex) => {
    fillPath(c, ell(ex, ey, 4.6 * headScale, 4.0 * headScale), P.PURE_WHITE, 0.96);
    fillPath(c, circ(ex, ey - 0.6 * headScale, 2.4 * headScale), P.INK_BLACK, 0.98);
    fillPath(c, circ(ex - 0.8 * headScale, ey - 1.2 * headScale, 0.9 * headScale), P.PURE_WHITE, 0.95);
    strokePath(
      c,
      (ctx) => {
        ctx.moveTo(ex - 4.8 * headScale, ey - 5.5 * headScale);
        ctx.lineTo(ex + 4.8 * headScale, ey - 6.2 * headScale);
      },
      P.INK_BLACK,
      1.8 * headScale,
    );
  };
  if (isProf) {
    drawEye(hx + rw * 0.45);
  } else {
    drawEye(hx - 8.5 * headScale + offX * 0.45);
    drawEye(hx + 8.5 * headScale + offX * 0.65);
  }

  // Slightly parted mouth in awe
  fillPath(c, ell(hx + offX * 0.55, hy + rh * 0.55, 3.8 * headScale, 2.2 * headScale), P.INK_BLACK, 0.9);
}

// ───────────────────────── baton, shield & electricity ─────────────────────────
function drawCarriedBaton(c, R, ha, active) {
  const bx = ha[0];
  const by = ha[1];
  const ang = R.pose === 'charge_baton' ? -0.45 : 0.25;
  c.save();
  c.translate(bx, by);
  c.rotate(ang);
  cel(c, R, rrect(-4.5, -56, 9, 64, 3), P.GRUNT_ARMOR, P.INK_BLACK, {
    off: 3,
    hi: P.SHOP_STEEL,
    rim: false,
    lw: 0.85,
  });
  fillPath(c, rrect(-5.5, -62, 11, 10, 2), P.SHOP_STEEL_LIGHT, 0.95);

  if (active) {
    drawGlow(c, 0, -64, 24, P.BATON_ARC, 0.72);
    const rng = mulberry32(hashSeed(R.seed, Math.floor(R.t * 24)));
    strokePath(
      c,
      (ctx) => {
        ctx.moveTo(-5, -60);
        ctx.lineTo((rng() - 0.5) * 14, -74);
        ctx.lineTo(5, -60);
      },
      P.BATON_ARC,
      2.2,
      0.95,
    );
  }
  c.restore();
}

function drawRiotShield(c, R, haL) {
  const sx = R.view === 'front' ? haL[0] + 18 : haL[0] + 24;
  const sy = haL[1] - 12;
  const sw = R.view === 'profile' ? 24 : 72;
  const sh = 176;
  cel(c, R, rrect(sx - sw * 0.5, sy - sh * 0.5, sw, sh, 9), P.GRUNT_ARMOR, P.INK_BLACK, {
    off: 9,
    hi: P.SHOP_STEEL_LIGHT,
    hiA: 0.45,
    lw: 1.15,
  });
  strokePath(c, rrect(sx - sw * 0.44, sy - sh * 0.45, sw * 0.88, sh * 0.9, 6), P.SHOP_STEEL, 1.5, 0.65);
  // Armored viewport slit & crimson stripe
  fillPath(c, rrect(sx - sw * 0.34, sy - sh * 0.34, sw * 0.68, 18, 3), P.RAIN_LIGHT, 0.85);
  strokePath(c, rrect(sx - sw * 0.34, sy - sh * 0.34, sw * 0.68, 18, 3), P.SHOP_STEEL_LIGHT, 1.4, 0.85);
  fillPath(c, rrect(sx - sw * 0.4, sy - sh * 0.14, sw * 0.8, 10, 2), P.WARDEN_CRIMSON, 0.92);
}

function drawShortCircuitArcs(c, R, rig) {
  const rng = mulberry32(hashSeed(R.seed, Math.floor(R.t * 18)));
  for (let i = 0; i < 6; i++) {
    const pt = i % 2 === 0 ? rig.ha[i % 2] : rig.sh[i % 2];
    const ox = pt[0] + (rng() - 0.5) * 14;
    const oy = pt[1] + (rng() - 0.5) * 14;
    drawGlow(c, ox, oy, 22, P.ROOT_CYAN, 0.55);
    strokePath(
      c,
      (ctx) => {
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + (rng() - 0.5) * 28, oy + (rng() - 0.5) * 28);
        ctx.lineTo(ox + (rng() - 0.5) * 24, oy + (rng() - 0.5) * 24);
      },
      P.BATON_ARC,
      2.0,
      0.9,
    );
  }
}

// ───────────────────────── macro views (boots_water, wrist_short_circuit, young_neck_scar) ─────────────────────────
function drawMacroBootsWater(c, R) {
  // EP01 S22: heavy black combat boot slamming into alley puddle with water splash crown
  const gy = -84;
  // Illuminated puddle sheen & ripples
  fillPath(c, ell(0, gy + 14, 98, 28), P.RAIN_LIGHT, 0.45);
  drawSoftShadow(c, 0, gy + 10, 72, 20, 0.75, P.INK_BLACK);
  for (let i = 0; i < 3; i++) {
    const rx = 56 + i * 24;
    const ry = 14 + i * 6;
    strokePath(c, ell(0, gy + 12, rx, ry), i === 0 ? P.BATON_ARC : P.RAIN_FROZEN, 2.4 - i * 0.4, 0.82 - i * 0.18);
  }

  // Heavy shin greave & knee plate
  cel(c, R, rrect(-42, -450, 84, 240, 14), P.GRUNT_ARMOR, P.GRUNT_ARMOR_SHADOW, {
    off: 14,
    hi: P.SHOP_STEEL_LIGHT,
    hiA: 0.48,
    lw: 1.25,
  });
  cel(c, R, rrect(-46, -245, 92, 46, 8), P.SHOP_STEEL, P.INK_BLACK, {
    off: 8,
    hi: P.SHOP_STEEL_LIGHT,
    rim: false,
    lw: 1.1,
  });
  const bootPoly = poly([
    [-46, -216],
    [40, -216],
    [84, gy - 12],
    [78, gy + 12],
    [-52, gy + 12],
    [-52, gy - 32],
  ]);
  cel(c, R, bootPoly, P.GRUNT_ARMOR, P.INK_BLACK, {
    off: 12,
    hi: P.SHOP_STEEL_LIGHT,
    hiA: 0.52,
    lw: 1.25,
  });
  // Steel toe cap & tread rim
  cel(c, R, rrect(36, gy - 28, 44, 24, 6), P.SHOP_STEEL, P.GRUNT_ARMOR_SHADOW, {
    off: 4,
    rim: false,
    lw: 0.9,
  });
  strokePath(
    c,
    (ctx) => {
      ctx.moveTo(-50, gy - 8);
      ctx.lineTo(78, gy - 8);
    },
    P.BATON_ARC,
    2.6,
    0.55,
  );

  // Water splash crown & droplets
  const rng = mulberry32(hashSeed(R.seed, 'boot_splash'));
  for (let i = 0; i < 12; i++) {
    const ang = -Math.PI + (i / 11) * Math.PI;
    const sx = Math.cos(ang) * (58 + rng() * 24);
    const sy = gy + 12 + Math.sin(ang) * 14;
    const tx = sx + Math.cos(ang) * (20 + rng() * 24);
    const ty = sy - 38 - rng() * 44;
    strokePath(
      c,
      (ctx) => {
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx, ty + 14, tx, ty);
      },
      i % 3 === 0 ? P.BATON_ARC : P.RAIN_FROZEN,
      2.4,
      0.82,
    );
    fillPath(c, circ(tx, ty - 6, 2.5), P.RAIN_FROZEN, 0.85);
  }
}

function drawMacroShortCircuit(c, R) {
  // EP08 S05: matte-black forearm/wrist armor shorting out in cyan/white undervolt arc
  const cy = -238;
  cel(c, R, rrect(-48, cy - 170, 96, 340, 18), P.GRUNT_ARMOR, P.INK_BLACK, {
    off: 14,
    hi: P.SHOP_STEEL,
    lw: 1.25,
  });
  cel(c, R, rrect(-52, cy - 30, 104, 60, 8), P.SHOP_STEEL, P.INK_BLACK, {
    off: 8,
    rim: false,
    lw: 1.1,
  });
  drawGlow(c, 0, cy, 96, P.ROOT_CYAN, 0.82);
  const rng = mulberry32(hashSeed(R.seed, Math.floor(R.t * 20)));
  for (let i = 0; i < 8; i++) {
    const x0 = (rng() - 0.5) * 40;
    const y0 = cy + (rng() - 0.5) * 30;
    strokePath(
      c,
      (ctx) => {
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 + (rng() - 0.5) * 90, y0 + (rng() - 0.5) * 90);
        ctx.lineTo(x0 + (rng() - 0.5) * 110, y0 + (rng() - 0.5) * 110);
      },
      i % 2 === 0 ? P.BATON_ARC : P.ROOT_CYAN,
      2.6,
      0.95,
    );
  }
}

function drawMacroYoungScar(c, R) {
  // EP10 S21: close-up of unhelmeted young trooper's jaw & healed circular port scar above black collar
  const skinBase = R.variant % 2 === 0 ? P.SKIN_VAL : P.SKIN_SER;
  const skinShad = R.variant % 2 === 0 ? P.SKIN_VAL_SHADOW : P.SKIN_SER_SHADOW;

  cel(
    c,
    R,
    poly([
      [-76, -450],
      [76, -450],
      [92, -110],
      [96, 0],
      [-96, 0],
      [-88, -110],
    ]),
    skinBase,
    skinShad,
    { off: 16, lw: 1.2 },
  );
  cel(
    c,
    R,
    poly([
      [-86, -470],
      [88, -470],
      [76, -365],
      [0, -318],
      [-76, -365],
    ]),
    skinBase,
    skinShad,
    { off: 12, rim: false, lw: 1.15 },
  );
  // Healed circular port scar
  cel(c, R, ell(8, -242, 24, 21), P.SCAR_PALE, skinShad, { off: 5, rim: false, lw: 1.1 });
  strokePath(c, ell(8, -242, 14, 12), P.SCAR_METAL, 2.0, 0.72);
  // Matte-black armor collar below
  cel(c, R, rrect(-104, -135, 208, 138, 18), P.GRUNT_ARMOR, P.INK_BLACK, {
    off: 14,
    hi: P.SHOP_STEEL,
    lw: 1.2,
  });
}

function drawCUView(c, R) {
  const cx = 0;
  const headY = -255;
  const shY = -142;

  drawGlow(c, cx, headY, 130, R.stunned ? P.ROOT_CYAN : P.GRUNT_AMBER, 0.16);
  cel(
    c,
    R,
    poly([
      [cx - 104, 2],
      [cx - 100, shY + 14],
      [cx - 58, shY - 22],
      [cx + 58, shY - 22],
      [cx + 100, shY + 14],
      [cx + 104, 2],
    ]),
    P.GRUNT_ARMOR,
    P.GRUNT_ARMOR_SHADOW,
    { off: 14, hi: P.SHOP_STEEL, lw: 1.2 },
  );

  cel(
    c,
    R,
    rrect(cx - 26, headY + 42, 52, 76, 12),
    R.unhelmeted ? P.SKIN_VAL : P.GRUNT_ARMOR_SHADOW,
    R.unhelmeted ? P.SKIN_VAL_SHADOW : P.INK_BLACK,
    { off: 8, lw: 1.05 },
  );
  const cuView = R.d?.cuView || '3/4';
  if (R.unhelmeted && cuView === 'back') {
    cel(c, R, ell(cx + 12, shY - 40, 9, 8), P.SCAR_PALE, P.SKIN_VAL_SHADOW, { off: 3, rim: false, lw: 0.85 });
  }

  const cuR = { ...R, view: cuView };
  if (R.unhelmeted) drawYoungCutFace(c, cuR, cx, headY, 2.3);
  else drawHelmetHead(c, cuR, cx, headY, 2.3);
}

// ───────────────────────── full body orchestration ─────────────────────────
function drawBody(c, R) {
  if (R.view === 'cu') {
    drawCUView(c, R);
    return;
  }
  if (R.view === 'boots_water' || R.view === 'boots_low') {
    drawMacroBootsWater(c, R);
    return;
  }
  if (R.view === 'macro') {
    if (R.state === 'unhelmeted_cut') drawMacroYoungScar(c, R);
    else if (R.stunned) drawMacroShortCircuit(c, R);
    else drawMacroBootsWater(c, R);
    return;
  }
  if (R.view === 'top') {
    const cy = -238;
    drawSoftShadow(c, 0, cy + 8, 66, 36, 0.55, P.INK_BLACK);
    cel(c, R, ell(0, cy, 62, 34), P.GRUNT_ARMOR, P.INK_BLACK, { off: 9, hi: P.SHOP_STEEL, lw: 1.1 });
    cel(c, R, ell(0, cy + 4, 28, 30), P.GRUNT_ARMOR, P.INK_BLACK, { off: 7, hi: P.SHOP_STEEL, lw: 1.1 });
    return;
  }

  const rig = projectPose(R);

  drawSoftShadow(c, 0, 2, 56, 13, 0.62, P.INK_BLACK);

  c.save();
  if (Math.abs(rig.tilt) > 1e-4) {
    c.translate(rig.pelvis[0], rig.pelvis[1]);
    c.rotate(rig.tilt);
    c.translate(-rig.pelvis[0], -rig.pelvis[1]);
  }

  const isProf = R.view === 'profile';

  // Far arm + gloved hand
  if (!isProf || R.hasShield || R.pose === 'jolted') {
    drawLimb(c, R, rig.sh[0], rig.el[0], 16, 12.5, true);
    drawLimb(c, R, rig.el[0], rig.ha[0], 14, 10.5, true);
    drawGlovedHand(c, R, rig.ha[0], rig.el[0], false);
  }

  // Far & near legs (thick thighs & calves tapering to ankle)
  drawLimb(c, R, rig.hip[0], rig.kn[0], 21.5, 15.5, false);
  drawLimb(c, R, rig.kn[0], rig.ft[0], 16.5, 12.0, false);
  drawBoot(c, R, rig.ft[0]);

  drawLimb(c, R, rig.hip[1], rig.kn[1], 22.0, 16.0, false);
  drawLimb(c, R, rig.kn[1], rig.ft[1], 17.0, 12.5, false);
  drawBoot(c, R, rig.ft[1]);

  drawTorso(c, R, rig);

  if (R.unhelmeted) {
    drawYoungCutFace(c, R, rig.head[0], rig.head[1], 1.0);
  } else {
    drawHelmetHead(c, R, rig.head[0], rig.head[1], 1.0);
  }

  if (R.hasShield) {
    drawRiotShield(c, R, rig.ha[0]);
  }

  // Near arm + gloved hand & carried baton/helmet
  drawLimb(c, R, rig.sh[1], rig.el[1], 16.5, 13.0, true);
  drawLimb(c, R, rig.el[1], rig.ha[1], 14.5, 11.0, true);
  drawGlovedHand(c, R, rig.ha[1], rig.el[1], true);

  if (rig.holdingHelmet) {
    // Helmet tucked at hip
    cel(c, R, ell(rig.ha[0][0] - 4, rig.ha[0][1] + 6, 22, 24, 0.2), P.GRUNT_ARMOR, P.INK_BLACK, {
      off: 6,
      hi: P.SHOP_STEEL,
      lw: 0.95,
    });
    fillPath(c, rrect(rig.ha[0][0] - 14, rig.ha[0][1] + 2, 24, 7, 2), P.INK_BLACK, 0.95);
  } else if (R.pose !== 'fleeing' && R.pose !== 'retreat_ramp') {
    drawCarriedBaton(c, R, rig.ha[1], rig.batonActive);
  }

  if (R.stunned) {
    drawShortCircuitArcs(c, R, rig);
  }

  drawRainOnSurface(c, { x: -56, y: -430, w: 112, h: 420 }, { t: R.t, seed: R.seed, count: 16, wetness: 0.8 });

  c.restore();
}

export function getAnchors(opts = {}) {
  const R = resolveGrunt(opts);
  const rig = projectPose(R);
  const xform = ([lx, ly]) => [R.x + lx * R.scale * R.facing, R.y + ly * R.scale];
  return {
    visor: xform([rig.head[0] + (R.view === 'front' ? 0 : 8), rig.head[1] - 2]),
    mouth: xform([rig.head[0] + (R.view === 'front' ? 0 : 6), rig.head[1] + 16]),
    scar: xform([rig.neck[0] + 5, rig.neck[1] - 11]),
    leftPalm: xform(rig.ha[0]),
    rightPalm: xform(rig.ha[1]),
    weaponMuzzle: xform([rig.ha[1][0], rig.ha[1][1] - 64]),
    boots: xform([0, 0]),
  };
}

export function draw(ctx, opts = {}) {
  const R = resolveGrunt(opts);
  if (R.scale <= 0) return;

  ctx.save();
  ctx.translate(R.x, R.y);
  ctx.scale(R.scale * R.facing, R.scale);

  if (R.dof > 0.01) {
    const [bw, bh] = META.baseSize;
    withDofBlur(ctx, bw, bh, R.dof, (bctx) => {
      bctx.translate(bw * 0.5, bh);
      drawBody(bctx, R);
    });
  } else {
    drawBody(ctx, R);
  }

  ctx.restore();
}
