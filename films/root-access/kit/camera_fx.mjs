/**
 * camera_fx.mjs — Pure, deterministic Camera Moves, Timing & Transitions kit
 * for ROOT ACCESS (1080x1920, 30 fps).
 *
 * Every function is stateless and deterministic in (frame or t, opts) so frames
 * can render independently in parallel.
 */

import {
  clamp,
  clamp01,
  hashSeed,
  hexToRgba,
  lerp,
  mulberry32,
} from '../assets/core.mjs';
import { PALETTE } from '../assets/palette.mjs';
import { ease } from '../ep01/lib/camera.mjs';
import { PARALLAX_FACTORS } from '../scene.mjs';
import { createCanvas } from '../../../skill/film-studio/engine/lib/canvas.mjs';

function resolveLayerFactors(layers) {
  if (!layers) return { ...PARALLAX_FACTORS };
  if (Array.isArray(layers)) {
    const out = {};
    for (const name of layers) {
      out[name] = PARALLAX_FACTORS[name] ?? 1.0;
    }
    return out;
  }
  return { ...layers };
}

/**
 * orbit — Fake-3D camera orbit for 2.5D parallax layers.
 *
 * Use when: circling a subject during a power-up, reveal, or tense standoff; not for locked-off static dialogue.
 *
 * @param {number} t01 - Normalized progress in [0, 1].
 * @param {object} [opts]
 * @param {number} [opts.degrees=20] - Total horizontal orbit sweep in degrees.
 * @param {number} [opts.radiusPx=240] - Virtual orbit radius in 1080p pixels.
 * @param {string[]|Record<string, number>} [opts.layers] - Layer names or parallax factor map.
 * @param {string} [opts.ease='easeInOutQuad'] - Easing curve name from camera.mjs.
 * @returns {{x: number, y: number, zoom: number, rot: number, dutchDeg: number, skewY: number, angleDeg: number, layerMultipliers: Record<string, number>, layerOffsets: Record<string, number>}}
 */
export function orbit(t01, opts = {}) {
  const {
    degrees = 20,
    radiusPx = 240,
    layers,
    ease: easeName = 'easeInOutQuad',
  } = opts;

  const u = ease(clamp01(t01), easeName);
  const angleDeg = lerp(-degrees * 0.5, degrees * 0.5, u);
  const rad = (angleDeg * Math.PI) / 180;

  const x = Math.sin(rad) * radiusPx;
  const y = (1 - Math.cos(rad)) * radiusPx * 0.15;
  const zoom = 1 + 0.03 * Math.sin(u * Math.PI);
  const rot = angleDeg * 0.08;
  const skewY = Math.sin(rad) * 0.04;

  const layerMultipliers = resolveLayerFactors(layers);
  const layerOffsets = {};
  for (const [name, factor] of Object.entries(layerMultipliers)) {
    layerOffsets[name] = x * factor;
  }

  return {
    x,
    y,
    zoom,
    rot,
    dutchDeg: rot,
    skewY,
    angleDeg,
    layerMultipliers,
    layerOffsets,
  };
}

/**
 * snapZoom — Fast Q.T.U. zoom with ease-out and a 1-frame overshoot settle.
 *
 * Use when: punctuating a sudden realization, threat lock, or eye-ring snap; not for gentle breathing pushes.
 *
 * @param {number} frame - Current shot-local frame.
 * @param {object} [opts]
 * @param {number} [opts.at=0] - Start frame of the snap zoom.
 * @param {number} [opts.from=1] - Starting zoom scale.
 * @param {number} [opts.to=1.35] - Final settled zoom scale.
 * @param {number} [opts.frames=4] - Duration of the snap in frames (including 1-frame overshoot).
 * @param {number} [opts.overshoot=0.08] - Fractional overshoot past `to` on the penultimate frame.
 * @returns {{x: number, y: number, zoom: number, rot: number, dutchDeg: number, skewY: number}}
 */
export function snapZoom(frame, opts = {}) {
  const {
    at = 0,
    from = 1,
    to = 1.35,
    frames = 4,
    overshoot = 0.08,
  } = opts;

  const dur = Math.max(1, Math.round(frames));
  const local = frame - at;
  let zoom = from;

  if (local <= 0) {
    zoom = from;
  } else if (local >= dur) {
    zoom = to;
  } else if (dur === 1) {
    zoom = to;
  } else {
    const peak = to + (to - from) * overshoot;
    const u = clamp01(local / (dur - 1));
    zoom = lerp(from, peak, ease(u, 'easeOutCubic'));
  }

  return {
    x: 0,
    y: 0,
    zoom,
    rot: 0,
    dutchDeg: 0,
    skewY: 0,
  };
}

