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
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import { drawSceneCharacterLight, microHeadDrift, organicBreath } from './_shop_common.mjs';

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
    // Additive/screen cyan-white vapor so it is always light & translucent, never darker than skin
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const u = clamp01(age * 1.15 - i * 0.06);
      if (u <= 0 || u >= 1) continue;
      const vx = 540 + (i - 4) * 28 + Math.sin(t2 * 2.2 + i) * 18;
      const vy = 1140 - u * 175 + Math.cos(t2 * 1.7 + i) * 12;
      const r = 22 + u * 56;
      const a = Math.sin(u * Math.PI) * 0.22;
      const grad = ctx.createRadialGradient(vx, vy, 0, vx, vy, r);
      grad.addColorStop(0, hexToRgba(PALETTE.FROST_ICE, a));
      grad.addColorStop(0.55, hexToRgba(PALETTE.ROOT_CYAN_PALE, a * 0.72));
      grad.addColorStop(1, hexToRgba(PALETTE.ROOT_CYAN_PALE, 0));
      ctx.fillStyle = grad;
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
  // then continuous slow push-in 1.25 -> 1.36 across f20-f83
  const sz = snapZoom(f, { at: 16, from: 1.0, to: 1.25, duration: 4 });
  const postHold = f >= 20 ? lerp(1.25, 1.36, ease(clamp01((f - 20) / 63), 'easeInOutQuad')) : sz.zoom;
  const zoom = f < 16 ? 1.0 : f < 20 ? sz.zoom : postHold;

  const shake = impactShake(f, { at: 16, ampPx: 14, decayFrames: 10, freqHz: 24, seed });
  const drift = f >= 20 ? microHeadDrift(t, seed + 4, 1.1) : { turn: 0, tilt: 0, x: 0, y: 0 };
  const cam = { x: shake.x + drift.x, y: shake.y + drift.y, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const br = organicBreath(motion, t2, { rate: 0.28, amp: f < 10 ? 1.4 : 1.05, lagFrames: 3 });

  // Choreo:
  // f0-f9: Val closes eyes briefly (f2-f8), chest expands
  // f10-f15: Total vacuum; eyes snap open (f12)
  // f16-f24: 2-frame impact flash (f16-f17); cyan circuit veins begin crawling outward from neck port over 1.6s (f16-f64)
  // f25-f83: Energy wind lifts hair/collar, eye glow intensifies, rising cyan/ember sparks, second smaller pulse f64-f76
  const eyesClosed = f >= 2 && f <= 8;
  const blinkAmt = eyesClosed ? 1 : f === 9 || f === 10 ? 0.5 : 0;
  const ignited = f >= 16;
  const veinProgress = ignited ? clamp01((f - 16) / 48) : 0;
  const eyeIntensity = ignited ? lerp(0.45, 0.95, clamp01((f - 16) / 48)) : 0;
  const secondPulse = f >= 64 && f <= 76 ? Math.sin(((f - 64) / 12) * Math.PI) : 0;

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

    drawSceneCharacterLight(ctx, {
      x: 540,
      y: 950,
      keyColor: ignited ? PALETTE.ROOT_CYAN_PALE : PALETTE.SLIT_WHITE,
      keySide: 'left',
      rimColor: ignited ? PALETTE.ROOT_CYAN : PALETTE.HEAT_ORANGE,
      keyAlpha: ignited ? 0.28 : 0.16,
      rimAlpha: ignited ? 0.34 : 0.18,
      aoAlpha: 0.55,
    });

    // 1.0x Subject layer: Val ECU eyes/mouth/jaw + cyan circuit veins (face cropped hard)
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      valChar.draw(sctx, {
        x: 540,
        y: 8680 + br.shoulderY,
        scale: 18.5,
        view: 'front',
        state: valState,
        pose: 'stand_idle',
        expression: valExpr,
        headTurn: drift.turn,
        headTilt: drift.tilt,
        blink: blinkAmt,
        t: t2,
        seed: seed + 1,
        light: valLight,
        physics: {
          t: t2,
          vel: { x: 0, y: ignited ? -3.4 : 0 },
          wind: { dir: -1, strength: ignited ? lerp(1.5, 2.4, clamp01((f - 16) / 48)) + secondPulse * 0.8 : 0.1 },
          seed: seed + 1,
        },
      });

      // Cyan logic-flow lines crawling outward from neck port over 1.6s + second pulse at f64-f76
      if (ignited) {
        withCleanCtx(sctx, () => {
          sctx.beginPath();
          sctx.rect(240, 1120 + br.shoulderY, 600, 620);
          sctx.clip();
          rootVeins.draw(sctx, {
            x: 540,
            y: 1520 + br.shoulderY,
            scale: 0.72,
            state: 'neck_veins',
            progress: clamp01(veinProgress + secondPulse * 0.12),
            t,
            seed: seed + 2,
          });
        });

        // Twin furnace eye-ring flare intensifying over time + second smaller pulse near end
        withCleanCtx(sctx, () => {
          sctx.globalCompositeOperation = 'lighter';
          const eyeY = 875 + br.headY;
          const flareAlpha = clamp01(eyeIntensity + secondPulse * 0.35 + 0.08 * Math.sin(t * 9));
          drawGlow(sctx, 300, eyeY, 68 + veinProgress * 22 + secondPulse * 18, PALETTE.HEAT_ORANGE, flareAlpha);
          drawGlow(sctx, 818, eyeY, 68 + veinProgress * 22 + secondPulse * 18, PALETTE.HEAT_ORANGE, flareAlpha);
          drawGlow(sctx, 300, eyeY, 26 + secondPulse * 10, PALETTE.HEAT_WHITE_HOT, flareAlpha * 0.55);
          drawGlow(sctx, 818, eyeY, 26 + secondPulse * 10, PALETTE.HEAT_WHITE_HOT, flareAlpha * 0.55);
        });

        // Rising cyan & ember energy sparks/particles after ignition (f18-f83)
        withCleanCtx(sctx, () => {
          sctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 24; i++) {
            const u = ((f - 16) / 36 + i * 0.13) % 1;
            const px = 220 + ((i * 197 + seed * 31) % 640) + Math.sin(t * 3.2 + i) * 24;
            const py = 1780 - u * 1350;
            const a = Math.sin(u * Math.PI) * (0.55 + secondPulse * 0.35);
            const col = i % 3 === 0 ? PALETTE.HEAT_ORANGE : PALETTE.ROOT_CYAN_PALE;
            sctx.strokeStyle = hexToRgba(col, a);
            sctx.lineWidth = 2.5 + (i % 3);
            sctx.lineCap = 'round';
            sctx.beginPath();
            sctx.moveTo(px, py);
            sctx.lineTo(px + Math.sin(i) * 4, py + 18 + (i % 4) * 6);
            sctx.stroke();
          }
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
