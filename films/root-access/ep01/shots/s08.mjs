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
import { sway, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import { drawShopScene, LIGHT_WARM_SHOP } from './_shop_common.mjs';

export const meta = {
  id: 'S08',
  frames: 84,
  satsuei: 'shop_night',
  captions: [
    { t0: 15 / 30, t1: 80 / 30, text: 'Lecture baad mein.\nQuota phir badha hai.' },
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
  // Living breathing sway 0.27 Hz ±4 px X/Y
  const camSway = sway(t, 4, 4, 0.27, 808);
  const cam = { x: camSway.x, y: camSway.y, zoom: 1.03, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  // 3s cadence for Ser body/breathing, 2s for collar hand / mouth
  const f3 = env.kit.camera_fx.onThrees(f);
  const t3 = f3 / env.fps;
  const br = env.motion.breath(t3, { rate: 0.27, amp: f <= 16 ? 1.25 : 1.0 });
  const sw = env.motion.sway(t3, 808, 0.65);

  // Blink at f76-f79
  const blinkAmt = f >= 76 && f <= 79 ? Math.sin(((f - 76) / 3) * Math.PI) : 0;
  const mouth = sampleSerMouth(f, env);

  // Emotion shift: tired_wry (f0-52) -> bitter edge on "Warden" (f53-83)
  const expr = f >= 53 ? 'protective_fierce' : 'tired_wry';

  withLogical1080(ctx, env, () => {
    drawShopScene(ctx, { state: 'tungsten_warm', cam, t, seed: 808, skipFg: true });

    withCameraTransform(ctx, W, H, cam, () => {
      const sub = env.layer('subject');
      const sctx = sub.getContext('2d');
      sctx.save();
      if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);

      serChar.draw(sctx, {
        x: 520 + sw.x,
        y: 1475 + br.shoulderY + sw.y,
        scale: 1.62,
        view: 'cu',
        cuView: '3/4',
        state: 'default',
        pose: 'sit_stool',
        expression: expr,
        blink: blinkAmt,
        viseme: mouth.shape,
        mouthOpen: mouth.open,
        t: t3,
        seed: 809,
        light: LIGHT_WARM_SHOP,
        physics: { t: t3, vel: { x: 0, y: 0 }, wind: { dir: 0, strength: 0.1 }, seed: 809 },
      });

      sctx.restore();
      ctx.drawImage(sub, 0, 0, W, H);
    });

    // 1.6x Warm lamp edge bokeh in foreground
    withCleanCtx(ctx, () => {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 110 + camSway.x * 1.6, 360 + camSway.y * 1.6, 240, PALETTE.HEAT_AMBER, 0.24);
    });

    drawNameCard(ctx, f);
  });
}
