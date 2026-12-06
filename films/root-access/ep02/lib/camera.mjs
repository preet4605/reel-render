/**
 * camera.mjs — Deterministic camera motion, easing, shake, crane, sway, and letterbox helpers
 * for ROOT ACCESS – EP01.
 *
 * All functions are pure and deterministic (seeded via core.mjs mulberry32/hashSeed).
 */

import {
  clamp,
  clamp01,
  easeInOutQuad,
  easeOutCubic,
  hashSeed,
  lerp,
  mulberry32,
} from '../../assets/core.mjs';
import { PALETTE } from '../../assets/palette.mjs';

export const EASINGS = Object.freeze({
  linear: (t) => clamp01(t),
  easeInOutQuad: (t) => easeInOutQuad(clamp01(t)),
  easeOutCubic: (t) => easeOutCubic(clamp01(t)),
  easeInCubic: (t) => {
    const u = clamp01(t);
    return u * u * u;
  },
  easeInOutCubic: (t) => {
    const u = clamp01(t);
    return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  },
});

/**
 * Evaluate a named easing curve at normalized t in [0, 1].
 */
export function ease(t01, name = 'easeInOutQuad') {
  const fn = EASINGS[name] || EASINGS.linear;
  return fn(clamp01(t01));
}

/**
 * Compute slow push-in scale factor: 1.0 -> 1.0 + amount over t01 in [0, 1].
 */
export function pushIn(t01, amount = 0.05, easeName = 'easeInOutQuad') {
  return 1 + amount * ease(t01, easeName);
}

/**
 * Seeded deterministic handheld camera shake (px in 1080x1920 space).
 */
export function handheldShake(t, ampPx = 2.5, freqHz = 0.8, seed = 101) {
  if (ampPx <= 0.0001) return { x: 0, y: 0 };
  const rng = mulberry32(hashSeed(seed, 'handheld'));
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  const p3 = rng() * Math.PI * 2;
  const w = t * freqHz * Math.PI * 2;
  const x = (Math.sin(w + p1) * 0.68 + Math.sin(w * 2.17 + p2) * 0.22 + Math.sin(w * 4.31 + p3) * 0.1) * ampPx;
  const y = (Math.cos(w * 0.91 + p2) * 0.72 + Math.cos(w * 1.97 + p3) * 0.2 + Math.cos(w * 3.89 + p1) * 0.08) * ampPx;
  return { x, y };
}

/**
 * Crane vertical offset/position interpolation.
 */
export function crane(t01, fromY = -300, toY = 0, easeName = 'easeInOutCubic') {
  return lerp(fromY, toY, ease(t01, easeName));
}

/**
 * Gentle living camera sway (breathing drift).
 */
export function sway(t, ampX = 6, ampY = 4, freqHz = 0.25, seed = 202) {
  const rng = mulberry32(hashSeed(seed, 'sway'));
  const px = rng() * Math.PI * 2;
  const py = rng() * Math.PI * 2;
  const w = t * freqHz * Math.PI * 2;
  return {
    x: Math.sin(w + px) * ampX,
    y: Math.cos(w * 0.82 + py) * ampY,
  };
}

/**
 * Draw cinematic black letterbox or shutter-slit mask.
 * openRatio = 1.0 -> full frame; openRatio = 0.25 -> middle 25% slit open.
 */
export function letterbox(ctx, width, height, openRatio = 0.25, color = PALETTE.ECLIPSE_BLACK) {
  const r = clamp(openRatio, 0, 1);
  if (r >= 0.999) return;
  const openH = height * r;
  const barH = Math.max(0, (height - openH) * 0.5);
  ctx.save();
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, barH);
  ctx.fillRect(0, height - barH, width, barH);
  ctx.restore();
}

/**
 * Execute `fn()` in logical 1080x1920 coordinates, automatically scaling to `env.width x env.height`
 * (e.g. 540x960 in --draft mode).
 */
export function withLogical1080(ctx, env, fn) {
  const s = env?.scale ?? (env?.width ? env.width / 1080 : 1);
  ctx.save();
  try {
    if (Math.abs(s - 1) > 1e-4) ctx.scale(s, s);
    return fn(ctx);
  } finally {
    ctx.restore();
  }
}

/**
 * Apply camera pan (x, y), zoom (around center), and rotation (dutchDeg) in 1080x1920 space.
 */
export function withCameraTransform(ctx, width, height, cam = {}, fn) {
  const cx = width * 0.5;
  const cy = height * 0.5;
  const zoom = cam.zoom ?? 1;
  const dx = cam.x ?? 0;
  const dy = cam.y ?? 0;
  const rad = ((cam.dutchDeg ?? 0) * Math.PI) / 180;

  ctx.save();
  try {
    ctx.translate(cx, cy);
    if (rad !== 0) ctx.rotate(rad);
    if (zoom !== 1) ctx.scale(zoom, zoom);
    ctx.translate(-cx + dx, -cy + dy);
    return fn(ctx);
  } finally {
    ctx.restore();
  }
}
