/**
 * VAL (वाल), 25 — Street Repair Mistri & Root Port for ROOT ACCESS – Arc 1 (P0).
 * V2 hero redesign: ~7.6 heads tall, V-taper, long techwear duster (navy-charcoal everyday coat,
 * matte-black duster with the 2×4 copper sink matrix in duster_* states), orange lining/accents,
 * asymmetric high collar with the neck port glowing through a cut-out, swept layered hair,
 * sharp almond eyes with the locked orange ring. Outer contour + key-side rim come from a
 * silhouette pass (no full outline glow). Optional `aura` state: heat shimmer + embers.
 * drawCU reuses the same head/hair/collar at k = 3.2. Macro views keep the v1 macro art.
 *
 * Conforms to CONTRACT.md, LOOK.md, and palette.mjs (zero raw hex, deterministic PRNG).
 */

import { PALETTE } from '../palette.mjs';
import { chainPose, cloth, drawCloth } from '../../kit/physics.mjs';
import {
  resolveOpts,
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
  withCleanCtx,
  cel,
  fillMinusShift,
  rimSliver,
  capsule,
  drawSilhouettePass,
} from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'val',
  name: 'Val (वाल) — Repairman, Root Port',
  category: 'characters',
  priority: 'P0',
  anchor: [0.5, 1.0],
  baseSize: [200, 455],
  views: ['3/4', 'front', 'profile', 'back'],
  states: ['vest', 'duster_cold', 'duster_8', 'nosebleed', 'root_active', 'aura'],
  poses: [
    'stand_idle',
    'hands_in_pockets',
    'hold_iron',
    'walk_away',
    'stool_solder',
    'walk',
    'step_rain',
    'crouch_duck',
    'slide_kneel',
    'carry_kael',
    'brace_shutter',
    'pull_chain',
    'shrug_duster',
    'pass_iron',
  ],
  expressions: [
    'neutral',
    'neutral_tired',
    'focused',
    'smirk',
    'shock',
    'anger',
    'pain',
    'grief',
    'determined',
    'awed',
    'strained',
    'fear',
    'dazed',
    'eyes_closed',
  ],
  defaultView: '3/4',
  defaultState: 'vest',
  defaultPose: 'stand_idle',
  defaultExpression: 'neutral',
  episodes: ['EP01', 'EP02', 'EP03', 'EP04', 'EP05', 'EP06', 'EP07', 'EP08', 'EP09', 'EP10'],
  extraViews: ['top', 'cu', 'macro', 'macro_eye', 'macro_hand', 'macro_mouth', 'macro_neck_port'],
  p2States: ['duster_spent', 'duster_frosted', 'duster_4_burned', 'duster_4_cracked', 'eclipse', 'ring_cracked', 'young_16'],
  laterPoses: [
    'vault_dodge',
    'pinned_wall',
    'pinned_floor',
    'cqc_elbow',
    'climb_girder',
    'freefall_catch',
    'stagger_wet',
    'submerged_water',
    'kneel_broadcast',
  ],
  macroVariants: {
    macro_eye: [
      'orange',
      '2f_black_flicker',
      'floodlight_sweep',
      'visor_reflect',
      'iden_reflect',
      'eclipse_collapse',
      'cracked_darar',
      'cyan',
      'shutter_gap',
    ],
    macro_hand: ['root_port', 'palm_port', 'tremor', 'spike', 'solder_iron', 'chain', 'cuff_ring', 'cable', 'visor_touch'],
    macro_mouth: ['whisper', 'whisper_cyan', 'nosebleed', 'breath'],
    macro_neck_port: ['idle', 'root_active', 'solder_touch'],
  },
  sheetExpressions: [
    'neutral_tired',
    'focused',
    'smirk',
    'shock',
    'anger',
    'pain',
    'grief',
    'determined',
    'awed',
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

// ───────────────────────────── Local path helpers (cel/rim/capsule come from core.mjs) ─────────────────────────────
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

function smoothPoly(pts) {
  return (c) => {
    const n = pts.length;
    const mid = (i) => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2];
    const m0 = mid(n - 1);
    c.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) {
      const m = mid(i);
      c.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]);
    }
    c.closePath();
  };
}

const rrect = (x, y, w, h, r) => (c) => { c.roundRect(x, y, w, h, r); };
const circ = (x, y, r) => (c) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, Math.PI * 2); };
const ell = (x, y, rx, ry, rot = 0) => (c) => {
  c.moveTo(x + Math.cos(rot) * rx, y + Math.sin(rot) * rx);
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
};

