/**
 * STEAM_AND_FROST — Vent Bursts, Lingering Steam, Explosion & Coolant Frost FX
 * for ROOT ACCESS – Arc 1 (WP4, P0).
 *
 * States: solder_wisp, collar_steam, sink_jet, boiler_fog,
 *         steam_explosion, frost_spread, frost_shatter, water_boil.
 * Poses: idle, dry_circle_part.
 * Conforms strictly to CONTRACT.md, LOOK.md, and palette.mjs.
 */

import { PALETTE } from '../palette.mjs';
import {
  resolveOpts,
  drawGlow,
  drawOutline,
  withDofBlur,
  mulberry32,
  hashSeed,
  hexToRgba,
  mixHex,
  clamp01,
} from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'steam_and_frost',
  name: 'Steam, Boiler Fog & Coolant Frost FX',
  category: 'fx',
  priority: 'P0',
  anchor: [0.5, 0.5],
  baseSize: [360, 360],
  views: ['front'],
  states: [
    'solder_wisp',
    'collar_steam',
    'sink_jet',
    'boiler_fog',
    'steam_explosion',
    'frost_spread',
    'frost_shatter',
    'water_boil',
  ],
  poses: ['idle', 'dry_circle_part'],
  expressions: ['neutral'],
  defaultView: 'front',
  defaultState: 'boiler_fog',
  defaultPose: 'idle',
  defaultExpression: 'neutral',
  episodes: ['EP01', 'EP02', 'EP03', 'EP04', 'EP05', 'EP06', 'EP07', 'EP08', 'EP09', 'EP10'],
};

const ALL_STATES = [...META.states];
const ALL_POSES = [...META.poses];

