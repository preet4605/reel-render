/** Precision tweezers + brushed steel drop tray (EP01 S01, S06). WP1 P0. */
import { PALETTE } from '../palette.mjs';
import { resolveOpts, drawGlow, drawSoftShadow, withDofBlur, mulberry32, hashSeed, hexToRgba, mixHex, shadeHex, applyFogColor, clamp01, lerp } from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'tweezers_tray', name: 'Precision Tweezers & Drop Tray', category: 'props', priority: 'P0',
  anchor: [0.5, 0.5], baseSize: [260, 260],
  views: ['3/4', 'macro'], states: ['gripping', 'tray_idle'], poses: ['idle'], expressions: ['neutral'],
  defaultView: '3/4', defaultState: 'gripping', defaultPose: 'idle', defaultExpression: 'neutral',
  episodes: ['EP01'],
};

const STEEL = () => P.HAIR_PLATINUM_SHADOW;
function chip(c, R, x, y, s) {
  cel(c, R, rrect(x - 9 * s, y - 6 * s, 18 * s, 12 * s, 1.5 * s), P.SINK_DEAD, P.INK_BLACK, { off: 2 * s, hi: P.SHOP_STEEL_LIGHT, hiA: 0.6, lw: 0.6 });
  for (let k = 0; k < 4; k++) { stroke(c, (cc) => { cc.moveTo(x - 7 * s + k * 4.6 * s, y + 6 * s); cc.lineTo(x - 7 * s + k * 4.6 * s + (k === 2 ? 3 : 0) * s, y + 11 * s); }, P.COPPER_BRIGHT, 1.3 * s); }
  fillA(c, ell(x + 2 * s, y - 1 * s, 4 * s, 2.5 * s), P.HEAT_EMBER, 0.35);
}
function tweezers(c, R, x, y, ang, s, grip) {
  c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s);
  const gap = grip ? 2.5 : 7;
  for (const sd of [-1, 1]) {
    const blade = poly([[-110, sd * 10], [-110, sd * 4], [60, sd * gap * 0.6], [104, sd * (gap * 0.3)], [106, sd * (gap * 0.3 + 2.5)], [60, sd * (gap * 0.6 + 6)]]);
    cel(c, R, blade, STEEL(), P.SHOP_STEEL, { off: 4, hi: P.PURE_WHITE, hiK: 0.4, hiA: 0.8, lw: 0.9 });
    // knurled grip
    for (let k = 0; k < 9; k++) stroke(c, (cc) => { cc.moveTo(-60 + k * 6, sd * 5); cc.lineTo(-57 + k * 6, sd * 9.5); }, P.SHOP_STEEL, 1, 0.9);
  }
  fillA(c, rrect(-118, -11, 12, 22, 4), P.SHOP_STEEL, 1);
  stroke(c, rrect(-118, -11, 12, 22, 4), P.INK_BLACK, 1.4);
  stroke(c, (cc) => { cc.moveTo(-90, -6); cc.lineTo(80, -2); }, P.PURE_WHITE, 1.4, 0.7);
  if (grip) chip(c, R, 112, 0, 1.1);
  c.restore();
}
function tray(c, R, cx, cy, w, h, sk) {
  const pts = [[cx - w / 2 + sk, cy - h / 2], [cx + w / 2 + sk, cy - h / 2], [cx + w / 2 - sk, cy + h / 2], [cx - w / 2 - sk, cy + h / 2]];
  drawSoftShadow(c, cx, cy + h / 2 + 4, w * 0.6, 12, 0.55);
  cel(c, R, poly(pts.map(([x, y]) => [x, y + 8])), P.SHOP_STEEL, P.INK_BLACK, { off: 6 });
  cel(c, R, poly(pts), P.SHOP_STEEL_LIGHT, P.SHOP_STEEL, { off: 10, g: [cx, cy, w / 2], hi: P.SYSTEM_SILVER, hiA: 0.6 });
  const inner = pts.map(([x, y]) => [cx + (x - cx) * 0.86, cy + (y - cy) * 0.78]);
  cel(c, R, poly(inner), P.SHOP_STEEL, P.RAIN_MID, { off: 8, rim: false, lw: 0.8 });
  const rng = mulberry32(hashSeed(R.seed, 'brush'));
  c.save(); c.beginPath(); poly(inner)(c); c.clip();
  for (let k = 0; k < 40; k++) { const y = cy - h / 2 + rng() * h; stroke(c, (cc) => { cc.moveTo(cx - w, y); cc.lineTo(cx + w, y + 2); }, P.SYSTEM_SILVER, 0.6, 0.18); }
  for (let k = 0; k < 5; k++) fillA(c, circ(cx + (rng() - 0.5) * w * 0.7, cy + (rng() - 0.5) * h * 0.6, 1.5 + rng() * 2.5), P.SYSTEM_SILVER, 0.8); // solder balls
  fillA(c, ell(cx + w * 0.2, cy + h * 0.1, 10, 4), P.INK_BLACK, 0.4); // flux stain
  c.restore();
}
function render(c, R) {
  const grip = R.state === 'gripping';
  if (R.view === 'macro') {
    bokeh(c, R, R.macroW || 260, R.macroH || 260, P.ROOT_CYAN_DIM);
    tweezers(c, R, -135, 36, -0.32, 2.05, grip);
    if (grip) drawGlow(c, 85, -34, 48, P.HEAT_ORANGE, 0.28);
    return;
  }
  tray(c, R, 0, 26, 200, 106, 20);
  if (grip) { tweezers(c, R, -16, -42, -0.34, 0.98, true); }
  else { tweezers(c, R, 0, 26, 0.08, 0.80, false); chip(c, R, 56, 50, 1.15); }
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