// ───────────────────────────── State Resolution ─────────────────────────────
function resolveVal(opts = {}) {
  const o = resolveOpts(opts, META);
  o.view = ALL_VIEWS.includes(opts.view) ? opts.view : META.defaultView;
  o.state = ALL_STATES.includes(opts.state) ? opts.state : META.defaultState;
  o.pose = ALL_POSES.includes(opts.pose) ? opts.pose : META.defaultPose;
  const d = opts.data || {};
  const st = o.state;
  const duster = st.startsWith('duster') || st === 'eclipse' || st === 'ring_cracked';
  let sinks = 'cold';
  if (st === 'duster_8') sinks = 'hot';
  if (st === 'duster_spent') sinks = 'dead';
  if (st === 'duster_frosted') sinks = 'frosted';
  if (st === 'duster_4_burned') sinks = 'torn';
  if (st === 'duster_4_cracked' || st === 'ring_cracked' || st === 'eclipse') sinks = 'torn_cracked';
  let ring = 'orange';
  if (st === 'eclipse') ring = 'eclipse';
  if (st === 'ring_cracked') ring = 'cracked';
  const f = o.facing;
  const kl = Math.hypot(o.light.keyDir[0], o.light.keyDir[1]) || 1;
  let rimSide = o.light.rimSide;
  if (f === -1) rimSide = rimSide === 'left' ? 'right' : rimSide === 'right' ? 'left' : rimSide;

  return {
    ...o,
    duster: d.coat === 'off' ? false : d.coat === 'on' ? true : duster,
    sinks: d.sinks || sinks,
    ring: d.ring || ring,
    nosebleed: d.nosebleed ?? (st === 'nosebleed'),
    root: d.rootActive ?? (st === 'root_active'),
    aura: d.aura ?? (st === 'aura'),
    young: st === 'young_16',
    kx: (o.light.keyDir[0] / kl) * f,
    ky: o.light.keyDir[1] / kl,
    rimSide,
    d,
    lw: 2.5,
    lwK: 1,
    mouthOpen: opts.mouthOpen != null ? clamp01(opts.mouthOpen) : null,
    viseme: opts.viseme || null,
    expressionTo: opts.expressionTo && EXPR[opts.expressionTo] ? opts.expressionTo : null,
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

// ───────────────────────────── Rig & Poses (1.00x = ~420 px body, crown ~ -422) ─────────────────────────────
const LEGACY_BASE = {
  head: [2, -390],
  neck: [0, -352],
  pelvis: [0, -214],
  sh: [[-40, -334], [40, -334]],
  el: [[-48, -270], [48, -270]],
  ha: [[-45, -206], [47, -206]],
  hip: [[-17, -212], [17, -212]],
  kn: [[-19, -112], [19, -112]],
  ft: [[-21, 0], [23, 0]],
  tilt: 0,
  sit: false,
  stool: false,
  iron: false,
};

const LEGACY_POSES = {
  stand_idle: {},
  stool_solder: {
    head: [30, -318],
    neck: [22, -282],
    pelvis: [-6, -150],
    sh: [[-16, -268], [44, -262]],
    el: [[24, -205], [76, -212]],
    ha: [[70, -232], [104, -240]],
    hip: [[-14, -150], [4, -148]],
    kn: [[44, -158], [56, -150]],
    ft: [[40, 0], [62, 0]],
    tilt: 0.18,
    sit: true,
    stool: true,
    iron: true,
  },
  walk: {
    head: [8, -388],
    el: [[-26, -268], [62, -268]],
    ha: [[-10, -200], [74, -212]],
    kn: [[-12, -114], [36, -120]],
    ft: [[-40, -4], [46, 0]],
    tilt: 0.04,
  },
  step_rain: {
    head: [12, -382],
    neck: [4, -348],
    el: [[-46, -268], [46, -266]],
    ha: [[-26, -212], [30, -212]],
    kn: [[-6, -114], [34, -116]],
    ft: [[-28, -6], [40, 0]],
    tilt: 0.12,
  },
  crouch_duck: {
    head: [36, -246],
    neck: [26, -218],
    pelvis: [-10, -112],
    sh: [[-12, -204], [44, -200]],
    el: [[26, -254], [70, -246]],
    ha: [[34, -280], [56, -282]],
    hip: [[-18, -112], [2, -110]],
    kn: [[30, -96], [50, -86]],
    ft: [[-20, 0], [24, 0]],
    tilt: 0.35,
  },
  slide_kneel: {
    head: [24, -300],
    neck: [16, -266],
    pelvis: [-8, -150],
    sh: [[-18, -252], [38, -248]],
    el: [[-38, -190], [68, -232]],
    ha: [[-46, -130], [92, -222]],
    hip: [[-18, -150], [0, -148]],
    kn: [[-44, -18], [44, -96]],
    ft: [[-86, -8], [48, 0]],
    tilt: 0.2,
  },
  carry_kael: {
    head: [14, -386],
    el: [[10, -274], [58, -266]],
    ha: [[60, -244], [88, -250]],
    kn: [[-16, -112], [28, -114]],
    ft: [[-24, 0], [34, 0]],
    tilt: 0.06,
  },
  brace_shutter: {
    head: [4, -384],
    el: [[-46, -400], [52, -402]],
    ha: [[-24, -448], [32, -450]],
    kn: [[-22, -112], [26, -110]],
    ft: [[-34, 0], [38, 0]],
  },
  pull_chain: {
    head: [8, -388],
    el: [[-50, -264], [58, -394]],
    ha: [[-44, -196], [42, -448]],
  },
  shrug_duster: {
    head: [0, -386],
    el: [[-66, -260], [-16, -268]],
    ha: [[-70, -202], [-36, -206]],
    tilt: -0.05,
  },
  pass_iron: {
    head: [10, -388],
    el: [[-48, -264], [74, -290]],
    ha: [[-44, -196], [96, -284]],
    iron: true,
  },
  vault_dodge: { from: 'crouch_duck', ha: [[-40, -300], [80, -300]], tilt: 0.45 },
  pinned_wall: { from: 'brace_shutter', head: [-4, -392], tilt: -0.08 },
  pinned_floor: { from: 'slide_kneel' },
  cqc_elbow: { el: [[-50, -264], [74, -320]], ha: [[-44, -196], [24, -328]], tilt: 0.1 },
  climb_girder: { from: 'pull_chain', ha: [[-30, -452], [42, -446]], el: [[-50, -396], [58, -392]] },
  freefall_catch: { from: 'brace_shutter', kn: [[-40, -120], [30, -140]], ft: [[-60, -20], [60, -40]] },
  stagger_wet: { from: 'step_rain', tilt: 0.22, head: [24, -374] },
  submerged_water: { from: 'stand_idle' },
  kneel_broadcast: { from: 'slide_kneel', ha: [[-30, -140], [44, -150]], el: [[-40, -200], [56, -200]] },
};

// ───────────────────────────── Palettes & Ring Color ─────────────────────────────
const PANTS = () => mixHex(P.VAL_HOODIE_SHADOW, P.INK_BLACK, 0.34);
const PANTS_SH = () => mixHex(P.VAL_HOODIE_SHADOW, P.INK_BLACK, 0.72);
const BRASS = () => mixHex(P.COPPER_BRIGHT, P.HEAT_AMBER, 0.45);

function ringColor(R) {
  const ring = R.ring;
  if (ring === 'cyan') return P.ROOT_CYAN;
  if (ring === 'black' || ring === 'eclipse') return P.ECLIPSE_BLACK;
  if (ring === 'flicker') return Math.floor(R.t * 30) % 2 === 1 ? P.ECLIPSE_BLACK : P.HEAT_ORANGE;
  return P.HEAT_ORANGE;
}

// ───────────────────────────── Copper Heat-Sinks (2x4 Back Matrix) ─────────────────────────────
function sinkLook(R, i) {
  const s = R.sinks;
  const row = Math.floor(i / 2);
  if (s === 'torn' || s === 'torn_cracked') {
    if (row < 2) return 'mount';
    return s === 'torn' ? 'dim_cracked' : 'dead_split';
  }
  if (s === 'venting') return 'hot';
  return s;
}

function drawSinkPlate(c, R, x, y, w, h, i, rng) {
  const look = sinkLook(R, i);
  const add = rrect(x, y, w, h, 3);
  if (look === 'mount') {
    cel(c, R, add, P.SINK_DEAD, P.INK_BLACK, { off: 3, rimK: 0.4 });
    for (let k = 0; k < 4; k++) {
      const rx = x + (k % 2 ? w - 4.5 : 4.5);
      const ry = y + (k < 2 ? 4.5 : h - 4.5);
      fillA(c, circ(rx, ry, 2.0), P.SHOP_STEEL_LIGHT, 0.9);
      stroke(c, (cc) => { cc.moveTo(rx, ry); cc.lineTo(rx + (rng() - 0.5) * 7, ry + (rng() - 0.5) * 7); }, P.SHOP_STEEL, 0.9);
    }
    fillA(c, ell(x + w / 2, y + h / 2, w * 0.35, h * 0.3), P.HEAT_EMBER, 0.2);
    return;
  }

  let base = P.COPPER_COLD;
  let sh = shadeHex(P.COPPER_COLD, 0.58);
  let hi = P.COPPER_BRIGHT;
  let glow = 0;
  if (look === 'hot') {
    base = mixHex(P.COPPER_BRIGHT, P.HEAT_ORANGE, 0.72);
    sh = P.HEAT_EMBER;
    hi = P.HEAT_WHITE_HOT;
    glow = 0.78;
  }
  if (look === 'white_hot') {
    base = P.HEAT_WHITE_HOT;
    sh = P.HEAT_AMBER;
    hi = P.PURE_WHITE;
    glow = 1.0;
  }
  if (look === 'dead' || look === 'dead_split') {
    base = P.SINK_DEAD;
    sh = P.INK_BLACK;
    hi = P.SHOP_STEEL;
  }
  if (look === 'dim_cracked') {
    base = shadeHex(P.COPPER_COLD, 0.7);
    sh = P.SINK_DEAD;
    hi = P.COPPER_COLD;
    glow = 0.16;
  }
  if (look === 'frosted') {
    base = mixHex(P.COPPER_COLD, P.FROST_ICE, 0.36);
    sh = P.COPPER_COLD;
    hi = P.FROST_ICE;
  }

  cel(c, R, add, base, sh, { off: Math.max(2, w * 0.18), hi, hiK: 0.5, rimK: 0.6, lw: 0.8 });
  // Bevel border + corner rivets
  stroke(c, rrect(x + 2, y + 2, w - 4, h - 4, 2), hi, 0.75, 0.32);
  for (let k = 0; k < 4; k++) {
    fillA(c, circ(x + (k % 2 ? w - 3.8 : 3.8), y + (k < 2 ? 3.8 : h - 3.8), 1.1), P.INK_BLACK, 0.72);
  }
  // Cooling fin grooves
  for (let k = 1; k < 5; k++) {
    const gy = y + (h * k) / 5;
    stroke(c, (cc) => { cc.moveTo(x + 3, gy); cc.lineTo(x + w - 3, gy); }, P.INK_BLACK, Math.max(0.8, h * 0.05), 0.72);
    stroke(c, (cc) => { cc.moveTo(x + 3, gy + h * 0.04); cc.lineTo(x + w - 3, gy + h * 0.04); }, hi, Math.max(0.5, h * 0.02), 0.45);
  }
  for (let k = 0; k < 3; k++) {
    const sx = x + rng() * w;
    const sy = y + rng() * h;
    const l = 3 + rng() * w * 0.28;
    stroke(c, (cc) => { cc.moveTo(sx, sy); cc.lineTo(sx + l, sy + (rng() - 0.5) * 3); }, hi, 0.6, 0.35);
  }
  if (look === 'frosted') {
    for (let k = 0; k < 4; k++) {
      const fx = x + rng() * w;
      const fy = y + rng() * h;
      const fs = 3 + rng() * w * 0.25;
      fillA(c, poly([[fx, fy - fs], [fx + fs * 0.5, fy], [fx, fy + fs * 0.7], [fx - fs * 0.5, fy]]), P.FROST_ICE, 0.78);
    }
  }
  if (look === 'dim_cracked' || look === 'dead_split') {
    stroke(c, (cc) => {
      cc.moveTo(x + w * 0.2, y);
      cc.lineTo(x + w * 0.45, y + h * 0.4);
      cc.lineTo(x + w * 0.38, y + h * 0.6);
      cc.lineTo(x + w * 0.7, y + h);
    }, P.INK_BLACK, 2);
  }
  if (glow > 0) {
    const pulse = 0.85 + 0.15 * Math.sin(R.t * 6 + i * 1.7);
    drawGlow(c, x + w / 2, y + h / 2, w * 1.25, P.HEAT_ORANGE, glow * 0.55 * pulse);
  }
}

function drawSinkGridBack(c, R, rig) {
  const rng = mulberry32(hashSeed(R.seed, 'sinkgrid'));
  const top = Math.min(rig.sh[0][1], rig.sh[1][1]) + 12;
  const cx = (rig.sh[0][0] + rig.sh[1][0]) / 2;
  const w = 29;
  const h = 27;
  const gx = 5;
  const gy = 5;
  cel(c, R, rrect(cx - 4, top - 6, 8, 4 * (h + gy) + 6, 3), P.SHOP_STEEL, P.SHOP_RUST, { off: 2, rimK: 0.4, lw: 0.7 });
  for (let i = 0; i < 8; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = cx + (col === 0 ? -gx - w : gx);
    const y = top + row * (h + gy);
    drawSinkPlate(c, R, x, y, w, h, i, rng);
  }
}

function drawSinkFins(c, R, rig, view) {
  const rng = mulberry32(hashSeed(R.seed, 'fins'));
  const backX = Math.min(rig.sh[0][0], rig.hip[0][0]) - (view === 'profile' ? 4 : 0);
  const top = rig.sh[0][1] + 14;
  for (let row = 0; row < (view === 'front' ? 0 : 4); row++) {
    const i = row * 2;
    const look = sinkLook(R, i);
    if (look === 'mount') continue;
    const y = top + row * 31 + rig.tilt * row * -6;
    const x = backX + row * 2.5 * (rig.tilt * 4);
    drawSinkPlate(c, R, x - 13, y, 13, 26, i, rng);
  }
  const look = sinkLook(R, 0);
  if (look !== 'mount') {
    for (let s = 0; s < 2; s++) {
      if (view === 'profile' && s === 1) continue;
      const sx = rig.sh[s][0] + (s === 0 ? 10 : -10) * (view === 'front' ? 1 : 0.6);
      const sy = rig.sh[s][1] - 2;
      drawSinkPlate(c, R, sx - 7, sy - 14, 14, 14, s, rng);
    }
  }
}

function drawVentSteam(c, R, rig) {
  if (R.sinks !== 'venting') return;
  const rng = mulberry32(hashSeed(R.seed, 'vent'));
  c.save();
  for (let k = 0; k < 22; k++) {
    const row = k % 4;
    const ph = (R.t * 1.6 + rng()) % 1;
    const sx = rig.sh[0][0] - 14 - ph * 90 - rng() * 10;
    const sy = rig.sh[0][1] + 24 + row * 31 - ph * 60;
    const r = 6 + ph * 26;
    c.fillStyle = hexToRgba(mixHex(P.FROST_ICE, P.HEAT_AMBER, 0.3 * (1 - ph)), 0.32 * (1 - ph));
    c.beginPath();
    c.arc(sx, sy, r, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

const EXPR = {
  neutral: { open: 1.0, pupil: 0.94, browIn: 0.18, browLift: -1.0, mouth: 'flat', lidTilt: 0.08, lookX: -0.18, lookY: 0.05 },
  neutral_tired: { open: 0.84, pupil: 0.94, browIn: -0.05, browLift: -1.5, mouth: 'tired', lidTilt: -0.04, eyeBag: true },
  tired: { open: 0.78, pupil: 0.94, browIn: -0.05, browLift: -1.5, mouth: 'tired', lidTilt: -0.06, eyeBag: true },
  focused: { open: 0.90, pupil: 0.88, browIn: 0.35, browLift: -3.2, mouth: 'tight', lidTilt: 0.12, lookX: -0.26, lookY: 0.18, lowerLidRaise: 0.15 },
  smirk: { open: 0.94, pupil: 0.92, browIn: 0.2, browLift: -1.0, mouth: 'smirk', lidTilt: 0.10, asymBrow: true },
  shock: { open: 1.34, pupil: 0.48, irisScale: 0.62, roundEye: true, browIn: -0.35, browLift: 9.0, mouth: 'open', lidTilt: -0.05, sweat: true },
  anger: { open: 0.88, pupil: 0.78, irisScale: 0.86, browIn: 1.0, browLift: -5.2, mouth: 'snarl', lidTilt: 0.32, lowerLidRaise: 0.45, furrow: true, blush: 0.28 },
  pain: { open: 0.46, pupil: 0.76, browIn: 0.9, browLift: -4.2, mouth: 'clench', lidTilt: 0.28, lowerLidRaise: 0.45, squeezeEye: 'left', furrow: true, sweat: true, lipBlood: true },
  strained: { open: 0.48, pupil: 0.82, browIn: 0.65, browLift: -3.2, mouth: 'clench', lidTilt: 0.2, lowerLidRaise: 0.35, furrow: true },
  grief: { open: 0.84, pupil: 1.06, browIn: -0.95, browLift: 4.5, mouth: 'grief', lidTilt: -0.28, tears: 'stream' },
  determined: { open: 0.88, pupil: 0.88, irisScale: 0.92, browIn: 0.22, browLift: -4.8, mouth: 'determined', lidTilt: 0.10, lowerLidRaise: 0.28, flatUpperLid: true, furrow: true },
  awed: { open: 1.24, pupil: 1.08, irisScale: 1.02, roundEye: true, browIn: -0.18, browLift: 5.5, mouth: 'awed', lidTilt: 0.0, sparkle: true },
  fear: { open: 1.12, pupil: 0.48, irisScale: 0.66, roundEye: true, browIn: -0.45, browLift: 6.5, mouth: 'small_open', lidTilt: -0.1, sweat: true },
  dazed: { open: 0.54, pupil: 1.16, browIn: -0.18, browLift: 1.0, mouth: 'slack', lidTilt: -0.12, defocus: true },
  eyes_closed: { open: 0, pupil: 1, browIn: 0.04, browLift: -0.8, mouth: 'flat', lidTilt: 0 },
};

function drawValEye(c, R, ex, ey, w, h, E, near = true, detail = false) {
  const open = E.open;
  const isSqueezed = (E.squeezeEye === 'left' && !near) || (E.squeezeEye === 'right' && near);
  if (isSqueezed) {
    const dir = near ? -1 : 1;
    stroke(
      c,
      (cc) => {
        cc.moveTo(ex - w * 0.95, ey - h * 0.25 * dir);
        cc.lineTo(ex + w * 0.55 * dir, ey + h * 0.06);
        cc.lineTo(ex - w * 0.9, ey + h * 0.42);
      },
      P.INK_BLACK,
      Math.max(2.2, h * 0.28)
    );
    stroke(
      c,
      (cc) => {
        cc.moveTo(ex - w * 0.6, ey + h * 0.68);
        cc.quadraticCurveTo(ex, ey + h * 0.92, ex + w * 0.65, ey + h * 0.6);
      },
      P.SKIN_VAL_SHADOW,
      Math.max(1.1, h * 0.14),
      0.78
    );
    return;
  }

  if (open <= 0.01) {
    stroke(
      c,
      (cc) => {
        cc.moveTo(ex - w, ey + h * 0.08);
        cc.quadraticCurveTo(ex, ey + h * 0.72, ex + w, ey - h * 0.1);
      },
      P.INK_BLACK,
      Math.max(2, h * 0.3)
    );
    stroke(
      c,
      (cc) => {
        cc.moveTo(ex - w * 0.55, ey + h * 0.65);
        cc.quadraticCurveTo(ex, ey + h * 0.95, ex + w * 0.6, ey + h * 0.55);
      },
      P.SKIN_VAL_SHADOW,
      Math.max(1, h * 0.12),
      0.68
    );
    return;
  }

  const hh = h * open;
  const lowLift = (E.lowerLidRaise || 0) * hh * 0.55;
  const upperLift = E.flatUpperLid ? 0.68 : E.roundEye ? 1.24 : 1.1;
  const lowerDrop = E.roundEye ? 1.12 : 0.92;
  const almond = (cc) => {
    cc.moveTo(ex - w, ey + hh * 0.12 - lowLift * 0.35);
    cc.bezierCurveTo(
      ex - w * 0.48,
      ey - hh * (upperLift + E.lidTilt),
      ex + w * 0.48,
      ey - hh * (upperLift * 0.96 - E.lidTilt),
      ex + w,
      ey - hh * 0.15
    );
    cc.bezierCurveTo(
      ex + w * 0.48,
      ey + hh * lowerDrop - lowLift,
      ex - w * 0.48,
      ey + hh * (lowerDrop + 0.04) - lowLift,
      ex - w,
      ey + hh * 0.12 - lowLift * 0.35
    );
    cc.closePath();
  };

  c.save();
  c.beginPath();
  almond(c);
  c.fillStyle = applyFogColor(mixHex(P.SYSTEM_WHITE, P.SKIN_VAL, 0.15), R.light);
  c.fill();
  c.clip();

  // Upper eyelid shadow band across sclera
  fillA(c, (cc) => cc.rect(ex - w - 2, ey - hh * 1.45, w * 2 + 4, hh * 0.58), P.SKIN_VAL_SHADOW, 0.52);

  const lookX = E.lookX !== undefined ? E.lookX : E.defocus ? -0.15 : 0.06;
  const lookY = E.lookY !== undefined ? E.lookY : -0.04;
  const baseIr = Math.max(h * 0.76, Math.min(h * 0.95, hh * 0.72));
  const ir = baseIr * (E.irisScale ?? 1.0);
  const ix = ex + w * lookX;
  const iy = ey + hh * lookY;

  // Layered iris: dark charcoal crown -> warm deep umber -> subtle slate bottom
  const ig = c.createLinearGradient(ix, iy - ir, ix, iy + ir);
  ig.addColorStop(0, P.INK_BLACK);
  ig.addColorStop(0.45, P.HAIR_BLACK);
  ig.addColorStop(0.85, mixHex(P.HAIR_BLACK, P.RAIN_LIGHT, 0.5));
  ig.addColorStop(1, mixHex(P.SHOP_RUST, P.RAIN_LIGHT, 0.4));
  c.fillStyle = ig;
  c.beginPath();
  c.arc(ix, iy, ir, 0, Math.PI * 2);
  c.fill();

  const rc = ringColor(R);
  const ringOn = rc !== P.ECLIPSE_BLACK;

  if (detail) {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      stroke(
        c,
        (cc) => {
          cc.moveTo(ix + Math.cos(a) * ir * 0.45, iy + Math.sin(a) * ir * 0.45);
          cc.lineTo(ix + Math.cos(a) * ir * 0.88, iy + Math.sin(a) * ir * 0.88);
        },
        ringOn ? rc : P.SHOP_STEEL_LIGHT,
        1.0,
        0.24
      );
    }
  }

  if (R.ring === 'eclipse') {
    fillA(c, circ(ix, iy, ir * 0.78), P.ECLIPSE_BLACK, 1);
    stroke(c, circ(ix, iy, ir * 0.8), P.PURE_WHITE, Math.max(1.0, ir * 0.07));
  } else {
    stroke(c, circ(ix, iy, ir * 0.66), rc, ir * 0.24);
    if (ringOn) stroke(c, circ(ix, iy, ir * 0.66), P.HEAT_WHITE_HOT, ir * 0.06, rc === P.HEAT_ORANGE ? 0.68 : 0.38);
    fillA(c, circ(ix, iy, ir * 0.36 * E.pupil), P.INK_BLACK, 1);
    if (R.ring === 'cracked') {
      stroke(
        c,
        (cc) => {
          cc.moveTo(ix - ir * 0.2, iy - ir);
          cc.lineTo(ix + ir * 0.05, iy - ir * 0.3);
          cc.lineTo(ix - ir * 0.1, iy + ir * 0.1);
          cc.lineTo(ix + ir * 0.15, iy + ir);
        },
        P.ECLIPSE_BLACK,
        Math.max(0.8, ir * 0.1)
      );
    }
  }

  // Limbal outline + crisp anime catchlights
  stroke(c, circ(ix, iy, ir * 0.94), P.INK_BLACK, Math.max(0.8, ir * 0.12), 0.88);
  fillA(c, circ(ix - ir * 0.36, iy - ir * 0.36, ir * (E.sparkle ? 0.26 : 0.21)), P.PURE_WHITE, 0.96);
  fillA(c, circ(ix + ir * 0.3, iy + ir * 0.3, ir * (E.sparkle ? 0.13 : 0.09)), P.PURE_WHITE, 0.78);
  if (detail) {
    fillA(c, ell(ix + ir * 0.14, iy - ir * 0.46, ir * 0.16, ir * 0.07, -0.3), P.PURE_WHITE, 0.55);
  }
  if (E.tears) {
    fillA(c, ell(ex, ey + hh * 0.78 - lowLift, w * 0.88, hh * 0.34), P.RAIN_FROZEN, 0.92);
    fillA(c, ell(ex - w * 0.18, ey + hh * 0.7 - lowLift, w * 0.38, hh * 0.13), P.PURE_WHITE, 0.9);
  }
  c.restore();

  // Thick upper lash line + outer wing flick + crease + lower lid + under-eye tiredness
  stroke(
    c,
    (cc) => {
      cc.moveTo(ex - w * 1.05, ey + hh * 0.12 - lowLift * 0.35);
      cc.bezierCurveTo(
        ex - w * 0.48,
        ey - hh * (upperLift + E.lidTilt),
        ex + w * 0.48,
        ey - hh * (upperLift * 0.96 - E.lidTilt),
        ex + w * 1.12,
        ey - hh * 0.28
      );
    },
    P.INK_BLACK,
    Math.max(1.5, h * (detail ? 0.28 : 0.3)) * (near ? 1 : 0.86)
  );
  stroke(c, (cc) => { cc.moveTo(ex + w * 0.9, ey - hh * 0.24); cc.lineTo(ex + w * 1.28, ey - hh * 0.54); }, P.INK_BLACK, Math.max(1, h * 0.15));
  if (detail) {
    stroke(c, (cc) => { cc.moveTo(ex + w * 0.78, ey - hh * 0.42); cc.lineTo(ex + w * 1.12, ey - hh * 0.72); }, P.INK_BLACK, Math.max(0.8, h * 0.1), 0.82);
  }
  stroke(
    c,
    (cc) => {
      cc.moveTo(ex - w * 0.65, ey + hh * (lowerDrop * 0.82) - lowLift * 0.9);
      cc.quadraticCurveTo(ex, ey + hh * (lowerDrop + 0.06) - lowLift, ex + w * 0.75, ey + hh * (lowerDrop * 0.68) - lowLift * 0.85);
    },
    P.INK_BLACK,
    Math.max(0.8, h * (E.lowerLidRaise ? 0.14 : 0.09)),
    E.lowerLidRaise ? 0.9 : 0.76
  );
  // Eyelid crease
  stroke(c, (cc) => { cc.moveTo(ex - w * 0.74, ey - hh * (upperLift * 0.88)); cc.quadraticCurveTo(ex, ey - hh * (upperLift * 1.24), ex + w * 0.8, ey - hh * (upperLift * 0.82)); }, P.SKIN_VAL_SHADOW, Math.max(0.7, h * 0.11), 0.72);
  // Signature tired under-eye crescent
  const tiredK = E.tired ?? 0.65;
  stroke(
    c,
    (cc) => {
      cc.moveTo(ex - w * 0.64, ey + hh * 0.96 - lowLift * 0.6 + h * 0.28);
      cc.quadraticCurveTo(ex, ey + hh - lowLift * 0.6 + h * 0.62, ex + w * 0.72, ey + hh * 0.76 - lowLift * 0.6 + h * 0.28);
    },
    P.SKIN_VAL_SHADOW,
    Math.max(0.75, h * 0.14),
    0.52 + 0.36 * tiredK
  );

  if (E.tears === 'stream' && detail) {
    const tx = ex + (near ? -w * 0.35 : w * 0.3);
    const ty = ey + hh * 0.82;
    fillA(
      c,
      (cc) => {
        cc.moveTo(tx - 1.6, ty);
        cc.quadraticCurveTo(tx + 1.5, ty + 10, tx + 0.5, ty + 20);
        cc.quadraticCurveTo(tx - 2.2, ty + 21, tx - 3.2, ty + 16);
        cc.quadraticCurveTo(tx - 2.6, ty + 8, tx - 1.6, ty);
        cc.closePath();
      },
      P.RAIN_FROZEN,
      0.86
    );
    fillA(c, circ(tx - 1.0, ty + 16, 1.4), P.PURE_WHITE, 0.95);
  }

  if (ringOn && R.ring !== 'eclipse') {
    drawGlow(c, ix, iy, ir * (detail ? 2.6 : 3.0), rc, detail ? 0.34 : 0.4);
  }
}

// ───────────────────────────── Head & Shaped Hair Clumps (Full-Body) ─────────────────────────────
function drawNeckPortSocket(c, R, x, y, r, ellK = 1) {
  cel(c, R, ell(x, y, r * 1.45 * ellK, r * 1.45), P.SKIN_VAL, P.SKIN_VAL_SHADOW, { off: r * 0.25, rim: false, lw: 0.8 });
  cel(c, R, ell(x, y, r * ellK, r), P.SHOP_STEEL_LIGHT, P.SHOP_STEEL, {
    off: r * 0.22,
    hi: P.SYSTEM_SILVER,
    rim: false,
    lw: 0.9,
  });
  fillA(c, ell(x, y, r * 0.56 * ellK, r * 0.56), P.INK_BLACK, 0.95);
  stroke(c, ell(x, y, r * 0.76 * ellK, r * 0.76), P.SYSTEM_SILVER, Math.max(0.7, r * 0.14), 0.75);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4;
    fillA(c, circ(x + Math.cos(a) * r * 0.36 * ellK, y + Math.sin(a) * r * 0.36, Math.max(0.7, r * 0.09)), P.COPPER_BRIGHT, 0.9);
  }
  if (R.root) drawGlow(c, x, y, r * 3.0, P.ROOT_CYAN, 0.82);
}

function drawTop(c, R) {
  const cy = -230;
  drawSoftShadow(c, 0, cy, 104, 58, 0.5, P.INK_BLACK);
  const coat = R.duster ? P.VAL_DUSTER : P.VAL_VEST;
  const coatSh = R.duster ? P.VAL_DUSTER_SHADOW : P.VAL_VEST_SHADOW;
  if (R.duster) cel(c, R, ell(-10, cy, 96, 62), P.VAL_DUSTER_SHADOW, P.INK_BLACK, { off: 10, rimW: 3 });
  cel(c, R, ell(0, cy, 64, 34), coat, coatSh, { off: 8, hi: R.duster ? P.RAIN_LIGHT : P.VAL_VEST, rimW: 3 });
  for (const s of [-1, 1]) cel(c, R, capsule([s * 54, cy], [s * 62 + 14, cy + 48], 12, 10), coat, coatSh, { off: 5 });
  if (R.duster) {
    const rng = mulberry32(hashSeed(R.seed, 'topsink'));
    for (let i = 0; i < 4; i++) drawSinkPlate(c, R, -40 + i * 20 - 6, cy - 34, 12, 14, i * 2, rng);
  }
  cel(c, R, circ(4, cy, 24), P.HAIR_BLACK, P.INK_BLACK, { off: 6, hi: P.RAIN_LIGHT, rimW: 3 });
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + 0.3;
    cel(
      c,
      R,
      poly([
        [4 + Math.cos(a - 0.28) * 18, cy + Math.sin(a - 0.28) * 18],
        [4 + Math.cos(a) * 36, cy + Math.sin(a) * 36],
        [4 + Math.cos(a + 0.28) * 18, cy + Math.sin(a + 0.28) * 18],
      ]),
      P.HAIR_BLACK,
      P.INK_BLACK,
      { off: 3, rimW: 2 }
    );
  }
  cel(c, R, ell(26, cy + 2, 5, 8.5), P.SKIN_VAL, P.SKIN_VAL_SHADOW, { off: 2 });
}

// ───────────────────────────── Dedicated High-Detail CU (Adult Face, Neck Port, Layered Eyes) ─────────────────────────────
function macroBg(c, R, base, accent) {
  c.save();
  const g = c.createRadialGradient(0, -230, 20, 0, -230, 380);
  g.addColorStop(0, applyFogColor(base, R.light));
  g.addColorStop(1, P.RAIN_BG);
  c.fillStyle = g;
  c.fillRect(-440, -560, 880, 720);
  if (accent) {
    const g2 = c.createLinearGradient(-280, -520, 280, 100);
    g2.addColorStop(0, hexToRgba(accent, 0.24));
    g2.addColorStop(1, hexToRgba(accent, 0));
    c.fillStyle = g2;
    c.fillRect(-440, -560, 880, 720);
  }
  const rng = mulberry32(hashSeed(R.seed, 'val_bokeh'));
  for (let k = 0; k < 8; k++) {
    drawGlow(c, -180 + rng() * 360, -440 + rng() * 420, 18 + rng() * 34, k % 2 ? accent || P.HEAT_AMBER : P.HEAT_AMBER, 0.12);
  }
  c.restore();
}

function drawSkinTex(c, x, y, w, h, seed, count = 36) {
  const rng = mulberry32(hashSeed(seed, 'val_skin_tex'));
  for (let k = 0; k < count; k++) {
    fillA(c, circ(x + rng() * w, y + rng() * h, 0.6 + rng() * 0.8), P.SKIN_VAL_SHADOW, 0.1 + rng() * 0.08);
  }
}

const BOX = { x: -130, y: -460, w: 260, h: 460 };

function drawMacroBgBox(c, R, base, accent) {
  const g = c.createLinearGradient(0, BOX.y, 0, 0);
  g.addColorStop(0, applyFogColor(base, R.light));
  g.addColorStop(1, applyFogColor(mixHex(base, P.INK_BLACK, 0.6), R.light));
  c.fillStyle = g;
  c.fillRect(BOX.x, BOX.y, BOX.w, BOX.h);
  const rng = mulberry32(hashSeed(R.seed, 'bokeh'));
  for (let k = 0; k < 9; k++) {
    drawGlow(c, BOX.x + rng() * BOX.w, BOX.y + rng() * BOX.h, 14 + rng() * 26, k % 3 ? accent : P.HEAT_AMBER, 0.12 + rng() * 0.1);
  }
}

function drawRainOnSurfaceLocal(c, R, b) {
  const rng = mulberry32(hashSeed(R.seed, 'beads'));
  for (let k = 0; k < 26; k++) {
    const x = b.x + rng() * b.w;
    const y = b.y + rng() * b.h;
    const r = 1.5 + rng() * 3.5;
    fillA(c, circ(x, y, r), P.RAIN_FROZEN, 0.35);
    fillA(c, circ(x - r * 0.3, y - r * 0.3, r * 0.35), P.PURE_WHITE, 0.7);
  }
}

function drawMacroEye(c, R) {
  const v = R.d.eye || (R.ring === 'eclipse' ? 'eclipse_collapse' : R.ring === 'cracked' ? 'cracked_darar' : 'orange');
  const E = EXPR[R.expression] || EXPR.neutral;
  const cx = 0;
  const cy = -235;
  c.fillStyle = applyFogColor(P.SKIN_VAL, R.light);
  c.fillRect(BOX.x, BOX.y, BOX.w, BOX.h);
  fillMinusShift(c, (cc) => cc.rect(BOX.x, BOX.y, BOX.w, BOX.h), 0, -130, hexToRgba(P.SKIN_VAL_SHADOW, 0.85));
  fillA(c, ell(cx + 70, cy + 120, 140, 50, -0.2), P.SKIN_VAL_SHADOW, 0.5);
  const rng = mulberry32(hashSeed(R.seed, 'eyeskin'));
  for (let k = 0; k < 40; k++) fillA(c, circ(BOX.x + rng() * BOX.w, BOX.y + rng() * BOX.h, 0.8 + rng() * 1.4), P.SKIN_VAL_SHADOW, 0.25);

  const bl = E.browLift * 4;
  const bi = E.browIn * 22;
  const brow = (cc) => {
    cc.moveTo(-120, cy - 70 - bl + bi * 0.2);
    cc.quadraticCurveTo(-20, cy - 108 - bl, 120, cy - 86 - bl - bi);
    cc.lineTo(118, cy - 70 - bl - bi);
    cc.quadraticCurveTo(-20, cy - 88 - bl, -120, cy - 52 - bl);
    cc.closePath();
  };
  cel(c, R, brow, P.HAIR_BLACK, P.INK_BLACK, { off: 4, hi: P.RAIN_LIGHT, hiA: 0.5, lw: 1.5 });
  for (let k = 0; k < 26; k++) {
    const x = -110 + k * 9;
    stroke(c, (cc) => { cc.moveTo(x, cy - 66 - bl); cc.lineTo(x + 10, cy - 90 - bl - ((x + 110) * bi) / 230); }, P.INK_BLACK, 1.2, 0.5);
  }
  cel(c, R, poly([[-130, -460], [-40, -460], [-70, cy - 120], [-100, -340], [-130, -300]]), P.HAIR_BLACK, P.INK_BLACK, { off: 6, hi: P.RAIN_LIGHT, rimW: 4 });
  stroke(c, (cc) => { cc.moveTo(-100, cy - 30); cc.quadraticCurveTo(0, cy - 78, 110, cy - 36); }, P.SKIN_VAL_SHADOW, 3, 0.9);

  const ER = { ...R, lw: 4 };
  const ring =
    v === 'cyan'
      ? 'cyan'
      : v === 'eclipse_collapse'
      ? 'eclipse'
      : v === 'cracked_darar'
      ? 'cracked'
      : v === '2f_black_flicker'
      ? 'flicker'
      : R.ring;
  ER.ring = ring;
  drawValEye(c, ER, cx, cy, 100, 64, E, true, true);

  const ir = Math.max(64 * 0.78, 64 * E.open * 0.7);
  const ix = cx + 96 * (E.defocus ? -0.15 : 0.08);
  const iy = cy - 64 * E.open * 0.04;
  if (E.open > 0.01) {
    const rc = ringColor(ER);
    if (ring === 'eclipse') drawGlow(c, ix, iy, ir * 1.3, P.PURE_WHITE, 0.35);
    else if (rc !== P.ECLIPSE_BLACK) drawGlow(c, ix, iy, ir * 2.2, rc, 0.38);

    c.save();
    c.beginPath();
    c.ellipse(cx, cy, 98, 64 * E.open, 0, 0, Math.PI * 2);
    c.clip();
    if (v === 'floodlight_sweep') {
      const u = (R.t * 0.8) % 1;
      const sx = lerp(-160, 160, u);
      c.globalCompositeOperation = 'lighter';
      const g = c.createLinearGradient(sx - 40, 0, sx + 40, 0);
      g.addColorStop(0, hexToRgba(P.SYSTEM_WHITE, 0));
      g.addColorStop(0.5, hexToRgba(P.SYSTEM_WHITE, 0.85));
      g.addColorStop(1, hexToRgba(P.SYSTEM_WHITE, 0));
      c.fillStyle = g;
      c.fillRect(-200, cy - 100, 400, 200);
    }
    if (v === 'visor_reflect') {
      stroke(c, (cc) => cc.ellipse(ix + 6, iy - 4, ir * 0.55, ir * 0.35, -0.3, Math.PI * 1.1, Math.PI * 1.9), P.WARDEN_RED, 4, 0.85);
      fillA(c, ell(ix + 6, iy - 4, ir * 0.22, ir * 0.14, -0.3), P.INK_BLACK, 0.6);
    }
    if (v === 'iden_reflect') {
      const fx = ix + ir * 0.35;
      const fy = iy - ir * 0.05;
      fillA(c, ell(fx, fy - 18, 6, 7), P.SYSTEM_WHITE, 0.85);
      fillA(c, rrect(fx - 8, fy - 10, 16, 26, 4), P.SYSTEM_WHITE, 0.8);
      fillA(c, rrect(fx - 1, fy - 9, 2, 22, 1), P.WARDEN_CRIMSON, 0.9);
      stroke(c, (cc) => cc.ellipse(fx, fy - 18, 5, 2, 0, 0, Math.PI * 2), P.WARDEN_RED, 1.5, 0.9);
    }
    c.restore();
  }

  stroke(c, (cc) => { cc.moveTo(-60, cy + 60 * Math.max(0.4, E.open)); cc.quadraticCurveTo(0, cy + 72 * Math.max(0.4, E.open), 70, cy + 44 * Math.max(0.4, E.open)); }, P.PURE_WHITE, 2, 0.4);
  if (v === 'shutter_gap') {
    const gapH = 150;
    const edge = (y, h) => {
      c.fillStyle = applyFogColor(P.SHOP_STEEL, R.light);
      c.fillRect(BOX.x, y, BOX.w, h);
    };
    edge(BOX.y, cy - gapH / 2 - BOX.y);
    edge(cy + gapH / 2, -(cy + gapH / 2));
    for (let k = 0; k < 8; k++) stroke(c, (cc) => { cc.moveTo(BOX.x, BOX.y + 12 + k * 14); cc.lineTo(BOX.x + BOX.w, BOX.y + 12 + k * 14); }, P.INK_BLACK, 3, 0.5);
    for (const y of [cy - gapH / 2, cy + gapH / 2]) stroke(c, (cc) => { cc.moveTo(BOX.x, y); cc.lineTo(BOX.x + BOX.w, y); }, P.SLIT_WHITE, 3, 0.9);
    fillA(c, (cc) => cc.rect(BOX.x, cy - gapH / 2, BOX.w, gapH), P.INK_BLACK, 0.25);
  }
}

function drawMacroHandShape(c, R, o) {
  const { x, y, rot = 0, s = 1, curl = [0, 0, 0, 0, 0], spread = 0.12, back = true, veins = false, rng } = o;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s, s);
  const skin = P.SKIN_VAL;
  const skinSh = P.SKIN_VAL_SHADOW;
  const skinHi = mixHex(P.SKIN_VAL, P.HEAT_WHITE_HOT, 0.3);

  if (o.sleeve) cel(c, R, capsule([0, 220], [0, 120], 46, 44), o.sleeve, o.sleeveSh, { off: 12, hi: P.RAIN_LIGHT, hiA: 0.45, rimW: 4, lw: 1.6 });
  cel(c, R, capsule([0, 130], [0, 60], 34, 38), skin, skinSh, { off: 10, hi: skinHi, lw: 1.6, rimW: 4 });

  const palm = (cc) => {
    cc.moveTo(-44, -6);
    cc.quadraticCurveTo(-48, 50, -32, 78);
    cc.quadraticCurveTo(0, 96, 34, 76);
    cc.quadraticCurveTo(50, 40, 44, -10);
    cc.quadraticCurveTo(0, -22, -44, -6);
    cc.closePath();
  };

  const roots = [[-34, -6], [-12, -14], [11, -14], [32, -8]];
  const lens = [46, 60, 66, 60];
  for (let fi = 0; fi < 4; fi++) {
    const k = curl[fi + 1] ?? 0;
    let [px, py] = roots[fi];
    let ang = -Math.PI / 2 + (fi - 1.5) * spread;
    const segs = [0.45, 0.32, 0.27];
    const width = [11, 10, 9.5, 10][fi];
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
    const fs = (dx, dy, col, w, a = 1) => stroke(c, line(dx, dy), applyFogColor(col, R.light), w, a);
    fs(0, 0, P.INK_BLACK, width * 2 + R.lw * 1.3);
    fs(0, 0, skin, width * 2);
    const d = width * 0.42;
    fs(-R.kx * d, -R.ky * d, skinSh, width * 2 - 2 * d);
    fs(R.kx * d * 0.3, R.ky * d * 0.3, skin, width * 2 - 2 * d - 2);
    fs(R.kx * d * 1.1, R.ky * d * 1.1, skinHi, width * 0.45, 0.68);
    if (R.rimSide === 'left' || R.rimSide === 'right') {
      fs((R.rimSide === 'left' ? -1 : 1) * width * 0.72, 0, R.light.rim, width * 0.26, R.light.rimIntensity * 0.8);
    }
    for (let j = 1; j < 3; j++) {
      const [jx, jy] = pts[j];
      const a = angs[j - 1] + Math.PI / 2;
      stroke(
        c,
        (cc) => {
          cc.moveTo(jx - Math.cos(a) * width * 0.6, jy - Math.sin(a) * width * 0.6);
          cc.lineTo(jx + Math.cos(a) * width * 0.5, jy + Math.sin(a) * width * 0.5);
        },
        skinSh,
        1.6,
        0.85
      );
    }
    if (back) {
      const na = angs[2];
      const [tx, ty] = pts[3];
      c.save();
      c.translate(tx - Math.cos(na) * 7, ty - Math.sin(na) * 7);
      c.rotate(na + Math.PI / 2);
      cel(c, R, rrect(-6, -7, 12, 12, 5), mixHex(P.SKIN_VAL, P.SYSTEM_WHITE, 0.35), P.SKIN_VAL_SHADOW, { off: 2, lw: 0.8, rim: false });
      fillA(c, rrect(-5, -7, 10, 2.5, 1.2), P.INK_BLACK, 0.55);
      c.restore();
    }
    o.tips = o.tips || [];
    o.tips[fi] = [px, py];
  }

  cel(c, R, palm, skin, skinSh, { off: 12, g: [0, 30, 60], hi: skinHi, hiK: 0.3, lw: 1.6, rimW: 4 });
  for (const [rx, ry] of roots) {
    fillA(c, ell(rx, ry + 6, 6, 3.5), skinHi, 0.5);
    stroke(c, (cc) => { cc.moveTo(rx * 0.4, 70); cc.quadraticCurveTo(rx * 0.7, 40, rx, ry + 10); }, skinSh, 1.2, 0.35);
  }
  const tc = curl[0] ?? 0;
  const t0 = [38, 40];
  const t1 = [62 - tc * 18, 6 + tc * 4];
  const t2 = [70 - tc * 34, -22 + tc * 14];
  cel(c, R, capsule(t0, t1, 15, 12), skin, skinSh, { off: 5, hi: skinHi, lw: 1.4, rimW: 3 });
  cel(c, R, capsule(t1, t2, 12, 10), skin, skinSh, { off: 4, hi: skinHi, lw: 1.4, rimW: 3 });
  o.thumbTip = t2;

  const r2 = rng || mulberry32(1);
  for (let k = 0; k < 10; k++) {
    fillA(c, ell(-30 + r2() * 60, 10 + r2() * 60, 3 + r2() * 6, 1.5 + r2() * 3, r2()), P.INK_BLACK, 0.18 + r2() * 0.16);
  }
  stroke(c, (cc) => { cc.moveTo(-20, 30); cc.lineTo(4, 22); }, P.SCAR_PALE, 1.6, 0.6);

  if (veins) {
    const vr = mulberry32(hashSeed(R.seed, 'handveins'));
    for (let k = 0; k < 4; k++) {
      let vx = -20 + k * 14;
      let vy = 140;
      const pts = [[vx, vy]];
      for (let j = 0; j < 7; j++) {
        vx += (vr() - 0.5) * 12;
        vy -= 16 + vr() * 6;
        pts.push([vx, vy]);
      }
      stroke(c, (cc) => { cc.moveTo(pts[0][0], pts[0][1]); for (const p of pts) cc.lineTo(p[0], p[1]); }, P.ROOT_CYAN, 2.6, 0.95);
      stroke(c, (cc) => { cc.moveTo(pts[0][0], pts[0][1]); for (const p of pts) cc.lineTo(p[0], p[1]); }, P.PURE_WHITE, 0.9, 0.8);
    }
    drawGlow(c, 0, 60, 90, P.ROOT_CYAN, 0.25);
  }
  c.restore();
}

function drawPort(c, R, x, y, r) {
  cel(c, R, circ(x, y, r * 1.5), P.SKIN_VAL, P.SKIN_VAL_SHADOW, { off: r * 0.2, lw: 1.2 });
  cel(c, R, circ(x, y, r), P.SHOP_STEEL_LIGHT, P.SHOP_STEEL, { off: r * 0.18, hi: P.SYSTEM_SILVER, lw: 1.6 });
  fillA(c, circ(x, y, r * 0.62), P.INK_BLACK, 1);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    fillA(c, circ(x + Math.cos(a) * r * 0.38, y + Math.sin(a) * r * 0.38, r * 0.08), P.COPPER_BRIGHT, 1);
  }
  stroke(c, circ(x, y, r * 0.8), P.SYSTEM_SILVER, 1.2, 0.55);
}

