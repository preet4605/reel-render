/**
 * S16 (f1545..f1679, 135 f / 4.5 s) — ECU -> Snap Zoom · sudo kill -9
 * THE CLIMAX: ECU on Val's glowing cyan-ringed eyes, pale jaw and wet lips lit from below
 * by cyan glow. 4-frame snapZoom (1.00 -> 1.35 at f60-f63) + 2-frame impactFrame (f64-f65) +
 * speedLines + cyan root_veins peaking. Captions synced to EP02_L04 ("Bas." / "Sudo… kill… minus nine.").
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S16',
  frames: 135,
  satsuei: 'root_ignition',
  satsueiOverrides: {
    bloom: { threshold: 0.60, radius: 38, intensity: 0.92, tint: PALETTE.ROOT_CYAN },
    aberration: { px: 0 },
  },
  captions: [
    { t0: 0.50, t1: 1.25, text: 'Bas.' },
    { t0: 1.55, t1: 4.10, text: 'Sudo… kill… minus nine.' },
  ],
};

const W = 1080;
const H = 1920;

const IMPACT_FRAMES = [64, 65];

function sampleValMouth(f, env) {
  try {
    const m = env.lipsync.mouthAt(env.globalT, 'VAL');
    if (m && m.talking) return m;
  } catch {
    // Fallback syllable beats for EP02_L04 ("Bas." / "Sudo… kill… minus nine.")
  }
  const bas = f >= 16 && f <= 34;
  const sudo = f >= 46 && f <= 62;
  const kill = f >= 68 && f <= 84;
  const minusNine = f >= 90 && f <= 122;
  if (!bas && !sudo && !kill && !minusNine) {
    return { open: 0, shape: 'closed', talking: false };
  }
  const f2 = env.kit.camera_fx.onTwos(f, 2);
  const shapes = ['A', 'O', 'M', 'E', 'O'];
  const shape = shapes[Math.floor(f2 / 4) % shapes.length];
  const open = shape === 'A' ? 0.52 : shape === 'O' ? 0.45 : shape === 'E' ? 0.34 : 0.12;
  return { open, shape, talking: true };
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos, snapZoom } = kit.camera_fx;
  const { impactAllowed, impactFrame, impactShake, impactBurst, speedLines } = kit.impact;

  // Camera: slow creep 1.00 -> 1.04 (f0-59), 4-frame snapZoom 1.04 -> 1.35 (f60-63),
  // subtle micro-push 1.35 -> 1.39 (f64-134) so frame stays alive without breaking lock.
  const preZoom = lerp(1.0, 1.04, clamp01(f / 59));
  const sz = snapZoom(f, { at: 60, from: 1.04, to: 1.35, duration: 4 });
  const postZoom = lerp(1.35, 1.39, ease(clamp01((f - 64) / 70), 'easeOutCubic'));
  const zoom = f < 60 ? preZoom : f < 64 ? sz.zoom : postZoom;

  const shake = f >= 64 ? impactShake(f, { at: 64, ampPx: 14, decayFrames: 12, freqHz: 24, seed }) : { x: 0, y: 0 };
  const cam = { x: shake.x, y: shake.y, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const br = motion.breath(t2, { rate: 0.24, amp: 0.85 });

  const peaked = f >= 64;
  const mouth = sampleValMouth(f, env);

  const valLight = {
    key: PALETTE.ROOT_CYAN_PALE,
    keyDir: [0.05, 0.85], // lit from below by cyan port glow
    keyIntensity: peaked ? 0.92 : 0.72,
    rim: PALETTE.ROOT_CYAN,
    rimSide: 'both',
    rimIntensity: peaked ? 0.95 : 0.68,
    ambient: 0.14,
  };

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    // Deep ink-black backdrop with cyan under-glow
    ctx.fillStyle = PALETTE.ECLIPSE_BLACK;
    ctx.fillRect(0, 0, W, H);
    withCleanCtx(ctx, () => {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 540, 1240, 620, PALETTE.ROOT_CYAN_DIM, peaked ? 0.42 : 0.24);
    });

    // 1.0x Subject layer: Val ECU + cyan root_veins peaking + glowing cyan-ringed eyes
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      // Subtle cyan rim glow peeking from behind the neck/collar silhouette edge
      withCleanCtx(sctx, () => {
        sctx.globalCompositeOperation = 'lighter';
        const rimA = peaked ? 0.52 : 0.30;
        drawGlow(sctx, 355, 1480 + br.shoulderY, 210, PALETTE.ROOT_CYAN, rimA);
        drawGlow(sctx, 725, 1480 + br.shoulderY, 210, PALETTE.ROOT_CYAN, rimA);
      });

      valChar.draw(sctx, {
        x: 540,
        y: 8680 + br.shoulderY,
        scale: 18.5,
        view: 'front',
        state: 'root_active',
        pose: 'stand_idle',
        expression: 'determined',
        viseme: mouth.shape,
        mouthOpen: mouth.open,
        t: t2,
        seed: seed + 1,
        light: valLight,
        physics: {
          t: t2,
          vel: { x: 0, y: peaked ? -2.8 : -0.8 },
          wind: { dir: -1, strength: peaked ? 2.2 : 0.9 },
          seed: seed + 1,
        },
      });

      // Subtle cyan eye-light bounce on upper cheeks and jawline
      withCleanCtx(sctx, () => {
        sctx.globalCompositeOperation = 'lighter';
        const cheekA = peaked ? 0.22 : 0.12;
        drawGlow(sctx, 330, 1080 + br.headY, 170, PALETTE.ROOT_CYAN, cheekA);
        drawGlow(sctx, 750, 1080 + br.headY, 170, PALETTE.ROOT_CYAN, cheekA);
      });

      // Glowing cyan-ringed eyes + orange furnace core
      withCleanCtx(sctx, () => {
        sctx.globalCompositeOperation = 'lighter';
        const eyeY = 875 + br.headY;
        const flare = peaked ? 0.88 + 0.1 * Math.sin(t * 14) : 0.45;
        drawGlow(sctx, 300, eyeY, peaked ? 82 : 52, PALETTE.ROOT_CYAN, flare * 0.78);
        drawGlow(sctx, 818, eyeY, peaked ? 82 : 52, PALETTE.ROOT_CYAN, flare * 0.78);
        drawGlow(sctx, 300, eyeY, 28, PALETTE.HEAT_ORANGE, flare * 0.65);
        drawGlow(sctx, 818, eyeY, 28, PALETTE.HEAT_ORANGE, flare * 0.65);
      });
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Subtle foreground rain
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: 'normal',
      t,
      seed: seed + 3,
      cam,
    });
  });

  // Impact layer (native env.w x env.h coordinates, outside withLogical1080):
  // 2-frame ink impactFrame (f64, f65) + speedLines + impactBurst + aberration px:3
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const prevImpacts = IMPACT_FRAMES.filter((pf) => pf < f);
  if (IMPACT_FRAMES.includes(f) && impactAllowed(prevImpacts, f, fps)) {
    impactFrame(ctx, env.w, env.h, {
      style: 'ink',
      invertSubject: true,
      threshold: 55,
      focus: { x: env.w * 0.5, y: env.h * 0.46 },
      frame: f,
      seed,
    });
    env.kit.satsuei.chromaticAberration(ctx, env.w, env.h, { px: 3, seed: seed + f });
  }

  if (f >= 60 && f <= 74) {
    speedLines(ctx, env.w, env.h, {
      mode: 'focus',
      cx: env.w * 0.5,
      cy: env.h * 0.46,
      count: 48,
      color: PALETTE.ROOT_CYAN_PALE,
      alpha: lerp(0.85, 0, (f - 60) / 14),
      seed: seed + f,
    });
  }
  if (f >= 64 && f <= 72) {
    impactBurst(ctx, {
      x: env.w * 0.5,
      y: env.h * 0.48,
      frame: f,
      at: 64,
      duration: 8,
      color: PALETTE.ROOT_CYAN,
      coreColor: PALETTE.ROOT_CYAN_PALE,
      seed,
    });
  }
  ctx.restore();
}
