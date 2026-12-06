/**
 * FLOOD_GRATE — Heavy Cast-Iron Rain Alley Street Storm Grate for ROOT ACCESS – Arc 1 (WP3, P1).
 * States: wet_dark, cyan_undervolt (EP03 S10-12 expanding cyan electrical water surge),
 * stenciled_j4 (EP08 S28 thermal/visor cliffhanger target). Views: top, 3/4, macro.
 *
 * Conforms strictly to CONTRACT.md, LOOK.md, and palette.mjs (zero hardcoded hex, deterministic PRNG).
 */

import { PALETTE } from '../palette.mjs';
import {
  resolveOpts,
  drawGlow,
  drawSoftShadow,
  withDofBlur,
  drawRainOnSurface,
  drawSafeText,
  mulberry32,
  hashSeed,
  hexToRgba,
  applyFogColor,
  clamp01,
} from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'flood_grate',
  name: 'Rain Alley Storm Grate (J-4)',
  category: 'props',
  priority: 'P1',
  anchor: [0.5, 0.5],
  baseSize: [340, 260],
  views: ['top', '3/4', 'macro'],
  states: ['wet_dark', 'cyan_undervolt', 'stenciled_j4'],
  poses: ['idle'],
  expressions: ['neutral'],
  defaultView: 'top',
  defaultState: 'wet_dark',
  defaultPose: 'idle',
  defaultExpression: 'neutral',
  episodes: ['EP03', 'EP06', 'EP08'],
};

const ALL_VIEWS = [...META.views];
const ALL_STATES = [...META.states];

function fillMinusShift(c, add, dx, dy, style) {
  c.save();
  c.beginPath();
  add(c);
  c.clip();
  c.beginPath();
  c.rect(-1e4, -1e4, 2e4, 2e4);
  c.translate(dx, dy);
  add(c);
  c.fillStyle = style;
  c.fill('evenodd');
  c.restore();
}

function cel(c, R, add, base, shadow, o = {}) {
  const L = R.light;
  const kx = R.kx;
  const ky = R.ky;
  const off = o.off ?? 7;
  c.save();
  c.beginPath();
  add(c);
  c.fillStyle = applyFogColor(base, L);
  c.fill();

  fillMinusShift(c, add, kx * off, ky * off, applyFogColor(shadow, L));
  if (o.hi) {
    fillMinusShift(
      c,
      add,
      -kx * off * 0.35,
      -ky * off * 0.35,
      hexToRgba(applyFogColor(o.hi, L), o.hiA ?? 0.55),
    );
  }
  if (o.rim !== false && R.rimSide !== 'none' && L.rimIntensity > 0.01) {
    const w = o.rimW ?? 2.4;
    const style = hexToRgba(L.rim, clamp01(L.rimIntensity * (o.rimK ?? 0.85)));
    if (R.rimSide === 'left' || R.rimSide === 'both') fillMinusShift(c, add, w, 0, style);
    if (R.rimSide === 'right' || R.rimSide === 'both') fillMinusShift(c, add, -w, 0, style);
    if (R.rimSide === 'top') fillMinusShift(c, add, 0, w, style);
  }
  if (o.ink !== false) {
    c.beginPath();
    add(c);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.strokeStyle = P.INK_BLACK;
    c.lineWidth = o.lw ?? 2.8;
    c.stroke();
  }
  c.restore();
}

function strokePath(c, add, col, w, alpha = 1) {
  c.save();
  c.beginPath();
  add(c);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = hexToRgba(col, alpha);
  c.lineWidth = w;
  c.stroke();
  c.restore();
}

function fillPath(c, add, col, alpha = 1) {
  c.save();
  c.beginPath();
  add(c);
  c.fillStyle = hexToRgba(col, alpha);
  c.fill();
  c.restore();
}

const rrect = (x, y, w, h, r) => (c) => c.roundRect(x, y, w, h, r);
const circ = (x, y, r) => (c) => {
  c.moveTo(x + r, y);
  c.arc(x, y, r, 0, Math.PI * 2);
};
const ell = (x, y, rx, ry, rot = 0) => (c) => {
  c.moveTo(x + Math.cos(rot) * rx, y + Math.sin(rot) * rx);
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
};

function resolveGrate(opts = {}) {
  const o = resolveOpts(opts, META);
  o.view = ALL_VIEWS.includes(opts.view) ? opts.view : META.defaultView;
  o.state = ALL_STATES.includes(opts.state) ? opts.state : META.defaultState;
  const f = o.facing;
  const kl = Math.hypot(o.light.keyDir[0], o.light.keyDir[1]) || 1;
  let rimSide = o.light.rimSide;
  if (f === -1) rimSide = rimSide === 'left' ? 'right' : rimSide === 'right' ? 'left' : rimSide;

  return {
    ...o,
    kx: (o.light.keyDir[0] / kl) * f,
    ky: o.light.keyDir[1] / kl,
    rimSide,
  };
}

