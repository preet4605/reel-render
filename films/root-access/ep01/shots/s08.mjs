/**
 * S08 (f648..f731, 84 f / 2.8 s) — CU (3/4-Front) · Ser's Exhaustion
 * Ser on the stool, 3/4-front toward Val: dark under-eye circles, work clothes collar
 * open on the circular port scar, high ponytail/bun, stamped dock ration tag on collar.
 * Camera: PAN living breathing sway 0.27 Hz ±4 px X/Y.
 * VO: EP01_L03 ("Lecture baad mein. Quota phir badha hai.") f15-f80.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawSafeText,
  ensureFontsLoaded,
  hexToRgba,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as serChar from '../../assets/characters/ser.mjs';
import { ease, pushIn, sway, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import { clamp, lerp } from '../../assets/core.mjs';
import {
  drawBlurredForeground,
  drawSceneCharacterLight,
  drawShopBgDepth,
  LIGHT_WARM_SHOP,
  microHeadDrift,
  organicBreath,
} from './_shop_common.mjs';

export const meta = {
  id: 'S08',
  frames: 84,
  satsuei: 'shop_night',
  captions: [
    { t0: 15 / 30, t1: 80 / 30, text: 'Lecture baad mein.\nQuota phir badh gaya.' },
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
  // EP01_L03 spans f15..f80 with 200ms (~6f) pause after "Val." around f42..f47
  if (f < 15 || f > 80 || (f >= 42 && f <= 47)) {
    return { open: 0, shape: 'closed', talking: false };
  }
  const f2 = env.kit.camera_fx.onTwos(f, 2);
  const shapes = ['E', 'A', 'M', 'O', 'A', 'E'];
  const idx = Math.floor((f2 - 15) / 4) % shapes.length;
  const shape = shapes[idx];
  const open = shape === 'A' ? 0.62 : shape === 'O' ? 0.52 : shape === 'E' ? 0.42 : 0.14;
  return { open, shape, talking: true };
}

function drawNameCard(ctx, f) {
  if (f < 10 || f > 55) return;
  ensureFontsLoaded();
  const alpha = Math.min(clamp01((f - 10) / 6), clamp01((55 - f) / 6));
  if (alpha <= 0.01) return;

  withCleanCtx(ctx, () => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.78);
    ctx.fillRect(56, 1410, 440, 68);
    ctx.fillStyle = PALETTE.HEAT_AMBER;
    ctx.fillRect(56, 1410, 7, 68);

    drawSafeText(ctx, 'SER · Dock Worker', 82, 1456, {
      s: 1,
      size: 30,
      bold: true,
      color: PALETTE.SYSTEM_WHITE,
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: 4,
      align: 'left',
      baseline: 'alphabetic',
    });
  });
}

export function draw(ctx, f, env) {
  const t = env.t;
  const t01 = f / Math.max(1, meta.frames - 1);
  // Living breathing sway 0.27 Hz ±6 px X/Y + eased push-in 1.00->1.14 + slight truck
  const camSway = sway(t, 6, 5, 0.27, 808);
  const zoom = pushIn(t01, 0.14, 'easeInOutQuad');
  const panX = lerp(-24, 22, ease(t01, 'easeInOutQuad'));
  const cam = { x: camSway.x + panX, y: camSway.y, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  // 3s cadence for Ser body/breathing, 2s for collar hand / mouth
  const f3 = env.kit.camera_fx.onThrees(f);
  const t3 = f3 / env.fps;
  const br = organicBreath(env.motion, t3, { rate: 0.27, amp: f <= 16 ? 1.65 : 1.25, lagFrames: 3 });
  const sw = env.motion.sway(t3, 808, 1.3);
  const drift = microHeadDrift(t, 808, 0.9);

  // Head turn/tilt + eye darts across EP01_L03 ("Lecture baad mein. Quota phir badha hai.")
  const headCurve = (tf) => {
    const ff = tf * env.fps;
    if (ff < 18) return -0.16;
    if (ff < 36) return lerp(-0.16, 0.20, env.motion.overshoot((ff - 18) / 18, 1.4));
    if (ff < 52) return 0.20;
    if (ff < 70) return lerp(0.20, 0.34, env.motion.overshoot((ff - 52) / 18, 1.2));
    return 0.34;
  };
  const headTurn = headCurve(t3);
  const headTilt = f3 < 18 ? 0.12 : f3 < 48 ? lerp(0.12, -0.09, ease((f3 - 18) / 30, 'easeOutCubic'))
    : lerp(-0.09, -0.17, clamp01((f3 - 48) / 22));
  const gazeX = f3 >= 52 ? 0.38 : 0.22;
  const gazeY = f3 < 18 ? 0.15 : f3 < 52 ? -0.08 : 0.0;

  // Blink at f76-f79
  const blinkAmt = f >= 76 && f <= 79 ? Math.sin(((f - 76) / 3) * Math.PI) : 0;
  const mouth = sampleSerMouth(f, env);

  // Emotion shift: tired_wry (f0-52) -> bitter edge on "Warden" (f53-83)
  const exprMix = f >= 48 ? clamp01((f - 48) / 20) : 0;

  withLogical1080(ctx, env, () => {
    drawShopBgDepth(ctx, { state: 'tungsten_warm', cam, t, seed: 808 }, null, { blur: 0.62, bgZoom: 1.32, darken: 0.30 });

    drawSceneCharacterLight(ctx, {
      x: 520,
      y: 930,
      keyColor: PALETTE.HEAT_AMBER,
      keySide: 'right',
      rimColor: PALETTE.ROOT_CYAN_PALE,
      keyAlpha: 0.22,
      rimAlpha: 0.20,
      aoAlpha: 0.48,
    });

    withCameraTransform(ctx, W, H, cam, () => {
      const sub = env.layer('subject');
      const sctx = sub.getContext('2d');
      sctx.save();
      if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);

      serChar.draw(sctx, {
        x: 490 + sw.x + drift.x,
        y: 5220 + br.shoulderY + sw.y + drift.y,
        scale: 13.5,
        view: '3/4',
        state: 'default',
        pose: 'sit_stool',
        expression: 'tired_wry',
        expressionTo: 'protective_fierce',
        expressionMix: exprMix,
        browEmphasis: exprMix * 0.75,
        breath: br,
        headTurn: headTurn + drift.turn,
        headTilt: headTilt + drift.tilt,
        gazeX,
        gazeY,
        blink: blinkAmt,
        viseme: mouth.shape,
        mouthOpen: mouth.open,
        t: t3,
        seed: 809,
        light: LIGHT_WARM_SHOP,
        physics: { t: t3, vel: { x: (headCurve(t3) - headCurve(t3 - 0.08)) * 180, y: br.shoulderY * 6 }, wind: { dir: 0, strength: 0.16 }, seed: 809 },
      });

      sctx.restore();
      ctx.drawImage(sub, 0, 0, W, H);
    });

    // 1.6x Out-of-focus Val OTS shoulder on right + warm lamp edge bokeh in foreground
    drawBlurredForeground(ctx, 'ots_val', { cam, side: 'right', blur: 0.74, rimColor: PALETTE.HEAT_AMBER });
    withCleanCtx(ctx, () => {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 110 + camSway.x * 1.6, 360 + camSway.y * 1.6, 240, PALETTE.HEAT_AMBER, 0.24);
    });

    drawNameCard(ctx, f);
  });
}
