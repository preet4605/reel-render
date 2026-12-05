/**
 * S16 (0:38.8–0:40.8, 60 f) — CU Low-Angle · Baton Arming
 * Lead grunt's gauntlet raises magnetic riot baton; cyan-white arcs snap at f30;
 * helmet snaps 15 deg down-left toward Kael on 4-frame punch-in (f30-f34).
 * Voice: EP01_L16 GRUNT "Audit hai. Surrender karo." (f8-f50) — pulsing helmet speaker/visor.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  easeInOutQuad,
  easeOutCubic,
  hexToRgba,
  lerp,
  withCleanCtx,
  withDofBlur,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as grunts from '../../assets/characters/grunts.mjs';
import * as stunBaton from '../../assets/props/stun_baton.mjs';
import * as plasmaAndSparks from '../../assets/fx/plasma_and_sparks.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import {
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';
import { drawSceneCharacterLight, microHeadDrift, organicBreath } from './_shop_common.mjs';

const W = 1080;
const H = 1920;

export const meta = {
  id: 'S16',
  frames: 60,
  satsuei: 'alley_rain',
  captions: [
    { t0: 8 / 30, t1: 52 / 30, text: 'Audit hai. Surrender karo.' },
  ],
};

const ALLEY_LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [-0.4, -0.85],
  keyIntensity: 0.78,
  rim: PALETTE.ROOT_CYAN,
  rimSide: 'right',
  rimIntensity: 0.7,
  ambient: 0.16,
});

function sampleGruntSpeechPulse(f, env) {
  try {
    const m = env.lipsync.mouthAt(env.globalT, 'GRUNT');
    if (m && m.talking) return m.open;
  } catch {
    // Fallback if WAV missing or empty
  }
  if (f >= 8 && f <= 50) {
    // 2-phrase cadence with 200ms (6f) beat after "Audit hai." (~f24-f30)
    if (f >= 24 && f <= 29) return 0.08;
    return 0.35 + 0.65 * Math.abs(Math.sin((f - 8) * 0.75));
  }
  return 0;
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;

  // Camera: slow push 1.00->1.06 f0-f29, 4-frame punch-in 1.06->1.20 f30-f34, settle 1.20->1.24
  let zoom = 1.0;
  if (f < 30) {
    zoom = lerp(1.0, 1.06, f / 29);
  } else if (f <= 34) {
    zoom = lerp(1.06, 1.20, easeOutCubic((f - 30) / 4));
  } else {
    zoom = lerp(1.20, 1.24, (f - 34) / 25);
  }
  const dutchDeg = f >= 30 && f <= 36 ? lerp(-2.2, -0.6, (f - 30) / 6) : (f > 36 ? -0.6 : 0);
  const cam = { x: 0, y: 0, zoom, shakeX: 0, shakeY: 0, dutchDeg };

  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const br = organicBreath(motion, t2, { rate: 0.3, amp: 1.15, lagFrames: 3 });
  const drift = microHeadDrift(t, seed + 8, 0.7);

  // Baton swing up into vertical lock (f0-f24), arcs active from f30
  const raiseU = clamp01(f2 / 24);
  const batonAngle = lerp(0.85, -0.18, easeInOutQuad(raiseU));
  const batonX = lerp(700, 650, easeInOutQuad(raiseU));
  const batonY = lerp(1240, 880, easeInOutQuad(raiseU));
  const arcsOn = f >= 30;

  // Helmet snaps 15 deg down-left toward Kael at f30 with overshoot settle (on 2s)
  const headSnapU = f2 >= 30 ? motion.overshoot(clamp01((f2 - 30) / 10), 1.45) : 0;
  const headTilt = lerp(0.06, -0.22, headSnapU);

  const speakerPulse = sampleGruntSpeechPulse(f, env);
  const squelchFlicker = (f === 7 || f === 51) ? 1 : 0;

  const sub = env.layer('subject');
  const subCtx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const bgCam = { ...cam, x: cam.x * 0.4, y: cam.y * 0.4, zoom: 1 + (cam.zoom - 1) * 0.4 };
    const envOpts = { width: W, height: H, view: 'perspective', state: 'neon_rain', pose: 'cam_center', cam: bgCam, t, seed, alley: { angle: 'side_right', signs: 'chai_amber', neonPalette: 'amber_red', clutter: 'pipes_heavy', streetDepth: 'narrow' } };
    withDofBlur(ctx, W, H, 0.56, (bctx) => {
      withCleanCtx(bctx, () => {
        bctx.translate(W * 0.5, H * 0.5);
        bctx.scale(1.26, 1.26);
        bctx.translate(-W * 0.5, -H * 0.5);
        rainAlley.drawLayer(bctx, 'sky', envOpts);
        rainAlley.drawLayer(bctx, 'far', envOpts);
        rainAlley.drawLayer(bctx, 'mid', envOpts);
      });
    });

    drawSceneCharacterLight(ctx, {
      x: 470,
      y: 940,
      keyColor: PALETTE.SLIT_WHITE,
      keySide: 'left',
      rimColor: arcsOn ? PALETTE.ROOT_CYAN : PALETTE.HEAT_AMBER,
      keyAlpha: 0.22,
      rimAlpha: arcsOn ? 0.36 : 0.2,
      aoAlpha: 0.52,
    });

    // Subject layer (1.0x): Lead grunt CU low-angle + pulsing helmet speaker/visor (body continues past bottom)
    subCtx.save();
    subCtx.scale(env.scale ?? 1, env.scale ?? 1);
    withCameraTransform(subCtx, W, H, cam, () => {
      subCtx.save();
      subCtx.translate(470 + drift.x, 920 + drift.y + br.headY);
      subCtx.rotate(headTilt + drift.tilt);
      grunts.draw(subCtx, {
        x: 0,
        y: 4560 + br.shoulderY,
        scale: 11.2,
        view: '3/4',
        state: 'patrol',
        pose: 'charge_baton',
        expression: 'visored_blank',
        t: t2,
        seed: seed + 1,
        light: ALLEY_LIGHT,
      });

      // Pulsing helmet PA speaker grille + amber visor dots for EP01_L16
      if (speakerPulse > 0.05 || squelchFlicker) {
        withCleanCtx(subCtx, () => {
          subCtx.globalCompositeOperation = 'lighter';
          const a = squelchFlicker ? 0.9 : speakerPulse * 0.78;
          const col = squelchFlicker ? PALETTE.ROOT_CYAN_PALE : PALETTE.HEAT_AMBER;
          subCtx.fillStyle = hexToRgba(col, a);
          for (let bar = -1; bar <= 1; bar++) {
            subCtx.fillRect(60, 175 + bar * 14, 72 * (0.5 + 0.5 * speakerPulse), 6);
          }
        });
      }
      subCtx.restore();
    });
    subCtx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Near layer (1.3x): Gauntlet + magnetic riot baton + jagged cyan-white arcs (1s)
    withCameraTransform(ctx, W, H, { x: cam.x * 1.3, y: cam.y * 1.3, zoom: 1 + (zoom - 1) * 1.3 }, () => {
      withCleanCtx(ctx, () => {
        ctx.translate(batonX, batonY);
        ctx.rotate(batonAngle);
        stunBaton.draw(ctx, {
          x: 0,
          y: 0,
          scale: 2.1,
          view: '3/4',
          state: arcsOn ? 'arcing' : 'idle',
          t,
          seed: seed + 2,
          light: ALLEY_LIGHT,
        });
      });

      if (arcsOn) {
        plasmaAndSparks.draw(ctx, {
          x: batonX - 35,
          y: batonY - 220,
          scale: 0.55,
          state: 'baton_arc',
          t,
          seed: seed + 3 + f,
        });
      }
    });

    // Rain (0.4x / fg)
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: 'heavy',
      t,
      seed: seed + 4,
      cam,
    });
  });
}
