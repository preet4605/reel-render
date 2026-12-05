/**
 * S01 (f0..f74, 75 f / 2.5 s) — ECU · Macro Spark Hook
 * Macro close-up of Val's hand (warm skin, dark sleeve cuff with orange piping)
 * gripping a pen-style soldering iron diagonally across the frame; the hot tip
 * dabs twice onto a small exposed neural chip on a dark-green/gold PCB at
 * centre-lower third, showering bright ember-orange sparks (#FF6B1A / #FFF3D6)
 * right from f0, with rising flux smoke and warm rim lighting against a soft
 * dark bokeh background. Match-cut flare at f69–f74 into S02.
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
  shadeHex,
  withCleanCtx,
} from '../../assets/core.mjs';
import { ease, handheldShake, pushIn, sway, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S01',
  frames: 75,
  satsuei: 'shop_night',
  satsueiOverrides: { haze: 0.08, bloom: 0.35, aberration: 0 },
  captions: [],
};

const W = 1080;
const H = 1920;

// Contact point on the neural chip pad (centre-lower third)
const PAD_X = 430;
const PAD_Y = 1280;

// Iron axis unit vector: from tip (PAD_X, PAD_Y) toward upper-right handle
const IRON_ANG = -0.74; // ~ -42.4 deg (up and right)
const AXIS_X = Math.cos(IRON_ANG);
const AXIS_Y = Math.sin(IRON_ANG);

/**
 * Compute dab lift & overshoot along the iron axis.
 * f0..f12: dab 1 seated on pad (sparks flying at f0)
 * f13..f29: lift 1 (peaks ~f21) -> strike down at f30
 * f30..f42: dab 2 seated with overshoot & settle + spark burst
 * f43..f58: lift 2 (peaks ~f50) -> strike down at f59
 * f59..f74: final seated dab with overshoot & settle + spark burst
 */
function getDabKinematics(f) {
  let lift = 0; // px along iron axis (positive = lifted away from pad)
  let press = 0; // px slight compression/overshoot into hand
  let touchPulse = 0; // 0..1 spark burst intensity on touch

  if (f <= 12) {
    lift = 0;
    press = f <= 4 ? lerp(3, 0, f / 4) : 0;
    touchPulse = f <= 10 ? 1.0 - (f / 10) * 0.25 : 0.65;
  } else if (f <= 29) {
    // Lift 1: up f13..f21, hold/hover f21..f23, strike down f24..f29
    if (f <= 21) {
      lift = ease((f - 12) / 9, 'easeOutCubic') * 44;
    } else if (f <= 23) {
      lift = 44 + Math.sin((f - 21) * 1.2) * 1.5;
    } else {
      lift = (1 - ease((f - 23) / 6, 'easeInCubic')) * 44;
    }
    touchPulse = 0.22;
  } else if (f <= 42) {
    // Dab 2 impact + overshoot & settle
    const dt = f - 30;
    if (dt <= 5) {
      press = Math.sin((dt / 5) * Math.PI) * 5.5;
    }
    lift = 0;
    touchPulse = dt <= 10 ? 1.0 - (dt / 10) * 0.28 : 0.65;
  } else if (f <= 58) {
    // Lift 2: up f43..f50, hover f50..f52, strike down f53..f58
    if (f <= 50) {
      lift = ease((f - 42) / 8, 'easeOutCubic') * 34;
    } else if (f <= 52) {
      lift = 34;
    } else {
      lift = (1 - ease((f - 52) / 6, 'easeInCubic')) * 34;
    }
    touchPulse = 0.25;
  } else {
    // Final dab impact + overshoot & settle
    const dt = f - 59;
    if (dt <= 5) {
      press = Math.sin((dt / 5) * Math.PI) * 4.5;
    }
    lift = 0;
    touchPulse = dt <= 12 ? 0.95 - (dt / 12) * 0.35 : 0.55;
  }

  return { lift, press, touchPulse };
}

