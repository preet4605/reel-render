/** Oil-stained shop cloth (EP01 S10). WP1 P0. */
import { PALETTE } from '../palette.mjs';
import { resolveOpts, drawGlow, drawSoftShadow, withDofBlur, mulberry32, hashSeed, hexToRgba, mixHex, shadeHex, applyFogColor, clamp01, lerp } from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'grease_rag', name: 'Grease Rag', category: 'props', priority: 'P0',
  anchor: [0.5, 0.5], baseSize: [260, 260],
  views: ['3/4', 'macro'], states: ['default'], poses: ['idle'], expressions: ['neutral'],
  defaultView: '3/4', defaultState: 'default', defaultPose: 'idle', defaultExpression: 'neutral',
  episodes: ['EP01'],
};

function rag(c, R, s) {
  c.save(); c.scale(s, s);
  const rng = mulberry32(hashSeed(R.seed, 'rag'));
  const base = P.SER_JACKET_SHADOW, sh = mixHex(P.SER_JACKET_SHADOW, P.INK_BLACK, 0.55), hi = P.SER_JACKET;
  drawSoftShadow(c, 0, 50, 110, 20, 0.55);
  // main crumpled sheet with frayed edge
  const pts = [];
  for (let k = 0; k < 22; k++) {
    const a = (k / 22) * Math.PI * 2, r = 88 + (rng() - 0.5) * 30 + (k % 2 ? -8 : 6);
    pts.push([Math.cos(a) * r * 1.15, Math.sin(a) * r * 0.62]);
  }
  const sheet = poly(pts);
  cel(c, R, sheet, base, sh, { off: 14, g: [0, 0, 90], hi, hiA: 0.6, rimW: 3 });
  // folds: layered lobes
  const lobes = [[-40, -10, 46, 22, -0.3], [30, -18, 40, 20, 0.4], [10, 22, 50, 18, 0.1], [-60, 24, 28, 14, 0.6]];
  for (const [x, y, rx, ry, rot] of lobes) cel(c, R, ell(x, y, rx, ry, rot), mixHex(base, hi, 0.25), sh, { off: 7, hi, hiA: 0.7, lw: 0.8, rimK: 0.7 });
  for (let k = 0; k < 9; k++) { const x = (rng() - 0.5) * 160, y = (rng() - 0.5) * 70; stroke(c, (cc) => { cc.moveTo(x, y); cc.quadraticCurveTo(x + 14, y + (rng() - 0.5) * 20, x + 30, y + (rng() - 0.5) * 10); }, P.INK_BLACK, 1.3, 0.7); }
  // oil stains: dark blots with rainbow-less amber sheen
  for (let k = 0; k < 7; k++) { const x = (rng() - 0.5) * 150, y = (rng() - 0.5) * 70, r = 6 + rng() * 14; fillA(c, ell(x, y, r * 1.3, r * 0.7, rng()), P.INK_BLACK, 0.55); fillA(c, ell(x - r * 0.3, y - r * 0.2, r * 0.4, r * 0.15, rng()), P.HEAT_AMBER, 0.25); }
  // frayed threads
  for (let k = 0; k < 14; k++) { const [px, py] = pts[Math.floor(rng() * pts.length)]; stroke(c, (cc) => { cc.moveTo(px, py); cc.lineTo(px * 1.08 + (rng() - 0.5) * 8, py * 1.1 + rng() * 6); }, hi, 1, 0.8); }
  // weave texture
  c.save(); c.beginPath(); sheet(c); c.clip();
  for (let k = -12; k < 12; k++) stroke(c, (cc) => { cc.moveTo(k * 10, -80); cc.lineTo(k * 10 + 30, 80); }, P.INK_BLACK, 0.6, 0.18);
  c.restore();
  c.restore();
}
function render(c, R) {
  if (R.view === 'macro') { bokeh(c, R, R.macroW || 260, R.macroH || 260, P.NEON_MAGENTA); rag(c, R, 1.75); return; }
  rag(c, R, 1.16);
}

