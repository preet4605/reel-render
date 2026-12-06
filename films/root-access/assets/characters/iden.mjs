/**
 * IDEN (आइडन), 27 — Warden Enforcer antagonist rig for ROOT ACCESS – Arc 1 (P1 + P2).
 * 1.07x Val's height (~1.88 m): tall, imposing, elegant human knight-officer of the white towers.
 * - Human anatomy under sleek dark gunmetal undersuit with segmented white ceramic plates,
 *   visible dark gaps, thin glowing red seam lines, Warden crimson insignia, and swaying
 *   asymmetric white half-cape.
 * - Sleek angular helmet with dorsal crest/fin, narrow horizontal red visor slit, and jaw guard.
 * - Unmasked head matching Val's cel & eye standard: V-jaw, sharp lash line, cold pale-grey
 *   irises with catchlights, swept tapered platinum-white hair clumps, and healed neck port scar.
 * - Rendering style matching Val: dark outer contour (silhouettePass) + thin one-sided fading
 *   rim light (rimSliver + drawFadingRim), shaped cel shadows, NO neon outline everywhere.
 *
 * Conforms strictly to CONTRACT.md, LOOK.md, and palette.mjs (zero raw hex, deterministic PRNG).
 */

import { PALETTE } from '../palette.mjs';
import {
  resolveOpts,
  withCleanCtx,
  cel as coreCel,
  rimSliver,
  fillMinusShift,
  capsule,
  drawGlow,
  drawSoftShadow,
  withDofBlur,
  drawRainOnSurface,
  mulberry32,
  hashSeed,
  hexToRgba,
  mixHex,
  shadeHex,
  applyFogColor,
  clamp,
  clamp01,
  lerp,
  drawSilhouettePass,
} from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'iden',
  name: 'Iden (आइडन) — Warden Officer',
  category: 'characters',
  priority: 'P1',
  anchor: [0.5, 1.0],
  baseSize: [215, 480],
  views: ['front', '3/4', 'profile', 'back', 'cu', 'macro'],
  states: ['armored', 'visor_lifted', 'visor_cracked', 'unmasked_undersuit'],
  poses: [
    'stand_symmetrical',
    'palm_gravity_two',
    'palm_gravity_one',
    'walk_dry_circle',
    'kneel_scan',
    'fire_lance',
    'hold_tablet',
  ],
  expressions: ['visored_ring', 'cold', 'amused', 'angry', 'damaged', 'lete_rahiye', 'shaken'],
  defaultView: 'front',
  defaultState: 'armored',
  defaultPose: 'stand_symmetrical',
  defaultExpression: 'visored_ring',
  episodes: ['EP02', 'EP03', 'EP04', 'EP05', 'EP06', 'EP07', 'EP08', 'EP09', 'EP10'],
  extraViews: ['top', 'macro_visor', 'macro_palm', 'macro_seam', 'macro_scar', 'macro_boots'],
  p2States: ['unhelmeted_wet'],
  laterPoses: [
    'kneel_floor_pin',
    'visor_lift_action',
    'window_gaze_back',
    'descend_shaft',
    'thrown_back',
    'kneel_broken_rain',
    'walk_out_rain',
  ],
};

function resolveDrawScale(opts = {}) {
  if (opts.scale != null) return opts.scale;
  const w = opts.width ?? 1080;
  const h = opts.height ?? 1920;
  return Math.min((w * 0.85) / META.baseSize[0], (h * 0.76) / META.baseSize[1]);
}

const ALL_VIEWS = [...META.views, ...META.extraViews];
const ALL_STATES = [...META.states, ...META.p2States];
const ALL_POSES = [...META.poses, ...META.laterPoses];
const ALL_EXPRESSIONS = [...META.expressions, 'calm_clinical', 'conviction'];

// ───────────────────────── Cel, Path & Silhouette Helpers ─────────────────────────
function cel(c, R, add, base, shadow, o = {}) {
  // Default rim: false on interior plates so there is no neon outline everywhere;
  // outer rim is applied selectively via rimSliver / drawFadingRim.
  coreCel(c, R, add, base, shadow, { rim: false, off: 7, ...o });
}

function strokePath(c, add, col, w, alpha = 1) {
  withCleanCtx(c, (cc) => {
    cc.beginPath();
    add(cc);
    cc.strokeStyle = alpha < 1 ? hexToRgba(col, alpha) : col;
    cc.lineWidth = w;
    cc.lineCap = 'round';
    cc.lineJoin = 'round';
    cc.stroke();
  });
}

function fillPath(c, add, col, alpha = 1, op = null) {
  withCleanCtx(c, (cc) => {
    cc.beginPath();
    add(cc);
    if (op) cc.globalCompositeOperation = op;
    cc.fillStyle = alpha < 1 ? hexToRgba(col, alpha) : col;
    cc.fill();
  });
}

function limbPath(a, b, ra, rb, bend = 0, swell = 0) {
  return (c) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l;
    const mx = (a[0] + b[0]) / 2 + nx * bend;
    const my = (a[1] + b[1]) / 2 + ny * bend;
    const rm = (ra + rb) / 2 + swell;
    c.moveTo(a[0] + nx * ra, a[1] + ny * ra);
    c.quadraticCurveTo(mx + nx * rm, my + ny * rm, b[0] + nx * rb, b[1] + ny * rb);
    const ang = Math.atan2(dy, dx);
    c.arc(b[0], b[1], rb, ang + Math.PI / 2, ang - Math.PI / 2, true);
    c.quadraticCurveTo(mx - nx * rm, my - ny * rm, a[0] - nx * ra, a[1] - ny * ra);
    c.arc(a[0], a[1], ra, ang - Math.PI / 2, ang + Math.PI / 2, true);
    c.closePath();
  };
}

