/** Battered brass & wood soldering iron + wire cradle (EP01 S04–S05; EP10 S25–S26). WP1 P0. */
import { PALETTE } from '../palette.mjs';
import { resolveOpts, drawGlow, drawSoftShadow, withDofBlur, mulberry32, hashSeed, hexToRgba, mixHex, shadeHex, applyFogColor, clamp01, lerp } from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'soldering_iron', name: 'Mechanic Soldering Iron', category: 'props', priority: 'P0',
  anchor: [0.5, 0.5], baseSize: [280, 280],
  views: ['front', 'profile', 'macro'], states: ['hot_tip', 'cold_worn', 'in_stand'], poses: ['idle'], expressions: ['neutral'],
  defaultView: 'profile', defaultState: 'hot_tip', defaultPose: 'idle', defaultExpression: 'neutral',
  episodes: ['EP01', 'EP10'],
};

const WOOD = () => mixHex(P.SHOP_RUST, P.COPPER_COLD, 0.45);
function iron(c, R, x, y, ang, s, hot, worn) {
  c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s);
  const rng = mulberry32(hashSeed(R.seed, 'iron'));
  // cord
  stroke(c, (cc) => { cc.moveTo(-130, 0); cc.bezierCurveTo(-170, 10, -180, 60, -150, 90); }, P.INK_BLACK, 7);
  // wooden handle
  const handle = (cc) => { cc.moveTo(-132, -8); cc.quadraticCurveTo(-90, -15, -36, -12); cc.lineTo(-36, 12); cc.quadraticCurveTo(-90, 15, -132, 8); cc.closePath(); };
  cel(c, R, handle, WOOD(), P.SHOP_RUST, { off: 6, g: [-80, 0, 40], hi: mixHex(P.COPPER_BRIGHT, P.HEAT_AMBER, 0.3), hiA: 0.55 });
  for (let k = 0; k < 7; k++) stroke(c, (cc) => { const yy = -8 + rng() * 16; cc.moveTo(-128, yy); cc.quadraticCurveTo(-90, yy + (rng() - 0.5) * 4, -40, yy); }, P.SHOP_RUST, 0.8, 0.8);
  fillA(c, ell(-80, -4, 12, 4), P.INK_BLACK, worn ? 0.45 : 0.25); // grip polish/grime
  // brass ferrule with bands
  cel(c, R, rrect(-38, -13, 30, 26, 4), mixHex(P.COPPER_BRIGHT, P.HEAT_AMBER, 0.45), P.COPPER_COLD, { off: 4, hi: P.HEAT_WHITE_HOT, hiA: 0.7 });
  for (const bx of [-30, -20]) stroke(c, (cc) => { cc.moveTo(bx, -12); cc.lineTo(bx, 12); }, P.COPPER_COLD, 1.6);
  // steel barrel w/ vent holes
  cel(c, R, rrect(-10, -7, 90, 14, 4), P.SHOP_STEEL_LIGHT, P.SHOP_STEEL, { off: 3, hi: P.SYSTEM_SILVER, hiA: 0.8 });
  for (let k = 0; k < 5; k++) fillA(c, ell(8 + k * 12, 0, 3, 2), P.INK_BLACK, 0.8);
  if (hot) fillA(c, rrect(40, -7, 40, 14, 4), P.HEAT_EMBER, 0.35);
  // copper tip
  const tip = poly([[78, -5], [118, -1.5], [122, 0], [118, 1.5], [78, 5]]);
  cel(c, R, tip, hot ? mixHex(P.COPPER_BRIGHT, P.HEAT_ORANGE, 0.7) : worn ? shadeHex(P.COPPER_COLD, 0.75) : P.COPPER_COLD, hot ? P.HEAT_EMBER : P.SHOP_RUST, { off: 2, hi: hot ? P.HEAT_WHITE_HOT : P.COPPER_BRIGHT, lw: 0.8 });
  if (worn) { fillA(c, ell(104, 0, 8, 3), P.INK_BLACK, 0.5); stroke(c, (cc) => { cc.moveTo(84, -4); cc.lineTo(96, 3); }, P.SINK_DEAD, 1); }
  if (hot) {
    drawGlow(c, 120, 0, 40, P.HEAT_ORANGE, 0.85);
    drawGlow(c, 121, 0, 10, P.HEAT_WHITE_HOT, 1);
    fillA(c, circ(121, 1, 2.6), P.HEAT_WHITE_HOT, 1); // solder bead
  }
  c.restore();
}
function stand(c, R, cx, cy) {
  drawSoftShadow(c, cx, cy + 40, 90, 12, 0.5);
  cel(c, R, rrect(cx - 80, cy + 26, 160, 16, 5), P.SHOP_STEEL, P.INK_BLACK, { off: 4, hi: P.SHOP_STEEL_LIGHT });
  fillA(c, ell(cx + 46, cy + 30, 22, 5), mixHex(P.COPPER_COLD, P.HEAT_AMBER, 0.3), 0.9); // brass wool pad
  stroke(c, (cc) => { cc.moveTo(cx - 50, cy + 28); cc.lineTo(cx - 20, cy - 30); cc.moveTo(cx - 10, cy + 28); cc.lineTo(cx - 20, cy - 30); }, P.SYSTEM_SILVER, 3.5);
  for (let k = 0; k < 9; k++) stroke(c, ell(cx - 20 + k * 9, cy - 32 - k * 4.5, 6, 12, 0.5), k % 2 ? P.SHOP_STEEL_LIGHT : P.SYSTEM_SILVER, 2.2);
}
function render(c, R) {
  const hot = R.state === 'hot_tip' || (R.state === 'in_stand' && R.d.hot !== false);
  const worn = R.state === 'cold_worn';
  if (R.view === 'macro') {
    bokeh(c, R, R.macroW || 280, R.macroH || 280, P.NEON_MAGENTA);
    iron(c, R, -195, 55, -0.3, 2.25, hot, worn);
    if (hot) {
      const mx = -195 + Math.cos(-0.3) * 121 * 2.25;
      const my = 55 + Math.sin(-0.3) * 121 * 2.25;
      sparks(c, R, mx, my, 16, 95, 'sp');
      wisps(c, R, mx, my - 6, 10, 120, P.SYSTEM_SILVER, 0.18, 'smk');
    }
    return;
  }
  if (R.state === 'in_stand') {
    c.save();
    c.translate(10, 4);
    c.scale(1.18, 1.18);
    stand(c, R, 0, 34);
    iron(c, R, -52, 2, -0.5, 0.92, hot, false);
    c.restore();
    return;
  }
  const ang = R.view === 'front' ? -0.65 : -0.12;
  const sc = 1.08;
  drawSoftShadow(c, 0, 74, 118, 13, 0.45);
  iron(c, R, 8, 0, ang, sc, hot, worn);
  const tx = 8 + Math.cos(ang) * 121 * sc, ty = Math.sin(ang) * 121 * sc;
  if (hot) { sparks(c, R, tx, ty, 12, 60, 'sp'); wisps(c, R, tx, ty - 4, 8, 90, P.SYSTEM_SILVER, 0.16, 'smk'); }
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
