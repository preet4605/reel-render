/**
 * S06 (f420..f521, 102 f / 3.4 s) — MCU (3/4-Front) · Inside Val's Shop
 * Cluttered repair den: low tungsten work lamp (#FFAE42) cutting through ozone haze,
 * copper spools, oscilloscopes. Val in his long duster coat over hoodie, hunched at
 * bench, orange ring faint under messy dark hair. Planted prop: Ser's kids' crayon
 * drawing taped beside the metal shop door in background (0.4x).
 * Camera: FOLLOW 35mm handheld 2.5 px @ 0.8 Hz, slight drift R->L 15 px.
 * VO: EP01_L01 ("Hilna mat, Ser. Nas aankh se jud jaayegi.") f19-f86.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawSafeText,
  ensureFontsLoaded,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as valsShop from '../../assets/envs/vals_shop.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as crayonDrawing from '../../assets/props/crayon_drawing.mjs';
import * as solderingIron from '../../assets/props/soldering_iron.mjs';
import { ease, handheldShake, pushIn, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import {
  drawBlurredForeground,
  drawSceneCharacterLight,
  drawShopBgDepth,
  LIGHT_WARM_SHOP,
  microHeadDrift,
  organicBreath,
} from './_shop_common.mjs';

export const meta = {
  id: 'S06',
  frames: 102,
  satsuei: 'shop_night',
  captions: [
    { t0: 18 / 30, t1: 92 / 30, text: 'Hilna mat, Ser. Nas aankh se jud jaayegi.' },
  ],
};

const W = 1080;
const H = 1920;

function sampleValMouth(f, env) {
  try {
    const m = env.lipsync.mouthAt(env.globalT, 'VAL');
    if (m && m.talking) return m;
  } catch (_) {
    // Fall back to syllable-rate mouth flap if WAV is missing
  }
  // EP01_L01 spans f19..f86 with 250ms (~7f) pause after "Ser." around f48..f55
  if (f < 19 || f > 86 || (f >= 48 && f <= 55)) {
    return { open: 0, shape: 'closed', talking: false };
  }
  const f2 = env.kit.camera_fx.onTwos(f, 2);
  const shapes = ['A', 'M', 'E', 'O', 'A', 'E'];
  const idx = Math.floor((f2 - 19) / 4) % shapes.length;
  const shape = shapes[idx];
  const open = shape === 'A' ? 0.65 : shape === 'O' ? 0.55 : shape === 'E' ? 0.42 : 0.14;
  return { open, shape, talking: true };
}

function drawNameCard(ctx, f) {
  if (f < 12 || f > 57) return;
  ensureFontsLoaded();
  const alpha = Math.min(clamp01((f - 12) / 6), clamp01((57 - f) / 6));
  if (alpha <= 0.01) return;

  withCleanCtx(ctx, () => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.78);
    ctx.fillRect(56, 1410, 410, 68);
    ctx.fillStyle = PALETTE.HEAT_ORANGE;
    ctx.fillRect(56, 1410, 7, 68);

    drawSafeText(ctx, 'VAL · Repair Tech', 82, 1456, {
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

function drawHangingCableFg(ctx, shake, t) {
  const swayPx = Math.sin(t * 2.1) * 2.2;
  withCleanCtx(ctx, () => {
    ctx.translate(shake.x * 1.6, shake.y * 1.6);
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineCap = 'round';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(90, -20);
    ctx.quadraticCurveTo(145 + swayPx, 290, 55 + swayPx, 580);
    ctx.stroke();

    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(960, -20);
    ctx.quadraticCurveTo(900 - swayPx, 250, 990, 520);
    ctx.stroke();
  });
}

export function draw(ctx, f, env) {
  const t = env.t;
  const t01 = f / Math.max(1, meta.frames - 1);
  const shake = handheldShake(t, 5.2, 0.85, 606);
  const driftX = lerp(24, -24, ease(t01, 'easeInOutQuad')); // visible drift R->L 48 px
  const zoom = pushIn(t01, 0.14, 'easeInOutQuad');
  const cam = { x: driftX + shake.x, y: shake.y, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = env.kit.camera_fx.onTwos(f, 2);
  const t2 = f2 / env.fps;
  const br = organicBreath(env.motion, t2, { rate: 0.28, amp: f <= 18 ? 1.6 : 1.25, lagFrames: 3 });
  const sw = env.motion.sway(t2, 606, 1.35);
  const drift = microHeadDrift(t, 606, 0.9);

  // Head turn/tilt + eye darts synced to EP01_L01 ("Hilna mat, Ser. Nas aankh se jud jaayegi.")
  const headCurve = (tf) => {
    const ff = tf * env.fps;
    if (ff < 18) return -0.22;
    if (ff < 34) return lerp(-0.22, 0.34, env.motion.overshoot((ff - 18) / 16, 1.4));
    if (ff < 78) return 0.34;
    if (ff < 94) return lerp(0.34, -0.18, env.motion.overshoot((ff - 78) / 16, 1.3));
    return -0.18;
  };
  const headTurn = headCurve(t2);
  const headTilt = f2 < 18 ? 0.14 : f2 < 34 ? lerp(0.14, -0.13, ease((f2 - 18) / 16, 'easeOutCubic'))
    : f2 < 78 ? -0.13 : lerp(-0.13, 0.16, clamp01((f2 - 78) / 16));
  const gazeX = f2 >= 20 && f2 <= 80 ? 0.48 : -0.32;
  const gazeY = f2 >= 20 && f2 <= 80 ? -0.15 : 0.45;
  const hairLag = env.motion.secondaryFromMotion(t2, headCurve, 'hair');
  const coatLag = env.motion.secondaryFromMotion(t2, headCurve, 'coat');

  // Blink at f60-f63
  const blinkAmt = f >= 60 && f <= 63 ? Math.sin(((f - 60) / 3) * Math.PI) : 0;
  const mouth = sampleValMouth(f, env);
  const exprMix = f >= 50 ? clamp01((f - 50) / 22) : 0;

  withLogical1080(ctx, env, () => {
    // 1. Background shop (0.4x parallax, bigger & DOF-blurred for cinematic depth)
    const shopOpts = { state: 'tungsten_warm', cam, t, seed: 606, skipNear: true, skipFg: true };
    drawShopBgDepth(ctx, shopOpts, (c) => {
      // Planted prop: Ser's kids' crayon drawing taped beside the metal shop door in background (0.4x)
      withCleanCtx(c, () => {
        c.translate(-cam.x * 0.4, -cam.y * 0.4);
        crayonDrawing.draw(c, {
          x: 195,
          y: 660,
          scale: 0.56,
          view: 'front',
          state: 'taped_wall',
          t,
          seed: 607,
          light: LIGHT_WARM_SHOP,
        });
      });
    }, { blur: 0.54, bgZoom: 1.26, darken: 0.26 });

    // Scene-motivated contact AO & warm tungsten key / cool far-edge rim
    drawSceneCharacterLight(ctx, {
      x: 540,
      y: 920,
      keyColor: PALETTE.HEAT_AMBER,
      keySide: 'right',
      rimColor: PALETTE.ROOT_CYAN_PALE,
      keyAlpha: 0.24,
      rimAlpha: 0.22,
      aoAlpha: 0.48,
    });

    // Warm tungsten work lamp glow
    withCleanCtx(ctx, () => {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 760 - cam.x * 0.6, 380 - cam.y * 0.6, 480, PALETTE.HEAT_AMBER, 0.22);
    });

    // 3. Subject layer: Val MCU (3/4-Front, mid-chest cut, shoulders off edges, body past bottom)
    withCameraTransform(ctx, W, H, cam, () => {
      const sub = env.layer('subject');
      const sctx = sub.getContext('2d');
      sctx.save();
      if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);

      valChar.draw(sctx, {
        x: 540 + sw.x + drift.x,
        y: 4540 + br.shoulderY + sw.y + drift.y,
        scale: 8.6,
        view: '3/4',
        state: 'duster_cold',
        pose: 'hold_iron',
        expression: 'focused',
        expressionTo: 'neutral_tired',
        expressionMix: exprMix,
        browEmphasis: f >= 19 && f <= 52 ? 0.55 : 0.25,
        breath: br,
        headTurn: headTurn + drift.turn,
        headTilt: headTilt + drift.tilt,
        gazeX,
        gazeY,
        hairSwing: clamp01(Math.abs(hairLag)) * Math.sign(hairLag),
        clothSway: coatLag,
        blink: blinkAmt,
        viseme: mouth.shape,
        mouthOpen: mouth.open,
        t: t2,
        seed: 608,
        light: LIGHT_WARM_SHOP,
        physics: { t: t2, vel: { x: (headCurve(t2) - headCurve(t2 - 0.05)) * 220, y: br.shoulderY * 6 }, wind: { dir: 0, strength: 0.22 }, seed: 608 },
      });

      // Soldering iron held low near bench, lowering 14 px at f81-f101
      const handDrop = f >= 81 ? lerp(0, 14, ease(clamp01((f - 81) / 18), 'easeOutCubic')) : 0;
      solderingIron.draw(sctx, {
        x: 310 + sw.x,
        y: 1690 + handDrop + br.shoulderY,
        scale: 1.1,
        rotation: -0.55,
        view: 'profile',
        state: 'hot_tip',
        t: t2,
        seed: 609,
        light: LIGHT_WARM_SHOP,
      });

      sctx.restore();
      ctx.drawImage(sub, 0, 0, W, H);
    });

    // 1.6x Out-of-focus foreground: Ser's OTS shoulder on left + hanging cables
    drawBlurredForeground(ctx, 'ots_ser', { cam, side: 'left', blur: 0.72, rimColor: PALETTE.HEAT_AMBER });
    drawBlurredForeground(ctx, 'cable', { cam, t, blur: 0.58 });
    drawHangingCableFg(ctx, shake, t);

    drawNameCard(ctx, f);
  });
}
