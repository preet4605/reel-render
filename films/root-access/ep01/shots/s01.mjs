/**
 * S01 (f0..f74, 75 f / 2.5 s) — ECU · Macro Spark Hook
 * Pitch dark (#06080C); micro-soldering tip meets tiny exposed neural chip;
 * ember-orange sparks (#FF6B1A / #FFF3D6) shower outward and reflect inside
 * Val's glowing orange-ring eyes peering from deep shadow.
 * 2-frame eye-ring blackout flicker at f48–f49; match-cut flare at f69–f74.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hashSeed,
  hexToRgba,
  lerp,
  mixHex,
  mulberry32,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as burntChip from '../../assets/props/burnt_chip.mjs';
import * as solderingIron from '../../assets/props/soldering_iron.mjs';
import { ease, pushIn, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S01',
  frames: 75,
  satsuei: 'shop_night',
  satsueiOverrides: { haze: 0.08, bloom: 0.35, aberration: 0 },
  captions: [],
};

const W = 1080;
const H = 1920;

function drawValDarkEyes(ctx, f, t, env, sparkIntensity, isBlackout) {
  const f2 = env.kit.camera_fx.onTwos(f, 2);
  const t2 = f2 / env.fps;

  // 2s micro-squint & brow drop per choreo:
  // f0-f10: lower lids tighten; f11-f47: brow drops; f50-f74: locked unblinking
  const squintU = f <= 10 ? ease(f2 / 10, 'easeOutCubic') : 1;
  const lidTighten = squintU * 8.0;
  const browDrop = f >= 11 ? ease(Math.min(1, (f2 - 11) / 14), 'easeOutCubic') * 14 : 0;
  const breath = env.motion.breath(t2, { rate: 0.32, amp: 1.8 });
  const headTilt = f >= 10 ? ease(Math.min(1, (f2 - 10) / 22), 'easeOutCubic') * 0.035 : -0.015 * (1 - f2 / 10);

  const eyeY = 630 + breath.headY * 2.5;
  // Tight asymmetrical ECU: dominant left eye with orange ring (~38-40% of frame width);
  // nose bridge & cel-shaded cheek planes frame the right edge for high-contrast facial read.
  const mainEye = { cx: 435, cy: eyeY, ew: 335, eh: Math.max(125, 178 - lidTighten * 2.4), irisR: 198 };

  // Warm spark-lit face planes (high-contrast cel-shaded skin lit from below, never washed out)
  withCleanCtx(ctx, () => {
    ctx.translate(540, 740);
    ctx.rotate(headTilt);
    ctx.translate(-540, -740);

    const litSkin = mixHex(PALETTE.SKIN_VAL, PALETTE.HEAT_AMBER, isBlackout ? 0.0 : 0.14 + sparkIntensity * 0.22);
    const midSkin = mixHex(PALETTE.SKIN_VAL_SHADOW, PALETTE.SHOP_RUST, 0.35);

    const faceGrad = ctx.createRadialGradient(500, 1080, 90, 500, 720, 1100);
    faceGrad.addColorStop(0, isBlackout ? PALETTE.RAIN_BG : mixHex(litSkin, PALETTE.HEAT_ORANGE, 0.28));
    faceGrad.addColorStop(0.35, isBlackout ? PALETTE.RAIN_BG : litSkin);
    faceGrad.addColorStop(0.72, isBlackout ? PALETTE.INK_BLACK : midSkin);
    faceGrad.addColorStop(1, PALETTE.INK_BLACK);
    ctx.fillStyle = faceGrad;
    ctx.fillRect(-80, -80, W + 160, H + 160);

    // Subtle warm under-lit bounce on cheek (keeps contrast high)
    if (!isBlackout) {
      drawGlow(ctx, 440, 960, 380, PALETTE.HEAT_ORANGE, 0.22 + sparkIntensity * 0.22);
    }

    // Cheekbone & nose-bridge cel shadow + sharp rim highlights
    const rimAlpha = isBlackout ? 0.2 : 0.72 + sparkIntensity * 0.28;
    ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.56);
    ctx.beginPath();
    ctx.moveTo(815, 380);
    ctx.quadraticCurveTo(790, 720, 860, 1120);
    ctx.lineTo(W + 80, 1120);
    ctx.lineTo(W + 80, 380);
    ctx.closePath();
    ctx.fill();

    // Nose bridge specular highlight
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, rimAlpha * 0.88);
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(820, 620);
    ctx.quadraticCurveTo(805, 810, 845, 995);
    ctx.stroke();

    // Lower cheek / zygomatic rim light
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_ORANGE, rimAlpha * 0.92);
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(70, 910);
    ctx.quadraticCurveTo(360, 985, 690, 920);
    ctx.stroke();
  });

  // Draw dominant ECU eye (orange ring diameter ~430px = ~40% of 1080px width)
  withCleanCtx(ctx, () => {
    const { cx, cy, ew, eh, irisR } = mainEye;

    // Thick expressive brow ridge
    ctx.fillStyle = PALETTE.HAIR_BLACK;
    ctx.beginPath();
    ctx.moveTo(cx - ew * 1.15, cy - eh - 52 + browDrop);
    ctx.quadraticCurveTo(cx - 20, cy - eh - 115 + browDrop, cx + ew * 1.1, cy - eh - 38 + browDrop);
    ctx.lineTo(cx + ew * 1.02, cy - eh + 6 + browDrop);
    ctx.quadraticCurveTo(cx - 20, cy - eh - 62 + browDrop, cx - ew * 1.05, cy - eh - 8 + browDrop);
    ctx.closePath();
    ctx.fill();

    // Sclera with warm bounce so eye silhouette pops against dark ink lid
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - ew, cy + 4);
    ctx.quadraticCurveTo(cx, cy - eh * 1.18, cx + ew, cy + 8);
    ctx.quadraticCurveTo(cx, cy + eh * 0.96, cx - ew, cy + 4);
    ctx.closePath();
    ctx.fillStyle = isBlackout
      ? PALETTE.INK_BLACK
      : mixHex(PALETTE.SYSTEM_SILVER, PALETTE.HEAT_AMBER, 0.35 + sparkIntensity * 0.35);
    ctx.fill();
    ctx.clip();

    // Subtle upper-lid shadow across sclera
    ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.28);
    ctx.fillRect(cx - ew - 10, cy - eh * 1.2, ew * 2 + 20, eh * 0.42);

    const ix = cx + 10;
    const iy = cy - 4;
    const ringR = irisR * 0.9; // diameter ~423px (~39.2% of 1080w; with glow >40%)

    if (!isBlackout) {
      const ringFlare = f <= 30 ? 1.3 : 1.0;
      drawGlow(ctx, ix, iy, irisR * 2.5, PALETTE.HEAT_ORANGE, Math.min(1, (0.72 + sparkIntensity * 0.28) * ringFlare));
      drawGlow(ctx, ix, iy, irisR * 1.25, PALETTE.HEAT_WHITE_HOT, Math.min(1, 0.45 + sparkIntensity * 0.38));

      // Dark iris disc
      ctx.fillStyle = PALETTE.INK_BLACK;
      ctx.beginPath();
      ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
      ctx.fill();

      // Blazing outer orange ring (~40% width)
      ctx.strokeStyle = PALETTE.HEAT_ORANGE;
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.arc(ix, iy, ringR, 0, Math.PI * 2);
      ctx.stroke();

      // White-hot inner ring filament
      ctx.strokeStyle = PALETTE.HEAT_WHITE_HOT;
      ctx.lineWidth = 8.5;
      ctx.beginPath();
      ctx.arc(ix, iy, ringR, 0, Math.PI * 2);
      ctx.stroke();

      // Inner tech ticks around ring
      ctx.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.75);
      ctx.lineWidth = 4;
      for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2 + t * 0.25;
        ctx.beginPath();
        ctx.moveTo(ix + Math.cos(ang) * (ringR - 22), iy + Math.sin(ang) * (ringR - 22));
        ctx.lineTo(ix + Math.cos(ang) * (ringR - 10), iy + Math.sin(ang) * (ringR - 10));
        ctx.stroke();
      }

      // Deep pupil
      ctx.fillStyle = PALETTE.ECLIPSE_BLACK;
      ctx.beginPath();
      ctx.arc(ix, iy, 62, 0, Math.PI * 2);
      ctx.fill();

      // Big bright spark reflection catchlights inside cornea
      const catchAlpha = Math.min(1, 0.85 + sparkIntensity * 0.15);
      ctx.fillStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, catchAlpha);
      ctx.beginPath();
      ctx.ellipse(ix - 48, iy + 58, 38 + sparkIntensity * 14, 22 + sparkIntensity * 10, -0.28, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hexToRgba(PALETTE.PURE_WHITE, catchAlpha);
      ctx.beginPath();
      ctx.arc(ix + 54, iy - 46, 16 + sparkIntensity * 6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = PALETTE.INK_BLACK;
      ctx.beginPath();
      ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Crisp anime upper lid & warm spark-lit lower lid rim
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - ew - 10, cy + 4);
    ctx.quadraticCurveTo(cx, cy - eh * 1.2, cx + ew + 10, cy + 8);
    ctx.stroke();

    ctx.lineWidth = 8;
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_ORANGE, isBlackout ? 0.18 : 0.65 + sparkIntensity * 0.35);
    ctx.beginPath();
    ctx.moveTo(cx - ew * 0.9, cy + 10);
    ctx.quadraticCurveTo(cx, cy + eh * 0.98, cx + ew * 0.9, cy + 10);
    ctx.stroke();
  });

  // Messy dark hair strands framing top & left edge (high-contrast silhouette)
  withCleanCtx(ctx, () => {
    ctx.fillStyle = PALETTE.HAIR_BLACK;
    ctx.beginPath();
    ctx.moveTo(-60, -60);
    ctx.lineTo(W + 60, -60);
    ctx.lineTo(W + 60, 440);
    ctx.lineTo(940, 390);
    ctx.lineTo(860, 560);
    ctx.lineTo(750, 370);
    ctx.lineTo(590, 520);
    ctx.lineTo(500, 340);
    ctx.lineTo(360, 510);
    ctx.lineTo(240, 360);
    ctx.lineTo(110, 540);
    ctx.lineTo(30, 420);
    ctx.lineTo(-60, 660);
    ctx.closePath();
    ctx.fill();
  });
}

function drawSparksFg(ctx, f, t, contactX, contactY, sparkIntensity, isBlackout) {
  if (isBlackout) return;
  const rng = mulberry32(hashSeed(101, 's01_sparks'));

  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';

    // Crisp white-orange spark burst in f0..f47 (high-contrast streaks + focused core so chip/iron remain legible)
    if (f <= 47) {
      const burstBoost = f <= 30 ? 1.2 : 0.85;
      drawGlow(ctx, contactX, contactY, 360 * Math.max(0.75, sparkIntensity), PALETTE.HEAT_ORANGE, Math.min(1, 0.72 * sparkIntensity * burstBoost));
      drawGlow(ctx, contactX, contactY, 190 * Math.max(0.75, sparkIntensity), PALETTE.HEAT_AMBER, Math.min(1, 0.68 * sparkIntensity * burstBoost));
      drawGlow(ctx, contactX, contactY, 95 * Math.max(0.75, sparkIntensity), PALETTE.HEAT_WHITE_HOT, Math.min(1, 0.92 * sparkIntensity * burstBoost));
    }

    // Incandescent spark fan on 1s right from f0
    const count = 115;
    for (let i = 0; i < count; i++) {
      const birth = i < 52 ? Math.floor((i / 52) * 14) - 6 : Math.floor(rng() * 34);
      const angle = -Math.PI * 0.96 + rng() * Math.PI * 0.92;
      const speed = 420 + rng() * 980;
      const life = 0.55 + rng() * 0.9;
      const localAge = (f - birth) / 30;
      if (localAge < 0 || localAge > life) continue;

      const u = localAge / life;
      const gravity = 320;
      const x = contactX + Math.cos(angle) * speed * localAge;
      const y = contactY + Math.sin(angle) * speed * localAge + 0.5 * gravity * localAge * localAge;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed + gravity * localAge;
      const len = Math.max(18, Math.hypot(vx, vy) * 0.052 * (1 - u * 0.35));
      const dirX = vx / Math.max(1, Math.hypot(vx, vy));
      const dirY = vy / Math.max(1, Math.hypot(vx, vy));
      const alpha = (1 - u) * (f <= 47 ? 1.0 : 0.72);

      ctx.strokeStyle = hexToRgba(u < 0.45 ? PALETTE.HEAT_WHITE_HOT : PALETTE.HEAT_ORANGE, alpha);
      ctx.lineWidth = (1 - u * 0.4) * (4.5 + rng() * 4.5);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - dirX * len, y - dirY * len);
      ctx.stroke();
    }

    // Residual downward embers (f50-f74) in lower third (1.6x fg)
    if (f >= 45) {
      const emberCount = 22;
      for (let i = 0; i < emberCount; i++) {
        const bx = 140 + rng() * 800;
        const by = 1220 + rng() * 380;
        const dt = (f - 45) / 30;
        const y = by + dt * (110 + rng() * 140);
        const x = bx + Math.sin(t * 4 + i * 1.7) * 16;
        const a = clamp01(1 - (y - 1240) / 680) * 0.88;
        ctx.fillStyle = hexToRgba(i % 3 === 0 ? PALETTE.HEAT_WHITE_HOT : PALETTE.HEAT_ORANGE, a);
        ctx.beginPath();
        ctx.arc(x, y, 2.5 + rng() * 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

export function draw(ctx, f, env) {
  const { fps, t } = env;
  const t01 = f / Math.max(1, meta.frames - 1);
  const zoom = pushIn(t01, 0.18, 'easeInOutQuad');
  const camY = lerp(55, -45, ease(t01, 'easeInOutQuad'));
  const isBlackout = f >= 48 && f <= 49;

  // Spark intensity curve: immediate hard burst f0-f30, sustained shower f31-f47, blackout f48-49, settle f50-f74
  let sparkIntensity = 0.25;
  if (f <= 30) {
    sparkIntensity = 0.95 + 0.2 * Math.sin(f * 1.4);
  } else if (f <= 47) {
    const burstU = (f - 31) / 16;
    sparkIntensity = 1.0 - burstU * 0.22 + 0.14 * Math.sin(f * 1.7);
  } else if (isBlackout) {
    sparkIntensity = 0;
  } else {
    sparkIntensity = lerp(0.45, 0.18, (f - 50) / 24);
  }

  withLogical1080(ctx, env, () => {
    // 1. Background (0.4x ink-dark)
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.fillRect(0, 0, W, H);

    withCameraTransform(ctx, W, H, { zoom, y: camY }, () => {
      // 3. Subject layer: Val's eyes + chip + soldering tip
      const sub = env.layer('subject');
      const sctx = sub.getContext('2d');
      sctx.save();
      if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);

      drawValDarkEyes(sctx, f, t, env, sparkIntensity, isBlackout);

      // Tiny exposed neural chip in lower third
      const chipX = 540;
      const chipY = 1390;
      burntChip.draw(sctx, {
        x: chipX,
        y: chipY,
        scale: 0.95,
        view: '3/4',
        state: f >= 11 ? 'smoking' : 'charred',
        t,
        seed: 101,
        light: { key: PALETTE.HEAT_ORANGE, keyDir: [0, -1], keyIntensity: 0.9, ambient: 0.08 },
      });

      // Micro-soldering tip seated onto chip pad right at f0..f10 for immediate spark burst
      const trembleX = Math.sin(f * 2.9) * 1.1;
      const trembleY = Math.cos(f * 3.4) * 1.1;
      const tipProgress = ease(clamp01(f / 6), 'easeOutCubic');
      const ironX = lerp(660, 618, tipProgress) + trembleX;
      const ironY = lerp(1310, 1345, tipProgress) + trembleY;
      solderingIron.draw(sctx, {
        x: ironX,
        y: ironY,
        scale: 1.25,
        rotation: -0.45,
        view: 'profile',
        state: isBlackout ? 'cold_worn' : 'hot_tip',
        t,
        seed: 102,
        light: { key: PALETTE.HEAT_ORANGE, keyDir: [-0.4, 0.8], keyIntensity: 0.95, ambient: 0.1 },
      });

      sctx.restore();
      ctx.drawImage(sub, 0, 0, W, H);

      // 4. Foreground 1.6x sparks & match-cut flare (f69-f74)
      const contactX = 540;
      const contactY = 1368;
      drawSparksFg(ctx, f, t, contactX, contactY, sparkIntensity, isBlackout);

      if (f >= 69) {
        const matchU = (f - 69) / 5;
        withCleanCtx(ctx, () => {
          ctx.globalCompositeOperation = 'lighter';
          drawGlow(ctx, 540, 420, 260 * (0.4 + matchU), PALETTE.HEAT_WHITE_HOT, 0.25 * matchU);
          drawGlow(ctx, 540, 1368, 220 * (0.5 + matchU), PALETTE.HEAT_ORANGE, 0.35 * matchU);
        });
      }
    });
  });
}
