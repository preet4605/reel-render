/**
 * plasma_and_sparks.mjs — P0 plasma lance, solder sparks, baton arcs,
 * diagonal slash and circular cut. Local coords are centered on the origin;
 * baseSize 900x900. Crawl progress via opts.progress / opts.data.progress.
 */

import { PALETTE } from '../palette.mjs';
import {
  resolveOpts,
  mulberry32,
  hashSeed,
  clamp01,
  lerp,
  mixHex,
  hexToRgba,
  drawGlow,
} from '../core.mjs';

export const META = {
  id: 'plasma_and_sparks',
  name: 'Plasma Lance and Sparks',
  category: 'fx',
  priority: 'P0',
  anchor: [0.5, 0.5],
  baseSize: [900, 900],
  views: ['front'],
  states: ['solder_sparks', 'baton_arc', 'plasma_slash', 'plasma_circle_cut', 'plasma_lance_crawl'],
  poses: ['idle'],
  expressions: ['neutral'],
  defaultView: 'front',
  defaultState: 'plasma_lance_crawl',
  defaultPose: 'idle',
  defaultExpression: 'neutral',
  episodes: ['EP01', 'EP02', 'EP03', 'EP04', 'EP05', 'EP08', 'EP09'],
};

function strokeLine(ctx, x1, y1, x2, y2, color, width, alpha = 1) {
  ctx.save();
  ctx.strokeStyle = hexToRgba(color, alpha);
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function sparks(ctx, o, count, cx, cy, spread, core, edge, cone = Math.PI * 2, phaseShift = 0) {
  const { t, seed, state } = o;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const base = hashSeed(seed, state, 'spark', i);
    const ang = cone === Math.PI * 2
      ? (base % 1000) / 1000 * Math.PI * 2
      : -Math.PI / 2 + (((base % 1000) / 1000) - 0.5) * cone;
    const speed = 0.35 + ((hashSeed(base, 's') % 100) / 100) * 0.9;
    const u = ((t * speed + ((hashSeed(base, 'p') % 100) / 100) + phaseShift) % 1);
    const dist = u * spread;
    const px = cx + Math.cos(ang) * dist;
    const py = cy + Math.sin(ang) * dist + u * u * spread * 0.18;
    const tail = 10 + (1 - u) * 26;
    const col = mixHex(edge, core, 0.35 + 0.5 * (1 - u));
    strokeLine(ctx, px, py, px - Math.cos(ang) * tail, py - Math.sin(ang) * tail,
      col, 2.4 * (1 - u) + 0.8, (1 - u) * 0.85);
    if (i % 5 === 0) drawGlow(ctx, px, py, 12 + 10 * (1 - u), core, 0.5 * (1 - u));
  }
  ctx.restore();
}

function lightning(ctx, o, x1, y1, x2, y2, color, colorCore, width, segs) {
  const { t, seed, state } = o;
  const pts = [{ x: x1, y: y1 }];
  for (let i = 1; i < segs; i++) {
    const u = i / segs;
    const h = hashSeed(seed, state, 'bolt', i);
    const jitter = ((h % 1000) / 1000 - 0.5) * 110 * Math.sin(Math.PI * u);
    const wobble = Math.sin(t * 21 + i * 1.7 + seed * 0.01) * 12 * Math.sin(Math.PI * u);
    pts.push({
      x: lerp(x1, x2, u) + jitter * 0.35 + wobble * 0.2,
      y: lerp(y1, y2, u) + jitter + wobble,
    });
  }
  pts.push({ x: x2, y: y2 });
  const path = (c) => {
    c.beginPath();
    c.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
  };
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = hexToRgba(color, 0.32);
  ctx.lineWidth = width * 3.2;
  path(ctx);
  ctx.stroke();
  ctx.strokeStyle = hexToRgba(color, 0.85);
  ctx.lineWidth = width;
  path(ctx);
  ctx.stroke();
  ctx.strokeStyle = hexToRgba(colorCore, 0.95);
  ctx.lineWidth = Math.max(2, width * 0.32);
  path(ctx);
  ctx.stroke();
  ctx.restore();
  drawGlow(ctx, x1, y1, 70, color, 0.5);
  drawGlow(ctx, x2, y2, 70, color, 0.5);
}

