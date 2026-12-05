/**
 * S26a · 1:03.0–1:03.7 (21 f) · ECU Insert · ARMED (68.2%–68.9%)
 * Extreme macro of the crimson UI button pulsing ARMED (#FF2A2A) beneath the
 * reflection of Iden's gloved thumb and orange visor ring.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawSafeText,
  ensureFontsLoaded,
  hashSeed,
  hexToRgba,
  lerp,
  mulberry32,
  withCleanCtx,
} from '../../assets/core.mjs';
import { withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S26a',
  frames: 21,
  satsuei: 'iden_reveal',
  satsueiOverrides: {},
  captions: [],
};

const W = 1080;
const H = 1920;

export function draw(ctx, f, env) {
  const t = env.t;
  const seed = env.seed ?? 2602;
  const { kit } = env;

  ensureFontsLoaded();

  // Contract: QTU 3-frame snap-in 1.00 -> 1.12 f0..f3, then tight macro creep 1.12 -> 1.20
  const snap = kit.camera_fx.snapZoom(f, {
    at: 0,
    from: 1.0,
    to: 1.12,
    frames: 3,
    overshoot: 0.05,
  });
  const creep = f > 3 ? lerp(1.0, 1.11, clamp01((f - 3) / 17)) : 1.0;
  const cam = { x: 0, y: 0, zoom: snap.zoom * creep, dutchDeg: 0 };

  // Choreo: ARMED pulses twice (f4, f14, <= 3 Hz WCAG safe) with expanding lock-sweep
  const pulseA = Math.exp(-Math.pow((f - 4) / 2.2, 2));
  const pulseB = Math.exp(-Math.pow((f - 14) / 2.2, 2));
  const strobe = clamp01(0.38 + 0.62 * Math.max(pulseA, pulseB));
  const sweepX = lerp(90, 990, clamp01(f / 20));

  withLogical1080(ctx, env, () => {
    withCameraTransform(ctx, W, H, cam, () => {
      // Dark glass macro background
      ctx.fillStyle = PALETTE.INK_BLACK;
      ctx.fillRect(0, 0, W, H);

      // Crimson UI button filling frame
      const bx = 70;
      const by = 660;
      const bw = 940;
      const bh = 600;

      drawGlow(ctx, 540, 960, 580, PALETTE.ALERT_RED, 0.65 * strobe);

      const btnGrad = ctx.createRadialGradient(540, 960, 40, 540, 960, 540);
      btnGrad.addColorStop(0, hexToRgba(PALETTE.ALERT_RED, 0.9 * strobe));
      btnGrad.addColorStop(0.65, hexToRgba(PALETTE.WARDEN_CRIMSON, 0.92));
      btnGrad.addColorStop(1, PALETTE.INK_BLACK);
      ctx.fillStyle = btnGrad;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 28);
      ctx.fill();

      // Diagonal lock-confirmation light sweep across ARMED button
      withCleanCtx(ctx, () => {
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 28);
        ctx.clip();
        const sg = ctx.createLinearGradient(sweepX - 140, by, sweepX + 140, by + bh);
        sg.addColorStop(0, hexToRgba(PALETTE.HEAT_WHITE_HOT, 0));
        sg.addColorStop(0.5, hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.28 * strobe));
        sg.addColorStop(1, hexToRgba(PALETTE.HEAT_WHITE_HOT, 0));
        ctx.fillStyle = sg;
        ctx.fillRect(bx, by, bw, bh);
      });

      ctx.strokeStyle = hexToRgba(PALETTE.ALERT_RED, 0.95 * strobe);
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 28);
      ctx.stroke();

      // ARMED text
      drawSafeText(ctx, 'ARMED', 540, 960, {
        s: 1,
        size: 168,
        bold: true,
        color: strobe > 0.7 ? PALETTE.HEAT_WHITE_HOT : PALETTE.PURE_WHITE,
        strokeColor: PALETTE.INK_BLACK,
        strokeWidth: 10,
        align: 'center',
        baseline: 'middle',
      });

      // Sub-status confirmation bar
      drawSafeText(ctx, 'REMOTE WIPE LOCKED · EXECUTE READY', 540, 1140, {
        s: 1,
        size: 26,
        bold: true,
        color: PALETTE.SYSTEM_WHITE,
        strokeColor: PALETTE.INK_BLACK,
        strokeWidth: 3,
        align: 'center',
        baseline: 'middle',
      });

      // Glass reflection: Iden's orange visor ring + gloved thumb silhouette shifting with push
      withCleanCtx(ctx, () => {
        ctx.globalAlpha = 0.26;
        ctx.strokeStyle = PALETTE.HEAT_ORANGE;
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.arc(540 - f * 1.5, 780 - f * 1.2, 190, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = PALETTE.ECLIPSE_BLACK;
        ctx.beginPath();
        ctx.ellipse(690 - f * 2.0, 1160 - f * 2.5, 190, 130, -0.4, 0, Math.PI * 2);
        ctx.fill();
      });

      // Raindrop beads across glass corner
      const rng = mulberry32(hashSeed(seed, 's26a_beads'));
      for (let i = 0; i < 10; i++) {
        const dx = 100 + rng() * 220;
        const dy = 680 + rng() * 520 + t * 22;
        const r = 5 + rng() * 7;
        ctx.fillStyle = hexToRgba(PALETTE.RAIN_FROZEN, 0.48);
        ctx.beginPath();
        ctx.arc(dx, dy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = hexToRgba(PALETTE.PURE_WHITE, 0.82);
        ctx.beginPath();
        ctx.arc(dx - r * 0.25, dy - r * 0.25, r * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  });
}
