/**
 * S07 (f522..f647, 126 f / 4.2 s) — OTS Macro · Ser's Neck Port
 * Over Val's calloused hands: insulated tweezers and probe at the nape of Ser's neck,
 * circular port scar red at edges. NO cyan veins on Val's wrist (LOOK.md §2.5).
 * Warm tungsten key + oscilloscope behind bench: SER · CLOCK 142% · HEAT 39.4°C -> 38.9°C (f74).
 * Rack focus nape -> scope f64–f76; chip lifted free (f34), dropped onto metal tray (f86).
 * Camera: TU push-in scale 1.00 -> 1.05 + rack focus f64–f76.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawSafeText,
  ensureFontsLoaded,
  hexToRgba,
  lerp,
  mixHex,
  withCleanCtx,
  withDofBlur,
} from '../../assets/core.mjs';
import * as burntChip from '../../assets/props/burnt_chip.mjs';
import * as tweezersTray from '../../assets/props/tweezers_tray.mjs';
import { drawSteamOrFrost } from '../../assets/fx/steam_and_frost.mjs';
import { ease, pushIn, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import { LIGHT_WARM_SHOP } from './_shop_common.mjs';

export const meta = {
  id: 'S07',
  frames: 126,
  satsuei: 'shop_night',
  captions: [
    { t0: 10 / 30, t1: 116 / 30, text: 'Kis kabaadi se liya?\nPaanch second aur… spine heater ban jaati.' },
  ],
};

const W = 1080;
const H = 1920;

function drawOscilloscopeBg(ctx, f, t, blurAmt) {
  ensureFontsLoaded();
  const tempStr = f >= 74 ? '38.9°C' : '39.4°C';
  const tempCol = f >= 74 ? PALETTE.HEAT_AMBER : PALETTE.HEAT_ORANGE;

  withDofBlur(ctx, W, H, blurAmt, (c) => {
    withCleanCtx(c, () => {
      // Blurred dark bench shelves & warm shop bokeh on both sides
      c.fillStyle = PALETTE.RAIN_BG;
      c.fillRect(0, 0, W, H);
      c.fillStyle = PALETTE.SHOP_RUST;
      c.fillRect(0, 620, W, 1300);

      // Left-side shop shelf & warm tungsten bottle/lamp bokeh (visible left of neck)
      c.fillStyle = PALETTE.SHOP_STEEL;
      c.fillRect(20, 320, 260, 22);
      c.fillRect(20, 560, 260, 22);
      drawGlow(c, 130, 270, 150, PALETTE.HEAT_AMBER, 0.28);
      c.fillStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.35);
      c.fillRect(65, 220, 48, 100);
      c.fillStyle = hexToRgba(PALETTE.ROOT_CYAN_DIM, 0.35);
      c.fillRect(145, 245, 38, 75);
      c.fillStyle = hexToRgba(PALETTE.SHOP_STEEL_LIGHT, 0.25);
      c.fillRect(80, 455, 70, 105);

      // Oscilloscope housing in upper-right background (0.4x)
      const sx = 540;
      const sy = 270;
      const sw = 460;
      const sh = 270;

      c.fillStyle = PALETTE.SHOP_STEEL;
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 5;
      c.fillRect(sx, sy, sw, sh);
      c.strokeRect(sx, sy, sw, sh);

      // CRT Screen
      c.fillStyle = PALETTE.INK_BLACK;
      c.fillRect(sx + 24, sy + 24, sw - 48, sh - 48);
      drawGlow(c, sx + sw * 0.5, sy + sh * 0.5, 220, PALETTE.ROOT_CYAN_DIM, 0.25);

      // Waveform trace on 1s
      c.strokeStyle = PALETTE.ROOT_CYAN;
      c.lineWidth = 3;
      c.beginPath();
      for (let x = 0; x <= sw - 70; x += 12) {
        const px = sx + 35 + x;
        const amp = f >= 74 ? 14 : 26;
        const py = sy + 185 + Math.sin(x * 0.06 + t * 9) * amp;
        if (x === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.stroke();

      drawSafeText(c, 'SER · CLOCK 142%', sx + 42, sy + 72, {
        s: 1,
        size: 26,
        bold: true,
        color: PALETTE.SYSTEM_WHITE,
        strokeColor: PALETTE.INK_BLACK,
        strokeWidth: 4,
        align: 'left',
        baseline: 'alphabetic',
      });

      drawSafeText(c, `HEAT ${tempStr}`, sx + 42, sy + 118, {
        s: 1,
        size: 32,
        bold: true,
        color: tempCol,
        strokeColor: PALETTE.INK_BLACK,
        strokeWidth: 4,
        align: 'left',
        baseline: 'alphabetic',
      });
    });
  });
}

function drawSerNapeAndPort(ctx, f, t, tenseY, blurAmt) {
  withDofBlur(ctx, W, H, blurAmt, (c) => {
    withCleanCtx(c, () => {
      c.translate(0, tenseY);

      // 1. Real anatomical OTS nape: natural neck proportion + sloping trapezius/shoulder into collar
      const neckPath = () => {
        c.beginPath();
        c.moveTo(255, 555); // left occiput / behind ear
        c.bezierCurveTo(275, 675, 282, 775, 265, 865); // left nape hollow
        c.bezierCurveTo(235, 965, 140, 1065, -20, 1185); // left trapezius / shoulder slope
        c.lineTo(-40, 1340);
        c.lineTo(1120, 1360); // right shoulder extends off-frame
        c.bezierCurveTo(860, 1180, 650, 1030, 565, 885); // right trapezius slope
        c.bezierCurveTo(535, 780, 535, 665, 535, 545); // right neck / mastoid curve
        c.closePath();
      };

      // Strong warm tungsten key from right + cool/dark shadow on left
      const neckGrad = c.createLinearGradient(230, 820, 580, 880);
      neckGrad.addColorStop(0, PALETTE.SKIN_SER_SHADOW);
      neckGrad.addColorStop(0.32, mixHex(PALETTE.SKIN_SER_SHADOW, PALETTE.SKIN_SER, 0.38));
      neckGrad.addColorStop(0.58, PALETTE.SKIN_SER);
      neckGrad.addColorStop(0.84, mixHex(PALETTE.SKIN_SER, PALETTE.HEAT_AMBER, 0.32));
      neckGrad.addColorStop(1, mixHex(PALETTE.SKIN_SER, PALETTE.HEAT_WHITE_HOT, 0.26));

      neckPath();
      c.fillStyle = neckGrad;
      c.fill();

      c.save();
      neckPath();
      c.clip();

      // Clear one-cel shadow plane on the left half of neck & left trapezius
      c.fillStyle = hexToRgba(PALETTE.SKIN_SER_SHADOW, 0.62);
      c.beginPath();
      c.moveTo(240, 500);
      c.lineTo(392, 500);
      c.bezierCurveTo(385, 710, 380, 910, 345, 1120);
      c.bezierCurveTo(310, 1220, 260, 1290, 210, 1365);
      c.lineTo(-30, 1365);
      c.lineTo(-30, 1180);
      c.closePath();
      c.fill();

      // Warm key specular band on right neck & trapezius curve
      c.fillStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.22);
      c.beginPath();
      c.moveTo(455, 515);
      c.bezierCurveTo(478, 720, 505, 920, 625, 1190);
      c.lineTo(790, 1360);
      c.lineTo(660, 1360);
      c.bezierCurveTo(545, 1100, 465, 860, 445, 515);
      c.closePath();
      c.fill();

      // Crisp rim light along the left shadow edge (separates neck from dark left bg)
      c.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.72);
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(274, 560);
      c.bezierCurveTo(295, 710, 292, 835, 268, 935);
      c.bezierCurveTo(235, 1035, 145, 1125, 20, 1230);
      c.stroke();

      // Warm key highlight along right contour
      c.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.42);
      c.lineWidth = 10;
      c.beginPath();
      c.moveTo(514, 540);
      c.bezierCurveTo(512, 740, 535, 930, 685, 1225);
      c.stroke();

      // Subtle nape crease lines & skin highlight near port
      c.strokeStyle = hexToRgba(PALETTE.SKIN_SER_SHADOW, 0.28);
      c.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const ly = 740 + i * 74;
        c.beginPath();
        c.moveTo(300 + (i % 2) * 16, ly);
        c.quadraticCurveTo(410, ly + 14, 505 - (i % 2) * 18, ly + 4);
        c.stroke();
      }
      c.restore();

      // Neck ink outline
      neckPath();
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 5.5;
      c.stroke();

      // Subtle left ear / jawline silhouette tucked under hair so it reads unmistakably as a head
      c.fillStyle = mixHex(PALETTE.SKIN_SER_SHADOW, PALETTE.SKIN_SER, 0.35);
      c.beginPath();
      c.ellipse(252, 525, 22, 42, -0.18, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 4.5;
      c.stroke();

      // 2. Back of head hair + high hair bun at top in frame + wispy nape strands
      // Top hair bun
      c.fillStyle = PALETTE.HAIR_SER;
      c.beginPath();
      c.ellipse(395, 295, 88, 72, -0.08, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 5.5;
      c.stroke();

      // Hair tie band around bun base
      c.strokeStyle = PALETTE.SER_JACKET_SHADOW;
      c.lineWidth = 10;
      c.beginPath();
      c.moveTo(324, 348);
      c.quadraticCurveTo(395, 366, 466, 344);
      c.stroke();

      // Main cranium / occiput hair mass
      c.fillStyle = PALETTE.HAIR_SER;
      c.beginPath();
      c.moveTo(228, 525);
      c.bezierCurveTo(215, 380, 295, 325, 398, 330);
      c.bezierCurveTo(510, 335, 572, 415, 550, 565);
      c.bezierCurveTo(500, 640, 450, 662, 398, 658);
      c.bezierCurveTo(338, 655, 282, 632, 240, 560);
      c.closePath();
      c.fill();
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 5.5;
      c.stroke();

      // Hair cel-shade on left + warm key rim on right of hair & bun
      c.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.45);
      c.lineWidth = 5;
      c.beginPath();
      c.arc(395, 295, 72, -Math.PI * 0.45, Math.PI * 0.12);
      c.stroke();
      c.beginPath();
      c.arc(412, 465, 122, -Math.PI * 0.42, Math.PI * 0.14);
      c.stroke();

      // Wispy stray hairs curling down the nape
      c.strokeStyle = PALETTE.HAIR_SER;
      c.lineWidth = 4;
      c.lineCap = 'round';
      const wisps = [
        [292, 620, 282, 680, 296, 730],
        [345, 648, 338, 704, 352, 750],
        [408, 652, 416, 708, 404, 758],
        [482, 622, 496, 678, 480, 728],
      ];
      for (const [x0, y0, cx1, cy1, x1, y1] of wisps) {
        c.beginPath();
        c.moveTo(x0, y0);
        c.quadraticCurveTo(cx1, cy1, x1, y1);
        c.stroke();
      }

      // 3. Angled olive dock jacket collar wrapping around sloping shoulders (extends off both edges)
      // Inner collar dark shadow/lining
      c.fillStyle = PALETTE.SER_JACKET_SHADOW;
      c.beginPath();
      c.moveTo(135, 1085);
      c.quadraticCurveTo(405, 1205, 680, 1105);
      c.lineTo(720, 1260);
      c.lineTo(110, 1260);
      c.closePath();
      c.fill();
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 5;
      c.stroke();

      const collarGrad = c.createLinearGradient(40, 1130, 960, 1650);
      collarGrad.addColorStop(0, PALETTE.SER_JACKET_SHADOW);
      collarGrad.addColorStop(0.48, PALETTE.SER_JACKET);
      collarGrad.addColorStop(1, mixHex(PALETTE.SER_JACKET, PALETTE.HEAT_AMBER, 0.24));
      c.fillStyle = collarGrad;
      c.beginPath();
      c.moveTo(-40, 1215);
      c.quadraticCurveTo(85, 1125, 165, 1100);
      c.quadraticCurveTo(405, 1245, 665, 1118);
      c.quadraticCurveTo(850, 1175, 1120, 1285);
      c.lineTo(1120, 1740);
      c.lineTo(-40, 1740);
      c.closePath();
      c.fill();
      c.stroke();

      // Collar seam stitching & left-shoulder cel shadow
      c.save();
      c.clip();
      c.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.28);
      c.beginPath();
      c.moveTo(-30, 1220);
      c.lineTo(290, 1200);
      c.lineTo(220, 1740);
      c.lineTo(-30, 1740);
      c.closePath();
      c.fill();
      c.restore();

      c.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.58);
      c.lineWidth = 3;
      c.setLineDash([12, 9]);
      c.beginPath();
      c.moveTo(15, 1265);
      c.quadraticCurveTo(115, 1180, 175, 1155);
      c.quadraticCurveTo(405, 1288, 640, 1172);
      c.quadraticCurveTo(715, 1202, 810, 1295);
      c.stroke();
      c.setLineDash([]);

      // 4. Circular neck port with 3D metal ring depth, inflamed scar & internal heat glow
      const px = 408;
      const py = 895;
      const portGlow = f < 34 ? 0.65 : 0.3;
      drawGlow(c, px, py, 125, PALETTE.ALERT_RED, portGlow);

      // Inflamed red scar halo
      const scarGrad = c.createRadialGradient(px, py, 52, px, py, 86);
      scarGrad.addColorStop(0, hexToRgba(PALETTE.ALERT_RED, 0.92));
      scarGrad.addColorStop(0.65, hexToRgba(PALETTE.BLOOD_DARK, 0.65));
      scarGrad.addColorStop(1, hexToRgba(PALETTE.ALERT_RED, 0));
      c.fillStyle = scarGrad;
      c.beginPath();
      c.ellipse(px, py, 84, 88, 0, 0, Math.PI * 2);
      c.fill();

      // Outer beveled titanium ring
      const metalGrad = c.createLinearGradient(px - 60, py - 60, px + 60, py + 60);
      metalGrad.addColorStop(0, PALETTE.SHOP_STEEL_LIGHT);
      metalGrad.addColorStop(0.45, PALETTE.SCAR_METAL);
      metalGrad.addColorStop(1, PALETTE.SHOP_STEEL);
      c.fillStyle = metalGrad;
      c.beginPath();
      c.ellipse(px, py, 60, 64, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 4.5;
      c.stroke();

      // Bevel specular highlight arc on upper-right of metal ring
      c.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.72);
      c.lineWidth = 3.5;
      c.beginPath();
      c.ellipse(px, py, 53, 57, 0, -Math.PI * 0.65, Math.PI * 0.15);
      c.stroke();

      // Inner recessed bevel shadow
      c.fillStyle = PALETTE.RAIN_BG;
      c.beginPath();
      c.ellipse(px - 2, py + 2, 42, 45, 0, 0, Math.PI * 2);
      c.fill();

      // Dark socket cavity & glowing pins
      c.fillStyle = PALETTE.INK_BLACK;
      c.beginPath();
      c.ellipse(px - 4, py + 3, 33, 36, 0, 0, Math.PI * 2);
      c.fill();

      drawGlow(c, px - 4, py + 3, 36, PALETTE.HEAT_ORANGE, f < 34 ? 0.85 : 0.42);
      c.strokeStyle = hexToRgba(PALETTE.HEAT_ORANGE, f < 34 ? 0.9 : 0.45);
      c.lineWidth = 2.5;
      c.beginPath();
      c.ellipse(px - 4, py + 3, 22, 24, 0, 0, Math.PI * 2);
      c.stroke();
    });
  });
}

function drawCleanTweezers(ctx, tipX, tipY, angleRad, gripping) {
  const openGap = gripping ? 3 : 9;
  withCleanCtx(ctx, () => {
    ctx.translate(tipX, tipY);
    ctx.rotate(angleRad);
    const bladeLen = 480;
    for (const side of [-1, 1]) {
      const gap = openGap * side;
      ctx.beginPath();
      ctx.moveTo(0, side * 6 + gap);
      ctx.lineTo(120, side * 14 + gap * 0.5);
      ctx.lineTo(bladeLen, side * 30);
      ctx.lineTo(bladeLen, side * 14);
      ctx.lineTo(120, side * 6 + gap * 0.3);
      ctx.lineTo(2, side * 2 + gap);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, 0, bladeLen * 0.7, 0);
      grad.addColorStop(0, PALETTE.HAIR_PLATINUM);
      grad.addColorStop(0.5, PALETTE.SHOP_STEEL_LIGHT);
      grad.addColorStop(1, PALETTE.SHOP_STEEL);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Sharp metallic specular edge highlight
      ctx.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.88);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(6, side * 4 + gap);
      ctx.lineTo(120, side * 11 + gap * 0.45);
      ctx.lineTo(bladeLen - 12, side * 24);
      ctx.stroke();
    }
  });
}

function drawRuleCard(ctx, f) {
  if (f < 55 || f > 118) return;
  ensureFontsLoaded();
  const alpha = Math.min(clamp01((f - 55) / 8), clamp01((118 - f) / 8));
  if (alpha <= 0.01) return;

  withCleanCtx(ctx, () => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.84);
    ctx.fillRect(54, 152, 870, 62);
    ctx.fillStyle = PALETTE.ALERT_RED;
    ctx.fillRect(54, 152, 8, 62);

    drawSafeText(ctx, 'PORT = SPEED LIMIT · 41°C = BRAIN DAMAGE', 80, 194, {
      s: 1,
      size: 27,
      bold: true,
      color: PALETTE.SYSTEM_WHITE,
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: 4,
      align: 'left',
      baseline: 'alphabetic',
    });
  });
}

export function draw(ctx, f, env) {
  const t = env.t;
  const t01 = f / Math.max(1, meta.frames - 1);
  const zoom = pushIn(t01, 0.14, 'easeInOutQuad');

  // Rack focus nape -> scope at f64-f76
  const rackU = f < 64 ? 0 : f > 76 ? 1 : ease((f - 64) / 12, 'easeInOutQuad');
  const scopeBlur = lerp(0.55, 0.0, rackU);
  const napeBlur = lerp(0.0, 0.55, rackU);
  const camX = lerp(24, -36, ease(t01, 'easeInOutQuad'));

  // Ser's shoulders tense -8 px (f0-24) then exhale/drop +10 px (f25-58)
  const tenseY = f <= 24 ? lerp(0, -8, ease(f / 24, 'easeOutCubic'))
    : f <= 58 ? lerp(-8, 10, ease((f - 24) / 34, 'easeInOutQuad')) : 10;

  // Chip lift at f34 -> drop onto metal tray at f86
  const trayTremble = f >= 86 ? env.motion.spring(t - 86 / 30, [{ t0: 0, amp: 5 }], { freq: 5.5, damping: 0.28 }) : 0;

  withLogical1080(ctx, env, () => {
    withCameraTransform(ctx, W, H, { zoom, x: camX }, () => {
      // 0.4x Oscilloscope background
      drawOscilloscopeBg(ctx, f, t, scopeBlur);

      // 1.0x Ser's nape & port
      drawSerNapeAndPort(ctx, f, t, tenseY, napeBlur);

      // Steam wisp curling off port after f34
      if (f >= 34 && f <= 115) {
        const steamA = f < 44 ? (f - 34) / 10 : f > 95 ? (115 - f) / 20 : 1;
        drawSteamOrFrost(ctx, { x: 250, y: 660, w: 260, h: 320 }, {
          state: 'solder_wisp',
          t,
          seed: 707,
          light: LIGHT_WARM_SHOP,
          alpha: 0.48 * clamp01(steamA),
        });
      }

      // Metal drop tray in lower-right foreground
      tweezersTray.draw(ctx, {
        x: 780 + trayTremble,
        y: 1380,
        scale: 1.35,
        view: '3/4',
        state: 'tray_idle',
        t,
        seed: 708,
        light: LIGHT_WARM_SHOP,
      });

      // Tweezers + chip motion (2s cadence)
      const f2 = env.kit.camera_fx.onTwos(f, 2);
      const t2 = f2 / env.fps;
      let twX = 540;
      let twY = 955;
      let chipX = 408;
      let chipY = 895 + tenseY;
      let gripping = true;

      if (f >= 25 && f < 64) {
        const u = ease((f2 - 25) / 38, 'easeOutCubic');
        twX = lerp(540, 690, u);
        twY = lerp(955, 1050, u);
        chipX = lerp(408, 570, u);
        chipY = lerp(895, 1010, u);
      } else if (f >= 64 && f < 86) {
        const u = ease((f2 - 64) / 22, 'easeInOutQuad');
        twX = lerp(690, 820, u);
        twY = lerp(1050, 1260, u);
        chipX = lerp(570, 775, u);
        chipY = lerp(1010, 1260, u);
      } else if (f >= 86) {
        gripping = false;
        const dropU = clamp01((f - 86) / 6);
        twX = 835;
        twY = 1235;
        chipX = 780;
        chipY = lerp(1260, 1365, dropU);
      }

      // Burnt chip
      burntChip.draw(ctx, {
        x: chipX,
        y: chipY,
        scale: 0.52,
        view: '3/4',
        state: f < 86 ? 'smoking' : 'charred',
        t: t2,
        seed: 709,
        light: LIGHT_WARM_SHOP,
      });

      // Val's tweezers (1.3x) — NO cyan veins on Val's wrist per LOOK.md §2.5
      drawCleanTweezers(ctx, twX - 45, twY - 12, 0.24, gripping);
    });

    drawRuleCard(ctx, f);
  });
}
