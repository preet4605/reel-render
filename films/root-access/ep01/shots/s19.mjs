/**
 * S19 (61.0–64.0 s) — Macro · static
 * Ser's work-gloved fingers reach in and thumb the heavy brass toggle switch
 * on the bench lamp housing. Her thumb snaps the brass toggle downward;
 * the warm filament dies instantaneously (100% -> 0% in 1 frame on click).
 */

import { PALETTE } from '../../assets/palette.mjs';
import { clamp01, drawGlow, hexToRgba, withCleanCtx } from '../../assets/core.mjs';
import * as serChar from '../../assets/characters/ser.mjs';
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import { drawSoftVignette, H, W } from './_shop_common.mjs';

export const meta = {
  id: 'S19',
  start: 61.0,
  dur: 3.0,
  desc: 'Macro static: Ser work-gloved thumb snaps brass lamp toggle down; warm light dies in 1 frame.',
  captions: [],
  sfx: ['sharp loud metallic switch CLICK'],
  vo: [],
};

export function render(ctx, localT, _frameIdx, env) {
  const clickT = 1.65;
  const isOff = localT >= clickT;
  const reach = ease(clamp01(localT / 1.3), 'easeOutCubic');
  const snapOffset = isOff ? 18 : reach * 6;

  withLogical1080(ctx, env, () => {
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.fillRect(0, 0, W, H);

    withCameraTransform(ctx, W, H, { x: 0, y: snapOffset, zoom: 1.0 }, () => {
      // Ser's macro hand & brass toggle switch
      serChar.draw(ctx, {
        x: 540,
        y: 1390,
        heightPx: 1450,
        view: 'macro_hand_switch',
        state: 'default',
        t: localT,
        seed: 1901,
        light: isOff
          ? {
              key: PALETTE.SLIT_WHITE,
              keyDir: [-0.8, 0.4],
              keyIntensity: 0.28,
              rim: PALETTE.ROOT_CYAN_PALE,
              rimSide: 'left',
              rimIntensity: 0.2,
              ambient: 0.04,
            }
          : {
              key: PALETTE.HEAT_AMBER,
              keyDir: [0.1, -0.95],
              keyIntensity: 1.0,
              rim: PALETTE.HEAT_WHITE_HOT,
              rimSide: 'right',
              rimIntensity: 0.45,
              ambient: 0.22,
            },
      });
    });

    if (!isOff) {
      // Harsh warm tungsten highlights from bulb just above frame
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, 540, 260, 560, PALETTE.HEAT_AMBER, 0.32);
        drawGlow(ctx, 540, 520, 320, PALETTE.HEAT_WHITE_HOT, 0.14);
      });
    } else {
      // Instantaneous blackout drop in 1 frame
      withCleanCtx(ctx, () => {
        ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.82);
        ctx.fillRect(0, 0, W, H);
      });
    }

    drawSoftVignette(ctx, isOff ? 0.85 : 0.55);
  });
}
