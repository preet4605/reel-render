/**
 * burn_fractals.mjs — P1 branching burn under Kael's skin: pulsing orange,
 * cooling transition, cooled cyan scar. Grows with progress 0..1.
 * Local coords centered on origin; baseSize 720x720.
 */

import { PALETTE } from '../palette.mjs';
import {
  resolveOpts,
  mulberry32,
  hashSeed,
  clamp01,
  mixHex,
  hexToRgba,
  drawGlow,
} from '../core.mjs';

export const META = {
  id: 'burn_fractals',
  name: 'Burn Fractal Veins',
  category: 'fx',
  priority: 'P1',
  anchor: [0.5, 0.5],
  baseSize: [720, 720],
  views: ['front'],
  states: ['pulsing_orange', 'cooling_transition', 'cooled_cyan_scar'],
  poses: ['idle'],
  expressions: ['neutral'],
  defaultView: 'front',
  defaultState: 'pulsing_orange',
  defaultPose: 'idle',
  defaultExpression: 'neutral',
  episodes: ['EP02', 'EP03', 'EP06'],
};

function branch(ctx, r, cfg, x, y, angle, len, width, depth, grow, t) {
  const maxDepth = cfg.maxDepth;
  if (depth > maxDepth || len < 5 || grow <= 0) return;
  const g = clamp01(grow * (maxDepth + 1) - depth);
  if (g <= 0.01) return;
  const L = len * g;
  const x2 = x + Math.cos(angle) * L;
  const y2 = y + Math.sin(angle) * L;
  const pulse = cfg.pulse ? 0.5 + 0.5 * Math.sin(t * 4.5 - depth * 0.6) : 0.5;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = hexToRgba(cfg.outer, 0.5 * g);
  ctx.lineWidth = width * 1.7;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = hexToRgba(mixHex(cfg.mid, cfg.hot, cfg.pulse ? pulse * 0.35 : 0), 0.92 * g);
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = hexToRgba(cfg.hot, (cfg.pulse ? 0.45 + 0.5 * pulse : 0.55) * g);
  ctx.lineWidth = Math.max(1.5, width * 0.3);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();

  if (depth >= maxDepth - 1 && g > 0.85) {
    drawGlow(ctx, x2, y2, 12 + width * 2.4, cfg.mid, (cfg.pulse ? 0.35 + 0.3 * pulse : 0.28) * g);
  }
  if (g < 0.98 || depth >= maxDepth) return;
  const spread = 0.34 + r() * 0.36;
  branch(ctx, r, cfg, x2, y2, angle - spread, L * (0.7 + r() * 0.08), width * 0.68,
    depth + 1, grow, t);
  branch(ctx, r, cfg, x2, y2, angle + spread, L * (0.68 + r() * 0.1), width * 0.66,
    depth + 1, grow, t);
  if (r() > 0.52) {
    branch(ctx, r, cfg, x2, y2, angle + (r() - 0.5) * 0.24, L * 0.6, width * 0.5,
      depth + 1, grow, t);
  }
}

export function draw(ctx, opts = {}) {
  const o = resolveOpts(opts, META);
  if (o.scale <= 0) return;
  const raw = opts || {};
  const { state, t, seed } = o;

  let progress = typeof raw.data?.progress === 'number'
    ? raw.data.progress
    : (typeof raw.progress === 'number' ? raw.progress : (o.state === 'pulsing_orange' ? 0.92 : 1));
  progress = clamp01(progress);

  let cfg;
  if (state === 'cooled_cyan_scar') {
    cfg = {
      outer: PALETTE.ROOT_CYAN_DIM, mid: PALETTE.ROOT_CYAN, hot: PALETTE.ROOT_CYAN_PALE,
      pulse: false, maxDepth: 5,
    };
  } else if (state === 'cooling_transition') {
    const u = clamp01(0.25 + 0.7 * Math.sin(t * 0.9));
    cfg = {
      outer: mixHex(PALETTE.HEAT_EMBER, PALETTE.ROOT_CYAN_DIM, u),
      mid: mixHex(PALETTE.HEAT_ORANGE, PALETTE.ROOT_CYAN, u),
      hot: mixHex(PALETTE.HEAT_WHITE_HOT, PALETTE.ROOT_CYAN_PALE, u),
      pulse: u < 0.65, maxDepth: 5,
    };
  } else {
    cfg = {
      outer: PALETTE.HEAT_EMBER, mid: PALETTE.HEAT_ORANGE, hot: PALETTE.HEAT_WHITE_HOT,
      pulse: true, maxDepth: 5,
    };
  }

  const r = mulberry32(hashSeed(seed, state, 'burn_tree'));
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.scale, o.scale);

  // Faint skin-warm underlay so the burn reads on dark frames.
  ctx.fillStyle = hexToRgba(PALETTE.SKIN_KAEL_SHADOW, 0.16);
  ctx.beginPath();
  ctx.ellipse(0, 130, 210, 100, 0, 0, Math.PI * 2);
  ctx.fill();

  branch(ctx, r, cfg, 0, 300, -Math.PI / 2, 168, 22, 0, progress, t);
  branch(ctx, r, cfg, -60, 300, -Math.PI / 2 - 0.34, 130, 15, 0, progress * 0.86, t);
  branch(ctx, r, cfg, 70, 300, -Math.PI / 2 + 0.3, 118, 13, 0, progress * 0.8, t);

  ctx.restore();
}

export default { META, draw };