function drawMacroHand(c, R) {
  const v = R.d.hand || (R.root ? 'root_port' : 'tremor');
  const rng = mulberry32(hashSeed(R.seed, 'macrohand', v));
  const rootOn = R.root || v === 'root_port' || v === 'palm_port';
  drawMacroBgBox(c, R, P.RAIN_MID, rootOn ? P.ROOT_CYAN_DIM : v === 'solder_iron' ? P.HEAT_AMBER : P.NEON_MAGENTA);
  const sleeve = R.duster ? P.VAL_DUSTER : P.VAL_HOODIE;
  const sleeveSh = R.duster ? P.VAL_DUSTER_SHADOW : P.VAL_HOODIE_SHADOW;

  if (v === 'root_port' || v === 'palm_port') {
    cel(c, R, rrect(-130, -170, 260, 170, 0), P.SHOP_STEEL, P.RAIN_MID, { off: 30, hi: P.SHOP_STEEL_LIGHT, hiA: 0.5, ink: false, rim: false });
    for (let k = 0; k < 5; k++) stroke(c, (cc) => { cc.moveTo(-130 + rng() * 260, -170 + rng() * 170); cc.lineTo(-130 + rng() * 260, -170 + rng() * 170); }, P.SHOP_STEEL_LIGHT, 1, 0.4);
    drawPort(c, R, 0, -86, 34);
    drawRainOnSurfaceLocal(c, R, { x: -130, y: -170, w: 260, h: 170 });
    const curl = v === 'palm_port' ? [0.1, 0.05, 0.05, 0.1, 0.15] : [0.25, 0.1, 0.75, 0.85, 0.9];
    drawMacroHandShape(c, R, { x: 10, y: -150, rot: Math.PI * 0.92, s: 1.3, curl, back: true, veins: true, rng, sleeve, sleeveSh });
    const fl = 0.8 + 0.2 * Math.sin(R.t * 20);
    drawGlow(c, 0, -86, 120, P.ROOT_CYAN, 0.55 * fl);
    drawGlow(c, 0, -86, 34, P.PURE_WHITE, 0.6 * fl);
    for (let k = 0; k < 10; k++) {
      const a = rng() * Math.PI * 2;
      const l = 30 + rng() * 60;
      let x = 0;
      let y = -86;
      const pts = [[x, y]];
      for (let j = 0; j < 4; j++) {
        x += (Math.cos(a + (rng() - 0.5)) * l) / 4;
        y += (Math.sin(a + (rng() - 0.5)) * l) / 4;
        pts.push([x, y]);
      }
      stroke(c, (cc) => { cc.moveTo(0, -86); for (const p of pts) cc.lineTo(p[0], p[1]); }, P.ROOT_CYAN_PALE, 1.6, 0.9);
    }
    return { contact: [0, -86] };
  }

  if (v === 'solder_iron') {
    // Battered brass & wood-handled soldering iron held diagonally in Val's greasy mechanic hand
    c.save();
    c.translate(12, -250);
    c.rotate(0.55);
    cel(c, R, rrect(-14, -40, 28, 120, 8), P.COPPER_COLD, P.SHOP_RUST, { off: 6, hi: P.COPPER_BRIGHT, hiA: 0.45, lw: 1.4 });
    cel(c, R, rrect(-16, -68, 32, 32, 4), P.COPPER_BRIGHT, P.COPPER_COLD, { off: 5, hi: P.HEAT_WHITE_HOT, hiA: 0.55, lw: 1.3 });
    cel(c, R, capsule([0, -68], [0, -162], 8, 2.5), P.SYSTEM_SILVER, P.SHOP_STEEL, { off: 4, hi: P.PURE_WHITE, lw: 1.2 });
    drawGlow(c, 0, -162, 54, P.HEAT_ORANGE, 0.78);
    drawGlow(c, 0, -162, 18, P.HEAT_WHITE_HOT, 0.92);
    fillA(c, circ(0, -162, 4.5), P.HEAT_WHITE_HOT, 0.98);
    c.restore();
    drawMacroHandShape(c, R, { x: -4, y: -156, rot: 0.52, s: 1.22, curl: [0.68, 0.72, 0.85, 0.88, 0.82], rng, sleeve, sleeveSh });
    return { contact: [92, -370] };
  }

  if (v === 'tremor') {
    const amp = 5;
    for (let g = 2; g >= 1; g--) {
      const ox = Math.sin(R.t * 31 + g * 2.1) * amp * g;
      const oy = Math.cos(R.t * 27 + g) * amp * 0.6 * g;
      c.save();
      c.globalAlpha = 0.18 / g;
      drawMacroHandShape(c, R, { x: -8 + ox, y: -182 + oy, rot: 0.06, s: 1.24, curl: [0.1, 0.25, 0.2, 0.3, 0.35], rng: mulberry32(3), sleeve, sleeveSh });
      c.restore();
    }
    const jx = Math.sin(R.t * 37) * 2.4;
    const jy = Math.cos(R.t * 29) * 1.6;
    drawMacroHandShape(c, R, { x: -8 + jx, y: -182 + jy, rot: 0.06, s: 1.24, curl: [0.1, 0.25, 0.2, 0.3, 0.35], rng, sleeve, sleeveSh });
    for (let k = 0; k < 6; k++) stroke(c, (cc) => { const y = -335 + k * 22; cc.moveTo(88, y); cc.lineTo(102, y + 4); }, P.SYSTEM_SILVER, 2, 0.55);
    return { contact: [-8, -260] };
  }

  if (v === 'spike') {
    const sp = (cc) => {
      cc.moveTo(-120, -60);
      cc.lineTo(80, -400);
      cc.lineTo(96, -392);
      cc.lineTo(-104, -50);
      cc.closePath();
    };
    cel(c, R, sp, P.COPPER_BRIGHT, P.COPPER_COLD, { off: 6, hi: P.HEAT_WHITE_HOT, hiA: 0.7, lw: 1.6 });
    for (let k = 0; k < 9; k++) {
      const u = 0.2 + k * 0.05;
      stroke(c, (cc) => cc.ellipse(lerp(-112, 88, u), lerp(-55, -396, u), 16, 6, -1.04, 0, Math.PI * 2), P.COPPER_COLD, 3, 0.95);
    }
    drawMacroHandShape(c, R, { x: -4, y: -170, rot: 0.6, s: 1.25, curl: [0.7, 0.85, 0.9, 0.9, 0.85], rng, sleeve, sleeveSh });
    fillA(c, ell(60, -340, 4, 18, 0.5), P.PURE_WHITE, 0.7);
    return { contact: [-4, -230] };
  }

  if (v === 'chain' || v === 'cable') {
    for (let k = 0; k < 10; k++) {
      const y = -470 + k * 52;
      if (v === 'cable') {
        cel(c, R, rrect(-12, y, 24, 54, 6), P.INK_BLACK, P.INK_BLACK, { off: 3, hi: P.SHOP_STEEL_LIGHT, hiA: 0.7 });
        continue;
      }
      cel(c, R, k % 2 ? rrect(-5, y, 10, 60, 5) : ell(0, y + 28, 18, 32), mixHex(P.SHOP_RUST, P.COPPER_COLD, 0.4), P.SHOP_RUST, { off: 4, hi: P.COPPER_BRIGHT, hiA: 0.5, lw: 1.4 });
      if (k % 2 === 0) fillA(c, ell(0, y + 28, 9, 22), P.RAIN_MID, 1);
    }
    drawMacroHandShape(c, R, { x: -10, y: -190, rot: Math.PI / 2 + 0.1, s: 1.25, curl: [0.7, 0.9, 0.95, 0.95, 0.9], rng, sleeve, sleeveSh });
    return { contact: [0, -260] };
  }

  if (v === 'cuff_ring') {
    drawMacroHandShape(c, R, { x: 24, y: -250, rot: -0.14, s: 1.08, curl: [0.4, 0.3, 0.5, 0.75, 0.85], rng, sleeve: P.VAL_DUSTER, sleeveSh: P.VAL_DUSTER_SHADOW });
    const bx = 24;
    const by = -86;
    stroke(c, circ(bx, by, 21), BRASS(), 8.5);
    stroke(c, circ(bx, by, 21), P.HEAT_WHITE_HOT, 2, 0.6);
    stroke(c, circ(bx, by, 25.5), P.INK_BLACK, 2);
    stroke(c, circ(bx, by, 16.5), P.INK_BLACK, 2);
    drawMacroHandShape(c, R, { x: -115, y: -32, rot: 1.45, s: 0.68, curl: [0.6, 0.1, 0.9, 0.95, 0.95], rng, sleeve: P.VAL_DUSTER, sleeveSh: P.VAL_DUSTER_SHADOW });
    drawGlow(c, bx, by, 50, P.HEAT_AMBER, 0.32);
    return { contact: [bx, by] };
  }

  cel(c, R, circ(0, -300, 160), P.INK_BLACK, P.INK_BLACK, { off: 10, hi: P.RAIN_LIGHT, hiA: 0.9, hiK: 0.3, rimW: 5 });
  stroke(c, circ(0, -300, 120), P.WARDEN_RED, 8);
  drawGlow(c, 0, -300, 160, P.WARDEN_RED, 0.25);
  fillA(c, ell(-50, -380, 40, 14, -0.6), P.PURE_WHITE, 0.25);
  drawMacroHandShape(c, R, { x: 40, y: -80, rot: -0.35, s: 1.3, curl: [0.6, 0.0, 0.85, 0.9, 0.9], rng, sleeve, sleeveSh });
  drawGlow(c, -8, -244, 30, P.HEAT_ORANGE, 0.5);
  return { contact: [-8, -244] };
}

function drawMacroNeckPort(c, R) {
  const mode = R.d.port || (R.root ? 'root_active' : 'idle');
  const rootOn = mode === 'root_active' || R.root;
  drawMacroBgBox(c, R, P.SHOP_RUST, rootOn ? P.ROOT_CYAN : P.HEAT_AMBER);
  const skinHi = mixHex(P.SKIN_VAL, P.HEAT_WHITE_HOT, 0.28);

  if (rootOn) drawGlow(c, -6, -225, 145, P.ROOT_CYAN, 0.32);
  else drawGlow(c, -20, -240, 140, P.HEAT_AMBER, 0.22);

  // Adult male neck & collarbone slope
  const neckShape = (cc) => {
    cc.moveTo(-98, -420);
    cc.quadraticCurveTo(-70, -270, -74, -168);
    cc.quadraticCurveTo(-96, -108, -148, -60);
    cc.lineTo(156, -60);
    cc.quadraticCurveTo(96, -118, 72, -195);
    cc.quadraticCurveTo(64, -295, 92, -420);
    cc.closePath();
  };
  cel(c, R, neckShape, P.SKIN_VAL, P.SKIN_VAL_SHADOW, { off: 22, g: [0, -230, 140], hi: skinHi, hiA: 0.34, rimW: 4.5 });

  c.save();
  c.beginPath();
  neckShape(c);
  c.clip();
  fillA(c, ell(-10, -390, 108, 42), P.SKIN_VAL_SHADOW, 0.65);
  stroke(c, (cc) => { cc.moveTo(-54, -340); cc.quadraticCurveTo(-20, -230, -8, -118); }, P.SKIN_VAL_SHADOW, 5.5, 0.55);
  stroke(c, (cc) => { cc.moveTo(46, -330); cc.quadraticCurveTo(22, -230, 16, -125); }, P.SKIN_VAL_SHADOW, 3.8, 0.42);
  drawSkinTex(c, -95, -380, 190, 280, R.seed, 60);

  if (rootOn) {
    const vr = mulberry32(hashSeed(R.seed, 'macro_port_veins'));
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2 + 0.2;
      let vx = -6;
      let vy = -222;
      const pts = [[vx, vy]];
      for (let j = 0; j < 6; j++) {
        vx += Math.cos(ang + (vr() - 0.5) * 0.6) * (16 + vr() * 8);
        vy += Math.sin(ang + (vr() - 0.5) * 0.6) * (16 + vr() * 8);
        pts.push([vx, vy]);
      }
      stroke(c, (cc) => { cc.moveTo(pts[0][0], pts[0][1]); for (const p of pts) cc.lineTo(p[0], p[1]); }, P.ROOT_CYAN, 3.4, 0.95);
      stroke(c, (cc) => { cc.moveTo(pts[0][0], pts[0][1]); for (const p of pts) cc.lineTo(p[0], p[1]); }, P.PURE_WHITE, 1.2, 0.85);
    }
  }
  c.restore();

  // Dark hair nape wisps at top (curved organic tapered locks)
  cel(
    c,
    R,
    (cc) => {
      cc.moveTo(-104, -460);
      cc.lineTo(100, -460);
      cc.lineTo(94, -366);
      cc.quadraticCurveTo(72, -372, 62, -342);
      cc.quadraticCurveTo(44, -356, 30, -332);
      cc.quadraticCurveTo(14, -360, 0, -326);
      cc.quadraticCurveTo(-18, -358, -34, -330);
      cc.quadraticCurveTo(-52, -360, -68, -336);
      cc.quadraticCurveTo(-82, -366, -96, -372);
      cc.closePath();
    },
    P.HAIR_BLACK,
    P.INK_BLACK,
    { off: 12, hi: P.RAIN_LIGHT, hiA: 0.35, rimW: 3.5 }
  );

  // Detailed metal neck port socket
  drawPort(c, R, -6, -222, 34);
  if (rootOn) {
    drawGlow(c, -6, -222, 74, P.ROOT_CYAN, 0.52);
  }

  // Jacket/hoodie collar at bottom
  const cBase = R.duster ? P.VAL_DUSTER : P.VAL_HOODIE;
  const cSh = R.duster ? P.VAL_DUSTER_SHADOW : P.VAL_HOODIE_SHADOW;
  cel(
    c,
    R,
    (cc) => {
      cc.moveTo(-160, -124);
      cc.quadraticCurveTo(0, -82, 160, -128);
      cc.lineTo(160, 0);
      cc.lineTo(-160, 0);
      cc.closePath();
    },
    cBase,
    cSh,
    { off: 16, hi: P.RAIN_LIGHT, hiA: 0.3, lw: 1.5, rimW: 4 }
  );
  drawRainOnSurfaceLocal(c, R, { x: -120, y: -360, w: 240, h: 320 });
}

function drawMacroMouth(c, R) {
  const v = R.d.mouth || (R.nosebleed ? 'nosebleed' : 'whisper');
  const cyan = v === 'whisper_cyan';
  c.fillStyle = applyFogColor(P.RAIN_BG, R.light);
  c.fillRect(BOX.x, BOX.y, BOX.w, BOX.h);
  const LR = { ...R, light: { ...R.light, rim: cyan ? P.ROOT_CYAN : R.light.rim, rimIntensity: cyan ? 1 : R.light.rimIntensity } };

  const face = (cc) => {
    cc.moveTo(-150, -470);
    cc.lineTo(150, -470);
    cc.lineTo(150, -200);
    cc.quadraticCurveTo(120, -40, 20, -10);
    cc.quadraticCurveTo(-60, -10, -150, -120);
    cc.closePath();
  };
  cel(c, LR, face, P.SKIN_VAL, P.SKIN_VAL_SHADOW, { off: 26, g: [0, -250, 220], hi: mixHex(P.SKIN_VAL, P.HEAT_WHITE_HOT, 0.3), hiA: 0.5, rimW: 6, lw: 2 });

  const nose = (cc) => {
    cc.moveTo(-50, -470);
    cc.quadraticCurveTo(-60, -400, -44, -372);
    cc.quadraticCurveTo(0, -350, 46, -374);
    cc.quadraticCurveTo(62, -400, 50, -470);
  };
  cel(c, LR, (cc) => { nose(cc); cc.closePath(); }, P.SKIN_VAL, P.SKIN_VAL_SHADOW, { off: 10, hi: mixHex(P.SKIN_VAL, P.HEAT_WHITE_HOT, 0.4), lw: 1.6 });
  fillA(c, ell(-22, -378, 11, 6, 0.2), P.INK_BLACK, 0.8);
  fillA(c, ell(22, -378, 11, 6, -0.2), P.INK_BLACK, 0.8);
  stroke(c, (cc) => { cc.moveTo(-10, -360); cc.lineTo(-12, -306); cc.moveTo(10, -360); cc.lineTo(12, -306); }, P.SKIN_VAL_SHADOW, 2, 0.7);

  const part = v === 'whisper' || cyan ? 9 : v === 'breath' ? 14 : 3;
  const upper = (cc) => {
    cc.moveTo(-74, -290);
    cc.quadraticCurveTo(-30, -318, 0, -304);
    cc.quadraticCurveTo(30, -318, 74, -290);
    cc.quadraticCurveTo(30, -290 + part * 0.3, 0, -290 + part * 0.3);
    cc.quadraticCurveTo(-30, -290 + part * 0.3, -74, -290);
    cc.closePath();
  };
  const lower = (cc) => {
    cc.moveTo(-66, -288 + part);
    cc.quadraticCurveTo(0, -282 + part, 66, -288 + part);
    cc.quadraticCurveTo(40, -244 + part, 0, -242 + part);
    cc.quadraticCurveTo(-40, -244 + part, -66, -288 + part);
    cc.closePath();
  };
  const lip = mixHex(P.SKIN_VAL, P.BLOOD_DARK, 0.28);
  const lipSh = mixHex(P.SKIN_VAL_SHADOW, P.BLOOD_DARK, 0.3);
  if (part > 4) fillA(c, ell(0, -288 + part / 2, 60, part * 0.7), P.INK_BLACK, 1);
  if (part > 4) fillA(c, rrect(-28, -292, 56, 6, 2), P.SYSTEM_WHITE, 0.85);
  cel(c, LR, upper, lip, lipSh, { off: 6, lw: 1.6, rimW: 4 });
  cel(c, LR, lower, lip, lipSh, { off: 8, hi: mixHex(lip, P.PURE_WHITE, 0.4), hiA: 0.7, lw: 1.6, rimW: 4 });
  fillA(c, ell(-14, -262 + part, 18, 4, -0.1), cyan ? P.ROOT_CYAN_PALE : P.PURE_WHITE, 0.75);
  stroke(c, (cc) => { cc.moveTo(-40, -200); cc.quadraticCurveTo(0, -180, 40, -200); }, P.SKIN_VAL_SHADOW, 2.5, 0.6);

  const rng = mulberry32(hashSeed(R.seed, 'stubble'));
  for (let k = 0; k < 120; k++) {
    const x = -120 + rng() * 240;
    const y = -240 + rng() * 200;
    if (Math.abs(x) < 70 && y < -230) continue;
    fillA(c, circ(x, y, 0.9), P.HAIR_BLACK, 0.35);
  }
  drawRainOnSurfaceLocal(c, R, { x: -120, y: -460, w: 240, h: 420 });

  if (cyan) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    const g = c.createLinearGradient(0, 0, 0, -460);
    g.addColorStop(0, hexToRgba(P.ROOT_CYAN, 0.35));
    g.addColorStop(0.6, hexToRgba(P.ROOT_CYAN, 0.08));
    g.addColorStop(1, hexToRgba(P.ROOT_CYAN, 0));
    c.beginPath();
    face(c);
    c.fillStyle = g;
    c.fill();
    c.restore();
  }
  if (v === 'nosebleed' || R.nosebleed) {
    const dr = (R.t * 0.7) % 1;
    const trail = (cc) => {
      cc.moveTo(22, -374);
      cc.quadraticCurveTo(30, -340, 24, -300);
      cc.quadraticCurveTo(28, -296, 32, -300);
      cc.quadraticCurveTo(36, -340, 30, -372);
      cc.closePath();
    };
    cel(c, R, trail, P.BLOOD_DARK, shadeHex(P.BLOOD_DARK, 0.6), { off: 2, hi: P.ALERT_RED, hiA: 0.6, lw: 1, rim: false });
    fillA(c, ell(30, -298 + dr * 60, 6, 8), P.BLOOD_DARK, 1);
    fillA(c, circ(28, -302 + dr * 60, 2), P.PURE_WHITE, 0.6);
  }
  if (v === 'breath') {
    const rr = mulberry32(hashSeed(R.seed, 'breath'));
    for (let k = 0; k < 12; k++) {
      const u = (R.t * 0.5 + rr()) % 1;
      fillA(c, circ(lerp(0, 120, u) + (rr() - 0.5) * 40, -280 - u * 120 + (rr() - 0.5) * 30, 20 + u * 50), P.FROST_ICE, 0.22 * (1 - u));
    }
  }
}

