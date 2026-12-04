/**
 * S13 (39.0–43.0 s) — CU · slow sway
 * Back on Ser's face in warm tungsten light; the half-smile vanishes completely
 * as she hears the weight behind Val's confession (L-cut O.S. voice).
 */

import { PALETTE } from '../../assets/palette.mjs';
import { clamp01, drawGlow, hexToRgba, withCleanCtx } from '../../assets/core.mjs';
import * as serChar from '../../assets/characters/ser.mjs';
import * as steamFx from '../../assets/fx/steam_and_frost.mjs';
import { sway, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import {
  drawShopScene,
  drawSoftVignette,
  H,
  W,
} from './_shop_common.mjs';

export const meta = {
  id: 'S13',
  start: 39.0,
  dur: 4.0,
  desc: 'CU slow sway: Ser reaction as Val confesses O.S.; half-smile vanishes, steam drifts behind.',
  captions: [
    { t0: 0.40, t1: 1.95, text: 'Pichhli baar chalaya tha…' },
    { t0: 2.55, t1: 3.70, text: 'Toh ruka hi nahi.' },
  ],
  sfx: ['distant low sub-bass pulse at end', 'dry quiet exhale O.S.'],
  vo: ['VAL (O.S.): Pichhli baar chalaya tha… Toh ruka hi nahi.'],
};

export function render(ctx, localT, _frameIdx, env) {
  const drift = sway(localT, 5, 4, 0.2, 1301);
  const t01 = clamp01(localT / meta.dur);

  withLogical1080(ctx, env, () => {
    const cam = { x: -95 + drift.x * 0.4, y: 110 + drift.y * 0.4, zoom: 1.24, shakeX: 0, shakeY: 0, dutchDeg: 0 };

    drawShopScene(ctx, { state: 'tungsten_warm', cam, t: localT, seed: 1301, skipNear: true }, () => {
      // Soft steam wisps drifting behind Ser
      steamFx.draw(ctx, {
        x: 240,
        y: 800,
        heightPx: 680,
        state: 'boiler_fog',
        t: localT,
        seed: 1302,
        dof: 0.45,
      });

      withCameraTransform(ctx, W, H, { x: drift.x, y: drift.y, zoom: 1.0 }, () => {
        // Ser CU centered-right, eyes in upper third, distinct framing from S11
        serChar.draw(ctx, {
          x: 525,
          y: 2790,
          scale: 5.75,
          view: '3/4',
          state: 'default',
          pose: 'stand_idle',
          expression: t01 < 0.45 ? 'fear' : 'grief',
          facing: 1,
          t: localT,
          seed: 1301,
          light: {
            key: PALETTE.HEAT_AMBER,
            keyDir: [0.88, -0.15],
            keyIntensity: 0.92,
            rim: PALETTE.INK_BLACK,
            rimSide: 'left',
            rimIntensity: 0.1,
            ambient: 0.14,
          },
        });

        // Deep shadow on left side of frame for dramatic chiaroscuro
        withCleanCtx(ctx, () => {
          const g = ctx.createLinearGradient(0, 0, 420, 0);
          g.addColorStop(0, hexToRgba(PALETTE.INK_BLACK, 0.65));
          g.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, 420, H);
        });

        withCleanCtx(ctx, () => {
          ctx.globalCompositeOperation = 'lighter';
          drawGlow(ctx, 880, 720, 380, PALETTE.HEAT_AMBER, 0.16);
        });
      });
    });

    drawSoftVignette(ctx, 0.62);
  });
}
