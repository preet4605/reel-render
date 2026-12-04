/**
 * S20 (0:47.0–0:48.1, 33 f) — Macro · Burn & 41.6°C (Burst)
 * Kael's bare right shoulder and nape: Overclock Burn fractal circuitry crawls
 * upward 12 px into blackened occipital port (1s), venting grey smoke (2s).
 * HUD (top-left): NQ-217 · HEAT 41.6°C (#FF2A2A), ticks 41.2->41.6 at f22.
 * Camera: macro push-in 1.00->1.08 linear.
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
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as burnFractals from '../../assets/fx/burn_fractals.mjs';
import * as steamAndFrost from '../../assets/fx/steam_and_frost.mjs';
import * as heatHud from '../../assets/hud/heat_hud.mjs';
import {
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';

const W = 1080;
const H = 1920;

export const meta = {
  id: 'S20',
  frames: 33,
  satsuei: 'alley_rain',
  captions: [],
};

const MACRO_LIGHT = Object.freeze({
  key: PALETTE.HEAT_ORANGE,
  keyDir: [-0.35, 0.75],
  keyIntensity: 0.85,
  rim: PALETTE.SLIT_WHITE,
  rimSide: 'left',
  rimIntensity: 0.45,
  ambient: 0.16,
});

export function draw(ctx, f, env) {
  const { fps, t, seed, kit } = env;
  const { onTwos } = kit.camera_fx;
  const t01 = clamp01(f / (meta.frames - 1));

  // Camera: macro push-in 1.00->1.08 linear
  const zoom = lerp(1.0, 1.08, t01);
  const cam = { x: 0, y: 0, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Fractal burn tendrils crawl upward on 1s (f0-f18 -> 12 px branch upward)
  const crawlProgress = clamp01(0.45 + 0.55 * (f / 28));
  const tendrilLiftY = -12 * clamp01(f / 18);
  const tempVal = f >= 22 ? 41.6 : lerp(41.2, 41.5, clamp01(f / 21));

  const sub = env.layer('subject');
  const subCtx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    // Dark rainy alley backdrop
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.fillRect(0, 0, W, H);

    // Midground (1.0x): Kael macro neck burn & occipital port
    subCtx.save();
    subCtx.scale(env.scale ?? 1, env.scale ?? 1);
    withCameraTransform(subCtx, W, H, cam, () => {
      kaelChar.draw(subCtx, {
        x: W * 0.5,
        y: H * 0.85,
        scale: 3.6,
        view: 'macro_neck_burn_fractal',
        state: 'burning_orange',
        t,
        seed: seed + 1,
        light: MACRO_LIGHT,
      });

      // Crawling molten-orange fractal veins branching upward into port
      burnFractals.draw(subCtx, {
        x: W * 0.48,
        y: H * 0.62 + tendrilLiftY,
        scale: 0.95,
        state: 'pulsing_orange',
        data: { progress: crawlProgress },
        t,
        seed: seed + 2,
      });

      // Port metal glowing dull cherry-orange
      withCleanCtx(subCtx, () => {
        subCtx.globalCompositeOperation = 'lighter';
        drawGlow(subCtx, W * 0.5, H * 0.48, 120, PALETTE.ALERT_RED, f >= 22 ? 0.52 : 0.28);
      });
    });
    subCtx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Foreground (1.6x): Grey smoke curling from occipital socket (2s)
    withCameraTransform(ctx, W, H, { x: 0, y: 0, zoom: 1 + (zoom - 1) * 1.6 }, () => {
      steamAndFrost.draw(ctx, {
        x: W * 0.52,
        y: H * 0.34,
        scale: 1.25,
        state: 'solder_wisp',
        t: t2,
        seed: seed + 3,
      });
    });

    // Top-left HUD: NQ-217 · HEAT 41.6°C (#FF2A2A)
    heatHud.draw(ctx, {
      width: W,
      height: H,
      state: f >= 22 ? 'red_blink_42' : 'red_threshold',
      value: tempVal,
      t,
      seed: seed + 4,
    });

    ensureFontsLoaded();
    drawSafeText(ctx, `NQ-217 · HEAT ${tempVal.toFixed(1)}°C`, 64, 266, {
      s: 1,
      size: 24,
      bold: true,
      color: PALETTE.ALERT_RED,
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: 4,
      align: 'left',
    });
  });
}
