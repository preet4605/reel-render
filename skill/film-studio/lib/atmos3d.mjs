/**
 * atmos3d.mjs — Deterministic atmosphere, volumetric light, lens, and HUD overlays
 * designed to layer over scene3d.mjs renders.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { project, worldToCamera, mixHex } from './scene3d.mjs';
import { createCanvas, GlobalFonts } from '../engine/lib/canvas.mjs';
import { mulberry32 } from '../engine/lib/widgets.mjs';

const DEG_TO_RAD = Math.PI / 180;
const bloomBufferCache = new Map();
const bloomBlurCache = new Map();
const coneBufferCache = new Map();
const coneBlurCache = new Map();
let fontsChecked = false;

function getCachedBuffer(cache, qw, qh) {
  const key = `${qw}x${qh}`;
  let buf = cache.get(key);
  if (!buf) {
    const canvas = createCanvas(qw, qh);
    const bctx = canvas.getContext('2d');
    buf = { canvas, ctx: bctx };
    cache.set(key, buf);
  }
  return buf;
}

function ensureFontsLoaded() {
  if (fontsChecked) return;
  fontsChecked = true;
  if (
    Array.isArray(GlobalFonts.families) &&
    GlobalFonts.families.some((f) => f && String(f.family).includes('Noto Sans'))
  ) {
    return;
  }
  const fontsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../engine/fonts');
  if (!fs.existsSync(fontsDir)) return;
  for (const file of fs.readdirSync(fontsDir).sort()) {
    if (/\.(ttf|otf)$/i.test(file)) {
      GlobalFonts.registerFromPath(path.join(fontsDir, file));
    }
  }
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function clamp01(v) {
  if (!(v > 0)) return 0;
  return v >= 1 ? 1 : v;
}

function parseHexRgb(hex) {
  if (typeof hex !== 'string') return [0, 0, 0];
  let s = hex.startsWith('#') ? hex.slice(1) : hex;
  if (s.length === 3) {
    s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  }
  const n = parseInt(s.slice(0, 6), 16);
  if (Number.isNaN(n)) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(rgb, alpha) {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${clamp01(alpha)})`;
}

function deterministicFlicker(t, flicker) {
  const f = clamp01(flicker);
  if (f <= 0) return 1;
  const wave =
    Math.sin(t * 13.7) * 0.45 +
    Math.sin(t * 29.3 + 1.1) * 0.35 +
    Math.sin(t * 47.9 + 2.3) * 0.2;
  const norm = 0.5 + 0.5 * wave; // 0..1
  return 1 - f * 0.75 * (1 - norm);
}

function cross(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function normalize(v) {
  const len = Math.hypot(v.x, v.y, v.z);
  if (len <= 1e-9) return null;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function convexHull2D(points) {
  if (points.length <= 2) return points.slice();
  const pts = points
    .slice()
    .sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y));
  const cross2 = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const lower = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    while (lower.length >= 2 && cross2(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }

  const upper = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross2(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }

  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

function wrapRange(v, min, span) {
  if (span <= 0) return min;
  const r = (v - min) % span;
  return min + (r < 0 ? r + span : r);
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, rad);
  } else {
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }
}

function withSavedContext(ctx, fn) {
  const prevFilter = ctx.filter;
  const prevComp = ctx.globalCompositeOperation;
  const prevAlpha = ctx.globalAlpha;
  const prevLineWidth = ctx.lineWidth;
  ctx.save();
  try {
    return fn();
  } finally {
    ctx.restore();
    ctx.filter = prevFilter;
    ctx.globalCompositeOperation = prevComp;
    ctx.globalAlpha = prevAlpha;
    ctx.lineWidth = prevLineWidth;
  }
}

/**
 * Draw a volumetric light cone projected from world-space origin along dir.
 */
