/**
 * S19 (f1875..f1994, 120 f / 4.0 s) — MCU · Iden's Calm Shock
 * 85 mm MCU of Iden inside her dry circle in the darkened alley: she looks down at her dead,
 * smoking diagnostic tablet in her gloved hand (f0-f25), then raises her helmeted gaze to Val
 * (f25-f45). For the first time her icy clinical mask cracks half a millimeter (expr: 'shaken',
 * visor ring flicker at f28, slight head tilt). Strictly ONE tablet held in gloved hand.
 * Caption synced to EP02_L05 ("…Override? Aap hain kaun?").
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
import * as idenChar from '../../assets/characters/iden.mjs';
import * as steamAndFrost from '../../assets/fx/steam_and_frost.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S19',
  frames: 120,
  satsuei: 'iden_reveal',
  captions: [
    { t0: 0.70, t1: 3.30, text: '…Override? Aap hain kaun?' },
  ],
};

const W = 1080;
const H = 1920;

const IDEN_LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [-0.25, -0.9],
  keyIntensity: 0.80,
  rim: PALETTE.WARDEN_RED,
  rimSide: 'right',
  rimIntensity: 0.56,
  ambient: 0.16,
});

function sampleVisorSpeechPulse(f, env) {
  try {
    const m = env.lipsync.mouthAt(env.globalT, 'IDEN');
    if (m && m.talking) return clamp01(0.25 + m.open * 0.75);
  } catch {
    // Fallback pulse for EP02_L05 ("…Override? Aap hain kaun?")
  }
  if ((f >= 22 && f <= 46) || (f >= 58 && f <= 98)) {
    return 0.35 + 0.52 * Math.abs(Math.sin(f * 0.48));
  }
  return 0;
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;

  const t01 = f / Math.max(1, meta.frames - 1);
  // 85 mm MCU slow push-in 1.00 -> 1.10 (easeInOutQuad), zero shake
  const zoom = lerp(1.0, 1.10, ease(t01, 'easeInOutQuad'));
  const cam = { x: 0, y: lerp(12, -10, t01), zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const br = motion.breath(t2, { rate: 0.24, amp: 0.8 });

  // Acting: f0-f25 looking down at dead smoking tablet, f25-f45 lifts helmet to Val, f28 visor flicker
  const lookDownU = f2 < 25 ? 1.0 - ease(clamp01(f2 / 25), 'easeInOutQuad') : 0;
  const shockTilt = f2 >= 28 ? lerp(0, -0.055, ease(clamp01((f2 - 28) / 20), 'easeOutCubic')) : 0;
  const headTilt = lookDownU * 0.08 + shockTilt;

  const visorFlicker = f >= 27 && f <= 31 ? (f % 2 === 0 ? 0.2 : 1.0) : 1.0;
  const speechPulse = sampleVisorSpeechPulse(f, env);
  const visorGlow = clamp01((0.35 + speechPulse * 0.48) * visorFlicker);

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
      alley: { angle: 'reverse', signs: 'sparse', neonPalette: 'cyan_dark', clutter: 'clean', streetDepth: 'normal' },
    };
    withDofBlur(ctx, W, H, 0.56, (bctx) => {
      withCleanCtx(bctx, () => {
        bctx.translate(W * 0.5, H * 0.5);
        bctx.scale(1.24, 1.24);
        bctx.translate(-W * 0.5, -H * 0.5);
        rainAlley.drawLayer(bctx, 'sky', envOpts);
        rainAlley.drawLayer(bctx, 'far', envOpts);
      });
    });

    // 1.0x Subject layer: true MCU (chest-up, shoulders crop at edges, body runs off bottom)
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      const ix = 560;
      const iy = 3680 + br.shoulderY;

      withCleanCtx(sctx, () => {
        sctx.translate(ix, iy - 2700);
        sctx.rotate(headTilt);
        sctx.translate(-ix, -(iy - 2700));

        idenChar.draw(sctx, {
          x: ix,
          y: iy,
          scale: 7.4,
          view: '3/4',
          facing: -1,
          state: 'armored',
          pose: 'hold_tablet',
          expression: 'visored_ring',
          t: t2,
          seed: seed + 1,
          light: IDEN_LIGHT,
        });
      });

      // Thin smoke wisp rising from her dead diagnostic tablet
      steamAndFrost.draw(sctx, {
        x: ix - 40,
        y: iy - 2140,
        scale: 1.15,
        state: 'solder_wisp',
        t,
        seed: seed + 2,
      });
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Subtle visor ring glint & speech pulse
    withCameraTransform(ctx, W, H, cam, () => {
      const vx = 522;
      const vy = 524 + br.shoulderY;
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, vx, vy, 74, PALETTE.WARDEN_RED, visorGlow * 0.58);
        ctx.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, visorGlow * 0.72);
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(vx - 38, vy);
        ctx.lineTo(vx + 32, vy);
        ctx.stroke();
      });
    });

    // Foreground rain outside dry circle
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: 'heavy',
      t,
      seed: seed + 3,
      cam,
    });
  });
}
