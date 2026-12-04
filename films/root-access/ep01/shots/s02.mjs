/**
 * S02 (2.0–4.0 s) — ECU · slow push-in
 * Val's eye fills the upper third against near-black darkness; orange ring glows steadily
 * on a dark iris while amber solder sparks reflect across the wet cornea.
 * At ~3.8 s (local frames 53–54), the orange ring drops to pure black for 2 frames, then snaps back.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hashSeed,
  hexToRgba,
  mulberry32,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import { pushIn, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S02',
  start: 2.0,
  dur: 2.0,
  desc: "ECU slow push-in: Val's orange-ring eye under solder sparks, 2-frame black flicker at ~3.8s.",
  captions: [],
  sfx: ['sharp metallic sizzle (tss-krrk)', '2-frame total silence on black flicker'],
  vo: [],
};

const W = 1080;
const H = 1920;

function drawSolderSparks(ctx, localT, isBlackFlicker) {
  const rng = mulberry32(hashSeed(202, 's02_sparks'));
  const sparkAlphaScale = isBlackFlicker ? 0.18 : 1.0;

  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 24; i++) {
      const startT = rng() * 1.4;
      const life = 0.55 + rng() * 0.85;
      const age = ((localT + startT) % 1.8);
      if (age > life) continue;

      const u = age / life;
      const x0 = 960 - rng() * 240;
      const y0 = 320 + rng() * 480;
      const vx = -(520 + rng() * 680);
      const vy = (rng() - 0.35) * 420 + u * 260;

      const x = x0 + vx * age;
      const y = y0 + vy * age;
      const px = x - vx * 0.045;
      const py = y - vy * 0.045;

      const a = (1 - u) * 0.92 * sparkAlphaScale;
      const col = i % 3 === 0 ? PALETTE.HEAT_WHITE_HOT : PALETTE.HEAT_AMBER;

      ctx.strokeStyle = hexToRgba(col, a);
      ctx.lineWidth = (2.5 + rng() * 4.5) * (1 - u * 0.4);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(x, y);
      ctx.stroke();

      drawGlow(ctx, x, y, 22, PALETTE.HEAT_ORANGE, a * 0.45);
    }
  });
}

export function render(ctx, localT, _frameIdx, env) {
  const localFrame = Math.round(localT * (env?.fps ?? 30));
  // 3.8s global = 1.8s local = frame 54 (2 frames: 53-54, then snaps back at 55..59)
  const isBlackFlicker = localFrame === 53 || localFrame === 54;
  const t01 = clamp01(localT / meta.dur);
  const zoom = pushIn(t01, 0.05, 'easeInOutQuad');

  withLogical1080(ctx, env, () => {
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.fillRect(0, 0, W, H);

    withCameraTransform(ctx, W, H, { zoom, x: 0, y: 0 }, () => {
      // Val's eye centered in upper third (y ≈ 33% = 635)
      // In val.mjs drawMacroEye, eye center is at (11, -238) out of baseSize height 455
      const eyeHeightPx = 1120;
      const valY = 635 + (238 / 455) * eyeHeightPx;

      valChar.draw(ctx, {
        x: 520,
        y: valY,
        heightPx: eyeHeightPx,
        view: 'macro_eye',
        expression: 'neutral_tired',
        t: localT,
        seed: 202,
        data: {
          eye: 'orange',
          ring: isBlackFlicker ? 'black' : 'orange',
        },
        light: {
          key: PALETTE.HEAT_AMBER,
          keyDir: [0.85, -0.25],
          keyIntensity: isBlackFlicker ? 0.35 : 0.95,
          rim: PALETTE.HEAT_ORANGE,
          rimSide: 'right',
          rimIntensity: isBlackFlicker ? 0.15 : 0.65,
          ambient: 0.16,
        },
      });

      // Elliptical darkness mask so the eye emerges organically out of near-black (no box seams)
      withCleanCtx(ctx, () => {
        ctx.translate(540, 580);
        ctx.scale(1.0, 0.72);
        const mask = ctx.createRadialGradient(0, 0, 220, 0, 0, 480);
        mask.addColorStop(0, hexToRgba(PALETTE.INK_BLACK, 0));
        mask.addColorStop(0.55, hexToRgba(PALETTE.INK_BLACK, 0.58));
        mask.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 1));
        ctx.fillStyle = mask;
        ctx.fillRect(-700, -1100, 1400, 2400);
      });
      const botFade = ctx.createLinearGradient(0, 760, 0, 920);
      botFade.addColorStop(0, hexToRgba(PALETTE.INK_BLACK, 0));
      botFade.addColorStop(1, PALETTE.INK_BLACK);
      ctx.fillStyle = botFade;
      ctx.fillRect(0, 760, W, H - 760);

      // Corneal amber spark reflection
      if (!isBlackFlicker) {
        const pulse = 0.78 + 0.22 * Math.sin(localT * 11.0);
        drawGlow(ctx, 565, 622, 46, PALETTE.HEAT_AMBER, 0.35 * pulse);
        withCleanCtx(ctx, () => {
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.75 * pulse);
          ctx.beginPath();
          ctx.ellipse(585, 616, 12, 6, -0.35, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Foreground amber solder sparks streaking across frame
      drawSolderSparks(ctx, localT, isBlackFlicker);
    });
  });
}
