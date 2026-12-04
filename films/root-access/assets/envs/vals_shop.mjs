/**
 * VALS_SHOP — Val's Workshop Parallax Environment (Interior + Exterior Storefront)
 * for ROOT ACCESS – Arc 1 (WP4, P0).
 *
 * 5-plane parallax stack: sky (0.1x), far (0.4x), mid (1.0x), near (1.3x), fg (1.6x).
 * Views: interior (workbench, shelves, hanging light box, shutter from inside, locker, floor hatch),
 *        exterior (sign, shutter, street & puddles).
 * States: tungsten_warm (normal), blackout_slit (blackout + inverter LED only),
 *         floodlight_sweep, breach_white, silhouette_dark, steam_whiteout.
 * Poses: cam_center, cam_pan_left, cam_pan_right, cam_crane_down (parallax test).
 * Exports META, LAYERS, drawLayer, draw, getAnchors.
 * Conforms strictly to CONTRACT.md, LOOK.md, and palette.mjs.
 *
 * Detail pass: stained/cracked plaster, posters & calendar, labelled parts bins,
 * cluttered workbench (tools, PCBs, wire spools, terminal glow), ceiling pipes &
 * fan, floor mat & oil stains, rusted wet shutters, curb/sidewalk and sign glow
 * on the wet street; the hanging light box now casts a warm cone with falloff.
 */

import { PALETTE } from '../palette.mjs';
import {
  resolveOpts,
  applyParallaxTransform,
  drawGlow,
  drawSafeText,
  ensureFontsLoaded,
  mulberry32,
  hashSeed,
  hexToRgba,
  mixHex,
} from '../core.mjs';

const P = PALETTE;

export const LAYERS = ['sky', 'far', 'mid', 'near', 'fg'];

const PARALLAX = {
  sky: 0.1,
  far: 0.4,
  mid: 1.0,
  near: 1.3,
  fg: 1.6,
};

export const META = {
  id: 'vals_shop',
  name: "Val's Repair Shop (Interior & Exterior)",
  category: 'envs',
  priority: 'P0',
  anchor: [0, 0],
  baseSize: [1080, 1920],
  views: ['interior', 'exterior'],
  states: [
    'tungsten_warm',
    'blackout_slit',
    'floodlight_sweep',
    'breach_white',
    'silhouette_dark',
    'steam_whiteout',
  ],
  poses: ['cam_center', 'cam_pan_left', 'cam_pan_right', 'cam_crane_down'],
  expressions: ['neutral'],
  defaultView: 'interior',
  defaultState: 'tungsten_warm',
  defaultPose: 'cam_center',
  defaultExpression: 'neutral',
  episodes: ['EP01', 'EP02', 'EP04', 'EP05'],
};

const ALL_VIEWS = [...META.views];
const ALL_STATES = [...META.states];

const CAM_PRESETS = {
  cam_center: { x: 0, y: 0, zoom: 1, shakeX: 0, shakeY: 0, dutchDeg: 0 },
  cam_pan_left: { x: -165, y: 0, zoom: 1.04, shakeX: 0, shakeY: 0, dutchDeg: 0 },
  cam_pan_right: { x: 165, y: 0, zoom: 1.04, shakeX: 0, shakeY: 0, dutchDeg: 0 },
  cam_crane_down: { x: 0, y: 155, zoom: 1.08, shakeX: 0, shakeY: 0, dutchDeg: 0 },
};

function normalizeStateAlias(rawState) {
  if (rawState === 'normal') return 'tungsten_warm';
  if (rawState === 'blackout') return 'blackout_slit';
  return rawState;
}

function resolveShopOpts(opts = {}) {
  const patched = opts && opts.state
    ? { ...opts, state: normalizeStateAlias(opts.state) }
    : opts;
  const o = resolveOpts(patched, META);
  return {
    ...o,
    view: ALL_VIEWS.includes(o.view) ? o.view : META.defaultView,
    state: ALL_STATES.includes(o.state) ? o.state : META.defaultState,
    cam: (opts && opts.cam) ? o.cam : (CAM_PRESETS[o.pose] || CAM_PRESETS.cam_center),
  };
}

export function getAnchors(width = 1080, height = 1920) {
  const sx = width / 1080;
  const sy = height / 1920;
  return {
    valSpot: { x: 710 * sx, y: 1210 * sy },
    serSpot: { x: 340 * sx, y: 1215 * sy },
    idenSpot: { x: 760 * sx, y: 1220 * sy },
    workbenchTop: { x: 540 * sx, y: 1015 * sy },
    lampCenter: { x: 540 * sx, y: 545 * sy },
    shutterCenter: { x: 470 * sx, y: 840 * sy },
    lockerCenter: { x: 165 * sx, y: 865 * sy },
    hatchCenter: { x: 335 * sx, y: 1215 * sy },
    inverterCenter: { x: 645 * sx, y: 1135 * sy },
    breakerBox: { x: 118 * sx, y: 745 * sy },
    horizonY: 1080 * sy,
    puddleTopY: 1150 * sy,
  };
}

/* ------------------------------------------------------------------ */
/* Local clutter / texture helpers                                     */
/* ------------------------------------------------------------------ */

