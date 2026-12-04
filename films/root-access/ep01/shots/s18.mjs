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
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import {
  handheldShake,
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';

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
  const { fps, t, seed, kit } = env;
  const { onTwos } = kit.camera_fx;
  const { impactShake } = kit.impact;

  // Camera: 35mm micro-shake 3 px @ 12 Hz + flinch jolt at f14
  const hh = handheldShake(t, 3.0, 12, seed);
  const flinch = impactShake(f, { at: 14, ampPx: 6, decayFrames: 6, freqHz: 18, seed });
  const cam = { x: hh.x + flinch.x, y: hh.y + flinch.y, zoom: 1.04, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Pupils dilate wide (+30% diameter) f0-f10 on 1s; catchlights flicker off at f6
  const dilateU = clamp01(f / 10);
  const pupilScale = lerp(1.0, 1.32, dilateU);
  const catchlightOff = f >= 6;

  // Jaw trembles on 2s
  const jawTremble = Math.sin(f2 * 2.4) * 2.2;

  const sub = env.layer('subject');
  const subCtx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const envOpts = { width: W, height: H, view: 'perspective', state: 'neon_rain', pose: 'cam_center', cam, t, seed };
    rainAlley.drawLayer(ctx, 'sky', envOpts);
    rainAlley.drawLayer(ctx, 'far', envOpts);

    // Subject layer (1.0x): Kael ECU face
    subCtx.save();
    subCtx.scale(env.scale ?? 1, env.scale ?? 1);
    withCameraTransform(subCtx, W, H, cam, () => {
      kaelChar.draw(subCtx, {
        x: W * 0.5,
        y: H * 0.78 + jawTremble,
        scale: 2.85,
        view: 'cu',
        state: 'burning_orange',
        pose: 'stand_idle',
        expression: 'terrified',
        viseme: 'O',
        mouthOpen: 0.42 + Math.abs(Math.sin(f2 * 1.4)) * 0.25,
        t: t2,
        seed: seed + 1,
        light: ALLEY_LIGHT,
      });

      // Raindrops streaking down cheeks + catchlight-off pulse at f6
      if (catchlightOff) {
        withCleanCtx(subCtx, () => {
          subCtx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.22);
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
      cam,
    });
  });
}
