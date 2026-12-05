/**
 * S07 (f522..f677, 156 f / 5.2 s) — OTS Macro · Ser's Neck Port
 * Over Val's calloused hands: insulated tweezers and probe at the nape of Ser's neck,
 * circular port scar red at edges. NO cyan veins on Val's wrist (LOOK.md §2.5).
 * Warm tungsten key + oscilloscope behind bench: SER · CLOCK 142% · HEAT 39.4°C -> 38.9°C (f90).
 * Rack focus nape -> scope f78–f92; chip lifted free (f34), dropped onto metal tray (f106).
 * Camera: TU push-in scale 1.00 -> 1.05 + rack focus f78–f92.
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
  frames: 156,
  satsuei: 'shop_night',
  captions: [
    { t0: 10 / 30, t1: 152 / 30, text: 'Kis kabaadi se liya?\nPaanch second aur… spine heater ban jaati.' },
  ],
};

const W = 1080;
const H = 1920;

function drawOscilloscopeBg(ctx, f, t, blurAmt) {
  ensureFontsLoaded();
  const tempStr = f >= 90 ? '38.9°C' : '39.4°C';
  const tempCol = f >= 90 ? PALETTE.HEAT_AMBER : PALETTE.HEAT_ORANGE;

  withDofBlur(ctx, W, H, blurAmt, (c) => {
    withCleanCtx(c, () => {
      // Blurred dark bench shelves & warm shop bokeh on both sides (oversized to avoid edge gaps on cam pan)
      c.fillStyle = PALETTE.RAIN_BG;
      c.fillRect(-120, -120, W + 240, H + 240);
      c.fillStyle = PALETTE.SHOP_RUST;
      c.fillRect(-120, 620, W + 240, H - 500);

      // Left-side shop shelf & warm tungsten bottle/lamp bokeh (visible left of neck)
      c.fillStyle = PALETTE.SHOP_STEEL;
      c.fillRect(-20, 320, 260, 22);
      c.fillRect(-20, 560, 260, 22);
      drawGlow(c, 110, 270, 150, PALETTE.HEAT_AMBER, 0.28);
      c.fillStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.35);
      c.fillRect(45, 220, 48, 100);
      c.fillStyle = hexToRgba(PALETTE.ROOT_CYAN_DIM, 0.35);
      c.fillRect(125, 245, 38, 75);
      c.fillStyle = hexToRgba(PALETTE.SHOP_STEEL_LIGHT, 0.25);
      c.fillRect(60, 455, 70, 105);

      // Oscilloscope housing in upper-right background (0.4x), clear of Ser's head
      const sx = 575;
      const sy = 260;
      const sw = 445;
      const sh = 265;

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
        const amp = f >= 90 ? 14 : 26;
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
  const hairBase = PALETTE.HAIR_SER;
  const hairShadow = mixHex(PALETTE.HAIR_SER, PALETTE.INK_BLACK, 0.38);
  const hairHi = mixHex(PALETTE.HAIR_SER, PALETTE.RAIN_LIGHT, 0.14);
  const hairUnder = mixHex(PALETTE.ROOT_CYAN_DIM, PALETTE.HAIR_SER, 0.28);
  const hairUnderHi = mixHex(PALETTE.ROOT_CYAN, PALETTE.HAIR_SER, 0.45);
  const tailSway = Math.sin(t * 1.8) * 5;

  withDofBlur(ctx, W, H, blurAmt, (c) => {
    withCleanCtx(c, () => {
      c.translate(0, tenseY);

      // 1. Real anatomical OTS nape: slim feminine neck (~245px) vs wide skull (~450px, >=1.8x),
      //    tapering smoothly at ~22-24 deg into slim sloped shoulders (~920px total width, ~2.04x head).
      const neckPath = () => {
        c.beginPath();
        c.moveTo(238, 540); // left mastoid / below left ear
        c.bezierCurveTo(246, 635, 248, 715, 244, 785); // slim left neck contour
        c.bezierCurveTo(234, 830, 210, 865, 175, 905); // soft left trapezius into collar
        c.lineTo(175, 1020);
        c.lineTo(555, 1020);
        c.lineTo(555, 905);
        c.bezierCurveTo(520, 865, 496, 830, 488, 785); // soft right trapezius into collar
        c.bezierCurveTo(476, 710, 478, 630, 486, 540); // right neck contour
        c.closePath();
      };

      // Strong warm tungsten key from right + cool/dark shadow on left
      const neckGrad = c.createLinearGradient(210, 740, 540, 780);
      neckGrad.addColorStop(0, PALETTE.SKIN_SER_SHADOW);
      neckGrad.addColorStop(0.32, mixHex(PALETTE.SKIN_SER_SHADOW, PALETTE.SKIN_SER, 0.42));
      neckGrad.addColorStop(0.6, PALETTE.SKIN_SER);
      neckGrad.addColorStop(0.86, mixHex(PALETTE.SKIN_SER, PALETTE.HEAT_AMBER, 0.3));
      neckGrad.addColorStop(1, mixHex(PALETTE.SKIN_SER, PALETTE.HEAT_WHITE_HOT, 0.22));

      neckPath();
      c.fillStyle = neckGrad;
      c.fill();

      c.save();
      neckPath();
      c.clip();

      // One-cel shadow plane on left half of neck
      c.fillStyle = hexToRgba(PALETTE.SKIN_SER_SHADOW, 0.58);
      c.beginPath();
      c.moveTo(170, 510);
      c.lineTo(352, 510);
      c.bezierCurveTo(348, 670, 342, 800, 318, 960);
      c.lineTo(300, 1030);
      c.lineTo(170, 1030);
      c.closePath();
      c.fill();

      // Subtle nape shadow under occipital hairline
      c.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.22);
      c.beginPath();
      c.moveTo(220, 565);
      c.quadraticCurveTo(362, 635, 505, 565);
      c.lineTo(505, 625);
      c.quadraticCurveTo(362, 675, 220, 625);
      c.closePath();
      c.fill();

      // Warm key specular band on right neck contour
      c.fillStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.22);
      c.beginPath();
      c.moveTo(420, 520);
      c.bezierCurveTo(445, 665, 465, 810, 545, 975);
      c.lineTo(575, 1030);
      c.lineTo(495, 1030);
      c.bezierCurveTo(445, 880, 428, 725, 412, 520);
      c.closePath();
      c.fill();

      // Crisp rim light along left contour
      c.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.65);
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(242, 560);
      c.bezierCurveTo(250, 665, 252, 745, 240, 805);
      c.bezierCurveTo(230, 845, 210, 875, 180, 910);
      c.stroke();

      // Warm key highlight along right contour
      c.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.38);
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(478, 550);
      c.bezierCurveTo(476, 680, 490, 800, 548, 910);
      c.stroke();

      // Subtle nape skin crease lines near port
      c.strokeStyle = hexToRgba(PALETTE.SKIN_SER_SHADOW, 0.24);
      c.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const ly = 665 + i * 62;
        c.beginPath();
        c.moveTo(278 + (i % 2) * 14, ly);
        c.quadraticCurveTo(362, ly + 10, 445 - (i % 2) * 14, ly + 2);
        c.stroke();
      }
      c.restore();

      // Neck ink outline
      neckPath();
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 5.5;
      c.stroke();

      // 2. Olive dock jacket draped over slim sloped shoulders (~920px wide, 20-25 deg drop,
      //    small rounded deltoid caps, upper back narrowing slightly below shoulders).
      // Inner collar shadow lining at back of neck
      c.fillStyle = PALETTE.SER_JACKET_SHADOW;
      c.beginPath();
      c.moveTo(205, 868);
      c.quadraticCurveTo(366, 960, 525, 868);
      c.lineTo(545, 965);
      c.lineTo(185, 965);
      c.closePath();
      c.fill();
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 5;
      c.stroke();

      const jacketPath = () => {
        c.beginPath();
        c.moveTo(202, 872); // left collar-to-neck junction
        c.quadraticCurveTo(366, 978, 528, 872); // open back collar dip (port at y=745 stays clear)
        c.bezierCurveTo(605, 892, 695, 922, 768, 955); // ~21-24 deg downward right shoulder slope
        c.bezierCurveTo(816, 976, 838, 1008, 835, 1052); // small rounded right deltoid cap (x~835)
        c.bezierCurveTo(830, 1155, 810, 1300, 786, 1500); // upper arm / back narrows slightly
        c.bezierCurveTo(770, 1665, 755, 1825, 745, 1980);
        c.lineTo(-45, 1980);
        c.bezierCurveTo(-55, 1825, -70, 1665, -82, 1500);
        c.bezierCurveTo(-92, 1300, -92, 1155, -85, 1052); // left deltoid cap (x~-85, crops at left edge)
        c.bezierCurveTo(-82, 1008, -62, 974, -18, 952); // ~21-24 deg left shoulder slope
        c.bezierCurveTo(55, 918, 140, 892, 202, 872);
        c.closePath();
      };

      const jacketGrad = c.createLinearGradient(80, 900, 835, 1450);
      jacketGrad.addColorStop(0, PALETTE.SER_JACKET_SHADOW);
      jacketGrad.addColorStop(0.48, PALETTE.SER_JACKET);
      jacketGrad.addColorStop(1, mixHex(PALETTE.SER_JACKET, PALETTE.HEAT_AMBER, 0.22));

      jacketPath();
      c.fillStyle = jacketGrad;
      c.fill();

      // Cel shadow, armhole seam, and soft fabric folds clipped to jacket body
      c.save();
      jacketPath();
      c.clip();

      // Left-half cel shadow
      c.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.26);
      c.beginPath();
      c.moveTo(-110, 860);
      c.lineTo(295, 860);
      c.bezierCurveTo(275, 1250, 245, 1620, 215, 1980);
      c.lineTo(-110, 1980);
      c.closePath();
      c.fill();

      // Warm tungsten key highlight along right shoulder slope & deltoid cap
      c.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.34);
      c.lineWidth = 14;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(552, 886);
      c.bezierCurveTo(650, 912, 730, 942, 785, 972);
      c.bezierCurveTo(822, 992, 834, 1022, 828, 1068);
      c.stroke();

      // Set-in sleeve / armhole seam on right shoulder
      c.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.62);
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(718, 932);
      c.bezierCurveTo(698, 1015, 684, 1110, 678, 1215);
      c.stroke();

      // Subtle center-back yoke seam
      c.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.32);
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(155, 1095);
      c.quadraticCurveTo(366, 1132, 682, 1095);
      c.stroke();

      // Soft fabric drape folds from underarm / collar
      c.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.38);
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(676, 1205);
      c.quadraticCurveTo(602, 1245, 520, 1295);
      c.moveTo(690, 1162);
      c.quadraticCurveTo(635, 1185, 580, 1210);
      c.moveTo(165, 1170);
      c.quadraticCurveTo(225, 1202, 295, 1242);
      c.stroke();

      c.restore();

      // Jacket outer ink outline
      jacketPath();
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 5.5;
      c.stroke();

      // Folded-over olive collar band around neck opening
      const collarBandPath = () => {
        c.beginPath();
        c.moveTo(202, 872);
        c.quadraticCurveTo(366, 972, 528, 872);
        c.quadraticCurveTo(552, 892, 566, 922);
        c.quadraticCurveTo(366, 1035, 166, 922);
        c.quadraticCurveTo(180, 892, 202, 872);
        c.closePath();
      };
      collarBandPath();
      c.fillStyle = mixHex(PALETTE.SER_JACKET, PALETTE.SER_JACKET_SHADOW, 0.25);
      c.fill();
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 4.5;
      c.stroke();

      // Collar seam top-stitching
      c.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.55);
      c.lineWidth = 2.5;
      c.setLineDash([10, 8]);
      c.beginPath();
      c.moveTo(182, 912);
      c.quadraticCurveTo(366, 1018, 550, 912);
      c.stroke();
      c.setLineDash([]);

      // 3. Ears & grey ear-rig / headphone edges visible from behind
      // Left ear & grey ear-rig cup
      c.fillStyle = mixHex(PALETTE.SKIN_SER_SHADOW, PALETTE.SKIN_SER, 0.35);
      c.beginPath();
      c.ellipse(168, 455, 22, 42, -0.14, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 4.5;
      c.stroke();

      // Right ear (warm key lit)
      c.fillStyle = PALETTE.SKIN_SER;
      c.beginPath();
      c.ellipse(548, 455, 22, 42, 0.14, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 4.5;
      c.stroke();

      // Grey ear-rig cups & headband edge (matches S08/S09)
      for (const [ex, dir] of [[156, -1], [562, 1]]) {
        c.fillStyle = PALETTE.SHOP_STEEL;
        c.strokeStyle = PALETTE.INK_BLACK;
        c.lineWidth = 4.5;
        c.beginPath();
        c.ellipse(ex, 452, 20, 38, dir * 0.1, 0, Math.PI * 2);
        c.fill();
        c.stroke();

        c.fillStyle = PALETTE.SHOP_STEEL_LIGHT;
        c.beginPath();
        c.ellipse(ex + dir * 2, 448, 10, 22, dir * 0.1, 0, Math.PI * 2);
        c.fill();
      }

      // Grey headband arc hugging upper crown behind hair
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 22;
      c.beginPath();
      c.arc(360, 415, 224, -Math.PI * 0.92, -Math.PI * 0.08);
      c.stroke();
      c.strokeStyle = PALETTE.SHOP_STEEL;
      c.lineWidth = 14;
      c.beginPath();
      c.arc(360, 415, 224, -Math.PI * 0.92, -Math.PI * 0.08);
      c.stroke();
      c.strokeStyle = hexToRgba(PALETTE.SHOP_STEEL_LIGHT, 0.7);
      c.lineWidth = 4;
      c.beginPath();
      c.arc(360, 415, 228, -Math.PI * 0.65, -Math.PI * 0.15);
      c.stroke();

      // 4. Back of head (full adult skull >= 450px wide, ~1.84x neck width)
      const headHairPath = () => {
        c.beginPath();
        c.moveTo(164, 485);
        c.bezierCurveTo(122, 365, 145, 215, 245, 165);
        c.bezierCurveTo(315, 130, 425, 130, 495, 175);
        c.bezierCurveTo(585, 232, 598, 375, 552, 495);
        c.bezierCurveTo(518, 560, 472, 598, 418, 608);
        c.quadraticCurveTo(362, 622, 305, 608);
        c.bezierCurveTo(250, 596, 198, 556, 164, 485);
        c.closePath();
      };

      headHairPath();
      c.fillStyle = hairBase;
      c.fill();

      // Cel shadow on left side of skull & subtle hair clump contours
      c.save();
      headHairPath();
      c.clip();

      c.fillStyle = hairShadow;
      c.beginPath();
      c.moveTo(120, 120);
      c.lineTo(315, 120);
      c.bezierCurveTo(285, 310, 290, 470, 325, 625);
      c.lineTo(120, 625);
      c.closePath();
      c.fill();

      // Warm tungsten key rim on right side of skull
      c.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.48);
      c.lineWidth = 10;
      c.beginPath();
      c.arc(365, 365, 206, -Math.PI * 0.42, Math.PI * 0.18);
      c.stroke();

      // Swept hair clump lines converging up-left toward the high ponytail tie
      c.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.45);
      c.lineWidth = 3.5;
      c.lineCap = 'round';
      for (const [sx0, sy0, cx0, cy0] of [
        [490, 440, 410, 310],
        [455, 545, 385, 375],
        [375, 585, 330, 405],
        [285, 575, 280, 400],
        [210, 490, 235, 345],
      ]) {
        c.beginPath();
        c.moveTo(sx0, sy0);
        c.quadraticCurveTo(cx0, cy0, 285, 238);
        c.stroke();
      }

      // Soft hair highlight arc
      c.strokeStyle = hexToRgba(hairHi, 0.45);
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(310, 205);
      c.quadraticCurveTo(430, 195, 505, 285);
      c.stroke();
      c.restore();

      headHairPath();
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 5.5;
      c.stroke();

      // 5. High ponytail (matching S08/S09): olive tie at upper-back-left,
      //    tail sweeping up & hanging down to the LEFT side so nape & port are completely clear!
      const tieX = 278;
      const tieY = 232;

      // Teal underlayer strand peeking beneath main ponytail (matches ser.mjs)
      c.fillStyle = hairUnder;
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 4.5;
      c.beginPath();
      c.moveTo(tieX - 10, tieY + 8);
      c.bezierCurveTo(185, 210, 130, 345, 118, 560 + tailSway * 0.6);
      c.quadraticCurveTo(115, 675, 148, 765 + tailSway);
      c.quadraticCurveTo(175, 635, 178, 490);
      c.bezierCurveTo(184, 360, 225, 275, tieX + 4, tieY + 20);
      c.closePath();
      c.fill();
      c.stroke();

      // Subtle cyan/teal highlight on underlayer
      c.strokeStyle = hexToRgba(hairUnderHi, 0.55);
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(155, 360);
      c.quadraticCurveTo(132, 510, 144, 690 + tailSway * 0.8);
      c.stroke();

      // Main high-arching dark ponytail sweeping up-left and hanging down past left shoulder
      c.fillStyle = hairBase;
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 5.5;
      c.beginPath();
      c.moveTo(tieX + 6, tieY - 12);
      c.bezierCurveTo(225, 145, 118, 195, 98, 355);
      c.bezierCurveTo(80, 505, 88, 665, 118, 825 + tailSway);
      c.quadraticCurveTo(148, 745, 152, 625);
      c.bezierCurveTo(158, 495, 168, 365, 210, 290);
      c.quadraticCurveTo(238, 250, tieX - 2, tieY + 14);
      c.closePath();
      c.fill();
      c.stroke();

      // Secondary tapered outer clump & highlight on ponytail
      c.fillStyle = hairShadow;
      c.beginPath();
      c.moveTo(132, 315);
      c.bezierCurveTo(106, 445, 102, 595, 118, 760 + tailSway);
      c.quadraticCurveTo(140, 620, 146, 470);
      c.closePath();
      c.fill();

      c.strokeStyle = hexToRgba(hairHi, 0.55);
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(240, 192);
      c.quadraticCurveTo(148, 222, 124, 345);
      c.stroke();

      // Olive work hair-tie band (matches ser.mjs PALETTE.SER_JACKET)
      c.fillStyle = PALETTE.SER_JACKET;
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 4.5;
      c.beginPath();
      c.ellipse(tieX, tieY, 22, 26, -0.45, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Loose escaping strands around hairline, ears & ponytail
      c.strokeStyle = hairBase;
      c.lineWidth = 4.5;
      c.lineCap = 'round';
      const wisps = [
        [248, 578, 226, 628, 232, 668],
        [296, 602, 286, 642, 294, 672],
        [432, 600, 444, 638, 434, 668],
        [488, 572, 506, 615, 496, 654],
        [258, 254, 212, 315, 198, 378],
      ];
      for (const [x0, y0, cx1, cy1, x1, y1] of wisps) {
        c.beginPath();
        c.moveTo(x0, y0);
        c.quadraticCurveTo(cx1, cy1, x1, y1);
        c.stroke();
      }

      // 6. Circular neck port on the nape just below the hairline (3D metal ring, inflamed scar & heat glow)
      const px = 365;
      const py = 745;
      const portGlow = f < 34 ? 0.68 : 0.32;
      drawGlow(c, px, py, 120, PALETTE.ALERT_RED, portGlow);

      // Inflamed red scar halo
      const scarGrad = c.createRadialGradient(px, py, 48, px, py, 82);
      scarGrad.addColorStop(0, hexToRgba(PALETTE.ALERT_RED, 0.92));
      scarGrad.addColorStop(0.65, hexToRgba(PALETTE.BLOOD_DARK, 0.65));
      scarGrad.addColorStop(1, hexToRgba(PALETTE.ALERT_RED, 0));
      c.fillStyle = scarGrad;
      c.beginPath();
      c.ellipse(px, py, 80, 84, 0, 0, Math.PI * 2);
      c.fill();

      // Outer beveled titanium ring
      const metalGrad = c.createLinearGradient(px - 56, py - 56, px + 56, py + 56);
      metalGrad.addColorStop(0, PALETTE.SHOP_STEEL_LIGHT);
      metalGrad.addColorStop(0.45, PALETTE.SCAR_METAL);
      metalGrad.addColorStop(1, PALETTE.SHOP_STEEL);
      c.fillStyle = metalGrad;
      c.beginPath();
      c.ellipse(px, py, 56, 60, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 4.5;
      c.stroke();

      // Bevel specular highlight arc on upper-right of metal ring
      c.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.72);
      c.lineWidth = 3.5;
      c.beginPath();
      c.ellipse(px, py, 49, 53, 0, -Math.PI * 0.65, Math.PI * 0.15);
      c.stroke();

      // Inner recessed bevel shadow
      c.fillStyle = PALETTE.RAIN_BG;
      c.beginPath();
      c.ellipse(px - 2, py + 2, 39, 42, 0, 0, Math.PI * 2);
      c.fill();

      // Dark socket cavity & glowing pins
      c.fillStyle = PALETTE.INK_BLACK;
      c.beginPath();
      c.ellipse(px - 4, py + 3, 30, 33, 0, 0, Math.PI * 2);
      c.fill();

      drawGlow(c, px - 4, py + 3, 34, PALETTE.HEAT_ORANGE, f < 34 ? 0.85 : 0.42);
      c.strokeStyle = hexToRgba(PALETTE.HEAT_ORANGE, f < 34 ? 0.9 : 0.45);
      c.lineWidth = 2.5;
      c.beginPath();
      c.ellipse(px - 4, py + 3, 20, 22, 0, 0, Math.PI * 2);
      c.stroke();
    });
  });
}

/**
 * Draw insulated tweezers + Val's hand gripping them pen-style from the lower-right.
 * Warm skin, dark duster sleeve with crisp orange piping (NO cyan veins per LOOK.md §2.5).
 */
