/**
 * satsuei.mjs — Anime compositing (satsuei) polish pass for ROOT ACCESS.
 *
 * Pure, deterministic, stateless per-frame Canvas2D compositing helpers:
 * depthHaze -> bloom -> lensFlare -> lightLeak -> chromaticAberration.
 *
 * Pipeline order:
 *   1. Draw BOOK parallax layers, 2-kage cel characters (via core.mjs `cel(..., { deep: true })`),
 *      rain/steam, and Z-DOF (`withDofBlur`).
 *   2. Run `satsueiPass(ctx, w, h, preset, { frame, seed, overrides })` BEFORE `applyGrade`.
 *   3. Run `applyGrade(ctx, w, h, frame, seed, opts)` from `films/root-access/ep01/lib/grade.mjs`
 *      (which handles vignette, film grain, edge tint aberration, warmTint, and coolShadow).
 *
 * All functions are stateless and safe for parallel frame rendering.
 */

import { createCanvas } from '../../../skill/film-studio/engine/lib/canvas.mjs';
import { PALETTE } from '../assets/palette.mjs';
import {
  clamp,
  clamp01,
  hashSeed,
  hexToRgba,
  mulberry32,
  parseHexRgb,
  withCleanCtx,
} from '../assets/core.mjs';

const scratchCache = new Map();

function acquireScratch(key, w, h) {
  const iw = Math.max(1, Math.round(w));
  const ih = Math.max(1, Math.round(h));
  const cacheKey = `${key}:${iw}x${ih}`;
  let entry = scratchCache.get(cacheKey);
  if (!entry) {
    if (scratchCache.size > 16) {
      scratchCache.delete(scratchCache.keys().next().value);
    }
    const canvas = createCanvas(iw, ih);
    entry = { canvas, ctx: canvas.getContext('2d'), w: iw, h: ih };
    scratchCache.set(cacheKey, entry);
  }
  const c = entry.ctx;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  c.filter = 'none';
  c.clearRect(0, 0, iw, ih);
  return entry;
}

/**
 * Fallback separable box blur for environments without `ctx.filter = 'blur(...)'`.
 */
function boxBlurImageData(imgData, radiusPx) {
  const r = Math.max(1, Math.round(radiusPx));
  const { width: w, height: h, data } = imgData;
  const tmp = new Uint8ClampedArray(data.length);
  const win = r * 2 + 1;

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w * 4;
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let sa = 0;
    for (let k = -r; k <= r; k++) {
      const sx = clamp(k, 0, w - 1);
      const idx = row + sx * 4;
      sr += data[idx];
      sg += data[idx + 1];
      sb += data[idx + 2];
      sa += data[idx + 3];
    }
    for (let x = 0; x < w; x++) {
      const idx = row + x * 4;
      tmp[idx] = sr / win;
      tmp[idx + 1] = sg / win;
      tmp[idx + 2] = sb / win;
      tmp[idx + 3] = sa / win;

      const addX = clamp(x + r + 1, 0, w - 1);
      const remX = clamp(x - r, 0, w - 1);
      const addIdx = row + addX * 4;
      const remIdx = row + remX * 4;
      sr += data[addIdx] - data[remIdx];
      sg += data[addIdx + 1] - data[remIdx + 1];
      sb += data[addIdx + 2] - data[remIdx + 2];
      sa += data[addIdx + 3] - data[remIdx + 3];
    }
  }

  // Vertical pass
  for (let x = 0; x < w; x++) {
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let sa = 0;
    for (let k = -r; k <= r; k++) {
      const sy = clamp(k, 0, h - 1);
      const idx = (sy * w + x) * 4;
      sr += tmp[idx];
      sg += tmp[idx + 1];
      sb += tmp[idx + 2];
      sa += tmp[idx + 3];
    }
    for (let y = 0; y < h; y++) {
      const idx = (y * w + x) * 4;
      data[idx] = sr / win;
      data[idx + 1] = sg / win;
      data[idx + 2] = sb / win;
      data[idx + 3] = sa / win;

      const addY = clamp(y + r + 1, 0, h - 1);
      const remY = clamp(y - r, 0, h - 1);
      const addIdx = (addY * w + x) * 4;
      const remIdx = (remY * w + x) * 4;
      sr += tmp[addIdx] - tmp[remIdx];
      sg += tmp[addIdx + 1] - tmp[remIdx + 1];
      sb += tmp[addIdx + 2] - tmp[remIdx + 2];
      sa += tmp[addIdx + 3] - tmp[remIdx + 3];
    }
  }
}