export function drawLightCone(
  ctx,
  cam,
  w,
  h,
  {
    origin = { x: 0, y: 0, z: 0 },
    dir = { x: 0, y: -1, z: 0 },
    length = 6,
    spread = 25,
    color = '#ffd28a',
    intensity = 0.5,
    t = 0,
    flicker = 0,
    samples = 48,
  } = {}
) {
  return withSavedContext(ctx, () => {
    if (length <= 0 || intensity <= 0 || w <= 0 || h <= 0) return;

    const dirVec = Array.isArray(dir) ? { x: dir[0], y: dir[1], z: dir[2] } : dir;
    const fwd = normalize(dirVec);
    if (!fwd) return;

    let effOrigin = origin;
    let effLength = length;
    const near = cam.near ?? 0.05;
    const originCam = worldToCamera(cam, origin);
    if (originCam.z < near) {
      const fwdCamZ = worldToCamera(cam, {
        x: (cam.x ?? 0) + fwd.x,
        y: (cam.y ?? 0) + fwd.y,
        z: (cam.z ?? 0) + fwd.z,
      }).z;
      if (!(fwdCamZ > 1e-4)) return;
      const tClip = (near + 0.02 - originCam.z) / fwdCamZ;
      if (tClip >= length) return;
      effOrigin = {
        x: origin.x + fwd.x * tClip,
        y: origin.y + fwd.y * tClip,
        z: origin.z + fwd.z * tClip,
      };
      effLength = length - tClip;
    }

    const oProj = project(cam, effOrigin, w, h);
    if (!oProj || effLength <= 0) return;

    const refUp = Math.abs(fwd.y) < 0.99 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
    const u = normalize(cross(refUp, fwd));
    if (!u) return;
    const v = cross(fwd, u);

    const farCenterWorld = {
      x: effOrigin.x + fwd.x * effLength,
      y: effOrigin.y + fwd.y * effLength,
      z: effOrigin.z + fwd.z * effLength,
    };

    const px = w / 540;
    const effAlpha = clamp01(intensity * deterministicFlicker(t, flicker));
    const rgb = parseHexRgb(color);
    const rimSamples = Math.max(8, Math.floor(samples));
    const layers = [
      { spreadMul: 1.22, alphaMul: 0.16 },
      { spreadMul: 0.95, alphaMul: 0.24 },
      { spreadMul: 0.68, alphaMul: 0.32 },
      { spreadMul: 0.42, alphaMul: 0.38 },
    ];

    // Render multi-layered smooth-rim hulls into a downsampled offscreen buffer,
    // blur at low resolution, then bilinear-upscale onto ctx for fast soft edges.
    const bufScale = 0.2;
    const qw = Math.max(1, Math.round(w * bufScale));
    const qh = Math.max(1, Math.round(h * bufScale));
    const buf = getCachedBuffer(coneBufferCache, qw, qh);
    const bctx = buf.ctx;
    bctx.clearRect(0, 0, qw, qh);
    bctx.save();
    bctx.scale(qw / w, qh / h);
    bctx.globalCompositeOperation = 'lighter';

    let drew = false;
    for (let li = 0; li < layers.length; li++) {
      const layer = layers[li];
      const rimRadius = effLength * Math.tan(clamp(spread * layer.spreadMul, 0.5, 85) * DEG_TO_RAD);
      const rimProj = [];
      for (let i = 0; i < rimSamples; i++) {
        const ang = (i / rimSamples) * Math.PI * 2;
        const ca = Math.cos(ang) * rimRadius;
        const sa = Math.sin(ang) * rimRadius;
        const pt = {
          x: farCenterWorld.x + u.x * ca + v.x * sa,
          y: farCenterWorld.y + u.y * ca + v.y * sa,
          z: farCenterWorld.z + u.z * ca + v.z * sa,
        };
        const p = project(cam, pt, w, h);
        if (p) rimProj.push(p);
      }
      if (rimProj.length < 2) continue;

      const hull = convexHull2D([oProj, ...rimProj]);
      if (hull.length < 3) continue;

      let farProj = project(cam, farCenterWorld, w, h);
      if (!farProj) {
        let sx = 0;
        let sy = 0;
        for (let i = 0; i < rimProj.length; i++) {
          sx += rimProj[i].x;
          sy += rimProj[i].y;
        }
        farProj = { x: sx / rimProj.length, y: sy / rimProj.length };
      }

      const axisDx = farProj.x - oProj.x;
      const axisDy = farProj.y - oProj.y;
      const axisLen = Math.hypot(axisDx, axisDy);

      let grad;
      if (axisLen < 4 * px) {
        let maxR = 1;
        for (let i = 0; i < hull.length; i++) {
          const d = Math.hypot(hull[i].x - oProj.x, hull[i].y - oProj.y);
          if (d > maxR) maxR = d;
        }
        grad = bctx.createRadialGradient(oProj.x, oProj.y, 0, oProj.x, oProj.y, maxR);
      } else {
        const ux = axisDx / axisLen;
        const uy = axisDy / axisLen;
        let maxProj = axisLen;
        for (let i = 0; i < hull.length; i++) {
          const projDist = (hull[i].x - oProj.x) * ux + (hull[i].y - oProj.y) * uy;
          if (projDist > maxProj) maxProj = projDist;
        }
        grad = bctx.createLinearGradient(
          oProj.x,
          oProj.y,
          oProj.x + ux * maxProj,
          oProj.y + uy * maxProj
        );
      }

      const a0 = effAlpha * layer.alphaMul;
      grad.addColorStop(0, rgba(rgb, a0));
      grad.addColorStop(0.35, rgba(rgb, a0 * 0.52));
      grad.addColorStop(0.7, rgba(rgb, a0 * 0.16));
      grad.addColorStop(1, rgba(rgb, 0));

      bctx.fillStyle = grad;
      bctx.beginPath();
      bctx.moveTo(hull[0].x, hull[0].y);
      for (let i = 1; i < hull.length; i++) {
        bctx.lineTo(hull[i].x, hull[i].y);
      }
      bctx.closePath();
      bctx.fill();
      drew = true;
    }
    bctx.restore();

    if (drew) {
      const blurBuf = getCachedBuffer(coneBlurCache, qw, qh);
      const blurCtx = blurBuf.ctx;
      const blurPx = Math.max(0.5, qw * 0.024);
      blurCtx.clearRect(0, 0, qw, qh);
      blurCtx.save();
      blurCtx.filter = `blur(${blurPx.toFixed(2)}px)`;
      blurCtx.drawImage(buf.canvas, 0, 0);
      blurCtx.restore();

      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(blurBuf.canvas, 0, 0, qw, qh, 0, 0, w, h);
    }
  });
}

