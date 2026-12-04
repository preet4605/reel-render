/**
 * scene.mjs — Reusable 2.5D Fake-3D Shot Compositor for ROOT ACCESS – Arc 1.
 *
 * Renders deterministic 1080x1920 (or scaled) frames from a declarative shot spec:
 * - 5-plane parallax environments (sky 0.1x, far 0.4x, mid 1.0x, near 1.3x, fg 1.6x)
 * - Keyframed camera track (x, y, zoom, dutchDeg, handheld breathe/shake) with easing
 * - Actors inserted between any depth layers (default after 'mid')
 * - Wet puddle reflections (flipped, rippled, dimmed) beneath actors
 * - Motivated warm tungsten cone/spill & cyan/magenta neon rim/spill lighting
 * - 3-depth parallax rain stack (back, mid, fg) + depth fog bands + ground mist
 * - Per-layer DOF blur (far & fg) via core.withDofBlur
 * - Filmic finish: edge chromatic aberration, vignette, seeded grain, dark-noir grade
 * - Top-centre title cards & bottom-safe Hinglish captions (Noto Sans Bold)
 */

import { createCanvas } from '../../skill/film-studio/engine/lib/canvas.mjs';
import { PALETTE } from './assets/palette.mjs';
import {
  applyParallaxTransform,
  clamp,
  clamp01,
  drawGlow,
  drawSafeText,
  drawSoftShadow,
  easeInOutQuad,
  easeOutCubic,
  ensureFontsLoaded,
  hashSeed,
  hexToRgba,
  lerp,
  mulberry32,
  withCleanCtx,
  withDofBlur,
} from './assets/core.mjs';
import { drawRainLayer } from './assets/fx/rain_system.mjs';
import { draw as drawTitleCard } from './assets/hud/title_cards.mjs';

export const PARALLAX_FACTORS = Object.freeze({
  sky: 0.1,
  far: 0.4,
  mid: 1.0,
  near: 1.3,
  fg: 1.6,
});

const EASINGS = {
  linear: (t) => t,
  easeInOutQuad,
  easeOutCubic,
  easeInCubic: (t) => t * t * t,
  easeInOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
};

// Reusable offscreen scratch buffers to avoid per-frame allocations on ARM64.
const scratchBuffers = new Map();
function getScratch(key, w, h) {
  let entry = scratchBuffers.get(key);
  if (!entry || entry.w !== w || entry.h !== h) {
    const canvas = createCanvas(w, h);
    entry = { w, h, canvas, ctx: canvas.getContext('2d') };
    scratchBuffers.set(key, entry);
  }
  return entry;
}

/**
 * Fast deterministic DOF blur using bilinear downsampling (avoids slow CPU Skia filter on ARM64).
 */
function withFastDofBlur(ctx, w, h, dof, key, drawFn) {
  const amt = clamp01(dof);
  if (amt <= 0.01) {
    drawFn(ctx);
    return;
  }
  const scale = clamp(0.45 - amt * 0.28, 0.14, 0.45);
  const bw = Math.max(16, Math.round(w * scale));
  const bh = Math.max(16, Math.round(h * scale));
  const buf = getScratch(`dof_${key}`, bw, bh);

  buf.ctx.save();
  buf.ctx.clearRect(0, 0, bw, bh);
  buf.ctx.scale(bw / w, bh / h);
  drawFn(buf.ctx);
  buf.ctx.restore();

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(buf.canvas, 0, 0, bw, bh, 0, 0, w, h);
  ctx.restore();
}

/**
 * Evaluate a keyframed camera track at time t (seconds) deterministically.
 */
export function evalCameraTrack(track = [], t = 0, seed = 1) {
  const base = { x: 0, y: 0, zoom: 1, dutchDeg: 0, shakeX: 0, shakeY: 0 };
  if (!Array.isArray(track) || track.length === 0) return base;

  const sorted = track;
  let k0 = sorted[0];
  let k1 = sorted[sorted.length - 1];

  if (t <= k0.t) {
    k1 = k0;
  } else if (t >= k1.t) {
    k0 = k1;
  } else {
    for (let i = 0; i < sorted.length - 1; i++) {
      if (t >= sorted[i].t && t <= sorted[i + 1].t) {
        k0 = sorted[i];
        k1 = sorted[i + 1];
        break;
      }
    }
  }

  const span = Math.max(1e-6, (k1.t ?? 0) - (k0.t ?? 0));
  const rawU = k0 === k1 ? 0 : clamp01((t - k0.t) / span);
  const easeFn = EASINGS[k1.ease || k0.ease] || EASINGS.linear;
  const u = easeFn(rawU);

  const x = lerp(k0.x ?? 0, k1.x ?? 0, u);
  const y = lerp(k0.y ?? 0, k1.y ?? 0, u);
  const zoom = lerp(k0.zoom ?? 1, k1.zoom ?? 1, u);
  const dutchDeg = lerp(k0.dutchDeg ?? 0, k1.dutchDeg ?? 0, u);

  const shakeAmp = lerp(k0.shakeAmp ?? 0, k1.shakeAmp ?? 0, u);
  const shakeFreq = lerp(k0.shakeFreq ?? 0.8, k1.shakeFreq ?? 0.8, u);
  let shakeX = 0;
  let shakeY = 0;
  if (shakeAmp > 0.001) {
    const ph = (seed % 97) * 0.13;
    const w1 = t * shakeFreq * Math.PI * 2;
    shakeX = (Math.sin(w1 + ph) * 0.75 + Math.sin(w1 * 2.13 + ph * 1.7) * 0.25) * shakeAmp;
    shakeY = (Math.cos(w1 * 0.87 + ph * 2.1) * 0.78 + Math.cos(w1 * 1.91 + ph) * 0.22) * shakeAmp;
  }

  return { x, y, zoom, dutchDeg, shakeX, shakeY };
}

