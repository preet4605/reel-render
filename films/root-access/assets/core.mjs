/**
 * Shared deterministic drawing, cel-shading, lighting, DOF, rain, and PRNG helpers
 * for ROOT ACCESS – Arc 1 assets. Compatible with @napi-rs/canvas and film-studio engine.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas, GlobalFonts } from '../../../skill/film-studio/engine/lib/canvas.mjs';
import { PALETTE } from './palette.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_FONTS_DIR = path.resolve(__dirname, '../../../skill/film-studio/engine/fonts');
const DEVANAGARI_RE = /[\u0900-\u097F]/;

let fontsLoaded = false;
const dofBufferCache = new Map();

/** Register bundled Noto Sans and Noto Sans Devanagari fonts once. */
export function ensureFontsLoaded() {
  if (fontsLoaded) return;
  fontsLoaded = true;
  if (!fs.existsSync(ENGINE_FONTS_DIR)) return;

  const devanagariBold = path.join(ENGINE_FONTS_DIR, 'NotoSansDevanagari-Bold.ttf');
  const notoBold = path.join(ENGINE_FONTS_DIR, 'NotoSans-Bold.ttf');
  const notoRegular = path.join(ENGINE_FONTS_DIR, 'NotoSans-Regular.ttf');
  if (fs.existsSync(devanagariBold)) {
    GlobalFonts.registerFromPath(devanagariBold, 'Noto Sans Devanagari');
  }
  if (fs.existsSync(notoBold)) {
    GlobalFonts.registerFromPath(notoBold, 'Noto Sans');
  }
  if (fs.existsSync(notoRegular)) {
    GlobalFonts.registerFromPath(notoRegular, 'Noto Sans');
  }

  for (const file of fs.readdirSync(ENGINE_FONTS_DIR).sort()) {
    if (!/\.(ttf|otf)$/i.test(file)) continue;
    if (
      file === 'NotoSansDevanagari-Bold.ttf' ||
      file === 'NotoSans-Bold.ttf' ||
      file === 'NotoSans-Regular.ttf'
    ) {
      continue;
    }
    const fullPath = path.join(ENGINE_FONTS_DIR, file);
    if (file.toLowerCase().includes('devanagari')) {
      GlobalFonts.registerFromPath(fullPath, 'Noto Sans Devanagari');
    } else {
      GlobalFonts.registerFromPath(fullPath, 'Noto Sans');
    }
  }
}

// Register bundled Latin and Devanagari fonts immediately at module load.
ensureFontsLoaded();

/**
 * Execute `fn(ctx)` while snapshotting and restoring canvas state properties
 * explicitly around ctx.save()/ctx.restore() (since @napi-rs/canvas can leak
 * attributes across save/restore boundaries).
 */
export function withCleanCtx(ctx, fn) {
  const prev = {
    fillStyle: ctx.fillStyle,
    strokeStyle: ctx.strokeStyle,
    lineWidth: ctx.lineWidth,
    globalAlpha: ctx.globalAlpha,
    globalCompositeOperation: ctx.globalCompositeOperation,
    filter: ctx.filter,
    font: ctx.font,
    textAlign: ctx.textAlign,
    textBaseline: ctx.textBaseline,
    shadowColor: ctx.shadowColor,
    shadowBlur: ctx.shadowBlur,
    shadowOffsetX: ctx.shadowOffsetX,
    shadowOffsetY: ctx.shadowOffsetY,
    lineCap: ctx.lineCap,
    lineJoin: ctx.lineJoin,
  };
  const transform = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;
  ctx.save();
  try {
    return fn(ctx);
  } finally {
    ctx.restore();
    if (transform && typeof ctx.setTransform === 'function') {
      ctx.setTransform(transform);
    }
    ctx.fillStyle = prev.fillStyle;
    ctx.strokeStyle = prev.strokeStyle;
    ctx.lineWidth = prev.lineWidth;
    ctx.globalAlpha = prev.globalAlpha;
    ctx.globalCompositeOperation = prev.globalCompositeOperation;
    ctx.filter = prev.filter;
    ctx.font = prev.font;
    ctx.textAlign = prev.textAlign;
    ctx.textBaseline = prev.textBaseline;
    ctx.shadowColor = prev.shadowColor;
    ctx.shadowBlur = prev.shadowBlur;
    ctx.shadowOffsetX = prev.shadowOffsetX;
    ctx.shadowOffsetY = prev.shadowOffsetY;
    ctx.lineCap = prev.lineCap;
    ctx.lineJoin = prev.lineJoin;
  }
}

