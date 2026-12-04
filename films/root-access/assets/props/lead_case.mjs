/** Lead-lined steel tool case, brass latches, charcoal foam cutout (EP02 S20–S21). WP1 P1. */
import { PALETTE } from '../palette.mjs';
import { resolveOpts, drawGlow, drawSoftShadow, withDofBlur, mulberry32, hashSeed, hexToRgba, mixHex, shadeHex, applyFogColor, clamp01, lerp } from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'lead_case', name: 'Lead-Lined Tool Case', category: 'props', priority: 'P1',
  anchor: [0.5, 0.5], baseSize: [280, 280],
  views: ['3/4', 'top', 'macro'], states: ['closed', 'open_with_spike', 'open_empty'], poses: ['idle'], expressions: ['neutral'],
  defaultView: '3/4', defaultState: 'open_with_spike', defaultPose: 'idle', defaultExpression: 'neutral',
  episodes: ['EP02'],
};

const BRASS = () => mixHex(P.COPPER_BRIGHT, P.HEAT_AMBER, 0.45);
const FOAM = () => mixHex(P.SINK_DEAD, P.SHOP_STEEL, 0.25);
function spikeShape(c, R, x0, y0, x1, y1, w) {
  const ang = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(ang) * w, ny = Math.cos(ang) * w;
  const add = poly([[x0 + nx, y0 + ny], [x1 - (x1 - x0) * 0.12 + nx, y1 - (y1 - y0) * 0.12 + ny], [x1, y1], [x1 - (x1 - x0) * 0.12 - nx, y1 - (y1 - y0) * 0.12 - ny], [x0 - nx, y0 - ny]]);
  cel(c, R, add, P.COPPER_BRIGHT, P.COPPER_COLD, { off: w * 0.7, hi: P.HEAT_WHITE_HOT, hiA: 0.7, lw: 0.9 });
  for (let k = 0; k < 7; k++) { const u = 0.08 + k * 0.045; stroke(c, ell(lerp(x0, x1, u), lerp(y0, y1, u), w * 1.4, w * 0.5, ang + Math.PI / 2), P.COPPER_COLD, 2.2); }
  stroke(c, circ(x0 - Math.cos(ang) * w * 1.6, y0 - Math.sin(ang) * w * 1.6, w * 1.4), P.COPPER_BRIGHT, 3);
}
function caseBody(c, R, s, open, spike, view) {
  c.save(); c.scale(s, s);
  const rng = mulberry32(hashSeed(R.seed, 'case'));
  drawSoftShadow(c, 0, 70, 130, 18, 0.55);
  const W = 210, D = view === 'top' ? 130 : 60, sk = view === 'top' ? 0 : 30, H = view === 'top' ? 0 : 50;
  const steel = P.SHOP_STEEL, steelSh = mixHex(P.SHOP_STEEL, P.INK_BLACK, 0.5);
  // front face
  if (H) cel(c, R, poly([[-W / 2 - sk, 10], [W / 2 - sk, 10], [W / 2 - sk, 10 + H], [-W / 2 - sk, 10 + H]]), steel, steelSh, { off: 8, g: [0, 30, 80], hi: P.SHOP_STEEL_LIGHT, hiA: 0.6 });
  if (H) cel(c, R, poly([[W / 2 - sk, 10], [W / 2 + sk, 10 - D], [W / 2 + sk, 10 - D + H], [W / 2 - sk, 10 + H]]), steelSh, P.INK_BLACK, { off: 6 });
  // top / opening plane
  const topPts = view === 'top' ? [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]] : [[-W / 2 - sk, 10], [-W / 2 + sk, 10 - D], [W / 2 + sk, 10 - D], [W / 2 - sk, 10]];
  if (!open) {
    cel(c, R, poly(topPts), P.SHOP_STEEL_LIGHT, steel, { off: 10, hi: P.SYSTEM_SILVER, hiA: 0.5 });
    for (let k = 0; k < 3; k++) stroke(c, (cc) => { const u = 0.3 + k * 0.2; cc.moveTo(lerp(topPts[0][0], topPts[3][0], 0.1) + (topPts[1][0] - topPts[0][0]) * u, lerp(topPts[0][1], topPts[1][1], u)); cc.lineTo(lerp(topPts[3][0], topPts[0][0], 0.1) + (topPts[2][0] - topPts[3][0]) * u, lerp(topPts[3][1], topPts[2][1], u)); }, steel, 2, 0.8);
    // radiation-ish stencil plate (no text) + carry handle
    fillA(c, rrect(-24, -36, 48, 10, 4), P.INK_BLACK, 0.85);
  } else {
    // lid swung up behind
    if (view !== 'top') cel(c, R, poly([[-W / 2 + sk, 10 - D], [W / 2 + sk, 10 - D], [W / 2 + sk + 10, 10 - D - 110], [-W / 2 + sk + 10, 10 - D - 110]]), steelSh, P.INK_BLACK, { off: 10, hi: P.SHOP_STEEL_LIGHT, hiA: 0.5 });
    if (view !== 'top') cel(c, R, poly([[-W / 2 + sk + 8, 10 - D - 8], [W / 2 + sk - 8, 10 - D - 8], [W / 2 + sk + 2, 10 - D - 100], [-W / 2 + sk + 18, 10 - D - 100]]), FOAM(), P.INK_BLACK, { off: 6, rim: false, lw: 0.7 });
    cel(c, R, poly(topPts), FOAM(), P.INK_BLACK, { off: 8, rim: false });
    // egg-crate foam texture
    c.save(); c.beginPath(); poly(topPts)(c); c.clip();
    for (let k = 0; k < 70; k++) fillA(c, circ(-W / 2 - sk + rng() * (W + 2 * sk), 10 - D + rng() * D, 2 + rng() * 2), P.INK_BLACK, 0.35);
    c.restore();
    // lead lining lip
    stroke(c, poly(topPts), P.SYSTEM_SILVER, 3, 0.7);
    // spike-shaped cutout
    const cx0 = view === 'top' ? -80 : -70, cy0 = view === 'top' ? 0 : -18, cx1 = view === 'top' ? 85 : 95, cy1 = view === 'top' ? 0 : -30;
    const ang = Math.atan2(cy1 - cy0, cx1 - cx0);
    fillA(c, capsule([cx0, cy0], [cx1, cy1], 11, 4), P.INK_BLACK, 0.95);
    if (spike) { spikeShape(c, R, cx0, cy0, cx1, cy1, 7); drawGlow(c, (cx0 + cx1) / 2, (cy0 + cy1) / 2, 60, P.COPPER_BRIGHT, 0.18); }
  }
  // brass latches
  for (const lx of [-60, 60]) {
    const x = view === 'top' ? lx : lx - sk, y = view === 'top' ? D / 2 - 4 : 14;
    cel(c, R, rrect(x - 10, y, 20, 20, 3), BRASS(), P.COPPER_COLD, { off: 3, hi: P.HEAT_WHITE_HOT, hiA: 0.7, lw: 0.8 });
    fillA(c, circ(x, y + 12, 3), P.INK_BLACK, 0.8);
  }
  // dents & scratches
  for (let k = 0; k < 8; k++) { const x = -W / 2 - sk + rng() * W, y = 16 + rng() * (H || 10); stroke(c, (cc) => { cc.moveTo(x, y); cc.lineTo(x + 8 + rng() * 14, y + (rng() - 0.5) * 5); }, P.SYSTEM_SILVER, 0.8, 0.5); }
  c.restore();
}
function render(c, R) {
  const open = R.state !== 'closed', spike = R.state === 'open_with_spike';
  if (R.view === 'macro') {
    bokeh(c, R, R.macroW || 280, R.macroH || 280, P.ROOT_CYAN_DIM);
    c.save(); c.translate(16, 44); caseBody(c, R, 1.75, open, spike, '3/4'); c.restore();
    return;
  }
  const sc = R.view === 'top' ? 1.24 : 1.05;
  c.save(); c.translate(0, R.view === 'top' ? 0 : 28); caseBody(c, R, sc, open, spike, R.view); c.restore();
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
