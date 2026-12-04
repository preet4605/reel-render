/**
 * _shop_common.mjs — Shared shop interior composition, lighting, tremor,
 * dust, and shutter-beam helpers for EP01 shots S10–S20.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hashSeed,
  hexToRgba,
  mulberry32,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as valsShop from '../../assets/envs/vals_shop.mjs';

export const W = 1080;
export const H = 1920;

export const LIGHT_WARM_SHOP = Object.freeze({
  key: PALETTE.HEAT_AMBER,
  keyDir: [0.55, -0.75],
  keyIntensity: 0.92,
  rim: PALETTE.ROOT_CYAN,
  rimSide: 'left',
  rimIntensity: 0.25,
  ambient: 0.26,
});

export const LIGHT_COLD_SHUTTER = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [-0.8, 0.35],
  keyIntensity: 0.85,
  rim: PALETTE.HEAT_AMBER,
  rimSide: 'right',
  rimIntensity: 0.45,
  ambient: 0.16,
});

/**
 * Draw Val's shop parallax layers with a callback for midground characters/props
 * rendered behind the foreground hanging cables and dust motes.
 */
export function drawShopScene(ctx, opts = {}, drawMid = null) {
  const shopOpts = {
    width: W,
    height: H,
    view: 'interior',
    state: opts.state || 'tungsten_warm',
    pose: opts.pose || 'cam_center',
    cam: opts.cam,
    t: opts.t ?? 0,
    seed: opts.seed ?? 101,
  };

  valsShop.drawLayer(ctx, 'sky', shopOpts);
  valsShop.drawLayer(ctx, 'far', shopOpts);
  valsShop.drawLayer(ctx, 'mid', shopOpts);

  if (typeof drawMid === 'function') {
    drawMid(ctx);
  }

  if (!opts.skipNear) {
    valsShop.drawLayer(ctx, 'near', shopOpts);
  }
  if (!opts.skipFg) {
    valsShop.drawLayer(ctx, 'fg', shopOpts);
  }
}

/**
 * Cold-white beam slicing underneath the closed corrugated iron shutter across the oily floor.
 */
export function drawUnderShutterBeam(ctx, t, opts = {}) {
  const intensity = opts.intensity ?? 1.0;
  const progress = clamp01(opts.progress ?? 1.0);
  const yFloor = opts.yFloor ?? 1235;
  const flicker = 0.92 + 0.08 * Math.sin(t * 7.3);

  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    const xEnd = 180 + progress * 760;
    const g = ctx.createLinearGradient(140, yFloor, xEnd, yFloor + 240);
    g.addColorStop(0, hexToRgba(PALETTE.SLIT_WHITE, 0.72 * intensity * flicker));
    g.addColorStop(0.35, hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.34 * intensity * flicker));
    g.addColorStop(1, hexToRgba(PALETTE.SLIT_WHITE, 0));

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(155, yFloor - 6);
    ctx.lineTo(540, yFloor - 10);
    ctx.lineTo(xEnd + 160, yFloor + 320);
    ctx.lineTo(40, yFloor + 280);
    ctx.closePath();
    ctx.fill();

    // Sharp glowing slit line at shutter bottom
    ctx.strokeStyle = hexToRgba(PALETTE.SLIT_WHITE, 0.92 * intensity * flicker);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(155, yFloor - 6);
    ctx.lineTo(540, yFloor - 10);
    ctx.stroke();

    drawGlow(ctx, 350, yFloor - 8, 130, PALETTE.SLIT_WHITE, 0.35 * intensity * flicker);
  });
}

/**
 * Quivering or falling dust motes during mechanical tremors (S15–S19).
 */
export function drawTremorDust(ctx, t, opts = {}) {
  const count = opts.count ?? 32;
  const tremor = clamp01(opts.tremor ?? 0.6);
  const color = opts.color ?? PALETTE.HEAT_WHITE_HOT;
  const seed = opts.seed ?? 404;
  const rng = mulberry32(hashSeed(seed, 'tremor_dust'));

  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < count; i++) {
      const bx = (0.08 + rng() * 0.84) * W;
      const by = (0.06 + rng() * 0.82) * H;
      const fallSpeed = 28 + rng() * 65 * tremor;
      const jitter = Math.sin(t * (18 + rng() * 14) + i * 2.1) * (4 + 10 * tremor);
      const x = bx + jitter;
      const y = (by + t * fallSpeed) % (H * 0.92);
      const r = 1.6 + rng() * 3.0;
      const a = (0.22 + rng() * 0.38) * (0.5 + 0.5 * tremor);

      ctx.fillStyle = hexToRgba(color, a);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/**
 * Subtle overhead tube-light / bench-lamp flicker during tremor beats.
 */
export function drawLampFlickerOverlay(ctx, t, strength = 0.25, seed = 505) {
  const pulse =
    Math.sin(t * 27.0 + seed) * 0.5 +
    Math.sin(t * 43.0 + seed * 1.7) * 0.35 +
    Math.sin(t * 7.0) * 0.15;
  if (pulse > 0.38) {
    withCleanCtx(ctx, () => {
      ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, clamp01((pulse - 0.38) * 1.6) * strength);
      ctx.fillRect(0, 0, W, H);
    });
  }
}

/**
 * Soft vignette darkening for dramatic focus on characters in close-ups.
 */
export function drawSoftVignette(ctx, alpha = 0.55) {
  withCleanCtx(ctx, () => {
    const g = ctx.createRadialGradient(W * 0.5, H * 0.44, W * 0.25, W * 0.5, H * 0.5, H * 0.65);
    g.addColorStop(0, hexToRgba(PALETTE.INK_BLACK, 0));
    g.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, alpha));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  });
}
