/**
 * RAIN_ALLEY — The Cut Street Parallax Environment for ROOT ACCESS – Arc 1 (WP4, P0).
 *
 * 5-plane parallax stack: sky (0.1x), far (0.4x), mid (1.0x), near (1.3x), fg (1.6x).
 * States: neon_rain, blackout_dead, thermal_blue, broadcast_cyan.
 * Poses: cam_center, cam_pan_left, cam_pan_right, cam_crane_down (parallax test).
 * Exports META, LAYERS, drawLayer, draw, getAnchors.
 * Conforms strictly to CONTRACT.md, LOOK.md, and palette.mjs.
 *
 * Detail pass: dense stacked slum facades, corrugated roofs, laundry/cables,
 * dripping pipes, AC boxes, extra diegetic neon, cracked wet pavement with
 * drains, organic puddles carrying blurred mirrored neon reflections, fog
 * bands between depth planes, vent steam and foreground crates/barrels.
 */

import { createCanvas } from '../../../../skill/film-studio/engine/lib/canvas.mjs';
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
  clamp01,
  lerp,
} from '../core.mjs';
import {
  projectPoint,
  getVanishingPoint,
  drawWallTexturedQuad,
} from '../../scene.mjs';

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
  id: 'rain_alley',
  name: 'Rain Alley — The Cut Street',
  category: 'envs',
  priority: 'P0',
  anchor: [0, 0],
  baseSize: [1080, 1920],
  views: ['establish', 'perspective'],
  states: ['neon_rain', 'blackout_dead', 'thermal_blue', 'broadcast_cyan'],
  poses: ['cam_center', 'cam_pan_left', 'cam_pan_right', 'cam_crane_down'],
  expressions: ['neutral'],
  defaultView: 'establish',
  defaultState: 'neon_rain',
  defaultPose: 'cam_center',
  defaultExpression: 'neutral',
  episodes: ['EP01', 'EP02', 'EP03', 'EP04', 'EP08', 'EP10'],
};

const ALL_STATES = [...META.states];

const CAM_PRESETS = {
  cam_center: { x: 0, y: 0, zoom: 1, shakeX: 0, shakeY: 0, dutchDeg: 0 },
  cam_pan_left: { x: -165, y: 0, zoom: 1.04, shakeX: 0, shakeY: 0, dutchDeg: 0 },
  cam_pan_right: { x: 165, y: 0, zoom: 1.04, shakeX: 0, shakeY: 0, dutchDeg: 0 },
  cam_crane_down: { x: 0, y: 155, zoom: 1.08, shakeX: 0, shakeY: 0, dutchDeg: 0 },
};

function resolveCam(rawOpts, o) {
  if (rawOpts && rawOpts.cam) return o.cam;
  return CAM_PRESETS[o.pose] || CAM_PRESETS.cam_center;
}

export function getAnchors(width = 1080, height = 1920) {
  const sx = width / 1080;
  const sy = height / 1920;
  return {
    valSpot: { x: 265 * sx, y: 1215 * sy },
    idenSpot: { x: 690 * sx, y: 1230 * sy },
    kaelSpot: { x: 845 * sx, y: 1185 * sy },
    shutterCenter: { x: 215 * sx, y: 1030 * sy },
    signCenter: { x: 255 * sx, y: 830 * sy },
    grateTop: { x: 640 * sx, y: 1165 * sy },
    horizonY: 960 * sy,
    puddleTopY: 1065 * sy,
    puddleBotY: 1290 * sy,
    dryCircleRadius: 155 * sx,
  };
}

/* ------------------------------------------------------------------ */
/* Local detail helpers (stateless; all motion from t + seed)          */
/* ------------------------------------------------------------------ */

function drawRainPass(ctx, w, h, s, t, seed, count, alpha, speed, wind, widthPx, col) {
  const rng = mulberry32(seed);
  const sinW = Math.sin(wind);
  const cosW = Math.cos(wind);
  const padX = 280 * s;
  const spanX = w + padX * 2;
  const spanY = h + 320 * s;
  const topY = -160 * s;

  ctx.save();
  ctx.strokeStyle = hexToRgba(col, alpha);
  ctx.lineWidth = Math.max(0.8, widthPx * s);
  ctx.lineCap = 'round';
  ctx.beginPath();

  for (let i = 0; i < count; i++) {
    const bx = rng() * spanX;
    const by = rng() * spanY;
    const sp = speed * (0.85 + rng() * 0.35) * s;
    const len = (34 + rng() * 34) * (widthPx * 0.55) * s;

    const px = -padX + ((bx + sinW * sp * t) % spanX + spanX) % spanX;
    const py = topY + ((by + cosW * sp * t) % spanY + spanY) % spanY;

    ctx.moveTo(px, py);
    ctx.lineTo(px - sinW * len, py - cosW * len);
  }
  ctx.stroke();
  ctx.restore();
}

function drawCorrugatedRoof(ctx, x, y, w, h, s, baseCol, edgeCol) {
  ctx.fillStyle = baseCol;
  ctx.beginPath();
  ctx.moveTo(x, y + h * 0.42);
  ctx.lineTo(x + w * 0.06, y);
  ctx.lineTo(x + w * 0.94, y);
  ctx.lineTo(x + w, y + h * 0.42);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = edgeCol;
  ctx.lineWidth = 2 * s;
  ctx.stroke();

  ctx.strokeStyle = hexToRgba(edgeCol, 0.72);
  ctx.lineWidth = 1.4 * s;
  for (let i = 1; i < 9; i++) {
    const rx = x + (w * i) / 9;
    ctx.beginPath();
    ctx.moveTo(rx, y + 2 * s);
    ctx.lineTo(rx - 3 * s, y + h);
    ctx.stroke();
  }
  ctx.strokeStyle = hexToRgba(P.RAIN_LIGHT, 0.5);
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.06, y + 1 * s);
  ctx.lineTo(x + w * 0.94, y + 1 * s);
  ctx.stroke();
}

function drawLaundryLine(ctx, x0, y0, x1, y1, s, seed, t, colors, count = 8) {
  const sag = Math.max(y0, y1) + 66 * s;
  ctx.strokeStyle = hexToRgba(P.INK_BLACK, 0.85);
  ctx.lineWidth = 1.8 * s;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) * 0.5, sag, x1, y1);
  ctx.stroke();

  const rng = mulberry32(hashSeed(seed, 'laundry'));
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    const lx = x0 + (x1 - x0) * u;
    const ly = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 66 * s;
    const cw = (28 + rng() * 26) * s;
    const ch = (36 + rng() * 32) * s;
    const sway = Math.sin(t * 0.85 + i * 1.3) * 4 * s;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(lx - cw * 0.5 + sway, ly);
    ctx.lineTo(lx + cw * 0.5 + sway, ly);
    ctx.lineTo(lx + cw * 0.42 + sway, ly + ch);
    ctx.lineTo(lx - cw * 0.42 + sway, ly + ch);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = hexToRgba(P.INK_BLACK, 0.6);
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();
  }
}

function drawACBox(ctx, x, y, s, lit, isDead) {
  const w = 54 * s;
  const h = 42 * s;
  ctx.fillStyle = P.SHOP_STEEL;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 2 * s;
  ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = hexToRgba(P.INK_BLACK, 0.8);
  ctx.lineWidth = 1.5 * s;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 6 * s, y + i * 7 * s);
    ctx.lineTo(x + w - 6 * s, y + i * 7 * s);
    ctx.stroke();
  }
  if (lit && !isDead) {
    ctx.fillStyle = hexToRgba(P.HEAT_AMBER, 0.45);
    ctx.fillRect(x + w - 11 * s, y + h - 9 * s, 6 * s, 5 * s);
  }
  ctx.strokeStyle = hexToRgba(P.RAIN_STREAK, 0.3);
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, y + h);
  ctx.lineTo(x + w * 0.5 + 2 * s, y + h + 16 * s);
  ctx.stroke();
}

