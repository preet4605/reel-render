/**
 * motion.mjs — Deterministic secondary-motion & character body physics for ROOT ACCESS – EP01.
 *
 * Every function is a pure, stateless function of time `t` (seconds) so any frame can
 * render independently in parallel cloud renders.
 * Coordinate conventions: 1080x1920 logical canvas space (pixels for offsets, radians for angles).
 */

import { clamp, clamp01, hashSeed, mulberry32 } from '../../assets/core.mjs';

const TWO_PI = Math.PI * 2;
const BLINK_DURATION_SEC = 4 / 30; // 4 frames at 30 fps (~0.1333 s)

/**
 * Subtle idle breathing cycle.
 *
 * @param {number} t - Time in seconds (>= 0).
 * @param {{ rate?: number, amp?: number }} [opts]
 *   - `rate`: Cycles per second in Hz (default 0.25 Hz, ~15 breaths/min).
 *   - `amp`: Amplitude multiplier (default 1; 0 = still, 1 = subtle idle, 2 = heavy/winded).
 * @returns {{ chestScale: number, shoulderY: number, headY: number }}
 *   - `chestScale`: Dimensionless chest expansion multiplier around 1.0 (approx 0.988..1.012 at amp=1).
 *   - `shoulderY`: Vertical shoulder offset in logical px (approx -3.5..+3.5 px at amp=1; negative = inhale up).
 *   - `headY`: Vertical head bob in logical px (approx -1.5..+1.5 px at amp=1, slightly phase-lagged).
 */
export function breath(t, { rate = 0.25, amp = 1 } = {}) {
  const phase = t * rate * TWO_PI;
  // Slightly asymmetric inhale/exhale curve (sharper inhale crest, softer exhale trough)
  const wave = Math.sin(phase) * 0.85 + Math.sin(phase * 2 - Math.PI * 0.5) * 0.15;
  const headWave = Math.sin(phase - 0.35) * 0.85 + Math.sin((phase - 0.35) * 2 - Math.PI * 0.5) * 0.15;

  return {
    chestScale: 1 + 0.012 * amp * wave,
    shoulderY: -3.5 * amp * wave,
    headY: -1.5 * amp * headWave,
  };
}

/**
 * Deterministic natural eye-blink lid closure in [0, 1].
 * Generates seeded 2–6 s intervals, 4-frame blinks (at 30 fps), and occasional double blinks (~18%).
 *
 * @param {number} t - Time in seconds (>= 0).
 * @param {number} [seed=1] - Deterministic integer seed per character.
 * @returns {number} Eyelid closure in [0, 1] (0 = open, 1 = fully closed).
 */
export function blink(t, seed = 1) {
  if (t < 0) return 0;

  const rng = mulberry32(hashSeed(seed, 'blink_timeline'));
  // Start first blink 0.8..3.2 s into the timeline
  let cursor = 0.8 + rng() * 2.4;

  // Walk deterministic intervals; for an 80s episode this is ~20-35 iterations (<1 us).
  // Safety cap prevents runaway loops if a huge t is passed.
  const maxSteps = 20000;
  for (let step = 0; step < maxSteps; step++) {
    if (t < cursor) return 0;

    // Primary 4-frame blink
    const u1 = (t - cursor) / BLINK_DURATION_SEC;
    if (u1 >= 0 && u1 <= 1) {
      // Fast snap shut (first ~35% of blink), smooth open
      return clamp01(Math.sin(Math.PI * Math.pow(u1, 0.72)));
    }

    const isDouble = rng() < 0.18;
    if (isDouble) {
      const gap2 = BLINK_DURATION_SEC + 0.16 + rng() * 0.08;
      const t2 = cursor + gap2;
      const u2 = (t - t2) / BLINK_DURATION_SEC;
      if (u2 >= 0 && u2 <= 1) {
        return clamp01(Math.sin(Math.PI * Math.pow(u2, 0.72)));
      }
      cursor = t2 + BLINK_DURATION_SEC + 2.0 + rng() * 4.0;
    } else {
      cursor += BLINK_DURATION_SEC + 2.0 + rng() * 4.0;
    }
  }
  return 0;
}

