/**
 * S08 (21.0–25.0 s) — MCU · slow sway
 * Ser turns halfway on the stool toward Val, round-shouldered in her cropped olive work jacket
 * with hi-vis strips, dark circles under tired eyes, a wry half-smile tugging her mouth;
 * she pulls her collar up over the port—the metal dock ration tag glinting plainly beneath her chin.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as valsShop from '../../assets/envs/vals_shop.mjs';
import * as serChar from '../../assets/characters/ser.mjs';
import * as rationTag from '../../assets/props/ration_tag.mjs';
import { ease, sway, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S08',
  start: 21.0,
  dur: 4.0,
  desc: 'MCU slow sway: Ser pulls olive collar up, ration tag glints under chin.',
  captions: [
    { t0: 0.45, t1: 2.05, text: 'Shift nahi nipti na,' },
    { t0: 2.35, t1: 3.85, text: 'toh ration band.' },
  ],
  sfx: ['jacket fabric rustle', 'short tired breath-laugh before speaking'],
  vo: ['SER: Shift nahi nipti na, toh ration band.'],
};

const W = 1080;
const H = 1920;

export function render(ctx, localT, _frameIdx, env) {
  const camSway = sway(localT, 5, 3.5, 0.25, 808);
  const collarPullU = ease(clamp01((localT - 0.35) / 1.4), 'easeOutCubic');

  withLogical1080(ctx, env, () => {
    // Background (0.3x parallax): warm-haze blurred workshop shelves
    withCleanCtx(ctx, () => {
      valsShop.draw(ctx, {
        x: 0,
        y: 0,
        width: W,
        height: H,
        view: 'interior',
        state: 'tungsten_warm',
        cam: { x: 130 + camSway.x * 0.3, y: -150 + camSway.y * 0.3, zoom: 1.24 },
        t: localT,
        seed: 808,
        dof: 0.48,
      });
      ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.32);
      ctx.fillRect(0, 0, W, H);
    });

    // Midground (1.0x): Ser MCU at left third looking right toward Val (eyeline upper third)
    withCameraTransform(ctx, W, H, { x: camSway.x, y: camSway.y, zoom: 1 }, () => {
      const serOpts = {
        x: 405,
        y: 1620,
        heightPx: 1460,
        view: 'cu',
        state: 'default',
        expression: 'tired_wry',
        facing: 1,
        data: { cuView: '3/4' },
        t: localT,
        seed: 808,
        light: {
          key: PALETTE.HEAT_AMBER,
          keyDir: [0.85, -0.35],
          keyIntensity: 0.98,
          rim: PALETTE.ROOT_CYAN,
          rimSide: 'left',
          rimIntensity: 0.65,
          ambient: 0.22,
        },
      };
      serChar.draw(ctx, serOpts);

      const anchors = serChar.getAnchors(serOpts);

      // Subtle tired under-eye shadows
      if (anchors.eyeL && anchors.eyeR) {
        withCleanCtx(ctx, () => {
          ctx.fillStyle = hexToRgba(PALETTE.SKIN_SER_SHADOW, 0.42);
          for (const [ex, ey] of [anchors.eyeL, anchors.eyeR]) {
            ctx.beginPath();
            ctx.ellipse(ex, ey + 20, 24, 9, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        });
      }

      // Collar pull animation rising over neck port + ration tag glinting under chin
      const baseY = anchors.collarTag ? anchors.collarTag[1] : 980;
      const baseX = anchors.collarTag ? anchors.collarTag[0] : 435;
      const liftY = lerp(38, -18, collarPullU);

      withCleanCtx(ctx, () => {
        ctx.fillStyle = PALETTE.SER_JACKET;
        ctx.strokeStyle = PALETTE.INK_BLACK;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(baseX - 180, baseY + 120);
        ctx.quadraticCurveTo(baseX - 10, baseY + liftY - 22, baseX + 135, baseY + liftY + 25);
        ctx.lineTo(baseX + 125, baseY + 195);
        ctx.lineTo(baseX - 190, baseY + 195);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Hi-vis strip along pulled jacket shoulder
        ctx.fillStyle = PALETTE.HEAT_AMBER;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.roundRect(baseX - 155, baseY + liftY + 62, 130, 26, 4);
        ctx.fill();
      });

      // Stamped metal dock ration tag pinned visibly to collar beneath her chin
      rationTag.draw(ctx, {
        x: baseX + 26,
        y: baseY + liftY + 26,
        heightPx: 145,
        view: '3/4',
        state: collarPullU > 0.5 ? 'wet_glint' : 'dry_warm',
        t: localT,
        seed: 808,
        light: {
          key: PALETTE.HEAT_AMBER,
          keyDir: [0.75, -0.5],
          keyIntensity: 1.0,
          rim: PALETTE.HEAT_WHITE_HOT,
          rimSide: 'right',
          rimIntensity: 0.7,
          ambient: 0.25,
        },
      });

      // Warm tungsten bounce light
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'screen';
        const glow = ctx.createRadialGradient(820, 620, 40, 560, 740, 720);
        glow.addColorStop(0, hexToRgba(PALETTE.HEAT_AMBER, 0.22));
        glow.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, H);
      });
    });

    // Foreground (1.6x parallax): blurred bench lamp rim edge at top-right
    withCleanCtx(ctx, () => {
      ctx.translate(camSway.x * 1.6, camSway.y * 1.6);
      ctx.filter = 'blur(8px)';
      ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.88);
      ctx.beginPath();
      ctx.ellipse(990, 90, 210, 120, -0.25, 0, Math.PI * 2);
      ctx.fill();
      drawGlow(ctx, 920, 160, 160, PALETTE.HEAT_AMBER, 0.28);
    });
  });
}
