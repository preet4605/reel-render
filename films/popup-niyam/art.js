// Original Canvas2D paper-cut art for "Kitaab ke 3 Niyam"
import { mulberry, TAU } from './lib/lib.js';
import { cv, finishCut, sh, blob, smoothClosed, crescent, paperFill, wobbleRect, INK, GRAIN } from './lib/paper.js';
import { BW, BD } from './lib/book.js';

export const PPM = 4200; // pixels per metre for crisp cut-outs & reasonable SwiftShader memory
const LW = 8;
const LW2 = 4.5;

function cut(wm, hm, draw, o = {}) {
  const pad = o.pad ?? 28;
  const w = Math.ceil(wm * PPM) + pad * 2;
  const h = Math.ceil(hm * PPM) + pad * 2;
  const c = cv(w, h), x = c.getContext('2d');
  x.translate(pad, pad);
  draw(x, w - pad * 2, h - pad * 2);
  const out = o.raw ? c : finishCut(c, o.border ?? 13, o);
  return { c: out, w: out.width / PPM, h: out.height / PPM, ax: o.ax ?? .5, ay: o.ay ?? (1 - pad / out.height) };
}

// ============ Book Cover (midnight plum cloth + gold foil) ============
export function makeCoverCanvases() {
  const w = 1600, h = Math.round(1600 * BD / BW);
  const c = cv(w, h), x = c.getContext('2d');
  const m = cv(w, h), y = m.getContext('2d');

  // Cloth base
  x.fillStyle = '#271b2b';
  x.fillRect(0, 0, w, h);
  const R = mulberry(13);
  for (let i = 0; i < h; i += 3) {
    x.fillStyle = `rgba(0,0,0,${.06 + R() * .08})`;
    x.fillRect(0, i, w, 1.3);
  }
  for (let i = 0; i < w; i += 3) {
    x.fillStyle = `rgba(255,230,240,${.02 + R() * .035})`;
    x.fillRect(i, 0, 1.2, h);
  }
  for (let i = 0; i < 65; i++) {
    const px = R() * w, py = R() * h, r = 50 + R() * 220;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(${R() < .5 ? '0,0,0' : '110,75,115'},${.08 * R()})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(px - r, py - r, r * 2, r * 2);
  }

  // Roughness(g) / Metalness(b) map: cloth matte, gold foil shiny metallic
  y.fillStyle = 'rgb(0,232,0)';
  y.fillRect(0, 0, w, h);
  const GOLD = '#e5b95c';
  const both = fn => {
    x.save(); fn(x, GOLD); x.restore();
    y.save(); fn(y, 'rgb(0,82,255)'); y.restore();
  };

  both((k, col) => {
    k.strokeStyle = col;
    k.lineWidth = 9;
    k.strokeRect(72, 72, w - 144, h - 144);
    k.lineWidth = 3.5;
    k.strokeRect(98, 98, w - 196, h - 196);
    for (const [cx, cy] of [[98, 98], [w - 98, 98], [98, h - 98], [w - 98, h - 98]]) {
      k.beginPath();
      k.arc(cx, cy, 24, 0, TAU);
      k.fillStyle = col;
      k.fill();
    }
  });

  // Crescent & three-rule motif on left medallion
  const mx = w * .23, my = h * .50, mr = 185;
  both((k, col) => {
    k.strokeStyle = col;
    k.lineWidth = 8;
    k.beginPath();
    k.arc(mx, my, mr, 0, TAU);
    k.stroke();
    k.lineWidth = 3;
    k.beginPath();
    k.arc(mx, my, mr - 20, 0, TAU);
    k.stroke();
    // Crescent moon inside circle
    k.fillStyle = col;
    k.beginPath();
    k.arc(mx - 12, my - 10, 82, 0, TAU);
    k.fill();
  });
  // Cut inner crescent out on diffuse & metal map
  x.fillStyle = '#271b2b';
  x.beginPath(); x.arc(mx + 22, my - 22, 68, 0, TAU); x.fill();
  y.fillStyle = 'rgb(0,232,0)';
  y.beginPath(); y.arc(mx + 22, my - 22, 68, 0, TAU); y.fill();

  // Three gold rule dots under crescent
  both((k, col) => {
    k.fillStyle = col;
    for (let i = -1; i <= 1; i++) {
      k.beginPath();
      k.arc(mx + i * 38, my + 102, 9, 0, TAU);
      k.fill();
    }
  });

  // Foil Title
  both((k, col) => {
    k.fillStyle = col;
    k.textAlign = 'center';
    k.textBaseline = 'alphabetic';
    k.font = '132px "Lilita One"';
    k.fillText('KITAAB KE', w * .63, h * .40);
    k.font = '192px "Lilita One"';
    k.fillText('3 NIYAM', w * .63, h * .64);
    k.font = '600 48px Fredoka';
    k.fillText('~ raat ko mat kholna ~', w * .63, h * .78);
  });

  return { c, m };
}