/**
 * Closed-form damped spring oscillator summed over impulse events.
 * Ideal for hair swing, coat/jacket hem sway, or ration-tag/strap jiggle after steps or head turns.
 *
 * @param {number} t - Current time in seconds.
 * @param {Array<{ t0: number, amp: number }>} impulses - List of impulse events (`t0` in sec, `amp` in px or rad).
 * @param {{ freq?: number, damping?: number }} [opts]
 *   - `freq`: Natural frequency in Hz (default 3.2 Hz).
 *   - `damping`: Damping ratio zeta (default 0.35; 0 < zeta < 1 underdamped, >= 1 critically/overdamped).
 * @returns {number} Summed displacement in the same unit as `impulses[].amp` (px or rad).
 */
export function spring(t, impulses = [], { freq = 3.2, damping = 0.35 } = {}) {
  if (!Array.isArray(impulses) || impulses.length === 0 || freq <= 0) return 0;

  const omega0 = TWO_PI * freq;
  const zeta = Math.max(0.01, damping);
  let total = 0;

  for (let i = 0; i < impulses.length; i++) {
    const imp = impulses[i];
    if (!imp) continue;
    const dt = t - imp.t0;
    if (dt <= 0 || dt > 12 / Math.max(0.1, zeta * freq)) continue;

    if (zeta < 1) {
      const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
      // Normalized so peak displacement is ~imp.amp
      total += imp.amp * Math.exp(-zeta * omega0 * dt) * Math.sin(omegaD * dt);
    } else {
      total += imp.amp * (omega0 * dt) * Math.exp(1 - omega0 * dt);
    }
  }
  return total;
}

/**
 * Seeded low-frequency idle weight-shift / body sway.
 *
 * @param {number} t - Time in seconds.
 * @param {number} [seed=1] - Deterministic integer seed per character.
 * @param {number} [amp=1] - Sway amplitude scale (in logical px for x/y; 1 = ~4 px X, ~1.8 px Y, ~0.012 rad rot).
 * @returns {{ x: number, y: number, rot: number }}
 *   - `x`: Horizontal weight shift in logical px, bounded by `[-4 * amp, +4 * amp]`.
 *   - `y`: Subtle vertical settle in logical px, bounded by `[-1.8 * amp, +1.8 * amp]`.
 *   - `rot`: Torso tilt in radians, bounded by `[-0.012 * amp, +0.012 * amp]`.
 */
export function sway(t, seed = 1, amp = 1) {
  const rng = mulberry32(hashSeed(seed, 'body_sway'));
  const p1 = rng() * TWO_PI;
  const p2 = rng() * TWO_PI;
  const p3 = rng() * TWO_PI;
  const p4 = rng() * TWO_PI;

  const xNorm =
    Math.sin(t * 0.19 * TWO_PI + p1) * 0.58 +
    Math.sin(t * 0.37 * TWO_PI + p2) * 0.28 +
    Math.sin(t * 0.61 * TWO_PI + p3) * 0.14;

  const yNorm =
    Math.cos(t * 0.23 * TWO_PI + p2) * 0.65 +
    Math.cos(t * 0.47 * TWO_PI + p4) * 0.35;

  const rotNorm =
    Math.sin(t * 0.17 * TWO_PI + p3) * 0.70 +
    Math.sin(t * 0.41 * TWO_PI + p1) * 0.30;

  return {
    x: xNorm * 4.0 * amp,
    y: yNorm * 1.8 * amp,
    rot: rotNorm * 0.012 * amp,
  };
}

