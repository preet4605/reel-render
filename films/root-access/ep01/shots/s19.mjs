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
  frames: 84,
  satsuei: 'alley_rain',
  captions: [
    { t0: 16 / 30, t1: 76 / 30, text: 'Jal raha hai… stop hi nahi ho raha!' },
  ],
};

function sampleKaelMouth(f, env) {
  try {
    const m = env.lipsync.mouthAt(env.globalT, 'KAEL');
    if (m && m.talking) return m;
  } catch {
    // Fallback if WAV missing or empty
  }
  if (f >= 16 && f <= 76) {
    if (f >= 38 && f <= 45) return { open: 0.15, shape: 'M', talking: false };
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
  const t01 = clamp01(f / (meta.frames - 1));

  // Camera: visible 14% push-in + 35mm handheld 5 px @ 1.8 Hz + pulse jolts (f22, f38, f54) + head slam jolt f62
  const hh = handheldShake(t, 5.0, 1.8, seed);
  const pulseJolt = impactShake(f, { at: 22, ampPx: 6, decayFrames: 5, freqHz: 16, seed: seed + 10 });
  const slam = impactShake(f, { at: 62, ampPx: 10, decayFrames: 8, freqHz: 18, seed });
  const pushZoom = lerp(1.0, 1.14, motion.easeInOut(t01));
  const cam = {
    x: hh.x + pulseJolt.x + slam.x + lerp(-18, 16, t01),
    y: hh.y + pulseJolt.y + slam.y + lerp(16, -22, t01),
    zoom: pushZoom,
    shakeX: 0,
    shakeY: 0,
    dutchDeg: lerp(-1.2, 1.4, t01),
  };

  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Orange burn pulse peaks at f22, f38, f54 (1s)
  let glowPulse = f >= 14 ? 0.35 : 0.1;
  let recoilAngle = 0;
  for (const peak of [22, 38, 54]) {
    const d = Math.abs(f - peak);
    if (d < 9) {
      glowPulse = Math.max(glowPulse, lerp(1.0, 0.35, d / 9));
      recoilAngle += ((peak === 38 ? -1 : 1) * 0.055) * (1 - d / 9);
    }
  }

  // Acting: f0-f18 hunch forward; f19-f56 writhe on flares; f62 head throws back against bulkhead with overshoot
  const hunchU = clamp01(f2 / 18);
  const headSlamU = f2 >= 62 ? clamp01((f2 - 62) / 12) : 0;
  const slamCurve = f2 >= 62 ? motion.overshoot(headSlamU, 1.8) : 0;
  const bodyLeanRad = lerp(0, 0.075, hunchU) * (1 - clamp01((f2 - 56) / 8)) - slamCurve * 0.14 + recoilAngle;
  const headSlamY = slamCurve * -28;
  const kaelBreath = motion.breath(t2, { rate: 0.72, amp: 2.3 });
  const bodySway = motion.sway(t2, seed + 5, 1.6);
  const mouth = sampleKaelMouth(f2, env);

  const alleyLight = {
    key: PALETTE.SLIT_WHITE,
    keyDir: [0.25, -0.9],
    keyIntensity: 0.75,
    rim: PALETTE.HEAT_ORANGE,
    rimSide: 'right',
    rimIntensity: 0.42 + glowPulse * 0.65,
    ambient: 0.22,
  };

  const sub = env.layer('subject');
  const subCtx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const envOpts = {
      width: W,
      height: H,
      view: 'perspective',
      state: 'neon_rain',
      pose: 'cam_center',
      cam: { ...cam, x: cam.x * 0.4, y: cam.y * 0.4 },
      t,
      seed,
      alley: { angle: 'puddle_low', signs: 'chai_amber', neonPalette: 'amber_red', clutter: 'clean', streetDepth: 'normal' },
    };
    rainAlley.drawLayer(ctx, 'sky', envOpts);
    rainAlley.drawLayer(ctx, 'far', envOpts);

    // Corroded steel bulkhead (0.4x, full-width riveted wall with alley pipe/grime texture)
    withCameraTransform(ctx, W, H, { x: cam.x * 0.4, y: cam.y * 0.4, zoom: 1 + (cam.zoom - 1) * 0.4 }, () => {
      const bh = ctx.createLinearGradient(0, 180, 0, 1680);
      bh.addColorStop(0, PALETTE.RAIN_BG);
      bh.addColorStop(0.5, PALETTE.SHOP_STEEL);
      bh.addColorStop(1, PALETTE.SHOP_RUST);
      ctx.fillStyle = bh;
      ctx.fillRect(-120, 180, W + 240, 1500);

      // Vertical conduit pipes & horizontal seam ribs for alley texture
      ctx.fillStyle = PALETTE.RAIN_MID;
      ctx.fillRect(65, 180, 42, 1500);
      ctx.fillRect(965, 180, 48, 1500);
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 4;
      for (let px = 80; px < W; px += 260) {
        ctx.beginPath();
        ctx.moveTo(px, 180);
        ctx.lineTo(px, 1680);
        ctx.stroke();
      }
      for (let py = 420; py <= 1380; py += 320) {
        ctx.beginPath();
        ctx.moveTo(-120, py);
        ctx.lineTo(W + 120, py);
        ctx.stroke();
      }
    });

    // Midground (1.0x): Kael fills ~58-65% of frame height (scale 6.8)
    subCtx.save();
    subCtx.scale(env.scale ?? 1, env.scale ?? 1);
    withCameraTransform(subCtx, W, H, cam, () => {
      const kx = 540 + bodySway.x * 1.4;
      const ky = 1780 + kaelBreath.shoulderY * 1.6 + headSlamY + bodySway.y;

      withCleanCtx(subCtx, () => {
        subCtx.translate(kx, ky - 780);
        subCtx.rotate(bodyLeanRad);
        subCtx.translate(-kx, -(ky - 780));

        kaelChar.draw(subCtx, {
          x: kx,
          y: ky,
          scale: 6.8,
          view: 'front',
          state: 'burning_orange',
          pose: 'corner_cower',
          expression: f2 < 10 ? 'fear' : f2 < 34 ? 'pain_convulse' : 'terrified',
          viseme: mouth.shape,
          mouthOpen: mouth.open,
          t: t2,
          seed: seed + 1,
          light: alleyLight,
        });
      });

      // Violent ember-orange flare from right shoulder beneath fingers
      if (f >= 14) {
        withCleanCtx(subCtx, () => {
          subCtx.globalCompositeOperation = 'lighter';
          drawGlow(subCtx, kx - 360, ky - 1480, 290 + glowPulse * 150, PALETTE.HEAT_ORANGE, 0.82 * glowPulse);
          drawGlow(subCtx, kx - 360, ky - 1480, 125 + glowPulse * 70, PALETTE.HEAT_WHITE_HOT, 0.62 * glowPulse);
        });
      }
    });
    subCtx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Foreground (1.6x): Hissing steam off shoulder (f22+) + heavy rain
    if (f >= 22) {
      withCameraTransform(ctx, W, H, { x: cam.x * 1.6, y: cam.y * 1.6, zoom: 1 + (cam.zoom - 1) * 1.6 }, () => {
        steamAndFrost.draw(ctx, {
          x: 240,
          y: 420 - (f - 22) * 2.0,
          scale: 1.9,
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
      cam: { ...cam, x: cam.x * 1.6, y: cam.y * 1.6 },
    });
  });
}
