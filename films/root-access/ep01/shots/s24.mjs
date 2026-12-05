/**
 * S24 · 0:55.7–0:56.8 (33 f) · ECU · Visor Lock (Burst)
 * Profile close-up on Iden's white helmet: the central orange-to-red ring sensor
 * contracts, locking onto Kael's heat; rain streaks across the smooth ceramic faceplate.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hashSeed,
  hexToRgba,
  lerp,
  mulberry32,
  withCleanCtx,
  withDofBlur,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import * as idenChar from '../../assets/characters/iden.mjs';
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import { drawSceneCharacterLight } from './_shop_common.mjs';

export const meta = {
  id: 'S24',
  frames: 33,
  satsuei: 'iden_reveal',
  satsueiOverrides: {},
  captions: [],
};

const W = 1080;
const H = 1920;

const LIGHT_VISOR_ECU = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [-0.55, -0.75],
  keyIntensity: 0.9,
  rim: PALETTE.WARDEN_RED,
  rimSide: 'right',
  rimIntensity: 0.52,
  ambient: 0.22,
});

function drawVisorLockRingOverlay(ctx, f, t, turnU, lockU) {
  // Animated orange-to-red ring sensor aperture contracting 20% at f16..f24
  const cx = 532 + turnU * 26;
  const cy = 638;
  const baseR = lerp(146, 116, lockU); // 20% aperture contraction
  const pulse = 0.88 + 0.12 * Math.sin(t * 22);

  withCleanCtx(ctx, () => {
    // Outer targeting ticks
    ctx.strokeStyle = hexToRgba(PALETTE.WARDEN_RED, 0.72);
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + lockU * 0.35;
      const r0 = baseR + 20;
      const r1 = baseR + 36;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }

    // Main glowing orange-to-red visor ring
    const ringGrad = ctx.createRadialGradient(cx, cy, baseR * 0.4, cx, cy, baseR * 1.15);
    ringGrad.addColorStop(0, hexToRgba(PALETTE.HEAT_ORANGE, 0.95 * pulse));
    ringGrad.addColorStop(0.65, hexToRgba(PALETTE.WARDEN_RED, 0.92 * pulse));
    ringGrad.addColorStop(1, hexToRgba(PALETTE.WARDEN_CRIMSON, 0));

    drawGlow(ctx, cx, cy, baseR * 1.65, PALETTE.WARDEN_RED, 0.52 * pulse);

    ctx.strokeStyle = PALETTE.WARDEN_RED;
    ctx.lineWidth = lerp(14, 18, lockU);
    ctx.beginPath();
    ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.HEAT_ORANGE;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR * 0.78, 0, Math.PI * 2);
    ctx.stroke();

    // Inner lock reticle dot
    if (lockU > 0.2) {
      ctx.fillStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, lockU);
      ctx.beginPath();
      ctx.arc(cx, cy, 8 * lockU, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function drawCeramicRainBeads(ctx, t, seed) {
  const rng = mulberry32(hashSeed(seed, 's24_ceramic_beads'));
  withCleanCtx(ctx, () => {
    for (let i = 0; i < 18; i++) {
      const bx = 260 + rng() * 540;
      const by0 = 560 + rng() * 520;
      const trickle = (t * (45 + rng() * 55)) % 220;
      const by = by0 + trickle;
      const r = 3 + rng() * 4.5;

      ctx.fillStyle = hexToRgba(PALETTE.RAIN_FROZEN, 0.55);
      ctx.beginPath();
      ctx.ellipse(bx, by, r * 0.7, r * 1.4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hexToRgba(PALETTE.PURE_WHITE, 0.8);
      ctx.beginPath();
      ctx.arc(bx - r * 0.2, by - r * 0.4, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function draw(ctx, f, env) {
  const t = env.t;
  const seed = env.seed ?? 2401;
  const { kit } = env;

  // Choreo:
  // f0-f10: clinical 8 deg turn toward Kael (f6..f14)
  // f11-f32: ring visor aperture contracts 20% (f16..f24)
  const turnU = ease(clamp01((f - 6) / 8), 'easeOutCubic');
  const lockU = ease(clamp01((f - 16) / 8), 'easeOutCubic');

  // Contract: 85mm locked push-in 1.00 -> 1.05 linear + snapZoom on visor lock f16..f20
  const basePush = lerp(1.0, 1.05, clamp01(f / 32));
  const snap = kit.camera_fx.snapZoom(f, {
    at: 16,
    from: 1.0,
    to: 1.12,
    frames: 5,
    overshoot: 0.08,
  });

  const cam = {
    x: lerp(-24, 18, turnU),
    y: 0,
    zoom: basePush * snap.zoom,
    dutchDeg: lerp(-1.5, 0, turnU),
  };

  const subCanvas = env.layer('subject');
  const sctx = subCanvas.getContext('2d');

  withLogical1080(ctx, env, () => {
    withCameraTransform(ctx, W, H, cam, () => {
      // 1. Dark blurred Rain Alley background (0.4x parallax, DOF blurred)
      const alleyOpts = {
        width: W,
        height: H,
        view: 'establish',
        state: 'neon_rain',
        pose: 'cam_center',
        cam: { ...cam, x: cam.x * 0.4, y: cam.y * 0.4, zoom: 1 + (cam.zoom - 1) * 0.4 },
        t,
        seed,
        alley: { angle: 'wall_cu', signs: 'sparse', neonPalette: 'red_cyan', clutter: 'clean', streetDepth: 'narrow' },
      };
      withDofBlur(ctx, W, H, 0.65, (bctx) => {
        withCleanCtx(bctx, () => {
          bctx.translate(W * 0.5, H * 0.5);
          bctx.scale(1.3, 1.3);
          bctx.translate(-W * 0.5, -H * 0.5);
          rainAlley.drawLayer(bctx, 'sky', alleyOpts);
          rainAlley.drawLayer(bctx, 'far', alleyOpts);
        });
      });

      drawSceneCharacterLight(ctx, {
        x: 520,
        y: 860,
        keyColor: PALETTE.SLIT_WHITE,
        keySide: 'left',
        rimColor: PALETTE.WARDEN_RED,
        keyAlpha: 0.22,
        rimAlpha: 0.34,
        aoAlpha: 0.54,
      });

      // 2. Iden ECU Helmet on subject layer
      withLogical1080(sctx, env, () => {
        withCameraTransform(sctx, W, H, cam, () => {
          idenChar.draw(sctx, {
            x: 520 + turnU * 26,
            y: 1740,
            width: W,
            height: H,
            scale: 4.35,
            facing: 1,
            view: 'macro_visor',
            state: 'armored',
            pose: 'stand_symmetrical',
            expression: 'visored_ring',
            light: LIGHT_VISOR_ECU,
            t,
            seed,
            data: {
              aperture: 1 - lockU * 0.2,
              headTurnDeg: turnU * 8,
            },
          });

          // Crisp contracting ring visor & ceramic rain beads
          drawVisorLockRingOverlay(sctx, f, t, turnU, lockU);
          drawCeramicRainBeads(sctx, t, seed);
        });
      });

      withCleanCtx(ctx, () => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(subCanvas, 0, 0);
      });

      // 3. Foreground rain streaks (1s)
      rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
        state: 'falling_3layer',
        pose: 'normal',
        t,
        seed,
        cam,
      });
    });

    // 4. Focus speedLines during visor lock snap (f16..f26)
    if (f >= 16 && f <= 26) {
      kit.impact.speedLines(ctx, W, H, {
        focus: { x: 528 + turnU * 22, y: 545 },
        innerRadius: 210,
        outerRadius: 980,
        count: 44,
        color: PALETTE.WARDEN_RED,
        alpha: 0.48 * (1 - clamp01((f - 22) / 5)),
        frame: f,
        seed,
      });
    }
  });
}
