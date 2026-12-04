/**
 * gravity_distortion.mjs — P1 radial warp / pressure-ring FX around palms:
 * air shimmer, inward shutter dent, blast ring and visor spiderweb crack.
 * Grows with progress 0..1. Local coords centered on origin; baseSize 720x720.
 */

import { PALETTE } from '../palette.mjs';
import {
  resolveOpts,
  mulberry32,
  hashSeed,
  clamp01,
  hexToRgba,
  drawGlow,
} from '../core.mjs';

export const META = {
  id: 'gravity_distortion',
  name: 'Gravity Distortion FX',
  category: 'fx',
  priority: 'P1',
  anchor: [0.5, 0.5],
  baseSize: [720, 720],
  views: ['front'],
  states: ['air_shimmer', 'shutter_dent_pulse', 'radial_blast_ring', 'visor_spiderweb_crack'],
  poses: ['idle'],
  expressions: ['neutral'],
  defaultView: 'front',
  defaultState: 'radial_blast_ring',
  defaultPose: 'idle',
  defaultExpression: 'neutral',
  episodes: ['EP03', 'EP04', 'EP05', 'EP08', 'EP09'],
};

function pressureRing(ctx, cx, cy, r, color, alpha, width, phase, t) {
  ctx.strokeStyle = hexToRgba(color, alpha);
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const rr = r * (1 + 0.03 * Math.sin(a * 8 + phase + t * 2.4));
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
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
    : (typeof raw.progress === 'number' ? raw.progress : 0.6);
  progress = clamp01(progress);

  const r = mulberry32(hashSeed(seed, state, 'gravity'));
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.scale, o.scale);

  if (state === 'air_shimmer') {
    // Refraction ripples around an open palm, with faint chromatic offset.
    for (let i = 0; i < 5; i++) {
      const rr = 52 + i * 62 + progress * 46;
      const alpha = clamp01(1 - i / 6) * 0.5;
      pressureRing(ctx, -4, 0, rr, PALETTE.ROOT_CYAN_PALE, alpha, 2.6, i * 0.8, t);
      pressureRing(ctx, 6, 2, rr * 0.98, PALETTE.ALERT_RED, alpha * 0.22, 1.8, i * 0.8 + 1, t);
    }
    ctx.fillStyle = hexToRgba(PALETTE.SYSTEM_WHITE, 0.2);
    ctx.beginPath();
    ctx.roundRect(-70, -90, 140, 180, 50);
    ctx.fill();
    drawGlow(ctx, 0, 0, 150, PALETTE.ROOT_CYAN_PALE, 0.28);
  } else if (state === 'shutter_dent_pulse') {
    // Nested shutter rectangles collapsing inward.
    ctx.strokeStyle = hexToRgba(PALETTE.SHOP_STEEL_LIGHT, 0.75);
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(-330, -330, 660, 660, 8);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const k = clamp01(progress + i * 0.09);
      const half = 320 * (1 - k * 0.72);
      ctx.strokeStyle = hexToRgba(i < 2 ? PALETTE.HEAT_WHITE_HOT : PALETTE.HEAT_ORANGE,
        clamp01(1 - i / 7) * 0.85);
      ctx.lineWidth = 5 - i * 0.5;
      ctx.beginPath();
      ctx.roundRect(-half, -half, half * 2, half * 2, 8);
      ctx.stroke();
    }
    drawGlow(ctx, 0, 0, 180 + 140 * progress, PALETTE.HEAT_ORANGE, 0.42);
    // Horizontal corrugation lines.
    ctx.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.55);
    ctx.lineWidth = 3;
    for (let y = -300; y <= 300; y += 50) {
      ctx.beginPath();
      ctx.moveTo(-330, y);
      ctx.lineTo(330, y);
      ctx.stroke();
    }
  } else if (state === 'radial_blast_ring') {
    const rr = 36 + progress * 300;
    pressureRing(ctx, 0, 0, rr, PALETTE.ROOT_CYAN, 0.85, 16, 0, t);
    pressureRing(ctx, 0, 0, rr, PALETTE.ROOT_CYAN_PALE, 0.95, 5, 0, t);
    pressureRing(ctx, 0, 0, rr * 0.66, PALETTE.ROOT_CYAN_PALE, 0.42, 3, 1.2, t);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + t * 0.1;
      ctx.strokeStyle = hexToRgba(i % 2 ? PALETTE.ROOT_CYAN : PALETTE.SYSTEM_WHITE, 0.4);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (rr + 14), Math.sin(a) * (rr + 14));
      ctx.lineTo(Math.cos(a) * (rr + 70 + (r() * 40)), Math.sin(a) * (rr + 70 + (r() * 40)));
      ctx.stroke();
    }
    drawGlow(ctx, 0, 0, rr * 0.8, PALETTE.ROOT_CYAN_PALE, 0.45);
  } else {
    // visor_spiderweb_crack — seeded fracture across a dark visor disc.
    ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.96);
    ctx.beginPath();
    ctx.ellipse(0, 0, 300, 250, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.WARDEN_RED;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.ellipse(0, 0, 300, 250, 0, 0, Math.PI * 2);
    ctx.stroke();
    drawGlow(ctx, 0, 0, 330, PALETTE.WARDEN_RED, 0.2 + 0.12 * Math.sin(t * 7));

    const ix = 110;
    const iy = -70;
    ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + r() * 0.35;
      let px = ix;
      let py = iy;
      ctx.strokeStyle = hexToRgba(i % 4 === 0 ? PALETTE.HEAT_ORANGE : PALETTE.ROOT_CYAN_PALE,
        0.55 + 0.2 * Math.sin(t * 8 + i));
      ctx.lineWidth = 3 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(px, py);
      for (let k = 0; k < 5; k++) {
        const step = 46 + r() * 48;
        const ja = a + (r() - 0.5) * 0.5;
        px += Math.cos(ja) * step;
        py += Math.sin(ja) * step;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    for (let ring = 1; ring <= 4; ring++) {
      const rad = ring * 62;
      ctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.5 / ring);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i <= 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        const rr = rad * (1 + 0.12 * Math.sin(a * 6 + ring));
        const x = ix + Math.cos(a) * rr;
        const y = iy + Math.sin(a) * rr * 0.9;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    drawGlow(ctx, ix, iy, 120, PALETTE.HEAT_ORANGE, 0.45);
  }

  ctx.restore();
}

export default { META, draw };