// ═════════════════════════════ V2 HERO DESIGN (2026-12 redesign) ═════════════════════════════
// 7.6 heads tall (head ≈ 60 px of 455), V-taper torso, techwear duster with orange lining,
// asymmetric high collar with port cut-out, swept layered hair, almond ring eyes.
// The outer contour and the key-side rim are drawn once per figure by a silhouette pass,
// so the inner parts use thin lines and no per-part rim, which avoids a full outline glow.

const cl = (c, R, add, base, sh, o = {}) => cel(c, R, add, base, sh, { rim: false, ...o });

const COL = {
  coat: (R) => (R.duster ? P.VAL_DUSTER : mixHex(P.SPIRE_NAVY, P.VAL_HOODIE_SHADOW, 0.45)),
  coatSh: (R) => (R.duster ? P.VAL_DUSTER_SHADOW : mixHex(P.SPIRE_NAVY, P.INK_BLACK, 0.55)),
  coatHi: (R) => (R.duster ? mixHex(P.VAL_DUSTER, P.RAIN_LIGHT, 0.55) : mixHex(P.SPIRE_STEEL, P.RAIN_LIGHT, 0.6)),
  lining: () => mixHex(P.HEAT_EMBER, P.INK_BLACK, 0.35),
  liningSh: () => mixHex(P.HEAT_EMBER, P.INK_BLACK, 0.7),
  top: () => mixHex(P.INK_BLACK, P.SPIRE_STEEL, 0.32),
  topSh: () => mixHex(P.INK_BLACK, P.SPIRE_NAVY, 0.6),
  hoodie: () => P.VAL_HOODIE,
  hoodieSh: () => P.VAL_HOODIE_SHADOW,
  hoodieHi: () => mixHex(P.VAL_HOODIE, P.RAIN_LIGHT, 0.32),
  pants: () => mixHex(P.VAL_HOODIE_SHADOW, P.INK_BLACK, 0.3),
  pantsSh: () => mixHex(P.VAL_HOODIE_SHADOW, P.INK_BLACK, 0.7),
  boot: () => mixHex(P.INK_BLACK, P.SHOP_STEEL, 0.38),
  bootSh: () => mixHex(P.INK_BLACK, P.SHOP_STEEL, 0.1),
  strap: () => mixHex(P.INK_BLACK, P.SHOP_STEEL, 0.25),
  metal: () => P.SYSTEM_SILVER,
  glove: () => mixHex(P.INK_BLACK, P.SHOP_STEEL, 0.45),
  hair: () => mixHex(P.HAIR_BLACK, P.SPIRE_STEEL, 0.14),
  hairSh: () => mixHex(P.HAIR_BLACK, P.INK_BLACK, 0.65),
  hairHi: () => mixHex(P.SYSTEM_SILVER, P.THERMAL_MID, 0.55),
  skin: () => P.SKIN_VAL,
  skinLit: () => mixHex(P.SKIN_VAL, P.HEAT_WHITE_HOT, 0.21),
  skinHi: () => mixHex(P.SKIN_VAL, P.HEAT_WHITE_HOT, 0.32),
  skinSh: () => P.SKIN_VAL_SHADOW,
};

function sway(R, k, amp = 1, speed = 1.6) {
  return Math.sin(R.t * speed + k * 1.37) * amp + Math.sin(R.t * speed * 0.53 + k * 2.1) * amp * 0.4;
}

// ───────────── Rig ─────────────
const HEAD_K = 1.12;
const BASE2 = {
  head: [3, -422],
  neck: [1, -382],
  pelvis: [3, -240],
  sh: [[-54, -365], [54, -362]],
  el: [[-66, -298], [66, -296]],
  ha: [[-40, -248], [54, -230]],
  hip: [[-21, -235], [23, -243]],
  kn: [[-27, -122], [19, -125]],
  ft: [[-38, -2], [14, 0]],
  tilt: 0.03,
  coatOpen: 0.62,
  pockets: [true, false],
  iron: false,
  sit: false,
  stool: false,
  chin: 2.5,
};

const POSES2 = {
  stand_idle: {},
  hands_in_pockets: {
    el: [[-68, -300], [68, -296]],
    ha: [[-40, -248], [42, -252]],
    coatOpen: 0.85,
    pockets: [true, true],
    chin: 3.5,
  },
  hold_iron: {
    el: [[-68, -300], [66, -298]],
    ha: [[-40, -248], [52, -346]],
    pockets: [true, false],
    iron: 'hand',
    coatOpen: 0.6,
  },
  walk_away: {
    head: [-2, -421],
    el: [[-62, -300], [68, -302]],
    ha: [[-50, -236], [72, -236]],
    hip: [[-21, -240], [21, -240]],
    kn: [[-25, -126], [23, -118]],
    ft: [[-32, -8], [32, 0]],
    pockets: [false, false],
    coatOpen: 0.2,
    flow: 1,
  },
};

const OLD_SCALE = [1.25, 1.077];
function legacyRig(p) {
  const o = {};
  for (const k of ['head', 'neck', 'pelvis']) if (p[k]) o[k] = [p[k][0] * OLD_SCALE[0], p[k][1] * OLD_SCALE[1]];
  for (const k of ['sh', 'el', 'ha', 'hip', 'kn', 'ft']) {
    if (p[k]) o[k] = p[k].map((v) => [v[0] * OLD_SCALE[0], v[1] * OLD_SCALE[1]]);
  }
  for (const k of ['tilt', 'sit', 'stool', 'iron']) if (p[k] != null) o[k] = p[k];
  return o;
}

function getRig(pose, view, R = null) {
  let p = POSES2[pose];
  if (!p) {
    const lp = LEGACY_POSES[pose] || {};
    const from = lp.from ? legacyRig(LEGACY_POSES[lp.from]) : {};
    p = { ...from, ...legacyRig(lp) };
    if (lp.iron) p.iron = 'hand';
  }
  const r = { ...BASE2, ...p };
  for (const k of ['sh', 'el', 'ha', 'hip', 'kn', 'ft']) r[k] = r[k].map((v) => [...v]);
  for (const k of ['head', 'neck', 'pelvis']) r[k] = [...r[k]];
  r.pockets = [...r.pockets];
  if (pose !== 'stand_idle' && !POSES2[pose]) {
    // legacy poses: keep their neck/shoulder relation sane
    r.pockets = [false, false];
    if (!p.neck) r.neck = [r.head[0] - 2, r.head[1] + 40];
    if (!p.sh) r.sh = [[r.neck[0] - 55, r.neck[1] + 17], [r.neck[0] + 53, r.neck[1] + 20]];
    if (!p.pelvis) r.pelvis = [(r.hip[0][0] + r.hip[1][0]) / 2, (r.hip[0][1] + r.hip[1][1]) / 2];
  }
  if (R?.breath) {
    const shY = R.breath.shoulderY ?? 0;
    const hdY = R.breath.headY ?? 0;
    r.sh[0][1] += shY;
    r.sh[1][1] += shY;
    r.el[0][1] += shY * 0.5;
    r.el[1][1] += shY * 0.5;
    r.head[1] += hdY;
    r.neck[1] += hdY * 0.5;
  }
  const wf = view === 'profile' ? 0.45 : view === '3/4' ? 0.84 : 1;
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
      r.el[i][0] += dx * 0.85;
      r.ha[i][0] += dx * 0.7;
    }
    if (view === 'profile') {
      squash(r.kn, 0.6);
      squash(r.ft, 0.6);
    }
  }
  if (view === 'front' || view === 'back') {
    r.head[0] *= 0.35;
    r.neck[0] *= 0.35;
  }
  return r;
}

// ───────────── Silhouette pass: outer ink contour only (no global neon outline) ─────────────
function silhouettePass(c, R, scale, bounds, bodyFn) {
  const ow = clamp(2.1 * scale, 1.5, 5.5);
  drawSilhouettePass(c, bounds, ow, P.INK_BLACK, bodyFn, false);
}

// Thin fading key-side rim stroke (head, shoulder, one arm edge only)
function keySideSign(R) {
  const kd = R?.light?.keyDir || [-0.65, -0.75];
  const facing = R?.facing === -1 ? -1 : 1;
  return (kd[0] * facing) <= 0 ? -1 : 1; // -1 = screen-left is lit, +1 = screen-right is lit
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

// ───────────── Aura (heat shimmer + embers) ─────────────
function drawAuraBack(c, R, cx, top) {
  if (!R.aura) return;
  const rng = mulberry32(hashSeed(R.seed, 'aura'));
  withCleanCtx(c, (cc) => {
    cc.globalCompositeOperation = 'lighter';
    const g = cc.createRadialGradient(cx, top + 200, 20, cx, top + 200, 300);
    g.addColorStop(0, hexToRgba(P.HEAT_ORANGE, 0.16));
    g.addColorStop(0.6, hexToRgba(P.HEAT_EMBER, 0.07));
    g.addColorStop(1, hexToRgba(P.HEAT_EMBER, 0));
    cc.fillStyle = g;
    cc.beginPath();
    cc.ellipse(cx, top + 210, 170, 300, 0, 0, Math.PI * 2);
    cc.fill();
    for (let k = 0; k < 9; k++) {
      const x0 = cx - 110 + rng() * 220;
      const ph = (R.t * 0.35 + rng()) % 1;
      cc.strokeStyle = hexToRgba(P.HEAT_AMBER, 0.13 * Math.sin(ph * Math.PI));
      cc.lineWidth = 2 + rng() * 3;
      cc.beginPath();
      for (let s = 0; s <= 12; s++) {
        const y = top + 420 - s * 34 - ph * 60;
        const x = x0 + Math.sin(s * 0.9 + R.t * 3 + k) * 6;
        if (s === 0) cc.moveTo(x, y);
        else cc.lineTo(x, y);
      }
      cc.stroke();
    }
  });
}

function drawAuraFront(c, R, cx, top) {
  if (!R.aura) return;
  const rng = mulberry32(hashSeed(R.seed, 'embers'));
  for (let k = 0; k < 26; k++) {
    const ph = (R.t * (0.25 + rng() * 0.3) + rng()) % 1;
    const x = cx - 120 + rng() * 240 + Math.sin(ph * 6 + k) * 10;
    const y = top + 460 - ph * 520;
    const r = 1 + rng() * 1.8;
    const a = Math.sin(ph * Math.PI);
    drawGlow(c, x, y, r * 5, P.HEAT_ORANGE, 0.35 * a);
    fillA(c, circ(x, y, r), mixHex(P.HEAT_AMBER, P.HEAT_WHITE_HOT, 0.4), 0.9 * a);
  }
}

// ───────────── Sculpted Leg (thigh quad swell, knee joint, calf swell, ankle taper) ─────────────
function sculptedLegPath(hip, kn, ank, far, prof) {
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

    const k = far * (prof ? 0.92 : 1);
    const rHip = 19.5 * k;
    const rThigh = 18.8 * k;
    const rKnee = 11.4 * k;
    const rCalf = 13.6 * k;
    const rAnk = 8.6 * k;

    const tMx = lerp(hip[0], kn[0], 0.42);
    const tMy = lerp(hip[1], kn[1], 0.42);
    const cMx = lerp(kn[0], ank[0], 0.34);
    const cMy = lerp(kn[1], ank[1], 0.34);

    c.moveTo(hip[0] + n0x * rHip, hip[1] + n0y * rHip);
    c.quadraticCurveTo(tMx + n0x * rThigh, tMy + n0y * rThigh, kn[0] + nmx * rKnee, kn[1] + nmy * rKnee);
    c.quadraticCurveTo(cMx + n1x * rCalf, cMy + n1y * rCalf, ank[0] + n1x * rAnk, ank[1] + n1y * rAnk);
    c.arc(ank[0], ank[1], rAnk, a1 + Math.PI / 2, a1 - Math.PI / 2, true);
    c.quadraticCurveTo(cMx - n1x * (rCalf * 0.92), cMy - n1y * (rCalf * 0.92), kn[0] - nmx * rKnee, kn[1] - nmy * rKnee);
    c.quadraticCurveTo(tMx - n0x * (rThigh * 0.95), tMy - n0y * (rThigh * 0.95), hip[0] - n0x * rHip, hip[1] - n0y * rHip);
    c.arc(hip[0], hip[1], rHip, a0 - Math.PI / 2, a0 + Math.PI / 2, true);
    c.closePath();
  };
}

// ───────────── Legs & boots ─────────────
function drawLeg2(c, R, rig, i, view) {
  const hip = rig.hip[i];
  const kn = rig.kn[i];
  const ft = rig.ft[i];
  const ank = [ft[0] + (kn[0] - ft[0]) * 0.12, ft[1] - 30];
  const far = i === 0 ? 0.94 : 1;
  cl(c, R, sculptedLegPath(hip, kn, ank, far, view === 'profile'), COL.pants(), COL.pantsSh(), { off: 6.5, lw: 0.9 });
  if (view !== 'back') {
    // cargo pocket on the outer thigh
    const s = i === 0 ? -1 : 1;
    const px = hip[0] + (kn[0] - hip[0]) * 0.42 + s * 9.5;
    const py = hip[1] + (kn[1] - hip[1]) * 0.42;
    cl(c, R, rrect(px - 7, py - 10, 14, 22, 3), COL.pantsSh(), COL.pantsSh(), { off: 2, lw: 0.6 });
    stroke(c, (cc) => { cc.moveTo(px - 7, py - 5); cc.lineTo(px + 7, py - 5); }, P.INK_BLACK, 0.9, 0.8);
  }
  // kneecap & knee fold
  stroke(c, (cc) => { cc.moveTo(kn[0] - 6.5, kn[1] - 4); cc.quadraticCurveTo(kn[0], kn[1] - 7, kn[0] + 6.5, kn[1] - 4); }, P.INK_BLACK, 0.75, 0.45);
  stroke(c, (cc) => { cc.moveTo(kn[0] - 6.5, kn[1] + 2); cc.quadraticCurveTo(kn[0], kn[1] + 6, kn[0] + 6.5, kn[1] + 1); }, P.INK_BLACK, 0.85, 0.55);
  // boot: chunky, with strap and thick sole
  const toe = view === 'profile' ? 1 : view === 'back' ? 0 : i === 0 ? -0.35 : 0.5;
  const bx = ank[0];
  const top = ank[1] - 8;
  const boot = (cc) => {
    cc.moveTo(bx - 11, top);
    cc.lineTo(bx + 11, top);
    cc.quadraticCurveTo(bx + 12, ft[1] - 14, bx + 12 + toe * 16, ft[1] - 12);
    cc.quadraticCurveTo(bx + 16 + toe * 18, ft[1] - 8, bx + 14 + toe * 18, ft[1] - 2);
    cc.lineTo(bx - 13 + Math.min(0, toe) * 10, ft[1] - 2);
    cc.quadraticCurveTo(bx - 14, ft[1] - 16, bx - 11, top);
    cc.closePath();
  };
  cl(c, R, boot, COL.boot(), COL.bootSh(), { off: 4, hi: P.SHOP_STEEL_LIGHT, hiA: 0.5, lw: 1 });
  cl(c, R, rrect(bx - 15 + Math.min(0, toe) * 10, ft[1] - 6, 30 + Math.abs(toe) * 18, 6, 2), P.INK_BLACK, P.INK_BLACK, { off: 1, lw: 0.6 });
  cl(c, R, rrect(bx - 11.5, top + 8, 23, 4.5, 1.5), COL.strap(), COL.strap(), { off: 1, lw: 0.6 });
  fillA(c, rrect(bx + 2, top + 8.5, 4, 3.5, 0.8), COL.metal(), 0.9);
  // pant tuck bloused over the boot top
  cl(c, R, ell(bx, top + 1, 12.5, 4.5), COL.pants(), COL.pantsSh(), { off: 2, lw: 0.8 });
}

// ───────────── Coat ─────────────
function coatGeom(R, rig, view) {
  const hemY = Math.min(-8, rig.pelvis[1] + 158);
  const flow = rig.flow ? 1 : 0;
  const cSway = (R.clothSway || 0) * 16;
  const sw = (k) => sway(R, k, 3 + flow * 6, 1.4 + flow * 1.6) - flow * 10 + cSway;
  const open = rig.coatOpen;
  const cx = (rig.sh[0][0] + rig.sh[1][0]) / 2;
  const flareL = view === 'profile' ? 32 : 48;
  const flareR = view === 'profile' ? 42 : 62; // asymmetric hem flare with volume
  return { hemY, sw, open, cx, flare: (flareL + flareR) / 2, flareL, flareR, cSway };
}

function hemTails(cc, x0, x1, y, R, seed, n = 5) {
  // frayed hem: jagged tails that swing slightly
  for (let k = 1; k <= n; k++) {
    const u = k / n;
    const x = lerp(x0, x1, u);
    const tail = (k % 2 ? 7 : 3) + (k === n - 1 ? 6 : 0);
    const s = sway(R, seed + k, 1.6, 2.2);
    cc.lineTo(lerp(x0, x1, u - 0.5 / n) + s, y + tail);
    cc.lineTo(x, y + (k === n ? 0 : 1));
  }
}

function drawCoatBack(c, R, rig, view, G) {
  // inner back panel visible between the legs; orange-tinted lining
  const { hemY, sw, cx, flareL, flareR } = G;
  const back = (cc) => {
    cc.moveTo(rig.hip[0][0] - 10, rig.pelvis[1] - 30);
    cc.lineTo(rig.hip[1][0] + 10, rig.pelvis[1] - 30);
    cc.quadraticCurveTo(cx + flareR * 0.9, hemY - 60, cx + flareR + sw(1), hemY - 4);
    hemTails(cc, cx + flareR + sw(1), cx - flareL + sw(2), hemY - 4, R, 3, 6);
    cc.quadraticCurveTo(cx - flareL * 0.9, hemY - 60, rig.hip[0][0] - 10, rig.pelvis[1] - 30);
    cc.closePath();
  };
  if (view === 'back') {
    cl(c, R, back, COL.coatSh(R), mixHex(COL.coatSh(R), P.INK_BLACK, 0.5), { off: 6, lw: 0.9 });
  } else {
    cl(c, R, back, COL.lining(), COL.liningSh(), { off: 10, deep: true, lw: 0.9 });
    // inner shading: darker toward the middle so the legs pop
    fillA(c, back, P.INK_BLACK, 0.35);
  }
}

function frontPanel(rig, G, s, R, view) {
  // s = 0 (screen-left panel) / 1 (screen-right panel)
  const sg = s === 0 ? -1 : 1;
  const sh = rig.sh[s];
  const { hemY, sw, cx, open } = G;
  const flare = s === 0 ? G.flareL : G.flareR;
  const nx = rig.neck[0] + sg * 13;
  const ny = rig.neck[1] + 4;
  const innerX = cx + sg * (6 + open * 9);
  const innerHem = cx + sg * (8 + open * 36) + sw(s * 5 + 2);
  const outerHem = cx + sg * (flare + 8) + sw(s * 5 + 4);
  const waistX = cx + sg * (view === 'profile' ? 19 : 27);
  return (cc) => {
    cc.moveTo(nx, ny);
    // trapezius slope over broad masculine deltoid — drapes with volume
    cc.quadraticCurveTo(lerp(nx, sh[0], 0.52), sh[1] - 5, sh[0] + sg * 9, sh[1] + 6);
    cc.quadraticCurveTo(waistX + sg * 4, rig.pelvis[1] - 72, rig.hip[s][0] + sg * 17, rig.pelvis[1]);
    cc.quadraticCurveTo(cx + sg * (flare + 2), hemY - 68, outerHem, hemY);
    // frayed tails toward the inner edge
    const n = 4;
    for (let k = 1; k <= n; k++) {
      const u = k / n;
      const x = lerp(outerHem, innerHem, u);
      const tail = k % 2 ? 9 : 4;
      cc.lineTo(lerp(outerHem, innerHem, u - 0.5 / n) + sway(R, s * 9 + k, 2, 2.3), hemY + tail);
      cc.lineTo(x, hemY + 1);
    }
    cc.quadraticCurveTo(innerX + sg * 4, rig.pelvis[1] - 10, innerX, rig.sh[s][1] + 40);
    cc.quadraticCurveTo(innerX - sg * 2, ny + 12, nx, ny);
    cc.closePath();
  };
}

function drawHoodieDrawstrings(c, R, ox, oy, scaleK = 1) {
  const phys = R.physics;
  const sw = (R.clothSway || 0) * 4 + sway(R, 41, 1.4, 1.7);
  for (const s of [-1, 1]) {
    const ax = ox + s * 4.5 * scaleK;
    const ay = oy;
    let pts;
    if (phys) {
      const pt = phys.t ?? R.t ?? 0;
      const vx = ((phys.vel?.x ?? 0) * (R.facing || 1)) / Math.max(0.5, scaleK);
      const vy = (phys.vel?.y ?? 0) / Math.max(0.5, scaleK);
      pts = chainPose(pt, {
        anchor: { x: ax, y: ay },
        anchorMotion: (tt) => ({ x: ax + vx * (tt - pt), y: ay + vy * (tt - pt) }),
        segments: 4,
        segLen: 5.5 * scaleK,
        stiffness: 0.68,
        damping: 0.35,
        gravity: 1,
        wind: phys.wind,
        seed: hashSeed(phys.seed ?? R.seed ?? 1, 'val_drawstring', s),
      });
    } else {
      const len = 21 * scaleK;
      pts = [
        { x: ax, y: ay },
        { x: ax + s * 0.6 * scaleK + sw * 0.35, y: ay + len * 0.5 },
        { x: ax + s * 1.1 * scaleK + sw * 0.8, y: ay + len },
      ];
    }
    stroke(c, (q) => {
      q.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) q.lineTo(pts[i].x, pts[i].y);
    }, P.INK_BLACK, 2.5 * scaleK, 0.9);
    stroke(c, (q) => {
      q.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) q.lineTo(pts[i].x, pts[i].y);
    }, P.SYSTEM_SILVER, 1.3 * scaleK, 0.95);
    const tip = pts[pts.length - 1];
    fillA(c, rrect(tip.x - 1.3 * scaleK, tip.y - 1.2 * scaleK, 2.6 * scaleK, 3.6 * scaleK, 0.8), P.SYSTEM_SILVER, 1);
  }
}