function prepareBloom(ctx, w, h, opts = {}) {
  const {
    threshold = 0.72,
    radius = 28,
    intensity = 0.6,
    tint = null,
    blend = 'screen',
  } = opts;

  const amt = clamp01(intensity);
  if (amt <= 0.005 || radius <= 0 || w <= 0 || h <= 0) return null;

  const step = w >= 480 ? 6 : 2;
  const bw = Math.max(4, Math.floor(w / step));
  const bh = Math.max(4, Math.floor(h / step));

  const extract = acquireScratch('bloom_extract', bw, bh);
  const img = extract.ctx.createImageData(bw, bh);
  const d = img.data;
  const thr = clamp(threshold, 0, 0.99);
  const invSpan = 1 / Math.max(0.01, 1 - thr);
  const [tr, tg, tb] = tint ? parseHexRgb(tint) : [255, 255, 255];
  const rk = tr / 255;
  const gk = tg / 255;
  const bk = tb / 255;

  const iw = Math.round(w);
  const ih = Math.round(h);
  if (typeof ctx.canvas?.data === 'function' && ctx.canvas.width === iw && ctx.canvas.height === ih) {
    const src = ctx.canvas.data();
    for (let by = 0; by < bh; by++) {
      const sy = by * step;
      const srcRow = sy * iw * 4;
      const dstRow = by * bw * 4;
      for (let bx = 0; bx < bw; bx++) {
        const si = srcRow + bx * step * 4;
        const di = dstRow + bx * 4;
        const r = src[si];
        const g = src[si + 1];
        const b = src[si + 2];
        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        if (lum <= thr) {
          d[di] = 0;
          d[di + 1] = 0;
          d[di + 2] = 0;
          d[di + 3] = 0;
        } else {
          const k = (lum - thr) * invSpan;
          d[di] = Math.min(255, r * k * rk);
          d[di + 1] = Math.min(255, g * k * gk);
          d[di + 2] = Math.min(255, b * k * bk);
          d[di + 3] = 255;
        }
      }
    }
  } else {
    extract.ctx.drawImage(ctx.canvas, 0, 0, bw, bh);
    const fallbackImg = extract.ctx.getImageData(0, 0, bw, bh);
    const fd = fallbackImg.data;
    for (let i = 0; i < fd.length; i += 4) {
      const r = fd[i];
      const g = fd[i + 1];
      const b = fd[i + 2];
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      if (lum <= thr) {
        fd[i] = 0;
        fd[i + 1] = 0;
        fd[i + 2] = 0;
        fd[i + 3] = 0;
      } else {
        const k = (lum - thr) * invSpan;
        fd[i] = Math.min(255, r * k * rk);
        fd[i + 1] = Math.min(255, g * k * gk);
        fd[i + 2] = Math.min(255, b * k * bk);
        fd[i + 3] = 255;
      }
    }
    d.set(fd);
  }
  extract.ctx.putImageData(img, 0, 0);

  const blurPx = Math.max(1, radius / step);
  const blurred = acquireScratch('bloom_blur', bw, bh);
  if (typeof blurred.ctx.filter === 'string') {
    blurred.ctx.filter = `blur(${blurPx.toFixed(2)}px)`;
    blurred.ctx.drawImage(extract.canvas, 0, 0);
    blurred.ctx.filter = 'none';
  } else {
    boxBlurImageData(img, blurPx);
    blurred.ctx.putImageData(img, 0, 0);
  }

  return { canvas: blurred.canvas, bw, bh, amt, blend };
}

function compositeBloom(ctx, w, h, prepared) {
  if (!prepared) return;
  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = prepared.blend === 'lighter' ? 'lighter' : 'screen';
    ctx.globalAlpha = prepared.amt;
    ctx.drawImage(prepared.canvas, 0, 0, prepared.bw, prepared.bh, 0, 0, w, h);
  });
}

/**
 * Use when: Making emissives (neon, Val's cyan root lines, sparks, floodlights) glow across dark anime frames.
 *
 * Extracts bright pixels above `threshold` at downscaled resolution, blurs them, and
 * composites them back onto `ctx` with `'screen'` or `'lighter'`.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {object} [opts]
 * @param {number} [opts.threshold=0.72] - Luminance cutoff in [0, 1]
 * @param {number} [opts.radius=28] - Blur radius in full-res pixels
 * @param {number} [opts.intensity=0.6] - Bloom composite strength in [0, 1]
 * @param {string} [opts.tint] - Optional hex tint multiplied onto extracted bloom
 * @param {'screen'|'lighter'} [opts.blend='screen'] - Composite mode
 */