/**
 * whipPan — High-velocity directional pan returning cam plus blurAmount (0..1) for whip_smear.
 *
 * Use when: attention jumps abruptly to a threat or off-screen sound; not for calm scenes.
 *
 * @param {number} frame - Current shot-local frame.
 * @param {object} [opts]
 * @param {number} [opts.at=0] - Start frame of the whip pan.
 * @param {'L'|'R'|'U'|'D'} [opts.dir='L'] - Pan direction.
 * @param {number} [opts.frames=6] - Whip duration in frames.
 * @param {number} [opts.distancePx=1400] - Total pan distance in pixels.
 * @returns {{x: number, y: number, zoom: number, rot: number, dutchDeg: number, skewY: number, blurAmount: number}}
 */
export function whipPan(frame, opts = {}) {
  const {
    at = 0,
    dir = 'L',
    frames = 6,
    distancePx = 1400,
  } = opts;

  const dur = Math.max(1, Math.round(frames));
  const local = frame - at;
  const dirs = {
    L: [-1, 0],
    R: [1, 0],
    U: [0, -1],
    D: [0, 1],
  };
  const [vx, vy] = dirs[String(dir).toUpperCase()] || dirs.L;

  let u = 0;
  let blurAmount = 0;
  if (local <= 0) {
    u = 0;
    blurAmount = 0;
  } else if (local >= dur) {
    u = 1;
    blurAmount = 0;
  } else {
    const rawU = local / dur;
    u = ease(rawU, 'easeInOutCubic');
    blurAmount = Math.sin(rawU * Math.PI);
  }

  const x = vx * distancePx * u;
  const y = vy * distancePx * u;
  const rot = vx * blurAmount * 1.5;
  const skewY = vx * blurAmount * 0.04;

  return {
    x,
    y,
    zoom: 1,
    rot,
    dutchDeg: rot,
    skewY,
    blurAmount,
  };
}

/**
 * dollyZoom — Vertigo effect where the subject keeps its scale while background layers scale inversely.
 *
 * Use when: conveying sudden dread, vertigo, or psychological realization; not for neutral establishing shots.
 *
 * @param {number} t01 - Normalized progress in [0, 1].
 * @param {object} [opts]
 * @param {number} [opts.strength=0.35] - Dolly-zoom intensity (>0 shrinks background, <0 enlarges background).
 * @param {string[]|Record<string, number>} [opts.layers] - Layer names or parallax factor map.
 * @param {string} [opts.ease='easeInOutQuad'] - Easing curve name.
 * @returns {{x: number, y: number, zoom: number, rot: number, dutchDeg: number, skewY: number, layerZooms: Record<string, number>}}
 */
export function dollyZoom(t01, opts = {}) {
  const {
    strength = 0.35,
    layers,
    ease: easeName = 'easeInOutQuad',
  } = opts;

  const u = ease(clamp01(t01), easeName);
  const baseScale = Math.max(0.1, 1 + strength * u);
  const factors = resolveLayerFactors(layers);

  const layerZooms = {};
  for (const [name, factor] of Object.entries(factors)) {
    layerZooms[name] = Math.pow(baseScale, factor - 1);
  }

  return {
    x: 0,
    y: 0,
    zoom: 1,
    rot: 0,
    dutchDeg: 0,
    skewY: 0,
    layerZooms,
  };
}

/**
 * speedRamp — Piecewise-linear time remap for slow-motion and speed bursts.
 *
 * Use when: dilating time around an impact, dodge, or power-up; not for dialogue lip-sync.
 *
 * @param {number} localFrame - Shot-local frame (>= 0).
 * @param {Array<{until: number, speed: number}>} [segments] - Ordered speed segments.
 * @returns {number} Continuous, monotonically non-decreasing fractional source frame.
 */
export function speedRamp(localFrame, segments = []) {
  if (localFrame <= 0) return 0;
  if (!Array.isArray(segments) || segments.length === 0) return localFrame;

  let prevUntil = 0;
  let acc = 0;

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const until = Math.max(prevUntil, seg.until ?? prevUntil);
    const speed = Math.max(0, seg.speed ?? 1);

    if (localFrame <= until) {
      return acc + (localFrame - prevUntil) * speed;
    }

    acc += (until - prevUntil) * speed;
    prevUntil = until;
  }

  const lastSpeed = Math.max(0, segments[segments.length - 1].speed ?? 1);
  return acc + (localFrame - prevUntil) * lastSpeed;
}