function drawTorsoTop(c, R, rig, view) {
  // Hoodie worn under the open duster coat: broad V-tapered torso with chest plane & trapezius slope
  const [a, b] = rig.sh;
  const cx = (a[0] + b[0]) / 2;
  const prof = view === 'profile';
  const wWaist = prof ? 15 : view === '3/4' ? 21 : 23.5;
  const waistY = rig.pelvis[1] - 54;
  const shY = (a[1] + b[1]) * 0.5;
  const chestY = lerp(shY, waistY, 0.42);
  const torso = smoothPoly([
    [rig.neck[0] - 13, rig.neck[1] + 2],
    [a[0] + 6, a[1] + 3],
    [cx - wWaist * 1.35, chestY],
    [cx - wWaist, waistY],
    [rig.hip[0][0] - 5, rig.pelvis[1] + 4],
    [rig.hip[1][0] + 5, rig.pelvis[1] + 2],
    [cx + wWaist, waistY],
    [cx + wWaist * 1.35, chestY],
    [b[0] - 6, b[1] + 3],
    [rig.neck[0] + 13, rig.neck[1] + 2],
  ]);
  cl(c, R, torso, COL.hoodie(), COL.hoodieSh(), { off: 10, hi: COL.hoodieHi(), hiA: 0.45, lw: 0.95 });
  if (view === 'back') return;
  const topY = rig.neck[1] + 8;
  // Visible chest plane (pectoral contour + under-pec cel shadow)
  if (!prof) {
    const pecW = view === '3/4' ? 24 : 29;
    const pecOff = view === '3/4' ? 3 : 0;
    stroke(c, (cc) => {
      cc.moveTo(cx + pecOff - pecW, chestY - 4);
      cc.quadraticCurveTo(cx + pecOff - pecW * 0.5, chestY + 6, cx + pecOff - 2, chestY + 4);
      cc.moveTo(cx + pecOff + 2, chestY + 4);
      cc.quadraticCurveTo(cx + pecOff + pecW * 0.5, chestY + 6, cx + pecOff + pecW, chestY - 4);
    }, P.INK_BLACK, 0.85, 0.48);
  }
  // Hoodie V-collar opening + centre zip/seam line
  stroke(c, (cc) => {
    cc.moveTo(cx - 10, topY - 2);
    cc.quadraticCurveTo(cx, topY + 13, cx + 10, topY - 2);
  }, P.INK_BLACK, 1.0, 0.72);
  stroke(c, (cc) => {
    cc.moveTo(cx, topY + 10);
    cc.lineTo(cx, rig.pelvis[1] - 16);
  }, P.INK_BLACK, 0.9, 0.55);
  // Kangaroo pocket seam & ribbed hoodie hem hint above belt
  const pktY = rig.pelvis[1] - 42;
  stroke(c, (cc) => {
    cc.moveTo(cx - 18, pktY);
    cc.lineTo(cx + 18, pktY);
    cc.moveTo(cx - 18, pktY);
    cc.lineTo(cx - 21, pktY + 16);
    cc.moveTo(cx + 18, pktY);
    cc.lineTo(cx + 21, pktY + 16);
  }, P.INK_BLACK, 0.75, 0.48);
  // Hoodie drawstrings
  drawHoodieDrawstrings(c, R, cx, topY + 6, 1);
}

function drawBelt(c, R, rig, view) {
  const y = rig.pelvis[1] - 18;
  const x0 = rig.hip[0][0] - 8;
  const x1 = rig.hip[1][0] + 8;
  cl(c, R, rrect(x0, y, x1 - x0, 8, 2), COL.strap(), P.INK_BLACK, { off: 1.5, lw: 0.7 });
  if (view === 'back') return;
  const cx = (x0 + x1) / 2;
  cl(c, R, rrect(cx - 5, y - 1, 10, 10, 2), COL.metal(), P.SHOP_STEEL, { off: 1.5, lw: 0.6 });
  fillA(c, rrect(cx - 1, y + 2, 2, 4, 0.5), P.HEAT_ORANGE, 0.9);
  // pouch on the off-hip (jiggles slightly with tagJiggle)
  const jRot = (R.tagJiggle || 0) * 0.16;
  withCleanCtx(c, (q) => {
    q.translate(x0 + 8, y + 6);
    if (jRot) q.rotate(jRot);
    cl(q, R, rrect(-6, 0, 12, 15, 3), COL.strap(), P.INK_BLACK, { off: 2, lw: 0.6 });
  });
}

function drawIronHolster(c, R, rig) {
  if (rig.iron === 'hand') return;
  const x = rig.hip[1][0] + 6;
  const y = rig.pelvis[1] - 12;
  const jRot = (R.tagJiggle || 0) * 0.14;
  withCleanCtx(c, (q) => {
    q.translate(x, y);
    if (jRot) q.rotate(jRot);
    cl(q, R, rrect(-5, 0, 10, 28, 3), COL.strap(), P.INK_BLACK, { off: 2, lw: 0.7 });
    cl(q, R, rrect(-3.2, -16, 6.4, 18, 2.5), mixHex(P.SHOP_RUST, P.COPPER_COLD, 0.5), P.SHOP_RUST, { off: 1.5, lw: 0.7 });
    fillA(q, rrect(-3.2, -10, 6.4, 2, 0.5), P.HEAT_ORANGE, 0.9);
  });
}

function drawSolderIron(c, R, p, ang) {
  withCleanCtx(c, (cc) => {
    cc.translate(p[0], p[1]);
    cc.rotate(ang);
    cl(cc, R, rrect(-6, -5, 30, 10, 4), mixHex(P.SHOP_RUST, P.COPPER_COLD, 0.5), P.SHOP_RUST, { off: 2, lw: 0.8 });
    fillA(cc, rrect(4, -5, 3, 10, 0.5), P.HEAT_ORANGE, 0.95);
    cl(cc, R, rrect(24, -3, 16, 6, 1.5), P.SYSTEM_SILVER, P.SHOP_STEEL, { off: 1.2, lw: 0.7 });
    cl(cc, R, poly([[40, -2], [54, 0], [40, 2]]), P.COPPER_BRIGHT, P.COPPER_COLD, { off: 1, lw: 0.6 });
    drawGlow(cc, 54, 0, 12, P.HEAT_ORANGE, 0.8);
    fillA(cc, circ(54, 0, 1.6), P.HEAT_WHITE_HOT, 1);
  });
}

// ───────────── Arms & hands ─────────────
function drawHand2(c, R, w, dir, near) {
  const ang = Math.atan2(dir[1], dir[0]);
  withCleanCtx(c, (cc) => {
    cc.translate(w[0], w[1]);
    cc.rotate(ang - Math.PI / 2);
    const k = near ? 1.14 : 1.06;
    cc.scale(k, k);
    // glove palm (fingerless), naturally curled fingers in skin, relaxed thumb
    const palm = (q) => {
      q.moveTo(-6.5, -1);
      q.quadraticCurveTo(-8, 7, -6.5, 14);
      q.lineTo(6.5, 14.5);
      q.quadraticCurveTo(8, 7, 6.5, -1);
      q.closePath();
    };
    // [baseX, baseY, midDx, midDy, tipDx, tipDy] — natural relaxed curl (index looser, pinky more curled)
    const fingers = [
      [-4.8, 14, -0.4, 5.2, 0.8, 9.6],
      [-1.6, 14.5, -0.2, 5.5, 1.4, 10.2],
      [1.6, 14.5, 0.0, 4.8, 1.8, 8.8],
      [4.6, 14, 0.2, 3.8, 1.9, 7.0],
    ];
    for (const [fx, fy, mdx, mdy, tdx, tdy] of fingers) {
      const fPath = (q) => {
        q.moveTo(fx - 1.5, fy);
        q.quadraticCurveTo(fx + mdx - 1.4, fy + mdy, fx + tdx - 1.1, fy + tdy);
        q.arc(fx + tdx, fy + tdy, 1.2, Math.PI, 0, true);
        q.quadraticCurveTo(fx + mdx + 1.4, fy + mdy, fx + 1.5, fy);
        q.closePath();
      };
      cl(cc, R, fPath, COL.skin(), COL.skinSh(), { off: 1.1, lw: 0.52 });
    }
    cl(cc, R, palm, COL.glove(), P.INK_BLACK, { off: 2.2, hi: P.SHOP_STEEL_LIGHT, hiA: 0.4, lw: 0.72 });
    for (const [fx] of fingers) cl(cc, R, rrect(fx - 1.8, 12.8, 3.6, 4.0, 1.1), COL.glove(), P.INK_BLACK, { off: 0.8, lw: 0.48 });
    cl(cc, R, capsule([-6.5, 3.5], [-9.2, 11.2], 2.2, 1.6), COL.skin(), COL.skinSh(), { off: 1.1, lw: 0.52 });
    stroke(cc, (q) => { q.moveTo(-4, 5.5); q.lineTo(4, 5.5); }, P.HEAT_ORANGE, 1, 0.8);
  });
}

function drawArm2(c, R, rig, i, view) {
  const sh = rig.sh[i];
  const el = rig.el[i];
  const ha = rig.ha[i];
  const far = view === '3/4' && i === 0 ? 0.94 : 1;
  const coat = COL.coat(R);
  const coatSh = COL.coatSh(R);
  // Defined upper arm (deltoid/bicep swell -> tapered elbow joint)
  cl(c, R, limbPath(sh, el, 13.5 * far, 10.0 * far, 0, 2.2), coat, coatSh, { off: 6.5, hi: COL.coatHi(R), hiA: 0.42, lw: 0.9 });
  const dir = [ha[0] - el[0], ha[1] - el[1]];
  const dl = Math.hypot(dir[0], dir[1]) || 1;
  const ux = dir[0] / dl;
  const uy = dir[1] / dl;
  const cuffEnd = rig.pockets[i] ? ha : [ha[0] - ux * 2, ha[1] - uy * 2];
  // Defined forearm (muscular upper-forearm swell tapering to wrist)
  cl(c, R, limbPath(el, cuffEnd, 11.4 * far, 7.8 * far, 0, 1.4), coat, coatSh, { off: 5.0, hi: COL.coatHi(R), hiA: 0.32, lw: 0.9 });
  // sleeve folds at the elbow crease
  stroke(c, (cc) => { cc.moveTo(el[0] - 6, el[1] - 3); cc.quadraticCurveTo(el[0], el[1] + 2.5, el[0] + 6, el[1] - 2); }, P.INK_BLACK, 0.85, 0.65);
  stroke(c, (cc) => { cc.moveTo(el[0] - 4, el[1] + 3.5); cc.quadraticCurveTo(el[0] + 0.5, el[1] + 6.5, el[0] + 5, el[1] + 2); }, P.INK_BLACK, 0.65, 0.45);
  // wrist sleeve folds above cuff
  const fx = cuffEnd[0] - ux * 11;
  const fy = cuffEnd[1] - uy * 11;
  stroke(c, (cc) => { cc.moveTo(fx - uy * 7.2, fy + ux * 7.2); cc.quadraticCurveTo(fx + ux * 2, fy + uy * 2, fx + uy * 7.2, fy - ux * 7.2); }, P.INK_BLACK, 0.7, 0.55);
  // orange cuff stripe
  const cx = cuffEnd[0] - ux * 5.5;
  const cy = cuffEnd[1] - uy * 5.5;
  stroke(c, (cc) => { cc.moveTo(cx - uy * 8.6, cy + ux * 8.6); cc.lineTo(cx + uy * 8.6, cy - ux * 8.6); }, P.HEAT_ORANGE, 2.0, 0.95);
  // sleeve patch on the screen-left upper arm
  if (i === 0 && view !== 'back') {
    const px = lerp(sh[0], el[0], 0.38);
    const py = lerp(sh[1], el[1], 0.38);
    cl(c, R, rrect(px - 5.5, py - 6.5, 10, 12, 2), mixHex(P.INK_BLACK, P.SHOP_STEEL, 0.3), P.INK_BLACK, { off: 1.2, lw: 0.6 });
    stroke(c, (cc) => { cc.moveTo(px - 2.5, py - 2.5); cc.lineTo(px - 0.5, py + 2.5); cc.lineTo(px + 1.8, py - 2.5); }, P.HEAT_ORANGE, 1.3, 1);
  }
  // selective thin fading rim light on ONE side only (key side shoulder & outer arm edge)
  const kSide = keySideSign(R);
  const isKeyArm = (kSide < 0 && i === 0) || (kSide > 0 && i === 1);
  const L = R.light || {};
  if (isKeyArm && (L.keyIntensity ?? 1) > 0.05) {
    const sg = i === 0 ? -1 : 1;
    const rimW = clamp(2.4, 1.5, 3.5);
    drawFadingRim(
      c,
      R,
      [
        [sh[0] + sg * 13.5 * far, sh[1] - 1],
        [el[0] + sg * 10.5 * far, el[1]],
        [lerp(el[0], cuffEnd[0], 0.65) + sg * 8.4 * far, lerp(el[1], cuffEnd[1], 0.65)],
      ],
      rimW,
      L.key || P.HEAT_AMBER,
      0.78 * (L.keyIntensity ?? 1),
      0
    );
  } else if (!isKeyArm && R.rimSide !== 'none' && (L.rimIntensity ?? 0) > 0.05) {
    // faint 1 px cyan touch on the cool-side shoulder only
    const sg = i === 0 ? -1 : 1;
    drawFadingRim(
      c,
      R,
      [
        [sh[0] + sg * 13.5 * far, sh[1] - 2],
        [lerp(sh[0], el[0], 0.35) + sg * 11.5 * far, lerp(sh[1], el[1], 0.35)],
      ],
      1.1,
      L.rim || P.ROOT_CYAN_PALE,
      0.42 * L.rimIntensity,
      0
    );
  }
  if (!rig.pockets[i]) drawHand2(c, R, ha, dir, i === 1);
  else {
    // hand disappears into the coat pocket slit
    stroke(c, (cc) => { cc.moveTo(ha[0] - 9, ha[1] + 5); cc.lineTo(ha[0] + 9, ha[1] + 2); }, P.INK_BLACK, 1.6, 0.9);
  }
  if (rig.iron === 'hand' && i === 1) drawSolderIron(c, R, [ha[0] + 2, ha[1] + 10], -2.2);
}

// ───────────── Head (shared by body and CU; k = scale of the head) ─────────────
const FACE = {
  front: { eyes: [[-12.5, -1, 1], [12.5, -1, 1]], nose: 0, mouth: 0, ear: [[-24, 2], [24, 2]] },
  '3/4': { eyes: [[-7.5, -1, 1], [15.5, -1, 0.8]], nose: 9, mouth: 5.5, ear: [[-23, 3]] },
  profile: { eyes: [[15.5, -1, 0.6]], nose: 27, mouth: 22, ear: [[-6, 4]] },
};

function getValJawDrop(R) {
  if (!R) return 0;
  if (R.viseme === 'closed' || R.viseme === 'M') return 0;
  if (R.viseme || R.mouthOpen != null) {
    const v = R.viseme || 'A';
    const open = R.mouthOpen != null ? R.mouthOpen : (v === 'A' ? 0.75 : v === 'O' ? 0.65 : v === 'E' ? 0.45 : 0);
    const visK = v === 'E' ? 0.65 : v === 'O' ? 0.85 : 1.0;
    return clamp01(open) * 3.4 * visK;
  }
  return 0;
}

function resolveValExpression(exprName, R) {
  const base = EXPR[exprName] || EXPR.neutral;
  const mix = R?.expressionMix || 0;
  const target = R?.expressionTo ? EXPR[R.expressionTo] : null;
  let E;
  if (target && mix > 0) {
    const num = (k, def = 0) => lerp(base[k] ?? def, target[k] ?? def, mix);
    const pick = mix > 0.5 ? target : base;
    E = {
      ...pick,
      open: num('open', 0.84),
      lidTilt: num('lidTilt', 0),
      pupil: num('pupil', 0.94),
      irisScale: num('irisScale', 1),
      browLift: num('browLift', 0),
      browIn: num('browIn', 0),
      blush: num('blush', 0),
      lookX: num('lookX', 0),
      lookY: num('lookY', 0),
      lowerLidRaise: num('lowerLidRaise', 0),
    };
  } else {
    E = { ...base };
  }
  if (R?.browEmphasis > 0) {
    E.browLift = (E.browLift ?? 0) + R.browEmphasis * 2.8;
    E.browIn = (E.browIn ?? 0) + R.browEmphasis * 0.25;
  }
  return E;
}

function facePath(view, jawDrop = 0) {
  if (view === 'profile') {
    return (cc) => {
      cc.moveTo(-14, -30);
      cc.quadraticCurveTo(14, -34, 22, -16);
      cc.quadraticCurveTo(25, -8, 25, -4);
      cc.quadraticCurveTo(27, 3, 31, 10);
      cc.lineTo(26, 13);
      cc.quadraticCurveTo(27, 17 + jawDrop * 0.3, 25, 19 + jawDrop * 0.5);
      cc.quadraticCurveTo(24, 24 + jawDrop * 0.85, 21, 28 + jawDrop);
      cc.quadraticCurveTo(17, 31 + jawDrop, 10, 30 + jawDrop * 0.9);
      cc.quadraticCurveTo(-2, 25 + jawDrop * 0.5, -8, 17 + jawDrop * 0.2);
      cc.quadraticCurveTo(-16, 6, -14, -30);
      cc.closePath();
    };
  }
  if (view === '3/4') {
    return (cc) => {
      cc.moveTo(-21, -20);
      cc.quadraticCurveTo(4, -28, 24, -18);
      cc.quadraticCurveTo(27, -10, 26.5, -3);
      cc.quadraticCurveTo(25.2, 1, 24, 3.5); // slight far cheekbone notch
      cc.quadraticCurveTo(24.5, 8, 21, 13 + jawDrop * 0.25); // jaw angle below far cheek
      cc.quadraticCurveTo(16, 22 + jawDrop * 0.65, 9.5, 30 + jawDrop * 0.95);
      cc.quadraticCurveTo(7.5, 31.8 + jawDrop, 5.5, 30.2 + jawDrop * 0.95); // narrow V-chin tip
      cc.quadraticCurveTo(-7, 23 + jawDrop * 0.5, -18.5, 11.5 + jawDrop * 0.15); // jaw angle below near ear
      cc.quadraticCurveTo(-20.5, 6, -20, 3); // slight near cheekbone notch
      cc.quadraticCurveTo(-23, -6, -21, -20);
      cc.closePath();
    };
  }
  return (cc) => {
    cc.moveTo(-23.5, -20);
    cc.quadraticCurveTo(0, -30, 23.5, -20);
    cc.quadraticCurveTo(25.5, -7, 23.5, 1);
    cc.quadraticCurveTo(22.2, 4, 22.8, 6); // slight cheekbone notch
    cc.lineTo(20.8, 12 + jawDrop * 0.2); // jaw angle below ear
    cc.quadraticCurveTo(13, 23 + jawDrop * 0.65, 2.8, 30.8 + jawDrop);
    cc.quadraticCurveTo(0, 32 + jawDrop, -2.8, 30.8 + jawDrop); // narrow V-chin tip
    cc.quadraticCurveTo(-13, 23 + jawDrop * 0.65, -20.8, 12 + jawDrop * 0.2); // jaw angle below ear
    cc.lineTo(-22.8, 6); // slight cheekbone notch
    cc.quadraticCurveTo(-22.2, 4, -23.5, 1);
    cc.quadraticCurveTo(-25.5, -7, -23.5, -20);
    cc.closePath();
  };
}

function buildSweptHairPath(clumps, R, basePts) {
  const hs = (R.hairSwing || 0) * 7.5;
  const hLift = Math.abs(R.hairSwing || 0) * -2.0;
  return (cc) => {
    cc.moveTo(basePts[0][0], basePts[0][1]);
    for (let i = 0; i < clumps.length; i++) {
      const [bx, by, tx, ty, cx, cy, cx2, cy2] = clumps[i];
      const wob = sway(R, i, 0.7, 2.0) * (R.flow ? 1.8 : 1);
      cc.quadraticCurveTo(cx + wob * 0.4 + hs * 0.45, cy + hLift * 0.4, tx + wob + hs, ty + hLift);
      cc.quadraticCurveTo(cx2 + wob * 0.3 + hs * 0.35, cy2 + hLift * 0.3, bx, by);
    }
    for (let i = 1; i < basePts.length; i++) cc.lineTo(basePts[i][0], basePts[i][1]);
    cc.closePath();
  };
}

function hairLayers(view, R) {
  // All clumps swept in ONE direction (back and to screen-left -x, wind- and rain-swept).
  // Broad-based, sharply tapered anime clumps; back clumps darker, front clumps lighter.
  const back = view === 'back';
  const prof = view === 'profile';
  const cx = prof ? 1 : 0;
  const cy = -10;
  const rx = prof ? 26 : 28;
  const ry = 29;
  if (back) {
    const backClumps = [
      [-23, -1, -43, 15, -28, 12, -33, 4],
      [-24, -15, -49, -1, -34, 0, -37, -10],
      [-17, -27, -48, -19, -32, -14, -34, -24],
      [-4, -34, -36, -37, -22, -28, -22, -36],
      [13, -31, -18, -44, -8, -36, -4, -40],
      [25, -18, 4, -38, 14, -32, 20, -28],
    ];
    const frontClumps = [
      [-18, -2, -34, 9, -24, 6, -27, 1],
      [-20, -16, -40, -11, -28, -8, -31, -15],
      [-10, -28, -30, -32, -19, -25, -21, -30],
      [8, -31, -12, -38, -2, -32, 0, -36],
      [22, -21, 8, -31, 15, -26, 19, -24],
    ];
    return {
      backFn: buildSweptHairPath(backClumps, R, [[-18, 12], [0, 18], [22, 14], [24, -4]]),
      frontFn: buildSweptHairPath(frontClumps, R, [[-14, 10], [0, 14], [20, 8], [22, -12]]),
      cx, cy, rx, ry,
    };
  }
  if (prof) {
    const backClumps = [
      [-17, -3, -40, 12, -25, 9, -29, 2],
      [-18, -17, -45, -3, -30, -2, -33, -11],
      [-8, -29, -42, -22, -26, -16, -26, -26],
      [8, -33, -26, -39, -14, -31, -10, -37],
      [20, -25, -4, -40, 6, -34, 14, -32],
    ];
    const frontClumps = [
      [-14, -5, -32, 5, -21, 3, -24, -2],
      [-14, -18, -36, -14, -24, -11, -26, -17],
      [-2, -29, -22, -33, -12, -27, -13, -31],
      [14, -27, 0, -34, 7, -29, 11, -30],
    ];
    return {
      backFn: buildSweptHairPath(backClumps, R, [[-14, 12], [-2, 12], [6, -6], [20, -18], [22, -28]]),
      frontFn: buildSweptHairPath(frontClumps, R, [[-12, 8], [-2, 10], [5, -6], [18, -16], [20, -26]]),
      cx, cy, rx, ry,
    };
  }
  // 3/4 and front: 6 big tapered clumps + 1 accent wisp, all swept back-left (-x)
  const backClumps = [
    [-23, -3, -41, 12, -28, 9, -32, 2],
    [-24, -16, -47, -3, -33, -2, -36, -11],
    [-14, -29, -46, -21, -30, -16, -31, -25],
    [2, -34, -33, -37, -18, -28, -17, -36],
    [18, -29, -13, -43, -4, -35, 2, -39],
    [27, -15, 10, -37, 17, -30, 23, -25],
  ];
  const frontClumps = [
    [-20, -4, -33, 5, -24, 3, -27, -2],
    [-19, -17, -38, -13, -27, -10, -30, -16],
    [-8, -28, -28, -32, -17, -25, -19, -30],
    [8, -31, -10, -37, -1, -31, 1, -35],
    [23, -21, 11, -31, 16, -25, 20, -24],
  ];
  return {
    backFn: buildSweptHairPath(backClumps, R, [[-20, 8], [-16, 12], [22, 10], [28, -4]]),
    frontFn: buildSweptHairPath(frontClumps, R, [[-18, 2], [-14, 6], [18, 4], [26, -8]]),
    cx, cy, rx, ry,
  };
}

function hairFringePath(view, R) {
  // Lifted fringe: tips stop above or just touching the near eye (y = -8..-5);
  // at most ONE thin strand grazes down toward y = -1 between/beside the eyes.
  const w = (s) => sway(R, 20 + s, 0.5, 2.2);
  const fsw = (R.hairSwing || 0) * 4.5;
  if (view === 'profile') {
    return [[-6, -38], [24, -30], [26 + fsw, -13 + w(1)], [19, -18], [19 + fsw * 0.9, -8 + w(2)], [12, -17], [6, -21], [-10, -24]];
  }
  if (view === '3/4') {
    return [
      [-24, -18], [-20 + fsw, -7 + w(1)], [-13, -17], [-6 + fsw, -7 + w(2)], [0, -16],
      [4 + fsw * 1.15, -1 + w(3)], // single thin strand between the eyes
      [8, -15], [16 + fsw, -6 + w(4)], [21, -13], [27 + fsw, -7 + w(5)], [28, -25], [10, -39], [-18, -36],
    ];
  }
  return [
    [-26, -16], [-22 + fsw, -7 + w(1)], [-16, -16], [-9 + fsw, -7 + w(2)], [-3, -16],
    [2 + fsw * 1.15, -1 + w(3)], // single thin strand near center
    [6, -16], [14 + fsw, -7 + w(4)], [19, -15], [25 + fsw, -7 + w(5)], [27, -20], [0, -40], [-25, -30],
  ];
}