// ============ Spread 1: Indigo Bedroom + Mustard Moon ============
export function bedroomWall(w = .38, h = .21) {
  return cut(w, h, (x, W, H) => {
    // Wall panel
    wobbleRect(x, 0, 0, W, H, 101, 4);
    sh(x, '#242f5c', LW);
    // Wallpaper subtle vertical stripes
    x.save();
    wobbleRect(x, 0, 0, W, H, 101, 4);
    x.clip();
    for (let i = 0; i < 16; i++) {
      x.fillStyle = i % 2 ? 'rgba(18,24,48,.34)' : 'rgba(105,120,185,.09)';
      x.fillRect(W * i / 16, 0, W / 16, H);
    }
    // Wainscoting lower third
    x.fillStyle = '#182040';
    x.fillRect(0, H * .66, W, H * .34);
    x.strokeStyle = INK;
    x.lineWidth = LW2;
    x.beginPath(); x.moveTo(0, H * .66); x.lineTo(W, H * .66); x.stroke();
    for (let i = 0; i < 6; i++) {
      x.strokeRect(W * (.04 + i * .16), H * .72, W * .12, H * .22);
    }
    x.restore();
    wobbleRect(x, 0, 0, W, H, 101, 4);
    sh(x, null, LW);

    // Window with glowing mustard moon (center-right of wall)
    const wx = W * .46, wy = H * .12, ww = W * .30, wh = H * .48;
    // Night sky inside window
    x.save();
    wobbleRect(x, wx, wy, ww, wh, 105, 3);
    x.fillStyle = '#0e142d';
    x.fill();
    x.clip();
    // Stars
    const R = mulberry(19);
    for (let i = 0; i < 24; i++) {
      x.beginPath();
      x.arc(wx + R() * ww, wy + R() * wh, 1.5 + R() * 2.5, 0, TAU);
      x.fillStyle = `rgba(245,220,145,${.35 + R() * .55})`;
      x.fill();
    }
    // Mustard moon + soft halo
    const mcx = wx + ww * .66, mcy = wy + wh * .34, mr = ww * .19;
    const halo = x.createRadialGradient(mcx, mcy, mr * .4, mcx, mcy, mr * 2.5);
    halo.addColorStop(0, 'rgba(235,190,78,.42)');
    halo.addColorStop(1, 'rgba(235,190,78,0)');
    x.fillStyle = halo;
    x.fillRect(wx, wy, ww, wh);
    x.beginPath(); x.arc(mcx, mcy, mr, 0, TAU);
    sh(x, '#e8ba49', LW2);
    // Moon craters
    x.fillStyle = '#cf9c33';
    x.beginPath(); x.arc(mcx - mr * .28, mcy + mr * .18, mr * .2, 0, TAU); x.fill();
    x.beginPath(); x.arc(mcx + mr * .25, mcy - mr * .22, mr * .13, 0, TAU); x.fill();
    // Window sill & mullions
    x.strokeStyle = INK;
    x.lineWidth = LW;
    x.beginPath();
    x.moveTo(wx + ww * .5, wy); x.lineTo(wx + ww * .5, wy + wh);
    x.moveTo(wx, wy + wh * .52); x.lineTo(wx + ww, wy + wh * .52);
    x.stroke();
    x.restore();
    wobbleRect(x, wx, wy, ww, wh, 105, 3);
    sh(x, null, LW);
    // Window frame outer sill
    wobbleRect(x, wx - 16, wy + wh - 6, ww + 32, 22, 106, 2);
    sh(x, '#2f3e78', LW2);

    // Framed picture on left side of wall
    wobbleRect(x, W * .13, H * .22, W * .15, H * .24, 109, 2.5);
    sh(x, '#c99c3c', LW2);
    wobbleRect(x, W * .15, H * .25, W * .11, H * .18, 110, 2);
    sh(x, '#1b2448', LW2);
  });
}

