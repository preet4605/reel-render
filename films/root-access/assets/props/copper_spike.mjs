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
  const gripTop = top + w * 1.4;
  const gripBot = top + w * 8.2;
  const pointStart = bot - w * 8.5;
  const coilTop = pointStart - w * 3.8;

  // Slim pommel ring handle for wrist capacitor wire
  stroke(c, circ(0, top - w * 1.2, w * 1.05), P.INK_BLACK, w * 0.55 + R.lw * 1.2);
  stroke(c, circ(0, top - w * 1.2, w * 1.05), P.COPPER_BRIGHT, w * 0.55);
  stroke(c, (cc) => cc.arc(0, top - w * 1.2, w * 1.05, Math.PI * 1.1, Math.PI * 1.5), P.HEAT_WHITE_HOT, w * 0.2, 0.85);

  // Heavy machined guard collar separating grip from blade
  cel(c, R, rrect(-w * 1.35, top - w * 0.2, w * 2.7, w * 1.5, 2), P.COPPER_COLD, P.SHOP_RUST, { off: 3, hi: P.COPPER_BRIGHT, lw: 0.95 });

  // Long tapered copper weapon shaft + razor-sharp needle point
  const wTop = w * 0.92;
  const wMid = w * 0.52;
  const shaft = poly([
    [-wTop, gripTop],
    [wTop, gripTop],
    [wMid, pointStart],
    [0, bot],
    [-wMid, pointStart],
  ]);
  cel(c, R, shaft, P.COPPER_BRIGHT, P.COPPER_COLD, { off: w * 0.55, g: [0, 0, w * 2.2], hi: P.HEAT_WHITE_HOT, hiK: 0.3, hiA: 0.9, rimW: 2.8 });

  // Central fuller / bevel ridge & bright specular edge along the blade + sharp tip
  stroke(c, (cc) => { cc.moveTo(0, gripBot + w * 0.6); cc.lineTo(0, bot - w * 1.2); }, P.SHOP_RUST, Math.max(1.4, w * 0.16), 0.72);
  stroke(c, (cc) => { cc.moveTo(-wTop * 0.72, gripBot); cc.lineTo(-wMid * 0.72, pointStart); cc.lineTo(-w * 0.08, bot - w * 0.4); }, P.HEAT_WHITE_HOT, Math.max(2.0, w * 0.26), 0.92);
  stroke(c, (cc) => { cc.moveTo(-wMid * 0.5, pointStart); cc.lineTo(0, bot); }, P.PURE_WHITE, Math.max(1.5, w * 0.18), 0.95);

  // Wrapped insulated grip (dark leather/rubber wrap with criss-cross bindings)
  cel(c, R, rrect(-w * 1.05, gripTop, w * 2.1, gripBot - gripTop, 3), P.CHARCOAL_DARK || P.RAIN_BG, P.INK_BLACK, { off: 3, lw: 0.9 });
  for (let k = 0; k < 5; k++) {
    const gy = gripTop + w * 0.7 + k * ((gripBot - gripTop - w * 1.1) / 4);
    stroke(c, (cc) => { cc.moveTo(-w * 1.0, gy); cc.lineTo(w * 1.0, gy + w * 0.65); }, P.COPPER_COLD, Math.max(1.5, w * 0.2), 0.75);
    stroke(c, (cc) => { cc.moveTo(-w * 1.0, gy + w * 0.65); cc.lineTo(w * 1.0, gy); }, P.INK_BLACK, Math.max(1.8, w * 0.22), 0.85);
  }

  // Glowing induction coil near the tip (4 tight copper/energy turns)
  const isArc = R.state === 'root_cyan_arc';
  const coilCol = isArc ? P.ROOT_CYAN : P.HEAT_ORANGE;
  const coilHot = isArc ? P.ROOT_CYAN_PALE : P.HEAT_WHITE_HOT;
  drawGlow(c, 0, coilTop + w * 1.6, w * (isArc ? 4.2 : 2.6), coilCol, isArc ? 0.68 : 0.34);
  for (let k = 0; k < 4; k++) {
    const cy = coilTop + k * w * 0.85;
    const cw = lerp(w * 0.88, w * 0.72, k / 3);
    stroke(c, ell(0, cy, cw, w * 0.28, 0.12), P.INK_BLACK, w * 0.38 + 1.4);
    stroke(c, ell(0, cy, cw, w * 0.28, 0.12), coilCol, w * 0.34, 0.95);
    stroke(c, (cc) => cc.ellipse(0, cy, cw, w * 0.28, 0.12, Math.PI * 1.05, Math.PI * 1.55), coilHot, Math.max(1.2, w * 0.14), 0.9);
  }

  // Subtle machining scratches along bare copper shaft
  for (let k = 0; k < 4; k++) {
    const y = gripBot + w + rng() * (coilTop - gripBot - w * 2);
    stroke(c, (cc) => { cc.moveTo(-w * 0.4, y); cc.lineTo(w * 0.25, y + 7); }, P.HEAT_WHITE_HOT, 0.8, 0.48);
  }

  // Thin trailing braided wire from pommel ring (kept slim so it never reads as a rope)
  stroke(c, (cc) => { cc.moveTo(w * 0.9, top - w * 1.0); cc.bezierCurveTo(w * 2.8, top + w * 2, w * 2.4, top + w * 9, w * 3.4, top + w * 15); }, P.COPPER_COLD, Math.max(1.8, w * 0.32), 0.85);
  const tip = [0, bot];
  if (R.state === 'dry_glint') {
    const g = (Math.sin(R.t * 2) + 1) / 2;
    const gy = lerp(gripBot + w * 2, pointStart, g);
    drawGlow(c, -w * 0.35, gy, w * 3.6, P.HEAT_WHITE_HOT, 0.7);
    stroke(c, (cc) => { cc.moveTo(-w * 2.8, gy); cc.lineTo(w * 2.2, gy); cc.moveTo(-w * 0.35, gy - w * 2.4); cc.lineTo(-w * 0.35, gy + w * 2.4); }, P.PURE_WHITE, 1.4, 0.95);
  }
  if (R.state === 'wet_rain') {
    for (let k = 0; k < 14; k++) { const y = top + rng() * L * 0.9, x = (rng() - 0.5) * w * 1.2, r = 1.2 + rng() * 2; fillA(c, circ(x, y + ((R.t * 30 * (0.5 + rng())) % 20), r), P.RAIN_FROZEN, 0.6); fillA(c, circ(x - r * 0.3, y - r * 0.3, r * 0.35), P.PURE_WHITE, 0.9); }
    stroke(c, (cc) => { cc.moveTo(w * 0.3, gripBot); cc.lineTo(w * 0.15, bot - w * 2); }, P.RAIN_STREAK, 1.6, 0.6);
    fillA(c, circ(0, bot + 4 + (R.t * 40) % 16, 2.4), P.RAIN_FROZEN, 0.8);
  }
  if (R.state === 'root_cyan_arc') {
    drawGlow(c, tip[0], tip[1], w * 8.5, P.ROOT_CYAN, 0.9);
    drawGlow(c, tip[0], tip[1], w * 2.8, P.PURE_WHITE, 0.95);
    const ar = mulberry32(hashSeed(R.seed, 'arc', Math.floor(R.t * 15)));
    for (let k = 0; k < 7; k++) {
      let x = tip[0], y = tip[1]; const a = Math.PI * (0.1 + ar() * 0.8) * (ar() < 0.5 ? 1 : -1) + Math.PI / 2;
      const pts = [[x, y]];
      for (let j = 0; j < 6; j++) { x += Math.cos(a) * w * 1.4 + (ar() - 0.5) * w * 2; y += Math.sin(a) * w * 1.4 * -0.6 + (ar() - 0.5) * w * 2 - w * 0.8; pts.push([x, y]); }
      stroke(c, (cc) => { cc.moveTo(pts[0][0], pts[0][1]); for (const p of pts) cc.lineTo(p[0], p[1]); }, P.ROOT_CYAN, 2.4, 0.9);
      stroke(c, (cc) => { cc.moveTo(pts[0][0], pts[0][1]); for (const p of pts) cc.lineTo(p[0], p[1]); }, P.PURE_WHITE, 0.9, 0.9);
    }
    // cyan veins crawling up the shaft from the coil
    stroke(c, (cc) => { cc.moveTo(0, bot - w * 2); cc.lineTo(-w * 0.25, pointStart); cc.lineTo(w * 0.25, coilTop - w * 4); }, P.ROOT_CYAN, 1.8, 0.92);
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
