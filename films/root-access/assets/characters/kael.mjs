/**
 * P1 Character Asset: KAEL (काएल), 12–15, Street Courier Kid.
 * 0.82x reference height, child proportions, oversized jacket + frayed triangle rag poncho,
 * messy dark hair, glowing neck port, fractal burn/cyan scars, and countdown/KEY readout anchor.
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
  drawSilhouettePass,
} from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'kael',
  name: 'Kael (काएल) — Street Kid',
  category: 'characters',
  priority: 'P1',
  anchor: [0.5, 1.0],
  baseSize: [185, 352],
  views: ['3/4', 'front', 'profile', 'back', 'top', 'macro'],
  states: [
    'burning_orange',
    'cooled_cyan',
    'key_progress',
    'urgent_timer',
  ],
  poses: [
    'stand_idle',
    'sit_huddle',
    'corner_cower',
    'dangling_lifted',
    'slump_pillar',
    'carried_limp',
    'hug_knees',
    'kneel_frozen',
    'kneel_splash_water',
    'stand_dawn',
  ],
  expressions: [
    'terrified',
    'fear',
    'pain_convulse',
    'crying',
    'shaken_awed',
    'ashamed_downcast',
    'determined',
    'earnest_hope',
  ],
  defaultView: '3/4',
  defaultState: 'burning_orange',
  defaultPose: 'stand_idle',
  defaultExpression: 'terrified',
  episodes: ['EP02', 'EP03', 'EP04', 'EP06', 'EP07', 'EP08', 'EP09', 'EP10'],
  p2States: ['saved_cyan', 'dawn_apprentice'],
  extraViews: [
    'cu',
    'macro_hand_clutch_neck',
    'macro_neck_burn_fractal',
    'macro_neck_port_timer',
    'macro_wrist_grip',
    'macro_hand_receive',
  ],
  sheetExpressions: [
    'fear',
    'crying',
    'determined',
    'pain_convulse',
    'shaken_awed',
    'ashamed_downcast',
    'earnest_hope',
    'scared_wide',
    'terrified',
  ],
  sheetMacros: [
    { view: 'macro_neck_port_timer', state: 'cooled_cyan', label: 'macro / neck_port_timer (cyan)' },
    { view: 'macro_neck_port_timer', state: 'urgent_timer', label: 'macro / neck_port_timer (urgent)' },
    { view: 'macro_neck_port_timer', state: 'key_progress', label: 'macro / neck_port_timer (key)' },
    { view: 'macro_neck_burn_fractal', state: 'burning_orange', label: 'macro / neck_burn_fractal (burn)' },
    { view: 'macro_neck_burn_fractal', state: 'cooled_cyan', label: 'macro / neck_burn_fractal (cooled)' },
    { view: 'macro_hand_clutch_neck', state: 'burning_orange', label: 'macro / hand_clutch_neck' },
    { view: 'macro_wrist_grip', state: 'saved_cyan', label: 'macro / wrist_grip' },
    { view: 'macro_hand_receive', state: 'dawn_apprentice', label: 'macro / hand_receive' },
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
const ALL_POSES = [...META.poses];
const ALL_EXPRESSIONS = [...META.expressions, 'scared_wide', 'firm_resolved', 'neutral'];

function resolveKael(opts = {}) {
  const o = resolveOpts(opts, META);
  o.view = ALL_VIEWS.includes(opts.view) ? opts.view : META.defaultView;
  o.state = ALL_STATES.includes(opts.state) ? opts.state : META.defaultState;
  o.pose = ALL_POSES.includes(opts.pose) ? opts.pose : META.defaultPose;
  let expr = ALL_EXPRESSIONS.includes(opts.expression) ? opts.expression : META.defaultExpression;
  if (expr === 'firm_resolved') expr = 'determined';
  o.expression = expr;

  const kl = Math.hypot(o.light.keyDir[0], o.light.keyDir[1]) || 1;
  const f = o.facing;
  let rimSide = o.light.rimSide;
  if (f === -1) {
    rimSide = rimSide === 'left' ? 'right' : rimSide === 'right' ? 'left' : rimSide;
  }
  const d = opts.data || {};
  const isDawn = o.state === 'dawn_apprentice' || o.pose === 'stand_dawn';
  const light = isDawn
    ? { ...o.light, rim: d.rimOverride || P.DAWN_SUN_RIM, key: P.DAWN_SUN_RIM }
    : o.light;

  return {
    ...o,
    light,
    kx: (light.keyDir[0] / kl) * f,
    ky: light.keyDir[1] / kl,
    rimSide,
    d,
    lw: 2.5,
    lwK: 1,
    isBurn: o.state === 'burning_orange' && !isDawn,
    isUrgent: o.state === 'urgent_timer',
    isKey: o.state === 'key_progress',
    isSaved: o.state === 'saved_cyan',
    isDawn,
    hood: (opts.hood ?? d.hood) === 'down' ? 'down' : 'up',
    noFrontNeckFx: Boolean(opts.noFrontNeckFx ?? d.noFrontNeckFx),
    noTimerTag: Boolean(opts.noTimerTag ?? d.noTimerTag),
  };
}

// ───────────────────────────── Local Path Helpers (cel/rim/capsule from core.mjs) ─────────────────────────────
const cl = (c, R, add, base, sh, o = {}) => cel(c, R, add, base, sh, { rim: false, ...o });

function poly(pts) {
  return (c) => {
    c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
  };
}

/** Smooth anatomically tapered limb segment with optional mid-curve bend. */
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

/** Continuous two-segment bent limb path (eliminates harsh circular joint seams). */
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
    nmx /= nml; nmy /= nml;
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

const rrect = (x, y, w, h, r) => (c) => { c.roundRect(x, y, w, h, r); };
const circ = (x, y, r) => (c) => {
  c.moveTo(x + r, y);
  c.arc(x, y, r, 0, Math.PI * 2);
};
const ell = (x, y, rx, ry, rot = 0) => (c) => {
  c.moveTo(x + Math.cos(rot) * rx, y + Math.sin(rot) * rx);
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
};

// ───────────────────────────── Rig & Poses (0.82x Val ≈ 344px standing) ─────────────────────────────
// Child proportions: slightly larger head relative to narrow thin shoulders & shorter torso/legs.
const BASE = {
  head: [2, -296],
  neck: [0, -264],
  pelvis: [0, -158],
  sh: [
    [-29, -252],
    [29, -252],
  ],
  el: [
    [-40, -202],
    [40, -202],
  ],
  ha: [
    [-33, -150],
    [33, -150],
  ],
  hip: [
    [-13, -156],
    [13, -156],
  ],
  kn: [
    [-15, -84],
    [15, -84],
  ],
  ft: [
    [-16, 0],
    [18, 0],
  ],
  tilt: 0,
  iron: false,
  lifted: false,
};

const POSES = {
  stand_idle: {},
  sit_huddle: {
    head: [10, -210],
    neck: [4, -180],
    pelvis: [-6, -78],
    sh: [
      [-24, -172],
      [26, -172],
    ],
    el: [
      [-14, -120],
      [34, -122],
    ],
    ha: [
      [14, -108],
      [28, -112],
    ],
    hip: [
      [-14, -76],
      [10, -76],
    ],
    kn: [
      [14, -114],
      [32, -112],
    ],
    ft: [
      [6, -4],
      [26, 0],
    ],
    tilt: 0.14,
  },
  corner_cower: {
    head: [-6, -214],
    neck: [-4, -184],
    pelvis: [-12, -82],
    sh: [
      [-26, -178],
      [22, -174],
    ],
    el: [
      [-24, -138],
      [30, -156],
    ],
    ha: [
      [-4, -196],
      [14, -220],
    ],
    hip: [
      [-16, -82],
      [6, -80],
    ],
    kn: [
      [8, -114],
      [28, -108],
    ],
    ft: [
      [-8, -4],
      [20, 0],
    ],
    tilt: -0.1,
  },
  dangling_lifted: {
    head: [8, -326],
    neck: [2, -296],
    pelvis: [-2, -192],
    sh: [
      [-26, -286],
      [28, -286],
    ],
    el: [
      [-44, -242],
      [42, -264],
    ],
    ha: [
      [-32, -284],
      [20, -288],
    ],
    hip: [
      [-12, -190],
      [12, -190],
    ],
    kn: [
      [-18, -118],
      [16, -110],
    ],
    ft: [
      [-26, -42],
      [12, -32],
    ],
    lifted: true,
  },
  slump_pillar: {
    head: [12, -198],
    neck: [6, -168],
    pelvis: [-10, -70],
    sh: [
      [-24, -162],
      [24, -158],
    ],
    el: [
      [-34, -110],
      [34, -108],
    ],
    ha: [
      [-24, -56],
      [28, -54],
    ],
    hip: [
      [-14, -70],
      [8, -68],
    ],
    kn: [
      [18, -82],
      [38, -74],
    ],
    ft: [
      [46, -10],
      [64, 0],
    ],
    tilt: 0.22,
  },
  carried_limp: {
    head: [-26, -214],
    neck: [-12, -196],
    pelvis: [24, -138],
    sh: [
      [-18, -194],
      [2, -182],
    ],
    el: [
      [-28, -142],
      [8, -126],
    ],
    ha: [
      [-32, -96],
      [6, -78],
    ],
    hip: [
      [20, -138],
      [32, -132],
    ],
    kn: [
      [48, -96],
      [62, -88],
    ],
    ft: [
      [70, -44],
      [84, -36],
    ],
    lifted: true,
  },
  hug_knees: {
    head: [8, -206],
    neck: [2, -176],
    pelvis: [-8, -72],
    sh: [
      [-22, -168],
      [24, -168],
    ],
    el: [
      [-4, -126],
      [34, -126],
    ],
    ha: [
      [22, -110],
      [10, -110],
    ],
    hip: [
      [-14, -72],
      [10, -72],
    ],
    kn: [
      [16, -122],
      [28, -120],
    ],
    ft: [
      [8, -4],
      [20, 0],
    ],
    tilt: 0.16,
  },
  kneel_frozen: {
    head: [6, -236],
    neck: [2, -206],
    pelvis: [-6, -108],
    sh: [
      [-26, -196],
      [26, -196],
    ],
    el: [
      [-34, -148],
      [36, -148],
    ],
    ha: [
      [-20, -114],
      [24, -114],
    ],
    hip: [
      [-14, -108],
      [10, -108],
    ],
    kn: [
      [-22, -12],
      [24, -12],
    ],
    ft: [
      [-48, -4],
      [-2, -4],
    ],
  },
  kneel_splash_water: {
    head: [18, -228],
    neck: [10, -198],
    pelvis: [-10, -104],
    sh: [
      [-22, -188],
      [28, -186],
    ],
    el: [
      [4, -144],
      [52, -148],
    ],
    ha: [
      [26, -112],
      [72, -116],
    ],
    hip: [
      [-16, -104],
      [8, -104],
    ],
    kn: [
      [-24, -12],
      [26, -12],
    ],
    ft: [
      [-52, -4],
      [-4, -4],
    ],
    tilt: 0.18,
  },
  stand_dawn: {
    head: [4, -298],
    el: [
      [-36, -202],
      [52, -214],
    ],
    ha: [
      [-30, -150],
      [74, -218],
    ],
    iron: true,
  },
};

function getRig(pose, view, expr = 'terrified') {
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
    chin: 0,
  };

  // Slight hunch when scared in standing pose; upright stance when determined/dawn
  const isScared = ['terrified', 'fear', 'ashamed_downcast', 'pain_convulse', 'crying', 'scared_wide'].includes(expr);
  const isBrave = pose === 'stand_dawn' || ['determined', 'earnest_hope'].includes(expr);
  if (pose === 'stand_idle' && isScared && !isBrave) {
    r.head[1] += 5;
    r.head[0] += 2;
    r.neck[1] += 3;
    r.sh[0][1] -= 2;
    r.sh[1][1] -= 2;
    r.chin = 3;
  } else if (isBrave) {
    r.head[1] -= 2;
    r.chin = 0;
  }

  const wf = view === 'profile' ? 0.45 : view === '3/4' ? 0.86 : 1;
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
      r.ha[i][0] += dx * 0.6;
    }
    if (view === 'profile') squash(r.kn, 0.6);
  }
  if (view === 'front' || view === 'back') {
    r.head[0] *= 0.35;
    r.neck[0] *= 0.35;
  }
  return r;
}

// ───────────────────────────── Fractal Burn, Port & Countdown Timer ─────────────────────────────
function portTheme(R) {
  if (R.isBurn) {
    return {
      col: P.HEAT_ORANGE,
      core: P.HEAT_WHITE_HOT,
      vein: P.HEAT_ORANGE,
      dim: P.HEAT_EMBER,
      timer: null,
    };
  }
  if (R.isUrgent) {
    return {
      col: P.ALERT_RED,
      core: P.HEAT_WHITE_HOT,
      vein: P.ROOT_CYAN_DIM,
      dim: P.ALERT_RED,
      timer: R.d.timer || '00:00:29',
    };
  }
  if (R.isKey) {
    return {
      col: P.ROOT_CYAN,
      core: P.ROOT_CYAN_PALE,
      vein: P.ROOT_CYAN,
      dim: P.ROOT_CYAN_DIM,
      timer: null,
      progress: clamp01(R.d.progress ?? 0.68),
    };
  }
  if (R.isSaved) {
    return {
      col: P.ROOT_CYAN_PALE,
      core: P.PURE_WHITE,
      vein: P.ROOT_CYAN,
      dim: P.ROOT_CYAN_DIM,
      timer: R.d.timer || '00:00:03',
    };
  }
  if (R.isDawn) {
    return {
      col: P.ROOT_CYAN,
      core: P.ROOT_CYAN_PALE,
      vein: P.ROOT_CYAN_DIM,
      dim: P.ROOT_CYAN_DIM,
      timer: R.d.timer || '00:00:03',
    };
  }
  // cooled_cyan
  return {
    col: P.ROOT_CYAN,
    core: P.ROOT_CYAN_PALE,
    vein: P.ROOT_CYAN_DIM,
    dim: P.ROOT_CYAN_DIM,
    timer: R.d.timer || '01:31:07',
  };
}

