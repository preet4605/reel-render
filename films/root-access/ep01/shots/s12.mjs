/**
 * S12 (36.0–39.0 s) — MCU · slow push-in (emotional low 1/5, 2 s silent pause)
 * Val stands off-center right in his long dark trench coat; collar cut-out shows his
 * glowing neck port, deep negative space fills the left half of the shop behind him.
 * Ser glances up at his eyes; he turns his head away and holds completely still.
 */

import { PALETTE } from '../../assets/palette.mjs';
import { clamp01, drawGlow, hexToRgba, withCleanCtx } from '../../assets/core.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as serChar from '../../assets/characters/ser.mjs';
import { pushIn, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import {
  drawShopScene,
  drawSoftVignette,
  H,
  W,
} from './_shop_common.mjs';

export const meta = {
  id: 'S12',
  start: 36.0,
  dur: 3.0,
  desc: 'MCU slow push-in: Val right third with glowing neck port and negative space left; 2 s silent hold.',
  captions: [],
  sfx: ['silence under rain (2 s hold)', 'near-inaudible slow inhale at 0:38.5'],
  vo: [],
};

export function render(ctx, localT, _frameIdx, env) {
  const t01 = clamp01(localT / meta.dur);
  const subjectZoom = pushIn(t01, 0.06, 'easeInOutQuad');
  const bgZoom = pushIn(t01, 0.02, 'easeInOutQuad');

  withLogical1080(ctx, env, () => {
    const cam = { x: 165, y: 60, zoom: 1.06 * bgZoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

    drawShopScene(ctx, { state: 'tungsten_warm', cam, t: localT, seed: 1201, skipNear: true }, () => {
      withCameraTransform(ctx, W, H, { zoom: subjectZoom, x: 0, y: 0 }, () => {
        // Val stands off-center right, looking down/away (facing left toward bench/mug)
        const valOpts = {
          x: 735,
          y: 2520,
          scale: 4.6,
          view: '3/4',
          state: 'vest',
          pose: 'stand_idle',
          expression: 'neutral_tired',
          facing: -1,
          t: 0.15, // locked stillness for the 2s hold
          seed: 1201,
          light: {
            key: PALETTE.HEAT_AMBER,
            keyDir: [-0.8, -0.35],
            keyIntensity: 0.78,
            rim: PALETTE.ROOT_CYAN_PALE,
            rimSide: 'right',
            rimIntensity: 0.42,
            ambient: 0.18,
          },
        };
        valChar.draw(ctx, valOpts);

        // Glowing neck port through collar cut-out
        const anchors = valChar.getAnchors(valOpts);
        if (anchors?.neckPort) {
          const [nx, ny] = anchors.neckPort;
          drawGlow(ctx, nx, ny, 38, PALETTE.HEAT_ORANGE, 0.55);
          drawGlow(ctx, nx, ny, 14, PALETTE.HEAT_AMBER, 0.75);
        }
      });
    });

    // Subtle out-of-focus Ser silhouette on far-left edge glancing up
    withCleanCtx(ctx, () => {
      ctx.globalAlpha = 0.65;
      serChar.draw(ctx, {
        x: 75,
        y: 2340,
        scale: 4.5,
        view: '3/4',
        state: 'default',
        pose: 'sit_stool',
        expression: 'earnest',
        facing: 1,
        t: localT,
        seed: 1202,
        dof: 0.72,
        light: {
          key: PALETTE.HEAT_AMBER,
          keyDir: [0.9, -0.2],
          keyIntensity: 0.45,
          rim: PALETTE.INK_BLACK,
          rimIntensity: 0,
          ambient: 0.1,
        },
      });
    });

    // Deepen negative space on left half
    withCleanCtx(ctx, () => {
      const grad = ctx.createLinearGradient(0, 0, 560, 0);
      grad.addColorStop(0, hexToRgba(PALETTE.INK_BLACK, 0.52));
      grad.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 560, H);
    });

    drawSoftVignette(ctx, 0.52);
  });
}
