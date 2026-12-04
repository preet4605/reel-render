/**
 * RAIN_SYSTEM — Reusable 3-Layer Deterministic Rain, Dry-Circle Deflection,
 * Upward Rain & ECLIPSE Frozen Droplets for ROOT ACCESS – Arc 1 (WP4, P0).
 *
 * States: falling_3layer, dry_circle_deflect, quiver_halt, upward_rain, frozen_eclipse, shaft_column.
 * Poses: normal, heavy, wind_gust (plus reusable data.density, data.wind, data.dryCircle params).
 * Exports META, draw, drawRainLayer, drawRainLayers.
 * Conforms strictly to CONTRACT.md, LOOK.md, and palette.mjs.
 */

import { PALETTE } from '../palette.mjs';
import {
  resolveOpts,
  drawGlow,
  withDofBlur,
  mulberry32,
  hashSeed,
  hexToRgba,
  clamp01,
  clamp,
} from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'rain_system',
  name: '3-Layer Rain, Dry-Circle & ECLIPSE System',
  category: 'fx',
  priority: 'P0',
  anchor: [0.5, 0.5],
  baseSize: [360, 640],
  views: ['front'],
  states: [
    'falling_3layer',
    'dry_circle_deflect',
    'quiver_halt',
    'upward_rain',
    'frozen_eclipse',
    'shaft_column',
  ],
  poses: ['normal', 'heavy', 'wind_gust'],
  expressions: ['neutral'],
  defaultView: 'front',
  defaultState: 'falling_3layer',
  defaultPose: 'normal',
  defaultExpression: 'neutral',
  episodes: ['EP01', 'EP02', 'EP03', 'EP04', 'EP06', 'EP07', 'EP08', 'EP09', 'EP10'],
};

const ALL_STATES = [...META.states];
const ALL_POSES = [...META.poses];

const LAYER_SPECS = {
  back: { parallax: 0.4, count: 85, alpha: 0.22, lenMul: 0.65, width: 1.1, speed: 620, dropR: 1.5 },
  mid: { parallax: 1.0, count: 72, alpha: 0.38, lenMul: 1.0, width: 1.8, speed: 940, dropR: 2.7 },
  fg: { parallax: 1.6, count: 36, alpha: 0.56, lenMul: 1.45, width: 2.9, speed: 1320, dropR: 4.5 },
};

function wrap(v, span) {
  const r = v % span;
  return r < 0 ? r + span : r;
}

/**
 * Draw a single rain depth layer ('back' | 'mid' | 'fg') inside box [bx, by, bw, bh].
 */