/**
 * Evaluate a 3D perspective camera track at time t (seconds) deterministically.
 */
export function evalCamera3D(track = [], t = 0, seed = 1) {
  const base = {
    x: 0,
    y: 1.7,
    z: 0,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    zoom: 1,
    focalPx: null,
    shakeX: 0,
    shakeY: 0,
  };
  if (!Array.isArray(track) || track.length === 0) return base;

  let k0 = track[0];
  let k1 = track[track.length - 1];
  if (t <= k0.t) {
    k1 = k0;
  } else if (t >= k1.t) {
    k0 = k1;
  } else {
    for (let i = 0; i < track.length - 1; i++) {
      if (t >= track[i].t && t <= track[i + 1].t) {
        k0 = track[i];
        k1 = track[i + 1];
        break;
      }
    }
  }

  const span = Math.max(1e-6, (k1.t ?? 0) - (k0.t ?? 0));
  const rawU = k0 === k1 ? 0 : clamp01((t - k0.t) / span);
  const easeFn = EASINGS[k1.ease || k0.ease] || EASINGS.linear;
  const u = easeFn(rawU);

  const x = lerp(k0.x ?? 0, k1.x ?? 0, u);
  const y = lerp(k0.y ?? 1.7, k1.y ?? 1.7, u);
  const z = lerp(k0.z ?? 0, k1.z ?? 0, u);
  const yawDeg = lerp(k0.yawDeg ?? 0, k1.yawDeg ?? 0, u);
  const pitchDeg = lerp(k0.pitchDeg ?? 0, k1.pitchDeg ?? 0, u);
  const rollDeg = lerp(k0.rollDeg ?? 0, k1.rollDeg ?? 0, u);
  const zoom = lerp(k0.zoom ?? 1, k1.zoom ?? 1, u);
  const focalPx = k0.focalPx ?? k1.focalPx ?? null;

  const shakeAmp = lerp(k0.shakeAmp ?? 0, k1.shakeAmp ?? 0, u);
  const shakeFreq = lerp(k0.shakeFreq ?? 0.8, k1.shakeFreq ?? 0.8, u);
  let shakeX = 0;
  let shakeY = 0;
  if (shakeAmp > 0.001) {
    const ph = (seed % 97) * 0.13;
    const w1 = t * shakeFreq * Math.PI * 2;
    shakeX = (Math.sin(w1 + ph) * 0.75 + Math.sin(w1 * 2.13 + ph * 1.7) * 0.25) * shakeAmp;
    shakeY = (Math.cos(w1 * 0.87 + ph * 2.1) * 0.78 + Math.cos(w1 * 1.91 + ph) * 0.22) * shakeAmp;
  }

  return { x, y, z, yawDeg, pitchDeg, rollDeg, zoom, focalPx, shakeX, shakeY };
}

/**
 * Project a 3D world point (wx, wy, wz) to 2D screen coordinates.
 * World axes: X = right, Y = up (0 is ground), Z = into alley.
 */
export function projectPoint(wx, wy, wz, cam = {}, width = 1080, height = 1920) {
  const s = width / 1080;
  const dx = wx - (cam.x ?? 0);
  const dy = wy - (cam.y ?? 1.7);
  const dz = wz - (cam.z ?? 0);

  const yaw = ((cam.yawDeg ?? 0) * Math.PI) / 180;
  const pitch = ((cam.pitchDeg ?? 0) * Math.PI) / 180;
  const roll = ((cam.rollDeg ?? 0) * Math.PI) / 180;

  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = dx * cy - dz * sy;
  const z1 = dx * sy + dz * cy;
  const y1 = dy;

  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const y2 = y1 * cp - z1 * sp;
  const z2 = y1 * sp + z1 * cp;
  const x2 = x1;

  const near = 0.18;
  const focal = (cam.focalPx ?? 1240 * s) * (cam.zoom ?? 1);
  if (z2 <= near) {
    const clampedZ = near;
    const scale = focal / clampedZ;
    return {
      x: width * 0.5 + x2 * scale + (cam.shakeX ?? 0) * s,
      y: height * 0.5 - y2 * scale + (cam.shakeY ?? 0) * s,
      z: z2,
      scale,
      visible: false,
    };
  }

  const scale = focal / z2;
  let px = x2 * scale;
  let py = -y2 * scale;
  if (Math.abs(roll) > 1e-5) {
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    const rx = px * cr - py * sr;
    const ry = px * sr + py * cr;
    px = rx;
    py = ry;
  }

  return {
    x: width * 0.5 + px + (cam.shakeX ?? 0) * s,
    y: height * 0.5 + py + (cam.shakeY ?? 0) * s,
    z: z2,
    scale,
    visible: true,
  };
}

/**
 * Compute the 2D screen vanishing point of the +Z alley axis.
 */
export function getVanishingPoint(cam = {}, width = 1080, height = 1920) {
  const s = width / 1080;
  const yaw = ((cam.yawDeg ?? 0) * Math.PI) / 180;
  const pitch = ((cam.pitchDeg ?? 0) * Math.PI) / 180;
  const roll = ((cam.rollDeg ?? 0) * Math.PI) / 180;

  const x1 = -Math.sin(yaw);
  const z1 = Math.cos(yaw);
  const y2 = -z1 * Math.sin(pitch);
  const z2 = Math.max(0.05, z1 * Math.cos(pitch));

  const focal = (cam.focalPx ?? 1240 * s) * (cam.zoom ?? 1);
  let px = (x1 / z2) * focal;
  let py = -(y2 / z2) * focal;
  if (Math.abs(roll) > 1e-5) {
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    const rx = px * cr - py * sr;
    const ry = px * sr + py * cr;
    px = rx;
    py = ry;
  }
  return {
    x: width * 0.5 + px + (cam.shakeX ?? 0) * s,
    y: height * 0.5 + py + (cam.shakeY ?? 0) * s,
  };
}

