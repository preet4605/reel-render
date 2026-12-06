/**
 * S25 (f2535..2669, 135 f / 4.5 s) — Macro · Open White Palm & gravity_distortion
 * Macro on Iden's right white-armored gauntlet rising to waist height; white-gloved
 * fingers uncurl into a flat open palm (f0–f75). Translucent crimson-white refractive
 * gravity_distortion ripples expand outward from the palm (f76–f134) and nearby
 * raindrops decelerate to a dead stop mid-air. Camera locked slow push 1.00 -> 1.14.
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
import * as gravityDistortion from '../../assets/fx/gravity_distortion.mjs';
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S25',
  frames: 135,
  satsuei: 'iden_reveal',
  captions: [],
};

const W = 1080;
const H = 1920;

const PALM_LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [-0.3, -0.9],
  keyIntensity: 0.9,
  rim: PALETTE.WARDEN_RED,
  rimSide: 'both',
  rimIntensity: 0.7,
  ambient: 0.12,
});

/** A few nearby drops that visibly decelerate to a dead stop beside the palm. */
function drawDeceleratingDrops(ctx, px, py, f, seed) {
  const stop = clamp01(f / 62);
  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const bx = px - 220 + ((i * 97 + seed) % 440);
      const fall = (1 - ease(stop, 'easeOutCubic')) * (160 + i * 22);
      const by = py - 260 + i * 46 - fall;
      const r = 3 + (i % 3);
      ctx.fillStyle = hexToRgba(PALETTE.RAIN_FROZEN, 0.55 + 0.35 * stop);
      ctx.beginPath();
      ctx.ellipse(bx, by, r * 0.62, r * (1.4 + stop * 0.6), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hexToRgba(PALETTE.PURE_WHITE, 0.7 * stop);
      ctx.beginPath();
      ctx.arc(bx - r * 0.18, by - r * 0.5, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function draw(ctx, f, env) {
  const { t, seed } = env;

  const u = clamp01(f / (meta.frames - 1));
  const cam = {
    x: 0,
    y: lerp(8, -12, u),
    zoom: lerp(1.0, 1.14, ease(u, 'linear')),
    shakeX: 0,
    shakeY: 0,
    dutchDeg: 0,
  };

  const riseU = clamp01(f / 35);
  const openU = clamp01((f - 36) / 39);
  const rippleU = clamp01((f - 76) / 58);
  const progress = 0.18 + 0.82 * ease(clamp01(f / 134), 'easeInOutCubic');

  const palmX = 540;
  const palmY = 900;
  const macroY = palmY + 237 * 2.4 - riseU * 70;

  withLogical1080(ctx, env, () => {
    // Deep blurred alley behind the macro (depth, not a flat wall).
    const bgOpts = {
      width: W, height: H, view: 'perspective', state: 'blackout_dead', pose: 'cam_center',
      cam: { ...cam, zoom: 1 + (cam.zoom - 1) * 0.3 }, t, seed,
      alley: { angle: 'wall_cu', signs: 'dark_breaker', neonPalette: 'dead', clutter: 'clean', streetDepth: 'shallow' },
    };
    withDofBlur(ctx, W, H, 0.82, (bctx) => {
      withCleanCtx(bctx, () => {
        bctx.translate(W * 0.5, H * 0.5);
        bctx.scale(1.4, 1.4);
        bctx.translate(-W * 0.5, -H * 0.5);
        rainAlley.drawLayer(bctx, 'sky', bgOpts);
        rainAlley.drawLayer(bctx, 'far', bgOpts);
      });
    });

    rainSystem.drawRainLayer(ctx, 'back', { x: 0, y: 0, w: W, h: H }, {
      state: 'quiver_halt', pose: 'normal', t, seed: seed + 8, cam,
    });

    // Macro white gauntlet and open palm (single hand; no duplicate prop).
    withCameraTransform(ctx, W, H, cam, () => {
      idenChar.draw(ctx, {
        x: palmX,
        y: macroY,
        scale: 2.4,
        view: 'macro_palm',
        state: 'armored',
        pose: 'palm_gravity_one',
        expression: 'visored_ring',
        t,
        seed: seed + 1,
        light: PALM_LIGHT,
      });

      // Uncurling overlay: curled white finger tips retract from the palm f36..f75.
      if (openU < 1) {
        withCleanCtx(ctx, () => {
          ctx.globalAlpha = 1 - openU;
          for (let i = 0; i < 4; i++) {
            const fx = palmX - 42 + i * 27;
            const fy = lerp(palmY - 30, palmY - 130 - i * 8, openU);
            ctx.fillStyle = PALETTE.SYSTEM_WHITE;
            ctx.beginPath();
            ctx.roundRect(fx - 9, fy - 18, 18, 36, 8);
            ctx.fill();
            ctx.strokeStyle = PALETTE.SYSTEM_SILVER;
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        });
      }

      // Refractive gravity ripples above the open palm: air_shimmer -> blast ring.
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'lighter';
        gravityDistortion.draw(ctx, {
          x: palmX,
          y: palmY - 40,
          scale: 1.5 + rippleU * 0.5,
          state: 'air_shimmer',
          progress,
          t,
          seed: seed + 2,
        });
        if (rippleU > 0.02) {
          ctx.globalAlpha = rippleU;
          gravityDistortion.draw(ctx, {
            x: palmX,
            y: palmY - 40,
            scale: 1.35,
            state: 'radial_blast_ring',
            progress: rippleU,
            t,
            seed: seed + 3,
          });
        }
      });
      drawDeceleratingDrops(ctx, palmX, palmY, f, seed + 4);
    });

    rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
      state: 'quiver_halt', pose: 'normal', t, seed: seed + 9, cam,
    });
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer', pose: 'normal', t, seed: seed + 10, cam,
    });
  });
}
