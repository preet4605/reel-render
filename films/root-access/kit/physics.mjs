/**
 * physics.mjs — Pure, stateless anime secondary-motion & environmental physics VFX
 * for ROOT ACCESS (1080×1920 logical canvas, 30 fps).
 *
 * Every function is deterministic and depends only on `(time/frame, inputs, seed)` so
 * frames can render out of order in parallel cloud jobs without mutable state.
 */

import {
  clamp,
  clamp01,
  easeOutCubic,
  hashSeed,
  hexToRgba,
  lerp,
  mulberry32,
  withCleanCtx,
} from '../assets/core.mjs';
import { PALETTE } from '../assets/palette.mjs';

const TWO_PI = Math.PI * 2;
const DEFAULT_FPS = 30;

/**
 * Compute a smooth, deterministic gusty wind vector at time `t`.
 * Combines a seeded multi-sine gust envelope with slight directional flutter.
 *
 * Use when: driving `chainPose`, `cloth`, or atmospheric particles with coherent
 * gusts that vary smoothly across frames.
 *
 * @param {number} t - Time in seconds.
 * @param {{ dir?: number, strength?: number, gustSeed?: number }} [opts]
 *   - `dir`: Wind direction in radians (0 = +X right, Math.PI/2 = +Y down).
 *   - `strength`: Overall wind magnitude multiplier (0 returns `{ x: 0, y: 0 }`).
 *   - `gustSeed`: Deterministic seed for gust phase and flutter.
 * @returns {{ x: number, y: number }} Wind vector.
 */
export function wind(t, { dir = 0, strength = 1, gustSeed = 1 } = {}) {
  if (!strength) return { x: 0, y: 0 };

  const rng = mulberry32(hashSeed(gustSeed, 'wind_gust'));
  const p1 = rng() * TWO_PI;
  const p2 = rng() * TWO_PI;
  const p3 = rng() * TWO_PI;
  const p4 = rng() * TWO_PI;

  const envelope =
    0.55 +
    0.45 * (0.65 * Math.sin(t * 0.65 * TWO_PI + p1) + 0.35 * Math.sin(t * 1.25 * TWO_PI + p2));
  const surge = 0.15 * Math.sin(t * 2.1 * TWO_PI + p4);
  const flutter = 0.25 * Math.sin(t * 2.8 * TWO_PI + p3) + 0.12 * Math.sin(t * 4.6 * TWO_PI + p4);

  const angle = dir + flutter * 0.22;
  const mag = strength * (envelope + surge);

  return {
    x: Math.cos(angle) * mag,
    y: Math.sin(angle) * mag,
  };
}

/**
 * Compute a bending, follow-through chain of points (e.g., hair lock, coat tail, scarf, cable)
 * using a stateless lag-convolved spring per joint with growing delay and gain toward the tip.
 * Each segment is renormalized to exact `segLen`.
 *
 * Use when: animating multi-segment hair locks, scarves, coat tails, or cables that must
 * bend and whip with follow-through rather than swinging as a single rigid piece.
 *
 * @param {number} t - Current time in seconds.
 * @param {{
 *   anchor?: { x: number, y: number },
 *   anchorMotion?: (t: number) => { x: number, y: number },
 *   segments?: number,
 *   segLen?: number,
 *   stiffness?: number,
 *   damping?: number,
 *   gravity?: number,
 *   wind?: { dir?: number, strength?: number, gustSeed?: number } | { x: number, y: number },
 *   seed?: number,
 * }} [opts]
 * @returns {Array<{ x: number, y: number }>} Array of `segments + 1` points `{ x, y }`.
 */