/**
 * onTwos — Quantize an animation frame index to a stepped cadence (default 2s).
 *
 * Use when: animating character poses on 2s (15 fps) or custom step; not for 1s camera moves.
 *
 * @param {number} frame - Frame index.
 * @param {number} [step=2] - Cadence step in frames.
 * @param {number} [offset=0] - Phase offset in frames.
 * @returns {number} Quantized frame index.
 */
export function onTwos(frame, step = 2, offset = 0) {
  const s = Math.max(1, Math.round(step));
  return Math.floor((frame - offset) / s) * s + offset;
}

/**
 * onThrees — Quantize an animation frame index to 3s (10 fps effective at 30 fps).
 *
 * Use when: animating calm dialogue, breathing loops, or background shivers; not for fast action.
 *
 * @param {number} frame - Frame index.
 * @param {number} [offset=0] - Phase offset in frames.
 * @returns {number} Quantized frame index.
 */
export function onThrees(frame, offset = 0) {
  return onTwos(frame, 3, offset);
}

/**
 * cadenceTime — Quantize time in seconds to a stepped frame cadence.
 *
 * Use when: driving time-based asset animations at 2s/3s cadence; not for 1s rain or camera pans.
 *
 * @param {number} t - Time in seconds.
 * @param {number} [step=2] - Cadence step in frames.
 * @param {number} [fps=30] - Timeline frames per second.
 * @returns {number} Quantized time in seconds.
 */
export function cadenceTime(t, step = 2, fps = 30) {
  const f = Math.floor(t * fps);
  return onTwos(f, step, 0) / fps;
}

/**
 * holdPose — Pose-to-pose keyframe evaluator with holds and in-between mix.
 *
 * Use when: staging crisp anime key poses with held beats and snappy in-betweens; not for continuous noise.
 *
 * @param {number} frame - Current frame.
 * @param {Array<{f: number, pose: any, hold?: number, ease?: string}>} keys - Keyframes.
 * @returns {{pose: any, nextPose: any, mix: number}}
 */
export function holdPose(frame, keys = []) {
  if (!Array.isArray(keys) || keys.length === 0) {
    return { pose: null, nextPose: null, mix: 0 };
  }

  const sorted = keys.length > 1 ? [...keys].sort((a, b) => a.f - b.f) : keys;
  const first = sorted[0];
  const last = sorted[sorted.length - 1];

  if (frame <= first.f) {
    const next = sorted.length > 1 ? sorted[1].pose : first.pose;
    return { pose: first.pose, nextPose: next, mix: 0 };
  }
  if (frame >= last.f) {
    return { pose: last.pose, nextPose: last.pose, mix: 0 };
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const k0 = sorted[i];
    const k1 = sorted[i + 1];
    if (frame >= k0.f && frame < k1.f) {
      if (k0.pose === k1.pose) {
        return { pose: k0.pose, nextPose: k1.pose, mix: 0 };
      }
      const holdEnd = k0.f + Math.max(0, k0.hold ?? 0);
      if (frame < holdEnd) {
        return { pose: k0.pose, nextPose: k1.pose, mix: 0 };
      }
      const span = Math.max(1e-6, k1.f - holdEnd);
      const rawMix = clamp01((frame - holdEnd) / span);
      const mix = k0.ease ? ease(rawMix, k0.ease) : rawMix;
      return { pose: k0.pose, nextPose: k1.pose, mix };
    }
  }

  return { pose: last.pose, nextPose: last.pose, mix: 0 };
}

function transitionProgress(frame, frames) {
  const total = Math.max(2, Math.round(frames ?? 8));
  if (frame <= 0) return 0;
  if (frame >= total - 1) return 1;
  return frame / (total - 1);
}

/**
 * hardCut — Instant frame-accurate cut between outgoing shot A and incoming shot B.
 *
 * Use when: default editorial cut between shots; not when a motivated wipe or flash is scripted.
 */
export function hardCut(ctx, w, h, opts = {}) {
  const { frame = 0, frames = 2, drawA, drawB } = opts;
  const u = transitionProgress(frame, frames);
  if (u >= 0.5) {
    if (drawB) drawB(ctx);
  } else if (drawA) {
    drawA(ctx);
  }
}

/**
 * jCut — Visual cut helper for J-cuts (audio leads incoming shot; visual cuts cleanly).
 *
 * Use when: incoming SFX/VO leads 6–18 frames before the visual cut; not for optical wipes.
 */
