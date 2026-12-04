/**
 * S19 (0:44.8–0:47.0, 66 f) — MS · The Burn Flares
 * Kael claws at his torn right shoulder; violent ember-orange light (#FF6B1A)
 * pulses from beneath his skin (f18, f30, f42); raindrops hiss into white steam;
 * head throws back against bulkhead at f48.
 * Voice: EP01_L08 KAEL "Jal raha hai… ruk hi nahi raha!" (f16-f62).
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  easeOutCubic,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as steamAndFrost from '../../assets/fx/steam_and_frost.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import {
  handheldShake,
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';

const W = 1080;
const H = 1920;

export const meta = {
  id: 'S19',
  frames: 66,
  satsuei: 'alley_rain',
  captions: [
    { t0: 16 / 30, t1: 62 / 30, text: 'Jal raha hai… ruk hi nahi raha!' },
  ],
};

function sampleKaelMouth(f, env) {
  try {
    const m = env.lipsync.mouthAt(env.globalT, 'KAEL');
    if (m && m.talking) return m;
  } catch {
    // Fallback if WAV missing or empty
  }
  if (f >= 16 && f <= 62) {
    if (f >= 32 && f <= 37) return { open: 0.15, shape: 'M', talking: false };
    const shapes = ['A', 'O', 'A', 'E'];
    const idx = Math.floor((f - 16) / 3) % shapes.length;
    return { open: 0.55 + 0.4 * Math.abs(Math.sin((f - 16) * 0.7)), shape: shapes[idx], talking: true };
  }
  return { open: 0, shape: 'closed', talking: false };
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;
  const { impactShake } = kit.impact;

  // Camera: 35mm handheld 3 px @ 1.5 Hz + pulse flicker + head slam jolt f48
  const hh = handheldShake(t, 3.0, 1.5, seed);
  const slam = impactShake(f, { at: 48, ampPx: 5, decayFrames: 6, freqHz: 18, seed });
  const cam = { x: hh.x + slam.x, y: hh.y + slam.y, zoom: 1.02, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Orange burn pulse peaks at f18, f30, f42 (1s)
  let glowPulse = f >= 12 ? 0.32 : 0.08;
  for (const peak of [18, 30, 42]) {
    const d = Math.abs(f - peak);
    if (d < 8) glowPulse = Math.max(glowPulse, lerp(1.0, 0.32, d / 8));
  }

  // Head throws back against bulkhead at f48
  const headSlamU = f2 >= 48 ? clamp01((f2 - 48) / 8) : 0;
  const headSlamY = Math.sin(headSlamU * Math.PI * 0.5) * -14;
  const kaelBreath = motion.breath(t2, { rate: 0.65, amp: 1.8 });
  const mouth = sampleKaelMouth(f2, env);

  const alleyLight = {
    key: PALETTE.SLIT_WHITE,
    keyDir: [0.25, -0.9],
    keyIntensity: 0.7,
    rim: PALETTE.HEAT_ORANGE,
    rimSide: 'right',
    rimIntensity: 0.35 + glowPulse * 0.6,
    ambient: 0.18,
  };

  const sub = env.layer('subject');
  const subCtx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const envOpts = { width: W, height: H, view: 'perspective', state: 'neon_rain', pose: 'cam_center', cam, t, seed };
    rainAlley.drawLayer(ctx, 'sky', envOpts);
    rainAlley.drawLayer(ctx, 'far', envOpts);

    // Corroded steel bulkhead (0.4x, full-width riveted wall)
    withCameraTransform(ctx, W, H, { x: cam.x * 0.4, y: cam.y * 0.4, zoom: 1.0 }, () => {
      const bh = ctx.createLinearGradient(0, 260, 0, 1460);
      bh.addColorStop(0, PALETTE.RAIN_BG);
      bh.addColorStop(0.55, PALETTE.SHOP_STEEL);
      bh.addColorStop(1, PALETTE.SHOP_RUST);
      ctx.fillStyle = bh;
      ctx.fillRect(-60, 260, W + 120, 1200);
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 4;
      for (let px = 80; px < W; px += 260) {
        ctx.beginPath();
        ctx.moveTo(px, 260);
        ctx.lineTo(px, 1460);
        ctx.stroke();
      }
    });

    // Midground (1.0x): Kael clawing at torn right shoulder
    subCtx.save();
    subCtx.scale(env.scale ?? 1, env.scale ?? 1);
    withCameraTransform(subCtx, W, H, cam, () => {
      kaelChar.draw(subCtx, {
        x: 540,
        y: 1380 + kaelBreath.shoulderY + headSlamY,
        scale: 1.85,
        view: 'front',
        state: 'burning_orange',
        pose: 'corner_cower',
        expression: f2 < 24 ? 'pain_convulse' : 'terrified',
        viseme: mouth.shape,
        mouthOpen: mouth.open,
        t: t2,
        seed: seed + 1,
        light: alleyLight,
      });

      // Violent ember-orange flare from right shoulder beneath fingers
      if (f >= 12) {
        withCleanCtx(subCtx, () => {
          subCtx.globalCompositeOperation = 'lighter';
          drawGlow(subCtx, 435, 920, 140 + glowPulse * 90, PALETTE.HEAT_ORANGE, 0.72 * glowPulse);
          drawGlow(subCtx, 435, 920, 65 + glowPulse * 40, PALETTE.HEAT_WHITE_HOT, 0.55 * glowPulse);
        });
      }
    });
    subCtx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Foreground (1.6x): Hissing steam off shoulder (f18+) + heavy rain
    if (f >= 18) {
      withCameraTransform(ctx, W, H, { x: cam.x * 1.6, y: cam.y * 1.6, zoom: 1.0 }, () => {
        steamAndFrost.draw(ctx, {
          x: 420,
          y: 860,
          scale: 1.15,
          state: 'collar_steam',
          t,
          seed: seed + 2,
        });
      });
    }

    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: 'heavy',
      t,
      seed: seed + 3,
      cam,
    });
  });
}
