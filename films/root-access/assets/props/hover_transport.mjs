/**
 * HOVER_TRANSPORT — Warden Armored Hover-Transport for ROOT ACCESS – Arc 1 (WP3, P0).
 * Sleek white ceramic APC hull, twin VTOL thruster pods, rear cryogenic ramp,
 * blinding twin headlights & under-chassis floodlights with volumetric light-cone anchors.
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
  id: 'hover_transport',
  name: 'Warden Hover-Transport',
  category: 'props',
  priority: 'P0',
  anchor: [0.5, 0.5],
  baseSize: [440, 290],
  views: ['3/4', 'front', 'profile', 'macro'],
  states: ['landing_vapor', 'parked_lights_on', 'parked_dark'],
  poses: ['idle', 'landing', 'ramp_open'],
  expressions: ['neutral'],
  defaultView: '3/4',
  defaultState: 'landing_vapor',
  defaultPose: 'idle',
  defaultExpression: 'neutral',
  episodes: ['EP01', 'EP02', 'EP03', 'EP04', 'EP10'],
};

const ALL_VIEWS = [...META.views];
const ALL_STATES = [...META.states];
const ALL_POSES = [...META.poses];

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
  const off = o.off ?? 9;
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
      hexToRgba(applyFogColor(o.hi, L), o.hiA ?? 0.85),
    );
  }
  if (o.rim !== false && R.rimSide !== 'none' && L.rimIntensity > 0.01) {
    const w = o.rimW ?? 2.8;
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

function poly(pts) {
  return (c) => {
    c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
  };
}

const rrect = (x, y, w, h, r) => (c) => c.roundRect(x, y, w, h, r);
const ell = (x, y, rx, ry, rot = 0) => (c) => {
  c.moveTo(x + Math.cos(rot) * rx, y + Math.sin(rot) * rx);
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
};

function resolveTransport(opts = {}) {
  const o = resolveOpts(opts, META);
  o.view = ALL_VIEWS.includes(opts.view) ? opts.view : META.defaultView;
  o.state = ALL_STATES.includes(opts.state) ? opts.state : META.defaultState;
  o.pose = ALL_POSES.includes(opts.pose) ? opts.pose : META.defaultPose;
  const f = o.facing;
  const kl = Math.hypot(o.light.keyDir[0], o.light.keyDir[1]) || 1;
  let rimSide = o.light.rimSide;
  if (f === -1) rimSide = rimSide === 'left' ? 'right' : rimSide === 'right' ? 'left' : rimSide;

  const lightsOn = o.state !== 'parked_dark';
  const hasVapor = o.state === 'landing_vapor' || o.pose === 'landing';
  const isLanding = o.pose === 'landing' || o.state === 'landing_vapor';
  const rampOpen = o.pose === 'ramp_open';

  return {
    ...o,
    lightsOn,
    hasVapor,
    isLanding,
    rampOpen,
    kx: (o.light.keyDir[0] / kl) * f,
    ky: o.light.keyDir[1] / kl,
    rimSide,
  };
}

function drawFloodCone(c, x, y, dx, dy, spread, len, col, intensity = 0.55) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  const ang = Math.atan2(dy, dx);
  const grad = c.createRadialGradient(x, y, 4, x, y, len);
  grad.addColorStop(0, hexToRgba(col, intensity));
  grad.addColorStop(0.45, hexToRgba(col, intensity * 0.35));
  grad.addColorStop(1, hexToRgba(col, 0));
  c.fillStyle = grad;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + Math.cos(ang - spread) * len, y + Math.sin(ang - spread) * len);
  c.lineTo(x + Math.cos(ang + spread) * len, y + Math.sin(ang + spread) * len);
  c.closePath();
  c.fill();
  c.restore();
}

function drawCryoVapor(c, R, yBase) {
  const rng = mulberry32(hashSeed(R.seed, 'cryo_vapor'));
  c.save();
  for (let i = 0; i < 18; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const phase = (R.t * (0.45 + rng() * 0.35) + rng()) % 1;
    const vx = (rng() - 0.5) * 140 + side * phase * 115;
    const vy = yBase - 6 + (rng() - 0.3) * 26 + phase * 12;
    const rx = 24 + phase * 42;
    const ry = 10 + phase * 16;
    const alpha = (1 - phase) * 0.48;
    const grad = c.createRadialGradient(vx, vy, 2, vx, vy, rx);
    grad.addColorStop(0, hexToRgba(P.FROST_ICE, alpha));
    grad.addColorStop(0.6, hexToRgba(P.SYSTEM_WHITE, alpha * 0.45));
    grad.addColorStop(1, hexToRgba(P.SYSTEM_WHITE, 0));
    c.fillStyle = grad;
    c.beginPath();
    c.ellipse(vx, vy, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function drawMacroLights(c, R) {
  // Close-up of front armored nose, twin floodlight bezel, intake grille & Warden crimson stripe
  const hullBase = R.lightsOn ? P.SYSTEM_WHITE : P.SYSTEM_SILVER;
  const hullShad = R.lightsOn ? P.SYSTEM_SILVER : P.LAB_SHADOW;

  cel(
    c,
    R,
    poly([
      [-190, -108],
      [190, -108],
      [212, 34],
      [182, 108],
      [-182, 108],
      [-212, 34],
    ]),
    hullBase,
    hullShad,
    { off: 14, hi: P.PURE_WHITE, lw: 3.4 },
  );

  // Recessed dark intake grille
  cel(c, R, rrect(-140, -18, 280, 62, 10), P.IDEN_UNDERSUIT, P.INK_BLACK, {
    off: 6,
    rim: false,
    lw: 2.6,
  });
  for (let i = -3; i <= 3; i++) {
    strokePath(
      c,
      (ctx) => {
        ctx.moveTo(i * 36, -12);
        ctx.lineTo(i * 36, 38);
      },
      P.SHOP_STEEL,
      4,
      0.85,
    );
  }

  // Crimson Warden stripe & panel seam
  fillPath(c, rrect(-16, -106, 32, 86, 3), P.WARDEN_CRIMSON, 0.94);

  // Twin high-output floodlights
  for (const lx of [-132, 132]) {
    cel(c, R, rrect(lx - 42, -74, 84, 44, 12), P.SHOP_STEEL, P.INK_BLACK, {
      off: 5,
      rim: false,
      lw: 2.4,
    });
    if (R.lightsOn) {
      drawGlow(c, lx, -52, 88, P.SYSTEM_WHITE, 0.85);
      fillPath(c, rrect(lx - 34, -66, 68, 28, 8), P.PURE_WHITE, 0.98);
      fillPath(c, rrect(lx - 20, -60, 40, 16, 5), P.SLIT_WHITE, 0.98);
    } else {
      fillPath(c, rrect(lx - 34, -66, 68, 28, 8), P.RAIN_LIGHT, 0.8);
    }
  }

  if (R.hasVapor) drawCryoVapor(c, R, 98);
}

function drawFront(c, R, yOff) {
  const hullBase = R.lightsOn ? P.SYSTEM_WHITE : P.SYSTEM_SILVER;
  const hullShad = R.lightsOn ? P.SYSTEM_SILVER : P.LAB_SHADOW;

  // Under-chassis flood glow
  if (R.lightsOn) {
    drawGlow(c, 0, 56 + yOff, 145, P.SLIT_WHITE, 0.45);
    drawFloodCone(c, 0, 48 + yOff, 0, 1, 0.85, 110, P.SYSTEM_WHITE, 0.35);
  }

  // Landing skids if landing
  if (R.isLanding) {
    for (const sx of [-116, 116]) {
      cel(c, R, rrect(sx - 18, 48 + yOff, 36, 26, 4), P.SHOP_STEEL, P.INK_BLACK, {
        off: 4,
        rim: false,
        lw: 2.2,
      });
    }
  }

  // Twin lateral VTOL thruster pods
  for (const sx of [-166, 166]) {
    cel(c, R, rrect(sx - 34, -52 + yOff, 68, 92, 16), hullBase, hullShad, {
      off: 8,
      hi: P.PURE_WHITE,
      lw: 2.8,
    });
    cel(c, R, rrect(sx - 24, -22 + yOff, 48, 36, 8), P.INK_BLACK, P.RAIN_BG, {
      off: 3,
      rim: false,
      lw: 2.0,
    });
    if (R.hasVapor) {
      drawGlow(c, sx, 44 + yOff, 46, P.ROOT_CYAN_PALE, 0.5);
    }
  }

  // Main armored front hull
  const bodyPoly = poly([
    [-124, -84 + yOff],
    [124, -84 + yOff],
    [148, -12 + yOff],
    [136, 54 + yOff],
    [-136, 54 + yOff],
    [-148, -12 + yOff],
  ]);
  cel(c, R, bodyPoly, hullBase, hullShad, { off: 12, hi: P.PURE_WHITE, lw: 3.0 });

  // Armored windshield slit
  cel(c, R, rrect(-96, -64 + yOff, 192, 26, 7), P.INK_BLACK, P.RAIN_BG, {
    off: 3,
    rim: false,
    lw: 2.2,
  });
  strokePath(c, (ctx) => { ctx.moveTo(-78, -56 + yOff); ctx.lineTo(-28, -56 + yOff); }, P.SLIT_WHITE, 2.2, 0.35);

  // Crimson center stripe
  fillPath(c, rrect(-14, -32 + yOff, 28, 66, 3), P.WARDEN_CRIMSON, 0.94);

  // Twin blinding headlights
  for (const lx of [-98, 98]) {
    if (R.lightsOn) {
      drawGlow(c, lx, 8 + yOff, 76, P.PURE_WHITE, 0.9);
      drawFloodCone(c, lx, 10 + yOff, lx * 0.002, 1, 0.42, 140, P.SYSTEM_WHITE, 0.45);
      fillPath(c, rrect(lx - 26, -2 + yOff, 52, 20, 6), P.PURE_WHITE, 0.98);
    } else {
      fillPath(c, rrect(lx - 26, -2 + yOff, 52, 20, 6), P.SHOP_STEEL, 0.85);
    }
  }
}

function drawThreeQuarterOrProfile(c, R, yOff) {
  const isProf = R.view === 'profile';
  const hullBase = R.lightsOn ? P.SYSTEM_WHITE : P.SYSTEM_SILVER;
  const hullShad = R.lightsOn ? P.SYSTEM_SILVER : P.LAB_SHADOW;

  c.save();
  if (R.isLanding) {
    c.rotate(-0.045);
  }

  if (R.lightsOn) {
    drawGlow(c, 0, 56 + yOff, 165, P.SLIT_WHITE, 0.4);
    drawFloodCone(c, 0, 48 + yOff, 0, 1, 0.95, 115, P.SYSTEM_WHITE, 0.32);
  }

  // Rear lowered cryogenic ramp if rampOpen
  if (R.rampOpen) {
    cel(
      c,
      R,
      poly([
        [-152, 34 + yOff],
        [-208, 92 + yOff],
        [-174, 96 + yOff],
        [-126, 44 + yOff],
      ]),
      P.SHOP_STEEL,
      P.INK_BLACK,
      { off: 5, rim: false, lw: 2.5 },
    );
    drawGlow(c, -158, 40 + yOff, 42, P.SLIT_WHITE, 0.42);
  }

  // Landing skids
  if (R.isLanding) {
    for (const sx of [-110, 106]) {
      cel(c, R, rrect(sx - 18, 44 + yOff, 36, 22, 4), P.SHOP_STEEL, P.INK_BLACK, {
        off: 4,
        rim: false,
        lw: 2.2,
      });
    }
  }

  // Main sleek beveled APC silhouette (facing right +x)
  const hullPoly = isProf
    ? poly([
        [-186, -54 + yOff],
        [-106, -84 + yOff],
        [104, -76 + yOff],
        [192, -16 + yOff],
        [198, 28 + yOff],
        [164, 48 + yOff],
        [-178, 48 + yOff],
        [-198, 12 + yOff],
      ])
    : poly([
        [-172, -62 + yOff],
        [-90, -88 + yOff],
        [102, -78 + yOff],
        [188, -14 + yOff],
        [192, 34 + yOff],
        [148, 52 + yOff],
        [-160, 52 + yOff],
        [-190, 10 + yOff],
      ]);

  cel(c, R, hullPoly, hullBase, hullShad, { off: 13, hi: P.PURE_WHITE, lw: 3.0 });

  // Armor panel lines & crimson insignia stripe
  c.save();
  c.beginPath();
  hullPoly(c);
  c.clip();
  fillPath(c, rrect(-195, -6 + yOff, 390, 14, 2), P.WARDEN_CRIMSON, 0.92);
  // Cockpit windshield slit
  cel(
    c,
    R,
    poly([
      [78, -62 + yOff],
      [150, -34 + yOff],
      [142, -14 + yOff],
      [68, -36 + yOff],
    ]),
    P.INK_BLACK,
    P.RAIN_BG,
    { off: 3, rim: false, lw: 2.2 },
  );
  // Panel ribs & rivets
  for (const px of [-112, -32, 48]) {
    strokePath(
      c,
      (ctx) => {
        ctx.moveTo(px, -84 + yOff);
        ctx.lineTo(px - 10, 50 + yOff);
      },
      P.LAB_SHADOW,
      1.8,
      0.55,
    );
  }
  c.restore();

  // Side VTOL ducted thruster nacelle
  cel(c, R, rrect(-108, -28 + yOff, 118, 58, 16), hullBase, hullShad, {
    off: 9,
    hi: P.PURE_WHITE,
    lw: 2.8,
  });
  cel(c, R, rrect(-92, -12 + yOff, 86, 26, 8), P.IDEN_UNDERSUIT, P.INK_BLACK, {
    off: 4,
    rim: false,
    lw: 2.0,
  });
  if (R.hasVapor) {
    drawGlow(c, -48, 34 + yOff, 48, P.ROOT_CYAN_PALE, 0.45);
  }

  // Blinding front twin floodlights + volumetric cones
  const lx = 178;
  const ly = 14 + yOff;
  if (R.lightsOn) {
    drawGlow(c, lx, ly, 78, P.PURE_WHITE, 0.92);
    drawFloodCone(c, lx, ly, 1, 0.14, 0.36, 165, P.SYSTEM_WHITE, 0.56);
    fillPath(c, ell(lx, ly, 12, 16, -0.15), P.PURE_WHITE, 0.98);
    if (!isProf) {
      drawGlow(c, 152, 26 + yOff, 54, P.PURE_WHITE, 0.78);
      fillPath(c, ell(152, 26 + yOff, 9, 13, -0.15), P.PURE_WHITE, 0.96);
    }
  } else {
    fillPath(c, ell(lx, ly, 12, 16, -0.15), P.SHOP_STEEL, 0.85);
  }

  c.restore();
}

function drawTransport(c, R) {
  if (R.view === 'macro') {
    drawMacroLights(c, R);
    return;
  }

  const yOff = R.isLanding ? -16 : 6;
  drawSoftShadow(c, 0, 82, 198, 28, R.isLanding ? 0.48 : 0.72, P.INK_BLACK);

  if (R.view === 'front') {
    drawFront(c, R, yOff);
  } else {
    drawThreeQuarterOrProfile(c, R, yOff);
  }

  if (R.hasVapor) {
    drawCryoVapor(c, R, 74);
  }

  drawRainOnSurface(c, { x: -180, y: -90, w: 360, h: 150 }, { t: R.t, seed: R.seed, count: 18, wetness: 0.75 });
}

export function getAnchors(opts = {}) {
  const R = resolveTransport(opts);
  const yOff = R.isLanding ? -16 : 6;
  const xform = ([lx, ly]) => [R.x + lx * R.scale * R.facing, R.y + ly * R.scale];
  const isFront = R.view === 'front';
  return {
    floodlightLeft: xform(isFront ? [-98, 8 + yOff] : [152, 26 + yOff]),
    floodlightRight: xform(isFront ? [98, 8 + yOff] : [178, 14 + yOff]),
    lightConeLeft: xform(isFront ? [-120, 110 + yOff] : [295, 45 + yOff]),
    lightConeRight: xform(isFront ? [120, 110 + yOff] : [320, 35 + yOff]),
    underFlood: xform([0, 56 + yOff]),
    rampTop: xform([-152, 34 + yOff]),
    rampBottom: xform([-208, 92 + yOff]),
    cockpit: xform([108, -42 + yOff]),
  };
}

export function draw(ctx, opts = {}) {
  const R = resolveTransport(opts);
  if (R.scale <= 0) return;

  ctx.save();
  ctx.translate(R.x, R.y);
  ctx.scale(R.scale * R.facing, R.scale);

  if (R.dof > 0.01) {
    const [bw, bh] = META.baseSize;
    withDofBlur(ctx, bw, bh, R.dof, (bctx) => {
      bctx.translate(bw * 0.5, bh * 0.5);
      drawTransport(bctx, R);
    });
  } else {
    drawTransport(ctx, R);
  }

  ctx.restore();
}
