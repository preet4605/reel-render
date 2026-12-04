/**
 * S09 (25.0–29.0 s) — MS · static
 * Val stands behind the rusted steel bench, arms crossed loosely over his chest straps,
 * tin mug steaming faintly on the bench edge between them. Val keeps his face tilted down,
 * fringe shading his eyes; Ser's outstretched hand gestures toward the mug.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  hexToRgba,
  lerp,
  mixHex,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as valsShop from '../../assets/envs/vals_shop.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as tinMug from '../../assets/props/tin_mug.mjs';
import { ease, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S09',
  start: 25.0,
  dur: 4.0,
  desc: 'MS static: Val in shadow behind bench, steaming tin mug & Ser gesture.',
  captions: [
    { t0: 1.10, t1: 2.05, text: 'Toh bachche kya' },
    { t0: 2.40, t1: 3.80, text: 'teri chai peeke soyenge?' },
  ],
  sfx: ['steam whisper from leaky overhead pipe', 'rain drumming steadily on shutter'],
  vo: ['SER: Toh bachche kya, teri chai peeke soyenge?'],
};

const W = 1080;
const H = 1920;

function drawValFringeAndShadow(ctx, valOpts, jawTighten) {
  const a = valChar.getAnchors(valOpts);
  if (!a.eyeL || !a.eyeR || !a.head) return;
  const ex = (a.eyeL[0] + a.eyeR[0]) * 0.5;
  const ey = (a.eyeL[1] + a.eyeR[1]) * 0.5;

  withCleanCtx(ctx, () => {
    // Half-face in shadow + tilted-down fringe shading his eyes
    const sh = ctx.createLinearGradient(ex, ey - 55, ex, ey + 28);
    sh.addColorStop(0, hexToRgba(PALETTE.INK_BLACK, 0.86));
    sh.addColorStop(0.65, hexToRgba(PALETTE.VAL_DUSTER, 0.5));
    sh.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(ex - 4, ey - 10, 52, 32, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.85);
    ctx.lineCap = 'round';
    for (const [dx0, dy0, dx1, dy1, lw] of [
      [-30, -44, -25, 6, 4],
      [-12, -46, -10, 8, 4.5],
      [6, -44, 4, 7, 4],
      [20, -42, 18, 4, 3.5],
    ]) {
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(ex + dx0, ey + dy0);
      ctx.quadraticCurveTo(ex + (dx0 + dx1) * 0.5 - 2, ey + (dy0 + dy1) * 0.5, ex + dx1, ey + dy1);
      ctx.stroke();
    }

    // Subtle jaw-tighten line when Ser finishes her line
    if (jawTighten > 0.05) {
      ctx.strokeStyle = hexToRgba(PALETTE.SKIN_VAL_SHADOW, 0.65 * jawTighten);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ex - 16, ey + 48);
      ctx.lineTo(ex + 6, ey + 52);
      ctx.stroke();
    }
  });
}

function drawSerGestureHand(ctx, gestureU) {
  const reachX = lerp(220, 395, gestureU);
  const reachY = lerp(1360, 1260, gestureU);

  withCleanCtx(ctx, () => {
    // Olive sleeve & outstretched hand gesturing toward the steaming tin mug
    ctx.fillStyle = PALETTE.SER_JACKET;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-20, 1340);
    ctx.lineTo(reachX - 42, reachY + 12);
    ctx.lineTo(reachX - 24, reachY + 72);
    ctx.lineTo(-20, 1455);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Fingerless-gloved hand
    ctx.fillStyle = PALETTE.SKIN_SER;
    ctx.beginPath();
    ctx.ellipse(reachX, reachY + 26, 44, 24, -0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Warm tungsten rim on upper hand edge
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.68);
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(reachX - 42, reachY + 14);
    ctx.lineTo(reachX + 32, reachY + 10);
    ctx.stroke();
  });
}

export function render(ctx, localT, _frameIdx, env) {
  const gestureU = ease(clamp01((localT - 0.35) / 1.45), 'easeOutCubic');
  const jawTighten = clamp01((localT - 2.3) / 0.8);

  withLogical1080(ctx, env, () => {
    // Background (0.3x): dark locker & taped wall behind Val
    withCleanCtx(ctx, () => {
      valsShop.draw(ctx, {
        x: 0,
        y: 0,
        width: W,
        height: H,
        view: 'interior',
        state: 'tungsten_warm',
        cam: { x: 170, y: -40, zoom: 1.16 },
        t: localT,
        seed: 909,
      });
      ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.36);
      ctx.fillRect(0, 0, W, H);
    });

    // Val standing off-center right behind the rusted steel bench
    const valOpts = {
      x: 725,
      y: 1770,
      heightPx: 1540,
      view: '3/4',
      pose: 'stand_idle',
      state: 'duster_cold',
      expression: 'neutral_tired',
      facing: -1,
      t: localT,
      seed: 909,
      light: {
        key: PALETTE.HEAT_AMBER,
        keyDir: [-0.75, -0.55],
        keyIntensity: 0.72,
        rim: PALETTE.ROOT_CYAN,
        rimSide: 'right',
        rimIntensity: 0.35,
        ambient: 0.18,
      },
    };
    valChar.draw(ctx, valOpts);
    drawValFringeAndShadow(ctx, valOpts, jawTighten);

    // Rusted steel bench edge in lower-middle
    withCleanCtx(ctx, () => {
      const bGrad = ctx.createLinearGradient(0, 1280, 0, 1520);
      bGrad.addColorStop(0, PALETTE.SHOP_STEEL);
      bGrad.addColorStop(0.25, mixHex(PALETTE.SHOP_RUST, PALETTE.SHOP_STEEL, 0.45));
      bGrad.addColorStop(1, PALETTE.INK_BLACK);
      ctx.fillStyle = bGrad;
      ctx.fillRect(0, 1290, W, 240);
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 1290);
      ctx.lineTo(W, 1290);
      ctx.stroke();
    });

    // Steaming tin mug on bench edge between them
    tinMug.draw(ctx, {
      x: 495,
      y: 1215,
      heightPx: 235,
      view: '3/4',
      state: 'steaming',
      t: localT,
      seed: 909,
      light: {
        key: PALETTE.HEAT_AMBER,
        keyDir: [0.1, -0.95],
        keyIntensity: 1.0,
        rim: PALETTE.HEAT_WHITE_HOT,
        rimSide: 'top',
        rimIntensity: 0.65,
        ambient: 0.22,
      },
    });

    // Ser's outstretched hand gesturing toward the mug
    drawSerGestureHand(ctx, gestureU);

    // Overhead warm tungsten cone on mug & Ser's hand
    withCleanCtx(ctx, () => {
      ctx.globalCompositeOperation = 'screen';
      const cone = ctx.createRadialGradient(470, 560, 30, 470, 1180, 620);
      cone.addColorStop(0, hexToRgba(PALETTE.HEAT_AMBER, 0.26));
      cone.addColorStop(0.55, hexToRgba(PALETTE.HEAT_ORANGE, 0.1));
      cone.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
      ctx.fillStyle = cone;
      ctx.fillRect(0, 0, W, H);
    });

    // Foreground (1.6x): Ser's blurred olive work-jacket shoulder on left edge
    withCleanCtx(ctx, () => {
      ctx.filter = 'blur(8px)';
      ctx.fillStyle = hexToRgba(PALETTE.SER_JACKET_SHADOW, 0.92);
      ctx.beginPath();
      ctx.moveTo(-30, 880);
      ctx.quadraticCurveTo(210, 960, 260, 1460);
      ctx.lineTo(290, 1940);
      ctx.lineTo(-30, 1940);
      ctx.closePath();
      ctx.fill();
    });
  });
}
