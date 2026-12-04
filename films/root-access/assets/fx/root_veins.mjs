/**
 * root_veins.mjs — P1 cyan root code FX: neck veins, floodwater surge rings,
 * dry-circle parting and a 400V bus overload arc. Growth via progress 0..1.
 * Local coords centered on origin; baseSize 720x720.
 */

import { PALETTE } from '../palette.mjs';
import {
  resolveOpts,
  mulberry32,
  hashSeed,
  clamp01,
  lerp,
  hexToRgba,
  drawGlow,
} from '../core.mjs';

export const META = {
  id: 'root_veins',
  name: 'Root Cyan Veins',
  category: 'fx',
  priority: 'P1',
  anchor: [0.5, 0.5],
  baseSize: [720, 720],
  views: ['front'],
  states: ['neck_veins', 'water_surge_rings', 'dry_circle_parting', 'bus_overload_arc'],
  poses: ['idle'],
  expressions: ['neutral'],
  defaultView: 'front',
  defaultState: 'neck_veins',
  defaultPose: 'idle',
  defaultExpression: 'neutral',
  episodes: ['EP03', 'EP05', 'EP06', 'EP07', 'EP08', 'EP09', 'EP10'],
};

function vein(ctx, r, x, y, angle, len, width, depth, grow, t) {
  const maxDepth = 5;
  if (depth > maxDepth || len < 5) return;
  const g = clamp01(grow * (maxDepth + 1) - depth);
  if (g <= 0.01) return;
  const L = len * g;
  const x2 = x + Math.cos(angle) * L;
  const y2 = y + Math.sin(angle) * L;
  const flick = 0.62 + 0.38 * Math.sin(t * 3.2 - depth * 0.7);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN_DIM, 0.55 * g);
  ctx.lineWidth = width * 1.9;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN, 0.9 * flick * g);
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.8 * g);
  ctx.lineWidth = Math.max(1.2, width * 0.28);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
  if (depth >= maxDepth - 1 && g > 0.85) {
    drawGlow(ctx, x2, y2, 10 + width * 2, PALETTE.ROOT_CYAN, 0.4 * g);
  }
  if (g < 0.98 || depth >= maxDepth) return;
  const spread = 0.32 + r() * 0.38;
  vein(ctx, r, x2, y2, angle - spread, L * 0.72, width * 0.66, depth + 1, grow, t);
  vein(ctx, r, x2, y2, angle + spread, L * 0.7, width * 0.64, depth + 1, grow, t);
  if (r() > 0.6) vein(ctx, r, x2, y2, angle + (r() - 0.5) * 0.2, L * 0.55, width * 0.48, depth + 1, grow, t);
}

function wavyRing(ctx, cx, cy, r, wobble, phase, color, alpha, width) {
  ctx.strokeStyle = hexToRgba(color, alpha);
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const rr = r * (1 + wobble * Math.sin(a * 6 + phase) + wobble * 0.4 * Math.sin(a * 11 - phase));
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr * 0.72;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
}

export function draw(ctx, opts = {}) {
  const o = resolveOpts(opts, META);
  if (o.scale <= 0) return;
  const raw = opts || {};
  const { state, t, seed } = o;

  let progress = typeof raw.data?.progress === 'number'
    ? raw.data.progress
    : (typeof raw.progress === 'number' ? raw.progress : 0.78);
  progress = clamp01(progress);

  const r = mulberry32(hashSeed(seed, state, 'root_fx'));
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.scale, o.scale);

  if (state === 'neck_veins') {
    vein(ctx, r, 0, 300, -Math.PI / 2, 170, 16, 0, progress, t);
    vein(ctx, r, -70, 300, -Math.PI / 2 - 0.36, 128, 12, 0, progress * 0.85, t);
    vein(ctx, r, 76, 300, -Math.PI / 2 + 0.32, 122, 11, 0, progress * 0.8, t);
    drawGlow(ctx, 0, 290, 110, PALETTE.ROOT_CYAN, 0.28);
  } else if (state === 'water_surge_rings') {
    for (let i = 0; i < 6; i++) {
      const rr = 40 + ((progress * 320 + i * 92 + t * 36) % 520);
      const alpha = clamp01(1 - rr / 540) * 0.7;
      wavyRing(ctx, 0, 30, rr, 0.035, t * 1.6 + i, PALETTE.ROOT_CYAN, alpha, 3.4);
      if (i % 2 === 0) wavyRing(ctx, 0, 30, rr * 0.82, 0.02, -t + i, PALETTE.ROOT_CYAN_PALE, alpha * 0.5, 1.8);
    }
    drawGlow(ctx, 0, 30, 180, PALETTE.ROOT_CYAN, 0.22);
  } else if (state === 'dry_circle_parting') {
    const dryR = 150 + 30 * progress;
    ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.88);
    ctx.beginPath();
    ctx.arc(0, 0, dryR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.8);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, dryR, 0, Math.PI * 2);
    ctx.stroke();
    // Surge arcs bend along the 1 m tangent, never crossing the circle.
    for (let i = 0; i < 14; i++) {
      const a0 = (i / 14) * Math.PI * 2 + 0.06 + t * 0.12;
      const a1 = a0 + 0.32;
      ctx.strokeStyle = hexToRgba(i % 3 === 0 ? PALETTE.ROOT_CYAN_PALE : PALETTE.ROOT_CYAN,
        0.4 + 0.25 * Math.sin(t * 2 + i));
      ctx.lineWidth = 3 + (i % 2) * 2;
      ctx.beginPath();
      ctx.arc(0, 0, dryR + 22 + (i % 4) * 26, a0, a1);
      ctx.stroke();
    }
    drawGlow(ctx, 0, 0, dryR + 90, PALETTE.ROOT_CYAN, 0.2);
  } else {
    // bus_overload_arc — jagged 400V arc with forks, length driven by progress.
    const x0 = -340;
    const y0 = 220;
    const x1 = x0 + 680 * progress;
    const y1 = 220 - 260 * progress;
    const pts = [{ x: x0, y: y0 }];
    for (let i = 1; i < 10; i++) {
      const u = i / 10;
      const h = hashSeed(seed, 'bus', i) % 1000;
      const j = ((h / 1000) - 0.5) * 120 * Math.sin(Math.PI * u);
      pts.push({
        x: lerp(x0, x1, u) + j * Math.sin(t * 18 + i),
        y: lerp(y0, y1, u) + j * 0.7,
      });
    }
    pts.push({ x: x1, y: y1 });
    const path = (c) => {
      c.beginPath();
      c.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
    };
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN, 0.25);
    ctx.lineWidth = 22;
    path(ctx);
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN, 0.9);
    ctx.lineWidth = 7;
    path(ctx);
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.95);
    ctx.lineWidth = 2.5;
    path(ctx);
    ctx.stroke();
    ctx.restore();
    for (let k = 0; k < 3; k++) {
      const p = pts[3 + k * 2];
      if (!p) continue;
      ctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.6);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + (r() - 0.5) * 140, p.y - 60 - r() * 90);
      ctx.stroke();
    }
    drawGlow(ctx, x0, y0, 80, PALETTE.ROOT_CYAN, 0.6);
    drawGlow(ctx, x1, y1, 100, PALETTE.ROOT_CYAN_PALE, 0.7);
  }

  ctx.restore();
}

export default { META, draw };