export function chainPose(t, opts = {}) {
  const {
    anchor = { x: 0, y: 0 },
    anchorMotion,
    segments = 6,
    segLen = 18,
    stiffness = 0.6,
    damping = 0.35,
    gravity = 1,
    wind: windOpt,
    seed = 1,
  } = opts;

  const n = Math.max(1, Math.round(segments));
  const lenTarget = Math.max(0.01, segLen);
  const hasMotion = typeof anchorMotion === 'function';
  const baseAnchor = hasMotion ? anchorMotion(t) : anchor;

  const stiff = clamp(stiffness, 0.05, 3.0);
  const flex = 1 / (0.35 + stiff);
  const zeta = clamp(damping, 0.05, 0.95);
  const freq = 2.0 + stiff * 2.2;
  const omega0 = TWO_PI * freq;
  const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);

  const dt = 1 / DEFAULT_FPS;
  const samples = 18;
  const delayStepsPerJoint = 0.85;
  const maxShift = Math.ceil(n * delayStepsPerJoint);

  // Sample anchorMotion once into a shared history buffer so cost is O(samples + n * samples).
  let velX = null;
  let velY = null;
  if (hasMotion) {
    const totalPts = samples + maxShift + 2;
    const histX = new Float64Array(totalPts);
    const histY = new Float64Array(totalPts);
    for (let k = 0; k < totalPts; k++) {
      const p = anchorMotion(t - k * dt);
      histX[k] = p.x;
      histY[k] = p.y;
    }
    velX = new Float64Array(samples + maxShift + 1);
    velY = new Float64Array(samples + maxShift + 1);
    for (let k = 0; k < samples + maxShift + 1; k++) {
      velX[k] = (histX[k] - histX[k + 1]) / dt;
      velY[k] = (histY[k] - histY[k + 1]) / dt;
    }
  }

  // Precompute spring kernel weights.
  const kernel = new Float64Array(samples);
  let kernelNorm = 0;
  for (let k = 1; k <= samples; k++) {
    const lag = k * dt;
    const h = Math.exp(-zeta * omega0 * lag) * Math.sin(omegaD * lag);
    kernel[k - 1] = h;
    kernelNorm += Math.abs(h);
  }
  if (kernelNorm <= 1e-6) kernelNorm = 1;

  // Evaluate wind vector if provided.
  let wx = 0;
  let wy = 0;
  if (windOpt) {
    if (typeof windOpt.x === 'number' && typeof windOpt.y === 'number') {
      wx = windOpt.x;
      wy = windOpt.y;
    } else {
      const wv = wind(t, windOpt);
      wx = wv.x;
      wy = wv.y;
    }
  }

  const rng = mulberry32(hashSeed(seed, 'chain_pose'));
  const phaseBase = rng() * TWO_PI;

  const lagX = new Float64Array(n + 1);
  const lagY = new Float64Array(n + 1);

  if (velX && velY) {
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      const shift = Math.min(maxShift, Math.round((i - 1) * delayStepsPerJoint));
      const gain = (0.14 + 0.24 * u) * flex * (1 + 0.25 * u);
      let sx = 0;
      let sy = 0;
      for (let k = 0; k < samples; k++) {
        const h = kernel[k];
        sx += -velX[k + shift] * h;
        sy += -velY[k + shift] * h;
      }
      lagX[i] = (sx / kernelNorm) * gain;
      lagY[i] = (sy / kernelNorm) * gain;
    }
  }

  const pts = [{ x: baseAnchor.x, y: baseAnchor.y }];
  const gravWeight = gravity * lenTarget * 1.15;
  const windMag = Math.hypot(wx, wy);
  const motionMag = Math.hypot(lagX[n], lagY[n]);
  const flutterActive = clamp01(windMag * 0.6 + motionMag * 0.03);
  const maxBend = (35 * Math.PI) / 180;
  let prevAngle = gravity >= 0 ? Math.PI / 2 : -Math.PI / 2;

  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const windGain = lenTarget * (0.45 + 0.55 * u) * flex;
    const flutter =
      flutterActive * lenTarget * 0.08 * Math.sin(t * 4.2 * TWO_PI + phaseBase + i * 0.7);

    let dx = (lagX[i] - lagX[i - 1]) + wx * windGain + flutter;
    let dy = gravWeight + (lagY[i] - lagY[i - 1]) + wy * windGain;

    const dist = Math.hypot(dx, dy);
    if (dist < 1e-6) {
      dx = Math.cos(prevAngle);
      dy = Math.sin(prevAngle);
    } else {
      let angle = Math.atan2(dy, dx);
      let diff = angle - prevAngle;
      while (diff > Math.PI) diff -= TWO_PI;
      while (diff < -Math.PI) diff += TWO_PI;
      if (diff > maxBend) diff = maxBend;
      else if (diff < -maxBend) diff = -maxBend;
      angle = prevAngle + diff;
      dx = Math.cos(angle);
      dy = Math.sin(angle);
      prevAngle = angle;
    }

    const prev = pts[i - 1];
    pts.push({
      x: prev.x + dx * lenTarget,
      y: prev.y + dy * lenTarget,
    });
  }

  return pts;
}

