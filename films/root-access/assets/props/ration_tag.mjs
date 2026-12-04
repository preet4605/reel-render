/**
 * P0 Prop Asset: Dock Ration Tag (EP01, EP06, EP09, EP10).
 * Stamped dull metal dock ration tag pinned to Ser's olive jacket collar.
 * Conforms strictly to CONTRACT.md, LOOK.md, and palette.mjs.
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
  mixHex,
  shadeHex,
  applyFogColor,
  clamp01,
} from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'ration_tag',
  name: 'Dock Ration Tag',
  category: 'props',
  priority: 'P0',
  anchor: [0.5, 0.5],
  baseSize: [200, 210],
  views: ['front', '3/4', 'macro'],
  states: ['dry_warm', 'wet_glint', 'swinging'],
  poses: ['idle'],
  expressions: ['neutral'],
  defaultView: '3/4',
  defaultState: 'dry_warm',
  defaultPose: 'idle',
  defaultExpression: 'neutral',
  episodes: ['EP01', 'EP06', 'EP09', 'EP10'],
};

function fillMinusShift(c, addPath, dx, dy, fillStyle) {
  c.save();
  c.beginPath();
  addPath(c);
  c.clip();
  c.beginPath();
  c.rect(-1e4, -1e4, 2e4, 2e4);
  c.translate(dx, dy);
  addPath(c);
  c.fillStyle = fillStyle;
  c.fill('evenodd');
  c.restore();
}

function celLayer(c, o, addPath, baseHex, shadowHex, opts = {}) {
  const L = o.light;
  const len = Math.hypot(L.keyDir[0], L.keyDir[1]) || 1;
  const kx = (L.keyDir[0] / len) * o.facing;
  const ky = L.keyDir[1] / len;
  const off = opts.off ?? 6;
  const lw = opts.lw ?? 3;

  c.save();
  c.beginPath();
  addPath(c);
  c.fillStyle = applyFogColor(baseHex, L);
  c.fill();

  if (opts.gradBounds) {
    const [gx, gy, gr] = opts.gradBounds;
    const g = c.createLinearGradient(gx + kx * gr, gy + ky * gr, gx - kx * gr, gy - ky * gr);
    g.addColorStop(0, hexToRgba(L.key, 0.18 * L.keyIntensity));
    g.addColorStop(0.55, hexToRgba(L.key, 0));
    g.addColorStop(1, hexToRgba(P.INK_BLACK, 0.24));
    c.beginPath();
    addPath(c);
    c.fillStyle = g;
    c.fill();
  }

  fillMinusShift(c, addPath, kx * off, ky * off, applyFogColor(shadowHex, L));

  if (opts.hiHex) {
    fillMinusShift(
      c,
      addPath,
      -kx * off * 0.45,
      -ky * off * 0.45,
      hexToRgba(applyFogColor(opts.hiHex, L), opts.hiAlpha ?? 0.6)
    );
  }

  let rimSide = L.rimSide;
  if (o.facing === -1) {
    rimSide = rimSide === 'left' ? 'right' : rimSide === 'right' ? 'left' : rimSide;
  }
  if (rimSide !== 'none' && L.rimIntensity > 0.01 && opts.rim !== false) {
    const rCol = hexToRgba(L.rim, clamp01(L.rimIntensity * (opts.rimK ?? 0.9)));
    const rw = opts.rimW ?? 2.6;
    if (rimSide === 'left' || rimSide === 'both') fillMinusShift(c, addPath, rw, 0, rCol);
    if (rimSide === 'right' || rimSide === 'both') fillMinusShift(c, addPath, -rw, 0, rCol);
    if (rimSide === 'top') fillMinusShift(c, addPath, 0, rw, rCol);
  }

  if (lw > 0) {
    c.beginPath();
    addPath(c);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.strokeStyle = P.INK_BLACK;
    c.lineWidth = lw;
    c.stroke();
  }
  c.restore();
}

function drawCollarCorner(c, o, isWet, isMacro) {
  const fabricBase = isWet ? shadeHex(P.SER_JACKET, 0.72) : P.SER_JACKET;
  const fabricSh = isWet ? shadeHex(P.SER_JACKET_SHADOW, 0.65) : P.SER_JACKET_SHADOW;
  const fabricHi = isWet ? P.RAIN_STREAK : mixHex(P.SER_JACKET, P.SYSTEM_SILVER, 0.25);

  const collarPath = isMacro
    ? (cc) => {
        cc.moveTo(-140, -140);
        cc.lineTo(135, -140);
        cc.lineTo(135, 130);
        cc.quadraticCurveTo(-20, 120, -140, 60);
        cc.closePath();
      }
    : (cc) => {
        cc.moveTo(-88, -94);
        cc.lineTo(42, -94);
        cc.lineTo(74, -22);
        cc.quadraticCurveTo(32, 34, -76, 62);
        cc.quadraticCurveTo(-94, -10, -88, -94);
        cc.closePath();
      };

  celLayer(c, o, collarPath, fabricBase, fabricSh, {
    off: 9,
    lw: isMacro ? 4.2 : 3.0,
    hiHex: fabricHi,
    hiAlpha: isWet ? 0.35 : 0.18,
    gradBounds: [0, -20, 95],
  });

  // Heavy dock stitching seam along lapel edge
  c.save();
  c.beginPath();
  collarPath(c);
  c.clip();
  c.strokeStyle = hexToRgba(mixHex(P.SER_JACKET, P.HEAT_WHITE_HOT, 0.28), 0.7);
  c.lineWidth = isMacro ? 2.6 : 1.8;
  c.setLineDash([isMacro ? 8 : 5, isMacro ? 6 : 4]);
  c.beginPath();
  if (isMacro) {
    c.moveTo(-125, 42);
    c.quadraticCurveTo(-15, 96, 120, 108);
  } else {
    c.moveTo(28, -88);
    c.lineTo(58, -22);
    c.quadraticCurveTo(22, 24, -68, 48);
  }
  c.stroke();
  c.setLineDash([]);

  // Seeded weave & grime patches
  const rng = mulberry32(hashSeed(o.seed, 'collar_weave'));
  for (let i = 0; i < 18; i++) {
    const px = -80 + rng() * 160;
    const py = -85 + rng() * 145;
    c.fillStyle = hexToRgba(P.SER_JACKET_SHADOW, 0.22 + rng() * 0.2);
    c.fillRect(px, py, 8 + rng() * 14, 2);
  }
  c.restore();
}

function drawTagGeometry(c, o) {
  const { view, state, t, seed } = o;
  const isWet = state === 'wet_glint';
  const isSwing = state === 'swinging';
  const isMacro = view === 'macro';
  const is34 = view === '3/4';

  drawCollarCorner(c, o, isWet, isMacro);

  if (!isMacro) {
    drawSoftShadow(c, 4, 56, 46, 12, 0.42, P.INK_BLACK);
  }

  // Brass/steel safety pin bar at top collar
  const pinY = isMacro ? -72 : -52;
  const pinPath = (cc) => {
    cc.roundRect(-24, pinY - 6, 48, 12, 5);
  };
  celLayer(c, o, pinPath, P.SCAR_METAL, P.SHOP_STEEL, {
    off: 3,
    lw: isMacro ? 3.2 : 2.2,
    hiHex: P.SYSTEM_WHITE,
    hiAlpha: 0.45,
  });

  // Ring grommet linking pin to tag
  const ringY = pinY + 12;
  c.save();
  c.strokeStyle = P.INK_BLACK;
  c.lineWidth = isMacro ? 7 : 5;
  c.beginPath();
  c.arc(0, ringY, isMacro ? 10 : 7, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = isWet ? P.SYSTEM_SILVER : P.SCAR_METAL;
  c.lineWidth = isMacro ? 3.5 : 2.4;
  c.beginPath();
  c.arc(0, ringY, isMacro ? 10 : 7, 0, Math.PI * 2);
  c.stroke();
  c.restore();

  // Swinging motion angle around pin grommet
  const swingAngle = isSwing
    ? Math.sin(t * 5.4 + (seed % 7)) * 0.28 + 0.1
    : is34
    ? -0.06
    : 0;

  c.save();
  c.translate(0, ringY);
  if (isSwing) {
    // Subtle motion ghost arc
    c.save();
    c.strokeStyle = hexToRgba(isWet ? P.ROOT_CYAN_PALE : P.HEAT_AMBER, 0.25);
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(0, 0, 108, Math.PI * 0.36, Math.PI * 0.64);
    c.stroke();
    c.restore();
  }
  c.rotate(swingAngle);

  // Perspective horizontal squeeze for 3/4 view
  const sx = is34 ? 0.86 : 1.0;
  const tagScale = isMacro ? 1.38 : 1.0;
  c.scale(sx * tagScale, tagScale);

  // Tag plate dimensions in local space below grommet (0,0)
  const tw = 68;
  const th = 108;
  const x0 = -tw * 0.5;
  const y0 = 6;
  const notch = 11;

  const tagPlate = (cc) => {
    cc.moveTo(x0 + notch, y0);
    cc.lineTo(x0 + tw - notch, y0);
    cc.lineTo(x0 + tw, y0 + notch);
    cc.lineTo(x0 + tw, y0 + th - 12);
    cc.quadraticCurveTo(x0 + tw, y0 + th, x0 + tw - 12, y0 + th);
    cc.lineTo(x0 + 12, y0 + th);
    cc.quadraticCurveTo(x0, y0 + th, x0, y0 + th - 12);
    cc.lineTo(x0, y0 + notch);
    cc.closePath();
  };

  const metalBase = isWet ? mixHex(P.RATION_TAG, P.RAIN_LIGHT, 0.28) : P.RATION_TAG;
  const metalSh = isWet ? P.RAIN_MID : P.SHOP_STEEL;
  const metalHi = isWet ? P.SYSTEM_WHITE : mixHex(P.RATION_TAG, P.HEAT_WHITE_HOT, 0.45);

  celLayer(c, o, tagPlate, metalBase, metalSh, {
    off: 8,
    lw: isMacro ? 3.2 : 2.8,
    hiHex: metalHi,
    hiAlpha: isWet ? 0.72 : 0.48,
    gradBounds: [0, y0 + th * 0.5, 65],
    rimW: 2.8,
  });

  // Clipped stamped dock details, bevel border, notches, scratches
  c.save();
  c.beginPath();
  tagPlate(c);
  c.clip();

  // Embossed inner groove frame
  c.strokeStyle = hexToRgba(P.INK_BLACK, 0.48);
  c.lineWidth = 1.6;
  c.beginPath();
  c.roundRect(x0 + 6, y0 + 18, tw - 12, th - 25, 5);
  c.stroke();

  // Top rivet hole
  c.fillStyle = P.INK_BLACK;
  c.beginPath();
  c.arc(0, y0 + 10, 4.5, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = P.SYSTEM_SILVER;
  c.lineWidth = 1.3;
  c.stroke();

  // Diagonal wet/warm specular sheen stripe across metal
  const sheenOffset = isSwing ? Math.sin(t * 5.4) * 18 : 0;
  const sheenGrad = c.createLinearGradient(-40 + sheenOffset, y0, 40 + sheenOffset, y0 + th);
  const sheenCol = isWet ? P.RAIN_FROZEN : P.HEAT_AMBER;
  sheenGrad.addColorStop(0, hexToRgba(sheenCol, 0));
  sheenGrad.addColorStop(0.45, hexToRgba(sheenCol, isWet ? 0.45 : 0.26));
  sheenGrad.addColorStop(0.55, hexToRgba(P.PURE_WHITE, isWet ? 0.52 : 0.22));
  sheenGrad.addColorStop(1, hexToRgba(sheenCol, 0));
  c.fillStyle = sheenGrad;
  c.fillRect(x0, y0, tw, th);

  // Stamped dock unit bars + punch notches (non-banned industrial markings)
  c.fillStyle = hexToRgba(P.INK_BLACK, 0.72);
  c.fillRect(x0 + 13, y0 + 28, tw - 26, 5);
  c.fillRect(x0 + 13, y0 + 38, tw - 32, 4);
  // Stamped ration punch slots (3 dock shift ticks)
  for (let i = 0; i < 3; i++) {
    const sy = y0 + 52 + i * 14;
    c.fillStyle = P.INK_BLACK;
    c.fillRect(x0 + 13, sy, 14, 5);
    c.fillStyle = hexToRgba(P.HEAT_WHITE_HOT, 0.35);
    c.fillRect(x0 + 13, sy + 5, 14, 1.2);
    c.fillStyle = hexToRgba(P.SHOP_STEEL, 0.8);
    c.fillRect(x0 + 33, sy + 1, 20, 3);
  }
  // Bottom circular dock stamp seal
  c.strokeStyle = hexToRgba(P.INK_BLACK, 0.6);
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(tw * 0.2, y0 + th - 16, 7.5, 0, Math.PI * 2);
  c.stroke();

  // Seeded brushed metal wear scratches
  const rng = mulberry32(hashSeed(seed, 'tag_scratches'));
  c.strokeStyle = hexToRgba(P.SYSTEM_WHITE, 0.35);
  c.lineWidth = 0.9;
  for (let i = 0; i < 12; i++) {
    const sx0 = x0 + 6 + rng() * (tw - 12);
    const sy0 = y0 + 16 + rng() * (th - 24);
    const ang = (rng() - 0.5) * 0.9;
    const slen = 6 + rng() * 14;
    c.beginPath();
    c.moveTo(sx0, sy0);
    c.lineTo(sx0 + Math.cos(ang) * slen, sy0 + Math.sin(ang) * slen);
    c.stroke();
  }

  // Wet beads on tag surface
  if (isWet) {
    drawRainOnSurface(
      c,
      { x: x0 + 4, y: y0 + 8, w: tw - 8, h: th - 12 },
      { t, seed, count: 14, wetness: 0.95, color: P.RAIN_FROZEN, streakLen: 18 }
    );
  }

  c.restore();

  // Warm tungsten or wet cyan glint flare at chamfered corner
  if (state === 'dry_warm') {
    drawGlow(c, x0 + 8, y0 + 16, 18, P.HEAT_AMBER, 0.36);
  } else if (isWet) {
    drawGlow(c, x0 + tw - 8, y0 + 26, 22, P.RAIN_FROZEN, 0.5);
  }

  c.restore();
}

export function draw(ctx, opts = {}) {
  const o = resolveOpts(opts, META);
  if (o.scale <= 0) return;

  const prevFill = ctx.fillStyle;
  const prevStroke = ctx.strokeStyle;
  ctx.save();
  try {
    withDofBlur(ctx, o.width, o.height, o.dof, (bctx) => {
      bctx.save();
      bctx.translate(o.x, o.y);
      bctx.scale(o.scale * o.facing, o.scale);
      if (o.view === 'macro') {
        const [bw, bh] = META.baseSize;
        bctx.beginPath();
        bctx.rect(-bw * 0.85, -bh * 1.15, bw * 1.7, bh * 2.3);
        bctx.clip();
      }
      drawTagGeometry(bctx, o);
      bctx.restore();
    });
  } finally {
    ctx.restore();
    ctx.fillStyle = prevFill;
    ctx.strokeStyle = prevStroke;
  }
}

export function getAnchors(opts = {}) {
  const o = resolveOpts(opts, META);
  const s = o.scale;
  const tf = (lx, ly) => [o.x + lx * s * o.facing, o.y + ly * s];
  const pinY = o.view === 'macro' ? -72 : -52;
  return {
    pin: tf(0, pinY),
    grommet: tf(0, pinY + 12),
    center: tf(0, pinY + 72),
    tip: tf(0, pinY + 120),
  };
}