function drawEye2(c, R, ex, ey, k, E, wK, side, detail) {
  // ~25% bigger sharp anime almond eye
  const w = 10.2 * wK;
  const open = Math.max(0, E.open ?? 0.84) * (E.squeezeEye === (side < 0 ? 'left' : 'right') ? 0.45 : 1);
  const blink = clamp01(R.blink ?? 0);
  const h = 6.0 * Math.min(1.5, open) * (E.roundEye ? 1.2 : 1);
  const tilt = (E.lidTilt ?? 0) * 3.4;
  const lw = Math.max(0.5, 0.55 * k);
  const inX = ex - side * w;
  const outX = ex + side * w;
  if (open < 0.08 || blink >= 0.92) {
    const cy = open < 0.08 ? ey + 2.6 : ey + h * 0.36 + tilt * 0.45;
    const outY = open < 0.08 ? ey - 1.0 : ey + 0.3 + tilt * 0.25;
    stroke(c, (cc) => { cc.moveTo(inX, ey + 0.3); cc.quadraticCurveTo(ex, cy, outX + side * 1.4, outY); }, P.INK_BLACK, 1.7 * lw, 1);
    stroke(c, (cc) => { cc.moveTo(outX - side * 1, outY + 0.3); cc.lineTo(outX + side * 3.0, outY + 1.2); }, P.INK_BLACK, 1.2 * lw, 1);
    if (E.eyeBag) {
      fillA(c, ell(ex + side * 0.8, ey + h + 2.0, w * 0.68, 1.4), P.SKIN_VAL_SHADOW, 0.22);
    }
    return;
  }
  const baseTopY = ey - h * 1.42;
  const closedMidY = ey + h * 0.36;
  const topCtrlY = lerp(baseTopY + tilt - (E.flatUpperLid ? -1.1 : 0), closedMidY + tilt * 0.45, blink);
  const inY = lerp(ey + 0.6, ey + 0.3, blink);
  const outY = lerp(ey - 1.8 + tilt * 0.35, ey + 0.3 + tilt * 0.25, blink);
  const upper = (cc) => {
    cc.moveTo(inX, inY);
    cc.quadraticCurveTo(ex + side * w * 0.08, topCtrlY, outX + side * 1.0, outY);
  };
  const lower = (cc) => {
    cc.quadraticCurveTo(ex + side * w * 0.12, ey + h * 0.92 - (E.lowerLidRaise ?? 0) * 2.2, inX, inY);
  };
  const sclera = (cc) => { upper(cc); lower(cc); cc.closePath(); };
  fillA(c, sclera, mixHex(P.SYSTEM_WHITE, P.SKIN_VAL, 0.08), 1);
  withCleanCtx(c, (cc) => {
    cc.beginPath();
    sclera(cc);
    cc.clip();
    const lx = R.gazeX != null ? R.gazeX * 3.0 * wK : (E.lookX ?? 0) * 2.6;
    const ly = R.gazeY != null ? R.gazeY * 2.0 : (E.lookY ?? 0) * 1.8;
    const ix = ex + side * 0.3 + lx;
    const iy = ey - 0.4 + ly;
    const ir = 5.2 * (E.irisScale ?? 1) * Math.min(1, wK + 0.18);
    // 2-tone iris gradient (deep dark top -> warm burnt amber bottom)
    const g = cc.createLinearGradient(ix, iy - ir, ix, iy + ir);
    g.addColorStop(0, P.INK_BLACK);
    g.addColorStop(0.45, mixHex(P.INK_BLACK, P.HEAT_EMBER, 0.35));
    g.addColorStop(1, mixHex(P.HEAT_EMBER, P.COPPER_BRIGHT, 0.45));
    cc.fillStyle = g;
    cc.beginPath();
    cc.ellipse(ix, iy, ir * 0.92, ir, 0, 0, Math.PI * 2);
    cc.fill();
    // bright orange ring iris (glows in aura/root state, subtle warm glow in default for medium-shot readability)
    const rc = R.root ? P.ROOT_CYAN : R.aura ? P.HEAT_AMBER : mixHex(P.HEAT_ORANGE, P.HEAT_AMBER, 0.22);
    if (R.aura || R.root) {
      drawGlow(cc, ix, iy, ir * 1.6, rc, 0.72);
    } else {
      drawGlow(cc, ix, iy, ir * 1.38, rc, 0.42);
    }
    cc.strokeStyle = hexToRgba(rc, R.aura || R.root ? 1 : 0.98);
    cc.lineWidth = Math.max(0.85, ir * 0.27);
    cc.beginPath();
    cc.ellipse(ix, iy, ir * 0.64, ir * 0.7, 0, 0, Math.PI * 2);
    cc.stroke();
    if (detail) {
      cc.strokeStyle = hexToRgba(P.HEAT_AMBER, 0.65);
      cc.lineWidth = ir * 0.06;
      for (let q = 0; q < 12; q++) {
        const a = (q / 12) * Math.PI * 2;
        cc.beginPath();
        cc.moveTo(ix + Math.cos(a) * ir * 0.48, iy + Math.sin(a) * ir * 0.54);
        cc.lineTo(ix + Math.cos(a) * ir * 0.78, iy + Math.sin(a) * ir * 0.84);
        cc.stroke();
      }
    }
    // dark pupil
    cc.fillStyle = P.INK_BLACK;
    cc.beginPath();
    cc.arc(ix, iy, ir * 0.34 * (E.pupil ?? 1), 0, Math.PI * 2);
    cc.fill();
    // upper lid shadow across top of eye
    cc.fillStyle = hexToRgba(P.SKIN_VAL_SHADOW, 0.32);
    cc.beginPath();
    cc.rect(ex - w - 2, topCtrlY - 4, w * 2 + 4, h * 0.46 + 4.2);
    cc.fill();
    // two crisp catchlights
    if (!E.defocus) {
      cc.fillStyle = P.PURE_WHITE;
      cc.beginPath();
      cc.arc(ix + ir * 0.38, iy - ir * 0.38, ir * 0.24, 0, Math.PI * 2);
      cc.fill();
      cc.globalAlpha = 0.85;
      cc.beginPath();
      cc.arc(ix - ir * 0.36, iy + ir * 0.42, ir * 0.13, 0, Math.PI * 2);
      cc.fill();
    }
  });
  // strong black upper lash line with a sharp flick at the outer corner
  withCleanCtx(c, (cc) => {
    cc.beginPath();
    upper(cc);
    cc.lineTo(outX + side * 3.8, outY - 0.8);
    cc.lineTo(outX + side * 0.6, outY + 1.3);
    cc.quadraticCurveTo(ex + side * w * 0.08, topCtrlY + 1.8, inX + side * 0.5, inY + 0.4);
    cc.closePath();
    cc.fillStyle = P.INK_BLACK;
    cc.fill();
    cc.strokeStyle = P.INK_BLACK;
    cc.lineWidth = 1.15 * lw;
    cc.lineJoin = 'round';
    cc.stroke();
  });
  // lower lash hint (subtle outer-third accent) + lid crease
  stroke(c, (cc) => { cc.moveTo(outX + side * 0.6, outY + 1.3); cc.quadraticCurveTo(ex + side * w * 0.45, ey + h * 0.88, ex + side * w * 0.15, ey + h * 0.85); }, P.INK_BLACK, 0.45 * lw, 0.5);
  stroke(c, (cc) => { cc.moveTo(ex - side * w * 0.25, topCtrlY - 1.6 - tilt * 0.3); cc.quadraticCurveTo(ex + side * w * 0.45, topCtrlY - 2.2 - tilt * 0.3, outX + side * 1.2, outY - 1.0); }, P.SKIN_VAL_SHADOW, 0.65 * lw, 0.75);
  // under-eye bag shading ONLY for neutral_tired
  if (E.eyeBag) {
    fillA(c, ell(ex + side * 0.8, ey + h + 2.0, w * 0.68, 1.4), P.SKIN_VAL_SHADOW, 0.22);
  }
  if (R.aura || R.root) {
    drawGlow(c, ex, ey, 11, R.root ? P.ROOT_CYAN : P.HEAT_ORANGE, 0.45);
  }
}

function drawBrow2(c, ex, ey, k, E, wK, side, lw) {
  const inner = ex - side * 8.5 * wK;
  const outer = ex + side * 9.5 * wK;
  const lift = -(E.browLift ?? 0) * 0.55;
  const inDrop = (E.browIn ?? 0) * 3.2;
  const asym = E.asymBrow && side > 0 ? -1.8 : 0;
  const yi = ey - 10.2 + lift + inDrop + asym;
  const yo = ey - 11.4 + lift * 0.6 + asym;
  const th = 2.3;
  const path = (cc) => {
    cc.moveTo(inner, yi);
    cc.quadraticCurveTo((inner + outer) / 2, Math.min(yi, yo) - 1.2, outer, yo);
    cc.lineTo(outer - side * 0.5, yo + th * 0.5);
    cc.quadraticCurveTo((inner + outer) / 2, Math.min(yi, yo) + th - 0.6, inner, yi + th);
    cc.closePath();
  };
  fillA(c, path, P.HAIR_BLACK, 1);
  stroke(c, path, P.HAIR_BLACK, 0.4 * lw, 1);
}

function drawMouth2(c, mx, my, E, lw, detail, R = null, view = 'front') {
  const vis = R?.viseme;
  const hasLipSync = Boolean(vis && vis !== 'closed') || (R?.mouthOpen != null && vis !== 'closed');
  const ink = (f, w = 1) => stroke(c, f, P.INK_BLACK, w * lw, 1);
  const lipSh = mixHex(P.SKIN_VAL_SHADOW, P.BLOOD_DARK, 0.2);

  if (hasLipSync) {
    const v = vis || 'A';
    const open = clamp01(R.mouthOpen != null ? R.mouthOpen : (v === 'A' ? 0.75 : v === 'O' ? 0.65 : v === 'E' ? 0.45 : 0));
    const profK = view === 'profile' ? 0.75 : 1;

    if (v === 'M' || (open < 0.06 && v !== 'O')) {
      const wd = 4.2 * profK;
      ink((cc) => { cc.moveTo(mx - wd, my + 0.3); cc.quadraticCurveTo(mx, my + 0.7, mx + wd, my + 0.3); }, 1.1);
      fillA(c, ell(mx, my + 2.4, 1.8 * profK, 0.65), lipSh, 0.4);
      return;
    }

    let wd, ht, topY, botY, teethH, hasTongue;
    if (v === 'E') {
      wd = lerp(4.4, 6.2, open) * profK;
      ht = lerp(1.7, 3.5, open);
      topY = my - ht * 0.28;
      botY = my + ht * 1.1;
      teethH = ht * 0.42;
      hasTongue = open > 0.35;
    } else if (v === 'O') {
      wd = lerp(2.0, 3.3, open) * profK;
      ht = lerp(2.2, 4.5, open);
      topY = my - ht * 0.32;
      botY = my + ht * 1.15;
      teethH = ht * 0.22;
      hasTongue = open > 0.4;
    } else {
      // 'A'
      wd = lerp(3.6, 5.4, open) * profK;
      ht = lerp(2.1, 6.2, open);
      topY = my - ht * 0.24;
      botY = my + ht * 1.3;
      teethH = ht * 0.32;
      hasTongue = open > 0.25;
    }

    const mouthShape = (cc) => {
      if (v === 'O') {
        cc.ellipse(mx, (topY + botY) * 0.5, wd, (botY - topY) * 0.52, 0, 0, Math.PI * 2);
      } else {
        cc.moveTo(mx - wd, my + 0.2);
        cc.quadraticCurveTo(mx, topY, mx + wd, my + 0.2);
        cc.quadraticCurveTo(mx + wd * 0.72, botY, mx, botY);
        cc.quadraticCurveTo(mx - wd * 0.72, botY, mx - wd, my + 0.2);
        cc.closePath();
      }
    };
    fillA(c, mouthShape, mixHex(P.INK_BLACK, P.BLOOD_DARK, 0.3), 1);
    withCleanCtx(c, (cc) => {
      cc.beginPath();
      mouthShape(cc);
      cc.clip();
      fillA(cc, (q) => {
        q.rect(mx - wd * 0.9, topY - 0.5, wd * 1.8, teethH + 0.7);
      }, P.SYSTEM_WHITE, 0.95);
      if (hasTongue) {
        fillA(cc, ell(mx, botY - ht * 0.12, wd * 0.58, ht * 0.36), mixHex(P.BLOOD_DARK, P.SKIN_VAL, 0.25), 0.9);
      }
    });
    ink(mouthShape, 0.85);
    fillA(c, ell(mx, botY + 1.0, 1.8 * profK, 0.6), lipSh, 0.36);
    return;
  }

  const m = E.mouth || 'flat';
  const openShape = (wd, ht, down = 0, teeth = true) => {
    const f = (cc) => {
      cc.moveTo(mx - wd, my + down);
      cc.quadraticCurveTo(mx, my - ht * 0.3, mx + wd, my + down);
      cc.quadraticCurveTo(mx, my + ht * 1.4, mx - wd, my + down);
      cc.closePath();
    };
    fillA(c, f, mixHex(P.INK_BLACK, P.BLOOD_DARK, 0.3), 1);
    if (teeth) fillA(c, (cc) => { cc.moveTo(mx - wd * 0.8, my + down * 0.6); cc.quadraticCurveTo(mx, my - ht * 0.1, mx + wd * 0.8, my + down * 0.6); cc.lineTo(mx + wd * 0.6, my + ht * 0.25); cc.lineTo(mx - wd * 0.6, my + ht * 0.25); cc.closePath(); }, P.SYSTEM_WHITE, 0.95);
    ink(f, 0.8);
  };
  if (m === 'open') openShape(4.6, 5.2, 0.6);
  else if (m === 'snarl') {
    openShape(5.2, 3.4, -0.4);
    fillA(c, rrect(mx - 4, my + 1.6, 8, 1.6, 0.5), P.SYSTEM_WHITE, 0.9);
  } else if (m === 'clench') {
    fillA(c, rrect(mx - 4.6, my - 1.2, 9.2, 3.2, 1.2), P.SYSTEM_WHITE, 1);
    stroke(c, rrect(mx - 4.6, my - 1.2, 9.2, 3.2, 1.2), P.INK_BLACK, 0.8 * lw, 1);
    ink((cc) => { cc.moveTo(mx - 4.6, my + 0.4); cc.lineTo(mx + 4.6, my + 0.4); }, 0.45);
  } else if (m === 'grief') openShape(4.2, 3.6, 1.6, false);
  else if (m === 'awed' || m === 'small_open') openShape(m === 'awed' ? 2.4 : 2, m === 'awed' ? 3.6 : 3, 0.2, false);
  else if (m === 'slack') openShape(2.8, 1.6, 0.3, false);
  else if (m === 'smirk') {
    ink((cc) => { cc.moveTo(mx - 4.2, my + 0.4); cc.quadraticCurveTo(mx + 0.5, my + 1, mx + 4.6, my - 1.6); }, 1.0);
    ink((cc) => { cc.moveTo(mx + 4.6, my - 1.6); cc.lineTo(mx + 5.3, my - 2.4); }, 0.6);
  } else {
    const wd = m === 'tight' ? 2.8 : m === 'determined' ? 3.8 : 3.4;
    const down = m === 'determined' ? 0.8 : m === 'tired' ? 0.6 : 0.3;
    ink((cc) => { cc.moveTo(mx - wd, my + down); cc.quadraticCurveTo(mx, my - 0.4, mx + wd, my + down); }, m === 'tight' ? 1.15 : 0.9);
  }
  if (!['open', 'snarl', 'grief', 'awed', 'small_open'].includes(m)) {
    fillA(c, ell(mx, my + 2.5, 1.8, 0.65), lipSh, 0.36);
  }
}

function drawHead2(c, R, hc, view, exprName, k = 1, detail = false) {
  const E = resolveValExpression(exprName, R);
  const v = view === 'top' ? '3/4' : view;
  const jawDrop = getValJawDrop(R);
  const turnOff = (R.headTurn || 0) * 3.5;
  withCleanCtx(c, (cc) => {
    cc.translate(hc[0], hc[1]);
    if (R.headTilt) {
      cc.translate(0, 22 * k);
      cc.rotate(R.headTilt);
      cc.translate(0, -22 * k);
    }
    cc.scale(k, k);
    const lw = Math.max(0.45, 0.6 / Math.sqrt(k));
    const RR = { ...R, lw: R.lw / k * (detail ? 1.4 : 1.0), lwK: R.lwK / k };
    const hl = hairLayers(v, R);
    const kSide = keySideSign(R);
    const L = R.light || {};

    if (v === 'back') {
      for (const s of [-1, 1]) cl(cc, RR, ell(s * 25, 4, 4, 7), COL.skin(), COL.skinSh(), { off: 1.5, lw: 0.8 });
      cl(cc, RR, (q) => { q.moveTo(-10, 14); q.lineTo(10, 14); q.lineTo(9, 30); q.lineTo(-9, 30); q.closePath(); }, COL.skin(), COL.skinSh(), { off: 3, lw: 0.8 });
      // nape hair clumps that clearly overlap the high collar
      const nape = poly([
        [-24, -4], [-25, 22 + sway(R, 1, 1)], [-18, 15],
        [-19, 32 + sway(R, 2, 1.2)], [-10, 19],
        [-9, 36 + sway(R, 3, 1.2)], [-1, 21],
        [1, 35 + sway(R, 4, 1.1)], [9, 20],
        [14, 30 + sway(R, 5, 1.0)], [18, 17],
        [23, 23 + sway(R, 6, 0.9)], [24, -4], [0, -20],
      ]);
      cl(cc, RR, nape, COL.hairSh(), COL.hairSh(), { off: 4, lw: 0.9 });
      cl(cc, RR, hl.backFn, COL.hairSh(), mixHex(COL.hairSh(), P.INK_BLACK, 0.4), { off: 5, lw: 0.9 });
      cl(cc, RR, hl.frontFn, COL.hair(), COL.hairSh(), { off: 4, lw: 0.8 });
      drawHairBand(cc, hl, R, 0.95);
      // hair rim inside actual hair silhouette (never floating in air)
      if ((L.keyIntensity ?? 1) > 0.05) {
        fillMinusShift(cc, hl.frontFn, -kSide * 2.2, 2.0, hexToRgba(L.key || P.HEAT_AMBER, 0.75 * (L.keyIntensity ?? 1)));
      }
      if (R.rimSide !== 'none' && (L.rimIntensity ?? 0) > 0.05) {
        fillMinusShift(cc, hl.frontFn, kSide * 1.0, 0.8, hexToRgba(L.rim || P.ROOT_CYAN_PALE, 0.35 * L.rimIntensity));
      }
      return;
    }

    const F = FACE[v] || FACE['3/4'];
    // Back hair clumps (darker) + front hair base (lighter) + hair rim BEFORE face so it never crosses the eyes
    cl(cc, RR, hl.backFn, COL.hairSh(), mixHex(COL.hairSh(), P.INK_BLACK, 0.4), { off: 5, lw: 0.9 });
    cl(cc, RR, hl.frontFn, COL.hair(), COL.hairSh(), { off: 4, lw: 0.8 });
    if ((L.keyIntensity ?? 1) > 0.05) {
      fillMinusShift(cc, hl.frontFn, -kSide * 2.2, 2.0, hexToRgba(L.key || P.HEAT_AMBER, 0.78 * (L.keyIntensity ?? 1)));
    }
    if (R.rimSide !== 'none' && (L.rimIntensity ?? 0) > 0.05) {
      fillMinusShift(cc, hl.frontFn, kSide * 1.0, 0.8, hexToRgba(L.rim || P.ROOT_CYAN_PALE, 0.35 * L.rimIntensity));
    }
    // ear
    for (const [ex, ey] of F.ear) {
      cl(cc, RR, ell(ex, ey, 4.2, 7), COL.skin(), COL.skinSh(), { off: 1.6, lw: 0.8 });
      stroke(cc, (q) => { q.moveTo(ex + (ex < 0 ? 1 : -1), ey - 3); q.quadraticCurveTo(ex + (ex < 0 ? -1.5 : 1.5), ey, ex, ey + 3); }, P.SKIN_VAL_SHADOW, 0.8 * lw, 0.9);
    }
    // face: brighter lit plane + soft-edged form + anime cel shadow on far side & under fringe
    const face = facePath(v, jawDrop);
    const fr = hairFringePath(v, R);
    fillA(cc, face, COL.skinLit(), 1);
    withCleanCtx(cc, (q) => {
      q.beginPath();
      face(q);
      q.clip();
      const litS = kSide; // -1 = left lit, +1 = right lit
      // soft-edged lit-side cheek/temple form (no hard vertical split)
      const cheekX = v === '3/4' ? -6 : litS * 11;
      const gLit = q.createRadialGradient(cheekX, 2, 2, cheekX, 2, 24);
      gLit.addColorStop(0, hexToRgba(COL.skinHi(), 0.45));
      gLit.addColorStop(0.65, hexToRgba(COL.skinHi(), 0.14));
      gLit.addColorStop(1, hexToRgba(COL.skinHi(), 0));
      q.fillStyle = gLit;
      q.fillRect(-35, -35, 70, 70);

      // anime cel shadow shape on far side of face (hugging temple, cheekbone notch, jaw to chin)
      if (v === '3/4') {
        const gFar = q.createLinearGradient(11, 0, 26, 6);
        gFar.addColorStop(0, hexToRgba(P.SKIN_VAL_SHADOW, 0));
        gFar.addColorStop(0.35, hexToRgba(P.SKIN_VAL_SHADOW, 0.44));
        gFar.addColorStop(1, hexToRgba(P.SKIN_VAL_SHADOW, 0.68));
        q.fillStyle = gFar;
        q.beginPath();
        q.moveTo(28, -24);
        q.lineTo(16, -16);
        q.quadraticCurveTo(19.5, -2, 17, 6);
        q.quadraticCurveTo(15.5, 17, 5.5, 32);
        q.lineTo(30, 34);
        q.closePath();
        q.fill();
      } else if (v === 'front') {
        const shS = -litS;
        const gFar = q.createLinearGradient(shS * 9, 0, shS * 24, 4);
        gFar.addColorStop(0, hexToRgba(P.SKIN_VAL_SHADOW, 0));
        gFar.addColorStop(0.35, hexToRgba(P.SKIN_VAL_SHADOW, 0.42));
        gFar.addColorStop(1, hexToRgba(P.SKIN_VAL_SHADOW, 0.64));
        q.fillStyle = gFar;
        q.beginPath();
        q.moveTo(shS * 28, -24);
        q.lineTo(shS * 15.5, -14);
        q.quadraticCurveTo(shS * 17.5, 1, shS * 15.5, 10);
        q.quadraticCurveTo(shS * 12, 21, shS * 1.5, 32);
        q.lineTo(shS * 28, 34);
        q.closePath();
        q.fill();
      } else {
        const gProf = q.createLinearGradient(6, 18, -4, 32);
        gProf.addColorStop(0, hexToRgba(P.SKIN_VAL_SHADOW, 0));
        gProf.addColorStop(1, hexToRgba(P.SKIN_VAL_SHADOW, 0.55));
        q.fillStyle = gProf;
        q.beginPath();
        q.moveTo(-16, 4);
        q.quadraticCurveTo(0, 18, 18, 32);
        q.lineTo(-18, 34);
        q.closePath();
        q.fill();
      }

      // under-fringe cel shadow following the clumped fringe contour
      const fringeSh = (p) => {
        p.moveTo(fr[0][0], fr[0][1] + 5.5);
        for (let i = 1; i < fr.length - 3; i++) p.lineTo(fr[i][0], fr[i][1] + 5.5);
        p.lineTo(30, -34);
        p.lineTo(-30, -34);
        p.closePath();
      };
      fillA(q, fringeSh, P.SKIN_VAL_SHADOW, 0.42);

      if (E.blush) fillA(q, ell(F.eyes[0][0], 9, 6, 2), P.BLOOD_DARK, E.blush * 0.5);
    });
    stroke(cc, face, P.INK_BLACK, 0.95 * RR.lw, 1);
    // eyes, brows
    for (const [ex0, ey, wK] of F.eyes) {
      const ex = ex0 + turnOff;
      const side = v === 'front' ? (ex0 < 0 ? -1 : 1) : ex0 < F.nose ? -1 : 1;
      drawEye2(cc, RR, ex, ey, k, E, wK, side, detail);
      drawBrow2(cc, ex, ey, k, E, wK, side, lw);
    }
    if (E.furrow && v !== 'profile') {
      stroke(cc, (q) => { q.moveTo(F.nose + turnOff - 2, -9); q.lineTo(F.nose + turnOff - 1, -5); }, P.SKIN_VAL_SHADOW, 0.8 * lw, 0.9);
    }
    // nose: simple anime line + lit bridge highlight + small nose shadow
    if (v !== 'profile') {
      const nx = F.nose + turnOff * 1.25;
      stroke(cc, (q) => { q.moveTo(nx + 0.5, 2.5); q.lineTo(nx + 1.2, 8.5); }, COL.skinHi(), 1.1 * lw, 0.7);
      fillA(cc, (q) => { q.moveTo(nx + 1.2, 3.5); q.quadraticCurveTo(nx + 3.2, 8, nx + 1.2, 11.4); q.lineTo(nx - 2.0, 12.2); q.lineTo(nx + 0.4, 10.6); q.closePath(); }, P.SKIN_VAL_SHADOW, 0.42);
      stroke(cc, (q) => { q.moveTo(nx + 1.2, 3); q.quadraticCurveTo(nx + 2.4, 8, nx + 1, 11); q.lineTo(nx - 1.4, 11.4); }, P.SKIN_VAL_SHADOW, 0.9 * lw, 0.95);
    } else {
      fillA(cc, (q) => { q.moveTo(28, 10); q.lineTo(25, 12); q.lineTo(27, 12.5); q.closePath(); }, P.SKIN_VAL_SHADOW, 0.8);
    }
    const mouthX = F.mouth + (v === 'profile' ? -1 : turnOff * 1.05);
    drawMouth2(cc, mouthX, 19, v === 'profile' ? { ...E, mouth: E.mouth === 'open' ? 'small_open' : E.mouth } : E, lw, detail, R, v);
    // subtle chin shadow tick
    stroke(cc, (q) => { q.moveTo(mouthX - 1.6, 25.5 + jawDrop * 0.8); q.quadraticCurveTo(mouthX, 26.2 + jawDrop * 0.8, mouthX + 1.6, 25.5 + jawDrop * 0.8); }, P.SKIN_VAL_SHADOW, 0.6 * lw, 0.42);
    // tears / sweat / blood
    if (E.tears) {
      for (const [ex] of F.eyes) fillA(cc, (q) => { q.moveTo(ex - 1, 5); q.quadraticCurveTo(ex - 2.4, 14, ex - 1, 22); q.quadraticCurveTo(ex + 0.6, 14, ex + 0.6, 5); q.closePath(); }, P.ROOT_CYAN_PALE, 0.7);
    }
    if (E.sweat) fillA(cc, (q) => { q.moveTo(-17, -16); q.quadraticCurveTo(-20, -9, -17.5, -7); q.quadraticCurveTo(-15, -9, -17, -16); q.closePath(); }, P.ROOT_CYAN_PALE, 0.8);
    if (E.lipBlood || R.nosebleed) {
      fillA(cc, (q) => { q.moveTo(F.nose - 1, 12); q.quadraticCurveTo(F.nose - 2, 16, F.nose - 1.5, 17.5); q.lineTo(F.nose + 0.5, 17.5); q.quadraticCurveTo(F.nose + 0.5, 15, F.nose + 0.5, 12); q.closePath(); }, P.BLOOD_DARK, 0.95);
    }
    // lifted fringe over the face (front hair tone, outlined on lower clumped edge)
    const fringe = poly(fr);
    cl(cc, RR, fringe, COL.hair(), COL.hairSh(), { off: 2.8, ink: false });
    stroke(cc, (q) => { q.moveTo(fr[0][0], fr[0][1]); for (let i = 1; i < fr.length - 3; i++) q.lineTo(fr[i][0], fr[i][1]); }, P.INK_BLACK, 0.95 * RR.lw, 1);
    for (let i = 1; i < fr.length - 3; i += 2) {
      stroke(cc, (q) => { q.moveTo(fr[i + 1][0], fr[i + 1][1]); q.quadraticCurveTo(fr[i + 1][0] + 1, fr[i + 1][1] - 7, fr[i + 1][0] - 2, fr[i + 1][1] - 13); }, P.INK_BLACK, 0.55 * RR.lw, 0.8);
    }
    if (R.d?.wet || R.state === 'nosebleed') {
      for (let s = 0; s < 3; s++) stroke(cc, (q) => { q.moveTo(-10 + s * 9, -16); q.quadraticCurveTo(-11 + s * 9, -9, -8 + s * 9, -5); }, P.HAIR_BLACK, 0.9, 0.9);
    }
    // blue-grey sheen arc following the skull
    drawHairBand(cc, hl, R, 1);
  });
}

