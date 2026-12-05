/**
 * S05 (f300..f419, 120 f / 4.0 s) — Title · Series Sting
 * Continuous ~11% push-in from f0; pulsing dark-cyan circuit background;
 * cyan circuit traces race in from frame edges with bright leading sparks (f0-f25);
 * traces converge and ignite "ROOT ACCESS" with impact frame + ring shockwave (f26-f27);
 * logo settles with overshoot (f28-f38) + orange ring flare behind "O"s;
 * "EP 01 · THE BASE CLOCK" types in (f38-f68); continuous cyan flow + ember drift;
 * 2-frame title glitch at f66-f68.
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
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S05',
  frames: 120,
  satsuei: 'title',
  captions: [],
};

const W = 1080;
const H = 1920;
const SUBTITLE_TEXT = 'EP 01 · THE BASE CLOCK';

const TRACE_PATHS = [
  [[0, 620], [190, 620], [260, 700], [430, 700]],
  [[1080, 650], [890, 650], [810, 735], [650, 735]],
  [[0, 1080], [220, 1080], [300, 990], [450, 990]],
  [[1080, 1045], [860, 1045], [780, 955], [630, 955]],
  [[170, 0], [170, 520], [305, 665], [460, 665]],
  [[910, 1920], [910, 1180], [775, 1020], [620, 1020]],
  [[0, 845], [160, 845], [235, 815], [385, 815]],
  [[1080, 845], [920, 845], [845, 875], [695, 875]],
];

function pointAlongPath(pts, u) {
  const segCount = pts.length - 1;
  const scaled = clamp01(u) * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localU = scaled - idx;
  return [
    lerp(pts[idx][0], pts[idx + 1][0], localU),
    lerp(pts[idx][1], pts[idx + 1][1], localU),
  ];
}

function drawPulsingBackground(ctx, f, t) {
  ctx.fillStyle = PALETTE.INK_BLACK;
  ctx.fillRect(0, 0, W, H);

  const chargeU = clamp01(f / 26);
  const pulse = 0.5 + 0.5 * Math.sin(t * 7.5);
  const centerAlpha = (0.14 + 0.1 * pulse) * (0.65 + 0.55 * chargeU);

  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, W * 0.5, 845, 520 + 80 * pulse, PALETTE.ROOT_CYAN_DIM, centerAlpha);
    drawGlow(ctx, W * 0.5, 845, 240 + 30 * pulse, PALETTE.ROOT_CYAN, centerAlpha * 0.55);

    // Subtle animated circuit grid lines so frame 0..25 has clear ambient life
    const gridAlpha = 0.045 + 0.03 * pulse;
    ctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN, gridAlpha);
    ctx.lineWidth = 1.5;
    const driftY = (t * 48) % 120;
    for (let y = -120 + driftY; y < H + 120; y += 120) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    for (let x = 90; x < W; x += 180) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
  });
}

function drawCircuitTraces(ctx, f, t) {
  // Draw-on from f0..f25 so traces race inward from frame edges
  const traceU = clamp01((f + 1) / 26);
  const igniteBoost = f >= 26 && f <= 34 ? 1.0 - (f - 26) / 8 : 0;

  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 0; i < TRACE_PATHS.length; i++) {
      const pts = TRACE_PATHS[i];

      const strokeTrace = (strokeStyle, lineWidth) => {
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = lineWidth;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < pts.length; k++) {
          const segStart = (k - 1) / (pts.length - 1);
          const segEnd = k / (pts.length - 1);
          if (traceU <= segStart) break;
          const localU = clamp01((traceU - segStart) / (segEnd - segStart));
          ctx.lineTo(
            lerp(pts[k - 1][0], pts[k][0], localU),
            lerp(pts[k - 1][1], pts[k][1], localU),
          );
        }
        ctx.stroke();
      };

      // Bright outer cyan glow + crisp pale core so traces read clearly on a phone
      strokeTrace(hexToRgba(PALETTE.ROOT_CYAN, 0.42 + igniteBoost * 0.35), 11);
      strokeTrace(hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.9 + igniteBoost * 0.1), 4.5);

      // Leading spark head during draw-on (f0..f25)
      if (f < 26) {
        const [sx, sy] = pointAlongPath(pts, traceU);
        drawGlow(ctx, sx, sy, 48, PALETTE.ROOT_CYAN, 0.95);
        drawGlow(ctx, sx, sy, 18, PALETTE.PURE_WHITE, 1.0);

        // Trailing spark flecks behind the leading head
        for (let s = 1; s <= 3; s++) {
          const trailU = clamp01(traceU - s * 0.045);
          const [tx, ty] = pointAlongPath(pts, trailU);
          ctx.fillStyle = hexToRgba(PALETTE.PURE_WHITE, 0.85 - s * 0.22);
          ctx.beginPath();
          ctx.arc(tx, ty, 5.5 - s * 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Continuous flowing energy pulse nodes after ignition
        const pulsePos = (t * 1.45 + i * 0.19) % 1;
        const [nx, ny] = pointAlongPath(pts, pulsePos);
        drawGlow(ctx, nx, ny, 30, PALETTE.ROOT_CYAN_PALE, 0.88);
        drawGlow(ctx, nx, ny, 11, PALETTE.PURE_WHITE, 0.95);
      }
    }
  });
}

function drawShockwaveRing(ctx, f) {
  if (f < 26 || f > 46) return;
  const u = clamp01((f - 26) / 20);
  const eased = ease(u, 'easeOutCubic');
  const r = lerp(48, 760, eased);
  const alpha = (1 - u) * 0.92;

  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, W * 0.5, 845, r * 0.55, PALETTE.ROOT_CYAN, alpha * 0.45);

    ctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, alpha);
    ctx.lineWidth = lerp(22, 3, eased);
    ctx.beginPath();
    ctx.arc(W * 0.5, 845, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, alpha * 0.85);
    ctx.lineWidth = lerp(9, 1.5, eased);
    ctx.beginPath();
    ctx.arc(W * 0.5, 845, r * 0.84, 0, Math.PI * 2);
    ctx.stroke();
  });
}

function drawOrangeRingBehindOs(ctx, f, t, env) {
  if (f < 26) return;
  const f2 = env.kit.camera_fx.onTwos(f, 2);
  const t2 = f2 / env.fps;
  const flareU = f <= 34 ? 1 - (f - 26) / 8 : 0;
  const breathAlpha = 0.9 + 0.06 * Math.sin(t2 * 3.5);

  const cx = 425; // behind the "OO" in ROOT
  const cy = 838;
  const r = 118 + flareU * 18;

  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, cx, cy, r * 2.4, PALETTE.HEAT_ORANGE, 0.52 + flareU * 0.45);

    ctx.strokeStyle = hexToRgba(flareU > 0.35 ? PALETTE.HEAT_WHITE_HOT : PALETTE.HEAT_ORANGE, breathAlpha);
    ctx.lineWidth = 11 + flareU * 9;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.72 * breathAlpha);
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });
}

function drawEmbersFg(ctx, f, t) {
  if (f < 26) return;
  const rng = mulberry32(hashSeed(505, 's05_embers'));
  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 46; i++) {
      const bx = 70 + rng() * 940;
      const by = 280 + rng() * 1340;
      const speed = 95 + rng() * 145;
      const y = ((by - t * speed) % 1440) + 180;
      const x = bx + Math.sin(t * 2.8 + i) * 30;
      const r = 2.8 + rng() * 4.2;
      ctx.fillStyle = hexToRgba(i % 2 === 0 ? PALETTE.HEAT_ORANGE : PALETTE.ROOT_CYAN_PALE, 0.82);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function logoOvershootScale(f) {
  if (f < 26) return 1.0;
  if (f <= 31) {
    // Slam in from 1.22 -> 0.94
    return lerp(1.22, 0.94, ease((f - 26) / 5, 'easeOutCubic'));
  }
  if (f <= 38) {
    // Rebound 0.94 -> 1.00
    return lerp(0.94, 1.0, ease((f - 31) / 7, 'easeInOutQuad'));
  }
  return 1.0;
}

export function draw(ctx, f, env) {
  ensureFontsLoaded();
  const t = env.t;

  // Continuous ~11% slow push-in across the whole shot (1.00 -> 1.11)
  const baseZoom = 1.0 + 0.11 * ease(clamp01(f / 119), 'easeInOutQuad');
  const hitKick = f >= 26 && f <= 32 ? 0.03 * (1 - (f - 26) / 6) : 0;
  const zoom = baseZoom + hitKick;

  const isGlitch = f >= 66 && f <= 68;
  const glitchX = isGlitch ? (f % 2 === 0 ? -14 : 16) : 0;

  withLogical1080(ctx, env, () => {
    // 1. Pulsing dark-cyan background from frame 0
    drawPulsingBackground(ctx, f, t);

    // Initial light sliver snap from S04 into center (f0..f5)
    if (f < 6) {
      const u = f / 5;
      const w = lerp(820, 60, u);
      const a = 1 - u * 0.75;
      ctx.fillStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.75 * a);
      ctx.fillRect((W - w) * 0.5, 842, w, 10);
      drawGlow(ctx, W * 0.5, 845, 90, PALETTE.HEAT_WHITE_HOT, 0.5 * a);
    }

    withCameraTransform(ctx, W, H, { zoom, x: glitchX }, () => {
      // 0.4x Ring flare behind "O"s
      drawOrangeRingBehindOs(ctx, f, t, env);

      // 1.0x Cyan circuit traces + leading sparks
      drawCircuitTraces(ctx, f, t);

      // Expanding ignition shockwave ring (f26..f46)
      drawShockwaveRing(ctx, f);

      // 1.0x Title ignition at f26 with overshoot settle
      if (f >= 26) {
        const slamScale = logoOvershootScale(f);
        withCleanCtx(ctx, () => {
          ctx.translate(W * 0.5, 860);
          ctx.scale(slamScale, slamScale);

          drawGlow(ctx, 0, -14, 380, PALETTE.ROOT_CYAN, 0.44);
          drawGlow(ctx, 0, -14, 210, PALETTE.PURE_WHITE, 0.18);

          drawSafeText(ctx, 'ROOT ACCESS', 0, 0, {
            s: 1,
            size: 102,
            bold: true,
            color: isGlitch ? PALETTE.ROOT_CYAN_PALE : PALETTE.PURE_WHITE,
            strokeColor: PALETTE.INK_BLACK,
            strokeWidth: 12,
            align: 'center',
            baseline: 'alphabetic',
          });

          // Cyan circuit current sweep across letters
          const sweepX = ((t * 560) % 1000) - 500;
          ctx.fillStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.55);
          ctx.fillRect(sweepX, -72, 60, 78);

          // Subtitle "EP 01 · THE BASE CLOCK" types in f38..f68
          if (f >= 38) {
            const typeU = clamp01((f - 38) / 30);
            const charCount = Math.max(1, Math.ceil(typeU * SUBTITLE_TEXT.length));
            const typed = SUBTITLE_TEXT.slice(0, charCount);
            const showCursor = f < 72 && Math.floor(f / 3) % 2 === 0;
            const displaySub = showCursor && charCount < SUBTITLE_TEXT.length ? `${typed}_` : typed;
            const subY = lerp(98, 86, ease(clamp01((f - 38) / 14), 'easeOutCubic'));

            drawGlow(ctx, 0, subY - 12, 220, PALETTE.HEAT_AMBER, 0.28);
            drawSafeText(ctx, displaySub, 0, subY, {
              s: 1,
              size: 40,
              bold: true,
              color: PALETTE.HEAT_AMBER,
              strokeColor: PALETTE.INK_BLACK,
              strokeWidth: 7,
              align: 'center',
              baseline: 'alphabetic',
            });
          }
        });
      }

      // 1.6x Upward ember motes
      drawEmbersFg(ctx, f, t);
    });
  });

  // 4. Impact flash at f26-f27 (outside withLogical1080 so env.w/env.h match canvas pixels)
  if (f === 26 && env.kit.impact.impactAllowed([], f, env.fps)) {
    env.kit.impact.impactFrame(ctx, env.w, env.h, {
      style: 'white',
      focus: { x: env.w * 0.5, y: env.h * 0.44 },
      frame: f,
      seed: env.seed ?? 505,
    });
  } else if (f === 27 && env.kit.impact.impactAllowed([26], f, env.fps)) {
    withCleanCtx(ctx, () => {
      ctx.fillStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.72);
      ctx.fillRect(0, 0, env.w, env.h);
    });
  }
}
