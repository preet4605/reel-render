/**
 * P1 Character Asset: Cut Alley Bystanders (EP02 S14, EP10 S19–S20).
 * 4 varied cheap-to-draw cel cutout silhouettes with faint cyan/orange billboard rim edges.
 * Conforms strictly to CONTRACT.md, LOOK.md, and palette.mjs.
 */

import { PALETTE } from '../palette.mjs';
import {
  resolveOpts,
  drawSoftShadow,
  withDofBlur,
  hexToRgba,
  mixHex,
  applyFogColor,
  clamp01,
} from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'bystanders',
  name: 'Cut Alley Bystanders',
  category: 'characters',
  priority: 'P1',
  anchor: [0.5, 1.0],
  baseSize: [340, 420],
  views: ['front', '3/4', 'back'],
  states: ['hiding_pillars', 'doorway_watchers'],
  poses: ['crowd_group', 'coat_worker', 'mother_bun', 'hooded_youth', 'cap_dock'],
  expressions: ['neutral'],
  defaultView: 'front',
  defaultState: 'hiding_pillars',
  defaultPose: 'crowd_group',
  defaultExpression: 'neutral',
  episodes: ['EP02', 'EP10'],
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

function renderPart(c, addPath, baseCol, shCol, rimCol, rimA, lookUp, cowerDir) {
  c.beginPath();
  addPath(c);
  c.fillStyle = baseCol;
  c.fill();

  fillMinusShift(c, addPath, -12, -8, shCol);

  if (lookUp) {
    fillMinusShift(c, addPath, 0, 5.5, hexToRgba(rimCol, rimA));
    fillMinusShift(c, addPath, 3.8, 2.5, hexToRgba(P.ROOT_CYAN_PALE, rimA * 0.75));
  } else {
    const dir = cowerDir !== 0 ? cowerDir : -1;
    fillMinusShift(c, addPath, dir * -4.5, 2.5, hexToRgba(rimCol, rimA * 0.9));
  }

  c.beginPath();
  addPath(c);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = P.INK_BLACK;
  c.lineWidth = 3.2;
  c.stroke();
}

/**
 * Draw one fast, crisp silhouette figure (feet at y = 0, height ~390 * hScale).
 * variant: 'coat_worker' | 'mother_bun' | 'hooded_youth' | 'cap_dock'
 */