function drawHairBand(cc, hl, R, a) {
  withCleanCtx(cc, (q) => {
    q.beginPath();
    hl.frontFn(q);
    q.clip();
    q.lineCap = 'round';
    q.strokeStyle = hexToRgba(COL.hairHi(), 0.48 * a);
    q.lineWidth = 2.6;
    for (const [a0, a1] of [[1.12, 1.26], [1.31, 1.47], [1.52, 1.64]]) {
      q.beginPath();
      q.ellipse(hl.cx - 1, hl.cy - 4, hl.rx * 0.84, hl.ry * 0.78, 0, Math.PI * a0, Math.PI * a1);
      q.stroke();
    }
  });
}

// ───────────── Neck, collar, port ─────────────
function portColor(R) {
  return R.root ? P.ROOT_CYAN : P.HEAT_ORANGE;
}

function drawNeck2(c, R, rig, view) {
  const n = rig.neck;
  const hc = rig.head;
  const neck = (q) => {
    q.moveTo(hc[0] - 11.5, hc[1] + 21);
    q.lineTo(hc[0] + 11.5, hc[1] + 21);
    q.lineTo(n[0] + 14.5, n[1] + 9);
    q.lineTo(n[0] - 14.5, n[1] + 9);
    q.closePath();
  };
  cl(c, R, neck, COL.skin(), COL.skinSh(), { off: 6, lw: 0.9 });
  // under-chin cel shadow cast onto the neck
  const chinOff = view === '3/4' ? 5 : 0;
  fillA(c, (q) => {
    q.moveTo(hc[0] - 11.5, hc[1] + 21);
    q.quadraticCurveTo(hc[0] + chinOff, hc[1] + 36, hc[0] + 11.5, hc[1] + 21);
    q.lineTo(hc[0] + 11.5, hc[1] + 34);
    q.quadraticCurveTo(hc[0] + chinOff, hc[1] + 40, hc[0] - 11.5, hc[1] + 32);
    q.closePath();
  }, P.SKIN_VAL_SHADOW, 0.65);
  // sternocleidomastoid / collarbone tendon hint
  if (view !== 'back') {
    stroke(c, (q) => {
      q.moveTo(hc[0] - 7, hc[1] + 29);
      q.lineTo(n[0] - 2, n[1] + 5);
      q.moveTo(hc[0] + 7, hc[1] + 29);
      q.lineTo(n[0] + 2, n[1] + 5);
    }, P.INK_BLACK, 0.7, 0.35);
  }
  // high-neck top collar
  cl(c, R, rrect(n[0] - 14, n[1] - 4, 28, 13, 4), COL.top(), COL.topSh(), { off: 3, lw: 0.9 });
}

function drawCollar(c, R, rig, view) {
  // high asymmetric coat collar framing the jaw cleanly
  const n = rig.neck;
  const coat = COL.coat(R);
  const sh = COL.coatSh(R);
  const back = view === 'back';
  const cTip = (R.hairSwing || 0) * 2.2 + (R.clothSway || 0) * 1.8;
  const L = (q) => {
    q.moveTo(n[0] - 2, n[1] + 9);
    q.lineTo(n[0] - 20, n[1] + 12);
    q.quadraticCurveTo(n[0] - 23 + cTip * 0.4, n[1] - 7, n[0] - 19 + cTip, n[1] - 19);
    q.lineTo(n[0] - 8 + cTip * 0.8, n[1] - 15);
    q.quadraticCurveTo(n[0] - 9, n[1] - 3, n[0] - 2, n[1] + 9);
    q.closePath();
  };
  const Rt = (q) => {
    q.moveTo(n[0] + 2, n[1] + 9);
    q.lineTo(n[0] + 20, n[1] + 12);
    q.quadraticCurveTo(n[0] + 21 + cTip * 0.4, n[1] - 4, n[0] + 17 + cTip, n[1] - 11);
    q.lineTo(n[0] + 8 + cTip * 0.8, n[1] - 7);
    q.quadraticCurveTo(n[0] + 6, n[1] - 2, n[0] + 2, n[1] + 9);
    q.closePath();
  };
  if (back) {
    // asymmetric high collar silhouette from behind (tall left side, stepped right side)
    const backCollar = (q) => {
      q.moveTo(n[0] - 22, n[1] + 13);
      q.quadraticCurveTo(n[0] - 24, n[1] - 9, n[0] - 19, n[1] - 21);
      q.lineTo(n[0] - 5, n[1] - 18);
      q.quadraticCurveTo(n[0] + 3, n[1] - 15, n[0] + 17, n[1] - 13);
      q.quadraticCurveTo(n[0] + 22, n[1] - 5, n[0] + 21, n[1] + 13);
      q.quadraticCurveTo(n[0], n[1] + 16, n[0] - 22, n[1] + 13);
      q.closePath();
    };
    cl(c, R, backCollar, coat, sh, { off: 4, hi: COL.coatHi(R), hiA: 0.45, lw: 0.95 });
    // orange inner lining peek along top rim + centre collar seam
    stroke(c, (q) => { q.moveTo(n[0] - 18, n[1] - 20); q.lineTo(n[0] - 5, n[1] - 17); q.lineTo(n[0] + 16, n[1] - 12); }, P.HEAT_ORANGE, 1.3, 0.85);
    stroke(c, (q) => { q.moveTo(n[0], n[1] - 16); q.lineTo(n[0], n[1] + 14); }, P.INK_BLACK, 0.7 * R.lw, 0.55);
    // Downed hoodie hood folds draped behind neck and over the coat collar
    const backHood = (q) => {
      q.moveTo(n[0] - 21, n[1] + 2);
      q.quadraticCurveTo(n[0] - 24, n[1] + 15, n[0] - 14, n[1] + 24);
      q.quadraticCurveTo(n[0], n[1] + 29, n[0] + 15, n[1] + 24);
      q.quadraticCurveTo(n[0] + 24, n[1] + 14, n[0] + 20, n[1] + 2);
      q.quadraticCurveTo(n[0], n[1] + 10, n[0] - 21, n[1] + 2);
      q.closePath();
    };
    cl(c, R, backHood, COL.hoodie(), COL.hoodieSh(), { off: 4, hi: COL.hoodieHi(), hiA: 0.35, lw: 0.9 });
    stroke(c, (q) => {
      q.moveTo(n[0] - 15, n[1] + 10);
      q.quadraticCurveTo(n[0] - 4, n[1] + 18, n[0] + 12, n[1] + 14);
      q.moveTo(n[0] - 10, n[1] + 18);
      q.quadraticCurveTo(n[0] + 2, n[1] + 24, n[0] + 14, n[1] + 19);
    }, P.INK_BLACK, 0.7 * R.lw, 0.6);
    return;
  }
  cl(c, R, Rt, coat, sh, { off: 4, hi: COL.coatHi(R), hiA: 0.5, lw: 0.9 });
  stroke(c, (q) => { q.moveTo(n[0] + 8, n[1] - 6); q.lineTo(n[0] + 17, n[1] - 10); }, P.HEAT_ORANGE, 1.5, 0.9);
  cl(c, R, L, coat, sh, { off: 4, hi: COL.coatHi(R), hiA: 0.5, lw: 0.9 });
  // orange inner lining edge
  stroke(c, (q) => { q.moveTo(n[0] - 9, n[1] - 14); q.quadraticCurveTo(n[0] - 9, n[1] - 3, n[0] - 3, n[1] + 8); }, P.HEAT_ORANGE, 1.5, 0.9);
  // Downed hood folds resting behind the neck and over the outer coat collar
  if (view === 'profile') {
    const profHood = (q) => {
      q.moveTo(n[0] - 8, n[1] - 5);
      q.quadraticCurveTo(n[0] - 24, n[1] - 4, n[0] - 25, n[1] + 8);
      q.quadraticCurveTo(n[0] - 22, n[1] + 18, n[0] - 6, n[1] + 16);
      q.closePath();
    };
    cl(c, R, profHood, COL.hoodie(), COL.hoodieSh(), { off: 3.5, hi: COL.hoodieHi(), hiA: 0.35, lw: 0.85 });
    stroke(c, (q) => {
      q.moveTo(n[0] - 12, n[1] + 2);
      q.quadraticCurveTo(n[0] - 20, n[1] + 7, n[0] - 17, n[1] + 14);
    }, P.INK_BLACK, 0.7 * R.lw, 0.55);
  } else {
    const hoodRollL = (q) => {
      q.moveTo(n[0] - 18, n[1] - 2);
      q.quadraticCurveTo(n[0] - 24, n[1] + 5, n[0] - 18, n[1] + 13);
      q.quadraticCurveTo(n[0] - 10, n[1] + 14, n[0] - 7, n[1] + 7);
      q.quadraticCurveTo(n[0] - 12, n[1] + 2, n[0] - 18, n[1] - 2);
      q.closePath();
    };
    const hoodRollR = (q) => {
      q.moveTo(n[0] + 17, n[1] - 1);
      q.quadraticCurveTo(n[0] + 23, n[1] + 6, n[0] + 17, n[1] + 13);
      q.quadraticCurveTo(n[0] + 10, n[1] + 14, n[0] + 7, n[1] + 7);
      q.quadraticCurveTo(n[0] + 12, n[1] + 2, n[0] + 17, n[1] - 1);
      q.closePath();
    };
    cl(c, R, hoodRollL, COL.hoodie(), COL.hoodieSh(), { off: 2.5, hi: COL.hoodieHi(), hiA: 0.35, lw: 0.8 });
    cl(c, R, hoodRollR, COL.hoodie(), COL.hoodieSh(), { off: 2.5, hi: COL.hoodieHi(), hiA: 0.35, lw: 0.8 });
  }
  // port cut-out window
  const px = n[0] - 15;
  const py = n[1] - 6;
  fillA(c, rrect(px - 3.8, py - 4.8, 7.6, 9.6, 2.4), P.INK_BLACK, 1);
  fillA(c, circ(px, py, 2.5), P.SHOP_STEEL_LIGHT, 1);
  fillA(c, circ(px, py, 1.3), portColor(R), 1);
  drawGlow(c, px, py, R.root ? 22 : 11, portColor(R), R.root ? 0.9 : 0.55);
  // buckle tab
  const jRot = (R.tagJiggle || 0) * 0.18;
  withCleanCtx(c, (q) => {
    q.translate(n[0] - 20, n[1] + 3.4);
    if (jRot) q.rotate(jRot);
    cl(q, R, rrect(0, -2.4, 7.5, 4.8, 1.2), COL.metal(), P.SHOP_STEEL, { off: 1, lw: 0.5 });
  });
}

function drawBackSinks(c, R, rig) {
  if (!R.duster) return;
  const rng = mulberry32(hashSeed(R.seed, 'sinkgrid2'));
  const top = Math.min(rig.sh[0][1], rig.sh[1][1]) + 16;
  const cx = (rig.sh[0][0] + rig.sh[1][0]) / 2;
  const w = 25;
  const h = 24;
  for (let i = 0; i < 8; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    drawSinkPlate(c, R, cx + (col === 0 ? -4 - w : 4), top + row * (h + 5), w, h, i, rng);
  }
  drawVentSteam(c, R, rig);
}

function drawStool2(c, R, rig) {
  const p = rig.pelvis;
  cl(c, R, rrect(p[0] - 28, p[1] + 6, 56, 9, 3), P.SHOP_STEEL, P.SHOP_RUST, { off: 2, lw: 0.8 });
  for (const s of [-1, 1]) cl(c, R, capsule([p[0] + s * 20, p[1] + 14], [p[0] + s * 28, 0], 3, 3), P.SHOP_STEEL, P.SHOP_RUST, { off: 1.5, lw: 0.7 });
}

