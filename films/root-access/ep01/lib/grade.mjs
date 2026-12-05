/**
 * grade.mjs — Consistent filmic finish for ROOT ACCESS – EP01:
 * subtle edge chromatic aberration, dark-noir vignette, and deterministic seeded film grain.
 */

import { PALETTE } from '../../assets/palette.mjs';
import { hashSeed, hexToRgba, mulberry32, withCleanCtx } from '../../assets/core.mjs';

/**
 * Precomputed 256-entry mid-tone lift LUT:
 * Raises 25–60% luminance by ~10–13% while anchoring blacks near 0 and keeping highlights unclipped.
 */
const MIDTONE_LUT = (() => {
  const lut = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) {
    const u = i / 255;
    // Toe keeps deep blacks (u <= 0.02) anchored
    const t = Math.max(0, Math.min(1, (u - 0.02) / 0.12));
    const toe = t * t * (3 - 2 * t);
    const bell = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.85)), 1.3);
    const out = Math.min(1, u + 0.135 * bell * toe);
    lut[i] = Math.round(out * 255);
  }
  return lut;
})();

/**
 * Apply consistent anime-noir film grade to the frame.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width - Canvas pixel width (e.g. 1080 or 540)
 * @param {number} height - Canvas pixel height (e.g. 1920 or 960)
 * @param {number} frameIdx - Global or local frame index
 * @param {number} [seed=101]
 * @param {object} [opts] - { vignette, grain, aberration, warmTint, coolShadow, midtoneLift }
 */
export function applyGrade(ctx, width, height, frameIdx = 0, seed = 101, opts = {}) {
  const s = width / 1080;
  const {
    vignette = 0.44,
    grain = 0.052,
    aberration = 0.22,
    warmTint = 0.0,
    coolShadow = 0.03,
    midtoneLift = true,
  } = opts;

  if (midtoneLift) {
    const img = ctx.getImageData(0, 0, width, height);
    const data = img.data;
    const lut = MIDTONE_LUT;
    for (let i = 0; i < data.length; i += 4) {
      data[i] = lut[data[i]];
      data[i + 1] = lut[data[i + 1]];
      data[i + 2] = lut[data[i + 2]];
    }
    ctx.putImageData(img, 0, 0);
  }

  withCleanCtx(ctx, () => {
    // 1. Subtle cool-shadow / warm-highlight cohesion pass
    if (coolShadow > 0.005) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = hexToRgba(PALETTE.RAIN_MID, coolShadow);
      ctx.fillRect(0, 0, width, height);
    }
    if (warmTint > 0.005) {
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = hexToRgba(PALETTE.HEAT_AMBER, warmTint);
      ctx.fillRect(0, 0, width, height);
    }

    // 2. Edge chromatic aberration (cyan left / magenta right)
    if (aberration > 0.01) {
      ctx.globalCompositeOperation = 'screen';
      const edgeW = Math.round(48 * s);
      const leftG = ctx.createLinearGradient(0, 0, edgeW, 0);
      leftG.addColorStop(0, hexToRgba(PALETTE.ROOT_CYAN, aberration * 0.14));
      leftG.addColorStop(1, hexToRgba(PALETTE.ROOT_CYAN, 0));
      ctx.fillStyle = leftG;
      ctx.fillRect(0, 0, edgeW, height);

      const rightG = ctx.createLinearGradient(width - edgeW, 0, width, 0);
      rightG.addColorStop(0, hexToRgba(PALETTE.NEON_MAGENTA, 0));
      rightG.addColorStop(1, hexToRgba(PALETTE.NEON_MAGENTA, aberration * 0.14));
      ctx.fillStyle = rightG;
      ctx.fillRect(width - edgeW, 0, edgeW, height);
    }

    // 3. Dark-noir vignette
    if (vignette > 0.01) {
      ctx.globalCompositeOperation = 'source-over';
      const cx = width * 0.5;
      const cy = height * 0.5;
      const vg = ctx.createRadialGradient(
        cx,
        cy,
        Math.min(width, height) * 0.32,
        cx,
        cy,
        Math.hypot(cx, cy),
      );
      vg.addColorStop(0, hexToRgba(PALETTE.INK_BLACK, 0));
      vg.addColorStop(0.65, hexToRgba(PALETTE.INK_BLACK, vignette * 0.28));
      vg.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, vignette));
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, width, height);
    }

    // 4. Deterministic film grain
    if (grain > 0.005) {
      const rng = mulberry32(hashSeed(seed, frameIdx, 'ep01_grain'));
      const count = 420;
      for (let i = 0; i < count; i++) {
        const gx = rng() * width;
        const gy = rng() * height;
        const sz = (0.8 + rng() * 1.4) * s;
        const a = grain * (0.4 + rng() * 0.8);
        ctx.fillStyle = hexToRgba(rng() > 0.45 ? PALETTE.SYSTEM_WHITE : PALETTE.INK_BLACK, a);
        ctx.fillRect(gx, gy, sz, sz);
      }
    }
  });
}
