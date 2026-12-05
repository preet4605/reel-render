/**
 * S05 (f300..f419, 120 f / 4.0 s) — Title · Series Sting
 * S04's light sliver snaps to #06080C; cyan circuit lines (#00E5FF) race inward (f0-f23);
 * 6-frame anticipation vacuum (f24-f29); ROOT ACCESS slams in on QTU snap zoom (f30-f33)
 * with orange ring flare behind "O"s; EP 01 · BASE CLOCK fades in below;
 * continuous cyan flow + ember drift; 2-frame title glitch at f66–f68.
 * Camera: QTU 3-frame snap zoom 1.00 -> 1.14 easeOutCubic at f27-f30, then 1.14 -> 1.16.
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

function drawCircuitTraces(ctx, f, t) {
  const traceU = clamp01(f / 23);
  const dimAntic = f >= 24 && f <= 29 ? 0.25 : 1.0;

  const paths = [
    [[40, 640], [220, 640], [270, 710], [420, 710]],
    [[1040, 660], [860, 660], [800, 740], [660, 740]],
    [[70, 1080], [240, 1080], [310, 990], [440, 990]],
    [[1010, 1050], [840, 1050], [770, 960], [640, 960]],
    [[180, 320], [180, 560], [310, 670], [450, 670]],
    [[900, 1380], [900, 1140], [770, 1020], [630, 1020]],
  ];

  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 0; i < paths.length; i++) {
      const pts = paths[i];
      ctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN, 0.72 * dimAntic);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) {
        const segStart = (k - 1) / (pts.length - 1);
        const segEnd = k / (pts.length - 1);
        if (traceU <= segStart) break;
        const localU = clamp01((traceU - segStart) / (segEnd - segStart));
        const px = lerp(pts[k - 1][0], pts[k][0], localU);
        const py = lerp(pts[k - 1][1], pts[k][1], localU);
        ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Continuous flowing pulse node after f30
      if (f >= 30) {
        const pulsePos = ((t * 1.3 + i * 0.23) % 1);
        const segIdx = Math.min(pts.length - 2, Math.floor(pulsePos * (pts.length - 1)));
        const segU = (pulsePos * (pts.length - 1)) - segIdx;
        const nx = lerp(pts[segIdx][0], pts[segIdx + 1][0], segU);
        const ny = lerp(pts[segIdx][1], pts[segIdx + 1][1], segU);
        drawGlow(ctx, nx, ny, 24, PALETTE.ROOT_CYAN_PALE, 0.75);
      }
    }
  });
}

function drawOrangeRingBehindOs(ctx, f, t, env) {
  if (f < 30) return;
  const f2 = env.kit.camera_fx.onTwos(f, 2);
  const t2 = f2 / env.fps;
  const flareU = f <= 36 ? 1 - (f - 30) / 6 : 0;
  const breathAlpha = 0.88 + 0.04 * Math.sin(t2 * 3.5);

  const cx = 425; // behind the "OO" in ROOT
  const cy = 838;
  const r = 116 + flareU * 14;

  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, cx, cy, r * 2.2, PALETTE.HEAT_ORANGE, 0.42 + flareU * 0.48);

    ctx.strokeStyle = hexToRgba(flareU > 0.4 ? PALETTE.HEAT_WHITE_HOT : PALETTE.HEAT_ORANGE, breathAlpha);
    ctx.lineWidth = 10 + flareU * 8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.65 * breathAlpha);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });
}

function drawEmbersFg(ctx, f, t) {
  if (f < 30) return;
  const rng = mulberry32(hashSeed(505, 's05_embers'));
  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 42; i++) {
      const bx = 80 + rng() * 920;
      const by = 320 + rng() * 1260;
      const speed = 90 + rng() * 130;
      const y = ((by - t * speed) % 1400) + 200;
      const x = bx + Math.sin(t * 2.6 + i) * 28;
      const r = 2.6 + rng() * 3.8;
      ctx.fillStyle = hexToRgba(i % 2 === 0 ? PALETTE.HEAT_ORANGE : PALETTE.ROOT_CYAN_PALE, 0.72);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function draw(ctx, f, env) {
  ensureFontsLoaded();
  const t = env.t;

  // QTU 3-frame snap zoom 1.00->1.14 at f27-f30, then continued eased push 1.14->1.36
  let zoom = 1.0;
  if (f >= 27 && f <= 30) {
    zoom = 1.0 + 0.14 * ease((f - 27) / 3, 'easeOutCubic');
  } else if (f > 30) {
    zoom = 1.14 + 0.22 * ease((f - 30) / 89, 'easeInOutQuad');
  }

  const isGlitch = f >= 66 && f <= 68;
  const glitchX = isGlitch ? (f % 2 === 0 ? -14 : 16) : 0;

  withLogical1080(ctx, env, () => {
    // 1. Pitch dark #06080C background
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.fillRect(0, 0, W, H);

    // Initial light sliver snap from S04 in f0-f4
    if (f < 5) {
      const a = 1 - f / 5;
      ctx.fillStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.5 * a);
      ctx.fillRect(140, 956, 800, 8);
    }

    withCameraTransform(ctx, W, H, { zoom, x: glitchX }, () => {
      // 0.4x Ring flare behind "O"s
      drawOrangeRingBehindOs(ctx, f, t, env);

      // 1.0x Cyan circuit traces
      drawCircuitTraces(ctx, f, t);

      // 1.0x Title slam at f30
      if (f >= 30) {
        const slamScale = f <= 33 ? lerp(1.12, 1.0, (f - 30) / 3) : 1.0;
        withCleanCtx(ctx, () => {
          ctx.translate(W * 0.5, 860);
          ctx.scale(slamScale, slamScale);

          drawGlow(ctx, 0, -10, 320, PALETTE.ROOT_CYAN, 0.25);

          drawSafeText(ctx, 'ROOT ACCESS', 0, 0, {
            s: 1,
            size: 98,
            bold: true,
            color: isGlitch ? PALETTE.ROOT_CYAN_PALE : PALETTE.SYSTEM_WHITE,
            strokeColor: PALETTE.INK_BLACK,
            strokeWidth: 10,
            align: 'center',
            baseline: 'alphabetic',
          });

          // Cyan circuit current sweep across letters on 1s + subtle pulse
          const sweepX = ((t * 520) % 1000) - 500;
          ctx.fillStyle = hexToRgba(PALETTE.ROOT_CYAN, 0.52);
          ctx.fillRect(sweepX, -68, 56, 74);

          // Subtitle fade-in (f42-f62) + slide up settle
          const subA = clamp01((f - 42) / 20);
          const subY = lerp(104, 86, ease(subA, 'easeOutCubic'));
          if (subA > 0.01) {
            ctx.globalAlpha = subA;
            drawSafeText(ctx, 'EP 01 · BASE CLOCK', 0, subY, {
              s: 1,
              size: 38,
              bold: true,
              color: PALETTE.HEAT_AMBER,
              strokeColor: PALETTE.INK_BLACK,
              strokeWidth: 6,
              align: 'center',
              baseline: 'alphabetic',
            });
          }
        });
      }

      // 1.6x Upward ember motes
      drawEmbersFg(ctx, f, t);
    });

    // 4. Impact flash at f30-f32 (HEAT_WHITE_HOT), respecting impactAllowed
    if (f >= 30 && f < 32 && env.kit.impact.impactAllowed([], f, env.fps)) {
      env.kit.impact.impactFrame(ctx, W, H, {
        mode: 'flash',
        flashColor: PALETTE.HEAT_WHITE_HOT,
        alpha: 0.78,
      });
    }
  });
}
