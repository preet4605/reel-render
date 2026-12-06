/**
 * S21 (f2100..2219, 120 f / 4.0 s) — Macro · Back-of-Neck Port Timer 02:00:00 -> 01:59:59
 * Macro on Kael's cooled CYAN back-of-neck port. A crisp cyan countdown blinks alive
 * beside the metal socket (f12), drops one second at f42, then a 12-frame rack focus
 * (f60–f72) pulls from the ticking timer to Val's unmoving muddy boots beyond the shoulder.
 * Port stays strictly at the BACK of the neck. Deterministic (no Math.random/Date.now).
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  withCleanCtx,
  withDofBlur,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as portTimer from '../../assets/hud/port_timer.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S21',
  frames: 120,
  satsuei: 'root_ignition',
  captions: [],
};

const W = 1080;
const H = 1920;

const CYAN_LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [0.16, -0.94],
  keyIntensity: 0.66,
  rim: PALETTE.ROOT_CYAN,
  rimSide: 'both',
  rimIntensity: 0.82,
  ambient: 0.1,
});

export function draw(ctx, f, env) {
  const { t, seed, motion } = env;

  // Macro push-in 1.00 -> 1.12 with a tiny deterministic tremor.
  const u = clamp01(f / (meta.frames - 1));
  const tr = handheldShake(t, 1.3, 1.2, seed + 4);
  const cam = {
    x: tr.x,
    y: lerp(8, -10, u) + tr.y,
    zoom: lerp(1.0, 1.12, ease(u, 'easeOutCubic')),
    shakeX: 0,
    shakeY: 0,
    dutchDeg: 0,
  };

  // 12-frame rack focus (f60-f72): sharp timer & port -> Val in background.
  const rackU = f <= 60 ? 0 : clamp01((f - 60) / 12);
  const rack = ease(rackU, 'easeInOutQuad');
  const timerAlpha = clamp01((f - 10) / 4);
  const timeText = f < 42 ? '02:00:00' : '01:59:59';
  const tickFlash = f >= 40 && f <= 46 ? clamp01(1 - Math.abs(f - 43) / 4) : 0;
  const bootDof = lerp(0.55, 0.04, rack);

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    // Dark blurred alley wall behind the shoulder, subtle blue-grey depth.
    const bgOpts = {
      width: W, height: H, view: 'perspective', state: 'blackout_dead', pose: 'cam_center',
      cam: { ...cam, zoom: 1 + (cam.zoom - 1) * 0.3 }, t, seed,
      alley: { angle: 'wall_cu', signs: 'dark_breaker', neonPalette: 'dead', clutter: 'clean', streetDepth: 'shallow' },
    };
    withDofBlur(ctx, W, H, 0.72, (bctx) => {
      withCleanCtx(bctx, () => {
        bctx.translate(W * 0.5, H * 0.5);
        bctx.scale(1.36, 1.36);
        bctx.translate(-W * 0.5, -H * 0.5);
        rainAlley.drawLayer(bctx, 'sky', bgOpts);
        rainAlley.drawLayer(bctx, 'far', bgOpts);
      });
    });

    // Val standing at canonical scale beyond Kael's right shoulder (no bottom thumbnail bar).
    withDofBlur(ctx, W, H, bootDof, (bctx) => {
      withCameraTransform(bctx, W, H, { ...cam, zoom: 1 + (cam.zoom - 1) * 0.5 }, () => {
        valChar.draw(bctx, {
          x: 840,
          y: 1620,
          scale: 2.5,
          view: '3/4',
          state: 'duster_cold',
          pose: 'stand_idle',
          expression: 'neutral_tired',
          t: t * 0.7,
          seed: seed + 5,
          light: CYAN_LIGHT,
          data: { coat: 'on', sinks: 'cold' },
        });
      });
    });

    rainSystem.drawRainLayer(ctx, 'back', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer', pose: 'normal', t, seed: seed + 8, cam,
    });

    // Foreground macro: Kael's cooled cyan back-of-neck port filling lower-left to bottom edge.
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      withDofBlur(sctx, W, H, rack * 0.42, (mc) => {
        kaelChar.draw(mc, {
          x: 470,
          y: 1640,
          scale: 3.75,
          view: 'macro_neck_burn_fractal',
          state: 'cooled_cyan',
          pose: 'stand_idle',
          expression: 'shaken_awed',
          blink: motion.blink(t, seed + 19),
          t,
          seed: seed + 1,
          light: CYAN_LIGHT,
        });
      });
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Sharp, large cyan HUD readout anchored beside the socket: HH:MM:SS, single tick at f42.
    if (timerAlpha > 0.01) {
      withCameraTransform(ctx, W, H, cam, () => {
        withCleanCtx(ctx, () => {
          ctx.globalAlpha = timerAlpha;
          ctx.translate(180, 360);
          ctx.scale(1.55, 1.55);
          portTimer.draw(ctx, {
            x: 0,
            y: 0,
            width: W,
            height: H,
            state: 'cyan_tick',
            t,
            seed: seed + 2,
            data: { timer: timeText, key: 100 },
          });
          if (tickFlash > 0.01) {
            ctx.globalCompositeOperation = 'lighter';
            drawGlow(ctx, 280, 388, 150, PALETTE.ROOT_CYAN_PALE, 0.46 * tickFlash);
          }
        });
      });
    }

    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer', pose: 'normal', t, seed: seed + 9, cam,
    });
  });
}
