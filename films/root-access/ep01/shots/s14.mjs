/**
 * S14 (43.0–46.0 s) — MS · handheld
 * Val reaches down to pick up his battered tin mug from the bench, closing off
 * the subject behind routine. He lifts it, feels its lukewarm metal, sets it down.
 */

import { PALETTE } from '../../assets/palette.mjs';
import { clamp01, drawGlow, hexToRgba, withCleanCtx } from '../../assets/core.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as tinMug from '../../assets/props/tin_mug.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import {
  drawShopScene,
  drawSoftVignette,
  H,
  LIGHT_WARM_SHOP,
  W,
} from './_shop_common.mjs';

export const meta = {
  id: 'S14',
  start: 43.0,
  dur: 3.0,
  desc: 'MS handheld: Val picks up tin mug from bench, sets it back down after 1.5 s beat.',
  captions: [
    { t0: 1.80, t1: 2.95, text: 'Chai thandi ho gayi.' },
  ],
  sfx: ['soft hollow clack of tin mug', '1.5 s silence before line'],
  vo: ['VAL: Chai thandi ho gayi.'],
};

export function render(ctx, localT, _frameIdx, env) {
  const shake = handheldShake(localT, 2.5, 0.8, 1401);
  // Lift mug 0.25s..1.25s, set down 1.25s..1.75s
  let mugLift = 0;
  if (localT < 0.85) {
    mugLift = ease(clamp01((localT - 0.15) / 0.7), 'easeOutCubic') * 42;
  } else if (localT < 1.65) {
    mugLift = (1 - ease(clamp01((localT - 0.85) / 0.7), 'easeInOutQuad')) * 42;
  }

  withLogical1080(ctx, env, () => {
    const cam = { x: 120 + shake.x, y: 70 + shake.y, zoom: 1.12, shakeX: 0, shakeY: 0, dutchDeg: 0 };

    drawShopScene(ctx, { state: 'tungsten_warm', cam, t: localT, seed: 1401, skipNear: true }, () => {
      withCameraTransform(ctx, W, H, { x: shake.x, y: shake.y, zoom: 1.0 }, () => {
        // Val MS right third facing left toward bench
        valChar.draw(ctx, {
          x: 705,
          y: 1975,
          scale: 3.4,
          view: '3/4',
          state: 'vest',
          pose: 'stand_idle',
          expression: 'neutral_tired',
          facing: -1,
          t: localT,
          seed: 1401,
          light: LIGHT_WARM_SHOP,
        });

        // Bench surface edge in lower third
        withCleanCtx(ctx, () => {
          const benchGrad = ctx.createLinearGradient(0, 1290, 0, 1520);
          benchGrad.addColorStop(0, PALETTE.SHOP_STEEL);
          benchGrad.addColorStop(0.2, PALETTE.SHOP_RUST);
          benchGrad.addColorStop(1, PALETTE.INK_BLACK);
          ctx.fillStyle = benchGrad;
          ctx.fillRect(140, 1295, 760, 260);
          ctx.strokeStyle = PALETTE.INK_BLACK;
          ctx.lineWidth = 4;
          ctx.strokeRect(140, 1295, 760, 260);
        });

        // Battered tin mug on bench edge (cold_still tea)
        tinMug.draw(ctx, {
          x: 475,
          y: 1235 - mugLift,
          scale: 1.45,
          view: '3/4',
          state: 'cold_still',
          t: localT,
          seed: 1402,
          light: LIGHT_WARM_SHOP,
        });

        // Warm tungsten pool on knuckles and mug
        withCleanCtx(ctx, () => {
          ctx.globalCompositeOperation = 'lighter';
          drawGlow(ctx, 510, 1240, 260, PALETTE.HEAT_AMBER, 0.24);
        });
      });
    });

    // Blurred foreground tool rack edge on far left
    withCleanCtx(ctx, () => {
      ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.85);
      ctx.fillRect(-10, 0, 68, H);
    });

    drawSoftVignette(ctx, 0.5);
  });
}
