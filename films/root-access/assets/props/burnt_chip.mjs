/**
 * Sample P0 Prop Asset: Scorched Governor Micro-Chip (EP01 S01, S06, S07).
 * Conforms strictly to CONTRACT.md and LOOK.md.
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
  mulberry32,
  hashSeed,
  hexToRgba,
} from '../core.mjs';

export const META = {
  id: 'burnt_chip',
  name: 'Scorched Governor Chip',
  category: 'props',
  priority: 'P0',
  anchor: [0.5, 0.5],
  baseSize: [240, 240],
  views: ['front', '3/4', 'profile', 'macro'],
  states: ['smoking', 'charred', 'clean'],
  poses: ['idle'],
  expressions: ['neutral'],
  defaultView: '3/4',
  defaultState: 'smoking',
  defaultPose: 'idle',
  defaultExpression: 'neutral',
  episodes: ['EP01'],
};

function drawPinArray(ctx, pins, pinColor, emberHot, o) {
  const { state, light, t } = o;
  for (let i = 0; i < pins.length; i++) {
    const p = pins[i];
    const pathFn = (c) => {
      c.beginPath();
      c.moveTo(p.x0, p.y0);
      c.lineTo(p.x1, p.y1);
      c.lineTo(p.x2, p.y2);
      c.lineTo(p.x3, p.y3);
      c.closePath();
    };
    celShadeFill(ctx, pathFn, pinColor, PALETTE.COPPER_COLD, {
      bounds: { x: p.bx, y: p.by, w: p.bw, h: p.bh },
      keyDir: light.keyDir,
      light,
    });
    drawOutline(ctx, pathFn, PALETTE.INK_BLACK, 2.2);

    if (state === 'smoking' && (i === emberHot || i === emberHot + 1)) {
      const pulse = 0.75 + 0.25 * Math.sin(t * 7.2 + i);
      drawGlow(ctx, p.tipX, p.tipY, 16, PALETTE.HEAT_ORANGE, 0.72 * pulse);
      ctx.save();
      ctx.fillStyle = PALETTE.HEAT_WHITE_HOT;
      ctx.beginPath();
      ctx.arc(p.tipX, p.tipY, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawSmokeWisps(ctx, seed, t, originX, originY) {
  const rng = mulberry32(hashSeed(seed, 'chip_smoke'));
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const phase = rng() * Math.PI * 2;
    const rise = ((t * (28 + rng() * 18) + rng() * 90) % 96);
    const u = rise / 96;
    const wx = originX + Math.sin(t * 2.4 + phase + u * 4.5) * (6 + u * 16);
    const wy = originY - rise;
    const rad = 6 + u * 16;
    const alpha = (1 - u) * 0.34;
    const col = u < 0.35 ? PALETTE.HEAT_AMBER : PALETTE.SYSTEM_SILVER;

    const grad = ctx.createRadialGradient(wx, wy, 0, wx, wy, rad);
    grad.addColorStop(0, hexToRgba(col, alpha));
    grad.addColorStop(0.55, hexToRgba(col, alpha * 0.45));
    grad.addColorStop(1, hexToRgba(col, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(wx, wy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawChipBody(ctx, o) {
  const { view, state, light, seed, t } = o;
  const isClean = state === 'clean';
  const isSmoking = state === 'smoking';

  const bodyBase = isClean ? PALETTE.SHOP_STEEL : PALETTE.SINK_DEAD;
  const bodyShadow = isClean ? PALETTE.RAIN_MID : PALETTE.INK_BLACK;
  const pinColor = isClean ? PALETTE.COPPER_BRIGHT : PALETTE.HEAT_EMBER;

  // Ground contact shadow in 3/4 and profile
  if (view === '3/4' || view === 'profile') {
    drawSoftShadow(ctx, 2, 42, 66, 15, 0.45, PALETTE.INK_BLACK);
  }

  let bodyPath;
  let bounds;
  const pins = [];

  if (view === 'front' || view === 'macro') {
    const w = view === 'macro' ? 116 : 84;
    const h = view === 'macro' ? 92 : 68;
    const x = -w * 0.5;
    const y = -h * 0.5;
    bounds = { x, y, w, h };

    for (let i = 0; i < 4; i++) {
      const px = x + 12 + i * ((w - 24) / 3);
      const bend = isClean ? 0 : (i % 2 === 0 ? -4 : 5);
      pins.push({
        x0: px - 4, y0: y + h - 2,
        x1: px + 4, y1: y + h - 2,
        x2: px + 4 + bend, y2: y + h + 22,
        x3: px - 4 + bend, y3: y + h + 22,
        bx: px - 8, by: y + h - 2, bw: 18, bh: 26,
        tipX: px + bend, tipY: y + h + 20,
      });
      pins.push({
        x0: px - 4, y0: y + 2,
        x1: px + 4, y1: y + 2,
        x2: px + 4 - bend * 0.5, y2: y - 20,
        x3: px - 4 - bend * 0.5, y3: y - 20,
        bx: px - 8, by: y - 20, bw: 18, bh: 24,
        tipX: px - bend * 0.5, tipY: y - 18,
      });
    }

    bodyPath = (c) => {
      c.beginPath();
      c.roundRect(x, y, w, h, 8);
    };
  } else if (view === 'profile') {
    const w = 112;
    const h = 24;
    const x = -w * 0.5;
    const y = -8;
    bounds = { x, y: y - 10, w, h: h + 16 };

    for (let i = 0; i < 4; i++) {
      const px = x + 16 + i * 26;
      const bend = isClean ? 0 : (i === 2 ? 7 : -3);
      pins.push({
        x0: px - 4, y0: y + h - 4,
        x1: px + 4, y1: y + h - 4,
        x2: px + 5 + bend, y2: y + h + 24,
        x3: px - 3 + bend, y3: y + h + 24,
        bx: px - 8, by: y + h - 4, bw: 20, bh: 30,
        tipX: px + 1 + bend, tipY: y + h + 22,
      });
    }

    bodyPath = (c) => {
      c.beginPath();
      c.moveTo(x, y);
      if (isClean) {
        c.lineTo(x + w, y);
      } else {
        // Heat-warped blister crown
        c.lineTo(x + w * 0.25, y);
        c.quadraticCurveTo(x + w * 0.5, y - 14, x + w * 0.78, y - 1);
        c.lineTo(x + w, y);
      }
      c.lineTo(x + w, y + h);
      c.lineTo(x, y + h);
      c.closePath();
    };
  } else {
    // '3/4' angled chip perspective
    bounds = { x: -64, y: -38, w: 128, h: 76 };
    for (let i = 0; i < 4; i++) {
      const px = -34 + i * 22;
      const py = 10 + i * 5;
      const bend = isClean ? 0 : (i === 1 ? -6 : i === 3 ? 5 : 2);
      pins.push({
        x0: px - 3, y0: py,
        x1: px + 5, y1: py + 2,
        x2: px + 6 + bend, y2: py + 25,
        x3: px - 2 + bend, y3: py + 23,
        bx: px - 6, by: py, bw: 18, bh: 28,
        tipX: px + 2 + bend, tipY: py + 22,
      });
    }

    bodyPath = (c) => {
      c.beginPath();
      c.moveTo(-48, -14);
      c.lineTo(12, -32);
      c.lineTo(54, -8);
      c.lineTo(54, 10);
      c.lineTo(-6, 30);
      c.lineTo(-48, 6);
      c.closePath();
    };
  }

  drawPinArray(ctx, pins, pinColor, 2, o);

  celShadeFill(ctx, bodyPath, bodyBase, bodyShadow, {
    bounds,
    keyDir: light.keyDir,
    light,
    highlightHex: isClean ? PALETTE.SHOP_STEEL_LIGHT : null,
  });

  // Circuit & blister surface details clipped inside body
  ctx.save();
  bodyPath(ctx);
  ctx.clip();

  if (isClean) {
    // Crisp illegal governor gold/copper traces
    ctx.strokeStyle = PALETTE.COPPER_BRIGHT;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(bounds.x + 14, bounds.y + bounds.h * 0.4);
    ctx.lineTo(bounds.x + bounds.w * 0.5, bounds.y + bounds.h * 0.4);
    ctx.lineTo(bounds.x + bounds.w * 0.65, bounds.y + bounds.h * 0.65);
    ctx.stroke();

    ctx.fillStyle = PALETTE.ROOT_CYAN_DIM;
    ctx.fillRect(-10, -8, 20, 14);
  } else {
    // Charred carbon blister crater & crack lines
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.beginPath();
    ctx.ellipse(4, -2, 18, 11, -0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = isSmoking ? PALETTE.HEAT_ORANGE : PALETTE.HEAT_EMBER;
    ctx.lineWidth = isSmoking ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.moveTo(-14, -10);
    ctx.lineTo(2, -1);
    ctx.lineTo(18, 8);
    ctx.moveTo(2, -1);
    ctx.lineTo(14, -13);
    ctx.stroke();

    if (isSmoking) {
      drawGlow(ctx, 4, -2, 26, PALETTE.HEAT_ORANGE, 0.55);
    }
  }
  ctx.restore();

  drawRimLight(ctx, bodyPath, light.rim, {
    rimSide: light.rimSide,
    intensity: light.rimIntensity,
    lineWidth: view === 'macro' ? 4 : 3,
  });
  drawOutline(ctx, bodyPath, PALETTE.INK_BLACK, view === 'macro' ? 4 : 3);

  if (isSmoking) {
    drawSmokeWisps(ctx, seed, t, 4, bounds.y - 4);
  }
}

export function draw(ctx, opts = {}) {
  const o = resolveOpts(opts, META);
  if (o.scale <= 0) return;

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.scale * o.facing, o.scale);

  if (o.dof > 0.01) {
    const [bw, bh] = META.baseSize;
    withDofBlur(ctx, bw, bh, o.dof, (bctx) => {
      bctx.translate(bw * 0.5, bh * 0.5);
      drawChipBody(bctx, o);
    });
  } else {
    drawChipBody(ctx, o);
  }

  ctx.restore();
}