function bentLimbPath(a, m, b, ra, rm, rb) {
  const N = (p, q) => {
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l, Math.atan2(dy, dx)];
  };
  const [n1x, n1y, a1] = N(a, m);
  const [n2x, n2y, a2] = N(m, b);
  const nx = (n1x + n2x) / 2;
  const ny = (n1y + n2y) / 2;
  const nl = Math.hypot(nx, ny) || 1;
  const mx = nx / nl;
  const my = ny / nl;
  return (c) => {
    c.moveTo(a[0] + n1x * ra, a[1] + n1y * ra);
    c.quadraticCurveTo(m[0] + mx * rm, m[1] + my * rm, b[0] + n2x * rb, b[1] + n2y * rb);
    c.arc(b[0], b[1], rb, a2 + Math.PI / 2, a2 - Math.PI / 2, true);
    c.quadraticCurveTo(m[0] - mx * rm, m[1] - my * rm, a[0] - n1x * ra, a[1] - n1y * ra);
    c.arc(a[0], a[1], ra, a1 - Math.PI / 2, a1 + Math.PI / 2, true);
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

function rrect(x, y, w, h, r = 4) {
  return (c) => c.roundRect(x, y, w, h, r);
}

function ell(x, y, rx, ry, rot = 0) {
  return (c) => c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}

function circ(x, y, r) {
  return (c) => c.arc(x, y, r, 0, Math.PI * 2);
}

function sway(R, k, amp = 1, speed = 1.6) {
  return Math.sin(R.t * speed + k * 1.9 + R.seed * 0.37) * amp;
}

function keySideSign(R) {
  const kd = R?.light?.keyDir || [-0.65, -0.75];
  const facing = R?.facing === -1 ? -1 : 1;
  return kd[0] * facing <= 0 ? -1 : 1;
}

function drawFadingRim(c, R, pts, width, colorHex, alpha0 = 0.8, alpha1 = 0) {
  if (pts.length < 2) return;
  const p0 = pts[0];
  const p1 = pts[pts.length - 1];
  withCleanCtx(c, (cc) => {
    const g = cc.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
    g.addColorStop(0, hexToRgba(colorHex, alpha0));
    g.addColorStop(0.65, hexToRgba(colorHex, alpha0 * 0.42));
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

function silhouettePass(c, R, scale, bounds, bodyFn) {
  const ow = clamp(2.0 * scale, 1.4, 5.0);
  drawSilhouettePass(c, bounds, ow, P.INK_BLACK, bodyFn, false);
}

// ───────────────────────── State & Option Resolution ─────────────────────────
function resolveIden(opts = {}) {
  const o = resolveOpts(opts, META);
  o.view = ALL_VIEWS.includes(opts.view) ? opts.view : META.defaultView;
  o.state = ALL_STATES.includes(opts.state) ? opts.state : META.defaultState;
  o.pose = ALL_POSES.includes(opts.pose) ? opts.pose : META.defaultPose;
  o.expression = ALL_EXPRESSIONS.includes(opts.expression) ? opts.expression : META.defaultExpression;

  let expr = o.expression;
  if (expr === 'calm_clinical') expr = 'cold';
  if (expr === 'conviction') expr = 'lete_rahiye';

  let st = o.state;
  if (st === 'armored' && (expr === 'cold' || expr === 'amused' || expr === 'angry' || expr === 'lete_rahiye' || expr === 'shaken')) {
    st = 'visor_lifted';
  } else if (st === 'armored' && expr === 'damaged') {
    st = 'visor_cracked';
  }

  const d = opts.data || {};
  const f = o.facing;
  const kl = Math.hypot(o.light.keyDir[0], o.light.keyDir[1]) || 1;
  let rimSide = o.light.rimSide;
  if (f === -1) {
    rimSide = rimSide === 'left' ? 'right' : rimSide === 'right' ? 'left' : rimSide;
  }

  const isArmored = st !== 'unmasked_undersuit';
  const hasHelmet = st === 'armored' || st === 'visor_lifted' || st === 'visor_cracked';
  const visorLifted = st === 'visor_lifted';
  const visorCracked = st === 'visor_cracked';
  const isDamaged = expr === 'damaged' || visorCracked || st === 'unhelmeted_wet';
  const isWet =
    st === 'visor_cracked' ||
    st === 'unhelmeted_wet' ||
    o.pose === 'kneel_broken_rain' ||
    o.pose === 'walk_out_rain';
  const dryCircleActive =
    d.dryCircle ??
    (!visorCracked && st !== 'unhelmeted_wet' && o.pose !== 'kneel_broken_rain' && o.pose !== 'walk_out_rain');

  return {
    ...o,
    state: st,
    expression: expr,
    isArmored,
    hasHelmet,
    visorLifted,
    visorCracked,
    isDamaged,
    isWet,
    dryCircleActive,
    kx: (o.light.keyDir[0] / kl) * f,
    ky: o.light.keyDir[1] / kl,
    rimSide,
    d,
    lw: 2.2,
    lwK: 1,
  };
}

// ───────────────────────── Human Knight-Officer Rig (1.88 m) ─────────────────────────
// Long legs (pelvis -244), broad athletic shoulders, tapered waist, contrapposto stance,
// hands clasped behind back by default.
const BASE_RIG = {
  head: [2, -424],
  neck: [1, -382],
  pelvis: [2, -244],
  sh: [[-36, -364], [36, -360]],
  el: [[-45, -292], [45, -290]],
  ha: [[-18, -242], [18, -242]],
  hip: [[-24, -239], [25, -246]],
  kn: [[-16, -124], [16, -126]],
  ft: [[-22, -2], [18, 0]],
  tilt: 0.025,
  handsBehind: true,
  kneel: false,
  palmGlow: [false, false],
  lanceActive: false,
  holdingTablet: false,
  holdingHelmet: false,
};

const POSES = {
  stand_symmetrical: {},
  palm_gravity_two: {
    el: [[-66, -326], [66, -324]],
    ha: [[-74, -368], [74, -366]],
    handsBehind: false,
    palmGlow: [true, true],
  },
  palm_gravity_one: {
    el: [[-54, -292], [72, -332]],
    ha: [[-18, -242], [88, -356]],
    handsBehind: false,
    palmGlow: [false, true],
  },
  walk_dry_circle: {
    head: [6, -422],
    neck: [4, -380],
    sh: [[-38, -362], [40, -362]],
    el: [[-32, -290], [56, -288]],
    ha: [[-12, -224], [66, -230]],
    kn: [[-14, -124], [34, -128]],
    ft: [[-36, -4], [42, 0]],
    tilt: 0.04,
    handsBehind: false,
  },
  kneel_scan: {
    head: [12, -328],
    neck: [8, -286],
    pelvis: [-4, -158],
    sh: [[-36, -268], [38, -264]],
    el: [[-48, -202], [68, -214]],
    ha: [[-34, -142], [84, -166]],
    hip: [[-20, -156], [14, -154]],
    kn: [[-42, -22], [46, -106]],
    ft: [[-76, -4], [44, 0]],
    tilt: 0.14,
    handsBehind: false,
    kneel: true,
    palmGlow: [false, true],
  },
  kneel_floor_pin: {
    head: [10, -320],
    neck: [6, -278],
    pelvis: [-4, -152],
    sh: [[-36, -260], [38, -258]],
    el: [[-60, -218], [70, -216]],
    ha: [[-72, -164], [86, -162]],
    hip: [[-20, -152], [14, -150]],
    kn: [[-44, -20], [44, -104]],
    ft: [[-78, -4], [44, 0]],
    tilt: 0.18,
    handsBehind: false,
    kneel: true,
    palmGlow: [true, true],
  },
  fire_lance: {
    head: [6, -422],
    sh: [[-40, -362], [38, -360]],
    el: [[-54, -292], [66, -342]],
    ha: [[-18, -242], [78, -342]],
    kn: [[-24, -124], [26, -124]],
    ft: [[-28, 0], [30, 0]],
    tilt: 0.045,
    handsBehind: false,
    palmGlow: [false, true],
    lanceActive: true,
  },
  hold_tablet: {
    el: [[-52, -292], [56, -294]],
    ha: [[-18, -292], [24, -294]],
    handsBehind: false,
    holdingTablet: true,
  },
  visor_lift_action: {
    el: [[-54, -292], [64, -372]],
    ha: [[-18, -242], [32, -428]],
    handsBehind: false,
  },
  window_gaze_back: {
    el: [[-54, -292], [54, -290]],
    ha: [[-16, -242], [16, -242]],
    handsBehind: true,
  },
  descend_shaft: {
    head: [0, -428],
    el: [[-58, -296], [58, -296]],
    ha: [[-64, -234], [64, -234]],
    kn: [[-22, -128], [22, -128]],
    ft: [[-24, -8], [24, -8]],
    handsBehind: false,
  },
  thrown_back: {
    head: [-22, -396],
    neck: [-14, -356],
    sh: [[-50, -338], [38, -334]],
    el: [[-72, -304], [62, -290]],
    ha: [[-80, -260], [78, -248]],
    kn: [[-18, -122], [32, -130]],
    ft: [[-30, -4], [42, -12]],
    tilt: -0.2,
    handsBehind: false,
  },
  kneel_broken_rain: {
    head: [14, -306],
    neck: [6, -266],
    pelvis: [-4, -144],
    sh: [[-38, -250], [42, -248]],
    el: [[-48, -188], [48, -188]],
    ha: [[-28, -132], [28, -132]],
    hip: [[-20, -144], [14, -142]],
    kn: [[-42, -20], [42, -98]],
    ft: [[-72, -4], [44, 0]],
    tilt: 0.22,
    handsBehind: false,
    kneel: true,
  },
  walk_out_rain: {
    head: [4, -422],
    el: [[-42, -292], [52, -290]],
    ha: [[-32, -224], [48, -226]],
    kn: [[-16, -124], [28, -126]],
    ft: [[-30, -2], [34, 0]],
    tilt: 0.03,
    handsBehind: false,
    holdingHelmet: true,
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
    handsBehind: raw.handsBehind ?? BASE_RIG.handsBehind,
    kneel: raw.kneel ?? false,
    palmGlow: raw.palmGlow || BASE_RIG.palmGlow,
    lanceActive: raw.lanceActive ?? false,
    holdingTablet: raw.holdingTablet ?? false,
    holdingHelmet: raw.holdingHelmet ?? (R.state === 'unhelmeted_wet'),
  };

  const breath = Math.sin(R.t * 1.8) * 1.0;
  const xScale = R.view === 'front' || R.view === 'back' ? 1.0 : R.view === '3/4' ? 0.78 : 0.34;
  const zPush = R.view === 'front' || R.view === 'back' ? 0 : R.view === '3/4' ? 10 : 20;

  const mapPt = (pt, sideIdx = -1) => {
    let x = pt[0] * xScale;
    const y = pt[1];
    if (sideIdx === 0 && R.view === 'profile') x -= 4;
    if (sideIdx === 1 && R.view === 'profile') x += 6;
    if (R.pose === 'fire_lance' && sideIdx === 1) {
      x = Math.max(x, pt[0] * 0.9);
    }
    if ((R.pose === 'palm_gravity_two' || R.pose === 'palm_gravity_one') && sideIdx >= 0) {
      x = pt[0] * lerp(xScale, 0.92, 0.45);
    }
    if (R.view === 'profile' && sideIdx >= 0 && Math.abs(pt[0]) < 34) {
      x += sideIdx === 1 ? 4 : -4;
    }
    if (R.view === '3/4' && sideIdx >= 0) {
      x += sideIdx === 0 ? -zPush * 0.25 : zPush * 0.15;
    }
    if (R.view === 'profile' && p.handsBehind && sideIdx >= 0) {
      // Forearms sweep behind the back in profile
      if (pt === p.el[sideIdx]) x -= 18;
      if (pt === p.ha[sideIdx]) x -= 28;
    }
    return [x, y];
  };

  const headShift = R.view === 'profile' ? 6 : R.view === '3/4' ? 3 : 0;
  return {
    head: [p.head[0] * xScale + headShift, p.head[1] + breath * 0.4],
    neck: [p.neck[0] * xScale + headShift * 0.4, p.neck[1] + breath * 0.4],
    pelvis: [p.pelvis[0] * xScale, p.pelvis[1]],
    sh: [
      [mapPt(p.sh[0], 0)[0], p.sh[0][1] + breath],
      [mapPt(p.sh[1], 1)[0], p.sh[1][1] + breath],
    ],
    el: [mapPt(p.el[0], 0), mapPt(p.el[1], 1)],
    ha: [mapPt(p.ha[0], 0), mapPt(p.ha[1], 1)],
    hip: [mapPt(p.hip[0], 0), mapPt(p.hip[1], 1)],
    kn: [mapPt(p.kn[0], 0), mapPt(p.kn[1], 1)],
    ft: [mapPt(p.ft[0], 0), mapPt(p.ft[1], 1)],
    tilt: p.tilt * (R.view === 'profile' ? 1.1 : 0.85),
    handsBehind: p.handsBehind,
    kneel: p.kneel,
    palmGlow: p.palmGlow,
    lanceActive: p.lanceActive,
    holdingTablet: p.holdingTablet,
    holdingHelmet: p.holdingHelmet,
  };
}

// ───────────────────────── Atmospheric Effects (Respects noEffects) ─────────────────────────
function drawDryCircle(c, R, yGround = 0, radiusX = 94, radiusY = 20) {
  if (!R.dryCircleActive) return;
  drawSoftShadow(c, 0, yGround + 2, radiusX * 0.65, radiusY * 0.72, 0.46, P.INK_BLACK);
  withCleanCtx(c, (cc) => {
    const g = cc.createRadialGradient(0, yGround, radiusX * 0.1, 0, yGround, radiusX);
    g.addColorStop(0, hexToRgba(P.RAIN_BG, 0.2));
    g.addColorStop(0.75, hexToRgba(P.RAIN_MID, 0.14));
    g.addColorStop(1, hexToRgba(P.ROOT_CYAN_PALE, 0.14));
    cc.fillStyle = g;
    cc.beginPath();
    cc.ellipse(0, yGround, radiusX, radiusY, 0, 0, Math.PI * 2);
    cc.fill();

    cc.strokeStyle = hexToRgba(P.RAIN_FROZEN, 0.45);
    cc.lineWidth = 1.6;
    cc.beginPath();
    cc.ellipse(0, yGround, radiusX, radiusY, 0, 0, Math.PI * 2);
    cc.stroke();

    const rng = mulberry32(hashSeed(R.seed, 'dry_beads'));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + rng() * 0.25 + R.t * 0.22;
      const bx = Math.cos(a) * radiusX * (0.95 + rng() * 0.08);
      const by = yGround + Math.sin(a) * radiusY * (0.95 + rng() * 0.08);
      cc.fillStyle = hexToRgba(P.RAIN_FROZEN, 0.55);
      cc.beginPath();
      cc.ellipse(bx, by, 2.2, 1.0, 0, 0, Math.PI * 2);
      cc.fill();
    }
  });
}

function drawDeflectedRain(c, R, radiusX = 94) {
  if (!R.dryCircleActive) return;
  const rng = mulberry32(hashSeed(R.seed, 'deflect_rain'));
  withCleanCtx(c, (cc) => {
    for (let i = 0; i < 18; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const xBase = side * (radiusX * (0.72 + rng() * 0.42));
      const phase = (R.t * (1.2 + rng() * 0.7) + rng()) % 1;
      const y0 = -450 + phase * 450;
      const len = 18 + rng() * 20;
      const bend = side * (4 + rng() * 5);
      cc.strokeStyle = hexToRgba(P.RAIN_STREAK, 0.2 + rng() * 0.22);
      cc.lineWidth = 1.0 + rng() * 0.7;
      cc.beginPath();
      cc.moveTo(xBase, y0);
      cc.lineTo(xBase + bend, y0 + len);
      cc.stroke();
    }
  });
}

// ───────────────────────── Half-Cape / Shoulder Tabard ─────────────────────────
function drawHalfCape(c, R, rig, layer = 'back') {
  if (!R.isArmored) return;
  const view = R.view;
  const shL = rig.sh[0];
  const shR = rig.sh[1];
  const pel = rig.pelvis;
  const hemY = Math.min(-34, rig.ft[0][1] - 44);
  const sw = (k, amp = 5) => sway(R, k, amp, 1.7);

  if (layer === 'back') {
    if (view === 'back') {
      // Sweeping asymmetric Warden half-cape from left shoulder, leaving right back & waist visible
      const capeOuter = (q) => {
        q.moveTo(shL[0] - 8, shL[1] - 6);
        q.quadraticCurveTo(rig.neck[0] - 10, rig.neck[1] + 8, rig.neck[0] + 6, rig.neck[1] + 18);
        q.quadraticCurveTo(pel[0] + 10, pel[1] - 32, pel[0] + 14 + sw(1, 6), hemY + 4);
        q.quadraticCurveTo(pel[0] - 4 + sw(2, 5), hemY + 12, pel[0] - 24 + sw(3, 5), hemY - 6);
        q.lineTo(pel[0] - 36 + sw(4, 4), hemY - 22);
        q.quadraticCurveTo(shL[0] - 16, pel[1] - 60, shL[0] - 8, shL[1] - 6);
        q.closePath();
      };
      cel(c, R, capeOuter, P.SYSTEM_WHITE, P.SYSTEM_SILVER, {
        off: 12,
        hi: P.PURE_WHITE,
        hiA: 0.65,
        g: [pel[0], -220, 180],
        lw: 0.95,
      });
      withCleanCtx(c, (q) => {
        q.beginPath();
        capeOuter(q);
        q.clip();
        // Vertical drape fold shadows
        fillPath(
          q,
          poly([
            [shL[0] + 10, shL[1] + 24],
            [pel[0] + 10 + sw(2, 4), hemY + 16],
            [pel[0] - 12 + sw(3, 4), hemY + 10],
          ]),
          P.SYSTEM_SILVER,
          0.55
        );
        fillPath(
          q,
          poly([
            [pel[0] - 16, shL[1] + 50],
            [pel[0] - 20 + sw(3, 4), hemY + 6],
            [pel[0] - 32 + sw(4, 4), hemY - 10],
          ]),
          P.LAB_SHADOW,
          0.28
        );
        strokePath(
          q,
          (cc) => {
            cc.moveTo(pel[0] - 38 + sw(4, 4), hemY - 26);
            cc.quadraticCurveTo(pel[0] - 4 + sw(2, 5), hemY - 6, pel[0] + 18 + sw(1, 6), hemY - 10);
          },
          P.WARDEN_CRIMSON,
          4.0,
          0.95
        );
      });
      return;
    }

    // Front / 3/4 / Profile: cape hangs behind left shoulder & torso
    const xPin = shL[0] - (view === 'profile' ? 6 : 8);
    const yPin = shL[1] - 4;
    const xTail = pel[0] - (view === 'profile' ? 38 : 54) + sw(1, 6);
    const xMid = pel[0] - (view === 'profile' ? 10 : 14) + sw(2, 4);
    const capeBack = (q) => {
      q.moveTo(xPin, yPin);
      q.quadraticCurveTo(xPin - 14, pel[1] - 30, xTail, hemY);
      q.quadraticCurveTo(lerp(xTail, xMid, 0.5), hemY + 10, xMid, hemY - 10);
      q.quadraticCurveTo(pel[0] - 6, pel[1] - 20, shL[0] + 8, shL[1] + 14);
      q.closePath();
    };
    // Dark crimson-gunmetal inner lining visible behind legs
    cel(c, R, capeBack, mixHex(P.WARDEN_CRIMSON, P.IDEN_UNDERSUIT, 0.42), P.IDEN_UNDERSUIT_SHADOW, {
      off: 8,
      lw: 0.9,
    });
    // Outer white ceramic-weave fold on the outer edge
    const capeFold = (q) => {
      q.moveTo(xPin, yPin);
      q.quadraticCurveTo(xPin - 14, pel[1] - 30, xTail, hemY);
      q.lineTo(xTail + 14, hemY - 8);
      q.quadraticCurveTo(xPin - 2, pel[1] - 34, xPin + 4, yPin + 6);
      q.closePath();
    };
    cel(c, R, capeFold, P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 6, hi: P.PURE_WHITE, lw: 0.85 });
    const kSide = keySideSign(R);
    if (kSide < 0 || R.rimSide === 'left' || R.rimSide === 'both') {
      drawFadingRim(
        c,
        R,
        [
          [xPin - 2, yPin + 4],
          [xPin - 13, pel[1] - 30],
          [xTail + 1, hemY - 4],
        ],
        2.2,
        kSide < 0 ? R.light.key || P.HEAT_AMBER : R.light.rim || P.ROOT_CYAN_PALE,
        0.72,
        0.05
      );
    }
  } else if (layer === 'front' && view !== 'back') {
    // Shoulder mantle clasp draping over left pauldron
    const x0 = shL[0] - 8;
    const y0 = shL[1] - 6;
    const mantle = (q) => {
      q.moveTo(rig.neck[0] - 12, rig.neck[1] + 10);
      q.quadraticCurveTo(lerp(rig.neck[0], shL[0], 0.55), shL[1] - 8, x0, y0);
      q.quadraticCurveTo(x0 - 6, y0 + 26, x0 + 14, y0 + 36);
      q.quadraticCurveTo(rig.neck[0] - 18, shL[1] + 22, rig.neck[0] - 12, rig.neck[1] + 10);
      q.closePath();
    };
    cel(c, R, mantle, P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 5, hi: P.PURE_WHITE, lw: 0.85 });
    // Crimson Warden shoulder clasp
    cel(c, R, rrect(x0 + 2, y0 + 2, 10, 10, 2), P.WARDEN_CRIMSON, P.INK_BLACK, { off: 2, lw: 0.7 });
  }
}

// ───────────────────────── Human Legs, Cuisses, Greaves & Boots ─────────────────────────
function sculptedLegPath(hip, kn, ank, rScale, isProf, outS = 0) {
  return (c) => {
    const d0x = kn[0] - hip[0], d0y = kn[1] - hip[1], l0 = Math.hypot(d0x, d0y) || 1;
    const d1x = ank[0] - kn[0], d1y = ank[1] - kn[1], l1 = Math.hypot(d1x, d1y) || 1;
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

    const k = rScale * (isProf ? 0.96 : 1);
    const rHip = 23.0 * k;
    const rThigh = 22.5 * k;
    const rKnee = 12.0 * k;
    const rCalf = 15.5 * k;
    const rAnk = 8.5 * k;

    const tMx = lerp(hip[0], kn[0], 0.38);
    const tMy = lerp(hip[1], kn[1], 0.38);
    const cMx = lerp(kn[0], ank[0], 0.34);
    const cMy = lerp(kn[1], ank[1], 0.34);

    c.moveTo(hip[0] + n0x * rHip, hip[1] + n0y * rHip);
    c.quadraticCurveTo(tMx + n0x * (rThigh + (outS > 0 ? 3.5 * k : 0)), tMy + n0y * rThigh, kn[0] + nmx * rKnee, kn[1] + nmy * rKnee);
    c.quadraticCurveTo(cMx + n1x * (rCalf + (outS > 0 ? 2.2 * k : 0)), cMy + n1y * rCalf, ank[0] + n1x * rAnk, ank[1] + n1y * rAnk);
    c.arc(ank[0], ank[1], rAnk, a1 + Math.PI / 2, a1 - Math.PI / 2, true);
    c.quadraticCurveTo(cMx - n1x * (rCalf + (outS < 0 ? 2.2 * k : -0.6 * k)), cMy - n1y * rCalf, kn[0] - nmx * rKnee, kn[1] - nmy * rKnee);
    c.quadraticCurveTo(tMx - n0x * (rThigh + (outS < 0 ? 3.5 * k : -0.8 * k)), tMy - n0y * rThigh, hip[0] - n0x * rHip, hip[1] - n0y * rHip);
    c.arc(hip[0], hip[1], rHip, a0 - Math.PI / 2, a0 + Math.PI / 2, true);
    c.closePath();
  };
}

function sculptedPlatePath(a, b, ra, rm, rb, midT = 0.4, outS = 0, outBoost = 2.6) {
  return (c) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l, ny = dx / l;
    const ang = Math.atan2(dy, dx);
    const mx = lerp(a[0], b[0], midT);
    const my = lerp(a[1], b[1], midT);
    const rL = rm + (outS > 0 ? outBoost : 0);
    const rR = rm + (outS < 0 ? outBoost : 0);
    c.moveTo(a[0] + nx * ra, a[1] + ny * ra);
    c.quadraticCurveTo(mx + nx * rL, my + ny * rL, b[0] + nx * rb, b[1] + ny * rb);
    c.arc(b[0], b[1], rb, ang + Math.PI / 2, ang - Math.PI / 2, true);
    c.quadraticCurveTo(mx - nx * rR, my - ny * rR, a[0] - nx * ra, a[1] - ny * ra);
    c.arc(a[0], a[1], ra, ang - Math.PI / 2, ang + Math.PI / 2, true);
    c.closePath();
  };
}