export function bookshelf(w = .085, h = .105) {
  return cut(w, h, (x, W, H) => {
    wobbleRect(x, 0, 0, W, H, 120, 3);
    sh(x, '#2d3969', LW);
    for (let r = 0; r < 3; r++) {
      const sy = H * (.28 + r * .30);
      x.fillStyle = '#1b2242';
      x.fillRect(10, sy, W - 20, 12);
      x.strokeStyle = INK; x.lineWidth = LW2;
      x.strokeRect(10, sy, W - 20, 12);
      const cols = ['#e0b044', '#6d3042', '#3c5a99', '#c99a3a'];
      for (let b = 0; b < 4; b++) {
        const bw = (W - 44) / 4.3, bh = H * .20;
        const bx = 20 + b * (bw + 6), by = sy - bh;
        wobbleRect(x, bx, by, bw, bh, 125 + r * 5 + b, 1.5);
        sh(x, cols[(b + r) % cols.length], LW2);
      }
    }
  });
}

export function nightstand(w = .052, h = .055) {
  return cut(w, h, (x, W, H) => {
    wobbleRect(x, W * .08, H * .28, W * .84, H * .72, 140, 2.5);
    sh(x, '#2b3664', LW);
    wobbleRect(x, 0, H * .22, W, H * .12, 141, 2);
    sh(x, '#38467d', LW2);
    // Drawer + mustard knob
    wobbleRect(x, W * .18, H * .42, W * .64, H * .22, 142, 2);
    sh(x, '#20294d', LW2);
    x.beginPath(); x.arc(W * .5, H * .53, 8, 0, TAU);
    sh(x, '#e6b84c', 3);
    // Small bedside lamp on top
    wobbleRect(x, W * .38, H * .10, W * .24, H * .12, 143, 1.5);
    sh(x, '#1d2545', LW2);
    x.beginPath();
    x.moveTo(W * .25, H * .12); x.lineTo(W * .75, H * .12);
    x.lineTo(W * .64, 0); x.lineTo(W * .36, 0); x.closePath();
    sh(x, '#e8ba4c', LW2);
  });
}

export function bedBack(w = .16, h = .072) {
  return cut(w, h, (x, W, H) => {
    // Headboard & mattress
    wobbleRect(x, 0, H * .05, W * .18, H * .95, 150, 3);
    sh(x, '#2d3a6b', LW);
    wobbleRect(x, W * .12, H * .42, W * .84, H * .50, 151, 3);
    sh(x, '#d6ceb8', LW);
    // Fluffy pillow on left
    blob(x, W * .27, H * .38, W * .13, H * .16, .06, 152);
    sh(x, '#efe7d2', LW2);
  });
}

export function sleepingChild(w = .11, h = .05) {
  return cut(w, h, (x, W, H) => {
    // Head resting on left, facing viewer
    const head = () => { x.beginPath(); x.ellipse(W * .27, H * .46, W * .16, H * .34, 0, 0, TAU); };
    crescent(x, head, '#d6b292', 10, 8, '#f0d4b8');
    head(); sh(x, null, LW2 + 1);
    // Hair
    x.beginPath();
    x.arc(W * .25, H * .40, W * .16, Math.PI * .9, Math.PI * 2.05);
    x.quadraticCurveTo(W * .24, H * .26, W * .11, H * .48);
    sh(x, '#2b2024', LW2);
    // Peaceful closed eye + tiny mouth
    x.beginPath();
    x.moveTo(W * .26, H * .50);
    x.quadraticCurveTo(W * .31, H * .56, W * .35, H * .50);
    x.lineWidth = 5; x.strokeStyle = INK; x.lineCap = 'round'; x.stroke();
    // Pajama torso
    wobbleRect(x, W * .40, H * .34, W * .48, H * .48, 158, 3);
    sh(x, '#5a6da8', LW2 + 1);
  });
}

