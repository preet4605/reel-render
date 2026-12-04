/** Battered tin workshop mug of dark tea (EP01 S07, S09, S14–S15; EP04 S05). WP1 P0. */
import { PALETTE } from '../palette.mjs';
import { resolveOpts, drawGlow, drawSoftShadow, withDofBlur, mulberry32, hashSeed, hexToRgba, mixHex, shadeHex, applyFogColor, clamp01, lerp } from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'tin_mug', name: 'Battered Tin Mug (Tea)', category: 'props', priority: 'P0',
  anchor: [0.5, 0.5], baseSize: [240, 240],
  views: ['3/4', 'top', 'macro'], states: ['steaming', 'cold_ripple', 'cold_still'], poses: ['idle'], expressions: ['neutral'],
  defaultView: '3/4', defaultState: 'steaming', defaultPose: 'idle', defaultExpression: 'neutral',
  episodes: ['EP01', 'EP04'],
};

const TEA = () => mixHex(P.SHOP_RUST, P.INK_BLACK, 0.35);
function teaSurface(c, R, cx, cy, rx, ry) {
  const add = ell(cx, cy, rx, ry);
  fillA(c, add, TEA(), 1);
  c.save(); c.beginPath(); add(c); c.clip();
  fillA(c, ell(cx + rx * 0.1, cy + ry * 0.2, rx * 0.9, ry * 0.6), P.INK_BLACK, 0.35);
  if (R.state === 'cold_ripple') {
    for (let k = 0; k < 4; k++) {
      const u = ((R.t * 1.2) + k / 4) % 1;
      stroke(c, ell(cx, cy, rx * u, ry * u), P.HEAT_AMBER, 1.4, 0.7 * (1 - u));
    }
    const jx = Math.sin(R.t * 40) * rx * 0.03;
    fillA(c, ell(cx - rx * 0.3 + jx, cy - ry * 0.2, rx * 0.16, ry * 0.12), P.HEAT_AMBER, 0.85); // bulb reflection, trembling
  } else {
    fillA(c, ell(cx - rx * 0.3, cy - ry * 0.2, rx * 0.16, ry * 0.12), P.HEAT_AMBER, 0.85);
    fillA(c, ell(cx - rx * 0.3, cy - ry * 0.2, rx * 0.06, ry * 0.05), P.HEAT_WHITE_HOT, 0.9);
  }
  c.restore();
}
function mug(c, R, cx, cy, s) {
  c.save(); c.translate(cx, cy); c.scale(s, s);
  const rng = mulberry32(hashSeed(R.seed, 'mug'));
  const rx = 52, ry = 16, top = -60, bot = 62;
  drawSoftShadow(c, 0, bot + 6, 80, 14, 0.55);
  // handle (behind-right)
  const handle = (cc) => { cc.moveTo(48, top + 26); cc.bezierCurveTo(100, top + 20, 100, bot - 22, 48, bot - 30); cc.lineTo(48, bot - 44); cc.bezierCurveTo(80, bot - 40, 80, top + 36, 48, top + 40); cc.closePath(); };
  cel(c, R, handle, P.VAL_HOODIE, P.VAL_HOODIE_SHADOW, { off: 4, hi: P.SYSTEM_SILVER, hiA: 0.6 });
  const body = (cc) => { cc.moveTo(-rx, top); cc.lineTo(-rx + 2, bot); cc.ellipse(0, bot, rx - 2, ry, 0, Math.PI, 0, true); cc.lineTo(rx, top); cc.closePath(); };
  cel(c, R, body, P.VAL_HOODIE, P.VAL_HOODIE_SHADOW, { off: 18, g: [0, 0, 60], hi: P.SYSTEM_SILVER, hiK: 0.3, hiA: 0.75, rimW: 3 });
  // specular streak + dents + scratches
  stroke(c, (cc) => { cc.moveTo(-30, top + 12); cc.lineTo(-28, bot - 6); }, P.PURE_WHITE, 4, 0.45);
  for (let k = 0; k < 3; k++) { const dx = -30 + rng() * 60, dy = top + 20 + rng() * 80; fillA(c, ell(dx, dy, 9, 6, rng()), P.VAL_HOODIE_SHADOW, 0.7); fillA(c, ell(dx - 3, dy - 2, 4, 2, rng()), P.SYSTEM_SILVER, 0.5); }
  for (let k = 0; k < 10; k++) { const sx = -45 + rng() * 90, sy = top + 10 + rng() * 110; stroke(c, (cc) => { cc.moveTo(sx, sy); cc.lineTo(sx + 6 + rng() * 10, sy + (rng() - 0.5) * 4); }, P.SYSTEM_SILVER, 0.7, 0.4); }
  // rolled rim
  stroke(c, ell(0, top, rx, ry), P.SYSTEM_SILVER, 5);
  stroke(c, ell(0, top, rx, ry), P.INK_BLACK, 1.4);
  teaSurface(c, R, 0, top + 4, rx - 5, ry - 4);
  stroke(c, (cc) => { cc.ellipse(0, top, rx + 2.5, ry + 2.5, 0, Math.PI * 1.05, Math.PI * 1.45); }, R.light.rim, 2, 0.8);
  if (R.state === 'steaming') wisps(c, R, 0, top - 6, 14, 110, P.SYSTEM_SILVER, 0.2, 'steam');
  c.restore();
}
function render(c, R) {
  if (R.view === 'top') {
    c.save();
    c.translate(-14, 0);
    drawSoftShadow(c, 8, 8, 100, 100, 0.45);
    cel(c, R, (cc) => { cc.moveTo(80, -14); cc.lineTo(120, -12); cc.lineTo(120, 12); cc.lineTo(80, 14); cc.closePath(); }, P.VAL_HOODIE, P.VAL_HOODIE_SHADOW, { off: 4 });
    stroke(c, circ(0, 0, 86), P.SYSTEM_SILVER, 9);
    stroke(c, circ(0, 0, 91), P.INK_BLACK, 2); stroke(c, circ(0, 0, 81), P.INK_BLACK, 1.5);
    teaSurface(c, R, 0, 0, 80, 80);
    if (R.state === 'steaming') wisps(c, R, 0, 20, 10, 60, P.SYSTEM_SILVER, 0.18, 'steam');
    c.restore();
    return;
  }
  if (R.view === 'macro') { bokeh(c, R, R.macroW || 240, R.macroH || 240, P.ROOT_CYAN_DIM); mug(c, R, -14, 72, 1.82); return; }
  mug(c, R, -14, 8, 1.32);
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
