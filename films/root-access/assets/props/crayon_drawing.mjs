/**
 * P1 Prop Asset: Ser's Kids' Crayon Drawing (EP02 S19, EP04 S13, EP06 S18–S19).
 * Folded, soot-smudged paper drawing of two stick kids holding hands under a yellow sun,
 * with yellowing electrical tape corners and water drop gleam.
 * Conforms strictly to CONTRACT.md, LOOK.md, and palette.mjs.
 */

import { PALETTE } from '../palette.mjs';
import {
  resolveOpts,
  drawGlow,
  drawSoftShadow,
  withDofBlur,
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
  id: 'crayon_drawing',
  name: "Ser's Kids' Crayon Drawing",
  category: 'props',
  priority: 'P1',
  anchor: [0.5, 0.5],
  baseSize: [240, 270],
  views: ['front', 'macro'],
  states: ['taped_wall', 'folded_pocket'],
  poses: ['idle'],
  expressions: ['neutral'],
  defaultView: 'front',
  defaultState: 'taped_wall',
  defaultPose: 'idle',
  defaultExpression: 'neutral',
  episodes: ['EP02', 'EP04', 'EP06'],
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

function drawCrayonStroke(c, pts, colorHex, width, rng) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // Waxy double-pass stroke for authentic crayon texture
  for (let pass = 0; pass < 2; pass++) {
    c.strokeStyle = hexToRgba(colorHex, pass === 0 ? 0.92 : 0.45);
    c.lineWidth = width * (pass === 0 ? 1 : 1.35);
    c.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const jx = (rng() - 0.5) * 1.8;
      const jy = (rng() - 0.5) * 1.8;
      if (i === 0) c.moveTo(pts[i][0] + jx, pts[i][1] + jy);
      else c.lineTo(pts[i][0] + jx, pts[i][1] + jy);
    }
    c.stroke();
  }
  c.restore();
}