export function draw(ctx, opts = {}) {
  const o = resolveOpts(opts, META);
  if (o.scale <= 0) return;
  const raw = opts || {};
  const { state, t } = o;

  let progress = typeof raw.data?.progress === 'number'
    ? raw.data.progress
    : (typeof raw.progress === 'number' ? raw.progress : 0.62 + 0.18 * Math.sin(t * 1.1));
  progress = clamp01(progress);

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.scale, o.scale);

  if (state === 'solder_sparks') {
    const pulse = 0.7 + 0.3 * Math.sin(t * 13.3);
    sparks(ctx, o, 34, 0, 20, 190, PALETTE.HEAT_WHITE_HOT, PALETTE.HEAT_ORANGE,
      Math.PI * 0.9, 0);
    drawGlow(ctx, 0, 20, 78, PALETTE.HEAT_ORANGE, 0.55 * pulse);
    ctx.fillStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.9);
    ctx.beginPath();
    ctx.arc(0, 20, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (state === 'baton_arc') {
    const flick = Math.floor(t * 9) % 3 === 0 ? 0.55 : 1;
    lightning(ctx, o, -300, -160, 300, 160, PALETTE.BATON_ARC, PALETTE.ROOT_CYAN_PALE,
      10 * flick, 11);
    lightning(ctx, o, 300, 160, 190, 330, PALETTE.BATON_ARC, PALETTE.ROOT_CYAN_PALE,
      6 * flick, 7);
    sparks(ctx, o, 12, 300, 160, 90, PALETTE.ROOT_CYAN_PALE, PALETTE.ROOT_CYAN,
      Math.PI * 2, 0.2);
  } else if (state === 'plasma_slash') {
    const x1 = -380;
    const y1 = 260;
    const x2 = 380;
    const y2 = -260;
    strokeLine(ctx, x1, y1, x2, y2, PALETTE.HEAT_ORANGE, 62, 0.26);
    strokeLine(ctx, x1, y1, x2, y2, PALETTE.HEAT_ORANGE, 26, 0.9);
    strokeLine(ctx, x1, y1, x2, y2, PALETTE.HEAT_WHITE_HOT, 9, 0.95);
    drawGlow(ctx, 0, 0, 250, PALETTE.HEAT_ORANGE, 0.24);
    sparks(ctx, o, 22, 0, 0, 250, PALETTE.HEAT_WHITE_HOT, PALETTE.HEAT_ORANGE,
      Math.PI * 0.7, 0.1);
  } else if (state === 'plasma_circle_cut') {
    const r = 250;
    ctx.save();
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_ORANGE, 0.28);
    ctx.lineWidth = 58;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.HEAT_ORANGE;
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.95);
    ctx.lineWidth = 7;
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2 + t * 0.4;
      ctx.beginPath();
      ctx.arc(0, 0, r, a0, a0 + 0.22);
      ctx.stroke();
    }
    ctx.restore();
    const sx = Math.cos(t * 0.4) * r;
    const sy = Math.sin(t * 0.4) * r;
    drawGlow(ctx, sx, sy, 110, PALETTE.HEAT_ORANGE, 0.62);
    sparks(ctx, o, 20, sx, sy, 180, PALETTE.HEAT_WHITE_HOT, PALETTE.HEAT_EMBER,
      Math.PI * 1.4, 0.3);
  } else {
    // plasma_lance_crawl — beam grows left-to-right with progress.
    const x0 = -420;
    const x1 = x0 + 840 * progress;
    const y0 = 0;
    const half = 46 * (0.4 + 0.6 * progress);
    strokeLine(ctx, x0, y0, x1, y0, PALETTE.HEAT_ORANGE, half * 2, 0.22);
    strokeLine(ctx, x0, y0, x1, y0, PALETTE.HEAT_ORANGE, half, 0.88);
    strokeLine(ctx, x0, y0, x1, y0, PALETTE.HEAT_WHITE_HOT, Math.max(4, half * 0.24), 0.96);
    drawGlow(ctx, x1, y0, 120 + 40 * Math.sin(t * 5), PALETTE.HEAT_WHITE_HOT, 0.7);
    drawGlow(ctx, x0 + (x1 - x0) * 0.5, y0, 170, PALETTE.HEAT_ORANGE, 0.3);
    sparks(ctx, o, 26, x1, y0, 220, PALETTE.HEAT_WHITE_HOT, PALETTE.HEAT_ORANGE,
      Math.PI * 1.1, 0.15);
    ctx.fillStyle = hexToRgba(PALETTE.HEAT_ORANGE, 0.9);
    ctx.fillRect(x0 - 60, -18, 60, 36);
  }

  ctx.restore();
}

export default { META, draw };
