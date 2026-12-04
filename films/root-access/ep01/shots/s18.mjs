/**
 * S18 (58.0–61.0 s) — CU · handheld
 * Val steps silently back into the darker corner beside the bench, eyes narrowed
 * toward the shutter slit; his neck port glows through the collar cut-out, and
 * the orange rings in his eyes glint faintly in the gloom.
 */

import { PALETTE } from '../../assets/palette.mjs';
import { clamp01, drawGlow, hexToRgba, withCleanCtx } from '../../assets/core.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import {
  drawLampFlickerOverlay,
  drawShopScene,
  drawSoftVignette,
  drawTremorDust,
  H,
  W,
} from './_shop_common.mjs';

export const meta = {
  id: 'S18',
  start: 58.0,
  dur: 3.0,
  desc: 'CU handheld: Val steps into shadow; neck port glows through collar cut-out; "Batti bujha."',
  captions: [
    { t0: 1.20, t1: 2.20, text: 'Batti bujha.' },
  ],
  sfx: ['low mechanical ramp-down whine outside', 'tight controlled exhale after command'],
  vo: ['VAL: Batti bujha.'],
};

export function render(ctx, localT, _frameIdx, env) {
  const t01 = clamp01(localT / meta.dur);
  const shake = handheldShake(localT, 3.0 + t01 * 1.5, 1.4, 1801);
  const stepBack = ease(clamp01(localT / 1.2), 'easeOutCubic') * 24;

  withLogical1080(ctx, env, () => {
    const cam = { x: 185 + shake.x, y: 120 + shake.y, zoom: 1.25, shakeX: 0, shakeY: 0, dutchDeg: 0 };

    drawShopScene(ctx, { state: 'silhouette_dark', cam, t: localT, seed: 1801 }, () => {
      withCameraTransform(ctx, W, H, { x: shake.x, y: shake.y, zoom: 1.0 }, () => {
        // Val CU in right third, heavy dark negative space left
        const valOpts = {
          x: 715 + stepBack,
          y: 3335,
          scale: 6.4,
          view: '3/4',
          state: 'vest',
          pose: 'stand_idle',
          expression: 'determined',
          facing: -1,
          t: localT,
          seed: 1801,
          light: {
            key: PALETTE.SLIT_WHITE,
            keyDir: [-0.85, 0.25],
            keyIntensity: 0.65,
            rim: PALETTE.ROOT_CYAN_PALE,
            rimSide: 'left',
            rimIntensity: 0.48,
            ambient: 0.10,
          },
        };
        valChar.draw(ctx, valOpts);

        const anchors = valChar.getAnchors(valOpts);
        // Neck port glowing through collar cut-out
        if (anchors?.neckPort) {
          const [nx, ny] = anchors.neckPort;
          drawGlow(ctx, nx, ny, 48, PALETTE.HEAT_ORANGE, 0.68);
          drawGlow(ctx, nx, ny, 18, PALETTE.HEAT_AMBER, 0.85);
        }
        // Subtle orange eye-ring glint in shadow
        for (const key of ['eyeL', 'eyeR']) {
          if (anchors?.[key]) {
            drawGlow(ctx, anchors[key][0], anchors[key][1], 18, PALETTE.HEAT_ORANGE, 0.36);
          }
        }
      });
    });

    // Blurred rusted pipes in fg left
    withCleanCtx(ctx, () => {
      ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.86);
      ctx.fillRect(0, 0, 92, H);
      ctx.fillStyle = hexToRgba(PALETTE.SHOP_RUST, 0.25);
      ctx.fillRect(72, 0, 14, H);
    });

    drawTremorDust(ctx, localT, { count: 24, tremor: 0.85, color: PALETTE.SLIT_WHITE, seed: 1802 });
    drawLampFlickerOverlay(ctx, localT, 0.28, 1803);
    drawSoftVignette(ctx, 0.65);
  });
}