function drawBentLeg(c, R, hip, kn, ft, near) {
  const isProf = R.view === 'profile';
  const isBack = R.view === 'back';
  const ank = [ft[0] + (kn[0] - ft[0]) * 0.14, ft[1] - 28];
  const rScale = near ? 1.0 : 0.96;
  const outS = isProf ? -0.6 : isBack ? 0 : near ? -1 : 1;

  // 1. Strong athletic feminine leg in dark gunmetal undersuit (curved thigh -> knee -> calf -> ankle)
  cel(
    c,
    R,
    sculptedLegPath(hip, kn, ank, rScale, isProf, outS),
    P.IDEN_UNDERSUIT,
    P.IDEN_UNDERSUIT_SHADOW,
    { off: 5.5, hi: P.SHOP_STEEL, hiA: 0.35, lw: 0.95 }
  );

  if (R.isArmored) {
    // 2. Sculpted white ceramic thigh cuisse following feminine thigh curve
    const thTop = [lerp(hip[0], kn[0], 0.14), lerp(hip[1], kn[1], 0.14)];
    const thBot = [lerp(hip[0], kn[0], 0.80), lerp(hip[1], kn[1], 0.80)];
    const sideShift = isProf || isBack ? 0 : near ? 2.0 : -2.0;
    cel(
      c,
      R,
      sculptedPlatePath(
        [thTop[0] + sideShift, thTop[1]],
        [thBot[0] + sideShift, thBot[1]],
        20.0 * rScale,
        19.5 * rScale,
        12.2 * rScale,
        0.38,
        outS,
        3.0 * rScale
      ),
      P.SYSTEM_WHITE,
      P.SYSTEM_SILVER,
      { off: 5.5, hi: P.PURE_WHITE, lw: 0.85 }
    );
    // Thin glowing red seam along outer thigh
    strokePath(
      c,
      (q) => {
        q.moveTo(thTop[0] + sideShift + (near ? 6 : -6), thTop[1] + 6);
        q.lineTo(thBot[0] + sideShift + (near ? 4 : -4), thBot[1] - 4);
      },
      R.visorCracked ? P.HEAT_EMBER : P.WARDEN_RED,
      1.3,
      0.85
    );

    // 3. Angular knee cop over dark undersuit joint
    cel(c, R, rrect(kn[0] - 11 * rScale, kn[1] - 9, 22 * rScale, 18, 4.5), P.SYSTEM_WHITE, P.SYSTEM_SILVER, {
      off: 4,
      hi: P.PURE_WHITE,
      lw: 0.85,
    });
    strokePath(
      c,
      (q) => {
        q.moveTo(kn[0] - 5 * rScale, kn[1]);
        q.lineTo(kn[0] + 5 * rScale, kn[1]);
      },
      P.LAB_SHADOW,
      1.2,
      0.7
    );

    // 4. Tapered white ceramic shin greave with sculpted calf curve
    const shTop = [lerp(kn[0], ank[0], 0.12), lerp(kn[1], ank[1], 0.12)];
    const shBot = [lerp(kn[0], ank[0], 0.92), lerp(kn[1], ank[1], 0.92)];
    cel(
      c,
      R,
      sculptedPlatePath(shTop, shBot, 11.8 * rScale, 15.0 * rScale, 8.4 * rScale, 0.32, outS, 2.2 * rScale),
      P.SYSTEM_WHITE,
      P.SYSTEM_SILVER,
      { off: 5, hi: P.PURE_WHITE, lw: 0.85 }
    );
  } else {
    // Undersuit subtle orange seam line & knee fold
    strokePath(
      c,
      (q) => {
        q.moveTo(hip[0] + (near ? 4 : -4), hip[1] + 10);
        q.lineTo(kn[0] + (near ? 3 : -3), kn[1] - 8);
        q.lineTo(ank[0] + (near ? 2 : -2), ank[1] - 4);
      },
      P.HEAT_ORANGE,
      1.3,
      0.72
    );
  }

  // 5. Tailored officer combat boot (sharp, sleek, NOT blocky)
  const toeDir = isProf ? 1 : isBack ? 0 : near ? 0.55 : -0.4;
  const bx = ank[0];
  const top = ank[1] - 4;
  const bootPoly = (q) => {
    q.moveTo(bx - 10 * rScale, top);
    q.lineTo(bx + 10 * rScale, top);
    q.quadraticCurveTo(bx + 11 * rScale, ft[1] - 12, bx + (12 + toeDir * 14) * rScale, ft[1] - 9);
    q.quadraticCurveTo(bx + (14 + toeDir * 15) * rScale, ft[1] - 4, bx + (12 + toeDir * 14) * rScale, ft[1] - 1);
    q.lineTo(bx + (-11 + Math.min(0, toeDir) * 8) * rScale, ft[1] - 1);
    q.quadraticCurveTo(bx - 12 * rScale, ft[1] - 12, bx - 10 * rScale, top);
    q.closePath();
  };
  cel(c, R, bootPoly, P.IDEN_UNDERSUIT, P.INK_BLACK, { off: 4, hi: P.SHOP_STEEL, hiA: 0.4, lw: 0.95 });
  if (R.isArmored) {
    // White ceramic toe/instep armor plate
    const capPoly = (q) => {
      q.moveTo(bx - 7 * rScale, top + 2);
      q.lineTo(bx + 7 * rScale, top + 2);
      q.lineTo(bx + (8 + toeDir * 10) * rScale, ft[1] - 6);
      q.lineTo(bx + (-7 + Math.min(0, toeDir) * 6) * rScale, ft[1] - 6);
      q.closePath();
    };
    cel(c, R, capPoly, P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 3, hi: P.PURE_WHITE, lw: 0.75 });
  }
}

// ───────────────────────── Human Arms, Pauldrons, Vambraces & Gauntlets ─────────────────────────
function drawBentArmAndGauntlet(c, R, rig, sideIdx) {
  const sh = rig.sh[sideIdx];
  const el = rig.el[sideIdx];
  const ha = rig.ha[sideIdx];
  const palmGlow = rig.palmGlow[sideIdx];
  const lanceActive = sideIdx === 1 && rig.lanceActive;
  const s = sideIdx === 0 ? -1 : 1;

  // If hands are clasped behind back in front/3/4, draw upper arm + forearm tucking behind waist
  // 1. Upper arm in dark gunmetal undersuit (solid, proportional athletic feminine taper)
  cel(c, R, limbPath(sh, el, 11.5, 9.0, 0, 1.2), P.IDEN_UNDERSUIT, P.IDEN_UNDERSUIT_SHADOW, {
    off: 4.5,
    hi: P.SHOP_STEEL,
    hiA: 0.35,
    lw: 0.9,
  });

  // 2. Forearm (vambrace if armored, undersuit sleeve if unmasked)
  const foreCol = R.isArmored ? P.SYSTEM_WHITE : P.IDEN_UNDERSUIT;
  const foreSh = R.isArmored ? P.SYSTEM_SILVER : P.IDEN_UNDERSUIT_SHADOW;
  const vamStart = [lerp(el[0], ha[0], 0.14), lerp(el[1], ha[1], 0.14)];
  const vamEnd = [lerp(el[0], ha[0], 0.92), lerp(el[1], ha[1], 0.92)];

  if (R.isArmored) {
    // Dark elbow joint + angular ceramic elbow cop
    cel(c, R, circ(el[0], el[1], 8.6), P.IDEN_UNDERSUIT, P.INK_BLACK, { off: 3, lw: 0.8 });
    cel(c, R, rrect(el[0] - 6.8, el[1] - 6.8, 13.6, 13.6, 3.5), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 3, hi: P.PURE_WHITE, lw: 0.75 });
  }

  cel(c, R, limbPath(vamStart, vamEnd, 10.5, 7.0, 0, 1.2), foreCol, foreSh, {
    off: 4.5,
    hi: R.isArmored ? P.PURE_WHITE : P.SHOP_STEEL,
    hiA: R.isArmored ? 0.8 : 0.35,
    lw: 0.9,
  });

  if (R.isArmored) {
    // Thin red seam line on forearm vambrace
    strokePath(
      c,
      (q) => {
        q.moveTo(lerp(vamStart[0], vamEnd[0], 0.15), lerp(vamStart[1], vamEnd[1], 0.15));
        q.lineTo(lerp(vamStart[0], vamEnd[0], 0.82), lerp(vamStart[1], vamEnd[1], 0.82));
      },
      R.visorCracked ? P.HEAT_EMBER : P.WARDEN_RED,
      1.3,
      0.85
    );
  } else {
    strokePath(
      c,
      (q) => {
        q.moveTo(sh[0], sh[1] + 6);
        q.lineTo(el[0], el[1]);
        q.lineTo(ha[0], ha[1] - 6);
      },
      P.HEAT_ORANGE,
      1.2,
      0.7
    );
  }

  // 3. Sleek sculpted shoulder cap (curved pauldron hugging deltoid)
  if (R.isArmored && !(rig.handsBehind && R.view === 'back' && false)) {
    const pPoly = (q) => {
      q.moveTo(sh[0] - s * 10, sh[1] - 10);
      q.quadraticCurveTo(sh[0] + s * 6, sh[1] - 13, sh[0] + s * 14, sh[1] - 4);
      q.quadraticCurveTo(sh[0] + s * 17, sh[1] + 6, sh[0] + s * 12, sh[1] + 14);
      q.lineTo(sh[0] + s * 2, sh[1] + 15);
      q.quadraticCurveTo(sh[0] - s * 9, sh[1] + 8, sh[0] - s * 10, sh[1] - 10);
      q.closePath();
    };
    cel(c, R, pPoly, P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 5, hi: P.PURE_WHITE, lw: 0.85 });
    strokePath(
      c,
      (q) => {
        q.moveTo(sh[0] - s * 4, sh[1] + 3);
        q.lineTo(sh[0] + s * 10, sh[1] + 3);
      },
      P.WARDEN_CRIMSON,
      2.2,
      0.92
    );
  }

  // 4. Gauntlet / Gloved Hand
  const hideHandsBehind = rig.handsBehind && (R.view === 'front' || R.view === '3/4');
  if (!hideHandsBehind) {
    const dx = ha[0] - el[0];
    const dy = ha[1] - el[1];
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const px = ha[0] + ux * 7;
    const py = ha[1] + uy * 7;

    cel(c, R, ell(px, py, 7.6, 9.5, Math.atan2(uy, ux) - Math.PI / 2), P.IDEN_UNDERSUIT, P.INK_BLACK, {
      off: 3,
      hi: P.SHOP_STEEL,
      hiA: 0.4,
      lw: 0.85,
    });
    if (R.isArmored) {
      cel(c, R, rrect(px - 5.2, py - 5.0, 10.4, 6.2, 2.5), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 2, lw: 0.7 });
    }
    if (palmGlow && !R.d.noEffects) {
      const gCol = lanceActive ? P.HEAT_ORANGE : P.WARDEN_RED;
      drawGlow(c, px, py, 20, gCol, 0.72);
      fillPath(c, circ(px, py, 4.2), P.HEAT_WHITE_HOT, 0.96);
    }
    if (lanceActive) {
      const lx0 = px + ux * 8;
      const ly0 = py + uy * 8;
      const lx1 = px + ux * 84;
      const ly1 = py + uy * 84;
      drawGlow(c, lerp(lx0, lx1, 0.45), lerp(ly0, ly1, 0.45), 34, P.HEAT_ORANGE, 0.48);
      strokePath(c, (q) => { q.moveTo(lx0, ly0); q.lineTo(lx1, ly1); }, P.HEAT_ORANGE, 4.5, 0.95);
      strokePath(c, (q) => { q.moveTo(lx0, ly0); q.lineTo(lx1, ly1); }, P.HEAT_WHITE_HOT, 1.8, 0.98);
    }
  }
}

