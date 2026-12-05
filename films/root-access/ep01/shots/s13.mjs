/**
 * S13 (f1203..f1286, 84 f / 2.8 s) — MCU (Front-On) · Kill the Light
 * Val front-on, rim-lit by the shutter slit; whispers "Andar reh. Light band kar." (L06, f6–f66).
 * Hand slaps brass bench lamp toggle at f72 (after L06 ends) -> room snaps from warm tungsten
 * to cold slit-light (#E6F0FA) + glowing orange eye-rings. Ser ducks into shadow (f66–f83).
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
  frames: 84,
  satsuei: 'shop_night',
  captions: [
    { t0: 6 / 30, t1: 66 / 30, text: 'Andar reh. Light band kar.' },
  ],
};

function sampleValMouth(f, env) {
  try {
    const m = env.lipsync.mouthAt(env.globalT, 'VAL');
    if (m && m.talking) return m;
  } catch {
    // Fallback if WAV missing or empty
  }
  if (f >= 6 && f <= 66) {
    const shapes = ['E', 'A', 'M', 'O'];
    const idx = Math.floor((f - 6) / 3) % shapes.length;
    const open = 0.28 + 0.32 * Math.abs(Math.sin((f - 6) * 0.55));
    return { open, shape: shapes[idx], talking: true };
  }
  return { open: 0, shape: 'closed', talking: false };
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;
  const { impactShake } = kit.impact;

  const lampOff = f >= 72;
  const t01 = clamp01(f / (meta.frames - 1));
  const hh = handheldShake(t, 4.5, 0.85, seed);
  const slapJolt = impactShake(f, { at: 72, ampPx: 6, decayFrames: 5, freqHz: 18, seed });
  const zoom = pushIn(t01, 0.16, 'easeInOutQuad');
  const camY = lerp(24, -22, ease(t01, 'easeInOutQuad'));
  const dutchDeg = (f >= 72 && f <= 75) ? -1.8 * (1 - (f - 72) / 4) : 0;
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

  // Acting: urgent turn toward Ser ("Andar reh") f0-f28 -> snap toward switch ("Light band kar") f28-f71 -> lock on shutter f72-f83
  const headCurve = (tf) => {
    const ff = tf * fps;
    if (ff < 28) return lerp(0.14, -0.24, ease(clamp01(ff / 24), 'easeOutCubic'));
    if (ff < 72) return lerp(-0.24, 0.26, motion.overshoot(clamp01((ff - 28) / 36), 1.35));
    return lerp(0.26, 0.0, ease(clamp01((ff - 72) / 10), 'easeOutCubic'));
  };
  const headTurn = headCurve(t2);
  const headTilt = f2 < 28 ? lerp(0.08, -0.11, clamp01(f2 / 24))
    : f2 < 72 ? lerp(-0.11, 0.10, clamp01((f2 - 28) / 36))
    : lerp(0.10, -0.06, clamp01((f2 - 72) / 10));
  const gazeX = f2 < 28 ? -0.35 : f2 < 72 ? 0.50 : 0.0;
  const gazeY = f2 < 28 ? 0.05 : f2 < 72 ? 0.25 : -0.12;

  // Ser ducks out of frame toward back corner (f66-f83)
  const serDuckU = f2 >= 66 ? clamp01((f2 - 66) / 16) : 0;
  const serDuckY = easeOutCubic(serDuckU) * 260;
  const serDuckX = easeInOutQuad(serDuckU) * -85;

  // Hand slap toward brass toggle switch (rises f48-f71, slaps at f72)
  let handY = 1480;
  if (f2 >= 48 && f2 < 72) {
    handY = lerp(1480, 1295, easeOutCubic((f2 - 48) / 23));
  } else if (f2 >= 72 && f2 <= 78) {
    handY = lerp(1295, 1345, (f2 - 72) / 6);
  } else if (f2 > 78) {
    handY = lerp(1345, 1490, clamp01((f2 - 78) / 5));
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

      if (f2 >= 48) {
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