function drawSilhouetteFigure(c, o, variant, x, y, hScale, lookUp, rimHex, cowerDir = 0) {
  const view = o.view;
  const wf = view === 'profile' ? 0.65 : view === '3/4' ? 0.88 : 1.0;
  const baseCol = applyFogColor(P.RAIN_MID, o.light);
  const shCol = applyFogColor(P.INK_BLACK, o.light);
  const rimCol = rimHex || o.light.rim || P.ROOT_CYAN;
  const rimA = clamp01(Math.max(0.68, o.light.rimIntensity));

  c.save();
  c.translate(x, y);
  c.scale(hScale, hScale);

  drawSoftShadow(c, 0, 2, 46 * wf, 10, 0.45, P.INK_BLACK);
  c.rotate(cowerDir * 0.08);

  const headY = lookUp ? -358 : -352;
  const hx = lookUp ? (view === '3/4' ? 6 : 0) : cowerDir * 9;

  // 1) Head + hair/bun/hood/cap drawn as separate non-overlapping passes so evenodd never artifacts
  if (variant === 'mother_bun') {
    const bunX = view === 'back' ? hx : hx - 20 * wf;
    const bunY = lookUp ? headY - 12 : headY - 15;
    if (view !== 'back') {
      renderPart(
        c,
        (cc) => cc.arc(bunX, bunY, 12.5, 0, Math.PI * 2),
        baseCol,
        shCol,
        rimCol,
        rimA,
        lookUp,
        cowerDir
      );
    }
    renderPart(
      c,
      (cc) => cc.arc(hx, headY, 23, 0, Math.PI * 2),
      baseCol,
      shCol,
      rimCol,
      rimA,
      lookUp,
      cowerDir
    );
    if (view === 'back') {
      renderPart(
        c,
        (cc) => cc.arc(bunX, bunY + 4, 13, 0, Math.PI * 2),
        baseCol,
        shCol,
        rimCol,
        rimA,
        lookUp,
        cowerDir
      );
    }
  } else if (variant === 'hooded_youth') {
    const hoodPath = (cc) => {
      cc.moveTo(hx - 25 * wf, headY + 18);
      cc.quadraticCurveTo(hx - 30 * wf, headY - 34, hx + 2, headY - 35);
      cc.quadraticCurveTo(hx + 27 * wf, headY - 26, hx + 24 * wf, headY + 18);
      cc.closePath();
    };
    renderPart(c, hoodPath, baseCol, shCol, rimCol, rimA, lookUp, cowerDir);
  } else if (variant === 'cap_dock') {
    const brimDir = view === 'back' ? -1 : 1;
    const capPath = (cc) => {
      cc.arc(hx, headY, 22.5, 0, Math.PI * 2);
    };
    renderPart(c, capPath, baseCol, shCol, rimCol, rimA, lookUp, cowerDir);
    const brimPath = (cc) => {
      cc.moveTo(hx - 14 * wf, headY - 10);
      cc.lineTo(hx + 34 * wf * brimDir, headY - (lookUp ? 22 : 12));
      cc.lineTo(hx + 18 * wf * brimDir, headY - 2);
      cc.closePath();
    };
    renderPart(c, brimPath, baseCol, shCol, rimCol, rimA, lookUp, cowerDir);
  } else {
    renderPart(
      c,
      (cc) => cc.arc(hx, headY, 23.5, 0, Math.PI * 2),
      baseCol,
      shCol,
      rimCol,
      rimA,
      lookUp,
      cowerDir
    );
  }

  // 2) Body with natural sloped shoulders, coat/jacket hem, and tapered legs
  const bodyPath = (cc) => {
    if (variant === 'coat_worker') {
      cc.moveTo(-12 * wf, -328);
      cc.lineTo(12 * wf, -328);
      cc.quadraticCurveTo(44 * wf, -318, 48 * wf, -296);
      cc.lineTo(54 * wf, -118);
      cc.lineTo(26 * wf, -118);
      cc.lineTo(24 * wf, 0);
      cc.lineTo(6 * wf, 0);
      cc.lineTo(3 * wf, -110);
      cc.lineTo(-4 * wf, -110);
      cc.lineTo(-7 * wf, 0);
      cc.lineTo(-26 * wf, 0);
      cc.lineTo(-28 * wf, -118);
      cc.lineTo(-52 * wf, -118);
      cc.lineTo(-46 * wf, -296);
      cc.quadraticCurveTo(-42 * wf, -318, -12 * wf, -328);
      cc.closePath();
    } else if (variant === 'mother_bun') {
      cc.moveTo(-11 * wf, -326);
      cc.lineTo(11 * wf, -326);
      cc.quadraticCurveTo(40 * wf, -316, 44 * wf, -292);
      cc.quadraticCurveTo(48 * wf, -230, 42 * wf, -172);
      cc.lineTo(24 * wf, -172);
      cc.lineTo(20 * wf, 0);
      cc.lineTo(5 * wf, 0);
      cc.lineTo(0, -138);
      cc.lineTo(-5 * wf, -138);
      cc.lineTo(-9 * wf, 0);
      cc.lineTo(-24 * wf, 0);
      cc.lineTo(-26 * wf, -172);
      cc.lineTo(-42 * wf, -172);
      cc.quadraticCurveTo(-46 * wf, -230, -42 * wf, -292);
      cc.quadraticCurveTo(-38 * wf, -316, -11 * wf, -326);
      cc.closePath();
    } else if (variant === 'hooded_youth') {
      cc.moveTo(-10 * wf, -326);
      cc.lineTo(10 * wf, -326);
      cc.quadraticCurveTo(36 * wf, -316, 40 * wf, -290);
      cc.lineTo(42 * wf, -184);
      cc.lineTo(21 * wf, -184);
      cc.lineTo(17 * wf, 0);
      cc.lineTo(3 * wf, 0);
      cc.lineTo(0, -150);
      cc.lineTo(-4 * wf, -150);
      cc.lineTo(-7 * wf, 0);
      cc.lineTo(-22 * wf, 0);
      cc.lineTo(-22 * wf, -184);
      cc.lineTo(-40 * wf, -184);
      cc.lineTo(-38 * wf, -290);
      cc.quadraticCurveTo(-34 * wf, -316, -10 * wf, -326);
      cc.closePath();
    } else {
      cc.moveTo(-12 * wf, -328);
      cc.lineTo(12 * wf, -328);
      cc.quadraticCurveTo(42 * wf, -318, 46 * wf, -294);
      cc.lineTo(44 * wf, -184);
      cc.lineTo(25 * wf, -184);
      cc.lineTo(24 * wf, 0);
      cc.lineTo(5 * wf, 0);
      cc.lineTo(2 * wf, -152);
      cc.lineTo(-3 * wf, -152);
      cc.lineTo(-7 * wf, 0);
      cc.lineTo(-27 * wf, 0);
      cc.lineTo(-26 * wf, -184);
      cc.lineTo(-44 * wf, -184);
      cc.lineTo(-44 * wf, -294);
      cc.quadraticCurveTo(-40 * wf, -318, -12 * wf, -328);
      cc.closePath();
    }
  };
  renderPart(c, bodyPath, baseCol, shCol, rimCol, rimA, lookUp, cowerDir);

  if (view === 'back') {
    c.fillStyle = hexToRgba(P.SCAR_METAL, 0.55);
    c.beginPath();
    c.arc(hx, -324, 4.2, 0, Math.PI * 2);
    c.fill();
  }

  c.restore();
}

