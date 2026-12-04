/**
 * S15 (46.0–50.0 s) — Macro · static
 * Tight on the tin mug sitting on the rusted steel bench; dark tea surface catches
 * the warm amber filament reflection. A heavy sub-bass tremor shakes the bench;
 * concentric rings ripple outward across the surface of the cold tea.
 */

import { PALETTE } from '../../assets/palette.mjs';
import { clamp01, drawGlow, hexToRgba, withCleanCtx } from '../../assets/core.mjs';
import * as tinMug from '../../assets/props/tin_mug.mjs';
import * as burntChip from '../../assets/props/burnt_chip.mjs';
import { withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import {
  drawLampFlickerOverlay,
  drawSoftVignette,
  drawTremorDust,
  H,
  LIGHT_WARM_SHOP,
  W,
} from './_shop_common.mjs';

export const meta = {
  id: 'S15',
  start: 46.0,
  dur: 4.0,
  desc: 'Macro static: tin mug on bench; sub-bass tremor sends concentric ripples across cold tea.',
  captions: [],
  sfx: ['deep low-frequency turbine thud (THOOM)', 'metallic shutter rattle', 'heavy silent tension'],
  vo: [],
};

export function render(ctx, localT, _frameIdx, env) {
  // Deep mechanical tremor bursts (strongest around 0.2..1.8s and 2.5..3.5s)
  const thud1 = Math.exp(-Math.pow((localT - 0.6) * 2.2, 2));
  const thud2 = Math.exp(-Math.pow((localT - 2.6) * 1.9, 2)) * 0.7;
  const tremorAmp = 1.5 + (thud1 + thud2) * 5.5;
  const vibX = Math.sin(localT * 52) * tremorAmp;
  const vibY = Math.cos(localT * 47) * tremorAmp * 0.65;

  withLogical1080(ctx, env, () => {
    // Dark wet steel bench background
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, PALETTE.INK_BLACK);
    bg.addColorStop(0.35, PALETTE.VAL_HOODIE_SHADOW);
    bg.addColorStop(0.7, PALETTE.SHOP_STEEL);
    bg.addColorStop(1, PALETTE.INK_BLACK);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle bench surface sheen & scratches
    withCleanCtx(ctx, () => {
      ctx.fillStyle = hexToRgba(PALETTE.SHOP_RUST, 0.28);
      ctx.fillRect(0, 720, W, 1200);
      ctx.strokeStyle = hexToRgba(PALETTE.SHOP_STEEL_LIGHT, 0.2);
      ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(80 + i * 160, 880 + (i % 2) * 90);
        ctx.lineTo(240 + i * 150, 910 + (i % 2) * 90);
        ctx.stroke();
      }
    });

    withCameraTransform(ctx, W, H, { x: vibX, y: vibY, zoom: 1.0 }, () => {
      // Burnt chip resting out-of-focus beside mug
      withCleanCtx(ctx, () => {
        ctx.globalAlpha = 0.78;
        burntChip.draw(ctx, {
          x: 195,
          y: 1210,
          scale: 1.25,
          view: '3/4',
          state: 'charred',
          t: localT,
          seed: 1502,
          dof: 0.45,
          light: LIGHT_WARM_SHOP,
        });
      });

      // Macro tin mug centered in mid-frame with cold_ripple tea surface
      tinMug.draw(ctx, {
        x: 540,
        y: 980,
        scale: 3.4,
        view: '3/4',
        state: 'cold_ripple',
        t: localT,
        seed: 1501,
        light: {
          ...LIGHT_WARM_SHOP,
          keyDir: [0.2, -0.95],
          keyIntensity: 1.0,
        },
      });

      // Overhead warm tungsten reflection pool
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, 540, 790, 420, PALETTE.HEAT_AMBER, 0.22);
      });
    });

    // Blurred foreground tool handle shadow on lower-right
    withCleanCtx(ctx, () => {
      ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.75);
      ctx.beginPath();
      ctx.ellipse(930, 1520, 260, 75, -0.35, 0, Math.PI * 2);
      ctx.fill();
    });

    drawTremorDust(ctx, localT, { count: 28, tremor: clamp01(0.45 + thud1 * 0.55), seed: 1503 });
    drawLampFlickerOverlay(ctx, localT, 0.22, 1504);
    drawSoftVignette(ctx, 0.56);
  });
}