function drawMacroBackground(ctx, f, t, sparkIntensity) {
  // Deep dark shop backdrop with subtle warm workbench bounce (bright enough for phone)
  const bg = ctx.createRadialGradient(PAD_X + 60, PAD_Y - 120, 80, 540, 960, 1450);
  bg.addColorStop(0, mixHex(PALETTE.SHOP_RUST, PALETTE.HEAT_EMBER, 0.22 + sparkIntensity * 0.14));
  bg.addColorStop(0.45, PALETTE.RAIN_BG);
  bg.addColorStop(1, PALETTE.INK_BLACK);
  ctx.fillStyle = bg;
  ctx.fillRect(-120, -120, W + 240, H + 240);

  // Soft out-of-focus workbench bokeh (warm amber/orange & subtle shop neon)
  const rng = mulberry32(hashSeed(101, 's01_bokeh'));
  withCleanCtx(ctx, () => {
    for (let i = 0; i < 18; i++) {
      const bx = -40 + rng() * (W + 80);
      const by = -40 + rng() * (H * 0.68);
      const r = 38 + rng() * 115;
      const col = i % 5 === 0 ? PALETTE.NEON_MAGENTA : i % 2 === 0 ? PALETTE.HEAT_AMBER : PALETTE.HEAT_ORANGE;
      const pulse = 0.75 + 0.25 * Math.sin(t * 1.8 + i * 1.3);
      const a = (0.045 + rng() * 0.08) * pulse * (0.7 + sparkIntensity * 0.4);
      const g = ctx.createRadialGradient(bx, by, r * 0.15, bx, by, r);
      g.addColorStop(0, hexToRgba(col, a));
      g.addColorStop(0.7, hexToRgba(col, a * 0.55));
      g.addColorStop(1, hexToRgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Soft out-of-focus ambient bounce on the upper-right workbench shadow
  drawGlow(ctx, PAD_X, PAD_Y, 620, PALETTE.HEAT_ORANGE, 0.18 + sparkIntensity * 0.16);
}

function drawCircuitBoardAndChip(ctx, f, t, sparkIntensity, tipOnPad) {
  withCleanCtx(ctx, () => {
    // Perspective PCB angled across lower half of frame
    const pcbCol = mixHex(PALETTE.DRAIN_MOSS, PALETTE.SHOP_STEEL, 0.25);
    const pcbDark = PALETTE.DRAIN_SLUDGE;
    const pcbEdge = PALETTE.SHOP_STEEL_LIGHT;
    const gold = mixHex(PALETTE.COPPER_BRIGHT, PALETTE.HEAT_AMBER, 0.45);
    const goldHi = PALETTE.HEAT_WHITE_HOT;

    // Board slab polygon (fills lower third & bottom-left/right edges)
    const boardPts = [
      [-140, 1270],
      [620, 1085],
      [1220, 1340],
      [1220, 2040],
      [-140, 2040],
    ];

    // Drop shadow under board
    ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.7);
    ctx.beginPath();
    ctx.moveTo(boardPts[0][0], boardPts[0][1] + 28);
    for (let i = 1; i < boardPts.length; i++) ctx.lineTo(boardPts[i][0], boardPts[i][1] + 28);
    ctx.closePath();
    ctx.fill();

    // Board surface gradient lit by the spark/tip glow
    const bg = ctx.createRadialGradient(PAD_X, PAD_Y, 30, PAD_X + 80, PAD_Y + 180, 780);
    bg.addColorStop(0, mixHex(pcbCol, PALETTE.HEAT_EMBER, 0.22 + sparkIntensity * 0.18));
    bg.addColorStop(0.55, pcbCol);
    bg.addColorStop(1, pcbDark);

    ctx.fillStyle = bg;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(boardPts[0][0], boardPts[0][1]);
    for (let i = 1; i < boardPts.length; i++) ctx.lineTo(boardPts[i][0], boardPts[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp rim highlight on top edge of PCB
    ctx.strokeStyle = hexToRgba(mixHex(pcbEdge, PALETTE.HEAT_AMBER, 0.4), 0.7);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-140, 1272);
    ctx.lineTo(620, 1087);
    ctx.lineTo(1220, 1342);
    ctx.stroke();

    // Gold/copper PCB traces radiating in perspective across the board
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const traces = [
      [[-40, 1410], [180, 1355], [275, 1365], [335, 1320]],
      [[20, 1520], [210, 1470], [310, 1410], [365, 1355]],
      [[140, 1660], [290, 1560], [360, 1450], [395, 1375]],
      [[500, 1175], [560, 1210], [680, 1185], [820, 1245]],
      [[540, 1295], [690, 1330], [780, 1390], [980, 1470]],
      [[510, 1365], [640, 1465], [760, 1545], [960, 1670]],
      [[420, 1420], [455, 1580], [490, 1740], [540, 1940]],
      [[290, 1480], [240, 1650], [190, 1840]],
    ];

    for (let i = 0; i < traces.length; i++) {
      const pts = traces[i];
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let j = 1; j < pts.length; j++) ctx.lineTo(pts[j][0], pts[j][1]);
      ctx.stroke();

      ctx.strokeStyle = gold;
      ctx.lineWidth = 6;
      ctx.stroke();

      // Flux glint sweeping along traces near the tip
      const glint = 0.25 + 0.5 * sparkIntensity * (0.5 + 0.5 * Math.sin(t * 6 + i * 1.4));
      ctx.strokeStyle = hexToRgba(goldHi, glint);
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    // Small SMD capacitors/resistors around the neural chip
    const smds = [
      { x: 210, y: 1325, w: 46, h: 24, a: -0.22 },
      { x: 675, y: 1270, w: 52, h: 26, a: 0.34 },
      { x: 275, y: 1515, w: 44, h: 22, a: -0.35 },
      { x: 625, y: 1475, w: 54, h: 26, a: 0.42 },
    ];
    for (const s of smds) {
      withCleanCtx(ctx, () => {
        ctx.translate(s.x, s.y);
        ctx.rotate(s.a);
        ctx.fillStyle = PALETTE.INK_BLACK;
        ctx.fillRect(-s.w * 0.5 - 3, -s.h * 0.5 - 3, s.w + 6, s.h + 6);
        ctx.fillStyle = PALETTE.COPPER_COLD;
        ctx.fillRect(-s.w * 0.5, -s.h * 0.5, s.w, s.h);
        ctx.fillStyle = PALETTE.SYSTEM_SILVER;
        ctx.fillRect(-s.w * 0.5, -s.h * 0.5, 11, s.h);
        ctx.fillRect(s.w * 0.5 - 11, -s.h * 0.5, 11, s.h);
      });
    }

    // Exposed Neural Chip package in centre-lower third (around PAD_X, PAD_Y)
    withCleanCtx(ctx, () => {
      ctx.translate(415, 1325);
      ctx.rotate(-0.18);

      // Gold/copper QFP pin arrays on all 4 sides
      for (let i = -3; i <= 3; i++) {
        const px = i * 28;
        // Top & bottom pins
        for (const sy of [-1, 1]) {
          ctx.fillStyle = gold;
          ctx.strokeStyle = PALETTE.INK_BLACK;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(px - 7, sy * 78 - (sy > 0 ? 0 : 28), 14, 28, 3);
          ctx.fill();
          ctx.stroke();
        }
        // Left & right pins
        const py = i * 20;
        for (const sx of [-1, 1]) {
          ctx.fillStyle = gold;
          ctx.beginPath();
          ctx.roundRect(sx * 112 - (sx > 0 ? 0 : 28), py - 6, 28, 12, 3);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Chip ceramic/silicon body
      ctx.fillStyle = PALETTE.SINK_DEAD;
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(-116, -82, 232, 164, 14);
      ctx.fill();
      ctx.stroke();

      // Inner exposed neural die window
      ctx.fillStyle = mixHex(PALETTE.RAIN_MID, PALETTE.SHOP_STEEL, 0.35);
      ctx.strokeStyle = gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-72, -48, 144, 96, 8);
      ctx.fill();
      ctx.stroke();

      // Subtle glowing neural circuit traces inside the die
      ctx.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.55 + sparkIntensity * 0.35);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-54, -22);
      ctx.lineTo(-14, -22);
      ctx.lineTo(12, 12);
      ctx.lineTo(54, 12);
      ctx.moveTo(-48, 22);
      ctx.lineTo(0, 22);
      ctx.lineTo(28, -18);
      ctx.stroke();

      // Pin-1 corner bevel & warm rim highlight
      ctx.fillStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.55);
      ctx.beginPath();
      ctx.arc(-92, -60, 7, 0, Math.PI * 2);
      ctx.fill();
    });

    // Glowing molten solder blob & pad right at (PAD_X, PAD_Y)
    drawGlow(ctx, PAD_X, PAD_Y, tipOnPad ? 110 : 75, PALETTE.HEAT_ORANGE, 0.55 + sparkIntensity * 0.35);
    ctx.fillStyle = mixHex(PALETTE.SYSTEM_SILVER, PALETTE.HEAT_AMBER, 0.45);
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(PAD_X, PAD_Y, 26, 17, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // White-hot molten core of the solder bead
    ctx.fillStyle = tipOnPad ? PALETTE.HEAT_WHITE_HOT : PALETTE.HEAT_AMBER;
    ctx.beginPath();
    ctx.ellipse(PAD_X - 3, PAD_Y - 3, 13, 8, -0.15, 0, Math.PI * 2);
    ctx.fill();
  });
}

/**
 * Draw the large pen-style soldering iron + Val's hand gripping it like a pen.
 * Tip sits at (tipX, tipY); iron body extends diagonally out of frame at upper right.
 */
function drawHandAndSolderingIron(ctx, tipX, tipY, press, sparkIntensity) {
  // Position iron in local coordinates along IRON_ANG where (0,0) = tip
  const sx = tipX + AXIS_X * press;
  const sy = tipY + AXIS_Y * press;

  // Skin & sleeve colors matching Val's character design
  const skinBase = mixHex(PALETTE.SKIN_VAL, PALETTE.HEAT_AMBER, 0.1 + sparkIntensity * 0.12);
  const skinShadow = PALETTE.SKIN_VAL_SHADOW;
  const skinRim = PALETTE.HEAT_ORANGE;
  const sleeveBase = PALETTE.VAL_DUSTER;
  const sleeveMid = PALETTE.VAL_HOODIE_SHADOW;
  const pipingCol = PALETTE.HEAT_ORANGE;

  // ── 1. Back fingers behind the iron barrel (middle, ring, pinky curled under) ──
  withCleanCtx(ctx, () => {
    ctx.translate(sx, sy);
    ctx.rotate(IRON_ANG);

    // Ring & pinky fingers curled underneath the grip (around x = 390..560, y > 18)
    for (const [fx, fy, fw, fh, rot] of [
      [515, 58, 128, 58, 0.42],
      [435, 48, 145, 62, 0.32],
    ]) {
      withCleanCtx(ctx, () => {
        ctx.translate(fx, fy);
        ctx.rotate(rot);
        ctx.fillStyle = skinShadow;
        ctx.strokeStyle = PALETTE.INK_BLACK;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.roundRect(-fw * 0.5, -fh * 0.5, fw, fh, fh * 0.48);
        ctx.fill();
        ctx.stroke();

        // Warm rim light on underside from spark glow
        ctx.strokeStyle = hexToRgba(skinRim, 0.65);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-fw * 0.35, -fh * 0.42);
        ctx.lineTo(fw * 0.25, -fh * 0.42);
        ctx.stroke();
      });
    }

    // Middle finger cradling the underside of the grip/ferrule (x ~ 335)
    withCleanCtx(ctx, () => {
      ctx.translate(345, 44);
      ctx.rotate(0.18);
      ctx.fillStyle = skinBase;
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.roundRect(-95, -34, 190, 68, 32);
      ctx.fill();
      ctx.stroke();

      // Cel shadow on lower half of middle finger
      ctx.fillStyle = hexToRgba(skinShadow, 0.65);
      ctx.beginPath();
      ctx.roundRect(-86, 4, 172, 26, 14);
      ctx.fill();

      // Warm rim on fingertip facing the sparks
      ctx.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.55 + sparkIntensity * 0.35);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-88, -16);
      ctx.quadraticCurveTo(-92, 0, -78, 22);
      ctx.stroke();
    });
  });

  // ── 2. Large Pen-Style Soldering Iron (tip at 0,0, body running out of frame upper-right) ──
  withCleanCtx(ctx, () => {
    ctx.translate(sx, sy);
    ctx.rotate(IRON_ANG);

    // Tapered hot copper/steel tip (x: 0..115)
    ctx.fillStyle = mixHex(PALETTE.COPPER_BRIGHT, PALETTE.HEAT_ORANGE, 0.68);
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(115, -17);
    ctx.lineTo(115, 17);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // White-hot tip core glow
    drawGlow(ctx, 10, 0, 68, PALETTE.HEAT_ORANGE, 0.85);
    drawGlow(ctx, 6, 0, 26, PALETTE.HEAT_WHITE_HOT, 0.95);
    ctx.fillStyle = PALETTE.HEAT_WHITE_HOT;
    ctx.beginPath();
    ctx.ellipse(10, 0, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Steel heater barrel with vent holes (x: 112..340)
    const barrelGrad = ctx.createLinearGradient(112, -24, 112, 24);
    barrelGrad.addColorStop(0, PALETTE.SYSTEM_SILVER);
    barrelGrad.addColorStop(0.45, PALETTE.SHOP_STEEL_LIGHT);
    barrelGrad.addColorStop(1, PALETTE.SHOP_STEEL);
    ctx.fillStyle = barrelGrad;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.roundRect(112, -22, 232, 44, 8);
    ctx.fill();
    ctx.stroke();

    // Heat discoloration near tip of steel barrel
    const heatTint = ctx.createLinearGradient(112, 0, 220, 0);
    heatTint.addColorStop(0, hexToRgba(PALETTE.HEAT_EMBER, 0.65));
    heatTint.addColorStop(1, hexToRgba(PALETTE.HEAT_EMBER, 0));
    ctx.fillStyle = heatTint;
    ctx.fillRect(114, -19, 106, 38);

    // Barrel vent slots
    ctx.fillStyle = PALETTE.INK_BLACK;
    for (let vx = 152; vx <= 272; vx += 30) {
      ctx.beginPath();
      ctx.ellipse(vx, -2, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Brass ferrule / collar (x: 338..418)
    const brassGrad = ctx.createLinearGradient(338, -32, 338, 32);
    brassGrad.addColorStop(0, PALETTE.HEAT_AMBER);
    brassGrad.addColorStop(0.5, PALETTE.COPPER_BRIGHT);
    brassGrad.addColorStop(1, PALETTE.COPPER_COLD);
    ctx.fillStyle = brassGrad;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.roundRect(338, -32, 82, 64, 10);
    ctx.fill();
    ctx.stroke();

    // Ferrule rings
    ctx.strokeStyle = PALETTE.COPPER_COLD;
    ctx.lineWidth = 4;
    for (const rx of [360, 392]) {
      ctx.beginPath();
      ctx.moveTo(rx, -29);
      ctx.lineTo(rx, 29);
      ctx.stroke();
    }

    // Pen-style dark rubberized/wood mechanic grip & body extending visibly out of frame upper-right (x: 416..1260)
    const handleGrad = ctx.createLinearGradient(416, -44, 416, 44);
    handleGrad.addColorStop(0, PALETTE.SHOP_STEEL_LIGHT);
    handleGrad.addColorStop(0.28, PALETTE.SHOP_STEEL);
    handleGrad.addColorStop(0.62, PALETTE.SHOP_RUST);
    handleGrad.addColorStop(1, PALETTE.INK_BLACK);
    ctx.fillStyle = handleGrad;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.roundRect(416, -42, 860, 84, 16);
    ctx.fill();
    ctx.stroke();

    // Specular highlight along upper edge of handle so it reads clearly against dark background
    ctx.strokeStyle = hexToRgba(PALETTE.SYSTEM_SILVER, 0.45);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(432, -32);
    ctx.lineTo(1240, -32);
    ctx.stroke();

    // Knurled grip bands on the handle
    ctx.strokeStyle = hexToRgba(PALETTE.COPPER_BRIGHT, 0.55);
    ctx.lineWidth = 4;
    for (let gx = 445; gx <= 615; gx += 24) {
      ctx.beginPath();
      ctx.moveTo(gx, -38);
      ctx.lineTo(gx, 38);
      ctx.stroke();
    }
  });

  // ── 3. Val's Forearm, Dark Sleeve Cuff w/ Orange Piping, Palm, Thumb & Index Finger ──
  // Positioned slightly lower-right in iron-local space (y > -10) so the iron handle
  // visibly emerges from the thumb-index web and runs out of frame at upper-right!
  withCleanCtx(ctx, () => {
    ctx.translate(sx, sy);
    ctx.rotate(IRON_ANG);

    // Palm / back of hand bridging wrist (x ~ 620..820) to knuckles (x ~ 440..580)
    ctx.fillStyle = skinBase;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(465, -28);
    ctx.quadraticCurveTo(540, -64, 650, -32);
    ctx.quadraticCurveTo(750, -4, 835, 22);
    ctx.lineTo(845, 215);
    ctx.quadraticCurveTo(670, 228, 525, 165);
    ctx.quadraticCurveTo(445, 128, 455, 32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cel-shaded shadow plane across lower/outer back of hand
    ctx.fillStyle = hexToRgba(skinShadow, 0.62);
    ctx.beginPath();
    ctx.moveTo(525, 155);
    ctx.quadraticCurveTo(675, 215, 835, 205);
    ctx.lineTo(835, 105);
    ctx.quadraticCurveTo(680, 120, 525, 85);
    ctx.closePath();
    ctx.fill();

    // Index finger wrapping over the top of the iron grip (pen grip!)
    withCleanCtx(ctx, () => {
      ctx.fillStyle = skinBase;
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(565, -48);
      ctx.quadraticCurveTo(448, -112, 342, -70);
      ctx.quadraticCurveTo(295, -48, 298, -20);
      ctx.quadraticCurveTo(302, 6, 348, 4);
      ctx.quadraticCurveTo(432, -8, 535, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Index finger knuckle creases
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(410, -90);
      ctx.quadraticCurveTo(418, -68, 412, -52);
      ctx.moveTo(488, -76);
      ctx.quadraticCurveTo(496, -54, 488, -40);
      ctx.stroke();

      // Warm spark rim light along lower/tip edge of index finger
      ctx.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.6 + sparkIntensity * 0.35);
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(305, -24);
      ctx.quadraticCurveTo(318, -2, 380, -8);
      ctx.stroke();
    });

    // Thumb on top/side pressing the grip like a pen
    withCleanCtx(ctx, () => {
      ctx.fillStyle = skinBase;
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(645, 84);
      ctx.quadraticCurveTo(545, 112, 430, 72);
      ctx.quadraticCurveTo(368, 48, 366, 16);
      ctx.quadraticCurveTo(366, -14, 422, -16);
      ctx.quadraticCurveTo(510, -14, 600, 28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Thumb shadow & thumbnail
      ctx.fillStyle = hexToRgba(skinShadow, 0.55);
      ctx.beginPath();
      ctx.moveTo(405, 48);
      ctx.quadraticCurveTo(515, 96, 635, 76);
      ctx.lineTo(615, 44);
      ctx.quadraticCurveTo(500, 62, 405, 34);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = mixHex(skinBase, PALETTE.HEAT_WHITE_HOT, 0.35);
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(394, 6, 22, 13, 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Warm rim on thumb tip facing the spark glow
      ctx.strokeStyle = hexToRgba(skinRim, 0.85);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(372, 26);
      ctx.quadraticCurveTo(405, 66, 480, 78);
      ctx.stroke();
    });

    // Dark sleeve & cuff with crisp orange piping (Val's signature sleeve)
    ctx.fillStyle = sleeveBase;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(775, 4);
    ctx.lineTo(1320, 48);
    ctx.lineTo(1340, 385);
    ctx.lineTo(790, 232);
    ctx.quadraticCurveTo(752, 118, 775, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sleeve mid-tone fold plane
    ctx.fillStyle = sleeveMid;
    ctx.beginPath();
    ctx.moveTo(815, 22);
    ctx.lineTo(1290, 65);
    ctx.lineTo(1300, 185);
    ctx.lineTo(800, 125);
    ctx.closePath();
    ctx.fill();

    // Orange cuff piping stripe
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(795, 12);
    ctx.quadraticCurveTo(780, 118, 818, 226);
    ctx.stroke();

    ctx.strokeStyle = pipingCol;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(795, 12);
    ctx.quadraticCurveTo(780, 118, 818, 226);
    ctx.stroke();

    // Warm rim highlight along lower sleeve edge
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_ORANGE, 0.55);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(796, 226);
    ctx.lineTo(1260, 355);
    ctx.stroke();
  });
}

function drawSmokeWisp(ctx, t, originX, originY) {
  const rng = mulberry32(hashSeed(101, 's01_smoke'));
  withCleanCtx(ctx, () => {
    for (let i = 0; i < 11; i++) {
      const phase = rng() * Math.PI * 2;
      const speed = 95 + rng() * 55;
      const rise = (t * speed + rng() * 260) % 280;
      const u = rise / 280;
      const wx = originX + Math.sin(t * 2.6 + phase + u * 5.2) * (10 + u * 38) - u * 24;
      const wy = originY - rise;
      const rad = 14 + u * 36;
      const alpha = (1 - u) * 0.28;
      const col = u < 0.3 ? PALETTE.HEAT_AMBER : PALETTE.SYSTEM_SILVER;

      const g = ctx.createRadialGradient(wx, wy, 0, wx, wy, rad);
      g.addColorStop(0, hexToRgba(col, alpha));
      g.addColorStop(0.55, hexToRgba(col, alpha * 0.4));
      g.addColorStop(1, hexToRgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(wx, wy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function drawSparksFg(ctx, f, t, contactX, contactY, sparkIntensity) {
  const rng = mulberry32(hashSeed(101, 's01_sparks_v2'));

  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';

    // Bright contact glow right at the tip/pad
    drawGlow(ctx, contactX, contactY, 340 * Math.max(0.7, sparkIntensity), PALETTE.HEAT_ORANGE, Math.min(1, 0.72 * sparkIntensity));
    drawGlow(ctx, contactX, contactY, 175 * Math.max(0.7, sparkIntensity), PALETTE.HEAT_AMBER, Math.min(1, 0.7 * sparkIntensity));
    drawGlow(ctx, contactX, contactY, 85 * Math.max(0.7, sparkIntensity), PALETTE.HEAT_WHITE_HOT, Math.min(1, 0.95 * sparkIntensity));

    // Incandescent spark bursts anchored to f0 (already flying!), f30 (dab 2), f59 (final dab)
    const bursts = [
      { start: -6, count: 60 }, // negative start -> already mid-flight on f0!
      { start: 30, count: 55 },
      { start: 56, count: 48 },
    ];

    for (const b of bursts) {
      for (let i = 0; i < b.count; i++) {
        const birth = b.start + Math.floor(rng() * 8);
        const angle = -Math.PI * 0.98 + rng() * Math.PI * 0.96;
        const speed = 460 + rng() * 1020;
        const life = 0.55 + rng() * 0.75;
        const localAge = (f - birth) / 30;
        if (localAge < 0 || localAge > life) continue;

        const u = localAge / life;
        const gravity = 420;
        const x = contactX + Math.cos(angle) * speed * localAge;
        const y = contactY + Math.sin(angle) * speed * localAge + 0.5 * gravity * localAge * localAge;
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed + gravity * localAge;
        const mag = Math.max(1, Math.hypot(vx, vy));
        const len = Math.max(18, mag * 0.055 * (1 - u * 0.35));
        const dirX = vx / mag;
        const dirY = vy / mag;
        const alpha = (1 - u) * 0.96;

        ctx.strokeStyle = hexToRgba(u < 0.42 ? PALETTE.HEAT_WHITE_HOT : PALETTE.HEAT_ORANGE, alpha);
        ctx.lineWidth = (1 - u * 0.45) * (4.5 + rng() * 4.5);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - dirX * len, y - dirY * len);
        ctx.stroke();
      }
    }
  });
}

export function draw(ctx, f, env) {
  const { t } = env;
  const t01 = f / Math.max(1, meta.frames - 1);

  // ~12% slow push-in + slight handheld micro-drift
  const zoom = pushIn(t01, 0.12, 'easeInOutQuad');
  const shake = handheldShake(t, 3.2, 0.9, 101);
  const drift = sway(t, 4.5, 3.0, 0.35, 101);
  const camX = shake.x + drift.x;
  const camY = shake.y + drift.y;

  const { lift, press, touchPulse } = getDabKinematics(f);
  const tipX = PAD_X + AXIS_X * lift;
  const tipY = PAD_Y + AXIS_Y * lift;
  const tipOnPad = lift < 4;
  const sparkIntensity = clamp01(0.45 + touchPulse * 0.65);

  withLogical1080(ctx, env, () => {
    // 1. Soft dark bokeh background
    drawMacroBackground(ctx, f, t, sparkIntensity);

    withCameraTransform(ctx, W, H, { zoom, x: camX, y: camY }, () => {
      // 3. Subject layer: PCB + neural chip + Val's hand holding pen soldering iron
      const sub = env.layer('subject');
      const sctx = sub.getContext('2d');
      sctx.save();
      if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);

      drawCircuitBoardAndChip(sctx, f, t, sparkIntensity, tipOnPad);
      drawSmokeWisp(sctx, t, PAD_X - 8, PAD_Y - 12);
      drawHandAndSolderingIron(sctx, tipX, tipY, press, sparkIntensity);

      sctx.restore();
      ctx.drawImage(sub, 0, 0, W, H);

      // 4. Foreground spark showers + match-cut flare (f69-f74) into S02
      drawSparksFg(ctx, f, t, PAD_X, PAD_Y, sparkIntensity);

      if (f >= 69) {
        const matchU = (f - 69) / 5;
        withCleanCtx(ctx, () => {
          ctx.globalCompositeOperation = 'lighter';
          drawGlow(ctx, 540, 420, 260 * (0.4 + matchU), PALETTE.HEAT_WHITE_HOT, 0.25 * matchU);
          drawGlow(ctx, PAD_X, PAD_Y, 240 * (0.5 + matchU), PALETTE.HEAT_ORANGE, 0.38 * matchU);
        });
      }
    });
  });
}
