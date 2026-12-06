/**
 * S17 (f1680..f1784, 105 f / 3.5 s) — HUD Splice & Macro · DELETE Shatters
 * Rapid cyan terminal overlay splices across frame: `sudo kill -9` types out letter by letter
 * (f0-f36), then a jagged cyan fracture SHATTERS the crimson DELETE 94% bar into flying
 * pixel/spark shards (f38-f51, impactBurst + hitStop). Cut/blend at f52 onto Kael's
 * back-of-neck port: lethal crimson/orange flashes once and cools into calm cyan scars.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as deleteBar from '../../assets/hud/delete_bar.mjs';
import * as burnFractals from '../../assets/fx/burn_fractals.mjs';
import * as steamAndFrost from '../../assets/fx/steam_and_frost.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S17',
  frames: 105,
  satsuei: 'root_ignition',
  captions: [],
};

const W = 1080;
const H = 1920;

function drawShatterShards(ctx, f, seed) {
  if (f < 38 || f > 64) return;
  const u = clamp01((f - 38) / 26);
  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 48; i++) {
      const angle = ((i * 137.5 + seed) % 360) * (Math.PI / 180);
      const speed = 260 + (i % 6) * 125;
      const sx = 540 + ((i % 11) - 5) * 86 + Math.cos(angle) * speed * u;
      const sy = 1040 + ((i % 3) - 1) * 28 + Math.sin(angle) * speed * u * 0.75 + u * u * 160;
      const sz = (16 + (i % 4) * 9) * (1 - u * 0.4);
      const color = i % 3 === 2 ? PALETTE.ROOT_CYAN_PALE : PALETTE.ALERT_RED;
      ctx.fillStyle = hexToRgba(color, 1 - u * 0.8);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(angle + u * 6);
      ctx.fillRect(-sz * 0.7, -sz * 0.34, sz * 1.4, sz * 0.68);
      ctx.restore();
    }
  });
}

function drawScaledDeleteBar(ctx, centerY, barScale, opts) {
  // delete_bar.mjs draws its 840x170 plate at x=60..900 (cx=480), y=560..730 (cy=645)
  ctx.save();
  ctx.translate(540, centerY);
  ctx.scale(barScale, barScale);
  ctx.translate(-480, -645);
  deleteBar.draw(ctx, {
    x: 0,
    y: 0,
    scale: 1,
    width: W,
    height: H,
    ...opts,
  });
  ctx.restore();
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit } = env;
  const { onTwos } = kit.camera_fx;
  const { impactBurst, impactShake, hitStop, speedLines } = kit.impact;

  // Hit-stop freeze on f38-f40 when DELETE bar shatters
  const fe = hitStop(f, { at: 38, hold: 3 });
  const te = fe / fps;

  const isHudBeat = f < 52;
  const hudT01 = clamp01(fe / 51);
  const macroT01 = clamp01((f - 52) / Math.max(1, meta.frames - 1 - 52));
  // HUD beat pushes 1.00 -> 1.08; neck-port macro pushes 1.00 -> 1.15 (15% push)
  const zoom = isHudBeat
    ? lerp(1.0, 1.08, ease(hudT01, 'easeOutQuad'))
    : lerp(1.0, 1.15, ease(macroT01, 'easeOutQuad'));
  const tremor = handheldShake(t, 3.2, 2.1, seed + 7);
  const shatter = impactShake(f, { at: 38, ampPx: 24, decayFrames: 16, freqHz: 20, seed });
  const cam = {
    x: tremor.x + shatter.x,
    y: lerp(14, -12, isHudBeat ? hudT01 : macroT01) + tremor.y + shatter.y,
    zoom,
    shakeX: 0,
    shakeY: 0,
    dutchDeg: (shatter.rot * 180) / Math.PI,
  };

  const f2 = onTwos(fe);
  const t2 = f2 / fps;

  const coolU = clamp01((f - 52) / 36);
  // Kael's arched back drops limp onto wet concrete f60-f95
  const limpDropY = f >= 60 ? ease(clamp01((f - 60) / 35), 'easeOutCubic') * 48 : 0;

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    if (isHudBeat) {
      // Dark terminal splice background with camera motion
      ctx.fillStyle = PALETTE.ECLIPSE_BLACK;
      ctx.fillRect(0, 0, W, H);

      withCameraTransform(ctx, W, H, cam, () => {
        withCleanCtx(ctx, () => {
          ctx.globalCompositeOperation = 'lighter';
          drawGlow(ctx, 540, 960, 560, PALETTE.ROOT_CYAN_DIM, fe >= 38 ? 0.48 : 0.24);
          if (fe < 38) {
            drawGlow(ctx, 540, 1140, 380, PALETTE.ALERT_RED, 0.20 + 0.08 * Math.sin(t * 14));
          }
        });

        // f0-f37: `sudo kill -9` types out char-by-char (all 12 chars by f24, >=60px tall) above pulsing red DELETE 94% bar
        if (fe < 38) {
          drawScaledDeleteBar(ctx, 740, 1.18, {
            state: 'sudo_typing',
            t: fe * (2.05 / 24),
            seed: seed + 1,
          });
          drawScaledDeleteBar(ctx, 1040, 1.18, {
            state: 'deleting',
            progress: 0.94,
            t: te,
            seed: seed + 2,
          });
        } else {
          // f38-f51: crimson DELETE bar shatters into fragments + radial speedLines
          const shatterU = clamp01((fe - 38) / 14);
          speedLines(ctx, W, H, {
            mode: 'focus',
            focus: { x: 540, y: 1040 },
            count: 48,
            innerRadius: 200,
            color: PALETTE.ROOT_CYAN_PALE,
            alpha: 0.72 * (1 - shatterU),
            frame: f,
            seed: seed + 9,
          });
          drawScaledDeleteBar(ctx, 1040, 1.18, {
            state: 'shatter_cancel',
            progress: 0.94,
            t: (fe - 38) / 14,
            seed: seed + 2,
          });
          drawShatterShards(ctx, fe, seed);
        }
      });
    } else {
      // f52-f104: Macro on Kael's back-of-neck port cooling from lethal crimson/orange -> calm cyan
      const envOpts = {
        width: W,
        height: H,
        view: 'perspective',
        state: 'blackout_dead',
        pose: 'cam_center',
        cam: { ...cam, x: cam.x * 0.35, y: cam.y * 0.35, zoom: 1 + (zoom - 1) * 0.35 },
        t: te,
        seed,
        alley: { angle: 'narrow', signs: 'sparse', neonPalette: 'cyan_dark', clutter: 'clean', streetDepth: 'narrow' },
      };
      rainAlley.drawLayer(ctx, 'sky', envOpts);
      rainAlley.drawLayer(ctx, 'far', envOpts);

      sctx.save();
      if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
      withCameraTransform(sctx, W, H, cam, () => {
        kaelChar.draw(sctx, {
          x: 540,
          y: 1580 + limpDropY,
          scale: 3.1,
          view: 'macro_neck_burn_fractal',
          state: coolU < 0.45 ? 'burning_orange' : 'cooled_cyan',
          pose: 'slump_pillar',
          expression: 'shaken_awed',
          t: t2,
          seed: seed + 3,
          light: {
            key: coolU < 0.35 ? PALETTE.HEAT_ORANGE : PALETTE.ROOT_CYAN_PALE,
            keyDir: [0.3, -0.7],
            keyIntensity: 0.82,
            rim: PALETTE.ROOT_CYAN,
            rimSide: 'both',
            rimIntensity: 0.65,
            ambient: 0.18,
          },
        });

        // Cooling fractal transition: pulsing orange -> cooling transition -> cooled cyan scar
        withCleanCtx(sctx, () => {
          sctx.globalCompositeOperation = 'lighter';
          const burnState = coolU < 0.25 ? 'pulsing_orange' : coolU < 0.72 ? 'cooling_transition' : 'cooled_cyan_scar';
          burnFractals.draw(sctx, {
            x: 495,
            y: 1015 + limpDropY,
            scale: 0.92,
            state: burnState,
            progress: lerp(0.94, 0.72, coolU),
            t: te,
            seed: seed + 4,
          });
          drawGlow(
            sctx,
            485,
            980 + limpDropY,
            150,
            coolU < 0.35 ? PALETTE.HEAT_ORANGE : PALETTE.ROOT_CYAN,
            lerp(0.55, 0.28, coolU),
          );
        });

        // Cooling steam rising off Kael's neck port
        steamAndFrost.draw(sctx, {
          x: 490,
          y: 940 + limpDropY,
          scale: 1.05,
          state: 'collar_steam',
          t: te,
          seed: seed + 5,
        });
      });
      sctx.restore();

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(sub, 0, 0);
      ctx.restore();

      rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
        state: 'falling_3layer',
        pose: 'normal',
        t: te,
        seed: seed + 6,
        cam,
      });
    }
  });

  // Shatter impact burst at f38
  if (f >= 38 && f <= 46) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    impactBurst(ctx, {
      x: env.w * 0.5,
      y: env.h * 0.48,
      frame: f,
      at: 38,
      duration: 8,
      color: PALETTE.ROOT_CYAN,
      coreColor: PALETTE.ROOT_CYAN_PALE,
      seed,
    });
    ctx.restore();
  }
}