function drawCyanUndervolt(c, R) {
  // Expanding cyan electrical surge rings across flooded grate (EP03 S10-12)
  drawGlow(c, 0, 0, 140, P.ROOT_CYAN, 0.72);
  for (let i = 0; i < 3; i++) {
    const phase = ((R.t * 0.8 + i * 0.33) % 1);
    const rad = 32 + phase * 124;
    const alpha = (1 - phase) * 0.88;
    strokePath(c, ell(0, 0, rad, rad * 0.76), P.ROOT_CYAN_PALE, 3.2 - phase * 1.4, alpha);
  }
  const rng = mulberry32(hashSeed(R.seed, Math.floor(R.t * 20)));
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2 + rng() * 0.3;
    const r0 = 18;
    const r1 = 96 + rng() * 38;
    strokePath(
      c,
      (ctx) => {
        ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0 * 0.75);
        ctx.lineTo(Math.cos(ang + 0.14) * (r0 + r1) * 0.5, Math.sin(ang + 0.14) * (r0 + r1) * 0.38);
        ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1 * 0.75);
      },
      i % 2 === 0 ? P.ROOT_CYAN : P.BATON_ARC,
      2.4,
      0.94,
    );
  }
}

function drawGrate(c, R) {
  const is34 = R.view === '3/4';
  const isMacro = R.view === 'macro';

  c.save();
  if (is34) {
    c.transform(1.0, 0, -0.24, 0.64, 0, 10);
  } else if (isMacro) {
    c.scale(1.24, 1.24);
  }

  drawSoftShadow(c, 0, 6, 148, 108, 0.58, P.INK_BLACK);

  // Wet concrete alley frame collar
  cel(c, R, rrect(-144, -104, 288, 208, 14), P.RAIN_MID, P.RAIN_BG, {
    off: 10,
    hi: P.RAIN_LIGHT,
    hiA: 0.45,
    lw: 3.0,
  });

  // Heavy cast-iron outer grate frame
  cel(c, R, rrect(-116, -82, 232, 164, 8), P.VAL_HOODIE_SHADOW, P.INK_BLACK, {
    off: 8,
    hi: P.SHOP_STEEL_LIGHT,
    hiA: 0.42,
    lw: 2.8,
  });

  // Recessed abyssal culvert void underneath
  cel(c, R, rrect(-98, -64, 196, 128, 4), P.DRAIN_SLUDGE, P.INK_BLACK, {
    off: 4,
    rim: false,
    lw: 2.2,
  });

  // Heavy cast-iron grate bars (horizontal & cross-ribs)
  const rng = mulberry32(hashSeed(R.seed, 'grate_wear'));
  for (let i = -3; i <= 3; i++) {
    const bx = i * 26;
    cel(c, R, rrect(bx - 6, -68, 12, 136, 2), P.SHOP_STEEL, P.INK_BLACK, {
      off: 4,
      hi: P.SHOP_STEEL_LIGHT,
      hiA: 0.55,
      rim: false,
      lw: 2.0,
    });
    if (rng() > 0.45) {
      // Subtle rust smudge
      fillPath(c, rrect(bx - 5, (rng() - 0.5) * 90, 10, 18, 2), P.SHOP_RUST, 0.42);
    }
  }
  cel(c, R, rrect(-102, -8, 204, 16, 3), P.SHOP_STEEL, P.INK_BLACK, {
    off: 4,
    hi: P.SHOP_STEEL_LIGHT,
    rim: false,
    lw: 2.2,
  });

  // 4 corner anchor bolt lugs
  for (const lx of [-106, 106]) {
    for (const ly of [-72, 72]) {
      cel(c, R, circ(lx, ly, 6), P.SHOP_STEEL_LIGHT, P.INK_BLACK, {
        off: 2,
        rim: false,
        lw: 1.8,
      });
    }
  }

  // Stenciled "J-4" marker (EP08 S28)
  if (R.state === 'stenciled_j4') {
    fillPath(c, rrect(-134, -96, 74, 34, 4), P.RAIN_LIGHT, 0.72);
    drawSafeText(c, 'J-4', -97, -71, {
      s: 1,
      size: 26,
      color: P.SYSTEM_WHITE,
      strokeColor: P.INK_BLACK,
      strokeWidth: 3,
      align: 'center',
    });
  }

  if (R.state === 'cyan_undervolt') {
    drawCyanUndervolt(c, R);
  }

  drawRainOnSurface(c, { x: -136, y: -96, w: 272, h: 192 }, { t: R.t, seed: R.seed, count: 22, wetness: 0.92 });
  c.restore();
}

export function getAnchors(opts = {}) {
  const R = resolveGrate(opts);
  const xform = ([lx, ly]) => [R.x + lx * R.scale * R.facing, R.y + ly * R.scale];
  return {
    center: xform([0, 0]),
    spikeTarget: xform([26, 0]),
    stencil: xform([-97, -78]),
  };
}

export function draw(ctx, opts = {}) {
  const R = resolveGrate(opts);
  if (R.scale <= 0) return;

  ctx.save();
  ctx.translate(R.x, R.y);
  ctx.scale(R.scale * R.facing, R.scale);

  if (R.dof > 0.01) {
    const [bw, bh] = META.baseSize;
    withDofBlur(ctx, bw, bh, R.dof, (bctx) => {
      bctx.translate(bw * 0.5, bh * 0.5);
      drawGrate(bctx, R);
    });
  } else {
    drawGrate(ctx, R);
  }

  ctx.restore();
}
