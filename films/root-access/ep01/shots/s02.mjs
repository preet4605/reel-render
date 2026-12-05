/**
 * S02 (f75..f164, 90 f / 3.0 s) — EWS · Canyon Crane-Down
 * The Meridian Cut: brutalist vertical canyon of rusted pipes, crumbling catwalks,
 * industrial vents; oily coolant rain streaks diagonally (0.15 rad); Clean Zones glow
 * like a cold white monolith (#F4F7FA) far above the smog ceiling.
 * Camera: BOOK crane-down y -140 -> +60 px easeOutCubic (1.6x/1.0x/0.4x/0.1x parallax).
 * VO: EP01_L00 part 1 of 2 (L-cut into S03).
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawSafeText,
  ensureFontsLoaded,
  hashSeed,
  hexToRgba,
  mulberry32,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import { drawRainLayer } from '../../assets/fx/rain_system.mjs';
import { drawSteamOrFrost } from '../../assets/fx/steam_and_frost.mjs';
import { crane, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S02',
  frames: 90,
  satsuei: 'alley_rain',
  captions: [
    { t0: 12 / 30, t1: 85 / 30, text: 'Neo-Kyoto ke Cut mein\nkuch phenka nahi jaata.' },
  ],
};

const W = 1080;
const H = 1920;

function drawCleanZoneMonolith(ctx, craneY) {
  const skyShiftY = -craneY * 0.1;
  withCleanCtx(ctx, () => {
    ctx.translate(0, skyShiftY);

    // Cold white Clean Zone monolith towering far above the smog ceiling (0.1x)
    const glow = ctx.createRadialGradient(540, 170, 40, 540, 220, 520);
    glow.addColorStop(0, hexToRgba(PALETTE.SYSTEM_WHITE, 0.85));
    glow.addColorStop(0.45, hexToRgba(PALETTE.SLIT_WHITE, 0.32));
    glow.addColorStop(1, hexToRgba(PALETTE.RAIN_BG, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, -100, W, 620);

    // Monolith tower silhouette
    ctx.fillStyle = PALETTE.SYSTEM_WHITE;
    ctx.fillRect(410, -80, 260, 340);
    ctx.fillStyle = PALETTE.SYSTEM_SILVER;
    ctx.fillRect(585, -80, 85, 340);

    // Vertical sterile light bands
    ctx.fillStyle = hexToRgba(PALETTE.PURE_WHITE, 0.85);
    ctx.fillRect(442, -60, 14, 300);
    ctx.fillRect(518, -60, 8, 300);

    // Smog ceiling band separating Clean Zone from The Cut
    const smog = ctx.createLinearGradient(0, 190, 0, 460);
    smog.addColorStop(0, hexToRgba(PALETTE.RAIN_MID, 0.15));
    smog.addColorStop(0.5, hexToRgba(PALETTE.RAIN_LIGHT, 0.72));
    smog.addColorStop(1, hexToRgba(PALETTE.RAIN_BG, 0.94));
    ctx.fillStyle = smog;
    ctx.fillRect(0, 190, W, 290);
  });
}

function drawCanyonMidStructures(ctx, craneY, f) {
  const midShiftY = -craneY * 1.0;
  const neonFlicker = f >= 42 && f <= 44 ? 0.25 : 1.0;

  withCleanCtx(ctx, () => {
    ctx.translate(0, midShiftY);

    // Crumbling catwalks spanning the canyon
    ctx.fillStyle = PALETTE.SHOP_STEEL;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 3.5;
    for (const [y, tilt] of [
      [420, -18],
      [760, 16],
      [1110, -12],
    ]) {
      ctx.beginPath();
      ctx.moveTo(40, y);
      ctx.lineTo(1040, y + tilt);
      ctx.lineTo(1040, y + tilt + 26);
      ctx.lineTo(40, y + 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Guardrail posts
      for (let rx = 90; rx <= 990; rx += 90) {
        const ry = y + (tilt * rx) / 1040;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx, ry - 38);
        ctx.stroke();
      }
    }

    // Rusted vertical industrial pipes
    for (const [px, pw] of [
      [78, 38],
      [135, 22],
      [940, 44],
      [890, 20],
    ]) {
      ctx.fillStyle = PALETTE.SHOP_RUST;
      ctx.fillRect(px, 120, pw, 1680);
      ctx.fillStyle = PALETTE.COPPER_COLD;
      ctx.fillRect(px + pw * 0.65, 120, pw * 0.25, 1680);
      ctx.strokeRect(px, 120, pw, 1680);
    }

    // Mid-ground neon signs (flicker once f42-f44)
    ctx.globalAlpha = neonFlicker;
    drawGlow(ctx, 210, 620, 95, PALETTE.NEON_MAGENTA, 0.45);
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.fillRect(145, 595, 130, 52);
    ctx.strokeStyle = PALETTE.NEON_MAGENTA;
    ctx.lineWidth = 3;
    ctx.strokeRect(145, 595, 130, 52);

    drawGlow(ctx, 860, 920, 95, PALETTE.ROOT_CYAN, 0.4);
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.fillRect(795, 895, 130, 52);
    ctx.strokeStyle = PALETTE.ROOT_CYAN;
    ctx.strokeRect(795, 895, 130, 52);
  });
}

function drawSwayingCablesFg(ctx, craneY, t) {
  const fgShiftY = -craneY * 1.6;
  const swayPx = Math.sin(t * 2.4) * 6;

  withCleanCtx(ctx, () => {
    ctx.translate(0, fgShiftY);
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineCap = 'round';

    const cables = [
      { x0: -20, y0: 260, cx: 540 + swayPx, cy: 360, x1: 1100, y1: 240, w: 18 },
      { x0: -20, y0: 540, cx: 520 - swayPx * 0.8, cy: 650, x1: 1100, y1: 580, w: 12 },
      { x0: -20, y0: 1020, cx: 560 + swayPx * 1.1, cy: 1120, x1: 1100, y1: 990, w: 22 },
    ];
    for (const c of cables) {
      ctx.lineWidth = c.w;
      ctx.beginPath();
      ctx.moveTo(c.x0, c.y0);
      ctx.quadraticCurveTo(c.cx, c.cy, c.x1, c.y1);
      ctx.stroke();

      // Faint cyan/rain rim on upper edge of foreground cables
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = hexToRgba(PALETTE.RAIN_STREAK, 0.35);
      ctx.beginPath();
      ctx.moveTo(c.x0, c.y0 - c.w * 0.45);
      ctx.quadraticCurveTo(c.cx, c.cy - c.w * 0.45, c.x1, c.y1 - c.w * 0.45);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.INK_BLACK;
    }
  });
}

function drawLocationCard(ctx, f) {
  if (f < 10 || f > 75) return;
  ensureFontsLoaded();
  const alphaIn = clamp01((f - 10) / 8);
  const alphaOut = clamp01((75 - f) / 8);
  const alpha = Math.min(alphaIn, alphaOut);
  if (alpha <= 0.01) return;

  withCleanCtx(ctx, () => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.72);
    ctx.fillRect(54, 228, 690, 56);
    ctx.fillStyle = PALETTE.HEAT_AMBER;
    ctx.fillRect(54, 228, 6, 56);

    drawSafeText(ctx, 'NEO-KYOTO · LOWER SECTORS · THE CUT', 76, 265, {
      s: 1,
      size: 26,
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
  const t01 = f / Math.max(1, meta.frames - 1);
  const craneY = crane(t01, -140, 60, 'easeOutCubic');
  const cam = { x: 0, y: craneY, zoom: 1.02 + t01 * 0.04, shakeX: 0, shakeY: 0, dutchDeg: 0 };
  const t = env.t;
  const t2 = env.kit.camera_fx.cadenceTime(t, 2, env.fps);

  withLogical1080(ctx, env, () => {
    // 1. Sky + Far canyon (0.1x / 0.4x)
    const alleyOpts = { width: W, height: H, view: 'establish', state: 'neon_rain', cam, t, seed: 202, alley: { angle: 'normal', signs: 'dense_neon', neonPalette: 'cyan_amber', clutter: 'cables_dense', streetDepth: 'deep' } };
    rainAlley.drawLayer(ctx, 'sky', alleyOpts);
    drawCleanZoneMonolith(ctx, craneY);
    rainAlley.drawLayer(ctx, 'far', alleyOpts);

    // 2. Back rain (0.4x)
    drawRainLayer(ctx, 'back', { x: 0, y: 0, w: W, h: H }, { t, wind: 0.15, cam, seed: 203 });

    // 1.0x Mid canyon + vents
    rainAlley.drawLayer(ctx, 'mid', alleyOpts);
    drawCanyonMidStructures(ctx, craneY, f);

    // Vent steam plumes curling upward on 2s cadence (f31-f89)
    const steamU = clamp01((f - 20) / 55);
    if (steamU > 0.02) {
      const steamLight = { key: PALETTE.SLIT_WHITE, keyDir: [0, -1], keyIntensity: 0.65, ambient: 0.25 };
      drawSteamOrFrost(ctx, { x: 140, y: 420, w: 320, h: 480 }, {
        state: 'boiler_fog',
        t: t2,
        seed: 204,
        light: steamLight,
        alpha: 0.45 * steamU,
      });
      drawSteamOrFrost(ctx, { x: 640, y: 650, w: 320, h: 520 }, {
        state: 'collar_steam',
        t: t2 + 0.5,
        seed: 205,
        light: steamLight,
        alpha: 0.4 * steamU,
      });
    }

    // 2. Mid rain (1.0x)
    drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, { t, wind: 0.15, cam, seed: 206 });

    // Near & FG canyon (1.3x / 1.6x)
    rainAlley.drawLayer(ctx, 'near', alleyOpts);
    drawSwayingCablesFg(ctx, craneY, t);
    rainAlley.drawLayer(ctx, 'fg', alleyOpts);
    drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, { t, wind: 0.15, cam, seed: 207 });

    // Location card
    drawLocationCard(ctx, f);
  });
}
