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
  handheldShake,
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';
import {
  drawShopScene,
  drawSoftVignette,
  drawUnderShutterBeam,
  H,
  LIGHT_COLD_SHUTTER,
  LIGHT_WARM_SHOP,
  W,
} from './_shop_common.mjs';

export const meta = {
  id: 'S13',
  frames: 66,
  satsuei: 'shop_night',
  captions: [
    { t0: 4 / 30, t1: 40 / 30, text: 'Andar reh. Batti bujha.' },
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
  const hh = handheldShake(t, 2.0, 0.8, seed);
  const slapJolt = impactShake(f, { at: 42, ampPx: 4.5, decayFrames: 4, freqHz: 18, seed });
  const cam = {
    x: hh.x + slapJolt.x,
    y: hh.y + slapJolt.y,
    zoom: 1.0,
    shakeX: 0,
    shakeY: 0,
    dutchDeg: 0,
  };

  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const valBreath = motion.breath(t2, { rate: 0.25, amp: lampOff ? 1.2 : 0.7 });
  const mouth = sampleValMouth(f2, env);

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
    drawShopScene(ctx, { state: lampOff ? 'blackout_slit' : 'tungsten_warm', cam, t, seed }, () => {
      if (lampOff) {
        withCameraTransform(ctx, W, H, cam, () => {
          drawUnderShutterBeam(ctx, t, { intensity: 1.0, progress: 1.0 });
        });
      }

      subCtx.save();
      subCtx.scale(env.scale ?? 1, env.scale ?? 1);
      withCameraTransform(subCtx, W, H, cam, () => {
        // Ser in background shadow behind Val
        serChar.draw(subCtx, {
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

        // Val front-on MCU (anchored to bottom of frame)
        valChar.draw(subCtx, {
          x: W * 0.52,
          y: H * 0.94 + valBreath.shoulderY,
          scale: 1.98,
          view: 'cu',
          state: 'vest',
          pose: 'stand_idle',
          expression: 'determined',
          facing: 1,
          viseme: mouth.shape,
          mouthOpen: mouth.open,
          t,
          seed: seed + 2,
          physics: { t, vel: { x: 0, y: 0 }, wind: { dir: 0, strength: 0.06 }, seed: seed + 2 },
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
    });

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
