/**
 * S20 (64.0–67.0 s) — MCU · locked static (dead blackout stillness, 1/5)
 * Pure pitch black inside the shop—only Val's two thin orange eye-rings float glowing
 * in the upper third (each ring >= 3% frame width with a faint cool cheek rim light).
 * For 2 frames right as the lamp dies, both orange rings flicker once microscopically
 * before locking dead-still, while a brief top-left HUD readout blinks `CLOCK: BASE`.
 */

import { PALETTE } from '../../assets/palette.mjs';
import { clamp01, drawGlow, hexToRgba, withCleanCtx } from '../../assets/core.mjs';
import * as heatHud from '../../assets/hud/heat_hud.mjs';
import { withLogical1080 } from '../lib/camera.mjs';
import { H, W } from './_shop_common.mjs';

export const meta = {
  id: 'S20',
  start: 64.0,
  dur: 3.0,
  desc: 'MCU locked static: pitch black shop; two orange eye-rings micro-flicker with CLOCK: BASE HUD, then lock still.',
  captions: [],
  sfx: ['silence inside under muffled rain', 'tiny soft limiter tick on flicker', 'faint sub-bass drone'],
  vo: [],
};

function drawOrangeEyeRing(ctx, cx, cy, radius, isFlickerOff) {
  if (isFlickerOff) return;
  withCleanCtx(ctx, () => {
    drawGlow(ctx, cx, cy, radius * 2.2, PALETTE.HEAT_ORANGE, 0.34);

    // Outer thin orange ring (>= 3% frame width -> radius >= 18px, diameter >= 36px)
    ctx.strokeStyle = PALETTE.HEAT_ORANGE;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Inner hot filament edge
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.9);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.86, 0, Math.PI * 2);
    ctx.stroke();

    // Tiny crisp catchlight
    ctx.fillStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.85);
    ctx.beginPath();
    ctx.arc(cx + radius * 0.42, cy - radius * 0.42, 2.4, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function render(ctx, localT, _frameIdx, env) {
  const fps = env?.fps ?? 30;
  const localFrame = Math.round(localT * fps);
  // 2-frame micro-flicker right as the lamp dies (frames 2–3)
  const isFlickerOff = localFrame === 2 || localFrame === 3;

  withLogical1080(ctx, env, () => {
    // Pure pitch black canvas
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.fillRect(0, 0, W, H);

    // Eyes positioned at upper third right (y ≈ 33% = 635)
    const eyeY = 635;
    const eyeLX = 565;
    const eyeRX = 695;
    const ringRadius = 22; // diameter 44px > 3% of 1080 (32.4px)

    // Faint cool cheek & nose-bridge rim light so eyes read cleanly in pitch dark
    if (!isFlickerOff) {
      withCleanCtx(ctx, () => {
        ctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.28);
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(495, 675);
        ctx.quadraticCurveTo(516, 762, 565, 820);
        ctx.stroke();

        ctx.strokeStyle = hexToRgba(PALETTE.SLIT_WHITE, 0.20);
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(628, 635);
        ctx.lineTo(622, 695);
        ctx.stroke();
      });
    }

    drawOrangeEyeRing(ctx, eyeLX, eyeY, ringRadius, isFlickerOff);
    drawOrangeEyeRing(ctx, eyeRX, eyeY, ringRadius, isFlickerOff);

    // Brief top-left `CLOCK: BASE` HUD readout (fades in 0.15..0.35s, holds, fades out by 1.65s)
    if (localT >= 0.10 && localT <= 1.70) {
      const fadeIn = clamp01((localT - 0.10) / 0.22);
      const fadeOut = clamp01((1.70 - localT) / 0.35);
      const hudAlpha = Math.min(fadeIn, fadeOut) * 0.88;
      if (hudAlpha > 0.01) {
        withCleanCtx(ctx, () => {
          ctx.globalAlpha = hudAlpha;
          heatHud.draw(ctx, {
            width: W,
            height: H,
            state: 'base_brief',
            t: localT,
            seed: 2001,
          });
        });
      }
    }
  });
}