/**
 * Draw a tapered anime ribbon (hair lock, coat tail, scarf, cable) through `chainPose` points
 * using smooth quadratic curves and an optional ink outline.
 *
 * Use when: rendering any `chainPose` output as a clean cel-shaded silhouette.
 *
 * @param {CanvasRenderingContext2D} ctx - Target 2D context.
 * @param {Array<{ x: number, y: number }>} points - Chain points from `chainPose`.
 * @param {{
 *   widthStart?: number,
 *   widthEnd?: number,
 *   color?: string,
 *   outline?: string | null,
 * }} [opts]
 */
export function drawStrand(
  ctx,
  points,
  {
    widthStart = 12,
    widthEnd = 2,
    color = PALETTE.HAIR_BLACK,
    outline = PALETTE.INK_BLACK,
  } = {},
) {
  if (!Array.isArray(points) || points.length < 2) return;

  const n = points.length;
  const left = new Array(n);
  const right = new Array(n);

  for (let i = 0; i < n; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const tLen = Math.hypot(tx, ty);
    if (tLen < 1e-6) {
      tx = 0;
      ty = 1;
    } else {
      tx /= tLen;
      ty /= tLen;
    }
    const nx = -ty;
    const ny = tx;
    const u = i / (n - 1);
    const hw = lerp(widthStart, widthEnd, u) * 0.5;
    left[i] = { x: points[i].x + nx * hw, y: points[i].y + ny * hw };
    right[i] = { x: points[i].x - nx * hw, y: points[i].y - ny * hw };
  }

  withCleanCtx(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(left[0].x, left[0].y);

    for (let i = 1; i < n - 1; i++) {
      const mx = (left[i].x + left[i + 1].x) * 0.5;
      const my = (left[i].y + left[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(left[i].x, left[i].y, mx, my);
    }
    ctx.lineTo(left[n - 1].x, left[n - 1].y);

    // Tapered tip cap
    const tip = points[n - 1];
    ctx.lineTo(tip.x, tip.y);
    ctx.lineTo(right[n - 1].x, right[n - 1].y);

    for (let i = n - 2; i >= 1; i--) {
      const mx = (right[i].x + right[i - 1].x) * 0.5;
      const my = (right[i].y + right[i - 1].y) * 0.5;
      ctx.quadraticCurveTo(right[i].x, right[i].y, mx, my);
    }
    ctx.lineTo(right[0].x, right[0].y);
    ctx.closePath();

    ctx.fillStyle = color;
    ctx.fill();

    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = clamp(widthStart * 0.14, 1.5, 3.5);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  });
}

/**
 * Simulate a hanging cloth panel (rag, banner, coat panel) as a 2D grid of points
 * built from columns of `chainPose` with horizontal neighbour coupling.
 *
 * Use when: animating a banner, duster panel, or hanging rag in wind or body motion.
 *
 * @param {number} t - Current time in seconds.
 * @param {{
 *   topLeft?: { x: number, y: number },
 *   width?: number,
 *   height?: number,
 *   cols?: number,
 *   rows?: number,
 *   anchorMotion?: (t: number) => { x: number, y: number },
 *   wind?: { dir?: number, strength?: number, gustSeed?: number } | { x: number, y: number },
 *   seed?: number,
 * }} [opts]
 * @returns {Array<Array<{ x: number, y: number }>>} Grid `grid[row][col]` of points.
 */
export function cloth(t, opts = {}) {
  const {
    topLeft = { x: 0, y: 0 },
    width = 120,
    height = 180,
    cols = 6,
    rows = 8,
    anchorMotion,
    wind: windOpt,
    seed = 1,
  } = opts;

  const cCount = Math.max(2, Math.round(cols));
  const rCount = Math.max(2, Math.round(rows));
  const segLen = height / (rCount - 1);
  const colDx = width / (cCount - 1);
  const hasMotion = typeof anchorMotion === 'function';
  const tl = hasMotion ? anchorMotion(t) : topLeft;

  const columns = new Array(cCount);
  for (let c = 0; c < cCount; c++) {
    const offsetX = c * colDx;
    const colAnchor = { x: tl.x + offsetX, y: tl.y };
    const colMotion = hasMotion
      ? (tt) => {
          const p = anchorMotion(tt);
          return { x: p.x + offsetX, y: p.y };
        }
      : undefined;

    columns[c] = chainPose(t, {
      anchor: colAnchor,
      anchorMotion: colMotion,
      segments: rCount - 1,
      segLen,
      stiffness: 0.48,
      damping: 0.34,
      gravity: 1,
      wind: windOpt,
      seed: hashSeed(seed, 'cloth_col', c),
    });
  }

  // Transpose to grid[row][col].
  const grid = Array.from({ length: rCount }, (_, r) =>
    Array.from({ length: cCount }, (__, c) => ({
      x: columns[c][r].x,
      y: columns[c][r].y,
    })),
  );

  // Horizontal neighbour coupling passes (keep top row r=0 pinned).
  for (let pass = 0; pass < 2; pass++) {
    for (let r = 1; r < rCount; r++) {
      for (let c = 0; c < cCount; c++) {
        let sumX = 0;
        let sumY = 0;
        let cnt = 0;
        if (c > 0) {
          sumX += grid[r][c - 1].x + colDx;
          sumY += grid[r][c - 1].y;
          cnt++;
        }
        if (c < cCount - 1) {
          sumX += grid[r][c + 1].x - colDx;
          sumY += grid[r][c + 1].y;
          cnt++;
        }
        if (cnt > 0) {
          grid[r][c].x = lerp(grid[r][c].x, sumX / cnt, 0.24);
          grid[r][c].y = lerp(grid[r][c].y, sumY / cnt, 0.24);
        }

        // Re-enforce vertical segment length from row above.
        const above = grid[r - 1][c];
        const dx = grid[r][c].x - above.x;
        const dy = grid[r][c].y - above.y;
        const d = Math.hypot(dx, dy);
        if (d > 1e-6) {
          grid[r][c].x = above.x + (dx / d) * segLen;
          grid[r][c].y = above.y + (dy / d) * segLen;
        }
      }
    }
  }

  // Travelling pleat convergence and per-column hem wave so fabric reads as folded cloth.
  const clothRng = mulberry32(hashSeed(seed, 'cloth_wave'));
  const wavePhase = clothRng() * TWO_PI;
  let windMag = 0;
  if (windOpt) {
    const wv =
      typeof windOpt.x === 'number' && typeof windOpt.y === 'number'
        ? windOpt
        : wind(t, windOpt);
    windMag = Math.hypot(wv.x, wv.y);
  }
  const billowScale = clamp(0.45 + windMag * 0.55, 0.45, 1.35);

  for (let r = 1; r < rCount; r++) {
    const u = r / (rCount - 1);
    for (let c = 0; c < cCount; c++) {
      const pleat = Math.sin(t * 4.2 + c * 1.55 - u * 1.5 + wavePhase);
      const hemWave = Math.cos(t * 3.1 + c * 1.7 + wavePhase * 0.7);
      grid[r][c].x += pleat * colDx * 0.34 * u * billowScale;
      grid[r][c].y += hemWave * segLen * 0.42 * u * billowScale;
    }
  }

  return grid;
}

/**
 * Draw a cloth grid from `cloth()` with anime cel-shading: folds where neighbouring
 * columns converge are shaded darker, with a crisp outer ink outline.
 *
 * Use when: rendering a `cloth()` simulation as a flat-shaded anime fabric panel.
 *
 * @param {CanvasRenderingContext2D} ctx - Target 2D context.
 * @param {Array<Array<{ x: number, y: number }>>} grid - Grid from `cloth()`.
 * @param {{ fill?: string, shade?: string, outline?: string | null }} [opts]
 */
export function drawCloth(
  ctx,
  grid,
  {
    fill = PALETTE.SER_JACKET,
    shade = PALETTE.SER_JACKET_SHADOW,
    outline = PALETTE.INK_BLACK,
  } = {},
) {
  if (!Array.isArray(grid) || grid.length < 2 || !Array.isArray(grid[0]) || grid[0].length < 2) {
    return;
  }

  const rCount = grid.length;
  const cCount = grid[0].length;
  const restDx = new Float64Array(cCount - 1);
  for (let c = 0; c < cCount - 1; c++) {
    restDx[c] = Math.max(
      1,
      Math.hypot(grid[0][c + 1].x - grid[0][c].x, grid[0][c + 1].y - grid[0][c].y),
    );
  }

  withCleanCtx(ctx, () => {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    for (let r = 0; r < rCount - 1; r++) {
      for (let c = 0; c < cCount - 1; c++) {
        const p00 = grid[r][c];
        const p01 = grid[r][c + 1];
        const p11 = grid[r + 1][c + 1];
        const p10 = grid[r + 1][c];

        const topSpan = Math.hypot(p01.x - p00.x, p01.y - p00.y);
        const botSpan = Math.hypot(p11.x - p10.x, p11.y - p10.y);
        const avgSpan = (topSpan + botSpan) * 0.5;
        const isFold = avgSpan < restDx[c] * 0.92;
        const quadColor = isFold ? shade : fill;

        ctx.beginPath();
        ctx.moveTo(p00.x, p00.y);
        ctx.lineTo(p01.x, p01.y);
        ctx.lineTo(p11.x, p11.y);
        ctx.lineTo(p10.x, p10.y);
        ctx.closePath();
        ctx.fillStyle = quadColor;
        ctx.fill();
        ctx.strokeStyle = quadColor;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(grid[0][0].x, grid[0][0].y);
      for (let c = 1; c < cCount; c++) ctx.lineTo(grid[0][c].x, grid[0][c].y);
      for (let r = 1; r < rCount; r++) ctx.lineTo(grid[r][cCount - 1].x, grid[r][cCount - 1].y);
      for (let c = cCount - 2; c >= 0; c--) ctx.lineTo(grid[rCount - 1][c].x, grid[rCount - 1][c].y);
      for (let r = rCount - 2; r >= 0; r--) ctx.lineTo(grid[r][0].x, grid[r][0].y);
      ctx.closePath();
      ctx.stroke();
    }
  });
}

/**
 * Draw an anime puddle splash (ballistic droplet crown + 2–3 perspective-flattened ripples).
 * Lasts 18 frames starting at `at`; draws nothing before `at` or at/after `at + 18`.
 *
 * Use when: a footstep (e.g. Iden's armoured step) or falling object hits a puddle.
 *
 * @param {CanvasRenderingContext2D} ctx - Target 2D context.
 * @param {{
 *   x: number,
 *   y: number,
 *   frame: number,
 *   at: number,
 *   size?: number,
 *   seed?: number,
 *   color?: string,
 * }} opts
 */
export function splash(ctx, { x, y, frame, at, size = 1, seed = 1, color = PALETTE.RAIN_FROZEN } = {}) {
  const DURATION = 18;
  const dt = frame - at;
  if (dt < 0 || dt >= DURATION) return;

  const u = dt / DURATION;
  const t = dt / DEFAULT_FPS;
  const s = Math.max(0.1, size);
  const rng = mulberry32(hashSeed(seed, 'splash', Math.round(x), Math.round(y)));

  withCleanCtx(ctx, () => {
    // 1. Expanding perspective-flattened puddle ripples (3 rings).
    for (let r = 0; r < 3; r++) {
      const delay = r * 2.5;
      const rdt = dt - delay;
      if (rdt < 0 || rdt >= DURATION - delay) continue;
      const ru = rdt / (DURATION - delay);
      const rx = (18 + r * 14 + 54 * easeOutCubic(ru)) * s;
      const ry = rx * 0.32;
      const alpha = (1 - ru) * (0.75 - r * 0.15);

      ctx.strokeStyle = hexToRgba(color, alpha);
      ctx.lineWidth = Math.max(1.2, (2.6 - ru * 1.4) * s);
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, TWO_PI);
      ctx.stroke();
    }

    // 2. Crown of ballistic droplets.
    const dropCount = 12;
    const gravity = 820 * s;
    const fade = clamp01(1 - Math.max(0, (u - 0.55) / 0.45));

    for (let i = 0; i < dropCount; i++) {
      const baseAngle = (i / dropCount) * Math.PI + (rng() - 0.5) * 0.25;
      const side = (rng() < 0.5 ? -1 : 1) * (0.35 + rng() * 0.65);
      const vx = Math.cos(baseAngle) * (95 + rng() * 110) * s * side;
      const vy0 = -(190 + rng() * 140) * s;
      const px = x + vx * t;
      const py = y + vy0 * t + 0.5 * gravity * t * t;

      // Only draw droplets above/near the puddle plane.
      if (py > y + 12 * s) continue;

      const dropR = (3.2 + rng() * 3.4) * s * (1 - u * 0.45);
      const vyNow = vy0 + gravity * t;
      const ang = Math.atan2(vyNow, vx);

      ctx.fillStyle = hexToRgba(color, fade * 0.92);
      ctx.strokeStyle = hexToRgba(PALETTE.INK_BLACK, fade * 0.85);
      ctx.lineWidth = 1.2;

      ctx.beginPath();
      ctx.moveTo(px + Math.cos(ang) * dropR * 1.7, py + Math.sin(ang) * dropR * 1.7);
      ctx.lineTo(px + Math.cos(ang + 2.2) * dropR, py + Math.sin(ang + 2.2) * dropR);
      ctx.lineTo(px + Math.cos(ang - 2.2) * dropR, py + Math.sin(ang - 2.2) * dropR);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  });
}

/**
 * Draw expanding perspective-flattened puddle ripples without droplet crown.
 * Draws nothing before `at` or after the ripple lifetime (24 frames).
 *
 * Use when: rain hits a puddle or Iden's heavy steps send concentric rings across water.
 *
 * @param {CanvasRenderingContext2D} ctx - Target 2D context.
 * @param {{
 *   x: number,
 *   y: number,
 *   frame: number,
 *   at: number,
 *   count?: number,
 *   seed?: number,
 *   color?: string,
 *   size?: number,
 * }} opts
 */
export function ripples(
  ctx,
  { x, y, frame, at, count = 3, seed = 1, color = PALETTE.RAIN_FROZEN, size = 1 } = {},
) {
  const DURATION = 24;
  const dt = frame - at;
  if (dt < 0 || dt >= DURATION) return;

  const n = Math.max(1, Math.round(count));
  const s = Math.max(0.1, size);
  const rng = mulberry32(hashSeed(seed, 'ripples', Math.round(x), Math.round(y)));

  withCleanCtx(ctx, () => {
    for (let i = 0; i < n; i++) {
      const delay = i * 4 + rng() * 1.2;
      const rdt = dt - delay;
      if (rdt < 0 || rdt >= DURATION - delay) continue;
      const u = rdt / (DURATION - delay);
      const rx = (10 + i * 10 + 62 * easeOutCubic(u)) * s;
      const ry = rx * 0.32;
      const alpha = (1 - u) * 0.72;

      ctx.strokeStyle = hexToRgba(color, alpha);
      ctx.lineWidth = Math.max(1.1, (2.4 - u * 1.3) * s);
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, TWO_PI);
      ctx.stroke();
    }
  });
}

/**
 * Draw ceiling dust and tumbling grit shaken loose during a tremor.
 * Closed-form exponential drag + sinusoidal flutter; draws nothing before `at`.
 *
 * Use when: a tremor or heavy impact above shakes dust and small plaster chips from the ceiling.
 *
 * @param {CanvasRenderingContext2D} ctx - Target 2D context.
 * @param {number} w - Canvas width in pixels.
 * @param {number} h - Canvas height in pixels.
 * @param {{
 *   frame: number,
 *   at: number,
 *   intensity?: number,
 *   seed?: number,
 *   sourceY?: number,
 * }} opts
 */
export function dustFall(ctx, w, h, { frame, at, intensity = 1, seed = 1, sourceY = 0 } = {}) {
  const dt = frame - at;
  if (dt < 0) return;

  const tBase = dt / DEFAULT_FPS;
  const scale = clamp(intensity, 0.1, 2.5);
  const moteCount = Math.round(52 * scale);
  const chipCount = Math.round(10 * scale);
  const rng = mulberry32(hashSeed(seed, 'dust_fall'));

  withCleanCtx(ctx, () => {
    // Fine dust motes falling with exponential drag.
    const kDrag = 1.6;
    for (let i = 0; i < moteCount; i++) {
      const spawnDelay = rng() * 0.45;
      const x0 = rng() * w;
      const vTerminal = 95 + rng() * 140;
      const v0 = 15 + rng() * 45;
      const flutterFreq = 1.6 + rng() * 2.4;
      const flutterAmp = 6 + rng() * 14;
      const phase = rng() * TWO_PI;
      const radius = 1.5 + rng() * 2.6;
      const life = 2.2 + rng() * 1.4;

      const t = tBase - spawnDelay;
      if (t < 0 || t > life) continue;

      const y = sourceY + vTerminal * t + ((v0 - vTerminal) * (1 - Math.exp(-kDrag * t))) / kDrag;
      if (y > h + 10) continue;

      const x = x0 + Math.sin(t * flutterFreq * TWO_PI + phase) * flutterAmp;
      const u = t / life;
      const alpha = clamp01(Math.min(u * 5, 1) * (1 - Math.max(0, (u - 0.6) / 0.4))) * 0.65;

      ctx.fillStyle = hexToRgba(PALETTE.VOID_DUST, alpha);
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TWO_PI);
      ctx.fill();
    }

    // Larger tumbling grit / plaster chips.
    for (let i = 0; i < chipCount; i++) {
      const spawnDelay = rng() * 0.35;
      const x0 = rng() * w;
      const vx = (rng() - 0.5) * 40;
      const vTerminal = 340 + rng() * 220;
      const v0 = 40 + rng() * 80;
      const ang0 = rng() * TWO_PI;
      const spin = (rng() < 0.5 ? -1 : 1) * (4 + rng() * 7);
      const sz = 4.5 + rng() * 5.5;
      const life = 1.9 + rng() * 0.9;

      const t = tBase - spawnDelay;
      if (t < 0 || t > life) continue;

      const y = sourceY + vTerminal * t + ((v0 - vTerminal) * (1 - Math.exp(-0.9 * t))) / 0.9;
      if (y > h + 20) continue;

      const x = x0 + vx * t;
      const ang = ang0 + spin * t;
      const u = t / life;
      const alpha = clamp01(1 - Math.max(0, (u - 0.7) / 0.3));

      const c = Math.cos(ang);
      const s = Math.sin(ang);
      ctx.fillStyle = hexToRgba(i % 2 === 0 ? PALETTE.SHOP_STEEL_LIGHT : PALETTE.LAB_SHADOW, alpha);
      ctx.strokeStyle = hexToRgba(PALETTE.INK_BLACK, alpha * 0.9);
      ctx.lineWidth = 1.4;

      ctx.beginPath();
      ctx.moveTo(x + c * sz, y + s * sz);
      ctx.lineTo(x - s * sz * 0.7, y + c * sz * 0.7);
      ctx.lineTo(x - c * sz * 0.9, y - s * sz * 0.9);
      ctx.lineTo(x + s * sz * 0.5, y - c * sz * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  });
}

/**
 * Draw flying anime debris shards from an impact with ballistic arcs, spin,
 * optional closed-form floor bounce at `floorY`, and end-of-life fade.
 * Draws nothing before `at` or after the 36-frame burst ends.
 *
 * Use when: an explosion, punch, or wall/floor strike throws angular shards.
 *
 * @param {CanvasRenderingContext2D} ctx - Target 2D context.
 * @param {{
 *   x: number,
 *   y: number,
 *   frame: number,
 *   at: number,
 *   count?: number,
 *   speed?: number,
 *   seed?: number,
 *   colors?: string[],
 *   floorY?: number,
 * }} opts
 */
export function debris(
  ctx,
  {
    x,
    y,
    frame,
    at,
    count = 14,
    speed = 1,
    seed = 1,
    colors = [PALETTE.SHOP_STEEL, PALETTE.SHOP_STEEL_LIGHT, PALETTE.COPPER_COLD, PALETTE.INK_BLACK],
    floorY,
  } = {},
) {
  const DURATION = 36;
  const dt = frame - at;
  if (dt < 0 || dt >= DURATION) return;

  const n = Math.max(1, Math.round(count));
  const t = dt / DEFAULT_FPS;
  const u = dt / DURATION;
  const alpha = clamp01(1 - Math.max(0, (u - 0.65) / 0.35));
  const gravity = 1180;
  const hasFloor = typeof floorY === 'number' && Number.isFinite(floorY);
  const rng = mulberry32(hashSeed(seed, 'debris', Math.round(x), Math.round(y)));

  withCleanCtx(ctx, () => {
    ctx.lineWidth = 1.6;
    ctx.lineJoin = 'miter';

    for (let i = 0; i < n; i++) {
      const angLaunch = -Math.PI + rng() * Math.PI + (rng() - 0.5) * 0.35;
      const spd = (180 + rng() * 360) * speed;
      const vx = Math.cos(angLaunch) * spd;
      const vy0 = Math.sin(angLaunch) * spd - 60 * speed;
      const ang0 = rng() * TWO_PI;
      const spin = (rng() < 0.5 ? -1 : 1) * (5 + rng() * 11);
      const sz = 5 + rng() * 8;
      const col = colors[i % colors.length] || PALETTE.SHOP_STEEL;

      let px;
      let py;
      if (hasFloor && y < floorY) {
        const disc = vy0 * vy0 - 2 * gravity * (y - floorY);
        if (disc >= 0) {
          const tHit = (-vy0 + Math.sqrt(disc)) / gravity;
          if (t > tHit) {
            const t2 = t - tHit;
            const vyBounce = -(vy0 + gravity * tHit) * 0.45;
            px = x + vx * tHit + vx * 0.72 * t2;
            py = floorY + vyBounce * t2 + 0.5 * gravity * t2 * t2;
          } else {
            px = x + vx * t;
            py = y + vy0 * t + 0.5 * gravity * t * t;
          }
        } else {
          px = x + vx * t;
          py = y + vy0 * t + 0.5 * gravity * t * t;
        }
      } else {
        px = x + vx * t;
        py = y + vy0 * t + 0.5 * gravity * t * t;
      }

      const rot = ang0 + spin * t;
      const c = Math.cos(rot);
      const s = Math.sin(rot);

      ctx.fillStyle = hexToRgba(col, alpha);
      ctx.strokeStyle = hexToRgba(PALETTE.INK_BLACK, alpha * 0.95);
      ctx.beginPath();
      ctx.moveTo(px + c * sz * 1.3, py + s * sz * 1.3);
      ctx.lineTo(px - s * sz * 0.55, py + c * sz * 0.55);
      ctx.lineTo(px - c * sz * 0.9, py - s * sz * 0.9);
      ctx.lineTo(px + s * sz * 0.4, py - c * sz * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  });
}

/**
 * Test whether a raindrop `(dropX, dropY)` hits a character's shoulder/head ellipse `body`
 * and return the splash coordinates on the top edge of the ellipse.
 *
 * Use when: deflecting individual rain streaks off a character silhouette.
 *
 * @param {number} dropX - Raindrop X coordinate.
 * @param {number} dropY - Raindrop Y coordinate.
 * @param {{ x: number, y: number, rx: number, ry: number }} body - Character bounding ellipse.
 * @returns {{ hit: boolean, splashX: number, splashY: number }}
 */
export function rainDeflect(dropX, dropY, body) {
  if (!body || !(body.rx > 0) || !(body.ry > 0)) {
    return { hit: false, splashX: dropX, splashY: dropY };
  }
  const nx = (dropX - body.x) / body.rx;
  const ny = (dropY - body.y) / body.ry;
  const hit = nx * nx + ny * ny <= 1;
  if (!hit) {
    return { hit: false, splashX: dropX, splashY: dropY };
  }
  const clampedNx = clamp(nx, -1, 1);
  const splashX = body.x + clampedNx * body.rx;
  const splashY = body.y - body.ry * Math.sqrt(Math.max(0, 1 - clampedNx * clampedNx));
  return { hit: true, splashX, splashY };
}

/**
 * Draw small seeded rain spray bursts bouncing off the top edge of a character's
 * shoulder/head ellipse each frame.
 *
 * Use when: a character (e.g. Val) steps into rain and needs anime spray ticks on head/shoulders.
 *
 * @param {CanvasRenderingContext2D} ctx - Target 2D context.
 * @param {{ x: number, y: number, rx: number, ry: number }} body - Character shoulder/head ellipse.
 * @param {{ frame?: number, seed?: number, rate?: number }} [opts]
 */
export function drawRainOnBody(ctx, body, { frame = 0, seed = 1, rate = 1 } = {}) {
  if (!body || !(body.rx > 0) || !(body.ry > 0)) return;

  const burstsPerFrame = Math.max(1, Math.round(4 * clamp(rate, 0.2, 3)));
  const burstLife = 3;

  withCleanCtx(ctx, () => {
    ctx.lineCap = 'round';
    for (let age = 0; age < burstLife; age++) {
      const f = frame - age;
      if (f < 0) continue;

      const rng = mulberry32(hashSeed(seed, 'rain_body', f));
      const u = age / burstLife;
      const alpha = (1 - u) * 0.85;

      for (let i = 0; i < burstsPerFrame; i++) {
        // Upper arc from -0.88*PI to -0.12*PI (head & shoulders).
        const arcAngle = -Math.PI * (0.12 + rng() * 0.76);
        const sx = body.x + Math.cos(arcAngle) * body.rx;
        const sy = body.y + Math.sin(arcAngle) * body.ry;
        const sprayLen = (5 + rng() * 7) * (0.5 + u * 0.8);
        const spread = 0.45 + rng() * 0.35;

        ctx.strokeStyle = hexToRgba(PALETTE.RAIN_FROZEN, alpha);
        ctx.lineWidth = 1.5;

        for (const side of [-1, 1]) {
          const rayAng = arcAngle + side * spread;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + Math.cos(rayAng) * sprayLen, sy + Math.sin(rayAng) * sprayLen);
          ctx.stroke();
        }
      }
    }
  });
}
