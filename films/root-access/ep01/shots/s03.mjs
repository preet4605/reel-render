/**
 * S03 (f165..f239, 75 f / 2.5 s) — WS · Street Vents & Billboard
 * Gaunt citizens in ragged coats huddle around steaming thermal vents, rain pooling black
 * at their feet; cracked flickering holo-billboard above: "SYSTEM INTEGRITY IS MERCY."
 * Camera: PAN horizontal L->R 90 px linear; cadence 1s (pan/rain), 3s (citizen shiver).
 * Billboard 2-frame glitch at f48–f50.
 * VO: EP01_L00 part 2 of 2 (continuation from S02).
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  drawGlow,
  drawSafeText,
  ensureFontsLoaded,
  hexToRgba,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as bystanders from '../../assets/characters/bystanders.mjs';
import { drawRainLayer } from '../../assets/fx/rain_system.mjs';
import { drawSteamOrFrost } from '../../assets/fx/steam_and_frost.mjs';
import { ease, pushIn, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S03',
  frames: 75,
  satsuei: 'alley_rain',
  captions: [
    { t0: 4 / 30, t1: 70 / 30, text: 'Machine ko patch milta hai…\ninsaan ko bas heat.' },
  ],
};

const W = 1080;
const H = 1920;

function drawHoloBillboard(ctx, camX, f) {
  ensureFontsLoaded();
  const isGlitch = f >= 48 && f <= 50;
  const bx = 460 - camX * 0.4;
  const by = 410;
  const bw = 520;
  const bh = 230;

  withCleanCtx(ctx, () => {
    const gx = isGlitch ? (f % 2 === 0 ? -12 : 14) : 0;
    const gy = isGlitch ? -4 : 0;
    ctx.translate(bx + gx, by + gy);

    // Cold glare wash
    drawGlow(ctx, bw * 0.5, bh * 0.5, 310, isGlitch ? PALETTE.ALERT_RED : PALETTE.ROOT_CYAN, isGlitch ? 0.5 : 0.32);

    // Frame
    ctx.fillStyle = hexToRgba(PALETTE.RAIN_BG, 0.88);
    ctx.fillRect(0, 0, bw, bh);
    ctx.strokeStyle = isGlitch ? PALETTE.SYSTEM_WHITE : PALETTE.ROOT_CYAN;
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, bw, bh);

    // Scanlines
    ctx.fillStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.08);
    for (let y = 8; y < bh; y += 10) {
      ctx.fillRect(4, y, bw - 8, 2);
    }

    // Cracked glass lines
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.lineTo(135, 92);
    ctx.lineTo(190, 145);
    ctx.moveTo(bw, 175);
    ctx.lineTo(bw - 110, 130);
    ctx.stroke();

    if (isGlitch) {
      ctx.fillStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.45);
      ctx.fillRect(18, 42, bw - 48, 18);
      ctx.fillRect(65, 132, bw - 120, 22);
    }

    drawSafeText(ctx, 'SYSTEM INTEGRITY', bw * 0.5, 96, {
      s: 1,
      size: 40,
      bold: true,
      color: isGlitch ? PALETTE.ROOT_CYAN_PALE : PALETTE.SYSTEM_WHITE,
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: 5,
      align: 'center',
      baseline: 'alphabetic',
    });
    drawSafeText(ctx, 'IS MERCY.', bw * 0.5, 160, {
      s: 1,
      size: 46,
      bold: true,
      color: isGlitch ? PALETTE.HEAT_ORANGE : PALETTE.ROOT_CYAN,
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: 5,
      align: 'center',
      baseline: 'alphabetic',
    });
  });
}

function drawThermalVentAndPuddles(ctx, camX, t) {
  const vx = 470 - camX;
  const vy = 1380;

  withCleanCtx(ctx, () => {
    // Dark wet concrete ground
    ctx.fillStyle = PALETTE.RAIN_MID;
    ctx.fillRect(0, 1310, W, 610);

    // Orange-lit thermal vent grate
    drawGlow(ctx, vx, vy + 10, 190, PALETTE.HEAT_ORANGE, 0.48);
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.fillRect(vx - 115, vy - 18, 230, 56);
    ctx.fillStyle = hexToRgba(PALETTE.HEAT_EMBER, 0.72);
    ctx.fillRect(vx - 102, vy - 8, 204, 36);

    ctx.strokeStyle = PALETTE.SHOP_STEEL_LIGHT;
    ctx.lineWidth = 4;
    for (let gx = vx - 95; gx <= vx + 95; gx += 24) {
      ctx.beginPath();
      ctx.moveTo(gx, vy - 14);
      ctx.lineTo(gx, vy + 34);
      ctx.stroke();
    }
    ctx.strokeRect(vx - 115, vy - 18, 230, 56);
  });
}

export function draw(ctx, f, env) {
  const t01 = f / Math.max(1, meta.frames - 1);
  // Horizontal pan L->R 140 px with subtle 1.02 -> 1.12 push-in for visible 2.5D parallax
  const panX = -70 + 140 * ease(t01, 'easeInOutQuad');
  const zoom = pushIn(t01, 0.10, 'easeInOutQuad') * 1.02;
  const cam = { x: panX, y: 0, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };
  const t = env.t;

  // 3s cadence for citizen shiver
  const f3 = env.kit.camera_fx.onThrees(f);
  const t3 = f3 / env.fps;
  const shiver = Math.sin(t3 * 22) * 3.5;

  withLogical1080(ctx, env, () => {
    const alleyOpts = { width: W, height: H, view: 'establish', state: 'neon_rain', cam, t, seed: 303, alley: { angle: 'low', signs: 'kat4_cyan', neonPalette: 'cyan_amber', clutter: 'pipes_heavy', streetDepth: 'wide' } };
    rainAlley.drawLayer(ctx, 'sky', alleyOpts);
    rainAlley.drawLayer(ctx, 'far', alleyOpts);
    drawHoloBillboard(ctx, panX, f);

    drawRainLayer(ctx, 'back', { x: 0, y: 0, w: W, h: H }, { t, wind: 0.14, cam, seed: 304 });
    rainAlley.drawLayer(ctx, 'mid', alleyOpts);

    drawThermalVentAndPuddles(ctx, panX, t);

    // Rain ripples & splashes on wet concrete (1s)
    for (const [rx, ry, atF] of [
      [250 - panX, 1520, (f % 18)],
      [680 - panX, 1490, ((f + 7) % 18)],
      [520 - panX, 1610, ((f + 12) % 18)],
    ]) {
      env.kit.physics.ripples(ctx, { x: rx, y: ry, frame: f, at: f - atF, maxRadius: 48, count: 2, color: PALETTE.RAIN_STREAK });
      env.kit.physics.splash(ctx, { x: rx, y: ry, frame: f, at: f - atF, size: 0.85, seed: 305 });
    }

    // 3. Subject layer: 3 huddled figures around the vent on 3s
    const sub = env.layer('subject');
    const sctx = sub.getContext('2d');
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);

    const dropHead = f >= 36 ? Math.min(1, (f - 36) / 14) * 6 : 0;

    bystanders.draw(sctx, {
      x: 330 - panX + shiver * 0.5,
      y: 1385,
      scale: 0.92,
      pose: 'mother_bun',
      state: 'hiding_pillars',
      t: t3,
      seed: 310,
      light: { key: PALETTE.HEAT_ORANGE, keyDir: [0.8, 0.3], keyIntensity: 0.75, rim: PALETTE.ROOT_CYAN, rimSide: 'right', rimIntensity: 0.4 },
    });

    // Closest man rubbing wrists over vent grate, shivering on 3s, head drops after f36
    bystanders.draw(sctx, {
      x: 495 - panX + shiver,
      y: 1405 + dropHead,
      scale: 1.0,
      pose: 'coat_worker',
      state: 'hiding_pillars',
      t: t3,
      seed: 311,
      light: { key: PALETTE.HEAT_ORANGE, keyDir: [0, 1], keyIntensity: 0.9, rim: PALETTE.ROOT_CYAN, rimSide: 'top', rimIntensity: 0.45 },
    });

    bystanders.draw(sctx, {
      x: 690 - panX - shiver * 0.4,
      y: 1380,
      scale: 0.94,
      pose: 'hooded_youth',
      state: 'hiding_pillars',
      t: t3,
      seed: 312,
      light: { key: PALETTE.HEAT_ORANGE, keyDir: [-0.8, 0.3], keyIntensity: 0.75, rim: PALETTE.ROOT_CYAN, rimSide: 'left', rimIntensity: 0.4 },
    });

    sctx.restore();
    ctx.drawImage(sub, 0, 0, W, H);

    // Steam curling around boots from thermal vent
    drawSteamOrFrost(ctx, { x: 310 - panX, y: 1120, w: 340, h: 320 }, {
      state: 'collar_steam',
      t,
      seed: 315,
      light: { key: PALETTE.HEAT_ORANGE, keyDir: [0, 1], keyIntensity: 0.7, ambient: 0.25 },
      alpha: 0.46,
    });

    drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, { t, wind: 0.14, cam, seed: 316 });
    rainAlley.drawLayer(ctx, 'near', alleyOpts);
    rainAlley.drawLayer(ctx, 'fg', alleyOpts);
    drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, { t, wind: 0.14, cam, seed: 317 });
  });
}
