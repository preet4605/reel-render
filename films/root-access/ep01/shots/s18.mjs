/**
 * S18 (0:43.8–0:44.8, 30 f) — ECU · Wide-Eyed Panic (Burst)
 * Kael's face front-on: soot-streaked, rain-slicked, pupils WIDE / dilated (+30% f0-f10),
 * catchlights flicker off at f6, hard flinch at f14 as heat spikes behind his eyes.
 * Camera: 35mm micro-shake 3 px @ 12 Hz.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  hexToRgba,
  lerp,
  withCleanCtx,
  withDofBlur,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import {
  handheldShake,
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';
import { drawSceneCharacterLight, organicBreath } from './_shop_common.mjs';

const W = 1080;
const H = 1920;

export const meta = {
  id: 'S18',
  frames: 30,
  satsuei: 'alley_rain',
  captions: [],
};

const ALLEY_LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [0.15, -0.92],
  keyIntensity: 0.8,
  rim: PALETTE.HEAT_ORANGE,
  rimSide: 'right',
  rimIntensity: 0.45,
  ambient: 0.18,
});

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;
  const { impactShake } = kit.impact;
  const t01 = clamp01(f / (meta.frames - 1));

  // Camera: visible 15% push-in + 35mm micro-shake 4.5 px @ 12 Hz + hard flinch jolt at f14
  const hh = handheldShake(t, 4.5, 12, seed);
  const flinch = impactShake(f, { at: 14, ampPx: 12, decayFrames: 8, freqHz: 18, seed });
  const pushZoom = lerp(1.0, 1.15, motion.easeInOut(t01));
  const cam = { x: hh.x + flinch.x, y: hh.y + flinch.y, zoom: pushZoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Pupils dilate wide (+30% diameter) f0-f10 on 1s; catchlights flicker off at f6
  const dilateU = clamp01(f / 10);
  const catchlightOff = f >= 6 && f <= 9 ? 0.35 : f > 9 ? 0.22 : 0;

  // Acting: f14 hard flinch (head jerks back & tilts -8 deg with overshoot settle), jaw trembles on 2s
  const flinchU = f >= 14 ? clamp01((f - 14) / 10) : 0;
  const flinchCurve = f >= 14 ? motion.overshoot(flinchU, 1.9) : 0;
  const headTiltRad = ((-8.5 * Math.PI) / 180) * flinchCurve * (1 - 0.35 * clamp01((f - 22) / 7));
  const flinchDropY = flinchCurve * 26;
  const jawTremble = Math.sin(f2 * 2.8) * 3.5;
  const kaelBreath = organicBreath(motion, t2, { rate: 0.85, amp: 2.2, lagFrames: 2 });
  const expr = f2 < 14 ? 'scared_wide' : f2 <= 18 ? 'pain_convulse' : 'terrified';
  const gaspOpen = 0.38 + (f >= 2 && f <= 8 ? 0.35 : 0) + (f >= 16 && f <= 24 ? 0.42 : 0) + Math.abs(Math.sin(f2 * 1.6)) * 0.18;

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
      alley: { angle: 'wall_cu', signs: 'chai_amber', neonPalette: 'amber_red', clutter: 'pipes_heavy', streetDepth: 'narrow' },
    };
    withDofBlur(ctx, W, H, 0.65, (bctx) => {
      withCleanCtx(bctx, () => {
        bctx.translate(W * 0.5, H * 0.5);
        bctx.scale(1.3, 1.3);
        bctx.translate(-W * 0.5, -H * 0.5);
        rainAlley.drawLayer(bctx, 'sky', envOpts);
        rainAlley.drawLayer(bctx, 'far', envOpts);
      });
    });

    drawSceneCharacterLight(ctx, {
      x: W * 0.5,
      y: H * 0.5,
      keyColor: PALETTE.SLIT_WHITE,
      keySide: 'left',
      rimColor: PALETTE.HEAT_ORANGE,
      keyAlpha: 0.24,
      rimAlpha: 0.3,
      aoAlpha: 0.5,
    });

    // Subject layer (1.0x): Kael ECU face cropped hard on eyes/mouth with head flinch tilt & heavy breath
    subCtx.save();
    subCtx.scale(env.scale ?? 1, env.scale ?? 1);
    withCameraTransform(subCtx, W, H, cam, () => {
      withCleanCtx(subCtx, () => {
        subCtx.translate(W * 0.5, H * 0.52);
        subCtx.rotate(headTiltRad);
        subCtx.translate(-W * 0.5, -H * 0.52);

        kaelChar.draw(subCtx, {
          x: W * 0.5 + flinch.x * 0.4,
          y: 6820 + jawTremble + flinchDropY + kaelBreath.headY * 2.2,
          scale: 20.5 + dilateU * 0.5,
          view: 'front',
          state: 'burning_orange',
          pose: 'stand_idle',
          expression: expr,
          viseme: f >= 14 ? 'A' : 'O',
          mouthOpen: clamp01(gaspOpen),
          t: t2,
          seed: seed + 1,
          light: ALLEY_LIGHT,
        });
      });

      // Heat spike behind eyes at f14..f29 + catchlight-off dim at f6
      if (f >= 14) {
        const spikePulse = 0.45 + 0.55 * Math.sin((f - 14) * 0.65);
        withCleanCtx(subCtx, () => {
          subCtx.globalCompositeOperation = 'lighter';
          subCtx.fillStyle = hexToRgba(PALETTE.HEAT_ORANGE, 0.14 * spikePulse);
          subCtx.fillRect(0, 0, W, H);
        });
      }
      if (catchlightOff > 0) {
        withCleanCtx(subCtx, () => {
          subCtx.fillStyle = hexToRgba(PALETTE.INK_BLACK, catchlightOff);
          subCtx.fillRect(0, 0, W, H);
        });
      }
    });
    subCtx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Rain streaks down cheeks / foreground (1.6x)
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: 'heavy',
      t,
      seed: seed + 2,
      cam: { ...cam, x: cam.x * 1.6, y: cam.y * 1.6 },
    });
  });
}
