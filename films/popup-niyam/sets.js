// Spreads, page art, pop-up pieces, and mechanisms for "Kitaab ke 3 Niyam"
import * as THREE from 'three';
import * as A from './art.js';
import { cv, paperFill, INK, GRAIN } from './lib/paper.js';
import { mulberry, clamp, seg, back, ss, TAU } from './lib/lib.js';
import { BW, BD, texOf } from './lib/book.js';
import { cutMesh } from './lib/cutmesh.js';

const PW = 1600, PH = Math.round(1600 * BD / BW);
const gx = xm => (xm / BW + .5) * PW;
const gz = zm => zm / BD * PH;

export const OPEN = [0.60, 2.35];
export const TURNS = [[6.90, 7.80], [11.40, 12.15]];
export const RISE = [2.00, 7.45, 11.90];
export const FOLD = [6.75, 11.25, 1e9];

function page(fn) {
  const c = cv(PW, PH), x = c.getContext('2d');
  fn(x);
  x.save();
  x.globalAlpha = .72;
  x.fillStyle = x.createPattern(GRAIN, 'repeat');
  x.fillRect(0, 0, PW, PH);
  x.restore();
  return c;
}

function grad(x, stops) {
  const g = x.createLinearGradient(0, 0, 0, PH);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  x.fillStyle = g;
  x.fillRect(0, 0, PW, PH);
}

export function pages() {
  const P = {};

  // Spread 0: Deep indigo night + mustard moon bedroom
  P.sky0 = page(x => {
    grad(x, [[0, '#101630'], [.65, '#1c264e'], [1, '#263366']]);
    const R = mulberry(11);
    for (let i = 0; i < 80; i++) {
      x.beginPath();
      x.arc(R() * PW, R() * PH * .7, 1 + R() * 2.2, 0, TAU);
      x.fillStyle = `rgba(240,210,130,${.18 + R() * .45})`;
      x.fill();
    }
  });
  P.ground0 = page(x => {
    grad(x, [[0, '#171f3d'], [1, '#212b54']]);
    // Wooden floorboard lines
    x.strokeStyle = 'rgba(15,18,35,.55)';
    x.lineWidth = 4;
    for (let i = 1; i < 9; i++) {
      const yy = PH * i / 9;
      x.beginPath(); x.moveTo(0, yy); x.lineTo(PW, yy); x.stroke();
    }
    // Bedside indigo & mustard rug
    x.save();
    x.beginPath();
    x.ellipse(gx(0), gz(.175), 420, 220, 0, 0, TAU);
    x.fillStyle = '#332957';
    x.fill();
    x.lineWidth = 10;
    x.strokeStyle = '#d4a33d';
    x.stroke();
    x.lineWidth = 4;
    x.strokeStyle = INK;
    x.stroke();
    x.restore();
  });

  // Spread 1: Dusty maroon + teal corridor
  P.sky1 = page(x => {
    grad(x, [[0, '#441b24'], [.7, '#5f2632'], [1, '#73323f']]);
    for (let i = 0; i < 18; i++) {
      x.fillStyle = i % 2 ? 'rgba(20,6,10,.22)' : 'rgba(255,210,220,.05)';
      x.fillRect(PW * i / 18, 0, PW / 18, PH);
    }
  });
  P.ground1 = page(x => {
    grad(x, [[0, '#1a383d'], [1, '#244a50']]);
    x.strokeStyle = 'rgba(10,25,28,.45)';
    x.lineWidth = 4;
    for (let i = 1; i < 8; i++) {
      const yy = PH * i / 8;
      x.beginPath(); x.moveTo(0, yy); x.lineTo(PW, yy); x.stroke();
    }
    // Perspective runner rug leading directly to center doorway
    x.beginPath();
    x.moveTo(gx(-.06), gz(.02));
    x.lineTo(gx(.06), gz(.02));
    x.lineTo(gx(.11), gz(.30));
    x.lineTo(gx(-.11), gz(.30));
    x.closePath();
    x.fillStyle = '#2d6c70';
    x.fill();
    x.lineWidth = 14;
    x.strokeStyle = '#7c323e';
    x.stroke();
    x.lineWidth = 5;
    x.strokeStyle = INK;
    x.stroke();
  });

  // Spread 2: Unfinished graphite on cream
  P.sky2 = page(x => {
    paperFill(x, PW, PH, '#f5eedc', 41, .045);
    x.strokeStyle = 'rgba(68,70,82,.38)';
    x.lineWidth = 3.5;
    for (let i = 0; i < 6; i++) {
      x.beginPath();
      x.moveTo(PW * .12, PH * (.18 + i * .12));
      x.lineTo(PW * .88, PH * (.18 + i * .12));
      x.stroke();
    }
    x.font = 'italic 44px Fredoka';
    x.fillStyle = 'rgba(68,70,82,.55)';
    x.textAlign = 'right';
    x.fillText('3', PW * .94, PH * .12);
  });
  P.ground2 = page(x => {
    paperFill(x, PW, PH, '#f5eedc', 43, .045);
    x.strokeStyle = 'rgba(68,70,82,.45)';
    x.lineWidth = 3.5;
    for (let i = 1; i < 9; i++) {
      const yy = PH * i / 9;
      x.beginPath(); x.moveTo(0, yy); x.lineTo(PW, yy); x.stroke();
    }
    // Faint dashed pencil rug outline
    x.save();
    x.setLineDash([18, 14]);
    x.beginPath();
    x.ellipse(gx(0), gz(.175), 420, 220, 0, 0, TAU);
    x.stroke();
    x.restore();
  });

  return P;
}