// ───────────────────────── Torso, Cuirass, Belt & Tassets ─────────────────────────
function drawTorso(c, R, rig) {
  const shL = rig.sh[0];
  const shR = rig.sh[1];
  const pel = rig.pelvis;
  const cx = (shL[0] + shR[0]) * 0.5;
  const topY = Math.min(shL[1], shR[1]) - 6;
  const waistY = lerp(topY, pel[1], 0.62);
  const bustY = lerp(topY, waistY, 0.46);
  const wTop = Math.abs(shR[0] - shL[0]) * 0.44;
  const isProf = R.view === 'profile';
  const wWaist = isProf ? 11.0 : R.view === '3/4' ? 14.2 : 16.0;
  const wHip = isProf ? 20.0 : R.view === '3/4' ? 31.5 : 37.0;

  // 1. Athletic feminine torso in dark gunmetal undersuit (bust -> narrow waist -> flared hips)
  const torsoPoly = (q) => {
    if (isProf) {
      q.moveTo(cx - wTop, topY + 6);
      q.quadraticCurveTo(cx, topY - 4, cx + wTop, topY + 6);
      q.quadraticCurveTo(cx + 28, bustY - 4, cx + 24.5, bustY + 2);
      q.quadraticCurveTo(cx + 16, bustY + 12, cx + wWaist, waistY);
      q.quadraticCurveTo(pel[0] + wHip * 0.92, pel[1] - 14, pel[0] + wHip, pel[1] + 6);
      q.quadraticCurveTo(pel[0], pel[1] + 18, pel[0] - wHip, pel[1] + 6);
      q.quadraticCurveTo(cx - wWaist * 1.05, waistY, cx - wTop, topY + 6);
      q.closePath();
      return;
    }
    const bustApex = Math.max(wTop * 1.02, wWaist + 17.0);
    q.moveTo(cx - wTop, topY + 6);
    q.quadraticCurveTo(cx, topY - 4, cx + wTop, topY + 6);
    q.quadraticCurveTo(cx + bustApex + 2, bustY - 6, cx + bustApex, bustY + 2);
    q.quadraticCurveTo(cx + bustApex - 3, bustY + 13, cx + wWaist, waistY);
    q.quadraticCurveTo(lerp(cx + wWaist, pel[0] + wHip, 0.72), pel[1] - 16, pel[0] + wHip, pel[1] + 6);
    q.quadraticCurveTo(pel[0], pel[1] + 18, pel[0] - wHip, pel[1] + 6);
    q.quadraticCurveTo(lerp(cx - wWaist, pel[0] - wHip, 0.72), pel[1] - 16, cx - wWaist, waistY);
    q.quadraticCurveTo(cx - bustApex + 3, bustY + 13, cx - bustApex, bustY + 2);
    q.quadraticCurveTo(cx - bustApex - 2, bustY - 6, cx - wTop, topY + 6);
    q.closePath();
  };
  cel(c, R, torsoPoly, P.IDEN_UNDERSUIT, P.IDEN_UNDERSUIT_SHADOW, {
    off: 8,
    hi: P.SHOP_STEEL,
    hiA: 0.42,
    lw: 0.95,
  });

  if (!R.isArmored) {
    // Sleek undersuit seam lines + bust contour + high collar
    strokePath(
      c,
      (q) => {
        q.moveTo(cx - wWaist * 0.6, topY + 12);
        q.quadraticCurveTo(cx - wWaist * 0.72, bustY, cx - wWaist * 0.48, pel[1]);
        q.moveTo(cx + wWaist * 0.6, topY + 12);
        q.quadraticCurveTo(cx + wWaist * 0.72, bustY, cx + wWaist * 0.48, pel[1]);
      },
      P.HEAT_ORANGE,
      1.5,
      0.8
    );
    if (R.view === 'front' || R.view === '3/4') {
      const bxOff = R.view === '3/4' ? 3 : 0;
      const bw = R.view === '3/4' ? 14 : 17;
      strokePath(
        c,
        (q) => {
          q.moveTo(cx + bxOff - bw, bustY + 2);
          q.quadraticCurveTo(cx + bxOff - bw * 0.4, bustY + 10, cx + bxOff - 2, bustY + 6);
          q.moveTo(cx + bxOff + 2, bustY + 6);
          q.quadraticCurveTo(cx + bxOff + bw * 0.4, bustY + 10, cx + bxOff + bw, bustY + 2);
        },
        P.INK_BLACK,
        1.1,
        0.65
      );
    }
    cel(c, R, rrect(rig.neck[0] - 13, rig.neck[1] - 4, 26, 16, 4), P.IDEN_UNDERSUIT, P.IDEN_UNDERSUIT_SHADOW, {
      off: 4,
      hi: P.SHOP_STEEL,
      lw: 0.9,
    });
    strokePath(
      c,
      (q) => {
        q.moveTo(rig.neck[0] - 11, rig.neck[1] + 2);
        q.lineTo(rig.neck[0] + 11, rig.neck[1] + 2);
      },
      P.HEAT_ORANGE,
      1.4,
      0.85
    );
    return;
  }

  // 2. Segmented abdominal ribs & glowing red seam lines on dark undersuit
  for (let r = 0; r < 3; r++) {
    const ry = waistY - 18 + r * 11;
    strokePath(
      c,
      (q) => {
        q.moveTo(cx - wWaist * 0.72, ry);
        q.quadraticCurveTo(cx, ry + 3, cx + wWaist * 0.72, ry);
      },
      P.SHOP_STEEL,
      1.3,
      0.65
    );
  }
  strokePath(
    c,
    (q) => {
      q.moveTo(cx - wWaist * 0.75, waistY + 6);
      q.quadraticCurveTo(cx, waistY + 10, cx + wWaist * 0.75, waistY + 6);
    },
    R.visorCracked ? P.HEAT_EMBER : P.WARDEN_RED,
    1.5,
    0.88
  );

  // 3. Sculpted white ceramic thoracic cuirass with feminine bust plate & narrow waist taper
  const chestBotY = waistY - 8;
  const cuirassPoly = (q) => {
    if (isProf) {
      q.moveTo(cx - wTop + 2, topY + 6);
      q.lineTo(cx - 10, topY - 4);
      q.lineTo(cx + 12, topY - 4);
      q.lineTo(cx + wTop, topY + 6);
      q.quadraticCurveTo(cx + 29, bustY - 3, cx + 25.5, bustY + 2);
      q.quadraticCurveTo(cx + 16.5, bustY + 11, cx + wWaist * 0.96, chestBotY - 4);
      q.lineTo(cx, chestBotY + 10);
      q.lineTo(cx - wWaist * 0.96, chestBotY - 4);
      q.quadraticCurveTo(cx - wTop * 0.85, bustY, cx - wTop + 2, topY + 6);
      q.closePath();
      return;
    }
    const bustOutR = R.view === '3/4' ? 31.5 : Math.max(wTop * 1.06, wWaist + 18.5);
    const bustOutL = R.view === '3/4' ? 24.0 : Math.max(wTop * 1.06, wWaist + 18.5);
    const armCut = wTop * 0.84;
    q.moveTo(cx - armCut, topY + 7);
    q.lineTo(cx - 12, topY - 4);
    q.lineTo(cx + 12, topY - 4);
    q.lineTo(cx + armCut, topY + 7);
    q.quadraticCurveTo(cx + bustOutR + 2, bustY - 5, cx + bustOutR, bustY + 2);
    q.quadraticCurveTo(cx + bustOutR - 3, bustY + 12, cx + wWaist * 0.94, chestBotY - 4);
    q.lineTo(cx, chestBotY + 10);
    q.lineTo(cx - wWaist * 0.94, chestBotY - 4);
    q.quadraticCurveTo(cx - bustOutL + 3, bustY + 12, cx - bustOutL, bustY + 2);
    q.quadraticCurveTo(cx - bustOutL - 2, bustY - 5, cx - armCut, topY + 7);
    q.closePath();
  };
  cel(c, R, cuirassPoly, P.SYSTEM_WHITE, P.SYSTEM_SILVER, {
    off: 8,
    hi: P.PURE_WHITE,
    g: [cx, -320, 100],
    lw: 0.95,
  });

  if (R.view === 'back') {
    // Back spine plate + Warden dorsal vent slits
    cel(c, R, rrect(cx - 10, topY + 12, 20, 62, 4), P.IDEN_UNDERSUIT, P.INK_BLACK, { off: 3, lw: 0.8 });
    for (let k = 0; k < 4; k++) {
      strokePath(
        c,
        (q) => {
          q.moveTo(cx - 5, topY + 22 + k * 12);
          q.lineTo(cx + 5, topY + 22 + k * 12);
        },
        R.visorCracked ? P.HEAT_EMBER : P.WARDEN_RED,
        2.0,
        0.9
      );
    }
  } else {
    // Sculpted bust armor contour & under-bust cel shadow + Warden red insignia diamond
    const ix = isProf ? cx + 8 : R.view === '3/4' ? cx + 3 : cx;
    const iy = topY + 29;
    if (!isProf) {
      const bustSpan = R.view === '3/4' ? wTop * 0.84 : wTop * 0.92;
      fillPath(c, ell(ix - bustSpan * 0.48, bustY - 5, 8.5, 5.2, -0.15), P.PURE_WHITE, 0.72);
      fillPath(c, ell(ix + bustSpan * 0.48, bustY - 5, 8.5, 5.2, 0.15), P.PURE_WHITE, 0.72);
      fillPath(
        c,
        (q) => {
          q.moveTo(ix - bustSpan, bustY + 2);
          q.quadraticCurveTo(ix - bustSpan * 0.45, bustY + 15, ix - 2, bustY + 6);
          q.quadraticCurveTo(ix - bustSpan * 0.45, bustY + 10.2, ix - bustSpan, bustY + 2);
          q.moveTo(ix + 2, bustY + 6);
          q.quadraticCurveTo(ix + bustSpan * 0.45, bustY + 15, ix + bustSpan, bustY + 2);
          q.quadraticCurveTo(ix + bustSpan * 0.45, bustY + 10.2, ix + 2, bustY + 6);
          q.closePath();
        },
        P.SYSTEM_SILVER,
        0.92
      );
      strokePath(
        c,
        (q) => {
          q.moveTo(ix - bustSpan, bustY + 2);
          q.quadraticCurveTo(ix - bustSpan * 0.45, bustY + 13, ix - 2, bustY + 6);
          q.moveTo(ix + 2, bustY + 6);
          q.quadraticCurveTo(ix + bustSpan * 0.45, bustY + 13, ix + bustSpan, bustY + 2);
        },
        P.LAB_SHADOW,
        1.7,
        0.85
      );
    } else {
      strokePath(
        c,
        (q) => {
          q.moveTo(cx + 6, bustY + 2);
          q.quadraticCurveTo(cx + 22, bustY + 9, cx + 10, bustY + 13);
        },
        P.LAB_SHADOW,
        1.5,
        0.78
      );
    }
    // Warden crimson diamond crest + vertical accent
    const crest = poly([
      [ix, iy - 11],
      [ix + 8, iy],
      [ix, iy + 13],
      [ix - 8, iy],
    ]);
    cel(c, R, crest, P.WARDEN_CRIMSON, shadeHex(P.WARDEN_CRIMSON, 0.6), { off: 2.5, lw: 0.75 });
    fillPath(c, circ(ix, iy, 2.4), P.WARDEN_RED, 0.95);
  }

  // 4. Angular ceramic gorget / collar
  cel(
    c,
    R,
    poly([
      [rig.neck[0] - 18, rig.neck[1] + 10],
      [rig.neck[0] - 14, rig.neck[1] - 4],
      [rig.neck[0] + 14, rig.neck[1] - 4],
      [rig.neck[0] + 18, rig.neck[1] + 10],
      [rig.neck[0], rig.neck[1] + 18],
    ]),
    P.SYSTEM_WHITE,
    P.SYSTEM_SILVER,
    { off: 4, hi: P.PURE_WHITE, lw: 0.85 }
  );
  strokePath(
    c,
    (q) => {
      q.moveTo(rig.neck[0] - 12, rig.neck[1] + 4);
      q.lineTo(rig.neck[0] + 12, rig.neck[1] + 4);
    },
    P.WARDEN_CRIMSON,
    1.8,
    0.9
  );

  // 5. Officer belt + angular hip tassets (leaves inner thigh & crotch dark undersuit clearly visible)
  cel(
    c,
    R,
    rrect(pel[0] - wHip - 1, pel[1] - 18, (wHip + 1) * 2, 12, 3),
    P.IDEN_UNDERSUIT,
    P.INK_BLACK,
    { off: 3, hi: P.SHOP_STEEL, lw: 0.85 }
  );
  cel(c, R, rrect(pel[0] - 8, pel[1] - 19, 16, 14, 2), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 2.5, lw: 0.75 });
  fillPath(c, circ(pel[0], pel[1] - 12, 2.8), P.WARDEN_RED, 0.95);

  if (R.view !== 'profile') {
    for (const s of [-1, 1]) {
      const tx = pel[0] + s * (wHip - 1);
      const tasset = (q) => {
        q.moveTo(tx - s * 10, pel[1] - 10);
        q.lineTo(tx + s * 6, pel[1] - 7);
        q.quadraticCurveTo(tx + s * 14, pel[1] + 8, tx + s * 12, pel[1] + 32);
        q.lineTo(tx - s * 4, pel[1] + 24);
        q.quadraticCurveTo(tx - s * 6, pel[1] + 6, tx - s * 10, pel[1] - 10);
        q.closePath();
      };
      cel(c, R, tasset, P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 4, hi: P.PURE_WHITE, lw: 0.85 });
      strokePath(
        c,
        (q) => {
          q.moveTo(tx + s * 3, pel[1] - 3);
          q.quadraticCurveTo(tx + s * 8, pel[1] + 10, tx + s * 7, pel[1] + 25);
        },
        P.WARDEN_CRIMSON,
        1.8,
        0.9
      );
    }
  }
}

// ───────────────────────── Visor, Eyes, Mouth & Unmasked Head (Val Standard) ─────────────────────────
function drawSpiderwebCracks(c, cx, cy, r, seed) {
  const rng = mulberry32(hashSeed(seed, 'visor_cracks'));
  strokePath(
    c,
    (q) => {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + rng() * 0.4;
        const l1 = r * (0.45 + rng() * 0.3);
        const l2 = r * (0.95 + rng() * 0.35);
        q.moveTo(cx, cy);
        q.lineTo(cx + Math.cos(a) * l1, cy + Math.sin(a) * l1);
        q.lineTo(cx + Math.cos(a + 0.18) * l2, cy + Math.sin(a + 0.18) * l2);
      }
    },
    P.SYSTEM_WHITE,
    1.15,
    0.85
  );
}

const EXPR = {
  visored_ring: { open: 0.78, lidTilt: 0.15, mouth: 'flat', browIn: 0.2 },
  cold: { open: 0.8, lidTilt: 0.14, mouth: 'flat', browIn: 0.2, browLift: -0.2 },
  amused: { open: 0.76, lidTilt: 0.1, mouth: 'smirk', browLift: 1.5, asymBrow: true },
  angry: { open: 0.84, lidTilt: 0.62, mouth: 'snarl', browIn: 1.4, furrow: true },
  damaged: { open: 0.65, lidTilt: 0.35, mouth: 'tight', browIn: 0.9, lipBlood: true, cheekSlash: true },
  lete_rahiye: { open: 0.84, lidTilt: 0.05, mouth: 'determined', browLift: 0.4 },
  shaken: { open: 1.18, lidTilt: -0.35, mouth: 'awed', browLift: 3.5, pupil: 0.72, sweat: true },
};

const FACE = {
  front: { eyes: [[-10.5, -1, 0.98], [10.5, -1, 0.98]], nose: 0, mouth: 0, ear: [[-24, 3], [24, 3]] },
  '3/4': { eyes: [[-8.5, -1, 0.95], [11.5, -1, 0.82]], nose: 4.5, mouth: 3.5, ear: [[-23, 3]] },
  profile: { eyes: [[11, -1, 0.7]], nose: 23, mouth: 18, ear: [[-6, 3]] },
};

function facePath(view) {
  if (view === 'profile') {
    return (q) => {
      q.moveTo(-14, -28);
      q.quadraticCurveTo(14, -32, 22, -16);
      q.quadraticCurveTo(25, -8, 25, -4);
      q.quadraticCurveTo(27, 3, 30, 10);
      q.lineTo(25, 13);
      q.quadraticCurveTo(26, 17, 24, 19);
      q.quadraticCurveTo(23, 24, 21, 28);
      q.quadraticCurveTo(16, 32, 8, 30);
      q.quadraticCurveTo(-4, 25, -9, 17);
      q.quadraticCurveTo(-16, 6, -14, -28);
      q.closePath();
    };
  }
  if (view === '3/4') {
    return (q) => {
      q.moveTo(-20, -20);
      q.quadraticCurveTo(4, -28, 23, -18);
      q.quadraticCurveTo(27, -10, 26, -3);
      q.quadraticCurveTo(26, 5, 22, 11);
      q.quadraticCurveTo(17, 23, 8, 31);
      q.quadraticCurveTo(4, 33, 0, 31);
      q.quadraticCurveTo(-12, 24, -19, 11);
      q.quadraticCurveTo(-23, -2, -20, -20);
      q.closePath();
    };
  }
  // Sharp aristocratic V-jaw
  return (q) => {
    q.moveTo(-22, -20);
    q.quadraticCurveTo(0, -30, 22, -20);
    q.quadraticCurveTo(24, -4, 21, 8);
    q.quadraticCurveTo(15, 23, 4, 31);
    q.quadraticCurveTo(0, 33, -4, 31);
    q.quadraticCurveTo(-15, 23, -21, 8);
    q.quadraticCurveTo(-24, -4, -22, -20);
    q.closePath();
  };
}

function buildSweptHairPath(clumps, R, basePts) {
  return (q) => {
    q.moveTo(basePts[0][0], basePts[0][1]);
    for (let i = 0; i < clumps.length; i++) {
      const [bx, by, tx, ty, cx, cy, cx2, cy2] = clumps[i];
      const wob = sway(R, i, 0.55, 1.9);
      q.quadraticCurveTo(cx + wob * 0.4, cy, tx + wob, ty);
      q.quadraticCurveTo(cx2 + wob * 0.3, cy2, bx, by);
    }
    for (let i = 1; i < basePts.length; i++) q.lineTo(basePts[i][0], basePts[i][1]);
    q.closePath();
  };
}