/**
 * Draw a 2D canvas/image onto a vertical 3D wall quad with perspective-correct horizontal slicing.
 * quad3d: { x0, z0, x1, z1, yTop, yBot }
 */
export function drawWallTexturedQuad(ctx, tex, quad3d, cam, width, height, slices = 16) {
  const { x0, z0, x1, z1, yTop, yBot } = quad3d;
  const texW = tex.width;
  const texH = tex.height;
  if (!texW || !texH) return;

  const sw = texW / slices;
  for (let i = 0; i < slices; i++) {
    const u0 = i / slices;
    const u1 = (i + 1) / slices;
    const wx0 = lerp(x0, x1, u0);
    const wz0 = lerp(z0, z1, u0);
    const wx1 = lerp(x0, x1, u1);
    const wz1 = lerp(z0, z1, u1);

    const t0 = projectPoint(wx0, yTop, wz0, cam, width, height);
    const b0 = projectPoint(wx0, yBot, wz0, cam, width, height);
    const t1 = projectPoint(wx1, yTop, wz1, cam, width, height);
    const b1 = projectPoint(wx1, yBot, wz1, cam, width, height);
    if (!t0.visible && !t1.visible) continue;

    const dw = t1.x - t0.x;
    const dy = t1.y - t0.y;
    const h0 = b0.y - t0.y;
    const h1 = b1.y - t1.y;
    const hMax = Math.max(h0, h1);
    if (Math.abs(dw) < 0.25 || hMax < 0.5) continue;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(t0.x - 0.5, t0.y);
    ctx.lineTo(t1.x + 0.5, t1.y);
    ctx.lineTo(b1.x + 0.5, b1.y);
    ctx.lineTo(b0.x - 0.5, b0.y);
    ctx.closePath();
    ctx.clip();

    ctx.setTransform(dw / sw, dy / sw, 0, hMax / texH, t0.x, t0.y);
    ctx.drawImage(tex, i * sw, 0, Math.min(texW - i * sw, sw + 0.8), texH, 0, 0, sw + 0.8, texH);
    ctx.restore();
  }
}

/**
 * Draw a horizontal atmospheric depth-fog band between parallax planes.
 */
