/**
 * S11 (f1032..f1094, 63 f / 2.1 s) — Macro Insert · The Bench Tremor
 * Top-down on scarred steel bench: hex wrench, tiny copper screws, tin mug of cold coffee.
 * Static f0–f11, then 35mm tremor builds f12–f50 (small rattles grow; screws walk),
 * copper screw drops off edge at f50–f62.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  easeOutCubic,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as tinMug from '../../assets/props/tin_mug.mjs';
import {
  ease,
  handheldShake,
  pushIn,
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';
import {
  drawLampFlickerOverlay,
  drawSoftVignette,
  H,
  LIGHT_WARM_SHOP,
  W,
} from './_shop_common.mjs';

export const meta = {
  id: 'S11',
  frames: 63,
  satsuei: 'shop_night',
  captions: [],
};

function drawHexWrench(ctx, x, y, rot, jitterX, jitterY) {
  withCleanCtx(ctx, () => {
    ctx.translate(x + jitterX, y + jitterY);
    ctx.rotate(rot);

    // Shadow
    ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.45);
    ctx.beginPath();
    ctx.roundRect(-165, 10, 310, 26, 8);
    ctx.fill();

    // L-shaped steel hex wrench
    ctx.fillStyle = PALETTE.SHOP_STEEL_LIGHT;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-170, -12);
    ctx.lineTo(135, -12);
    ctx.quadraticCurveTo(158, -12, 158, 12);
    ctx.lineTo(158, 92);
    ctx.lineTo(132, 92);
    ctx.lineTo(132, 16);
    ctx.lineTo(-170, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Specular highlight
    ctx.strokeStyle = hexToRgba(PALETTE.PURE_WHITE, 0.5);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-162, -6);
    ctx.lineTo(136, -6);
    ctx.stroke();
  });
}

function drawCopperScrew(ctx, x, y, rot, scale = 1, alpha = 1) {
  if (alpha <= 0.01) return;
  withCleanCtx(ctx, () => {
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    ctx.fillStyle = PALETTE.COPPER_COLD;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-14, -5, 28, 10, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.HEAT_AMBER;
    ctx.beginPath();
    ctx.arc(-15, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit } = env;
  const { onTwos } = kit.camera_fx;
  const { impactShake } = kit.impact;
  const { dustFall } = kit.physics;

  const tremorActive = f >= 12;
  const tremorU = tremorActive ? clamp01((f - 12) / 38) : 0;
  const t01 = clamp01(f / (meta.frames - 1));

  // Camera: slow tense push-in 1.00->1.32 + 35mm tremor shake 4->11 px @ 14 Hz f12-f62 + impact jolts
  const zoom = pushIn(t01, 0.32, 'easeInOutQuad');
  const panY = lerp(-36, 72, ease(t01, 'easeInOutQuad'));
  const baseShake = tremorActive ? handheldShake(t, lerp(4, 11, tremorU), 14, seed) : { x: 0, y: 0 };
  const hit12 = impactShake(f, { at: 12, ampPx: 10, decayFrames: 8, freqHz: 14, seed });
  const hit28 = impactShake(f, { at: 28, ampPx: 8, decayFrames: 7, freqHz: 15, seed: seed + 5 });
  const hit44 = impactShake(f, { at: 44, ampPx: 10, decayFrames: 8, freqHz: 16, seed: seed + 7 });
  const camX = baseShake.x + hit12.x + hit28.x + hit44.x;
  const camY = panY + baseShake.y + hit12.y + hit28.y + hit44.y;
  const dutchDeg = tremorActive ? Math.sin(f * 2.4) * lerp(0.8, 2.2, tremorU) : 0;

  // Wrench chatters & slides on 2s as tremor builds f12-f50
  const f2 = onTwos(f);
  const wrenchJitX = f2 >= 12 ? Math.sin(f2 * 19.7) * lerp(2.5, 6.5, tremorU) + tremorU * 14 : 0;
  const wrenchJitY = f2 >= 12 ? Math.cos(f2 * 23.3) * lerp(2.0, 5.0, tremorU) + tremorU * 8 : 0;
  const wrenchRot = -0.22 + (f2 >= 12 ? Math.sin(f2 * 11.3) * lerp(0.02, 0.055, tremorU) : 0);

  // Copper screw vibrates & walks toward bench edge (f12-f50) and drops out of frame at f50-f62
  let screwX = 330;
  let screwY = 1280;
  let screwScale = 1;
  let screwAlpha = 1;
  if (f >= 12 && f < 50) {
    const u = (f - 12) / 38;
    screwX = lerp(330, 415, u) + Math.sin(f * 2.7) * lerp(2, 6, tremorU);
    screwY = lerp(1280, 1485, easeOutCubic(u)) + Math.cos(f * 3.1) * lerp(1.5, 5, tremorU);
  } else if (f >= 50) {
    const u = (f - 50) / 12;
    screwX = 415 + u * 28;
    screwY = 1485 + u * u * 520;
    screwScale = 1 - u * 0.25;
    screwAlpha = clamp01(1 - u);
  }

  withLogical1080(ctx, env, () => {
    // Background: scarred steel bench grain + crisp tool-mat grid (0.4x parallax)
    withCameraTransform(ctx, W, H, { x: camX * 0.4, y: camY * 0.4, zoom: 1 + (zoom - 1) * 0.4, dutchDeg: dutchDeg * 0.4 }, () => {
      const bg = ctx.createRadialGradient(W * 0.45, H * 0.42, 80, W * 0.5, H * 0.5, H * 0.72);
      bg.addColorStop(0, PALETTE.SHOP_STEEL);
      bg.addColorStop(0.55, PALETTE.RAIN_MID);
      bg.addColorStop(1, PALETTE.INK_BLACK);
      ctx.fillStyle = bg;
      ctx.fillRect(-40, -40, W + 80, H + 80);

      // High-contrast bench grid & scratches so tremor/zoom reads clearly
      ctx.strokeStyle = hexToRgba(PALETTE.SHOP_STEEL_LIGHT, 0.42);
      ctx.lineWidth = 3.5;
      for (let gx = 60; gx <= W; gx += 120) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, 1495);
        ctx.stroke();
      }
      for (let gy = 180; gy <= 1440; gy += 180) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }
      for (let i = 0; i < 14; i++) {
        const y0 = 240 + i * 110;
        ctx.beginPath();
        ctx.moveTo(80 + (i % 3) * 90, y0);
        ctx.lineTo(860 - (i % 4) * 70, y0 + ((i % 2) ? 18 : -14));
        ctx.stroke();
      }

      // Bench bottom edge at y = 1495
      ctx.fillStyle = PALETTE.INK_BLACK;
      ctx.fillRect(-40, 1495, W + 80, 480);
      ctx.strokeStyle = PALETTE.SHOP_STEEL_LIGHT;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-40, 1495);
      ctx.lineTo(W + 40, 1495);
      ctx.stroke();
    });

    // Midground (1.0x): Mug, hex wrench, copper screws
    withCameraTransform(ctx, W, H, { x: camX, y: camY, zoom, dutchDeg }, () => {
      const mugJitX = tremorActive ? Math.sin(f * 2.1) * 5 + tremorU * 10 : 0;
      const mugJitY = tremorActive ? Math.cos(f * 2.6) * 4 : 0;
      // Top-down battered tin mug with cold coffee (ripples from f12 on 1s)
      tinMug.draw(ctx, {
        x: 565 + mugJitX,
        y: 840 + mugJitY,
        scale: 2.35,
        view: 'top',
        state: tremorActive ? 'cold_ripple' : 'cold_still',
        t,
        seed: seed + 1,
        light: LIGHT_WARM_SHOP,
      });

      // Hex wrench
      drawHexWrench(ctx, 430, 1185, wrenchRot, wrenchJitX, wrenchJitY);

      // Stationary copper screws
      drawCopperScrew(ctx, 250, 1020, 0.45);
      drawCopperScrew(ctx, 790, 1140, -0.8);

      // Dropping copper screw
      drawCopperScrew(ctx, screwX, screwY, 0.2 + f * 0.08, screwScale, screwAlpha);
    });

    // Overhead dust motes & ceiling dust fall from f18
    if (f >= 18) {
      dustFall(ctx, W, H, { frame: f, at: 18, intensity: 1.05, seed: seed + 9, sourceY: 0 });
    } else {
      // Still dust motes hanging in warm lamp cone f0-f11
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 16; i++) {
          const mx = 220 + ((i * 173) % 640);
          const my = 320 + ((i * 251) % 900) + Math.sin(t * 1.4 + i) * 4;
          ctx.fillStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.25);
          ctx.beginPath();
          ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }

    drawLampFlickerOverlay(ctx, t, tremorActive ? 0.22 : 0.06, seed + 4);
    drawSoftVignette(ctx, 0.52);
  });
}