/** Deterministic 32-bit PRNG (Mulberry32). Never use Math.random(). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Combine strings or integers into a stable 32-bit seed. */
export function hashSeed(...parts) {
  let h = 2166136261 >>> 0;
  for (const p of parts) {
    const str = String(p ?? '');
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    h ^= 0x9e3779b9;
    h = Math.imul(h, 0x85ebca6b) >>> 0;
  }
  return h >>> 0;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function clamp01(v) {
  if (!(v > 0)) return 0;
  return v >= 1 ? 1 : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function easeOutCubic(t) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutQuad(t) {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

export function easeOutBack(t) {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

/** Parse #RGB or #RRGGBB hex string into [r, g, b]. */
export function parseHexRgb(hex) {
  if (typeof hex !== 'string') return [0, 0, 0];
  let s = hex.startsWith('#') ? hex.slice(1) : hex;
  if (s.length === 3) {
    s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  }
  const n = parseInt(s.slice(0, 6), 16);
  if (Number.isNaN(n)) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHexRgb(r, g, b) {
  const cr = clamp(Math.round(r), 0, 255);
  const cg = clamp(Math.round(g), 0, 255);
  const cb = clamp(Math.round(b), 0, 255);
  return '#' + ((1 << 24) | (cr << 16) | (cg << 8) | cb).toString(16).slice(1);
}

export function hexToRgba(hex, alpha = 1) {
  const [r, g, b] = parseHexRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp01(alpha).toFixed(4)})`;
}

export function mixHex(a, b, t) {
  const [ar, ag, ab] = parseHexRgb(a);
  const [br, bg, bb] = parseHexRgb(b);
  const k = clamp01(t);
  return toHexRgb(ar + (br - ar) * k, ag + (bg - ag) * k, ab + (bb - ab) * k);
}

export function shadeHex(hex, factor) {
  const [r, g, b] = parseHexRgb(hex);
  return toHexRgb(r * factor, g * factor, b * factor);
}

/**
 * Normalize asset draw options against META defaults.
 */
export function resolveOpts(opts = {}, meta = {}) {
  const rawLight = opts.light || {};
  const key = rawLight.key || rawLight.color || PALETTE.HEAT_AMBER;
  const fog = clamp01(rawLight.fog ?? 0);
  const fogColor = rawLight.fogColor || PALETTE.RAIN_BG;

  const viewList = meta.views || ['front'];
  const stateList = meta.states || ['default'];
  const poseList = meta.poses || ['idle'];
  const exprList = meta.expressions || ['neutral'];

  const view = viewList.includes(opts.view) ? opts.view : (meta.defaultView || viewList[0]);
  const state = stateList.includes(opts.state) ? opts.state : (meta.defaultState || stateList[0]);
  const pose = poseList.includes(opts.pose) ? opts.pose : (meta.defaultPose || poseList[0]);
  const expression = exprList.includes(opts.expression)
    ? opts.expression
    : (meta.defaultExpression || exprList[0]);

  return {
    x: opts.x ?? 0,
    y: opts.y ?? 0,
    scale: opts.scale ?? 1,
    width: opts.width ?? 1080,
    height: opts.height ?? 1920,
    view,
    state,
    pose,
    expression,
    facing: opts.facing === -1 ? -1 : 1,
    dof: clamp01(opts.dof ?? 0),
    t: Number.isFinite(opts.t) ? opts.t : 0,
    seed: (opts.seed ?? 1) >>> 0,
    data: opts.data ?? null,
    cam: opts.cam || { x: 0, y: 0, zoom: 1, shakeX: 0, shakeY: 0, dutchDeg: 0 },
    light: {
      key,
      keyDir: rawLight.keyDir || [-0.65, -0.75],
      keyIntensity: clamp01(rawLight.keyIntensity ?? 1.0),
      rim: rawLight.rim || PALETTE.ROOT_CYAN_PALE,
      rimSide: rawLight.rimSide || 'left',
      rimIntensity: clamp01(rawLight.rimIntensity ?? 0.75),
      ambient: clamp01(rawLight.ambient ?? 0.18),
      fog,
      fogColor,
      color: rawLight.color || key,
    },
  };
}

/** Apply fog blend to any base surface color when depth fog is active. */
export function applyFogColor(hex, light) {
  const fog = clamp01(light?.fog ?? 0);
  if (fog <= 0.001) return hex;
  return mixHex(hex, light.fogColor || PALETTE.RAIN_BG, fog * 0.82);
}

/**
 * Draw a 2-step cel-shaded fill inside a path defined by `drawPathFn(ctx)`.
 * `bounds` = { x, y, w, h } in local coordinates covering the path.
 */
export function celShadeFill(ctx, drawPathFn, baseHex, shadowHex, opts = {}) {
  const {
    bounds = { x: -100, y: -100, w: 200, h: 200 },
    light = null,
    keyDir = light?.keyDir || [-0.65, -0.75],
    shadowRatio = 0.42,
    highlightHex = null,
    highlightRatio = 0.18,
  } = opts;

  const baseCol = applyFogColor(baseHex, light);
  const shadCol = applyFogColor(shadowHex || shadeHex(baseHex, 0.58), light);

  ctx.save();
  ctx.beginPath();
  drawPathFn(ctx);
  ctx.fillStyle = baseCol;
  ctx.fill();

  ctx.clip();

  // Offset shadow plane opposite key light vector (dx, dy point away from light)
  const len = Math.hypot(keyDir[0], keyDir[1]) || 1;
  const dx = -keyDir[0] / len;
  const dy = -keyDir[1] / len;

  const pad = Math.max(bounds.w, bounds.h) * 0.65;
  const cutOffset = Math.min(bounds.w, bounds.h) * (1 - clamp01(shadowRatio)) * 0.55;

  ctx.fillStyle = shadCol;
  ctx.beginPath();
  if (Math.abs(dx) >= Math.abs(dy)) {
    const splitX = bounds.x + bounds.w * 0.5 + (dx > 0 ? -cutOffset : cutOffset);
    if (dx > 0) {
      ctx.rect(splitX, bounds.y - pad, bounds.w + pad * 2, bounds.h + pad * 2);
    } else {
      ctx.rect(bounds.x - pad, bounds.y - pad, splitX - (bounds.x - pad), bounds.h + pad * 2);
    }
  } else {
    const splitY = bounds.y + bounds.h * 0.5 + (dy > 0 ? -cutOffset : cutOffset);
    if (dy > 0) {
      ctx.rect(bounds.x - pad, splitY, bounds.w + pad * 2, bounds.h + pad * 2);
    } else {
      ctx.rect(bounds.x - pad, bounds.y - pad, bounds.w + pad * 2, splitY - (bounds.y - pad));
    }
  }
  ctx.fill();

  if (highlightHex) {
    // Highlight band sits on the light-facing side (opposite shadow vector dx, dy).
    const hiCol = applyFogColor(highlightHex, light);
    const hiBand = Math.max(2, Math.min(bounds.w, bounds.h) * highlightRatio);
    ctx.fillStyle = hiCol;
    ctx.beginPath();
    if (Math.abs(dx) >= Math.abs(dy)) {
      if (dx >= 0) {
        ctx.rect(bounds.x, bounds.y, hiBand, bounds.h);
      } else {
        ctx.rect(bounds.x + bounds.w - hiBand, bounds.y, hiBand, bounds.h);
      }
    } else if (dy >= 0) {
      ctx.rect(bounds.x, bounds.y, bounds.w, hiBand);
    } else {
      ctx.rect(bounds.x, bounds.y + bounds.h - hiBand, bounds.w, hiBand);
    }
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draw crisp cel-anime outline around a path.
 */
export function drawOutline(ctx, drawPathFn, colorHex = PALETTE.INK_BLACK, lineWidth = 3) {
  if (lineWidth <= 0) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  drawPathFn(ctx);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw directional edge rim light clipped inside the silhouette so it sits cleanly on the light-facing edge.
 */
export function drawRimLight(ctx, drawPathFn, rimHex = PALETTE.ROOT_CYAN_PALE, opts = {}) {
  const {
    light = null,
    rimSide = light?.rimSide ?? 'left',
    intensity = light?.rimIntensity ?? 0.8,
    lineWidth = 3.5,
    offset = 2.5,
  } = opts;

  if (rimSide === 'none' || intensity <= 0.01) return;

  ctx.save();
  ctx.beginPath();
  drawPathFn(ctx);
  ctx.clip();

  ctx.strokeStyle = hexToRgba(rimHex, clamp01(intensity));
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Shift inward from rimSide so the clipped stroke lands on the requested edge.
  const shifts =
    rimSide === 'both'
      ? [[offset, 0], [-offset, 0]]
      : rimSide === 'right'
      ? [[-offset, 0]]
      : rimSide === 'top'
      ? [[0, offset]]
      : rimSide === 'bottom'
      ? [[0, -offset]]
      : [[offset, 0]];

  for (const [dirX, dirY] of shifts) {
    ctx.save();
    ctx.translate(dirX, dirY);
    ctx.beginPath();
    drawPathFn(ctx);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Fill(shape) minus (shape shifted by dx, dy): crisp crescent band along one side.
 */
export function fillMinusShift(ctx, addPathFn, dx, dy, style) {
  ctx.save();
  ctx.beginPath();
  addPathFn(ctx);
  ctx.clip();
  ctx.beginPath();
  ctx.rect(-1e4, -1e4, 2e4, 2e4);
  ctx.translate(dx, dy);
  addPathFn(ctx);
  ctx.fillStyle = style;
  ctx.fill('evenodd');
  ctx.restore();
}

/**
 * Directional rim light sliver inside `addPathFn` using resolved asset state `R`.
 */
export function rimSliver(ctx, R, addPathFn, w, k = 1) {
  const L = R?.light || R || {};
  const side = R?.rimSide ?? L.rimSide ?? 'left';
  const intensity = L.rimIntensity ?? 0.75;
  if (side === 'none' || intensity <= 0.01) return;
  const style = hexToRgba(L.rim || PALETTE.ROOT_CYAN_PALE, clamp01(intensity * k));
  if (side === 'left' || side === 'both') fillMinusShift(ctx, addPathFn, w, 0, style);
  if (side === 'right' || side === 'both') fillMinusShift(ctx, addPathFn, -w, 0, style);
  if (side === 'top') fillMinusShift(ctx, addPathFn, 0, w, style);
}

/**
 * Layered anime cel shape: base fill + optional key gradient + shadow crescent +
 * optional deep crevice + highlight sliver + directional rim + cel ink outline.
 */
export function cel(ctx, R, addPathFn, baseHex, shadowHex, opts = {}) {
  const L = R?.light || {
    key: PALETTE.HEAT_AMBER,
    keyDir: [-0.65, -0.75],
    keyIntensity: 1.0,
    rim: PALETTE.ROOT_CYAN_PALE,
    rimSide: 'left',
    rimIntensity: 0.75,
    fog: 0,
    fogColor: PALETTE.RAIN_BG,
  };
  let kx = R?.kx;
  let ky = R?.ky;
  if (!Number.isFinite(kx) || !Number.isFinite(ky)) {
    const kd = L.keyDir || [-0.65, -0.75];
    const kl = Math.hypot(kd[0], kd[1]) || 1;
    const facing = R?.facing === -1 ? -1 : 1;
    kx = (kd[0] / kl) * facing;
    ky = kd[1] / kl;
  }
  const lw = R?.lw ?? Math.max(2.2, 1.1 / Math.max(0.1, R?.scale ?? 1));
  const lwK = R?.lwK ?? 1;
  const off = opts.off ?? 8;

  ctx.save();
  ctx.beginPath();
  addPathFn(ctx);
  ctx.fillStyle = applyFogColor(baseHex, L);
  ctx.fill();

  if (opts.g) {
    const [gx, gy, gr] = opts.g;
    const grad = ctx.createLinearGradient(gx + kx * gr, gy + ky * gr, gx - kx * gr, gy - ky * gr);
    grad.addColorStop(0, hexToRgba(L.key, 0.14 * (L.keyIntensity ?? 1)));
    grad.addColorStop(0.55, hexToRgba(L.key, 0));
    grad.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0.22));
    ctx.beginPath();
    addPathFn(ctx);
    ctx.fillStyle = grad;
    ctx.fill();
  }

  fillMinusShift(ctx, addPathFn, kx * off, ky * off, applyFogColor(shadowHex || shadeHex(baseHex, 0.58), L));
  if (opts.deep) {
    fillMinusShift(ctx, addPathFn, kx * off * 2.1, ky * off * 2.1, hexToRgba(PALETTE.INK_BLACK, 0.34));
  }
  if (opts.hi) {
    fillMinusShift(
      ctx,
      addPathFn,
      -kx * off * (opts.hiK ?? 0.35),
      -ky * off * (opts.hiK ?? 0.35),
      hexToRgba(applyFogColor(opts.hi, L), opts.hiA ?? 0.8),
    );
  }
  if (opts.rim !== false) {
    rimSliver(ctx, R, addPathFn, (opts.rimW ?? 2.4) * lwK, opts.rimK ?? 1);
  }
  if (opts.ink !== false) {
    ctx.beginPath();
    addPathFn(ctx);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = opts.inkColor || PALETTE.INK_BLACK;
    ctx.lineWidth = (opts.lw ?? 1) * lw;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Return a path-builder callback `ctx => void` for a tapered capsule from `a` to `b` with radii `ra`, `rb`.
 */
export function capsule(a, b, ra, rb) {
  return (ctx) => {
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    ctx.moveTo(a[0] + Math.cos(ang + Math.PI / 2) * ra, a[1] + Math.sin(ang + Math.PI / 2) * ra);
    ctx.arc(a[0], a[1], ra, ang + Math.PI / 2, ang - Math.PI / 2, false);
    ctx.arc(b[0], b[1], rb, ang - Math.PI / 2, ang + Math.PI / 2, false);
    ctx.closePath();
  };
}

/**
 * Draw additive radial glow bloom at (x, y) in current context coordinates.
 */
export function drawGlow(ctx, x, y, radius, colorHex, intensity = 0.85) {
  if (radius <= 0 || intensity <= 0.005) return;
  ctx.save();
  const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
  grad.addColorStop(0, hexToRgba(colorHex, clamp01(intensity)));
  grad.addColorStop(0.3, hexToRgba(colorHex, clamp01(intensity * 0.58)));
  grad.addColorStop(0.68, hexToRgba(colorHex, clamp01(intensity * 0.16)));
  grad.addColorStop(1, hexToRgba(colorHex, 0));

  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draw feathered ground contact shadow ellipse centered at (x, y).
 */
export function drawSoftShadow(ctx, x, y, rx, ry, alpha = 0.52, colorHex = PALETTE.INK_BLACK) {
  if (rx <= 0 || ry <= 0 || alpha <= 0.005) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const grad = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
  grad.addColorStop(0, hexToRgba(colorHex, alpha));
  grad.addColorStop(0.6, hexToRgba(colorHex, alpha * 0.45));
  grad.addColorStop(1, hexToRgba(colorHex, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function getDofBuffer(w, h) {
  const key = `${w}x${h}`;
  let buf = dofBufferCache.get(key);
  if (!buf) {
    if (dofBufferCache.size > 16) {
      dofBufferCache.delete(dofBufferCache.keys().next().value);
    }
    const canvas = createCanvas(w, h);
    buf = { canvas, ctx: canvas.getContext('2d') };
    dofBufferCache.set(key, buf);
  }
  return buf;
}

/**
 * Deterministic Depth-of-Field blur hook.
 * When dof > 0.01, renders drawFn into a cached offscreen buffer and composites with blur.
 */
export function withDofBlur(ctx, w, h, dof, drawFn) {
  const amt = clamp01(dof);
  if (amt <= 0.01) {
    drawFn(ctx);
    return;
  }

  const iw = Math.max(16, Math.round(w));
  const ih = Math.max(16, Math.round(h));
  const downscale = amt > 0.45 ? 0.5 : 0.75;
  const bw = Math.max(8, Math.round(iw * downscale));
  const bh = Math.max(8, Math.round(ih * downscale));
  const buf = getDofBuffer(bw, bh);

  buf.ctx.save();
  buf.ctx.clearRect(0, 0, bw, bh);
  buf.ctx.scale(bw / iw, bh / ih);
  drawFn(buf.ctx);
  buf.ctx.restore();

  const blurPx = Math.max(0.6, amt * 12 * downscale);
  ctx.save();
  ctx.filter = `blur(${blurPx.toFixed(2)}px)`;
  ctx.drawImage(buf.canvas, 0, 0, bw, bh, 0, 0, iw, ih);
  ctx.restore();
}

/**
 * Deterministic rain droplets and wet trickle streaks on a rectangular local surface.
 */
export function drawRainOnSurface(ctx, bounds, opts = {}) {
  const {
    t = 0,
    seed = 1,
    count = 14,
    wetness = 0.7,
    color = PALETTE.RAIN_FROZEN,
    streakLen = 14,
  } = opts;
  if (wetness <= 0.01 || count <= 0) return;

  const { x = -40, y = -40, w = 80, h = 80 } = bounds;
  const rng = mulberry32(hashSeed(seed, 'rain_surf'));

  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const px = x + rng() * w;
    const baseY = rng() * h;
    const speed = 18 + rng() * 32;
    const py = y + ((baseY + t * speed) % Math.max(1, h));
    const r = 0.9 + rng() * 1.4;
    const a = (0.25 + rng() * 0.45) * wetness;

    ctx.fillStyle = hexToRgba(color, a);
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();

    if (i % 3 === 0) {
      ctx.strokeStyle = hexToRgba(color, a * 0.65);
      ctx.lineWidth = r * 0.8;
      ctx.beginPath();
      ctx.moveTo(px, Math.max(y, py - streakLen * (0.5 + rng() * 0.6)));
      ctx.lineTo(px, py);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Compute parallax-adjusted camera transform for an environment layer.
 */
export function applyParallaxTransform(ctx, cam = {}, factor = 1.0, width = 1080, height = 1920) {
  const s = width / 1080;
  const zoom = 1 + ((cam.zoom ?? 1) - 1) * factor;
  const dx = ((cam.x ?? 0) * factor + (cam.shakeX ?? 0) * Math.min(1, factor)) * s;
  const dy = ((cam.y ?? 0) * factor + (cam.shakeY ?? 0) * Math.min(1, factor)) * s;
  const dutch = ((cam.dutchDeg ?? 0) * Math.PI) / 180;

  ctx.translate(width * 0.5 + dx, height * 0.5 + dy);
  if (Math.abs(dutch) > 1e-4) ctx.rotate(dutch);
  ctx.scale(zoom, zoom);
  ctx.translate(-width * 0.5, -height * 0.5);
}

/**
 * Render Devanagari or Latin text cleanly inside 9:16 safe margins with dark outline contrast.
 */
export function drawSafeText(ctx, text, x, y, opts = {}) {
  ensureFontsLoaded();
  const {
    s = 1,
    size = 36,
    color = PALETTE.SYSTEM_WHITE,
    strokeColor = PALETTE.INK_BLACK,
    strokeWidth = 5,
    align = 'left',
    baseline = 'alphabetic',
    devanagari = false,
    bold = true,
    maxWidth = null,
  } = opts;

  const hasDevanagari = devanagari || DEVANAGARI_RE.test(String(text ?? ''));
  const fontFam = hasDevanagari
    ? '"Noto Sans Devanagari", "Noto Sans", "DejaVu Sans", sans-serif'
    : '"Noto Sans", "Noto Sans Devanagari", "DejaVu Sans", sans-serif';
  const weight = bold ? 'bold' : 'normal';
  const px = Math.max(10, Math.round(size * s));

  ctx.save();
  ctx.font = `${weight} ${px}px ${fontFam}`;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  if (strokeWidth > 0) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = strokeWidth * s;
    if (maxWidth) ctx.strokeText(text, x, y, maxWidth);
    else ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = color;
  if (maxWidth) ctx.fillText(text, x, y, maxWidth);
  else ctx.fillText(text, x, y);
  ctx.restore();
}

export const drawTextSafe = drawSafeText;

const silhouettePool = [];

function acquireSilhouettePair(w, h) {
  let entry = silhouettePool.find((p) => !p.inUse);
  if (!entry) {
    entry = { off: null, o: null, ink: null, ic: null, w: 0, h: 0, inUse: false };
    silhouettePool.push(entry);
  }
  entry.inUse = true;
  if (!entry.off || entry.w < w || entry.h < h) {
    const nw = Math.max(entry.w, w);
    const nh = Math.max(entry.h, h);
    entry.off = createCanvas(nw, nh);
    entry.o = entry.off.getContext('2d');
    entry.ink = createCanvas(nw, nh);
    entry.ic = entry.ink.getContext('2d');
    entry.w = nw;
    entry.h = nh;
  }
  return entry;
}

/**
 * Shared silhouette outline pass for character rigs, reusing offscreen canvases
 * across frames to avoid per-frame native Skia canvas allocation spikes.
 */
export function drawSilhouettePass(c, bounds, outlineWidth, inkColor, bodyFn, fallbackOnTiny = false) {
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
  if (bw < 2 || bh < 2) {
    if (fallbackOnTiny) bodyFn(c);
    return;
  }

  const pair = acquireSilhouettePair(bw, bh);
  try {
    const { off, o, ink, ic } = pair;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.clearRect(0, 0, bw, bh);
    o.save();
    o.beginPath();
    o.rect(0, 0, bw, bh);
    o.clip();
    o.setTransform(T.a, T.b, T.c, T.d, T.e - bx, T.f - by);
    bodyFn(o);
    o.restore();

    ic.setTransform(1, 0, 0, 1, 0, 0);
    ic.globalCompositeOperation = 'source-over';
    ic.clearRect(0, 0, bw, bh);
    ic.drawImage(off, 0, 0, bw, bh, 0, 0, bw, bh);
    ic.globalCompositeOperation = 'source-in';
    ic.fillStyle = inkColor;
    ic.fillRect(0, 0, bw, bh);
    ic.globalCompositeOperation = 'source-over';

    c.save();
    try {
      c.setTransform(1, 0, 0, 1, 0, 0);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        c.drawImage(ink, 0, 0, bw, bh, bx + Math.cos(a) * outlineWidth, by + Math.sin(a) * outlineWidth, bw, bh);
      }
      c.drawImage(off, 0, 0, bw, bh, bx, by, bw, bh);
    } finally {
      c.restore();
    }
  } finally {
    pair.inUse = false;
  }
}