function drawDepthFogBand(ctx, width, height, s, cam, factor, cfg, t) {
  if (!cfg) return;
  const {
    y = height * 0.55,
    bandHeight = 240 * s,
    color = PALETTE.RAIN_LIGHT,
    alpha = 0.24,
    driftSpeed = 14,
  } = cfg;

  withCleanCtx(ctx, () => {
    applyParallaxTransform(ctx, cam, factor, width, height);
    const drift = Math.sin(t * 0.45 + factor * 2.1) * driftSpeed * s;
    const top = y - bandHeight * 0.5;
    const grad = ctx.createLinearGradient(0, top, 0, top + bandHeight);
    grad.addColorStop(0, hexToRgba(color, 0));
    grad.addColorStop(0.5, hexToRgba(color, alpha));
    grad.addColorStop(1, hexToRgba(color, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(-360 * s + drift, top, width + 720 * s, bandHeight);
  });
}

/**
 * Draw knee-height drifting ground mist across the alley floor.
 */
function drawGroundMist(ctx, width, height, s, cam, cfg, t, seed) {
  if (!cfg) return;
  const factor = PARALLAX_FACTORS[cfg.layer || 'mid'] ?? 1.0;
  const baseY = (cfg.y ?? 1180) * s;
  const spread = (cfg.height ?? 160) * s;
  const color = cfg.color ?? PALETTE.RAIN_LIGHT;
  const alpha = cfg.alpha ?? 0.22;

  withCleanCtx(ctx, () => {
    applyParallaxTransform(ctx, cam, factor, width, height);
    const rng = mulberry32(hashSeed(seed, 'ground_mist'));
    for (let i = 0; i < 4; i++) {
      const cx = width * (0.15 + i * 0.24) + Math.sin(t * (0.35 + i * 0.08) + rng() * 6) * 48 * s;
      const cy = baseY + (i % 2 === 0 ? -10 : 14) * s;
      const rx = (280 + rng() * 140) * s;
      const ry = spread * (0.45 + rng() * 0.25);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, hexToRgba(color, alpha));
      g.addColorStop(1, hexToRgba(color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });
}

/**
 * Draw motivated lights: warm tungsten door/awning cone + neon cyan/magenta spill.
 */
function drawMotivatedLights(ctx, width, height, s, cam, lights = [], t = 0) {
  if (!Array.isArray(lights) || lights.length === 0) return;

  for (let i = 0; i < lights.length; i++) {
    const l = lights[i];
    const factor = PARALLAX_FACTORS[l.layer || 'mid'] ?? 1.0;

    withCleanCtx(ctx, () => {
      applyParallaxTransform(ctx, cam, factor, width, height);
      ctx.globalCompositeOperation = 'lighter';
      const flicker = l.flicker ? 0.9 + 0.1 * Math.sin(t * l.flicker + i * 1.7) : 1.0;
      const intensity = (l.intensity ?? 0.45) * flicker;
      const color = l.color ?? PALETTE.HEAT_AMBER;

      if (l.type === 'cone') {
        const x = (l.x ?? 0) * s;
        const y = (l.y ?? 0) * s;
        const spreadX = (l.spreadX ?? 210) * s;
        const lenY = (l.lenY ?? 360) * s;
        const topW = (l.topW ?? 44) * s;
        const dirX = (l.dirX ?? 0) * s;

        const g = ctx.createLinearGradient(x, y, x + dirX, y + lenY);
        g.addColorStop(0, hexToRgba(color, intensity));
        g.addColorStop(0.55, hexToRgba(color, intensity * 0.35));
        g.addColorStop(1, hexToRgba(color, 0));

        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - topW * 0.5, y);
        ctx.lineTo(x + topW * 0.5, y);
        ctx.lineTo(x + dirX + spreadX, y + lenY);
        ctx.lineTo(x + dirX - spreadX, y + lenY);
        ctx.closePath();
        ctx.fill();
      } else {
        drawGlow(ctx, (l.x ?? 0) * s, (l.y ?? 0) * s, (l.radius ?? 180) * s, color, intensity);
      }
    });
  }
}

/**
 * Draw flipped, rippled, dimmed wet puddle reflection of an actor below their feet.
 */
function drawActorReflection(ctx, actor, width, height, s, cam, factor, t, seed) {
  const refl = actor.reflection;
  if (!refl || !actor.module?.draw) return;

  const ax = (actor.x ?? 0) * s;
  const ay = (actor.y ?? 0) * s;
  const ascale = (actor.scale ?? 1) * s;
  const alpha = refl.alpha ?? 0.28;
  const puddleY = (refl.puddleY ?? actor.y ?? 0) * s;
  const puddleH = (refl.height ?? 190) * s;

  // Render actor once into a compact scratch canvas, then slice-blit rippled & flipped.
  const rw = Math.max(128, Math.round(320 * ascale));
  const rh = Math.max(256, Math.round(520 * ascale));
  const buf = getScratch('actor_refl', rw, rh);
  buf.ctx.clearRect(0, 0, rw, rh);
  withCleanCtx(buf.ctx, () => {
    actor.module.draw(buf.ctx, {
      x: rw * 0.5,
      y: rh * 0.94,
      scale: ascale,
      view: actor.view,
      state: actor.state,
      pose: actor.pose,
      expression: actor.expression,
      facing: actor.facing ?? 1,
      light: actor.light,
      t,
      seed,
      data: actor.data,
    });
  });

  withCleanCtx(ctx, () => {
    applyParallaxTransform(ctx, cam, factor, width, height);

    // Clip to puddle area below feet
    ctx.beginPath();
    ctx.ellipse(ax, puddleY + puddleH * 0.34, rw * 0.72, puddleH * 0.45, 0, 0, Math.PI * 2);
    ctx.clip();

    ctx.globalAlpha = alpha;
    const slices = 18;
    const srcBot = rh * 0.94;
    const sliceSrcH = (rh * 0.85) / slices;
    const sliceDstH = puddleH / slices;

    for (let i = 0; i < slices; i++) {
      const sy = srcBot - (i + 1) * sliceSrcH;
      const dy = puddleY + i * sliceDstH;
      const wave = Math.sin(t * 4.2 + i * 0.85 + seed * 0.3) * (2.5 + i * 0.35) * s;
      const fade = 1 - (i / slices) * 0.65;
      ctx.globalAlpha = alpha * fade;
      ctx.drawImage(
        buf.canvas,
        0,
        sy,
        rw,
        sliceSrcH,
        ax - rw * 0.5 + wave,
        dy,
        rw,
        sliceDstH + 1,
      );
    }

    // Subtle neon shimmer lines across the puddle reflection
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.22;
    for (let j = 0; j < 5; j++) {
      const ly = puddleY + (14 + j * 24) * s;
      const lw = (60 + ((j * 37) % 70)) * s;
      const lx = ax + Math.sin(t * 2.5 + j * 1.9) * 26 * s - lw * 0.5;
      ctx.fillStyle = j % 2 === 0 ? PALETTE.ROOT_CYAN : PALETTE.HEAT_AMBER;
      ctx.fillRect(lx, ly, lw, 2.2 * s);
    }
  });
}

/**
 * Draw actor with optional directional rim/edge tint pass.
 */
function drawActor(ctx, actor, width, height, s, cam, factor, t, seed) {
  if (!actor.module?.draw) return;

  withCleanCtx(ctx, () => {
    applyParallaxTransform(ctx, cam, factor, width, height);

    const drawFn = (targetCtx) => {
      actor.module.draw(targetCtx, {
        x: (actor.x ?? 0) * s,
        y: (actor.y ?? 0) * s,
        scale: (actor.scale ?? 1) * s,
        width,
        height,
        view: actor.view,
        state: actor.state,
        pose: actor.pose,
        expression: actor.expression,
        facing: actor.facing ?? 1,
        light: actor.light,
        t,
        seed,
        data: actor.data,
      });
    };

    if ((actor.dof ?? 0) > 0.01) {
      withDofBlur(ctx, width, height, actor.dof, drawFn);
    } else {
      drawFn(ctx);
    }
  });
}

/**
 * Draw filmic finish: subtle edge chromatic aberration, vignette, and deterministic grain.
 */
function drawFilmicFinish(ctx, width, height, s, frame, seed, grade = {}) {
  const {
    vignette = 0.58,
    grain = 0.055,
    aberration = 0.24,
  } = grade;

  withCleanCtx(ctx, () => {
    // Edge chromatic aberration (fast radial cyan/magenta fringe at frame corners)
    if (aberration > 0.01) {
      ctx.globalCompositeOperation = 'screen';
      const edgeW = Math.round(48 * s);
      const leftG = ctx.createLinearGradient(0, 0, edgeW, 0);
      leftG.addColorStop(0, hexToRgba(PALETTE.ROOT_CYAN, aberration * 0.14));
      leftG.addColorStop(1, hexToRgba(PALETTE.ROOT_CYAN, 0));
      ctx.fillStyle = leftG;
      ctx.fillRect(0, 0, edgeW, height);

      const rightG = ctx.createLinearGradient(width - edgeW, 0, width, 0);
      rightG.addColorStop(0, hexToRgba(PALETTE.NEON_MAGENTA, 0));
      rightG.addColorStop(1, hexToRgba(PALETTE.NEON_MAGENTA, aberration * 0.14));
      ctx.fillStyle = rightG;
      ctx.fillRect(width - edgeW, 0, edgeW, height);
    }

    // Dark-noir vignette
    if (vignette > 0.01) {
      ctx.globalCompositeOperation = 'source-over';
      const cx = width * 0.5;
      const cy = height * 0.5;
      const vg = ctx.createRadialGradient(cx, cy, Math.min(width, height) * 0.32, cx, cy, Math.hypot(cx, cy));
      vg.addColorStop(0, hexToRgba(PALETTE.INK_BLACK, 0));
      vg.addColorStop(0.65, hexToRgba(PALETTE.INK_BLACK, vignette * 0.28));
      vg.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, vignette));
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, width, height);
    }

    // Subtle deterministic film grain
    if (grain > 0.005) {
      const rng = mulberry32(hashSeed(seed, frame, 'film_grain'));
      const count = 420;
      for (let i = 0; i < count; i++) {
        const gx = rng() * width;
        const gy = rng() * height;
        const sz = (0.8 + rng() * 1.4) * s;
        const a = grain * (0.4 + rng() * 0.8);
        ctx.fillStyle = hexToRgba(rng() > 0.45 ? PALETTE.SYSTEM_WHITE : PALETTE.INK_BLACK, a);
        ctx.fillRect(gx, gy, sz, sz);
      }
    }
  });
}

