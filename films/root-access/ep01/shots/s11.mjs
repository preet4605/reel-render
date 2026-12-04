/**
 * S11 (32.0–36.0 s) — CU · slow sway
 * Tighter on Ser's tired eyes; warm lamp filament reflects faintly in her pupils
 * as her teasing softens into genuine curiosity.
 */

import { PALETTE } from '../../assets/palette.mjs';
import { clamp01, drawGlow, hexToRgba, withCleanCtx } from '../../assets/core.mjs';
import * as serChar from '../../assets/characters/ser.mjs';
import * as lampSwitch from '../../assets/props/lamp_switch.mjs';
import { sway, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import {
  drawShopScene,
  drawSoftVignette,
  H,
  LIGHT_WARM_SHOP,
  W,
} from './_shop_common.mjs';

export const meta = {
  id: 'S11',
  start: 32.0,
  dur: 4.0,
  desc: 'CU slow sway: Ser drops the smile, warm lamp filament in her pupils, asking Val why he never runs.',
  captions: [
    { t0: 1.20, t1: 2.95, text: 'Apna port tez kyun\nnahi chalata?' },
  ],
  sfx: ['room tone drops slightly', 'distant gutter water trickling outside'],
  vo: ['SER: Apna port tez kyun nahi chalata?'],
};

export function render(ctx, localT, _frameIdx, env) {
  const drift = sway(localT, 7, 5, 0.22, 1101);
  const t01 = clamp01(localT / meta.dur);

  withLogical1080(ctx, env, () => {
    const cam = { x: -180 + drift.x * 0.5, y: 180 + drift.y * 0.5, zoom: 1.32, shakeX: 0, shakeY: 0, dutchDeg: 0 };

    drawShopScene(ctx, { state: 'tungsten_warm', cam, t: localT, seed: 1101, skipNear: true }, () => {
      withCameraTransform(ctx, W, H, { x: drift.x, y: drift.y, zoom: 1.0 + t01 * 0.02 }, () => {
        // Ser CU: tight on tired eyes in upper third (y ≈ 620)
        serChar.draw(ctx, {
          x: 385,
          y: 3810,
          scale: 8.5,
          view: '3/4',
          state: 'default',
          pose: 'stand_idle',
          expression: 'earnest',
          facing: 1,
          t: localT,
          seed: 1101,
          light: {
            ...LIGHT_WARM_SHOP,
            keyDir: [0.65, 0.35],
            keyIntensity: 0.98,
            rim: PALETTE.ROOT_CYAN_PALE,
            rimSide: 'left',
            rimIntensity: 0.32,
          },
        });

        // Warm filament catchlight glow near Ser's eyes
        withCleanCtx(ctx, () => {
          ctx.globalCompositeOperation = 'lighter';
          drawGlow(ctx, 495, 625, 22, PALETTE.HEAT_WHITE_HOT, 0.22);
          drawGlow(ctx, 645, 625, 18, PALETTE.HEAT_AMBER, 0.18);
          drawGlow(ctx, 840, 960, 420, PALETTE.HEAT_AMBER, 0.22);
        });
      });
    });

    // Blurred foreground lamp shade edge on upper-right
    withCleanCtx(ctx, () => {
      ctx.globalAlpha = 0.85;
      lampSwitch.draw(ctx, {
        x: 960 + drift.x * 1.5,
        y: 340 + drift.y * 1.5,
        heightPx: 540,
        view: '3/4',
        state: 'on_warm',
        t: localT,
        seed: 1102,
        dof: 0.7,
      });
    });

    drawSoftVignette(ctx, 0.58);
  });
}
