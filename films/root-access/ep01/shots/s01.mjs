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
  // f0-f10: lower lids tighten 2 px; f11-f47: brow drops 1.5 px; f50-f74: locked unblinking
  const squintU = f <= 10 ? ease(f2 / 10, 'easeOutCubic') : 1;
  const lidTighten = squintU * 4.5;
  const browDrop = f >= 11 ? ease(Math.min(1, (f2 - 11) / 14), 'easeOutCubic') * 7.5 : 0;
  const breath = env.motion.breath(t2, { rate: 0.32, amp: 1.4 });
  const headTilt = f >= 10 ? ease(Math.min(1, (f2 - 10) / 22), 'easeOutCubic') * 0.045 : -0.02 * (1 - f2 / 10);

  const eyeY = 650 + breath.headY * 2.2;
  const eyes = [
    { cx: 345, cy: eyeY, dir: -1 },
    { cx: 735, cy: eyeY + 4, dir: 1 },
  ];

  // Deep shadow face silhouette (0.4x/1.0x dark ink base + strong warm spark rim so face & eyes pop on phone)
  withCleanCtx(ctx, () => {
    const faceGrad = ctx.createRadialGradient(540, 700, 90, 540, 720, 620);
    faceGrad.addColorStop(0, hexToRgba(PALETTE.SKIN_VAL_SHADOW, isBlackout ? 0.16 : 0.42 + sparkIntensity * 0.28));
    faceGrad.addColorStop(0.55, hexToRgba(PALETTE.RAIN_BG, 0.88));
    faceGrad.addColorStop(1, PALETTE.INK_BLACK);
    ctx.fillStyle = faceGrad;
    ctx.fillRect(0, 0, W, H);

    // Strong warm cheek, brow & nose-bridge rim light from below (motivated by hard solder spark burst)
    const rimAlpha = isBlackout ? 0.22 : 0.52 + sparkIntensity * 0.48;
    ctx.translate(540, 740);
    ctx.rotate(headTilt);
    ctx.translate(-540, -740);
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_ORANGE, rimAlpha);
    ctx.lineCap = 'round';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(190, 845);
    ctx.quadraticCurveTo(350, 895, 480, 838);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(600, 840);
    ctx.quadraticCurveTo(735, 895, 890, 840);
    ctx.stroke();

    // Nose bridge highlight
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, rimAlpha * 0.78);
    ctx.beginPath();
    ctx.moveTo(524, 670);
    ctx.quadraticCurveTo(514, 795, 530, 885);
    ctx.stroke();
  });

  // Draw both eyes (larger, high-contrast ECU)
  for (const e of eyes) {
    withCleanCtx(ctx, () => {
      const ew = 128;
      const eh = Math.max(26, 48 - lidTighten * 2.4);

      // Brow ridge
      ctx.fillStyle = PALETTE.HAIR_BLACK;
      ctx.beginPath();
      ctx.moveTo(e.cx - ew * 1.15, e.cy - 56 + browDrop);
      ctx.quadraticCurveTo(e.cx, e.cy - 88 + browDrop, e.cx + ew * 1.15, e.cy - 50 + browDrop);
      ctx.lineTo(e.cx + ew * 1.05, e.cy - 32 + browDrop);
      ctx.quadraticCurveTo(e.cx, e.cy - 66 + browDrop, e.cx - ew * 1.05, e.cy - 38 + browDrop);
      ctx.closePath();
      ctx.fill();

      // Sclera with subtle warm bounce so eye shape reads clearly against dark face
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(e.cx - ew, e.cy);
      ctx.quadraticCurveTo(e.cx, e.cy - eh * 1.15, e.cx + ew, e.cy + 2);
      ctx.quadraticCurveTo(e.cx, e.cy + eh * 0.92, e.cx - ew, e.cy);
      ctx.closePath();
      ctx.fillStyle = isBlackout ? PALETTE.INK_BLACK : mixHex(PALETTE.RAIN_BG, PALETTE.HEAT_AMBER, 0.14 + sparkIntensity * 0.14);
      ctx.fill();
      ctx.clip();

      // Iris & flaring glowing orange ring
      const ix = e.cx;
      const iy = e.cy - 2;
      const irisR = 56;

      if (!isBlackout) {
        const ringFlare = f <= 30 ? 1.25 : 1.0;
        drawGlow(ctx, ix, iy, irisR * 3.1, PALETTE.HEAT_ORANGE, Math.min(1, (0.62 + sparkIntensity * 0.35) * ringFlare));
        drawGlow(ctx, ix, iy, irisR * 1.4, PALETTE.HEAT_WHITE_HOT, Math.min(1, 0.38 + sparkIntensity * 0.35));

        ctx.fillStyle = PALETTE.INK_BLACK;
        ctx.beginPath();
        ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
        ctx.fill();

        // Outer orange ring flare
        ctx.strokeStyle = PALETTE.HEAT_ORANGE;
        ctx.lineWidth = 9.5;
        ctx.beginPath();
        ctx.arc(ix, iy, irisR * 0.72, 0, Math.PI * 2);
        ctx.stroke();

        // White-hot inner ring filament
        ctx.strokeStyle = PALETTE.HEAT_WHITE_HOT;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(ix, iy, irisR * 0.72, 0, Math.PI * 2);
        ctx.stroke();

        // Pupil
        ctx.fillStyle = PALETTE.ECLIPSE_BLACK;
        ctx.beginPath();
        ctx.arc(ix, iy, 15, 0, Math.PI * 2);
        ctx.fill();

        // Sharp spark reflection catchlight inside iris/cornea
        const catchAlpha = Math.min(1, 0.75 + sparkIntensity * 0.25);
        ctx.fillStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, catchAlpha);
        ctx.beginPath();
        ctx.ellipse(ix - 13, iy + 14, 11 + sparkIntensity * 6, 7 + sparkIntensity * 4, -0.25, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 2-frame blackout: ring snaps to INK_BLACK, faint sclera silhouette remains
        ctx.fillStyle = PALETTE.INK_BLACK;
        ctx.beginPath();
        ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Upper & lower cel ink lids + warm lower-lid rim light
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(e.cx - ew - 6, e.cy + 2);
      ctx.quadraticCurveTo(e.cx, e.cy - eh * 1.18, e.cx + ew + 6, e.cy + 3);
      ctx.stroke();

      ctx.lineWidth = 4.5;
      ctx.strokeStyle = hexToRgba(PALETTE.HEAT_ORANGE, isBlackout ? 0.16 : 0.45 + sparkIntensity * 0.42);
      ctx.beginPath();
      ctx.moveTo(e.cx - ew * 0.88, e.cy + 4);
      ctx.quadraticCurveTo(e.cx, e.cy + eh * 0.94, e.cx + ew * 0.88, e.cy + 4);
      ctx.stroke();
    });
  }

  // Messy dark hair strands framing brow (0.4x/1.0x silhouette)
  withCleanCtx(ctx, () => {
    ctx.fillStyle = PALETTE.HAIR_BLACK;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, 560);
    ctx.lineTo(860, 520);
    ctx.lineTo(790, 650);
    ctx.lineTo(730, 510);
    ctx.lineTo(575, 625);
    ctx.lineTo(525, 495);
    ctx.lineTo(435, 635);
    ctx.lineTo(355, 505);
    ctx.lineTo(210, 610);
    ctx.lineTo(140, 500);
    ctx.lineTo(0, 550);
    ctx.closePath();
    ctx.fill();
  });
}