export function jCut(ctx, w, h, opts = {}) {
  hardCut(ctx, w, h, opts);
}

/**
 * lCut — Visual cut helper for L-cuts (outgoing audio trails into incoming shot; visual cuts cleanly).
 *
 * Use when: outgoing VO/SFX bridges across the cut into the next shot; not for optical wipes.
 */
export function lCut(ctx, w, h, opts = {}) {
  hardCut(ctx, w, h, opts);
}

/**
 * smashToBlack — Hard cut to INK_BLACK with an optional 1-frame PURE_WHITE pop first.
 *
 * Use when: slamming from tension into a title card or end card; not for soft scene bridges.
 */
export function smashToBlack(ctx, w, h, opts = {}) {
  const { frame = 0, frames = 6, drawA, drawB, whitePop = false } = opts;
  const total = Math.max(2, Math.round(frames));
  if (frame <= 0) {
    if (drawA) drawA(ctx);
    return;
  }
  if (frame >= total - 1) {
    if (drawB) drawB(ctx);
    return;
  }
  ctx.save();
  ctx.fillStyle = whitePop && frame === 1 && total >= 4 ? PALETTE.PURE_WHITE : PALETTE.INK_BLACK;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/**
 * flashCut — Inserts 2 PURE_WHITE frames between outgoing shot A and incoming shot B.
 *
 * Use when: bridging an electrical arc, weapon discharge, or sudden memory snap; not for calm transitions.
 */
export function flashCut(ctx, w, h, opts = {}) {
  const { frame = 0, frames = 4, drawA, drawB } = opts;
  const total = Math.max(4, Math.round(frames));
  if (frame <= 0) {
    if (drawA) drawA(ctx);
    return;
  }
  if (frame >= total - 1) {
    if (drawB) drawB(ctx);
    return;
  }
  const midStart = Math.max(1, Math.floor((total - 2) * 0.5));
  const midEnd = midStart + 1;
  if (frame >= midStart && frame <= midEnd) {
    ctx.save();
    ctx.fillStyle = PALETTE.PURE_WHITE;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } else if (frame < midStart) {
    if (drawA) drawA(ctx);
  } else if (drawB) {
    drawB(ctx);
  }
}

/**
 * steamWipe — Deterministic organic vapor mask sweeping across from A to B.
 *
 * Use when: pressurized steam or hatch vapor obscures the lens between shots (e.g. S22→S23); not for dry action cuts.
 */
export function steamWipe(ctx, w, h, opts = {}) {
  const { frame = 0, frames = 8, drawA, drawB, seed = 2223 } = opts;
  const u = transitionProgress(frame, frames);
  if (u <= 0) {
    if (drawA) drawA(ctx);
    return;
  }
  if (u >= 1) {
    if (drawB) drawB(ctx);
    return;
  }

  if (drawA) drawA(ctx);

  const bufB = createCanvas(w, h);
  const bCtx = bufB.getContext('2d');
  if (drawB) drawB(bCtx);

  const maskCanvas = createCanvas(w, h);
  const mCtx = maskCanvas.getContext('2d');
  const rng = mulberry32(hashSeed(seed, 'steam_wipe'));
  const frontY = lerp(h * 1.15, -h * 0.25, ease(u, 'easeInOutQuad'));

  const maskGrad = mCtx.createLinearGradient(0, frontY - h * 0.28, 0, frontY + h * 0.18);
  maskGrad.addColorStop(0, 'rgba(255,255,255,0)');
  maskGrad.addColorStop(0.55, 'rgba(255,255,255,0.75)');
  maskGrad.addColorStop(1, 'rgba(255,255,255,1)');
  mCtx.fillStyle = maskGrad;
  mCtx.fillRect(0, 0, w, h);

  // Organic vapor lobes along the wipe front
  for (let i = 0; i < 18; i++) {
    const px = (i / 17) * w + (rng() - 0.5) * (w * 0.08);
    const py = frontY + (rng() - 0.5) * (h * 0.18);
    const r = w * (0.14 + rng() * 0.14) * (0.6 + 0.6 * Math.sin(u * Math.PI));
    const puff = mCtx.createRadialGradient(px, py, r * 0.1, px, py, r);
    puff.addColorStop(0, 'rgba(255,255,255,0.95)');
    puff.addColorStop(1, 'rgba(255,255,255,0)');
    mCtx.fillStyle = puff;
    mCtx.beginPath();
    mCtx.arc(px, py, r, 0, Math.PI * 2);
    mCtx.fill();
  }

  mCtx.globalCompositeOperation = 'source-in';
  mCtx.drawImage(bufB, 0, 0);
  ctx.drawImage(maskCanvas, 0, 0);

  // Visible steam veil along the moving edge
  ctx.save();
  const veilRng = mulberry32(hashSeed(seed, 'steam_veil'));
  for (let i = 0; i < 14; i++) {
    const px = (i / 13) * w + (veilRng() - 0.5) * (w * 0.1);
    const py = frontY + (veilRng() - 0.5) * (h * 0.14);
    const r = w * (0.12 + veilRng() * 0.12);
    const alpha = 0.22 * Math.sin(u * Math.PI);
    const sg = ctx.createRadialGradient(px, py, 0, px, py, r);
    sg.addColorStop(0, hexToRgba(PALETTE.SYSTEM_WHITE, alpha));
    sg.addColorStop(0.6, hexToRgba(PALETTE.LAB_WHITE, alpha * 0.5));
    sg.addColorStop(1, hexToRgba(PALETTE.LAB_WHITE, 0));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * rainWipe — Deterministic diagonal rain-curtain wipe sweeping across from A to B.
 *
 * Use when: transitioning between exterior alley/canyon beats through heavy rain; not for indoor sterile labs.
 */
export function rainWipe(ctx, w, h, opts = {}) {
  const { frame = 0, frames = 8, drawA, drawB, seed = 4041 } = opts;
  const u = transitionProgress(frame, frames);
  if (u <= 0) {
    if (drawA) drawA(ctx);
    return;
  }
  if (u >= 1) {
    if (drawB) drawB(ctx);
    return;
  }

  if (drawA) drawA(ctx);

  const bufB = createCanvas(w, h);
  const bCtx = bufB.getContext('2d');
  if (drawB) drawB(bCtx);

  const maskCanvas = createCanvas(w, h);
  const mCtx = maskCanvas.getContext('2d');
  const rng = mulberry32(hashSeed(seed, 'rain_wipe'));
  const frontX = lerp(-w * 0.25, w * 1.25, ease(u, 'easeInOutQuad'));

  const maskGrad = mCtx.createLinearGradient(frontX - w * 0.22, 0, frontX + w * 0.18, h * 0.25);
  maskGrad.addColorStop(0, 'rgba(255,255,255,1)');
  maskGrad.addColorStop(0.55, 'rgba(255,255,255,0.75)');
  maskGrad.addColorStop(1, 'rgba(255,255,255,0)');
  mCtx.fillStyle = maskGrad;
  mCtx.fillRect(0, 0, w, h);

  // Noisy diagonal rain bands along the wipe edge
  for (let i = 0; i < 20; i++) {
    const rx = frontX + (rng() - 0.5) * (w * 0.22);
    const ry = rng() * h;
    const rw = w * (0.04 + rng() * 0.08);
    const rh = h * (0.25 + rng() * 0.35);
    mCtx.save();
    mCtx.translate(rx, ry);
    mCtx.rotate(-0.18);
    const rg = mCtx.createLinearGradient(-rw, 0, rw, 0);
    rg.addColorStop(0, 'rgba(255,255,255,0)');
    rg.addColorStop(0.5, 'rgba(255,255,255,0.9)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    mCtx.fillStyle = rg;
    mCtx.fillRect(-rw, -rh * 0.5, rw * 2, rh);
    mCtx.restore();
  }

  mCtx.globalCompositeOperation = 'source-in';
  mCtx.drawImage(bufB, 0, 0);
  ctx.drawImage(maskCanvas, 0, 0);

  // Diagonal rain streaks along the curtain front
  ctx.save();
  const streakRng = mulberry32(hashSeed(seed, 'rain_streaks'));
  ctx.strokeStyle = hexToRgba(PALETTE.RAIN_STREAK, 0.55 * Math.sin(u * Math.PI));
  ctx.lineCap = 'round';
  for (let i = 0; i < 36; i++) {
    const sx = frontX + (streakRng() - 0.5) * (w * 0.28);
    const sy = streakRng() * h;
    const len = 60 + streakRng() * 140;
    ctx.lineWidth = 1.5 + streakRng() * 2.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - len * 0.18, sy + len);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * matchCut — Zero-crossfade cut aligning B's focus point onto A's focus point, then easing out.
 *
 * Use when: bridging two shots via shared silhouette, spark, or prop geometry (e.g. S01→S02); not for unrelated cuts.
 */
export function matchCut(ctx, w, h, opts = {}) {
  const {
    frame = 0,
    frames = 6,
    drawA,
    drawB,
    pointA = { x: w * 0.5, y: h * 0.5 },
    pointB = { x: w * 0.5, y: h * 0.5 },
  } = opts;

  const total = Math.max(2, Math.round(frames));
  if (frame <= 0) {
    if (drawA) drawA(ctx);
    return;
  }

  const u = frame >= total - 1 ? 1 : ease(clamp01((frame - 1) / Math.max(1, total - 2)), 'easeOutCubic');
  const dx = (pointA.x - pointB.x) * (1 - u);
  const dy = (pointA.y - pointB.y) * (1 - u);

  ctx.save();
  if (Math.abs(dx) > 1e-3 || Math.abs(dy) > 1e-3) {
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.fillRect(0, 0, w, h);
    ctx.translate(dx, dy);
  }
  if (drawB) drawB(ctx);
  ctx.restore();
}

/**
 * irisToBlack — Circular iris closing around a focus point to INK_BLACK before revealing B.
 *
 * Use when: isolating a character or prop before an abrupt scene shift or episode break; not for fast combat cuts.
 */
export function irisToBlack(ctx, w, h, opts = {}) {
  const {
    frame = 0,
    frames = 8,
    drawA,
    drawB,
    focus = { x: w * 0.5, y: h * 0.5 },
  } = opts;

  const u = transitionProgress(frame, frames);
  if (u <= 0) {
    if (drawA) drawA(ctx);
    return;
  }
  if (u >= 1) {
    if (drawB) drawB(ctx);
    return;
  }

  const closePhase = clamp01(u / 0.85);
  if (closePhase >= 1) {
    ctx.save();
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    return;
  }

  if (drawA) drawA(ctx);

  const fx = focus.x ?? w * 0.5;
  const fy = focus.y ?? h * 0.5;
  const maxR = Math.hypot(Math.max(fx, w - fx), Math.max(fy, h - fy));
  const r = maxR * (1 - ease(closePhase, 'easeInCubic'));

  ctx.save();
  ctx.fillStyle = PALETTE.INK_BLACK;
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.arc(fx, fy, Math.max(0, r), 0, Math.PI * 2, true);
  ctx.fill('evenodd');
  ctx.restore();
}

/**
 * TRANSITIONS — Registry of all transition functions by name (and EP01 script aliases).
 *
 * Use when: resolving a shot's `transitionIn` / `transitionOut` string dynamically.
 */
export const TRANSITIONS = Object.freeze({
  hardCut,
  cut: hardCut,
  jCut,
  J: jCut,
  lCut,
  L: lCut,
  smashToBlack,
  smash: smashToBlack,
  flashCut,
  flash: flashCut,
  steamWipe,
  rainWipe,
  matchCut,
  match: matchCut,
  irisToBlack,
  iris: irisToBlack,
});

/**
 * parseTransition — Parse transition spec strings like `'steamWipe:8f'` into `{ name, frames }`.
 *
 * Use when: reading `transitionIn` / `transitionOut` from shot metadata or EP01 script contracts.
 *
 * @param {string|{name: string, frames?: number}} spec - Transition spec string or object.
 * @param {number} [defaultFrames=8] - Default frame count when `:Nf` is omitted on multi-frame wipes.
 * @returns {{name: string, frames: number}}
 */
export function parseTransition(spec, defaultFrames = 8) {
  if (!spec) return { name: 'hardCut', frames: 1 };
  if (typeof spec === 'object') {
    const name = String(spec.name || 'hardCut').trim();
    const frames = Number.isFinite(spec.frames) ? Math.max(1, Math.round(spec.frames)) : defaultFrames;
    return { name, frames };
  }
  const raw = String(spec).trim();
  const colonIdx = raw.indexOf(':');
  if (colonIdx === -1) {
    const instant = raw === 'hardCut' || raw === 'cut' || raw === 'jCut' || raw === 'J' || raw === 'lCut' || raw === 'L';
    return { name: raw || 'hardCut', frames: instant ? 1 : defaultFrames };
  }
  const name = raw.slice(0, colonIdx).trim() || 'hardCut';
  const countStr = raw.slice(colonIdx + 1).trim().replace(/f$/i, '');
  const parsed = Number.parseInt(countStr, 10);
  return {
    name,
    frames: Number.isFinite(parsed) && parsed > 0 ? parsed : defaultFrames,
  };
}
