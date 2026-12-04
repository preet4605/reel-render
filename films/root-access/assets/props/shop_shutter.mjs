/**
 * SHOP_SHUTTER — Corrugated Iron Roll-Up Shop Door + Pull-Chain + Crossbar
 * for ROOT ACCESS – Arc 1 (WP4, P0).
 *
 * States: closed_slit, slit_25pct, dent_1, dent_2, dented_sheared, caved_in, open_top.
 * Views: front, 3/4, macro (pull-chain links & latch clasp).
 * Conforms strictly to CONTRACT.md, LOOK.md, and palette.mjs.
 */

import { PALETTE } from '../palette.mjs';
import {
  resolveOpts,
  celShadeFill,
  drawOutline,
  drawRimLight,
  drawGlow,
  drawSoftShadow,
  withDofBlur,
  drawRainOnSurface,
  mulberry32,
  hashSeed,
  hexToRgba,
  clamp01,
} from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'shop_shutter',
  name: 'Corrugated Shop Shutter & Pull-Chain',
  category: 'props',
  priority: 'P0',
  anchor: [0.5, 0.5],
  baseSize: [340, 380],
  views: ['front', '3/4', 'macro'],
  states: [
    'closed_slit',
    'slit_25pct',
    'dent_1',
    'dent_2',
    'dented_sheared',
    'caved_in',
    'open_top',
  ],
  poses: ['idle'],
  expressions: ['neutral'],
  defaultView: 'front',
  defaultState: 'closed_slit',
  defaultPose: 'idle',
  defaultExpression: 'neutral',
  episodes: ['EP01', 'EP02', 'EP03', 'EP04', 'EP05'],
};

const ALL_VIEWS = [...META.views];
const ALL_STATES = [...META.states];

