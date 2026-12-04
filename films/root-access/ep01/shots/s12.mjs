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
  pushIn,
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';
import {
  drawLampFlickerOverlay,
  drawShopScene,
  drawSoftVignette,
  drawTremorDust,
  H,
  LIGHT_WARM_SHOP,
  W,
} from './_shop_common.mjs';

export const meta = {
  id: 'S12',
  frames: 75,
  satsuei: 'shop_night',
  captions: [
    { t0: 16 / 30, t1: 70 / 30, text: 'Ye thaane ki gaadi nahi…' },
  ],
};

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;
  const { impactShake } = kit.impact;
  const { dustFall } = kit.physics;
  const t01 = clamp01(f / (meta.frames - 1));

  // Camera: slow push-in 1.00->1.05 + 2-frame tilt jolt (2 deg dutch) at f32-f34 + decay shake f32-f42
  const zoom = pushIn(t01, 0.05, 'easeInOutQuad');
  const dutchDeg = (f >= 32 && f <= 34) ? 2.0 : (f === 35 ? 0.8 : 0);
  const shk = impactShake(f, { at: 32, ampPx: 3, decayFrames: 10, freqHz: 14, seed });
  const cam = { x: shk.x, y: shk.y, zoom, shakeX: 0, shakeY: 0, dutchDeg };

  // Head turn on 2s: f0-f14 frozen -> f15-f42 turns 35 deg toward shutter -> f43-f74 settled
  const f2 = onTwos(f);
  const t2 = f2 / fps;
  let headTurn = -0.05;
  if (f2 >= 15 && f2 <= 42) {
    const u = easeInOutQuad((f2 - 15) / 27);
    headTurn = lerp(-0.05, 0.45, u);
  } else if (f2 > 42) {
    headTurn = 0.45;
  }

  // Val freezes mid-breath on f14 (EP01_SFX_B04 sharp inhale)
  const breathAmp = f < 14 ? 0.7 : 0.18;
  const valBreath = motion.breath(t2, { rate: 0.2, amp: breathAmp });

  // Orange eye-rings narrow 15% from f43 onward (1s)
  const ringNarrowU = f >= 43 ? clamp01((f - 43) / 14) : 0;

  const sub = env.layer('subject');
  const subCtx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    drawShopScene(ctx, { state: 'tungsten_warm', cam, t, seed }, () => {
      subCtx.save();
      subCtx.scale(env.scale ?? 1, env.scale ?? 1);
      withCameraTransform(subCtx, W, H, { x: cam.x, y: cam.y, zoom, dutchDeg }, () => {
        valChar.draw(subCtx, {
          x: W * 0.52,
          y: H * 0.68 + valBreath.headY,
          scale: 1.55,
          view: 'cu',
          state: 'vest',
          pose: 'stand_idle',
          expression: f >= 32 ? 'determined' : 'focused',
          facing: -1,
          headTurn,
          blink: 0,
          t,
          seed: seed + 1,
          physics: {
            t,
            vel: { x: (f2 >= 15 && f2 <= 42) ? 18 : 0, y: 0 },
            wind: { dir: 0, strength: 0.08 },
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
    });

    // Blurred foreground tool silhouette (1.6x)
    withCameraTransform(ctx, W, H, { x: cam.x * 1.6, y: cam.y * 1.6, zoom: 1 + (zoom - 1) * 1.6 }, () => {
      withCleanCtx(ctx, () => {
        ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.86);
        ctx.beginPath();
        ctx.roundRect(780, 1520, 340, 420, 16);
        ctx.fill();
      });
    });

    // Dust drifting past lamp beam + tremor dust from f32
    drawTremorDust(ctx, t, { count: 24, tremor: f >= 32 ? 0.65 : 0.2, color: PALETTE.HEAT_WHITE_HOT, seed: seed + 2 });
    if (f >= 32) {
      dustFall(ctx, W, H, { frame: f, at: 32, intensity: 0.75, seed: seed + 3, sourceY: 0 });
    }

    drawLampFlickerOverlay(ctx, t, f >= 32 ? 0.25 : 0.1, seed + 4);
    drawSoftVignette(ctx, 0.56);
  });
}
