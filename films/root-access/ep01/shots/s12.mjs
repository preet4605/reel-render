/**
 * S12 (0:30.5–0:33.0, 75 f) — CU Low-Angle · Val Freezes
 * Val freezes mid-breath and turns 35 deg toward the front shutter; hanging lamp
 * throws razor shadows across his jaw; orange eye-rings narrow 15%.
 * Camera: slow push-in 1.00->1.05 + 2-frame tilt jolt (2 deg dutch) at f32–f34.
 * Voice: EP01_L05 SER (O.S.) "Ye thaane ki gaadi nahi…"
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  easeInOutQuad,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as valsShop from '../../assets/envs/vals_shop.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import {
  ease,
  pushIn,
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';
import {
  drawBlurredForeground,
  drawLampFlickerOverlay,
  drawSceneCharacterLight,
  drawShopBgDepth,
  drawSoftVignette,
  drawTremorDust,
  H,
  LIGHT_WARM_SHOP,
  microHeadDrift,
  organicBreath,
  W,
} from './_shop_common.mjs';

export const meta = {
  id: 'S12',
  frames: 75,
  satsuei: 'shop_night',
  captions: [
    { t0: 16 / 30, t1: 70 / 30, text: 'Ye police ki gaadi nahi…' },
  ],
};

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;
  const { impactShake } = kit.impact;
  const { dustFall } = kit.physics;
  const t01 = clamp01(f / (meta.frames - 1));

  // Camera: push-in 1.00->1.16 + low-angle vertical/side drift + 2 deg tilt jolt at f32-f35 + decay shake
  const zoom = pushIn(t01, 0.16, 'easeInOutQuad');
  const driftX = lerp(-24, 28, ease(t01, 'easeInOutQuad'));
  const driftY = lerp(22, -24, ease(t01, 'easeInOutQuad'));
  const dutchDeg = (f >= 32 && f <= 34) ? 2.4 : (f === 35 ? 1.0 : 0);
  const shk = impactShake(f, { at: 32, ampPx: 5, decayFrames: 10, freqHz: 14, seed });
  const cam = { x: driftX + shk.x, y: driftY + shk.y, zoom, shakeX: 0, shakeY: 0, dutchDeg };

  // Head turn on 2s: f0-f14 frozen -> f15-f42 turns 35 deg toward shutter with overshoot -> f43-f74 settled
  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const headCurve = (tf) => {
    const ff = tf * fps;
    if (ff < 15) return -0.18;
    if (ff < 42) return lerp(-0.18, 0.56, motion.overshoot((ff - 15) / 27, 1.35));
    return 0.56;
  };
  const headTurn = headCurve(t2);
  const headTilt = f2 < 15 ? 0.11 : f2 < 42 ? lerp(0.11, -0.15, ease((f2 - 15) / 27, 'easeOutCubic')) : -0.15;
  const gazeX = f2 < 15 ? -0.25 : lerp(-0.25, 0.65, clamp01((f2 - 15) / 20));
  const gazeY = f2 < 15 ? 0.25 : lerp(0.25, -0.12, clamp01((f2 - 15) / 20));
  const hairLag = motion.secondaryFromMotion(t2, headCurve, 'hair');

  // Val freezes mid-breath on f14 (EP01_SFX_B04 sharp inhale)
  const breathAmp = f < 14 ? 1.35 : 0.4;
  const valBreath = organicBreath(motion, t2, { rate: 0.22, amp: breathAmp, lagFrames: 3 });
  const drift = microHeadDrift(t, seed + 5, f < 14 ? 0.9 : 0.45);
  const exprMix = f >= 18 ? clamp01((f - 18) / 22) : 0;

  // Orange eye-rings narrow 15% from f43 onward (1s)
  const ringNarrowU = f >= 43 ? clamp01((f - 43) / 14) : 0;

  const sub = env.layer('subject');
  const subCtx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    drawShopBgDepth(ctx, { state: 'tungsten_warm', cam, t, seed }, null, { blur: 0.62, bgZoom: 1.32, darken: 0.32 });

    drawSceneCharacterLight(ctx, {
      x: W * 0.52,
      y: 920,
      keyColor: PALETTE.HEAT_AMBER,
      keySide: 'right',
      rimColor: PALETTE.SLIT_WHITE,
      keyAlpha: 0.24,
      rimAlpha: 0.26 + ringNarrowU * 0.14,
      aoAlpha: 0.50,
    });

    subCtx.save();
    subCtx.scale(env.scale ?? 1, env.scale ?? 1);
    withCameraTransform(subCtx, W, H, { x: cam.x, y: cam.y, zoom, dutchDeg }, () => {
      valChar.draw(subCtx, {
        x: W * 0.52 + drift.x,
        y: 6720 + valBreath.shoulderY + drift.y,
        scale: 13.8,
        view: '3/4',
        state: 'vest',
        pose: 'stand_idle',
        expression: 'focused',
        expressionTo: 'determined',
        expressionMix: exprMix,
        browEmphasis: 0.4 + exprMix * 0.45,
        breath: valBreath,
        facing: -1,
        headTurn: headTurn + drift.turn,
        headTilt: headTilt + drift.tilt,
        gazeX,
        gazeY,
        hairSwing: clamp01(Math.abs(hairLag)) * Math.sign(hairLag),
        blink: 0,
        t,
        seed: seed + 1,
        physics: {
          t,
          vel: { x: (headCurve(t2) - headCurve(t2 - 0.06)) * 260, y: 0 },
          wind: { dir: 0, strength: 0.16 },
          seed: seed + 1,
        },
        light: {
          ...LIGHT_WARM_SHOP,
          keyDir: [0.35, -0.9],
          rim: PALETTE.SLIT_WHITE,
          rimSide: 'left',
          rimIntensity: 0.35 + ringNarrowU * 0.2,
        },
      });
    });
    subCtx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Blurred foreground bench & hanging cable silhouettes (1.6x)
    drawBlurredForeground(ctx, 'bench', { cam, blur: 0.68 });
    drawBlurredForeground(ctx, 'cable', { cam, t, blur: 0.62 });

    // Dust drifting past lamp beam + tremor dust from f32
    drawTremorDust(ctx, t, { count: 24, tremor: f >= 32 ? 0.65 : 0.2, color: PALETTE.HEAT_WHITE_HOT, seed: seed + 2 });
    if (f >= 32) {
      dustFall(ctx, W, H, { frame: f, at: 32, intensity: 0.75, seed: seed + 3, sourceY: 0 });
    }

    drawLampFlickerOverlay(ctx, t, f >= 32 ? 0.25 : 0.1, seed + 4);
    drawSoftVignette(ctx, 0.56);
  });
}
