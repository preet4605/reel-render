/**
 * S09 (f732..f905, 174 f / 5.8 s) — CU (Front-On) · Ser's Stakes
 * Ser tighter, front-on eye-level, hollowed-out pragmatism; warm bench lamp bokeh
 * in fg, dark shelf behind.
 * Camera: TU slow push-in scale 1.00 -> 1.16 easeInOutQuad.
 * Choreo: f8-35 "Target nahi hua"; f40-45 swallow + "toh shift gayi" (f40-66);
 * f75-100 "Shift gayi…"; f121-160 "toh bachchon ka ration" with eye catchlight glint (~f121);
 * f140-173 0.3 s reaction and gaze/head look-away down-left from Val.
 * VO: EP01_L04 f8-f160.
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
  frames: 174,
  satsuei: 'shop_night',
  captions: [
    { t0: 8 / 30, t1: 68 / 30, text: 'Target nahi hua, toh shift gayi.' },
    { t0: 75 / 30, t1: 162 / 30, text: 'Shift gayi… toh bachchon ka ration.' },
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
  // EP01_L04 spans f8..f160: "Target nahi hua" (f8-35), swallow/pause, "toh shift gayi" (f40-66),
  // pause (f67-74), "Shift gayi..." (f75-100), pause (f101-120), "toh bachchon ka ration" (f121-160)
  if (
    f < 8 ||
    f > 160 ||
    (f >= 36 && f <= 41) ||
    (f >= 67 && f <= 74) ||
    (f >= 101 && f <= 120)
  ) {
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

  // Blinks at f50-53 and f112-115
  const blink1 = f >= 50 && f <= 53 ? Math.sin(((f - 50) / 3) * Math.PI) : 0;
  const blink2 = f >= 112 && f <= 115 ? Math.sin(((f - 112) / 3) * Math.PI) : 0;
  const blinkAmt = Math.max(blink1, blink2);
  const mouth = sampleSerMouth(f, env);

  // Emotion shift: earnest (f0-36) -> hollow/dread tired_wry (f36+)
  const exprMix = f >= 36 ? clamp01((f - 36) / 32) : 0;

  // Gaze & head flick down-left away from Val from ~f140 with overshoot
  const lookAwayU = f >= 140 ? env.motion.overshoot(clamp01((f - 140) / 22), 1.35) : 0;
  const headTurn = lerp(0.04, -0.36, lookAwayU);
  const headTilt = lerp(0.05, -0.18, lookAwayU);
  const gazeX = f >= 138 ? lerp(0, -0.68, clamp01((f - 138) / 16)) : 0;
  const gazeY = f >= 138 ? lerp(0, 0.55, clamp01((f - 138) / 16)) : 0;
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
        physics: { t: t3, vel: { x: f >= 140 && f <= 165 ? -90 : sw.x * 8, y: br.shoulderY * 6 }, wind: { dir: 0, strength: 0.14 }, seed: 910 },
      });

      sctx.restore();
      ctx.drawImage(sub, 0, 0, W, H);

      // Catchlight / eye glint on "ration" around f121 (f118..f136), then dim upper-eye shadow veil
      if (f >= 118 && f <= 136) {
        const glintA = Math.sin(clamp01((f - 118) / 18) * Math.PI) * 0.72;
        withCleanCtx(ctx, () => {
          ctx.globalCompositeOperation = 'lighter';
          drawGlow(ctx, 482 + headShiftX, 868 + br.headY + headShiftY, 26, PALETTE.HEAT_WHITE_HOT, glintA);
          drawGlow(ctx, 598 + headShiftX, 868 + br.headY + headShiftY, 26, PALETTE.HEAT_WHITE_HOT, glintA);
        });
      }
      if (f >= 126) {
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
