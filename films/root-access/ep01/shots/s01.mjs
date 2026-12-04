/**
 * S01 (0.0–2.0 s) — Macro · static
 * Flash-forward cold open: precision tweezers pull a blackened, blistered micro-chip
 * clear of Ser's neck socket; acrid orange-lit smoke curls off its charred pins.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawRimLight,
  hashSeed,
  hexToRgba,
  lerp,
  mixHex,
  mulberry32,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as burntChip from '../../assets/props/burnt_chip.mjs';
import * as tweezersTray from '../../assets/props/tweezers_tray.mjs';
import * as rationTag from '../../assets/props/ration_tag.mjs';
import { ease, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S01',
  start: 0.0,
  dur: 2.0,
  desc: "Macro static: tweezers pull a blistered smoking chip from Ser's neck port.",
  captions: [
    { t0: 0.55, t1: 1.50, text: '…Mar jaati tu.' },
  ],
  sfx: ['sharp electric sizzle', 'crisp metallic tweezer tick (tss-tik)'],
  vo: ['VAL (O.S.): …Mar jaati tu.'],
};

const W = 1080;
const H = 1920;

const PORT_X = 420;
const PORT_Y = 1090;

function drawWorkshopBg(ctx) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, PALETTE.INK_BLACK);
  bg.addColorStop(0.45, PALETTE.RAIN_BG);
  bg.addColorStop(1, PALETTE.ECLIPSE_BLACK);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Out-of-focus dark workshop shelves & bottles in upper background
  withCleanCtx(ctx, () => {
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = PALETTE.SHOP_STEEL;
    ctx.fillRect(0, 260, W, 24);
    ctx.fillRect(0, 560, W, 28);
    ctx.fillStyle = PALETTE.RAIN_MID;
    for (const [bx, by, bw, bh] of [
      [110, 120, 95, 140],
      [250, 155, 70, 105],
      [740, 110, 120, 150],
      [890, 175, 85, 85],
      [160, 410, 140, 150],
      [780, 430, 110, 130],
    ]) {
      ctx.fillRect(bx, by, bw, bh);
    }
  });
}

function drawSerMacroNeckAndCollar(ctx, t) {
  const rng = mulberry32(hashSeed(101, 's01_skin'));
  const skinLit = mixHex(PALETTE.SKIN_SER, PALETTE.HEAT_AMBER, 0.24);
  const skinHi = mixHex(PALETTE.SKIN_SER, PALETTE.HEAT_WHITE_HOT, 0.34);
  const skinDeepShadow = mixHex(PALETTE.SKIN_SER_SHADOW, PALETTE.INK_BLACK, 0.35);

  const neckPath = (c) => {
    c.beginPath();
    c.moveTo(225, 420);
    c.quadraticCurveTo(260, 740, 245, 1050);
    c.quadraticCurveTo(220, 1270, 115, 1430);
    c.lineTo(790, 1430);
    c.quadraticCurveTo(670, 1250, 625, 1030);
    c.quadraticCurveTo(600, 760, 640, 440);
    c.quadraticCurveTo(440, 355, 225, 420);
    c.closePath();
  };

  // 1. Soft out-of-focus hair bun & nape silhouette behind upper neck (no flat black rectangle)
  withCleanCtx(ctx, () => {
    ctx.filter = 'blur(8px)';
    // Soft bun mass upper-right
    const bunGrad = ctx.createRadialGradient(505, 445, 24, 495, 460, 185);
    bunGrad.addColorStop(0, hexToRgba(PALETTE.HAIR_SER, 0.92));
    bunGrad.addColorStop(0.65, hexToRgba(PALETTE.INK_BLACK, 0.85));
    bunGrad.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
    ctx.fillStyle = bunGrad;
    ctx.beginPath();
    ctx.ellipse(500, 455, 165, 135, -0.18, 0, Math.PI * 2);
    ctx.fill();

    // Soft out-of-focus jaw / ear edge on upper-left
    const jawGrad = ctx.createRadialGradient(240, 510, 15, 240, 510, 135);
    jawGrad.addColorStop(0, hexToRgba(PALETTE.SKIN_SER_SHADOW, 0.78));
    jawGrad.addColorStop(0.7, hexToRgba(PALETTE.INK_BLACK, 0.55));
    jawGrad.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
    ctx.fillStyle = jawGrad;
    ctx.beginPath();
    ctx.ellipse(235, 515, 95, 125, 0.14, 0, Math.PI * 2);
    ctx.fill();
  });

  // 2. Cylindrical neck base + cel shading + warm tungsten rim
  withCleanCtx(ctx, () => {
    neckPath(ctx);
    const cylGrad = ctx.createLinearGradient(210, 920, 650, 920);
    cylGrad.addColorStop(0, skinDeepShadow);
    cylGrad.addColorStop(0.28, PALETTE.SKIN_SER_SHADOW);
    cylGrad.addColorStop(0.58, PALETTE.SKIN_SER);
    cylGrad.addColorStop(0.86, skinLit);
    cylGrad.addColorStop(1, skinHi);
    ctx.fillStyle = cylGrad;
    ctx.fill();

    ctx.clip();

    // Hard anime cel shadow band on left side of cylinder
    ctx.fillStyle = hexToRgba(skinDeepShadow, 0.52);
    ctx.beginPath();
    ctx.moveTo(120, 400);
    ctx.lineTo(355, 400);
    ctx.quadraticCurveTo(320, 820, 345, 1140);
    ctx.quadraticCurveTo(360, 1310, 290, 1450);
    ctx.lineTo(100, 1450);
    ctx.closePath();
    ctx.fill();

    // Upper jaw/hairline cast shadow tapering softly down the nape
    const topCast = ctx.createLinearGradient(0, 380, 0, 740);
    topCast.addColorStop(0, hexToRgba(PALETTE.INK_BLACK, 0.92));
    topCast.addColorStop(0.45, hexToRgba(skinDeepShadow, 0.62));
    topCast.addColorStop(1, hexToRgba(PALETTE.SKIN_SER_SHADOW, 0));
    ctx.fillStyle = topCast;
    ctx.fillRect(100, 360, 720, 400);

    // Subtle anatomical tendon / muscle contours
    ctx.lineCap = 'round';
    ctx.strokeStyle = hexToRgba(PALETTE.SKIN_SER_SHADOW, 0.45);
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(295, 620);
    ctx.quadraticCurveTo(365, 900, 385, 1360);
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(PALETTE.SKIN_SER_SHADOW, 0.32);
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(565, 650);
    ctx.quadraticCurveTo(510, 920, 505, 1360);
    ctx.stroke();

    // Skin texture: subtle pores & organic tone variation
    for (let i = 0; i < 160; i++) {
      const sx = 170 + rng() * 540;
      const sy = 560 + rng() * 820;
      const r = 1.2 + rng() * 2.4;
      const isHighlight = sx > 480 && rng() > 0.55;
      ctx.fillStyle = isHighlight
        ? hexToRgba(skinHi, 0.14 + rng() * 0.12)
        : hexToRgba(PALETTE.SKIN_SER_SHADOW, 0.12 + rng() * 0.14);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cool cyan spill rim on far-left edge
    drawRimLight(ctx, neckPath, PALETTE.ROOT_CYAN, 7, 0.32);
    // Warm tungsten rim on right edge
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.72);
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(640, 440);
    ctx.quadraticCurveTo(600, 760, 625, 1030);
    ctx.quadraticCurveTo(670, 1250, 785, 1425);
    ctx.stroke();
  });

  // Neck outer contour ink
  withCleanCtx(ctx, () => {
    neckPath(ctx);
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4.5;
    ctx.stroke();
  });

  // 3. Soft out-of-focus organic curved hairline, jaw & wispy nape strands (no flat bar)
  withCleanCtx(ctx, () => {
    ctx.filter = 'blur(8px)';
    const skullGrad = ctx.createRadialGradient(440, 390, 40, 440, 420, 260);
    skullGrad.addColorStop(0, hexToRgba(PALETTE.HAIR_SER, 0.94));
    skullGrad.addColorStop(0.55, hexToRgba(PALETTE.INK_BLACK, 0.85));
    skullGrad.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
    ctx.fillStyle = skullGrad;
    ctx.beginPath();
    ctx.ellipse(440, 405, 250, 195, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.filter = 'none';

    // Curved tapered nape clumps following head contour
    for (const [x0, y0, cx, cy, x1, y1, w] of [
      [285, 515, 272, 605, 262, 695, 7],
      [352, 540, 344, 625, 326, 710, 6],
      [445, 545, 456, 625, 474, 700, 5.5],
      [535, 520, 558, 600, 582, 680, 6.5],
    ]) {
      ctx.strokeStyle = hexToRgba(PALETTE.HAIR_SER, 0.82);
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();
    }
  });

  // Smooth gradient falloff at the top of the frame into workshop darkness (hides upper neck corners)
  withCleanCtx(ctx, () => {
    const topFade = ctx.createLinearGradient(0, 260, 0, 610);
    topFade.addColorStop(0, PALETTE.INK_BLACK);
    topFade.addColorStop(0.42, hexToRgba(PALETTE.INK_BLACK, 0.92));
    topFade.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
    ctx.fillStyle = topFade;
    ctx.fillRect(0, 0, W, 620);
  });

  // 4. Old neck scar beside the port (left-upper diagonal welt + stitch marks)
  withCleanCtx(ctx, () => {
    ctx.lineCap = 'round';
    // Recessed shadow edge
    ctx.strokeStyle = hexToRgba(PALETTE.SKIN_SER_SHADOW, 0.75);
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(272, 955);
    ctx.quadraticCurveTo(308, 1002, 338, 1052);
    ctx.stroke();

    // Raised pale scar tissue
    ctx.strokeStyle = hexToRgba(PALETTE.SCAR_PALE, 0.82);
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(274, 953);
    ctx.quadraticCurveTo(310, 1000, 340, 1050);
    ctx.stroke();

    // Small cross-hatch suture marks
    ctx.strokeStyle = hexToRgba(PALETTE.SKIN_SER_SHADOW, 0.65);
    ctx.lineWidth = 2.6;
    for (const [sx, sy] of [
      [288, 972],
      [304, 994],
      [320, 1018],
    ]) {
      ctx.beginPath();
      ctx.moveTo(sx - 9, sy + 6);
      ctx.lineTo(sx + 9, sy - 6);
      ctx.stroke();
    }
  });

  // 5. Raised dull metal neck port centered at (PORT_X, PORT_Y)
  withCleanCtx(ctx, () => {
    // Scar tissue collar around port
    ctx.fillStyle = hexToRgba(PALETTE.SKIN_SER_SHADOW, 0.65);
    ctx.beginPath();
    ctx.ellipse(PORT_X, PORT_Y + 6, 128, 114, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = hexToRgba(PALETTE.SCAR_PALE, 0.52);
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.ellipse(PORT_X, PORT_Y, 116, 104, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Outer metal housing
    const metalGrad = ctx.createLinearGradient(PORT_X - 95, PORT_Y - 85, PORT_X + 95, PORT_Y + 85);
    metalGrad.addColorStop(0, PALETTE.SHOP_STEEL);
    metalGrad.addColorStop(0.55, PALETTE.SCAR_METAL);
    metalGrad.addColorStop(1, PALETTE.SYSTEM_SILVER);
    ctx.fillStyle = metalGrad;
    ctx.beginPath();
    ctx.ellipse(PORT_X, PORT_Y, 102, 90, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.stroke();

    // Inner dark socket recess
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.beginPath();
    ctx.ellipse(PORT_X, PORT_Y, 54, 48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = PALETTE.SYSTEM_SILVER;
    ctx.beginPath();
    ctx.ellipse(PORT_X, PORT_Y, 74, 65, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Warm tungsten arc highlight on top-right rim of socket
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.72);
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(PORT_X, PORT_Y, 88, 77, 0, -2.3, -0.35);
    ctx.stroke();

    // 6 micro-rivets
    for (let a = 0; a < 6; a++) {
      const ang = a * (Math.PI / 3) + 0.3;
      const rx = PORT_X + Math.cos(ang) * 84;
      const ry = PORT_Y + Math.sin(ang) * 74;
      ctx.fillStyle = PALETTE.SHOP_STEEL;
      ctx.beginPath();
      ctx.arc(rx, ry, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 6. Cropped olive work jacket collar + hi-vis strip at the bottom
  withCleanCtx(ctx, () => {
    const collarShape = (c) => {
      c.beginPath();
      c.moveTo(-20, 1345);
      c.quadraticCurveTo(440, 1465, 1100, 1340);
      c.lineTo(1100, 1940);
      c.lineTo(-20, 1940);
      c.closePath();
    };
    collarShape(ctx);
    const jGrad = ctx.createLinearGradient(0, 1345, 920, 1780);
    jGrad.addColorStop(0, PALETTE.SER_JACKET_SHADOW);
    jGrad.addColorStop(0.5, PALETTE.SER_JACKET);
    jGrad.addColorStop(1, mixHex(PALETTE.SER_JACKET, PALETTE.HEAT_AMBER, 0.16));
    ctx.fillStyle = jGrad;
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.stroke();

    // Collar fold lip & top-stitching
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.35);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 1362);
    ctx.quadraticCurveTo(440, 1480, 1080, 1356);
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.55);
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(0, 1392);
    ctx.quadraticCurveTo(440, 1510, 1080, 1386);
    ctx.stroke();
    ctx.setLineDash([]);

    // Hi-vis reflective strip along the jacket shoulder/collar band
    const hivisBase = mixHex(PALETTE.HEAT_AMBER, PALETTE.SYSTEM_SILVER, 0.35);
    const hivisPath = (c) => {
      c.beginPath();
      c.moveTo(460, 1525);
      c.quadraticCurveTo(780, 1500, 1090, 1425);
      c.lineTo(1090, 1485);
      c.quadraticCurveTo(780, 1560, 460, 1582);
      c.closePath();
    };
    hivisPath(ctx);
    const hvGrad = ctx.createLinearGradient(460, 1520, 1060, 1450);
    hvGrad.addColorStop(0, mixHex(hivisBase, PALETTE.SHOP_STEEL, 0.4));
    hvGrad.addColorStop(0.5, hivisBase);
    hvGrad.addColorStop(1, PALETTE.HEAT_WHITE_HOT);
    ctx.fillStyle = hvGrad;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.stroke();

    // Subtle reflective cross-weave sheen on hi-vis strip
    ctx.save();
    hivisPath(ctx);
    ctx.clip();
    ctx.strokeStyle = hexToRgba(PALETTE.PURE_WHITE, 0.32);
    ctx.lineWidth = 2;
    for (let x = 470; x < 1090; x += 26) {
      ctx.beginPath();
      ctx.moveTo(x, 1410);
      ctx.lineTo(x - 24, 1600);
      ctx.stroke();
    }
    ctx.restore();
  });

  // 7. Stamped metal dock ration tag pinned to her collar (clear of bottom caption)
  rationTag.draw(ctx, {
    x: 695,
    y: 1525,
    heightPx: 235,
    view: '3/4',
    state: 'dry_warm',
    t,
    seed: 101,
    light: {
      key: PALETTE.HEAT_AMBER,
      keyDir: [0.75, -0.55],
      keyIntensity: 0.95,
      rim: PALETTE.HEAT_ORANGE,
      rimSide: 'right',
      rimIntensity: 0.55,
      ambient: 0.25,
    },
  });
}

function drawPrecisionTweezers(ctx, tipX, tipY, angleRad, t) {
  withCleanCtx(ctx, () => {
    ctx.translate(tipX, tipY);
    ctx.rotate(angleRad);

    const bladeLen = 620;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, side * 14);
      ctx.lineTo(130, side * 22);
      ctx.lineTo(bladeLen, side * 44);
      ctx.lineTo(bladeLen, side * 24);
      ctx.lineTo(135, side * 12);
      ctx.lineTo(4, side * 6);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, side * 10, bladeLen * 0.7, side * 40);
      grad.addColorStop(0, PALETTE.HAIR_PLATINUM_SHADOW);
      grad.addColorStop(0.55, PALETTE.SHOP_STEEL_LIGHT);
      grad.addColorStop(1, PALETTE.SHOP_STEEL);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.lineWidth = 3.2;
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineJoin = 'round';
      ctx.stroke();

      if (side === -1) {
        ctx.beginPath();
        ctx.moveTo(12, -11);
        ctx.lineTo(bladeLen - 20, -39);
        ctx.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.75);
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }
    }

    ctx.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.55);
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 12; i++) {
      const gx = 240 + i * 18;
      ctx.beginPath();
      ctx.moveTo(gx, -32);
      ctx.lineTo(gx + 10, -18);
      ctx.moveTo(gx, 32);
      ctx.lineTo(gx + 10, 18);
      ctx.stroke();
    }

    const glint = 0.5 + 0.5 * Math.sin(t * 14);
    drawGlow(ctx, 8, -4, 38, PALETTE.HEAT_ORANGE, 0.25 * glint);
  });
}

function drawAcridSmoke(ctx, originX, originY, t) {
  const rng = mulberry32(hashSeed(101, 's01_smoke'));
  withCleanCtx(ctx, () => {
    for (let i = 0; i < 14; i++) {
      const speed = 95 + rng() * 65;
      const phase = rng() * 10;
      const u = ((t * 0.65 + phase) % 1.4) / 1.4;
      const drift = Math.sin(t * 3.1 + phase + u * 5.0) * (18 + u * 48);
      const sx = originX + drift + u * 26;
      const sy = originY - u * (240 + speed);
      const rad = 18 + u * 64;
      const alpha = Math.sin(u * Math.PI) * 0.32;
      const col = u < 0.3 ? PALETTE.HEAT_ORANGE : u < 0.65 ? PALETTE.HEAT_AMBER : PALETTE.SYSTEM_SILVER;

      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
      g.addColorStop(0, hexToRgba(col, alpha));
      g.addColorStop(0.55, hexToRgba(col, alpha * 0.45));
      g.addColorStop(1, hexToRgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function drawTungstenCone(ctx, targetX, targetY, t) {
  withCleanCtx(ctx, () => {
    const flicker = 0.94 + 0.06 * Math.sin(t * 9.5);
    ctx.globalCompositeOperation = 'screen';
    const cone = ctx.createRadialGradient(targetX + 40, targetY - 120, 40, targetX, targetY, 680);
    cone.addColorStop(0, hexToRgba(PALETTE.HEAT_AMBER, 0.26 * flicker));
    cone.addColorStop(0.45, hexToRgba(PALETTE.HEAT_ORANGE, 0.12 * flicker));
    cone.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
    ctx.fillStyle = cone;
    ctx.fillRect(0, 0, W, H);
  });
}

export function render(ctx, localT, _frameIdx, env) {
  withLogical1080(ctx, env, () => {
    drawWorkshopBg(ctx);

    // Subtle steel tray glint in lower-right out-of-focus edge
    withCleanCtx(ctx, () => {
      ctx.globalAlpha = 0.35;
      tweezersTray.draw(ctx, {
        x: 910,
        y: 1640,
        heightPx: 420,
        view: '3/4',
        state: 'tray_idle',
        t: localT,
        seed: 11,
        dof: 0.65,
      });
    });

    // Ser's neck, scar, port, and olive collar with hi-vis strip + soft hairline falloff
    drawSerMacroNeckAndCollar(ctx, localT);

    // Subtle outer vignette
    const vig = ctx.createRadialGradient(470, 940, 290, 540, 960, 960);
    vig.addColorStop(0, hexToRgba(PALETTE.INK_BLACK, 0));
    vig.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0.72));
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // Extraction motion: chip pulls out of socket (420, 1090) right-and-slightly-up to (675, 1025)
    const pullU = ease(clamp01(localT / 1.75), 'easeOutCubic');
    const chipX = lerp(PORT_X, 675, pullU);
    const chipY = lerp(PORT_Y, 1025, pullU);

    // Socket ember glow as chip exits
    drawGlow(ctx, PORT_X, PORT_Y, 92 * (1 - pullU * 0.45), PALETTE.HEAT_ORANGE, 0.56);

    // Blistered smoking chip
    burntChip.draw(ctx, {
      x: chipX,
      y: chipY,
      heightPx: 300,
      view: 'macro',
      state: 'smoking',
      t: localT,
      seed: 101,
      light: {
        key: PALETTE.HEAT_AMBER,
        keyDir: [0.7, -0.6],
        keyIntensity: 1.0,
        rim: PALETTE.HEAT_ORANGE,
        rimSide: 'both',
        rimIntensity: 0.7,
        ambient: 0.2,
      },
    });

    // Precision tweezers gripping upper-right corner of the chip
    drawPrecisionTweezers(ctx, chipX + 28, chipY - 22, -0.44, localT);

    // Acrid orange-lit smoke curling off charred pins
    drawAcridSmoke(ctx, chipX - 10, chipY + 18, localT);

    // Warm bench tungsten cone
    drawTungstenCone(ctx, chipX, chipY, localT);

    // Out-of-focus foreground collar edge at bottom-left
    withCleanCtx(ctx, () => {
      ctx.fillStyle = hexToRgba(PALETTE.SER_JACKET_SHADOW, 0.92);
      ctx.beginPath();
      ctx.moveTo(0, 1490);
      ctx.quadraticCurveTo(260, 1520, 440, 1920);
      ctx.lineTo(0, 1920);
      ctx.closePath();
      ctx.fill();
      drawRimLight(
        ctx,
        (c) => {
          c.beginPath();
          c.moveTo(0, 1490);
          c.quadraticCurveTo(260, 1520, 440, 1920);
        },
        PALETTE.HEAT_AMBER,
        4,
        0.35,
      );
    });
  });
}