/**
 * Draw top-centre safe-zone title card with fade in/out.
 */
function drawTitleOverlay(ctx, width, s, cfg, t, seed) {
  if (!cfg) return;
  const start = cfg.start ?? 0;
  const end = cfg.end ?? 999;
  if (t < start || t > end) return;

  const fadeIn = clamp01((t - start) / (cfg.fadeIn ?? 0.35));
  const fadeOut = clamp01((end - t) / (cfg.fadeOut ?? 0.35));
  const alpha = Math.min(fadeIn, fadeOut);
  if (alpha <= 0.01) return;

  withCleanCtx(ctx, () => {
    ctx.globalAlpha = alpha;
    if (cfg.mode === 'hud_card') {
      // Scale & place hud/title_cards.mjs into top-centre safe zone
      const sc = cfg.scale ?? 0.46;
      ctx.translate(width * 0.5 - 490 * sc * s, 210 * s - 840 * sc * s);
      ctx.scale(sc, sc);
      drawTitleCard(ctx, {
        width,
        height: Math.round(width * (16 / 9)),
        state: cfg.state || 'ep01_the_cut',
        t: t - start,
        seed,
      });
    } else {
      // Clean top-centre safe-zone title ("THE CUT")
      const cx = 490 * s;
      const cy = 265 * s;
      drawGlow(ctx, cx, cy, 220 * s, PALETTE.HEAT_ORANGE, 0.18 * alpha);
      drawSafeText(ctx, cfg.title || 'THE CUT', cx, cy, {
        s,
        size: cfg.size ?? 74,
        color: PALETTE.SYSTEM_WHITE,
        strokeColor: PALETTE.INK_BLACK,
        strokeWidth: 7,
        align: 'center',
        baseline: 'middle',
      });
      if (cfg.subtitle) {
        drawSafeText(ctx, cfg.subtitle, cx, cy + 52 * s, {
          s,
          size: 28,
          color: PALETTE.HEAT_AMBER,
          strokeColor: PALETTE.INK_BLACK,
          strokeWidth: 4.5,
          align: 'center',
          baseline: 'middle',
        });
      }
    }
  });
}

/**
 * Draw Hinglish caption in the bottom safe zone (y ~ 1420..1490, x ~ 480 centered inside 60..900).
 */
function drawCaptionOverlay(ctx, s, cfg, t) {
  if (!cfg || !cfg.text) return;
  const start = cfg.start ?? 0;
  const end = cfg.end ?? 999;
  if (t < start || t > end) return;

  const fadeIn = clamp01((t - start) / (cfg.fadeIn ?? 0.2));
  const fadeOut = clamp01((end - t) / (cfg.fadeOut ?? 0.2));
  const alpha = Math.min(fadeIn, fadeOut);
  if (alpha <= 0.01) return;

  withCleanCtx(ctx, () => {
    ctx.globalAlpha = alpha;
    const cx = (cfg.x ?? 480) * s;
    const cy = (cfg.y ?? 1455) * s;
    ctx.shadowColor = hexToRgba(PALETTE.INK_BLACK, 0.85);
    ctx.shadowBlur = 10 * s;
    ctx.shadowOffsetY = 3 * s;
    drawSafeText(ctx, cfg.text, cx, cy, {
      s,
      size: cfg.size ?? 52,
      color: PALETTE.SYSTEM_WHITE,
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: 6,
      align: 'center',
      baseline: 'middle',
      maxWidth: 800 * s,
    });
  });
}

/**
 * Draw a 3D volumetric light shaft spilling from a 3D opening (e.g. half-open shutter)
 * across the rain, with rain streaks lit inside the cone.
 */