export function bedBlanketFront(w = .16, h = .052) {
  return cut(w, h, (x, W, H) => {
    // Tucked blanket + footboard
    wobbleRect(x, W * .34, H * .08, W * .60, H * .68, 160, 3.5);
    sh(x, '#30427f', LW);
    // Mustard moon/star dots on blanket
    x.fillStyle = '#e4b74c';
    for (const [bx, by] of [[.48, .32], [.64, .46], [.78, .28], [.55, .58]]) {
      x.beginPath(); x.arc(W * bx, H * by, 9, 0, TAU); x.fill();
    }
    // Fold-over cuff
    wobbleRect(x, W * .33, H * .06, W * .10, H * .68, 161, 2);
    sh(x, '#d9d0ba', LW2);
    // Footboard
    wobbleRect(x, W * .90, H * .02, W * .10, H * .98, 162, 2.5);
    sh(x, '#283461', LW);
  });
}

// ============ Spread 2: Dusty Maroon + Teal Corridor & Door ============
export function corridorBackWall(w = .38, h = .21) {
  return cut(w, h, (x, W, H) => {
    const dw = W * .21, dh = H * .72, dx = (W - dw) / 2, dy = H - dh;
    // Draw wall around central doorway cutout
    x.beginPath();
    x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, H);
    x.lineTo(dx + dw, H); x.lineTo(dx + dw, dy);
    x.lineTo(dx, dy); x.lineTo(dx, H); x.lineTo(0, H); x.closePath();
    sh(x, '#6d2d39', LW);

    x.save();
    x.beginPath();
    x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, H);
    x.lineTo(dx + dw, H); x.lineTo(dx + dw, dy);
    x.lineTo(dx, dy); x.lineTo(dx, H); x.lineTo(0, H); x.closePath();
    x.clip();
    for (let i = 0; i < 16; i++) {
      x.fillStyle = i % 2 ? 'rgba(40,12,18,.28)' : 'rgba(220,165,175,.07)';
      x.fillRect(W * i / 16, 0, W / 16, H);
    }
    // Teal wainscoting
    x.fillStyle = '#245256';
    x.fillRect(0, H * .68, W, H * .32);
    x.strokeStyle = INK; x.lineWidth = LW2;
    x.beginPath(); x.moveTo(0, H * .68); x.lineTo(W, H * .68); x.stroke();
    x.restore();

    // Door frame in muted teal
    x.strokeStyle = '#2c676b';
    x.lineWidth = 22;
    x.beginPath();
    x.moveTo(dx - 8, H); x.lineTo(dx - 8, dy - 8);
    x.lineTo(dx + dw + 8, dy - 8); x.lineTo(dx + dw + 8, H);
    x.stroke();
    x.strokeStyle = INK; x.lineWidth = LW;
    x.strokeRect(dx - 18, dy - 18, dw + 36, dh + 18);

    // Wall sconces flanking door
    for (const sx of [dx - W * .11, dx + dw + W * .11]) {
      wobbleRect(x, sx - 10, H * .36, 20, 44, 210, 1.5);
      sh(x, '#2d686c', LW2);
      x.beginPath(); x.arc(sx, H * .34, 16, 0, TAU);
      sh(x, '#d9b066', LW2);
    }
  });
}

export function corridorDoorVoid(w = .10, h = .155) {
  return cut(w, h, (x, W, H) => {
    x.fillStyle = '#090608';
    x.fillRect(0, 0, W, H);
  }, { border: 0, grain: false, pad: 4, raw: true });
}

export function corridorDoorLeaf(w = .080, h = .151) {
  const pad = 20;
  return cut(w, h, (x, W, H) => {
    wobbleRect(x, 0, 0, W, H, 220, 2.5);
    sh(x, '#2b6166', LW);
    // Recessed panels
    wobbleRect(x, W * .16, H * .09, W * .68, H * .34, 221, 2);
    sh(x, '#1e484c', LW2);
    wobbleRect(x, W * .16, H * .52, W * .68, H * .38, 222, 2);
    sh(x, '#1e484c', LW2);
    // Brass doorknob on right
    x.beginPath(); x.arc(W * .82, H * .52, 12, 0, TAU);
    sh(x, '#e2b659', LW2);
  }, { pad, border: 10, ax: pad / (Math.ceil(w * PPM) + pad * 2) });
}

export function corridorFrame(w = .055, h = .075, seed = 230) {
  return cut(w, h, (x, W, H) => {
    wobbleRect(x, 0, 0, W, H, seed, 2.5);
    sh(x, '#2c676b', LW);
    wobbleRect(x, W * .14, H * .14, W * .72, H * .72, seed + 1, 2);
    sh(x, '#4c202a', LW2);
    // Eerie tall oval portrait silhouette
    blob(x, W * .5, H * .44, W * .15, H * .18, .04, seed + 2);
    x.fillStyle = '#2b1318'; x.fill();
  });
}

