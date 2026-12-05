/**
 * S04 (f240..f299, 60 f / 2.0 s) — MS · Val's Shop Exterior
 * Val's repair den wedged under a massive concrete pillar; shuttered metal door with
 * warm tungsten orange light leaking from bottom slit (#FFAE42); ONE hand-painted
 * corrugated tin sign dangling from frayed wires: "VAL'S RECOVERY & LOGIC".
 * Corroded pipe vents a hard white steam plume across the sign (f18-f42); steam wipes
 * foreground (f48-f59) as camera pushes toward glowing slit before smash cut.
 * Camera: TU push-in scale 1.00 -> 1.10 easeInCubic toward shutter slit.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawSafeText,
  ensureFontsLoaded,
  hexToRgba,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as shopShutter from '../../assets/props/shop_shutter.mjs';
import { drawRainLayer } from '../../assets/fx/rain_system.mjs';
import { drawSteamOrFrost } from '../../assets/fx/steam_and_frost.mjs';
import { ease, pushIn, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S04',
  frames: 60,
  satsuei: 'alley_rain',
  captions: [],
};

const W = 1080;
const H = 1920;

function drawConcretePillarAndDen(ctx, t) {
  withCleanCtx(ctx, () => {
    // Massive concrete pillar flanking right/top
    ctx.fillStyle = PALETTE.RAIN_MID;
    ctx.fillRect(760, 0, 320, 1520);
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.fillRect(760, 0, 26, 1520);

    // Shop brick/metal facade
    ctx.fillStyle = PALETTE.SHOP_RUST;
    ctx.fillRect(40, 480, 720, 1020);
    ctx.fillStyle = PALETTE.SHOP_STEEL;
    ctx.fillRect(40, 480, 720, 75);

    // Awning lip
    ctx.fillStyle = PALETTE.SHOP_STEEL_LIGHT;
    ctx.beginPath();
    ctx.moveTo(20, 620);
    ctx.lineTo(780, 620);
    ctx.lineTo(800, 675);
    ctx.lineTo(0, 675);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Wet street & curb
    ctx.fillStyle = PALETTE.RAIN_BG;
    ctx.fillRect(0, 1490, W, 430);
    ctx.fillStyle = PALETTE.RAIN_LIGHT;
    ctx.fillRect(0, 1485, W, 12);

    // Corroded steam pipe on upper-left
    ctx.fillStyle = PALETTE.COPPER_COLD;
    ctx.fillRect(-10, 360, 240, 38);
    ctx.fillRect(190, 360, 42, 160);
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 3.5;
    ctx.strokeRect(-10, 360, 240, 38);
    ctx.strokeRect(190, 360, 42, 160);
  });
}

function drawSingleTinSign(ctx, f, env) {
  ensureFontsLoaded();
  const f2 = env.kit.camera_fx.onTwos(f, 2);
  const t2 = f2 / env.fps;
  const swingRad = (Math.sin(t2 * 3.4) * 5.5 * Math.PI) / 180; // ±5.5° wind sway on 2s

  withCleanCtx(ctx, () => {
    const anchorX = 400;
    const anchorY = 675;

    // Frayed wires
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(anchorX - 165, anchorY);
    ctx.lineTo(anchorX - 155, anchorY + 62);
    ctx.moveTo(anchorX + 165, anchorY);
    ctx.lineTo(anchorX + 155, anchorY + 62);
    ctx.stroke();

    ctx.translate(anchorX, anchorY + 115);
    ctx.rotate(swingRad);

    const sw = 440;
    const sh = 108;
    ctx.fillStyle = PALETTE.SHOP_STEEL;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4.5;
    ctx.fillRect(-sw * 0.5, -sh * 0.5, sw, sh);
    ctx.strokeRect(-sw * 0.5, -sh * 0.5, sw, sh);

    // Corrugated ribs
    ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.35);
    for (let ry = -sh * 0.5 + 10; ry < sh * 0.5; ry += 16) {
      ctx.fillRect(-sw * 0.5 + 4, ry, sw - 8, 4);
    }

    // Dark painted backing
    ctx.fillStyle = hexToRgba(PALETTE.RAIN_BG, 0.78);
    ctx.fillRect(-sw * 0.5 + 14, -sh * 0.5 + 14, sw - 28, sh - 28);

    // Single sign text: VAL'S RECOVERY & LOGIC
    drawSafeText(ctx, "VAL'S RECOVERY & LOGIC", 0, 10, {
      s: 1,
      size: 29,
      bold: true,
      color: PALETTE.HEAT_AMBER,
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: 4,
      align: 'center',
      baseline: 'alphabetic',
      maxWidth: sw - 44,
    });
  });
}

function drawShutterOrangeSlitLeak(ctx, t) {
  const flicker = 0.94 + 0.06 * Math.sin(t * 8.1);
  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    // Warm tungsten orange light leaking from bottom slit (#FFAE42)
    drawGlow(ctx, 405, 1478, 220, PALETTE.HEAT_AMBER, 0.55 * flicker);
    ctx.fillStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.92 * flicker);
    ctx.fillRect(145, 1468, 520, 14);

    // Spill onto wet pavement
    const spill = ctx.createLinearGradient(405, 1480, 405, 1780);
    spill.addColorStop(0, hexToRgba(PALETTE.HEAT_AMBER, 0.62 * flicker));
    spill.addColorStop(0.45, hexToRgba(PALETTE.HEAT_ORANGE, 0.24 * flicker));
    spill.addColorStop(1, hexToRgba(PALETTE.HEAT_ORANGE, 0));
    ctx.fillStyle = spill;
    ctx.beginPath();
    ctx.moveTo(145, 1482);
    ctx.lineTo(665, 1482);
    ctx.lineTo(780, 1790);
    ctx.lineTo(40, 1790);
    ctx.closePath();
    ctx.fill();
  });
}

export function draw(ctx, f, env) {
  const t01 = f / Math.max(1, meta.frames - 1);
  // TU push-in 1.00 -> 1.18 easeInOutQuad toward shutter slit
  const zoom = pushIn(t01, 0.18, 'easeInOutQuad');
  const pushY = -ease(t01, 'easeInOutQuad') * 135;
  const cam = { x: 0, y: pushY, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };
  const t = env.t;
  const t2 = env.kit.camera_fx.cadenceTime(t, 2, env.fps);

  withLogical1080(ctx, env, () => {
    const alleyOpts = { width: W, height: H, view: 'establish', state: 'neon_rain', cam, t, seed: 401, alley: { angle: 'side_left', signs: 'chai_amber', neonPalette: 'amber_red', clutter: 'crates_left', streetDepth: 'normal' } };
    rainAlley.drawLayer(ctx, 'sky', alleyOpts);
    rainAlley.drawLayer(ctx, 'far', alleyOpts);
    drawRainLayer(ctx, 'back', { x: 0, y: 0, w: W, h: H }, { t, wind: 0.16, cam, seed: 402 });

    withCameraTransform(ctx, W, H, { zoom, y: pushY }, () => {
      drawConcretePillarAndDen(ctx, t);

      // Corrugated shutter door
      shopShutter.draw(ctx, {
        x: 405,
        y: 1185,
        scale: 1.55,
        view: 'front',
        state: 'closed_slit',
        t,
        seed: 403,
        light: { key: PALETTE.HEAT_AMBER, keyDir: [0, 1], keyIntensity: 0.7, ambient: 0.18 },
      });

      drawShutterOrangeSlitLeak(ctx, t);
      drawSingleTinSign(ctx, f, env);
    });

    // Hard white steam plume from corroded pipe (f10-f45) + foreground steam wipe (f48-f59)
    const steamLight = { key: PALETTE.SLIT_WHITE, keyDir: [0, -1], keyIntensity: 0.75, ambient: 0.25 };
    if (f >= 10 && f <= 45) {
      const steamA = f < 16 ? (f - 10) / 6 : f > 38 ? (45 - f) / 7 : 1;
      drawSteamOrFrost(ctx, { x: 60, y: 410, w: 640, h: 520 }, {
        state: 'sink_jet',
        t: t2,
        seed: 404,
        light: steamLight,
        alpha: 0.82 * clamp01(steamA),
      });
    }

    drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, { t, wind: 0.16, cam, seed: 405 });
    drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, { t, wind: 0.16, cam, seed: 406 });

    if (f >= 48) {
      const wipeU = clamp01((f - 48) / 11);
      drawSteamOrFrost(ctx, { x: -80, y: 520, w: W + 160, h: 1200 }, {
        state: 'boiler_fog',
        t,
        seed: 407,
        light: steamLight,
        alpha: 0.88 * wipeU,
      });
    }
  });
}