function popper(list, spread, parent, item, x, y, z, o = {}) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const m = cutMesh(item, o);
  if (o.ry) m.rotation.y = o.ry;
  g.add(m);
  parent.add(g);
  const rec = {
    g,
    m,
    spread,
    d: o.d ?? 0,
    dir: o.dir ?? (z > .15 ? -1 : 1),
    sway: o.sway || 0,
    ph: o.ph ?? x * 40,
    pop: o.pop !== false
  };
  list.push(rec);
  return rec;
}

function riseOf(r, t) {
  const t0 = RISE[r.spread] + r.d;
  const tf = FOLD[r.spread] + (.3 - r.g.position.z) * .45;
  const up = r.pop ? back(seg(t, t0, t0 + .52), 1.65) : (t >= t0 ? 1 : 0);
  const dn = 1 - ss(seg(t, tf, tf + .32));
  return Math.min(up, dn);
}

export function buildSets(book) {
  const L = [];
  const S = book.stage;
  const ex = {};
  const dz = z => (.3 - z) * .9;

  // ===== Spread 0: Bedroom (Deep Indigo + Mustard Moon) =====
  popper(L, 0, S, A.bedroomWall(.39, .21), 0, 0, .022, { d: dz(.022), dir: -1, emissive: .08 });
  popper(L, 0, S, A.bookshelf(.085, .108), -.145, 0, .062, { d: dz(.062), dir: -1, ry: .22 });
  popper(L, 0, S, A.nightstand(.052, .055), .128, 0, .082, { d: dz(.082), dir: -1, ry: -.15 });
  popper(L, 0, S, A.bedBack(.165, .075), -.01, 0, .112, { d: dz(.112), dir: -1 });
  ex.child = popper(L, 0, S, A.sleepingChild(.11, .05), -.012, .024, .117, { d: dz(.117) + .04, dir: -1 });
  popper(L, 0, S, A.bedBlanketFront(.165, .054), -.01, 0, .122, { d: dz(.122) + .06, dir: -1 });

  // ===== Spread 1: Corridor (Dusty Maroon + Teal) =====
  popper(L, 1, S, A.corridorDoorVoid(.10, .155), 0, 0, .016, { d: dz(.016), dir: -1, backCol: '#090608', shadow: false });
  ex.corridorWall = popper(L, 1, S, A.corridorBackWall(.39, .21), 0, 0, .025, { d: dz(.025), dir: -1 });
  // Hinged paper door attached inside corridorWall's group so it pops up with the wall and swings on left edge
  {
    const doorItem = A.corridorDoorLeaf(.080, .151);
    const doorPivot = new THREE.Group();
    const doorMesh = cutMesh(doorItem, { backCol: '#1b3e42' });
    doorPivot.add(doorMesh);
    doorPivot.position.set(-.040, 0, .0015);
    ex.corridorWall.m.add(doorPivot);
    ex.door = doorPivot;
  }
  popper(L, 1, S, A.corridorPillar(.048, .185), -.168, 0, .072, { d: dz(.072), dir: -1, ry: .32 });
  popper(L, 1, S, A.corridorPillar(.048, .185), .168, 0, .072, { d: dz(.072), dir: -1, ry: -.32 });
  popper(L, 1, S, A.corridorFrame(.055, .075, 230), -.125, .048, .105, { d: dz(.105), dir: -1, ry: .45 });
  popper(L, 1, S, A.corridorFrame(.055, .075, 235), .125, .048, .105, { d: dz(.105), dir: -1, ry: -.45 });

  // ===== Spread 2: Unfinished Bedroom (Graphite on Cream) =====
  popper(L, 2, S, A.sketchWall(.39, .21), 0, 0, .022, { d: dz(.022), dir: -1, backCol: '#ebe3cf' });
  popper(L, 2, S, A.sketchShelf(.085, .108), -.145, 0, .062, { d: dz(.062), dir: -1, ry: .22, backCol: '#ebe3cf' });
  popper(L, 2, S, A.sketchBedBack(.165, .075), -.01, 0, .112, { d: dz(.112), dir: -1, backCol: '#ebe3cf' });
  popper(L, 2, S, A.sketchBedBlanketFront(.165, .054), -.01, 0, .122, { d: dz(.122) + .05, dir: -1, backCol: '#ebe3cf' });

  return { L, ex };
}

export function buildEntity() {
  const item = A.rawCardboardFigure(.064, .156);
  const g = new THREE.Group();
  const m = cutMesh(item, { backCol: '#7f786f' });
  g.add(m);

  // Tiny crimson eye glints so the red accent reads even when the desk lamp flickers off
  const eyeGeo = new THREE.CircleGeometry(.0014, 12);
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ff232d' });
  const eL = new THREE.Mesh(eyeGeo, eyeMat);
  const eR = new THREE.Mesh(eyeGeo, eyeMat);
  eL.position.set(-.0036, .137, .0006);
  eR.position.set(.0042, .138, .0006);
  g.add(eL, eR);
  return g;
}

export function updatePops(L, t) {
  for (const r of L) {
    const k = riseOf(r, t);
    r.g.visible = k > .002;
    if (!r.g.visible) continue;
    r.g.rotation.x = r.dir * (Math.PI / 2) * (1 - k);
    if (r.sway) r.m.rotation.z = Math.sin(t * 1.6 + r.ph) * r.sway * k;
  }
}
