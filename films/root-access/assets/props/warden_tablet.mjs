/**
 * WARDEN_TABLET — Slim White-and-Black Glass Warden Scanner Tablet for ROOT ACCESS – Arc 1 (WP3, P1).
 * States: scan_beam, delete_ready (EP02 S13 red DELETE), clock_gauge_base (EP03 S04 BASE needle),
 * clock_gauge_spike (needle jolting past BASE), screen_off. Views: front, 3/4, macro.
 *
 * Conforms strictly to CONTRACT.md, LOOK.md, and palette.mjs (zero hardcoded hex, deterministic PRNG).
 */

import { PALETTE } from '../palette.mjs';
import {
  resolveOpts,
  drawGlow,
  drawSoftShadow,
  withDofBlur,
  drawSafeText,
  drawRainOnSurface,
  hexToRgba,
  applyFogColor,
  clamp01,
} from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'warden_tablet',
  name: 'Warden Scanner Tablet',
  category: 'props',
  priority: 'P1',
  anchor: [0.5, 0.5],
  baseSize: [280, 340],
  views: ['front', '3/4', 'macro'],
  states: ['scan_beam', 'delete_ready', 'clock_gauge_base', 'clock_gauge_spike', 'screen_off'],
  poses: ['idle'],
  expressions: ['neutral'],
  defaultView: 'front',
  defaultState: 'delete_ready',
  defaultPose: 'idle',
  defaultExpression: 'neutral',
  episodes: ['EP02', 'EP03'],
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
  const off = o.off ?? 8;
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
    const w = o.rimW ?? 2.6;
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
const circ = (x, y, r) => (c) => {
  c.moveTo(x + r, y);
  c.arc(x, y, r, 0, Math.PI * 2);
};