function drawPullChain(ctx, x, topY, botY, sway, scale = 1) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const links = Math.max(4, Math.floor((botY - topY) / (11 * scale)));
  for (let i = 0; i < links; i++) {
    const u = i / Math.max(1, links - 1);
    const lx = x + Math.sin(u * Math.PI) * sway + (i % 2 === 0 ? -0.5 : 0.5) * scale;
    const ly = topY + u * (botY - topY);
    const rw = (i % 2 === 0 ? 3.5 : 2.2) * scale;
    const rh = 6.2 * scale;
    ctx.strokeStyle = P.INK_BLACK;
    ctx.lineWidth = 3.8 * scale;
    ctx.beginPath();
    ctx.ellipse(lx, ly, rw, rh, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = i % 3 === 0 ? P.COPPER_COLD : P.SHOP_STEEL_LIGHT;
    ctx.lineWidth = 1.8 * scale;
    ctx.beginPath();
    ctx.ellipse(lx, ly, rw, rh, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMacroChain(ctx, o) {
  const { state, light, t, seed } = o;
  const isBroken = state === 'dented_sheared' || state === 'caved_in';
  const sway = Math.sin(t * 2.1) * 5;

  // Corrugated steel shutter corner + welded chain bracket on left
  const platePath = (c) => {
    c.beginPath();
    c.rect(-135, -145, 118, 290);
  };
  celShadeFill(ctx, platePath, P.SHOP_STEEL, P.RAIN_MID, {
    bounds: { x: -135, y: -145, w: 118, h: 290 },
    keyDir: light.keyDir,
    light,
    highlightHex: P.SHOP_STEEL_LIGHT,
  });

  ctx.save();
  platePath(ctx);
  ctx.clip();
  for (let y = -135; y < 145; y += 26) {
    ctx.fillStyle = hexToRgba(P.INK_BLACK, 0.42);
    ctx.fillRect(-135, y, 118, 9);
    ctx.fillStyle = hexToRgba(P.SLIT_WHITE, 0.14);
    ctx.fillRect(-135, y + 9, 118, 3);
  }
  ctx.fillStyle = hexToRgba(P.SHOP_RUST, 0.48);
  ctx.beginPath();
  ctx.ellipse(-42, 42, 26, 44, 0.2, 0, Math.PI * 2);
  ctx.fill();
  drawRainOnSurface(ctx, { x: -135, y: -145, w: 118, h: 290 }, { t, seed, count: 16, wetness: 0.85 });
  ctx.restore();
  drawOutline(ctx, platePath, P.INK_BLACK, 4);

  // Heavy welded steel eyelet ring & lock cleat
  const cleatPath = (c) => {
    c.beginPath();
    c.roundRect(-24, -44, 48, 32, 6);
  };
  celShadeFill(ctx, cleatPath, P.COPPER_COLD, P.SHOP_RUST, {
    bounds: { x: -24, y: -44, w: 48, h: 32 },
    keyDir: light.keyDir,
    light,
  });
  drawOutline(ctx, cleatPath, P.INK_BLACK, 3.6);

  // Giant macro iron chain links dangling down
  const chainLinks = 7;
  for (let i = 0; i < chainLinks; i++) {
    const cx = 36 + Math.sin(i * 0.45) * (isBroken ? 18 : 4) + sway * (i / chainLinks);
    const cy = -125 + i * 38;
    const rot = (i % 2 === 0 ? 0.12 : -0.15) + (isBroken && i > 3 ? 0.38 : 0);
    const rw = i % 2 === 0 ? 15 : 10;
    const rh = 24;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    ctx.strokeStyle = P.INK_BLACK;
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = i % 2 === 0 ? P.SHOP_STEEL_LIGHT : P.COPPER_COLD;
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Specular rim glint on link edge
    ctx.strokeStyle = hexToRgba(P.SLIT_WHITE, 0.55);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-2, -3, rh * 0.72, Math.PI * 0.9, Math.PI * 1.45);
    ctx.stroke();
    ctx.restore();
  }

  // Cold slit glow bleeding beside shutter edge
  drawGlow(ctx, -18, 86, 52, P.SLIT_WHITE, 0.35);
}

function drawShutterFull(ctx, o) {
  const view = ALL_VIEWS.includes(o.view) ? o.view : META.defaultView;
  const state = ALL_STATES.includes(o.state) ? o.state : META.defaultState;
  const { light, t, seed } = o;

  ctx.save();
  if (view === '3/4') {
    ctx.transform(0.86, -0.09, 0, 1, 6, 0);
  }

  const fw = 228;
  const fh = 304;
  const fx = -fw * 0.5;
  const fy = -fh * 0.5;

  // Floor plane contact shadow
  drawSoftShadow(ctx, 0, fy + fh + 10, fw * 0.62, 16, 0.58, P.INK_BLACK);

  // Dark doorway recess behind shutter
  ctx.fillStyle = P.INK_BLACK;
  ctx.fillRect(fx, fy, fw, fh);

  // Side vertical steel guide channels
  const leftTrack = (c) => { c.beginPath(); c.rect(fx - 12, fy - 14, 16, fh + 18); };
  const rightTrack = (c) => { c.beginPath(); c.rect(fx + fw - 4, fy - 14, 16, fh + 18); };
  celShadeFill(ctx, leftTrack, P.SHOP_STEEL, P.RAIN_MID, { bounds: { x: fx - 12, y: fy - 14, w: 16, h: fh + 18 }, keyDir: light.keyDir, light });
  drawOutline(ctx, leftTrack, P.INK_BLACK, 2.6);

  // Sheared right track tilts outward in dented_sheared / caved_in
  ctx.save();
  if (state === 'dented_sheared' || state === 'caved_in') {
    ctx.translate(fx + fw, fy);
    ctx.rotate(state === 'caved_in' ? 0.14 : 0.08);
    ctx.translate(-(fx + fw), -fy);
  }
  celShadeFill(ctx, rightTrack, P.SHOP_STEEL, P.RAIN_MID, { bounds: { x: fx + fw - 4, y: fy - 14, w: 16, h: fh + 18 }, keyDir: light.keyDir, light });
  drawOutline(ctx, rightTrack, P.INK_BLACK, 2.6);
  ctx.restore();

  // Top roll-up drum box housing
  const drumPath = (c) => { c.beginPath(); c.roundRect(fx - 16, fy - 28, fw + 32, 34, 5); };
  celShadeFill(ctx, drumPath, P.SHOP_STEEL, P.RAIN_MID, {
    bounds: { x: fx - 16, y: fy - 28, w: fw + 32, h: 34 },
    keyDir: light.keyDir,
    light,
    highlightHex: P.SHOP_STEEL_LIGHT,
  });
  drawOutline(ctx, drumPath, P.INK_BLACK, 3);

  if (state === 'caved_in') {
    // Collapsed flat/buckled corrugated slab lying across floor & lower doorway
    const floorY = fy + fh - 16;
    drawGlow(ctx, 0, fy + fh * 0.48, 125, P.SLIT_WHITE, 0.48);

    // Torn hanging upper strip from drum
    const stubPath = (c) => {
      c.beginPath();
      c.moveTo(fx + 2, fy + 4);
      c.lineTo(fx + fw - 2, fy + 4);
      c.lineTo(fx + fw - 12, fy + 44);
      c.lineTo(fx + fw * 0.55, fy + 28);
      c.lineTo(fx + 10, fy + 52);
      c.closePath();
    };
    celShadeFill(ctx, stubPath, P.SHOP_STEEL, P.RAIN_MID, { bounds: { x: fx, y: fy, w: fw, h: 54 }, keyDir: light.keyDir, light });
    drawOutline(ctx, stubPath, P.INK_BLACK, 3);

    // Collapsed shutter slab resting buckled on floor
    const slabPath = (c) => {
      c.beginPath();
      c.moveTo(fx - 14, floorY - 36);
      c.lineTo(fx + fw * 0.45, floorY - 48);
      c.lineTo(fx + fw + 22, floorY - 22);
      c.lineTo(fx + fw + 30, floorY + 20);
      c.lineTo(fx - 26, floorY + 20);
      c.closePath();
    };
    celShadeFill(ctx, slabPath, P.SHOP_STEEL_LIGHT, P.RAIN_MID, {
      bounds: { x: fx - 26, y: floorY - 50, w: fw + 56, h: 72 },
      keyDir: light.keyDir,
      light,
    });
    ctx.save();
    slabPath(ctx);
    ctx.clip();
    for (let i = -3; i < 10; i++) {
      const rx = fx + i * 24;
      ctx.strokeStyle = hexToRgba(P.INK_BLACK, 0.55);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(rx, floorY - 50);
      ctx.lineTo(rx - 18, floorY + 22);
      ctx.stroke();
    }
    ctx.restore();
    drawOutline(ctx, slabPath, P.INK_BLACK, 3.2);

    // Bent steel crossbar & snapped pull chain lying on floor
    ctx.strokeStyle = P.COPPER_COLD;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(fx - 6, floorY + 6);
    ctx.lineTo(fx + fw * 0.5, floorY - 4);
    ctx.lineTo(fx + fw + 10, floorY + 8);
    ctx.stroke();
    drawPullChain(ctx, fx + 24, fy + 46, fy + 165, Math.sin(t * 2.5) * 8, 0.9);

    ctx.restore();
    return;
  }

  // Compute shutter bottom Y by state
  let botY = fy + fh - 10; // closed_slit leaves ~10px slit
  if (state === 'slit_25pct') botY = fy + fh * 0.72;
  else if (state === 'open_top') botY = fy + 26;
  else if (state === 'dented_sheared') botY = fy + fh - 22;

  const shutterH = Math.max(18, botY - (fy + 4));

  // Light bleed underneath shutter (cold white slit leak or bright breach)
  if (state === 'closed_slit' || state === 'slit_25pct' || state === 'dent_1' || state === 'dent_2' || state === 'dented_sheared') {
    const gapH = fy + fh - botY;
    const slitGrad = ctx.createLinearGradient(0, botY - 2, 0, fy + fh + 28);
    slitGrad.addColorStop(0, hexToRgba(P.SLIT_WHITE, state === 'slit_25pct' ? 0.92 : 0.85));
    slitGrad.addColorStop(0.45, hexToRgba(P.SLIT_WHITE, 0.32));
    slitGrad.addColorStop(1, hexToRgba(P.SLIT_WHITE, 0));
    ctx.fillStyle = slitGrad;
    ctx.fillRect(fx + 2, botY, fw - 4, gapH + 26);
    drawGlow(ctx, 0, botY + gapH * 0.5, state === 'slit_25pct' ? 115 : 80, P.SLIT_WHITE, 0.42);
  } else if (state === 'open_top') {
    drawGlow(ctx, 0, fy + fh * 0.55, 130, P.SLIT_WHITE, 0.45);
  }

  // Main corrugated iron curtain polygon (warped inward on dented states)
  const dentAmt =
    state === 'dent_1' ? 16 :
    state === 'dent_2' ? 30 :
    state === 'dented_sheared' ? 38 : 0;

  const curtainPath = (c) => {
    c.beginPath();
    c.moveTo(fx + 2, fy + 4);
    c.lineTo(fx + fw - 2, fy + 4);
    if (state === 'dented_sheared') {
      // Right edge ripped out of channel
      c.lineTo(fx + fw - 2, fy + shutterH * 0.35);
      c.lineTo(fx + fw - 28, fy + shutterH * 0.68);
      c.lineTo(fx + fw - 14, botY - 12);
    } else {
      c.lineTo(fx + fw - 2, botY);
    }
    // Bottom steel lip (buckled upward in center if dented)
    if (dentAmt > 0) {
      c.quadraticCurveTo(0, botY - dentAmt * 0.75, fx + 2, botY);
    } else {
      c.lineTo(fx + 2, botY);
    }
    c.closePath();
  };

  celShadeFill(ctx, curtainPath, P.SHOP_STEEL, P.RAIN_MID, {
    bounds: { x: fx, y: fy, w: fw, h: shutterH },
    keyDir: light.keyDir,
    light,
    highlightHex: P.SHOP_STEEL_LIGHT,
  });

  // Corrugated horizontal slats, rust, impact dents, and rain clipped inside curtain
  ctx.save();
  curtainPath(ctx);
  ctx.clip();

  const slatStep = 14;
  for (let sy = fy + 10; sy < botY; sy += slatStep) {
    const wave = dentAmt > 0
      ? Math.exp(-Math.pow((sy - (fy + shutterH * 0.55)) / 58, 2)) * dentAmt * 0.45
      : 0;
    ctx.fillStyle = hexToRgba(P.INK_BLACK, 0.46);
    ctx.beginPath();
    ctx.moveTo(fx, sy);
    ctx.quadraticCurveTo(0, sy - wave, fx + fw, sy);
    ctx.lineTo(fx + fw, sy + 5);
    ctx.quadraticCurveTo(0, sy + 5 - wave, fx, sy + 5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hexToRgba(P.SHOP_STEEL_LIGHT, 0.25);
    ctx.beginPath();
    ctx.moveTo(fx, sy + 5);
    ctx.quadraticCurveTo(0, sy + 5 - wave, fx + fw, sy + 5);
    ctx.lineTo(fx + fw, sy + 7);
    ctx.quadraticCurveTo(0, sy + 7 - wave, fx, sy + 7);
    ctx.closePath();
    ctx.fill();
  }

  // Rusted bottom strip & random rust spots
  const rng = mulberry32(hashSeed(seed, 'shutter_rust'));
  ctx.fillStyle = hexToRgba(P.SHOP_RUST, 0.55);
  ctx.fillRect(fx, botY - 26, fw, 28);
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = hexToRgba(P.SHOP_RUST, 0.35 + rng() * 0.25);
    ctx.beginPath();
    ctx.ellipse(fx + rng() * fw, fy + rng() * shutterH, 10 + rng() * 24, 5 + rng() * 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gravity-slam dent craters & fracture stress lines
  if (dentAmt > 0) {
    const cx = state === 'dent_1' ? 14 : 6;
    const cy = fy + shutterH * 0.56;
    const dentGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34 + dentAmt * 1.4);
    dentGrad.addColorStop(0, hexToRgba(P.INK_BLACK, 0.78));
    dentGrad.addColorStop(0.55, hexToRgba(P.RAIN_BG, 0.45));
    dentGrad.addColorStop(1, hexToRgba(P.INK_BLACK, 0));
    ctx.fillStyle = dentGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 36 + dentAmt * 1.4, 24 + dentAmt, -0.18, 0, Math.PI * 2);
    ctx.fill();

    // Sharp metallic crease & paint chip rim
    ctx.strokeStyle = P.SLIT_WHITE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 34 - dentAmt, cy - 12);
    ctx.lineTo(cx, cy + 4);
    ctx.lineTo(cx + 38 + dentAmt, cy - 16);
    ctx.stroke();

    if (state === 'dent_2' || state === 'dented_sheared') {
      // Second overlapping deeper dent + snapped rivets
      ctx.strokeStyle = P.HEAT_ORANGE;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 20, cy + 20);
      ctx.lineTo(cx + 28, cy + 32);
      ctx.stroke();
    }
  }

  drawRainOnSurface(ctx, { x: fx, y: fy + 4, w: fw, h: shutterH }, {
    t,
    seed,
    count: Math.max(4, Math.floor(shutterH / 16)),
    wetness: 0.75,
  });

  ctx.restore();

  drawRimLight(ctx, curtainPath, light.rim, {
    rimSide: light.rimSide,
    intensity: 0.48,
    lineWidth: 2.6,
  });
  drawOutline(ctx, curtainPath, P.INK_BLACK, 3.2);

  // Steel bottom T-bar & crossbar lock
  if (shutterH > 20) {
    ctx.fillStyle = P.SHOP_STEEL_LIGHT;
    ctx.fillRect(fx + 2, botY - 8, fw - 4, 8);
    ctx.strokeStyle = P.INK_BLACK;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(fx + 2, botY - 8, fw - 4, 8);

    // Center padlock / crossbar latch
    ctx.fillStyle = P.COPPER_COLD;
    ctx.fillRect(-14, botY - 22, 28, 16);
    ctx.strokeRect(-14, botY - 22, 28, 16);
  }

  // Hanging iron pull-chain on left edge (sways subtly)
  const chainTop = fy + 6;
  const chainBot = Math.min(fy + fh - 16, botY + 58);
  drawPullChain(ctx, fx + 20, chainTop, Math.max(chainTop + 44, chainBot), Math.sin(t * 2.3) * 4, 0.9);

  ctx.restore();
}

