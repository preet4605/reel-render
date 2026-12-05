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
  withDofBlur,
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

/**
 * Draw Val's shop background scaled up, parallax-drifted (0.4x), and DOF-blurred
 * so close-up characters pop against a soft, deep set instead of a flat sharp wall.
 */
export function drawShopBgDepth(ctx, opts = {}, drawMid = null, depthOpts = {}) {
  const blur = depthOpts.blur ?? 0.55;
  const bgZoom = depthOpts.bgZoom ?? 1.26;
  const darken = depthOpts.darken ?? 0.28;
  const cam = opts.cam || { x: 0, y: 0, zoom: 1 };
  const bgCam = {
    x: (cam.x ?? 0) * 0.4,
    y: (cam.y ?? 0) * 0.4,
    zoom: 1 + ((cam.zoom ?? 1) - 1) * 0.4,
    dutchDeg: (cam.dutchDeg ?? 0) * 0.5,
  };

  withDofBlur(ctx, W, H, blur, (bctx) => {
    withCleanCtx(bctx, () => {
      bctx.translate(W * 0.5, H * 0.5);
      bctx.scale(bgZoom, bgZoom);
      bctx.translate(-W * 0.5, -H * 0.5);
      drawShopScene(bctx, { ...opts, cam: bgCam, skipNear: true, skipFg: true }, drawMid);
    });
  });

  if (darken > 0.005) {
    withCleanCtx(ctx, () => {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, hexToRgba(PALETTE.INK_BLACK, darken * 0.85));
      g.addColorStop(0.5, hexToRgba(PALETTE.INK_BLACK, darken * 0.5));
      g.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, darken * 1.15));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    });
  }
}

/**
 * Draw an out-of-focus foreground element (1.6x parallax) overlapping frame edges
 * to create cinematic depth and framing.
 * kind: 'ots_ser' | 'ots_val' | 'bench' | 'cable' | 'doorframe'
 */
export function drawBlurredForeground(ctx, kind = 'bench', opts = {}) {
  const cam = opts.cam || { x: 0, y: 0, zoom: 1 };
  const px = (cam.x ?? 0) * 1.6;
  const py = (cam.y ?? 0) * 1.6;
  const blur = opts.blur ?? 0.65;
  const side = opts.side ?? 'left';
  const t = opts.t ?? 0;

  withDofBlur(ctx, W, H, blur, (bctx) => {
    withCleanCtx(bctx, () => {
      bctx.translate(px, py);
      if (kind === 'ots_ser' || kind === 'ots_val') {
        const isLeft = side === 'left';
        const sx = isLeft ? -40 : W + 40;
        const dir = isLeft ? 1 : -1;
        bctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.92);
        bctx.beginPath();
        bctx.moveTo(sx, H + 60);
        bctx.lineTo(sx, 1380);
        bctx.quadraticCurveTo(sx + dir * 190, 1410, sx + dir * 290, 1600);
        bctx.quadraticCurveTo(sx + dir * 340, 1760, sx + dir * 310, H + 60);
        bctx.closePath();
        bctx.fill();
        // Subtle warm/cold edge catch on foreground shoulder
        const rimCol = opts.rimColor ?? PALETTE.HEAT_AMBER;
        bctx.strokeStyle = hexToRgba(rimCol, 0.28);
        bctx.lineWidth = 10;
        bctx.beginPath();
        bctx.moveTo(sx + dir * 100, 1410);
        bctx.quadraticCurveTo(sx + dir * 235, 1480, sx + dir * 305, 1680);
        bctx.stroke();
      } else if (kind === 'bench') {
        bctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.9);
        bctx.beginPath();
        bctx.moveTo(-60, H + 60);
        bctx.lineTo(-60, 1680);
        bctx.quadraticCurveTo(320, 1640, 620, 1790);
        bctx.lineTo(1140, 1840);
        bctx.lineTo(1140, H + 60);
        bctx.closePath();
        bctx.fill();
        // Out-of-focus copper spool / tool silhouette on left bench edge
        bctx.fillRect(-20, 1490, 210, 240);
      } else if (kind === 'cable') {
        const sway = Math.sin(t * 1.9) * 8;
        bctx.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.92);
        bctx.lineCap = 'round';
        bctx.lineWidth = 34;
        bctx.beginPath();
        bctx.moveTo(85, -40);
        bctx.quadraticCurveTo(145 + sway, 320, 35 + sway, 720);
        bctx.stroke();
        bctx.lineWidth = 22;
        bctx.beginPath();
        bctx.moveTo(995, -40);
        bctx.quadraticCurveTo(920 - sway, 260, 1020, 610);
        bctx.stroke();
      } else if (kind === 'doorframe') {
        bctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.94);
        bctx.fillRect(-60, -60, 210, H + 120);
      }
    });
  });
}

