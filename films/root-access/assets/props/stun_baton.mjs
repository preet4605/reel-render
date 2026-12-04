/**
 * STUN_BATON — Matte-black Warden Stun Baton + Riot Shield variant for ROOT ACCESS – Arc 1 (WP3, P0 + P2).
 * States: idle, arcing (blue-white high-voltage discharge), shorted (EP08 S05 overload),
 * with_shield (EP08 shield wall). Views: 3/4, front, profile, macro.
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
  mulberry32,
  hashSeed,
  hexToRgba,
  applyFogColor,
  clamp01,
} from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'stun_baton',
  name: 'Warden Stun Baton & Shield',
  category: 'props',
  priority: 'P0',
  anchor: [0.5, 0.5],
  baseSize: [280, 340],
  views: ['3/4', 'front', 'profile', 'macro'],
  states: ['idle', 'arcing', 'shorted', 'with_shield'],
  poses: ['idle'],
  expressions: ['neutral'],
  defaultView: '3/4',
  defaultState: 'arcing',
  defaultPose: 'idle',
  defaultExpression: 'neutral',
  episodes: ['EP01', 'EP02', 'EP03', 'EP08'],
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
    const w = o.rimW ?? 2.6;
    const style = hexToRgba(L.rim, clamp01(L.rimIntensity * (o.rimK ?? 0.9)));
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

function resolveBaton(opts = {}) {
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

function drawArcs(c, R, xL, xR, yTip, radius = 48, shorted = false) {
  const rng = mulberry32(hashSeed(R.seed, Math.floor(R.t * 24)));
  const colPrimary = shorted ? P.HEAT_ORANGE : P.BATON_ARC;
  const colGlow = shorted ? P.ROOT_CYAN : P.BATON_ARC;

  drawGlow(c, (xL + xR) * 0.5, yTip - 8, radius, colGlow, 0.85);
  for (let i = 0; i < (shorted ? 7 : 5); i++) {
    const mx1 = (xL + xR) * 0.5 + (rng() - 0.5) * radius * 0.85;
    const my1 = yTip - 8 - rng() * radius * 0.55;
    const mx2 = (xL + xR) * 0.5 + (rng() - 0.5) * radius * 0.9;
    const my2 = yTip - 4 - rng() * radius * 0.7;
    strokePath(
      c,
      (ctx) => {
        ctx.moveTo(xL, yTip);
        ctx.lineTo(mx1, my1);
        ctx.lineTo(mx2, my2);
        ctx.lineTo(xR, yTip);
      },
      i % 2 === 0 ? colPrimary : P.PURE_WHITE,
      i === 0 ? 3.2 : 2.0,
      0.94,
    );
  }
}

function drawRiotShield(c, R) {
  const isProf = R.view === 'profile';
  const sw = isProf ? 36 : R.view === 'front' ? 148 : 130;
  const sh = 256;
  const ox = isProf ? -24 : -22;

  cel(c, R, rrect(ox - sw * 0.5, -sh * 0.5, sw, sh, 16), P.GRUNT_ARMOR, P.INK_BLACK, {
    off: 12,
    hi: P.SHOP_STEEL_LIGHT,
    hiA: 0.45,
    lw: 3.0,
  });

  if (!isProf) {
    strokePath(c, rrect(ox - sw * 0.44, -sh * 0.45, sw * 0.88, sh * 0.9, 12), P.SHOP_STEEL, 2.0, 0.7);
    // Viewport slit & crimson stripe
    cel(c, R, rrect(ox - sw * 0.36, -92, sw * 0.72, 34, 6), P.RAIN_LIGHT, P.RAIN_BG, {
      off: 4,
      rim: false,
      lw: 2.2,
    });
    fillPath(c, rrect(ox - sw * 0.4, -44, sw * 0.8, 16, 3), P.WARDEN_CRIMSON, 0.92);

    // Corner bolt rivets
    for (const bx of [ox - sw * 0.38, ox + sw * 0.38]) {
      for (const by of [-sh * 0.39, sh * 0.39]) {
        fillPath(c, circ(bx, by, 3.6), P.SHOP_STEEL_LIGHT, 0.85);
      }
    }
  }
}

function drawMacroTip(c, R) {
  // High-voltage twin prongs & emitter housing filling frame
  cel(c, R, rrect(-44, 16, 88, 134, 12), P.GRUNT_ARMOR, P.INK_BLACK, {
    off: 12,
    hi: P.SHOP_STEEL_LIGHT,
    lw: 3.2,
  });
  cel(c, R, rrect(-52, -16, 104, 48, 10), P.SHOP_STEEL, P.GRUNT_ARMOR_SHADOW, {
    off: 9,
    hi: P.SYSTEM_SILVER,
    hiA: 0.35,
    lw: 3.0,
  });

  // Twin steel electrode prongs
  for (const px of [-32, 32]) {
    cel(c, R, rrect(px - 10, -104, 20, 92, 6), P.SHOP_STEEL_LIGHT, P.SHOP_STEEL, {
      off: 5,
      hi: P.SYSTEM_WHITE,
      hiA: 0.65,
      lw: 2.6,
    });
  }

  // Status LED on emitter collar
  const ledCol = R.state === 'shorted' ? P.ALERT_RED : R.state === 'idle' ? P.GRUNT_AMBER : P.ROOT_CYAN;
  fillPath(c, circ(0, 8, 8), ledCol, 0.95);
  drawGlow(c, 0, 8, 22, ledCol, 0.6);

  if (R.state === 'arcing' || R.state === 'with_shield') {
    drawArcs(c, R, -32, 32, -98, 72, false);
  } else if (R.state === 'shorted') {
    drawArcs(c, R, -32, 32, -98, 78, true);
  }
}

function drawBatonProp(c, R) {
  if (R.view === 'macro') {
    drawMacroTip(c, R);
    return;
  }

  drawSoftShadow(c, 0, 146, 84, 15, 0.55, P.INK_BLACK);

  if (R.state === 'with_shield') {
    drawRiotShield(c, R);
  }

  c.save();
  if (R.state === 'with_shield') {
    c.translate(56, 4);
    c.rotate(0.16);
  } else if (R.view === '3/4') {
    c.rotate(0.32);
  }

  const wScale = R.view === 'profile' ? 0.78 : 1.0;

  // Knurled grip handle (bottom)
  cel(c, R, rrect(-14 * wScale, 52, 28 * wScale, 88, 8), P.SHOP_STEEL, P.INK_BLACK, {
    off: 6,
    hi: P.SHOP_STEEL_LIGHT,
    lw: 2.6,
  });
  for (let y = 64; y <= 126; y += 12) {
    strokePath(
      c,
      (ctx) => {
        ctx.moveTo(-12 * wScale, y);
        ctx.lineTo(12 * wScale, y);
      },
      P.INK_BLACK,
      2.2,
      0.7,
    );
  }

  // Handguard collar + amber indicator LED
  cel(c, R, rrect(-22 * wScale, 32, 44 * wScale, 24, 6), P.GRUNT_ARMOR, P.INK_BLACK, {
    off: 6,
    hi: P.SHOP_STEEL,
    lw: 2.8,
  });
  const ledCol = R.state === 'shorted' ? P.ALERT_RED : R.state === 'idle' ? P.GRUNT_AMBER : P.ROOT_CYAN;
  fillPath(c, circ(0, 44, 4.2), ledCol, 0.96);

  // Main matte-black baton shaft
  cel(c, R, rrect(-13 * wScale, -98, 26 * wScale, 134, 6), P.GRUNT_ARMOR, P.GRUNT_ARMOR_SHADOW, {
    off: 7,
    hi: P.SHOP_STEEL_LIGHT,
    hiA: 0.45,
    lw: 2.8,
  });

  // High-voltage emitter shroud & twin electrode prongs
  cel(c, R, rrect(-17 * wScale, -118, 34 * wScale, 26, 5), P.SHOP_STEEL, P.INK_BLACK, {
    off: 5,
    hi: P.SYSTEM_SILVER,
    lw: 2.6,
  });
  for (const px of [-9 * wScale, 9 * wScale]) {
    cel(c, R, rrect(px - 3.5, -142, 7, 26, 2), P.SHOP_STEEL_LIGHT, P.SHOP_STEEL, {
      off: 2,
      hi: P.PURE_WHITE,
      rim: false,
      lw: 2.0,
    });
  }

  if (R.state === 'arcing' || R.state === 'with_shield') {
    drawArcs(c, R, -9 * wScale, 9 * wScale, -138, 44, false);
  } else if (R.state === 'shorted') {
    drawArcs(c, R, -9 * wScale, 9 * wScale, -138, 48, true);
    drawArcs(c, R, -14 * wScale, 14 * wScale, 36, 36, true);
  }

  c.restore();

  drawRainOnSurface(c, { x: -80, y: -130, w: 160, h: 250 }, { t: R.t, seed: R.seed, count: 14, wetness: 0.8 });
}

export function getAnchors(opts = {}) {
  const R = resolveBaton(opts);
  const xform = ([lx, ly]) => [R.x + lx * R.scale * R.facing, R.y + ly * R.scale];
  return {
    tip: xform([0, -142]),
    arcOrigin: xform([0, -138]),
    handle: xform([0, 96]),
    shieldCenter: xform([-22, 0]),
  };
}

export function draw(ctx, opts = {}) {
  const R = resolveBaton(opts);
  if (R.scale <= 0) return;

  ctx.save();
  ctx.translate(R.x, R.y);
  ctx.scale(R.scale * R.facing, R.scale);

  if (R.dof > 0.01) {
    const [bw, bh] = META.baseSize;
    withDofBlur(ctx, bw, bh, R.dof, (bctx) => {
      bctx.translate(bw * 0.5, bh * 0.5);
      drawBatonProp(bctx, R);
    });
  } else {
    drawBatonProp(ctx, R);
  }

  ctx.restore();
}
