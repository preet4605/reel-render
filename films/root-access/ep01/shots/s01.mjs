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

  const eyeY = 670 + breath.headY * 2.2;
  const eyes = [
    { cx: 365, cy: eyeY, dir: -1 },
    { cx: 715, cy: eyeY + 4, dir: 1 },
  ];

  // Deep shadow face silhouette (0.4x/1.0x dark ink base + faint cheek rim so frame never dies to pure black)
  withCleanCtx(ctx, () => {
    const faceGrad = ctx.createRadialGradient(540, 740, 80, 540, 740, 560);
    faceGrad.addColorStop(0, hexToRgba(PALETTE.SKIN_VAL_SHADOW, isBlackout ? 0.14 : 0.28 + sparkIntensity * 0.2));
    faceGrad.addColorStop(0.55, hexToRgba(PALETTE.INK_BLACK, 0.92));
    faceGrad.addColorStop(1, PALETTE.INK_BLACK);
    ctx.fillStyle = faceGrad;
    ctx.fillRect(0, 0, W, H);

    // Faint warm cheek & nose-bridge rim light from below (motivated by solder spark)
    const rimAlpha = isBlackout ? 0.22 : 0.34 + sparkIntensity * 0.62;
    ctx.translate(540, 740);
    ctx.rotate(headTilt);
    ctx.translate(-540, -740);
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, rimAlpha);
    ctx.lineCap = 'round';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(220, 845);
    ctx.quadraticCurveTo(360, 885, 480, 840);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(600, 842);
    ctx.quadraticCurveTo(725, 888, 860, 840);
    ctx.stroke();

    // Nose bridge highlight
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_ORANGE, rimAlpha * 0.85);
    ctx.beginPath();
    ctx.moveTo(526, 700);
    ctx.quadraticCurveTo(516, 810, 530, 890);
    ctx.stroke();
  });

  // Draw both eyes
  for (const e of eyes) {
    withCleanCtx(ctx, () => {
      const ew = 108;
      const eh = Math.max(22, 42 - lidTighten * 2.5);

      // Brow ridge
      ctx.fillStyle = PALETTE.HAIR_BLACK;
      ctx.beginPath();
      ctx.moveTo(e.cx - ew * 1.15, e.cy - 52 + browDrop);
      ctx.quadraticCurveTo(e.cx, e.cy - 82 + browDrop, e.cx + ew * 1.15, e.cy - 46 + browDrop);
      ctx.lineTo(e.cx + ew * 1.05, e.cy - 30 + browDrop);
      ctx.quadraticCurveTo(e.cx, e.cy - 62 + browDrop, e.cx - ew * 1.05, e.cy - 36 + browDrop);
      ctx.closePath();
      ctx.fill();

      // Sclera in deep shadow
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(e.cx - ew, e.cy);
      ctx.quadraticCurveTo(e.cx, e.cy - eh * 1.15, e.cx + ew, e.cy + 2);
      ctx.quadraticCurveTo(e.cx, e.cy + eh * 0.9, e.cx - ew, e.cy);
      ctx.closePath();
      ctx.fillStyle = PALETTE.RAIN_BG;
      ctx.fill();
      ctx.clip();

      // Iris & glowing orange ring
      const ix = e.cx;
      const iy = e.cy - 2;
      const irisR = 46;

      if (!isBlackout) {
        drawGlow(ctx, ix, iy, irisR * 2.4, PALETTE.HEAT_ORANGE, 0.42 + sparkIntensity * 0.25);

        ctx.fillStyle = PALETTE.INK_BLACK;
        ctx.beginPath();
        ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
        ctx.fill();

        // Orange ring
        ctx.strokeStyle = PALETTE.HEAT_ORANGE;
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.arc(ix, iy, irisR * 0.72, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = PALETTE.HEAT_WHITE_HOT;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(ix, iy, irisR * 0.72, 0, Math.PI * 2);
        ctx.stroke();

        // Pupil
        ctx.fillStyle = PALETTE.ECLIPSE_BLACK;
        ctx.beginPath();
        ctx.arc(ix, iy, 13, 0, Math.PI * 2);
        ctx.fill();

        // Spark reflection catchlight inside iris/cornea
        const catchAlpha = 0.55 + sparkIntensity * 0.45;
        ctx.fillStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, catchAlpha);
        ctx.beginPath();
        ctx.ellipse(ix - 10, iy + 12, 8 + sparkIntensity * 5, 5 + sparkIntensity * 3, -0.25, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 2-frame blackout: ring snaps to INK_BLACK, faint sclera silhouette remains
        ctx.fillStyle = PALETTE.INK_BLACK;
        ctx.beginPath();
        ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Upper & lower cel ink lids
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(e.cx - ew - 6, e.cy + 2);
      ctx.quadraticCurveTo(e.cx, e.cy - eh * 1.18, e.cx + ew + 6, e.cy + 3);
      ctx.stroke();

      ctx.lineWidth = 3.5;
      ctx.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, isBlackout ? 0.14 : 0.25 + sparkIntensity * 0.3);
      ctx.beginPath();
      ctx.moveTo(e.cx - ew * 0.85, e.cy + 4);
      ctx.quadraticCurveTo(e.cx, e.cy + eh * 0.92, e.cx + ew * 0.85, e.cy + 4);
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

    // Core contact flash (f11-f47)
    if (f >= 10 && f <= 47) {
      drawGlow(ctx, contactX, contactY, 320 * sparkIntensity, PALETTE.HEAT_ORANGE, 0.85 * sparkIntensity);
      drawGlow(ctx, contactX, contactY, 120 * sparkIntensity, PALETTE.HEAT_WHITE_HOT, 0.98 * sparkIntensity);
    }

    // Incandescent spark fan on 1s (f11-f47) + residual embers drifting down (f48-f74)
    const count = 42;
    for (let i = 0; i < count; i++) {
      const birth = Math.floor(rng() * 26) + 10;
      const angle = -Math.PI * 0.88 + rng() * Math.PI * 0.76;
      const speed = 260 + rng() * 540;
      const life = 0.45 + rng() * 0.75;
      const localAge = (f - birth) / 30;
      if (localAge < 0 || localAge > life) continue;

      const u = localAge / life;
      const gravity = 380;
      const x = contactX + Math.cos(angle) * speed * localAge;
      const y = contactY + Math.sin(angle) * speed * localAge + 0.5 * gravity * localAge * localAge;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed + gravity * localAge;
      const len = Math.max(6, Math.hypot(vx, vy) * 0.028 * (1 - u * 0.5));
      const dirX = vx / Math.max(1, Math.hypot(vx, vy));
      const dirY = vy / Math.max(1, Math.hypot(vx, vy));
      const alpha = (1 - u) * (f <= 47 ? 0.95 : 0.65);

      ctx.strokeStyle = hexToRgba(u < 0.3 ? PALETTE.HEAT_WHITE_HOT : PALETTE.HEAT_ORANGE, alpha);
      ctx.lineWidth = (1 - u * 0.5) * (2.5 + rng() * 2.5);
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

  // Spark intensity curve: anticipation (f0-f10), burst (f11-f47), blackout (f48-49), settle (f50-f74)
  let sparkIntensity = 0.18;
  if (f <= 10) {
    sparkIntensity = lerp(0.05, 0.45, f / 10);
  } else if (f <= 47) {
    const burstU = (f - 11) / 36;
    sparkIntensity = 1.05 - burstU * 0.2 + 0.15 * Math.sin(f * 1.7);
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

      // Micro-soldering tip trembling 1 px (f0-f10) then seating onto chip pad
      const trembleX = f < 10 ? Math.sin(f * 2.9) * 1.2 : 0;
      const trembleY = f < 10 ? Math.cos(f * 3.4) * 1.2 : 0;
      const tipProgress = f < 10 ? ease(f / 10, 'easeOutCubic') : 1;
      const ironX = lerp(900, 622, tipProgress) + trembleX;
      const ironY = lerp(1200, 1345, tipProgress) + trembleY;
      solderingIron.draw(sctx, {
        x: ironX,
        y: ironY,
        scale: 1.15,
        rotation: -0.45,
        view: 'profile',
        state: isBlackout ? 'cold_worn' : 'hot_tip',
        t,
        seed: 102,
        light: { key: PALETTE.HEAT_ORANGE, keyDir: [-0.4, 0.8], keyIntensity: 0.85, ambient: 0.08 },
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