const PART_PRESETS = Object.freeze({
  hair: { freq: 3.0, damping: 0.32, gain: 0.18, dt: 1 / 30, samples: 24 },
  coat: { freq: 2.2, damping: 0.40, gain: 0.24, dt: 1 / 30, samples: 28 },
  hem: { freq: 2.0, damping: 0.38, gain: 0.26, dt: 1 / 30, samples: 28 },
  tag: { freq: 4.5, damping: 0.24, gain: 0.16, dt: 1 / 30, samples: 20 },
  strap: { freq: 3.8, damping: 0.28, gain: 0.18, dt: 1 / 30, samples: 22 },
  earring: { freq: 5.0, damping: 0.22, gain: 0.14, dt: 1 / 30, samples: 20 },
});

function evalMotionCurve(keyframes, t) {
  if (typeof keyframes === 'function') {
    return keyframes(t);
  }
  if (Array.isArray(keyframes) && keyframes.length > 0) {
    if (t <= keyframes[0].t) return keyframes[0].value;
    const last = keyframes[keyframes.length - 1];
    if (t >= last.t) return last.value;
    for (let i = 0; i < keyframes.length - 1; i++) {
      const a = keyframes[i];
      const b = keyframes[i + 1];
      if (t >= a.t && t <= b.t) {
        const span = Math.max(1e-6, b.t - a.t);
        const u = easeInOut((t - a.t) / span);
        return a.value + (b.value - a.value) * u;
      }
    }
  }
  return 0;
}

/**
 * Derive stateless lagging follow-through for hair, coat, or accessories from a primary motion curve.
 * Samples the motion function at `t - k * dt` and convolves its velocity with a damped spring response.
 *
 * @param {number} t - Current time in seconds.
 * @param {((t: number) => number) | Array<{ t: number, value: number }>} keyframes
 *   Primary motion curve (e.g. head angle in radians or torso X in pixels as a function of `t`).
 * @param {'hair'|'coat'|'hem'|'tag'|'strap'|'earring'|{ freq?: number, damping?: number, gain?: number, dt?: number, samples?: number }} [part='hair']
 *   Preset name or custom spring parameters.
 * @returns {number} Lagging follow-through offset in the same units as `keyframes` (px or rad; opposing motion).
 */
export function secondaryFromMotion(t, keyframes, part = 'hair') {
  const cfg = typeof part === 'string'
    ? (PART_PRESETS[part] || PART_PRESETS.hair)
    : { ...PART_PRESETS.hair, ...part };

  const { freq, damping, gain, dt, samples } = cfg;
  const omega0 = TWO_PI * freq;
  const zeta = clamp(damping, 0.05, 0.99);
  const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);

  let weightedSum = 0;
  let kernelNorm = 0;

  for (let k = 1; k <= samples; k++) {
    const lag = k * dt;
    const tk = t - lag;
    const vel = (evalMotionCurve(keyframes, tk) - evalMotionCurve(keyframes, tk - dt)) / dt;
    const h = Math.exp(-zeta * omega0 * lag) * Math.sin(omegaD * lag);
    weightedSum += -vel * h;
    kernelNorm += Math.abs(h);
  }

  if (kernelNorm <= 1e-6) return 0;
  return (weightedSum / kernelNorm) * gain;
}

/**
 * Smooth cubic ease-in-out curve for normalized `t` in [0, 1].
 *
 * @param {number} t - Normalized progress in [0, 1].
 * @returns {number} Eased value in [0, 1].
 */
export function easeInOut(t) {
  const u = clamp01(t);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

/**
 * Back-out / overshoot easing curve for anticipation and settle in head turns or gestures.
 *
 * @param {number} t - Normalized progress in [0, 1].
 * @param {number} [tension=1.70158] - Overshoot amount (0 = no overshoot, 1.70158 = standard ~10% overshoot).
 * @returns {number} Eased value (starts at 0, briefly exceeds 1, settles at 1).
 */
export function overshoot(t, tension = 1.70158) {
  const c = clamp01(t);
  if (c === 0) return 0;
  if (c === 1) return 1;
  const u = c - 1;
  return 1 + (tension + 1) * u * u * u + tension * u * u;
}