// ── local layered-cel helpers (same as characters/val.mjs; proposed for core) ──
function fillMinusShift(c, add, dx, dy, style) {
  c.save(); c.beginPath(); add(c); c.clip();
  c.beginPath(); c.rect(-1e4, -1e4, 2e4, 2e4); c.translate(dx, dy); add(c);
  c.fillStyle = style; c.fill('evenodd'); c.restore();
}
function cel(c, R, add, base, shadow, o = {}) {
  const L = R.light, off = o.off ?? 6;
  c.save();
  c.beginPath(); add(c); c.fillStyle = applyFogColor(base, L); c.fill();
  if (o.g) {
    const [gx, gy, gr] = o.g;
    const grad = c.createLinearGradient(gx + R.kx * gr, gy + R.ky * gr, gx - R.kx * gr, gy - R.ky * gr);
    grad.addColorStop(0, hexToRgba(L.key, 0.16)); grad.addColorStop(0.55, hexToRgba(L.key, 0)); grad.addColorStop(1, hexToRgba(P.INK_BLACK, 0.25));
    c.beginPath(); add(c); c.fillStyle = grad; c.fill();
  }
  fillMinusShift(c, add, R.kx * off, R.ky * off, applyFogColor(shadow, L));
  if (o.hi) fillMinusShift(c, add, -R.kx * off * (o.hiK ?? 0.35), -R.ky * off * (o.hiK ?? 0.35), hexToRgba(applyFogColor(o.hi, L), o.hiA ?? 0.85));
  if (o.rim !== false && R.rimSide !== 'none') {
    const w = o.rimW ?? 2.4, st = hexToRgba(L.rim, clamp01(L.rimIntensity * (o.rimK ?? 1)));
    if (R.rimSide === 'left' || R.rimSide === 'both') fillMinusShift(c, add, w, 0, st);
    if (R.rimSide === 'right' || R.rimSide === 'both') fillMinusShift(c, add, -w, 0, st);
    if (R.rimSide === 'top') fillMinusShift(c, add, 0, w, st);
  }
  if (o.ink !== false) { c.beginPath(); add(c); c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = P.INK_BLACK; c.lineWidth = (o.lw ?? 1) * R.lw; c.stroke(); }
  c.restore();
}
function stroke(c, add, col, w, a = 1) { c.save(); c.beginPath(); add(c); c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = hexToRgba(col, a); c.lineWidth = w; c.stroke(); c.restore(); }
function fillA(c, add, col, a = 1, op = null) { c.save(); if (op) c.globalCompositeOperation = op; c.beginPath(); add(c); c.fillStyle = hexToRgba(col, a); c.fill(); c.restore(); }
const rrect = (x, y, w, h, r) => (c) => { c.roundRect(x, y, w, h, r); };
const circ = (x, y, r) => (c) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, Math.PI * 2); };
const ell = (x, y, rx, ry, rot = 0) => (c) => { c.moveTo(x + Math.cos(rot) * rx, y + Math.sin(rot) * rx); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); };
const poly = (pts) => (c) => { c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); };
function capsule(a, b, ra, rb) {
  return (c) => {
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    c.moveTo(a[0] + Math.cos(ang + Math.PI / 2) * ra, a[1] + Math.sin(ang + Math.PI / 2) * ra);
    c.arc(a[0], a[1], ra, ang + Math.PI / 2, ang - Math.PI / 2, false);
    c.arc(b[0], b[1], rb, ang - Math.PI / 2, ang + Math.PI / 2, false); c.closePath();
  };
}
function resolve(opts) {
  const o = resolveOpts(opts, META);
  const kl = Math.hypot(o.light.keyDir[0], o.light.keyDir[1]) || 1;
  let rimSide = o.light.rimSide;
  if (o.facing === -1) rimSide = rimSide === 'left' ? 'right' : rimSide === 'right' ? 'left' : rimSide;
  return { ...o, kx: (o.light.keyDir[0] / kl) * o.facing, ky: o.light.keyDir[1] / kl, rimSide, d: opts.data || {} };
}
export function draw(ctx, opts = {}) {
  const scale = opts.scale ?? 1;
  if (!(scale > 0)) return;
  const R = resolve(opts);
  R.lw = Math.max(2.2, 1.1 / scale);
  R.macroW = Math.max(META.baseSize[0], R.width / scale);
  R.macroH = Math.max(META.baseSize[1], R.height / scale);
  ctx.save();
  try {
    withDofBlur(ctx, opts.width ?? R.width, opts.height ?? R.height, R.dof, (c) => {
      c.save(); c.translate(R.x, R.y); c.scale(scale * R.facing, scale);
      if (R.view === 'macro') { c.beginPath(); c.rect(-R.macroW / 2, -R.macroH / 2, R.macroW, R.macroH); c.clip(); }
      render(c, R);
      c.restore();
    });
  } finally { ctx.restore(); }
}
function sparks(c, R, x, y, n, len, key) {
  const rng = mulberry32(hashSeed(R.seed, key));
  for (let k = 0; k < n; k++) {
    const a = -Math.PI / 2 + (rng() - 0.5) * 2.6, u = (R.t * (1.5 + rng()) + rng()) % 1, l = len * (0.3 + rng() * 0.7);
    const sx = x + Math.cos(a) * l * u, sy = y + Math.sin(a) * l * u + u * u * len * 0.4;
    stroke(c, (cc) => { cc.moveTo(sx, sy); cc.lineTo(sx - Math.cos(a) * 6, sy - Math.sin(a) * 6); }, u < 0.4 ? P.HEAT_WHITE_HOT : P.HEAT_ORANGE, 1.6, 1 - u);
  }
}
function wisps(c, R, x, y, n, h, col, a, key) {
  const rng = mulberry32(hashSeed(R.seed, key));
  for (let k = 0; k < n; k++) {
    const ph = rng() * 6.28, u = ((R.t * (0.25 + rng() * 0.2) + rng()) % 1);
    const wx = x + Math.sin(R.t * 1.7 + ph + u * 5) * (4 + u * 18), wy = y - u * h;
    fillA(c, circ(wx, wy, 5 + u * 16), col, a * (1 - u) * Math.min(1, u * 5));
  }
}
function bokeh(c, R, w, h, accent) {
  const rng = mulberry32(hashSeed(R.seed, 'bokeh'));
  const g = c.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, applyFogColor(P.RAIN_MID, R.light)); g.addColorStop(1, applyFogColor(P.RAIN_BG, R.light));
  c.fillStyle = g; c.fillRect(-w / 2, -h / 2, w, h);
  for (let k = 0; k < 8; k++) drawGlow(c, -w / 2 + rng() * w, -h / 2 + rng() * h, 12 + rng() * 22, k % 2 ? accent : P.HEAT_AMBER, 0.1 + rng() * 0.08);
}