function hairLayers(view, R) {
  const back = view === 'back';
  const prof = view === 'profile';
  if (back) {
    const backClumps = [
      [-23, -2, -38, 16, -27, 11, -31, 4],
      [-24, -16, -42, 0, -32, -1, -35, -10],
      [-16, -28, -38, -20, -28, -16, -29, -24],
      [-2, -34, -24, -36, -14, -29, -14, -35],
      [14, -31, 0, -40, 8, -34, 10, -36],
      [25, -18, 18, -34, 21, -28, 24, -24],
    ];
    const frontClumps = [
      [-18, -3, -30, 10, -22, 6, -25, 1],
      [-18, -17, -34, -10, -25, -8, -27, -15],
      [-8, -28, -22, -31, -15, -25, -16, -29],
      [10, -30, 2, -35, 6, -30, 7, -33],
      [22, -20, 14, -28, 18, -24, 20, -22],
    ];
    return {
      backFn: buildSweptHairPath(backClumps, R, [[-18, 14], [0, 20], [20, 14], [24, -4]]),
      frontFn: buildSweptHairPath(frontClumps, R, [[-14, 12], [0, 16], [18, 10], [22, -12]]),
    };
  }
  if (prof) {
    const backClumps = [
      [-17, -3, -38, 14, -24, 10, -28, 2],
      [-18, -17, -42, -2, -29, -1, -31, -11],
      [-8, -29, -36, -22, -23, -17, -23, -26],
      [8, -33, -20, -38, -9, -31, -6, -36],
      [20, -24, 2, -36, 10, -31, 15, -29],
    ];
    const frontClumps = [
      [-14, -5, -30, 7, -20, 4, -22, -2],
      [-14, -18, -33, -12, -22, -10, -24, -16],
      [-2, -29, -18, -32, -10, -26, -11, -30],
      [14, -27, 4, -33, 9, -28, 12, -29],
    ];
    return {
      backFn: buildSweptHairPath(backClumps, R, [[-14, 14], [-2, 12], [6, -6], [20, -18], [22, -28]]),
      frontFn: buildSweptHairPath(frontClumps, R, [[-12, 10], [-2, 10], [5, -6], [18, -16], [20, -26]]),
    };
  }
  const backClumps = [
    [-22, -2, -30, 18, -24, 10, -27, 4],
    [-23, -16, -33, 2, -27, -1, -30, -9],
    [-14, -28, -28, -20, -21, -17, -22, -24],
    [2, -34, -14, -36, -6, -30, -6, -34],
    [18, -28, 4, -36, 11, -32, 14, -33],
    [25, -14, 20, -28, 22, -23, 24, -20],
  ];
  const frontClumps = [
    [-19, -4, -25, 10, -21, 5, -23, -1],
    [-18, -17, -27, -10, -22, -9, -24, -15],
    [-6, -28, -16, -31, -11, -26, -12, -29],
    [10, -30, 2, -34, 6, -30, 7, -32],
    [22, -20, 17, -27, 19, -23, 21, -22],
  ];
  return {
    backFn: buildSweptHairPath(backClumps, R, [[-20, 10], [-14, 14], [20, 10], [26, -4]]),
    frontFn: buildSweptHairPath(frontClumps, R, [[-18, 4], [-12, 8], [16, 4], [24, -8]]),
  };
}

function hairFringePath(view, R) {
  const w = (s) => sway(R, 20 + s, 0.35, 1.9);
  if (view === 'profile') {
    return [[-6, -36], [22, -28], [24, -13 + w(1)], [18, -19], [16, -8 + w(2)], [10, -18], [4, -22], [-10, -24]];
  }
  if (view === '3/4') {
    return [
      [-23, -16], [-21, -2 + w(1)], [-15, -15], [-9, -10 + w(2)], [-2, -18],
      [4, -3 + w(3)],
      [9, -17], [17, -10 + w(4)], [22, -15], [25, -4 + w(5)], [25, -24], [10, -38], [-17, -35],
    ];
  }
  return [
    [-24, -14], [-22, -2 + w(1)], [-15, -15], [-9, -10 + w(2)], [-2, -18],
    [3, -3 + w(3)],
    [8, -17], [15, -10 + w(4)], [20, -15], [23, -3 + w(5)], [24, -20], [0, -38], [-23, -29],
  ];
}

function drawIdenEye(c, R, ex, ey, k, E, wK, side, detail) {
  // Matches Val's drawEye2: sharp lash line with outer flick, cold pale-grey irises with catchlights
  const w = 9.8 * wK;
  const open = Math.max(0, E.open ?? 0.8);
  const h = 5.6 * Math.min(1.45, open);
  const tilt = (E.lidTilt ?? 0) * 3.2;
  const lw = Math.max(0.5, 0.55 * k);
  const inX = ex - side * w;
  const outX = ex + side * w;

  const topY = ey - h * 1.28;
  const upper = (cc) => {
    cc.moveTo(inX, ey + 0.6);
    cc.quadraticCurveTo(ex + side * w * 0.08, topY + tilt, outX + side * 1.0, ey - 1.8 + tilt * 0.35);
  };
  const lower = (cc) => {
    cc.quadraticCurveTo(ex + side * w * 0.12, ey + h * 0.88, inX, ey + 0.6);
  };
  const sclera = (cc) => { upper(cc); lower(cc); cc.closePath(); };
  fillPath(c, sclera, mixHex(P.SYSTEM_WHITE, P.SKIN_IDEN, 0.06), 1);

  withCleanCtx(c, (cc) => {
    cc.beginPath();
    sclera(cc);
    cc.clip();
    const ir = 4.9 * Math.min(1, wK + 0.18);
    const ix = ex + side * 0.25;
    const iy = ey - 0.35;

    // Cold pale-grey 2-tone iris
    const g = cc.createLinearGradient(ix, iy - ir, ix, iy + ir);
    g.addColorStop(0, P.SHOP_STEEL);
    g.addColorStop(0.5, P.LAB_SHADOW);
    g.addColorStop(1, P.VOID_CONE);
    cc.fillStyle = g;
    cc.beginPath();
    cc.ellipse(ix, iy, ir * 0.92, ir, 0, 0, Math.PI * 2);
    cc.fill();

    // Crisp icy silver iris ring
    cc.strokeStyle = hexToRgba(P.SYSTEM_WHITE, 0.85);
    cc.lineWidth = Math.max(0.7, ir * 0.2);
    cc.beginPath();
    cc.ellipse(ix, iy, ir * 0.62, ir * 0.68, 0, 0, Math.PI * 2);
    cc.stroke();

    if (detail) {
      cc.strokeStyle = hexToRgba(P.RAIN_FROZEN, 0.45);
      cc.lineWidth = ir * 0.06;
      for (let q = 0; q < 10; q++) {
        const a = (q / 10) * Math.PI * 2;
        cc.beginPath();
        cc.moveTo(ix + Math.cos(a) * ir * 0.46, iy + Math.sin(a) * ir * 0.52);
        cc.lineTo(ix + Math.cos(a) * ir * 0.78, iy + Math.sin(a) * ir * 0.84);
        cc.stroke();
      }
    }

    // Dark pupil
    cc.fillStyle = P.INK_BLACK;
    cc.beginPath();
    cc.arc(ix, iy, ir * 0.34 * (E.pupil ?? 1), 0, Math.PI * 2);
    cc.fill();

    // Upper lid shadow
    cc.fillStyle = hexToRgba(P.SKIN_IDEN_SHADOW, 0.34);
    cc.beginPath();
    cc.rect(ex - w - 2, topY - 4, w * 2 + 4, h * 0.45 + 1.2);
    cc.fill();

    // Two crisp catchlights
    cc.fillStyle = P.PURE_WHITE;
    cc.beginPath();
    cc.arc(ix + ir * 0.38, iy - ir * 0.38, ir * 0.25, 0, Math.PI * 2);
    cc.fill();
    cc.globalAlpha = 0.85;
    cc.beginPath();
    cc.arc(ix - ir * 0.35, iy + ir * 0.42, ir * 0.13, 0, Math.PI * 2);
    cc.fill();
  });

  // Strong black upper lash line with sharp outer flick
  withCleanCtx(c, (cc) => {
    cc.beginPath();
    upper(cc);
    cc.lineTo(outX + side * 3.8, ey - 2.6 + tilt * 0.35);
    cc.lineTo(outX + side * 0.6, ey - 0.5 + tilt * 0.35);
    cc.quadraticCurveTo(ex + side * w * 0.08, topY + 1.8 + tilt, inX + side * 0.5, ey + 1.0);
    cc.closePath();
    cc.fillStyle = P.INK_BLACK;
    cc.fill();
    cc.strokeStyle = P.INK_BLACK;
    cc.lineWidth = 1.1 * lw;
    cc.lineJoin = 'round';
    cc.stroke();
  });

  // Lower lash hint + lid crease
  strokePath(c, (cc) => { cc.moveTo(outX + side * 0.6, ey - 0.5); cc.quadraticCurveTo(ex + side * w * 0.45, ey + h * 0.85, ex + side * w * 0.15, ey + h * 0.82); }, P.INK_BLACK, 0.45 * lw, 0.52);
  strokePath(c, (cc) => { cc.moveTo(ex - side * w * 0.25, topY - 1.6); cc.quadraticCurveTo(ex + side * w * 0.45, topY - 2.2, outX + side * 1.2, ey - 2.8); }, P.SKIN_IDEN_SHADOW, 0.65 * lw, 0.78);
}

function drawIdenBrow(c, ex, ey, E, wK, side, lw) {
  const inner = ex - side * 8.2 * wK;
  const outer = ex + side * 9.2 * wK;
  const lift = -(E.browLift ?? 0) * 0.55;
  const inDrop = (E.browIn ?? 0) * 2.6;
  const asym = E.asymBrow && side > 0 ? -1.8 : 0;
  const yi = ey - 12.2 + lift + inDrop + asym;
  const yo = ey - 13.6 + lift * 0.6 + asym;
  const th = 2.0;
  const path = (cc) => {
    cc.moveTo(inner, yi);
    cc.quadraticCurveTo((inner + outer) / 2, Math.min(yi, yo) - 1.1, outer, yo);
    cc.lineTo(outer - side * 0.5, yo + th * 0.45);
    cc.quadraticCurveTo((inner + outer) / 2, Math.min(yi, yo) + th - 0.6, inner, yi + th);
    cc.closePath();
  };
  fillPath(c, path, P.SHOP_STEEL, 1);
  strokePath(c, path, P.INK_BLACK, 0.38 * lw, 0.85);
}

function drawIdenMouth(c, mx, my, E, lw) {
  const m = E.mouth || 'flat';
  const ink = (f, w = 1) => strokePath(c, f, P.INK_BLACK, w * lw, 1);
  const lipSh = mixHex(P.SKIN_IDEN_SHADOW, P.SCAR_PALE, 0.35);

  if (m === 'snarl') {
    const f = (cc) => {
      cc.moveTo(mx - 5.2, my + 0.8);
      cc.quadraticCurveTo(mx, my - 2.6, mx + 5.2, my + 0.8);
      cc.quadraticCurveTo(mx, my + 3.6, mx - 5.2, my + 0.8);
      cc.closePath();
    };
    fillPath(c, f, mixHex(P.INK_BLACK, P.BLOOD_DARK, 0.35), 1);
    fillPath(c, rrect(mx - 3.8, my - 0.6, 7.6, 1.5, 0.4), P.SYSTEM_WHITE, 0.92);
    ink(f, 0.85);
  } else if (m === 'awed') {
    const f = (cc) => {
      cc.ellipse(mx, my + 1.2, 2.4, 3.2, 0, 0, Math.PI * 2);
    };
    fillPath(c, f, mixHex(P.INK_BLACK, P.BLOOD_DARK, 0.25), 1);
    ink(f, 0.8);
  } else if (m === 'smirk') {
    ink((cc) => { cc.moveTo(mx - 4.2, my + 0.4); cc.quadraticCurveTo(mx + 0.5, my + 0.9, mx + 4.6, my - 1.5); }, 1.0);
    ink((cc) => { cc.moveTo(mx + 4.6, my - 1.5); cc.lineTo(mx + 5.2, my - 2.3); }, 0.6);
  } else {
    const wd = m === 'tight' ? 3.5 : m === 'determined' ? 4.4 : 4.2;
    const down = m === 'determined' ? 0.8 : 0.3;
    ink((cc) => { cc.moveTo(mx - wd, my + down); cc.quadraticCurveTo(mx, my - 0.4, mx + wd, my + down); }, m === 'tight' ? 1.15 : 0.95);
  }
  if (m !== 'snarl' && m !== 'awed') {
    strokePath(c, (cc) => { cc.moveTo(mx - 1.8, my + 2.6); cc.lineTo(mx + 1.8, my + 2.6); }, lipSh, 0.85 * lw, 0.6);
  }
}

