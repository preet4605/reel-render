/**
 * S12 (f1080..f1199, 120 f / 4.0 s) — WS · Surge Bends Around Iden's Dry Circle
 * Symmetrical 85 mm WS on Iden centered-right in the now-blacked-out alley (blackout_dead
 * lit by cyan surge): the blinding cyan electrical wave hits the invisible 1 m boundary
 * around Iden's boots and BENDS cleanly around her dry circle without touching her white coat.
 * Strictly ONE tablet held by gloved hand (no duplicate tablet).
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
import * as idenChar from '../../assets/characters/iden.mjs';
import * as rootVeins from '../../assets/fx/root_veins.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S12',
  frames: 120,
  satsuei: 'iden_reveal',
  captions: [],
};

const W = 1080;
const H = 1920;

const IDEN_LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [-0.25, -0.92],
  keyIntensity: 0.78,
  rim: PALETTE.ROOT_CYAN,
  rimSide: 'left',
  rimIntensity: 0.65,
  ambient: 0.14,
});

function drawBendingCyanWave(ctx, cx, cy, rx, ry, progress, t) {
  const waveAlpha = progress < 0.85 ? clamp01(progress / 0.12 + 0.25) : clamp01((1 - progress) / 0.15);
  if (waveAlpha <= 0.01) return;

  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = waveAlpha;

    // Bright glowing 1 m dry-circle perimeter arc where the surge collides & parts
    ctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.82 * waveAlpha);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, Math.PI * 0.35, Math.PI * 1.65);
    ctx.stroke();

    // Incoming cyan surge from screen-left hitting the 1 m boundary and bending around it
    const leadX = lerp(120, cx + rx + 320, easeQuadOut(progress));
    for (let strand = -4; strand <= 4; strand++) {
      const yBase = cy + strand * 14;
      const sign = strand < 0 ? -1 : strand > 0 ? 1 : -1;
      const isCore = Math.abs(strand) <= 1;

      ctx.beginPath();
      const steps = 36;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const px = lerp(0, leadX, u);
        let py = yBase + Math.sin(u * 14 + t * 18 + strand) * 9;

        // Deflect cleanly around the elliptical 1 m dry circle (rx, ry)
        const dx = (px - cx) / rx;
        const dy = (py - cy) / ry;
        const dist = Math.hypot(dx, dy);
        if (dist < 1.12) {
          const push = (1.12 - dist) * ry * 1.25;
          py = cy + sign * Math.max(Math.abs(py - cy), ry * 0.96 + push * 0.45);
        }
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = PALETTE.ROOT_CYAN;
      ctx.lineWidth = isCore ? 16 : 9;
      ctx.lineCap = 'round';
      ctx.stroke();

      if (isCore) {
        ctx.strokeStyle = PALETTE.PURE_WHITE;
        ctx.lineWidth = 4.5;
        ctx.stroke();
      }
    }

    drawGlow(ctx, cx - rx, cy, 185, PALETTE.ROOT_CYAN, 0.72 * waveAlpha);
    drawGlow(ctx, cx - rx, cy, 75, PALETTE.PURE_WHITE, 0.48 * waveAlpha);
    drawGlow(ctx, cx, cy - ry, 120, PALETTE.ROOT_CYAN_PALE, 0.55 * waveAlpha);
    drawGlow(ctx, cx, cy + ry, 120, PALETTE.ROOT_CYAN_PALE, 0.55 * waveAlpha);
  });
}

function easeQuadOut(u) {
  const c = clamp01(u);
  return 1 - (1 - c) * (1 - c);
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;

  const t01 = f / Math.max(1, meta.frames - 1);
  // 85 mm locked clinical push-in 1.00 -> 1.08 linear, zero shake
  const zoom = lerp(1.0, 1.08, t01);
  const cam = { x: 0, y: lerp(10, -8, t01), zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const br = motion.breath(t2, { rate: 0.22, amp: 0.65 });

  const idenX = 620;
  const idenY = 1615;
  const dryCx = idenX;
  const dryCy = idenY + 10;

  const surgeProgress = clamp01(f / 108);
  const surgeLight = surgeProgress > 0 && surgeProgress < 0.95 ? Math.sin(surgeProgress * Math.PI) : 0;

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const envOpts = {
      width: W,
      height: H,
      view: 'perspective',
      state: 'blackout_dead',
      pose: 'cam_center',
      cam,
      t,
      seed,
      alley: { angle: 'center', signs: 'sparse', neonPalette: 'cyan_dark', clutter: 'clean', streetDepth: 'normal' },
    };
    rainAlley.drawLayer(ctx, 'sky', envOpts);
    rainAlley.drawLayer(ctx, 'far', envOpts);
    rainAlley.drawLayer(ctx, 'mid', envOpts);

    // Dry circle parting & bending cyan electrical wave on flooded asphalt
    withCameraTransform(ctx, W, H, cam, () => {
      rootVeins.draw(ctx, {
        x: dryCx,
        y: dryCy,
        scale: 1.05,
        state: 'dry_circle_parting',
        progress: clamp01(0.35 + surgeLight * 0.65),
        t,
        seed: seed + 2,
      });

      drawBendingCyanWave(ctx, dryCx, dryCy, 195, 78, surgeProgress, t);

      // Subtle rim glow on dark wet asphalt from cyan surge
      if (surgeLight > 0.01) {
        withCleanCtx(ctx, () => {
          ctx.globalCompositeOperation = 'lighter';
          drawGlow(ctx, dryCx, dryCy - 240, 340, PALETTE.ROOT_CYAN, 0.16 * surgeLight);
        });
      }
    });

    // 1.0x Subject layer: Iden motionless inside her 1 m dry circle, holding ONE tablet
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      idenChar.draw(sctx, {
        x: idenX,
        y: idenY + br.shoulderY * 0.4,
        scale: 2.35,
        view: '3/4',
        facing: -1,
        state: 'armored',
        pose: 'hold_tablet',
        expression: 'visored_ring',
        t: t2,
        seed: seed + 1,
        light: {
          ...IDEN_LIGHT,
          rimIntensity: 0.45 + surgeLight * 0.4,
        },
      });
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Rain deflecting around Iden's 1 m dry circle
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'dry_circle_deflect',
      pose: 'heavy',
      t,
      seed: seed + 9,
      cam,
      data: { dryCircle: { x: dryCx, y: dryCy - 260, r: 195 } },
    });
  });
}
