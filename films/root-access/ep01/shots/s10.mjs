/**
 * S10 (29.0–32.0 s) — MCU · handheld
 * Ser leans forward slightly on the stool, eyes sharp despite her exhaustion,
 * glancing from Val's steady hands (wiping flux with a grease rag) up to his face.
 */

import { PALETTE } from '../../assets/palette.mjs';
import { clamp01, drawGlow, hexToRgba, withCleanCtx } from '../../assets/core.mjs';
import * as serChar from '../../assets/characters/ser.mjs';
import * as greaseRag from '../../assets/props/grease_rag.mjs';
import {
  ease,
  handheldShake,
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';
import {
  drawShopScene,
  drawSoftVignette,
  H,
  LIGHT_WARM_SHOP,
  W,
} from './_shop_common.mjs';

export const meta = {
  id: 'S10',
  start: 29.0,
  dur: 3.0,
  desc: 'MCU handheld: Ser leans forward on stool, watching Val wipe solder flux with grease rag.',
  captions: [
    { t0: 0.30, t1: 1.70, text: 'Teen shift… port pe hi\nchalti hai.' },
    { t0: 1.85, t1: 2.85, text: 'Bada ustaad banta hai…' },
  ],
  sfx: ['rag wiping skin', 'soft sigh of steam from bench pipe'],
  vo: ['SER: Teen shift… port pe hi chalti hai. Bada ustaad banta hai…'],
};

export function render(ctx, localT, _frameIdx, env) {
  const t01 = clamp01(localT / meta.dur);
  const shake = handheldShake(localT, 2.2, 0.8, 1010);
  const leanX = ease(t01, 'easeOutCubic') * 18;
  const leanY = ease(t01, 'easeOutCubic') * 8;

  withLogical1080(ctx, env, () => {
    const cam = { x: -140 + shake.x, y: 120 + shake.y, zoom: 1.18, shakeX: 0, shakeY: 0, dutchDeg: 0 };

    drawShopScene(ctx, { state: 'tungsten_warm', cam, t: localT, seed: 1010 }, () => {
      withCameraTransform(ctx, W, H, { x: shake.x, y: shake.y, zoom: 1.0 }, () => {
        // Ser MCU in left third, facing right toward Val's empty negative space
        serChar.draw(ctx, {
          x: 345 + leanX,
          y: 2295 + leanY,
          scale: 4.5,
          view: '3/4',
          state: 'default',
          pose: 'sit_stool',
          expression: 'tired_wry',
          facing: 1,
          t: localT,
          seed: 1010,
          light: LIGHT_WARM_SHOP,
        });

        // Warm bench tungsten bounce on Ser's face & collar
        withCleanCtx(ctx, () => {
          ctx.globalCompositeOperation = 'lighter';
          drawGlow(ctx, 560, 920, 320, PALETTE.HEAT_AMBER, 0.18);
        });
      });
    });

    // Foreground out-of-focus grease rag in Val's hand on lower-right
    withCleanCtx(ctx, () => {
      const wipeX = Math.sin(localT * 5.2) * 14;
      const wipeY = Math.cos(localT * 4.4) * 6;
      ctx.globalAlpha = 0.88;
      greaseRag.draw(ctx, {
        x: 840 + wipeX + shake.x * 1.4,
        y: 1290 + wipeY + shake.y * 1.4,
        scale: 1.75,
        view: '3/4',
        state: 'default',
        t: localT,
        seed: 1011,
        dof: 0.55,
        light: LIGHT_WARM_SHOP,
      });
      // Val's dark gloved forearm edge
      ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.82);
      ctx.beginPath();
      ctx.ellipse(995 + wipeX * 0.6, 1480 + wipeY * 0.6, 130, 85, -0.45, 0, Math.PI * 2);
      ctx.fill();
    });

    drawSoftVignette(ctx, 0.48);
  });
}
