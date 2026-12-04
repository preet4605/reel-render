/**
 * S07 (17.0–21.0 s) — MWS (two-shot) · slow sway
 * Val's Shop: Ser sits on her stool centered-left in the warm tungsten pool, rubbing her neck;
 * Val stands off-center right in rust-colored shadow, trench-coat collar and chest straps faintly
 * edge-lit, holding the burnt chip up to the lamp (face tilted down, fringe shading his eyes),
 * then drops the charred chip onto the bench next to a tin mug of tea.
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
import * as valChar from '../../assets/characters/val.mjs';
import * as tinMug from '../../assets/props/tin_mug.mjs';
import * as burntChip from '../../assets/props/burnt_chip.mjs';
import * as steamAndFrost from '../../assets/fx/steam_and_frost.mjs';
import { ease, sway, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S07',
  start: 17.0,
  dur: 4.0,
  desc: "MWS two-shot slow sway: Ser rubs neck, Val drops burnt chip by tin mug.",
  captions: [
    { t0: 0.35, t1: 2.25, text: 'Ye speed chip kisne lagayi?' },
    { t0: 2.85, t1: 3.85, text: 'Mar jaati tu.' },
  ],
  sfx: ['low shop pipe hum', 'muffled rain outside', 'chip clattering lightly on metal bench'],
  vo: ['VAL: Ye speed chip kisne lagayi? …Mar jaati tu.'],
};

const W = 1080;
const H = 1920;

function drawValFringeShadow(ctx, valOpts) {
  const a = valChar.getAnchors(valOpts);
  if (!a.eyeL || !a.eyeR || !a.head) return;
  const ex = (a.eyeL[0] + a.eyeR[0]) * 0.5;
  const ey = (a.eyeL[1] + a.eyeR[1]) * 0.5;

  withCleanCtx(ctx, () => {
    // Soft cel shadow across upper face/eyes as Val tilts head down
    const sh = ctx.createLinearGradient(ex, ey - 48, ex, ey + 24);
    sh.addColorStop(0, hexToRgba(PALETTE.INK_BLACK, 0.82));
    sh.addColorStop(0.65, hexToRgba(PALETTE.VAL_DUSTER, 0.45));
    sh.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(ex - 3, ey - 10, 44, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle tapered fringe strands shading his eyes
    ctx.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.85);
    ctx.lineCap = 'round';
    for (const [dx0, dy0, dx1, dy1, lw] of [
      [-26, -38, -22, 4, 3.5],
      [-10, -40, -8, 6, 4],
      [6, -38, 4, 5, 3.5],
      [18, -36, 16, 2, 3],
    ]) {
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(ex + dx0, ey + dy0);
      ctx.quadraticCurveTo(ex + (dx0 + dx1) * 0.5 - 2, ey + (dy0 + dy1) * 0.5, ex + dx1, ey + dy1);
      ctx.stroke();
    }
  });
}

function drawHangingCablesFg(ctx, sx, sy) {
  withCleanCtx(ctx, () => {
    ctx.translate(sx * 1.6, sy * 1.6);
    ctx.filter = 'blur(5px)';
    ctx.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.88);
    ctx.lineCap = 'round';

    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(60, -30);
    ctx.quadraticCurveTo(130, 260, 40, 520);
    ctx.stroke();

    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(990, -30);
    ctx.quadraticCurveTo(910, 220, 1030, 480);
    ctx.stroke();
  });
}

export function render(ctx, localT, _frameIdx, env) {
  const camSway = sway(localT, 6, 4, 0.25, 707);

  withLogical1080(ctx, env, () => {
    // Background (0.3x parallax): dark shelves & shop interior
    withCleanCtx(ctx, () => {
      valsShop.draw(ctx, {
        x: 0,
        y: 0,
        width: W,
        height: H,
        view: 'interior',
        state: 'tungsten_warm',
        cam: { x: camSway.x * 0.3, y: camSway.y * 0.3, zoom: 1.04 },
        t: localT,
        seed: 707,
      });
    });

    // Pipe steam drifting through bg
    withCleanCtx(ctx, () => {
      ctx.translate(camSway.x * 0.4, camSway.y * 0.4);
      steamAndFrost.draw(ctx, {
        x: 540,
        y: 480,
        heightPx: 520,
        state: 'boiler_fog',
        t: localT,
        seed: 707,
      });
    });

    // Midground (1.0x): Ser left third, Val right third, bench + tin mug + chip drop
    withCameraTransform(ctx, W, H, { x: camSway.x, y: camSway.y, zoom: 1 }, () => {
      // Ser seated on stool centered-left in warm tungsten pool
      serChar.draw(ctx, {
        x: 315,
        y: 1560,
        heightPx: 1050,
        view: '3/4',
        pose: 'sit_stool',
        state: 'default',
        expression: 'tired_wry',
        facing: 1,
        t: localT,
        seed: 707,
        light: {
          key: PALETTE.HEAT_AMBER,
          keyDir: [0.65, -0.75],
          keyIntensity: 0.98,
          rim: PALETTE.ROOT_CYAN,
          rimSide: 'left',
          rimIntensity: 0.3,
          ambient: 0.24,
        },
      });

      // Val standing off-center right in rust-colored shadow, trench-coat collar & chest straps
      const valOpts = {
        x: 765,
        y: 1610,
        heightPx: 1210,
        view: '3/4',
        pose: 'stand_idle',
        state: 'duster_cold',
        expression: 'neutral_tired',
        facing: -1,
        t: localT,
        seed: 707,
        light: {
          key: PALETTE.HEAT_AMBER,
          keyDir: [-0.7, -0.6],
          keyIntensity: 0.62,
          rim: PALETTE.HEAT_ORANGE,
          rimSide: 'left',
          rimIntensity: 0.45,
          ambient: 0.16,
        },
      };
      valChar.draw(ctx, valOpts);
      drawValFringeShadow(ctx, valOpts);

      // Rusted steel bench top between them so mug & chip sit solidly on a surface
      withCleanCtx(ctx, () => {
        const bGrad = ctx.createLinearGradient(0, 1185, 0, 1340);
        bGrad.addColorStop(0, PALETTE.SHOP_STEEL);
        bGrad.addColorStop(0.35, PALETTE.SHOP_RUST);
        bGrad.addColorStop(1, PALETTE.INK_BLACK);
        ctx.fillStyle = bGrad;
        ctx.fillRect(360, 1185, 360, 140);
        ctx.strokeStyle = PALETTE.INK_BLACK;
        ctx.lineWidth = 3.5;
        ctx.strokeRect(360, 1185, 360, 140);
      });

      // Steaming tin mug on bench between them
      tinMug.draw(ctx, {
        x: 505,
        y: 1125,
        heightPx: 175,
        view: '3/4',
        state: 'steaming',
        t: localT,
        seed: 707,
        light: {
          key: PALETTE.HEAT_AMBER,
          keyDir: [0.1, -0.9],
          keyIntensity: 0.95,
          rim: PALETTE.HEAT_WHITE_HOT,
          rimSide: 'top',
          rimIntensity: 0.55,
          ambient: 0.22,
        },
      });

      // Val holds burnt chip up to lamp (0..1.4s), then drops it onto bench by mug (1.4..2.05s)
      const dropU = ease(clamp01((localT - 1.35) / 0.65), 'easeInCubic');
      const chipX = lerp(635, 575, dropU);
      const chipY = lerp(805, 1165, dropU);
      burntChip.draw(ctx, {
        x: chipX,
        y: chipY,
        heightPx: 95,
        view: '3/4',
        state: dropU > 0.85 ? 'charred' : 'smoking',
        t: localT,
        seed: 707,
      });

      // Single warm tungsten bench lamp pool between them
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'screen';
        const cone = ctx.createRadialGradient(530, 520, 30, 490, 960, 740);
        cone.addColorStop(0, hexToRgba(PALETTE.HEAT_AMBER, 0.28));
        cone.addColorStop(0.5, hexToRgba(PALETTE.HEAT_ORANGE, 0.11));
        cone.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
        ctx.fillStyle = cone;
        ctx.fillRect(0, 0, W, H);
      });
    });

    // Foreground (1.6x parallax): hanging coiled cables
    drawHangingCablesFg(ctx, camSway.x, camSway.y);
  });
}
