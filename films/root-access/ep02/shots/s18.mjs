/**
 * S18 (f1785..f1874, 90 f / 3.0 s) — ECU · Val 39.0°C & Nosebleed
 * ECU of Val breathing hard in the dark rain: heat_hud spikes 37.8°C -> 39.0°C warning,
 * cyan ring fades slightly, and a single dark crimson line of nosebleed drips down past
 * his lip (f35-f75). Real acting: heavy exhale, wince, steady eyes.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  withCleanCtx,
  withDofBlur,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as heatHud from '../../assets/hud/heat_hud.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S18',
  frames: 90,
  satsuei: 'alley_rain',
  captions: [],
};

const W = 1080;
const H = 1920;

function drawExhaleSteam(ctx, f, t) {
  if (f < 8 || f > 55) return;
  const u = clamp01((f - 8) / 47);
  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const p = clamp01(u * 1.2 - i * 0.08);
      if (p <= 0 || p >= 1) continue;
      const sx = 540 + (i - 2.5) * 22 + Math.sin(t * 2 + i) * 14;
      const sy = 1140 - p * 120;
      const r = 18 + p * 44;
      const a = Math.sin(p * Math.PI) * 0.2;
      ctx.fillStyle = hexToRgba(PALETTE.STEAM_WHITE, a);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function drawNosebleedDrip(ctx, f, headY) {
  if (f < 35) return;
  const dripU = ease(clamp01((f - 35) / 40), 'easeInQuad');
  const startX = 516;
  const startY = 995 + headY;
  const endY = lerp(startY + 6, startY + 98, dripU);

  withCleanCtx(ctx, () => {
    ctx.strokeStyle = PALETTE.WARDEN_CRIMSON;
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(startX + Math.sin(dripU * 4) * 2, endY);
    ctx.stroke();

    // Hanging blood bead at tip
    ctx.fillStyle = PALETTE.WARDEN_CRIMSON;
    ctx.beginPath();
    ctx.ellipse(startX + Math.sin(dripU * 4) * 2, endY + 3, 5, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;

  const t01 = f / Math.max(1, meta.frames - 1);
  // ECU slow push-in 1.00 -> 1.08 + subtle 1.5 px tremor
  const hh = handheldShake(t, 1.5, 1.2, seed + 18);
  const zoom = lerp(1.0, 1.08, t01);
  const cam = { x: hh.x, y: lerp(10, -8, t01) + hh.y, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const br = motion.breath(t2, { rate: 0.45, amp: 1.65 });

  // Acting: heavy exhale f10-f40, brief wince f34-f48, steady eyes f50-f89
  const winceBlink = f >= 36 && f <= 46 ? Math.sin(((f - 36) / 10) * Math.PI) * 0.72 : 0;
  const headTilt = f >= 34 && f <= 56 ? Math.sin(((f - 34) / 22) * Math.PI) * -0.04 : 0;
  const tempVal = lerp(37.8, 39.0, ease(clamp01(f / 42), 'easeOutCubic'));
  const cyanFade = lerp(0.75, 0.35, clamp01(f / 65));

  const valLight = {
    key: PALETTE.SLIT_WHITE,
    keyDir: [0.15, -0.9],
    keyIntensity: 0.68,
    rim: PALETTE.ROOT_CYAN,
    rimSide: 'left',
    rimIntensity: cyanFade,
    ambient: 0.14,
  };

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const bgCam = { ...cam, x: cam.x * 0.4, y: cam.y * 0.4, zoom: 1 + (zoom - 1) * 0.4 };
    const envOpts = {
      width: W,
      height: H,
      view: 'perspective',
      state: 'blackout_dead',
      pose: 'cam_center',
      cam: bgCam,
      t,
      seed,
      alley: { angle: 'narrow', signs: 'sparse', neonPalette: 'cyan_dark', clutter: 'clean', streetDepth: 'narrow' },
    };
    withDofBlur(ctx, W, H, 0.66, (bctx) => {
      withCleanCtx(bctx, () => {
        bctx.translate(W * 0.5, H * 0.5);
        bctx.scale(1.26, 1.26);
        bctx.translate(-W * 0.5, -H * 0.5);
        rainAlley.drawLayer(bctx, 'sky', envOpts);
        rainAlley.drawLayer(bctx, 'far', envOpts);
      });
    });

    // 1.0x Subject layer: Val ECU + nosebleed drip
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      valChar.draw(sctx, {
        x: 540,
        y: 8680 + br.shoulderY,
        scale: 18.5,
        view: 'front',
        state: f >= 35 ? 'nosebleed' : 'duster_8',
        pose: 'stand_idle',
        expression: f >= 34 && f <= 52 ? 'strained' : 'determined',
        blink: winceBlink,
        headTilt,
        mouthOpen: f >= 10 && f <= 40 ? 0.25 : 0.05,
        viseme: f >= 10 && f <= 40 ? 'O' : 'closed',
        t: t2,
        seed: seed + 1,
        light: valLight,
        data: { nosebleed: f >= 35, wet: true },
        physics: {
          t: t2,
          vel: { x: 0, y: 0 },
          wind: { dir: -1, strength: 0.9 },
          seed: seed + 1,
        },
      });

      drawNosebleedDrip(sctx, f, br.headY);

      // Subtle fading cyan ring glow
      withCleanCtx(sctx, () => {
        sctx.globalCompositeOperation = 'lighter';
        const eyeY = 875 + br.headY;
        drawGlow(sctx, 300, eyeY, 44, PALETTE.HEAT_ORANGE, 0.42);
        drawGlow(sctx, 818, eyeY, 44, PALETTE.HEAT_ORANGE, 0.42);
      });
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Heavy exhale vapor
    withCameraTransform(ctx, W, H, cam, () => {
      drawExhaleSteam(ctx, f, t);
    });

    // Top-left heat HUD spiking 37.8°C -> 39.0°C
    heatHud.draw(ctx, {
      x: 0,
      y: 0,
      scale: 1,
      width: W,
      height: H,
      state: f < 28 ? 'amber_warn' : 'red_threshold',
      value: tempVal,
      t,
      seed: seed + 2,
    });

    // Foreground rain streaks
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: 'heavy',
      t,
      seed: seed + 3,
      cam,
    });
  });
}
