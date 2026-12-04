/**
 * S16 (50.0–54.0 s) — MWS · static
 * Both Val and Ser freeze in place across the workshop. Underneath the closed
 * corrugated iron shutter, a stark cold-white beam leaks across the oily floor.
 * Dust motes quiver in the cold white light creeping across the floor.
 */

import { PALETTE } from '../../assets/palette.mjs';
import { clamp01 } from '../../assets/core.mjs';
import * as serChar from '../../assets/characters/ser.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as valsShop from '../../assets/envs/vals_shop.mjs';
import { handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import {
  drawLampFlickerOverlay,
  drawShopScene,
  drawSoftVignette,
  drawTremorDust,
  drawUnderShutterBeam,
  H,
  LIGHT_WARM_SHOP,
  W,
} from './_shop_common.mjs';

export const meta = {
  id: 'S16',
  start: 50.0,
  dur: 4.0,
  desc: 'MWS static: Val and Ser freeze; cold-white beam slices under shutter across oily floor.',
  captions: [],
  sfx: ['deep hover-turbine hum whining down', 'hydraulic hiss', 'rain hissing on hot thrusters'],
  vo: [],
};

export function render(ctx, localT, _frameIdx, env) {
  const t01 = clamp01(localT / meta.dur);
  const shake = handheldShake(localT, 1.8 + t01 * 2.5, 1.8, 1601);
  const anchors = valsShop.getAnchors(W, H);

  withLogical1080(ctx, env, () => {
    const cam = { x: shake.x, y: shake.y, zoom: 1.0, shakeX: 0, shakeY: 0, dutchDeg: 0 };

    drawShopScene(ctx, { state: 'tungsten_warm', cam, t: localT, seed: 1601 }, () => {
      withCameraTransform(ctx, W, H, { x: shake.x, y: shake.y, zoom: 1.0 }, () => {
        // Cold-white under-shutter beam creeping across floor between them
        drawUnderShutterBeam(ctx, localT, 0.95, 0.25 + t01 * 0.75);

        // Ser frozen on left
        serChar.draw(ctx, {
          x: anchors.serSpot.x,
          y: anchors.serSpot.y + 30,
          scale: 2.05,
          view: '3/4',
          state: 'default',
          pose: 'stand_idle',
          expression: 'alarmed',
          facing: 1,
          t: 0.2,
          seed: 1601,
          light: {
            ...LIGHT_WARM_SHOP,
            rim: PALETTE.SLIT_WHITE,
            rimSide: 'left',
            rimIntensity: 0.55,
          },
        });

        // Val frozen on right
        valChar.draw(ctx, {
          x: anchors.valSpot.x + 15,
          y: anchors.valSpot.y + 25,
          scale: 1.98,
          view: '3/4',
          state: 'vest',
          pose: 'stand_idle',
          expression: 'focused',
          facing: -1,
          t: 0.2,
          seed: 1602,
          light: {
            ...LIGHT_WARM_SHOP,
            rim: PALETTE.SLIT_WHITE,
            rimSide: 'left',
            rimIntensity: 0.5,
          },
        });
      });
    });

    drawTremorDust(ctx, localT, { count: 36, tremor: 0.72, color: PALETTE.SLIT_WHITE, seed: 1603 });
    drawLampFlickerOverlay(ctx, localT, 0.25, 1604);
    drawSoftVignette(ctx, 0.5);
  });
}
