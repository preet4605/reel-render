/**
 * S29 (f2121..f2219, 99 f / 3.3 s) — CU (Front-On) · The Crayon Drawing & Resolve
 * Val's face front-on, half in ink shadow, rain-lit edge. His eyes flick briefly (f18-f38)
 * toward Ser's kids' crayon drawing taped beside the shop door, then return to Ser.
 *
 * Contract: TU 35mm push-in 1.00 -> 1.06 easeInOutQuad; cadence 2s (eyes/jaw), 3s (breath).
 * Choreo: f0-f17 look toward doorway; f18-f38 eyes flick to crayon drawing (f20), blink (f30-f33);
 * f39-f64 gaze returns to Ser, quiet immovable resolve, line f42-f78; f65-f98 pupils tighten (f65),
 * orange eye-ring brightens a notch, jaw sets.
 * Voice: EP01_L13 VAL ("दरवाज़ा बंद रखना, सेर।") f42..f78.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as crayonDrawing from '../../assets/props/crayon_drawing.mjs';
import { ease, pushIn, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import {
  drawBlurredForeground,
  drawSceneCharacterLight,
  drawShopBgDepth,
  LIGHT_COLD_SHUTTER,
  microHeadDrift,
  organicBreath,
} from './_shop_common.mjs';

export const meta = {
  id: 'S29',
  frames: 99,
  satsuei: 'shop_night',
  captions: [
    { t0: 40 / 30, t1: 88 / 30, text: 'Darwaaza band rakhna, Ser.' },
  ],
};

const W = 1080;
const H = 1920;

function sampleValMouth(f, env) {
  try {
    const m = env.lipsync.mouthAt(env.globalT, 'VAL');
    if (m && m.talking) return m;
  } catch {
    // Fallback to syllable-rate mouth flap over EP01_L13 window
  }
  // EP01_L13 lands f42..f78 with 200ms (~6f) beat before "Ser." around f64..f69
  if (f < 42 || f > 78 || (f >= 64 && f <= 69)) {
    return { open: 0, shape: 'closed', talking: false };
  }
  const f2 = env.kit.camera_fx.onTwos(f, 2);
  const shapes = ['A', 'E', 'O', 'M', 'A'];
  const shape = shapes[Math.floor((f2 - 42) / 4) % shapes.length];
  const open = shape === 'A' ? 0.56 : shape === 'O' ? 0.48 : shape === 'E' ? 0.36 : 0.12;
  return { open, shape, talking: true };
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos, onThrees } = kit.camera_fx;

  // Contract: TU 35mm push-in 1.00 -> 1.14 easeInOutQuad + subtle handheld breath
  const t01 = f / Math.max(1, meta.frames - 1);
  const zoom = pushIn(t01, 0.14, 'easeInOutQuad');
  const cam = { x: Math.sin(t * 1.1) * 3, y: Math.cos(t * 0.9) * 2.5, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const f3 = onThrees(f);
  const t2 = f2 / fps;
  const t3 = f3 / fps;
  const br = organicBreath(motion, t3, { rate: 0.28, amp: 1.35, lagFrames: 3 });
  const drift = microHeadDrift(t, seed + 6, 0.75);

  // Blink at f30-f33
  const blinkAmt = f >= 30 && f <= 33 ? Math.sin(((f - 30) / 3) * Math.PI) : 0;

  // Eye-line & head turn: f0-17 doorway (-X), f18-38 crayon drawing (+X, overshoot), f39+ return to Ser (0)
  let headShiftX = -14;
  let headTurn = -0.26;
  let headTilt = -0.05;
  let gazeX = -0.55;
  let gazeY = 0.08;
  if (f2 >= 18 && f2 <= 38) {
    const u = motion.overshoot(clamp01((f2 - 18) / 9), 1.3);
    headShiftX = lerp(-14, 22, u);
    headTurn = lerp(-0.26, 0.24, u);
    headTilt = lerp(-0.05, 0.06, u);
    gazeX = lerp(-0.55, 0.78, clamp01((f2 - 18) / 6));
    gazeY = lerp(0.08, -0.14, clamp01((f2 - 18) / 6));
  } else if (f2 > 38) {
    const u = ease(clamp01((f2 - 38) / 12), 'easeInOutQuad');
    headShiftX = lerp(22, 0, u);
    headTurn = lerp(0.24, 0.0, u);
    headTilt = lerp(0.06, f >= 65 ? 0.04 : -0.01, u);
    gazeX = lerp(0.78, 0.0, u);
    gazeY = lerp(-0.14, 0.0, u);
  }

  // f65+: pupils tighten, orange eye-ring brightens a notch
  const resolveRingBoost = f >= 65 ? ease(clamp01((f - 65) / 10), 'easeOutCubic') : 0;
  const expr = f >= 39 ? 'determined' : 'neutral_tired';
  const mouth = sampleValMouth(f, env);

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    // Soft 0.4x shop background with Ser's kids' crayon drawing taped beside the door
    drawShopBgDepth(ctx, { state: 'shutter_slit_cold', cam, t, seed }, (c) => {
      withCleanCtx(c, () => {
        c.translate(-cam.x * 0.4, -cam.y * 0.4);
        crayonDrawing.draw(c, {
          x: 845,
          y: 690,
          scale: 0.68,
          view: 'front',
          state: 'taped_wall',
          t,
          seed: seed + 4,
          light: {
            ...LIGHT_COLD_SHUTTER,
            keyIntensity: 0.68,
            rimIntensity: 0.35,
          },
        });
      });
    }, { blur: 0.65, bgZoom: 1.35, darken: 0.38 });

    drawSceneCharacterLight(ctx, {
      x: 520,
      y: 930,
      keyColor: PALETTE.SLIT_WHITE,
      keySide: 'left',
      rimColor: PALETTE.ROOT_CYAN_PALE,
      keyAlpha: 0.24,
      rimAlpha: 0.22,
      aoAlpha: 0.54,
    });

    // Subject layer (1.0x): Val Front-On CU, half in ink shadow, rain-lit edge
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      valChar.draw(sctx, {
        x: 520 + headShiftX + drift.x,
        y: 6820 + br.shoulderY + drift.y,
        scale: 14.0,
        view: 'front',
        state: 'duster_cold',
        pose: 'stand_idle',
        expression: expr,
        blink: blinkAmt,
        gazeX,
        gazeY,
        headTurn: headTurn + drift.turn,
        headTilt: headTilt + drift.tilt,
        viseme: mouth.shape,
        mouthOpen: mouth.open,
        t: t2,
        seed: seed + 1,
        light: {
          key: PALETTE.SLIT_WHITE,
          keyDir: [-0.88, -0.25],
          keyIntensity: 0.72,
          rim: PALETTE.ROOT_CYAN_PALE,
          rimSide: 'left',
          rimIntensity: 0.55,
          ambient: 0.12,
        },
        physics: { t: t2, vel: { x: 0, y: 0 }, wind: { dir: 0, strength: 0.08 }, seed: seed + 1 },
      });
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Half-face ink shadow & f65+ orange eye-ring brightening a notch
    withCameraTransform(ctx, W, H, cam, () => {
      withCleanCtx(ctx, () => {
        const sh = ctx.createLinearGradient(460, 0, 920, 0);
        sh.addColorStop(0, hexToRgba(PALETTE.INK_BLACK, 0));
        sh.addColorStop(0.42, hexToRgba(PALETTE.INK_BLACK, 0.52));
        sh.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0.72));
        ctx.fillStyle = sh;
        ctx.fillRect(460, 420, 620, 1300);

        if (resolveRingBoost > 0.01) {
          ctx.globalCompositeOperation = 'lighter';
          const eyeY = 910 + br.headY;
          drawGlow(ctx, 440 + headShiftX, eyeY, 42, PALETTE.HEAT_ORANGE, 0.34 * resolveRingBoost);
          drawGlow(ctx, 640 + headShiftX, eyeY, 42, PALETTE.HEAT_ORANGE, 0.34 * resolveRingBoost);
        }
      });
    });

    drawBlurredForeground(ctx, 'doorframe', { cam, blur: 0.72 });
  });
}