function drawUnmaskedFace(c, R, hx, hy, headScale = 1.0, detail = false) {
  const E = EXPR[R.expression] || EXPR.cold;
  const v = R.view === 'top' ? '3/4' : R.view;
  const k = headScale;
  withCleanCtx(c, (cc) => {
    cc.translate(hx, hy);
    cc.scale(k, k);
    const lw = Math.max(0.45, 0.6 / Math.sqrt(k));
    const RR = { ...R, lw: (R.lw / k) * (detail ? 1.35 : 1.0), lwK: R.lwK / k };
    const hl = hairLayers(v, R);
    const kSide = keySideSign(R);
    const L = R.light || {};

    if (v === 'back') {
      const nape = poly([[-20, -4], [-18, 20 + sway(R, 1, 0.8)], [-9, 11], [-6, 24 + sway(R, 2, 1.0)], [0, 12], [6, 24 + sway(R, 3, 1.0)], [11, 11], [18, 19 + sway(R, 4, 0.8)], [20, -4], [0, -20]]);
      cel(cc, RR, nape, P.HAIR_PLATINUM_SHADOW, P.SHOP_STEEL, { off: 4, lw: 0.9 });
      cel(cc, RR, hl.backFn, P.HAIR_PLATINUM_SHADOW, P.LAB_SHADOW, { off: 4.5, lw: 0.9 });
      cel(cc, RR, hl.frontFn, P.HAIR_PLATINUM, P.HAIR_PLATINUM_SHADOW, { off: 4, hi: P.PURE_WHITE, lw: 0.85 });
      if ((L.keyIntensity ?? 1) > 0.05) {
        fillMinusShift(cc, hl.frontFn, -kSide * 2.0, 1.8, hexToRgba(L.key || P.HEAT_AMBER, 0.45 * (L.keyIntensity ?? 1)));
      }
      return;
    }

    const F = FACE[v] || FACE['3/4'];
    // Back hair clumps & front base clumps
    cel(cc, RR, hl.backFn, P.HAIR_PLATINUM_SHADOW, P.LAB_SHADOW, { off: 4.5, lw: 0.9 });
    cel(cc, RR, hl.frontFn, P.HAIR_PLATINUM, P.HAIR_PLATINUM_SHADOW, { off: 4, hi: P.PURE_WHITE, lw: 0.85 });

    // Ears
    for (const [ex, ey] of F.ear) {
      cel(cc, RR, ell(ex, ey, 4.0, 6.8), P.SKIN_IDEN, P.SKIN_IDEN_SHADOW, { off: 1.5, lw: 0.8 });
    }

    // Pale V-jaw face
    const face = facePath(v);
    const skinLit = mixHex(P.SKIN_IDEN, P.PURE_WHITE, 0.25);
    cel(cc, RR, face, skinLit, P.SKIN_IDEN_SHADOW, { off: 3.2, lw: 0.95 });
    withCleanCtx(cc, (q) => {
      q.beginPath();
      face(q);
      q.clip();
      const litS = kSide;
      const shS = -litS;
      fillPath(
        q,
        (p) => {
          p.moveTo(litS * 26, -28);
          p.lineTo(litS * 2, -24);
          p.quadraticCurveTo(litS * 7, 2, litS * 3, 30);
          p.lineTo(litS * 28, 32);
          p.closePath();
        },
        P.PURE_WHITE,
        0.32
      );
      fillPath(
        q,
        (p) => {
          p.moveTo(shS * 24, -10);
          p.quadraticCurveTo(shS * 14, 6, shS * 6, 30);
          p.lineTo(shS * 30, 32);
          p.closePath();
        },
        P.SKIN_IDEN_SHADOW,
        0.58
      );
      fillPath(q, ell(0, -25, 30, 8), P.SKIN_IDEN_SHADOW, 0.3);
    });

    // Eyes & Brows
    for (const [ex, ey, wK] of F.eyes) {
      const side = v === 'front' ? (ex < 0 ? -1 : 1) : ex < F.nose ? -1 : 1;
      drawIdenEye(cc, RR, ex, ey, k, E, wK, side, detail);
      drawIdenBrow(cc, ex, ey, E, wK, side, lw);
    }

    if (E.furrow && v !== 'profile') {
      strokePath(cc, (q) => { q.moveTo(F.nose - 2, -9); q.lineTo(F.nose - 1, -5); }, P.SKIN_IDEN_SHADOW, 0.8 * lw, 0.9);
    }

    // Nose
    if (v !== 'profile') {
      const nx = F.nose;
      strokePath(cc, (q) => { q.moveTo(nx + 0.5, 2.5); q.lineTo(nx + 1.1, 8.5); }, P.PURE_WHITE, 1.0 * lw, 0.65);
      strokePath(cc, (q) => { q.moveTo(nx + 1.1, 3); q.quadraticCurveTo(nx + 2.2, 8, nx + 1, 11); q.lineTo(nx - 1.5, 11.4); }, P.SKIN_IDEN_SHADOW, 0.9 * lw, 1);
    } else {
      fillPath(cc, (q) => { q.moveTo(27, 10); q.lineTo(24, 12); q.lineTo(26, 12.5); q.closePath(); }, P.SKIN_IDEN_SHADOW, 0.8);
    }

    drawIdenMouth(cc, F.mouth + (v === 'profile' ? -1 : 0), 19, E, lw);
    strokePath(cc, (q) => { q.moveTo(F.mouth - 2.4, 25.5); q.quadraticCurveTo(F.mouth, 26.5, F.mouth + 2.4, 25.5); }, P.SKIN_IDEN_SHADOW, 0.65 * lw, 0.55);

    if (E.cheekSlash) {
      strokePath(cc, (q) => { q.moveTo(F.nose + 3, 6); q.lineTo(F.nose + 15, 11); }, P.BLOOD_DARK, 1.3 * lw, 0.88);
    }
    if (E.lipBlood) {
      fillPath(cc, (q) => { q.moveTo(F.mouth + 2, 19); q.quadraticCurveTo(F.mouth + 2.5, 23, F.mouth + 1.5, 25); q.lineTo(F.mouth + 3.2, 24.5); q.closePath(); }, P.BLOOD_DARK, 0.9);
    }

    // Swept tapered white fringe over forehead
    const fr = hairFringePath(v, R);
    const fringe = poly(fr);
    cel(cc, RR, fringe, P.HAIR_PLATINUM, P.HAIR_PLATINUM_SHADOW, { off: 2.6, hi: P.PURE_WHITE, ink: false });
    strokePath(cc, (q) => { q.moveTo(fr[0][0], fr[0][1]); for (let i = 1; i < fr.length - 3; i++) q.lineTo(fr[i][0], fr[i][1]); }, P.INK_BLACK, 0.9 * RR.lw, 1);
    for (let i = 1; i < fr.length - 3; i += 2) {
      strokePath(cc, (q) => { q.moveTo(fr[i + 1][0], fr[i + 1][1]); q.quadraticCurveTo(fr[i + 1][0] + 1, fr[i + 1][1] - 7, fr[i + 1][0] - 2, fr[i + 1][1] - 13); }, P.INK_BLACK, 0.5 * RR.lw, 0.78);
    }

    // Sheen band across platinum hair
    withCleanCtx(cc, (q) => {
      q.beginPath();
      hl.frontFn(q);
      q.clip();
      strokePath(q, (p) => { p.moveTo(-18, -22); p.quadraticCurveTo(0, -28, 18, -20); }, P.PURE_WHITE, 3.2, 0.65);
    });
  });
}

// ───────────────────────── Sleek Angular Knight-Officer Helmet ─────────────────────────
function drawHelmet(c, R, hx, hy, headScale = 1.0, detail = false) {
  const v = R.view === 'top' ? '3/4' : R.view;
  const k = headScale;
  const isProf = v === 'profile';
  const isBack = v === 'back';
  const shift = v === '3/4' ? 4 : isProf ? 7 : 0;

  // For visor_lifted, draw the unmasked eyes/face first inside the helmet frame!
  if (R.visorLifted && !isBack) {
    drawUnmaskedFace(c, R, hx, hy, headScale, detail);
  }

  withCleanCtx(c, (cc) => {
    cc.translate(hx, hy);
    cc.scale(k, k);
    const RR = { ...R, lw: (R.lw / k) * (detail ? 1.3 : 1.0), lwK: R.lwK / k };

    if (isBack) {
      // Sleek angular back of helmet + dorsal fin crest
      const shell = poly([
        [-19, -12],
        [-14, -30],
        [0, -35],
        [14, -30],
        [19, -12],
        [16, 16],
        [9, 26],
        [-9, 26],
        [-16, 16],
      ]);
      cel(cc, RR, shell, P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 6, hi: P.PURE_WHITE, lw: 0.95 });
      // Dark gunmetal nape vent
      cel(cc, RR, poly([[-10, 14], [10, 14], [8, 25], [-8, 25]]), P.IDEN_UNDERSUIT, P.INK_BLACK, { off: 2.5, lw: 0.8 });
      // Central fin crest
      cel(cc, RR, poly([[-2.5, -39], [2.5, -39], [3, -8], [-3, -8]]), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 2, lw: 0.8 });
      strokePath(cc, (q) => { q.moveTo(0, -38); q.lineTo(0, -10); }, P.WARDEN_RED, 1.8, 0.95);
      return;
    }

    if (R.visorLifted) {
      // Angular jaw guard & cheek plates framing the revealed upper face + raised visor brow
      const jawGuard = isProf
        ? poly([[-10, 4], [24, 6], [20, 26], [4, 31], [-12, 20]])
        : poly([[-21, 2], [-8, 12], [0, 14], [8, 12], [21, 2], [17, 22], [5, 32], [-5, 32], [-17, 22]]);
      cel(cc, RR, jawGuard, P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 4, hi: P.PURE_WHITE, lw: 0.9 });
      // Recessed vent slits on chin
      strokePath(
        cc,
        (q) => {
          const vx = isProf ? 14 : 0;
          q.moveTo(vx - 5, 20);
          q.lineTo(vx + 5, 20);
          q.moveTo(vx - 4, 24);
          q.lineTo(vx + 4, 24);
        },
        P.IDEN_UNDERSUIT,
        1.5,
        0.85
      );
      // Raised visor brow + fin sitting high on forehead
      const liftedCrown = isProf
        ? poly([[-14, -22], [18, -32], [24, -18], [-12, -12]])
        : poly([[-22, -16], [-12, -36], [12, -36], [22, -16], [0, -21]]);
      cel(cc, RR, liftedCrown, P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 4, hi: P.PURE_WHITE, lw: 0.9 });
      cel(cc, RR, poly([[-2.5 + shift * 0.5, -42], [2.5 + shift * 0.5, -42], [3 + shift * 0.5, -20], [-3 + shift * 0.5, -20]]), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 2, lw: 0.75 });
      strokePath(cc, (q) => { q.moveTo(shift * 0.5, -41); q.lineTo(shift * 0.5, -21); }, P.WARDEN_RED, 1.6, 0.92);
      return;
    }

    // Full Masked Knight-Officer Helmet: faceted angular crown, cheek planes, narrow V-visor, jaw guard
    const helmShell = isProf
      ? poly([
          [-16, -12],
          [-10, -31],
          [8, -35],
          [22, -20],
          [25, -4],
          [22, 16],
          [14, 29],
          [0, 31],
          [-13, 18],
        ])
      : poly([
          [-21, -12],
          [-15, -30],
          [0, -35],
          [15, -30],
          [21, -12],
          [19, 12],
          [7, 31],
          [0, 33],
          [-7, 31],
          [-19, 12],
        ]);
    cel(cc, RR, helmShell, P.SYSTEM_WHITE, P.SYSTEM_SILVER, {
      off: 6,
      hi: P.PURE_WHITE,
      g: [0, -10, 35],
      lw: 0.95,
    });

    // Dark recessed visor channel (angular menacing V-slit)
    const visorCh = isProf
      ? poly([[4, -12], [24, -10], [23, -1], [6, -3]])
      : poly([
          [-17 + shift * 0.5, -13],
          [shift * 0.5, -8],
          [17 + shift * 0.5, -13],
          [15 + shift * 0.5, -2],
          [shift * 0.5, 1],
          [-15 + shift * 0.5, -2],
        ]);
    cel(cc, RR, visorCh, P.INK_BLACK, P.ECLIPSE_BLACK, { off: 2, lw: 0.8 });

    // Narrow horizontal red optic visor slit
    if (isProf) {
      strokePath(cc, (q) => { q.moveTo(9, -7); q.lineTo(23, -6); }, P.WARDEN_RED, 2.6, 0.98);
      strokePath(cc, (q) => { q.moveTo(11, -7); q.lineTo(22, -6.2); }, P.HEAT_WHITE_HOT, 0.9, 0.95);
    } else {
      const vx = shift * 0.5;
      // Left & right slanted red optic slits
      strokePath(cc, (q) => { q.moveTo(vx - 14, -9.5); q.lineTo(vx - 3, -6.2); }, P.WARDEN_RED, 2.5, 0.98);
      strokePath(cc, (q) => { q.moveTo(vx + 3, -6.2); q.lineTo(vx + 14, -9.5); }, R.visorCracked ? P.HEAT_EMBER : P.WARDEN_RED, 2.5, R.visorCracked ? 0.45 : 0.98);
      strokePath(cc, (q) => { q.moveTo(vx - 12, -9.0); q.lineTo(vx - 4, -6.6); }, P.HEAT_WHITE_HOT, 0.85, 0.92);
      if (!R.visorCracked) {
        strokePath(cc, (q) => { q.moveTo(vx + 4, -6.6); q.lineTo(vx + 12, -9.0); }, P.HEAT_WHITE_HOT, 0.85, 0.92);
      }
    }
    if (!R.d.noEffects) {
      drawGlow(cc, shift * 0.5, -7, 16, P.WARDEN_RED, R.visorCracked ? 0.2 : 0.38);
    }
    if (R.visorCracked) {
      drawSpiderwebCracks(cc, shift * 0.5 + 7, -6, 10, R.seed);
    }

    // Angular jaw guard seam & recessed diagonal vents
    const jx = shift * 0.6;
    strokePath(
      cc,
      (q) => {
        q.moveTo(-16 + jx * 0.5, 4);
        q.lineTo(jx, 12);
        q.lineTo(16 + jx * 0.5, 4);
      },
      P.LAB_SHADOW,
      1.3,
      0.75
    );
    strokePath(
      cc,
      (q) => {
        q.moveTo(jx - 5, 19);
        q.lineTo(jx + 5, 19);
        q.moveTo(jx - 4, 23.5);
        q.lineTo(jx + 4, 23.5);
      },
      P.IDEN_UNDERSUIT,
      1.4,
      0.85
    );

    // Sharp dorsal fin / crest on top of helmet
    const fin = isProf
      ? poly([[-10, -28], [0, -41], [16, -34], [12, -22]])
      : poly([[-2.6 + shift * 0.3, -41], [2.6 + shift * 0.3, -41], [3.2 + shift * 0.4, -14], [-3.2 + shift * 0.4, -14]]);
    cel(cc, RR, fin, P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 2.5, hi: P.PURE_WHITE, lw: 0.8 });
    strokePath(
      cc,
      (q) => {
        if (isProf) { q.moveTo(0, -39); q.lineTo(14, -33); }
        else { q.moveTo(shift * 0.35, -39); q.lineTo(shift * 0.4, -16); }
      },
      P.WARDEN_RED,
      1.6,
      0.95
    );
  });
}

// ───────────────────────── Held Props (Tablet, Helmet) ─────────────────────────
function drawWrappedGloveFingers(c, R, side, anchorX, anchorY, thumbDirY = 1) {
  const gloveCol = R.isArmored ? P.SYSTEM_WHITE : P.IDEN_UNDERSUIT;
  const gloveSh = R.isArmored ? P.SYSTEM_SILVER : P.IDEN_UNDERSUIT_SHADOW;
  const hiCol = R.isArmored ? P.PURE_WHITE : P.SHOP_STEEL;
  // Thumb bracing the inner/lower edge
  cel(
    c,
    R,
    limbPath([anchorX + side * 2, anchorY + 12 * thumbDirY], [anchorX - side * 7, anchorY + 8 * thumbDirY], 3.2, 2.5, 0, 0.4),
    gloveCol,
    gloveSh,
    { off: 2, hi: hiCol, lw: 0.7 }
  );
  // Three articulated fingers wrapping over the outer bezel/rim
  for (let i = 0; i < 3; i++) {
    const fy = anchorY - 9 + i * 7.5;
    cel(
      c,
      R,
      limbPath([anchorX + side * 3.5, fy], [anchorX - side * 6.5, fy + 1.2], 3.1, 2.4, 0, 0.35),
      gloveCol,
      gloveSh,
      { off: 2, hi: hiCol, lw: 0.7 }
    );
  }
}

function drawHeldTablet(c, R, haL, haR) {
  const tx = (haL[0] + haR[0]) * 0.5;
  const ty = (haL[1] + haR[1]) * 0.5 - 12;
  cel(c, R, rrect(tx - 22, ty - 28, 44, 56, 4), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 4, hi: P.PURE_WHITE, lw: 0.9 });
  fillPath(c, rrect(tx - 18, ty - 23, 36, 46, 3), P.INK_BLACK, 0.96);
  fillPath(c, rrect(tx - 10, ty + 5, 20, 10, 2), P.ALERT_RED, 0.92);
  if (!R.d.noEffects) drawGlow(c, tx, ty + 10, 16, P.ALERT_RED, 0.38);

  // White-gloved fingers & thumbs wrapping around both sides of the tablet bezel
  drawWrappedGloveFingers(c, R, -1, tx - 21, ty + 4, 1);
  if (R.view !== 'profile') {
    drawWrappedGloveFingers(c, R, 1, tx + 21, ty + 3, 1);
  }
}