export function bloom(ctx, w, h, opts = {}) {
  const prepared = prepareBloom(ctx, w, h, opts);
  compositeBloom(ctx, w, h, prepared);
}

/**
 * Use when: Adding a slow-drifting motivated warm or cyan edge light leak across a shot.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {object} [opts]
 * @param {string} [opts.color=PALETTE.HEAT_AMBER]
 * @param {number} [opts.angle=0.35] - Edge angle in radians
 * @param {number} [opts.strength=0.28] - Opacity in [0, 1]
 * @param {number} [opts.frame=0] - Frame index for deterministic slow drift
 * @param {number} [opts.seed=1] - Deterministic seed
 */
export function lightLeak(ctx, w, h, opts = {}) {
  const {
    color = PALETTE.HEAT_AMBER,
    angle = 0.35,
    strength = 0.28,
    frame = 0,
    seed = 1,
  } = opts;

  const amt = clamp01(strength);
  if (amt <= 0.005 || w <= 0 || h <= 0) return;

  const rng = mulberry32(hashSeed(seed, 'satsuei_light_leak'));
  const phase = rng() * Math.PI * 2;
  const drift = Math.sin(frame * 0.035 + phase) * 0.14;
  const effAngle = angle + drift;

  const cx = w * 0.5;
  const cy = h * 0.5;
  const edgeX = cx + Math.cos(effAngle) * w * 0.52;
  const edgeY = cy + Math.sin(effAngle) * h * 0.52;
  const reach = Math.max(w, h) * 0.78;

  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'screen';
    const grad = ctx.createRadialGradient(edgeX, edgeY, 0, edgeX, edgeY, reach);
    grad.addColorStop(0, hexToRgba(color, amt));
    grad.addColorStop(0.45, hexToRgba(color, amt * 0.42));
    grad.addColorStop(1, hexToRgba(color, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
}

/**
 * Use when: Applying radial R/B channel separation for 2-4 frames on heavy impacts or root surges.
 *
 * Shifts red outward from `focus` and blue inward toward `focus`, proportional to distance.
 * Returns immediately as an exact no-op when `px` is 0.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {object} [opts]
 * @param {number} [opts.px=3] - Max edge channel offset in pixels (0 = no-op)
 * @param {{x: number, y: number}} [opts.focus] - Focal center with 0 offset (defaults to frame center)
 */
export function chromaticAberration(ctx, w, h, opts = {}) {
  const { px = 3, focus = null } = opts;
  if (!Number.isFinite(px) || Math.abs(px) < 1e-4 || w <= 0 || h <= 0) return;

  const iw = Math.round(w);
  const ih = Math.round(h);
  const fx = focus?.x ?? iw * 0.5;
  const fy = focus?.y ?? ih * 0.5;
  const maxD = Math.max(1, Math.hypot(Math.max(fx, iw - fx), Math.max(fy, ih - fy)));
  const k = px / maxD;

  let srcBytes;
  if (typeof ctx.canvas?.data === 'function' && ctx.canvas.width === iw && ctx.canvas.height === ih) {
    srcBytes = ctx.canvas.data();
  } else {
    srcBytes = ctx.getImageData(0, 0, iw, ih).data;
  }

  const src = new Uint32Array(srcBytes.buffer, srcBytes.byteOffset, srcBytes.byteLength >>> 2);
  const dstImg = ctx.createImageData(iw, ih);
  const dst = new Uint32Array(dstImg.data.buffer, dstImg.data.byteOffset, dstImg.data.byteLength >>> 2);
  dst.set(src);

  // Skip the inner region around focus where |offset| < 0.5 px (no integer pixel shift).
  const halfDead = 0.5 / Math.abs(k);
  const xStart = Math.max(0, Math.floor(fx - halfDead));
  const xEnd = Math.min(iw, Math.ceil(fx + halfDead));
  const yStart = Math.max(0, Math.floor(fy - halfDead));
  const yEnd = Math.min(ih, Math.ceil(fy + halfDead));
  const maxX = iw - 1;
  const maxY = ih - 1;

  for (let y = 0; y < ih; y++) {
    const dy = (y - fy) * k;
    let ry = (y - dy) | 0;
    if (ry < 0) ry = 0;
    else if (ry > maxY) ry = maxY;
    let by = (y + dy) | 0;
    if (by < 0) by = 0;
    else if (by > maxY) by = maxY;

    const row = y * iw;
    const rRow = ry * iw;
    const bRow = by * iw;
    const yInDead = y >= yStart && y < yEnd;

    if (yInDead) {
      for (let x = 0; x < xStart; x++) {
        const dx = (x - fx) * k;
        let rx = (x - dx) | 0;
        if (rx < 0) rx = 0;
        else if (rx > maxX) rx = maxX;
        let bx = (x + dx) | 0;
        if (bx < 0) bx = 0;
        else if (bx > maxX) bx = maxX;
        dst[row + x] =
          (src[row + x] & 0xff00ff00) |
          (src[rRow + rx] & 0x000000ff) |
          (src[bRow + bx] & 0x00ff0000);
      }
      for (let x = xEnd; x < iw; x++) {
        const dx = (x - fx) * k;
        let rx = (x - dx) | 0;
        if (rx < 0) rx = 0;
        else if (rx > maxX) rx = maxX;
        let bx = (x + dx) | 0;
        if (bx < 0) bx = 0;
        else if (bx > maxX) bx = maxX;
        dst[row + x] =
          (src[row + x] & 0xff00ff00) |
          (src[rRow + rx] & 0x000000ff) |
          (src[bRow + bx] & 0x00ff0000);
      }
    } else {
      for (let x = 0; x < iw; x++) {
        const dx = (x - fx) * k;
        let rx = (x - dx) | 0;
        if (rx < 0) rx = 0;
        else if (rx > maxX) rx = maxX;
        let bx = (x + dx) | 0;
        if (bx < 0) bx = 0;
        else if (bx > maxX) bx = maxX;
        dst[row + x] =
          (src[row + x] & 0xff00ff00) |
          (src[rRow + rx] & 0x000000ff) |
          (src[bRow + bx] & 0x00ff0000);
      }
    }
  }

  ctx.putImageData(dstImg, 0, 0);
}

/**
 * Use when: Adding an anamorphic streak and ghost discs on Val's ignition or overhead floodlights.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} [opts]
 * @param {number} [opts.x=540]
 * @param {number} [opts.y=420]
 * @param {string} [opts.color=PALETTE.ROOT_CYAN]
 * @param {number} [opts.intensity=0.7]
 * @param {number} [opts.angle=0] - Streak tilt in radians (0 = horizontal anamorphic)
 */
export function lensFlare(ctx, opts = {}) {
  const cw = ctx.canvas?.width ?? 1080;
  const ch = ctx.canvas?.height ?? 1920;
  const {
    x = cw * 0.5,
    y = ch * 0.28,
    color = PALETTE.ROOT_CYAN,
    intensity = 0.7,
    angle = 0,
  } = opts;

  const amt = clamp01(intensity);
  if (amt <= 0.005) return;

  const s = cw / 1080;

  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'screen';

    // 1. Core glow
    const coreR = 130 * s;
    const coreG = ctx.createRadialGradient(x, y, 0, x, y, coreR);
    coreG.addColorStop(0, hexToRgba(PALETTE.PURE_WHITE, amt * 0.75));
    coreG.addColorStop(0.25, hexToRgba(color, amt * 0.48));
    coreG.addColorStop(1, hexToRgba(color, 0));
    ctx.fillStyle = coreG;
    ctx.beginPath();
    ctx.arc(x, y, coreR, 0, Math.PI * 2);
    ctx.fill();

    // 2. Anamorphic horizontal streak
    ctx.save();
    ctx.translate(x, y);
    if (Math.abs(angle) > 1e-4) ctx.rotate(angle);
    const halfLen = cw * 0.65;
    const halfH = 14 * s;
    const streakG = ctx.createLinearGradient(-halfLen, 0, halfLen, 0);
    streakG.addColorStop(0, hexToRgba(color, 0));
    streakG.addColorStop(0.35, hexToRgba(color, amt * 0.25));
    streakG.addColorStop(0.5, hexToRgba(PALETTE.PURE_WHITE, amt * 0.72));
    streakG.addColorStop(0.65, hexToRgba(color, amt * 0.25));
    streakG.addColorStop(1, hexToRgba(color, 0));
    ctx.fillStyle = streakG;
    ctx.beginPath();
    ctx.ellipse(0, 0, halfLen, halfH, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. Ghost discs along the axis through canvas centre
    const cx = cw * 0.5;
    const cy = ch * 0.5;
    const vx = cx - x;
    const vy = cy - y;
    const ghosts = [
      { t: 0.45, r: 26 * s, a: 0.22, col: color },
      { t: 0.82, r: 44 * s, a: 0.14, col: PALETTE.SYSTEM_WHITE },
      { t: 1.32, r: 18 * s, a: 0.24, col: color },
      { t: 1.72, r: 62 * s, a: 0.1, col: color },
    ];
    for (const g of ghosts) {
      const gx = x + vx * g.t;
      const gy = y + vy * g.t;
      const gg = ctx.createRadialGradient(gx, gy, g.r * 0.2, gx, gy, g.r);
      gg.addColorStop(0, hexToRgba(g.col, amt * g.a * 0.5));
      gg.addColorStop(0.75, hexToRgba(g.col, amt * g.a));
      gg.addColorStop(1, hexToRgba(g.col, 0));
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(gx, gy, g.r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/**
 * Use when: Layering atmospheric distance fog across a finished scene before bloom.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {object} [opts]
 * @param {string} [opts.color=PALETTE.RAIN_BG]
 * @param {number} [opts.strength=0.35]
 * @param {number} [opts.horizonY] - Y coordinate of peak mist density (defaults to 0.62 * h)
 */
export function depthHaze(ctx, w, h, opts = {}) {
  const {
    color = PALETTE.RAIN_BG,
    strength = 0.35,
    horizonY = h * 0.62,
  } = opts;

  const amt = clamp01(strength);
  if (amt <= 0.005 || w <= 0 || h <= 0) return;

  const hy = clamp(horizonY / Math.max(1, h), 0.1, 0.9);
  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'source-over';
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, hexToRgba(color, amt * 0.32));
    grad.addColorStop(hy, hexToRgba(color, amt));
    grad.addColorStop(1, hexToRgba(color, amt * 0.15));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
}

/**
 * Use when: Applying a 2-kage (two-tone) shadow overlay to an arbitrary shape `drawFn(ctx)`.
 * Note: For character and prop cel paths, prefer `cel(ctx, R, addPathFn, baseHex, shadowHex, { deep: true })`
 * and `celShadeFill(...)` in `films/root-access/assets/core.mjs`, which already implement 1-kage + 2-kage shading.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {(ctx: CanvasRenderingContext2D) => void} drawFn - Path builder defining the silhouette
 * @param {object} [opts]
 * @param {string} [opts.shadow1=PALETTE.RAIN_MID] - Primary 1-kage shadow color
 * @param {string} [opts.shadow2=PALETTE.INK_BLACK] - Deeper 2-kage crevice shadow color
 * @param {[number, number]} [opts.lightDir=[-0.65, -0.75]] - Incoming key light vector
 * @param {number} [opts.offset=10] - Shadow band offset in pixels
 */
export function shadeLayer(ctx, drawFn, opts = {}) {
  const {
    shadow1 = PALETTE.RAIN_MID,
    shadow2 = PALETTE.INK_BLACK,
    lightDir = [-0.65, -0.75],
    offset = 10,
  } = opts;

  const kl = Math.hypot(lightDir[0], lightDir[1]) || 1;
  const kx = lightDir[0] / kl;
  const ky = lightDir[1] / kl;

  const bands = [
    { dx: kx * offset, dy: ky * offset, style: hexToRgba(shadow1, 0.45) },
    { dx: kx * offset * 2.1, dy: ky * offset * 2.1, style: hexToRgba(shadow2, 0.34) },
  ];

  withCleanCtx(ctx, () => {
    for (const band of bands) {
      ctx.save();
      ctx.beginPath();
      drawFn(ctx);
      ctx.clip();
      ctx.beginPath();
      ctx.rect(-1e4, -1e4, 2e4, 2e4);
      ctx.translate(band.dx, band.dy);
      drawFn(ctx);
      ctx.fillStyle = band.style;
      ctx.fill('evenodd');
      ctx.restore();
    }
  });
}

/**
 * Use when: Inspecting or customizing the built-in named satsuei compositing presets.
 */
export const SATSUEI_PRESETS = Object.freeze({
  shop_night: {
    haze: { color: PALETTE.SHOP_RUST, strength: 0.24 },
    bloom: { threshold: 0.72, radius: 26, intensity: 0.52, tint: PALETTE.HEAT_AMBER },
    flare: { x: 260, y: 340, color: PALETTE.HEAT_AMBER, intensity: 0.35, angle: 0.04 },
    leak: { color: PALETTE.HEAT_AMBER, angle: -0.45, strength: 0.22 },
    aberration: { px: 0 },
  },
  alley_rain: {
    haze: { color: PALETTE.RAIN_BG, strength: 0.34 },
    bloom: { threshold: 0.7, radius: 28, intensity: 0.6, tint: PALETTE.ROOT_CYAN_PALE },
    flare: { x: 820, y: 280, color: PALETTE.SYSTEM_WHITE, intensity: 0.38, angle: 0 },
    leak: { color: PALETTE.NEON_MAGENTA, angle: 0.35, strength: 0.18 },
    aberration: { px: 0 },
  },
  iden_reveal: {
    haze: { color: PALETTE.SPIRE_NAVY, strength: 0.3 },
    bloom: { threshold: 0.74, radius: 24, intensity: 0.58, tint: PALETTE.SYSTEM_WHITE },
    flare: { x: 540, y: 420, color: PALETTE.SYSTEM_WHITE, intensity: 0.68, angle: 0 },
    leak: { color: PALETTE.WARDEN_RED, angle: 2.8, strength: 0.16 },
    aberration: { px: 0 },
  },
  root_ignition: {
    haze: { color: PALETTE.RAIN_BG, strength: 0.28 },
    bloom: { threshold: 0.66, radius: 34, intensity: 0.78, tint: PALETTE.ROOT_CYAN },
    flare: { x: 540, y: 620, color: PALETTE.ROOT_CYAN, intensity: 0.85, angle: -0.05 },
    leak: { color: PALETTE.ROOT_CYAN_PALE, angle: -2.4, strength: 0.26 },
    aberration: { px: 0 },
  },
  title: {
    haze: { color: PALETTE.RAIN_BG, strength: 0.38 },
    bloom: { threshold: 0.68, radius: 30, intensity: 0.65, tint: PALETTE.HEAT_ORANGE },
    flare: { x: 540, y: 500, color: PALETTE.HEAT_AMBER, intensity: 0.55, angle: 0 },
    leak: { color: PALETTE.HEAT_ORANGE, angle: 0.5, strength: 0.24 },
    aberration: { px: 0 },
  },
});

/**
 * Use when: Running the full satsuei compositing pass on a finished 1080x1920 frame BEFORE `applyGrade`.
 *
 * Applies stages in strict anime compositing order:
 * `depthHaze -> bloom -> lensFlare -> lightLeak -> chromaticAberration`.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {'shop_night'|'alley_rain'|'iden_reveal'|'root_ignition'|'title'} [preset='alley_rain']
 * @param {object} [opts]
 * @param {number} [opts.frame=0]
 * @param {number} [opts.seed=1]
 * @param {object} [opts.overrides] - Optional per-stage overrides: `{ haze, bloom, flare, leak, aberration }`
 */
export function satsueiPass(ctx, w, h, preset = 'alley_rain', opts = {}) {
  const cfg = SATSUEI_PRESETS[preset];
  if (!cfg) {
    throw new Error(`Unknown satsuei preset: "${preset}". Expected one of: ${Object.keys(SATSUEI_PRESETS).join(', ')}`);
  }

  const { frame = 0, seed = 1, overrides = {} } = opts;
  const sx = w / 1080;
  const sy = h / 1920;

  // Extract bloom from pre-haze emissives so Skia doesn't flush depthHaze's gradient mid-pass,
  // then composite strictly in order: haze -> bloom -> flare -> leak -> aberration.
  const preparedBloom = prepareBloom(ctx, w, h, { ...cfg.bloom, ...overrides.bloom });
  depthHaze(ctx, w, h, { ...cfg.haze, ...overrides.haze });
  compositeBloom(ctx, w, h, preparedBloom);
  lensFlare(ctx, {
    ...cfg.flare,
    x: (overrides.flare?.x ?? cfg.flare.x * sx),
    y: (overrides.flare?.y ?? cfg.flare.y * sy),
    ...overrides.flare,
  });
  lightLeak(ctx, w, h, { ...cfg.leak, frame, seed, ...overrides.leak });
  chromaticAberration(ctx, w, h, { ...cfg.aberration, ...overrides.aberration });
}
