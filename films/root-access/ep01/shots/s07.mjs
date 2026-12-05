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
      // Blurred dark bench shelves
      c.fillStyle = PALETTE.RAIN_BG;
      c.fillRect(0, 0, W, H);
      c.fillStyle = PALETTE.SHOP_RUST;
      c.fillRect(0, 620, W, 1300);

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

      // Ser's hair bun & neck in OTS macro
      c.fillStyle = PALETTE.HAIR_SER;
      c.beginPath();
      c.ellipse(390, 560, 210, 175, -0.15, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 5;
      c.stroke();

      // Neck & shoulders
      const neckGrad = c.createLinearGradient(140, 700, 620, 1320);
      neckGrad.addColorStop(0, PALETTE.SKIN_SER_SHADOW);
      neckGrad.addColorStop(0.55, PALETTE.SKIN_SER);
      neckGrad.addColorStop(1, mixHex(PALETTE.SKIN_SER, PALETTE.HEAT_AMBER, 0.2));
      c.fillStyle = neckGrad;
      c.beginPath();
      c.moveTo(160, 680);
      c.quadraticCurveTo(210, 960, 130, 1360);
      c.lineTo(640, 1360);
      c.quadraticCurveTo(540, 1000, 565, 680);
      c.closePath();
      c.fill();
      c.stroke();

      // Olive dock jacket collar
      c.fillStyle = PALETTE.SER_JACKET;
      c.beginPath();
      c.moveTo(40, 1290);
      c.quadraticCurveTo(380, 1220, 710, 1320);
      c.lineTo(740, 1660);
      c.lineTo(20, 1660);
      c.closePath();
      c.fill();
      c.stroke();

      // Circular neck port scar, red at edges
      const px = 385;
      const py = 960;
      drawGlow(c, px, py, 95, PALETTE.ALERT_RED, f < 34 ? 0.55 : 0.25);

      c.fillStyle = PALETTE.ALERT_RED;
      c.beginPath();
      c.ellipse(px, py, 68, 72, 0, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = PALETTE.SCAR_METAL;
      c.beginPath();
      c.ellipse(px, py, 56, 60, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      c.fillStyle = PALETTE.INK_BLACK;
      c.beginPath();
      c.ellipse(px, py, 32, 34, 0, 0, Math.PI * 2);
      c.fill();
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
      grad.addColorStop(0, PALETTE.HAIR_PLATINUM_SHADOW);
      grad.addColorStop(0.55, PALETTE.SHOP_STEEL_LIGHT);
      grad.addColorStop(1, PALETTE.SHOP_STEEL);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 3.5;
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
      let twX = 520;
      let twY = 1020;
      let chipX = 385;
      let chipY = 960 + tenseY;
      let gripping = true;

      if (f >= 25 && f < 64) {
        const u = ease((f2 - 25) / 38, 'easeOutCubic');
        twX = lerp(520, 680, u);
        twY = lerp(1020, 1080, u);
        chipX = lerp(385, 560, u);
        chipY = lerp(960, 1040, u);
      } else if (f >= 64 && f < 86) {
        const u = ease((f2 - 64) / 22, 'easeInOutQuad');
        twX = lerp(680, 820, u);
        twY = lerp(1080, 1260, u);
        chipX = lerp(560, 775, u);
        chipY = lerp(1040, 1260, u);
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