function drawHeldHelmet(c, R, ha) {
  const hx = ha[0] + 6;
  const hy = ha[1] + 10;
  cel(c, R, poly([[hx - 18, hy - 10], [hx, hy - 28], [hx + 18, hy - 10], [hx + 14, hy + 18], [hx, hy + 24], [hx - 14, hy + 18]]), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 5, hi: P.PURE_WHITE, lw: 0.9 });
  fillPath(c, poly([[hx - 12, hy - 4], [hx, hy], [hx + 12, hy - 4], [hx + 10, hy + 5], [hx - 10, hy + 5]]), P.INK_BLACK, 0.96);
  drawSpiderwebCracks(c, hx + 4, hy + 1, 10, R.seed);

  // White-gloved hand & fingers gripping the helmet's lower/side rim
  const gloveCol = R.isArmored ? P.SYSTEM_WHITE : P.IDEN_UNDERSUIT;
  const gloveSh = R.isArmored ? P.SYSTEM_SILVER : P.IDEN_UNDERSUIT_SHADOW;
  const hiCol = R.isArmored ? P.PURE_WHITE : P.SHOP_STEEL;
  cel(c, R, ell(hx - 14, hy + 10, 6.2, 8.2, -0.25), P.IDEN_UNDERSUIT, P.INK_BLACK, { off: 2.5, hi: P.SHOP_STEEL, lw: 0.8 });
  // Thumb hooking upper cheek rim
  cel(c, R, limbPath([hx - 16, hy + 3], [hx - 10, hy - 7], 3.3, 2.5, -1.2, 0.35), gloveCol, gloveSh, { off: 2, hi: hiCol, lw: 0.7 });
  // Four fingers wrapping under the lower rim
  for (let i = 0; i < 4; i++) {
    const fx0 = hx - 14 + i * 4.5;
    cel(c, R, limbPath([fx0 - 2, hy + 16], [fx0 + 2, hy + 24], 3.0, 2.3, 0, 0.3), gloveCol, gloveSh, { off: 2, hi: hiCol, lw: 0.7 });
  }
}

// ───────────────────────── Dedicated Panel-Filling CU & Macro Views ─────────────────────────
function drawMacroBg(c, R, colA, colB) {
  withCleanCtx(c, (cc) => {
    const g = cc.createRadialGradient(0, -240, 20, 0, -240, 400);
    g.addColorStop(0, applyFogColor(colA, R.light));
    g.addColorStop(1, P.RAIN_BG);
    cc.fillStyle = g;
    cc.fillRect(-440, -560, 880, 720);
    if (colB) {
      const g2 = cc.createLinearGradient(-280, -520, 280, 100);
      g2.addColorStop(0, hexToRgba(colB, 0.2));
      g2.addColorStop(1, hexToRgba(colB, 0));
      cc.fillStyle = g2;
      cc.fillRect(-440, -560, 880, 720);
    }
  });
}

function drawCUView(c, R) {
  drawMacroBg(c, R, P.RAIN_MID, R.visorCracked || R.isDamaged ? P.WARDEN_RED : P.ROOT_CYAN_DIM);
  const cx = 0;
  const headY = -268;
  const shY = -146;

  if (!R.d.noEffects) {
    drawGlow(c, cx, headY, 150, R.visorCracked || R.isDamaged ? P.WARDEN_RED : P.ROOT_CYAN_DIM, 0.22);
  }

  // Shoulders & chest framing the CU (slim sloped feminine shoulders, never a flat slab)
  if (R.isArmored) {
    const chestPoly = poly([
      [cx - 154, 20],
      [cx - 134, shY + 32],
      [cx - 66, shY - 22],
      [cx + 66, shY - 22],
      [cx + 134, shY + 32],
      [cx + 154, 20],
    ]);
    cel(c, R, chestPoly, P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 16, hi: P.PURE_WHITE, g: [cx, -60, 140], lw: 1.3 });
    // Crimson Warden crest + gorget
    const crest = poly([[cx, shY + 12], [cx + 22, shY + 42], [cx, shY + 76], [cx - 22, shY + 42]]);
    cel(c, R, crest, P.WARDEN_CRIMSON, shadeHex(P.WARDEN_CRIMSON, 0.6), { off: 5, lw: 1.1 });
    strokePath(c, (q) => { q.moveTo(cx - 118, shY + 32); q.lineTo(cx - 26, shY + 54); q.moveTo(cx + 118, shY + 32); q.lineTo(cx + 26, shY + 54); }, P.LAB_SHADOW, 2.2, 0.72);
    cel(c, R, rrect(cx - 56, shY - 36, 112, 34, 12), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 8, hi: P.PURE_WHITE, lw: 1.2 });
    strokePath(c, (q) => { q.moveTo(cx - 40, shY - 18); q.lineTo(cx + 40, shY - 18); }, P.WARDEN_CRIMSON, 2.6, 0.88);
  } else {
    const chestPoly = poly([
      [cx - 148, 20],
      [cx - 128, shY + 32],
      [cx - 60, shY - 20],
      [cx + 60, shY - 20],
      [cx + 128, shY + 32],
      [cx + 148, 20],
    ]);
    cel(c, R, chestPoly, P.IDEN_UNDERSUIT, P.IDEN_UNDERSUIT_SHADOW, { off: 16, hi: P.SHOP_STEEL, hiA: 0.45, lw: 1.25 });
    strokePath(c, (q) => { q.moveTo(cx - 50, shY - 12); q.lineTo(cx - 72, 20); q.moveTo(cx + 50, shY - 12); q.lineTo(cx + 72, 20); }, P.HEAT_ORANGE, 2.8, 0.85);
    const uCollar = (q) => {
      q.moveTo(cx - 46, shY - 8);
      q.lineTo(cx - 34, shY - 40);
      q.quadraticCurveTo(cx, shY - 28, cx + 34, shY - 40);
      q.lineTo(cx + 46, shY - 8);
      q.quadraticCurveTo(cx, shY + 4, cx - 46, shY - 8);
      q.closePath();
    };
    cel(c, R, uCollar, P.IDEN_UNDERSUIT, P.IDEN_UNDERSUIT_SHADOW, { off: 6, hi: P.SHOP_STEEL, lw: 1.1 });
    strokePath(c, (q) => { q.moveTo(cx - 34, shY - 30); q.quadraticCurveTo(cx, shY - 20, cx + 34, shY - 30); }, P.HEAT_ORANGE, 2.0, 0.85);
  }

  const cuView = R.d.cuView || '3/4';
  // Neck (port/scar is at the back of the neck only, never front or 3/4)
  const neckCol = R.hasHelmet && !R.visorLifted && R.expression !== 'damaged' ? P.SHOP_STEEL : P.SKIN_IDEN;
  const neckShad = R.hasHelmet && !R.visorLifted && R.expression !== 'damaged' ? P.IDEN_UNDERSUIT : P.SKIN_IDEN_SHADOW;
  cel(c, R, rrect(cx - 28, headY + 46, 56, 84, 12), neckCol, neckShad, { off: 10, rim: true, rimW: 2.2, rimK: 0.55, lw: 1.15 });

  if (cuView === 'back' && (!R.hasHelmet || R.visorLifted || !R.isArmored || R.expression === 'damaged')) {
    const sx = cx + 17;
    const sy = shY - 54;
    cel(c, R, ell(sx, sy, 10.5, 9), P.SCAR_PALE, P.SKIN_IDEN_SHADOW, { off: 3, lw: 0.9 });
    strokePath(c, ell(sx, sy, 6.2, 5.2), P.SCAR_METAL, 1.4, 0.72);
  }

  const cuHeadR = { ...R, view: cuView };
  const headScale = 2.65;
  if (R.hasHelmet) drawHelmet(c, cuHeadR, cx, headY, headScale, true);
  else drawUnmaskedFace(c, cuHeadR, cx, headY, headScale, true);

  if (R.isWet && !R.d.noEffects) {
    drawRainOnSurface(c, { x: -120, y: -440, w: 240, h: 430 }, { t: R.t, seed: R.seed, count: 20, wetness: 0.85 });
  }
}

function drawMacroVisor(c, R) {
  drawMacroBg(c, R, P.RAIN_MID, P.WARDEN_RED);
  const cy = -265;
  drawGlow(c, 0, cy, 140, P.WARDEN_RED, R.visorCracked ? 0.25 : 0.48);
  cel(c, R, poly([[-170, 20], [-145, cy + 128], [-64, cy + 96], [64, cy + 96], [145, cy + 128], [170, 20]]), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 14, hi: P.PURE_WHITE, lw: 1.25 });
  cel(c, R, poly([[0, cy + 118], [20, cy + 148], [0, cy + 180], [-20, cy + 148]]), P.WARDEN_CRIMSON, shadeHex(P.WARDEN_CRIMSON, 0.6), { off: 4, lw: 1.1 });
  cel(c, R, rrect(-46, cy + 68, 92, 34, 10), P.IDEN_UNDERSUIT, P.INK_BLACK, { off: 6, hi: P.SHOP_STEEL, lw: 1.15 });
  drawHelmet(c, { ...R, view: 'front' }, 0, cy, 3.2, true);
}

function drawMacroSeam(c, R) {
  drawMacroBg(c, R, P.RAIN_MID, P.WARDEN_RED);
  const cy = -240;
  cel(c, R, rrect(-160, cy - 210, 320, 440, 12), P.IDEN_UNDERSUIT, P.IDEN_UNDERSUIT_SHADOW, { off: 12, lw: 1.3 });
  strokePath(c, (q) => { q.moveTo(-155, cy + 52); q.lineTo(155, cy + 52); }, P.WARDEN_RED, 5.5, 0.95);
  drawGlow(c, 0, cy + 52, 85, P.WARDEN_RED, 0.45);

  cel(c, R, poly([[-158, cy - 205], [-24, cy - 205], [-24, cy + 44], [-158, cy + 12]]), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 14, hi: P.PURE_WHITE, lw: 1.3 });
  cel(c, R, poly([[24, cy - 205], [158, cy - 205], [158, cy + 12], [24, cy + 44]]), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 14, hi: P.PURE_WHITE, lw: 1.3 });
  cel(c, R, poly([[-158, cy + 62], [158, cy + 62], [158, cy + 230], [-158, cy + 230]]), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 14, hi: P.PURE_WHITE, lw: 1.3 });
  cel(c, R, poly([[0, cy - 110], [28, cy - 60], [0, cy - 10], [-28, cy - 60]]), P.WARDEN_CRIMSON, shadeHex(P.WARDEN_CRIMSON, 0.6), { off: 6, lw: 1.2 });

  for (const side of [-1, 1]) {
    strokePath(c, (q) => { q.moveTo(side * 32, cy - 28); q.lineTo(side * 146, cy - 80); }, P.LAB_SHADOW, 2.8, 0.78);
    for (let v = 0; v < 3; v++) {
      strokePath(c, (q) => { q.moveTo(side * 56, cy - 166 + v * 16); q.lineTo(side * 122, cy - 166 + v * 16); }, P.IDEN_UNDERSUIT, 5.0, 0.9);
    }
    for (const [rx, ry] of [[side * 42, cy - 8], [side * 130, cy + 2], [side * 42, cy + 92], [side * 126, cy + 92]]) {
      cel(c, R, circ(rx, ry, 4.8), P.SYSTEM_SILVER, P.LAB_SHADOW, { off: 1.6, lw: 0.9 });
    }
  }
  if (R.visorCracked) drawSpiderwebCracks(c, 52, cy - 42, 92, R.seed + 9);
}

function drawMacroPalm(c, R) {
  drawMacroBg(c, R, P.RAIN_MID, R.pose === 'fire_lance' ? P.HEAT_ORANGE : P.WARDEN_RED);
  const cy = -245;
  const lance = R.pose === 'fire_lance';
  drawGlow(c, 0, cy - 10, 120, lance ? P.HEAT_ORANGE : P.WARDEN_RED, 0.52);

  cel(c, R, rrect(-44, cy + 70, 88, 175, 16), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 14, hi: P.PURE_WHITE, lw: 1.25 });
  strokePath(c, (q) => { q.moveTo(0, cy + 90); q.lineTo(0, cy + 230); }, P.WARDEN_RED, 4.5, 0.92);

  const palmPoly = poly([[-54, cy + 72], [-64, cy - 10], [-46, cy - 46], [46, cy - 46], [62, cy - 8], [52, cy + 72]]);
  cel(c, R, palmPoly, P.IDEN_UNDERSUIT, P.IDEN_UNDERSUIT_SHADOW, { off: 10, hi: P.SHOP_STEEL, lw: 1.2 });

  const fingers = [
    [[-64, cy + 28], [-90, cy - 18], 13, 10],
    [[-42, cy - 44], [-48, cy - 142], 12, 9],
    [[-14, cy - 48], [-14, cy - 162], 12.5, 9.5],
    [[16, cy - 46], [20, cy - 152], 12, 9],
    [[44, cy - 38], [56, cy - 122], 11, 8.5],
  ];
  for (const [a, b, ra, rb] of fingers) {
    const mid = [lerp(a[0], b[0], 0.52), lerp(a[1], b[1], 0.52)];
    cel(c, R, limbPath(a, b, ra * 0.9, rb * 0.85), P.IDEN_UNDERSUIT, P.INK_BLACK, { off: 4, lw: 1.0 });
    cel(c, R, limbPath(a, [lerp(a[0], mid[0], 0.88), lerp(a[1], mid[1], 0.88)], ra, ra * 0.92), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 5, hi: P.PURE_WHITE, lw: 1.0 });
    cel(c, R, limbPath([lerp(mid[0], b[0], 0.12), lerp(mid[1], b[1], 0.12)], b, ra * 0.88, rb), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 5, hi: P.PURE_WHITE, lw: 1.0 });
  }

  cel(c, R, circ(0, cy + 8, 28), P.SHOP_STEEL, P.INK_BLACK, { off: 5, lw: 1.15 });
  fillPath(c, circ(0, cy + 8, 19), lance ? P.HEAT_ORANGE : P.WARDEN_RED, 0.94);
  fillPath(c, circ(0, cy + 8, 9), P.HEAT_WHITE_HOT, 0.98);
}