function drawSparksFg(ctx, f, t, contactX, contactY, sparkIntensity, isBlackout) {
  if (isBlackout) return;
  const rng = mulberry32(hashSeed(101, 's01_sparks'));

  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';

    // Immediate hard bright spark burst right from f0..f47 (strongest f0..f30 for phone-readable hook)
    if (f <= 47) {
      const burstBoost = f <= 30 ? 1.15 : 0.9;
      drawGlow(ctx, contactX, contactY, 420 * sparkIntensity, PALETTE.HEAT_ORANGE, Math.min(1, 0.92 * sparkIntensity * burstBoost));
      drawGlow(ctx, contactX, contactY, 170 * sparkIntensity, PALETTE.HEAT_WHITE_HOT, Math.min(1, 1.0 * sparkIntensity * burstBoost));
    }

    // Incandescent spark fan on 1s right from f0 (pre-seeded initial burst f0..f30 + continuous shower)
    const count = 68;
    for (let i = 0; i < count; i++) {
      const birth = i < 28 ? Math.floor((i / 28) * 14) - 4 : Math.floor(rng() * 34);
      const angle = -Math.PI * 0.92 + rng() * Math.PI * 0.84;
      const speed = 340 + rng() * 720;
      const life = 0.55 + rng() * 0.85;
      const localAge = (f - birth) / 30;
      if (localAge < 0 || localAge > life) continue;

      const u = localAge / life;
      const gravity = 340;
      const x = contactX + Math.cos(angle) * speed * localAge;
      const y = contactY + Math.sin(angle) * speed * localAge + 0.5 * gravity * localAge * localAge;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed + gravity * localAge;
      const len = Math.max(12, Math.hypot(vx, vy) * 0.042 * (1 - u * 0.4));
      const dirX = vx / Math.max(1, Math.hypot(vx, vy));
      const dirY = vy / Math.max(1, Math.hypot(vx, vy));
      const alpha = (1 - u) * (f <= 47 ? 1.0 : 0.65);

      ctx.strokeStyle = hexToRgba(u < 0.38 ? PALETTE.HEAT_WHITE_HOT : PALETTE.HEAT_ORANGE, alpha);
      ctx.lineWidth = (1 - u * 0.45) * (3.5 + rng() * 3.5);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - dirX * len, y - dirY * len);
      ctx.stroke();
    }

    // Residual downward embers (f50-f74) in lower third (1.6x fg)
    if (f >= 45) {
      const emberCount = 18;
      for (let i = 0; i < emberCount; i++) {
        const bx = 180 + rng() * 720;
        const by = 1280 + rng() * 340;
        const dt = (f - 45) / 30;
        const y = by + dt * (110 + rng() * 140);
        const x = bx + Math.sin(t * 4 + i * 1.7) * 16;
        const a = clamp01(1 - (y - 1300) / 620) * 0.85;
        ctx.fillStyle = hexToRgba(i % 3 === 0 ? PALETTE.HEAT_WHITE_HOT : PALETTE.HEAT_ORANGE, a);
        ctx.beginPath();
        ctx.arc(x, y, 2.2 + rng() * 2.4, 0, Math.PI * 2);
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
