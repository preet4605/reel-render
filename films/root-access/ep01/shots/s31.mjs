/**
 * S31 (f2256..f2339, 84 f / 2.8 s) — ECU · Cyan Lines Ignite (Held Breath)
 * Val exhales; along his neck and jawline dormant cyan logic-flow lines (#00E5FF) ignite,
 * tracing geometric circuit patterns; his orange eyes flare like twin furnaces.
 *
 * Contract: QTU 6 f silence hold f0-f15, 4-frame snap zoom 1.00 -> 1.25 easeOutCubic at f16-f20,
 *           dead-hold 1.25 -> 1.27; cadence 1s (cyan ignition/flash), 2s (exhale).
 * FX: impactFlash f16-f17 (2 impact frames, gated by impactAllowed), impactBurst, focus speedLines,
 *     impactShake, chromaticAberration px: 3 only on impact frames.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as rootVeins from '../../assets/fx/root_veins.mjs';
import { withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S31',
  frames: 84,
  satsuei: 'root_ignition',
  satsueiOverrides: {
    bloom: { threshold: 0.62, radius: 36, intensity: 0.85, tint: PALETTE.ROOT_CYAN },
    aberration: { px: 0 },
  },
  captions: [],
};

const W = 1080;
const H = 1920;

const IMPACT_FRAMES = [16, 17];

function drawExhaleVapor(ctx, f, t2) {
  if (f < 22) return;
  const age = (f - 22) / 62;
  withCleanCtx(ctx, () => {
    for (let i = 0; i < 9; i++) {
      const u = clamp01(age * 1.15 - i * 0.06);
      if (u <= 0 || u >= 1) continue;
      const vx = 540 + (i - 4) * 26 + Math.sin(t2 * 2.2 + i) * 18;
      const vy = 1090 - u * 165 + Math.cos(t2 * 1.7 + i) * 12;
      const r = 18 + u * 52;
      const a = Math.sin(u * Math.PI) * 0.24;
      ctx.fillStyle = hexToRgba(PALETTE.STEAM_WHITE, a);
      ctx.beginPath();
      ctx.arc(vx, vy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos, snapZoom } = kit.camera_fx;
  const { impactAllowed, impactFrame, impactShake, impactBurst, speedLines } = kit.impact;

  // Camera: 6 f silence hold f0-f15, 4-frame snap zoom 1.00 -> 1.25 easeOutCubic at f16-f20,
  // then dead-hold drift 1.25 -> 1.27 across f20-f83
  const sz = snapZoom(f, { at: 16, from: 1.0, to: 1.25, duration: 4 });
  const postHold = f >= 20 ? lerp(1.25, 1.27, clamp01((f - 20) / 63)) : sz.zoom;
  const zoom = f < 16 ? 1.0 : f < 20 ? sz.zoom : postHold;

  const shake = impactShake(f, { at: 16, ampPx: 14, decayFrames: 10, freqHz: 24, seed });
  const cam = { x: shake.x, y: shake.y, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const br = motion.breath(t2, { rate: 0.28, amp: f < 10 ? 1.4 : 0.8 });

  // Choreo:
  // f0-f9: Val closes eyes briefly (f2-f8), chest expands
  // f10-f15: Total vacuum; eyes snap open (f12)
  // f16-f24: 2-frame impact flash (f16-f17); cyan circuit veins ignite up neck/jaw; orange eyes flare
  // f25-f83: Warm breath vapor drifts past chin (2s); cold resolve
  const eyesClosed = f >= 2 && f <= 8;
  const blinkAmt = eyesClosed ? 1 : f === 9 || f === 10 ? 0.5 : 0;
  const ignited = f >= 16;
  const veinProgress = ignited ? clamp01((f - 16) / 14) : 0;

  const valExpr = eyesClosed ? 'eyes_closed' : ignited ? 'determined' : 'focused';
  const valState = ignited ? 'root_active' : 'duster_cold';

  const valLight = {
    key: ignited ? PALETTE.ROOT_CYAN_PALE : PALETTE.SLIT_WHITE,
    keyDir: [0.1, -0.92],
    keyIntensity: ignited ? 0.88 : 0.62,
    rim: ignited ? PALETTE.ROOT_CYAN : PALETTE.HEAT_ORANGE,
    rimSide: 'both',
    rimIntensity: ignited ? 0.85 : 0.3,
    ambient: ignited ? 0.2 : 0.1,
  };

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    // 0.4x Ink-dark backdrop with subtle radial ignition glow
    ctx.fillStyle = PALETTE.ECLIPSE_BLACK;
    ctx.fillRect(0, 0, W, H);
    if (ignited) {
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, 540, 1020, 620, PALETTE.ROOT_CYAN_DIM, 0.34 * veinProgress);
      });
    }

    // 1.0x Subject layer: Val ECU neck/eyes + cyan circuit veins
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      valChar.draw(sctx, {
        x: 540,
        y: 1760 + br.shoulderY,
        scale: 2.55,
        view: 'cu',
        cuView: 'front',
        state: valState,
        pose: 'stand_idle',
        expression: valExpr,
        blink: blinkAmt,
        t: t2,
        seed: seed + 1,
        light: valLight,
      });

      // Cyan logic-flow lines spreading under Val's skin along neck and jawline (1s)
      if (ignited) {
        withCleanCtx(sctx, () => {
          sctx.beginPath();
          sctx.rect(360, 1050 + br.shoulderY, 360, 400);
          sctx.clip();
          rootVeins.draw(sctx, {
            x: 540,
            y: 1410 + br.shoulderY,
            scale: 0.48,
            state: 'neck_veins',
            progress: veinProgress,
            t,
            seed: seed + 2,
          });
        });

        // Twin furnace eye-ring flare
        withCleanCtx(sctx, () => {
          sctx.globalCompositeOperation = 'lighter';
          const eyeY = 1138 + br.shoulderY;
          const flareAlpha = 0.45 + 0.2 * Math.sin(t * 9);
          drawGlow(sctx, 445, eyeY, 54, PALETTE.HEAT_ORANGE, flareAlpha);
          drawGlow(sctx, 635, eyeY, 54, PALETTE.HEAT_ORANGE, flareAlpha);
        });
      }
    });
    sctx.restore();

    // Composite subject onto main canvas
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // 1.6x Exhale breath vapor drifting past chin (2s)
    withCameraTransform(ctx, W, H, { x: cam.x * 1.6, y: cam.y * 1.6, zoom }, () => {
      drawExhaleVapor(ctx, f, t2);
    });
  });

  // Impact layer (native env.w x env.h coordinates, outside withLogical1080):
  // 2-frame ink impactFrame (f16, f17) + impactBurst + focus speedLines + aberration px:3
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const prevImpacts = IMPACT_FRAMES.filter((pf) => pf < f);
  if (IMPACT_FRAMES.includes(f) && impactAllowed(prevImpacts, f, fps)) {
    impactFrame(ctx, env.w, env.h, {
      style: 'ink',
      invertSubject: true,
      threshold: 55,
      focus: { x: env.w * 0.5, y: env.h * 0.44 },
      frame: f,
      seed,
    });
    // Chromatic aberration px: 3 ONLY on the 2 impact frames
    env.kit.satsuei.chromaticAberration(ctx, env.w, env.h, { px: 3, seed: seed + f });
  }

  if (f >= 16 && f <= 23) {
    speedLines(ctx, env.w, env.h, {
      mode: 'focus',
      cx: env.w * 0.5,
      cy: env.h * 0.46,
      count: 44,
      color: PALETTE.ROOT_CYAN_PALE,
      alpha: lerp(0.78, 0, (f - 16) / 7),
      seed: seed + f,
    });
    impactBurst(ctx, {
      x: env.w * 0.5,
      y: env.h * 0.56,
      frame: f,
      at: 16,
      duration: 8,
      color: PALETTE.ROOT_CYAN,
      coreColor: PALETTE.ROOT_CYAN_PALE,
      seed,
    });
  }
  ctx.restore();
}