export function corridorPillar(w = .048, h = .18) {
  return cut(w, h, (x, W, H) => {
    wobbleRect(x, 0, 0, W, H, 240, 3);
    sh(x, '#5a232e', LW);
    x.fillStyle = '#245256';
    x.fillRect(6, H * .68, W - 12, H * .32 - 6);
    x.strokeStyle = INK; x.lineWidth = LW2;
    x.beginPath(); x.moveTo(6, H * .68); x.lineTo(W - 6, H * .68); x.stroke();
  });
}

// ============ Spread 3: Unfinished Graphite-on-Cream Bedroom ============
function pencilLine(x, x0, y0, x1, y1, w = 5.5, a = .82) {
  x.save();
  x.strokeStyle = `rgba(52,54,64,${a})`;
  x.lineWidth = w;
  x.lineCap = 'round';
  x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
  x.strokeStyle = `rgba(52,54,64,${a * .45})`;
  x.lineWidth = w * .7;
  x.beginPath(); x.moveTo(x0 + 3, y0 - 2); x.lineTo(x1 - 2, y1 + 3); x.stroke();
  x.restore();
}

export function sketchWall(w = .38, h = .21) {
  return cut(w, h, (x, W, H) => {
    paperFill(x, W, H, '#ede3cc', 301, .05);
    const pr = (rx, ry, rw, rh, a = .78) => {
      pencilLine(x, rx, ry, rx + rw, ry, 5.5, a);
      pencilLine(x, rx + rw, ry, rx + rw, ry + rh, 5.5, a);
      pencilLine(x, rx + rw, ry + rh, rx, ry + rh, 5.5, a);
      pencilLine(x, rx, ry + rh, rx, ry, 5.5, a);
    };
    pr(8, 8, W - 16, H - 16, .82);
    pencilLine(x, 8, H * .66, W - 8, H * .66, 5, .65);
    // Window outline (empty — no moon)
    const wx = W * .46, wy = H * .12, ww = W * .30, wh = H * .48;
    pr(wx, wy, ww, wh, .8);
    pencilLine(x, wx + ww * .5, wy, wx + ww * .5, wy + wh, 4.5, .6);
    pencilLine(x, wx, wy + wh * .52, wx + ww, wy + wh * .52, 4.5, .6);
    // Sketch crosshatching in window corner
    for (let i = 0; i < 7; i++) pencilLine(x, wx + 18 + i * 24, wy + 20, wx + 4 + i * 24, wy + 85, 3, .36);
    // Left frame sketch
    pr(W * .13, H * .22, W * .15, H * .24, .6);
  }, { paper: '#f5eedc', edge: '#c4baa6', border: 11 });
}

export function sketchShelf(w = .085, h = .105) {
  return cut(w, h, (x, W, H) => {
    paperFill(x, W, H, '#f5eedc', 310, .04);
    x.strokeStyle = 'rgba(68,70,82,.65)';
    x.lineWidth = 4.5;
    x.strokeRect(6, 6, W - 12, H - 12);
    for (let r = 0; r < 3; r++) pencilLine(x, 10, H * (.28 + r * .30), W - 10, H * (.28 + r * .30), 4, .55);
  }, { paper: '#f5eedc', edge: '#c4baa6', border: 10 });
}

export function sketchBedBack(w = .16, h = .072) {
  return cut(w, h, (x, W, H) => {
    paperFill(x, W, H, '#f5eedc', 320, .04);
    const pr = (rx, ry, rw, rh) => {
      pencilLine(x, rx, ry, rx + rw, ry, 5, .7);
      pencilLine(x, rx + rw, ry, rx + rw, ry + rh, 5, .7);
      pencilLine(x, rx + rw, ry + rh, rx, ry + rh, 5, .7);
      pencilLine(x, rx, ry + rh, rx, ry, 5, .7);
    };
    pr(4, H * .05, W * .18, H * .92);
    pr(W * .14, H * .44, W * .82, H * .48);
    // Empty dented pillow in graphite
    x.strokeStyle = 'rgba(68,70,82,.68)';
    x.lineWidth = 4.5;
    x.beginPath(); x.ellipse(W * .27, H * .40, W * .12, H * .14, -.08, 0, TAU); x.stroke();
    // Dented crease showing someone left
    pencilLine(x, W * .21, H * .38, W * .33, H * .43, 3.5, .45);
  }, { paper: '#f5eedc', edge: '#c4baa6', border: 10 });
}

