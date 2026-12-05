/**
 * S34 (f2628..f2732, 105 f / 3.5 s) — ECU · Face-Off & Smash to Black
 * Val's face front-on, rain streaming down, orange eye-rings and cyan neck lines glowing;
 * Iden's crimson-orange visor ring reflects inside his pupils. Hold, then smash cut to #000000
 * (transitionOut: smashToBlack:4f handled by render_ep01.mjs compositor).
 *
 * Contract: TU slow push-in 1.00 -> 1.05 linear; cadence 1s (rain/flicker), 2s (ring pulse).
 * FX: ringPulse [{ f: 45 }], rainFlicker [{ f: 75 }].
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as rootVeins from '../../assets/fx/root_veins.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S34',
  frames: 105,
  satsuei: 'root_ignition',
  captions: [],
};

const W = 1080;
const H = 1920;

function drawIdenVisorReflection(ctx, eyeX, eyeY, sharpness) {
  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = hexToRgba(PALETTE.WARDEN_RED, 0.58 * sharpness);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeY, 11, 5.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    drawGlow(ctx, eyeX, eyeY, 16, PALETTE.HEAT_ORANGE, 0.25 * sharpness);
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;

  // Contract: TU visible push-in 1.00 -> 1.16 linear
  const t01 = f / Math.max(1, meta.frames - 1);
  const zoom = lerp(1.0, 1.16, t01);
  const cam = { x: Math.sin(t * 0.9) * 2.5, y: lerp(14, -18, t01), zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const br = motion.breath(t2, { rate: 0.28, amp: 1.5 });

  // Acting: subtle resolute head turn (-0.18 -> 0.0) & chin-set over f0..f40 as he locks onto Iden
  const lockU = clamp01(f2 / 40);
  const headTurn = lerp(-0.18, 0.0, motion.overshoot(lockU, 1.2));
  const headTilt = lerp(-0.04, 0.03, clamp01(f2 / 55));
  const gazeX = lerp(-0.22, 0.0, lockU);

  // f0-f44: Iden's visor ring reflection sharpens in Val's pupils
  const reflectionSharpness = lerp(0.55, 1.0, clamp01(f / 44));
  // f45: subtle orange ring pulse (2s)
  const ringPulse = f2 >= 45 && f2 <= 59 ? Math.sin(((f2 - 45) / 14) * Math.PI) : 0;
  // f75: rain flicker (1s)
  const rainFlicker = f >= 75 && f <= 81 ? 0.55 + 0.45 * Math.sin((f - 75) * 2.1) : 1.0;

  const valLight = {
    key: PALETTE.SLIT_WHITE,
    keyDir: [0.1, -0.95],
    keyIntensity: 0.72 * rainFlicker,
    rim: PALETTE.ROOT_CYAN,
    rimSide: 'both',
    rimIntensity: 0.78,
    ambient: 0.14,
  };

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const envOpts = {
      width: W,
      height: H,
      view: 'perspective',
      state: 'neon_rain',
      pose: 'cam_center',
      cam,
      t,
      seed,
    };
    rainAlley.drawLayer(ctx, 'sky', envOpts);
    rainAlley.drawLayer(ctx, 'far', envOpts);

    // 1.0x Subject layer: Val ECU front-on, zero flinch
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      valChar.draw(sctx, {
        x: 540,
        y: 1730 + br.shoulderY,
        scale: 2.48,
        view: 'cu',
        cuView: 'front',
        state: 'root_active',
        pose: 'stand_idle',
        expression: 'determined',
        headTurn,
        headTilt,
        gazeX,
        t: t2,
        seed: seed + 1,
        light: valLight,
      });

      // Glowing cyan neck lines
      withCleanCtx(sctx, () => {
        sctx.beginPath();
        sctx.rect(370, 1010 + br.shoulderY, 340, 400);
        sctx.clip();
        rootVeins.draw(sctx, {
          x: 540,
          y: 1335 + br.shoulderY,
          scale: 0.48,
          state: 'neck_veins',
          progress: 0.92,
          t,
          seed: seed + 2,
        });
      });

      // Orange eye-ring pulse at f45 + Iden's crimson-orange visor ring reflected in his pupils
      const eyeY = 772 + br.shoulderY;
      if (ringPulse > 0.01) {
        withCleanCtx(sctx, () => {
          sctx.globalCompositeOperation = 'lighter';
          drawGlow(sctx, 458, eyeY, 44, PALETTE.HEAT_ORANGE, 0.48 * ringPulse);
          drawGlow(sctx, 622, eyeY, 44, PALETTE.HEAT_ORANGE, 0.48 * ringPulse);
        });
      }
      drawIdenVisorReflection(sctx, 458, eyeY, reflectionSharpness);
      drawIdenVisorReflection(sctx, 622, eyeY, reflectionSharpness);

      // Final rain bead drip falling off jaw at f90
      if (f >= 82 && f <= 98) {
        const dropU = clamp01((f - 82) / 16);
        const dropY = lerp(965, 1145, dropU * dropU);
        sctx.fillStyle = hexToRgba(PALETTE.RAIN_FROZEN, 0.85 * (1 - dropU * 0.4));
        sctx.beginPath();
        sctx.ellipse(518, dropY, 4, 8, 0, 0, Math.PI * 2);
        sctx.fill();
      }
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // 1.6x Rain streaming down foreground
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: 'heavy',
      t,
      seed: seed + 3,
      cam,
    });
  });
}