/**
 * Contact shadow / ambient occlusion behind character + directional scene key/rim wrap.
 */
export function drawSceneCharacterLight(ctx, opts = {}) {
  const cx = opts.x ?? W * 0.5;
  const cy = opts.y ?? H * 0.55;
  const keyColor = opts.keyColor ?? PALETTE.HEAT_AMBER;
  const keySide = opts.keySide ?? 'right';
  const rimColor = opts.rimColor ?? PALETTE.ROOT_CYAN_PALE;
  const keyAlpha = opts.keyAlpha ?? 0.22;
  const rimAlpha = opts.rimAlpha ?? 0.24;
  const aoAlpha = opts.aoAlpha ?? 0.45;

  withCleanCtx(ctx, () => {
    // Contact / ambient occlusion behind torso against background
    const ao = ctx.createRadialGradient(cx, cy + 280, 120, cx, cy + 260, 680);
    ao.addColorStop(0, hexToRgba(PALETTE.INK_BLACK, aoAlpha));
    ao.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
    ctx.fillStyle = ao;
    ctx.fillRect(0, 0, W, H);

    // Directional key light wash from lamp / slit
    ctx.globalCompositeOperation = 'lighter';
    const kx = keySide === 'left' ? W * 0.12 : W * 0.88;
    const keyGrad = ctx.createRadialGradient(kx, cy - 260, 40, kx, cy - 120, 880);
    keyGrad.addColorStop(0, hexToRgba(keyColor, keyAlpha));
    keyGrad.addColorStop(0.55, hexToRgba(keyColor, keyAlpha * 0.35));
    keyGrad.addColorStop(1, hexToRgba(keyColor, 0));
    ctx.fillStyle = keyGrad;
    ctx.fillRect(0, 0, W, H);

    // Far-edge rim glow
    const rx = keySide === 'left' ? W * 0.95 : W * 0.05;
    const rimGrad = ctx.createRadialGradient(rx, cy - 100, 20, rx, cy, 520);
    rimGrad.addColorStop(0, hexToRgba(rimColor, rimAlpha));
    rimGrad.addColorStop(1, hexToRgba(rimColor, 0));
    ctx.fillStyle = rimGrad;
    ctx.fillRect(0, 0, W, H);
  });
}

/**
 * Overlapping-action breath: head leads, shoulders follow `lagFrames` later.
 */
export function organicBreath(motion, t, { rate = 0.27, amp = 1.2, lagFrames = 3 } = {}) {
  const lead = motion.breath(t, { rate, amp });
  const lag = motion.breath(Math.max(0, t - lagFrames / 30), { rate, amp });
  return {
    headY: lead.headY,
    shoulderY: lag.shoulderY,
    chestScale: lag.chestScale,
  };
}

/**
 * Subtle organic micro-drift for living holds so characters never freeze stiffly.
 */
export function microHeadDrift(t, seed = 101, amp = 1.0) {
  const rng = mulberry32(hashSeed(seed, 'micro_drift'));
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  return {
    turn: Math.sin(t * 0.9 + p1) * 0.028 * amp,
    tilt: Math.cos(t * 0.72 + p2) * 0.022 * amp,
    x: Math.sin(t * 0.65 + p2) * 3.5 * amp,
    y: Math.cos(t * 0.8 + p1) * 2.5 * amp,
  };
}
