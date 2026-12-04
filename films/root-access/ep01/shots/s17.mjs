/**
 * S17 (54.0–58.0 s) — MCU · slow sway
 * Ser stares toward the iron shutter, every trace of humor gone; cold white bounce
 * from the shutter slit under-lights her jaw against the warm bench glow behind.
 * Ser slowly slides off the stool, eyes locked on the glowing gap.
 */

import { PALETTE } from '../../assets/palette.mjs';
import { clamp01, drawGlow, hexToRgba, withCleanCtx } from '../../assets/core.mjs';
import * as serChar from '../../assets/characters/ser.mjs';
import { ease, handheldShake, sway, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import {
  drawLampFlickerOverlay,
  drawShopScene,
  drawSoftVignette,
  drawTremorDust,
  drawUnderShutterBeam,
  H,
  LIGHT_COLD_SHUTTER,
  W,
} from './_shop_common.mjs';

export const meta = {
  id: 'S17',
  start: 54.0,
  dur: 4.0,
  desc: 'MCU slow sway: Ser slides off stool staring at shutter slit under cold-white bounce.',
  captions: [
    { t0: 0.90, t1: 2.75, text: 'Ye thaane wale nahi…' },
    { t0: 2.85, t1: 3.90, text: 'upar ke hain.' },
  ],
  sfx: ['turbine whine cuts into heavy metallic ground lock (KLUNK)', 'sharp quiet intake of breath'],
  vo: ['SER: Ye thaane wale nahi… upar ke hain.'],
};

export function render(ctx, localT, _frameIdx, env) {
  const t01 = clamp01(localT / meta.dur);
  const drift = sway(localT, 6, 4, 0.26, 1701);
  const shake = handheldShake(localT, 2.2, 2.2, 1701);
  const slideDown = ease(clamp01(localT / 1.8), 'easeInOutQuad') * 36;

  withLogical1080(ctx, env, () => {
    const cam = { x: -120 + drift.x + shake.x, y: 90 + drift.y + shake.y, zoom: 1.15, shakeX: 0, shakeY: 0, dutchDeg: 0 };

    drawShopScene(ctx, { state: 'blackout_slit', cam, t: localT, seed: 1701 }, () => {
      withCameraTransform(ctx, W, H, { x: drift.x + shake.x, y: drift.y + shake.y, zoom: 1.0 }, () => {
        drawUnderShutterBeam(ctx, localT, 0.52, 0.9);
        // Ser MCU left third looking toward shutter off-frame right
        serChar.draw(ctx, {
          x: 375,
          y: 2295 + slideDown,
          scale: 4.5,
          view: '3/4',
          state: 'default',
          pose: 'stand_idle',
          expression: 'fear',
          facing: 1,
          t: localT,
          seed: 1701,
          light: {
            ...LIGHT_COLD_SHUTTER,
            keyDir: [0.85, 0.55], // cold white under-lighting from shutter slit
            rim: PALETTE.HEAT_AMBER,
            rimSide: 'left',
            rimIntensity: 0.52,
          },
        });

        // Cold white under-glow from shutter slit + warm tungsten behind
        withCleanCtx(ctx, () => {
          ctx.globalCompositeOperation = 'lighter';
          drawGlow(ctx, 780, 1280, 380, PALETTE.SLIT_WHITE, 0.24);
          drawGlow(ctx, 180, 740, 280, PALETTE.HEAT_AMBER, 0.16);
        });
      });
    });

    drawTremorDust(ctx, localT, { count: 30, tremor: 0.78, color: PALETTE.SLIT_WHITE, seed: 1702 });
    drawLampFlickerOverlay(ctx, localT, 0.26, 1703);
    drawSoftVignette(ctx, 0.58);
  });
}