export function sketchBedBlanketFront(w = .16, h = .052) {
  return cut(w, h, (x, W, H) => {
    paperFill(x, W, H, '#f5eedc', 325, .04);
    // Thrown-back empty blanket outline
    x.strokeStyle = 'rgba(68,70,82,.72)';
    x.lineWidth = 5;
    x.beginPath();
    x.moveTo(W * .42, H * .18);
    x.lineTo(W * .92, H * .10);
    x.lineTo(W * .92, H * .74);
    x.lineTo(W * .38, H * .74);
    x.quadraticCurveTo(W * .48, H * .42, W * .42, H * .18);
    x.stroke();
    // Footboard
    x.strokeRect(W * .90, H * .02, W * .09, H * .94);
  }, { paper: '#f5eedc', edge: '#c4baa6', border: 10 });
}

// ============ THE ENTITY: Raw Grey Cardboard, NO Ink, NO Colour, Only Red Eyes ============
export function rawCardboardFigure(w = .062, h = .152) {
  return cut(w, h, (x, W, H) => {
    const body = () => {
      x.beginPath();
      // Tall, thin, slightly crooked uninked humanoid silhouette (shoulders, elongated neck, narrow head, long arms)
      x.moveTo(W * .35, H); // left leg base
      x.lineTo(W * .37, H * .56);
      x.lineTo(W * .20, H * .64); // left long arm
      x.lineTo(W * .16, H * .62);
      x.lineTo(W * .25, H * .30); // left shoulder
      x.quadraticCurveTo(W * .36, H * .25, W * .41, H * .24); // neck
      x.bezierCurveTo(W * .33, H * .18, W * .33, H * .03, W * .50, H * .02); // elongated head left
      x.bezierCurveTo(W * .67, H * .03, W * .67, H * .18, W * .59, H * .24); // head right
      x.quadraticCurveTo(W * .65, H * .25, W * .76, H * .30); // right shoulder
      x.lineTo(W * .85, H * .63); // right long arm
      x.lineTo(W * .80, H * .65);
      x.lineTo(W * .63, H * .56);
      x.lineTo(W * .65, H); // right leg base
      x.lineTo(W * .53, H);
      x.lineTo(W * .50, H * .64); // leg gap
      x.lineTo(W * .47, H);
      x.closePath();
    };

    body();
    x.fillStyle = '#9b948a'; // raw grey cardboard
    x.fill();

    // Raw cardboard pulp texture & faint corrugation lines (NO ink outline, NO off-white border!)
    x.save();
    body();
    x.clip();
    const R = mulberry(666);
    for (let i = 0; i < 45; i++) {
      x.fillStyle = R() < .5 ? 'rgba(65,60,54,.14)' : 'rgba(210,204,195,.12)';
      x.fillRect(R() * W, R() * H, 2 + R() * 14, 1 + R() * 5);
    }
    for (let ix = 0; ix < W; ix += 11) {
      x.fillStyle = 'rgba(70,66,60,.08)';
      x.fillRect(ix, 0, 4, H);
    }
    x.fillStyle = x.createPattern(GRAIN, 'repeat');
    x.globalAlpha = .9;
    x.fillRect(0, 0, W, H);
    x.restore();

    // ONE small red accent: two small uneven crimson eyes
    for (const [ex, ey, r] of [[W * .44, H * .115, 7.5], [W * .565, H * .110, 8.5]]) {
      const g = x.createRadialGradient(ex, ey, 0, ex, ey, r * 2.4);
      g.addColorStop(0, 'rgba(225,24,34,.75)');
      g.addColorStop(1, 'rgba(225,24,34,0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(ex, ey, r * 2.4, 0, TAU); x.fill();

      x.fillStyle = '#e61c26';
      x.beginPath(); x.ellipse(ex, ey, r * .85, r * 1.15, 0, 0, TAU); x.fill();
      x.fillStyle = '#ff9ea3';
      x.beginPath(); x.arc(ex - r * .25, ey - r * .3, r * .28, 0, TAU); x.fill();
    }
  }, { border: 0, grain: false, pad: 12, raw: true });
}