function drawSoftPuff(ctx, x, y, rx, ry, colorHex, alpha) {
  if (rx <= 0.5 || ry <= 0.5 || alpha <= 0.004) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  grad.addColorStop(0, hexToRgba(colorHex, alpha));
  grad.addColorStop(0.48, hexToRgba(colorHex, alpha * 0.52));
  grad.addColorStop(1, hexToRgba(colorHex, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSolderWisp(ctx, box, o) {
  const { t, seed, light } = o;
  const ox = box.x + box.w * 0.5;
  const oy = box.y + box.h * 0.76;
  const rng = mulberry32(hashSeed(seed, 'solder_wisp'));

  // Glowing solder contact bead at base
  drawGlow(ctx, ox, oy, 32, P.HEAT_AMBER, 0.55);
  ctx.fillStyle = P.HEAT_WHITE_HOT;
  ctx.beginPath();
  ctx.arc(ox, oy, 4, 0, Math.PI * 2);
  ctx.fill();

  // Delicate curling ribbon puffs
  for (let i = 0; i < 16; i++) {
    const phase = rng() * Math.PI * 2;
    const cycle = (t * (0.34 + rng() * 0.18) + rng()) % 1;
    const rise = cycle * box.h * 0.64;
    const sway = Math.sin(t * 2.1 + phase + cycle * 6.5) * (8 + cycle * 26);
    const px = ox + sway;
    const py = oy - rise;
    const rad = 7 + cycle * 22;
    const col = cycle < 0.35 ? (light.key || P.HEAT_AMBER) : P.SYSTEM_SILVER;
    const alpha = Math.sin(cycle * Math.PI) * 0.34;
    drawSoftPuff(ctx, px, py, rad, rad * 0.85, col, alpha);
  }
}

function drawCollarSteam(ctx, box, o) {
  const { t, seed } = o;
  const cx = box.x + box.w * 0.5;
  const baseY = box.y + box.h * 0.72;
  const rng = mulberry32(hashSeed(seed, 'collar_steam'));

  // Subtle heated neck-collar cue
  drawGlow(ctx, cx, baseY + 10, 68, P.HEAT_ORANGE, 0.35);

  for (let i = 0; i < 18; i++) {
    const side = (i % 2 === 0 ? -1 : 1) * (10 + rng() * 44);
    const cycle = (t * (0.42 + rng() * 0.22) + rng()) % 1;
    const px = cx + side * (0.7 + cycle * 0.9) + Math.sin(t * 2.5 + i) * 10;
    const py = baseY - cycle * box.h * 0.56;
    const rx = 18 + cycle * 36;
    const ry = 14 + cycle * 26;
    const col = mixHex(P.HEAT_AMBER, P.SYSTEM_WHITE, clamp01(cycle * 1.4));
    const alpha = Math.sin(cycle * Math.PI) * 0.44;
    drawSoftPuff(ctx, px, py, rx, ry, col, alpha);
  }
}

function drawSinkJet(ctx, box, o) {
  const { t, seed } = o;
  const cx = box.x + box.w * 0.5;
  const cy = box.y + box.h * 0.42;
  const rng = mulberry32(hashSeed(seed, 'sink_jet'));

  // Twin directional high-velocity exhaust cones (back-sink vents)
  const nozzles = [
    { x: cx - 34, y: cy - 22, angle: -2.35 },
    { x: cx + 34, y: cy - 22, angle: -0.79 },
    { x: cx - 38, y: cy + 28, angle: 2.45 },
    { x: cx + 38, y: cy + 28, angle: 0.69 },
  ];

  for (let n = 0; n < nozzles.length; n++) {
    const nz = nozzles[n];
    const dirX = Math.cos(nz.angle);
    const dirY = Math.sin(nz.angle);

    // Hot orange nozzle core glow
    drawGlow(ctx, nz.x, nz.y, 26, P.HEAT_ORANGE, 0.65);

    // Sharp velocity cone sprite
    ctx.save();
    ctx.translate(nz.x, nz.y);
    ctx.rotate(nz.angle);
    const jetLen = 115 + Math.sin(t * 18 + n) * 14;
    const coneGrad = ctx.createLinearGradient(0, 0, jetLen, 0);
    coneGrad.addColorStop(0, hexToRgba(P.HEAT_WHITE_HOT, 0.85));
    coneGrad.addColorStop(0.28, hexToRgba(P.FROST_ICE, 0.58));
    coneGrad.addColorStop(1, hexToRgba(P.PURE_WHITE, 0));
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(jetLen, -32);
    ctx.lineTo(jetLen, 32);
    ctx.lineTo(0, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Billowing jet puffs racing along cone
    for (let p = 0; p < 5; p++) {
      const u = (t * 1.4 + p * 0.2 + rng() * 0.2) % 1;
      const dist = 16 + u * 105;
      const px = nz.x + dirX * dist + (rng() - 0.5) * 12;
      const py = nz.y + dirY * dist + (rng() - 0.5) * 12;
      drawSoftPuff(ctx, px, py, 14 + u * 28, 12 + u * 24, P.FROST_ICE, (1 - u) * 0.48);
    }
  }
}

function drawBoilerFog(ctx, box, o) {
  const { t, seed, pose, light } = o;
  const rng = mulberry32(hashSeed(seed, 'boiler_fog'));
  const partDry = pose === 'dry_circle_part' || Boolean(o.data?.dryCircle);
  const dcX = box.x + box.w * 0.56;
  const dcY = box.y + box.h * 0.78;
  const dcR = box.w * 0.22;

  // 3 drifting fog strata across lower 60%
  for (let layer = 0; layer < 3; layer++) {
    const baseY = box.y + box.h * (0.48 + layer * 0.16);
    const speed = (layer % 2 === 0 ? 1 : -1) * (18 + layer * 10);
    const col = layer === 0 ? mixHex(P.FROST_ICE, light.key || P.HEAT_AMBER, 0.25) : P.FROST_ICE;

    for (let i = 0; i < 6; i++) {
      const rawX = box.x + ((rng() * box.w + t * speed) % (box.w + 120)) - 60;
      let px = rawX;
      let py = baseY + Math.sin(t * 1.2 + i + layer) * 12;
      if (partDry) {
        const dx = px - dcX;
        const dy = py - dcY;
        const d = Math.hypot(dx, dy);
        if (d < dcR * 1.15) {
          const push = (dcR * 1.15 - d);
          const ang = Math.atan2(dy || -1, dx || 1);
          px += Math.cos(ang) * push;
          py += Math.sin(ang) * push * 0.6;
        }
      }
      drawSoftPuff(ctx, px, py, 54 + rng() * 34, 28 + rng() * 16, col, 0.34 - layer * 0.05);
    }
  }

  if (partDry) {
    ctx.strokeStyle = hexToRgba(P.SYSTEM_SILVER, 0.45);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(dcX, dcY, dcR, dcR * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawSteamExplosion(ctx, box, o) {
  const { t, seed } = o;
  const cx = box.x + box.w * 0.5;
  const cy = box.y + box.h * 0.52;
  const rng = mulberry32(hashSeed(seed, 'steam_boom'));

  // Blinding radial whiteout core
  drawGlow(ctx, cx, cy, box.w * 0.48, P.PURE_WHITE, 0.78);
  drawGlow(ctx, cx, cy, box.w * 0.32, P.SLIT_WHITE, 0.65);

  // Expanding shock ring
  const pulse = 0.55 + 0.45 * Math.sin(t * 2.2);
  ctx.strokeStyle = hexToRgba(P.PURE_WHITE, 0.52);
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(cx, cy, box.w * (0.28 + pulse * 0.14), 0, Math.PI * 2);
  ctx.stroke();

  // Dense outward billowing steam lobes
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2 + rng() * 0.3;
    const dist = (28 + rng() * 88) * (0.75 + 0.25 * Math.sin(t * 3 + i));
    const px = cx + Math.cos(ang) * dist;
    const py = cy + Math.sin(ang) * dist * 0.85;
    const r = 34 + rng() * 38;
    drawSoftPuff(ctx, px, py, r, r * 0.86, i % 3 === 0 ? P.PURE_WHITE : P.FROST_ICE, 0.46);
  }
}

function drawFrostSpread(ctx, box, o) {
  const { t, seed } = o;
  const cx = box.x + box.w * 0.5;
  const cy = box.y + box.h * 0.52;
  const rng = mulberry32(hashSeed(seed, 'frost_spread'));

  // Dark steel copper backing plate so frost facets read crisply
  const platePath = (c) => {
    c.beginPath();
    c.roundRect(cx - 110, cy - 88, 220, 176, 10);
  };
  ctx.fillStyle = P.SHOP_STEEL;
  platePath(ctx);
  ctx.fill();
  drawOutline(ctx, platePath, P.INK_BLACK, 3);

  // Hard-edged crystalline FROST_ICE facets spreading inward from edges
  ctx.save();
  platePath(ctx);
  ctx.clip();
  const spread = 0.65 + 0.35 * clamp01(Math.sin(t * 1.4) * 0.5 + 0.5);
  for (let i = 0; i < 20; i++) {
    const ang = (i / 20) * Math.PI * 2;
    const dist = 24 + rng() * 72 * spread;
    const fx = cx + Math.cos(ang) * (105 - dist * 0.65);
    const fy = cy + Math.sin(ang) * (82 - dist * 0.55);
    const sz = (18 + rng() * 26) * spread;

    ctx.fillStyle = hexToRgba(i % 2 === 0 ? P.FROST_ICE : P.RAIN_FROZEN, 0.72);
    ctx.strokeStyle = P.SYSTEM_WHITE;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(fx, fy - sz);
    ctx.lineTo(fx + sz * 0.85, fy - sz * 0.15);
    ctx.lineTo(fx + sz * 0.35, fy + sz * 0.85);
    ctx.lineTo(fx - sz * 0.75, fy + sz * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Cold vapor drifting off iced rim
  for (let i = 0; i < 7; i++) {
    const vx = cx - 90 + i * 30 + Math.sin(t * 1.6 + i) * 8;
    const vy = cy + 66 + ((t * 14 + i * 9) % 28);
    drawSoftPuff(ctx, vx, vy, 28, 18, P.FROST_ICE, 0.28);
  }
}

function drawFrostShatter(ctx, box, o) {
  const { t, seed } = o;
  const cx = box.x + box.w * 0.5;
  const cy = box.y + box.h * 0.5;
  const rng = mulberry32(hashSeed(seed, 'frost_shatter'));

  // Flash-to-steam core burst (EP08 impact)
  drawGlow(ctx, cx, cy, 118, P.HEAT_WHITE_HOT, 0.55);
  drawSoftPuff(ctx, cx, cy, 82, 68, P.PURE_WHITE, 0.42);

  // Flying sharp angular white-blue ice shards
  const burst = 0.45 + 0.55 * ((t * 0.9) % 1);
  for (let i = 0; i < 24; i++) {
    const ang = rng() * Math.PI * 2;
    const dist = (22 + rng() * 115) * burst;
    const sx = cx + Math.cos(ang) * dist;
    const sy = cy + Math.sin(ang) * dist;
    const len = 10 + rng() * 18;
    const wid = 4 + rng() * 6;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ang + rng() * 0.8);
    ctx.fillStyle = i % 3 === 0 ? P.PURE_WHITE : P.FROST_ICE;
    ctx.strokeStyle = P.INK_BLACK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.lineTo(0, -wid);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, wid);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawWaterBoil(ctx, box, o) {
  const { t, seed } = o;
  const cx = box.x + box.w * 0.5;
  const waterY = box.y + box.h * 0.70;
  const rng = mulberry32(hashSeed(seed, 'water_boil'));

  // Wide oily dark floodwater plane with feathered edges & cyan/steam ripples
  const waterGrad = ctx.createLinearGradient(0, waterY - 8, 0, box.y + box.h);
  waterGrad.addColorStop(0, hexToRgba(P.DRAIN_SLUDGE, 0.92));
  waterGrad.addColorStop(0.55, hexToRgba(P.RAIN_BG, 0.85));
  waterGrad.addColorStop(1, hexToRgba(P.INK_BLACK, 0));
  ctx.fillStyle = waterGrad;
  ctx.fillRect(box.x, waterY, box.w, box.h * 0.28);

  ctx.strokeStyle = hexToRgba(P.ROOT_CYAN_PALE, 0.42);
  ctx.lineWidth = 1.8;
  for (let r = 0; r < 3; r++) {
    const phase = (t * 1.1 + r * 0.33) % 1;
    ctx.beginPath();
    ctx.ellipse(cx, waterY + 26, (38 + phase * 112), (9 + phase * 20), 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Dense turbulent steam billowing upward from water contact
  for (let i = 0; i < 22; i++) {
    const cycle = (t * (0.48 + rng() * 0.25) + rng()) % 1;
    const px = cx + (rng() - 0.5) * 210 + Math.sin(t * 3 + i) * 12;
    const py = waterY + 10 - cycle * box.h * 0.58;
    const rad = 24 + cycle * 40;
    const col = i % 3 === 0 ? P.PURE_WHITE : P.FROST_ICE;
    drawSoftPuff(ctx, px, py, rad, rad * 0.78, col, Math.sin(cycle * Math.PI) * 0.48);
  }
}

export function drawSteamOrFrost(ctx, box, opts = {}) {
  const state = ALL_STATES.includes(opts.state) ? opts.state : META.defaultState;
  const o = { ...opts, state };

  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();

  switch (state) {
    case 'solder_wisp': drawSolderWisp(ctx, box, o); break;
    case 'collar_steam': drawCollarSteam(ctx, box, o); break;
    case 'sink_jet': drawSinkJet(ctx, box, o); break;
    case 'boiler_fog': drawBoilerFog(ctx, box, o); break;
    case 'steam_explosion': drawSteamExplosion(ctx, box, o); break;
    case 'frost_spread': drawFrostSpread(ctx, box, o); break;
    case 'frost_shatter': drawFrostShatter(ctx, box, o); break;
    case 'water_boil': drawWaterBoil(ctx, box, o); break;
    default: drawSinkJet(ctx, box, o); break;
  }

  ctx.restore();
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
  const fxOpts = {
    state: ALL_STATES.includes(o.state) ? o.state : META.defaultState,
    pose: ALL_POSES.includes(o.pose) ? o.pose : META.defaultPose,
    t: o.t,
    seed: o.seed,
    light: o.light,
    data: o.data,
  };

  withCleanCtx(ctx, () => {
    if (isFullscreen) {
      const box = { x: 0, y: 0, w: o.width, h: o.height };
      if (o.dof > 0.01) {
        withDofBlur(ctx, o.width, o.height, o.dof, (bctx) => drawSteamOrFrost(bctx, box, fxOpts));
      } else {
        drawSteamOrFrost(ctx, box, fxOpts);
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
        drawSteamOrFrost(bctx, box, fxOpts);
      });
    } else {
      drawSteamOrFrost(ctx, box, fxOpts);
    }
  });
}
