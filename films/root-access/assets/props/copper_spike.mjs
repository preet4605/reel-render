/** Machined copper grounding spike with braided wire (EP02–EP08). WP1 P1. */
import { PALETTE } from '../palette.mjs';
import { resolveOpts, drawGlow, drawSoftShadow, withDofBlur, mulberry32, hashSeed, hexToRgba, mixHex, shadeHex, applyFogColor, clamp01, lerp } from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'copper_spike', name: 'Copper Grounding Spike', category: 'props', priority: 'P1',
  anchor: [0.5, 0.5], baseSize: [200, 320],
  views: ['front', '3/4', 'macro'], states: ['dry_glint', 'wet_rain', 'root_cyan_arc'], poses: ['idle'], expressions: ['neutral'],
  defaultView: '3/4', defaultState: 'dry_glint', defaultPose: 'idle', defaultExpression: 'neutral',
  episodes: ['EP02', 'EP03', 'EP06', 'EP07', 'EP08'],
};

function spike(c, R, ang, L, w) {
  const rng = mulberry32(hashSeed(R.seed, 'spike'));
  c.save(); c.rotate(ang);
  const top = -L / 2, bot = L / 2;
  // ring handle
  stroke(c, circ(0, top - w * 1.8, w * 1.6), P.INK_BLACK, w * 0.9 + R.lw * 1.4);
  stroke(c, circ(0, top - w * 1.8, w * 1.6), P.COPPER_BRIGHT, w * 0.9);
  stroke(c, (cc) => cc.arc(0, top - w * 1.8, w * 1.6, Math.PI * 1.1, Math.PI * 1.5), P.HEAT_WHITE_HOT, w * 0.25, 0.8);
  // collar
  cel(c, R, rrect(-w * 1.3, top - w * 0.4, w * 2.6, w * 1.4, 2), P.COPPER_COLD, P.SHOP_RUST, { off: 3, hi: P.COPPER_BRIGHT, lw: 0.9 });
  // shaft + point
  const shaft = poly([[-w, top + w], [w, top + w], [w, bot - w * 4], [0, bot], [-w, bot - w * 4]]);
  cel(c, R, shaft, P.COPPER_BRIGHT, P.COPPER_COLD, { off: w * 0.8, g: [0, 0, w * 2], hi: P.HEAT_WHITE_HOT, hiK: 0.25, hiA: 0.85, rimW: 2.6 });
  // machining rings & scratches
  for (let k = 0; k < 10; k++) { const y = top + w * 3 + k * (L - w * 8) / 10; stroke(c, (cc) => { cc.moveTo(-w, y); cc.lineTo(w, y + 1); }, P.COPPER_COLD, 0.8, 0.6); }
  for (let k = 0; k < 6; k++) { const y = top + rng() * L * 0.8; stroke(c, (cc) => { cc.moveTo(-w * 0.6, y); cc.lineTo(w * 0.2, y + 6); }, P.HEAT_WHITE_HOT, 0.7, 0.5); }
  // braided wire coil
  for (let k = 0; k < 12; k++) {
    const y = top + w * 2 + k * w * 1.15;
    stroke(c, ell(0, y, w * 1.5, w * 0.55, 0.12), P.INK_BLACK, w * 0.7 + 1.5);
    stroke(c, ell(0, y, w * 1.5, w * 0.55, 0.12), k % 2 ? P.COPPER_BRIGHT : P.COPPER_COLD, w * 0.7);
    stroke(c, (cc) => cc.ellipse(0, y, w * 1.5, w * 0.55, 0.12, Math.PI * 1.1, Math.PI * 1.4), P.HEAT_WHITE_HOT, 1, 0.7);
  }
  // trailing braid
  stroke(c, (cc) => { cc.moveTo(w * 1.4, top + w * 15); cc.bezierCurveTo(w * 5, top + w * 18, w * 4, top + w * 26, w * 6, top + w * 32); }, P.COPPER_COLD, w * 0.8);
  const tip = [0, bot];
  if (R.state === 'dry_glint') {
    const g = (Math.sin(R.t * 2) + 1) / 2;
    const gy = lerp(top + w * 4, bot - w * 6, g);
    drawGlow(c, -w * 0.4, gy, w * 4, P.HEAT_WHITE_HOT, 0.6);
    stroke(c, (cc) => { cc.moveTo(-w * 3, gy); cc.lineTo(w * 2, gy); cc.moveTo(-w * 0.4, gy - w * 2.5); cc.lineTo(-w * 0.4, gy + w * 2.5); }, P.PURE_WHITE, 1.2, 0.9);
  }
  if (R.state === 'wet_rain') {
    for (let k = 0; k < 14; k++) { const y = top + rng() * L * 0.9, x = (rng() - 0.5) * w * 1.6, r = 1.2 + rng() * 2; fillA(c, circ(x, y + ((R.t * 30 * (0.5 + rng())) % 20), r), P.RAIN_FROZEN, 0.6); fillA(c, circ(x - r * 0.3, y - r * 0.3, r * 0.35), P.PURE_WHITE, 0.9); }
    stroke(c, (cc) => { cc.moveTo(w * 0.5, top + w * 4); cc.lineTo(w * 0.5, bot - w * 5); }, P.RAIN_STREAK, 1.6, 0.6);
    fillA(c, circ(0, bot + 4 + (R.t * 40) % 16, 2.4), P.RAIN_FROZEN, 0.8);
  }
  if (R.state === 'root_cyan_arc') {
    drawGlow(c, tip[0], tip[1], w * 9, P.ROOT_CYAN, 0.85);
    drawGlow(c, tip[0], tip[1], w * 2.5, P.PURE_WHITE, 0.9);
    const ar = mulberry32(hashSeed(R.seed, 'arc', Math.floor(R.t * 15)));
    for (let k = 0; k < 7; k++) {
      let x = tip[0], y = tip[1]; const a = Math.PI * (0.1 + ar() * 0.8) * (ar() < 0.5 ? 1 : -1) + Math.PI / 2;
      const pts = [[x, y]];
      for (let j = 0; j < 6; j++) { x += Math.cos(a) * w * 1.4 + (ar() - 0.5) * w * 2; y += Math.sin(a) * w * 1.4 * -0.6 + (ar() - 0.5) * w * 2 - w * 0.8; pts.push([x, y]); }
      stroke(c, (cc) => { cc.moveTo(pts[0][0], pts[0][1]); for (const p of pts) cc.lineTo(p[0], p[1]); }, P.ROOT_CYAN, 2.4, 0.9);
      stroke(c, (cc) => { cc.moveTo(pts[0][0], pts[0][1]); for (const p of pts) cc.lineTo(p[0], p[1]); }, P.PURE_WHITE, 0.9, 0.9);
    }
    // cyan veins crawling up the shaft
    stroke(c, (cc) => { cc.moveTo(0, bot - w * 2); cc.lineTo(-w * 0.3, bot - w * 8); cc.lineTo(w * 0.3, bot - w * 14); }, P.ROOT_CYAN, 1.6, 0.9);
  }
  c.restore();
}
function render(c, R) {
  if (R.view === 'macro') {
    bokeh(c, R, R.macroW || 200, R.macroH || 320, R.state === 'root_cyan_arc' ? P.ROOT_CYAN_DIM : P.NEON_MAGENTA);
    c.save(); c.translate(-8, -32); spike(c, R, 0.34, 420, 17); c.restore();
    return;
  }
  drawSoftShadow(c, 0, 152, 68, 9, 0.4);
  spike(c, R, R.view === 'front' ? 0 : 0.28, 266, 11.5);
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