function drawPipeWithDrips(ctx, x, y0, y1, s, t, seed, col) {
  ctx.fillStyle = col;
  ctx.fillRect(x, y0, 16 * s, y1 - y0);
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 2 * s;
  ctx.strokeRect(x, y0, 16 * s, y1 - y0);
  ctx.fillStyle = P.SHOP_STEEL_LIGHT;
  for (let y = y0 + 80 * s; y < y1; y += 180 * s) {
    ctx.fillRect(x - 5 * s, y, 26 * s, 7 * s);
  }
  const rng = mulberry32(hashSeed(seed, 'pipe_drips'));
  for (let i = 0; i < 5; i++) {
    const phase = (t * 0.9 + rng()) % 1;
    const dy = y0 + (y1 - y0) * (0.2 + rng() * 0.7) + phase * 46 * s;
    ctx.fillStyle = hexToRgba(P.RAIN_FROZEN, 0.38 * (1 - phase));
    ctx.beginPath();
    ctx.ellipse(x + 8 * s, dy, 2 * s, 5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSmallNeon(ctx, x, y, w, lines, s, col, opts = {}) {
  const {
    isDead = false,
    isThermal = false,
    lineH = 30,
    glow = 0.34,
    dev = false,
  } = opts;
  const h = lines.length * lineH * s + 14 * s;
  const lit = !isDead && !isThermal;
  ctx.fillStyle = P.INK_BLACK;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = lit ? col : P.SHOP_STEEL;
  ctx.lineWidth = 2 * s;
  ctx.strokeRect(x, y, w, h);
  if (lit) drawGlow(ctx, x + w * 0.5, y + h * 0.5, w * 1.15, col, glow);
  for (let i = 0; i < lines.length; i++) {
    drawSafeText(ctx, lines[i], x + w * 0.5, y + (19 + i * lineH) * s, {
      s,
      size: lines[i].length > 7 ? 17 : 21,
      color: lit ? (i === 0 ? P.SYSTEM_WHITE : col) : P.SHOP_STEEL_LIGHT,
      strokeColor: P.INK_BLACK,
      strokeWidth: 3,
      align: 'center',
      devanagari: dev,
    });
  }
  return h;
}

function drawFogBand(ctx, w, y, bandH, s, col, alpha, t, phase = 0) {
  const g = ctx.createLinearGradient(0, y - bandH * 0.5, 0, y + bandH * 0.5);
  g.addColorStop(0, hexToRgba(col, 0));
  g.addColorStop(0.5, hexToRgba(col, alpha));
  g.addColorStop(1, hexToRgba(col, 0));
  ctx.save();
  ctx.translate(Math.sin(t * 0.22 + phase) * 40 * s, 0);
  ctx.fillStyle = g;
  ctx.fillRect(-420 * s, y - bandH * 0.5, w + 840 * s, bandH);
  ctx.restore();
}

function drawShackStack(ctx, x, y, w, s, o, seed, floors = 3) {
  const { state, t } = o;
  const isDead = state === 'blackout_dead';
  const isThermal = state === 'thermal_blue';
  const rng = mulberry32(hashSeed(seed, 'shacks'));
  let fy = y;
  for (let i = 0; i < floors; i++) {
    const fh = (126 + rng() * 42) * s;
    const col = isThermal ? P.THERMAL_BLUE : i % 2 ? P.SHOP_RUST : P.RAIN_MID;
    ctx.fillStyle = col;
    ctx.fillRect(x, fy, w, fh);
    ctx.strokeStyle = P.INK_BLACK;
    ctx.lineWidth = 2.4 * s;
    ctx.strokeRect(x, fy, w, fh);
    drawCorrugatedRoof(ctx, x - 10 * s, fy - 26 * s, w + 20 * s, 26 * s, s,
      isThermal ? P.THERMAL_MID : P.SHOP_STEEL, P.INK_BLACK);
    const wx = x + (16 + rng() * 20) * s;
    const wy = fy + 34 * s;
    const ww = (46 + rng() * 24) * s;
    const wh = 48 * s;
    const lit = !isDead && !isThermal && rng() > 0.5;
    ctx.fillStyle = lit ? (rng() > 0.5 ? P.HEAT_AMBER : P.ROOT_CYAN_DIM) : P.INK_BLACK;
    ctx.fillRect(wx, wy, ww, wh);
    ctx.strokeStyle = P.INK_BLACK;
    ctx.lineWidth = 2 * s;
    ctx.strokeRect(wx, wy, ww, wh);
    if (i < floors - 1) drawACBox(ctx, x + w - 58 * s, fy + 26 * s, s, lit, isDead);
    fy += fh + 6 * s;
  }
  drawPipeWithDrips(ctx, x + w - 10 * s, y, fy, s, t,
    hashSeed(seed, 'shack_pipe'), isThermal ? P.THERMAL_MID : P.SHOP_STEEL);
}

function drawSteamVent(ctx, x, y, s, t, seed, tint, scale = 1) {
  const rng = mulberry32(hashSeed(seed, 'steam_vent'));
  for (let i = 0; i < 7; i++) {
    const cycle = (t * 0.32 + rng()) % 1;
    const sy = y - cycle * 140 * s * scale;
    const sx = x + Math.sin(cycle * 6 + i) * 22 * s + (rng() - 0.5) * 10 * s;
    const r = (16 + cycle * 44) * s * scale;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, hexToRgba(tint, Math.sin(cycle * Math.PI) * 0.20));
    g.addColorStop(1, hexToRgba(tint, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCrate(ctx, x, y, w, h, s, dark = false) {
  ctx.fillStyle = dark ? P.INK_BLACK : P.SHOP_RUST;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 3 * s;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x + 4 * s, y + 4 * s);
  ctx.lineTo(x + w - 4 * s, y + h - 4 * s);
  ctx.moveTo(x + w - 4 * s, y + 4 * s);
  ctx.lineTo(x + 4 * s, y + h - 4 * s);
  ctx.stroke();
  ctx.strokeStyle = hexToRgba(P.SHOP_STEEL_LIGHT, 0.42);
  ctx.lineWidth = 1.5 * s;
  ctx.strokeRect(x + 8 * s, y + 8 * s, w - 16 * s, h - 16 * s);
}

function drawBarrel(ctx, x, y, w, h, s, dark = false) {
  ctx.fillStyle = dark ? P.INK_BLACK : P.SHOP_STEEL;
  ctx.beginPath();
  ctx.moveTo(x, y + 8 * s);
  ctx.quadraticCurveTo(x - 6 * s, y + h * 0.5, x, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.quadraticCurveTo(x + w + 6 * s, y + h * 0.5, x + w, y + 8 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 2.6 * s;
  ctx.stroke();
  ctx.fillStyle = dark ? P.INK_BLACK : P.SHOP_STEEL_LIGHT;
  ctx.beginPath();
  ctx.ellipse(x + w * 0.5, y + 8 * s, w * 0.5, 10 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = hexToRgba(P.INK_BLACK, 0.8);
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(x + 2 * s, y + h * 0.32);
  ctx.lineTo(x + w - 2 * s, y + h * 0.32);
  ctx.moveTo(x, y + h * 0.72);
  ctx.lineTo(x + w, y + h * 0.72);
  ctx.stroke();
  if (!dark) {
    ctx.strokeStyle = hexToRgba(P.HEAT_AMBER, 0.28);
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.moveTo(x + 10 * s, y + 14 * s);
    ctx.lineTo(x + 10 * s, y + h - 10 * s);
    ctx.stroke();
  }
}

function drawWetPavement(ctx, w, h, s, o) {
  const { state, seed } = o;
  const isDead = state === 'blackout_dead';
  const isThermal = state === 'thermal_blue';
  const vpY = 900 * s;
  const jointCol = isThermal ? P.THERMAL_MID : P.RAIN_LIGHT;
  const glintCol = isThermal ? P.THERMAL_MID : isDead ? P.RAIN_LIGHT : P.RAIN_STREAK;

  // Perspective paving joints fanning from the alley vanishing point
  ctx.save();
  ctx.strokeStyle = hexToRgba(jointCol, 0.22);
  ctx.lineWidth = 1.6 * s;
  for (let i = -6; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + i * 22 * s, vpY);
    ctx.lineTo(w * 0.5 + i * 250 * s, h + 200 * s);
    ctx.stroke();
  }
  let y = vpY + 40 * s;
  let step = 18 * s;
  while (y < h + 100 * s) {
    ctx.beginPath();
    ctx.moveTo(-200 * s, y);
    ctx.lineTo(w + 200 * s, y);
    ctx.stroke();
    y += step;
    step = Math.min(step * 1.16, 120 * s);
  }
  ctx.restore();

  // Seeded jagged cracks with a faint wet glint along one edge
  const rng = mulberry32(hashSeed(seed, 'alley_cracks'));
  for (let k = 0; k < 16; k++) {
    let cx = rng() * w;
    let cy = (1070 + rng() * 740) * s;
    ctx.strokeStyle = hexToRgba(P.INK_BLACK, 0.72);
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    const segs = 3 + Math.floor(rng() * 4);
    for (let j = 0; j < segs; j++) {
      cx += (rng() - 0.5) * 90 * s;
      cy += (20 + rng() * 50) * s;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(glintCol, 0.14);
    ctx.lineWidth = 1 * s;
    ctx.stroke();
  }

  // Small storm drains set into the pavement
  for (const [dx, dy] of [[120, 1400], [905, 1330], [780, 1620], [260, 1730]]) {
    const gx = dx * s;
    const gy = dy * s;
    const gw = 64 * s;
    const gh = 24 * s;
    ctx.fillStyle = P.INK_BLACK;
    ctx.fillRect(gx, gy, gw, gh);
    ctx.strokeStyle = hexToRgba(P.SHOP_STEEL_LIGHT, 0.5);
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    for (let b = 0; b < 5; b++) {
      ctx.moveTo(gx + 8 * s + b * 12 * s, gy + 2 * s);
      ctx.lineTo(gx + 8 * s + b * 12 * s, gy + gh - 2 * s);
    }
    ctx.stroke();
  }

  // Thin vertical wet-sheen streaks (specular rain beads on concrete)
  for (let i = 0; i < 30; i++) {
    const gx = rng() * w;
    const gy = (1070 + rng() * 760) * s;
    const gl = (30 + rng() * 90) * s;
    ctx.fillStyle = hexToRgba(glintCol, 0.06 + rng() * 0.12);
    ctx.fillRect(gx, gy, 1.6 * s, gl);
  }
}

function organicPuddlePath(ctx, cx, cy, rx, ry, s, seed) {
  const rng = mulberry32(hashSeed(seed, 'puddle_shape'));
  const pts = [];
  const n = 15;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 0.62 + rng() * 0.56;
    pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
  }
  ctx.beginPath();
  ctx.moveTo((pts[0][0] + pts[n - 1][0]) * 0.5, (pts[0][1] + pts[n - 1][1]) * 0.5);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const nx = pts[(i + 1) % n];
    ctx.quadraticCurveTo(p[0], p[1], (p[0] + nx[0]) * 0.5, (p[1] + nx[1]) * 0.5);
  }
  ctx.closePath();
}

function resolveAlleyVariant(o = {}) {
  const raw = o.alley || o.data?.alley || o.data || {};
  const angle = raw.angle || 'normal'; // 'normal' | 'reverse' | 'low' | 'puddle_low' | 'side_left' | 'side_right' | 'wall_cu'
  const signs = raw.signs || 'default'; // 'default' | 'mods_magenta' | 'chai_amber' | 'kat4_cyan' | 'sparse' | 'dense_neon'
  const neonPalette = raw.neonPalette || 'default'; // 'default' | 'cyan_amber' | 'magenta_cyan' | 'amber_red' | 'red_cyan' | 'cold_white'
  const clutter = raw.clutter || 'default'; // 'default' | 'crates_left' | 'barrels_right' | 'pipes_heavy' | 'clean' | 'cables_dense'
  const streetDepth = raw.streetDepth || 'normal'; // 'normal' | 'narrow' | 'wide' | 'deep'

  const palettes = {
    default: { primary: P.ROOT_CYAN, secondary: P.NEON_MAGENTA, accent: P.HEAT_AMBER },
    cyan_amber: { primary: P.ROOT_CYAN, secondary: P.HEAT_AMBER, accent: P.ROOT_CYAN_PALE },
    magenta_cyan: { primary: P.NEON_MAGENTA, secondary: P.ROOT_CYAN, accent: P.SYSTEM_WHITE },
    amber_red: { primary: P.HEAT_AMBER, secondary: P.HEAT_ORANGE, accent: P.WARDEN_RED },
    red_cyan: { primary: P.WARDEN_RED, secondary: P.ROOT_CYAN, accent: P.HEAT_ORANGE },
    cold_white: { primary: P.SLIT_WHITE, secondary: P.ROOT_CYAN_PALE, accent: P.RAIN_LIGHT },
  };
  const pal = palettes[neonPalette] || palettes.default;
  return { angle, signs, neonPalette, clutter, streetDepth, pal };
}

function puddleSources(state, s, variant) {
  const pal = variant?.pal || { primary: P.ROOT_CYAN, secondary: P.NEON_MAGENTA, accent: P.HEAT_AMBER };
  const rev = variant?.angle === 'reverse';
  const x1 = rev ? 720 * s : 120 * s;
  const x2 = rev ? 460 * s : 410 * s;
  const x3 = rev ? 150 * s : 650 * s;
  switch (state) {
    case 'blackout_dead':
      return [{ x: 175 * s, w: 205 * s, col: P.SLIT_WHITE, a: 0.26 }];
    case 'thermal_blue':
      return [{ x: 555 * s, w: 170 * s, col: P.HEAT_ORANGE, a: 0.48 }];
    case 'broadcast_cyan':
      return [
        { x: 130 * s, w: 245 * s, col: P.ROOT_CYAN, a: 0.50 },
        { x: 555 * s, w: 300 * s, col: P.ROOT_CYAN_PALE, a: 0.48 },
      ];
    default:
      return [
        { x: x1, w: 205 * s, col: pal.accent, a: 0.52 },
        { x: x2, w: 155 * s, col: pal.secondary, a: 0.44 },
        { x: x3, w: 215 * s, col: pal.primary, a: 0.54 },
      ];
  }
}

function drawPuddle(ctx, cx, cy, rx, ry, s, o, seed, sources, intensity = 1) {
  const { state, t } = o;
  const isThermal = state === 'thermal_blue';
  const isDead = state === 'blackout_dead';

  organicPuddlePath(ctx, cx, cy, rx, ry, s, seed);
  const base = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
  base.addColorStop(0, hexToRgba(isThermal ? P.THERMAL_BLUE : P.RAIN_MID, 0.92));
  base.addColorStop(1, hexToRgba(isThermal ? P.THERMAL_MID : P.RAIN_BG, 0.96));
  ctx.fillStyle = base;
  ctx.fill();

  ctx.save();
  organicPuddlePath(ctx, cx, cy, rx, ry, s, seed);
  ctx.clip();

  // Mirrored neon: flip the emissive sources vertically into the water, blur
  // them, then break them into rippled horizontal bands (real water smear).
  const top = cy - ry;
  const bottom = cy + ry;
  const bands = 26;
  const bh = (bottom - top) / bands;
  ctx.save();
  ctx.filter = `blur(${(4.2 * s).toFixed(2)}px)`;
  for (let b = 0; b < bands; b++) {
    const y = top + b * bh;
    const ripple = Math.sin(y * 0.035 + t * 3.2) * 14 * s + Math.sin(y * 0.09 - t * 2.1) * 5 * s;
    const fade = (1 - (b / bands) * 0.55) * intensity;
    for (const src of sources) {
      const wiggle = 0.7 + 0.3 * Math.sin(y * 0.12 + src.x * 0.02 + t * 1.7);
      ctx.globalAlpha = clamp01(src.a * fade * (0.75 + 0.25 * Math.sin(b * 1.7 + src.x * 0.01)));
      ctx.fillStyle = src.col;
      ctx.fillRect(src.x + ripple, y, src.w * wiggle, bh + 2 * s);
      if ((b + Math.floor(src.x)) % 6 === 0) ctx.globalAlpha *= 0.35;
      ctx.fillRect(src.x + ripple + 4 * s, y + bh * 0.35, src.w * wiggle * 0.8, bh * 0.5);
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // True mirror: vertically flipped sign glyphs reflected from above the water
  if (!isDead) {
    ctx.save();
    ctx.filter = `blur(${(3.4 * s).toFixed(2)}px)`;
    ctx.translate(0, 2 * top);
    ctx.scale(1, -1);
    const glyphs = isBroadcastCyan(state)
      ? [{ x: 300, y: top - 96, text: 'WAVE 1', col: P.ROOT_CYAN, size: 30 }]
      : isThermal
        ? [{ x: 640, y: top - 78, text: 'J-4', col: P.HEAT_ORANGE, size: 26 }]
        : [
            { x: 240, y: top - 88, text: "VAL'S RECOVERY & LOGIC", col: P.HEAT_AMBER, size: 17, dev: false },
            { x: 720, y: top - 92, text: 'MODS', col: P.ROOT_CYAN, size: 32 },
          ];
    for (const g of glyphs) {
      drawSafeText(ctx, g.text, g.x * s, g.y, {
        s, size: g.size, color: g.col, strokeColor: P.INK_BLACK, strokeWidth: 0,
        align: 'center', baseline: 'middle', devanagari: !!g.dev,
      });
      drawGlow(ctx, g.x * s, g.y, 130 * s, g.col, 0.22);
    }
    ctx.restore();
  }

  // Fine dark ripple lines fracture the mirrored light into water bands
  const rippleRng = mulberry32(hashSeed(seed, 'puddle_ripple_lines'));
  for (let i = 0; i < 24; i++) {
    const y = top + rippleRng() * (bottom - top);
    ctx.fillStyle = hexToRgba(P.RAIN_BG, 0.1 + rippleRng() * 0.18);
    ctx.fillRect(cx - rx, y, rx * 2, (1.2 + rippleRng() * 2.2) * s);
  }

  // Deterministic expanding splash rings on the water surface
  const rng = mulberry32(hashSeed(seed, 'puddle_ripples'));
  for (let i = 0; i < 8; i++) {
    const px = cx + (rng() - 0.5) * rx * 1.7;
    const py = cy + (rng() - 0.5) * ry * 1.4;
    const ph = (t * (1.3 + rng() * 0.9) + rng()) % 1;
    const rad = (8 + ph * 34) * s;
    ctx.strokeStyle = hexToRgba(isBroadcastCyan(state) ? P.ROOT_CYAN_PALE : P.RAIN_FROZEN, (1 - ph) * 0.42);
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    ctx.ellipse(px, py, rad, rad * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Wet specular rim
  ctx.strokeStyle = hexToRgba(isDead ? P.RAIN_LIGHT : P.RAIN_STREAK, 0.4);
  ctx.lineWidth = 2 * s;
  organicPuddlePath(ctx, cx, cy, rx, ry, s, seed);
  ctx.stroke();
}

function isBroadcastCyan(state) {
  return state === 'broadcast_cyan';
}

/* ------------------------------------------------------------------ */
/* Layer renderers                                                     */
/* ------------------------------------------------------------------ */

function drawSkyLayer(ctx, w, h, s, o) {
  const { state, t, seed } = o;
  const isDead = state === 'blackout_dead';
  const isThermal = state === 'thermal_blue';
  const isBroadcast = state === 'broadcast_cyan';

  const topCol = isThermal ? P.THERMAL_BLUE : P.RAIN_BG;
  const midCol = isThermal
    ? P.THERMAL_MID
    : isBroadcast
      ? mixHex(P.RAIN_MID, P.ROOT_CYAN_DIM, 0.42)
      : isDead
        ? P.RAIN_BG
        : P.RAIN_MID;
  const horCol = isThermal
    ? P.THERMAL_MID
    : isBroadcast
      ? P.ROOT_CYAN_DIM
      : isDead
        ? P.RAIN_MID
        : P.RAIN_LIGHT;

  const skyGrad = ctx.createLinearGradient(0, -320 * s, 0, h * 0.72);
  skyGrad.addColorStop(0, topCol);
  skyGrad.addColorStop(0.58, midCol);
  skyGrad.addColorStop(1, horCol);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-350 * s, -350 * s, w + 700 * s, h + 700 * s);

  // Distant Clean Zone white spires vanishing into upper storm clouds
  const spires = [
    { x: 0.44 * w, w: 74 * s, top: 75 * s },
    { x: 0.54 * w, w: 96 * s, top: 24 * s },
    { x: 0.65 * w, w: 62 * s, top: 118 * s },
  ];
  for (let i = 0; i < spires.length; i++) {
    const sp = spires[i];
    const spGrad = ctx.createLinearGradient(0, sp.top, 0, h * 0.56);
    const towerTint = isDead ? P.RAIN_LIGHT : isThermal ? P.THERMAL_MID : P.SYSTEM_SILVER;
    spGrad.addColorStop(0, hexToRgba(towerTint, isDead ? 0.12 : 0.24));
    spGrad.addColorStop(0.55, hexToRgba(towerTint, isDead ? 0.18 : 0.34));
    spGrad.addColorStop(1, hexToRgba(horCol, 0.04));

    ctx.fillStyle = spGrad;
    ctx.beginPath();
    ctx.moveTo(sp.x, sp.top);
    ctx.lineTo(sp.x + sp.w * 0.5, sp.top - 22 * s);
    ctx.lineTo(sp.x + sp.w, sp.top + 8 * s);
    ctx.lineTo(sp.x + sp.w * 1.15, h * 0.56);
    ctx.lineTo(sp.x - sp.w * 0.15, h * 0.56);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = hexToRgba(isBroadcast ? P.ROOT_CYAN : P.SYSTEM_WHITE, isDead ? 0.1 : 0.25);
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.moveTo(sp.x + sp.w * 0.5, sp.top - 22 * s);
    ctx.lineTo(sp.x, sp.top);
    ctx.lineTo(sp.x - sp.w * 0.1, h * 0.45);
    ctx.stroke();

    if (!isDead) {
      const blink = 0.45 + 0.55 * Math.sin(t * 2.2 + i * 2.1);
      drawGlow(ctx, sp.x + sp.w * 0.5, sp.top - 18 * s, 18 * s, P.ALERT_RED, 0.35 * blink);
    }
  }

  // Soft upper storm cloud bands
  const rng = mulberry32(hashSeed(seed, 'alley_clouds'));
  for (let i = 0; i < 6; i++) {
    const cx = (-0.1 + rng() * 1.2) * w + Math.sin(t * 0.25 + i) * 28 * s;
    const cy = (0.06 + i * 0.065) * h;
    const rx = (280 + rng() * 240) * s;
    const ry = (58 + rng() * 48) * s;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    cg.addColorStop(0, hexToRgba(P.RAIN_BG, 0.55));
    cg.addColorStop(1, hexToRgba(P.RAIN_BG, 0));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawFarLayer(ctx, w, h, s, o) {
  const { state, t, seed } = o;
  const V = o._variant || resolveAlleyVariant(o);
  const rev = V.angle === 'reverse';
  const depthNarrow = V.streetDepth === 'narrow' ? 48 * s : V.streetDepth === 'wide' ? -52 * s : V.streetDepth === 'deep' ? 28 * s : 0;
  const isNeon = state === 'neon_rain';
  const isDead = state === 'blackout_dead';
  const isThermal = state === 'thermal_blue';
  const isBroadcast = state === 'broadcast_cyan';

  ensureFontsLoaded();

  const wallBase = isThermal ? P.THERMAL_BLUE : P.RAIN_MID;
  const wallDark = P.INK_BLACK;
  const horizonY = V.angle === 'low' ? h * 0.58 : V.angle === 'puddle_low' ? h * 0.44 : h * 0.51;

  const leftBlocks = [
    { x: -240 * s + depthNarrow, y: 120 * s, w: 500 * s, h: 980 * s, col: rev ? P.SHOP_STEEL : wallBase },
    { x: 180 * s + depthNarrow, y: 260 * s, w: 230 * s, h: 780 * s, col: rev ? P.RAIN_MID : P.SHOP_RUST },
    { x: 350 * s + depthNarrow, y: 380 * s, w: 120 * s, h: 640 * s, col: wallDark },
  ];
  const rightBlocks = [
    { x: w - 280 * s - depthNarrow, y: 95 * s, w: 540 * s, h: 1020 * s, col: rev ? P.SHOP_RUST : wallBase },
    { x: w - 410 * s - depthNarrow, y: 245 * s, w: 215 * s, h: 800 * s, col: rev ? wallBase : P.SHOP_STEEL },
    { x: w - 485 * s - depthNarrow, y: 370 * s, w: 115 * s, h: 650 * s, col: wallDark },
  ];

  const allBlocks = [...leftBlocks, ...rightBlocks];
  for (let b = 0; b < allBlocks.length; b++) {
    const blk = allBlocks[b];
    ctx.fillStyle = isThermal ? P.THERMAL_BLUE : blk.col;
    ctx.fillRect(blk.x, blk.y, blk.w, blk.h);
    ctx.strokeStyle = P.INK_BLACK;
    ctx.lineWidth = 2.6 * s;
    ctx.strokeRect(blk.x, blk.y, blk.w, blk.h);

    // Stacked corrugated shacks, balconies, AC units & windows
    const rng = mulberry32(hashSeed(seed, 'tenement', b));
    for (let row = 0; row < 5; row++) {
      const wy = blk.y + (60 + row * 120) * s;
      ctx.fillStyle = hexToRgba(P.INK_BLACK, 0.72);
      ctx.fillRect(blk.x - 10 * s, wy + 52 * s, blk.w + 20 * s, 14 * s);

      for (let col = 0; col < 2; col++) {
        if (rng() < 0.35) continue;
        const wx = blk.x + (32 + col * 92) * s;
        const ww = 42 * s;
        const wh = 34 * s;
        const lit = !isDead && !isThermal && rng() > 0.45;
        ctx.fillStyle = lit
          ? isBroadcast ? P.ROOT_CYAN : rng() > 0.5 ? P.HEAT_AMBER : P.ROOT_CYAN_DIM
          : P.INK_BLACK;
        ctx.fillRect(wx, wy, ww, wh);
        ctx.strokeStyle = P.INK_BLACK;
        ctx.lineWidth = 2 * s;
        ctx.strokeRect(wx, wy, ww, wh);
      }
    }
    // Corrugated roof cap + AC boxes on each facade for slum density
    drawCorrugatedRoof(ctx, blk.x - 12 * s, blk.y - 22 * s, blk.w + 24 * s, 24 * s, s,
      isThermal ? P.THERMAL_MID : P.SHOP_STEEL, P.INK_BLACK);
    drawACBox(ctx, blk.x + blk.w - 62 * s, blk.y + 132 * s, s, isNeon, isDead);
  }

  // Extra stacked shacks pressed into the canyon edges
  drawShackStack(ctx, 12 * s, 150 * s, 152 * s, s, o, hashSeed(seed, 'far_left'), 3);
  drawShackStack(ctx, w - 164 * s, 140 * s, 156 * s, s, o, hashSeed(seed, 'far_right'), 3);

  // Vertical industrial steam pipes along tenement inner walls
  const pipeXs = [330 * s, w - 315 * s];
  for (const px of pipeXs) {
    drawPipeWithDrips(ctx, px, 160 * s, 980 * s, s, t, hashSeed(seed, 'far_pipe', px),
      isThermal ? P.THERMAL_MID : P.SHOP_STEEL);
  }

  // Hanging laundry strung between the facades
  const clothColors = [
    hexToRgba(P.SHOP_STEEL_LIGHT, 0.85),
    hexToRgba(P.SER_JACKET, 0.9),
    hexToRgba(P.RAIN_LIGHT, 0.9),
    hexToRgba(P.COURIER_SLEEVE, 0.85),
  ];
  drawLaundryLine(ctx, 250 * s, 430 * s, 805 * s, 388 * s, s,
    hashSeed(seed, 'far_laundry'), t, clothColors, 9);
  drawLaundryLine(ctx, 40 * s, 610 * s, 350 * s, 592 * s, s,
    hashSeed(seed, 'far_laundry2'), t, clothColors, 5);

  // Far-distance Neon Signs & Broadcast Billboards
  if (isBroadcast) {
    const bx = w * 0.54;
    const by = 278 * s;
    const bw = 326 * s;
    const bh = 224 * s;
    drawGlow(ctx, bx + bw * 0.5, by + bh * 0.5, 260 * s, P.ROOT_CYAN, 0.48);
    ctx.fillStyle = P.RAIN_BG;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = P.ROOT_CYAN;
    ctx.lineWidth = 4 * s;
    ctx.strokeRect(bx, by, bw, bh);

    drawSafeText(ctx, 'फ़सल // WAVE 1', bx + bw * 0.5, by + 64 * s, {
      s, size: 28, color: P.ROOT_CYAN, strokeColor: P.INK_BLACK, strokeWidth: 4,
      align: 'center', devanagari: true,
    });
    drawSafeText(ctx, 'OLD PORTS: LIVE', bx + bw * 0.5, by + 114 * s, {
      s, size: 20, color: P.SYSTEM_WHITE, strokeColor: P.INK_BLACK, strokeWidth: 3, align: 'center',
    });
    for (let k = 0; k < 4; k++) {
      const nx = bx + (62 + k * 62) * s;
      const ny = by + 162 * s;
      ctx.strokeStyle = P.ROOT_CYAN_PALE;
      ctx.lineWidth = 2.5 * s;
      ctx.beginPath();
      ctx.arc(nx, ny, 12 * s, 0, Math.PI * 2);
      ctx.stroke();
      if (k < 3) {
        ctx.beginPath();
        ctx.moveTo(nx + 12 * s, ny);
        ctx.lineTo(nx + 50 * s, ny);
        ctx.stroke();
      }
    }
  } else {
    const sx = (rev ? w * 0.18 : w * 0.64);
    const sy = V.signs === 'kat4_cyan' ? 265 * s : 315 * s;
    const sw = 152 * s;
    const sh = 245 * s;
    if (V.signs !== 'sparse') {
      ctx.fillStyle = P.INK_BLACK;
      ctx.fillRect(sx, sy, sw, sh);
      ctx.strokeStyle = isNeon ? V.pal.primary : P.SHOP_STEEL;
      ctx.lineWidth = 3 * s;
      ctx.strokeRect(sx, sy, sw, sh);

      if (isNeon) {
        drawGlow(ctx, sx + sw * 0.5, sy + sh * 0.48, 175 * s, V.pal.primary, 0.42);
        drawGlow(ctx, sx + 22 * s, sy + 185 * s, 110 * s, V.pal.secondary, 0.34);
      }
      const textCol = isNeon ? V.pal.primary : isThermal ? P.THERMAL_MID : P.SHOP_STEEL;
      const topLabel = V.signs === 'mods_magenta' ? 'SECTOR' : V.signs === 'chai_amber' ? 'गली-९' : 'कट-४';
      const midLabel = V.signs === 'mods_magenta' ? 'CYBER' : V.signs === 'chai_amber' ? 'TEA' : 'MODS';
      drawSafeText(ctx, topLabel, sx + sw * 0.5, sy + 74 * s, {
        s, size: 32, color: textCol, strokeColor: P.INK_BLACK, strokeWidth: 4,
        align: 'center', devanagari: topLabel !== 'SECTOR',
      });
      drawSafeText(ctx, midLabel, sx + sw * 0.5, sy + 138 * s, {
        s, size: 24, color: isNeon ? V.pal.secondary : textCol,
        strokeColor: P.INK_BLACK, strokeWidth: 3, align: 'center',
      });
      drawSafeText(ctx, '24H', sx + sw * 0.5, sy + 195 * s, {
        s, size: 22, color: isNeon ? V.pal.accent : textCol,
        strokeColor: P.INK_BLACK, strokeWidth: 3, align: 'center',
      });
    }
  }

  // Extra diegetic neon: small Hinglish/English boards hung off facades
  if (!isThermal && V.signs !== 'sparse') {
    const leftSignX = rev ? w - 160 * s : 18 * s;
    const rightSignX = rev ? 42 * s : w - 196 * s;
    drawSmallNeon(ctx, leftSignX, 470 * s, 112 * s, [V.signs === 'dense_neon' ? 'AUDIT' : 'REPAIR'], s, V.pal.secondary, {
      isDead, isBroadcast, glow: 0.32, lineH: 32,
    });
    drawSmallNeon(ctx, rightSignX, 560 * s, 116 * s, ['CHAI', '24×7'], s, V.pal.accent, {
      isDead, isBroadcast, glow: 0.28,
    });
    if (V.signs === 'dense_neon' || V.signs === 'mods_magenta') {
      drawSmallNeon(ctx, w * 0.42, 415 * s, 128 * s, ['NODE 09'], s, V.pal.primary, {
        isDead, isBroadcast, glow: 0.35, lineH: 30,
      });
    }
  }

  // Distant sodium streetlamp on left tenement wall
  const lampX = 365 * s;
  const lampY = 560 * s;
  ctx.fillStyle = P.SHOP_STEEL;
  ctx.fillRect(lampX - 28 * s, lampY - 8 * s, 32 * s, 8 * s);
  ctx.fillStyle = isNeon ? P.HEAT_WHITE_HOT : P.SINK_DEAD;
  ctx.fillRect(lampX - 4 * s, lampY, 16 * s, 10 * s);
  if (isNeon) drawGlow(ctx, lampX + 4 * s, lampY + 12 * s, 150 * s, P.HEAT_AMBER, 0.52);

  // Depth fog between far tenements and the street
  drawFogBand(ctx, w, horizonY - 40 * s, 230 * s, s,
    isThermal ? P.THERMAL_MID : isBroadcast ? P.ROOT_CYAN_DIM : P.RAIN_LIGHT,
    isDead ? 0.24 : 0.42, t, 0.7);

  // Back-layer diagonal rain (0.4x)
  drawRainPass(ctx, w, h, s, t, hashSeed(seed, 'alley_rain_back'), 95,
    isDead ? 0.16 : 0.24, 580, 0.13, 1.1,
    isThermal ? P.THERMAL_MID : P.RAIN_STREAK);
}

function drawMidLayer(ctx, w, h, s, o) {
  const { state, t, seed } = o;
  const V = o._variant || resolveAlleyVariant(o);
  const rev = V.angle === 'reverse';
  const isNeon = state === 'neon_rain';
  const isDead = state === 'blackout_dead';
  const isThermal = state === 'thermal_blue';
  const isBroadcast = state === 'broadcast_cyan';
  ensureFontsLoaded();

  const horizonY = V.angle === 'low' ? h * 0.58 : V.angle === 'puddle_low' ? h * 0.43 : h * 0.50;
  const floorTop = horizonY;

  // Wet asphalt ground plane (overscanned wide)
  const floorGrad = ctx.createLinearGradient(0, floorTop, 0, h + 300 * s);
  floorGrad.addColorStop(0, isThermal ? P.THERMAL_BLUE : P.RAIN_BG);
  floorGrad.addColorStop(0.28, isThermal ? P.THERMAL_MID : P.RAIN_MID);
  floorGrad.addColorStop(1, P.INK_BLACK);
  ctx.fillStyle = floorGrad;
  ctx.fillRect(-350 * s, floorTop, w + 700 * s, h - floorTop + 350 * s);

  // Cracked wet paving, drains and sheen filling the lower street
  drawWetPavement(ctx, w, h, s, o);

  // Perspective curb lines converging toward alley vanishing point
  ctx.strokeStyle = hexToRgba(isThermal ? P.THERMAL_MID : P.RAIN_LIGHT, 0.55);
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(w * 0.46, floorTop);
  ctx.lineTo(-140 * s, h * 0.86);
  ctx.moveTo(w * 0.62, floorTop);
  ctx.lineTo(w + 140 * s, h * 0.86);
  ctx.stroke();

  // Dense mid-depth shacks on the right canyon wall
  drawShackStack(ctx, 878 * s, 104 * s, 202 * s, s, o, hashSeed(seed, 'mid_shacks'), 3);
  drawShackStack(ctx, 0 * s, 118 * s, 164 * s, s, o, hashSeed(seed, 'mid_shacks_l'), 2);
  drawLaundryLine(ctx, 168 * s, 498 * s, 770 * s, 452 * s, s,
    hashSeed(seed, 'mid_laundry'), t,
    [hexToRgba(P.SER_JACKET, 0.9), hexToRgba(P.RAIN_LIGHT, 0.9),
      hexToRgba(P.COURIER_SLEEVE, 0.85), hexToRgba(P.HEAT_EMBER, 0.8)], 7);

  // Right-side (or left-side in reverse) concrete support pillar
  const pilX = rev ? 195 * s : 775 * s;
  const pilY = 580 * s;
  const pilW = 104 * s;
  const pilH = 635 * s;
  ctx.fillStyle = isThermal ? P.THERMAL_BLUE : P.SHOP_STEEL;
  ctx.fillRect(pilX, pilY, pilW, pilH);
  ctx.fillStyle = hexToRgba(P.INK_BLACK, 0.52);
  ctx.fillRect(pilX + (rev ? 0 : pilW * 0.58), pilY, pilW * 0.42, pilH);
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 3 * s;
  ctx.strokeRect(pilX, pilY, pilW, pilH);
  ctx.strokeStyle = hexToRgba(
    isBroadcast ? P.ROOT_CYAN : isNeon ? V.pal.primary : P.RAIN_LIGHT,
    isDead ? 0.18 : 0.52
  );
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(pilX + (rev ? pilW - 2 * s : 2 * s), pilY);
  ctx.lineTo(pilX + (rev ? pilW - 2 * s : 2 * s), pilY + pilH);
  ctx.stroke();
  drawACBox(ctx, rev ? pilX + pilW + 4 * s : pilX - 52 * s, pilY + 92 * s, s, isNeon, isDead);
  drawPipeWithDrips(ctx, rev ? pilX : pilX + pilW - 16 * s, pilY, pilY + pilH, s, t,
    hashSeed(seed, 'pillar_pipe'), isThermal ? P.THERMAL_MID : P.SHOP_STEEL);

  // Left-side (or right-side in reverse) Val's Shop Exterior Storefront
  const shopX = rev ? 626 * s : 24 * s;
  const shopY = 670 * s;
  const shopW = 430 * s;
  const shopH = 545 * s;

  ctx.fillStyle = isThermal ? P.THERMAL_BLUE : P.SHOP_RUST;
  ctx.fillRect(rev ? shopX : shopX - 180 * s, shopY, shopW + 180 * s, shopH);
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 3 * s;
  ctx.strokeRect(rev ? shopX : shopX - 180 * s, shopY, shopW + 180 * s, shopH);

  const shutX = shopX + 54 * s;
  const shutY = shopY + 235 * s;
  const shutW = 290 * s;
  const shutH = 295 * s;

  ctx.fillStyle = P.INK_BLACK;
  ctx.fillRect(shutX, shutY, shutW, shutH);

  const curtainH = shutH - 22 * s;
  ctx.fillStyle = isThermal ? P.THERMAL_MID : P.SHOP_STEEL;
  ctx.fillRect(shutX + 4 * s, shutY + 4 * s, shutW - 8 * s, curtainH);
  for (let sy = shutY + 14 * s; sy < shutY + curtainH; sy += 16 * s) {
    ctx.fillStyle = hexToRgba(P.INK_BLACK, 0.45);
    ctx.fillRect(shutX + 4 * s, sy, shutW - 8 * s, 5 * s);
    ctx.fillStyle = hexToRgba(P.SHOP_STEEL_LIGHT, 0.22);
    ctx.fillRect(shutX + 4 * s, sy + 5 * s, shutW - 8 * s, 2 * s);
  }
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 3 * s;
  ctx.strokeRect(shutX, shutY, shutW, shutH);

  const slitCol = isNeon ? P.HEAT_AMBER : isDead ? P.SLIT_WHITE : P.ROOT_CYAN;
  if (!isThermal) {
    ctx.fillStyle = hexToRgba(slitCol, isNeon ? 0.85 : 0.45);
    ctx.fillRect(shutX + 4 * s, shutY + curtainH + 2 * s, shutW - 8 * s, 16 * s);
    drawGlow(ctx, shutX + shutW * 0.5, shutY + shutH, 165 * s, slitCol, isNeon ? 0.46 : 0.22);
  }

  // Corrugated tin awning projecting forward
  ctx.fillStyle = isThermal ? P.THERMAL_MID : P.SHOP_STEEL;
  ctx.beginPath();
  ctx.moveTo(shopX + 20 * s, shopY + 192 * s);
  ctx.lineTo(shopX + 382 * s, shopY + 192 * s);
  ctx.lineTo(shopX + 412 * s, shopY + 232 * s);
  ctx.lineTo(shopX + 8 * s, shopY + 232 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 3 * s;
  ctx.stroke();

  // Shop Signboard bolted above awning: "VAL'S RECOVERY & LOGIC"
  const signX = shopX + 38 * s;
  const signY = shopY + 94 * s;
  const signW = 328 * s;
  const signH = 92 * s;
  ctx.fillStyle = isThermal ? P.THERMAL_BLUE : P.SHOP_STEEL;
  ctx.fillRect(signX, signY, signW, signH);
  ctx.fillStyle = hexToRgba(P.RAIN_BG, 0.72);
  ctx.fillRect(signX + 10 * s, signY + 10 * s, signW - 20 * s, signH - 20 * s);

  if (isNeon || isBroadcast) {
    const leftSpill = ctx.createLinearGradient(signX, signY, signX + signW, signY);
    leftSpill.addColorStop(0, hexToRgba(isBroadcast ? P.ROOT_CYAN : P.HEAT_AMBER, 0.34));
    leftSpill.addColorStop(0.55, hexToRgba(P.ROOT_CYAN, 0.14));
    leftSpill.addColorStop(1, hexToRgba(P.ROOT_CYAN, 0.36));
    ctx.fillStyle = leftSpill;
    ctx.fillRect(signX, signY, signW, signH);
  }
  ctx.strokeStyle = isNeon ? P.HEAT_AMBER : P.SHOP_STEEL_LIGHT;
  ctx.lineWidth = 2.4 * s;
  ctx.strokeRect(signX + 8 * s, signY + 8 * s, signW - 16 * s, signH - 16 * s);

  drawSafeText(ctx, "VAL'S RECOVERY & LOGIC", signX + signW * 0.5, signY + signH * 0.54, {
    s, size: 22, color: isDead ? P.SYSTEM_SILVER : P.SYSTEM_WHITE,
    strokeColor: P.INK_BLACK, strokeWidth: 4, align: 'center',
    baseline: 'middle', devanagari: false, bold: true, maxWidth: signW - 28,
  });
  ctx.strokeStyle = P.INK_BLACK;
  ctx.lineWidth = 3 * s;
  ctx.strokeRect(signX, signY, signW, signH);

  if (isNeon) {
    drawGlow(ctx, signX + 34 * s, signY + signH * 0.5, 95 * s, P.HEAT_AMBER, 0.28);
    drawGlow(ctx, signX + signW - 34 * s, signY + signH * 0.5, 105 * s, P.ROOT_CYAN, 0.32);
  }

  // Extra diegetic neon around the shop: MODS 24H, REPAIR, CHAI / चाय
  if (!isThermal && V.signs !== 'sparse') {
    const mx = rev ? 360 * s : 462 * s;
    const rx = rev ? 240 * s : 600 * s;
    const cx = rev ? 410 * s : 470 * s;
    drawSmallNeon(ctx, mx, 556 * s, 118 * s, [V.signs === 'chai_amber' ? 'FIX-IT' : 'MODS', '24H'], s, V.pal.primary, {
      isDead, isBroadcast, glow: 0.34,
    });
    drawSmallNeon(ctx, rx, 702 * s, 112 * s, ['REPAIR'], s, V.pal.secondary, {
      isDead, isBroadcast, glow: 0.3, lineH: 32,
    });
    drawSmallNeon(ctx, cx, 748 * s, 104 * s, [V.signs === 'mods_magenta' ? 'DATA' : 'चाय'], s, V.pal.accent, {
      isDead, isBroadcast, dev: V.signs !== 'mods_magenta', glow: 0.28, lineH: 38,
    });
  }

  // AC box + dripping pipe on the storefront upper corner
  drawACBox(ctx, shopX + 300 * s, shopY + 84 * s, s, isNeon, isDead);
  drawPipeWithDrips(ctx, shopX - 142 * s, shopY, shopY + shopH, s, t,
    hashSeed(seed, 'shop_pipe'), isThermal ? P.THERMAL_MID : P.SHOP_STEEL);

  // Street Storm Grate (J-4) in flooded asphalt
  const gx = 555 * s;
  const gy = 1138 * s;
  const gw = 172 * s;
  const gh = 54 * s;
  ctx.fillStyle = P.INK_BLACK;
  ctx.beginPath();
  ctx.moveTo(gx + 16 * s, gy);
  ctx.lineTo(gx + gw - 10 * s, gy);
  ctx.lineTo(gx + gw + 18 * s, gy + gh);
  ctx.lineTo(gx - 12 * s, gy + gh);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = P.SHOP_STEEL_LIGHT;
  ctx.lineWidth = 2.5 * s;
  ctx.stroke();
  for (let bar = 0; bar < 6; bar++) {
    const bx = gx + 18 * s + bar * 24 * s;
    ctx.strokeStyle = P.SHOP_STEEL;
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(bx, gy + 3 * s);
    ctx.lineTo(bx - 6 * s, gy + gh - 3 * s);
    ctx.stroke();
  }
  if (isThermal) {
    drawGlow(ctx, gx + gw * 0.5, gy + gh * 0.5, 105 * s, P.HEAT_ORANGE, 0.52);
  }
  drawSteamVent(ctx, gx + gw * 0.5, gy, s, t, hashSeed(seed, 'grate_steam'),
    isThermal ? P.FROST_ICE : P.RAIN_STREAK, 0.9);

  // Lower-third main puddle + scattered side puddles, all with mirrored neon
  const sources = puddleSources(state, s, V);
  const mainSeed = hashSeed(seed, 'main_puddle');
  if (V.angle === 'puddle_low') {
    drawPuddle(ctx, 540 * s, 1340 * s, 520 * s, 170 * s, s, o, mainSeed, sources, 1.15);
    drawPuddle(ctx, 220 * s, 1620 * s, 260 * s, 68 * s, s, o, hashSeed(seed, 'side_puddle_l'), sources, 0.9);
    drawPuddle(ctx, 820 * s, 1590 * s, 240 * s, 62 * s, s, o, hashSeed(seed, 'side_puddle_r'), sources, 0.88);
  } else {
    drawPuddle(ctx, 545 * s, 1185 * s, 470 * s, 104 * s, s, o, mainSeed, sources);
    drawPuddle(ctx, 866 * s, 1108 * s, 150 * s, 34 * s, s, o,
      hashSeed(seed, 'side_puddle_r'), sources, 0.72);
    drawPuddle(ctx, 70 * s, 1112 * s, 120 * s, 28 * s, s, o,
      hashSeed(seed, 'side_puddle_l'), sources, 0.7);
    drawPuddle(ctx, 600 * s, 1630 * s, 205 * s, 42 * s, s, o,
      hashSeed(seed, 'low_puddle'), sources, 0.55);
  }

  // Depth fog drifting across the near street before mid rain
  drawFogBand(ctx, w, 1010 * s, 180 * s, s,
    isThermal ? P.THERMAL_MID : isBroadcast ? P.ROOT_CYAN_DIM : P.RAIN_LIGHT,
    isDead ? 0.2 : 0.32, t, 2.1);

  // Mid-layer rain streaks (1.0x)
  drawRainPass(ctx, w, h, s, t, hashSeed(seed, 'alley_rain_mid'), 84,
    isDead ? 0.28 : 0.38, 900, 0.15, 1.9,
    isThermal ? P.THERMAL_MID : P.RAIN_STREAK);
}

function drawNearLayer(ctx, w, h, s, o) {
  const { state, t, seed } = o;
  const V = o._variant || resolveAlleyVariant(o);
  const isThermal = state === 'thermal_blue';
  const isDead = state === 'blackout_dead';

  // Left vertical iron drainpipe & slim curb crate silhouette
  if (V.clutter !== 'clean') {
    ctx.fillStyle = isThermal ? P.THERMAL_BLUE : P.INK_BLACK;
    ctx.fillRect(-220 * s, -120 * s, 232 * s, h + 300 * s);
    drawPipeWithDrips(ctx, 22 * s, 140 * s, h * 0.78, s, t,
      hashSeed(seed, 'near_pipe'), isThermal ? P.THERMAL_MID : P.SHOP_STEEL);
    if (V.clutter === 'pipes_heavy') {
      drawPipeWithDrips(ctx, 86 * s, 80 * s, h * 0.85, s, t,
        hashSeed(seed, 'near_pipe_2'), isThermal ? P.THERMAL_MID : P.SHOP_RUST);
      drawPipeWithDrips(ctx, w - 74 * s, 100 * s, h * 0.82, s, t,
        hashSeed(seed, 'near_pipe_3'), isThermal ? P.THERMAL_MID : P.SHOP_STEEL);
    }
  }

  // Foreground curb stack (oil drum + crate silhouette bottom-left, below puddle zone)
  ctx.fillStyle = P.INK_BLACK;
  ctx.fillRect(-60 * s, 1345 * s, 150 * s, 320 * s);
  ctx.strokeStyle = hexToRgba(isDead ? P.RAIN_LIGHT : P.HEAT_AMBER, isDead ? 0.16 : 0.32);
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(90 * s, 1345 * s);
  ctx.lineTo(90 * s, 1665 * s);
  ctx.stroke();

  // Right-edge slim foreground steel I-beam
  ctx.fillStyle = P.INK_BLACK;
  ctx.fillRect(w - 14 * s, 540 * s, 34 * s, h);
  ctx.strokeStyle = hexToRgba(isDead ? P.RAIN_LIGHT : P.ROOT_CYAN, isDead ? 0.15 : 0.30);
  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  ctx.moveTo(w - 14 * s, 540 * s);
  ctx.lineTo(w - 14 * s, h);
  ctx.stroke();

  // Steam wisps curling from left drainpipe vent
  drawSteamVent(ctx, 58 * s, 960 * s, s, t, hashSeed(seed, 'alley_steam'),
    isThermal ? P.FROST_ICE : P.RAIN_STREAK, 1.0);
  drawSteamVent(ctx, 128 * s, 1130 * s, s, t, hashSeed(seed, 'alley_steam2'),
    P.HEAT_AMBER, 0.7);

  // Knee-height drifting fog between near and foreground planes
  drawFogBand(ctx, w, 1390 * s, 210 * s, s,
    isThermal ? P.THERMAL_MID : P.RAIN_LIGHT, isDead ? 0.22 : 0.36, t, 3.4);
}

function drawFgLayer(ctx, w, h, s, o) {
  const { state, t, seed } = o;
  const V = o._variant || resolveAlleyVariant(o);
  const isDead = state === 'blackout_dead';
  const isThermal = state === 'thermal_blue';

  // Tangled overhead sagging power cables across top sky canyon
  const cables = [
    { y0: 78 * s, y1: 128 * s, sag: 74 * s, w: 6.5 * s },
    { y0: 124 * s, y1: 95 * s, sag: 88 * s, w: 5.0 * s },
    { y0: 175 * s, y1: 215 * s, sag: 64 * s, w: 7.5 * s },
    { y0: 212 * s, y1: 185 * s, sag: 78 * s, w: 4.5 * s },
  ];
  if (V.clutter === 'cables_dense') {
    cables.push(
      { y0: 255 * s, y1: 290 * s, sag: 95 * s, w: 5.5 * s },
      { y0: 310 * s, y1: 265 * s, sag: 82 * s, w: 4.0 * s },
    );
  }

  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < cables.length; i++) {
    const cb = cables[i];
    const sway = Math.sin(t * 1.3 + i * 1.7) * 5 * s;
    const path = (c) => {
      c.beginPath();
      c.moveTo(-260 * s, cb.y0);
      c.quadraticCurveTo(w * 0.5, Math.max(cb.y0, cb.y1) + cb.sag + sway, w + 260 * s, cb.y1);
    };

    ctx.strokeStyle = hexToRgba(P.INK_BLACK, 0.36);
    ctx.lineWidth = cb.w * 2.3;
    path(ctx);
    ctx.stroke();

    ctx.strokeStyle = P.INK_BLACK;
    ctx.lineWidth = cb.w;
    path(ctx);
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(isDead ? P.RAIN_LIGHT : P.RAIN_FROZEN, isDead ? 0.16 : 0.34);
    ctx.lineWidth = Math.max(1, cb.w * 0.25);
    path(ctx);
    ctx.stroke();
  }
  ctx.restore();

  // Foreground depth props: stacked crates & an oil drum at the frame edges (controlled by clutter)
  if (V.clutter !== 'clean') {
    if (V.clutter === 'crates_left' || V.clutter === 'default') {
      drawCrate(ctx, -46 * s, 1495 * s, 168 * s, 168 * s, s, true);
      drawCrate(ctx, 34 * s, 1568 * s, 120 * s, 116 * s, s, true);
    }
    if (V.clutter === 'barrels_right' || V.clutter === 'default') {
      drawBarrel(ctx, w - 168 * s, 1510 * s, 122 * s, 208 * s, s, true);
    }
    if (V.clutter === 'barrels_right') {
      drawBarrel(ctx, w - 275 * s, 1560 * s, 110 * s, 185 * s, s, true);
    }
  }

  // Foreground blurred raindrops (1.6x)
  drawRainPass(ctx, w, h, s, t, hashSeed(seed, 'alley_rain_fg'), 38,
    isDead ? 0.34 : 0.52, 1320, 0.16, 3.2,
    isThermal ? P.THERMAL_MID : P.RAIN_FROZEN);

  // Subtle dark noir edge vignette
  const cx = w * 0.5;
  const cy = h * 0.5;
  const vg = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.34, cx, cy, Math.hypot(cx, cy));
  vg.addColorStop(0, hexToRgba(P.INK_BLACK, 0));
  vg.addColorStop(1, hexToRgba(P.INK_BLACK, 0.52));
  ctx.fillStyle = vg;
  ctx.fillRect(-350 * s, -350 * s, w + 700 * s, h + 700 * s);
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
  const o = resolveOpts(opts, META);
  const w = o.width;
  const h = o.height;
  if (w <= 0 || h <= 0) return;

  const state = ALL_STATES.includes(o.state) ? o.state : META.defaultState;
  const cam = resolveCam(opts, o);
  const factor = PARALLAX[layerName] ?? 1.0;
  const s = w / 1080;
  const variant = resolveAlleyVariant(opts);
  const resolved = { ...o, state, _variant: variant };

  withCleanCtx(ctx, () => {
    applyParallaxTransform(ctx, cam, factor, w, h);

    // Angle framing adjustments per shot variant (same location, distinct camera setups)
    if (variant.angle === 'side_left') {
      ctx.translate(w * 0.24 * factor, 0);
      ctx.scale(1.16, 1.16);
    } else if (variant.angle === 'side_right') {
      ctx.translate(-w * 0.24 * factor, 0);
      ctx.scale(1.16, 1.16);
    } else if (variant.angle === 'wall_cu') {
      ctx.translate(w * 0.32 * factor, -h * 0.08 * factor);
      ctx.scale(1.38, 1.38);
    } else if (variant.angle === 'low') {
      ctx.translate(0, -h * 0.04 * factor);
      ctx.scale(1.06, 1.06);
    } else if (variant.angle === 'puddle_low') {
      ctx.translate(0, h * 0.04 * factor);
      ctx.scale(1.05, 1.05);
    }

    switch (layerName) {
      case 'sky': drawSkyLayer(ctx, w, h, s, resolved); break;
      case 'far': drawFarLayer(ctx, w, h, s, resolved); break;
      case 'mid': drawMidLayer(ctx, w, h, s, resolved); break;
      case 'near': drawNearLayer(ctx, w, h, s, resolved); break;
      case 'fg': drawFgLayer(ctx, w, h, s, resolved); break;
      default: break;
    }
  });
}

/* ------------------------------------------------------------------ */
/* 3D Perspective Corridor View ('perspective')                        */
/* ------------------------------------------------------------------ */

const signTexCache = new Map();

function getSignTexture(key, lines, borderCol, accentCol, w = 380, h = 112, dev = false) {
  const cacheKey = `${key}_${borderCol}_${accentCol}_${w}x${h}`;
  if (signTexCache.has(cacheKey)) return signTexCache.get(cacheKey);

  ensureFontsLoaded();
  const canvas = createCanvas(w, h);
  const c = canvas.getContext('2d');

  // Dark metal backing with subtle inner neon gradient
  c.fillStyle = P.INK_BLACK;
  c.fillRect(0, 0, w, h);

  const bg = c.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, hexToRgba(borderCol, 0.24));
  bg.addColorStop(0.55, hexToRgba(P.RAIN_BG, 0.92));
  bg.addColorStop(1, hexToRgba(accentCol, 0.28));
  c.fillStyle = bg;
  c.fillRect(4, 4, w - 8, h - 8);

  // Outer & inner neon border
  c.strokeStyle = borderCol;
  c.lineWidth = 4;
  c.strokeRect(4, 4, w - 8, h - 8);
  c.strokeStyle = hexToRgba(accentCol, 0.72);
  c.lineWidth = 1.5;
  c.strokeRect(10, 10, w - 20, h - 20);

  // Text lines
  const lineH = h / (lines.length + 0.45);
  for (let i = 0; i < lines.length; i++) {
    const ty = (i + 0.72) * lineH + 4;
    const size = lines.length === 1 ? Math.round(h * 0.44) : Math.round(lineH * 0.62);
    drawSafeText(c, lines[i], w * 0.5, ty, {
      s: 1,
      size,
      color: i === 0 ? P.SYSTEM_WHITE : accentCol,
      strokeColor: P.INK_BLACK,
      strokeWidth: 5,
      align: 'center',
      baseline: 'middle',
      devanagari: dev,
      bold: true,
      maxWidth: w - 28,
    });
  }

  signTexCache.set(cacheKey, canvas);
  return canvas;
}

function atmoHex(hex, z, fogHex, startZ = 6, spanZ = 52, maxMix = 0.86) {
  const k = clamp01((z - startZ) / spanZ) * maxMix;
  return mixHex(hex, fogHex, k);
}

function drawQuad3D(ctx, pts, fillStyle, strokeStyle = null, lineWidth = 1.5) {
  if (pts.every((p) => !p.visible)) return false;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  return true;
}

function drawBox3D(ctx, x0, x1, y0, y1, z0, z1, cam, w, h, frontCol, sideCol, edgeCol) {
  // Draw visible front/bottom/side faces of an axis-aligned 3D box
  const p000 = projectPoint(x0, y0, z0, cam, w, h);
  const p100 = projectPoint(x1, y0, z0, cam, w, h);
  const p110 = projectPoint(x1, y1, z0, cam, w, h);
  const p010 = projectPoint(x0, y1, z0, cam, w, h);

  const p001 = projectPoint(x0, y0, z1, cam, w, h);
  const p101 = projectPoint(x1, y0, z1, cam, w, h);
  const p111 = projectPoint(x1, y1, z1, cam, w, h);
  const p011 = projectPoint(x0, y1, z1, cam, w, h);

  // Side facing alley center (x=0)
  if (x0 < 0 && x1 <= 0) {
    drawQuad3D(ctx, [p100, p101, p111, p110], sideCol, edgeCol, 1.4);
  } else if (x0 >= 0 && x1 > 0) {
    drawQuad3D(ctx, [p000, p001, p011, p010], sideCol, edgeCol, 1.4);
  }
  // Underside if above camera
  if (y0 > (cam.y ?? 1.7)) {
    drawQuad3D(ctx, [p000, p100, p101, p001], sideCol, edgeCol, 1.2);
  }
  // Front face (facing camera, at z0)
  drawQuad3D(ctx, [p000, p100, p110, p010], frontCol, edgeCol, 1.5);
}

function drawPerspectiveSkyAndSpires(ctx, w, h, s, cam, vp, state) {
  const isDead = state === 'blackout_dead';
  const isThermal = state === 'thermal_blue';
  const horizonY = Math.max(h * 0.15, Math.min(h * 0.85, vp.y));

  // Sky gradient
  const skyTop = isThermal ? P.THERMAL_BLUE : P.INK_BLACK;
  const skyBot = isThermal ? P.THERMAL_MID : isDead ? P.RAIN_BG : P.RAIN_LIGHT;
  const sg = ctx.createLinearGradient(0, 0, 0, horizonY + 120 * s);
  sg.addColorStop(0, skyTop);
  sg.addColorStop(0.65, P.RAIN_BG);
  sg.addColorStop(1, skyBot);
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, w, horizonY + 160 * s);

  // Distant white/pale corporate spires rising above the far alley fog
  const spires = [
    { x: -3.2, w: 2.2, z: 74, h: 22, lit: true },
    { x: -0.6, w: 2.5, z: 82, h: 27, lit: true },
    { x: 2.4, w: 2.1, z: 72, h: 20, lit: false },
  ];
  for (let i = 0; i < spires.length; i++) {
    const sp = spires[i];
    const bL = projectPoint(sp.x - sp.w * 0.5, 0, sp.z, cam, w, h);
    const bR = projectPoint(sp.x + sp.w * 0.5, 0, sp.z, cam, w, h);
    const tL = projectPoint(sp.x - sp.w * 0.38, sp.h, sp.z, cam, w, h);
    const tR = projectPoint(sp.x + sp.w * 0.38, sp.h, sp.z, cam, w, h);
    const bodyCol = isThermal ? P.THERMAL_MID : atmoHex(P.SPIRE_STEEL, sp.z, P.RAIN_LIGHT, 10, 75, 0.7);
    drawQuad3D(ctx, [bL, bR, tR, tL], bodyCol, hexToRgba(P.SLIT_WHITE, 0.18), 1.2);
    if (sp.lit && !isDead) {
      // Subtle vertical white/cyan beacon slit on spire
      const mB = projectPoint(sp.x, 2, sp.z, cam, w, h);
      const mT = projectPoint(sp.x, sp.h * 0.92, sp.z, cam, w, h);
      ctx.strokeStyle = hexToRgba(P.SLIT_WHITE, 0.28);
      ctx.lineWidth = Math.max(1.5, 2.5 * s);
      ctx.beginPath();
      ctx.moveTo(mB.x, mB.y);
      ctx.lineTo(mT.x, mT.y);
      ctx.stroke();
    }
  }
}

function drawPerspectiveGround(ctx, w, h, s, cam, vp, state, t, seed) {
  const isDead = state === 'blackout_dead';
  const isThermal = state === 'thermal_blue';
  const fogHex = isThermal ? P.THERMAL_MID : P.RAIN_LIGHT;
  const horizonY = Math.max(0, Math.min(h, vp.y));

  // Base wet asphalt gradient from horizon to bottom of frame
  const gg = ctx.createLinearGradient(0, horizonY, 0, h);
  gg.addColorStop(0, fogHex);
  gg.addColorStop(0.28, P.RAIN_MID);
  gg.addColorStop(0.65, P.RAIN_BG);
  gg.addColorStop(1, P.INK_BLACK);
  ctx.fillStyle = gg;
  ctx.fillRect(0, horizonY - 4, w, h - horizonY + 8);

  // Longitudinal perspective paving lines converging to VP
  const xLines = [-2.6, -1.75, -0.9, -0.34, 0.34, 0.9, 1.75, 2.6];
  ctx.save();
  for (let i = 0; i < xLines.length; i++) {
    const x = xLines[i];
    const pFar = projectPoint(x, 0, 62, cam, w, h);
    const pNear = projectPoint(x, 0, 1.0, cam, w, h);
    const isDrainEdge = Math.abs(Math.abs(x) - 0.34) < 0.02;
    ctx.strokeStyle = isDrainEdge
      ? hexToRgba(P.SHOP_STEEL_LIGHT, 0.38)
      : hexToRgba(isThermal ? P.THERMAL_MID : P.RAIN_LIGHT, 0.32);
    ctx.lineWidth = (isDrainEdge ? 2.6 : 1.6) * s;
    ctx.beginPath();
    ctx.moveTo(pFar.x, pFar.y);
    ctx.lineTo(pNear.x, pNear.y);
    ctx.stroke();
  }

  // Center storm drain channel
  const dLF = projectPoint(-0.32, 0, 60, cam, w, h);
  const dRF = projectPoint(0.32, 0, 60, cam, w, h);
  const dRN = projectPoint(0.32, 0, 1.0, cam, w, h);
  const dLN = projectPoint(-0.32, 0, 1.0, cam, w, h);
  drawQuad3D(ctx, [dLF, dRF, dRN, dLN], hexToRgba(P.DRAIN_SLUDGE, 0.72));

  // Drain grates along center channel
  for (const gz of [3.4, 8.2, 15.5, 25.0]) {
    const g0L = projectPoint(-0.3, 0, gz, cam, w, h);
    const g0R = projectPoint(0.3, 0, gz, cam, w, h);
    const g1R = projectPoint(0.3, 0, gz + 0.9, cam, w, h);
    const g1L = projectPoint(-0.3, 0, gz + 0.9, cam, w, h);
    if (!g0L.visible && !g1L.visible) continue;
    drawQuad3D(ctx, [g0L, g0R, g1R, g1L], P.INK_BLACK, hexToRgba(P.SHOP_STEEL_LIGHT, 0.4), 1.2 * s);
    for (let b = -2; b <= 2; b++) {
      const bx = b * 0.1;
      const b0 = projectPoint(bx, 0, gz, cam, w, h);
      const b1 = projectPoint(bx, 0, gz + 0.9, cam, w, h);
      ctx.strokeStyle = hexToRgba(P.SHOP_STEEL_LIGHT, 0.45);
      ctx.lineWidth = Math.max(1, 1.8 * s * Math.min(1, 6 / gz));
      ctx.beginPath();
      ctx.moveTo(b0.x, b0.y);
      ctx.lineTo(b1.x, b1.y);
      ctx.stroke();
    }
  }

  // Transverse paving joints at perspective z intervals
  const zJoints = [1.6, 2.3, 3.2, 4.3, 5.6, 7.2, 9.1, 11.4, 14.2, 17.6, 22, 27, 34, 43, 54];
  for (let i = 0; i < zJoints.length; i++) {
    const z = zJoints[i];
    const pL = projectPoint(-2.6, 0, z, cam, w, h);
    const pR = projectPoint(2.6, 0, z, cam, w, h);
    if (!pL.visible && !pR.visible) continue;
    const fade = 1 - clamp01((z - 6) / 48) * 0.72;
    ctx.strokeStyle = hexToRgba(P.RAIN_LIGHT, 0.34 * fade);
    ctx.lineWidth = Math.max(1, 2.2 * s * Math.min(1, 5 / z));
    ctx.beginPath();
    ctx.moveTo(pL.x, pL.y);
    ctx.lineTo(pR.x, pR.y);
    ctx.stroke();
  }

  // Perspective wet sheen streaks stretching toward camera
  const rng = mulberry32(hashSeed(seed, 'persp_sheen'));
  for (let i = 0; i < 36; i++) {
    const sx = (rng() - 0.5) * 4.8;
    const z0 = 2.0 + rng() * 34;
    const z1 = z0 + 1.4 + rng() * 3.2;
    const p0 = projectPoint(sx, 0, z0, cam, w, h);
    const p1 = projectPoint(sx, 0, z1, cam, w, h);
    if (!p0.visible || !p1.visible) continue;
    const col = i % 3 === 0 ? P.HEAT_AMBER : i % 3 === 1 ? P.ROOT_CYAN : P.RAIN_STREAK;
    ctx.strokeStyle = hexToRgba(isDead ? P.RAIN_LIGHT : col, 0.09 + rng() * 0.14);
    ctx.lineWidth = Math.max(1.2, (2.8 - z0 * 0.05) * s);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }

  // Organic perspective puddles carrying neon & warm door reflections
  const puddles = [
    { x: 0.75, z: 6.4, rx: 1.45, rz: 1.9, cols: [P.HEAT_AMBER, P.ROOT_CYAN] },
    { x: -0.65, z: 12.5, rx: 1.3, rz: 2.2, cols: [P.ROOT_CYAN, P.NEON_MAGENTA] },
    { x: 0.4, z: 21.0, rx: 1.5, rz: 2.8, cols: [P.NEON_MAGENTA, P.HEAT_AMBER] },
  ];
  for (let p = 0; p < puddles.length; p++) {
    const pd = puddles[p];
    const pts = [];
    const n = 14;
    const prng = mulberry32(hashSeed(seed, 'ppuddle', p));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = 0.72 + prng() * 0.44;
      const pt = projectPoint(
        pd.x + Math.cos(a) * pd.rx * r,
        0.005,
        pd.z + Math.sin(a) * pd.rz * r,
        cam,
        w,
        h,
      );
      pts.push(pt);
    }
    if (pts.every((pt) => !pt.visible)) continue;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < n; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = hexToRgba(P.INK_BLACK, 0.62);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(P.RAIN_STREAK, 0.24);
    ctx.lineWidth = 1.6 * s;
    ctx.stroke();

    ctx.clip();
    if (!isDead) {
      ctx.globalCompositeOperation = 'lighter';
      for (let c = 0; c < pd.cols.length; c++) {
        const cx3d = pd.x + (c === 0 ? 0.35 : -0.45);
        const cp = projectPoint(cx3d, 0, pd.z, cam, w, h);
        const rx2d = pd.rx * cp.scale * 0.45;
        const ry2d = pd.rz * cp.scale * 0.22;
        if (rx2d > 4 && ry2d > 2) {
          drawGlow(ctx, cp.x, cp.y, Math.max(rx2d, ry2d), pd.cols[c], 0.24);
        }
      }
      // Subtle animated raindrop ripple rings inside puddle
      for (let r = 0; r < 3; r++) {
        const phase = (t * 0.65 + r * 0.33 + p * 0.2) % 1;
        const rp = projectPoint(pd.x + (r - 1) * 0.35, 0, pd.z + (r - 1) * 0.4, cam, w, h);
        const rr = (12 + phase * 42) * s * Math.min(1.4, 7 / pd.z);
        ctx.strokeStyle = hexToRgba(P.RAIN_FROZEN, (1 - phase) * 0.28);
        ctx.lineWidth = 1.4 * s;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rr, rr * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawWallBay(ctx, bay, cam, w, h, s, state, t, seed) {
  const isDead = state === 'blackout_dead';
  const isThermal = state === 'thermal_blue';
  const fogHex = isThermal ? P.THERMAL_MID : P.RAIN_LIGHT;
  const zMid = (bay.z0 + bay.z1) * 0.5;
  const xWall = bay.side === 'left' ? -2.6 : 2.6;
  const xIn = bay.side === 'left' ? -2.05 : 2.05;

  const baseWall = atmoHex(
    isThermal ? P.THERMAL_BLUE : bay.color || P.RAIN_MID,
    zMid,
    fogHex,
    5,
    48,
    0.85,
  );
  const edgeCol = atmoHex(P.INK_BLACK, zMid, fogHex, 5, 48, 0.78);

  // Main facade quad
  const pB0 = projectPoint(xWall, 0, bay.z0, cam, w, h);
  const pB1 = projectPoint(xWall, 0, bay.z1, cam, w, h);
  const pT1 = projectPoint(xWall, bay.h, bay.z1, cam, w, h);
  const pT0 = projectPoint(xWall, bay.h, bay.z0, cam, w, h);
  if (!pB0.visible && !pB1.visible && !pT0.visible && !pT1.visible) return;
  drawQuad3D(ctx, [pB0, pB1, pT1, pT0], baseWall, edgeCol, 2.0 * s);

  // Horizontal floor cornices
  for (let fy = 2.85; fy < bay.h - 0.5; fy += 2.65) {
    const c0 = projectPoint(xWall, fy, bay.z0, cam, w, h);
    const c1 = projectPoint(xWall, fy, bay.z1, cam, w, h);
    ctx.strokeStyle = edgeCol;
    ctx.lineWidth = Math.max(1.2, 2.4 * s * Math.min(1, 8 / zMid));
    ctx.beginPath();
    ctx.moveTo(c0.x, c0.y);
    ctx.lineTo(c1.x, c1.y);
    ctx.stroke();
  }

  // Ground-floor shopfront: either Val's half-open repair shop or regular shutter
  const shZ0 = bay.z0 + 0.3;
  const shZ1 = bay.z1 - 0.3;
  if (bay.isValShop) {
    // Warm glowing shop interior (bottom 0..1.55m)
    const i00 = projectPoint(xWall, 0, shZ0, cam, w, h);
    const i10 = projectPoint(xWall, 0, shZ1, cam, w, h);
    const i11 = projectPoint(xWall, 1.55, shZ1, cam, w, h);
    const i01 = projectPoint(xWall, 1.55, shZ0, cam, w, h);
    const flicker = 0.94 + 0.06 * Math.sin(t * 3.4);
    const ig = ctx.createLinearGradient(i01.x, i01.y, i00.x, i00.y);
    ig.addColorStop(0, isDead ? P.INK_BLACK : hexToRgba(P.HEAT_WHITE_HOT, 0.92 * flicker));
    ig.addColorStop(0.55, isDead ? P.RAIN_BG : hexToRgba(P.HEAT_AMBER, 0.85 * flicker));
    ig.addColorStop(1, isDead ? P.INK_BLACK : hexToRgba(P.COPPER_COLD, 0.72 * flicker));
    drawQuad3D(ctx, [i00, i10, i11, i01], ig, P.INK_BLACK, 2 * s);

    // Half-open corrugated shutter (1.52..2.65m)
    const s00 = projectPoint(xWall, 1.52, shZ0, cam, w, h);
    const s10 = projectPoint(xWall, 1.52, shZ1, cam, w, h);
    const s11 = projectPoint(xWall, 2.65, shZ1, cam, w, h);
    const s01 = projectPoint(xWall, 2.65, shZ0, cam, w, h);
    drawQuad3D(ctx, [s00, s10, s11, s01], P.SHOP_STEEL, P.INK_BLACK, 2.2 * s);
    for (let sy = 1.66; sy < 2.62; sy += 0.16) {
      const l0 = projectPoint(xWall, sy, shZ0, cam, w, h);
      const l1 = projectPoint(xWall, sy, shZ1, cam, w, h);
      ctx.strokeStyle = hexToRgba(P.INK_BLACK, 0.72);
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.moveTo(l0.x, l0.y);
      ctx.lineTo(l1.x, l1.y);
      ctx.stroke();
    }

    // Projecting tin awning (xWall -> xIn at y=2.66..2.8)
    const aW0 = projectPoint(xWall, 2.78, bay.z0 + 0.1, cam, w, h);
    const aW1 = projectPoint(xWall, 2.78, bay.z1 - 0.1, cam, w, h);
    const aI1 = projectPoint(xIn - 0.12, 2.62, bay.z1 - 0.1, cam, w, h);
    const aI0 = projectPoint(xIn - 0.12, 2.62, bay.z0 + 0.1, cam, w, h);
    drawQuad3D(ctx, [aW0, aW1, aI1, aI0], P.SHOP_RUST, P.INK_BLACK, 2 * s);

    // Perspective-skewed Val's Repair Sign ("VAL'S RECOVERY & LOGIC") — right wall: z1 -> z0 so text reads L->R
    const tex = getSignTexture(
      'val_recovery_logic',
      ["VAL'S RECOVERY & LOGIC"],
      isDead ? P.SHOP_STEEL : P.HEAT_AMBER,
      isDead ? P.SHOP_STEEL_LIGHT : P.ROOT_CYAN,
      420,
      118,
      false,
    );
    drawWallTexturedQuad(
      ctx,
      tex,
      { x0: xWall - 0.08, z0: bay.z1 - 0.35, x1: xWall - 0.08, z1: bay.z0 + 0.35, yTop: 3.68, yBot: 2.92 },
      cam,
      w,
      h,
      28,
    );
    if (!isDead) {
      const sc = projectPoint(xWall - 0.1, 3.3, zMid, cam, w, h);
      drawGlow(ctx, sc.x, sc.y, 160 * s * Math.min(1.4, 8 / zMid), P.HEAT_AMBER, 0.22);
    }
  } else {
    // Standard closed shop shutter
    const shCol = atmoHex(P.SHOP_STEEL, zMid, fogHex, 5, 48, 0.85);
    const s00 = projectPoint(xWall, 0, shZ0, cam, w, h);
    const s10 = projectPoint(xWall, 0, shZ1, cam, w, h);
    const s11 = projectPoint(xWall, 2.5, shZ1, cam, w, h);
    const s01 = projectPoint(xWall, 2.5, shZ0, cam, w, h);
    drawQuad3D(ctx, [s00, s10, s11, s01], shCol, edgeCol, 1.6 * s);
    for (let sy = 0.35; sy < 2.4; sy += 0.32) {
      const l0 = projectPoint(xWall, sy, shZ0, cam, w, h);
      const l1 = projectPoint(xWall, sy, shZ1, cam, w, h);
      ctx.strokeStyle = hexToRgba(edgeCol, 0.65);
      ctx.lineWidth = Math.max(0.8, 1.4 * s * Math.min(1, 8 / zMid));
      ctx.beginPath();
      ctx.moveTo(l0.x, l0.y);
      ctx.lineTo(l1.x, l1.y);
      ctx.stroke();
    }
  }

  // Upper-story windows (2 rows)
  const rng = mulberry32(hashSeed(seed, 'bay_win', bay.side, Math.round(bay.z0 * 10)));
  for (let row = 0; row < 2; row++) {
    const wy0 = 3.6 + row * 2.5;
    if (wy0 + 1.1 > bay.h) break;
    const wz0 = bay.z0 + 0.65;
    const wz1 = wz0 + Math.min(1.5, (bay.z1 - bay.z0) * 0.38);
    const lit = !isDead && !isThermal && rng() > 0.48;
    const winCol = lit
      ? atmoHex(rng() > 0.45 ? P.HEAT_AMBER : P.ROOT_CYAN_DIM, zMid, fogHex, 6, 50, 0.72)
      : edgeCol;
    const w00 = projectPoint(xWall, wy0, wz0, cam, w, h);
    const w10 = projectPoint(xWall, wy0, wz1, cam, w, h);
    const w11 = projectPoint(xWall, wy0 + 1.05, wz1, cam, w, h);
    const w01 = projectPoint(xWall, wy0 + 1.05, wz0, cam, w, h);
    drawQuad3D(ctx, [w00, w10, w11, w01], winCol, edgeCol, 1.4 * s);
  }

  // 3D AC box or protruding balcony on closer/mid bays
  if (bay.hasAC && zMid < 36) {
    const acX0 = bay.side === 'left' ? xWall : xWall - 0.38;
    const acX1 = bay.side === 'left' ? xWall + 0.38 : xWall;
    const acCol = atmoHex(P.SHOP_STEEL, zMid, fogHex, 5, 45, 0.8);
    const acSide = atmoHex(P.RAIN_MID, zMid, fogHex, 5, 45, 0.8);
    const acY0 = bay.isValShop ? 4.25 : 3.2;
    drawBox3D(ctx, acX0, acX1, acY0, acY0 + 0.55, zMid - 0.45, zMid + 0.45, cam, w, h, acCol, acSide, edgeCol);
  }
  if (bay.hasBalcony && zMid < 38) {
    const bX0 = bay.side === 'left' ? xWall : xWall - 0.55;
    const bX1 = bay.side === 'left' ? xWall + 0.55 : xWall;
    const balCol = atmoHex(P.SHOP_RUST, zMid, fogHex, 5, 45, 0.82);
    const balSide = atmoHex(P.INK_BLACK, zMid, fogHex, 5, 45, 0.82);
    drawBox3D(ctx, bX0, bX1, 5.2, 5.45, bay.z0 + 0.4, bay.z1 - 0.4, cam, w, h, balCol, balSide, edgeCol);
  }

  // Optional neon sign on this bay
  if (bay.sign) {
    const sg = bay.sign;
    const tex = getSignTexture(
      sg.key,
      sg.lines,
      isDead ? P.SHOP_STEEL : sg.col,
      isDead ? P.SHOP_STEEL_LIGHT : sg.accent || sg.col,
      sg.w || 300,
      sg.h || 104,
      Boolean(sg.dev),
    );
    const sx = bay.side === 'left' ? xWall + 0.14 : xWall - 0.14;
    const sz0 = bay.side === 'left' ? bay.z0 + 0.5 : bay.z1 - 0.5;
    const sz1 = bay.side === 'left' ? bay.z1 - 0.5 : bay.z0 + 0.5;
    drawWallTexturedQuad(
      ctx,
      tex,
      {
        x0: sx,
        z0: sz0,
        x1: sx,
        z1: sz1,
        yTop: sg.yTop ?? 4.5,
        yBot: sg.yBot ?? 3.6,
      },
      cam,
      w,
      h,
      24,
    );
    if (!isDead) {
      const sc = projectPoint(sx, ((sg.yTop ?? 4.5) + (sg.yBot ?? 3.6)) * 0.5, zMid, cam, w, h);
      drawGlow(ctx, sc.x, sc.y, 120 * s * Math.min(1.4, 9 / zMid), sg.col, 0.2);
    }
  }
}

function drawSaggingCable3D(ctx, z, yBase, sagDepth, cam, w, h, s, t, state, idx) {
  const isDead = state === 'blackout_dead';
  const fogHex = state === 'thermal_blue' ? P.THERMAL_MID : P.RAIN_LIGHT;
  const col = atmoHex(P.INK_BLACK, z, fogHex, 5, 48, 0.78);
  const segs = 10;
  const sway = Math.sin(t * 1.35 + idx * 1.7) * 0.08;

  ctx.save();
  ctx.beginPath();
  let started = false;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const wx = lerp(-2.6, 2.6, u);
    const sag = Math.sin(u * Math.PI) * (sagDepth + sway);
    const p = projectPoint(wx, yBase - sag, z, cam, w, h);
    if (!p.visible) continue;
    if (!started) {
      ctx.moveTo(p.x, p.y);
      started = true;
    } else {
      ctx.lineTo(p.x, p.y);
    }
  }
  if (started) {
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(1.2, 4.2 * s * Math.min(1.4, 7 / z));
    ctx.lineCap = 'round';
    ctx.stroke();

    if (!isDead && z < 26) {
      ctx.strokeStyle = hexToRgba(P.RAIN_FROZEN, 0.25);
      ctx.lineWidth = Math.max(0.8, 1.2 * s * Math.min(1.2, 7 / z));
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawPerspective(ctx, opts = {}) {
  const o = resolveOpts(opts, META);
  const w = o.width;
  const h = o.height;
  if (w <= 0 || h <= 0) return;
  const s = w / 1080;
  const state = ALL_STATES.includes(o.state) ? o.state : META.defaultState;
  const cam = opts.cam || { x: 0, y: 1.75, z: 0, yawDeg: 0, pitchDeg: 0, zoom: 1 };
  const vp = getVanishingPoint(cam, w, h);

  withCleanCtx(ctx, () => {
    // 1. Sky + far spires
    drawPerspectiveSkyAndSpires(ctx, w, h, s, cam, vp, state);

    // 2. Wet ground plane with converging paving lines, center drain, sheen & puddles
    drawPerspectiveGround(ctx, w, h, s, cam, vp, state, o.t, o.seed);

    // 3. Far-end atmospheric fog glow behind the back bays
    const fogCol = state === 'thermal_blue' ? P.THERMAL_MID : P.RAIN_LIGHT;
    const fg = ctx.createRadialGradient(vp.x, vp.y, 10 * s, vp.x, vp.y, w * 0.65);
    fg.addColorStop(0, hexToRgba(fogCol, 0.72));
    fg.addColorStop(0.5, hexToRgba(fogCol, 0.25));
    fg.addColorStop(1, hexToRgba(fogCol, 0));
    ctx.fillStyle = fg;
    ctx.fillRect(0, Math.max(0, vp.y - h * 0.35), w, h * 0.7);

    // 4. Left & right alley bays + overhead sagging cables (back-to-front)
    const bays = [
      // Far bays (z = 32..52)
      { side: 'left', z0: 41, z1: 52, h: 11.5, color: P.RAIN_MID },
      { side: 'right', z0: 41, z1: 52, h: 12.0, color: P.RAIN_MID },
      { side: 'left', z0: 31, z1: 41, h: 10.5, color: P.SHOP_RUST, hasBalcony: true },
      { side: 'right', z0: 31, z1: 41, h: 11.0, color: P.RAIN_MID, hasAC: true },
      // Mid-far bays (z = 19..31)
      {
        side: 'left',
        z0: 21,
        z1: 31,
        h: 11.0,
        color: P.RAIN_MID,
        hasBalcony: true,
        sign: { key: 'kat4', lines: ['कट-४', '24H'], col: P.ROOT_CYAN, accent: P.NEON_MAGENTA, yTop: 6.2, yBot: 4.8, dev: true },
      },
      {
        side: 'right',
        z0: 21,
        z1: 31,
        h: 10.5,
        color: P.SHOP_RUST,
        hasAC: true,
        sign: { key: 'repair', lines: ['REPAIR'], col: P.NEON_MAGENTA, accent: P.SYSTEM_WHITE, yTop: 4.3, yBot: 3.4 },
      },
      // Mid bays (z = 11.5..21)
      {
        side: 'left',
        z0: 12.2,
        z1: 21,
        h: 11.2,
        color: P.SHOP_RUST,
        hasAC: true,
        sign: { key: 'mods', lines: ['MODS', '24H'], col: P.ROOT_CYAN, accent: P.HEAT_AMBER, yTop: 5.0, yBot: 3.7 },
      },
      {
        side: 'right',
        z0: 12.2,
        z1: 21,
        h: 10.8,
        color: P.RAIN_MID,
        hasBalcony: true,
        sign: { key: 'chai', lines: ['चाय'], col: P.HEAT_AMBER, accent: P.HEAT_ORANGE, yTop: 4.2, yBot: 3.3, dev: true },
      },
      // Val's shop bay on right wall (z = 7.2..11.6) & opposing left bay
      { side: 'left', z0: 6.8, z1: 12.2, h: 11.6, color: P.RAIN_MID, hasAC: true, hasBalcony: true },
      { side: 'right', z0: 7.2, z1: 11.6, h: 11.4, color: P.SHOP_RUST, isValShop: true, hasAC: true },
      // Near bays (z = 1.5..7.2)
      { side: 'left', z0: 1.5, z1: 6.8, h: 12.0, color: P.SHOP_RUST, hasAC: true },
      { side: 'right', z0: 1.5, z1: 7.2, h: 12.0, color: P.RAIN_MID, hasBalcony: true },
    ];

    // Sort back-to-front by center Z
    bays.sort((a, b) => (b.z0 + b.z1) - (a.z0 + a.z1));

    const cables = [
      { z: 42, y: 7.8, sag: 1.1 },
      { z: 31, y: 6.6, sag: 0.9 },
      { z: 22, y: 7.4, sag: 1.2 },
      { z: 14.5, y: 5.8, sag: 0.85 },
      { z: 9.6, y: 6.4, sag: 0.95 },
      { z: 5.4, y: 5.2, sag: 0.75 },
    ];

    let cIdx = 0;
    for (let i = 0; i < bays.length; i++) {
      const b = bays[i];
      const bz = (b.z0 + b.z1) * 0.5;
      while (cIdx < cables.length && cables[cIdx].z >= bz) {
        const cb = cables[cIdx];
        drawSaggingCable3D(ctx, cb.z, cb.y, cb.sag, cam, w, h, s, o.t, state, cIdx);
        cIdx++;
      }
      drawWallBay(ctx, b, cam, w, h, s, state, o.t, o.seed);
    }
    while (cIdx < cables.length) {
      const cb = cables[cIdx];
      drawSaggingCable3D(ctx, cb.z, cb.y, cb.sag, cam, w, h, s, o.t, state, cIdx);
      cIdx++;
    }
  });
}

export function drawPerspectiveFg(ctx, opts = {}) {
  const o = resolveOpts(opts, META);
  const w = o.width;
  const h = o.height;
  if (w <= 0 || h <= 0) return;
  const s = w / 1080;
  const cam = opts.cam || { x: 0, y: 1.75, z: 0, yawDeg: 0, pitchDeg: 0, zoom: 1 };
  const state = ALL_STATES.includes(o.state) ? o.state : META.defaultState;

  withCleanCtx(ctx, () => {
    // Close-to-lens rain-wet utility pole on left edge (z = 2.05)
    const pB0 = projectPoint(-2.15, 0, 2.05, cam, w, h);
    const pB1 = projectPoint(-1.95, 0, 2.05, cam, w, h);
    const pT1 = projectPoint(-1.95, 6.2, 2.05, cam, w, h);
    const pT0 = projectPoint(-2.15, 6.2, 2.05, cam, w, h);
    if (pB0.visible || pT0.visible) {
      drawQuad3D(ctx, [pB0, pB1, pT1, pT0], P.INK_BLACK);
      ctx.strokeStyle = hexToRgba(state === 'blackout_dead' ? P.RAIN_LIGHT : P.ROOT_CYAN, 0.36);
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.moveTo(pB1.x, pB1.y);
      ctx.lineTo(pT1.x, pT1.y);
      ctx.stroke();
    }

    // Close-to-lens hanging cable across upper frame (z = 1.95)
    drawSaggingCable3D(ctx, 1.95, 4.4, 0.72, cam, w, h, s * 1.6, o.t, state, 99);

    // Close-to-lens crate silhouette corner at bottom-left (z = 2.2)
    drawBox3D(ctx, -2.2, -1.25, 0, 0.88, 2.15, 2.95, cam, w, h, P.INK_BLACK, P.SHOP_RUST, P.INK_BLACK);
  });
}

export function draw(ctx, opts = {}) {
  const o = resolveOpts(opts, META);
  if (o.view === 'perspective') {
    drawPerspective(ctx, opts);
    return;
  }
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