function drawValHandAndTweezers(ctx, tipX, tipY, angleRad, gripping) {
  const openGap = gripping ? 3 : 9;
  const skinBase = PALETTE.SKIN_VAL;
  const skinShadow = PALETTE.SKIN_VAL_SHADOW;
  const sleeveBase = PALETTE.VAL_DUSTER;
  const sleeveMid = PALETTE.VAL_DUSTER_SHADOW;
  const pipingCol = PALETTE.HEAT_ORANGE;

  withCleanCtx(ctx, () => {
    ctx.translate(tipX, tipY);
    ctx.rotate(angleRad);

    // 1. Back fingers curled underneath the tweezers shaft (middle, ring, pinky)
    for (const [fx, fy, rx, ry, rot] of [
      [258, 34, 46, 17, 0.18],
      [304, 48, 42, 16, 0.28],
      [348, 56, 36, 14, 0.36],
    ]) {
      ctx.fillStyle = skinShadow;
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(fx, fy, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 2. Precision tweezers blades + insulated grip
    const bladeLen = 410;
    for (const side of [-1, 1]) {
      const gap = openGap * side;
      ctx.beginPath();
      ctx.moveTo(0, side * 5 + gap);
      ctx.lineTo(115, side * 12 + gap * 0.5);
      ctx.lineTo(bladeLen, side * 22);
      ctx.lineTo(bladeLen, side * 10);
      ctx.lineTo(115, side * 5 + gap * 0.3);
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

      // Insulated dark grip sleeve on mid-shaft
      ctx.fillStyle = PALETTE.SHOP_RUST;
      ctx.fillRect(150, side > 0 ? 6 : -19, 130, 13);
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(150, side > 0 ? 6 : -19, 130, 13);

      // Sharp metallic specular edge highlight
      ctx.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.85);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(6, side * 3.5 + gap);
      ctx.lineTo(115, side * 9 + gap * 0.45);
      ctx.lineTo(bladeLen - 12, side * 17);
      ctx.stroke();
    }

    // 3. Palm / back of hand bridging wrist (x ~ 410..480) to knuckles (x ~ 250..340)
    ctx.fillStyle = skinBase;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(255, -20);
    ctx.quadraticCurveTo(325, -46, 405, -22);
    ctx.quadraticCurveTo(465, -2, 505, 16);
    ctx.lineTo(505, 132);
    ctx.quadraticCurveTo(405, 142, 310, 102);
    ctx.quadraticCurveTo(245, 72, 250, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cel shadow across lower/outer back of hand
    ctx.fillStyle = hexToRgba(skinShadow, 0.6);
    ctx.beginPath();
    ctx.moveTo(310, 96);
    ctx.quadraticCurveTo(405, 134, 498, 126);
    ctx.lineTo(498, 66);
    ctx.quadraticCurveTo(405, 76, 310, 54);
    ctx.closePath();
    ctx.fill();

    // 4. Index finger wrapping over the top of the tweezers (pen grip)
    ctx.fillStyle = skinBase;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(335, -34);
    ctx.quadraticCurveTo(252, -74, 178, -46);
    ctx.quadraticCurveTo(148, -32, 150, -14);
    ctx.quadraticCurveTo(154, 4, 186, 2);
    ctx.quadraticCurveTo(246, -6, 316, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Index knuckle creases
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(226, -58);
    ctx.quadraticCurveTo(232, -44, 228, -34);
    ctx.moveTo(278, -50);
    ctx.quadraticCurveTo(284, -36, 278, -26);
    ctx.stroke();

    // 5. Thumb pressing the side/top of the tweezers
    ctx.fillStyle = skinBase;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(392, 52);
    ctx.quadraticCurveTo(322, 72, 242, 46);
    ctx.quadraticCurveTo(202, 30, 200, 10);
    ctx.quadraticCurveTo(202, -10, 238, -10);
    ctx.quadraticCurveTo(298, -8, 362, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Thumbnail + warm rim highlight
    ctx.fillStyle = mixHex(skinBase, PALETTE.HEAT_WHITE_HOT, 0.32);
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(220, 4, 14, 9, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.65);
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(155, -20);
    ctx.quadraticCurveTo(185, -54, 260, -54);
    ctx.stroke();

    // 6. Dark duster sleeve & cuff with crisp orange piping extending off lower-right edge
    ctx.fillStyle = sleeveBase;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(465, -4);
    ctx.lineTo(1050, 28);
    ctx.lineTo(1070, 285);
    ctx.lineTo(475, 146);
    ctx.quadraticCurveTo(448, 72, 465, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sleeve shadow fold
    ctx.fillStyle = sleeveMid;
    ctx.beginPath();
    ctx.moveTo(492, 10);
    ctx.lineTo(1020, 42);
    ctx.lineTo(1030, 130);
    ctx.lineTo(482, 82);
    ctx.closePath();
    ctx.fill();

    // Orange cuff piping stripe
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(478, 2);
    ctx.quadraticCurveTo(468, 72, 494, 142);
    ctx.stroke();

    ctx.strokeStyle = pipingCol;
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(478, 2);
    ctx.quadraticCurveTo(468, 72, 494, 142);
    ctx.stroke();
  });
}

function drawRuleCard(ctx, f) {
  if (f < 52 || f > 152) return;
  ensureFontsLoaded();
  const alpha = Math.min(clamp01((f - 52) / 8), clamp01((152 - f) / 8));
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

  // Rack focus nape -> scope at f78-f92
  const rackU = f < 78 ? 0 : f > 92 ? 1 : ease((f - 78) / 14, 'easeInOutQuad');
  const scopeBlur = lerp(0.55, 0.0, rackU);
  const napeBlur = lerp(0.0, 0.55, rackU);
  const camX = lerp(24, -36, ease(t01, 'easeInOutQuad'));

  // Ser's shoulders tense -8 px (f0-24) then exhale/drop +10 px (f25-58)
  const tenseY = f <= 24 ? lerp(0, -8, ease(f / 24, 'easeOutCubic'))
    : f <= 58 ? lerp(-8, 10, ease((f - 24) / 34, 'easeInOutQuad')) : 10;

  // Chip lift at f34 -> drop onto metal tray at f106
  const trayTremble = f >= 106 ? env.motion.spring(t - 106 / 30, [{ t0: 0, amp: 5 }], { freq: 5.5, damping: 0.28 }) : 0;

  withLogical1080(ctx, env, () => {
    // Base fill outside camera transform so camX pan never exposes an edge strip
    ctx.fillStyle = PALETTE.RAIN_BG;
    ctx.fillRect(0, 0, W, H);

    withCameraTransform(ctx, W, H, { zoom, x: camX }, () => {
      // 0.4x Oscilloscope background
      drawOscilloscopeBg(ctx, f, t, scopeBlur);

      // 1.0x Ser's nape & port
      drawSerNapeAndPort(ctx, f, t, tenseY, napeBlur);

      // Steam wisp curling off port after f34
      if (f >= 34 && f <= 145) {
        const steamA = f < 44 ? (f - 34) / 10 : f > 125 ? (145 - f) / 20 : 1;
        drawSteamOrFrost(ctx, { x: 215, y: 520, w: 250, h: 300 }, {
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

      // Tweezers + Val's hand + chip motion (2s cadence, tiny extraction tremor + settle)
      const f2 = env.kit.camera_fx.onTwos(f, 2);
      const t2 = f2 / env.fps;
      const tremorX = f < 34 ? Math.sin(t * 28) * 1.8 : 0;
      const tremorY = f < 34 ? Math.cos(t * 34) * 1.4 : 0;
      const settleY = f >= 106 ? env.motion.spring(t - 106 / 30, [{ t0: 0, amp: -12 }], { freq: 3.2, damping: 0.42 }) : 0;

      let twX = 365 + tremorX;
      let twY = 745 + tenseY + tremorY;
      let twAngle = 0.78;
      let chipX = 365 + tremorX * 0.6;
      let chipY = 745 + tenseY + tremorY * 0.6;
      let gripping = true;

      if (f >= 25 && f < 78) {
        const u = ease((f2 - 25) / 52, 'easeOutCubic');
        twX = lerp(365, 560, u) + tremorX;
        twY = lerp(745 + tenseY, 960, u) + tremorY;
        twAngle = lerp(0.78, 0.72, u);
        chipX = lerp(365, 560, u);
        chipY = lerp(745 + tenseY, 960, u);
      } else if (f >= 78 && f < 106) {
        const u = ease((f2 - 78) / 28, 'easeInOutQuad');
        twX = lerp(560, 775, u);
        twY = lerp(960, 1255, u);
        twAngle = lerp(0.72, 0.82, u);
        chipX = lerp(560, 775, u);
        chipY = lerp(960, 1255, u);
      } else if (f >= 106) {
        gripping = false;
        const dropU = clamp01((f - 106) / 6);
        twX = 785;
        twY = 1228 + settleY;
        twAngle = 0.84;
        chipX = 780;
        chipY = lerp(1255, 1365, dropU);
      }

      // Burnt chip
      burntChip.draw(ctx, {
        x: chipX,
        y: chipY,
        scale: 0.52,
        view: '3/4',
        state: f < 106 ? 'smoking' : 'charred',
        t: t2,
        seed: 709,
        light: LIGHT_WARM_SHOP,
      });

      // Val's hand holding tweezers pen-style (1.3x) — NO cyan veins per LOOK.md §2.5
      drawValHandAndTweezers(ctx, twX, twY, twAngle, gripping);
    });

    drawRuleCard(ctx, f);
  });
}