/**
 * Draw a radial bloom sprite at a 3D world point.
 */
export function drawGlow(
  ctx,
  cam,
  w,
  h,
  { pos, radius = 0.4, color = '#ffffff', intensity = 0.8, t = 0, flicker = 0 } = {}
) {
  return withSavedContext(ctx, () => {
    if (!pos || radius <= 0 || intensity <= 0) return;
    const p = project(cam, pos, w, h);
    if (!p) return;

    const px = w / 540;
    const screenRadius = radius * p.scale;
    if (!Number.isFinite(screenRadius) || screenRadius <= 0.5 * px) return;

    const effAlpha = clamp01(intensity * deterministicFlicker(t, flicker));
    const rgb = parseHexRgb(color);

    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, screenRadius);
    grad.addColorStop(0, rgba(rgb, effAlpha));
    grad.addColorStop(0.25, rgba(rgb, effAlpha * 0.65));
    grad.addColorStop(0.6, rgba(rgb, effAlpha * 0.2));
    grad.addColorStop(1, rgba(rgb, 0));

    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, screenRadius, 0, Math.PI * 2);
    ctx.fill();
  });
}

/**
 * Draw deterministic drifting 3D dust motes inside a world-space bounding box.
 */
export function drawDust(
  ctx,
  cam,
  w,
  h,
  t,
  {
    seed = 1,
    count = 120,
    box = { min: { x: -2.5, y: 0.1, z: 1 }, max: { x: 2.5, y: 2.8, z: 16 } },
    color = '#ffffff',
    size = 0.012,
    drift = { x: 0.02, y: 0.05, z: 0 },
    alpha = 0.5,
    lights = [],
  } = {}
) {
  return withSavedContext(ctx, () => {
    if (count <= 0 || alpha <= 0) return;
    const px = w / 540;
    const min = box?.min ?? { x: -2.5, y: 0.1, z: 1 };
    const max = box?.max ?? { x: 2.5, y: 2.8, z: 16 };
    const sx = max.x - min.x;
    const sy = max.y - min.y;
    const sz = max.z - min.z;

    const rng = mulberry32(seed);
    const baseRgb = parseHexRgb(color);
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < count; i++) {
      const bx = min.x + rng() * sx;
      const by = min.y + rng() * sy;
      const bz = min.z + rng() * sz;
      const phase = rng() * Math.PI * 2;
      const speedMul = 0.6 + rng() * 0.8;
      const sizeMul = 0.65 + rng() * 0.7;

      const wx = wrapRange(bx + (drift.x ?? 0) * t * speedMul + Math.sin(t * 0.9 + phase) * 0.05, min.x, sx);
      const wy = wrapRange(by + (drift.y ?? 0) * t * speedMul + Math.cos(t * 0.7 + phase) * 0.04, min.y, sy);
      const wz = wrapRange(bz + (drift.z ?? 0) * t * speedMul, min.z, sz);

      const p = project(cam, { x: wx, y: wy, z: wz }, w, h);
      if (!p) continue;

      const r = Math.max(0.7 * px, size * sizeMul * p.scale);
      if (p.x < -r * 2 || p.x > w + r * 2 || p.y < -r * 2 || p.y > h + r * 2) continue;

      const depthFade = Math.exp(-p.depth * 0.065) * clamp01((p.depth - 0.15) / 0.5);
      if (depthFade <= 0.01) continue;

      let lightBoost = 0;
      let moteColor = color;
      for (let li = 0; li < lights.length; li++) {
        const l = lights[li];
        const lp = l.pos ?? l;
        const range = l.range ?? 4;
        if (range <= 0) continue;
        const d = Math.hypot(wx - lp.x, wy - lp.y, wz - lp.z);
        if (d < range) {
          const k = 1 - d / range;
          const contrib = k * k * (l.intensity ?? 1);
          lightBoost += contrib;
          if (l.color) {
            moteColor = mixHex(moteColor, l.color, clamp01(contrib * 0.7));
          }
        }
      }

      const finalAlpha = clamp01(alpha * depthFade * (1 + lightBoost * 1.6));
      if (finalAlpha <= 0.005) continue;

      const rgb = moteColor === color ? baseRgb : parseHexRgb(moteColor);

      // Soft radial glow mote (no hard bullseye ring)
      const outerR = Math.max(1.2 * px, r * 2.2);
      if (outerR >= 2.2 * px) {
        const gMote = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, outerR);
        gMote.addColorStop(0, rgba(rgb, finalAlpha));
        gMote.addColorStop(0.35, rgba(rgb, finalAlpha * 0.45));
        gMote.addColorStop(1, rgba(rgb, 0));
        ctx.fillStyle = gMote;
        ctx.beginPath();
        ctx.arc(p.x, p.y, outerR, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = rgba(rgb, finalAlpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

/**
 * Draw deterministic 3D falling rain streaks inside a world-space bounding box.
 */
export function drawRain(
  ctx,
  cam,
  w,
  h,
  t,
  {
    seed = 1,
    count = 220,
    box = { min: { x: -3.5, y: 0, z: 1 }, max: { x: 3.5, y: 4.5, z: 18 } },
    color = '#b8d0e4',
    alpha = 0.35,
    speed = 9,
    angle = 0.12,
    length = 0.35,
  } = {}
) {
  return withSavedContext(ctx, () => {
    if (count <= 0 || alpha <= 0 || length <= 0 || w <= 0 || h <= 0) return;
    const min = box?.min ?? { x: -3.5, y: 0, z: 1 };
    const max = box?.max ?? { x: 3.5, y: 4.5, z: 18 };
    const sx = max.x - min.x;
    const sy = max.y - min.y;
    const sz = max.z - min.z;
    if (sx <= 0 || sy <= 0 || sz <= 0) return;

    const rng = mulberry32(seed);
    const rgb = parseHexRgb(color);
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);
    const vx = sinA * speed;
    const vy = -cosA * speed;

    ctx.lineWidth = Math.max(0.6, 0.9 * (w / 540));
    ctx.lineCap = 'round';

    const buckets = [[], [], [], []];
    for (let i = 0; i < count; i++) {
      const bx = min.x + rng() * sx;
      const by = min.y + rng() * sy;
      const bz = min.z + rng() * sz;
      const speedMul = 0.8 + rng() * 0.4;
      const lenMul = 0.75 + rng() * 0.5;

      const wx = wrapRange(bx + vx * speedMul * t, min.x, sx);
      const wy = wrapRange(by + vy * speedMul * t, min.y, sy);
      const wz = bz;

      const streakLen = length * lenMul;
      const p0 = project(cam, { x: wx, y: wy, z: wz }, w, h);
      if (!p0) continue;
      const p1 = project(cam, { x: wx - sinA * streakLen, y: wy + cosA * streakLen, z: wz }, w, h);
      if (!p1) continue;

      if (
        (p0.x < -4 && p1.x < -4) ||
        (p0.x > w + 4 && p1.x > w + 4) ||
        (p0.y < -4 && p1.y < -4) ||
        (p0.y > h + 4 && p1.y > h + 4)
      ) {
        continue;
      }

      const depthFade = Math.exp(-p0.depth * 0.05) * clamp01((p0.depth - 0.15) / 0.5);
      if (depthFade <= 0.02) continue;

      const b = Math.min(3, Math.floor(depthFade * 4));
      buckets[b].push(p0.x, p0.y, p1.x, p1.y);
    }

    for (let b = 0; b < buckets.length; b++) {
      const pts = buckets[b];
      if (pts.length === 0) continue;
      const bucketAlpha = alpha * ((b + 0.5) / 4);
      ctx.strokeStyle = rgba(rgb, bucketAlpha);
      ctx.beginPath();
      for (let j = 0; j < pts.length; j += 4) {
        ctx.moveTo(pts[j], pts[j + 1]);
        ctx.lineTo(pts[j + 2], pts[j + 3]);
      }
      ctx.stroke();
    }
  });
}

/**
 * Draw screen-space drifting soft fog bands.
 */
export function drawMist(
  ctx,
  w,
  h,
  t,
  { color = '#9fb7c0', y = 0.7, height = 0.25, alpha = 0.25, speed = 0.02, layers = 3, seed = 1 } = {}
) {
  return withSavedContext(ctx, () => {
    if (alpha <= 0 || layers <= 0 || height <= 0) return;

    const rgb = parseHexRgb(color);
    const centerY = y * h;
    const bandH = height * h;
    const rng = mulberry32(seed);

    // Subtle continuous vertical fog strip across the band
    const stripTop = centerY - bandH * 0.65;
    const stripBot = centerY + bandH * 0.65;
    const stripGrad = ctx.createLinearGradient(0, stripTop, 0, stripBot);
    stripGrad.addColorStop(0, rgba(rgb, 0));
    stripGrad.addColorStop(0.5, rgba(rgb, alpha * 0.35));
    stripGrad.addColorStop(1, rgba(rgb, 0));
    ctx.fillStyle = stripGrad;
    ctx.fillRect(0, stripTop, w, stripBot - stripTop);

    // Layered drifting soft ellipses
    const puffsPerLayer = 4;
    for (let layer = 0; layer < layers; layer++) {
      const layerFrac = layers > 1 ? layer / (layers - 1) : 0.5;
      const dirSign = layer % 2 === 0 ? 1 : -1;
      const layerSpeed = speed * (0.65 + layerFrac * 0.7) * dirSign;
      const layerAlpha = alpha * (0.38 - layerFrac * 0.08);

      for (let p = 0; p < puffsPerLayer; p++) {
        const baseX = rng();
        const offsetY = (rng() - 0.5) * bandH * 0.6;
        const rx = w * (0.38 + rng() * 0.32);
        const ry = bandH * (0.28 + rng() * 0.26);

        const wrapSpan = w + rx * 2;
        const rawX = baseX * wrapSpan + t * layerSpeed * w;
        const cx = wrapRange(rawX, -rx, wrapSpan);
        const cy = centerY + offsetY + Math.sin(t * 0.35 + layer * 1.7 + p) * bandH * 0.04;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(rx, ry);
        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        grad.addColorStop(0, rgba(rgb, layerAlpha));
        grad.addColorStop(0.45, rgba(rgb, layerAlpha * 0.55));
        grad.addColorStop(1, rgba(rgb, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  });
}

/**
 * Apply a cheap offscreen downsampled blur bloom pass over the current canvas.
 */
export function bloomPass(ctx, w, h, { strength = 0.35, radius = 0.02, threshold = 0 } = {}) {
  void threshold;
  return withSavedContext(ctx, () => {
    if (strength <= 0 || w <= 0 || h <= 0) return;

    const qw = Math.max(1, Math.round(w * 0.25));
    const qh = Math.max(1, Math.round(h * 0.25));

    const buf = getCachedBuffer(bloomBufferCache, qw, qh);
    buf.ctx.clearRect(0, 0, qw, qh);
    buf.ctx.drawImage(ctx.canvas, 0, 0, ctx.canvas.width, ctx.canvas.height, 0, 0, qw, qh);

    const blurBuf = getCachedBuffer(bloomBlurCache, qw, qh);
    const blurPx = Math.max(0, radius * qw);
    blurBuf.ctx.clearRect(0, 0, qw, qh);
    blurBuf.ctx.save();
    blurBuf.ctx.filter = blurPx > 0 ? `blur(${blurPx.toFixed(2)}px)` : 'none';
    blurBuf.ctx.drawImage(buf.canvas, 0, 0);
    blurBuf.ctx.restore();

    ctx.filter = 'none';
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp01(strength);
    ctx.drawImage(blurBuf.canvas, 0, 0, qw, qh, 0, 0, w, h);
  });
}

/**
 * Draw animated top and bottom cinematic letterbox bars.
 */
export function drawLetterbox(
  ctx,
  w,
  h,
  { ratio = 2.0, visible = 0.62, color = '#000000', progress = 1 } = {}
) {
  void ratio;
  return withSavedContext(ctx, () => {
    const p = clamp01(progress);
    if (p <= 0) return;
    const vis = clamp01(visible);
    const barH = (1 - vis) * 0.5 * h * p;
    if (barH <= 0) return;

    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);
  });
}

/**
 * Darken everything outside a feathered circular iris, with an optional thin rim ring.
 */
export function drawIris(
  ctx,
  w,
  h,
  { cx = 0.5, cy = 0.45, r = 0.32, feather = 0.04, color = '#000000', ring = null } = {}
) {
  return withSavedContext(ctx, () => {
    const x = cx * w;
    const y = cy * h;
    const innerR = Math.max(0, r * w);
    const featherPx = Math.max(1, feather * w);
    const outerR = innerR + featherPx;
    const maxCorner = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
    const maxR = Math.max(outerR + 1, maxCorner + 2);

    const rgb = parseHexRgb(color);
    const grad = ctx.createRadialGradient(x, y, innerR, x, y, maxR);
    const edgeStop = clamp01((outerR - innerR) / (maxR - innerR));
    grad.addColorStop(0, rgba(rgb, 0));
    grad.addColorStop(edgeStop, rgba(rgb, 1));
    grad.addColorStop(1, rgba(rgb, 1));

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (ring) {
      ctx.strokeStyle = ring;
      ctx.lineWidth = Math.max(1.5, 2.5 * (w / 1080));
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(x, y, innerR + featherPx * 0.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
}

/**
 * Draw a radial corner/edge darkening vignette.
 */
export function drawVignette3D(ctx, w, h, { strength = 0.55, color = '#000000' } = {}) {
  return withSavedContext(ctx, () => {
    const s = clamp01(strength);
    if (s <= 0) return;

    const cx = w * 0.5;
    const cy = h * 0.5;
    const innerR = Math.min(w, h) * 0.26;
    const outerR = Math.hypot(cx, cy);
    const rgb = parseHexRgb(color);

    const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
    grad.addColorStop(0, rgba(rgb, 0));
    grad.addColorStop(0.55, rgba(rgb, s * 0.28));
    grad.addColorStop(1, rgba(rgb, s));

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
}

/**
 * Draw a counter HUD box (e.g. "BENCH 4") with optional alert state and RGB-split glitch.
 * Returns { x, y, w, h } pixel box.
 */
export function drawCounterHUD(
  ctx,
  w,
  h,
  {
    x = 0.5,
    y = 0.075,
    label = 'BENCH',
    value = 4,
    alert = false,
    t = 0,
    glitch = 0,
    scale = 1,
    font = '"Noto Sans", "DejaVu Sans", sans-serif',
  } = {}
) {
  return withSavedContext(ctx, () => {
    ensureFontsLoaded();
    const u = (w / 1080) * scale;
    const g = clamp01(glitch);

    const labelStr = String(label).toUpperCase().split('').join(' ');
    const valStr = String(value);

    const labelFontSize = Math.max(8, Math.round(18 * u));
    const valFontSize = Math.max(14, Math.round(46 * u));
    const padX = 22 * u;

    ctx.font = `bold ${labelFontSize}px ${font}`;
    const labelWidth = ctx.measureText(labelStr).width;
    ctx.font = `bold ${valFontSize}px ${font}`;
    const valWidth = ctx.measureText(valStr).width;

    const bw = Math.min(w, Math.max(240 * u, padX * 2 + labelWidth + valWidth + 24 * u));
    const bh = Math.min(h, 90 * u);

    const jitterX =
      g > 0 ? (Math.sin(t * 73.1) * 0.6 + Math.sin(t * 137.7) * 0.4) * 5 * u * g : 0;
    const jitterY =
      g > 0 ? (Math.cos(t * 61.3) * 0.6 + Math.sin(t * 119.9) * 0.4) * 3 * u * g : 0;

    const bx = clamp(x * w - bw * 0.5 + jitterX, 0, Math.max(0, w - bw));
    const by = clamp(y * h - bh * 0.5 + jitterY, 0, Math.max(0, h - bh));
    const rad = 14 * u;

    // Dark translucent rounded box
    roundRectPath(ctx, bx, by, bw, bh, rad);
    ctx.fillStyle = alert ? 'rgba(20, 6, 8, 0.84)' : 'rgba(10, 14, 20, 0.78)';
    ctx.fill();

    // Border
    ctx.lineWidth = Math.max(1.2, (alert ? 3 : 1.8) * u);
    ctx.strokeStyle = alert ? '#e5383b' : 'rgba(226, 232, 240, 0.32)';
    ctx.stroke();

    const midY = by + bh * 0.5;
    ctx.textBaseline = 'middle';

    // Label on the left
    ctx.font = `bold ${labelFontSize}px ${font}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = alert ? '#f1c4c5' : '#cbd5e1';
    ctx.fillText(labelStr, bx + padX, midY + 1 * u);

    // Big number on the right
    ctx.font = `bold ${valFontSize}px ${font}`;
    ctx.textAlign = 'right';
    const numX = bx + bw - padX;
    const numY = midY + 2 * u;

    if (g > 0) {
      const split = (2.5 + 6.5 * g) * u;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.75 * g;
      ctx.fillStyle = '#ff2a2a';
      ctx.fillText(valStr, numX - split, numY - split * 0.2);
      ctx.fillStyle = '#00f0ff';
      ctx.fillText(valStr, numX + split, numY + split * 0.2);
      ctx.restore();
    }

    ctx.fillStyle = alert ? '#e5383b' : '#ffffff';
    ctx.fillText(valStr, numX, numY);

    return { x: bx, y: by, w: bw, h: bh };
  });
}

/**
 * Draw a vertical thermometer fear meter gauge with label above and percent below.
 * Returns { x, y, w, h } pixel box.
 */
export function drawFearMeter(
  ctx,
  w,
  h,
  {
    x = 0.9,
    y = 0.32,
    height = 0.28,
    value = 0.5,
    label = 'KHAUF',
    t = 0,
    font = '"Noto Sans", "DejaVu Sans", sans-serif',
  } = {}
) {
  return withSavedContext(ctx, () => {
    ensureFontsLoaded();
    const u = w / 1080;
    const val = clamp01(value);
    const totalH = Math.min(h, Math.max(40 * u, height * h));
    const bw = Math.min(w, Math.max(76 * u, 84 * u));

    const bx = clamp(x * w - bw * 0.5, 0, Math.max(0, w - bw));
    const by = clamp(y * h - totalH * 0.5, 0, Math.max(0, h - totalH));

    // Subtle dark backing pill
    roundRectPath(ctx, bx, by, bw, totalH, 12 * u);
    ctx.fillStyle = 'rgba(8, 10, 14, 0.65)';
    ctx.fill();
    ctx.lineWidth = Math.max(1, 1.5 * u);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.stroke();

    const labelSize = Math.max(7, Math.round(16 * u));
    const pctSize = Math.max(8, Math.round(18 * u));
    const topSpace = labelSize + 14 * u;
    const botSpace = pctSize + 14 * u;

    const trackH = Math.max(16 * u, totalH - topSpace - botSpace);
    const trackW = Math.max(6, 18 * u);
    const trackX = bx + (bw - trackW) * 0.5;
    const trackY = by + topSpace;

    // Label above
    ctx.font = `bold ${labelSize}px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(String(label).toUpperCase(), bx + bw * 0.5, by + topSpace * 0.52);

    // Dark track
    roundRectPath(ctx, trackX, trackY, trackW, trackH, trackW * 0.5);
    ctx.fillStyle = 'rgba(18, 22, 30, 0.92)';
    ctx.fill();
    ctx.lineWidth = Math.max(1, 1.5 * u);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.stroke();

    // Gradient fill (pale -> amber -> red)
    const pulse = val > 0.7 ? 0.92 + 0.08 * Math.sin(t * 8.0) : 1;
    const fillH = Math.max(0, (trackH - 4 * u) * val * pulse);
    if (fillH > 0.5) {
      const innerX = trackX + 2 * u;
      const innerW = Math.max(2, trackW - 4 * u);
      const fillY = trackY + trackH - 2 * u - fillH;

      const grad = ctx.createLinearGradient(0, trackY + trackH, 0, trackY);
      grad.addColorStop(0, '#f1f5f9');
      grad.addColorStop(0.45, '#f59e0b');
      grad.addColorStop(1, '#e5383b');

      ctx.save();
      roundRectPath(ctx, innerX, trackY + 2 * u, innerW, trackH - 4 * u, innerW * 0.5);
      ctx.clip();
      ctx.fillStyle = grad;
      ctx.fillRect(innerX, fillY, innerW, fillH + 2 * u);
      ctx.restore();
    }

    // Tick marks along right side of track
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = Math.max(1, 1.2 * u);
    for (let i = 1; i <= 3; i++) {
      const ty = trackY + (trackH * i) / 4;
      ctx.beginPath();
      ctx.moveTo(trackX + trackW + 3 * u, ty);
      ctx.lineTo(trackX + trackW + 8 * u, ty);
      ctx.stroke();
    }

    // Percent below
    const pctText = `${Math.round(val * 100)}%`;
    ctx.font = `bold ${pctSize}px ${font}`;
    ctx.fillStyle = val > 0.75 ? '#ff6b6b' : '#ffffff';
    ctx.fillText(pctText, bx + bw * 0.5, trackY + trackH + botSpace * 0.52);

    return { x: bx, y: by, w: bw, h: totalH };
  });
}
