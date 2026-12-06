/**
 * S26 (f2670..2804, 135 f / 4.5 s) — MWS -> MCU · Rain Freezes, Trembles, Shoots Up
 * f0–f65: low MWS around Iden's white boots / 1 m dry circle; thousands of raindrops
 * slam to a halt (f10) and tremble violently (f20–f65). f66–f134: cut/punch to MCU on
 * Val screen-left — a drop beside his cheek halts, quivers, then tears STRAIGHT UPWARD
 * past his widening orange eye-rings (first-time awe at f85). 3-layer rain velocity
 * vy > 0 -> 0.0 -> vy < 0. Deterministic.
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
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import * as idenChar from '../../assets/characters/iden.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as gravityDistortion from '../../assets/fx/gravity_distortion.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S26',
  frames: 135,
  satsuei: 'alley_rain',
  captions: [],
};

const W = 1080;
const H = 1920;

const LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [-0.18, -0.94],
  keyIntensity: 0.62,
  rim: PALETTE.ROOT_CYAN_PALE,
  rimSide: 'right',
  rimIntensity: 0.6,
  ambient: 0.11,
});

const IDEN_LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [-0.25, -0.9],
  keyIntensity: 0.78,
  rim: PALETTE.WARDEN_RED,
  rimSide: 'right',
  rimIntensity: 0.55,
  ambient: 0.12,
});

/** One droplet beside Val's cheek: falls, freezes, trembles, then shoots straight up. */
function drawCheekDrop(ctx, x, y, f) {
  const phase = f < 12 ? 0 : f < 66 ? 1 : 2;
  let dy = 0;
  if (phase === 0) dy = lerp(-120, 0, clamp01(f / 12));
  else if (phase === 2) {
    const up = clamp01((f - 66) / 42);
    dy = -ease(up, 'easeInCubic') * 780;
  }
  const tremble = phase === 1 ? Math.sin(f * 1.9) * 2.4 : 0;
  const py = y + dy + tremble;
  if (phase === 2 && dy < -760) return;
  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = hexToRgba(PALETTE.RAIN_FROZEN, 0.92);
    ctx.beginPath();
    ctx.ellipse(x + tremble * 0.5, py, 5, 9 + (phase === 2 ? 16 : 0), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hexToRgba(PALETTE.PURE_WHITE, 0.9);
    ctx.beginPath();
    ctx.arc(x - 1.6 + tremble * 0.5, py - 3, 2, 0, Math.PI * 2);
    ctx.fill();
    if (phase === 2) {
      ctx.strokeStyle = hexToRgba(PALETTE.RAIN_STREAK, 0.5);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, py + 10);
      ctx.lineTo(x, py + 46);
      ctx.stroke();
    }
  });
}

export function draw(ctx, f, env) {
  const { t, seed, motion } = env;
  const isValBeat = f >= 66;
  const localU = isValBeat ? clamp01((f - 66) / 68) : clamp01(f / 65);
  const shake = handheldShake(t, isValBeat ? 3 : 1.2, 1.1, seed + 8);
  const cam = isValBeat
    ? {
        x: shake.x,
        y: lerp(10, -14, localU) + shake.y,
        zoom: lerp(1.0, 1.15, ease(localU, 'easeOutCubic')),
        shakeX: 0, shakeY: 0, dutchDeg: 0,
      }
    : {
        x: shake.x,
        y: lerp(12, -8, localU),
        zoom: lerp(1.0, 1.08, ease(localU, 'easeOutCubic')),
        shakeX: 0, shakeY: 0, dutchDeg: 0,
      };

  const rainState = f < 66 ? 'quiver_halt' : 'upward_rain';
  const tremble = f >= 20 && f < 66 ? 0.5 + 0.5 * Math.sin(f * 1.7) : 0;
  const br = motion.breath(t, { rate: 0.3, amp: 1.2 });
  const aweU = clamp01((f - 80) / 12);

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const bgOpts = {
      width: W, height: H, view: 'perspective', state: 'blackout_dead', pose: 'cam_center',
      cam: { ...cam, zoom: 1 + (cam.zoom - 1) * 0.4 }, t, seed,
      alley: {
        angle: isValBeat ? 'wall_cu' : 'puddle_low',
        signs: 'dark_breaker', neonPalette: 'dead', clutter: 'clean', streetDepth: 'shallow',
      },
    };
    withDofBlur(ctx, W, H, isValBeat ? 0.7 : 0.52, (bctx) => {
      withCleanCtx(bctx, () => {
        bctx.translate(W * 0.5, H * 0.5);
        bctx.scale(1.28, 1.28);
        bctx.translate(-W * 0.5, -H * 0.5);
        rainAlley.drawLayer(bctx, 'sky', bgOpts);
        rainAlley.drawLayer(bctx, 'far', bgOpts);
        rainAlley.drawLayer(bctx, 'mid', bgOpts);
      });
    });

    rainSystem.drawRainLayer(ctx, 'back', { x: 0, y: 0, w: W, h: H }, {
      state: rainState, pose: 'normal', t, seed: seed + 9, cam,
    });

    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      if (!isValBeat) {
        // Low MWS: Iden's boots and gliding 1 m dry circle; rim pressure at her palm.
        idenChar.draw(sctx, {
          x: 700,
          y: 1740 + br.shoulderY * 0.4,
          scale: 2.24,
          view: '3/4',
          state: 'armored',
          pose: 'stand_symmetrical',
          expression: 'visored_ring',
          t: t * 1.1,
          seed: seed + 1,
          light: IDEN_LIGHT,
          data: { dryCircle: true },
        });
      } else {
        // MCU Val screen-left: full head & eyes in upper/middle third, shoulders crop at edges.
        valChar.draw(sctx, {
          x: 460,
          y: 2040 + br.shoulderY,
          scale: 5.2,
          view: 'cu',
          state: 'duster_cold',
          pose: 'stand_idle',
          expression: aweU > 0.2 ? 'awed' : 'determined',
          expressionMix: aweU,
          gazeY: lerp(0, -0.45, localU),
          blink: motion.blink(t, seed + 23) * (1 - aweU),
          breath: br,
          t,
          seed: seed + 2,
          light: LIGHT,
          data: { coat: 'on', sinks: 'cold' },
        });
      }
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    if (!isValBeat && tremble > 0.01) {
      // Violet-white pressure shimmer where the stopped rain meets her dry circle.
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, 700, 1240, 180 + tremble * 60, PALETTE.ROOT_CYAN_PALE, 0.22 * tremble);
      });
    }
    if (isValBeat) {
      // Gravity ripple tearing upward beside his cheek.
      withCameraTransform(ctx, W, H, cam, () => {
        withCleanCtx(ctx, () => {
          ctx.globalCompositeOperation = 'lighter';
          gravityDistortion.draw(ctx, {
            x: 710, y: 890, scale: 1.05,
            state: 'air_shimmer', progress: 0.4 + 0.5 * localU, t, seed: seed + 4,
          });
        });
        drawCheekDrop(ctx, 725, 890 - br.headY * 0.4, f);
      });
    }

    rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
      state: rainState, pose: isValBeat ? 'heavy' : 'normal', t, seed: seed + 10, cam,
    });
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: rainState, pose: 'normal', t, seed: seed + 11, cam,
    });
  });
}
