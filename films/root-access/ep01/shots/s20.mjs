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
  handheldShake,
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';

const W = 1080;
const H = 1920;

export const meta = {
  id: 'S20',
  frames: 42,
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
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;
  const t01 = clamp01(f / (meta.frames - 1));

  // Camera: visible 16% macro push-in 1.00->1.16 + subtle heat-spike micro-tremor
  const hh = handheldShake(t, 2.5, 10, seed);
  const zoom = lerp(1.0, 1.16, motion.easeInOut(t01));
  const cam = { x: hh.x + lerp(-12, 10, t01), y: hh.y + lerp(16, -24, t01), zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Fractal burn tendrils crawl upward on 1s (f0-f34 -> 18 px branch upward)
  const crawlProgress = clamp01(0.35 + 0.65 * (f / 34));
  const tendrilLiftY = -18 * clamp01(f / 26);
  // Hits 41.6°C at f26 so it remains readable for >= 0.5 s (f26..f41 = 16 f = 0.53 s)
  const tempVal = f >= 26 ? 41.6 : lerp(41.2, 41.5, clamp01(f / 25));
  const tickFlash = f >= 26 ? Math.exp(-Math.pow((f - 26) / 4.0, 2)) : 0;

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
        scale: 1.05,
        state: 'pulsing_orange',
        data: { progress: crawlProgress },
        t,
        seed: seed + 2,
      });

      // Port metal glowing dull cherry-orange -> sharp spike at f26
      withCleanCtx(subCtx, () => {
        subCtx.globalCompositeOperation = 'lighter';
        drawGlow(subCtx, W * 0.5, H * 0.48, 140 + tickFlash * 70, PALETTE.ALERT_RED, (f >= 26 ? 0.62 : 0.30) + tickFlash * 0.35);
      });
    });
    subCtx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Foreground (1.6x): Grey smoke curling & rising from occipital socket (2s)
    withCameraTransform(ctx, W, H, { x: cam.x * 1.6, y: cam.y * 1.6, zoom: 1 + (zoom - 1) * 1.6 }, () => {
      steamAndFrost.draw(ctx, {
        x: W * 0.52,
        y: H * 0.36 - f * 2.2,
        scale: 1.4,
        state: 'solder_wisp',
        t: t2,
        seed: seed + 3,
      });
    });

    // Top-left HUD: NQ-217 · CLOCK 188% · HEAT 41.6°C + 100% clock marker
    heatHud.draw(ctx, {
      width: W,
      height: H,
      state: f >= 26 ? 'red_blink_42' : 'red_threshold',
      value: tempVal,
      t,
      seed: seed + 4,
    });

    ensureFontsLoaded();
    withCleanCtx(ctx, () => {
      const hx = 60;
      const hy = 252;
      const hw = 640;
      const hh = 82;
      ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.84);
      ctx.fillRect(hx, hy, hw, hh);
      ctx.fillStyle = PALETTE.ALERT_RED;
      ctx.fillRect(hx, hy, 8, hh);

      drawSafeText(ctx, `NQ-217 · CLOCK 188% · HEAT ${tempVal.toFixed(1)}°C`, hx + 24, hy + 34, {
        s: 1,
        size: 25,
        bold: true,
        color: f >= 26 ? PALETTE.SYSTEM_WHITE : PALETTE.HEAT_AMBER,
        strokeColor: PALETTE.INK_BLACK,
        strokeWidth: 4,
        align: 'left',
        baseline: 'alphabetic',
      });

      // Clock bar (0..200%) with thin 100% marker line
      const bx = hx + 24;
      const by = hy + 48;
      const bw = 540;
      const bh = 14;
      const x100 = bx + bw * 0.5;
      const fillW = bw * (188 / 200);

      ctx.fillStyle = hexToRgba(PALETTE.RAIN_LIGHT, 0.42);
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = PALETTE.HEAT_ORANGE;
      ctx.fillRect(bx, by, bw * 0.5, bh);
      ctx.fillStyle = PALETTE.ALERT_RED;
      ctx.fillRect(x100, by, fillW - bw * 0.5, bh);

      // Thin 100% marker line + label
      ctx.fillStyle = PALETTE.SYSTEM_WHITE;
      ctx.fillRect(x100 - 1, by - 5, 2, bh + 10);
      drawSafeText(ctx, '100%', x100 + 6, by + 12, {
        s: 1,
        size: 16,
        bold: true,
        color: PALETTE.SYSTEM_SILVER,
        strokeColor: PALETTE.INK_BLACK,
        strokeWidth: 3,
        align: 'left',
        baseline: 'alphabetic',
      });
    });
  });
}
