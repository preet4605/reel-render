/**
 * S04 (7.0–11.0 s) — Macro · handheld
 * Inside Val's Shop: a fine soldering tip meets the raised metal socket (port) at the nape
 * of Ser's neck beneath her hair bun; pinned visibly onto her cropped olive work jacket collar
 * just below the port hangs a worn, stamped metal dock ration tag.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawRimLight,
  hashSeed,
  hexToRgba,
  mixHex,
  mulberry32,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as rationTag from '../../assets/props/ration_tag.mjs';
import * as solderingIron from '../../assets/props/soldering_iron.mjs';
import * as plasmaAndSparks from '../../assets/fx/plasma_and_sparks.mjs';
import * as steamAndFrost from '../../assets/fx/steam_and_frost.mjs';
import { handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S04',
  start: 7.0,
  dur: 4.0,
  desc: 'Macro handheld: soldering tip meets Ser neck port; ration tag glints on collar.',
  captions: [
    { t0: 0.80, t1: 2.00, text: 'Haath chala re…' },
    { t0: 2.30, t1: 3.65, text: 'shift chhoot jaayegi.' },
  ],
  sfx: ['close electrical hiss', 'faint shop pipe drip', 'muffled rain'],
  vo: ['SER: Haath chala re… shift chhoot jaayegi.'],
};

const W = 1080;
const H = 1920;

function drawShopShadowBg(ctx, px, py) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, PALETTE.INK_BLACK);
  bg.addColorStop(0.45, PALETTE.RAIN_BG);
  bg.addColorStop(1, PALETTE.ECLIPSE_BLACK);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle 0.3x parallax out-of-focus shop shelves & cyan under-shutter spill
  withCleanCtx(ctx, () => {
    ctx.translate(px * 0.3, py * 0.3);
    ctx.globalAlpha = 0.36;
    ctx.fillStyle = PALETTE.SHOP_STEEL;
    ctx.fillRect(-40, 290, W + 80, 22);
    ctx.fillRect(-40, 610, W + 80, 26);
    ctx.fillStyle = PALETTE.RAIN_MID;
    for (const [bx, by, bw, bh] of [
      [120, 140, 90, 150],
      [760, 130, 115, 160],
      [885, 450, 100, 160],
    ]) {
      ctx.fillRect(bx, by, bw, bh);
    }
    drawGlow(ctx, 920, 1350, 340, PALETTE.ROOT_CYAN_DIM, 0.22);
  });
}

function drawSerNeckAndCollar(ctx, flinchX, flinchY, t) {
  const portX = 395 + flinchX;
  const portY = 890 + flinchY;
  const rng = mulberry32(hashSeed(404, 's04_skin'));
  const skinLit = mixHex(PALETTE.SKIN_SER, PALETTE.HEAT_AMBER, 0.22);
  const skinHi = mixHex(PALETTE.SKIN_SER, PALETTE.HEAT_WHITE_HOT, 0.30);
  const skinDeepShadow = mixHex(PALETTE.SKIN_SER_SHADOW, PALETTE.INK_BLACK, 0.34);

  const neckPath = (c) => {
    c.beginPath();
    c.moveTo(190 + flinchX, 340 + flinchY);
    c.quadraticCurveTo(225 + flinchX, 650 + flinchY, 215 + flinchX, 940 + flinchY);
    c.quadraticCurveTo(195 + flinchX, 1140 + flinchY, 95 + flinchX, 1280 + flinchY);
    c.lineTo(740 + flinchX, 1280 + flinchY);
    c.quadraticCurveTo(630 + flinchX, 1120 + flinchY, 590 + flinchX, 910 + flinchY);
    c.quadraticCurveTo(565 + flinchX, 640 + flinchY, 605 + flinchX, 355 + flinchY);
    c.quadraticCurveTo(400 + flinchX, 280 + flinchY, 190 + flinchX, 340 + flinchY);
    c.closePath();
  };

  // Soft out-of-focus hair bun above nape
  withCleanCtx(ctx, () => {
    ctx.filter = 'blur(6px)';
    const bunGrad = ctx.createRadialGradient(
      465 + flinchX,
      365 + flinchY,
      25,
      465 + flinchX,
      365 + flinchY,
      175,
    );
    bunGrad.addColorStop(0, hexToRgba(PALETTE.HAIR_SER, 0.95));
    bunGrad.addColorStop(0.7, hexToRgba(PALETTE.INK_BLACK, 0.88));
    bunGrad.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
    ctx.fillStyle = bunGrad;
    ctx.beginPath();
    ctx.ellipse(465 + flinchX, 370 + flinchY, 165, 130, -0.15, 0, Math.PI * 2);
    ctx.fill();
  });

  // Neck cylindrical shading
  withCleanCtx(ctx, () => {
    neckPath(ctx);
    const cyl = ctx.createLinearGradient(180 + flinchX, 820, 610 + flinchX, 820);
    cyl.addColorStop(0, skinDeepShadow);
    cyl.addColorStop(0.3, PALETTE.SKIN_SER_SHADOW);
    cyl.addColorStop(0.6, PALETTE.SKIN_SER);
    cyl.addColorStop(0.88, skinLit);
    cyl.addColorStop(1, skinHi);
    ctx.fillStyle = cyl;
    ctx.fill();
    ctx.clip();

    // Cel shadow left
    ctx.fillStyle = hexToRgba(skinDeepShadow, 0.48);
    ctx.beginPath();
    ctx.moveTo(90 + flinchX, 300);
    ctx.lineTo(320 + flinchX, 300);
    ctx.quadraticCurveTo(290 + flinchX, 740, 315 + flinchX, 1080);
    ctx.lineTo(255 + flinchX, 1300);
    cRectClip: {
      ctx.lineTo(80 + flinchX, 1300);
      break cRectClip;
    }
    ctx.closePath();
    ctx.fill();

    // Skin grain
    for (let i = 0; i < 120; i++) {
      const sx = 150 + flinchX + rng() * 520;
      const sy = 440 + flinchY + rng() * 780;
      ctx.fillStyle = hexToRgba(
        sx > 440 ? skinHi : PALETTE.SKIN_SER_SHADOW,
        0.11 + rng() * 0.1,
      );
      ctx.beginPath();
      ctx.arc(sx, sy, 1.3 + rng() * 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm overhead tungsten rim on right side
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.72);
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(605 + flinchX, 355 + flinchY);
    ctx.quadraticCurveTo(565 + flinchX, 640 + flinchY, 590 + flinchX, 910 + flinchY);
    ctx.quadraticCurveTo(630 + flinchX, 1120 + flinchY, 740 + flinchX, 1280 + flinchY);
    ctx.stroke();
  });

  withCleanCtx(ctx, () => {
    neckPath(ctx);
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4.2;
    ctx.stroke();
  });

  // Soft out-of-focus curved hairline & wispy nape strands
  withCleanCtx(ctx, () => {
    ctx.filter = 'blur(7px)';
    const skullGrad = ctx.createRadialGradient(
      405 + flinchX,
      320 + flinchY,
      35,
      405 + flinchX,
      345 + flinchY,
      245,
    );
    skullGrad.addColorStop(0, hexToRgba(PALETTE.HAIR_SER, 0.94));
    skullGrad.addColorStop(0.58, hexToRgba(PALETTE.INK_BLACK, 0.85));
    skullGrad.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
    ctx.fillStyle = skullGrad;
    ctx.beginPath();
    ctx.ellipse(405 + flinchX, 335 + flinchY, 235, 175, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.filter = 'none';

    for (const [x0, y0, x1, y1] of [
      [260, 445, 242, 580],
      [335, 455, 322, 600],
      [445, 452, 466, 592],
      [535, 442, 562, 575],
    ]) {
      ctx.strokeStyle = hexToRgba(PALETTE.HAIR_SER, 0.85);
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0 + flinchX, y0 + flinchY);
      ctx.quadraticCurveTo(x0 + flinchX + 4, (y0 + y1) * 0.5 + flinchY, x1 + flinchX, y1 + flinchY);
      ctx.stroke();
    }
  });

  // Neck scar beside port
  withCleanCtx(ctx, () => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = hexToRgba(PALETTE.SKIN_SER_SHADOW, 0.72);
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(250 + flinchX, 775 + flinchY);
    ctx.quadraticCurveTo(286 + flinchX, 822 + flinchY, 315 + flinchX, 868 + flinchY);
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(PALETTE.SCAR_PALE, 0.8);
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(252 + flinchX, 773 + flinchY);
    ctx.quadraticCurveTo(288 + flinchX, 820 + flinchY, 317 + flinchX, 866 + flinchY);
    ctx.stroke();
  });

  // Raised metal port
  withCleanCtx(ctx, () => {
    ctx.strokeStyle = hexToRgba(PALETTE.SCAR_PALE, 0.52);
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(portX, portY, 108, 96, 0, 0, Math.PI * 2);
    ctx.stroke();

    const mGrad = ctx.createLinearGradient(portX - 90, portY - 80, portX + 90, portY + 80);
    mGrad.addColorStop(0, PALETTE.SHOP_STEEL);
    mGrad.addColorStop(0.55, PALETTE.SCAR_METAL);
    mGrad.addColorStop(1, PALETTE.SYSTEM_SILVER);
    ctx.fillStyle = mGrad;
    ctx.beginPath();
    ctx.ellipse(portX, portY, 94, 83, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.stroke();

    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.beginPath();
    ctx.ellipse(portX, portY, 48, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = PALETTE.SYSTEM_SILVER;
    ctx.beginPath();
    ctx.ellipse(portX, portY, 66, 58, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Scorched pin inside socket
    ctx.fillStyle = PALETTE.HEAT_EMBER;
    ctx.beginPath();
    ctx.roundRect(portX + 8, portY - 8, 22, 16, 3);
    ctx.fill();
  });

  // Cropped olive work jacket collar + hi-vis strip + ration tag
  withCleanCtx(ctx, () => {
    const collar = (c) => {
      c.beginPath();
      c.moveTo(-20, 1200 + flinchY * 0.6);
      c.quadraticCurveTo(420, 1320 + flinchY * 0.6, 1100, 1190 + flinchY * 0.6);
      c.lineTo(1100, 1940);
      c.lineTo(-20, 1940);
      c.closePath();
    };
    collar(ctx);
    const jGrad = ctx.createLinearGradient(0, 1200, 920, 1680);
    jGrad.addColorStop(0, PALETTE.SER_JACKET_SHADOW);
    jGrad.addColorStop(0.55, PALETTE.SER_JACKET);
    jGrad.addColorStop(1, mixHex(PALETTE.SER_JACKET, PALETTE.HEAT_AMBER, 0.18));
    ctx.fillStyle = jGrad;
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.stroke();

    // Hi-vis strip along jacket collar/shoulder
    const hvCol = mixHex(PALETTE.HEAT_AMBER, PALETTE.SYSTEM_SILVER, 0.35);
    ctx.fillStyle = hvCol;
    ctx.beginPath();
    ctx.moveTo(480, 1390 + flinchY * 0.5);
    ctx.quadraticCurveTo(790, 1360 + flinchY * 0.5, 1100, 1280 + flinchY * 0.5);
    ctx.lineTo(1100, 1340 + flinchY * 0.5);
    ctx.quadraticCurveTo(790, 1420 + flinchY * 0.5, 480, 1445 + flinchY * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.stroke();
  });

  // Stamped metal dock ration tag pinned onto her collar (glints on flinch)
  const glintBoost = 0.85 + 0.3 * Math.max(0, Math.sin(t * 2.4));
  rationTag.draw(ctx, {
    x: 565 + flinchX * 0.7,
    y: 1365 + flinchY * 0.7,
    heightPx: 260,
    view: '3/4',
    state: t > 1.2 && t < 2.4 ? 'wet_glint' : 'dry_warm',
    t,
    seed: 404,
    light: {
      key: PALETTE.HEAT_AMBER,
      keyDir: [0.65, -0.7],
      keyIntensity: 0.95 * glintBoost,
      rim: PALETTE.HEAT_WHITE_HOT,
      rimSide: 'right',
      rimIntensity: 0.65 * glintBoost,
      ambient: 0.25,
    },
  });

  return { portX, portY };
}

export function render(ctx, localT, _frameIdx, env) {
  const shake = handheldShake(localT, 2.0, 0.8, 404);

  // Tip taps pin around t = 1.35 s -> Ser flinches subtly
  const tapIn = clamp01((localT - 1.1) / 0.25);
  const flinch = Math.sin(clamp01((localT - 1.32) / 0.85) * Math.PI);
  const flinchX = -8 * flinch;
  const flinchY = 10 * flinch;

  withLogical1080(ctx, env, () => {
    drawShopShadowBg(ctx, shake.x, shake.y);

    withCameraTransform(ctx, W, H, { x: shake.x, y: shake.y, zoom: 1 }, () => {
      const { portX, portY } = drawSerNeckAndCollar(ctx, flinchX, flinchY, localT);

      // Soldering iron approaching from right toward the scorched pin in port
      const tipTargetX = portX + 20;
      const tipTargetY = portY - 4;
      const tapOffset = (1 - tapIn) * 42 + flinch * 8;
      solderingIron.draw(ctx, {
        x: tipTargetX + 275 + tapOffset,
        y: tipTargetY - 120 - tapOffset * 0.35,
        heightPx: 760,
        view: 'profile',
        state: 'hot_tip',
        facing: -1,
        t: localT,
        seed: 404,
        light: {
          key: PALETTE.HEAT_AMBER,
          keyDir: [0.4, -0.8],
          keyIntensity: 1.0,
          rim: PALETTE.HEAT_ORANGE,
          rimSide: 'top',
          rimIntensity: 0.7,
          ambient: 0.22,
        },
      });

      // Tiny orange solder spark puff at contact point
      if (localT > 1.15 && localT < 2.6) {
        drawGlow(ctx, tipTargetX, tipTargetY, 64, PALETTE.HEAT_ORANGE, 0.68);
        plasmaAndSparks.draw(ctx, {
          x: tipTargetX,
          y: tipTargetY,
          heightPx: 260,
          state: 'solder_sparks',
          t: localT - 1.15,
          seed: 404,
        });
      }

      // Thin rising solder smoke curl in warm tungsten cone
      steamAndFrost.draw(ctx, {
        x: tipTargetX + 12,
        y: tipTargetY - 120,
        heightPx: 380,
        state: 'solder_wisp',
        t: localT,
        seed: 404,
      });

      // Overhead warm tungsten bench lamp cone
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'screen';
        const cone = ctx.createRadialGradient(480, 120, 40, 440, 880, 920);
        cone.addColorStop(0, hexToRgba(PALETTE.HEAT_AMBER, 0.24));
        cone.addColorStop(0.55, hexToRgba(PALETTE.HEAT_ORANGE, 0.1));
        cone.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
        ctx.fillStyle = cone;
        ctx.fillRect(0, 0, W, H);
      });
    });

    // Foreground (1.6x parallax): out-of-focus blurred tool edge at bottom-left
    withCleanCtx(ctx, () => {
      ctx.translate(shake.x * 1.6, shake.y * 1.6);
      ctx.filter = 'blur(8px)';
      ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.85);
      ctx.beginPath();
      ctx.moveTo(-40, 1520);
      ctx.lineTo(290, 1960);
      ctx.lineTo(-40, 1960);
      ctx.closePath();
      ctx.fill();
    });
  });
}
