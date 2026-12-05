/**
 * S21 · 0:48.1–0:50.9 (84 f) · MS · Kael Hoisted (Held Breath)
 * Massive black-armored grunt grabs Kael by the collar and hoists him off the
 * flooded street; Kael kicks weakly, clutching the armored wrist, orange burn
 * glowing through rain.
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
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import * as gruntsChar from '../../assets/characters/grunts.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import {
  ease,
  handheldShake,
  sway,
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';

export const meta = {
  id: 'S21',
  frames: 84,
  satsuei: 'alley_rain',
  satsueiOverrides: {},
  captions: [
    { t0: 12 / 30, t1: 80 / 30, text: 'Fuse kheencho! Wipe mat karo!' },
  ],
};

const W = 1080;
const H = 1920;

const LIGHT_ALLEY_HOIST = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [-0.45, -0.82],
  keyIntensity: 0.78,
  rim: PALETTE.HEAT_ORANGE,
  rimSide: 'right',
  rimIntensity: 0.58,
  ambient: 0.24,
});

function getKaelMouth(env, f) {
  // Voice EP01_L09: f12..f80, choked sob break f42..f48
  if (f < 12 || f > 80) return 'closed';
  if (f >= 42 && f <= 48) return 'O';
  try {
    const res = env.lipsync?.mouthAt?.(env.globalT, 'KAEL');
    if (res && res.shape && res.shape !== 'closed') return res.shape;
  } catch {
    // Fallback below when WAVs are absent or being re-recorded
  }
  const shapes = ['A', 'O', 'E', 'A', 'M'];
  const idx = Math.floor((f - 12) / 3) % shapes.length;
  return shapes[idx];
}

export function draw(ctx, f, env) {
  const t = env.t;
  const seed = env.seed ?? 2101;
  const { kit, motion } = env;

  // Cadence: 2s for hoist/kicks, 1s for rain/burn/camera
  const f2 = kit.camera_fx.onTwos(f, 2);
  const t2 = f2 / env.fps;

  // Camera: closer/lower 35mm 4.5 px handheld + tilt-up following hoist f6..f28 + visible push-in
  const shake = handheldShake(t, 4.5, 1.4, seed);
  const drift = sway(t, 5, 4, 0.32, seed + 7);
  const hoistU = ease(clamp01((f - 6) / 22), 'easeOutCubic');
  const tiltUpY = lerp(-105, -185, hoistU);
  const camZoom = lerp(1.22, 1.35, ease(clamp01(f / 83), 'easeInOutQuad'));

  const cam = {
    x: shake.x + drift.x,
    y: tiltUpY + shake.y + drift.y,
    zoom: camZoom,
    dutchDeg: lerp(0, -1.2, hoistU),
  };

  // Choreo:
  // f0-f8: gauntlet clamps collar, heels lift
  // f9-f30: hoisted chest-high by f26, muddy boots kick weakly on 2s
  // f31-f68: pure begging terror, free hand claws at wrist
  // f69-f83: kicks slow, head hangs forward
  const lift2U = ease(clamp01((f2 - 6) / 20), 'easeOutCubic');
  const kaelLiftY = lerp(0, -235, lift2U);
  const kickDecay = f >= 69 ? lerp(1.0, 0.22, clamp01((f - 69) / 14)) : 1.0;
  const kickWave = Math.sin(t2 * 13.5) * 14 * kickDecay * clamp01((f2 - 8) / 6);
  const headHang = f >= 69 ? lerp(0, 16, ease(clamp01((f - 69) / 14), 'easeInOutQuad')) : 0;

  const br = motion.breath(t2, { rate: 0.72, amp: 1.8 });
  const blk = motion.blink(t, seed + 19);

  withLogical1080(ctx, env, () => {
    withCameraTransform(ctx, W, H, cam, () => {
      // 1. Background (Rain Alley parallax layers)
      const alleyOpts = {
        width: W,
        height: H,
        view: 'establish',
        state: 'neon_rain',
        pose: 'cam_center',
        cam,
        t,
        seed,
        alley: { angle: 'low', signs: 'mods_magenta', neonPalette: 'magenta_cyan', clutter: 'barrels_right', streetDepth: 'normal' },
      };
      rainAlley.drawLayer(ctx, 'sky', alleyOpts);
      rainAlley.drawLayer(ctx, 'far', alleyOpts);
      rainAlley.drawLayer(ctx, 'mid', alleyOpts);

      // Wet street puddle & orange burn bounce on asphalt
      const groundY = 1720;
      drawSoftShadow(ctx, 410, groundY + 14, 175, 32, 0.56, PALETTE.INK_BLACK);
      drawSoftShadow(ctx, 650, groundY + 18, 110, 24, 0.38 * (1 - lift2U * 0.5), PALETTE.INK_BLACK);

      // 2. Physics env (back/mid rain + splashes under boots)
      rainSystem.drawRainLayer(ctx, 'back', { x: 0, y: 0, w: W, h: H }, {
        state: 'falling_3layer',
        pose: 'heavy',
        t,
        seed,
        cam,
        groundY,
      });

      if (f < 22) {
        kit.physics.splash(ctx, {
          x: 650,
          y: groundY + 6,
          frame: f,
          at: 7,
          size: 1.35,
          seed: seed + 3,
          color: PALETTE.RAIN_FROZEN,
        });
      }
      kit.physics.ripples(ctx, {
        x: 650,
        y: groundY + 8,
        frame: f,
        at: 6,
        radius: 130,
        count: 4,
        seed: seed + 11,
        color: PALETTE.RAIN_STREAK,
      });

      // 3. Characters onto env.layer('subject')
      const subCanvas = env.layer('subject');
      const sctx = subCanvas.getContext('2d');
      withLogical1080(sctx, env, () => {
        withCameraTransform(sctx, W, H, cam, () => {
          // Massive black-armored Grunt (left-center, towering)
          gruntsChar.draw(sctx, {
            x: 390,
            y: groundY + 10,
            width: W,
            height: H,
            scale: 2.68,
            facing: 1,
            view: '3/4',
            state: 'patrol',
            pose: 'corner_lift_kael',
            expression: 'visored_blank',
            light: LIGHT_ALLEY_HOIST,
            t: t2,
            seed: seed + 5,
            data: { liftProgress: lift2U },
          });

          // Kael hoisted off the street (right-center, dangling & kicking on 2s)
          const kaelExpr = f < 31 ? 'fear' : f < 65 ? 'pain_convulse' : 'crying';
          const kaelX = 650 + Math.sin(t2 * 4.2) * 5;
          const kaelY = groundY - 20 + kaelLiftY + kickWave * 0.35 + br.shoulderY * 0.4;
          const mouth = getKaelMouth(env, f);

          kaelChar.draw(sctx, {
            x: kaelX,
            y: kaelY,
            width: W,
            height: H,
            scale: 2.25,
            facing: -1,
            view: '3/4',
            state: 'burning_orange',
            pose: 'dangling_lifted',
            expression: kaelExpr,
            light: LIGHT_ALLEY_HOIST,
            t: t2,
            seed: seed + 13,
            data: {
              blink: blk,
              mouth,
              kickPhase: t2 * 12 * kickDecay,
              headDrop: headHang,
            },
          });

          // Orange burn flare glowing through rain at Kael's neck port (1s cadence)
          const burnPulse = 0.78 + 0.22 * Math.sin(t * 14.0);
          drawGlow(sctx, kaelX - 20, kaelY - 560 + headHang * 0.5, 130, PALETTE.HEAT_ORANGE, 0.68 * burnPulse);
          drawGlow(sctx, kaelX - 20, kaelY - 560 + headHang * 0.5, 56, PALETTE.HEAT_WHITE_HOT, 0.42 * burnPulse);
        });
      });

      // Composite subject layer onto main ctx
      withCleanCtx(ctx, () => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(subCanvas, 0, 0);
      });

      // Foreground alley & heavy rain streaks
      rainAlley.drawLayer(ctx, 'near', alleyOpts);
      rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
        state: 'falling_3layer',
        pose: 'heavy',
        t,
        seed: seed + 29,
        cam,
        groundY,
      });
      rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
        state: 'falling_3layer',
        pose: 'heavy',
        t,
        seed: seed + 41,
        cam,
        groundY,
      });
      rainAlley.drawLayer(ctx, 'fg', alleyOpts);
    });
  });
}