function drawFractalVeins(c, R, ox, oy, scale, spreadAngle = 0.6) {
  const th = portTheme(R);
  const pulse = R.isBurn ? 0.82 + 0.18 * Math.sin(R.t * 8.5) : R.isKey ? 0.8 + 0.2 * Math.sin(R.t * 5) : 0.78;
  const rng = mulberry32(hashSeed(R.seed, 'kael_fractals'));

  c.save();
  c.translate(ox, oy);
  c.scale(scale, scale);
  c.lineCap = 'round';
  c.lineJoin = 'round';

  const branches = [
    [[0, 0], [-10, 10], [-24, 22], [-34, 30]],
    [[0, 0], [-4, 14], [-13, 28], [-19, 40]],
    [[-10, 10], [-22, 8], [-34, 15]],
    [[0, 0], [8, -9], [14, -20], [18, -30]],
    [[8, -9], [18, -5], [26, -12]],
    [[-8, 6], [-20, 1], [-30, -5]],
    [[4, 6], [14, 14], [22, 26]],
  ];

  for (let i = 0; i < branches.length; i++) {
    const pts = branches[i];
    const p = pts.map((pt, idx) =>
      idx === 0 ? pt : [pt[0] + (rng() - 0.5) * 3.2 * spreadAngle, pt[1] + (rng() - 0.5) * 3.2 * spreadAngle]
    );
    // Subtle dark heat-charred border under main veins
    c.strokeStyle = hexToRgba(R.isBurn ? P.HEAT_EMBER : P.INK_BLACK, 0.55);
    c.lineWidth = R.isBurn ? 3.8 : 2.5;
    c.beginPath();
    c.moveTo(p[0][0], p[0][1]);
    for (let j = 1; j < p.length; j++) c.lineTo(p[j][0], p[j][1]);
    c.stroke();

    c.strokeStyle = hexToRgba(th.vein, (R.isBurn ? 0.96 : 0.82) * pulse);
    c.lineWidth = R.isBurn ? 2.4 : 1.7;
    c.stroke();

    if (R.isBurn || R.isKey || R.isUrgent) {
      c.strokeStyle = hexToRgba(th.core, 0.78 * pulse);
      c.lineWidth = 0.85;
      c.stroke();
    }
  }
  c.restore();
}

function drawNeckPortSocket(c, R, x, y, radius = 6.5) {
  const th = portTheme(R);
  const pulse = R.isUrgent
    ? Math.floor(R.t * 2.5) % 2 === 0
      ? 1.0
      : 0.45
    : 0.82 + 0.18 * Math.sin(R.t * 6.0);

  drawGlow(c, x, y, radius * 4.2, th.col, (R.isBurn || R.isKey ? 0.9 : 0.72) * pulse);
  drawGlow(c, x, y, radius * 1.9, th.core, 0.55 * pulse);

  fillA(c, circ(x, y, radius * 1.24), P.SKIN_KAEL_SHADOW, 0.75);
  cel(c, R, circ(x, y, radius), P.SCAR_METAL, P.SHOP_STEEL, {
    off: Math.max(2, radius * 0.28),
    hi: P.SYSTEM_SILVER,
    hiA: 0.65,
    lw: 0.68,
    rim: false,
  });
  fillA(c, circ(x, y, radius * 0.65), P.INK_BLACK, 0.94);
  stroke(c, circ(x, y, radius * 0.5), th.col, Math.max(1.2, radius * 0.2), 0.95 * pulse);
  fillA(c, circ(x, y, radius * 0.34), th.col, 0.96 * pulse);
  fillA(c, circ(x, y, radius * 0.18), th.core, 0.98);
}

// Full-body HUD tag placement: small tag just above-right of the neck port (above-left in
// profile, i.e. behind the nape), clear of the face. Returns tag centre + leader start.
function bodyTimerTagPos(portX, portY, view) {
  const dir = view === 'profile' ? -1 : 1;
  return { x: portX + dir * 42, y: portY - 13, lead: [portX + dir * 5, portY - 4], dir };
}