function drawVolumetricShaft(ctx, shaft, cam, width, height, s, t, seed) {
  if (!shaft) return;
  const pTopL = projectPoint(shaft.x0, shaft.yTop, shaft.z0, cam, width, height);
  const pTopR = projectPoint(shaft.x1, shaft.yTop, shaft.z1, cam, width, height);
  const pBotL = projectPoint(shaft.tx0, shaft.tyBot ?? 0, shaft.tz0, cam, width, height);
  const pBotR = projectPoint(shaft.tx1, shaft.tyBot ?? 0, shaft.tz1, cam, width, height);
  if (!pTopL.visible && !pTopR.visible && !pBotL.visible && !pBotR.visible) return;

  const col = shaft.color ?? PALETTE.HEAT_AMBER;
  const flicker = shaft.flicker ? 0.92 + 0.08 * Math.sin(t * shaft.flicker + 1.1) : 1.0;
  const intensity = (shaft.intensity ?? 0.28) * flicker;

  const topMidX = (pTopL.x + pTopR.x) * 0.5;
  const topMidY = (pTopL.y + pTopR.y) * 0.5;
  const botMidX = (pBotL.x + pBotR.x) * 0.5;
  const botMidY = (pBotL.y + pBotR.y) * 0.5;

  withCleanCtx(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(pTopL.x, pTopL.y);
    ctx.lineTo(pTopR.x, pTopR.y);
    ctx.lineTo(pBotR.x, pBotR.y);
    ctx.lineTo(pBotL.x, pBotL.y);
    ctx.closePath();

    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(topMidX, topMidY, botMidX, botMidY);
    g.addColorStop(0, hexToRgba(PALETTE.HEAT_WHITE_HOT, intensity * 0.85));
    g.addColorStop(0.28, hexToRgba(col, intensity * 0.65));
    g.addColorStop(0.75, hexToRgba(col, intensity * 0.22));
    g.addColorStop(1, hexToRgba(col, 0));
    ctx.fillStyle = g;
    ctx.fill();

    // Lit rain streaks inside the volumetric cone
    ctx.clip();
    const minX = Math.min(pTopL.x, pTopR.x, pBotL.x, pBotR.x);
    const maxX = Math.max(pTopL.x, pTopR.x, pBotL.x, pBotR.x);
    const minY = Math.min(pTopL.y, pTopR.y, pBotL.y, pBotR.y);
    const maxY = Math.max(pTopL.y, pTopR.y, pBotL.y, pBotR.y);
    const spanX = Math.max(40, maxX - minX);
    const spanY = Math.max(40, maxY - minY);

    const rng = mulberry32(hashSeed(seed, 'shaft_rain'));
    const count = shaft.rainCount ?? 55;
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, intensity * 1.45);
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const bx = rng() * spanX;
      const by = rng() * spanY;
      const sp = (850 + rng() * 380) * s;
      const len = (28 + rng() * 32) * s;
      const px = minX + ((bx + t * sp * 0.14) % spanX);
      const py = minY + ((by + t * sp) % spanY);
      ctx.lineWidth = (1.2 + rng() * 1.4) * s;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - len * 0.14, py - len);
      ctx.stroke();
    }
  });
}

/**
 * Draw a 3D-positioned actor with contact shadow + AO + clear rippled puddle reflection.
 */
function drawPerspectiveActor(ctx, actor, cam, width, height, s, t, seed) {
  if (!actor?.module?.draw) return;

  let ax;
  let ay;
  let ascale;
  if (Number.isFinite(actor.wx) && Number.isFinite(actor.wz)) {
    const p = projectPoint(actor.wx, actor.wy ?? 0, actor.wz, cam, width, height);
    if (!p.visible) return;
    ax = p.x;
    ay = p.y;
    const baseH = actor.baseHeightPx ?? 455;
    const targetH = (actor.heightMeters ?? 1.76) * p.scale;
    ascale = (targetH / baseH) * (actor.scaleMul ?? 1);
  } else {
    ax = (actor.x ?? width * 0.5) * s;
    ay = (actor.y ?? height * 0.78) * s;
    ascale = (actor.scale ?? 1) * s;
  }

  // 1. Soft contact shadow + tight AO at feet
  if (actor.contactShadow !== false) {
    const shAlpha = actor.contactShadowAlpha ?? 0.65;
    drawSoftShadow(ctx, ax, ay + 8 * s, 74 * ascale, 19 * ascale, shAlpha * 0.72, PALETTE.INK_BLACK);
    drawSoftShadow(ctx, ax, ay + 2 * s, 44 * ascale, 10 * ascale, shAlpha, PALETTE.INK_BLACK);
  }

  // 2. Clear rippled puddle reflection below feet
  if (actor.reflection) {
    const refl = actor.reflection;
    const alpha = refl.alpha ?? 0.44;
    const puddleH = (refl.height ?? 310) * (ascale / 2.4);
    const rw = Math.max(160, Math.round(240 * ascale));
    const rh = Math.max(320, Math.round(500 * ascale));
    const buf = getScratch('actor_refl_3d', rw, rh);
    buf.ctx.clearRect(0, 0, rw, rh);

    withCleanCtx(buf.ctx, () => {
      actor.module.draw(buf.ctx, {
        x: rw * 0.5,
        y: rh * 0.94,
        scale: ascale,
        width: rw,
        height: rh,
        view: actor.view,
        state: actor.state,
        pose: actor.pose,
        expression: actor.expression,
        facing: actor.facing ?? 1,
        light: actor.light,
        t,
        seed,
        data: actor.data,
      });
    });

    withCleanCtx(ctx, () => {
      const puddleY = ay + (refl.offsetY ?? 4) * s;
      const clipRx = (refl.rx ?? 240) * s;
      const clipRy = puddleH * 0.56;
      ctx.beginPath();
      ctx.ellipse(ax + (refl.offsetX ?? 0) * s, puddleY + clipRy * 0.78, clipRx, clipRy, 0, 0, Math.PI * 2);
      ctx.clip();

      const slices = 24;
      const srcBot = rh * 0.94;
      const sliceSrcH = (rh * 0.86) / slices;
      const sliceDstH = puddleH / slices;

      for (let i = 0; i < slices; i++) {
        const u = i / slices;
        const sy = srcBot - (i + 1) * sliceSrcH;
        const dy = puddleY + i * sliceDstH;
        const wave = Math.sin(t * 4.4 + i * 0.75 + seed * 0.3) * (2.5 + i * 0.45) * s;
        const fade = 1 - u * 0.72;
        ctx.globalAlpha = alpha * fade;
        ctx.drawImage(
          buf.canvas,
          0,
          sy,
          rw,
          sliceSrcH,
          ax - rw * 0.5 + wave,
          dy,
          rw,
          sliceDstH + 1.2,
        );
      }

      // Neon & warm water ripple glints across the reflection
      ctx.globalCompositeOperation = 'lighter';
      for (let j = 0; j < 7; j++) {
        const ly = puddleY + (14 + j * (puddleH * 0.12)) * s;
        const lw = (75 + ((j * 43) % 90)) * s;
        const lx = ax + Math.sin(t * 2.6 + j * 1.7) * 32 * s - lw * 0.5;
        ctx.globalAlpha = 0.28 * (1 - j / 8);
        ctx.fillStyle = j % 2 === 0 ? PALETTE.ROOT_CYAN : PALETTE.HEAT_AMBER;
        ctx.fillRect(lx, ly, lw, 2.5 * s);
      }
    });
  }

  // 3. Draw actor
  withCleanCtx(ctx, () => {
    actor.module.draw(ctx, {
      x: ax,
      y: ay,
      scale: ascale,
      width,
      height,
      view: actor.view,
      state: actor.state,
      pose: actor.pose,
      expression: actor.expression,
      facing: actor.facing ?? 1,
      light: actor.light,
      t,
      seed,
      data: actor.data,
    });
  });
}

