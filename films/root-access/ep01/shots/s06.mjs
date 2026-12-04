/**
 * S06 (14.0–17.0 s) — Macro · static
 * Precision tweezers pull a blackened, blistered micro-chip from inside Ser's neck socket;
 * a faint wisp of acrid orange-lit smoke trails off its charred pins, then drops onto a steel tray.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hashSeed,
  hexToRgba,
  lerp,
  mixHex,
  mulberry32,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as burntChip from '../../assets/props/burnt_chip.mjs';
import * as tweezersTray from '../../assets/props/tweezers_tray.mjs';
import { ease, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S06',
  start: 14.0,
  dur: 3.0,
  desc: 'Macro static: tweezers lift scorched governor chip from port and drop onto steel tray.',
  captions: [],
  sfx: ['soft metallic tick of tweezers', 'crisp tink as burnt chip hits steel tray'],
  vo: [],
};

const W = 1080;
const H = 1920;

function drawBlurredShelvesBg(ctx) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, PALETTE.INK_BLACK);
  bg.addColorStop(0.5, PALETTE.RAIN_BG);
  bg.addColorStop(1, PALETTE.ECLIPSE_BLACK);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  withCleanCtx(ctx, () => {
    ctx.filter = 'blur(10px)';
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = PALETTE.SHOP_STEEL;
    ctx.fillRect(0, 260, W, 26);
    ctx.fillRect(0, 580, W, 28);
    ctx.fillStyle = PALETTE.RAIN_MID;
    for (const [x, y, w, h] of [
      [140, 120, 110, 140],
      [780, 110, 120, 150],
      [840, 420, 130, 160],
    ]) {
      ctx.fillRect(x, y, w, h);
    }
  });
}

function drawLeftEdgeNeckPort(ctx, emberAlpha) {
  withCleanCtx(ctx, () => {
    // Partial view of Ser's neck on far-left edge so socket origin is clear
    const neckGrad = ctx.createLinearGradient(0, 720, 340, 720);
    neckGrad.addColorStop(0, PALETTE.SKIN_SER_SHADOW);
    neckGrad.addColorStop(0.65, PALETTE.SKIN_SER);
    neckGrad.addColorStop(1, mixHex(PALETTE.SKIN_SER, PALETTE.HEAT_AMBER, 0.25));
    ctx.fillStyle = neckGrad;
    ctx.beginPath();
    ctx.moveTo(-20, 340);
    ctx.quadraticCurveTo(260, 560, 290, 960);
    ctx.lineTo(-20, 1160);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.stroke();

    // Raised metal port on neck edge
    const px = 215;
    const py = 740;
    ctx.fillStyle = PALETTE.SCAR_METAL;
    ctx.beginPath();
    ctx.ellipse(px, py, 76, 86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.beginPath();
    ctx.ellipse(px, py, 40, 46, 0, 0, Math.PI * 2);
    ctx.fill();

    if (emberAlpha > 0.02) {
      drawGlow(ctx, px, py, 80, PALETTE.HEAT_ORANGE, 0.45 * emberAlpha);
    }
  });
}

function drawTweezers(ctx, tipX, tipY, angleRad, openGap, t) {
  withCleanCtx(ctx, () => {
    ctx.translate(tipX, tipY);
    ctx.rotate(angleRad);
    const bladeLen = 640;

    for (const side of [-1, 1]) {
      const gap = openGap * side;
      ctx.beginPath();
      ctx.moveTo(0, side * 10 + gap);
      ctx.lineTo(140, side * 20 + gap * 0.5);
      ctx.lineTo(bladeLen, side * 42);
      ctx.lineTo(bladeLen, side * 22);
      ctx.lineTo(140, side * 10 + gap * 0.3);
      ctx.lineTo(4, side * 4 + gap);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, 0, bladeLen * 0.7, 0);
      grad.addColorStop(0, PALETTE.HAIR_PLATINUM_SHADOW);
      grad.addColorStop(0.55, PALETTE.SHOP_STEEL_LIGHT);
      grad.addColorStop(1, PALETTE.SHOP_STEEL);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.stroke();

      if (side === -1) {
        ctx.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.75);
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(14, -8 + gap);
        ctx.lineTo(bladeLen - 30, -37);
        ctx.stroke();
      }
    }

    const glint = 0.5 + 0.5 * Math.sin(t * 10);
    drawGlow(ctx, 10, 0, 32, PALETTE.HEAT_AMBER, 0.22 * glint);
  });
}

function drawThinSmokeWisp(ctx, ox, oy, t) {
  const rng = mulberry32(hashSeed(606, 's06_wisp'));
  withCleanCtx(ctx, () => {
    for (let i = 0; i < 12; i++) {
      const ph = rng() * 8;
      const u = ((t * 0.6 + ph) % 1.4) / 1.4;
      const sx = ox + Math.sin(t * 2.8 + ph + u * 4.5) * (14 + u * 38);
      const sy = oy - u * 260;
      const r = 14 + u * 48;
      const a = Math.sin(u * Math.PI) * 0.28;
      const col = u < 0.35 ? PALETTE.HEAT_ORANGE : PALETTE.SYSTEM_SILVER;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, hexToRgba(col, a));
      g.addColorStop(1, hexToRgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function render(ctx, localT, _frameIdx, env) {
  withLogical1080(ctx, env, () => {
    drawBlurredShelvesBg(ctx);

    // Brushed steel drop tray in lower-center/right on the workbench
    tweezersTray.draw(ctx, {
      x: 615,
      y: 1290,
      heightPx: 720,
      view: '3/4',
      state: 'tray_idle',
      t: localT,
      seed: 606,
      light: {
        key: PALETTE.HEAT_AMBER,
        keyDir: [0.3, -0.9],
        keyIntensity: 0.95,
        rim: PALETTE.HEAT_WHITE_HOT,
        rimSide: 'top',
        rimIntensity: 0.55,
        ambient: 0.24,
      },
    });

    // Left edge neck port
    const pullU = ease(clamp01(localT / 1.35), 'easeOutCubic');
    drawLeftEdgeNeckPort(ctx, 1 - pullU * 0.7);

    // Chip trajectory:
    // 0.0..1.35 s: lifted from socket (250, 740) -> hover above tray (610, 910)
    // 1.35..2.05 s: drops onto steel tray (610, 1255) with tiny settle bounce
    let chipX;
    let chipY;
    let twX;
    let twY;
    let twOpen = 0;

    if (localT < 1.35) {
      chipX = lerp(250, 610, pullU);
      chipY = lerp(740, 910, pullU) - Math.sin(pullU * Math.PI) * 75;
      twX = chipX + 26;
      twY = chipY - 18;
    } else {
      const dropU = ease(clamp01((localT - 1.35) / 0.52), 'easeInCubic');
      const bounce =
        localT > 1.87 && localT < 2.25
          ? -Math.sin(((localT - 1.87) / 0.38) * Math.PI) * 18
          : 0;
      chipX = 610;
      chipY = lerp(910, 1255, dropU) + bounce;
      twOpen = clamp01((localT - 1.35) / 0.2) * 14;
      twX = 636 + clamp01((localT - 1.35) / 0.5) * 65;
      twY = 892 - clamp01((localT - 1.35) / 0.5) * 70;
    }

    // Burnt chip (smoking)
    burntChip.draw(ctx, {
      x: chipX,
      y: chipY,
      heightPx: 260,
      view: 'macro',
      state: 'smoking',
      t: localT,
      seed: 606,
      light: {
        key: PALETTE.HEAT_AMBER,
        keyDir: [0.5, -0.8],
        keyIntensity: 1.0,
        rim: PALETTE.HEAT_ORANGE,
        rimSide: 'both',
        rimIntensity: 0.68,
        ambient: 0.22,
      },
    });

    // Crisp metallic glint on steel tray at tink impact (~1.87s)
    if (localT >= 1.84 && localT <= 2.35) {
      const gU = 1 - clamp01((localT - 1.84) / 0.51);
      drawGlow(ctx, 610, 1265, 90 * gU, PALETTE.HEAT_WHITE_HOT, 0.55 * gU);
    }

    // Thin wisp of acrid orange-lit smoke
    drawThinSmokeWisp(ctx, chipX - 6, chipY - 10, localT);

    // Precision tweezers
    drawTweezers(ctx, twX, twY, -0.38, twOpen, localT);

    // Warm bench lamp cone
    withCleanCtx(ctx, () => {
      ctx.globalCompositeOperation = 'screen';
      const cone = ctx.createRadialGradient(540, 140, 40, 540, 960, 900);
      cone.addColorStop(0, hexToRgba(PALETTE.HEAT_AMBER, 0.25));
      cone.addColorStop(0.55, hexToRgba(PALETTE.HEAT_ORANGE, 0.1));
      cone.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
      ctx.fillStyle = cone;
      ctx.fillRect(0, 0, W, H);
    });

    // Foreground (1.6x): blurred edge of Ser's olive collar at bottom-left
    withCleanCtx(ctx, () => {
      ctx.filter = 'blur(8px)';
      ctx.fillStyle = hexToRgba(PALETTE.SER_JACKET_SHADOW, 0.9);
      ctx.beginPath();
      ctx.moveTo(0, 1460);
      ctx.quadraticCurveTo(240, 1520, 410, 1920);
      ctx.lineTo(0, 1920);
      ctx.closePath();
      ctx.fill();
    });
  });
}