function drawPlasterTexture(ctx, w, h, s, o, seed) {
  const { state } = o;
  const isDark = state === 'silhouette_dark' || state === 'blackout_slit';
  const rng = mulberry32(hashSeed(seed, 'plaster'));

  // Damp stained patches in the plaster
  for (let i = 0; i < 11; i++) {
    const x = rng() * w;
    const y = (180 + rng() * 860) * s;
    const rx = (40 + rng() * 130) * s;
    const ry = (26 + rng() * 90) * s;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
    g.addColorStop(0, hexToRgba(P.INK_BLACK, isDark ? 0.4 : 0.3));
    g.addColorStop(1, hexToRgba(P.INK_BLACK, 0));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Jagged hairline cracks branching across the wall
  ctx.strokeStyle = hexToRgba(P.INK_BLACK, isDark ? 0.5 : 0.62);
  ctx.lineWidth = 1.6 * s;
  for (let k = 0; k < 9; k++) {
    let cx = rng() * w;
    let cy = (220 + rng() * 780) * s;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    const segs = 3 + Math.floor(rng() * 4);
    for (let j = 0; j < segs; j++) {
      cx += (rng() - 0.5) * 120 * s;
      cy += (rng() - 0.35) * 70 * s;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
}

function drawCeilingPipes(ctx, w, s, o, t) {
  const { state } = o;
  const isDark = state === 'silhouette_dark' || state === 'blackout_slit';
  const pipeCol = isDark ? P.INK_BLACK : P.SHOP_STEEL;

  // Horizontal conduit across the ceiling with elbow drops and flange bolts
  ctx.fillStyle = pipeCol;
  ctx.fillRect(-320 * s, 8 * s, w + 640 * s, 22 * s);
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 2.4 * s;
  ctx.strokeRect(-320 * s, 8 * s, w + 640 * s, 22 * s);
  for (const px of [260 * s, 830 * s]) {
    ctx.fillStyle = pipeCol;
    ctx.fillRect(px, 8 * s, 18 * s, 132 * s);
    ctx.strokeRect(px, 8 * s, 18 * s, 132 * s);
    ctx.fillStyle = isDark ? P.INK_BLACK : P.SHOP_STEEL_LIGHT;
    ctx.fillRect(px - 6 * s, 120 * s, 30 * s, 9 * s);
  }
  ctx.fillStyle = isDark ? P.INK_BLACK : P.SHOP_STEEL_LIGHT;
  for (let x = -200 * s; x < w + 200 * s; x += 96 * s) {
    ctx.fillRect(x, 4 * s, 7 * s, 30 * s);
  }

  // Slow ceiling fan: deterministic rotation from t
  const fx = w * 0.30;
  const fy = 118 * s;
  ctx.strokeStyle = pipeCol;
  ctx.lineWidth = 6 * s;
  ctx.beginPath();
  ctx.moveTo(fx, 20 * s);
  ctx.lineTo(fx, fy);
  ctx.stroke();
  ctx.save();
  ctx.translate(fx, fy);
  ctx.rotate(t * 1.1);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.fillStyle = isDark ? P.INK_BLACK : P.SHOP_STEEL;
    ctx.beginPath();
    ctx.moveTo(0, -4 * s);
    ctx.lineTo(96 * s, -12 * s);
    ctx.lineTo(104 * s, 8 * s);
    ctx.lineTo(0, 6 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = P.INK_BLACK;
    ctx.lineWidth = 1.8 * s;
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = isDark ? P.INK_BLACK : P.COPPER_COLD;
  ctx.beginPath();
  ctx.arc(0, 0, 11 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawWallDecor(ctx, w, s, o) {
  const { state } = o;
  const isDark = state === 'silhouette_dark' || state === 'blackout_slit';
  ensureFontsLoaded();

  // Pinned workshop poster (system-white print, ink slash motif)
  const px = 322 * s;
  const py = 252 * s;
  const pw = 132 * s;
  const ph = 178 * s;
  ctx.fillStyle = isDark ? P.RAIN_MID : P.SYSTEM_SILVER;
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 2.4 * s;
  ctx.strokeRect(px, py, pw, ph);
  if (!isDark) {
    ctx.strokeStyle = hexToRgba(P.INK_BLACK, 0.55);
    ctx.lineWidth = 9 * s;
    ctx.beginPath();
    ctx.moveTo(px + 18 * s, py + 20 * s);
    ctx.lineTo(px + pw - 20 * s, py + ph - 26 * s);
    ctx.moveTo(px + pw - 20 * s, py + 20 * s);
    ctx.lineTo(px + 18 * s, py + ph - 26 * s);
    ctx.stroke();
    ctx.fillStyle = P.HEAT_AMBER;
    ctx.beginPath();
    ctx.arc(px + pw * 0.5, py + 36 * s, 11 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = isDark ? P.INK_BLACK : P.SHOP_STEEL_LIGHT;
  for (const dx of [10, pw - 10]) {
    ctx.beginPath();
    ctx.arc(px + dx, py + 8 * s, 3 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wall calendar: grid with a crimson-circled shift date
  const cx = 520 * s;
  const cy = 268 * s;
  const cw = 128 * s;
  const ch = 116 * s;
  ctx.fillStyle = isDark ? P.RAIN_MID : P.SYSTEM_WHITE;
  ctx.fillRect(cx, cy, cw, ch);
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 2 * s;
  ctx.strokeRect(cx, cy, cw, ch);
  ctx.fillStyle = isDark ? P.INK_BLACK : P.WARDEN_CRIMSON;
  ctx.fillRect(cx, cy, cw, 18 * s);
  if (!isDark) {
    drawSafeText(ctx, ' shifting', cx + 6 * s, cy + 14 * s, {
      s, size: 11, color: P.SYSTEM_WHITE, strokeWidth: 0,
    });
    ctx.strokeStyle = P.SHOP_STEEL_LIGHT;
    ctx.lineWidth = 1 * s;
    for (let r = 1; r < 4; r++) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + 18 * s + r * 24 * s);
      ctx.lineTo(cx + cw, cy + 18 * s + r * 24 * s);
      ctx.stroke();
    }
    for (let c = 1; c < 6; c++) {
      ctx.beginPath();
      ctx.moveTo(cx + c * (cw / 6), cy + 18 * s);
      ctx.lineTo(cx + c * (cw / 6), cy + ch);
      ctx.stroke();
    }
    ctx.strokeStyle = P.ALERT_RED;
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    ctx.arc(cx + cw * 0.62, cy + 18 * s + 2.5 * 24 * s, 11 * s, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPartsBins(ctx, shX, shW, s, o, row, ry) {
  const { state } = o;
  const isDark = state === 'silhouette_dark' || state === 'blackout_slit';
  const labels = ['R-4', 'MOS', '220V', 'CPU', 'FUSE'];
  ensureFontsLoaded();
  for (let k = 0; k < 5; k++) {
    const bx = shX + (16 + k * 68) * s;
    const bw = 46 * s;
    const bh = 34 * s;
    ctx.fillStyle = isDark ? P.INK_BLACK : k % 2 ? P.COPPER_COLD : P.SHOP_STEEL;
    ctx.fillRect(bx, ry - bh, bw, bh);
    ctx.strokeStyle = P.INK_BLACK;
    ctx.lineWidth = 1.8 * s;
    ctx.strokeRect(bx, ry - bh, bw, bh);
    // label strip
    ctx.fillStyle = isDark ? P.RAIN_MID : P.SYSTEM_SILVER;
    ctx.fillRect(bx + 3 * s, ry - bh + 4 * s, bw - 6 * s, 11 * s);
    if (!isDark) {
      drawSafeText(ctx, labels[(k + row) % labels.length], bx + bw * 0.5, ry - bh + 13 * s, {
        s, size: 9, color: P.INK_BLACK, strokeWidth: 0, align: 'center',
      });
    }
  }
}

function drawCircuitBoard(ctx, x, y, w, h, s, o) {
  const { state } = o;
  const isDark = state === 'silhouette_dark' || state === 'blackout_slit';
  const rng = mulberry32(hashSeed(o.seed, 'pcb', x));
  ctx.fillStyle = isDark ? P.INK_BLACK : P.DRAIN_MOSS;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 1.6 * s;
  ctx.strokeRect(x, y, w, h);
  if (!isDark) {
    ctx.strokeStyle = hexToRgba(P.COPPER_BRIGHT, 0.6);
    ctx.lineWidth = 1.3 * s;
    for (let i = 0; i < 6; i++) {
      const ly = y + (5 + rng() * (h - 10)) * s;
      ctx.beginPath();
      ctx.moveTo(x + 3 * s, ly);
      ctx.lineTo(x + w * (0.3 + rng() * 0.4), ly);
      ctx.lineTo(x + w * (0.3 + rng() * 0.4), ly + (rng() - 0.5) * 14 * s);
      ctx.stroke();
    }
    ctx.fillStyle = P.SYSTEM_SILVER;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(x + (6 + rng() * (w - 12)) * s, y + (6 + rng() * (h - 12)) * s, 1.8 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = P.INK_BLACK;
    ctx.fillRect(x + w * 0.34, y + h * 0.28, w * 0.3, h * 0.42);
  }
}

function drawSpool(ctx, x, y, r, s, o) {
  const { state } = o;
  const isDark = state === 'silhouette_dark' || state === 'blackout_slit';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.78);
  ctx.fillStyle = isDark ? P.INK_BLACK : P.SHOP_STEEL;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 2 * s;
  ctx.stroke();
  if (!isDark) {
    ctx.strokeStyle = hexToRgba(P.COPPER_COLD, 0.8);
    ctx.lineWidth = 1.6 * s;
    for (let rr = r * 0.4; rr < r * 0.92; rr += 5 * s) {
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = P.INK_BLACK;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWorkbenchClutter(ctx, wbX, wbY, wbW, s, o) {
  const { state } = o;
  const isDark = state === 'silhouette_dark' || state === 'blackout_slit';
  const isWarm = state === 'tungsten_warm';
  const isBreach = state === 'breach_white' || state === 'steam_whiteout';
  const lit = isWarm || isBreach || state === 'floodlight_sweep';

  // Circuit boards lying face-up on the bench
  drawCircuitBoard(ctx, wbX + 104 * s, wbY - 20 * s, 74 * s, 20 * s, s, o);
  drawCircuitBoard(ctx, wbX + 380 * s, wbY - 16 * s, 62 * s, 16 * s, s, o);

  // Wire spools with wound copper
  drawSpool(ctx, wbX + 278 * s, wbY - 16 * s, 20 * s, s, o);
  drawSpool(ctx, wbX + 446 * s, wbY - 12 * s, 15 * s, s, o);

  // Open laptop / terminal with cyan command glow
  const lpX = wbX + 168 * s;
  const lpY = wbY - 12 * s;
  const lpW = 116 * s;
  ctx.fillStyle = P.INK_BLACK;
  ctx.beginPath();
  ctx.moveTo(lpX, lpY);
  ctx.lineTo(lpX + lpW, lpY + 4 * s);
  ctx.lineTo(lpX + lpW + 4 * s, lpY - 64 * s);
  ctx.lineTo(lpX + 4 * s, lpY - 68 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = isDark ? P.RAIN_LIGHT : P.SHOP_STEEL_LIGHT;
  ctx.lineWidth = 2 * s;
  ctx.stroke();
  ctx.fillStyle = hexToRgba(lit ? P.ROOT_CYAN : P.ROOT_CYAN_DIM, lit ? 0.55 : 0.2);
  ctx.beginPath();
  ctx.moveTo(lpX + 9 * s, lpY - 8 * s);
  ctx.lineTo(lpX + lpW - 8 * s, lpY - 5 * s);
  ctx.lineTo(lpX + lpW - 5 * s, lpY - 60 * s);
  ctx.lineTo(lpX + 12 * s, lpY - 63 * s);
  ctx.closePath();
  ctx.fill();
  if (lit) {
    const rng = mulberry32(hashSeed(o.seed, 'terminal_lines'));
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = hexToRgba(P.ROOT_CYAN_PALE, 0.35 + rng() * 0.4);
      ctx.fillRect(lpX + 14 * s, (lpY - 56 + i * 10) * s, (26 + rng() * 62) * s, 2.4 * s);
    }
    drawGlow(ctx, lpX + lpW * 0.5, lpY - 34 * s, 78 * s, P.ROOT_CYAN, 0.26);
  }
  // keyboard deck
  ctx.fillStyle = isDark ? P.INK_BLACK : P.SHOP_STEEL;
  ctx.beginPath();
  ctx.moveTo(lpX - 6 * s, lpY + 2 * s);
  ctx.lineTo(lpX + lpW + 10 * s, lpY + 6 * s);
  ctx.lineTo(lpX + lpW + 2 * s, lpY + 16 * s);
  ctx.lineTo(lpX - 10 * s, lpY + 12 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 1.6 * s;
  ctx.stroke();

  // Hand tools: wrench and pliers silhouettes
  ctx.strokeStyle = isDark ? P.RAIN_LIGHT : P.SYSTEM_SILVER;
  ctx.lineWidth = 7 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(wbX + 22 * s, wbY - 4 * s);
  ctx.lineTo(wbX + 82 * s, wbY - 22 * s);
  ctx.stroke();
  ctx.lineWidth = 3.4 * s;
  ctx.beginPath();
  ctx.arc(wbX + 86 * s, wbY - 23 * s, 8 * s, -0.5, Math.PI * 1.3);
  ctx.stroke();
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.moveTo(wbX + 474 * s, wbY - 2 * s);
  ctx.lineTo(wbX + 448 * s, wbY - 24 * s);
  ctx.moveTo(wbX + 482 * s, wbY - 2 * s);
  ctx.lineTo(wbX + 458 * s, wbY - 26 * s);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function drawFloorDetail(ctx, w, h, floorY, s, o) {
  const { state, seed } = o;
  const isDark = state === 'silhouette_dark' || state === 'blackout_slit';
  const rng = mulberry32(hashSeed(seed, 'shop_floor'));

  // Woven rubber floor mat in front of the bench
  const mx = 470 * s;
  const my = 1470 * s;
  ctx.fillStyle = isDark ? P.INK_BLACK : P.SHOP_RUST;
  ctx.beginPath();
  ctx.moveTo(mx - 210 * s, my - 58 * s);
  ctx.lineTo(mx + 230 * s, my - 70 * s);
  ctx.lineTo(mx + 268 * s, my + 86 * s);
  ctx.lineTo(mx - 244 * s, my + 98 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 2.4 * s;
  ctx.stroke();
  if (!isDark) {
    ctx.strokeStyle = hexToRgba(P.SHOP_STEEL_LIGHT, 0.35);
    ctx.lineWidth = 1.4 * s;
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      ctx.beginPath();
      ctx.moveTo(mx - 210 * s + t * 478 * s, my - 60 * s);
      ctx.lineTo(mx - 244 * s + t * 512 * s, my + 96 * s);
      ctx.stroke();
    }
  }

  // Irregular oil stains with a faint glossy rim
  for (let i = 0; i < 6; i++) {
    const x = (110 + rng() * 860) * s;
    const y = (1120 + rng() * 700) * s;
    const rx = (26 + rng() * 60) * s;
    const ry = rx * (0.3 + rng() * 0.2);
    ctx.fillStyle = hexToRgba(P.INK_BLACK, isDark ? 0.5 : 0.62);
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rng() - 0.5) * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(P.DRAIN_SLUDGE, 0.55);
    ctx.lineWidth = 1.4 * s;
    ctx.stroke();
  }

  // Concrete floor joints + wet sheen streaks
  ctx.strokeStyle = hexToRgba(P.INK_BLACK, 0.5);
  ctx.lineWidth = 1.6 * s;
  for (let y = floorY + 80 * s; y < h + 120 * s; y += 128 * s) {
    ctx.beginPath();
    ctx.moveTo(-200 * s, y);
    ctx.lineTo(w + 200 * s, y);
    ctx.stroke();
  }
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = hexToRgba(isDark ? P.RAIN_LIGHT : P.SHOP_STEEL_LIGHT, 0.06 + rng() * 0.1);
    ctx.fillRect(rng() * w, (1100 + rng() * 740) * s, 1.6 * s, (30 + rng() * 100) * s);
  }
}

function drawRustStreaks(ctx, x, y, w, h, s, seed) {
  const rng = mulberry32(hashSeed(seed, 'rust_streaks'));
  for (let i = 0; i < 22; i++) {
    const rx = x + rng() * w;
    const ry = y + rng() * h * 0.7;
    const rw = (3 + rng() * 9) * s;
    const rh = (26 + rng() * 150) * s;
    const g = ctx.createLinearGradient(0, ry, 0, ry + rh);
    g.addColorStop(0, hexToRgba(P.COPPER_COLD, 0.5));
    g.addColorStop(1, hexToRgba(P.SHOP_RUST, 0));
    ctx.fillStyle = g;
    ctx.fillRect(rx, ry, rw, rh);
  }
}

function drawExteriorGround(ctx, w, h, s, o) {
  const { state, seed } = o;
  const isDead = state === 'blackout_slit' || state === 'silhouette_dark';
  const rng = mulberry32(hashSeed(seed, 'ext_ground'));

  // Wet concrete paving joints receding toward the storefront
  ctx.strokeStyle = hexToRgba(P.RAIN_LIGHT, isDead ? 0.16 : 0.24);
  ctx.lineWidth = 1.4 * s;
  for (let y = 1170 * s; y < h + 120 * s; y += 74 * s) {
    ctx.beginPath();
    ctx.moveTo(-250 * s, y);
    ctx.lineTo(w + 250 * s, y);
    ctx.stroke();
  }
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + i * 26 * s, 1140 * s);
    ctx.lineTo(w * 0.5 + i * 190 * s, h + 120 * s);
    ctx.stroke();
  }

  // Seeded jagged cracks, oil stains and small wet patches
  for (let k = 0; k < 10; k++) {
    let x = rng() * w;
    let y = (1180 + rng() * 680) * s;
    ctx.fillStyle = hexToRgba(P.INK_BLACK, 0.5);
    ctx.beginPath();
    ctx.ellipse(x, y, (20 + rng() * 60) * s, (7 + rng() * 20) * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(P.DRAIN_SLUDGE, 0.5);
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(P.INK_BLACK, 0.62);
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 0; j < 3; j++) {
      x += (rng() - 0.5) * 70 * s;
      y += (18 + rng() * 40) * s;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = hexToRgba(isDead ? P.RAIN_LIGHT : P.RAIN_STREAK, 0.06 + rng() * 0.1);
    ctx.fillRect(rng() * w, (1160 + rng() * 700) * s, 1.4 * s, (28 + rng() * 84) * s);
  }
}

function drawExteriorProps(ctx, w, h, s, o) {
  const { state } = o;
  const isDead = state === 'blackout_slit' || state === 'silhouette_dark';
  const edgeCol = hexToRgba(isDead ? P.RAIN_LIGHT : P.HEAT_AMBER, isDead ? 0.18 : 0.32);

  // Discarded crates stacked at the left curb
  ctx.fillStyle = P.INK_BLACK;
  ctx.fillRect(-70 * s, 1470 * s, 168 * s, 168 * s);
  ctx.fillRect(24 * s, 1560 * s, 118 * s, 112 * s);
  ctx.strokeStyle = edgeCol;
  ctx.lineWidth = 2.2 * s;
  for (const [x, y, cw, ch] of [[-70, 1470, 168, 168], [24, 1560, 118, 112]]) {
    ctx.strokeRect(x * s, y * s, cw * s, ch * s);
    ctx.beginPath();
    ctx.moveTo((x + 5) * s, (y + 5) * s);
    ctx.lineTo((x + cw - 5) * s, (y + ch - 5) * s);
    ctx.moveTo((x + cw - 5) * s, (y + 5) * s);
    ctx.lineTo((x + 5) * s, (y + ch - 5) * s);
    ctx.stroke();
  }

  // Oil drum at the right curb with a wet top rim
  const bx = w - 158 * s;
  const by = 1500 * s;
  ctx.fillStyle = P.SHOP_STEEL;
  ctx.beginPath();
  ctx.moveTo(bx, by + 8 * s);
  ctx.quadraticCurveTo(bx - 5 * s, by + 106 * s, bx, by + 204 * s);
  ctx.lineTo(bx + 120 * s, by + 204 * s);
  ctx.quadraticCurveTo(bx + 125 * s, by + 106 * s, bx + 120 * s, by + 8 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 2.6 * s;
  ctx.stroke();
  ctx.fillStyle = isDead ? P.INK_BLACK : P.SHOP_STEEL_LIGHT;
  ctx.beginPath();
  ctx.ellipse(bx + 60 * s, by + 8 * s, 60 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = edgeCol;
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(bx + 10 * s, by + 70 * s);
  ctx.lineTo(bx + 10 * s, by + 190 * s);
  ctx.stroke();
}

function drawCurbEdge(ctx, w, h, s, o) {
  const { state } = o;
  const isDead = state === 'blackout_slit' || state === 'silhouette_dark';
  // Sidewalk lip across the lower frame with bevel and a drain inlet
  const cy = 1440 * s;
  ctx.fillStyle = isDead ? P.RAIN_MID : P.SHOP_STEEL;
  ctx.fillRect(-300 * s, cy, w + 600 * s, 26 * s);
  ctx.fillStyle = hexToRgba(isDead ? P.RAIN_LIGHT : P.SYSTEM_SILVER, 0.32);
  ctx.fillRect(-300 * s, cy, w + 600 * s, 4 * s);
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(-300 * s, cy + 26 * s);
  ctx.lineTo(w + 300 * s, cy + 26 * s);
  ctx.stroke();
  const dx = 780 * s;
  ctx.fillStyle = P.INK_BLACK;
  ctx.fillRect(dx, cy + 8 * s, 92 * s, 18 * s);
  ctx.strokeStyle = hexToRgba(P.SHOP_STEEL_LIGHT, 0.6);
  ctx.lineWidth = 1.4 * s;
  for (let i = 1; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(dx + i * 15 * s, cy + 10 * s);
    ctx.lineTo(dx + i * 15 * s, cy + 24 * s);
    ctx.stroke();
  }
}

function drawSignGlowPuddle(ctx, w, s, o, seed) {
  const { state, t } = o;
  const isDead = state === 'blackout_slit' || state === 'silhouette_dark';
  const isSweep = state === 'floodlight_sweep' || state === 'breach_white' || state === 'steam_whiteout';

  // Organic irregular wet patch
  const rng = mulberry32(hashSeed(seed, 'shop_puddle'));
  const cx = w * 0.5;
  const cy = 1235 * s;
  const rx = 392 * s;
  const ry = 52 * s;
  ctx.beginPath();
  const pts = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    const r = 0.76 + rng() * 0.36;
    pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
  }
  ctx.moveTo((pts[0][0] + pts[10][0]) * 0.5, (pts[0][1] + pts[10][1]) * 0.5);
  for (let i = 0; i < 11; i++) {
    const p = pts[i];
    const nx = pts[(i + 1) % 11];
    ctx.quadraticCurveTo(p[0], p[1], (p[0] + nx[0]) * 0.5, (p[1] + nx[1]) * 0.5);
  }
  ctx.closePath();
  ctx.fillStyle = hexToRgba(P.RAIN_BG, 0.86);
  ctx.fill();
  ctx.save();
  ctx.clip();

  // Mirrored sign / slit glow smeared across the water, blurred and rippled
  const cols = isDead
    ? [{ x: w * 0.36, w: 150 * s, c: P.SLIT_WHITE, a: 0.3 }]
    : isSweep
      ? [{ x: w * 0.30, w: 320 * s, c: P.SYSTEM_WHITE, a: 0.45 }]
      : [
          { x: w * 0.22, w: 210 * s, c: P.HEAT_AMBER, a: 0.42 },
          { x: w * 0.55, w: 200 * s, c: P.ROOT_CYAN, a: 0.44 },
        ];
  ctx.filter = `blur(${(4 * s).toFixed(2)}px)`;
  const bands = 18;
  const bh = (ry * 2) / bands;
  for (let b = 0; b < bands; b++) {
    const y = cy - ry + b * bh;
    const off = Math.sin(y * 0.07 + t * 3.4) * 15 * s;
    for (const src of cols) {
      ctx.globalAlpha = src.a * (1 - b / bands) * (0.8 + 0.2 * Math.sin(b * 1.9));
      ctx.fillStyle = src.c;
      ctx.fillRect(src.x + off, y, src.w * (0.8 + 0.2 * Math.sin(y * 0.1)), bh + 2 * s);
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.strokeStyle = hexToRgba(P.RAIN_STREAK, 0.35);
  ctx.lineWidth = 1.6 * s;
  ctx.stroke();
}

/* ------------------------------------------------------------------ */
/* Layer renderers                                                     */
/* ------------------------------------------------------------------ */

function drawInteriorSky(ctx, w, h, s, o) {
  const { state } = o;
  ctx.fillStyle = state === 'silhouette_dark' ? P.INK_BLACK : P.RAIN_BG;
  ctx.fillRect(-350 * s, -350 * s, w + 700 * s, h + 700 * s);

  if (state === 'breach_white' || state === 'steam_whiteout') {
    const glare = ctx.createRadialGradient(w * 0.46, h * 0.48, 20 * s, w * 0.46, h * 0.48, 540 * s);
    glare.addColorStop(0, hexToRgba(P.PURE_WHITE, 0.92));
    glare.addColorStop(0.45, hexToRgba(P.SLIT_WHITE, 0.48));
    glare.addColorStop(1, hexToRgba(P.RAIN_BG, 0));
    ctx.fillStyle = glare;
    ctx.fillRect(-300 * s, -300 * s, w + 600 * s, h + 600 * s);
  } else if (state === 'tungsten_warm') {
    // Soft warm ambient bounce off the ceiling from the hanging bulb
    const bounce = ctx.createRadialGradient(w * 0.56, 480 * s, 30 * s, w * 0.56, 480 * s, 620 * s);
    bounce.addColorStop(0, hexToRgba(P.HEAT_AMBER, 0.12));
    bounce.addColorStop(1, hexToRgba(P.HEAT_AMBER, 0));
    ctx.fillStyle = bounce;
    ctx.fillRect(-300 * s, -300 * s, w + 600 * s, h + 600 * s);
  }
}

function drawInteriorFar(ctx, w, h, s, o) {
  const { state, seed, t } = o;
  const isWarm = state === 'tungsten_warm';
  const isDark = state === 'silhouette_dark' || state === 'blackout_slit';
  const isSweep = state === 'floodlight_sweep';
  const isBreach = state === 'breach_white' || state === 'steam_whiteout';

  const wallCol = isDark ? P.INK_BLACK : isSweep ? P.RAIN_BG : P.SHOP_RUST;
  ctx.fillStyle = wallCol;
  ctx.fillRect(-300 * s, 140 * s, w + 600 * s, 980 * s);

  if (!isDark) {
    ctx.strokeStyle = hexToRgba(P.INK_BLACK, 0.45);
    ctx.lineWidth = 2 * s;
    for (let y = 180 * s; y < 1080 * s; y += 38 * s) {
      ctx.beginPath();
      ctx.moveTo(-250 * s, y);
      ctx.lineTo(w + 250 * s, y);
      ctx.stroke();
    }
  }
  drawPlasterTexture(ctx, w, h, s, o, seed);
  drawWallDecor(ctx, w, s, o);
  drawCeilingPipes(ctx, w, s, o, t);

  // Tall rusted wall locker on back-left (with brass padlock)
  const lkX = 76 * s;
  const lkY = 515 * s;
  const lkW = 148 * s;
  const lkH = 565 * s;
  ctx.fillStyle = isDark ? P.INK_BLACK : P.SHOP_STEEL;
  ctx.fillRect(lkX, lkY, lkW, lkH);
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 3 * s;
  ctx.strokeRect(lkX, lkY, lkW, lkH);
  if (!isDark) {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = P.INK_BLACK;
      ctx.fillRect(lkX + 24 * s, lkY + (44 + i * 16) * s, lkW - 48 * s, 5 * s);
    }
    ctx.fillStyle = P.COPPER_BRIGHT;
    ctx.fillRect(lkX + lkW - 26 * s, lkY + lkH * 0.48, 16 * s, 22 * s);
  }
  ctx.strokeStyle = hexToRgba(isSweep ? P.SLIT_WHITE : isWarm ? P.HEAT_AMBER : P.RAIN_LIGHT, isDark ? 0.2 : 0.45);
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(lkX + lkW, lkY);
  ctx.lineTo(lkX + lkW, lkY + lkH);
  ctx.stroke();

  // Taped crayon drawing on brick beside locker (EP02)
  const drX = 248 * s;
  const drY = 640 * s;
  ctx.fillStyle = isDark ? P.RAIN_MID : P.SYSTEM_SILVER;
  ctx.fillRect(drX, drY, 54 * s, 68 * s);
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 2 * s;
  ctx.strokeRect(drX, drY, 54 * s, 68 * s);
  if (!isDark) {
    ctx.fillStyle = P.HEAT_AMBER;
    ctx.beginPath();
    ctx.arc(drX + 38 * s, drY + 16 * s, 6 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rusted steel wall shelves on right wall with labelled parts bins
  const shX = 685 * s;
  const shW = 355 * s;
  for (let row = 0; row < 3; row++) {
    const ry = (430 + row * 155) * s;
    ctx.fillStyle = isDark ? P.INK_BLACK : P.SHOP_STEEL;
    ctx.fillRect(shX, ry, shW, 14 * s);
    ctx.strokeStyle = P.INK_BLACK;
    ctx.lineWidth = 2.5 * s;
    ctx.strokeRect(shX, ry, shW, 14 * s);
    const rng = mulberry32(hashSeed(seed, 'shelf_parts', row));
    for (let k = 0; k < 5; k++) {
      const px = shX + (18 + k * 64) * s;
      const pw = (28 + rng() * 20) * s;
      const ph = (34 + rng() * 34) * s;
      ctx.fillStyle = isDark ? P.INK_BLACK : k % 2 === 0 ? P.COPPER_COLD : P.SHOP_STEEL_LIGHT;
      ctx.fillRect(px, ry - ph, pw, ph);
      ctx.strokeStyle = P.INK_BLACK;
      ctx.lineWidth = 2 * s;
      ctx.strokeRect(px, ry - ph, pw, ph);
    }
    drawPartsBins(ctx, shX, shW, s, o, row, ry - 104 * s);
  }

  // Vertical steam boiler pipe & brass valve wheel on far-right
  const bpX = 955 * s;
  ctx.fillStyle = isDark ? P.INK_BLACK : P.SHOP_STEEL_LIGHT;
  ctx.fillRect(bpX, 160 * s, 36 * s, 940 * s);
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 3 * s;
  ctx.strokeRect(bpX, 160 * s, 36 * s, 940 * s);
  ctx.strokeStyle = isDark ? P.RAIN_LIGHT : P.COPPER_BRIGHT;
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.arc(bpX - 10 * s, 720 * s, 26 * s, 0, Math.PI * 2);
  ctx.stroke();

  if (isBreach) drawGlow(ctx, w * 0.5, h * 0.42, 340 * s, P.SLIT_WHITE, 0.25);
}

function drawInteriorMid(ctx, w, h, s, o) {
  const { state, t } = o;
  const isWarm = state === 'tungsten_warm';
  const isBlackout = state === 'blackout_slit';
  const isSweep = state === 'floodlight_sweep';
  const isBreach = state === 'breach_white' || state === 'steam_whiteout';
  const isSil = state === 'silhouette_dark';

  ensureFontsLoaded();

  const floorY = 1075 * s;

  // Oily concrete shop floor
  const flGrad = ctx.createLinearGradient(0, floorY, 0, h + 300 * s);
  flGrad.addColorStop(0, isSil ? P.INK_BLACK : isBlackout ? P.RAIN_BG : P.RAIN_MID);
  flGrad.addColorStop(1, P.INK_BLACK);
  ctx.fillStyle = flGrad;
  ctx.fillRect(-350 * s, floorY, w + 700 * s, h - floorY + 350 * s);
  drawFloorDetail(ctx, w, h, floorY, s, o);

  // Corrugated Iron Shutter SEEN FROM INSIDE
  const shutX = 325 * s;
  const shutY = 530 * s;
  const shutW = 315 * s;
  const shutH = 545 * s;

  ctx.fillStyle = P.INK_BLACK;
  ctx.fillRect(shutX - 14 * s, shutY - 18 * s, shutW + 28 * s, shutH + 22 * s);

  if (isBreach) {
    ctx.fillStyle = P.SLIT_WHITE;
    ctx.fillRect(shutX, shutY, shutW, shutH);
    drawGlow(ctx, shutX + shutW * 0.5, shutY + shutH * 0.55, 290 * s, P.PURE_WHITE, 0.65);

    ctx.fillStyle = P.SHOP_STEEL;
    ctx.beginPath();
    ctx.moveTo(shutX - 24 * s, floorY + 12 * s);
    ctx.lineTo(shutX + shutW + 22 * s, floorY - 8 * s);
    ctx.lineTo(shutX + shutW + 46 * s, floorY + 76 * s);
    ctx.lineTo(shutX - 42 * s, floorY + 76 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = P.INK_BLACK;
    ctx.lineWidth = 3 * s;
    ctx.stroke();
  } else {
    const slitH = isSweep ? 32 * s : 14 * s;
    const curH = shutH - slitH;
    ctx.fillStyle = isSil || isBlackout ? P.RAIN_BG : P.SHOP_STEEL;
    ctx.fillRect(shutX, shutY, shutW, curH);
    for (let ry = shutY + 16 * s; ry < shutY + curH; ry += 18 * s) {
      ctx.fillStyle = hexToRgba(P.INK_BLACK, 0.52);
      ctx.fillRect(shutX, ry, shutW, 6 * s);
      ctx.fillStyle = hexToRgba(P.SHOP_STEEL_LIGHT, isBlackout ? 0.08 : 0.22);
      ctx.fillRect(shutX, ry + 6 * s, shutW, 2 * s);
    }
    if (!isSil) drawRustStreaks(ctx, shutX, shutY, shutW, curH, s, o.seed);
    ctx.strokeStyle = P.INK_BLACK;
    ctx.lineWidth = 3 * s;
    ctx.strokeRect(shutX, shutY, shutW, curH);

    ctx.fillStyle = P.COPPER_COLD;
    ctx.fillRect(shutX - 8 * s, shutY + curH - 46 * s, shutW + 16 * s, 14 * s);
    ctx.strokeRect(shutX - 8 * s, shutY + curH - 46 * s, shutW + 16 * s, 14 * s);
    ctx.strokeStyle = P.SHOP_STEEL_LIGHT;
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(shutX + 26 * s, shutY + 12 * s);
    ctx.lineTo(shutX + 26 * s, shutY + curH + 10 * s);
    ctx.stroke();

    if (!isSil) {
      const slitCol = P.SLIT_WHITE;
      ctx.fillStyle = hexToRgba(slitCol, isBlackout || isSweep ? 0.95 : 0.65);
      ctx.fillRect(shutX, shutY + curH, shutW, slitH);

      const wedgeGrad = ctx.createLinearGradient(0, floorY, 0, floorY + 230 * s);
      wedgeGrad.addColorStop(0, hexToRgba(slitCol, isBlackout || isSweep ? 0.62 : 0.25));
      wedgeGrad.addColorStop(1, hexToRgba(slitCol, 0));
      ctx.fillStyle = wedgeGrad;
      ctx.beginPath();
      ctx.moveTo(shutX, floorY);
      ctx.lineTo(shutX + shutW, floorY);
      ctx.lineTo(shutX + shutW + 120 * s, floorY + 230 * s);
      ctx.lineTo(shutX - 110 * s, floorY + 230 * s);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Concrete floor hatch ("DRAIN // J-4")
  const hx = 195 * s;
  const hy = 1165 * s;
  const hw = 185 * s;
  const hh = 78 * s;
  ctx.fillStyle = isSil ? P.RAIN_BG : P.SHOP_STEEL;
  ctx.beginPath();
  ctx.moveTo(hx + 16 * s, hy);
  ctx.lineTo(hx + hw - 14 * s, hy);
  ctx.lineTo(hx + hw + 18 * s, hy + hh);
  ctx.lineTo(hx - 18 * s, hy + hh);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = isSil ? P.RAIN_LIGHT : P.INK_BLACK;
  ctx.lineWidth = isSil ? 1.8 * s : 3 * s;
  ctx.stroke();
  {
    const labelCol = isSil ? P.RAIN_LIGHT : isBlackout ? P.SHOP_STEEL_LIGHT : P.SYSTEM_SILVER;
    drawSafeText(ctx, 'DRAIN // J-4', hx + hw * 0.45, hy + hh * 0.52, {
      s, size: 14, color: labelCol, strokeColor: P.INK_BLACK, strokeWidth: 2,
      align: 'center', baseline: 'middle',
    });
    const ax = hx + hw * 0.80;
    const ay = hy + hh * 0.52;
    ctx.strokeStyle = labelCol;
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(ax, ay - 6 * s);
    ctx.lineTo(ax, ay + 6 * s);
    ctx.moveTo(ax - 4 * s, ay + 2 * s);
    ctx.lineTo(ax, ay + 6 * s);
    ctx.lineTo(ax + 4 * s, ay + 2 * s);
    ctx.stroke();
  }

  // Scarred Steel Workbench + Under-Bench Inverter Bank
  const wbX = 515 * s;
  const wbY = 985 * s;
  const wbW = 465 * s;
  const wbH = 195 * s;

  const invX = wbX + 86 * s;
  const invY = wbY + 62 * s;
  ctx.fillStyle = isSil ? P.INK_BLACK : P.SHOP_STEEL;
  ctx.fillRect(invX, invY, 154 * s, 96 * s);
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 3 * s;
  ctx.strokeRect(invX, invY, 154 * s, 96 * s);

  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 7 * s;
  ctx.beginPath();
  ctx.moveTo(invX, invY + 26 * s);
  ctx.quadraticCurveTo(wbX - 180 * s, wbY + 120 * s, 118 * s, 795 * s);
  ctx.stroke();

  if (isBlackout || isWarm || isBreach) {
    const ledPulse = 0.85 + 0.15 * Math.sin(t * 6.0);
    drawGlow(ctx, invX + 128 * s, invY + 26 * s, isBlackout ? 105 * s : 45 * s,
      P.HEAT_AMBER, (isBlackout ? 0.72 : 0.45) * ledPulse);
    ctx.fillStyle = P.HEAT_WHITE_HOT;
    ctx.beginPath();
    ctx.arc(invX + 128 * s, invY + 26 * s, 5 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = isSil ? P.INK_BLACK : P.RAIN_MID;
  ctx.fillRect(wbX + 18 * s, wbY + 26 * s, 22 * s, wbH - 26 * s);
  ctx.fillRect(wbX + wbW - 40 * s, wbY + 26 * s, 22 * s, wbH - 26 * s);

  ctx.fillStyle = isSil ? P.RAIN_BG : isBlackout ? P.RAIN_MID : P.SHOP_STEEL_LIGHT;
  ctx.fillRect(wbX, wbY, wbW, 30 * s);
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 3 * s;
  ctx.strokeRect(wbX, wbY, wbW, 30 * s);
  if (isSil) {
    ctx.strokeStyle = hexToRgba(P.ROOT_CYAN_PALE, 0.34);
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.moveTo(wbX, wbY);
    ctx.lineTo(wbX + wbW, wbY);
    ctx.moveTo(shutX, shutY + shutH - 14 * s);
    ctx.lineTo(shutX + shutW, shutY + shutH - 14 * s);
    ctx.stroke();
  }

  // Workbench props: steel vise, soldering stand, tin mug
  ctx.fillStyle = isSil ? P.INK_BLACK : P.SHOP_STEEL;
  ctx.fillRect(wbX + 34 * s, wbY - 28 * s, 44 * s, 28 * s);
  ctx.fillRect(wbX + 210 * s, wbY - 32 * s, 26 * s, 32 * s);
  ctx.strokeRect(wbX + 210 * s, wbY - 32 * s, 26 * s, 32 * s);

  if (isWarm) {
    const deskGlow = ctx.createLinearGradient(wbX, wbY, wbX + wbW, wbY);
    deskGlow.addColorStop(0, hexToRgba(P.HEAT_AMBER, 0.52));
    deskGlow.addColorStop(0.55, hexToRgba(P.HEAT_WHITE_HOT, 0.35));
    deskGlow.addColorStop(1, hexToRgba(P.HEAT_AMBER, 0.08));
    ctx.fillStyle = deskGlow;
    ctx.fillRect(wbX, wbY, wbW, 12 * s);
  }

  drawWorkbenchClutter(ctx, wbX, wbY, wbW, s, o);

  // 220V Breaker / Light Box on left brick wall
  const brX = 76 * s;
  const brY = 675 * s;
  ctx.fillStyle = isSil ? P.INK_BLACK : P.SHOP_STEEL;
  ctx.fillRect(brX, brY, 84 * s, 118 * s);
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 3 * s;
  ctx.strokeRect(brX, brY, 84 * s, 118 * s);
  if (!isSil && !isBlackout) {
    drawSafeText(ctx, '220V', brX + 42 * s, brY + 34 * s, {
      s, size: 16, color: P.HEAT_AMBER, strokeColor: P.INK_BLACK, strokeWidth: 2, align: 'center',
    });
  }
}

function drawInteriorNear(ctx, w, h, s, o) {
  const { state, t } = o;
  const isWarm = state === 'tungsten_warm';
  const isSweep = state === 'floodlight_sweep';
  const isBreach = state === 'breach_white' || state === 'steam_whiteout';
  const isBlackout = state === 'blackout_slit';
  const isSil = state === 'silhouette_dark';

  // Hanging Light Box / Tungsten Bench Shade
  const sway = (isBreach ? Math.sin(t * 2.4) * 28 : Math.sin(t * 0.9) * 3) * s;
  const lx = w * 0.56 + sway;
  const ly = 535 * s;

  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.moveTo(w * 0.56, -240 * s);
  ctx.lineTo(lx, ly);
  ctx.stroke();

  const lampOn = isWarm || isBreach || state === 'steam_whiteout';
  if (lampOn) {
    // Wide penumbra cone with soft falloff + bright inner core
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const outer = ctx.createLinearGradient(lx, ly + 28 * s, lx, ly + 650 * s);
    outer.addColorStop(0, hexToRgba(P.HEAT_AMBER, isWarm ? 0.20 : 0.12));
    outer.addColorStop(0.55, hexToRgba(P.HEAT_AMBER, isWarm ? 0.09 : 0.05));
    outer.addColorStop(1, hexToRgba(P.HEAT_AMBER, 0));
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.moveTo(lx - 52 * s, ly + 30 * s);
    ctx.lineTo(lx + 52 * s, ly + 30 * s);
    ctx.lineTo(lx + 340 * s, ly + 650 * s);
    ctx.lineTo(lx - 340 * s, ly + 650 * s);
    ctx.closePath();
    ctx.fill();

    const core = ctx.createLinearGradient(lx, ly + 30 * s, lx, ly + 600 * s);
    core.addColorStop(0, hexToRgba(P.HEAT_WHITE_HOT, isWarm ? 0.38 : 0.22));
    core.addColorStop(0.6, hexToRgba(P.HEAT_AMBER, isWarm ? 0.16 : 0.09));
    core.addColorStop(1, hexToRgba(P.HEAT_AMBER, 0));
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.moveTo(lx - 30 * s, ly + 30 * s);
    ctx.lineTo(lx + 30 * s, ly + 30 * s);
    ctx.lineTo(lx + 205 * s, ly + 600 * s);
    ctx.lineTo(lx - 205 * s, ly + 600 * s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Warm light pool where the cone falls on the bench/floor
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pool = ctx.createRadialGradient(lx + 40 * s, 1040 * s, 10 * s, lx + 40 * s, 1040 * s, 300 * s);
    pool.addColorStop(0, hexToRgba(P.HEAT_AMBER, isWarm ? 0.42 : 0.24));
    pool.addColorStop(0.55, hexToRgba(P.HEAT_AMBER, isWarm ? 0.14 : 0.07));
    pool.addColorStop(1, hexToRgba(P.HEAT_AMBER, 0));
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(lx + 40 * s, 1040 * s, 300 * s, 92 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawGlow(ctx, lx, ly + 42 * s, 178 * s, P.HEAT_AMBER, isWarm ? 0.6 : 0.36);
  }

  // Metal conical lamp shade housing
  ctx.fillStyle = isSil ? P.INK_BLACK : P.SHOP_STEEL;
  ctx.beginPath();
  ctx.moveTo(lx - 26 * s, ly);
  ctx.lineTo(lx + 26 * s, ly);
  ctx.lineTo(lx + 68 * s, ly + 42 * s);
  ctx.lineTo(lx - 68 * s, ly + 42 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 3 * s;
  ctx.stroke();
  ctx.fillStyle = hexToRgba(P.SHOP_STEEL_LIGHT, 0.4);
  ctx.beginPath();
  ctx.moveTo(lx - 26 * s, ly);
  ctx.lineTo(lx - 10 * s, ly);
  ctx.lineTo(lx - 42 * s, ly + 42 * s);
  ctx.lineTo(lx - 68 * s, ly + 42 * s);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = lampOn ? P.HEAT_WHITE_HOT : P.SINK_DEAD;
  ctx.beginPath();
  ctx.arc(lx, ly + 44 * s, 14 * s, 0, Math.PI);
  ctx.fill();

  // Transport Floodlight Sweep Beam
  if (isSweep) {
    const sweepShift = Math.sin(t * 1.4) * 140 * s;
    const beamGrad = ctx.createLinearGradient(320 * s, 950 * s, 960 * s + sweepShift, 380 * s);
    beamGrad.addColorStop(0, hexToRgba(P.PURE_WHITE, 0.72));
    beamGrad.addColorStop(0.55, hexToRgba(P.SYSTEM_WHITE, 0.32));
    beamGrad.addColorStop(1, hexToRgba(P.SLIT_WHITE, 0.04));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(315 * s, 1020 * s);
    ctx.lineTo(540 * s, 1075 * s);
    ctx.lineTo(1180 * s + sweepShift, 640 * s);
    ctx.lineTo(1060 * s + sweepShift, 310 * s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    drawGlow(ctx, 430 * s, 1035 * s, 190 * s, P.PURE_WHITE, 0.55);
  }

  // Steam whiteout billowing vapor clouds
  if (state === 'steam_whiteout') {
    const rng = mulberry32(hashSeed(o.seed, 'shop_whiteout'));
    for (let i = 0; i < 16; i++) {
      const sx = (0.1 + rng() * 0.85) * w + Math.sin(t * 1.8 + i) * 28 * s;
      const sy = (0.45 + rng() * 0.45) * h;
      const r = (140 + rng() * 145) * s;
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      sg.addColorStop(0, hexToRgba(P.PURE_WHITE, 0.48));
      sg.addColorStop(0.55, hexToRgba(P.FROST_ICE, 0.25));
      sg.addColorStop(1, hexToRgba(P.FROST_ICE, 0));
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Left & Right near steel doorway/shelving posts
  ctx.fillStyle = P.INK_BLACK;
  ctx.fillRect(-20 * s, -220 * s, 34 * s, h + 440 * s);
  ctx.fillRect(w - 14 * s, -220 * s, 34 * s, h + 440 * s);
  ctx.strokeStyle = hexToRgba(isSweep ? P.SLIT_WHITE : isSil ? P.ROOT_CYAN_PALE : P.HEAT_AMBER, isBlackout ? 0.16 : 0.30);
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(14 * s, 0);
  ctx.lineTo(14 * s, h);
  ctx.stroke();

  if (isSil) {
    ctx.strokeStyle = hexToRgba(P.SYSTEM_SILVER, 0.38);
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.moveTo(lx - 68 * s, ly + 42 * s);
    ctx.lineTo(lx - 26 * s, ly);
    ctx.lineTo(lx + 26 * s, ly);
    ctx.stroke();
  }
}

function drawInteriorFg(ctx, w, h, s, o) {
  const { state, t, seed } = o;
  const isWarm = state === 'tungsten_warm';
  const isSweep = state === 'floodlight_sweep';

  ctx.save();
  ctx.lineCap = 'round';
  const coils = [
    { x0: -120 * s, y0: 40 * s, cx: 145 * s, cy: 265 * s, x1: 310 * s, y1: -120 * s, w: 9 * s },
    { x0: w + 120 * s, y0: 90 * s, cx: w - 160 * s, cy: 285 * s, x1: w - 295 * s, y1: -120 * s, w: 7 * s },
  ];
  for (let i = 0; i < coils.length; i++) {
    const c = coils[i];
    const sway = Math.sin(t * 1.4 + i * 2) * 8 * s;
    ctx.strokeStyle = hexToRgba(P.INK_BLACK, 0.38);
    ctx.lineWidth = c.w * 2.2;
    ctx.beginPath();
    ctx.moveTo(c.x0, c.y0);
    ctx.quadraticCurveTo(c.cx + sway, c.cy, c.x1, c.y1);
    ctx.stroke();

    ctx.strokeStyle = P.INK_BLACK;
    ctx.lineWidth = c.w;
    ctx.beginPath();
    ctx.moveTo(c.x0, c.y0);
    ctx.quadraticCurveTo(c.cx + sway, c.cy, c.x1, c.y1);
    ctx.stroke();
  }

  if (isWarm || isSweep || state === 'breach_white') {
    const rng = mulberry32(hashSeed(seed, 'shop_dust'));
    const moteCol = isWarm ? P.HEAT_WHITE_HOT : P.SLIT_WHITE;
    for (let i = 0; i < 24; i++) {
      const mx = (0.2 + rng() * 0.6) * w + Math.sin(t * 0.9 + i) * 18 * s;
      const my = (0.3 + rng() * 0.5) * h - ((t * 14 + rng() * 60) % 80) * s;
      ctx.fillStyle = hexToRgba(moteCol, 0.28 + rng() * 0.34);
      ctx.beginPath();
      ctx.arc(mx, my, (1.4 + rng() * 2.2) * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const cx = w * 0.5;
  const cy = h * 0.5;
  const vg = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.28, cx, cy, Math.hypot(cx, cy));
  vg.addColorStop(0, hexToRgba(P.INK_BLACK, 0));
  vg.addColorStop(1, hexToRgba(P.INK_BLACK, 0.62));
  ctx.fillStyle = vg;
  ctx.fillRect(-350 * s, -350 * s, w + 700 * s, h + 700 * s);
  ctx.restore();
}

function drawExteriorLayer(ctx, layerName, w, h, s, o) {
  const { state, t, seed } = o;
  const isWarm = state === 'tungsten_warm';
  const isSweep = state === 'floodlight_sweep';
  const isBreach = state === 'breach_white' || state === 'steam_whiteout';
  const isDead = state === 'blackout_slit' || state === 'silhouette_dark';

  ensureFontsLoaded();

  if (layerName === 'sky') {
    const grad = ctx.createLinearGradient(0, -320 * s, 0, h);
    grad.addColorStop(0, P.RAIN_BG);
    grad.addColorStop(0.65, isDead ? P.RAIN_BG : P.RAIN_MID);
    grad.addColorStop(1, P.INK_BLACK);
    ctx.fillStyle = grad;
    ctx.fillRect(-350 * s, -350 * s, w + 700 * s, h + 700 * s);
    return;
  }

  if (layerName === 'far') {
    ctx.fillStyle = P.RAIN_MID;
    ctx.fillRect(-260 * s, 180 * s, 390 * s, 1020 * s);
    ctx.fillRect(w - 130 * s, 150 * s, 390 * s, 1050 * s);
    ctx.strokeStyle = P.INK_BLACK;
    ctx.lineWidth = 3 * s;
    ctx.strokeRect(-260 * s, 180 * s, 390 * s, 1020 * s);
    ctx.strokeRect(w - 130 * s, 150 * s, 390 * s, 1050 * s);
    // Sparse lit windows in neighbouring tenements + steam from a distant vent
    const rng = mulberry32(hashSeed(seed, 'ext_windows'));
    for (let side = 0; side < 2; side++) {
      const bx = side ? w - 130 * s : -260 * s;
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 3; c++) {
          if (rng() < 0.55 || isDead) continue;
          ctx.fillStyle = rng() > 0.5 ? hexToRgba(P.HEAT_AMBER, 0.5) : hexToRgba(P.ROOT_CYAN_DIM, 0.6);
          ctx.fillRect(bx + (34 + c * 96) * s, (250 + r * 140) * s, 38 * s, 30 * s);
        }
      }
    }
    return;
  }

  if (layerName === 'mid') {
    const fx = 135 * s;
    const fy = 415 * s;
    const fw = 810 * s;
    const fh = 760 * s;

    ctx.fillStyle = P.RAIN_MID;
    ctx.fillRect(-350 * s, 1140 * s, w + 700 * s, h - 1140 * s + 350 * s);
    drawExteriorGround(ctx, w, h, s, o);

    ctx.fillStyle = isDead ? P.RAIN_BG : P.SHOP_RUST;
    ctx.fillRect(fx, fy, fw, fh);
    ctx.strokeStyle = P.INK_BLACK;
    ctx.lineWidth = 3 * s;
    ctx.strokeRect(fx, fy, fw, fh);
    drawRustStreaks(ctx, fx, fy, fw, fh, s, seed);

    // Corrugated tin awning
    ctx.fillStyle = P.SHOP_STEEL;
    ctx.beginPath();
    ctx.moveTo(fx + 54 * s, fy + 275 * s);
    ctx.lineTo(fx + fw - 54 * s, fy + 275 * s);
    ctx.lineTo(fx + fw - 12 * s, fy + 335 * s);
    ctx.lineTo(fx + 12 * s, fy + 335 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Signboard above awning: "VAL'S RECOVERY & LOGIC"
    const sx = fx + 125 * s;
    const sy = fy + 135 * s;
    const sw = fw - 250 * s;
    const sh = 122 * s;
    ctx.fillStyle = P.SHOP_STEEL;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.fillStyle = hexToRgba(P.RAIN_BG, 0.7);
    ctx.fillRect(sx + 12 * s, sy + 12 * s, sw - 24 * s, sh - 24 * s);
    drawSafeText(ctx, "VAL'S RECOVERY & LOGIC", sx + sw * 0.5, sy + sh * 0.54, {
      s, size: 28, color: isDead ? P.SYSTEM_SILVER : P.SYSTEM_WHITE,
      strokeColor: P.INK_BLACK, strokeWidth: 4.5, align: 'center',
      baseline: 'middle', devanagari: false, bold: true, maxWidth: sw - 36,
    });
    ctx.strokeStyle = P.INK_BLACK;
    ctx.lineWidth = 3 * s;
    ctx.strokeRect(sx, sy, sw, sh);
    if (!isDead) {
      drawGlow(ctx, sx + 48 * s, sy + sh * 0.5, 115 * s, P.HEAT_AMBER, 0.30);
      drawGlow(ctx, sx + sw - 48 * s, sy + sh * 0.5, 125 * s, P.ROOT_CYAN, 0.34);
    }

    // Corrugated iron shutter on exterior street level
    const shX = fx + 135 * s;
    const shY = fy + 338 * s;
    const shW = fw - 270 * s;
    const shH = 422 * s;
    ctx.fillStyle = P.INK_BLACK;
    ctx.fillRect(shX, shY, shW, shH);

    if (!isBreach) {
      const gap = isWarm ? 20 * s : 14 * s;
      ctx.fillStyle = isDead ? P.RAIN_MID : P.SHOP_STEEL;
      ctx.fillRect(shX, shY, shW, shH - gap);
      for (let ry = shY + 18 * s; ry < shY + shH - gap; ry += 18 * s) {
        ctx.fillStyle = hexToRgba(P.INK_BLACK, 0.45);
        ctx.fillRect(shX, ry, shW, 6 * s);
      }
      drawRustStreaks(ctx, shX, shY, shW, shH - gap, s, hashSeed(seed, 'shutter_rust'));
      ctx.fillStyle = hexToRgba(isWarm ? P.HEAT_AMBER : P.SLIT_WHITE, isDead ? 0.42 : 0.88);
      ctx.fillRect(shX, shY + shH - gap, shW, gap);
      drawGlow(ctx, shX + shW * 0.5, shY + shH, 165 * s, isWarm ? P.HEAT_AMBER : P.SLIT_WHITE, 0.45);
    } else {
      ctx.fillStyle = P.SLIT_WHITE;
      ctx.fillRect(shX, shY, shW, shH);
      drawGlow(ctx, shX + shW * 0.5, shY + shH * 0.5, 220 * s, P.PURE_WHITE, 0.55);
    }

    // Exterior floodlight sweep across storefront & wet street
    if (isSweep) {
      const sweepX = w * 0.5 + Math.sin(t * 1.6) * 220 * s;
      const sg = ctx.createRadialGradient(sweepX, shY + 260 * s, 20 * s, sweepX, shY + 260 * s, 320 * s);
      sg.addColorStop(0, hexToRgba(P.PURE_WHITE, 0.62));
      sg.addColorStop(0.5, hexToRgba(P.SYSTEM_WHITE, 0.24));
      sg.addColorStop(1, hexToRgba(P.SYSTEM_WHITE, 0));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sweepX, shY + 260 * s, 320 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Mirrored sign / slit glow on the wet street
    drawSignGlowPuddle(ctx, w, s, o, seed);

    // Sidewalk edge in front of the storefront
    drawCurbEdge(ctx, w, h, s, o);
    return;
  }

  if (layerName === 'near') {
    ctx.fillStyle = P.INK_BLACK;
    ctx.fillRect(-160 * s, 1295 * s, 260 * s, 420 * s);
    ctx.fillRect(w - 100 * s, 1295 * s, 260 * s, 420 * s);
    drawExteriorProps(ctx, w, h, s, o);
    return;
  }

  if (layerName === 'fg') {
    ctx.strokeStyle = P.INK_BLACK;
    ctx.lineWidth = 7 * s;
    ctx.beginPath();
    ctx.moveTo(-240 * s, 150 * s);
    ctx.quadraticCurveTo(w * 0.5, 295 * s, w + 240 * s, 170 * s);
    ctx.stroke();

    const rng = mulberry32(hashSeed(seed, 'shop_ext_rain'));
    ctx.strokeStyle = hexToRgba(P.RAIN_FROZEN, 0.45);
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    for (let i = 0; i < 95; i++) {
      const px = ((rng() * (w + 300 * s) + t * 180 * s) % (w + 300 * s)) - 150 * s;
      const py = ((rng() * (h + 200 * s) + t * 1100 * s) % (h + 200 * s)) - 100 * s;
      ctx.moveTo(px, py);
      ctx.lineTo(px - 10 * s, py - 58 * s);
    }
    ctx.stroke();
  }
}

function withCleanCtx(ctx, fn) {
  const f = ctx.fillStyle, st = ctx.strokeStyle, a = ctx.globalAlpha, c = ctx.globalCompositeOperation, fl = ctx.filter, lw = ctx.lineWidth;
  ctx.save();
  try { return fn(); } finally {
    ctx.restore();
    ctx.fillStyle = f; ctx.strokeStyle = st; ctx.globalAlpha = a; ctx.globalCompositeOperation = c; ctx.filter = fl; ctx.lineWidth = lw;
  }
}

export function drawLayer(ctx, layerName, opts = {}) {
  const o = resolveShopOpts(opts);
  const w = o.width;
  const h = o.height;
  if (w <= 0 || h <= 0) return;

  const factor = PARALLAX[layerName] ?? 1.0;
  const s = w / 1080;

  withCleanCtx(ctx, () => {
    applyParallaxTransform(ctx, o.cam, factor, w, h);

    if (o.view === 'exterior') {
      drawExteriorLayer(ctx, layerName, w, h, s, o);
    } else {
      switch (layerName) {
        case 'sky': drawInteriorSky(ctx, w, h, s, o); break;
        case 'far': drawInteriorFar(ctx, w, h, s, o); break;
        case 'mid': drawInteriorMid(ctx, w, h, s, o); break;
        case 'near': drawInteriorNear(ctx, w, h, s, o); break;
        case 'fg': drawInteriorFg(ctx, w, h, s, o); break;
        default: break;
      }
    }
  });
}

export function draw(ctx, opts = {}) {
  const o = resolveShopOpts(opts);
  const w = o.width;
  const h = o.height;
  if (w <= 0 || h <= 0) return;

  withCleanCtx(ctx, () => {
    ctx.translate(o.x, o.y);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();

    for (let i = 0; i < LAYERS.length; i++) {
      drawLayer(ctx, LAYERS[i], opts);
    }
  });
}