function renderPerspectiveFrame(ctx, shot, frameIdx, width, height, fps, t, localT, seed) {
  const s = width / 1080;
  const cam = evalCamera3D(shot.camera, localT, seed);
  const env = shot.env;
  const actors = Array.isArray(shot.actors) ? shot.actors : [];
  const rainCfg = shot.rain || null;
  const shafts = Array.isArray(shot.lightShafts) ? shot.lightShafts : [];

  withCleanCtx(ctx, () => {
    ctx.fillStyle = PALETTE.RAIN_BG;
    ctx.fillRect(0, 0, width, height);

    // 1. Perspective 3D environment (sky, spires, fog, ground, walls, signs, cables, puddles)
    if (env?.drawPerspective) {
      env.drawPerspective(ctx, {
        width,
        height,
        state: shot.envState,
        cam,
        t,
        seed,
        shot,
      });
    } else if (env?.draw) {
      env.draw(ctx, {
        width,
        height,
        view: 'perspective',
        state: shot.envState,
        cam,
        t,
        seed,
      });
    }

    // 2. Back rain
    if (rainCfg) {
      drawRainLayer(
        ctx,
        'back',
        { x: -160 * s, y: -160 * s, w: width + 320 * s, h: height + 320 * s },
        {
          state: rainCfg.state || 'falling_3layer',
          pose: rainCfg.pose || 'normal',
          t,
          seed,
          s,
          density: rainCfg.density ?? 1.0,
          wind: rainCfg.wind ?? 0.14,
          cam: { x: cam.x * 120, y: -cam.y * 80 },
        },
      );
    }

    // 3. Volumetric light shafts (spilling from shutter through rain)
    for (let i = 0; i < shafts.length; i++) {
      drawVolumetricShaft(ctx, shafts[i], cam, width, height, s, t, seed);
    }

    // 4. Actors (sorted far-to-near by wz if present)
    const sortedActors = [...actors].sort((a, b) => (b.wz ?? 0) - (a.wz ?? 0));
    for (let i = 0; i < sortedActors.length; i++) {
      drawPerspectiveActor(ctx, sortedActors[i], cam, width, height, s, t, seed);
    }

    // 5. Mid rain (in front of actors)
    if (rainCfg) {
      drawRainLayer(
        ctx,
        'mid',
        { x: -160 * s, y: -160 * s, w: width + 320 * s, h: height + 320 * s },
        {
          state: rainCfg.state || 'falling_3layer',
          pose: rainCfg.pose || 'normal',
          t,
          seed,
          s,
          density: rainCfg.density ?? 1.0,
          wind: rainCfg.wind ?? 0.14,
          cam: { x: cam.x * 160, y: -cam.y * 100 },
        },
      );
    }

    // 6. Foreground blurred 3D objects passing very close to the lens
    if (env?.drawPerspectiveFg) {
      const fgDof = clamp(shot.fgDof ?? 0.58, 0, 1);
      const drawFg = (targetCtx) => {
        env.drawPerspectiveFg(targetCtx, {
          width,
          height,
          state: shot.envState,
          cam,
          t,
          seed,
        });
      };
      if (fgDof > 0.01) {
        withFastDofBlur(ctx, width, height, fgDof, 'persp_fg', drawFg);
      } else {
        drawFg(ctx);
      }
    }

    // 7. Foreground fat/blurred rain
    if (rainCfg) {
      const fgRainDof = clamp(rainCfg.fgDof ?? 0.35, 0, 1);
      const drawFgRain = (targetCtx) => {
        drawRainLayer(
          targetCtx,
          'fg',
          { x: -200 * s, y: -200 * s, w: width + 400 * s, h: height + 400 * s },
          {
            state: rainCfg.state || 'falling_3layer',
            pose: rainCfg.pose || 'normal',
            t,
            seed,
            s,
            density: rainCfg.density ?? 1.0,
            wind: rainCfg.wind ?? 0.15,
            cam: { x: cam.x * 220, y: -cam.y * 140 },
          },
        );
      };
      if (fgRainDof > 0.01) {
        withFastDofBlur(ctx, width, height, fgRainDof, 'fg_rain', drawFgRain);
      } else {
        drawFgRain(ctx);
      }
    }

    // 8. Filmic grade (edge CA, vignette, deterministic grain)
    drawFilmicFinish(ctx, width, height, s, frameIdx, seed, shot.grade);

    // 9. Title card & Hinglish captions
    drawTitleOverlay(ctx, width, s, shot.titleCard, t, seed);
    drawCaptionOverlay(ctx, s, shot.caption, t);
  });
}