function drawMacroScar(c, R) {
  drawMacroBg(c, R, P.RAIN_MID, P.HEAT_ORANGE);
  const cy = -245;
  const neckSkin = (q) => {
    q.moveTo(-74, -460);
    q.lineTo(74, -460);
    q.quadraticCurveTo(84, -220, 102, -100);
    q.lineTo(104, 0);
    q.lineTo(-104, 0);
    q.lineTo(-92, -120);
    q.quadraticCurveTo(-76, -240, -74, -460);
    q.closePath();
  };
  cel(c, R, neckSkin, P.SKIN_IDEN, P.SKIN_IDEN_SHADOW, { off: 16, hi: P.PURE_WHITE, hiA: 0.3, lw: 1.2 });

  const jawPath = poly([[-84, -485], [90, -485], [82, -396], [12, -328], [-78, -388]]);
  cel(c, R, jawPath, P.SKIN_IDEN, P.SKIN_IDEN_SHADOW, { off: 12, lw: 1.15 });

  const sx = 4;
  const sy = cy - 16;
  cel(c, R, ell(sx, sy, 26, 23), P.SCAR_PALE, P.SKIN_IDEN_SHADOW, { off: 5, hi: P.PURE_WHITE, hiA: 0.35, lw: 1.1 });
  strokePath(c, ell(sx, sy, 16, 14), P.SCAR_METAL, 2.0, 0.7);
  fillPath(c, circ(sx, sy, 4.5), P.SKIN_IDEN_SHADOW, 0.6);

  const collarPoly = poly([[-106, -158], [-34, -146], [16, -98], [62, -138], [106, -152], [106, 0], [-106, 0]]);
  cel(c, R, collarPoly, P.IDEN_UNDERSUIT, P.IDEN_UNDERSUIT_SHADOW, { off: 12, hi: P.SHOP_STEEL, lw: 1.2 });
  strokePath(c, (q) => { q.moveTo(-106, -142); q.lineTo(-34, -132); q.lineTo(16, -86); q.lineTo(62, -124); q.lineTo(106, -138); }, P.HEAT_ORANGE, 3.0, 0.9);
}

function drawMacroBoots(c, R) {
  drawMacroBg(c, R, P.RAIN_MID, P.ROOT_CYAN_DIM);
  if (!R.d.noEffects) drawDryCircle(c, R, -44, 102, 26);

  for (const bx of [-38, 38]) {
    // Dark gunmetal undersuit leg base
    cel(c, R, limbPath([bx, -455], [bx, -90], 26, 17), P.IDEN_UNDERSUIT, P.IDEN_UNDERSUIT_SHADOW, { off: 10, hi: P.SHOP_STEEL, lw: 1.1 });
    // Thigh cuisse
    cel(c, R, limbPath([bx, -430], [bx, -290], 25, 20), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 11, hi: P.PURE_WHITE, lw: 1.15 });
    // Knee cop
    cel(c, R, rrect(bx - 21, -278, 42, 40, 8), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 9, hi: P.PURE_WHITE, lw: 1.15 });
    // Shin greave
    cel(c, R, limbPath([bx, -230], [bx, -110], 21, 16), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 10, hi: P.PURE_WHITE, lw: 1.15 });
    strokePath(c, (q) => { q.moveTo(bx, -220); q.lineTo(bx, -120); }, P.WARDEN_RED, 2.4, 0.85);
    // Sleek combat boot
    cel(c, R, poly([[bx - 20, -118], [bx + 20, -118], [bx + 28, -52], [bx - 24, -52]]), P.IDEN_UNDERSUIT, P.INK_BLACK, { off: 9, hi: P.SHOP_STEEL, lw: 1.15 });
    cel(c, R, poly([[bx - 15, -112], [bx + 15, -112], [bx + 20, -64], [bx - 16, -64]]), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 5, hi: P.PURE_WHITE, lw: 1.0 });
  }
  if (!R.d.noEffects) drawDeflectedRain(c, R, 98);
}

function drawTopView(c, R) {
  const cy = -245;
  if (!R.d.noEffects) drawDryCircle(c, R, cy, 95, 95);
  cel(c, R, ell(0, cy, 60, 30), R.isArmored ? P.SYSTEM_WHITE : P.IDEN_UNDERSUIT, R.isArmored ? P.SYSTEM_SILVER : P.IDEN_UNDERSUIT_SHADOW, { off: 9, hi: P.PURE_WHITE, lw: 1.1 });
  if (R.hasHelmet) {
    cel(c, R, ell(0, cy + 4, 24, 26), P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 7, hi: P.PURE_WHITE, lw: 1.1 });
    strokePath(c, (q) => { q.moveTo(0, cy - 20); q.lineTo(0, cy + 26); }, P.WARDEN_RED, 3.0, 0.95);
  } else {
    cel(c, R, ell(0, cy + 2, 23, 25), P.HAIR_PLATINUM, P.HAIR_PLATINUM_SHADOW, { off: 7, hi: P.PURE_WHITE, lw: 1.05 });
  }
}

// ───────────────────────── Full-Body Orchestration ─────────────────────────
function drawBody(c, R, scale) {
  if (R.view === 'cu') { drawCUView(c, R); return; }
  if (R.view === 'macro_visor') { drawMacroVisor(c, R); return; }
  if (R.view === 'macro_palm') { drawMacroPalm(c, R); return; }
  if (R.view === 'macro_seam') { drawMacroSeam(c, R); return; }
  if (R.view === 'macro_scar') { drawMacroScar(c, R); return; }
  if (R.view === 'macro_boots') { drawMacroBoots(c, R); return; }
  if (R.view === 'macro') {
    if (R.state === 'unmasked_undersuit') drawMacroScar(c, R);
    else if (R.state === 'visor_lifted' || R.pose === 'palm_gravity_two' || R.pose === 'fire_lance') drawMacroPalm(c, R);
    else if (R.state === 'unhelmeted_wet') drawMacroBoots(c, R);
    else drawMacroVisor(c, R);
    return;
  }
  if (R.view === 'top') { drawTopView(c, R); return; }

  const rig = projectPose(R);
  if (!R.d.noEffects) drawDryCircle(c, R, 0, 94, 20);

  silhouettePass(c, R, scale, [-180, -490, 180, 30], (o) => {
    o.save();
    if (Math.abs(rig.tilt) > 1e-4) {
      o.translate(rig.pelvis[0], rig.pelvis[1]);
      o.rotate(rig.tilt);
      o.translate(-rig.pelvis[0], -rig.pelvis[1]);
    }

    const isProf = R.view === 'profile';
    const isBack = R.view === 'back';

    if (isBack) {
      drawBentLeg(o, R, rig.hip[0], rig.kn[0], rig.ft[0], false);
      drawBentLeg(o, R, rig.hip[1], rig.kn[1], rig.ft[1], true);
      drawTorso(o, R, rig);
      drawHalfCape(o, R, rig, 'back');
      drawBentArmAndGauntlet(o, R, rig, 0);
      drawBentArmAndGauntlet(o, R, rig, 1);
      if (rig.handsBehind) {
        // Clasped gloved hands behind lower back
        cel(o, R, ell(rig.pelvis[0], rig.pelvis[1] - 4, 13, 8.5), P.IDEN_UNDERSUIT, P.INK_BLACK, { off: 3, hi: P.SHOP_STEEL, lw: 0.85 });
      }
      // Sculpted neck column connecting torso to head
      const neckCol = R.hasHelmet && !R.visorLifted ? P.IDEN_UNDERSUIT : P.SKIN_IDEN;
      const neckSh = R.hasHelmet && !R.visorLifted ? P.INK_BLACK : P.SKIN_IDEN_SHADOW;
      cel(o, R, limbPath([rig.neck[0], rig.neck[1] + 6], [rig.head[0], rig.head[1] + 18], 11, 10), neckCol, neckSh, { off: 4, lw: 0.9 });
      if (R.hasHelmet) drawHelmet(o, R, rig.head[0], rig.head[1], 1.0, false);
      else drawUnmaskedFace(o, R, rig.head[0], rig.head[1], 1.0, false);
    } else {
      drawHalfCape(o, R, rig, 'back');
      if (rig.handsBehind) {
        // Hands clasped behind back: draw both arms BEFORE torso so forearms tuck behind waist
        drawBentArmAndGauntlet(o, R, rig, 0);
        drawBentArmAndGauntlet(o, R, rig, 1);
      } else if (!isProf || rig.palmGlow[0] || rig.holdingTablet) {
        drawBentArmAndGauntlet(o, R, rig, 0);
      }
      drawBentLeg(o, R, rig.hip[0], rig.kn[0], rig.ft[0], false);
      drawBentLeg(o, R, rig.hip[1], rig.kn[1], rig.ft[1], true);
      drawTorso(o, R, rig);
      drawHalfCape(o, R, rig, 'front');

      // Sculpted neck column connecting torso/gorget to head
      const neckCol = R.hasHelmet && !R.visorLifted && R.expression !== 'damaged' ? P.IDEN_UNDERSUIT : P.SKIN_IDEN;
      const neckSh = R.hasHelmet && !R.visorLifted && R.expression !== 'damaged' ? P.INK_BLACK : P.SKIN_IDEN_SHADOW;
      cel(o, R, limbPath([rig.neck[0], rig.neck[1] + 6], [rig.head[0], rig.head[1] + 18], 11, 10), neckCol, neckSh, { off: 4, lw: 0.9 });

      if (R.hasHelmet) drawHelmet(o, R, rig.head[0], rig.head[1], 1.0, false);
      else drawUnmaskedFace(o, R, rig.head[0], rig.head[1], 1.0, false);

      if (!rig.handsBehind) {
        drawBentArmAndGauntlet(o, R, rig, 1);
      } else if (R.isArmored) {
        // Re-draw shoulder pauldrons over torso edge so they sit cleanly on the shoulders
        for (const sIdx of [0, 1]) {
          if (isProf && sIdx === 0) continue;
          const sh = rig.sh[sIdx];
          const sg = sIdx === 0 ? -1 : 1;
          const pPoly = poly([
            [sh[0] - sg * 10, sh[1] - 11],
            [sh[0] + sg * 13, sh[1] - 7],
            [sh[0] + sg * 15, sh[1] + 10],
            [sh[0] + sg * 4, sh[1] + 16],
            [sh[0] - sg * 10, sh[1] + 8],
          ]);
          cel(o, R, pPoly, P.SYSTEM_WHITE, P.SYSTEM_SILVER, { off: 5, hi: P.PURE_WHITE, lw: 0.85 });
          strokePath(o, (q) => { q.moveTo(sh[0] - sg * 4, sh[1] + 3); q.lineTo(sh[0] + sg * 10, sh[1] + 3); }, P.WARDEN_CRIMSON, 2.2, 0.92);
        }
      }
      if (rig.holdingTablet) drawHeldTablet(o, R, rig.ha[0], rig.ha[1]);
      if (rig.holdingHelmet) drawHeldHelmet(o, R, rig.ha[0]);

      // One-sided fading rim light along the lit/rim side shoulder & head only
      const kSide = keySideSign(R);
      const L = R.light || {};
      if (R.rimSide !== 'none' && (L.rimIntensity ?? 0) > 0.05) {
        const rimX = R.rimSide === 'right' ? rig.sh[1][0] + 6 : rig.sh[0][0] - 6;
        const rimY = R.rimSide === 'right' ? rig.sh[1][1] : rig.sh[0][1];
        drawFadingRim(
          o,
          R,
          [
            [rimX, rimY - 6],
            [rimX + (R.rimSide === 'right' ? 6 : -6), rimY + 18],
            [rimX, rimY + 48],
          ],
          1.8,
          L.rim || P.ROOT_CYAN_PALE,
          0.55 * L.rimIntensity,
          0
        );
      }
      if ((L.keyIntensity ?? 1) > 0.05) {
        const keySh = kSide < 0 ? rig.sh[0] : rig.sh[1];
        drawFadingRim(
          o,
          R,
          [
            [rig.neck[0] + kSide * 14, rig.neck[1] + 8],
            [lerp(rig.neck[0], keySh[0], 0.55), keySh[1] - 6],
            [keySh[0] + kSide * 10, keySh[1] + 4],
          ],
          1.8,
          L.key || P.HEAT_AMBER,
          0.42 * (L.keyIntensity ?? 1),
          0.05
        );
      }
    }

    if (R.isWet && !R.d.noEffects) {
      drawRainOnSurface(o, { x: -46, y: -440, w: 92, h: 420 }, { t: R.t, seed: R.seed, count: 16, wetness: 0.85 });
    }
    o.restore();
  });

  if (!R.d.noEffects) drawDeflectedRain(c, R, 94);
}

// ───────────────────────── Public API ─────────────────────────
export function getAnchors(opts = {}) {
  const R = resolveIden(opts);
  const s = resolveDrawScale(opts);
  const xform = ([lx, ly]) => [R.x + lx * s * R.facing, R.y + ly * s];

  if (R.view === 'cu') {
    return {
      leftPalm: xform([-110, 0]),
      rightPalm: xform([110, 0]),
      visor: xform([0, -270]),
      mouth: xform([0, -220]),
      scar: xform([18, -194]),
      weaponMuzzle: xform([110, 0]),
      dryCircleCenter: xform([0, 0]),
    };
  }

  const rig = projectPose(R);
  const dx1 = rig.ha[1][0] - rig.el[1][0];
  const dy1 = rig.ha[1][1] - rig.el[1][1];
  const len1 = Math.hypot(dx1, dy1) || 1;
  const ux1 = dx1 / len1;
  const uy1 = dy1 / len1;

  const dx0 = rig.ha[0][0] - rig.el[0][0];
  const dy0 = rig.ha[0][1] - rig.el[0][1];
  const len0 = Math.hypot(dx0, dy0) || 1;
  const ux0 = dx0 / len0;
  const uy0 = dy0 / len0;

  const rightPalmLocal = [rig.ha[1][0] + ux1 * 9, rig.ha[1][1] + uy1 * 9];
  const leftPalmLocal = [rig.ha[0][0] + ux0 * 9, rig.ha[0][1] + uy0 * 9];
  const muzzleLocal = rig.lanceActive
    ? [rightPalmLocal[0] + ux1 * 86, rightPalmLocal[1] + uy1 * 86]
    : rightPalmLocal;

  return {
    leftPalm: xform(leftPalmLocal),
    rightPalm: xform(rightPalmLocal),
    visor: xform([rig.head[0] + (R.view === 'front' ? 0 : 8), rig.head[1] - 2]),
    mouth: xform([rig.head[0] + (R.view === 'front' ? 0 : 6), rig.head[1] + 16]),
    scar: xform([rig.neck[0] + 5, rig.neck[1] - 8]),
    weaponMuzzle: xform(muzzleLocal),
    dryCircleCenter: xform([0, 0]),
  };
}

export function draw(ctx, opts = {}) {
  const scale = resolveDrawScale(opts);
  if (!(scale > 0)) return;
  const R = resolveIden(opts);
  R.lw = Math.max(2.1, 1.05 / scale);
  R.lwK = R.lw / 2.4;

  const prevFill = ctx.fillStyle;
  const prevStroke = ctx.strokeStyle;
  ctx.save();
  try {
    withDofBlur(ctx, opts.width ?? R.width, opts.height ?? R.height, R.dof, (c) => {
      c.save();
      c.translate(R.x, R.y);
      c.scale(scale * R.facing, scale);
      if (R.view === 'cu' || R.view === 'macro' || R.view.startsWith('macro_')) {
        const [bw, bh] = META.baseSize;
        c.beginPath();
        c.rect(-bw * 2.2, -bh * 1.25, bw * 4.4, bh * 1.5);
        c.clip();
      }
      drawBody(c, R, scale);
      c.restore();
    });
  } finally {
    ctx.restore();
    ctx.fillStyle = prevFill;
    ctx.strokeStyle = prevStroke;
  }
}