function drawPillarSlice(c, o, px, w, h, rimHex) {
  c.save();
  const pillar = (cc) => {
    cc.rect(px - w * 0.5, -h, w, h);
  };
  c.beginPath();
  pillar(c);
  c.fillStyle = applyFogColor(P.RAIN_MID, o.light);
  c.fill();
  fillMinusShift(c, pillar, -14, 0, applyFogColor(P.RAIN_BG, o.light));
  fillMinusShift(c, pillar, 3.5, 0, hexToRgba(rimHex, 0.55));
  c.strokeStyle = P.INK_BLACK;
  c.lineWidth = 3;
  c.stroke();
  c.restore();
}

function drawBystandersScene(c, o) {
  const isWatchers = o.state === 'doorway_watchers';
  const rimCol = isWatchers ? P.ROOT_CYAN : mixHex(P.HEAT_ORANGE, P.NEON_MAGENTA, 0.45);

  if (o.pose !== 'crowd_group') {
    drawSilhouetteFigure(c, o, o.pose, 0, 0, 1.0, isWatchers, rimCol, isWatchers ? 0 : -0.4);
    return;
  }

  if (isWatchers) {
    c.save();
    c.fillStyle = applyFogColor(P.INK_BLACK, o.light);
    c.fillRect(-165, -420, 330, 22);
    c.fillStyle = hexToRgba(P.ROOT_CYAN, 0.52);
    c.fillRect(-165, -398, 330, 3.5);
    c.restore();

    drawSilhouetteFigure(c, o, 'coat_worker', -102, 0, 0.98, true, P.ROOT_CYAN, 0);
    drawSilhouetteFigure(c, o, 'mother_bun', -32, 0, 0.94, true, P.ROOT_CYAN, 0);
    drawSilhouetteFigure(c, o, 'hooded_youth', 36, 0, 0.85, true, P.ROOT_CYAN_PALE, 0);
    drawSilhouetteFigure(c, o, 'cap_dock', 102, 0, 1.01, true, P.ROOT_CYAN, 0);
  } else {
    drawSilhouetteFigure(c, o, 'mother_bun', -98, 0, 0.94, false, P.HEAT_ORANGE, -0.7);
    drawSilhouetteFigure(c, o, 'hooded_youth', -44, 0, 0.84, false, P.HEAT_AMBER, -0.5);
    drawPillarSlice(c, o, -72, 54, 412, P.HEAT_ORANGE);

    drawSilhouetteFigure(c, o, 'coat_worker', 46, 0, 1.0, false, P.NEON_MAGENTA, 0.7);
    drawSilhouetteFigure(c, o, 'cap_dock', 106, 0, 0.97, false, P.ROOT_CYAN, 0.5);
    drawPillarSlice(c, o, 76, 56, 412, P.ROOT_CYAN);
  }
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
      drawBystandersScene(bctx, o);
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
  if (o.pose !== 'crowd_group') {
    return { head: tf(0, -354), chest: tf(0, -260), feet: tf(0, 0) };
  }
  return {
    leftFigureHead: tf(-98, -335),
    centerFigureHead: tf(-32, -335),
    rightFigureHead: tf(102, -355),
    feet: tf(0, 0),
  };
}