export function drawRainLayer(ctx, layerName, box, opts = {}) {
  const spec = LAYER_SPECS[layerName] || LAYER_SPECS.mid;
  const {
    state = 'falling_3layer',
    pose = 'normal',
    t = 0,
    seed = 1,
    s = 1,
    density = 1,
    wind = 0.14,
    cam = {},
    dryCircle = null,
    groundY = null,
    color = null,
  } = opts;

  const { x: bx, y: by, w: bw, h: bh } = box;
  if (bw <= 2 || bh <= 2) return;

  const effDensity = clamp(
    density * (pose === 'heavy' ? 1.85 : pose === 'wind_gust' ? 1.35 : 1.0),
    0.2,
    3.0
  );
  const effWind = clamp(
    wind + (pose === 'wind_gust' ? 0.24 : pose === 'heavy' ? 0.06 : 0),
    -0.75,
    0.75
  );

  const count = Math.max(8, Math.round(spec.count * effDensity * (state === 'shaft_column' ? 1.25 : 1)));
  const rng = mulberry32(hashSeed(seed, 'rain_layer', layerName));

  const sinW = Math.sin(effWind);
  const cosW = Math.cos(effWind);

  // Camera parallax shift (used in ECLIPSE S18 lateral slide & crane moves)
  const parX = -(cam.x ?? 0) * spec.parallax * s;
  const parY = -(cam.y ?? 0) * spec.parallax * s;

  // Resolve dry circle mask (world/local coords inside box)
  const hasDryCircle = state === 'dry_circle_deflect' || Boolean(dryCircle);
  const dcX = dryCircle?.x ?? (bx + bw * 0.54);
  const dcY = dryCircle?.y ?? (by + bh * 0.78);
  const dcRx = dryCircle?.rx ?? (bw * 0.24);
  const dcRy = dryCircle?.ry ?? (dcRx * 0.34);
  // Vertical force-field cylinder radius above the ground dry circle
  const shieldR = dcRx;

  const floorY = groundY ?? (by + bh * 0.84);
  const isShaft = state === 'shaft_column';
  const shaftLeft = bx + bw * 0.30;
  const shaftRight = bx + bw * 0.70;

  ctx.save();
  ctx.beginPath();
  ctx.rect(bx, by, bw, bh);
  ctx.clip();

  if (state === 'frozen_eclipse') {
    // Suspended crisp silver-glass droplets (vy = 0)
    const baseCol = color || P.RAIN_FROZEN;
    for (let i = 0; i < count; i++) {
      const rx = bx + wrap(rng() * bw + parX, bw);
      const ry = by + wrap(rng() * bh + parY, bh);
      const r = spec.dropR * s * (0.78 + rng() * 0.44);

      if (hasDryCircle) {
        const dx = rx - dcX;
        if (Math.abs(dx) < shieldR * 0.96 && ry > dcY - shieldR * 1.9 && ry < dcY + dcRy) {
          continue;
        }
      }

      // Elongated frozen glass teardrop
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(effWind * 0.35);
      ctx.fillStyle = hexToRgba(baseCol, spec.alpha * 1.15);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.62, r * 1.55, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp specular top catchlight
      ctx.fillStyle = hexToRgba(P.PURE_WHITE, Math.min(0.95, spec.alpha * 1.65));
      ctx.beginPath();
      ctx.arc(-r * 0.16, -r * 0.55, Math.max(0.7, r * 0.36), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  if (state === 'quiver_halt') {
    // Velocity stalled near zero; droplets quiver rapidly in mid-air before reversing
    const baseCol = color || P.RAIN_FROZEN;
    for (let i = 0; i < count; i++) {
      const bx0 = rng() * bw;
      const by0 = rng() * bh;
      const ph = rng() * Math.PI * 2;
      const qx = Math.sin(t * 42 + ph) * 2.6 * s;
      const qy = Math.cos(t * 37 + ph * 1.3) * 1.8 * s;
      const rx = bx + wrap(bx0 + parX + qx, bw);
      const ry = by + wrap(by0 + parY + qy, bh);
      const len = 7 * spec.lenMul * s;

      ctx.strokeStyle = hexToRgba(baseCol, spec.alpha * 1.1);
      ctx.lineWidth = Math.max(1, spec.width * s * 0.9);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(rx, ry - len * 0.5);
      ctx.lineTo(rx + sinW * len * 0.4, ry + len * 0.5);
      ctx.stroke();

      ctx.fillStyle = hexToRgba(P.PURE_WHITE, spec.alpha * 1.2);
      ctx.beginPath();
      ctx.arc(rx, ry, Math.max(1, spec.dropR * 0.55 * s), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  const isUpward = state === 'upward_rain';
  const dirY = isUpward ? -1 : 1;
  const speedPx = spec.speed * s * (pose === 'heavy' ? 1.22 : 1.0) * (isUpward ? 0.85 : 1.0);
  const streakBase = (isUpward ? 32 : 42) * spec.lenMul * s * (pose === 'heavy' ? 1.2 : 1.0);
  const strokeCol = color || (isShaft ? P.RAIN_FROZEN : P.RAIN_STREAK);

  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(0.8, spec.width * s);

  const segs = [];
  const deflected = [];
  const upwardHeads = [];

  for (let i = 0; i < count; i++) {
    const startX = isShaft ? shaftLeft + rng() * (shaftRight - shaftLeft) : rng() * bw;
    const startY = rng() * bh;
    const spMul = 0.82 + rng() * 0.36;
    const len = streakBase * (0.7 + rng() * 0.6);

    const vx = (isShaft ? sinW * 0.25 : sinW) * speedPx * spMul;
    const vy = cosW * speedPx * spMul * dirY;

    const px = isShaft
      ? startX + wrap(vx * t + parX, shaftRight - shaftLeft) * 0.12
      : bx + wrap(startX + vx * t + parX, bw);
    const py = by + wrap(startY + vy * t + parY, bh);

    let x0 = px;
    let y0 = py;
    let x1 = px - (isShaft ? sinW * 0.25 : sinW) * len * dirY;
    let y1 = py - cosW * len * dirY;

    if (hasDryCircle) {
      // Deflect streaks cleanly outside the 1m force cylinder above dcX
      const relX = px - dcX;
      const domeTopY = dcY - shieldR * 1.45;
      if (py > domeTopY && py < dcY + dcRy * 1.05 && Math.abs(relX) < shieldR * 1.32) {
        const sign = relX >= 0 ? 1 : -1;
        const normD = Math.abs(relX) / (shieldR * 1.32);
        const pushOut = (1 - normD) * shieldR * 1.18;
        const dx0 = px + sign * pushOut;
        const dx1 = x1 + sign * pushOut * 0.88;
        // Skip any segment whose endpoints still penetrate the dry-circle interior
        const inCore0 = Math.hypot((dx0 - dcX) / dcRx, (y0 - dcY) / (shieldR * 0.95)) < 1.02;
        const inCore1 = Math.hypot((dx1 - dcX) / dcRx, (y1 - dcY) / (shieldR * 0.95)) < 1.02;
        if (inCore0 || inCore1) continue;
        deflected.push(dx0, y0, dx1, y1);
        continue;
      }
    }

    segs.push(x0, y0, x1, y1);
    if (isUpward && i % 3 === 0) {
      upwardHeads.push(x0, y0);
    }
  }

  ctx.strokeStyle = hexToRgba(strokeCol, spec.alpha);
  ctx.beginPath();
  for (let i = 0; i < segs.length; i += 4) {
    ctx.moveTo(segs[i], segs[i + 1]);
    ctx.lineTo(segs[i + 2], segs[i + 3]);
  }
  ctx.stroke();

  if (deflected.length > 0) {
    ctx.strokeStyle = hexToRgba(P.RAIN_FROZEN, Math.min(0.88, spec.alpha * 1.45));
    ctx.beginPath();
    for (let i = 0; i < deflected.length; i += 4) {
      ctx.moveTo(deflected[i], deflected[i + 1]);
      ctx.lineTo(deflected[i + 2], deflected[i + 3]);
    }
    ctx.stroke();
  }

  if (upwardHeads.length > 0) {
    ctx.fillStyle = hexToRgba(P.RAIN_FROZEN, Math.min(0.9, spec.alpha * 1.5));
    for (let i = 0; i < upwardHeads.length; i += 2) {
      ctx.beginPath();
      ctx.arc(upwardHeads[i], upwardHeads[i + 1], Math.max(1.2, spec.dropR * 0.55 * s), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Ground puddle splash ripples on mid layer
  if (layerName === 'mid' && (state === 'falling_3layer' || state === 'dry_circle_deflect' || state === 'shaft_column' || state === 'upward_rain')) {
    const splashCount = isShaft ? 8 : Math.round(11 * effDensity);
    const sRng = mulberry32(hashSeed(seed, 'rain_splash'));
    for (let i = 0; i < splashCount; i++) {
      const sx = isShaft
        ? shaftLeft + sRng() * (shaftRight - shaftLeft)
        : bx + (0.08 + sRng() * 0.84) * bw;
      const sy = floorY + (sRng() - 0.3) * (bh * 0.11);
      if (hasDryCircle) {
        const normEllipse = Math.hypot((sx - dcX) / dcRx, (sy - dcY) / dcRy);
        if (normEllipse < 1.05) continue;
      }
      const phase = (t * (1.8 + sRng() * 1.4) + sRng()) % 1;
      const rx = (4 + phase * 18) * s;
      const ry = rx * 0.34;
      const a = (1 - phase) * spec.alpha * 1.25;
      ctx.strokeStyle = hexToRgba(P.RAIN_FROZEN, a);
      ctx.lineWidth = Math.max(0.8, 1.3 * s);
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Draw all 3 depth layers + state environmental cues (shaft cone, dry circle rim, puddle plane).
 */
export function drawRainLayers(ctx, box, opts = {}) {
  const { x: bx, y: by, w: bw, h: bh } = box;
  const state = ALL_STATES.includes(opts.state) ? opts.state : META.defaultState;
  const s = opts.s ?? (bw / 360);
  const groundY = opts.groundY ?? (by + bh * 0.82);

  // Subtle wet floor backdrop band in FX preview or standalone use
  if (opts.drawBackdrop !== false) {
    ctx.save();
    const skyGrad = ctx.createLinearGradient(0, by, 0, by + bh);
    skyGrad.addColorStop(0, P.RAIN_BG);
    skyGrad.addColorStop(0.75, P.RAIN_MID);
    skyGrad.addColorStop(1, P.INK_BLACK);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(bx, by, bw, bh);

    // Lower puddle reflection plane
    ctx.fillStyle = hexToRgba(P.RAIN_LIGHT, 0.32);
    ctx.fillRect(bx, groundY, bw, by + bh - groundY);
    ctx.strokeStyle = hexToRgba(P.RAIN_STREAK, 0.25);
    ctx.lineWidth = Math.max(1, 1.5 * s);
    ctx.beginPath();
    ctx.moveTo(bx, groundY);
    ctx.lineTo(bx + bw, groundY);
    ctx.stroke();
    ctx.restore();
  }

  // Shaft column volumetric light beam
  if (state === 'shaft_column') {
    ctx.save();
    const beamGrad = ctx.createLinearGradient(0, by, 0, by + bh);
    beamGrad.addColorStop(0, hexToRgba(P.SLIT_WHITE, 0.34));
    beamGrad.addColorStop(0.65, hexToRgba(P.RAIN_FROZEN, 0.16));
    beamGrad.addColorStop(1, hexToRgba(P.RAIN_FROZEN, 0.04));
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(bx + bw * 0.35, by);
    ctx.lineTo(bx + bw * 0.65, by);
    ctx.lineTo(bx + bw * 0.76, by + bh);
    ctx.lineTo(bx + bw * 0.24, by + bh);
    ctx.closePath();
    ctx.fill();
    drawGlow(ctx, bx + bw * 0.5, groundY, bw * 0.28, P.RAIN_FROZEN, 0.32);
    ctx.restore();
  }

  // Dry circle boundary cue on wet asphalt
  const dc = opts.dryCircle || (state === 'dry_circle_deflect'
    ? { x: bx + bw * 0.54, y: groundY + bh * 0.06, rx: bw * 0.24, ry: bw * 0.085 }
    : null);

  if (dc) {
    ctx.save();
    // Matte dry asphalt island inside wet concrete
    ctx.fillStyle = P.INK_BLACK;
    ctx.beginPath();
    ctx.ellipse(dc.x, dc.y, dc.rx, dc.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Faint deflected mist rim around the 1m perimeter
    ctx.strokeStyle = hexToRgba(P.SYSTEM_SILVER, 0.52);
    ctx.lineWidth = Math.max(1.2, 2.2 * s);
    ctx.beginPath();
    ctx.ellipse(dc.x, dc.y, dc.rx, dc.ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle upward deflection field halo
    ctx.strokeStyle = hexToRgba(P.RAIN_FROZEN, 0.22);
    ctx.lineWidth = Math.max(1, 1.5 * s);
    ctx.beginPath();
    ctx.arc(dc.x, dc.y - dc.rx * 0.25, dc.rx * 1.05, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.restore();
  }

  const shared = { ...opts, state, s, groundY, dryCircle: dc };
  drawRainLayer(ctx, 'back', box, shared);
  drawRainLayer(ctx, 'mid', box, shared);
  drawRainLayer(ctx, 'fg', box, shared);
}

function withCleanCtx(ctx, fn) {
  const f = ctx.fillStyle, st = ctx.strokeStyle, a = ctx.globalAlpha, c = ctx.globalCompositeOperation, fl = ctx.filter, lw = ctx.lineWidth;
  ctx.save();
  try { return fn(); } finally {
    ctx.restore();
    ctx.fillStyle = f; ctx.strokeStyle = st; ctx.globalAlpha = a; ctx.globalCompositeOperation = c; ctx.filter = fl; ctx.lineWidth = lw;
  }
}

export function draw(ctx, opts = {}) {
  const o = resolveOpts(opts, META);
  if (o.scale <= 0) return;

  const isFullscreen = opts.x === undefined && opts.y === undefined && opts.width !== undefined;
  const data = o.data || {};
  const fxOpts = {
    state: ALL_STATES.includes(o.state) ? o.state : META.defaultState,
    pose: ALL_POSES.includes(o.pose) ? o.pose : META.defaultPose,
    t: o.t,
    seed: o.seed,
    cam: o.cam,
    density: data.density ?? (data.heavy ? 1.9 : 1.0),
    wind: data.wind ?? 0.14,
    dryCircle: data.dryCircle ?? null,
    groundY: data.groundY ?? null,
    drawBackdrop: data.drawBackdrop ?? !isFullscreen,
    color: data.color ?? null,
  };

  withCleanCtx(ctx, () => {
    if (isFullscreen) {
      const s = o.width / 1080;
      const box = { x: 0, y: 0, w: o.width, h: o.height };
      if (o.dof > 0.01) {
        withDofBlur(ctx, o.width, o.height, o.dof, (bctx) => drawRainLayers(bctx, box, { ...fxOpts, s }));
      } else {
        drawRainLayers(ctx, box, { ...fxOpts, s });
      }
      return;
    }

    const [bw, bh] = META.baseSize;
    ctx.translate(o.x, o.y);
    ctx.scale(o.scale, o.scale);

    const box = { x: -bw * 0.5, y: -bh * 0.5, w: bw, h: bh };
    if (o.dof > 0.01) {
      withDofBlur(ctx, bw, bh, o.dof, (bctx) => {
        bctx.translate(bw * 0.5, bh * 0.5);
        drawRainLayers(bctx, box, { ...fxOpts, s: 1 });
      });
    } else {
      drawRainLayers(ctx, box, { ...fxOpts, s: 1 });
    }
  });
}
