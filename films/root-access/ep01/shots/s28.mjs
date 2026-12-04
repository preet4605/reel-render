/**
 * S28 (f2001..f2096, 96 f / 3.2 s) — MCU (3/4-Front) · Ser Grabs Val's Sleeve
 * Inside the dark doorway: Val half in ink shadow gripping the rusted steel frame;
 * behind him Ser (3/4-front) grabs his outer-layer sleeve with both hands, terrified.
 * Cold blue-white slit light cuts across their faces.
 *
 * Contract: FOLLOW 35mm handheld 2.5 px @ 1.1 Hz; cadence 2s (Ser/Val), 1s (rain bleed).
 * Voice: EP01_L12 SER ("वाल, मत! वार्डन का ऑडिट है… पूरा ब्लॉक मिट जाएगा!") f14..f90.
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
import * as serChar from '../../assets/characters/ser.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import { drawShopScene, LIGHT_COLD_SHUTTER } from './_shop_common.mjs';

export const meta = {
  id: 'S28',
  frames: 96,
  satsuei: 'shop_night',
  captions: [
    { t0: 14 / 30, t1: 90 / 30, text: 'Val, mat! Warden ka audit hai…\npoora block mit jaayega!' },
  ],
};

const W = 1080;
const H = 1920;

function sampleSerMouth(f, env) {
  try {
    const m = env.lipsync.mouthAt(env.globalT, 'SER');
    if (m && m.talking) return m;
  } catch {
    // Fallback to syllable-rate mouth flap over EP01_L12 window
  }
  // f14..f90 with 250ms (~7f) pause around f49..f55 after "hai..."
  if (f < 14 || f > 90 || (f >= 49 && f <= 55)) {
    return { open: 0, shape: 'closed', talking: false };
  }
  const f2 = env.kit.camera_fx.onTwos(f, 2);
  const shapes = ['A', 'E', 'O', 'A', 'M', 'E'];
  const shape = shapes[Math.floor((f2 - 14) / 4) % shapes.length];
  const open = shape === 'A' ? 0.64 : shape === 'O' ? 0.54 : shape === 'E' ? 0.42 : 0.14;
  return { open, shape, talking: true };
}

function drawDoorwayFrameAndSlit(ctx, f) {
  // Rusted steel doorway frame on the left + cold blue-white slit light
  withCleanCtx(ctx, () => {
    const frameGrad = ctx.createLinearGradient(0, 0, 210, 0);
    frameGrad.addColorStop(0, PALETTE.INK_BLACK);
    frameGrad.addColorStop(0.7, PALETTE.SHOP_RUST);
    frameGrad.addColorStop(1, PALETTE.SHOP_STEEL);
    ctx.fillStyle = frameGrad;
    ctx.fillRect(-40, -40, 210, H + 80);

    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(170, -40);
    ctx.lineTo(170, H + 40);
    ctx.stroke();

    // Cold blue-white slit beam cutting across their faces
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(170, 560, 960, 1080);
    g.addColorStop(0, hexToRgba(PALETTE.SLIT_WHITE, 0.34));
    g.addColorStop(0.45, hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.14));
    g.addColorStop(1, hexToRgba(PALETTE.SLIT_WHITE, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(170, 320);
    ctx.lineTo(1060, 740);
    ctx.lineTo(1060, 1280);
    ctx.lineTo(170, 1060);
    ctx.closePath();
    ctx.fill();

    // Val's fingers tightening on the doorframe at f80
    const gripClench = f >= 80 ? clamp01((f - 80) / 6) : 0;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = PALETTE.SKIN_VAL;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 3.5;
    for (let k = 0; k < 4; k++) {
      const fy = 1090 + k * 24 - gripClench * 2;
      ctx.beginPath();
      ctx.roundRect(142 - gripClench * 3, fy, 38, 18, 7);
      ctx.fill();
      ctx.stroke();
    }
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;

  // Contract: FOLLOW 35mm handheld 2.5 px @ 1.1 Hz
  const hh = handheldShake(t, 2.5, 1.1, seed);
  const cam = { x: hh.x, y: hh.y, zoom: 1.02, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Anticipation f0-f16: Ser steps up behind Val, fingers clamp sleeve at f8
  const stepU = ease(clamp01(f2 / 14), 'easeOutCubic');
  const serStepX = lerp(42, 0, stepU);
  // Action f17-f68: Ser pulls Val's shoulder back 4 px at f20
  const pullU = f2 >= 17 ? clamp01((f2 - 17) / 10) : 0;
  const valPullBack = lerp(0, 4, ease(pullU, 'easeOutCubic'));

  const serBr = motion.breath(t2, { rate: 0.45, amp: 1.5 });
  const valBr = motion.breath(t2, { rate: 0.25, amp: 0.9 });
  const serSw = motion.sway(t2, seed + 1, 0.7);
  const mouth = sampleSerMouth(f, env);

  // Emotion shifts from panic (fear/alarmed) to pleading desperation (grief) on "mit jaayega!" (f69+)
  const serExpr = f >= 69 ? 'grief' : f >= 17 ? 'alarmed' : 'fear';
  const serBlink = f >= 66 && f <= 69 ? Math.sin(((f - 66) / 3) * Math.PI) : 0;

  const serSub = env.layer('ser_subject');
  const serCtx = serSub.getContext('2d');
  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    // 1. Dark shop interior (0.4x / 1.0x)
    drawShopScene(ctx, { state: 'shutter_slit_cold', cam, t, seed, skipNear: true, skipFg: true });

    // Rain bleed in doorway slit on 1s
    withCleanCtx(ctx, () => {
      ctx.beginPath();
      ctx.rect(0, 260, 175, 1080);
      ctx.clip();
      rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 260, w: 180, h: 1080 }, {
        state: 'falling_3layer',
        pose: 'light',
        t,
        seed: seed + 5,
        cam,
      });
    });

    // 3a. Ser layer (behind Val, facing left toward his sleeve)
    serCtx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) serCtx.scale(env.scale, env.scale);
    withCameraTransform(serCtx, W, H, cam, () => {
      withCleanCtx(serCtx, () => {
        const sx = 635 + serStepX + serSw.x;
        serCtx.translate(sx, 0);
        serCtx.scale(-1, 1);
        serChar.draw(serCtx, {
          x: 0,
          y: 1620 + serBr.shoulderY + serSw.y,
          scale: 1.62,
          view: '3/4',
          state: 'default',
          pose: f2 >= 8 ? 'grab_arm' : 'stand_idle',
          expression: serExpr,
          blink: serBlink,
          viseme: mouth.shape,
          mouthOpen: mouth.open,
          t: t2,
          seed: seed + 2,
          light: LIGHT_COLD_SHUTTER,
          physics: {
            t: t2,
            vel: { x: f2 < 14 ? 3.0 : 0, y: 0 },
            wind: { dir: 1, strength: 0.28 },
            seed: seed + 2,
          },
        });
      });
    });
    serCtx.restore();
    // Flush serSub before valChar.draw so @napi-rs/canvas rasterizes Ser's pooled silhouettePass
    // before Val overwrites the shared offscreen canvas in core.mjs's silhouettePool.
    if (typeof serSub.data === 'function') serSub.data();

    // 3b. Val subject layer (half in ink shadow at doorway, facing left)
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      withCleanCtx(sctx, () => {
        const vx = 395 + valPullBack;
        sctx.translate(vx, 0);
        sctx.scale(-1, 1);
        valChar.draw(sctx, {
          x: 0,
          y: 1680 + valBr.shoulderY,
          scale: 1.72,
          view: 'profile',
          state: 'duster_cold',
          pose: 'stand_idle',
          expression: 'determined',
          t: t2,
          seed: seed + 3,
          light: {
            ...LIGHT_COLD_SHUTTER,
            keyIntensity: 0.55,
            ambient: 0.1,
          },
          physics: {
            t: t2,
            vel: { x: valPullBack > 0.5 ? -1.2 : 0, y: 0 },
            wind: { dir: -1, strength: 0.22 },
            seed: seed + 3,
          },
        });
      });
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(serSub, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Doorframe & cold slit light cutting across their faces
    withCameraTransform(ctx, W, H, cam, () => {
      drawDoorwayFrameAndSlit(ctx, f);
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, 175, 760, 210, PALETTE.SLIT_WHITE, 0.22);
      });
    });
  });
}