function withCleanCtx(ctx, fn) {
  const f = ctx.fillStyle, st = ctx.strokeStyle, a = ctx.globalAlpha, c = ctx.globalCompositeOperation, fl = ctx.filter, lw = ctx.lineWidth;
  ctx.save();
  try { return fn(); } finally {
    ctx.restore();
    ctx.fillStyle = f; ctx.strokeStyle = st; ctx.globalAlpha = a; ctx.globalCompositeOperation = c; ctx.filter = fl; ctx.lineWidth = lw;
  }
}

export function draw(ctx, opts = {}) {
  const o = resolveOpts(opts, META);
  if (o.scale <= 0) return;

  withCleanCtx(ctx, () => {
    ctx.translate(o.x, o.y);
    ctx.scale(o.scale * o.facing, o.scale);

    const view = ALL_VIEWS.includes(o.view) ? o.view : META.defaultView;
    const renderFn = (c) => {
      if (view === 'macro') drawMacroChain(c, o);
      else drawShutterFull(c, o);
    };

    if (o.dof > 0.01) {
      const [bw, bh] = META.baseSize;
      withDofBlur(ctx, bw, bh, o.dof, (bctx) => {
        bctx.translate(bw * 0.5, bh * 0.5);
        renderFn(bctx);
      });
    } else {
      renderFn(ctx);
    }
  });
}
