/**
 * S21 (67.0–70.0 s) — WS (POV letterbox) · static
 * Shutter-slit POV (~25% frame height): outside in Rain Alley, a sleek white Clean Zone
 * hover-transport descends onto flooded asphalt with blinding white floodlights and
 * billowing cryogenic ground vapor as the rear ramp unlocks.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hashSeed,
  hexToRgba,
  lerp,
  mulberry32,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as hoverTransport from '../../assets/props/hover_transport.mjs';
import { renderFrame } from '../../scene.mjs';
import { ease, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S21',
  start: 67.0,
  dur: 3.0,
  desc: 'WS POV shutter-slit letterbox: white tower transport descends into Rain Alley with floodlights.',
  captions: [],
  sfx: ['loud pneumatic ramp hiss (SHHHH)', 'deep sub-bass drone rising steadily'],
  vo: [],
};

const W = 1080;
const H = 1920;

function drawFloodlightCones(ctx, localT, settleU) {
  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.92 + 0.08 * Math.sin(localT * 11.5);
    const ty = lerp(705, 855, settleU);

    // Twin forward/downward volumetric floodlight cones catching heavy rain
    const cones = [
      { ox: 410, oy: ty, tx0: 120, tx1: 470, ty: 1210, a: 0.45 },
      { ox: 670, oy: ty, tx0: 575, tx1: 965, ty: 1210, a: 0.45 },
      { ox: 540, oy: ty + 25, tx0: 230, tx1: 850, ty: 1220, a: 0.26 },
    ];

    for (const c of cones) {
      const grad = ctx.createLinearGradient(c.ox, c.oy, (c.tx0 + c.tx1) * 0.5, c.ty);
      grad.addColorStop(0, hexToRgba(PALETTE.PURE_WHITE, c.a * pulse));
      grad.addColorStop(0.45, hexToRgba(PALETTE.SLIT_WHITE, c.a * 0.48 * pulse));
      grad.addColorStop(1, hexToRgba(PALETTE.SLIT_WHITE, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(c.ox - 16, c.oy);
      ctx.lineTo(c.ox + 16, c.oy);
      ctx.lineTo(c.tx1, c.ty);
      ctx.lineTo(c.tx0, c.ty);
      ctx.closePath();
      ctx.fill();
    }

    // Rain streaks catching white glare inside the floodlight beams
    const rng = mulberry32(hashSeed(2101, 's21_beam_rain'));
    ctx.strokeStyle = hexToRgba(PALETTE.PURE_WHITE, 0.36 * pulse);
    ctx.lineCap = 'round';
    for (let i = 0; i < 42; i++) {
      const rx0 = 210 + rng() * 660;
      const speed = 780 + rng() * 520;
      const phase = rng() * 3.0;
      const ry = 700 + ((localT * speed + phase * 300) % 520);
      const len = 26 + rng() * 34;
      ctx.lineWidth = 1.4 + rng() * 1.6;
      ctx.beginPath();
      ctx.moveTo(rx0, ry);
      ctx.lineTo(rx0 - len * 0.16, ry + len);
      ctx.stroke();
    }

    drawGlow(ctx, 435, ty, 85, PALETTE.PURE_WHITE, 0.45 * pulse);
    drawGlow(ctx, 645, ty, 85, PALETTE.PURE_WHITE, 0.45 * pulse);
  });
}

function drawCryoVapor(ctx, localT, settleU) {
  const rng = mulberry32(hashSeed(2102, 's21_vapor'));
  const spillU = ease(clamp01((localT - 0.85) / 1.8), 'easeOutCubic');
  if (spillU <= 0.01) return;

  withCleanCtx(ctx, () => {
    for (let i = 0; i < 24; i++) {
      const dir = i % 2 === 0 ? -1 : 1;
      const spread = (60 + rng() * 390) * spillU;
      const px = 540 + dir * spread + Math.sin(localT * 1.8 + i) * 14;
      const py = 1045 + (rng() - 0.35) * 95 - spillU * (10 + rng() * 24);
      const rad = (52 + rng() * 78) * (0.55 + 0.55 * spillU);
      const alpha = (0.14 + rng() * 0.16) * spillU * (0.65 + 0.35 * settleU);

      const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
      g.addColorStop(0, hexToRgba(PALETTE.FROST_ICE, alpha));
      g.addColorStop(0.55, hexToRgba(PALETTE.SLIT_WHITE, alpha * 0.45));
      g.addColorStop(1, hexToRgba(PALETTE.SLIT_WHITE, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function drawShutterSlitMask(ctx, localT) {
  // 25% of 1920 = 480 px open band: y = 720 .. 1200
  const slitTop = 720;
  const slitBot = 1200;
  const pulse = 0.88 + 0.12 * Math.sin(localT * 9.0);

  withCleanCtx(ctx, () => {
    // Top & bottom dark shop shutter panels
    ctx.fillStyle = PALETTE.ECLIPSE_BLACK;
    ctx.fillRect(0, 0, W, slitTop);
    ctx.fillRect(0, slitBot, W, H - slitBot);

    // Subtle corrugated steel rib texture near slit edges
    const topGrad = ctx.createLinearGradient(0, slitTop - 160, 0, slitTop);
    topGrad.addColorStop(0, PALETTE.ECLIPSE_BLACK);
    topGrad.addColorStop(1, PALETTE.SHOP_STEEL);
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, slitTop - 160, W, 160);

    const botGrad = ctx.createLinearGradient(0, slitBot, 0, slitBot + 160);
    botGrad.addColorStop(0, PALETTE.SHOP_STEEL);
    botGrad.addColorStop(1, PALETTE.ECLIPSE_BLACK);
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, slitBot, W, 160);

    ctx.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.72);
    ctx.lineWidth = 4;
    for (let y = slitTop - 140; y < slitTop; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    for (let y = slitBot + 24; y < slitBot + 150; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Razor-sharp cold-white rim light along both inner shutter lips
    ctx.strokeStyle = hexToRgba(PALETTE.SLIT_WHITE, 0.85 * pulse);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, slitTop);
    ctx.lineTo(W, slitTop);
    ctx.moveTo(0, slitBot);
    ctx.lineTo(W, slitBot);
    ctx.stroke();

    // Soft additive spill from exterior floodlights onto the slit bevels
    ctx.globalCompositeOperation = 'lighter';
    const spill = ctx.createRadialGradient(540, 960, 140, 540, 960, 620);
    spill.addColorStop(0, hexToRgba(PALETTE.SLIT_WHITE, 0.08 * pulse));
    spill.addColorStop(0.6, hexToRgba(PALETTE.SLIT_WHITE, 0.04 * pulse));
    spill.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
    ctx.fillStyle = spill;
    ctx.fillRect(0, slitTop - 60, W, slitBot - slitTop + 120);
  });
}

export function render(ctx, localT, frameIdx, env) {
  const width = env?.width ?? W;
  const height = env?.height ?? H;
  const fps = env?.fps ?? 30;

  const settleU = ease(clamp01(localT / 1.95), 'easeOutCubic');
  const transportWy = lerp(3.65, 1.55, settleU);
  const rampOpen = localT >= 1.85;

  const shotSpec = {
    mode: 'perspective',
    width,
    height,
    fps,
    seed: 2101,
    startTime: 0,
    env: rainAlley,
    envState: 'neon_rain',
    camera: [
      {
        t: 0.0,
        x: 0.15,
        y: 1.55,
        z: -1.8,
        yawDeg: -2.0,
        pitchDeg: -2.5,
        zoom: 1.0,
        shakeAmp: 0,
      },
    ],
    actors: [
      {
        module: hoverTransport,
        wx: -0.1,
        wy: transportWy,
        wz: 11.2,
        baseHeightPx: 290,
        heightMeters: 3.4,
        view: '3/4',
        state: 'landing_vapor',
        pose: rampOpen ? 'ramp_open' : 'landing',
        expression: 'neutral',
        facing: 1,
        contactShadow: true,
        contactShadowAlpha: 0.72 * settleU,
        light: {
          key: PALETTE.SLIT_WHITE,
          keyDir: [0.3, -0.8],
          keyIntensity: 0.95,
          rim: PALETTE.ROOT_CYAN,
          rimSide: 'left',
          rimIntensity: 0.45,
          ambient: 0.25,
        },
      },
    ],
    fgDof: 0.45,
    rain: {
      state: 'falling_3layer',
      pose: 'heavy',
      density: 1.35,
      wind: 0.18,
      fgDof: 0.3,
    },
    grade: { vignette: 0, grain: 0, aberration: 0 },
  };

  renderFrame(ctx, shotSpec, frameIdx, { width, height, fps, t: localT });

  withLogical1080(ctx, env, () => {
    drawCryoVapor(ctx, localT, settleU);
    drawFloodlightCones(ctx, localT, settleU);
    drawShutterSlitMask(ctx, localT);
  });
}
