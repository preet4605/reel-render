/**
 * S01 (f0..f44, 45 f / 1.5 s) — Macro ECU · Kael's Burning Port Hook
 * Bright, phone-readable macro ECU on the back of Kael's neck in pouring rain:
 * circular metal neck port glows fiercely orange-white, orange fractal veins pulsing
 * under wet skin as HUD bar jumps DELETE 89% -> 90% at f24.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as deleteBar from '../../assets/hud/delete_bar.mjs';
import * as burnFractals from '../../assets/fx/burn_fractals.mjs';
import * as plasmaSparks from '../../assets/fx/plasma_and_sparks.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import * as steamAndFrost from '../../assets/fx/steam_and_frost.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S01',
  frames: 45,
  satsuei: 'root_ignition',
  satsueiOverrides: {
    bloom: { threshold: 0.56, radius: 36, intensity: 0.9 },
  },
  captions: [],
};

const W = 1080;
const H = 1920;

export function draw(ctx, f, env) {
  const { fps, t, seed, kit } = env;
  const { onTwos } = kit.camera_fx;
  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Camera: Macro ECU, continuous push-in 1.00 -> 1.22, subtle tremor & tilt
  const pushU = clamp01(f / (meta.frames - 1));
  const zoom = lerp(1.0, 1.22, ease(pushU, 'easeInOutQuad'));
  const tremor = handheldShake(t, 2.4, 4.5, seed + 1);
  const cam = {
    x: lerp(-8, 8, pushU) + tremor.x,
    y: lerp(16, -16, pushU) + tremor.y,
    zoom,
    dutchDeg: lerp(-2.5, 1.2, pushU),
  };

  // Kael's shoulders twitch spasmodically f12-f38; HUD snaps 89% -> 90% at f20
  const twitch = f >= 12 && f <= 38 ? Math.sin((f - 12) * 1.45) * 11 : 0;
  const snapFlash = f >= 20 && f <= 30 ? Math.sin(((f - 20) / 10) * Math.PI) : 0;
  const pct = f >= 20 ? 0.9 : 0.89;

  const kaelLight = {
    key: PALETTE.HEAT_ORANGE,
    keyDir: [0.35, -0.75],
    keyIntensity: 0.92,
    rim: PALETTE.CYAN_GLOW,
    rimSide: 'left',
    rimIntensity: 0.42,
    ambient: 0.22,
  };

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    // 0.5x Background: dark wet concrete / grunt glove edge + bright hook glow on f0
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#070B12');
    bgGrad.addColorStop(0.55, '#121822');
    bgGrad.addColorStop(1, '#05070B');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Rain-lit wet alley bokeh & bright crimson/orange hook flare surging f0..f44
    withCleanCtx(ctx, () => {
      ctx.globalCompositeOperation = 'lighter';
      const surge = 0.25 * pushU + 0.12 * Math.sin(t * 14);
      drawGlow(ctx, 480, 920, 680 + pushU * 140, PALETTE.HEAT_ORANGE, 0.38 + surge + snapFlash * 0.34);
      drawGlow(ctx, 480, 920, 460 + pushU * 120, PALETTE.ALERT_RED, 0.24 + surge + snapFlash * 0.32);
      drawGlow(ctx, 480, 920, 280, PALETTE.HEAT_WHITE_HOT, 0.28 + snapFlash * 0.42);
      drawGlow(ctx, 840, 320, 240, PALETTE.NEON_CYAN, 0.16);
    });

    // Mid-layer rain behind neck
    rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
      t,
      seed: seed + 2,
      density: 0.85,
      wind: -0.14,
      opacity: 0.45,
    });

    // Subject layer (1.0x): Kael macro back-of-neck port + burn fractals + sparks
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      // Kael macro back-of-neck port & shoulder (cropped tightly at bottom/edges)
      kaelChar.draw(sctx, {
        x: 510 + twitch * 0.6,
        y: 1960 + Math.abs(twitch) * 0.5,
        scale: 5.4,
        view: 'macro_neck_burn_fractal',
        state: 'burning_orange',
        expression: 'pain_convulse',
        t: t2,
        seed: seed + 3,
        light: kaelLight,
      });

      const anchors = kaelChar.getAnchors({
        x: 510 + twitch * 0.6,
        y: 1960 + Math.abs(twitch) * 0.5,
        scale: 5.4,
        view: 'macro_neck_burn_fractal',
        state: 'burning_orange',
      });
      const px = anchors.neckPort[0];
      const py = anchors.neckPort[1];

      // Intense crimson/orange fractal veins surging & pulsing across f0..f44
      const fractalPulse = 0.55 + pushU * 0.42 + Math.sin(t * 12) * 0.08 + snapFlash * 0.25;
      burnFractals.draw(sctx, {
        x: px - 240,
        y: py - 260,
        width: 520,
        height: 520,
        scale: lerp(0.88, 1.24, pushU),
        state: 'pulsing_orange',
        progress: clamp01(fractalPulse),
        t,
        seed: seed + 4,
      });

      // White-hot & crimson port flare & crackling sparks
      withCleanCtx(sctx, () => {
        sctx.globalCompositeOperation = 'lighter';
        drawGlow(sctx, px, py, 200 + pushU * 80 + snapFlash * 95, PALETTE.ALERT_RED, 0.42 + pushU * 0.22 + snapFlash * 0.35);
        drawGlow(sctx, px, py, 160 + snapFlash * 85, PALETTE.HEAT_ORANGE, 0.58 + snapFlash * 0.34);
        drawGlow(sctx, px, py, 72 + snapFlash * 44, PALETTE.HEAT_WHITE_HOT, 0.72 + snapFlash * 0.28);
      });

      plasmaSparks.draw(sctx, {
        x: px,
        y: py,
        width: 380,
        height: 380,
        state: 'solder_sparks',
        t,
        seed: seed + 5,
      });

      // Steam sizzling off hot neck port in rain
      steamAndFrost.draw(sctx, {
        x: px - 140,
        y: py - 220,
        width: 280,
        height: 240,
        state: 'collar_steam',
        t,
        seed: seed + 6,
      });
    });
    sctx.restore();
  });

  // Composite subject layer
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(sub, 0, 0);
  ctx.restore();

  // Foreground rain streaks (1.5x) + crisp phone-readable DELETE 89% -> 90% HUD
  withLogical1080(ctx, env, () => {
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      t,
      seed: seed + 7,
      density: 1.0,
      wind: -0.16,
      opacity: 0.72,
    });

    // Crisp cyan-white/crimson HUD bar cleanly above the neck socket
    deleteBar.draw(ctx, {
      x: 60,
      y: -260,
      width: 1080,
      height: 1920,
      state: 'deleting',
      progress: pct,
      t,
      seed: seed + 8,
    });

    if (snapFlash > 0.05) {
      ctx.fillStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, snapFlash * 0.22);
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = hexToRgba(PALETTE.ALERT_RED, snapFlash * 0.16);
      ctx.fillRect(0, 0, W, H);
    }
  });
}

export default { meta, draw };
