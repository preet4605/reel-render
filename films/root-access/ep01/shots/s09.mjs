/**
 * S09 (f732..f821, 90 f / 3.0 s) — CU (Front-On) · Ser's Stakes
 * Ser tighter, front-on eye-level, hollowed-out pragmatism; warm bench lamp bokeh
 * in fg, dark shelf behind.
 * Camera: TU slow push-in scale 1.00 -> 1.06 easeInOutQuad.
 * Choreo: f0-35 steady gaze; f36-48 tight swallow (f40), shift to quiet dread;
 * f49-62 blink (f50-53), eye catchlight dims 35% on "ration" (f58); f63-89 gaze
 * flicks 5° down-left away from Val, jaw sets quietly.
 * VO: EP01_L04 ("Tez nahi chali, toh shift gayi… bachchon ka ration.") f8-f84.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as serChar from '../../assets/characters/ser.mjs';
import { ease, pushIn, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import {
  drawBlurredForeground,
  drawSceneCharacterLight,
  drawShopBgDepth,
  LIGHT_WARM_SHOP,
  microHeadDrift,
  organicBreath,
} from './_shop_common.mjs';

export const meta = {
  id: 'S09',
  frames: 90,
  satsuei: 'shop_night',
  captions: [
    { t0: 8 / 30, t1: 84 / 30, text: 'Target nahi hua, toh shift gayi.\nShift gayi… toh bachchon ka ration.' },
  ],
};

const W = 1080;
const H = 1920;

function sampleSerMouth(f, env) {
  try {
    const m = env.lipsync.mouthAt(env.globalT, 'SER');
    if (m && m.talking) return m;
  } catch (_) {
    // Fall back to syllable-rate mouth flap if WAV is missing
  }
  // EP01_L04 spans f8..f84 with 400ms (~12f) pause at f40..f51 (swallow)
  if (f < 8 || f > 84 || (f >= 40 && f <= 51)) {
    return { open: 0, shape: 'closed', talking: false };
  }
  const f2 = env.kit.camera_fx.onTwos(f, 2);
  const shapes = ['E', 'A', 'O', 'M', 'A', 'E'];
  const idx = Math.floor((f2 - 8) / 4) % shapes.length;
  const shape = shapes[idx];
  const open = shape === 'A' ? 0.58 : shape === 'O' ? 0.50 : shape === 'E' ? 0.38 : 0.12;
  return { open, shape, talking: true };
}

export function draw(ctx, f, env) {
  const t = env.t;
  const t01 = f / Math.max(1, meta.frames - 1);
  const zoom = pushIn(t01, 0.16, 'easeInOutQuad');
  const camY = lerp(-18, 24, ease(t01, 'easeInOutQuad'));
  const cam = { x: 0, y: camY, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f3 = env.kit.camera_fx.onThrees(f);
  const t3 = f3 / env.fps;
  const br = organicBreath(env.motion, t3, { rate: 0.26, amp: 1.45, lagFrames: 3 });
  const sw = env.motion.sway(t3, 909, 1.1);
  const drift = microHeadDrift(t, 909, 0.85);

  // Tight swallow at f40-f45
  const swallowY = f >= 40 && f <= 45 ? Math.sin(((f - 40) / 5) * Math.PI) * 5.0 : 0;

  // Blink at f50-f53
  const blinkAmt = f >= 50 && f <= 53 ? Math.sin(((f - 50) / 3) * Math.PI) : 0;
  const mouth = sampleSerMouth(f, env);

  // Emotion shift: earnest (f0-36) -> hollow/dread tired_wry (f36-89)
  const exprMix = f >= 36 ? clamp01((f - 36) / 20) : 0;

  // Gaze & head flick 12° down-left away from Val at f60-f89 with overshoot
  const lookAwayU = f >= 60 ? env.motion.overshoot(clamp01((f - 60) / 18), 1.35) : 0;
  const headTurn = lerp(0.04, -0.36, lookAwayU);
  const headTilt = lerp(0.05, -0.18, lookAwayU);
  const gazeX = f >= 58 ? lerp(0, -0.68, clamp01((f - 58) / 14)) : 0;
  const gazeY = f >= 58 ? lerp(0, 0.55, clamp01((f - 58) / 14)) : 0;
  const headShiftX = lerp(0, -14, lookAwayU);
  const headShiftY = lerp(0, 10, lookAwayU);

  withLogical1080(ctx, env, () => {
    drawShopBgDepth(ctx, { state: 'tungsten_warm', cam, t, seed: 909 }, null, { blur: 0.68, bgZoom: 1.36, darken: 0.34 });

    drawSceneCharacterLight(ctx, {
      x: 540,
      y: 910,
      keyColor: PALETTE.HEAT_AMBER,
      keySide: 'left',
      rimColor: PALETTE.HEAT_ORANGE,
      keyAlpha: 0.24,
      rimAlpha: 0.18,
      aoAlpha: 0.52,
    });

    withCameraTransform(ctx, W, H, cam, () => {
      const sub = env.layer('subject');
      const sctx = sub.getContext('2d');
      sctx.save();
      if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);

      serChar.draw(sctx, {
        x: 540 + sw.x + headShiftX + drift.x,
        y: 5380 + br.shoulderY + swallowY + sw.y + headShiftY + drift.y,
        scale: 13.8,
        view: 'front',
        state: 'default',
        pose: 'sit_stool',
        expression: 'earnest',
        expressionTo: 'tired_wry',
        expressionMix: exprMix,
        browEmphasis: exprMix * 0.65,
        breath: br,
        headTurn: headTurn + drift.turn,
        headTilt: headTilt + drift.tilt,
        gazeX,
        gazeY,
        blink: blinkAmt,
        viseme: mouth.shape,
        mouthOpen: mouth.open,
        t: t3,
        seed: 910,
        light: LIGHT_WARM_SHOP,
        physics: { t: t3, vel: { x: f >= 60 && f <= 80 ? -90 : sw.x * 8, y: br.shoulderY * 6 }, wind: { dir: 0, strength: 0.14 }, seed: 910 },
      });

      sctx.restore();
      ctx.drawImage(sub, 0, 0, W, H);

      // Dim eye catchlight 35% on "ration" (f58+) via subtle upper-eye shadow veil
      if (f >= 58) {
        withCleanCtx(ctx, () => {
          ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.22);
          ctx.beginPath();
          ctx.ellipse(540 + headShiftX, 870 + br.headY + headShiftY, 210, 62, 0, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    });

    // Blurred bench edge + warm bench lamp bokeh in foreground (1.6x)
    drawBlurredForeground(ctx, 'bench', { cam, blur: 0.7 });
    withCleanCtx(ctx, () => {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 940, 320, 260, PALETTE.HEAT_AMBER, 0.26);
      drawGlow(ctx, 130, 1480, 190, PALETTE.HEAT_ORANGE, 0.16);
    });
  });
}
