/**
 * S23 (73.0–75.0 s) — CU · handheld
 * Back inside the pitch-black shop: Ser leans close beside the shutter slit,
 * one slice of cold white street light cutting across her wide eyes and cheek.
 * Zero warm light; tense handheld camera.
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
import * as serChar from '../../assets/characters/ser.mjs';
import { handheldShake, sway, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S23',
  start: 73.0,
  dur: 2.0,
  desc: 'CU handheld: Ser in pitch-black shop beside shutter slit, cold white light slice across her face.',
  captions: [],
  sfx: [
    'swelling sub-bass drone',
    'distant muffled vocoder bark through rain',
    'floodlight motor whine sweeping closer',
    'Ser faint held-breath swallow (EP01_SFX_B13)',
  ],
  vo: [],
};

const W = 1080;
const H = 1920;

function drawDarkShopInterior(ctx) {
  ctx.fillStyle = PALETTE.ECLIPSE_BLACK;
  ctx.fillRect(0, 0, W, H);

  // Barely-visible dark workshop shelves & hanging cables in deep shadow
  withCleanCtx(ctx, () => {
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = PALETTE.RAIN_BG;
    ctx.fillRect(40, 260, 290, 22);
    ctx.fillRect(60, 540, 250, 22);
    ctx.strokeStyle = PALETTE.SHOP_STEEL;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(140, 0);
    ctx.quadraticCurveTo(185, 340, 120, 680);
    ctx.stroke();
  });
}

function drawColdLightSlitOverlay(ctx, localT) {
  // Narrow cold-white beam entering from shutter slit on right, slicing across Ser's eyes & cheek
  const driftY = Math.sin(localT * 1.9) * 12;
  const pulse = 0.92 + 0.08 * Math.sin(localT * 12.0);

  withCleanCtx(ctx, () => {
    // Softly darken outside the diagonal light slit so Ser sits in deep pitch-black shadow
    ctx.fillStyle = hexToRgba(PALETTE.ECLIPSE_BLACK, 0.78);
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.moveTo(W, 600 + driftY);
    ctx.lineTo(0, 725 + driftY);
    ctx.lineTo(0, 935 + driftY);
    ctx.lineTo(W, 820 + driftY);
    ctx.closePath();
    ctx.fill('evenodd');

    // Additive feathered cold-white slit beam across her wide eyes & cheekbone
    ctx.globalCompositeOperation = 'lighter';
    const beam = ctx.createLinearGradient(W, 695 + driftY, 110, 855 + driftY);
    beam.addColorStop(0, hexToRgba(PALETTE.PURE_WHITE, 0.42 * pulse));
    beam.addColorStop(0.55, hexToRgba(PALETTE.SLIT_WHITE, 0.24 * pulse));
    beam.addColorStop(1, hexToRgba(PALETTE.SLIT_WHITE, 0));
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(W, 600 + driftY);
    ctx.lineTo(0, 725 + driftY);
    ctx.lineTo(0, 935 + driftY);
    ctx.lineTo(W, 820 + driftY);
    ctx.closePath();
    ctx.fill();

    // Soft feathered top/bottom glow around the slit edges
    const edgeGlow = ctx.createLinearGradient(0, 570 + driftY, 0, 975 + driftY);
    edgeGlow.addColorStop(0, hexToRgba(PALETTE.SLIT_WHITE, 0));
    edgeGlow.addColorStop(0.2, hexToRgba(PALETTE.SLIT_WHITE, 0.11 * pulse));
    edgeGlow.addColorStop(0.8, hexToRgba(PALETTE.SLIT_WHITE, 0.11 * pulse));
    edgeGlow.addColorStop(1, hexToRgba(PALETTE.SLIT_WHITE, 0));
    ctx.fillStyle = edgeGlow;
    ctx.fillRect(0, 570 + driftY, W, 405);

    // Floating dust motes caught inside the cold white slit beam
    const rng = mulberry32(hashSeed(2301, 's23_dust'));
    for (let i = 0; i < 20; i++) {
      const mx = 180 + rng() * 820;
      const u = (mx - 120) / (W - 120);
      const bandTop = 725 - u * 125 + driftY;
      const my = bandTop + rng() * 175 + Math.sin(localT * 1.6 + i) * 8;
      const r = 1.6 + rng() * 2.4;
      ctx.fillStyle = hexToRgba(PALETTE.SYSTEM_WHITE, (0.28 + rng() * 0.4) * pulse);
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
    }

    drawGlow(ctx, 455, 760 + driftY * 0.5, 115, PALETTE.SLIT_WHITE, 0.16 * pulse);
  });
}

function drawBenchGripFg(ctx) {
  // Subtle silhouette of steel bench edge & Ser's gripping fingers in lower foreground
  withCleanCtx(ctx, () => {
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.fillRect(0, 1595, W, 325);
    ctx.strokeStyle = hexToRgba(PALETTE.SHOP_STEEL_LIGHT, 0.32);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 1597);
    ctx.lineTo(W, 1597);
    ctx.stroke();
  });
}

export function render(ctx, localT, _frameIdx, env) {
  const shake = handheldShake(localT, 3.2, 0.95, 2302);
  const breathe = sway(localT, 2.5, 3.0, 0.35, 2303);

  withLogical1080(ctx, env, () => {
    drawDarkShopInterior(ctx);

    withCameraTransform(
      ctx,
      W,
      H,
      { x: shake.x + breathe.x, y: shake.y + breathe.y, zoom: 1.02 },
      () => {
        // Ser CU in left third, eyes wide in upper third looking right toward shutter slit
        serChar.draw(ctx, {
          x: 410,
          y: 1715,
          heightPx: 1460,
          view: 'cu',
          state: 'default',
          pose: 'stand_idle',
          expression: 'fear',
          facing: 1,
          t: localT,
          seed: 2301,
          light: {
            key: PALETTE.SLIT_WHITE,
            keyDir: [0.95, -0.15],
            keyIntensity: 0.72,
            rim: PALETTE.PURE_WHITE,
            rimSide: 'right',
            rimIntensity: 0.85,
            ambient: 0.08,
          },
        });

        drawColdLightSlitOverlay(ctx, localT);
        drawBenchGripFg(ctx);
      },
    );
  });
}
