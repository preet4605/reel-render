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
import {
  drawBlurredForeground,
  drawSceneCharacterLight,
  drawShopBgDepth,
  LIGHT_COLD_SHUTTER,
  microHeadDrift,
  organicBreath,
} from './_shop_common.mjs';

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
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;

  // Contract: FOLLOW 35mm handheld 5.0 px @ 1.2 Hz + visible 12% push-in
  const t01 = clamp01(f / (meta.frames - 1));
  const hh = handheldShake(t, 5.0, 1.2, seed);
  const tugJolt = kit.impact.impactShake(f, { at: 20, ampPx: 5, decayFrames: 6, freqHz: 14, seed: seed + 9 });
  const cam = {
    x: hh.x + tugJolt.x,
    y: hh.y + tugJolt.y,
    zoom: lerp(1.0, 1.12, motion.easeInOut(t01)),
    shakeX: 0,
    shakeY: 0,
    dutchDeg: 0,
  };

  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Anticipation f0-f16: Ser steps up behind Val (overshoot settle), fingers clamp sleeve at f8
  const stepU = f2 <= 16 ? motion.overshoot(clamp01(f2 / 14), 1.4) : 1;
  const serStepX = lerp(95, 0, stepU);
  // Action f17-f68: Ser grips and pulls Val's shoulder back at f20; Val resists with a shoulder turn
  const pullU = f2 >= 17 ? clamp01((f2 - 17) / 14) : 0;
  const pullRecoil = f2 >= 17 && f2 <= 55 ? Math.sin(((f2 - 17) / 38) * Math.PI) : 0;
  const serPullX = pullRecoil * 36;
  const serLeanRad = lerp(0.06, -0.07, ease(pullU, 'easeOutCubic')) * (1 - 0.3 * clamp01((f2 - 60) / 30));
  const valPullBack = lerp(0, 14, ease(pullU, 'easeOutCubic')) * (1 - 0.5 * clamp01((f2 - 65) / 25));
  const valHeadTurn = pullRecoil * 0.38;
  const valResistTiltRad = pullRecoil * 0.065;

  const serBr = organicBreath(motion, t2, { rate: 0.48, amp: 1.7, lagFrames: 3 });
  const valBr = organicBreath(motion, t2, { rate: 0.26, amp: 1.1, lagFrames: 3 });
  const serSw = motion.sway(t2, seed + 1, 0.9);
  const serDrift = microHeadDrift(t, seed + 10, 0.8);
  const mouth = sampleSerMouth(f, env);

  // Emotion shifts from fear (brows up) to pleading desperation (grief with wet eyes) on the line
  const serExpr = f >= 32 ? 'grief' : 'fear';
  const serBlink = f >= 66 && f <= 69 ? Math.sin(((f - 66) / 3) * Math.PI) : 0;
  const serHeadTilt = f >= 69 ? lerp(0, -0.09, clamp01((f - 69) / 12)) : lerp(-0.04, 0.03, pullU);

  const serSub = env.layer('ser_subject');
  const serCtx = serSub.getContext('2d');
  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    // 1. Dark shop interior (0.4x parallax, bigger & DOF-blurred)
    drawShopBgDepth(ctx, { state: 'shutter_slit_cold', cam, t, seed }, null, { blur: 0.58, bgZoom: 1.28, darken: 0.34 });

    drawSceneCharacterLight(ctx, {
      x: 520,
      y: 960,
      keyColor: PALETTE.SLIT_WHITE,
      keySide: 'left',
      rimColor: PALETTE.ROOT_CYAN_PALE,
      keyAlpha: 0.26,
      rimAlpha: 0.22,
      aoAlpha: 0.52,
    });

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

    // 3a. Ser layer (OTS MCU: Ser's 3/4-front face & upper torso sharp/in-focus on right, facing left toward Val)
    serCtx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) serCtx.scale(env.scale, env.scale);
    withCameraTransform(serCtx, W, H, cam, () => {
      withCleanCtx(serCtx, () => {
        const sx = 755 + serStepX * 0.55 + serPullX * 0.55 + serSw.x + serDrift.x;
        serCtx.translate(sx, 1180);
        serCtx.rotate(serLeanRad);
        serCtx.translate(0, -1180);
        serCtx.scale(-1, 1);
        serChar.draw(serCtx, {
          x: 0,
          y: 3860 + serBr.shoulderY + serSw.y + serDrift.y,
          scale: 8.4,
          view: '3/4',
          state: 'default',
          pose: 'stand_idle',
          expression: serExpr,
          blink: serBlink,
          headTurn: serDrift.turn,
          headTilt: serHeadTilt + serDrift.tilt,
          gazeX: -0.35,
          viseme: mouth.shape,
          mouthOpen: mouth.open,
          t: t2,
          seed: seed + 2,
          light: LIGHT_COLD_SHUTTER,
          physics: {
            t: t2,
            vel: { x: f2 < 14 ? 3.5 : serPullX * 0.08, y: 0 },
            wind: { dir: 1, strength: 0.32 },
            seed: seed + 2,
          },
        });
      });
    });
    serCtx.restore();
    // Flush serSub before valChar.draw so @napi-rs/canvas rasterizes Ser's pooled silhouettePass
    // before Val overwrites the shared offscreen canvas in core.mjs's silhouettePool.
    if (typeof serSub.data === 'function') serSub.data();

    // 3b. Val subject layer (Left foreground OTS back of head & shoulder in soft focus, ~25-30% frame width)
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      withCleanCtx(sctx, () => {
        const vx = 100 + valPullBack * 0.6;
        sctx.translate(vx, 1280);
        sctx.rotate(valResistTiltRad);
        sctx.translate(0, -1280);
        valChar.draw(sctx, {
          x: 0,
          y: 2820 + valBr.shoulderY,
          scale: 5.0,
          view: 'back',
          state: 'duster_cold',
          pose: 'stand_idle',
          expression: 'determined',
          headTurn: valHeadTurn * 0.35,
          headTilt: -valResistTiltRad * 0.5,
          dof: 0.42,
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

      // Ser's two hands & olive sleeves gripping Val's dark duster sleeve BELOW her face (chest height)
      const gripX = 275 + valPullBack * 0.5 + serPullX * 0.4;
      const gripY = 1285 + valBr.shoulderY + serSw.y * 0.4;
      const drawGripHand = (hx, hy, rot, armLen) => {
        withCleanCtx(sctx, () => {
          sctx.translate(hx, hy);
          sctx.rotate(rot);
          // Olive jacket sleeve reaching from Ser's shoulder on the right (no floating cap in front of chest)
          sctx.fillStyle = PALETTE.SER_JACKET;
          sctx.strokeStyle = PALETTE.INK_BLACK;
          sctx.lineWidth = 4.5;
          sctx.beginPath();
          sctx.roundRect(54, -28, armLen, 60, 14);
          sctx.fill();
          sctx.stroke();

          // Palm + tight knuckles clamped onto Val's duster sleeve
          sctx.fillStyle = PALETTE.SKIN_SER;
          sctx.beginPath();
          sctx.ellipse(26, 4, 38, 34, 0, 0, Math.PI * 2);
          sctx.fill();
          sctx.stroke();
          for (let k = 0; k < 4; k++) {
            sctx.beginPath();
            sctx.roundRect(-22, -24 + k * 16, 42, 14, 6);
            sctx.fill();
            sctx.stroke();
            // Knuckle crease
            sctx.beginPath();
            sctx.moveTo(-4, -20 + k * 16);
            sctx.lineTo(-4, -14 + k * 16);
            sctx.stroke();
          }
        });
      };

      // Upper (left-side) and lower (right-side) gripping hands at chest height
      drawGripHand(gripX, gripY - 34, lerp(0.24, 0.12, pullU), 330);
      drawGripHand(gripX - 12, gripY + 46, lerp(0.18, 0.08, pullU), 490);

      // Cloth pinch lines on Val's sleeve under her grip
      withCleanCtx(sctx, () => {
        sctx.translate(gripX, gripY);
        sctx.strokeStyle = hexToRgba(PALETTE.SLIT_WHITE, 0.35 + pullU * 0.25);
        sctx.lineWidth = 3;
        for (let k = 0; k < 3; k++) {
          sctx.beginPath();
          sctx.moveTo(-46, -24 + k * 24);
          sctx.quadraticCurveTo(-18, -12 + k * 24, 6, -22 + k * 24);
          sctx.stroke();
        }
      });
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(serSub, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Doorframe & cold slit light cutting across their faces + blurred fg doorframe
    withCameraTransform(ctx, W, H, cam, () => {
      drawDoorwayFrameAndSlit(ctx, f);
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, 175, 760, 210, PALETTE.SLIT_WHITE, 0.22);
      });
    });
    drawBlurredForeground(ctx, 'doorframe', { cam, blur: 0.55 });
  });
}