function drawTagLeader(c, R, lead, x, y, dir) {
  const th = portTheme(R);
  const elbowX = x - dir * 24;
  c.save();
  c.strokeStyle = hexToRgba(R.isKey ? P.ROOT_CYAN : th.col, 0.85);
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(lead[0], lead[1]);
  c.lineTo(elbowX, y + 5);
  c.lineTo(x + dir * 20, y + 5);
  c.stroke();
  c.fillStyle = hexToRgba(R.isKey ? P.ROOT_CYAN : th.col, 0.9);
  c.beginPath();
  c.arc(lead[0], lead[1], 1.3, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawPortTimerTag(c, R, x, y, small = true, leader = null) {
  const th = portTheme(R);
  if (leader && (R.isKey || th.timer)) drawTagLeader(c, R, leader.lead, x, y, leader.dir);
  if (R.isKey) {
    // Glowing KEY progress badge right beside port
    const bw = small ? 52 : 156;
    const bh = small ? 14 : 46;
    const prog = th.progress ?? 0.68;
    c.save();
    c.fillStyle = hexToRgba(P.INK_BLACK, 0.88);
    c.strokeStyle = P.ROOT_CYAN;
    c.lineWidth = small ? 1.2 : 2.6;
    c.beginPath();
    c.roundRect(x - bw * 0.5, y - bh * 0.5, bw, bh, small ? 3 : 8);
    c.fill();
    c.stroke();
    c.fillStyle = hexToRgba(P.ROOT_CYAN, 0.85);
    c.fillRect(x - bw * 0.5 + 3, y - bh * 0.5 + 3, (bw - 6) * prog, bh - 6);
    drawSafeText(c, `KEY ${Math.round(prog * 100)}%`, x, y + (small ? 3.5 : 9), {
      s: 1,
      size: small ? 10 : 25,
      color: P.PURE_WHITE,
      strokeColor: P.INK_BLACK,
      strokeWidth: small ? 2.2 : 4.5,
      align: 'center',
    });
    c.restore();
    return;
  }

  if (!th.timer) return;
  c.save();
  if (!small) {
    const bw = 148;
    const bh = 54;
    c.fillStyle = hexToRgba(P.INK_BLACK, 0.88);
    c.strokeStyle = hexToRgba(th.col, 0.92);
    c.lineWidth = 2.4;
    c.beginPath();
    c.roundRect(x - bw * 0.5, y - bh * 0.5, bw, bh, 8);
    c.fill();
    c.stroke();
    drawSafeText(c, 'PORT // TIMER', x, y - 10, {
      s: 1,
      size: 12,
      color: P.SYSTEM_SILVER,
      strokeWidth: 0,
      align: 'center',
    });
    drawSafeText(c, th.timer, x, y + 18, {
      s: 1,
      size: 26,
      color: th.col,
      strokeColor: P.INK_BLACK,
      strokeWidth: 5,
      align: 'center',
    });
  } else {
    drawSafeText(c, th.timer, x, y + (leader ? 3 : 0), {
      s: 1,
      size: leader ? 9.5 : 10.5,
      color: th.col,
      strokeColor: P.INK_BLACK,
      strokeWidth: 3,
      align: 'center',
    });
  }
  c.restore();
}

// ───────────────────────────── V2 Color Palette & Helpers ─────────────────────────────
const COL = {
  skin: () => P.SKIN_KAEL,
  skinLit: () => mixHex(P.SKIN_KAEL, P.PURE_WHITE, 0.14),
  skinHi: () => mixHex(P.SKIN_KAEL, P.HEAT_WHITE_HOT, 0.25),
  skinSh: () => P.SKIN_KAEL_SHADOW,
  hair: () => P.HAIR_KAEL,
  hairSh: () => P.HAIR_KAEL_SHADOW,
  hairHi: () => mixHex(P.HAIR_KAEL, P.PURE_WHITE, 0.32),
  hoodie: () => mixHex(P.INK_BLACK, P.VAL_HOODIE, 0.45),
  hoodieSh: () => mixHex(P.INK_BLACK, P.VAL_HOODIE_SHADOW, 0.72),
  hoodieHi: () => mixHex(P.VAL_HOODIE, P.SYSTEM_SILVER, 0.14),
  poncho: () => P.KAEL_PONCHO,
  ponchoSh: () => P.KAEL_PONCHO_SHADOW,
  ponchoHi: () => mixHex(P.KAEL_PONCHO, P.HEAT_WHITE_HOT, 0.22),
  pants: () => mixHex(P.SHOP_STEEL, P.INK_BLACK, 0.32),
  pantsSh: () => mixHex(P.SHOP_STEEL, P.INK_BLACK, 0.65),
  cuff: () => mixHex(P.KAEL_PONCHO_SHADOW, P.SHOP_STEEL, 0.4),
  cuffSh: () => mixHex(P.KAEL_PONCHO_SHADOW, P.INK_BLACK, 0.45),
  sneakerL: () => mixHex(P.SHOP_STEEL, P.RAIN_MID, 0.28),
  sneakerR: () => mixHex(P.SHOP_RUST, P.COPPER_COLD, 0.38),
  sneakerSole: () => P.SYSTEM_SILVER,
  tape: () => P.SYSTEM_SILVER,
  bandage: () => mixHex(P.SYSTEM_SILVER, P.DAWN_SKY_HORIZON, 0.22),
  bandageSh: () => mixHex(P.LAB_SHADOW, P.SKIN_KAEL_SHADOW, 0.35),
  bag: () => mixHex(P.KAEL_PONCHO_SHADOW, P.SHOP_RUST, 0.35),
  strap: () => mixHex(P.SHOP_STEEL, P.INK_BLACK, 0.35),
  metal: () => P.SYSTEM_SILVER,
};

function sway(R, k, amp = 1, speed = 1.6) {
  return Math.sin(R.t * speed + k * 1.9 + R.seed * 0.3) * amp;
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

function silhouettePass(c, R, scale, bounds, bodyFn) {
  const ow = clamp(2.0 * scale, 1.4, 5.0);
  drawSilhouettePass(c, bounds, ow, P.INK_BLACK, bodyFn, true);
}

// ───────────────────────────── V2 Face, Youthful Eyes & Swept Hair ─────────────────────────────
const HEAD_K = 1.06; // bigger kid head-to-body ratio (~5.6 heads tall at ~340px)

const EXPR = {
  terrified: { open: 1.28, roundEye: true, lidTilt: -0.18, pupil: 0.52, irisScale: 0.78, browLift: 3.2, browIn: 1.1, sweat: true, mouth: 'terrified' },
  fear: { open: 1.22, roundEye: true, lidTilt: -0.14, pupil: 0.58, irisScale: 0.82, browLift: 2.6, browIn: 0.95, sweat: true, mouth: 'fear' },
  scared_wide: { open: 1.34, roundEye: true, lidTilt: -0.1, pupil: 0.46, irisScale: 0.74, browLift: 3.4, browIn: 0.75, sweat: true, mouth: 'terrified' },
  pain_convulse: { open: 0, lidTilt: 0, pupil: 0.7, browLift: -1.0, browIn: -0.9, sweat: true, squeeze: true, mouth: 'clench' },
  crying: { open: 0.82, roundEye: true, lidTilt: -0.28, pupil: 0.95, browLift: 2.8, browIn: 1.3, tears: true, blush: 0.5, lowerLidRaise: 0.25, mouth: 'grief' },
  shaken_awed: { open: 1.15, roundEye: true, lidTilt: 0.04, pupil: 0.92, browLift: 1.5, browIn: 0.2, blush: 0.2, mouth: 'awed' },
  ashamed_downcast: { open: 0.72, lidTilt: -0.16, pupil: 0.9, lookY: 0.35, browLift: -0.4, browIn: 0.7, blush: 0.35, mouth: 'tight' },
  determined: { open: 0.86, lidTilt: 0.1, pupil: 0.88, browLift: -1.1, browIn: -0.25, mouth: 'determined' },
  earnest_hope: { open: 1.08, roundEye: true, lidTilt: 0.08, pupil: 1.04, browLift: 1.2, browIn: 0.15, blush: 0.3, mouth: 'hope' },
  neutral: { open: 0.96, roundEye: true, lidTilt: 0.02, pupil: 0.92, browLift: 0, browIn: 0, mouth: 'flat' },
};

const FACE = {
  front: { eyes: [[-12.2, 0.5, 1], [12.2, 0.5, 1]], nose: 0, mouth: 0, ear: [[-23.5, 3], [23.5, 3]] },
  '3/4': { eyes: [[-7.2, 0.5, 1], [15.0, 0.5, 0.82]], nose: 8.5, mouth: 6.5, ear: [[-22.5, 3.5]] },
  profile: { eyes: [[15.0, 0.5, 0.62]], nose: 26, mouth: 21, ear: [[-6, 4]] },
};

function facePath(view) {
  if (view === 'profile') {
    return (cc) => {
      cc.moveTo(-14, -27);
      cc.quadraticCurveTo(13, -31, 21, -14);
      cc.quadraticCurveTo(24, -6, 24, -2);
      cc.quadraticCurveTo(26, 4, 28.5, 9.5);
      cc.lineTo(24.5, 12.5);
      cc.quadraticCurveTo(25.5, 16.5, 23.5, 18.5);
      cc.quadraticCurveTo(21.5, 23, 17, 25);
      cc.quadraticCurveTo(12, 27, 6, 26);
      cc.quadraticCurveTo(-4, 22, -10, 15);
      cc.quadraticCurveTo(-16, 4, -14, -27);
      cc.closePath();
    };
  }
  if (view === '3/4') {
    return (cc) => {
      cc.moveTo(-22, -18);
      cc.quadraticCurveTo(4, -26, 23, -16);
      cc.quadraticCurveTo(27, -8, 26, -1);
      cc.quadraticCurveTo(26.5, 7, 23, 12);
      cc.quadraticCurveTo(19, 21, 10, 25.5);
      cc.quadraticCurveTo(5, 27, 0, 26);
      cc.quadraticCurveTo(-11, 22, -19.5, 12);
      cc.quadraticCurveTo(-24.5, 0, -22, -18);
      cc.closePath();
    };
  }
  return (cc) => {
    cc.moveTo(-24, -18);
    cc.quadraticCurveTo(0, -28, 24, -18);
    cc.quadraticCurveTo(26.5, -3, 24.5, 8);
    cc.quadraticCurveTo(20, 21, 6.5, 25.5);
    cc.quadraticCurveTo(0, 27, -6.5, 25.5);
    cc.quadraticCurveTo(-20, 21, -24.5, 8);
    cc.quadraticCurveTo(-26.5, -3, -24, -18);
    cc.closePath();
  };
}

function buildTousledHairPath(locks, R, basePts) {
  return (cc) => {
    cc.moveTo(basePts[0][0], basePts[0][1]);
    for (let i = 0; i < locks.length; i++) {
      const [bx, by, tx, ty, cx, cy, cx2, cy2] = locks[i];
      const wob = sway(R, i, 0.7, 2.0);
      cc.quadraticCurveTo(cx + wob * 0.45, cy, tx + wob, ty);
      cc.quadraticCurveTo(cx2 + wob * 0.35, cy2, bx, by);
    }
    for (let i = 1; i < basePts.length; i++) cc.lineTo(basePts[i][0], basePts[i][1]);
    cc.closePath();
  };
}

function hairLayers(view, R) {
  // Soft messy ash-silver hair in rounded tousled locks (NOT sharp spiky triangles)
  const back = view === 'back';
  const prof = view === 'profile';
  const cx = prof ? 1 : 0;
  const cy = -10;
  const rx = prof ? 26 : 28;
  const ry = 28;
  if (back) {
    const backLocks = [
      [-24, -1, -33, 12, -31, 5, -28, 12],
      [-23, -15, -34, -4, -31, -8, -30, -14],
      [-14, -27, -27, -22, -23, -19, -22, -26],
      [0, -32, -10, -34, -7, -30, -4, -35],
      [15, -28, 9, -34, 12, -31, 16, -32],
      [25, -16, 26, -24, 24, -22, 27, -18],
    ];
    const frontLocks = [
      [-19, -2, -26, 9, -24, 4, -22, 8],
      [-18, -16, -27, -10, -24, -12, -23, -16],
      [-7, -27, -15, -29, -12, -26, -10, -30],
      [9, -28, 5, -32, 7, -29, 10, -31],
      [21, -18, 22, -22, 20, -21, 23, -19],
    ];
    return {
      backFn: buildTousledHairPath(backLocks, R, [[-18, 12], [0, 17], [22, 13], [24, -4]]),
      frontFn: buildTousledHairPath(frontLocks, R, [[-14, 10], [0, 14], [20, 8], [22, -12]]),
      cx, cy, rx, ry,
    };
  }
  if (prof) {
    const backLocks = [
      [-18, -3, -29, 10, -26, 4, -23, 9],
      [-18, -16, -31, -6, -27, -9, -26, -15],
      [-7, -28, -21, -24, -17, -21, -16, -28],
      [9, -31, -2, -34, 3, -30, 6, -34],
      [20, -23, 14, -31, 17, -28, 20, -27],
    ];
    const frontLocks = [
      [-14, -5, -23, 5, -20, 1, -18, 4],
      [-14, -17, -24, -12, -21, -14, -19, -17],
      [-1, -28, -10, -30, -7, -27, -5, -31],
      [14, -25, 10, -29, 12, -26, 14, -28],
    ];
    return {
      backFn: buildTousledHairPath(backLocks, R, [[-14, 12], [-2, 12], [6, -6], [20, -18], [22, -28]]),
      frontFn: buildTousledHairPath(frontLocks, R, [[-12, 8], [-2, 10], [5, -6], [18, -16], [20, -26]]),
      cx, cy, rx, ry,
    };
  }
  const backLocks = [
    [-24, -2, -32, 11, -30, 5, -27, 10],
    [-24, -15, -33, -5, -31, -8, -29, -14],
    [-14, -28, -25, -24, -22, -20, -20, -27],
    [2, -32, -8, -35, -5, -31, -2, -36],
    [16, -28, 12, -34, 14, -31, 17, -32],
    [26, -14, 28, -22, 25, -20, 28, -17],
  ];
  const frontLocks = [
    [-20, -4, -26, 6, -24, 1, -22, 5],
    [-19, -16, -27, -11, -24, -12, -23, -16],
    [-7, -27, -14, -30, -11, -26, -10, -30],
    [8, -29, 4, -33, 6, -30, 9, -32],
    [22, -19, 23, -24, 21, -22, 23, -21],
  ];
  return {
    backFn: buildTousledHairPath(backLocks, R, [[-20, 8], [-16, 12], [22, 10], [27, -4]]),
    frontFn: buildTousledHairPath(frontLocks, R, [[-18, 2], [-14, 6], [18, 4], [25, -8]]),
    cx, cy, rx, ry,
  };
}

function hairFringePath(view, R) {
  // Soft parted messy ash-silver fringe (curved/tousled strands, not sharp triangles)
  const w = (s) => sway(R, 20 + s, 0.5, 2.2);
  if (view === 'profile') {
    return (cc) => {
      cc.moveTo(-8, -33);
      cc.quadraticCurveTo(10, -35, 23, -27);
      cc.quadraticCurveTo(26, -16, 22, -9 + w(1));
      cc.quadraticCurveTo(19, -13, 17, -17);
      cc.quadraticCurveTo(15, -9, 12, -6 + w(2));
      cc.quadraticCurveTo(9, -13, 8, -18);
      cc.quadraticCurveTo(-1, -18, -10, -22);
      cc.closePath();
    };
  }
  if (view === '3/4') {
    return (cc) => {
      cc.moveTo(-24, -15);
      cc.quadraticCurveTo(-22, -6, -19, -4 + w(1));
      cc.quadraticCurveTo(-16, -11, -13, -15);
      cc.quadraticCurveTo(-9, -6, -6, -4 + w(2));
      cc.quadraticCurveTo(-3, -11, -1, -14);
      cc.quadraticCurveTo(3, -3, 5, -1 + w(3));
      cc.quadraticCurveTo(8, -10, 9, -14);
      cc.quadraticCurveTo(14, -6, 17, -5 + w(4));
      cc.quadraticCurveTo(20, -10, 21, -13);
      cc.quadraticCurveTo(25, -7, 27, -6 + w(5));
      cc.quadraticCurveTo(28, -20, 24, -27);
      cc.quadraticCurveTo(6, -37, -18, -33);
      cc.closePath();
    };
  }
  return (cc) => {
    cc.moveTo(-25, -15);
    cc.quadraticCurveTo(-23, -6, -20, -5 + w(1));
    cc.quadraticCurveTo(-17, -11, -15, -15);
    cc.quadraticCurveTo(-11, -6, -8, -5 + w(2));
    cc.quadraticCurveTo(-5, -11, -3, -14);
    cc.quadraticCurveTo(0, -3, 2, -1 + w(3));
    cc.quadraticCurveTo(5, -10, 6, -14);
    cc.quadraticCurveTo(10, -6, 13, -5 + w(4));
    cc.quadraticCurveTo(16, -11, 18, -14);
    cc.quadraticCurveTo(22, -6, 24, -6 + w(5));
    cc.quadraticCurveTo(27, -17, 23, -27);
    cc.quadraticCurveTo(0, -37, -24, -27);
    cc.closePath();
  };
}

function drawEye2(c, R, ex, ey, k, E, wK, side, detail) {
  // Larger, rounder 15yo street-kid anime eyes — NO orange eye-ring
  const w = 11.4 * wK;
  const open = Math.max(0, E.open ?? 0.96);
  const h = 8.4 * Math.min(1.45, open);
  const tilt = (E.lidTilt ?? 0) * 2.6;
  const lw = Math.max(0.5, 0.55 * k);
  const inX = ex - side * w;
  const outX = ex + side * w;

  if (open < 0.08) {
    stroke(c, (cc) => {
      cc.moveTo(outX, ey - 3.6);
      cc.lineTo(inX + side * 1.2, ey);
      cc.lineTo(outX, ey + 3.6);
    }, P.INK_BLACK, 1.9 * lw, 1);
    return;
  }

  const topY = ey - h * 1.26;
  const upper = (cc) => {
    cc.moveTo(inX, ey + 0.8);
    cc.quadraticCurveTo(ex + side * w * 0.06, topY + tilt, outX + side * 1.1, ey - 1.4 + tilt * 0.35);
  };
  const lower = (cc) => {
    cc.quadraticCurveTo(ex + side * w * 0.1, ey + h * 0.98 - (E.lowerLidRaise ?? 0) * 2.4, inX, ey + 0.8);
  };
  const sclera = (cc) => { upper(cc); lower(cc); cc.closePath(); };
  fillA(c, sclera, mixHex(P.SYSTEM_WHITE, P.SKIN_KAEL, 0.05), 1);

  withCleanCtx(c, (cc) => {
    cc.beginPath();
    sclera(cc);
    cc.clip();
    const lx = (E.lookX ?? 0) * 2.4;
    const ix = ex + side * 0.25 + lx;
    const iy = ey - 0.1 + (E.lookY ?? 0) * 2.0;
    const ir = 6.3 * (E.irisScale ?? 1) * Math.min(1, wK + 0.18);

    // 2-tone warm hazel-brown iris (no orange eye-ring)
    const g = cc.createLinearGradient(ix, iy - ir, ix, iy + ir);
    g.addColorStop(0, P.INK_BLACK);
    g.addColorStop(0.45, mixHex(P.INK_BLACK, P.COPPER_COLD, 0.58));
    g.addColorStop(1, mixHex(P.COPPER_COLD, P.KAEL_PONCHO, 0.55));
    cc.fillStyle = g;
    cc.beginPath();
    cc.ellipse(ix, iy, ir * 0.94, ir, 0, 0, Math.PI * 2);
    cc.fill();

    if (detail) {
      cc.strokeStyle = hexToRgba(P.KAEL_PONCHO, 0.38);
      cc.lineWidth = ir * 0.05;
      for (let q = 0; q < 10; q++) {
        const a = (q / 10) * Math.PI * 2;
        cc.beginPath();
        cc.moveTo(ix + Math.cos(a) * ir * 0.45, iy + Math.sin(a) * ir * 0.5);
        cc.lineTo(ix + Math.cos(a) * ir * 0.82, iy + Math.sin(a) * ir * 0.86);
        cc.stroke();
      }
    }

    // dark pupil
    cc.fillStyle = P.INK_BLACK;
    cc.beginPath();
    cc.arc(ix, iy, ir * 0.42 * (E.pupil ?? 1), 0, Math.PI * 2);
    cc.fill();

    // upper lid shadow across top of eye
    cc.fillStyle = hexToRgba(P.SKIN_KAEL_SHADOW, 0.26);
    cc.beginPath();
    cc.rect(ex - w - 2, topY - 4, w * 2 + 4, h * 0.38 + 1.2);
    cc.fill();

    // two crisp white catchlights
    cc.fillStyle = P.PURE_WHITE;
    cc.beginPath();
    cc.arc(ix + ir * 0.38, iy - ir * 0.38, ir * 0.27, 0, Math.PI * 2);
    cc.fill();
    cc.globalAlpha = 0.9;
    cc.beginPath();
    cc.arc(ix - ir * 0.34, iy + ir * 0.42, ir * 0.15, 0, Math.PI * 2);
    cc.fill();
  });

  // upper lash line
  withCleanCtx(c, (cc) => {
    cc.beginPath();
    upper(cc);
    cc.lineTo(outX + side * 3.4, ey - 2.2 + tilt * 0.35);
    cc.lineTo(outX + side * 0.6, ey - 0.1 + tilt * 0.35);
    cc.quadraticCurveTo(ex + side * w * 0.06, topY + 1.8 + tilt, inX + side * 0.5, ey + 1.1);
    cc.closePath();
    cc.fillStyle = P.INK_BLACK;
    cc.fill();
    cc.strokeStyle = P.INK_BLACK;
    cc.lineWidth = 1.1 * lw;
    cc.lineJoin = 'round';
    cc.stroke();
  });

  // subtle lower lash outer-third accent + lid crease
  stroke(c, (cc) => {
    cc.moveTo(outX + side * 0.5, ey - 0.1);
    cc.quadraticCurveTo(ex + side * w * 0.42, ey + h * 0.92, ex + side * w * 0.12, ey + h * 0.9);
  }, P.INK_BLACK, 0.45 * lw, 0.52);
  stroke(c, (cc) => {
    cc.moveTo(ex - side * w * 0.25, topY - 1.5);
    cc.quadraticCurveTo(ex + side * w * 0.42, topY - 2.2, outX + side * 1.1, ey - 2.4);
  }, P.SKIN_KAEL_SHADOW, 0.6 * lw, 0.72);
}

function drawBrow2(c, ex, ey, k, E, wK, side, lw) {
  const inner = ex - side * 8.2 * wK;
  const outer = ex + side * 9.0 * wK;
  const lift = -(E.browLift ?? 0) * 0.65;
  const inDrop = (E.browIn ?? 0) * 2.8;
  const yi = ey - 11.4 + lift - inDrop;
  const yo = ey - 12.0 + lift * 0.55 + inDrop * 0.35;
  const th = 1.9;
  const path = (cc) => {
    cc.moveTo(inner, yi);
    cc.quadraticCurveTo((inner + outer) / 2, Math.min(yi, yo) - 1.2, outer, yo);
    cc.lineTo(outer - side * 0.5, yo + th * 0.55);
    cc.quadraticCurveTo((inner + outer) / 2, Math.min(yi, yo) + th - 0.5, inner, yi + th);
    cc.closePath();
  };
  const browCol = mixHex(P.HAIR_KAEL_SHADOW, P.INK_BLACK, 0.32);
  fillA(c, path, browCol, 1);
  stroke(c, path, browCol, 0.35 * lw, 1);
}

function drawMouth2(c, mx, my, E, lw) {
  const m = E.mouth || 'flat';
  const ink = (f, w = 1) => stroke(c, f, P.INK_BLACK, w * lw, 1);
  const lipSh = mixHex(P.SKIN_KAEL_SHADOW, P.BLOOD_DARK, 0.22);
  const openShape = (wd, ht, down = 0, teeth = true) => {
    const f = (cc) => {
      cc.moveTo(mx - wd, my + down);
      cc.quadraticCurveTo(mx, my - ht * 0.3, mx + wd, my + down);
      cc.quadraticCurveTo(mx, my + ht * 1.35, mx - wd, my + down);
      cc.closePath();
    };
    fillA(c, f, mixHex(P.INK_BLACK, P.BLOOD_DARK, 0.32), 1);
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
  if (m === 'terrified') openShape(4.8, 5.4, 0.8, true);
  else if (m === 'fear') openShape(4.0, 4.0, 0.6, false);
  else if (m === 'grief') openShape(4.4, 4.2, 1.4, false);
  else if (m === 'awed') openShape(2.6, 3.6, 0.2, false);
  else if (m === 'clench') {
    fillA(c, rrect(mx - 4.4, my - 1.1, 8.8, 3.0, 1.1), P.SYSTEM_WHITE, 1);
    stroke(c, rrect(mx - 4.4, my - 1.1, 8.8, 3.0, 1.1), P.INK_BLACK, 0.8 * lw, 1);
    ink((cc) => { cc.moveTo(mx - 4.4, my + 0.4); cc.lineTo(mx + 4.4, my + 0.4); }, 0.45);
  } else if (m === 'hope') {
    ink((cc) => { cc.moveTo(mx - 4.2, my); cc.quadraticCurveTo(mx, my + 2.4, mx + 4.4, my - 0.8); }, 1.0);
  } else {
    const wd = m === 'tight' ? 3.2 : m === 'determined' ? 4.2 : 3.8;
    const down = m === 'determined' ? 0.7 : 0.3;
    ink((cc) => { cc.moveTo(mx - wd, my + down); cc.quadraticCurveTo(mx, my - 0.5, mx + wd, my + down); }, m === 'tight' ? 1.15 : 0.95);
  }
  if (!['terrified', 'fear', 'grief', 'awed'].includes(m)) {
    stroke(c, (cc) => { cc.moveTo(mx - 1.6, my + 2.6); cc.lineTo(mx + 1.6, my + 2.6); }, lipSh, 0.85 * lw, 0.5);
  }
}

function drawHairBand(cc, hl, R, a) {
  withCleanCtx(cc, (q) => {
    q.beginPath();
    hl.frontFn(q);
    q.clip();
    q.lineCap = 'round';
    q.strokeStyle = hexToRgba(COL.hairHi(), 0.72 * a);
    q.lineWidth = 2.6;
    for (const [a0, a1] of [[1.12, 1.26], [1.31, 1.47], [1.52, 1.64]]) {
      q.beginPath();
      q.ellipse(hl.cx - 1, hl.cy - 4, hl.rx * 0.82, hl.ry * 0.76, 0, Math.PI * a0, Math.PI * a1);
      q.stroke();
    }
  });
}

function drawHoodCowlBack(c, R, RR, view, kSide) {
  if (view === 'back') {
    const hoodBack = (q) => {
      q.moveTo(-28, 22);
      q.quadraticCurveTo(-34, -4, -30, -28);
      q.quadraticCurveTo(-18, -45, 2, -44);
      q.quadraticCurveTo(24, -42, 31, -24);
      q.quadraticCurveTo(34, -2, 28, 22);
      q.quadraticCurveTo(10, 29, -10, 29);
      q.closePath();
    };
    cl(c, RR, hoodBack, COL.poncho(), COL.ponchoSh(), { off: 6, hi: COL.ponchoHi(), hiA: 0.3, lw: 1.0 });
    // Slouchy hood peak fold & seam
    stroke(c, (q) => {
      q.moveTo(0, -43);
      q.quadraticCurveTo(-5, -24, -2, -4);
      q.quadraticCurveTo(2, 10, 6, 25);
    }, P.INK_BLACK, 0.7 * RR.lw, 0.55);
    stroke(c, (q) => {
      q.moveTo(-20, -18);
      q.quadraticCurveTo(-4, -10, 18, -20);
    }, COL.ponchoSh(), 1.1 * RR.lw, 0.65);
    return;
  }
  const hoodDepth = (q) => {
    if (view === 'profile') {
      q.moveTo(-26, 20);
      q.quadraticCurveTo(-33, -6, -25, -30);
      q.quadraticCurveTo(-8, -44, 15, -38);
      q.quadraticCurveTo(25, -31, 24, -18);
      q.lineTo(-10, 20);
      q.closePath();
    } else {
      q.moveTo(-31, 18);
      q.quadraticCurveTo(-35, -10, -28, -32);
      q.quadraticCurveTo(0, -45, 28, -32);
      q.quadraticCurveTo(35, -10, 31, 18);
      q.quadraticCurveTo(0, 24, -31, 18);
      q.closePath();
    }
  };
  cl(c, RR, hoodDepth, mixHex(COL.ponchoSh(), P.INK_BLACK, 0.42), P.INK_BLACK, { off: 4, rim: false, lw: 0.9 });
}

function drawHoodCowlFront(c, R, RR, view, kSide) {
  const L = R.light || {};
  const hoodRim = (q) => {
    if (view === 'profile') {
      q.moveTo(-26, 22);
      q.quadraticCurveTo(-34, -4, -25, -30);
      q.quadraticCurveTo(-8, -44, 17, -38);
      q.quadraticCurveTo(27, -30, 25, -20);
      q.quadraticCurveTo(10, -29, -6, -24);
      q.quadraticCurveTo(-18, -10, -16, 20);
      q.closePath();
    } else if (view === '3/4') {
      q.moveTo(-31, 21);
      q.quadraticCurveTo(-35, -8, -27, -31);
      q.quadraticCurveTo(0, -45, 27, -31);
      q.quadraticCurveTo(33, -12, 29, 14);
      q.lineTo(24, 12);
      q.quadraticCurveTo(26, -12, 21, -24);
      q.quadraticCurveTo(2, -33, -19, -24);
      q.quadraticCurveTo(-24, -6, -21, 20);
      q.closePath();
    } else {
      q.moveTo(-32, 21);
      q.quadraticCurveTo(-35, -8, -28, -31);
      q.quadraticCurveTo(0, -45, 28, -31);
      q.quadraticCurveTo(35, -8, 32, 21);
      q.lineTo(23, 19);
      q.quadraticCurveTo(25, -8, 20, -24);
      q.quadraticCurveTo(0, -33, -20, -24);
      q.quadraticCurveTo(-25, -8, -23, 19);
      q.closePath();
    }
  };
  cl(c, RR, hoodRim, COL.poncho(), COL.ponchoSh(), { off: 4.5, hi: COL.ponchoHi(), hiA: 0.34, lw: 0.95 });
  // Frayed stitch / fold crease along hood rim
  stroke(c, (q) => {
    if (view === 'profile') {
      q.moveTo(-18, 16);
      q.quadraticCurveTo(-20, -10, -7, -26);
      q.quadraticCurveTo(8, -32, 22, -23);
    } else {
      q.moveTo(-23, 16);
      q.quadraticCurveTo(-26, -8, -19, -25);
      q.quadraticCurveTo(0, -34, 21, -25);
    }
  }, P.INK_BLACK, 0.55 * RR.lw, 0.6);
  if ((L.keyIntensity ?? 1) > 0.05) {
    fillMinusShift(c, hoodRim, -kSide * 2.0, 1.8, hexToRgba(L.key || P.HEAT_AMBER, 0.52 * (L.keyIntensity ?? 1)));
  }
}

function drawHead2(c, R, hc, view, exprName, k = 1, detail = false) {
  const E = EXPR[exprName] || EXPR.terrified;
  const v = view === 'top' ? '3/4' : view;
  const hoodUp = R.hood !== 'down';
  withCleanCtx(c, (cc) => {
    cc.translate(hc[0], hc[1]);
    cc.scale(k, k);
    const lw = Math.max(0.45, 0.6 / Math.sqrt(k));
    const RR = { ...R, lw: (R.lw / k) * (detail ? 1.4 : 1.0), lwK: R.lwK / k };
    const hl = hairLayers(v, R);
    const kSide = keySideSign(R);
    const L = R.light || {};

    if (v === 'back') {
      if (hoodUp) {
        cl(cc, RR, poly([[-9, 14], [9, 14], [8, 29], [-8, 29]]), COL.skin(), COL.skinSh(), { off: 3, lw: 0.8 });
        drawHoodCowlBack(cc, R, RR, 'back', kSide);
        return;
      }
      for (const s of [-1, 1]) cl(cc, RR, ell(s * 24, 4, 4, 6.8), COL.skin(), COL.skinSh(), { off: 1.5, lw: 0.8 });
      cl(cc, RR, poly([[-9, 14], [9, 14], [8, 29], [-8, 29]]), COL.skin(), COL.skinSh(), { off: 3, lw: 0.8 });
      const nape = poly([[-23, -4], [-21, 19 + sway(R, 1, 1)], [-11, 9], [-9, 25 + sway(R, 2, 1.2)], [0, 11], [2, 23 + sway(R, 3, 1.2)], [11, 9], [17, 18 + sway(R, 4, 1)], [23, -4], [0, -20]]);
      cl(cc, RR, nape, COL.hairSh(), COL.hairSh(), { off: 4, lw: 0.9 });
      cl(cc, RR, hl.backFn, COL.hairSh(), mixHex(COL.hairSh(), P.INK_BLACK, 0.4), { off: 5, lw: 0.9 });
      cl(cc, RR, hl.frontFn, COL.hair(), COL.hairSh(), { off: 4, lw: 0.8 });
      drawHairBand(cc, hl, R, 0.95);
      if ((L.keyIntensity ?? 1) > 0.05) {
        fillMinusShift(cc, hl.frontFn, -kSide * 2.2, 2.0, hexToRgba(L.key || P.HEAT_AMBER, 0.72 * (L.keyIntensity ?? 1)));
      }
      if (R.rimSide !== 'none' && (L.rimIntensity ?? 0) > 0.05) {
        fillMinusShift(cc, hl.frontFn, kSide * 1.0, 0.8, hexToRgba(L.rim || P.ROOT_CYAN_PALE, 0.35 * L.rimIntensity));
      }
      return;
    }

    const F = FACE[v] || FACE['3/4'];
    if (hoodUp) {
      drawHoodCowlBack(cc, R, RR, v, kSide);
    } else {
      cl(cc, RR, hl.backFn, COL.hairSh(), mixHex(COL.hairSh(), P.INK_BLACK, 0.4), { off: 5, lw: 0.9 });
      cl(cc, RR, hl.frontFn, COL.hair(), COL.hairSh(), { off: 4, lw: 0.8 });
      if ((L.keyIntensity ?? 1) > 0.05) {
        fillMinusShift(cc, hl.frontFn, -kSide * 2.2, 2.0, hexToRgba(L.key || P.HEAT_AMBER, 0.75 * (L.keyIntensity ?? 1)));
      }
      if (R.rimSide !== 'none' && (L.rimIntensity ?? 0) > 0.05) {
        fillMinusShift(cc, hl.frontFn, kSide * 1.0, 0.8, hexToRgba(L.rim || P.ROOT_CYAN_PALE, 0.35 * L.rimIntensity));
      }
    }

    for (const [ex, ey] of F.ear) {
      if (hoodUp && v !== 'profile') continue;
      cl(cc, RR, ell(ex, ey, 4.0, 6.8), COL.skin(), COL.skinSh(), { off: 1.6, lw: 0.8 });
      stroke(cc, (q) => { q.moveTo(ex + (ex < 0 ? 1 : -1), ey - 2.8); q.quadraticCurveTo(ex + (ex < 0 ? -1.4 : 1.4), ey, ex, ey + 2.8); }, P.SKIN_KAEL_SHADOW, 0.8 * lw, 0.9);
    }

    // Shaped cel shadow on face (no flat vertical split)
    const face = facePath(v);
    cl(cc, RR, face, COL.skinLit(), COL.skinSh(), { off: 3.2, lw: 0.95 });
    withCleanCtx(cc, (q) => {
      q.beginPath();
      face(q);
      q.clip();
      const litS = kSide;
      const shS = -litS;
      fillA(q, (p) => {
        p.moveTo(litS * 28, -28);
        p.lineTo(litS * 2, -23);
        p.quadraticCurveTo(litS * 8, 2, litS * 4, 27);
        p.lineTo(litS * 30, 30);
        p.closePath();
      }, COL.skinHi(), 0.52);
      fillA(q, (p) => {
        p.moveTo(shS * 25, -10);
        p.quadraticCurveTo(shS * 15, 6, shS * 7, 27);
        p.lineTo(shS * 31, 30);
        p.closePath();
      }, P.SKIN_KAEL_SHADOW, 0.58);
      fillA(q, ell(0, -25, 34, hoodUp ? 13 : 9), P.SKIN_KAEL_SHADOW, hoodUp ? 0.44 : 0.32);
      if (E.blush) fillA(q, ell(F.eyes[0][0], 9.5, 6.5, 2.2), P.BLOOD_DARK, E.blush * 0.45);
    });

    for (const [ex, ey, wK] of F.eyes) {
      const side = v === 'front' ? (ex < 0 ? -1 : 1) : ex < F.nose ? -1 : 1;
      drawEye2(cc, RR, ex, ey, k, E, wK, side, detail);
      drawBrow2(cc, ex, ey, k, E, wK, side, lw);
    }

    if (v !== 'profile') {
      const nx = F.nose;
      stroke(cc, (q) => { q.moveTo(nx + 0.5, 3.0); q.lineTo(nx + 1.0, 8.2); }, COL.skinHi(), 1.0 * lw, 0.65);
      stroke(cc, (q) => { q.moveTo(nx + 1.0, 3.5); q.quadraticCurveTo(nx + 2.0, 7.8, nx + 0.8, 10.6); q.lineTo(nx - 1.4, 11.0); }, P.SKIN_KAEL_SHADOW, 0.9 * lw, 0.95);
      fillA(cc, (q) => { q.moveTo(nx + 0.8, 10.6); q.lineTo(nx - 2.2, 11.2); q.lineTo(nx - 0.4, 12.1); q.closePath(); }, P.SKIN_KAEL_SHADOW, 0.55);
    } else {
      fillA(cc, (q) => { q.moveTo(26, 9.5); q.lineTo(23.5, 11.2); q.lineTo(25.5, 11.8); q.closePath(); }, P.SKIN_KAEL_SHADOW, 0.78);
    }

    drawMouth2(cc, F.mouth + (v === 'profile' ? -1 : 0), 17.6, v === 'profile' ? { ...E, mouth: E.mouth === 'terrified' ? 'fear' : E.mouth } : E, lw);
    stroke(cc, (q) => { q.moveTo(F.mouth - 2.2, 23.4); q.quadraticCurveTo(F.mouth, 24.4, F.mouth + 2.2, 23.4); }, P.SKIN_KAEL_SHADOW, 0.65 * lw, 0.5);

    if (E.tears) {
      for (const [ex] of F.eyes) fillA(cc, (q) => { q.moveTo(ex - 1, 6); q.quadraticCurveTo(ex - 2.3, 14, ex - 1, 21); q.quadraticCurveTo(ex + 0.6, 14, ex + 0.6, 6); q.closePath(); }, P.ROOT_CYAN_PALE, 0.72);
    }
    if (E.sweat) fillA(cc, (q) => { q.moveTo(-16.5, -15); q.quadraticCurveTo(-19.5, -8.5, -17, -6.5); q.quadraticCurveTo(-14.5, -8.5, -16.5, -15); q.closePath(); }, P.ROOT_CYAN_PALE, 0.78);

    const fringe = hairFringePath(v, R);
    cl(cc, RR, fringe, COL.hair(), COL.hairSh(), { off: 2.6, lw: 0.75 });
    if (!hoodUp) drawHairBand(cc, hl, R, 1);
    if (hoodUp) drawHoodCowlFront(cc, R, RR, v, kSide);
  });
}

// ───────────────────────────── V2 Street-Kid Body (Hoodie + Poncho + Cargo + Sneakers + Bag) ─────────────────────────────
function drawLeg2(c, R, rig, i, view) {
  const hip = rig.hip[i];
  const kn = rig.kn[i];
  const ft = rig.ft[i];
  const far = view === '3/4' && i === 0 ? 0.93 : 1;
  const ankle = [lerp(kn[0], ft[0], 0.85), lerp(kn[1], ft[1], 0.85)];
  const shortHem = [lerp(hip[0], kn[0], 0.88), lerp(hip[1], kn[1], 0.88)];

  // Teen calf & ankle with real muscle volume tapering from knee to ankle
  cl(c, R, limbPath(kn, ankle, 8.8 * far, 6.2 * far, 0, 1.5), COL.skin(), COL.skinSh(), { off: 3.6, lw: 0.82 });
  // Visible teen knee joint
  cl(c, R, ell(kn[0], kn[1] - 1, 8.2 * far, 8.6 * far), COL.skin(), COL.skinSh(), { off: 2.8, lw: 0.78 });
  stroke(c, (cc) => { cc.moveTo(kn[0] - 4.2 * far, kn[1] - 2); cc.quadraticCurveTo(kn[0], kn[1] + 2.6, kn[0] + 4.2 * far, kn[1] - 2); }, P.INK_BLACK, 0.85, 0.48);
  // Scuffed crew sock
  const sockTop = [lerp(kn[0], ft[0], 0.70), lerp(kn[1], ft[1], 0.70)];
  cl(c, R, limbPath(sockTop, [ft[0], ft[1] - 8], 7.0 * far, 6.6 * far), i === 0 ? P.SYSTEM_SILVER : COL.bandage(), COL.pantsSh(), { off: 2.6, lw: 0.72 });

  // Slightly baggy cargo shorts (~0.5x head width at thigh) with fabric folds ending above the knee
  cl(c, R, limbPath(hip, shortHem, 14.8 * far, 12.6 * far, 0, 1.0), COL.pants(), COL.pantsSh(), { off: 7.2, lw: 0.95 });
  // Subtle fabric fold creases on cargo thigh
  stroke(c, (cc) => {
    const f1 = [lerp(hip[0], shortHem[0], 0.38), lerp(hip[1], shortHem[1], 0.38)];
    const f2 = [lerp(hip[0], shortHem[0], 0.72), lerp(hip[1], shortHem[1], 0.72)];
    cc.moveTo(f1[0] - 8.5 * far, f1[1] - 2);
    cc.quadraticCurveTo(f1[0], f1[1] + 3.2, f1[0] + 7.5 * far, f1[1] - 1);
    cc.moveTo(f2[0] - 7.0 * far, f2[1] - 1);
    cc.quadraticCurveTo(f2[0] + 1, f2[1] + 2.8, f2[0] + 8.0 * far, f2[1] - 1.5);
  }, P.INK_BLACK, 0.85, 0.45);
  if (view !== 'back') {
    const sg = i === 0 ? -1 : 1;
    const px = lerp(hip[0], kn[0], 0.50) + sg * 9.2 * far;
    const py = lerp(hip[1], kn[1], 0.50);
    cl(c, R, rrect(px - 5.2, py - 8.5, 10.4, 16.5, 2.2), COL.pants(), COL.pantsSh(), { off: 2.8, lw: 0.75 });
    stroke(c, (cc) => { cc.moveTo(px - 4.5, py - 3); cc.lineTo(px + 4.5, py - 3); }, P.INK_BLACK, 0.95, 0.72);
  }
  // Frayed/rolled cargo short cuff
  cl(c, R, rrect(shortHem[0] - 13.0 * far, shortHem[1] - 5.5, 26.0 * far, 7.2, 2.2), COL.cuff(), COL.cuffSh(), { off: 3.2, hi: COL.ponchoHi(), hiA: 0.25, lw: 0.85 });

  // Mismatched street sneakers sized to match thicker calves/ankles
  const dir = view === 'profile' ? 1 : i === 0 ? -0.3 : 0.45;
  const fx = ft[0];
  const fy = ft[1];
  const shoe = (cc) => {
    cc.moveTo(fx - 12.5 + dir * 2.5, fy - 15.5);
    cc.quadraticCurveTo(fx - 2.5 + dir * 2.5, fy - 18, fx + 8.5 + dir * 3.8, fy - 14.5);
    cc.quadraticCurveTo(fx + 17.5 + dir * 8.5, fy - 12, fx + 20 + dir * 9.5, fy - 4.2);
    cc.lineTo(fx + 18.5 + dir * 9.5, fy - 1);
    cc.lineTo(fx - 13.5 + dir * 1.5, fy - 1);
    cc.closePath();
  };
  const shoeCol = i === 0 ? COL.sneakerL() : COL.sneakerR();
  cl(c, R, shoe, shoeCol, P.INK_BLACK, { off: 4.5, hi: P.SHOP_STEEL_LIGHT, hiA: 0.28, lw: 0.95 });
  // Scuffed rubber midsole + toe cap
  fillA(c, rrect(fx - 13.5 + dir * 1.5, fy - 4.6, 33 + dir * 8.5, 4.2, 1.6), COL.sneakerSole(), 0.94);
  fillA(c, ell(fx + 14.2 + dir * 7.5, fy - 6.2, 5.5, 3.4), COL.sneakerSole(), 0.88);
  stroke(c, (cc) => { cc.moveTo(fx - 13.5 + dir * 1.5, fy - 0.6); cc.lineTo(fx + 18.5 + dir * 9.5, fy - 0.6); }, P.INK_BLACK, 1.6, 0.95);
  // Duct-tape wrap on the right sneaker (i === 1)
  if (i === 1) {
    cl(c, R, poly([
      [fx + 3.5 + dir * 4.5, fy - 15],
      [fx + 12 + dir * 6, fy - 13.8],
      [fx + 14.5 + dir * 7.2, fy - 1.5],
      [fx + 6 + dir * 5, fy - 1.5],
    ]), COL.tape(), P.SHOP_STEEL, { off: 1.8, lw: 0.8 });
  }
  // Laces
  stroke(c, (cc) => {
    cc.moveTo(fx + 1.2 + dir * 3.5, fy - 14); cc.lineTo(fx + 7.5 + dir * 4.8, fy - 12);
    cc.moveTo(fx + 2.5 + dir * 3.5, fy - 10.8); cc.lineTo(fx + 8.8 + dir * 4.8, fy - 9);
  }, i === 0 ? P.HEAT_AMBER : P.SYSTEM_SILVER, 1.25, 0.85);
}

function drawHand2(c, R, w, dir, near) {
  const ang = Math.atan2(dir[1], dir[0]);
  withCleanCtx(c, (cc) => {
    cc.translate(w[0], w[1]);
    cc.rotate(ang - Math.PI / 2);
    const k = near ? 0.88 : 0.82;
    cc.scale(k, k);
    const palm = (q) => {
      q.moveTo(-5.8, -1);
      q.quadraticCurveTo(-7.2, 6, -5.8, 12.5);
      q.lineTo(5.8, 13);
      q.quadraticCurveTo(7.2, 6, 5.8, -1);
      q.closePath();
    };
    const fingers = [
      [-4.2, 12.5, -0.3, 4.6, 0.7, 8.6],
      [-1.4, 13, -0.2, 4.9, 1.2, 9.2],
      [1.4, 13, 0.0, 4.3, 1.6, 7.9],
      [4.1, 12.5, 0.2, 3.4, 1.7, 6.4],
    ];
    for (const [fx, fy, mdx, mdy, tdx, tdy] of fingers) {
      const fPath = (q) => {
        q.moveTo(fx - 1.35, fy);
        q.quadraticCurveTo(fx + mdx - 1.25, fy + mdy, fx + tdx - 1.0, fy + tdy);
        q.arc(fx + tdx, fy + tdy, 1.1, Math.PI, 0, true);
        q.quadraticCurveTo(fx + mdx + 1.25, fy + mdy, fx + 1.35, fy);
        q.closePath();
      };
      cl(cc, R, fPath, COL.skin(), COL.skinSh(), { off: 1.0, lw: 0.5 });
    }
    cl(cc, R, palm, COL.skin(), COL.skinSh(), { off: 2.0, lw: 0.7 });
    cl(cc, R, capsule([-5.8, 3.0], [-8.4, 10.0], 2.0, 1.4), COL.skin(), COL.skinSh(), { off: 1.0, lw: 0.5 });
  });
}

function drawArm2(c, R, rig, i, view) {
  const sh = rig.sh[i];
  const el = rig.el[i];
  const ha = rig.ha[i];
  const far = view === '3/4' && i === 0 ? 0.93 : 1;
  const dir = [ha[0] - el[0], ha[1] - el[1]];
  const dl = Math.hypot(dir[0], dir[1]) || 1;
  const ux = dir[0] / dl;
  const uy = dir[1] / dl;
  const cuffEnd = [ha[0] - ux * 2.5, ha[1] - uy * 2.5];

  // Skinny-teen arms: slight sleeve upper + elbow joint + tapered forearm to slim wrist
  cl(c, R, limbPath(sh, el, 7.6 * far, 5.6 * far, 0, 0.5), COL.hoodie(), COL.hoodieSh(), { off: 4.2, hi: COL.hoodieHi(), hiA: 0.35, lw: 0.85 });
  const foreCol = i === 1 ? COL.bandage() : COL.skin();
  const foreSh = i === 1 ? COL.bandageSh() : COL.skinSh();
  cl(c, R, limbPath(el, cuffEnd, 5.6 * far, 3.8 * far, 0, 0.5), foreCol, foreSh, { off: 3.4, lw: 0.85 });
  if (i === 1) {
    // Bandaged forearm wrap lines
    for (const u of [0.22, 0.45, 0.68, 0.86]) {
      const bx = lerp(el[0], cuffEnd[0], u);
      const by = lerp(el[1], cuffEnd[1], u);
      stroke(c, (cc) => {
        cc.moveTo(bx - uy * 5.0 * far, by + ux * 5.0 * far);
        cc.lineTo(bx + uy * 5.0 * far + ux * 2.5, by - ux * 5.0 * far + uy * 2.5);
      }, P.INK_BLACK, 0.9, 0.68);
    }
  }
  stroke(c, (cc) => { cc.moveTo(el[0] - 4.0, el[1] - 1.5); cc.quadraticCurveTo(el[0], el[1] + 2.0, el[0] + 4.0, el[1] - 1.2); }, P.INK_BLACK, 0.8, 0.65);

  const kSide = keySideSign(R);
  const isKeyArm = (kSide < 0 && i === 0) || (kSide > 0 && i === 1);
  const L = R.light || {};
  if (isKeyArm && (L.keyIntensity ?? 1) > 0.05) {
    drawFadingRim(c, R, [[sh[0] + (i === 0 ? -9 : 9) * far, sh[1]], [el[0] + (i === 0 ? -8 : 8) * far, el[1]], [lerp(el[0], cuffEnd[0], 0.6) + (i === 0 ? -7 : 7) * far, lerp(el[1], cuffEnd[1], 0.6)]], 2.2, L.key || P.HEAT_AMBER, 0.75 * (L.keyIntensity ?? 1), 0);
  } else if (!isKeyArm && R.rimSide !== 'none' && (L.rimIntensity ?? 0) > 0.05) {
    drawFadingRim(c, R, [[sh[0] + (i === 0 ? -9 : 9) * far, sh[1]], [lerp(sh[0], el[0], 0.35) + (i === 0 ? -8 : 8) * far, lerp(sh[1], el[1], 0.35)]], 1.1, L.rim || P.ROOT_CYAN_PALE, 0.4 * L.rimIntensity, 0);
  }

  drawHand2(c, R, ha, dir, i === 1);

  if (rig.iron && i === 1) {
    c.save();
    c.translate(ha[0] + 4, ha[1] + 2);
    c.rotate(-0.45);
    cl(c, R, rrect(-14, -4, 24, 8, 2), P.COPPER_COLD, P.SHOP_RUST, { off: 2.5, lw: 0.75 });
    cl(c, R, rrect(10, -2.5, 22, 5, 1.5), P.COPPER_BRIGHT, P.COPPER_COLD, { off: 1.8, lw: 0.7 });
    c.restore();
  }
}

function drawTorsoAndBag(c, R, rig, view) {
  const cx = (rig.sh[0][0] + rig.sh[1][0]) * 0.5;
  const py = rig.pelvis[1];
  const sy = (rig.sh[0][1] + rig.sh[1][1]) * 0.5;
  const hoodieBody = poly([
    [rig.sh[0][0] + 2, sy - 4],
    [rig.sh[1][0] - 2, sy - 4],
    [rig.hip[1][0] + 10, py + 8],
    [rig.hip[0][0] - 10, py + 8],
  ]);
  cl(c, R, hoodieBody, COL.hoodie(), COL.hoodieSh(), { off: 8, hi: COL.hoodieHi(), hiA: 0.25, lw: 0.9 });
}

function drawStrapBag(c, R, rig, view) {
  const cx = (rig.sh[0][0] + rig.sh[1][0]) * 0.5;
  const py = rig.pelvis[1];
  const bagSide = view === 'profile' ? -1 : 1;
  const bx = cx + bagSide * 24;
  const by = py + 2;
  cl(c, R, rrect(bx - 12, by - 11, 22, 24, 4), COL.bag(), P.INK_BLACK, { off: 4, hi: P.SHOP_STEEL_LIGHT, hiA: 0.22, lw: 0.9 });
  stroke(c, (cc) => { cc.moveTo(bx - 11, by - 3); cc.lineTo(bx + 9, by - 3); }, P.INK_BLACK, 1.3, 0.85);
  cl(c, R, rrect(bx - 3, by - 5, 5, 5, 1), COL.metal(), P.SHOP_STEEL, { off: 1, lw: 0.55 });
}

function drawPoncho(c, R, rig, view) {
  const cx = (rig.sh[0][0] + rig.sh[1][0]) * 0.5;
  const [s0, s1] = rig.sh;
  const sy = (s0[1] + s1[1]) * 0.5;
  const py = rig.pelvis[1];
  const hemY = py + 16;
  const sw = (k) => sway(R, k, 2.4, 1.8);

  // Oversized faded mustard rag poncho with wide draped shoulders, cloth volume & frayed triangular hem
  const poncho = (q) => {
    q.moveTo(s0[0] - 12, s0[1] + 2);
    q.quadraticCurveTo(cx, sy - 10, s1[0] + 12, s1[1] + 2);
    q.quadraticCurveTo(s1[0] + 28, py - 18, cx + 52 + sw(1), hemY - 12);
    q.lineTo(cx + 38 + sw(2), hemY + 2);
    q.lineTo(cx + 25 + sw(2), hemY - 13);
    q.lineTo(cx + 12 + sw(3), hemY + 8);
    q.lineTo(cx + 1 + sw(3), hemY - 10);
    q.lineTo(cx - 12 + sw(4), hemY + 9);
    q.lineTo(cx - 24 + sw(4), hemY - 11);
    q.lineTo(cx - 38 + sw(5), hemY + 3);
    q.lineTo(cx - 52 + sw(5), hemY - 13);
    q.quadraticCurveTo(s0[0] - 28, py - 18, s0[0] - 12, s0[1] + 2);
    q.closePath();
  };
  cl(c, R, poncho, COL.poncho(), COL.ponchoSh(), { off: 10, hi: COL.ponchoHi(), hiA: 0.4, g: [cx, sy + 20, 120], lw: 0.95 });

  // Inner drape shadow near hem so poncho reads with 3D volume
  withCleanCtx(c, (q) => {
    q.beginPath();
    poncho(q);
    q.clip();
    fillA(q, rrect(cx - 60, hemY - 24, 120, 34, 4), COL.ponchoSh(), 0.42);
  });

  // Crossbody strap (visible dark webbing with ink border + metal buckle)
  if (view !== 'back') {
    const strapPath = (cc) => {
      cc.moveTo(s0[0] + 5, s0[1] - 1);
      cc.quadraticCurveTo(cx + 5, sy + 38, rig.hip[1][0] + 16, py - 2);
    };
    stroke(c, strapPath, P.INK_BLACK, 6.2, 0.92);
    stroke(c, strapPath, COL.strap(), 4.0, 0.95);
    cl(c, R, rrect(cx - 1, sy + 28, 7, 7, 1.5), COL.metal(), P.SHOP_STEEL, { off: 1.5, lw: 0.55 });
  } else if (R.hood === 'down') {
    // Bunched mustard poncho hood draped down upper back when hood:'down'
    const backHood = (q) => {
      q.moveTo(rig.neck[0] - 24, rig.neck[1] + 2);
      q.quadraticCurveTo(rig.neck[0], rig.neck[1] + 40, rig.neck[0] + 24, rig.neck[1] + 2);
      q.quadraticCurveTo(rig.neck[0], rig.neck[1] + 14, rig.neck[0] - 24, rig.neck[1] + 2);
      q.closePath();
    };
    cl(c, R, backHood, COL.poncho(), COL.ponchoSh(), { off: 4, lw: 0.85 });
  }

  // Draped poncho cloth folds
  stroke(c, (cc) => {
    cc.moveTo(cx + 10, sy + 14);
    cc.quadraticCurveTo(cx + 20, py - 16, cx + 22 + sw(2), hemY - 12);
    cc.moveTo(cx - 14, sy + 16);
    cc.quadraticCurveTo(cx - 22, py - 14, cx - 22 + sw(4), hemY - 11);
  }, P.INK_BLACK, 1.0, 0.52);

  const kSide = keySideSign(R);
  const L = R.light || {};
  if ((L.keyIntensity ?? 1) > 0.05) {
    const sh = kSide < 0 ? s0 : s1;
    drawFadingRim(c, R, [[rig.neck[0] + kSide * 10, rig.neck[1] + 6], [lerp(rig.neck[0], sh[0], 0.55), sh[1] - 1], [sh[0] + kSide * 9, sh[1] + 10]], 2.2, L.key || P.HEAT_AMBER, 0.78 * (L.keyIntensity ?? 1), 0.1);
  }
}

function drawNeck2(c, R, rig, view) {
  const nx = rig.neck[0];
  const ny = rig.neck[1];
  cl(c, R, poly([[nx - 8, ny - 16], [nx + 8, ny - 16], [nx + 9, ny + 8], [nx - 9, ny + 8]]), COL.skin(), COL.skinSh(), { off: 2.8, lw: 0.8 });
  cl(c, R, poly([[nx - 19, ny - 3], [nx - 4, ny + 7], [nx + 18, ny + 3], [nx + 21, ny + 13], [nx - 21, ny + 13]]), COL.hoodie(), COL.hoodieSh(), { off: 3.5, lw: 0.85 });
  const portX = nx + (view === 'back' ? 2 : view === 'profile' ? -4 : 11);
  const portY = ny - 6;
  if (!(R.noFrontNeckFx && view !== 'back')) drawFractalVeins(c, R, portX, portY, 0.42, 0.55);
  if (view === 'back') {
    drawNeckPortSocket(c, R, portX, portY, 5.2);
  }
  return [portX, portY];
}

function drawFigure2(c, R, scale) {
  const view = R.view === 'top' ? '3/4' : R.view;
  const rig = getRig(R.pose, view, R.expression);
  const top = rig.head[1] - 60;
  if (!rig.lifted) drawSoftShadow(c, rig.pelvis[0] * 0.4, 0, 56, 11, 0.52, P.INK_BLACK);

  const legForward = ['sit_huddle', 'corner_cower', 'hug_knees', 'kneel_frozen', 'kneel_splash_water'].includes(R.pose);
  let portPos = [rig.neck[0] + 11, rig.neck[1] - 6];

  silhouettePass(c, R, scale, [-160, top - 30, 160, 24], (o) => {
    if (view === 'back') {
      drawLeg2(o, R, rig, 0, view);
      drawLeg2(o, R, rig, 1, view);
      drawArm2(o, R, rig, 0, view);
      drawArm2(o, R, rig, 1, view);
      drawTorsoAndBag(o, R, rig, view);
      drawPoncho(o, R, rig, view);
      portPos = drawNeck2(o, R, rig, view);
      drawHead2(o, R, [rig.head[0], rig.head[1] + rig.chin * 0.4], 'back', R.expression, HEAD_K);
      return;
    }
    drawLeg2(o, R, rig, 0, view);
    if (!legForward) drawLeg2(o, R, rig, 1, view);
    if (view === '3/4' || view === 'profile') drawArm2(o, R, rig, 0, view);
    drawTorsoAndBag(o, R, rig, view);
    drawPoncho(o, R, rig, view);
    if (view !== 'back') drawStrapBag(o, R, rig, view);
    if (legForward) drawLeg2(o, R, rig, 1, view);
    if (view === 'front') drawArm2(o, R, rig, 0, view);
    drawArm2(o, R, rig, 1, view);
    portPos = drawNeck2(o, R, rig, view);
    drawHead2(o, R, [rig.head[0], rig.head[1] + rig.chin * 0.5], view, R.expression, HEAD_K);
  });

  const th = portTheme(R);
  if (!(R.noFrontNeckFx && view !== 'back')) drawGlow(c, portPos[0], portPos[1], 24, th.col, R.isBurn ? 0.65 : 0.45);
  const tagPos = bodyTimerTagPos(portPos[0], portPos[1], view === 'back' ? 'back' : view === 'profile' ? 'profile' : '3/4');
  if (!R.noTimerTag) drawPortTimerTag(c, R, tagPos.x, tagPos.y, true, tagPos);

  if (R.isBurn) {
    const srng = mulberry32(hashSeed(R.seed, 'kael_sizzle'));
    for (let i = 0; i < 5; i++) {
      const u = (R.t * 0.65 + srng()) % 1;
      const sx = portPos[0] + 6 + Math.sin(R.t * 4 + i) * 8;
      const sy = portPos[1] - u * 40;
      fillA(c, circ(sx, sy, 4 + u * 8), u < 0.4 ? P.HEAT_AMBER : P.SYSTEM_SILVER, (1 - u) * 0.3);
    }
  }
}

// ───────────────────────────── Top-Down View (EP02–EP03 / EP09) ─────────────────────────────
function drawTopView(c, R) {
  drawSoftShadow(c, 0, -162, 118, 72, 0.48, P.INK_BLACK);
  c.save();
  c.translate(0, -172);
  c.scale(1.85, 1.85);
  // Triangle poncho spread from above
  const ponchoTop = (cc) => {
    cc.moveTo(0, -68);
    cc.lineTo(74, 24);
    cc.lineTo(18, 62);
    cc.lineTo(-22, 48);
    cc.lineTo(-70, 20);
    cc.closePath();
  };
  cel(c, R, ponchoTop, P.KAEL_PONCHO, P.KAEL_PONCHO_SHADOW, {
    off: 10,
    hi: R.isBurn ? P.HEAT_ORANGE : P.SYSTEM_SILVER,
    hiA: 0.28,
  });
  // Hood or messy ash-silver crown from above
  cel(c, R, circ(0, -14, 28), R.hood === 'down' ? P.HAIR_KAEL : P.KAEL_PONCHO, R.hood === 'down' ? P.HAIR_KAEL_SHADOW : P.KAEL_PONCHO_SHADOW, { off: 7 });
  // Port & fractal burn glowing on right shoulder/neck from top
  drawFractalVeins(c, R, 18, 12, 1.1);
  drawNeckPortSocket(c, R, 18, 12, 7.8);
  drawPortTimerTag(c, R, 26, -14, true);
  c.restore();
}

// ───────────────────────────── Macro Sub-Draws (Fill Panel) ─────────────────────────────
function macroBg(c, R, colA, colB) {
  c.save();
  const g = c.createRadialGradient(0, -190, 20, 0, -190, 300);
  g.addColorStop(0, colA);
  g.addColorStop(1, P.RAIN_BG);
  c.fillStyle = g;
  c.fillRect(-340, -450, 680, 580);
  if (colB) {
    const g2 = c.createLinearGradient(-240, -420, 240, 80);
    g2.addColorStop(0, hexToRgba(colB, 0.22));
    g2.addColorStop(1, hexToRgba(colB, 0));
    c.fillStyle = g2;
    c.fillRect(-340, -450, 680, 580);
  }
  c.restore();
}

function drawKaelSkinTex(c, x, y, w, h, seed, count = 36) {
  const rng = mulberry32(hashSeed(seed, 'kael_skin_tex'));
  for (let k = 0; k < count; k++) {
    const px = x + rng() * w;
    const py = y + rng() * h;
    fillA(c, circ(px, py, 0.55 + rng() * 0.8), P.SKIN_KAEL_SHADOW, 0.08 + rng() * 0.08);
  }
}

function drawMacroNeckPortTimer(c, R, mode) {
  const th = portTheme(R);
  macroBg(c, R, P.RAIN_MID, th.col);
  const skinHi = mixHex(P.SKIN_KAEL, P.HEAT_WHITE_HOT, 0.24);
  drawGlow(c, -22, -195, 165, th.col, 0.28);

  // Sculpted 12yo jawline, thin neck, collarbone & shoulder slope
  const neckShape = (cc) => {
    cc.moveTo(-142, -352);
    cc.lineTo(28, -352);
    cc.quadraticCurveTo(38, -248, 86, -152);
    cc.lineTo(154, -96);
    cc.lineTo(-168, -86);
    cc.closePath();
  };
  cel(c, R, neckShape, P.SKIN_KAEL, P.SKIN_KAEL_SHADOW, {
    off: 20,
    g: [-30, -210, 130],
    hi: R.isBurn ? P.HEAT_ORANGE : skinHi,
    hiA: R.isBurn ? 0.3 : 0.26,
    rimW: 4,
  });

  c.save();
  c.beginPath();
  neckShape(c);
  c.clip();
  // Cast jaw shadow, neck tendon & collarbone contour + skin texture
  fillA(c, ell(-44, -330, 110, 40), P.SKIN_KAEL_SHADOW, 0.58);
  stroke(c, (cc) => { cc.moveTo(-48, -310); cc.quadraticCurveTo(-18, -220, 4, -128); }, P.SKIN_KAEL_SHADOW, 4.5, 0.5);
  stroke(c, (cc) => { cc.moveTo(-18, -138); cc.quadraticCurveTo(38, -118, 98, -112); }, P.SKIN_KAEL_SHADOW, 3.2, 0.45);
  drawKaelSkinTex(c, -130, -320, 220, 210, R.seed, 56);
  c.restore();

  // Messy tousled hair wisps top-left with highlight band
  const hairPath = (cc) => {
    cc.moveTo(-168, -368);
    cc.lineTo(44, -368);
    cc.lineTo(18, -290);
    cc.lineTo(-22, -304);
    cc.lineTo(-66, -248);
    cc.lineTo(-108, -282);
    cc.lineTo(-168, -262);
    cc.closePath();
  };
  cel(c, R, hairPath, P.HAIR_KAEL, P.INK_BLACK, { off: 12, hi: P.SHOP_STEEL_LIGHT, hiA: 0.28 });
  stroke(c, (cc) => { cc.moveTo(-130, -325); cc.quadraticCurveTo(-55, -342, 18, -312); }, P.SHOP_STEEL_LIGHT, 3.4, 0.42);

  // Oversized jacket collar peeking beneath ragged triangle poncho
  cel(
    c,
    R,
    (cc) => {
      cc.moveTo(-240, -148);
      cc.quadraticCurveTo(-18, -94, 240, -152);
      cc.lineTo(255, -40);
      cc.lineTo(-255, -40);
      cc.closePath();
    },
    P.VAL_HOODIE_SHADOW,
    P.INK_BLACK,
    { off: 14, hi: P.SYSTEM_SILVER, hiA: 0.14 }
  );
  const ponchoCollar = (cc) => {
    cc.moveTo(-240, -128);
    cc.quadraticCurveTo(-18, -74, 240, -136);
    cc.lineTo(260, 60);
    cc.lineTo(-260, 60);
    cc.closePath();
  };
  cel(c, R, ponchoCollar, P.KAEL_PONCHO, P.KAEL_PONCHO_SHADOW, { off: 18, hi: th.col, hiA: 0.24, rimW: 4 });
  stroke(c, (cc) => { cc.moveTo(-180, -108); cc.quadraticCurveTo(-20, -64, 185, -114); }, P.INK_BLACK, 2.4, 0.55);

  // Branching fractal scars + large machined neck port socket with bloom
  const px = -26;
  const py = -194;
  drawFractalVeins(c, R, px, py, 2.8, 0.8);
  drawNeckPortSocket(c, R, px, py, 23);
  for (let a = 0; a < 6; a++) {
    const ang = a * (Math.PI / 3);
    fillA(c, circ(px + Math.cos(ang) * 18.5, py + Math.sin(ang) * 18.5, 1.5), P.SYSTEM_SILVER, 0.78);
  }

  if (mode === 'hand_clutch') {
    // Scraped wet fingers clutching over burning orange port (EP02 S01)
    cel(c, R, limbPath([150, -72], [30, -166], 24, 19, -4, 2), P.SKIN_KAEL, P.SKIN_KAEL_SHADOW, { off: 10, hi: skinHi });
    const fgs = [
      [[26, -184], [-28, -218], 11],
      [[34, -164], [-22, -190], 10],
      [[40, -142], [-8, -162], 10],
    ];
    for (const [a, b, r] of fgs) {
      cel(c, R, limbPath(a, b, r, r * 0.82, 1.5), P.SKIN_KAEL, P.SKIN_KAEL_SHADOW, { off: 5, hi: skinHi });
    }
    drawGlow(c, px, py, 86, P.HEAT_ORANGE, 0.78);
  } else {
    // Diegetic HUD callout leader + Timer or KEY progress readout cleanly in upper-right space (>=28px at 1080w)
    stroke(
      c,
      (cc) => {
        cc.moveTo(px + 20, py - 18);
        cc.lineTo(px + 34, py - 58);
        cc.lineTo(px + 44, py - 58);
      },
      th.col,
      2.8,
      0.9
    );
    fillA(c, circ(px + 20, py - 18, 3.2), th.core, 0.95);
    drawPortTimerTag(c, R, 42, -252, false);
  }

  drawRainOnSurface(c, { x: -160, y: -330, w: 320, h: 320 }, { t: R.t, seed: R.seed, count: 24 });
}

function drawMacroNeckBurnFractal(c, R) {
  const th = portTheme(R);
  macroBg(c, R, R.isBurn ? P.SHOP_RUST : P.RAIN_MID, th.col);
  const skinHi = mixHex(P.SKIN_KAEL, P.HEAT_WHITE_HOT, 0.24);

  // Diagonal right neck-to-shoulder/collarbone slope (collar pulled down/aside to expose burn)
  const shoulderSkin = (cc) => {
    cc.moveTo(-165, -355);
    cc.lineTo(18, -355);
    cc.quadraticCurveTo(32, -255, 118, -172);
    cc.lineTo(165, -135);
    cc.lineTo(165, -40);
    cc.lineTo(-165, -40);
    cc.closePath();
  };
  cel(c, R, shoulderSkin, P.SKIN_KAEL, P.SKIN_KAEL_SHADOW, {
    off: 22,
    g: [-20, -210, 140],
    hi: R.isBurn ? P.HEAT_ORANGE : skinHi,
    hiA: R.isBurn ? 0.34 : 0.24,
    rimW: 4,
  });

  // Subsurface thermal erythema / cooled scar halo + skin texture clipped inside shoulder
  c.save();
  c.beginPath();
  shoulderSkin(c);
  c.clip();
  const bx = -12;
  const by = -212;
  const flushCol = R.isBurn ? P.WARDEN_CRIMSON : R.isUrgent ? P.ALERT_RED : P.ROOT_CYAN_DIM;
  const g = c.createRadialGradient(bx, by, 10, bx, by, 145);
  g.addColorStop(0, hexToRgba(R.isBurn ? P.HEAT_ORANGE : flushCol, R.isBurn ? 0.56 : 0.42));
  g.addColorStop(0.55, hexToRgba(flushCol, 0.24));
  g.addColorStop(1, hexToRgba(flushCol, 0));
  c.fillStyle = g;
  c.fillRect(-170, -360, 340, 320);

  stroke(c, (cc) => { cc.moveTo(-36, -155); cc.quadraticCurveTo(35, -135, 128, -138); }, P.SKIN_KAEL_SHADOW, 4.0, 0.52);
  drawKaelSkinTex(c, -150, -340, 300, 270, R.seed + 17, 68);
  c.restore();

  // Messy hair edge top-left & torn poncho edge pushed low on bottom-left
  cel(
    c,
    R,
    (cc) => {
      cc.moveTo(-165, -365);
      cc.lineTo(24, -365);
      cc.lineTo(-14, -304);
      cc.lineTo(-68, -276);
      cc.lineTo(-118, -302);
      cc.lineTo(-165, -274);
      cc.closePath();
    },
    P.HAIR_KAEL,
    P.INK_BLACK,
    { off: 10, hi: R.isBurn ? P.HEAT_ORANGE : P.SHOP_STEEL_LIGHT, hiA: 0.35 }
  );
  cel(
    c,
    R,
    (cc) => {
      cc.moveTo(-220, -135);
      cc.quadraticCurveTo(-40, -96, 185, -62);
      cc.lineTo(220, 60);
      cc.lineTo(-220, 60);
      cc.closePath();
    },
    P.KAEL_PONCHO,
    P.KAEL_PONCHO_SHADOW,
    { off: 16, hi: th.col, hiA: 0.22 }
  );

  // Multi-tier branching dendritic burn fractals crawling across neck & shoulder
  const px = -14;
  const py = -218;
  const pulse = R.isBurn ? 0.84 + 0.16 * Math.sin(R.t * 9.0) : 0.8;
  const trunks = [
    [[0, 0], [22, 16], [52, 34], [88, 48], [122, 66]],
    [[22, 16], [36, 44], [58, 72], [74, 102]],
    [[52, 34], [76, 20], [108, 18]],
    [[0, 0], [-18, 26], [-34, 58], [-58, 86]],
    [[-18, 26], [-48, 32], [-78, 44]],
    [[0, 0], [10, -24], [24, -52], [38, -76]],
    [[10, -24], [34, -28], [58, -40]],
    [[0, 0], [-24, -14], [-52, -24], [-78, -22]],
  ];
  c.save();
  c.translate(px, py);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (let i = 0; i < trunks.length; i++) {
    const pts = trunks[i];
    const trace = (cc) => {
      cc.moveTo(pts[0][0], pts[0][1]);
      for (let j = 1; j < pts.length; j++) cc.lineTo(pts[j][0], pts[j][1]);
    };
    stroke(c, trace, R.isBurn ? P.HEAT_EMBER : P.INK_BLACK, 8.2, 0.55);
    stroke(c, trace, th.vein, 4.4, 0.94 * pulse);
    stroke(c, trace, th.core, 1.7, 0.88 * pulse);
  }
  c.restore();

  drawGlow(c, px + 26, py + 24, 130, th.col, (R.isBurn ? 0.52 : 0.36) * pulse);
  drawNeckPortSocket(c, R, px, py, 19);

  // Sizzling steam puffs rising off active orange burn
  if (R.isBurn) {
    const srng = mulberry32(hashSeed(R.seed, 'kael_macro_steam'));
    for (let i = 0; i < 8; i++) {
      const u = (R.t * 0.55 + srng()) % 1;
      const sx = px + 10 + i * 11 + Math.sin(R.t * 3.8 + i) * 10;
      const sy = py + 15 - u * 110;
      fillA(c, circ(sx, sy, 8 + u * 16), u < 0.35 ? P.HEAT_AMBER : P.SYSTEM_SILVER, (1 - u) * 0.28);
    }
  }
  drawRainOnSurface(c, { x: -160, y: -340, w: 320, h: 320 }, { t: R.t, seed: R.seed + 5, count: 22 });
}

function drawMacroWristGrip(c, R) {
  macroBg(c, R, P.ECLIPSE_BLACK, P.VOID_CONE);
  // Thin muddy child arm & wrist from left, gripped gently by Courier's grey wool sleeve & pale hand (EP06 S12)
  cel(c, R, limbPath([-150, -140], [34, -184], 20, 16, -2, 1.5), P.SKIN_KAEL, P.SKIN_KAEL_SHADOW, { off: 8 });
  drawKaelSkinTex(c, -130, -195, 160, 60, R.seed, 28);
  // Faint cyan scar vein on Kael's forearm
  stroke(c, (cc) => { cc.moveTo(-110, -150); cc.lineTo(-40, -166); }, P.ROOT_CYAN, 2.6, 0.78);
  stroke(c, (cc) => { cc.moveTo(-110, -150); cc.lineTo(-40, -166); }, P.ROOT_CYAN_PALE, 1.0, 0.75);
  // Courier grey wool sleeve entering from right
  cel(c, R, limbPath([150, -310], [44, -220], 34, 30), P.COURIER_SLEEVE, P.COURIER_SLEEVE_SHADOW, { off: 12, hi: P.VOID_DUST, hiA: 0.22 });
  // Pale scarred Courier fingers wrapping around Kael's small wrist
  cel(c, R, ell(12, -182, 28, 22, 0.2), P.COURIER_SKIN, P.SKIN_IDEN_SHADOW, { off: 8 });
  cel(c, R, limbPath([10, -206], [-18, -160], 11, 9.5), P.COURIER_SKIN, P.SKIN_IDEN_SHADOW, { off: 5 });
  cel(c, R, limbPath([28, -202], [4, -158], 11, 9.5), P.COURIER_SKIN, P.SKIN_IDEN_SHADOW, { off: 5 });
}

function drawMacroHandReceive(c, R) {
  macroBg(c, R, R.isDawn ? P.DAWN_SKY_TOP : P.DRAIN_MOSS, R.isDawn ? P.DAWN_SUN_RIM : P.HEAT_AMBER);
  // Kael's dirty hesitant palm open upward receiving soldering iron (EP10) or ration bar (EP06)
  cel(c, R, limbPath([-145, -70], [-28, -135], 20, 17), P.SKIN_KAEL, P.SKIN_KAEL_SHADOW, { off: 8 });
  cel(c, R, ell(8, -148, 40, 26, -0.15), P.SKIN_KAEL, P.SKIN_KAEL_SHADOW, { off: 8 });
  drawKaelSkinTex(c, -80, -170, 120, 50, R.seed + 9, 26);
  for (const [fx, fy] of [
    [48, -158],
    [56, -144],
    [48, -130],
  ]) {
    cel(c, R, limbPath([22, fy + 6], [fx, fy], 8, 6.8), P.SKIN_KAEL, P.SKIN_KAEL_SHADOW, { off: 4 });
  }
  // Object resting into palm: soldering iron in dawn_apprentice, silver ration bar otherwise
  if (R.isDawn) {
    c.save();
    c.translate(10, -182);
    c.rotate(-0.28);
    cel(c, R, (cc) => cc.roundRect(-70, -14, 84, 28, 8), P.COPPER_COLD, P.SHOP_RUST, { off: 6, hi: P.COPPER_BRIGHT, hiA: 0.35 });
    cel(c, R, (cc) => cc.roundRect(14, -7, 74, 14, 4), P.COPPER_BRIGHT, P.COPPER_COLD, {
      off: 4,
      hi: P.HEAT_WHITE_HOT,
      hiA: 0.5,
    });
    drawGlow(c, 84, 0, 32, P.DAWN_SUN_RIM, 0.35);
    c.restore();
  } else {
    cel(c, R, (cc) => cc.roundRect(-24, -205, 88, 46, 7), P.SYSTEM_SILVER, P.SHOP_STEEL, {
      off: 8,
      hi: P.PURE_WHITE,
      hiA: 0.65,
    });
  }
}

// ───────────────────────────── V2 Close-Up (reuses drawHead2 at k = 2.85) ─────────────────────────────
const CU_K = 2.85;
const CU_HEAD = [0, -186];
const KAEL_CU_PORT_Y = -98;

function drawCU2(c, R, scale) {
  const cuView = R.d.cuView === 'front' ? 'front' : R.d.cuView === 'profile' ? 'profile' : '3/4';
  const k = CU_K;
  const hc = [CU_HEAD[0] + (cuView === '3/4' ? -6 : 0), CU_HEAD[1]];
  const th = portTheme(R);

  // Backdrop gradient
  withCleanCtx(c, (cc) => {
    const g = cc.createRadialGradient(hc[0] + 55, hc[1] - 20, 20, hc[0], hc[1], 360);
    g.addColorStop(0, applyFogColor(mixHex(P.RAIN_LIGHT, R.isBurn ? P.HEAT_ORANGE : th.col, 0.16), R.light));
    g.addColorStop(1, P.RAIN_BG);
    cc.fillStyle = g;
    cc.fillRect(-340, -450, 680, 580);
  });

  const portX = cuView === 'front' ? 24 : 21;
  const portY = KAEL_CU_PORT_Y;

  if (R.noFrontNeckFx) {
    withCleanCtx(c, (cc) => {
      cc.globalCompositeOperation = 'lighter';
      drawGlow(cc, 38, portY, 34, th.col, R.isBurn ? 0.42 : 0.28);
    });
  }

  silhouettePass(c, R, scale, [-240, -420, 240, 20], (o) => {
    // Sloped kid shoulders with oversized hoodie + frayed poncho + single cyan accent strip
    const shY = -36;
    const shoulders = (q) => {
      q.moveTo(-132, 20);
      q.quadraticCurveTo(-110, shY - 8, -48, shY - 34);
      q.lineTo(48, shY - 34);
      q.quadraticCurveTo(110, shY - 8, 132, 20);
      q.closePath();
    };
    cl(o, R, shoulders, COL.hoodie(), COL.hoodieSh(), { off: 16, hi: COL.hoodieHi(), hiA: 0.35, lw: 1.2 });

    // Frayed rain poncho draped over shoulders
    const poncho = (q) => {
      q.moveTo(-124, 20);
      q.quadraticCurveTo(-104, shY - 6, -46, shY - 30);
      q.quadraticCurveTo(0, shY - 12, 46, shY - 30);
      q.quadraticCurveTo(104, shY - 6, 124, 20);
      q.closePath();
    };
    cl(o, R, poncho, COL.poncho(), COL.ponchoSh(), { off: 14, hi: COL.ponchoHi(), hiA: 0.35, lw: 1.2 });

    // Crossbody strap
    const cuStrap = (q) => { q.moveTo(-58, shY - 26); q.quadraticCurveTo(-8, -10, 48, 20); };
    stroke(o, cuStrap, P.INK_BLACK, 16, 0.92);
    stroke(o, cuStrap, COL.strap(), 11, 0.95);

    const kSide = keySideSign(R);
    const L = R.light || {};
    if ((L.keyIntensity ?? 1) > 0.05) {
      drawFadingRim(o, R, [[kSide * 48, shY - 32], [kSide * 104, shY - 10], [kSide * 126, 12]], 3.6, L.key || P.HEAT_AMBER, 0.8 * (L.keyIntensity ?? 1), 0);
    }
    if (R.rimSide !== 'none' && (L.rimIntensity ?? 0) > 0.05) {
      drawFadingRim(o, R, [[-kSide * 48, shY - 32], [-kSide * 96, shY - 14]], 1.6, L.rim || P.ROOT_CYAN_PALE, 0.38 * L.rimIntensity, 0);
    }

    // Neck + bunched hoodie collar (pulled aside on right so port & burn veins are clear)
    cl(o, R, poly([[-28, -138], [28, -138], [34, -64], [-34, -64]]), COL.skin(), COL.skinSh(), { off: 10, lw: 1.1 });
    cl(o, R, poly([[-62, -78], [-12, -54], [52, -62], [60, -34], [-66, -34]]), COL.hoodie(), COL.hoodieSh(), { off: 10, lw: 1.1 });

    if (!R.noFrontNeckFx) {
      // Fractal burn veins wrapping from back of neck (socket itself is at the nape, hidden from front)
      drawFractalVeins(o, R, portX, portY, 0.95, 0.6);
    }

    // Shared v2 head at k = 2.85
    drawHead2(o, R, hc, cuView, R.expression, k, true);
  });

  if (!R.noFrontNeckFx) {
    // Additive port glow + HUD timer tag outside silhouettePass
    drawGlow(c, portX, portY, 48, th.col, R.isBurn ? 0.65 : 0.45);
    const tagPos = { x: portX + 64, y: portY - 26, lead: [portX + 10, portY - 8], dir: 1 };
    drawPortTimerTag(c, R, tagPos.x, tagPos.y, true, tagPos);
  }

  drawRainOnSurface(c, { x: -110, y: -330, w: 220, h: 320 }, { t: R.t, seed: R.seed + 3, count: 16, wetness: 0.5 });
}

// ───────────────────────────── Public API ─────────────────────────────
export function draw(ctx, opts = {}) {
  const scale = resolveDrawScale(opts);
  if (!(scale > 0)) return;
  const R = resolveKael(opts);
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
          m = R.isBurn
            ? 'hand_clutch_neck'
            : R.isUrgent
            ? 'neck_burn_fractal'
            : R.isSaved
            ? 'wrist_grip'
            : R.isDawn
            ? 'hand_receive'
            : 'neck_port_timer';
        }
        if (m === 'hand_clutch_neck') drawMacroNeckPortTimer(c, R, 'hand_clutch');
        else if (m === 'neck_burn_fractal') drawMacroNeckBurnFractal(c, R);
        else if (m === 'wrist_grip') drawMacroWristGrip(c, R);
        else if (m === 'hand_receive') drawMacroHandReceive(c, R);
        else drawMacroNeckPortTimer(c, R, 'timer');
      } else if (R.view === 'top') {
        drawTopView(c, R);
      } else if (R.view === 'cu') {
        drawCU2(c, R, scale);
      } else {
        drawFigure2(c, R, scale);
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
  const R = resolveKael(opts);
  const s = resolveDrawScale(opts);
  const tf = (p) => [R.x + p[0] * s * R.facing, R.y + p[1] * s];

  if (R.view === 'macro' || R.view.startsWith('macro_')) {
    const portPos = tf([-26, -194]);
    return {
      head: tf([0, -310]),
      eyeL: tf([-10, -310]),
      eyeR: tf([10, -310]),
      mouth: tf([0, -280]),
      neckPort: portPos,
      port: portPos,
      timer: tf([52, -252]),
      collarTag: tf([0, -135]),
      handL: tf([-28, -135]),
      handR: tf([28, -168]),
      wristR: tf([12, -182]),
      feet: tf([0, 0]),
    };
  }

  if (R.view === 'cu') {
    const cv = R.d.cuView === 'front' ? 'front' : R.d.cuView === 'profile' ? 'profile' : '3/4';
    const F = FACE[cv];
    const hc = [CU_HEAD[0] + (cv === '3/4' ? -6 : 0), CU_HEAD[1]];
    const e0 = F.eyes[0];
    const e1 = F.eyes[F.eyes.length - 1];
    const portLocal = [cv === 'front' ? 24 : 21, KAEL_CU_PORT_Y];
    return {
      head: tf(hc),
      eyeL: tf([hc[0] + e0[0] * CU_K, hc[1] + e0[1] * CU_K]),
      eyeR: tf([hc[0] + e1[0] * CU_K, hc[1] + e1[1] * CU_K]),
      mouth: tf([hc[0] + F.mouth * CU_K, hc[1] + 18.2 * CU_K]),
      neckPort: tf(portLocal),
      port: tf(portLocal),
      timer: tf([portLocal[0] + 64, portLocal[1] - 26]),
      collarTag: tf([0, -64]),
      handL: tf([-95, 0]),
      handR: tf([95, 0]),
      wristR: tf([85, -10]),
      chest: tf([0, -34]),
      feet: tf([0, 0]),
    };
  }

  const view = R.view === 'top' ? '3/4' : R.view;
  const rig = getRig(R.pose, view, R.expression);
  const hc = [rig.head[0], rig.head[1] + rig.chin * 0.5];
  const F = FACE[view] || FACE['3/4'];
  const eyeOff = view === 'back' ? [[-12.2, 0.5], [12.2, 0.5]] : [F.eyes[0], F.eyes[F.eyes.length - 1]];
  const portLocal = [rig.neck[0] + (view === 'back' ? 2 : view === 'profile' ? -4 : 11), rig.neck[1] - 6];
  const tagPos = bodyTimerTagPos(portLocal[0], portLocal[1], view);
  const timerLocal = [tagPos.x, tagPos.y];
  const cx = (rig.sh[0][0] + rig.sh[1][0]) * 0.5;

  return {
    head: tf(hc),
    eyeL: tf([hc[0] + eyeOff[0][0] * HEAD_K, hc[1] + eyeOff[0][1] * HEAD_K]),
    eyeR: tf([hc[0] + eyeOff[1][0] * HEAD_K, hc[1] + eyeOff[1][1] * HEAD_K]),
    mouth: tf([hc[0] + F.mouth * HEAD_K, hc[1] + 18.2 * HEAD_K]),
    neckPort: tf(portLocal),
    port: tf(portLocal),
    timer: tf(timerLocal),
    collarTag: tf([cx, rig.neck[1] + 6]),
    handL: tf(rig.ha[0]),
    handR: tf(rig.ha[1]),
    wristR: tf([rig.ha[1][0] * 0.85 + rig.el[1][0] * 0.15, rig.ha[1][1] * 0.85 + rig.el[1][1] * 0.15]),
    chest: tf([cx, rig.sh[0][1] + 28]),
    feet: tf([rig.pelvis[0] * 0.4, 0]),
  };
}
