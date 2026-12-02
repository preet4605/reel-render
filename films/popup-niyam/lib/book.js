// Adapted from Lemo-Opuscar (styles/paper-popup/demo/book.js)
// Copyright (c) 2026 SecondFirst Pty Ltd, trading as LemoLab — MIT License
import * as THREE from 'three';
import { cv } from './paper.js';
import { mulberry } from './lib.js';

export const BW = 0.44, BD = 0.30;
export const BT = 0.0035, HB = 0.014;
export const PG = BT + HB;

export function texOf(c, o = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  return t;
}

function edgeCanvas() {
  const c = cv(512, 64), x = c.getContext('2d');
  x.fillStyle = '#e7ddc8';
  x.fillRect(0, 0, 512, 64);
  const R = mulberry(9);
  for (let i = 0; i < 64; i += 1.3) {
    x.fillStyle = `rgba(120,100,78,${.10 + R() * .18})`;
    x.fillRect(0, i, 512, .6);
  }
  return c;
}

function gutter(g, axis) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const d = axis === 'z' ? p.getZ(i) : p.getY(i);
    const dip = -.0045 * Math.exp(-d / .012);
    if (axis === 'z') p.setY(i, p.getY(i) + dip);
    else p.setZ(i, p.getZ(i) + dip);
  }
  g.computeVertexNormals();
}

export function makeBook(cover, { clothCol = '#2a1d2d' } = {}) {
  const root = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: clothCol, roughness: .85 });
  const edge = texOf(edgeCanvas());
  edge.wrapS = edge.wrapT = THREE.RepeatWrapping;
  const edgeMat = new THREE.MeshStandardMaterial({ map: edge, roughness: .95 });
  const pageTop = new THREE.MeshStandardMaterial({ color: '#ece2cd', roughness: .95 });

  const lb = new THREE.Mesh(new THREE.BoxGeometry(BW + .012, BT, BD + .006), cloth);
  lb.position.set(0, BT / 2, BD / 2 + .002);
  const lp = new THREE.Mesh(new THREE.BoxGeometry(BW, HB, BD - .002), [edgeMat, edgeMat, pageTop, pageTop, edgeMat, edgeMat]);
  lp.position.set(0, BT + HB / 2, BD / 2);
  for (const m of [lb, lp]) { m.castShadow = m.receiveShadow = true; root.add(m); }

  const spine = new THREE.Mesh(new THREE.CylinderGeometry(PG, PG, BW + .012, 24, 1, false, Math.PI, Math.PI), cloth);
  spine.rotation.z = Math.PI / 2;
  spine.position.set(0, PG, -.001);
  spine.castShadow = true;
  root.add(spine);

  const hinge = new THREE.Group();
  hinge.position.set(0, PG, 0);
  root.add(hinge);
  const upper = new THREE.Group();
  hinge.add(upper);
  const open = new THREE.Group();
  open.rotation.x = Math.PI / 2;
  upper.add(open);

  const up = new THREE.Mesh(new THREE.BoxGeometry(BW, BD - .002, HB), [edgeMat, edgeMat, edgeMat, edgeMat, pageTop, pageTop]);
  up.position.set(0, BD / 2, -HB / 2);
  const ub = new THREE.Mesh(new THREE.BoxGeometry(BW + .012, BD + .006, BT), cloth);
  ub.position.set(0, BD / 2 + .002, -HB - BT / 2);

  const coverTex = texOf(cover.c), mr = texOf(cover.m, { linear: true });
  const coverMat = new THREE.MeshStandardMaterial({ map: coverTex, roughnessMap: mr, metalnessMap: mr, roughness: 1, metalness: 1 });
  const cp = new THREE.Mesh(new THREE.PlaneGeometry(BW + .008, BD + .002), coverMat);
  cp.rotation.x = Math.PI;
  cp.position.set(0, BD / 2 + .002, -HB - BT - .0003);
  for (const m of [up, ub, cp]) { m.castShadow = m.receiveShadow = true; open.add(m); }

  const groundGeo = new THREE.PlaneGeometry(BW - .006, BD - .004, 1, 30);
  groundGeo.rotateX(-Math.PI / 2);
  groundGeo.translate(0, 0, BD / 2);
  gutter(groundGeo, 'z');
  const groundMat = new THREE.MeshStandardMaterial({ roughness: .92, color: '#ffffff' });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.y = .0003;
  ground.receiveShadow = true;
  const stage = new THREE.Group();
  hinge.add(stage);
  stage.add(ground);

  const backGeo = new THREE.PlaneGeometry(BW - .006, BD - .004, 1, 30);
  backGeo.translate(0, BD / 2, 0);
  gutter(backGeo, 'y');
  const backMat = new THREE.MeshStandardMaterial({ roughness: .92, color: '#ffffff' });
  const back = new THREE.Mesh(backGeo, backMat);
  back.position.z = .0003;
  back.receiveShadow = true;
  open.add(back);
  const sky = new THREE.Group();
  open.add(sky);

  const NS = 40;
  const mkLeafGeo = () => new THREE.PlaneGeometry(BW - .008, 1, 1, NS);
  const lf = mkLeafGeo(), lb2 = mkLeafGeo();
  const leafFront = new THREE.Mesh(lf, new THREE.MeshStandardMaterial({ roughness: .92, side: THREE.FrontSide }));
  const leafBack = new THREE.Mesh(lb2, new THREE.MeshStandardMaterial({ roughness: .92, side: THREE.BackSide }));
  const uvF = lf.attributes.uv, uvB = lb2.attributes.uv;
  for (let i = 0; i < uvF.count; i++) uvB.setY(i, 1 - uvF.getY(i));
  uvB.needsUpdate = true;
  for (const m of [leafFront, leafBack]) {
    m.material.emissive = new THREE.Color(.22, .20, .19);
    m.castShadow = true;
    m.receiveShadow = true;
    m.visible = false;
    stage.add(m);
  }

  function setLeaf(u, bendAmt = .55) {
    const vis = u > 0 && u < 1;
    leafFront.visible = leafBack.visible = vis;
    if (!vis) return;
    const th = Math.PI / 2 * u, L = bendAmt * Math.sin(Math.PI * u);
    for (const g of [lf, lb2]) {
      const p = g.attributes.position;
      let zz = 0, yy = 0;
      const col = [];
      for (let iy = 0; iy <= NS; iy++) {
        const s = iy / NS;
        if (iy > 0) {
          const phi = th * (1 - L * (s - .5 / NS));
          zz += Math.cos(phi) * BD / NS;
          yy += Math.sin(phi) * BD / NS;
        }
        col.push([yy, zz]);
      }
      for (let iy = 0; iy <= NS; iy++) {
        for (let ix = 0; ix < 2; ix++) {
          const k = iy * 2 + ix;
          p.setY(k, col[iy][0] + .0009);
          p.setZ(k, col[iy][1]);
        }
      }
      p.needsUpdate = true;
      g.computeVertexNormals();
      g.computeBoundingSphere();
    }
  }

  function setOpen(th) { upper.rotation.x = -th; }
  return { root, hinge, upper, open, stage, sky, ground, back, groundMat, backMat, leafFront, leafBack, setLeaf, setOpen, coverMat };
}