function drawStickKidsArt(c, o, pw, ph) {
  const rng = mulberry32(hashSeed(o.seed, 'crayon_art'));
  const sunCol = mixHex(P.HEAT_AMBER, P.HEAT_WHITE_HOT, 0.55);
  const rayCol = mixHex(P.HEAT_ORANGE, P.HEAT_AMBER, 0.65);
  const kidACol = mixHex(P.WARDEN_CRIMSON, P.HEAT_ORANGE, 0.3);
  const kidBCol = mixHex(P.THERMAL_MID, P.ROOT_CYAN, 0.45);
  const grassCol = shadeHex(P.SAFE_GREEN, 0.78);
  const inkCol = P.SHOP_STEEL;

  // Yellow crayon sun in top-right sky
  const sx = pw * 0.24;
  const sy = -ph * 0.27;
  const sr = 24;

  // Sun rays
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.15;
    drawCrayonStroke(
      c,
      [
        [sx + Math.cos(a) * (sr + 4), sy + Math.sin(a) * (sr + 4)],
        [sx + Math.cos(a) * (sr + 15), sy + Math.sin(a) * (sr + 15)],
      ],
      rayCol,
      3.4,
      rng
    );
  }
  // Scribbled filled yellow sun disc
  c.save();
  c.fillStyle = sunCol;
  c.beginPath();
  c.arc(sx, sy, sr, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = rayCol;
  c.lineWidth = 3.2;
  c.stroke();
  // Happy crayon sun smile
  c.strokeStyle = P.SHOP_RUST;
  c.lineWidth = 2.1;
  c.beginPath();
  c.arc(sx - 6, sy - 4, 1.8, 0, Math.PI * 2);
  c.arc(sx + 6, sy - 4, 1.8, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.arc(sx, sy + 1, 8, 0.2, Math.PI - 0.2);
  c.stroke();
  c.restore();

  // Wobbly green grass baseline
  drawCrayonStroke(
    c,
    [
      [-pw * 0.42, ph * 0.34],
      [-pw * 0.15, ph * 0.33],
      [pw * 0.14, ph * 0.35],
      [pw * 0.42, ph * 0.33],
    ],
    grassCol,
    5.2,
    rng
  );

  // Two stick kids holding hands in center!
  const drawKid = (cx, baseY, height, dressCol, isTaller) => {
    const headR = isTaller ? 15 : 13;
    const headY = baseY - height + headR;
    const neckY = headY + headR;
    const hipY = baseY - height * 0.36;

    // Crayon circle head
    c.save();
    c.fillStyle = mixHex(P.SKIN_SER, P.HEAT_WHITE_HOT, 0.38);
    c.beginPath();
    c.arc(cx, headY, headR, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = inkCol;
    c.lineWidth = 3.4;
    c.stroke();
    // Eyes + smile
    c.fillStyle = P.INK_BLACK;
    c.beginPath();
    c.arc(cx - 4.5, headY - 2, 1.9, 0, Math.PI * 2);
    c.arc(cx + 4.5, headY - 2, 1.9, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = P.INK_BLACK;
    c.lineWidth = 1.9;
    c.beginPath();
    c.arc(cx, headY + 2.5, 5.2, 0.15, Math.PI - 0.15);
    c.stroke();
    c.restore();

    // Crayon triangle/box torso shirt
    c.save();
    c.fillStyle = hexToRgba(dressCol, 0.85);
    c.strokeStyle = dressCol;
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(cx, neckY);
    c.lineTo(cx - 15, hipY);
    c.lineTo(cx + 15, hipY);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();

    // Legs
    drawCrayonStroke(
      c,
      [
        [cx - 6, hipY],
        [cx - 11, baseY],
      ],
      inkCol,
      3.8,
      rng
    );
    drawCrayonStroke(
      c,
      [
        [cx + 6, hipY],
        [cx + 11, baseY],
      ],
      inkCol,
      3.8,
      rng
    );

    return { shoulderY: neckY + 7, handY: neckY + 18 };
  };

  const k1x = -29;
  const k2x = 29;
  const baseY = ph * 0.33;
  const k1 = drawKid(k1x, baseY, 96, kidACol, true);
  const k2 = drawKid(k2x, baseY, 84, kidBCol, false);

  // Outer arms waving
  drawCrayonStroke(
    c,
    [
      [k1x - 4, k1.shoulderY],
      [k1x - 24, k1.shoulderY - 12],
    ],
    inkCol,
    3.5,
    rng
  );
  drawCrayonStroke(
    c,
    [
      [k2x + 4, k2.shoulderY],
      [k2x + 24, k2.shoulderY - 10],
    ],
    inkCol,
    3.5,
    rng
  );

  // Linked arms holding hands in the middle!
  const midHandX = (k1x + k2x) * 0.5;
  const midHandY = (k1.handY + k2.handY) * 0.5 + 3;
  drawCrayonStroke(
    c,
    [
      [k1x + 4, k1.shoulderY],
      [midHandX, midHandY],
      [k2x - 4, k2.shoulderY],
    ],
    inkCol,
    3.6,
    rng
  );
  // Warm joined-hands scribble dot
  c.fillStyle = kidACol;
  c.beginPath();
  c.arc(midHandX, midHandY, 4.5, 0, Math.PI * 2);
  c.fill();
}

function drawTapeStrip(c, x, y, w, h, angle) {
  const tapeCol = mixHex(P.HEAT_AMBER, P.HEAT_WHITE_HOT, 0.42);
  const tapeSh = mixHex(P.COPPER_BRIGHT, P.HEAT_AMBER, 0.55);
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.fillStyle = hexToRgba(tapeCol, 0.84);
  c.strokeStyle = P.INK_BLACK;
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-w * 0.5, -h * 0.5);
  c.lineTo(w * 0.5, -h * 0.46);
  c.lineTo(w * 0.48, h * 0.5);
  c.lineTo(-w * 0.52, h * 0.48);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = hexToRgba(tapeSh, 0.42);
  c.fillRect(-w * 0.45, 0, w * 0.9, h * 0.42);
  c.restore();
}

function drawWaterDrop(c, x, y, r, t) {
  const slide = Math.sin(t * 1.4) * 1.5;
  const dy = y + slide;
  c.save();
  // Soft droplet shadow
  c.fillStyle = hexToRgba(P.INK_BLACK, 0.35);
  c.beginPath();
  c.ellipse(x + 2, dy + 3, r * 0.9, r * 1.15, 0, 0, Math.PI * 2);
  c.fill();

  // Translucent teardrop bead
  const grad = c.createRadialGradient(x - r * 0.3, dy - r * 0.3, 1, x, dy, r * 1.2);
  grad.addColorStop(0, hexToRgba(P.PURE_WHITE, 0.9));
  grad.addColorStop(0.55, hexToRgba(P.RAIN_FROZEN, 0.55));
  grad.addColorStop(1, hexToRgba(P.ROOT_CYAN, 0.35));
  c.fillStyle = grad;
  c.strokeStyle = hexToRgba(P.RAIN_STREAK, 0.9);
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(x, dy - r * 1.35);
  c.quadraticCurveTo(x + r * 1.05, dy + r * 0.2, x, dy + r * 1.1);
  c.quadraticCurveTo(x - r * 1.05, dy + r * 0.2, x, dy - r * 1.35);
  c.closePath();
  c.fill();
  c.stroke();

  // Specular gleam
  c.fillStyle = P.PURE_WHITE;
  c.beginPath();
  c.arc(x - r * 0.25, dy - r * 0.2, r * 0.28, 0, Math.PI * 2);
  c.fill();
  drawGlow(c, x, dy, r * 3.2, P.RAIN_FROZEN, 0.38);
  c.restore();
}

function drawTapedWall(c, o, isMacro) {
  const paperBase = applyFogColor(mixHex(P.SLIT_WHITE, P.HEAT_WHITE_HOT, 0.42), o.light);
  const paperSh = applyFogColor(mixHex(P.SYSTEM_SILVER, P.HEAT_AMBER, 0.25), o.light);
  const wallCol = applyFogColor(P.SHOP_RUST, o.light);

  c.save();
  if (isMacro) {
    // Macro fills panel with rusted wall edge + high-detail zoom on kids + tape + drop
    c.fillStyle = wallCol;
    c.fillRect(-200, -280, 400, 560);
    c.scale(1.48, 1.48);
    c.translate(0, 4);
  } else {
    // Rusted brick shop wall backing panel behind sheet
    c.fillStyle = hexToRgba(wallCol, 0.88);
    c.strokeStyle = P.INK_BLACK;
    c.lineWidth = 2.6;
    c.beginPath();
    c.roundRect(-108, -124, 216, 248, 8);
    c.fill();
    c.stroke();
    drawSoftShadow(c, 5, 6, 94, 114, 0.48, P.INK_BLACK);
  }

  const pw = 164;
  const ph = 208;
  const x0 = -pw * 0.5;
  const y0 = -ph * 0.5;

  const sheetPath = (cc) => {
    cc.moveTo(x0 + 2, y0);
    cc.lineTo(x0 + pw, y0 + 2);
    cc.lineTo(x0 + pw - 3, y0 + ph);
    cc.lineTo(x0, y0 + ph - 2);
    cc.closePath();
  };

  c.save();
  c.beginPath();
  sheetPath(c);
  c.fillStyle = paperBase;
  c.fill();
  fillMinusShift(c, sheetPath, -6, -6, hexToRgba(paperSh, 0.55));
  c.clip();

  // Warm tungsten gradient across paper
  const g = c.createRadialGradient(-30, -40, 10, 0, 0, 150);
  g.addColorStop(0, hexToRgba(P.HEAT_WHITE_HOT, 0.35));
  g.addColorStop(1, hexToRgba(P.SHOP_RUST, 0.2));
  c.fillStyle = g;
  c.fillRect(x0, y0, pw, ph);

  // Quarter-fold crease lines
  c.strokeStyle = hexToRgba(P.SHOP_STEEL, 0.32);
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(x0, 0);
  c.lineTo(x0 + pw, 2);
  c.moveTo(0, y0);
  c.lineTo(-1, y0 + ph);
  c.stroke();

  // Soot & grease thumb smudges
  const rng = mulberry32(hashSeed(o.seed, 'paper_soot'));
  for (let i = 0; i < 6; i++) {
    const sx = x0 + 18 + rng() * (pw - 36);
    const sy = y0 + 18 + rng() * (ph - 36);
    const sr = 10 + rng() * 18;
    const sg = c.createRadialGradient(sx, sy, 1, sx, sy, sr);
    sg.addColorStop(0, hexToRgba(P.SHOP_RUST, 0.28));
    sg.addColorStop(1, hexToRgba(P.SHOP_RUST, 0));
    c.fillStyle = sg;
    c.beginPath();
    c.arc(sx, sy, sr, 0, Math.PI * 2);
    c.fill();
  }

  // Stick kids & sun drawing
  drawStickKidsArt(c, o, pw, ph);

  // Water droplet gleam (EP02 S19 / EP04 S13)
  drawWaterDrop(c, -38, 18, 6.2, o.t);

  c.restore();

  // Ink outline around paper
  c.strokeStyle = P.INK_BLACK;
  c.lineWidth = 2.8;
  c.beginPath();
  sheetPath(c);
  c.stroke();

  // Four yellowing electrical tape strips at corners
  drawTapeStrip(c, x0 + 6, y0 + 6, 40, 15, -0.68);
  drawTapeStrip(c, x0 + pw - 6, y0 + 6, 38, 15, 0.72);
  drawTapeStrip(c, x0 + 6, y0 + ph - 6, 36, 14, 0.65);
  drawTapeStrip(c, x0 + pw - 6, y0 + ph - 6, 40, 15, -0.7);

  c.restore();
}

function drawFoldedPocket(c, o, isMacro) {
  const paperBase = applyFogColor(mixHex(P.SLIT_WHITE, P.HEAT_WHITE_HOT, 0.35), o.light);
  const paperSh = applyFogColor(mixHex(P.SYSTEM_SILVER, P.HEAT_AMBER, 0.28), o.light);

  c.save();
  if (isMacro) {
    c.scale(1.45, 1.45);
  } else {
    drawSoftShadow(c, 4, 58, 76, 18, 0.48, P.INK_BLACK);
  }

  // Tucked silver-foil ration bar peeking behind folded drawing (EP06 S18-19)
  const foilPath = (cc) => {
    cc.save();
    cc.rotate(0.18);
    cc.roundRect(-24, -74, 88, 134, 6);
    cc.restore();
  };
  c.save();
  c.rotate(0.18);
  c.fillStyle = applyFogColor(P.SYSTEM_SILVER, o.light);
  c.strokeStyle = P.INK_BLACK;
  c.lineWidth = 2.8;
  c.beginPath();
  c.roundRect(-24, -74, 88, 134, 6);
  c.fill();
  c.stroke();
  // Crinkle foil highlight stripe
  c.fillStyle = hexToRgba(P.SYSTEM_WHITE, 0.55);
  c.fillRect(-10, -68, 14, 122);
  c.fillStyle = hexToRgba(P.SHOP_STEEL, 0.35);
  c.fillRect(36, -68, 22, 122);
  c.restore();

  // Quarter-folded paper square resting in front
  c.save();
  c.translate(-12, 8);
  c.rotate(-0.08);
  const fw = 112;
  const fh = 128;
  const fx = -fw * 0.5;
  const fy = -fh * 0.5;

  // Back folded flap thickness
  c.fillStyle = paperSh;
  c.strokeStyle = P.INK_BLACK;
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(fx + 6, fy - 7);
  c.lineTo(fx + fw + 6, fy - 4);
  c.lineTo(fx + fw + 2, fy + fh - 6);
  c.lineTo(fx + 4, fy + fh - 6);
  c.closePath();
  c.fill();
  c.stroke();

  // Front folded quarter panel
  const frontPath = (cc) => {
    cc.moveTo(fx, fy);
    cc.lineTo(fx + fw, fy + 3);
    cc.lineTo(fx + fw - 4, fy + fh);
    cc.lineTo(fx + 2, fy + fh - 2);
    cc.closePath();
  };
  c.beginPath();
  frontPath(c);
  c.fillStyle = paperBase;
  c.fill();
  fillMinusShift(c, frontPath, -6, -6, hexToRgba(paperSh, 0.5));

  c.save();
  c.clip();
  // Partial sun & stick kid hand peeking on front fold face
  const sunCol = mixHex(P.HEAT_AMBER, P.HEAT_WHITE_HOT, 0.55);
  c.fillStyle = sunCol;
  c.strokeStyle = P.HEAT_ORANGE;
  c.lineWidth = 3;
  c.beginPath();
  c.arc(fx + fw - 14, fy + 16, 22, 0, Math.PI * 2);
  c.fill();
  c.stroke();

  // Peek of crayon stick arm & hand reaching across crease
  c.strokeStyle = P.SHOP_STEEL;
  c.lineWidth = 3.6;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(fx + 16, fy + 82);
  c.lineTo(fx + 52, fy + 66);
  c.stroke();
  c.fillStyle = mixHex(P.WARDEN_CRIMSON, P.HEAT_ORANGE, 0.3);
  c.beginPath();
  c.arc(fx + 54, fy + 66, 5, 0, Math.PI * 2);
  c.fill();

  // Soot & pocket-wear smudges along folded edge
  const sg = c.createLinearGradient(fx, fy + fh, fx + fw * 0.5, fy + fh * 0.4);
  sg.addColorStop(0, hexToRgba(P.SHOP_RUST, 0.42));
  sg.addColorStop(1, hexToRgba(P.SHOP_RUST, 0));
  c.fillStyle = sg;
  c.fillRect(fx, fy, fw, fh);
  c.restore();

  c.strokeStyle = P.INK_BLACK;
  c.lineWidth = 2.8;
  c.beginPath();
  frontPath(c);
  c.stroke();

  // Peeling yellowed tape fragment on corner
  drawTapeStrip(c, fx + fw - 8, fy + 8, 32, 13, 0.65);

  c.restore();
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
      const isMacro = o.view === 'macro';
      if (isMacro) {
        const [bw, bh] = META.baseSize;
        bctx.beginPath();
        bctx.rect(-bw * 0.85, -bh * 1.15, bw * 1.7, bh * 2.3);
        bctx.clip();
      }
      if (o.state === 'folded_pocket') {
        drawFoldedPocket(bctx, o, isMacro);
      } else {
        drawTapedWall(bctx, o, isMacro);
      }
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
  return {
    center: tf(0, 0),
    sun: tf(40, -56),
    joinedHands: tf(0, 26),
    waterDrop: tf(-38, 18),
  };
}
