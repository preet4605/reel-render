import { mulberry32, easeOutCubic } from '../engine/lib/widgets.mjs';

const grainCache = new Map();
let cachedVignetteKey = '';
let cachedVignetteGrad = null;

/** Deterministic film-grain points seeded per 1/15 s tick. */
export function getGrainPoints(tick, count, width, height) {
  const key = `${tick}:${count}:${width}:${height}`;
  let pts = grainCache.get(key);
  if (pts) return pts;
  if (grainCache.size > 60) {
    const firstKey = grainCache.keys().next().value;
    grainCache.delete(firstKey);
  }
  const rng = mulberry32(tick * 2654435761 + 17);
  pts = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pts[i * 3] = rng() * width;
    pts[i * 3 + 1] = rng() * height;
    pts[i * 3 + 2] = rng();
  }
  grainCache.set(key, pts);
  return pts;
}

/** Draw deterministic film grain seeded per 1/15 s. */
export function drawFilmGrain(ctx, width, height, s, t, opts = {}) {
  const isCalm = typeof opts === 'boolean' ? opts : Boolean(opts.calm);
  const count = (typeof opts === 'object' && opts.count) || (isCalm ? 110 : 230);
  const maxAlpha = (typeof opts === 'object' && opts.maxAlpha) || (isCalm ? 0.04 : 0.075);

  const tick = Math.floor(t * 15);
  const pts = getGrainPoints(tick, count, width, height);
  const dotSize = (typeof opts === 'object' && opts.dotSize) || Math.max(1.2, 2.0 * s);

  ctx.save();
  for (let i = 0; i < count; i++) {
    const x = pts[i * 3];
    const y = pts[i * 3 + 1];
    const r = pts[i * 3 + 2];
    const a = r * maxAlpha;
    ctx.fillStyle = r > 0.5 ? `rgba(220,235,240,${a.toFixed(3)})` : `rgba(0,0,0,${a.toFixed(3)})`;
    ctx.fillRect(x, y, dotSize, dotSize);
  }
  ctx.restore();
}

/** Cached radial vignette gradient with optional pulse intensity [0..1]. */
export function getVignetteGrad(ctx, width, height, pulse = 0) {
  const bucket = Math.round(pulse * 40);
  const key = `${width}x${height}:${bucket}`;
  if (cachedVignetteKey === key && cachedVignetteGrad) return cachedVignetteGrad;
  const cx = width * 0.5;
  const cy = height * 0.48;
  const rInner = Math.min(width, height) * (0.28 - pulse * 0.04);
  const rOuter = Math.hypot(width, height) * 0.62;
  const grad = ctx.createRadialGradient(cx, cy, rInner, cx, cy, rOuter);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.55, `rgba(0,0,0,${(0.28 + pulse * 0.12).toFixed(3)})`);
  grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.92, 0.8 + pulse * 0.12).toFixed(3)})`);
  cachedVignetteKey = key;
  cachedVignetteGrad = grad;
  return grad;
}

/** Draw radial vignette with optional pulse [0..1]. */
export function drawVignette(ctx, width, height, pulse = 0) {
  ctx.fillStyle = getVignetteGrad(ctx, width, height, pulse);
  ctx.fillRect(0, 0, width, height);
}

/** Smooth organic light flicker in [0.7, 1.0] (< 3 flashes/sec). */
export function flicker(t) {
  return 0.85 + 0.15 * Math.sin(t * 4.3) * Math.cos(t * 2.9);
}

/** Handheld breathing + tremor + roll, optionally freezing at `freeze` seconds. */
export function handheld(t, opts = {}) {
  const {
    breath = 1,
    tremor = 0.45,
    fear = 0,
    freeze = Infinity,
    rollScale = null
  } = opts;

  const ht = Math.min(t, freeze);
  const breathY = Math.sin(ht * 0.27 * Math.PI * 2) * 3.2 * breath;
  const breathX = Math.cos(ht * 0.27 * Math.PI * 2 + 0.5) * 1.4 * breath;
  const tremorAmp = tremor + fear;
  const tremorX =
    (Math.sin(ht * 7.3) * 0.5 + Math.sin(ht * 13.7 + 1.1) * 0.35 + Math.sin(ht * 23.1 + 2.4) * 0.15) *
    tremorAmp;
  const tremorY =
    (Math.cos(ht * 6.1 + 0.7) * 0.5 + Math.sin(ht * 11.9 + 2.0) * 0.35 + Math.cos(ht * 19.3) * 0.15) *
    tremorAmp;
  const rScale = rollScale != null ? rollScale : (fear > 0 ? 1.0 : 0.5);
  const roll =
    (Math.sin(ht * 0.27 * Math.PI * 2 + 0.4) * 0.004 + Math.sin(ht * 2.1) * 0.0025) * rScale;

  return { x: breathX + tremorX, y: breathY + tremorY, roll };
}

/**
 * Compute knock jolt, light dim, and popup state from timeline.cues or timeline.knocks.
 * Supports objects `{ t_s, kind }` or numeric timestamps `[t0, t1, ...]`.
 */
export function getKnockState(timeline, t) {
  const raw = timeline?.cues || timeline?.knocks || [];
  let joltX = 0;
  let joltY = 0;
  let hiddenShudder = 0;
  let lightDim = 1.0;
  const activePopups = [];

  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    const t_s = typeof item === 'number' ? item : item?.t_s ?? item?.t;
    if (typeof t_s !== 'number') continue;
    const kind = typeof item === 'object' ? (item.kind ?? item.type ?? 'visible') : 'visible';

    const triggerT = t_s - 0.066;
    const dt = t - triggerT;
    if (dt < 0 || dt > 0.65) continue;

    if (kind === 'hidden') {
      if (dt < 0.14) {
        const decay = 1 - easeOutCubic(dt / 0.14);
        hiddenShudder += Math.sin(dt * 120) * 3.0 * decay;
      }
      continue;
    }

    if (dt < 0.12) {
      const decay = 1 - easeOutCubic(dt / 0.12);
      const amp = (kind === 'final' ? 9.5 : 7.5) * decay;
      joltX += Math.sin(dt * 110 + i) * amp;
      joltY += Math.cos(dt * 95 + i) * amp * 0.65;
    }
    if (dt < 0.08) {
      lightDim = Math.min(lightDim, 0.32);
    }
    if (dt < 0.4) {
      const rng = mulberry32((i + 1) * 9973 + 42);
      activePopups.push({
        index: i,
        dt,
        alpha: 1 - easeOutCubic(dt / 0.4),
        rot: (rng() - 0.5) * 0.32,
        ox: (rng() - 0.5) * 40,
        oy: (rng() - 0.5) * 30,
        dustSeed: i * 131 + 7
      });
    }
  }

  return { joltX, joltY, hiddenShudder, lightDim, activePopups };
}