/**
 * Render one deterministic frame from a shot description.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} shot - Shot descriptor
 * @param {number} frameIdx - Zero-based frame index
 * @param {object} [opts] - { width, height, fps }
 */
export function renderFrame(ctx, shot, frameIdx = 0, opts = {}) {
  ensureFontsLoaded();
  const width = opts.width ?? shot.width ?? 1080;
  const height = opts.height ?? shot.height ?? 1920;
  const fps = opts.fps ?? shot.fps ?? 30;
  const s = width / 1080;
  const t = opts.t ?? frameIdx / fps;
  const localT = t - (shot.startTime ?? 0);
  const seed = shot.seed ?? 101;

  if (shot.mode === 'perspective') {
    renderPerspectiveFrame(ctx, shot, frameIdx, width, height, fps, t, localT, seed);
    return;
  }

  const cam = evalCameraTrack(shot.camera, localT, seed);
  const env = shot.env;
  const envLayers = env?.LAYERS || ['sky', 'far', 'mid', 'near', 'fg'];
  const actors = Array.isArray(shot.actors) ? shot.actors : [];
  const rainCfg = shot.rain || null;
  const dofCfg = shot.dof || {};
  const fogBands = shot.fogBands || {};

  withCleanCtx(ctx, () => {
    ctx.fillStyle = PALETTE.RAIN_BG;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < envLayers.length; i++) {
      const layerName = envLayers[i];
      const factor = PARALLAX_FACTORS[layerName] ?? 1.0;

      // 1. Environment layer (with optional DOF blur)
      if (env?.drawLayer) {
        const layerDof = clamp(dofCfg[layerName] ?? 0, 0, 1);
        const drawEnvLayer = (targetCtx) => {
          env.drawLayer(targetCtx, layerName, {
            width,
            height,
            state: shot.envState,
            pose: shot.envPose,
            cam,
            t,
            seed,
          });
        };
        if (layerDof > 0.01) {
          withFastDofBlur(ctx, width, height, layerDof, layerName, drawEnvLayer);
        } else {
          drawEnvLayer(ctx);
        }
      }

      // 2. Depth fog bands between far, mid, and near
      if (fogBands[layerName]) {
        drawDepthFogBand(ctx, width, height, s, cam, factor, fogBands[layerName], t);
      }

      // 3. Back rain after 'far'
      if (layerName === 'far' && rainCfg) {
        drawRainLayer(
          ctx,
          'back',
          { x: -160 * s, y: -160 * s, w: width + 320 * s, h: height + 320 * s },
          {
            state: rainCfg.state || 'falling_3layer',
            pose: rainCfg.pose || 'normal',
            t,
            seed,
            s,
            density: rainCfg.density ?? 1.0,
            wind: rainCfg.wind ?? 0.14,
            cam,
          },
        );
      }

      // 4. Ground mist & motivated lighting on 'mid' before actors
      if (layerName === 'mid') {
        if (shot.groundMist) {
          drawGroundMist(ctx, width, height, s, cam, shot.groundMist, t, seed);
        }
        if (shot.lights) {
          drawMotivatedLights(ctx, width, height, s, cam, shot.lights, t);
        }
      }

      // 5. Wet puddle reflections & actors inserted after this layer
      const layerActors = actors.filter((a) => (a.layer || 'mid') === layerName);
      for (let a = 0; a < layerActors.length; a++) {
        drawActorReflection(ctx, layerActors[a], width, height, s, cam, factor, t, seed);
      }
      for (let a = 0; a < layerActors.length; a++) {
        drawActor(ctx, layerActors[a], width, height, s, cam, factor, t, seed);
      }

      // 6. Mid rain after 'mid' (in front of mid actors)
      if (layerName === 'mid' && rainCfg) {
        drawRainLayer(
          ctx,
          'mid',
          { x: -160 * s, y: -160 * s, w: width + 320 * s, h: height + 320 * s },
          {
            state: rainCfg.state || 'falling_3layer',
            pose: rainCfg.pose || 'normal',
            t,
            seed,
            s,
            density: rainCfg.density ?? 1.0,
            wind: rainCfg.wind ?? 0.14,
            cam,
          },
        );
      }

      // 7. Foreground fat/blurred rain after 'fg'
      if (layerName === 'fg' && rainCfg) {
        const fgRainDof = clamp(rainCfg.fgDof ?? 0.35, 0, 1);
        const drawFgRain = (targetCtx) => {
          drawRainLayer(
            targetCtx,
            'fg',
            { x: -200 * s, y: -200 * s, w: width + 400 * s, h: height + 400 * s },
            {
              state: rainCfg.state || 'falling_3layer',
              pose: rainCfg.pose || 'normal',
              t,
              seed,
              s,
              density: rainCfg.density ?? 1.0,
              wind: rainCfg.wind ?? 0.15,
              cam,
            },
          );
        };
        if (fgRainDof > 0.01) {
          withFastDofBlur(ctx, width, height, fgRainDof, 'fg_rain', drawFgRain);
        } else {
          drawFgRain(ctx);
        }
      }
    }

    // 8. Filmic grade (edge CA, vignette, deterministic grain)
    drawFilmicFinish(ctx, width, height, s, frameIdx, seed, shot.grade);

    // 9. Title card & Hinglish captions (outside camera shake/dutch so UI stays locked)
    drawTitleOverlay(ctx, width, s, shot.titleCard, t, seed);
    drawCaptionOverlay(ctx, s, shot.caption, t);
  });
}

export default {
  PARALLAX_FACTORS,
  evalCameraTrack,
  evalCamera3D,
  projectPoint,
  getVanishingPoint,
  drawWallTexturedQuad,
  renderFrame,
};
