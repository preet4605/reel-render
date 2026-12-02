// Adapted from Lemo-Opuscar (styles/paper-popup/demo/cutmesh.js)
// Copyright (c) 2026 SecondFirst Pty Ltd, trading as LemoLab — MIT License
import * as THREE from 'three';
import { texOf } from './book.js';

const cache = new Map();
export function mats(tex, backCol = '#efe8da', o = {}) {
  const key = tex.uuid + backCol + (o.rough ?? .88) + (o.emissive ?? 0);
  if (cache.has(key)) return cache.get(key);
  const front = new THREE.MeshStandardMaterial({
    map: tex,
    alphaTest: .5,
    alphaToCoverage: true,
    roughness: o.rough ?? .88,
    side: THREE.FrontSide,
    ...(o.emissive ? { emissiveMap: tex, emissive: new THREE.Color('#ffffff'), emissiveIntensity: o.emissive } : {})
  });
  const back = new THREE.MeshStandardMaterial({
    map: tex,
    alphaTest: .5,
    alphaToCoverage: true,
    roughness: .92,
    side: THREE.BackSide
  });
  const bc = new THREE.Color(backCol);
  back.onBeforeCompile = s => {
    s.uniforms.backCol = { value: bc };
    s.fragmentShader = 'uniform vec3 backCol;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = backCol;');
  };
  back.customProgramCacheKey = () => 'paperback';
  const depth = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: tex,
    alphaTest: .5,
    side: THREE.DoubleSide
  });
  const r = { front, back, depth };
  cache.set(key, r);
  return r;
}

export function cutMesh(item, o = {}) {
  const tex = o.tex || texOf(item.c);
  const s = o.s ?? 1, w = item.w * s, h = item.h * s;
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(w / 2 - item.ax * w, item.ay * h - h / 2, 0);
  const m = mats(tex, o.backCol, o);
  const f = new THREE.Mesh(geo, m.front);
  const b = new THREE.Mesh(geo, m.back);
  f.castShadow = o.shadow ?? true;
  f.customDepthMaterial = m.depth;
  f.receiveShadow = o.receiveShadow ?? true;
  b.receiveShadow = o.receiveShadow ?? true;
  const g = new THREE.Group();
  g.add(f, b);
  g.userData = { w, h, tex, front: f, back: b };
  return g;
}

export function thread(len, col = '#6b5a4a') {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(.00022, .00022, len, 5),
    new THREE.MeshStandardMaterial({ color: col, roughness: .8 })
  );
  m.geometry.translate(0, len / 2, 0);
  m.castShadow = true;
  return m;
}
