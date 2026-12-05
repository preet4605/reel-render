/**
 * S13 (0:33.0–0:35.2, 66 f) — MCU (Front-On) · Kill the Light
 * Val front-on, rim-lit by the shutter slit; whispers "Andar reh. Batti bujha." (f4–f40).
 * Hand slaps brass bench lamp toggle at f42 -> room snaps from warm tungsten to cold
 * slit-light (#E6F0FA) + glowing orange eye-rings. Ser ducks into shadow (f44–f62).
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  easeInOutQuad,
  easeOutCubic,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as valsShop from '../../assets/envs/vals_shop.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as serChar from '../../assets/characters/ser.mjs';
import * as lampSwitch from '../../assets/props/lamp_switch.mjs';
import {
  ease,
  handheldShake,
  pushIn,
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';
import {
  drawBlurredForeground,
  drawSceneCharacterLight,
  drawShopBgDepth,
  drawSoftVignette,
  drawUnderShutterBeam,
  H,
  LIGHT_COLD_SHUTTER,
  LIGHT_WARM_SHOP,
  microHeadDrift,
  organicBreath,
  W,
} from './_shop_common.mjs';

export const meta = {
  id: 'S13',
  frames: 66,
  satsuei: 'shop_night',
  captions: [
    { t0: 4 / 30, t1: 40 / 30, text: 'Andar reh. Light band kar.' },
  ],
};

function sampleValMouth(f, env) {
  try {
    const m = env.lipsync.mouthAt(env.globalT, 'VAL');
    if (m && m.talking) return m;
  } catch {
    // Fallback if WAV missing or empty
  }
  if (f >= 4 && f <= 40) {
    const shapes = ['E', 'A', 'M', 'O'];
    const idx = Math.floor((f - 4) / 3) % shapes.length;
    const open = 0.28 + 0.32 * Math.abs(Math.sin((f - 4) * 0.55));
    return { open, shape: shapes[idx], talking: true };
  }
  return { open: 0, shape: 'closed', talking: false };
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;
  const { impactShake } = kit.impact;

  const lampOff = f >= 42;
  const t01 = clamp01(f / (meta.frames - 1));
  const hh = handheldShake(t, 4.5, 0.85, seed);
  const slapJolt = impactShake(f, { at: 42, ampPx: 6, decayFrames: 5, freqHz: 18, seed });
  const zoom = pushIn(t01, 0.16, 'easeInOutQuad');
  const camY = lerp(24, -22, ease(t01, 'easeInOutQuad'));
  const dutchDeg = (f >= 42 && f <= 45) ? -1.8 * (1 - (f - 42) / 4) : 0;
  const cam = {
    x: hh.x + slapJolt.x,
    y: camY + hh.y + slapJolt.y,
    zoom,
    shakeX: 0,
    shakeY: 0,
    dutchDeg,
  };

  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const valBreath = organicBreath(motion, t2, { rate: 0.28, amp: lampOff ? 1.5 : 1.0, lagFrames: 3 });
  const valSway = motion.sway(t2, seed + 2, 1.05);
  const drift = microHeadDrift(t, seed + 7, 0.85);
  const mouth = sampleValMouth(f2, env);

  // Acting: urgent turn toward Ser ("Andar reh") f0-f20 -> snap toward switch ("Batti bujha") f20-f44 -> lock on shutter f45-f65
  const headCurve = (tf) => {
    const ff = tf * fps;
    if (ff < 20) return lerp(0.14, -0.24, ease(clamp01(ff / 18), 'easeOutCubic'));
    if (ff < 44) return lerp(-0.24, 0.26, motion.overshoot(clamp01((ff - 20) / 22), 1.35));
    return lerp(0.26, 0.0, ease(clamp01((ff - 44) / 14), 'easeOutCubic'));
  };
  const headTurn = headCurve(t2);
  const headTilt = f2 < 20 ? lerp(0.08, -0.11, clamp01(f2 / 18))
    : f2 < 44 ? lerp(-0.11, 0.10, clamp01((f2 - 20) / 22))
    : lerp(0.10, -0.06, clamp01((f2 - 44) / 14));
  const gazeX = f2 < 20 ? -0.35 : f2 < 44 ? 0.50 : 0.0;
  const gazeY = f2 < 20 ? 0.05 : f2 < 44 ? 0.25 : -0.12;

  // Ser ducks out of frame toward back corner (f44-f62)
  const serDuckU = f2 >= 44 ? clamp01((f2 - 44) / 18) : 0;
  const serDuckY = easeOutCubic(serDuckU) * 260;
  const serDuckX = easeInOutQuad(serDuckU) * -85;

  // Hand slap toward brass toggle switch (rises f20-f41, slaps at f42)
  let handY = 1480;
  if (f2 >= 20 && f2 < 42) {
    handY = lerp(1480, 1295, easeOutCubic((f2 - 20) / 21));
  } else if (f2 >= 42 && f2 <= 50) {
    handY = lerp(1295, 1345, (f2 - 42) / 8);
  } else if (f2 > 50) {
    handY = lerp(1345, 1490, clamp01((f2 - 50) / 12));
  }

  const activeLight = lampOff ? LIGHT_COLD_SHUTTER : LIGHT_WARM_SHOP;
  const anchors = valsShop.getAnchors(W, H);
  const sub = env.layer('subject');
  const subCtx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    drawShopBgDepth(ctx, { state: lampOff ? 'blackout_slit' : 'tungsten_warm', cam, t, seed }, (bctx) => {
      if (lampOff) {
        withCameraTransform(bctx, W, H, cam, () => {
          drawUnderShutterBeam(bctx, t, { intensity: 1.0, progress: 1.0 });
        });
      }

      // Ser in soft background shadow behind Val
      serChar.draw(bctx, {
        x: 245 + serDuckX,
        y: anchors.serSpot.y + 15 + serDuckY,
        scale: 1.72,
        view: '3/4',
        state: 'default',
        pose: serDuckU > 0.3 ? 'kneel_water_cool' : 'stand_idle',
        expression: 'alarmed',
        facing: 1,
        t: t2,
        seed: seed + 1,
        physics: { t: t2, vel: { x: -serDuckU * 30, y: serDuckU * 50 }, wind: { dir: 0, strength: 0.08 }, seed: seed + 1 },
        light: {
          ...activeLight,
          keyIntensity: lampOff ? 0.22 : 0.45,
          ambient: lampOff ? 0.08 : 0.16,
        },
      });
    }, { blur: 0.56, bgZoom: 1.26, darken: lampOff ? 0.42 : 0.28 });

    drawSceneCharacterLight(ctx, {
      x: W * 0.52,
      y: 920,
      keyColor: lampOff ? PALETTE.SLIT_WHITE : PALETTE.HEAT_AMBER,
      keySide: lampOff ? 'left' : 'right',
      rimColor: lampOff ? PALETTE.HEAT_AMBER : PALETTE.SLIT_WHITE,
      keyAlpha: lampOff ? 0.22 : 0.24,
      rimAlpha: lampOff ? 0.28 : 0.20,
      aoAlpha: 0.52,
    });

    subCtx.save();
    subCtx.scale(env.scale ?? 1, env.scale ?? 1);
    withCameraTransform(subCtx, W, H, cam, () => {
      // Val front-on MCU (mid-chest cut, shoulders off edges, body continues past bottom)
      valChar.draw(subCtx, {
        x: W * 0.52 + valSway.x + drift.x,
        y: 4620 + valBreath.shoulderY + valSway.y + drift.y,
        scale: 8.8,
        view: 'front',
        state: 'vest',
        pose: 'stand_idle',
        expression: 'determined',
        browEmphasis: 0.75,
        breath: valBreath,
        headTurn: headTurn + drift.turn,
        headTilt: headTilt + drift.tilt,
        gazeX,
        gazeY,
        facing: 1,
        viseme: mouth.shape,
        mouthOpen: mouth.open,
        t,
        seed: seed + 2,
        physics: { t, vel: { x: (headCurve(t2) - headCurve(t2 - 0.06)) * 240, y: valBreath.shoulderY * 6 }, wind: { dir: 0, strength: 0.14 }, seed: seed + 2 },
        light: {
          ...activeLight,
          rim: PALETTE.SLIT_WHITE,
          rimSide: 'left',
          rimIntensity: lampOff ? 0.92 : 0.42,
        },
      });

      // Lamp switch prop + Val's slapping hand on right bench corner
      lampSwitch.draw(subCtx, {
        x: 840,
        y: 1320,
        scale: 0.9,
        view: 'macro',
        state: lampOff ? 'off_dark' : 'on_warm',
        t,
        seed: seed + 3,
        light: activeLight,
      });

      if (f2 >= 20) {
        withCleanCtx(subCtx, () => {
          subCtx.fillStyle = PALETTE.SKIN_VAL;
          subCtx.strokeStyle = PALETTE.INK_BLACK;
          subCtx.lineWidth = 4;
          subCtx.beginPath();
          subCtx.roundRect(795, handY, 72, 46, 14);
          subCtx.fill();
          subCtx.stroke();
        });
      }
    });
    subCtx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    drawBlurredForeground(ctx, 'bench', { cam, blur: 0.65 });

    // Subtle orange eye-ring glow pop when lights die
    if (lampOff) {
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = hexToRgba(PALETTE.HEAT_ORANGE, 0.16);
        ctx.beginPath();
        ctx.arc(530, 815, 20, 0, Math.PI * 2);
        ctx.arc(595, 815, 20, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    drawSoftVignette(ctx, lampOff ? 0.68 : 0.46);
  });
}
