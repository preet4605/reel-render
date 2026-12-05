/**
 * S26 · 1:00.0–1:03.0 (90 f) · Macro · Thumb Over Deletion (PEAK · 64.9%–68.2%)
 * Black tactical-gloved thumb hovering a hair above a glowing crimson prompt on
 * the rain-beaded tablet: `> [ INITIATE REMOTE DELETION ]`.
 * Layers: rain droplets (1.3x), gloved thumb + screen (1.0x).
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawSafeText,
  ensureFontsLoaded,
  hashSeed,
  hexToRgba,
  lerp,
  mulberry32,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as deleteBar from '../../assets/hud/delete_bar.mjs';
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import { drawHudTag } from '../lib/labels.mjs';

export const meta = {
  id: 'S26',
  frames: 90,
  satsuei: 'iden_reveal',
  satsueiOverrides: {},
  captions: [
    { t0: 8 / 30, t1: 82 / 30, text: 'Port nahi bachega. …Wipe shuru kar rahi hoon.' },
  ],
};

const W = 1080;
const H = 1920;

function drawMacroTabletScreen(ctx, f, f2, t) {
  ensureFontsLoaded();

  // Dark slate & brushed white-metal tablet bezel filling frame
  ctx.fillStyle = PALETTE.RAIN_BG;
  ctx.fillRect(0, 0, W, H);

  // Outer white ceramic tablet frame
  ctx.fillStyle = PALETTE.LAB_WHITE;
  ctx.beginPath();
  ctx.roundRect(54, 170, 972, 1580, 42);
  ctx.fill();
  ctx.strokeStyle = PALETTE.INK_BLACK;
  ctx.lineWidth = 8;
  ctx.stroke();

  // Dark glass display
  ctx.fillStyle = PALETTE.INK_BLACK;
  ctx.beginPath();
  ctx.roundRect(92, 220, 896, 1480, 24);
  ctx.fill();

  // Subtle scanlines on glass
  ctx.fillStyle = hexToRgba(PALETTE.SYSTEM_WHITE, 0.03);
  for (let y = 230; y < 1690; y += 8) {
    ctx.fillRect(96, y, 888, 2);
  }

  // Top telemetry header
  drawSafeText(ctx, 'WARDEN OS // TERMINAL 114-K09', 124, 274, {
    s: 1,
    size: 28,
    bold: true,
    color: PALETTE.SYSTEM_SILVER,
    strokeWidth: 0,
    align: 'left',
  });
  drawHudTag(ctx, {
    text: 'TARGET: KAEL · PORT 88% CRITICAL',
    x: 118,
    y: 298,
    size: 38,
    color: PALETTE.HEAT_ORANGE,
    accentColor: PALETTE.HEAT_ORANGE,
    maxWidth: 800,
    padLeft: 24,
    padRight: 24,
    padY: 14,
  });

  // Delete bar HUD countdown/progress (assets/hud/delete_bar.mjs)
  deleteBar.draw(ctx, {
    x: 60,
    y: 70,
    width: W,
    height: H,
    state: 'deleting',
    t,
    seed: 2601,
    data: { progress: 0.88 },
  });

  drawHudTag(ctx, {
    text: 'SCOPE: BLOCK 7 · ALL LINKED PORTS',
    x: 118,
    y: 790,
    size: 38,
    color: PALETTE.SYSTEM_WHITE,
    accentColor: PALETTE.WARDEN_RED,
    maxWidth: 800,
    padLeft: 24,
    padRight: 24,
    padY: 14,
  });

  // Crimson pulse on 2s cadence
  const pulse2s = 0.72 + 0.28 * Math.sin((f2 / 30) * 6.5);
  const bx = 132;
  const by = 920;
  const bw = 816;
  const bh = 220;

  drawGlow(ctx, 540, by + bh * 0.5, 420, PALETTE.ALERT_RED, 0.38 * pulse2s);

  // Glowing crimson prompt button: > [ INITIATE REMOTE DELETION ]
  const btnGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
  btnGrad.addColorStop(0, hexToRgba(PALETTE.WARDEN_CRIMSON, 0.92));
  btnGrad.addColorStop(1, hexToRgba(PALETTE.BLOOD_DARK, 0.96));
  ctx.fillStyle = btnGrad;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 18);
  ctx.fill();

  ctx.strokeStyle = hexToRgba(PALETTE.ALERT_RED, 0.95 * pulse2s);
  ctx.lineWidth = 5;
  ctx.stroke();

  drawSafeText(ctx, '> [ INITIATE REMOTE DELETION ]', 540, by + bh * 0.5, {
    s: 1,
    size: 36,
    bold: true,
    color: PALETTE.PURE_WHITE,
    strokeColor: PALETTE.INK_BLACK,
    strokeWidth: 4,
    align: 'center',
    baseline: 'middle',
  });

  // Diagonal glass reflection
  ctx.fillStyle = hexToRgba(PALETTE.SLIT_WHITE, 0.06);
  ctx.beginPath();
  ctx.moveTo(92, 220);
  ctx.lineTo(620, 220);
  ctx.lineTo(92, 1080);
  ctx.closePath();
  ctx.fill();
}

function drawGlovedThumb(ctx, f, f2) {
  // Choreo:
  // f0-f44: poised 3 mm above glass
  // f45-f70: subtle 1 px micro-tremor at f45 as thumb descends 1 mm closer
  // f71-f89: freezes right above contact (f84-f89 dead air)
  const descendU = ease(clamp01((f2 - 45) / 25), 'easeInOutCubic');
  const tremor = f >= 45 && f <= 70 ? Math.sin(f2 * 19.0) * 1.2 : 0;

  const tx = 720 + lerp(0, -18, descendU) + tremor;
  const ty = 1235 + lerp(0, -32, descendU) + tremor * 0.5;
  const shadowOff = lerp(42, 18, descendU);

  withCleanCtx(ctx, () => {
    // Drop shadow onto tablet glass showing 3 mm -> 2 mm hover gap
    ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.55);
    ctx.beginPath();
    ctx.ellipse(tx - shadowOff * 0.5, ty + shadowOff, 145, 95, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Tactical gloved thumb silhouette (angled from lower-right)
    ctx.translate(tx, ty);
    ctx.rotate(-0.42);

    // Thumb base + knuckle
    ctx.fillStyle = PALETTE.IDEN_UNDERSUIT;
    ctx.beginPath();
    ctx.roundRect(-130, -90, 560, 210, 95);
    ctx.fill();

    // Cel-shaded shadow & armored knuckle plate
    ctx.fillStyle = PALETTE.IDEN_UNDERSUIT_SHADOW;
    ctx.beginPath();
    ctx.roundRect(-110, 20, 520, 95, 60);
    ctx.fill();

    // Ceramic white knuckle guard on glove
    ctx.fillStyle = PALETTE.SYSTEM_WHITE;
    ctx.beginPath();
    ctx.roundRect(120, -74, 150, 140, 24);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Crimson rim bounce on thumb tip from button below
    ctx.strokeStyle = hexToRgba(PALETTE.ALERT_RED, 0.72);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(-40, 15, 92, Math.PI * 0.55, Math.PI * 1.45);
    ctx.stroke();

    // Ink outline
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.roundRect(-130, -90, 560, 210, 95);
    ctx.stroke();
  });
}

function drawScreenRainDroplets(ctx, t, seed) {
  // 1.3x parallax rain droplets sliding across tablet screen edge
  const rng = mulberry32(hashSeed(seed, 's26_droplets'));
  withCleanCtx(ctx, () => {
    for (let i = 0; i < 22; i++) {
      const dx = 110 + rng() * 860;
      const dy0 = 240 + rng() * 1400;
      const slide = (t * (35 + rng() * 65)) % 180;
      const dy = dy0 + slide;
      const r = 4 + rng() * 7;

      ctx.fillStyle = hexToRgba(PALETTE.RAIN_FROZEN, 0.42);
      ctx.beginPath();
      ctx.ellipse(dx, dy, r * 0.8, r * 1.35, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hexToRgba(PALETTE.PURE_WHITE, 0.75);
      ctx.beginPath();
      ctx.arc(dx - r * 0.25, dy - r * 0.35, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function draw(ctx, f, env) {
  const t = env.t;
  const seed = env.seed ?? 2601;
  const { kit } = env;

  const f2 = kit.camera_fx.onTwos(f, 2);

  // Contract: 85mm locked push-in 1.00 -> 1.15 toward thumb/button
  const cam = {
    x: lerp(0, -32, clamp01(f / 89)),
    y: lerp(0, -48, clamp01(f / 89)),
    zoom: lerp(1.0, 1.15, clamp01(f / 89)),
    dutchDeg: 0,
  };

  withLogical1080(ctx, env, () => {
    withCameraTransform(ctx, W, H, cam, () => {
      // 1. Tablet UI + crimson prompt (1.0x)
      drawMacroTabletScreen(ctx, f, f2, t);

      // 2. Gloved thumb on subject layer
      const subCanvas = env.layer('subject');
      const sctx = subCanvas.getContext('2d');
      withLogical1080(sctx, env, () => {
        withCameraTransform(sctx, W, H, cam, () => {
          drawGlovedThumb(sctx, f, f2);
        });
      });

      withCleanCtx(ctx, () => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(subCanvas, 0, 0);
      });

      // 3. Foreground rain droplets (1.3x)
      drawScreenRainDroplets(ctx, t, seed);
    });
  });
}
