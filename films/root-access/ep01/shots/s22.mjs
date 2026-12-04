/**
 * S22 (70.0–73.0 s) — MS · low angle
 * Low exterior close-up across flooded asphalt right by the transport ramp:
 * four bulky matte-black armored boots step down into standing water in rigid unison,
 * splashing white spray under blinding floodlights as blue-white stun batons crackle in mist.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawSoftShadow,
  hashSeed,
  hexToRgba,
  lerp,
  mulberry32,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as hoverTransport from '../../assets/props/hover_transport.mjs';
import * as grunts from '../../assets/characters/grunts.mjs';
import { drawRainLayer } from '../../assets/fx/rain_system.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S22',
  start: 70.0,
  dur: 3.0,
  desc: 'MS low angle: transport ramp drops in steam; 4 grunts boots splash flooded alley in unison.',
  captions: [],
  sfx: ['heavy synchronized boot stomps in shallow water (THUD-SPLASH)', 'faint electric baton crackle'],
  vo: [],
};

const W = 1080;
const H = 1920;

function drawFloodedAlleyBg(ctx, localT) {
  // Deep night sky & wet tenement walls
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, PALETTE.RAIN_BG);
  sky.addColorStop(0.42, PALETTE.RAIN_MID);
  sky.addColorStop(0.56, PALETTE.INK_BLACK);
  sky.addColorStop(1, PALETTE.RAIN_BG);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Dark flanking tenement silhouettes for alley depth
  ctx.fillStyle = PALETTE.INK_BLACK;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(250, 0);
  ctx.lineTo(140, 1080);
  ctx.lineTo(0, 1080);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(W, 0);
  ctx.lineTo(830, 0);
  ctx.lineTo(940, 1080);
  ctx.lineTo(W, 1080);
  ctx.closePath();
  ctx.fill();

  // Flooded asphalt surface (y = 1040..1920) with cold-white & cyan puddle sheen
  const road = ctx.createLinearGradient(0, 1040, 0, H);
  road.addColorStop(0, PALETTE.RAIN_MID);
  road.addColorStop(0.4, PALETTE.RAIN_LIGHT);
  road.addColorStop(1, PALETTE.INK_BLACK);
  ctx.fillStyle = road;
  ctx.fillRect(0, 1040, W, H - 1040);

  // Distant blurred neon reflections in water
  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.8 + 0.2 * Math.sin(localT * 5.0);
    drawGlow(ctx, 180, 1380, 170, PALETTE.ROOT_CYAN, 0.14 * pulse);
    drawGlow(ctx, 900, 1320, 160, PALETTE.NEON_MAGENTA, 0.12 * pulse);
    drawGlow(ctx, 540, 1250, 380, PALETTE.SLIT_WHITE, 0.22 * pulse);
  });
}

function drawRampFloodCones(ctx, localT) {
  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.9 + 0.1 * Math.sin(localT * 10.0);

    const cone = ctx.createLinearGradient(540, 520, 540, 1780);
    cone.addColorStop(0, hexToRgba(PALETTE.PURE_WHITE, 0.42 * pulse));
    cone.addColorStop(0.5, hexToRgba(PALETTE.SLIT_WHITE, 0.20 * pulse));
    cone.addColorStop(1, hexToRgba(PALETTE.SLIT_WHITE, 0));
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(310, 520);
    ctx.lineTo(770, 520);
    ctx.lineTo(1080, 1780);
    ctx.lineTo(0, 1780);
    ctx.closePath();
    ctx.fill();
  });
}

function drawGroundSteam(ctx, localT) {
  const rng = mulberry32(hashSeed(2201, 's22_steam'));
  withCleanCtx(ctx, () => {
    for (let i = 0; i < 18; i++) {
      const drift = Math.sin(localT * 1.4 + i * 0.9) * 28;
      const sx = 90 + (i / 17) * 900 + drift;
      const sy = 1010 + (rng() - 0.5) * 140;
      const r = 85 + rng() * 95;
      const a = 0.12 + rng() * 0.12;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, hexToRgba(PALETTE.FROST_ICE, a));
      g.addColorStop(1, hexToRgba(PALETTE.FROST_ICE, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function drawUnisonSplash(ctx, cx, cy, splashAge, seed) {
  if (splashAge <= 0) return;
  const u = clamp01(splashAge / 0.85);
  const fade = 1 - u;

  withCleanCtx(ctx, () => {
    // Expanding puddle ripple rings
    for (let r = 0; r < 3; r++) {
      const ru = clamp01(u - r * 0.12);
      if (ru <= 0) continue;
      const rx = lerp(45, 165 + r * 38, ru);
      const ry = rx * 0.24;
      ctx.strokeStyle = hexToRgba(r === 0 ? PALETTE.PURE_WHITE : PALETTE.RAIN_FROZEN, (1 - ru) * 0.72);
      ctx.lineWidth = 3.5 - r * 0.8;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 16, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Dynamic water crown droplets
    const rng = mulberry32(hashSeed(seed, 's22_splash'));
    for (let i = 0; i < 14; i++) {
      const ang = -Math.PI + (i / 13) * Math.PI;
      const dist = (38 + rng() * 68) * u;
      const dx = Math.cos(ang) * dist;
      const arcH = (65 + rng() * 95) * Math.sin(u * Math.PI);
      const px = cx + dx;
      const py = cy - arcH;
      ctx.fillStyle = hexToRgba(i % 3 === 0 ? PALETTE.BATON_ARC : PALETTE.RAIN_FROZEN, fade * 0.88);
      ctx.beginPath();
      ctx.arc(px, py, 3 + rng() * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function render(ctx, localT, _frameIdx, env) {
  // Unison boot stomp impact at localT = 0.95s
  const stompT = 0.95;
  const stepU = ease(clamp01(localT / stompT), 'easeInCubic');
  const bootOffsetY = lerp(-240, 0, stepU);
  const splashAge = localT - stompT;

  // Brief impact micro-jolt when 4 boots slam puddle
  const joltAmp = splashAge >= 0 && splashAge < 0.25 ? (1 - splashAge / 0.25) * 9 : 0;
  const shake = handheldShake(localT, joltAmp, 16, 2204);

  withLogical1080(ctx, env, () => {
    withCameraTransform(ctx, W, H, { x: shake.x, y: shake.y, zoom: 1.0 }, () => {
      drawFloodedAlleyBg(ctx, localT);

      // Rear ramp of white hover-transport looming in background mist
      hoverTransport.draw(ctx, {
        x: 540,
        y: 620,
        heightPx: 640,
        view: 'front',
        state: 'landing_vapor',
        pose: 'ramp_open',
        t: localT,
        seed: 2201,
        light: {
          key: PALETTE.SLIT_WHITE,
          keyDir: [0, -1],
          keyIntensity: 0.95,
          rim: PALETTE.ROOT_CYAN,
          rimSide: 'both',
          rimIntensity: 0.35,
          ambient: 0.24,
        },
      });

      drawRainLayer(
        ctx,
        'back',
        { x: -80, y: -80, w: W + 160, h: H + 160 },
        { state: 'falling_3layer', pose: 'heavy', t: localT, seed: 2202, s: 1, density: 1.2, wind: 0.16 },
      );

      drawGroundSteam(ctx, localT);
      drawRampFloodCones(ctx, localT);

      // Two armored Warden troopers descending the ramp in mist behind the foreground boot line
      for (const [tx, ty, facing, seed] of [
        [340, 1085, 1, 221],
        [740, 1085, -1, 222],
      ]) {
        withCleanCtx(ctx, () => {
          ctx.globalAlpha = 0.72;
          grunts.draw(ctx, {
            x: tx,
            y: ty + bootOffsetY * 0.28,
            heightPx: 500,
            view: 'front',
            state: 'patrol',
            pose: 'charge_baton',
            expression: 'visored_blank',
            facing,
            t: localT,
            seed,
            light: {
              key: PALETTE.SLIT_WHITE,
              keyDir: [0, -1],
              keyIntensity: 0.65,
              rim: PALETTE.BATON_ARC,
              rimSide: 'both',
              rimIntensity: 0.55,
              ambient: 0.14,
            },
          });
          // Subtle blue-white baton arc glow in the mist
          const arcPulse = 0.65 + 0.35 * Math.sin(localT * 18 + seed);
          drawGlow(ctx, tx + facing * 42, ty - 420 + bootOffsetY * 0.28, 42, PALETTE.BATON_ARC, 0.38 * arcPulse);
        });
      }

      // Extra mist band blending mid-ground troopers into foreground puddle plane
      const midMist = ctx.createLinearGradient(0, 1020, 0, 1180);
      midMist.addColorStop(0, hexToRgba(PALETTE.FROST_ICE, 0));
      midMist.addColorStop(0.5, hexToRgba(PALETTE.FROST_ICE, 0.16));
      midMist.addColorStop(1, hexToRgba(PALETTE.RAIN_MID, 0));
      ctx.fillStyle = midMist;
      ctx.fillRect(0, 1020, W, 160);

      // Four synchronized matte-black armored boots stepping into standing water (>=25% frame height)
      const bootXs = [165, 410, 670, 915];
      const groundY = 1525;
      for (let i = 0; i < bootXs.length; i++) {
        const bx = bootXs[i];
        const baseY = groundY + (i === 1 || i === 2 ? 36 : -16);
        const by = baseY + bootOffsetY;

        drawSoftShadow(ctx, bx, baseY - 38, 95, 24, 0.68, PALETTE.INK_BLACK);

        grunts.draw(ctx, {
          x: bx,
          y: by,
          heightPx: 620,
          view: 'boots_water',
          state: 'patrol',
          pose: 'boots_splash',
          facing: i < 2 ? 1 : -1,
          t: localT,
          seed: 2210 + i,
          light: {
            key: PALETTE.SLIT_WHITE,
            keyDir: [0.1, -0.95],
            keyIntensity: 0.9,
            rim: PALETTE.BATON_ARC,
            rimSide: i < 2 ? 'right' : 'left',
            rimIntensity: 0.45,
            ambient: 0.18,
          },
        });

        drawUnisonSplash(ctx, bx, baseY - 52, splashAge, 2230 + i);
      }

      // Mid & foreground rain streaks catching floodlight
      drawRainLayer(
        ctx,
        'mid',
        { x: -80, y: -80, w: W + 160, h: H + 160 },
        { state: 'falling_3layer', pose: 'heavy', t: localT, seed: 2203, s: 1, density: 1.25, wind: 0.16 },
      );
      drawRainLayer(
        ctx,
        'fg',
        { x: -80, y: -80, w: W + 160, h: H + 160 },
        { state: 'falling_3layer', pose: 'heavy', t: localT, seed: 2204, s: 1, density: 1.0, wind: 0.16 },
      );
    });
  });
}