// ───────────── Full figure ─────────────
function drawFigure2(c, R, scale) {
  let view = R.view === 'top' ? '3/4' : R.view;
  let rig = getRig(R.pose, view, R);
  if (R.pose === 'walk_away' && view !== 'back' && view !== 'profile') {
    view = 'back';
    rig = getRig(R.pose, '3/4', R);
  }
  R.flow = !!rig.flow;
  const G = coatGeom(R, rig, view);
  const top = rig.head[1] - 66;
  drawAuraBack(c, R, rig.pelvis[0], top);
  drawSoftShadow(c, rig.pelvis[0] * 0.4, 0, 74, 13, 0.55, P.INK_BLACK);

  silhouettePass(c, R, scale, [-190, top - 40, 190, 30], (o) => {
    if (rig.stool) drawStool2(o, R, rig);
    if (view === 'back') {
      drawLeg2(o, R, rig, 0, view);
      drawLeg2(o, R, rig, 1, view);
      drawArm2(o, R, rig, 0, view);
      drawArm2(o, R, rig, 1, view);
      // orange lining visible at the vent split and frayed hem (drawn behind backCoat, following hem tails)
      const { hemY, sw, cx, flareL, flareR } = G;
      const [a, b] = rig.sh;
      const ventTopY = rig.pelvis[1] + 14;
      fillA(o, (q) => {
        q.moveTo(cx + sw(2) - 1, ventTopY);
        q.lineTo(cx + sw(2) + 9, hemY + 3);
        q.lineTo(cx - 11 + sw(3), hemY + 3);
        q.closePath();
      }, COL.lining(), 0.98);
      // orange lining peek along the frayed hem tails (slightly lower than outer coat hem)
      fillA(o, (q) => {
        q.moveTo(cx + flareR + 4 + sw(1), hemY - 2);
        hemTails(q, cx + flareR + 4 + sw(1), cx + 4 + sw(2), hemY + 2.5, R, 11, 4);
        q.lineTo(cx + 4 + sw(2), hemY - 3);
        q.closePath();
      }, P.HEAT_ORANGE, 0.85);
      fillA(o, (q) => {
        q.moveTo(cx - 4 + sw(3), hemY - 2);
        hemTails(q, cx - 4 + sw(3), cx - flareL - 4 + sw(4), hemY + 2.5, R, 17, 4);
        q.lineTo(cx - flareL - 4 + sw(4), hemY - 3);
        q.closePath();
      }, P.HEAT_ORANGE, 0.85);
      stroke(o, (q) => {
        q.moveTo(cx + sw(2), ventTopY);
        q.lineTo(cx + sw(2) + 4, hemY);
        q.moveTo(cx + sw(2), ventTopY);
        q.lineTo(cx - 4 + sw(3), hemY);
      }, P.HEAT_ORANGE, 1.5, 0.88);
      // full back of coat (when R.physics is set, use cloth + drawCloth for bending cel-shaded coat tails)
      if (R.physics) {
        const pt = R.physics.t ?? R.t ?? 0;
        const facing = R.facing || 1;
        const vx = (R.physics.vel?.x ?? 0) * facing * 0.72;
        const vy = (R.physics.vel?.y ?? 0) * 0.72;
        const rawWind = R.physics.wind;
        const pWind = rawWind
          ? typeof rawWind.x === 'number'
            ? { x: rawWind.x * facing * 0.85, y: (rawWind.y ?? 0) * 0.85 }
            : { ...rawWind, dir: facing < 0 ? Math.PI - (rawWind.dir ?? 0) : (rawWind.dir ?? 0), strength: (rawWind.strength ?? 1) * 0.85 }
          : undefined;
        const pSeed = R.physics.seed ?? R.seed ?? 1;
        const extMotion = typeof R.physics.anchorMotion === 'function' ? R.physics.anchorMotion : null;
        const extP0 = extMotion ? extMotion(pt) : null;
        const tailH = Math.max(82, hemY - (rig.pelvis[1] - 10));
        for (const sg of [-1, 1]) {
          const panelW = 38;
          const tlx = sg < 0 ? cx - panelW - 2 : cx + 2;
          const tly = rig.pelvis[1] - 10;
          const grid = cloth(pt, {
            topLeft: { x: tlx, y: tly },
            width: panelW,
            height: tailH,
            cols: 4,
            rows: 7,
            anchorMotion: extMotion
              ? (tt) => {
                  const p = extMotion(tt);
                  return { x: tlx + (p.x - extP0.x) * (R.facing || 1), y: tly + (p.y - extP0.y) };
                }
              : (tt) => {
                  const dt = tt - pt;
                  return { x: tlx + vx * dt, y: tly + vy * dt };
                },
            wind: pWind,
            seed: hashSeed(pSeed, 'val_back_tail', sg),
          });
          drawCloth(o, grid, {
            fill: COL.coat(R),
            shade: COL.coatSh(R),
            outline: P.INK_BLACK,
          });
          const innerCol = sg < 0 ? grid[0].length - 1 : 0;
          stroke(o, (q) => {
            q.moveTo(grid[0][innerCol].x, grid[0][innerCol].y);
            for (let r = 1; r < grid.length; r++) q.lineTo(grid[r][innerCol].x, grid[r][innerCol].y);
          }, P.HEAT_ORANGE, 1.8, 0.88);
        }
        // Upper back coat bodice down to pelvis
        const upperBackCoat = (q) => {
          q.moveTo(a[0] + 4, a[1] - 2);
          q.lineTo(b[0] - 4, b[1] - 2);
          q.quadraticCurveTo(b[0] - 4, rig.pelvis[1] - 60, rig.hip[1][0] + 13, rig.pelvis[1] + 2);
          q.lineTo(rig.hip[0][0] - 13, rig.pelvis[1] + 2);
          q.quadraticCurveTo(a[0] + 4, rig.pelvis[1] - 60, a[0] + 4, a[1] - 2);
          q.closePath();
        };
        cl(o, R, upperBackCoat, COL.coat(R), COL.coatSh(R), { off: 12, hi: COL.coatHi(R), hiA: 0.5, g: [cx, -250, 200], lw: 0.95 });
      } else {
        const backCoat = (q) => {
          q.moveTo(a[0] + 4, a[1] - 2);
          q.lineTo(b[0] - 4, b[1] - 2);
          q.quadraticCurveTo(b[0] - 4, rig.pelvis[1] - 60, rig.hip[1][0] + 13, rig.pelvis[1]);
          q.quadraticCurveTo(cx + flareR - 4, hemY - 70, cx + flareR + 4 + sw(1), hemY);
          hemTails(q, cx + flareR + 4 + sw(1), cx + 4 + sw(2), hemY, R, 11, 4);
          q.lineTo(cx + sw(2), ventTopY);
          q.lineTo(cx - 4 + sw(3), hemY);
          hemTails(q, cx - 4 + sw(3), cx - flareL - 4 + sw(4), hemY, R, 17, 4);
          q.quadraticCurveTo(cx - flareL + 4, hemY - 70, rig.hip[0][0] - 13, rig.pelvis[1]);
          q.quadraticCurveTo(a[0] + 4, rig.pelvis[1] - 60, a[0] + 4, a[1] - 2);
          q.closePath();
        };
        cl(o, R, backCoat, COL.coat(R), COL.coatSh(R), { off: 12, hi: COL.coatHi(R), hiA: 0.5, g: [cx, -250, 200], lw: 0.95 });
      }
      // orange lining accent along the vent split edges
      stroke(o, (q) => {
        q.moveTo(cx + 4 + sw(2), hemY - 1);
        q.lineTo(cx + sw(2), ventTopY + 2);
        q.lineTo(cx - 4 + sw(3), hemY - 1);
      }, P.HEAT_ORANGE, 1.4, 0.82);
      // shoulder seams & upper-back yoke seam
      stroke(o, (q) => {
        q.moveTo(rig.neck[0] - 18, rig.neck[1] + 10);
        q.quadraticCurveTo((rig.neck[0] + a[0]) / 2, a[1] - 6, a[0] + 2, a[1] + 8);
        q.moveTo(rig.neck[0] + 18, rig.neck[1] + 10);
        q.quadraticCurveTo((rig.neck[0] + b[0]) / 2, b[1] - 6, b[0] - 2, b[1] + 8);
        q.moveTo(a[0] + 6, a[1] + 20);
        q.quadraticCurveTo(cx, a[1] + 26, b[0] - 6, b[1] + 20);
      }, P.INK_BLACK, 0.75 * R.lw, 0.55);
      // centre back seam down to vent apex + bar-tack
      stroke(o, (q) => {
        q.moveTo(cx, rig.neck[1] + 13);
        q.lineTo(cx + sw(2) * 0.4, ventTopY);
      }, P.INK_BLACK, 0.85 * R.lw, 0.6);
      stroke(o, (q) => {
        q.moveTo(cx + 1.4, rig.neck[1] + 15);
        q.lineTo(cx + 1.4 + sw(2) * 0.4, ventTopY - 4);
      }, COL.coatHi(R), 0.7, 0.25);
      stroke(o, (q) => { q.moveTo(cx - 3, ventTopY); q.lineTo(cx + 3, ventTopY); }, P.HEAT_ORANGE, 1.2, 0.8);
      // belt bump at waist (3D wrap-around bulge + orange piping + centre belt loop + waist cinch folds)
      const by = rig.pelvis[1] - 22;
      cl(o, R, (q) => {
        q.moveTo(cx - 38, by);
        q.quadraticCurveTo(cx, by - 2.5, cx + 38, by);
        q.quadraticCurveTo(cx + 40, by + 3, cx + 38, by + 6);
        q.quadraticCurveTo(cx, by + 4, cx - 38, by + 6);
        q.quadraticCurveTo(cx - 40, by + 3, cx - 38, by);
        q.closePath();
      }, COL.strap(), COL.coatSh(R), { off: 1.5, lw: 0.75 });
      stroke(o, (q) => { q.moveTo(cx - 37, by + 2.8); q.quadraticCurveTo(cx, by + 1.2, cx + 37, by + 2.8); }, P.HEAT_ORANGE, 1.8, 0.9);
      cl(o, R, rrect(cx - 3.5, by - 1, 7, 8, 1.2), COL.coat(R), COL.coatSh(R), { off: 1, lw: 0.65 });
      stroke(o, (q) => {
        q.moveTo(cx - 16, by - 8); q.lineTo(cx - 12, by - 1);
        q.moveTo(cx + 16, by - 8); q.lineTo(cx + 12, by - 1);
        q.moveTo(cx - 14, by + 7); q.lineTo(cx - 18, by + 17);
        q.moveTo(cx + 14, by + 7); q.lineTo(cx + 18, by + 17);
      }, P.INK_BLACK, 0.6 * R.lw, 0.45);
      drawBackSinks(o, R, rig);
      for (let i = 0; i < 2; i++) {
        const sh = rig.sh[i];
        cl(o, R, limbPath(sh, rig.el[i], 12, 9.6, 0, 1.0), COL.coat(R), COL.coatSh(R), { off: 5.5, lw: 0.9 });
      }
      drawCollar(o, R, rig, view);
      drawHead2(o, R, [rig.head[0], rig.head[1] + rig.chin * 0.4], 'back', R.expression, HEAD_K);
      return;
    }
    if (R.physics) {
      const pt = R.physics.t ?? R.t ?? 0;
      const facing = R.facing || 1;
      const vx = (R.physics.vel?.x ?? 0) * facing * 0.72;
      const vy = (R.physics.vel?.y ?? 0) * 0.72;
      const rawWind = R.physics.wind;
      const pWind = rawWind
        ? typeof rawWind.x === 'number'
          ? { x: rawWind.x * facing * 0.85, y: (rawWind.y ?? 0) * 0.85 }
          : { ...rawWind, dir: facing < 0 ? Math.PI - (rawWind.dir ?? 0) : (rawWind.dir ?? 0), strength: (rawWind.strength ?? 1) * 0.85 }
        : undefined;
      const pSeed = R.physics.seed ?? R.seed ?? 1;
      const extMotion = typeof R.physics.anchorMotion === 'function' ? R.physics.anchorMotion : null;
      const extP0 = extMotion ? extMotion(pt) : null;
      const backH = Math.max(82, G.hemY - (rig.pelvis[1] - 20));
      const backW = Math.max(40, (rig.hip[1][0] - rig.hip[0][0]) + 20);
      const backTlx = G.cx - backW * 0.5;
      const backTly = rig.pelvis[1] - 20;
      const backGrid = cloth(pt, {
        topLeft: { x: backTlx, y: backTly },
        width: backW,
        height: backH,
        cols: 4,
        rows: 7,
        anchorMotion: extMotion
          ? (tt) => {
              const p = extMotion(tt);
              return { x: backTlx + (p.x - extP0.x) * (R.facing || 1), y: backTly + (p.y - extP0.y) };
            }
          : (tt) => {
              const dt = tt - pt;
              return { x: backTlx + vx * dt, y: backTly + vy * dt };
            },
        wind: pWind,
        seed: hashSeed(pSeed, 'val_coat_back_lining'),
      });
      drawCloth(o, backGrid, {
        fill: COL.liningSh(),
        shade: mixHex(COL.liningSh(), P.INK_BLACK, 0.45),
        outline: P.INK_BLACK,
      });
    } else {
      drawCoatBack(o, R, rig, view, G);
    }
    const farLeg = view === '3/4' ? 0 : 0;
    drawLeg2(o, R, rig, farLeg, view);
    drawLeg2(o, R, rig, 1 - farLeg, view);
    if (view === '3/4' || view === 'profile') drawArm2(o, R, rig, 0, view);
    drawTorsoTop(o, R, rig, view);
    drawBelt(o, R, rig, view);
    // coat front panels (open), orange lining edge on the opening
    const kSide = keySideSign(R);
    const L = R.light || {};
    if (R.physics) {
      const pt = R.physics.t ?? R.t ?? 0;
      const facing = R.facing || 1;
      const vx = (R.physics.vel?.x ?? 0) * facing * 0.72;
      const vy = (R.physics.vel?.y ?? 0) * 0.72;
      const rawWind = R.physics.wind;
      const pWind = rawWind
        ? typeof rawWind.x === 'number'
          ? { x: rawWind.x * facing * 0.85, y: (rawWind.y ?? 0) * 0.85 }
          : { ...rawWind, dir: facing < 0 ? Math.PI - (rawWind.dir ?? 0) : (rawWind.dir ?? 0), strength: (rawWind.strength ?? 1) * 0.85 }
        : undefined;
      const pSeed = R.physics.seed ?? R.seed ?? 1;
      const extMotion = typeof R.physics.anchorMotion === 'function' ? R.physics.anchorMotion : null;
      const extP0 = extMotion ? extMotion(pt) : null;
      const tailH = Math.max(78, G.hemY - (rig.pelvis[1] - 6));
      for (const s of [0, 1]) {
        if (view === 'profile' && s === 0) continue;
        const sg = s === 0 ? -1 : 1;
        const sh = rig.sh[s];
        const nx = rig.neck[0] + sg * 13;
        const ny = rig.neck[1] + 4;
        const innerX = G.cx + sg * (6 + G.open * 9);
        const waistX = G.cx + sg * (view === 'profile' ? 19 : 27);
        // Upper open coat panel (shoulder to waist)
        const upperPanel = (cc) => {
          cc.moveTo(nx, ny);
          cc.quadraticCurveTo(lerp(nx, sh[0], 0.52), sh[1] - 5, sh[0] + sg * 9, sh[1] + 6);
          cc.quadraticCurveTo(waistX + sg * 4, rig.pelvis[1] - 72, rig.hip[s][0] + sg * 17, rig.pelvis[1]);
          cc.lineTo(innerX + sg * 4, rig.pelvis[1] - 4);
          cc.lineTo(innerX, rig.sh[s][1] + 40);
          cc.quadraticCurveTo(innerX - sg * 2, ny + 12, nx, ny);
          cc.closePath();
        };
        cl(o, R, upperPanel, COL.coat(R), COL.coatSh(R), { off: 10, hi: COL.coatHi(R), hiA: 0.45, g: [sh[0], -250, 160], lw: 0.95 });
        // Bending coat tail panel (waist to hem) via cloth + drawCloth
        const outerX = rig.hip[s][0] + sg * 17;
        const inX = innerX + sg * 4;
        const tlx = Math.min(outerX, inX);
        const panelW = Math.max(22, Math.abs(outerX - inX));
        const tly = rig.pelvis[1] - 4;
        const grid = cloth(pt, {
          topLeft: { x: tlx, y: tly },
          width: panelW,
          height: tailH,
          cols: 4,
          rows: 7,
          anchorMotion: extMotion
            ? (tt) => {
                const p = extMotion(tt);
                return { x: tlx + (p.x - extP0.x) * (R.facing || 1), y: tly + (p.y - extP0.y) };
              }
            : (tt) => {
                const dt = tt - pt;
                return { x: tlx + vx * dt, y: tly + vy * dt };
              },
          wind: pWind,
          seed: hashSeed(pSeed, 'val_coat_tail', s),
        });
        drawCloth(o, grid, {
          fill: COL.coat(R),
          shade: COL.coatSh(R),
          outline: P.INK_BLACK,
        });
        // Orange lining edge along upper opening & inner column of bending cloth panel
        const innerCol = sg < 0 ? grid[0].length - 1 : 0;
        stroke(o, (q) => {
          q.moveTo(innerX - sg * 0.5, rig.sh[s][1] + 40);
          q.lineTo(grid[0][innerCol].x, grid[0][innerCol].y);
          for (let r = 1; r < grid.length; r++) {
            q.lineTo(grid[r][innerCol].x, grid[r][innerCol].y);
          }
        }, P.HEAT_ORANGE, 2.4, 0.92);
      }
    } else {
      for (const s of [0, 1]) {
        if (view === 'profile' && s === 0) continue;
        const panel = frontPanel(rig, G, s, R, view);
        cl(o, R, panel, COL.coat(R), COL.coatSh(R), { off: 10, hi: COL.coatHi(R), hiA: 0.45, g: [rig.sh[s][0], -250, 160], lw: 0.95 });
        withCleanCtx(o, (q) => {
          q.beginPath();
          panel(q);
          q.clip();
          const sg = s === 0 ? -1 : 1;
          const ix = G.cx + sg * (6 + G.open * 9);
          const flare = s === 0 ? G.flareL : G.flareR;
          q.strokeStyle = P.HEAT_ORANGE;
          q.lineWidth = 3.0;
          q.beginPath();
          q.moveTo(ix - sg * 0.5, rig.sh[s][1] + 40);
          q.quadraticCurveTo(ix + sg * 4 - sg * 1.2, rig.pelvis[1] - 10, G.cx + sg * (8 + G.open * 34) + sway(R, s * 5 + 2, 3, 1.4), G.hemY + 2);
          q.stroke();
          // subtle rain-wet highlights on the coat shoulders in default state
          if (!R.aura) {
            const sh = rig.sh[s];
            const nx = rig.neck[0] + sg * 12;
            q.strokeStyle = hexToRgba(P.RAIN_LIGHT, 0.32);
            q.lineWidth = 2.0;
            q.lineCap = 'round';
            q.beginPath();
            q.moveTo(nx, rig.neck[1] + 5);
            q.quadraticCurveTo(lerp(nx, sh[0], 0.55), sh[1] - 2, sh[0] + sg * 4, sh[1] + 5);
            q.stroke();
          }
          // pocket slit + seam
          q.strokeStyle = hexToRgba(P.INK_BLACK, 0.8);
          q.lineWidth = 1.1;
          q.beginPath();
          q.moveTo(rig.hip[s][0] + sg * 2, rig.pelvis[1] - 6);
          q.lineTo(rig.hip[s][0] + sg * 17, rig.pelvis[1] - 12);
          q.stroke();
          q.strokeStyle = hexToRgba(COL.coatHi(R), 0.3);
          q.beginPath();
          q.moveTo(rig.sh[s][0] + sg * 2, rig.sh[s][1] + 20);
          q.quadraticCurveTo(rig.hip[s][0] + sg * 9, rig.pelvis[1] - 60, G.cx + sg * (flare * 0.72), G.hemY);
          q.stroke();
        });
        // thin fading key-side rim on the key-side shoulder slope only
        const isKeySide = (kSide < 0 && s === 0) || (kSide > 0 && s === 1);
        if (isKeySide && (L.keyIntensity ?? 1) > 0.05) {
          const sg = s === 0 ? -1 : 1;
          const nx = rig.neck[0] + sg * 13;
          const sh = rig.sh[s];
          drawFadingRim(
            o,
            R,
            [
              [nx, rig.neck[1] + 4],
              [lerp(nx, sh[0], 0.52), sh[1] - 5],
              [sh[0] + sg * 9, sh[1] + 6],
            ],
            2.6,
            L.key || P.HEAT_AMBER,
            0.82 * (L.keyIntensity ?? 1),
            0.1
          );
        } else if (!isKeySide && R.rimSide !== 'none' && (L.rimIntensity ?? 0) > 0.05) {
          const sg = s === 0 ? -1 : 1;
          const nx = rig.neck[0] + sg * 13;
          const sh = rig.sh[s];
          drawFadingRim(
            o,
            R,
            [[nx + sg * 4, rig.neck[1] + 4], [lerp(nx, sh[0], 0.65), sh[1] - 3]],
            1.1,
            L.rim || P.ROOT_CYAN_PALE,
            0.38 * L.rimIntensity,
            0
          );
        }
      }
    }
    drawIronHolster(o, R, rig);
    if (R.duster) {
      const rng = mulberry32(hashSeed(R.seed, 'shtabs'));
      for (let s = 0; s < 2; s++) drawSinkPlate(o, R, rig.sh[s][0] - 7 + (s ? -6 : 6), rig.sh[s][1] - 2, 13, 13, s, rng);
    }
    if (view === 'front') drawArm2(o, R, rig, 0, view);
    drawArm2(o, R, rig, 1, view);
    drawNeck2(o, R, rig, view);
    // chin slightly down so eyes look up from under the brows
    drawHead2(o, R, [rig.head[0], rig.head[1] + rig.chin * 0.5], view, R.expression, HEAD_K);
    drawCollar(o, R, rig, view);
  });
  drawAuraFront(c, R, rig.pelvis[0], top);
  if (R.root) drawGlow(c, rig.neck[0] - 14, rig.neck[1] - 12, 40, P.ROOT_CYAN, 0.5);
}

// ───────────── Close-up (same head/hair/collar at k = 3.2) ─────────────
const CU_K = 3.2;
const CU_HEAD = [0, -240];

function drawCU2(c, R, scale) {
  const cuView = R.d.cuView === 'front' ? 'front' : R.d.cuView === 'profile' ? 'profile' : '3/4';
  const k = CU_K;
  const headYOff = R.breath?.headY ?? 0;
  const shYOff = R.breath?.shoulderY ?? 0;
  const hc = [CU_HEAD[0] + (cuView === '3/4' ? -6 : 0), CU_HEAD[1] + headYOff];
  // backdrop gradient
  withCleanCtx(c, (cc) => {
    const g = cc.createRadialGradient(hc[0] + 60, hc[1] - 40, 20, hc[0], hc[1], 420);
    g.addColorStop(0, applyFogColor(mixHex(P.RAIN_LIGHT, R.light.key, 0.15), R.light));
    g.addColorStop(1, P.RAIN_BG);
    cc.fillStyle = g;
    cc.fillRect(-440, -560, 880, 720);
  });
  drawAuraBack(c, R, 0, -500);
  silhouettePass(c, R, scale, [-300, -560, 300, 20], (o) => {
    // sloped shoulders + coat (no square pads)
    const shY = -36 + shYOff;
    const shoulders = (q) => {
      q.moveTo(-155, 20);
      q.quadraticCurveTo(-132, shY - 12, -55, shY - 42);
      q.lineTo(55, shY - 42);
      q.quadraticCurveTo(132, shY - 12, 155, 20);
      q.closePath();
    };
    cl(o, R, shoulders, COL.coat(R), COL.coatSh(R), { off: 20, hi: COL.coatHi(R), hiA: 0.45, g: [0, -40, 150], lw: 1.3 });
    // open coat front showing hoodie front + centre seam + drawstrings
    cl(o, R, poly([[-44, -82], [44, -82], [54, 20], [-54, 20]]), COL.hoodie(), COL.hoodieSh(), { off: 14, hi: COL.hoodieHi(), hiA: 0.4, lw: 1.1 });
    stroke(o, (q) => { q.moveTo(0, -68); q.lineTo(0, 20); }, P.INK_BLACK, 2.2, 0.55);
    drawHoodieDrawstrings(o, R, 0, -62, 2.8);
    for (const s of [-1, 1]) {
      const lapel = (q) => {
        q.moveTo(s * 34, -90);
        q.lineTo(s * 68, -64);
        q.lineTo(s * 64, 20);
        q.lineTo(s * 44, 20);
        q.closePath();
      };
      cl(o, R, lapel, COL.coat(R), COL.coatSh(R), { off: 14, hi: COL.coatHi(R), hiA: 0.5, lw: 1.1 });
      stroke(o, (q) => { q.moveTo(s * 37, -84); q.lineTo(s * 47, 20); }, P.HEAT_ORANGE, 5, 0.95);
    }
    const kSide = keySideSign(R);
    const L = R.light || {};
    if ((L.keyIntensity ?? 1) > 0.05) {
      drawFadingRim(o, R, [[kSide * 56, shY - 40], [kSide * 124, shY - 14], [kSide * 150, 12]], 4.0, L.key || P.HEAT_AMBER, 0.8 * (L.keyIntensity ?? 1), 0);
    }
    if (R.rimSide !== 'none' && (L.rimIntensity ?? 0) > 0.05) {
      drawFadingRim(o, R, [[-kSide * 56, shY - 40], [-kSide * 114, shY - 18]], 1.8, L.rim || P.ROOT_CYAN_PALE, 0.38 * L.rimIntensity, 0);
    }
    if (R.duster) {
      const rng = mulberry32(hashSeed(R.seed, 'cusinks'));
      for (const s of [-1, 1]) drawSinkPlate(o, R, s * 112 - 18, -64, 36, 34, s > 0 ? 1 : 0, rng);
    }
    const local = (fn) => withCleanCtx(o, (cc) => {
      cc.translate(hc[0], hc[1]);
      cc.scale(k, k);
      fn(cc, { ...R, lw: (R.lw / k) * 1.4, lwK: R.lwK / k }, { head: [0, 0], neck: [cuView === '3/4' ? -2 : 0, 46] });
    });
    local((cc, RR, rig) => drawNeck2(cc, RR, rig, cuView));
    drawHead2(o, R, hc, cuView, R.expression, k, true);
    local((cc, RR, rig) => drawCollar(cc, RR, rig, cuView));
  });
  drawAuraFront(c, R, 0, -520);
  if (R.state === 'nosebleed' || R.nosebleed) {
    const dr = (R.t * 0.7) % 1;
    fillA(c, ell(hc[0] + 6, hc[1] + 18 * k + dr * 20, 4, 5), P.BLOOD_DARK, 0.9);
  }
}

// ───────────────────────────── Public API ─────────────────────────────
export function draw(ctx, opts = {}) {
  const scale = resolveDrawScale(opts);
  if (!(scale > 0)) return;
  const R = resolveVal(opts);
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
      if (R.view === 'macro_eye') drawMacroEye(c, R);
      else if (R.view === 'macro_hand') drawMacroHand(c, R);
      else if (R.view === 'macro_mouth') drawMacroMouth(c, R);
      else if (R.view === 'macro_neck_port' || R.view === 'macro') {
        if (R.view === 'macro' && R.d.eye) drawMacroEye(c, R);
        else if (R.view === 'macro' && R.d.hand) drawMacroHand(c, R);
        else if (R.view === 'macro' && R.d.mouth) drawMacroMouth(c, R);
        else drawMacroNeckPort(c, R);
      } else if (R.view === 'top') drawTop(c, R);
      else if (R.view === 'cu') drawCU2(c, R, scale);
      else {
        if (R.young) c.scale(0.88, 0.88);
        drawFigure2(c, R, scale * (R.young ? 0.88 : 1));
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
  const R = resolveVal(opts);
  const s = resolveDrawScale(opts);
  const tf = (p) => [R.x + p[0] * s * R.facing, R.y + p[1] * s];

  if (R.view === 'macro_eye') return { eye: tf([11, -238]), ring: tf([11, -238]), ringRadius: 0.66 * 64 * 0.78 * s };
  if (R.view === 'macro_mouth') return { lips: tf([0, -288]), nostrilL: tf([22, -378]) };
  if (R.view === 'macro_hand') return { contact: tf([0, -86]), wrist: tf([0, -40]) };
  if (R.view === 'macro_neck_port' || R.view === 'macro') {
    return { neckPort: tf([-6, -222]), port: tf([-6, -222]), head: tf([0, -390]), feet: tf([0, 0]) };
  }

  if (R.view === 'cu') {
    const cv = R.d.cuView === 'front' ? 'front' : R.d.cuView === 'profile' ? 'profile' : '3/4';
    const F = FACE[cv];
    const hc = [CU_HEAD[0] + (cv === '3/4' ? -6 : 0), CU_HEAD[1]];
    const e0 = F.eyes[0];
    const e1 = F.eyes[F.eyes.length - 1];
    return {
      head: tf(hc),
      eyeL: tf([hc[0] + e0[0] * CU_K, hc[1] + e0[1] * CU_K]),
      eyeR: tf([hc[0] + e1[0] * CU_K, hc[1] + e1[1] * CU_K]),
      mouth: tf([hc[0] + F.mouth * CU_K, hc[1] + 19 * CU_K]),
      neckPort: tf([hc[0] - 14 * CU_K, hc[1] + 34 * CU_K]),
      chest: tf([0, -50]),
      handL: tf([-110, 0]),
      handR: tf([110, 0]),
      sinks: [],
      feet: tf([0, 0]),
    };
  }

  const view = R.view === 'top' ? '3/4' : R.view;
  const rig = getRig(R.pose, view);
  const hc = [rig.head[0], rig.head[1] + rig.chin * 0.5];
  const F = FACE[view] || FACE['3/4'];
  const eyeOff = view === 'back' ? [[-12.5, -1], [12.5, -1]] : [F.eyes[0], F.eyes[F.eyes.length - 1]];
  const sinks = [];
  const top = Math.min(rig.sh[0][1], rig.sh[1][1]) + 12;
  const cx = (rig.sh[0][0] + rig.sh[1][0]) / 2;
  for (let i = 0; i < 8; i++) sinks.push(tf([cx + (i % 2 ? 16.5 : -16.5), top + 4 + Math.floor(i / 2) * 29 + 12]));
  return {
    head: tf(hc),
    eyeL: tf([hc[0] + eyeOff[0][0] * HEAD_K, hc[1] + eyeOff[0][1] * HEAD_K]),
    eyeR: tf([hc[0] + eyeOff[1][0] * HEAD_K, hc[1] + eyeOff[1][1] * HEAD_K]),
    neckPort: tf([rig.neck[0] - 14, rig.neck[1] - 12]),
    chest: tf([cx, rig.sh[0][1] + 40]),
    handL: tf(rig.ha[0]),
    handR: tf(rig.ha[1]),
    sinks,
    feet: tf([rig.pelvis[0] * 0.5, 0]),
  };
}