function resolveTablet(opts = {}) {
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

function drawScreenUI(c, R, sx, sy, sw, sh) {
  const st = R.state;
  const cx = sx + sw * 0.5;
  const cy = sy + sh * 0.5;

  // Glass glare diagonal band
  fillPath(
    c,
    poly([
      [sx, sy],
      [sx + sw * 0.52, sy],
      [sx, sy + sh * 0.65],
    ]),
    P.SLIT_WHITE,
    0.08,
  );

  if (st === 'screen_off') {
    fillPath(c, circ(cx, sy + sh - 16, 3.5), P.WARDEN_RED, 0.55);
    return;
  }

  // Subtle scanlines
  for (let y = sy + 8; y < sy + sh; y += 8) {
    strokePath(c, (ctx) => { ctx.moveTo(sx + 4, y); ctx.lineTo(sx + sw - 4, y); }, P.SYSTEM_WHITE, 1.0, 0.05);
  }

  if (st === 'scan_beam') {
    // Biometric wireframe target + scan bars
    strokePath(c, circ(cx, cy - 24, 44), P.ROOT_CYAN, 2.0, 0.85);
    strokePath(c, circ(cx, cy - 24, 24), P.SYSTEM_WHITE, 1.5, 0.7);
    const scanY = sy + 24 + ((R.t * 80) % (sh - 56));
    strokePath(c, (ctx) => { ctx.moveTo(sx + 10, scanY); ctx.lineTo(sx + sw - 10, scanY); }, P.ROOT_CYAN_PALE, 2.5, 0.9);
    drawSafeText(c, 'PORT SCAN', cx, sy + sh - 34, {
      s: 1,
      size: 16,
      color: P.ROOT_CYAN,
      align: 'center',
      strokeWidth: 0,
    });
  } else if (st === 'delete_ready') {
    // Target file status & stark red DELETE button (EP02 S13)
    drawSafeText(c, 'PORT // UNREGISTERED', cx, sy + 36, {
      s: 1,
      size: 14,
      color: P.SYSTEM_SILVER,
      align: 'center',
      strokeWidth: 0,
    });
    fillPath(c, rrect(sx + 20, sy + 56, sw - 40, 14, 4), P.RAIN_LIGHT, 0.9);
    fillPath(c, rrect(sx + 20, sy + 56, (sw - 40) * 0.25, 14, 4), P.HEAT_ORANGE, 0.92);

    const bx = cx - 64;
    const by = cy + 16;
    drawGlow(c, cx, by + 26, 62, P.ALERT_RED, 0.52);
    cel(c, R, rrect(bx, by, 128, 52, 8), P.ALERT_RED, P.WARDEN_CRIMSON, {
      off: 4,
      rim: false,
      lw: 2.2,
    });
    drawSafeText(c, 'DELETE', cx, by + 35, {
      s: 1,
      size: 24,
      color: P.PURE_WHITE,
      align: 'center',
      strokeWidth: 0,
    });
  } else if (st === 'clock_gauge_base' || st === 'clock_gauge_spike') {
    const spike = st === 'clock_gauge_spike';
    const gr = Math.min(sw, sh) * 0.34;
    const gy = cy - 6;

    // Gauge arc background
    strokePath(
      c,
      (ctx) => {
        ctx.arc(cx, gy, gr, Math.PI * 0.78, Math.PI * 2.22);
      },
      P.SHOP_STEEL,
      9,
      0.85,
    );
    strokePath(
      c,
      (ctx) => {
        ctx.arc(cx, gy, gr, Math.PI * 0.78, Math.PI * 1.38);
      },
      P.ROOT_CYAN,
      7,
      0.92,
    );
    strokePath(
      c,
      (ctx) => {
        ctx.arc(cx, gy, gr, Math.PI * 1.65, Math.PI * 2.22);
      },
      P.HEAT_ORANGE,
      7,
      0.92,
    );

    // Needle angle: pinned at BASE (~left/bottom-left) vs jolting past BASE into orange overload
    const ang = spike ? Math.PI * 2.02 + Math.sin(R.t * 28) * 0.14 : Math.PI * 1.15;
    const nx = cx + Math.cos(ang) * (gr - 4);
    const ny = gy + Math.sin(ang) * (gr - 4);
    if (spike) drawGlow(c, nx, ny, 28, P.HEAT_ORANGE, 0.72);
    strokePath(
      c,
      (ctx) => {
        ctx.moveTo(cx, gy);
        ctx.lineTo(nx, ny);
      },
      spike ? P.HEAT_WHITE_HOT : P.SYSTEM_WHITE,
      4.2,
      0.98,
    );
    fillPath(c, circ(cx, gy, 7), spike ? P.HEAT_ORANGE : P.ROOT_CYAN, 0.98);

    drawSafeText(c, spike ? 'OVERCLOCK!' : 'BASE', cx, gy + gr + 26, {
      s: 1,
      size: 20,
      color: spike ? P.HEAT_ORANGE : P.SYSTEM_WHITE,
      align: 'center',
      strokeWidth: 0,
    });
  }
}

function drawTablet(c, R) {
  const isMacro = R.view === 'macro';
  const is34 = R.view === '3/4';

  if (R.state === 'scan_beam' && !isMacro) {
    // Volumetric scanner cone shooting outward from top emitter
    c.save();
    c.globalCompositeOperation = 'lighter';
    const grad = c.createLinearGradient(0, -142, 0, -240);
    grad.addColorStop(0, hexToRgba(P.ROOT_CYAN_PALE, 0.55));
    grad.addColorStop(1, hexToRgba(P.ROOT_CYAN_PALE, 0));
    c.fillStyle = grad;
    c.beginPath();
    c.moveTo(-24, -138);
    c.lineTo(-104, -220);
    c.lineTo(104, -220);
    c.lineTo(24, -138);
    c.closePath();
    c.fill();
    c.restore();
  }

  drawSoftShadow(c, 4, 152, 92, 14, 0.55, P.INK_BLACK);

  c.save();
  if (is34) {
    c.transform(0.86, -0.1, 0.08, 0.96, 0, 0);
  } else if (isMacro) {
    c.scale(1.18, 1.18);
  }

  // White ceramic chassis body
  const cw = 204;
  const ch = 278;
  cel(c, R, rrect(-cw * 0.5, -ch * 0.5, cw, ch, 14), P.SYSTEM_WHITE, P.SYSTEM_SILVER, {
    off: 10,
    hi: P.PURE_WHITE,
    lw: 3.0,
  });

  // Crimson Warden edge tag + top sensor emitter bar
  fillPath(c, rrect(-cw * 0.5 + 8, -ch * 0.5 + 24, 6, 48, 2), P.WARDEN_CRIMSON, 0.94);
  cel(c, R, rrect(-28, -ch * 0.5 - 6, 56, 12, 4), P.SHOP_STEEL, P.INK_BLACK, {
    off: 3,
    rim: false,
    lw: 2.0,
  });
  if (R.state === 'scan_beam') {
    fillPath(c, rrect(-18, -ch * 0.5 - 3, 36, 5, 2), P.ROOT_CYAN_PALE, 0.95);
    drawGlow(c, 0, -ch * 0.5, 28, P.ROOT_CYAN, 0.72);
  }

  // Glossy black glass screen
  const sx = -cw * 0.5 + 14;
  const sy = -ch * 0.5 + 16;
  const sw = cw - 28;
  const sh = ch - 32;
  cel(c, R, rrect(sx, sy, sw, sh, 8), P.INK_BLACK, P.RAIN_BG, {
    off: 4,
    rim: false,
    lw: 2.4,
  });

  c.save();
  c.beginPath();
  rrect(sx, sy, sw, sh, 8)(c);
  c.clip();
  drawScreenUI(c, R, sx, sy, sw, sh);
  c.restore();

  drawRainOnSurface(c, { x: sx, y: sy, w: sw, h: sh }, { t: R.t, seed: R.seed, count: 12, wetness: 0.72 });

  c.restore();
}

export function getAnchors(opts = {}) {
  const R = resolveTablet(opts);
  const xform = ([lx, ly]) => [R.x + lx * R.scale * R.facing, R.y + ly * R.scale];
  return {
    screenCenter: xform([0, 0]),
    deleteButton: xform([0, 42]),
    gaugeCenter: xform([0, -6]),
    scanBeamOrigin: xform([0, -142]),
  };
}

export function draw(ctx, opts = {}) {
  const R = resolveTablet(opts);
  if (R.scale <= 0) return;

  ctx.save();
  ctx.translate(R.x, R.y);
  ctx.scale(R.scale * R.facing, R.scale);

  if (R.dof > 0.01) {
    const [bw, bh] = META.baseSize;
    withDofBlur(ctx, bw, bh, R.dof, (bctx) => {
      bctx.translate(bw * 0.5, bh * 0.5);
      drawTablet(bctx, R);
    });
  } else {
    drawTablet(ctx, R);
  }

  ctx.restore();
}
