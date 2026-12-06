/**
 * scene3d.mjs — Deterministic fake-3D perspective renderer for @napi-rs/canvas 2D contexts.
 * Right-handed meters: +x right, +y up, +z forward. Angles in degrees.
 * Primitives: addBox, addQuad, addPlane, addLine, addBillboard, addCard.
 *
 * Corridor example:
 *   import { createScene3D, addPlane, addBox, addCard, createCamera, lookAt, renderScene3D } from './scene3d.mjs';
 *   const scene = createScene3D({
 *     background: '#050608',
 *     fog: { color: '#050608', near: 2, far: 18 },
 *     ambient: 0.12,
 *     lights: [{ type: 'point', x: 0, y: 2.3, z: 6, color: '#ffaa66', intensity: 1.4, range: 7 }]
 *   });
 *   addPlane(scene, { x: 0, y: 0, z: 10, w: 3, d: 20, axis: 'y', color: '#2b2d32',
 *     stripes: { count: 14, color: '#1b1c20', width: 0.12 } });
 *   addPlane(scene, { x: 0, y: 2.6, z: 10, w: 3, d: 20, axis: 'y', color: '#1a1b1f' });
 *   addPlane(scene, { x: -1.5, y: 1.3, z: 10, w: 2.6, d: 20, axis: 'x', color: '#3a3532' });
 *   addPlane(scene, { x: 1.5, y: 1.3, z: 10, w: 2.6, d: 20, axis: 'x', color: '#3a3532' });
 *   addBox(scene, { x: 0, y: 0, z: 14, w: 1.2, h: 2.2, d: 0.6, color: '#5a1e1e' });
 *   const cam = lookAt(createCamera({ x: 0, y: 1.5, z: 0.5, fov: 62 }), { x: 0, y: 1.4, z: 14 });
 *   renderScene3D(ctx, scene, cam, width, height, t);
 */

import { createCanvas, Image } from '../engine/lib/canvas.mjs';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function clamp01(v) {
  if (!(v > 0)) return 0;
  return v >= 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function parseHexRgb(hex) {
  if (typeof hex !== 'string') return [0, 0, 0];
  let s = hex.startsWith('#') ? hex.slice(1) : hex;
  if (s.length === 3) {
    s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  }
  const n = parseInt(s.slice(0, 6), 16);
  if (Number.isNaN(n)) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHexRgb(r, g, b) {
  const cr = clamp(Math.round(r), 0, 255);
  const cg = clamp(Math.round(g), 0, 255);
  const cb = clamp(Math.round(b), 0, 255);
  return '#' + ((1 << 24) | (cr << 16) | (cg << 8) | cb).toString(16).slice(1);
}

/** Linearly blend two #rrggbb colors by t in [0, 1]. */
export function mixHex(a, b, t) {
  const [ar, ag, ab] = parseHexRgb(a);
  const [br, bg, bb] = parseHexRgb(b);
  const k = clamp01(t);
  return toHexRgb(ar + (br - ar) * k, ag + (bg - ag) * k, ab + (bb - ab) * k);
}

/** Multiply RGB channels of a hex color by factor and clamp to 0..255. */
export function shadeHex(hex, factor) {
  const [r, g, b] = parseHexRgb(hex);
  return toHexRgb(r * factor, g * factor, b * factor);
}

/** Create a perspective camera (angles in degrees, fov is vertical degrees). */
export function createCamera({
  x = 0,
  y = 1.6,
  z = 0,
  yaw = 0,
  pitch = 0,
  roll = 0,
  fov = 60,
  near = 0.05,
} = {}) {
  return { x, y, z, yaw, pitch, roll, fov, near };
}

/** Return a new camera with yaw and pitch set to face target {x, y, z}. */
export function lookAt(cam, target) {
  const dx = target.x - cam.x;
  const dy = target.y - cam.y;
  const dz = target.z - cam.z;
  const horiz = Math.hypot(dx, dz);
  const yaw = horiz > 1e-9 ? Math.atan2(dx, dz) * RAD_TO_DEG : (cam.yaw ?? 0);
  const pitch = (horiz > 1e-9 || Math.abs(dy) > 1e-9)
    ? Math.atan2(dy, horiz) * RAD_TO_DEG
    : (cam.pitch ?? 0);
  return {
    x: cam.x,
    y: cam.y,
    z: cam.z,
    yaw,
    pitch,
    roll: cam.roll ?? 0,
    fov: cam.fov ?? 60,
    near: cam.near ?? 0.05,
  };
}

function applyCubicEase(u, ease) {
  if (ease === 'linear') return u;
  if (ease === 'in') return u * u * u;
  if (ease === 'out') {
    const inv = 1 - u;
    return 1 - inv * inv * inv;
  }
  // Default 'inOut' cubic
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) * 0.5;
}

/** Interpolate a camera along sorted keyframes {t, x,y,z,yaw,pitch,roll,fov, ease}. */
export function cameraPath(keys, t) {
  if (!keys || keys.length === 0) return createCamera();

  const resolved = new Array(keys.length);
  let prev = createCamera();
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    prev = {
      t: k.t,
      x: k.x ?? prev.x,
      y: k.y ?? prev.y,
      z: k.z ?? prev.z,
      yaw: k.yaw ?? prev.yaw,
      pitch: k.pitch ?? prev.pitch,
      roll: k.roll ?? prev.roll,
      fov: k.fov ?? prev.fov,
      near: k.near ?? prev.near,
      ease: k.ease ?? 'inOut',
    };
    resolved[i] = prev;
  }

  if (t <= resolved[0].t) {
    const k = resolved[0];
    return { x: k.x, y: k.y, z: k.z, yaw: k.yaw, pitch: k.pitch, roll: k.roll, fov: k.fov, near: k.near };
  }
  const last = resolved[resolved.length - 1];
  if (t >= last.t) {
    return { x: last.x, y: last.y, z: last.z, yaw: last.yaw, pitch: last.pitch, roll: last.roll, fov: last.fov, near: last.near };
  }

  for (let i = 1; i < resolved.length; i++) {
    const k1 = resolved[i];
    if (t <= k1.t) {
      const k0 = resolved[i - 1];
      const span = k1.t - k0.t;
      if (span <= 0) {
        return { x: k1.x, y: k1.y, z: k1.z, yaw: k1.yaw, pitch: k1.pitch, roll: k1.roll, fov: k1.fov, near: k1.near };
      }
      const e = applyCubicEase(clamp01((t - k0.t) / span), k1.ease);
      return {
        x: lerp(k0.x, k1.x, e),
        y: lerp(k0.y, k1.y, e),
        z: lerp(k0.z, k1.z, e),
        yaw: lerp(k0.yaw, k1.yaw, e),
        pitch: lerp(k0.pitch, k1.pitch, e),
        roll: lerp(k0.roll, k1.roll, e),
        fov: lerp(k0.fov, k1.fov, e),
        near: lerp(k0.near, k1.near, e),
      };
    }
  }
  return { x: last.x, y: last.y, z: last.z, yaw: last.yaw, pitch: last.pitch, roll: last.roll, fov: last.fov, near: last.near };
}

function seedPhase(seed, idx) {
  let h = (Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b) + Math.imul(idx | 0, 0xc2b2ae35)) | 0;
  h = Math.imul(h ^ (h >>> 13), 0x27d4eb2d);
  return (((h ^ (h >>> 15)) >>> 0) / 4294967296) * Math.PI * 2;
}

function deterministicShake(t, seed, channel) {
  const base = channel * 3;
  const s1 = Math.sin(t * 1.73 + seedPhase(seed, base));
  const s2 = Math.sin(t * 3.17 + seedPhase(seed, base + 1));
  const s3 = Math.sin(t * 5.71 + seedPhase(seed, base + 2));
  return s1 * 0.5 + s2 * 0.32 + s3 * 0.18;
}

/** Add deterministic handheld camera shake within ±0.02*amount m and ±0.6*amount deg. */
export function handheld(cam, t, { amount = 1, seed = 1 } = {}) {
  const posAmp = 0.02 * amount;
  const angAmp = 0.6 * amount;
  return {
    x: cam.x + deterministicShake(t, seed, 0) * posAmp,
    y: cam.y + deterministicShake(t, seed, 1) * posAmp,
    z: cam.z + deterministicShake(t, seed, 2) * posAmp,
    yaw: (cam.yaw ?? 0) + deterministicShake(t, seed, 3) * angAmp,
    pitch: (cam.pitch ?? 0) + deterministicShake(t, seed, 4) * angAmp,
    roll: (cam.roll ?? 0) + deterministicShake(t, seed, 5) * angAmp,
    fov: cam.fov ?? 60,
    near: cam.near ?? 0.05,
  };
}

function buildCameraBasis(cam) {
  const yaw = (cam.yaw ?? 0) * DEG_TO_RAD;
  const pitch = (cam.pitch ?? 0) * DEG_TO_RAD;
  const roll = (cam.roll ?? 0) * DEG_TO_RAD;

  const sy = Math.sin(yaw);
  const cy = Math.cos(yaw);
  const sp = Math.sin(pitch);
  const cp = Math.cos(pitch);
  const sr = Math.sin(roll);
  const cr = Math.cos(roll);

  // Forward (+z at 0,0,0), right0 (+x), up0 (+y)
  const fx = sy * cp;
  const fy = sp;
  const fz = cy * cp;

  const r0x = cy;
  const r0y = 0;
  const r0z = -sy;

  const u0x = -sy * sp;
  const u0y = cp;
  const u0z = -cy * sp;

  const rx = r0x * cr - u0x * sr;
  const ry = r0y * cr - u0y * sr;
  const rz = r0z * cr - u0z * sr;

  const ux = r0x * sr + u0x * cr;
  const uy = r0y * sr + u0y * cr;
  const uz = r0z * sr + u0z * cr;

  return { cx: cam.x, cy: cam.y, cz: cam.z, rx, ry, rz, ux, uy, uz, fx, fy, fz };
}

function computeFocal(cam, h) {
  const rawFov = cam.fov ?? 60;
  const fov = Number.isFinite(rawFov) ? clamp(rawFov, 1, 179) : 60;
  return (h * 0.5) / Math.tan(fov * 0.5 * DEG_TO_RAD);
}

function worldToCamXYZ(b, px, py, pz, out, off) {
  const dx = px - b.cx;
  const dy = py - b.cy;
  const dz = pz - b.cz;
  out[off] = dx * b.rx + dy * b.ry + dz * b.rz;
  out[off + 1] = dx * b.ux + dy * b.uy + dz * b.uz;
  out[off + 2] = dx * b.fx + dy * b.fy + dz * b.fz;
}

function projectCamXYZ(vx, vy, vz, focal, halfW, halfH, out, off) {
  const s = focal / vz;
  out[off] = halfW + vx * s;
  out[off + 1] = halfH - vy * s;
  return s;
}

const TMP_CAM = new Float64Array(3);
const TMP_SCR = new Float64Array(2);

/** Transform a world point {x, y, z} into camera space {x, y, z} (z = forward depth). */
export function worldToCamera(cam, p) {
  const b = buildCameraBasis(cam);
  worldToCamXYZ(b, p.x, p.y, p.z, TMP_CAM, 0);
  return { x: TMP_CAM[0], y: TMP_CAM[1], z: TMP_CAM[2] };
}

/** Project a world point to pixel {x, y, depth, scale} or null when depth < cam.near. */
export function project(cam, p, w, h) {
  const cp = worldToCamera(cam, p);
  const near = cam.near ?? 0.05;
  if (cp.z < near) return null;
  const focal = computeFocal(cam, h);
  const scale = projectCamXYZ(cp.x, cp.y, cp.z, focal, w * 0.5, h * 0.5, TMP_SCR, 0);
  return {
    x: TMP_SCR[0],
    y: TMP_SCR[1],
    depth: cp.z,
    scale,
  };
}

/** Create a 3D scene container with background, optional fog, ambient, and lights. */
export function createScene3D({
  background = '#000000',
  fog = null,
  ambient = 0.2,
  lights = [],
} = {}) {
  let fogNorm = null;
  if (fog) {
    const [fr, fg, fb] = parseHexRgb(fog.color ?? '#000000');
    fogNorm = {
      color: fog.color ?? '#000000',
      near: fog.near ?? 1,
      far: fog.far ?? 20,
      r: fr,
      g: fg,
      b: fb,
    };
  }

  const parsedLights = [];
  for (let i = 0; i < lights.length; i++) {
    const l = lights[i];
    const [lr, lg, lb] = parseHexRgb(l.color ?? '#ffffff');
    const intensity = l.intensity ?? 1;
    if (l.type === 'dir') {
      const d = l.dir ?? [0, -1, 0];
      const len = Math.hypot(d[0], d[1], d[2]) || 1;
      parsedLights.push({
        type: 'dir',
        ndx: -d[0] / len,
        ndy: -d[1] / len,
        ndz: -d[2] / len,
        intensity,
        r1: lr / 255,
        g1: lg / 255,
        b1: lb / 255,
        lum: (0.299 * lr + 0.587 * lg + 0.114 * lb) / 255,
      });
    } else {
      const range = l.range ?? 8;
      parsedLights.push({
        type: 'point',
        x: l.x ?? 0,
        y: l.y ?? 0,
        z: l.z ?? 0,
        intensity,
        rangeSq: range > 1e-6 ? range * range : 1e-12,
        r1: lr / 255,
        g1: lg / 255,
        b1: lb / 255,
        lum: (0.299 * lr + 0.587 * lg + 0.114 * lb) / 255,
      });
    }
  }

  return {
    background,
    fog: fogNorm,
    ambient,
    lights: parsedLights,
    faces: [],
    lines: [],
    billboards: [],
    cards: [],
  };
}

function makeFace(pts, color, emissive, doubleSided, normalOverride = null) {
  const [r, g, b] = parseHexRgb(color);
  const p0 = pts[0];
  const p1 = pts[1];
  const p2 = pts[2];
  let nx, ny, nz;
  if (normalOverride) {
    nx = normalOverride.x;
    ny = normalOverride.y;
    nz = normalOverride.z;
  } else {
    const ax = p1.x - p0.x, ay = p1.y - p0.y, az = p1.z - p0.z;
    const bx = p2.x - p0.x, by = p2.y - p0.y, bz = p2.z - p0.z;
    nx = ay * bz - az * by;
    ny = az * bx - ax * bz;
    nz = ax * by - ay * bx;
    let len = Math.hypot(nx, ny, nz);
    if (len < 1e-9 && pts.length >= 4) {
      const p3 = pts[3];
      const cx = p3.x - p0.x, cy = p3.y - p0.y, cz = p3.z - p0.z;
      nx = by * cz - bz * cy;
      ny = bz * cx - bx * cz;
      nz = bx * cy - by * cx;
      len = Math.hypot(nx, ny, nz);
    }
    if (len > 1e-9) {
      nx /= len;
      ny /= len;
      nz /= len;
    } else {
      nx = 0;
      ny = 1;
      nz = 0;
    }
  }

  let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < pts.length; i++) {
    cx += pts[i].x;
    cy += pts[i].y;
    cz += pts[i].z;
  }
  const inv = 1 / pts.length;

  return {
    pts,
    nx,
    ny,
    nz,
    cx: cx * inv,
    cy: cy * inv,
    cz: cz * inv,
    r,
    g,
    b,
    emissive: emissive ?? 0,
    doubleSided: Boolean(doubleSided),
  };
}

/** Add an axis-aligned or Y-rotated box centered on its bottom face at (x, y, z). */
export function addBox(scene, {
  x = 0,
  y = 0,
  z = 0,
  w = 1,
  h = 1,
  d = 1,
  rotY = 0,
  color = '#888888',
  faceColors = null,
  emissive = 0,
  id,
} = {}) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const rad = rotY * DEG_TO_RAD;
  const sinA = Math.sin(rad);
  const cosA = Math.cos(rad);

  const xf = (lx, ly, lz) => ({
    x: x + lx * cosA + lz * sinA,
    y: y + ly,
    z: z - lx * sinA + lz * cosA,
  });

  const c000 = xf(-hw, 0, -hd);
  const c100 = xf(hw, 0, -hd);
  const c010 = xf(-hw, h, -hd);
  const c110 = xf(hw, h, -hd);
  const c001 = xf(-hw, 0, hd);
  const c101 = xf(hw, 0, hd);
  const c011 = xf(-hw, h, hd);
  const c111 = xf(hw, h, hd);

  const fc = faceColors || {};
  const faces = [
    makeFace([c000, c010, c110, c100], fc.front ?? color, emissive, false, { x: -sinA, y: 0, z: -cosA }),
    makeFace([c101, c111, c011, c001], fc.back ?? color, emissive, false, { x: sinA, y: 0, z: cosA }),
    makeFace([c001, c011, c010, c000], fc.left ?? color, emissive, false, { x: -cosA, y: 0, z: sinA }),
    makeFace([c100, c110, c111, c101], fc.right ?? color, emissive, false, { x: cosA, y: 0, z: -sinA }),
    makeFace([c010, c011, c111, c110], fc.top ?? color, emissive, false, { x: 0, y: 1, z: 0 }),
    makeFace([c001, c000, c100, c101], fc.bottom ?? color, emissive, false, { x: 0, y: -1, z: 0 }),
  ];

  for (let i = 0; i < faces.length; i++) scene.faces.push(faces[i]);
  return { type: 'box', id, faces };
}

/** Add a 4-point quad in world space (double-sided by default). */
export function addQuad(scene, {
  points,
  color = '#888888',
  emissive = 0,
  doubleSided = true,
  id,
} = {}) {
  const pts = points.map((p) => ({ x: p.x, y: p.y, z: p.z }));
  const face = makeFace(pts, color, emissive, doubleSided);
  scene.faces.push(face);
  return { type: 'quad', id, faces: [face] };
}

/** Add a double-sided rectangular plane along axis 'y' | 'x' | 'z', with optional stripes along d. */
export function addPlane(scene, {
  x = 0,
  y = 0,
  z = 0,
  w = 1,
  d = 1,
  axis = 'y',
  color = '#666666',
  emissive = 0,
  stripes = null,
  id,
} = {}) {
  const hw = w * 0.5;
  const hd = d * 0.5;

  function stripQuad(v0, v1) {
    if (axis === 'y') {
      return [
        { x: x - hw, y, z: z + v0 },
        { x: x - hw, y, z: z + v1 },
        { x: x + hw, y, z: z + v1 },
        { x: x + hw, y, z: z + v0 },
      ];
    }
    if (axis === 'x') {
      return [
        { x, y: y - hw, z: z + v0 },
        { x, y: y + hw, z: z + v0 },
        { x, y: y + hw, z: z + v1 },
        { x, y: y - hw, z: z + v1 },
      ];
    }
    // axis === 'z'
    return [
      { x: x - hw, y: y + v0, z },
      { x: x - hw, y: y + v1, z },
      { x: x + hw, y: y + v1, z },
      { x: x + hw, y: y + v0, z },
    ];
  }

  const normal = axis === 'y'
    ? { x: 0, y: 1, z: 0 }
    : axis === 'x'
      ? { x: 1, y: 0, z: 0 }
      : { x: 0, y: 0, z: 1 };

  const faces = [];

  if (stripes && stripes.count > 0) {
    const count = Math.max(1, Math.floor(stripes.count));
    const swRatio = clamp01(stripes.width ?? 0.15);
    const sColor = stripes.color ?? color;
    const step = d / count;
    const sw = step * swRatio;
    let cursor = -hd;

    for (let i = 0; i < count; i++) {
      const cellCenter = -hd + (i + 0.5) * step;
      const s0 = cellCenter - sw * 0.5;
      const s1 = cellCenter + sw * 0.5;
      if (s0 > cursor + 1e-6) {
        faces.push(makeFace(stripQuad(cursor, s0), color, emissive, true, normal));
      }
      if (s1 > s0 + 1e-6) {
        faces.push(makeFace(stripQuad(s0, s1), sColor, emissive, true, normal));
      }
      cursor = s1;
    }
    if (hd > cursor + 1e-6) {
      faces.push(makeFace(stripQuad(cursor, hd), color, emissive, true, normal));
    }
  } else {
    // Subdivide large planes along d so point lighting and fog vary across depth
    const segs = d > 2.5 ? Math.min(10, Math.ceil(d / 2)) : 1;
    const step = d / segs;
    for (let i = 0; i < segs; i++) {
      const v0 = -hd + i * step;
      const v1 = i === segs - 1 ? hd : v0 + step;
      faces.push(makeFace(stripQuad(v0, v1), color, emissive, true, normal));
    }
  }

  for (let i = 0; i < faces.length; i++) scene.faces.push(faces[i]);
  return { type: 'plane', id, faces };
}

/** Add a 3D line segment shaded by fog only. */
export function addLine(scene, {
  a,
  b,
  color = '#ffffff',
  width = 2,
} = {}) {
  const [r, g, bCol] = parseHexRgb(color);
  const item = {
    type: 'line',
    ax: a.x, ay: a.y, az: a.z,
    bx: b.x, by: b.y, bz: b.z,
    r, g, b: bCol,
    width,
  };
  scene.lines.push(item);
  return item;
}

/** Add a camera-facing billboard anchored at bottom-center world point {x, y, z}. */
export function addBillboard(scene, {
  x = 0,
  y = 0,
  z = 0,
  w = 1,
  h = 1,
  draw,
  id,
} = {}) {
  const item = { type: 'billboard', x, y, z, w, h, draw, id };
  scene.billboards.push(item);
  return item;
}

/** Add a textured, mutable 3D quad card defined by 4 world points [TL, TR, BR, BL]. */
export function addCard(scene, {
  points,
  image = null,
  back = '#efe6d6',
  subdiv = 4,
  emissive = 0,
  lit = true,
  alpha = 1,
  visible = true,
  id,
} = {}) {
  const pts = points
    ? points.map((p) => ({ x: p.x, y: p.y, z: p.z }))
    : [
        { x: -0.5, y: 1, z: 0 },
        { x: 0.5, y: 1, z: 0 },
        { x: 0.5, y: 0, z: 0 },
        { x: -0.5, y: 0, z: 0 },
      ];
  const card = {
    type: 'card',
    id,
    points: pts,
    image,
    back,
    subdiv,
    emissive,
    lit,
    alpha,
    visible,
    _cache: null,
  };
  scene.cards.push(card);
  return card;
}

function pickCardLayerDim(span, maxDim) {
  if (!(maxDim > 0)) return 8;
  if (!(span > 0)) return Math.min(32, maxDim);
  const s = Math.ceil(span / 32) * 32;
  return Math.min(maxDim, Math.max(32, s));
}

function hasOnlyPartialAlpha(data) {
  let hasNonZero = false;
  for (let i = 3; i < data.length; i += 4) {
    const a = data[i];
    if (a >= 250) return false;
    if (a > 0) hasNonZero = true;
  }
  return hasNonZero;
}

function getShadedCardLayer(card, srcImg, backHex, lw, lh, mr, mg, mb, fog, fogF) {
  const mrQ = Math.round(clamp(mr, 0, 8) * 255);
  const mgQ = Math.round(clamp(mg, 0, 8) * 255);
  const mbQ = Math.round(clamp(mb, 0, 8) * 255);
  const fogQ = fog && fogF > 0 ? Math.round(clamp01(fogF) * 255) : 0;
  const fogR = fog ? fog.r : 0;
  const fogG = fog ? fog.g : 0;
  const fogB = fog ? fog.b : 0;
  const fogKey = fogQ > 0 ? ((fogR << 16) | (fogG << 8) | fogB) : 0;

  const c = card._cache;
  if (
    c &&
    c.srcRef === srcImg &&
    c.backHex === backHex &&
    c.lw === lw &&
    c.lh === lh &&
    c.mrQ === mrQ &&
    c.mgQ === mgQ &&
    c.mbQ === mbQ &&
    c.fogQ === fogQ &&
    c.fogKey === fogKey
  ) {
    return { img: c.layer, partialAlpha: c.partialAlpha };
  }

  // Fast path: already an Image with no lighting/fog change and full size
  if (
    !backHex &&
    srcImg instanceof Image &&
    srcImg.complete &&
    lw === srcImg.width &&
    lh === srcImg.height &&
    mrQ === 255 &&
    mgQ === 255 &&
    mbQ === 255 &&
    fogQ === 0
  ) {
    card._cache = {
      srcRef: srcImg,
      backHex,
      lw,
      lh,
      mrQ,
      mgQ,
      mbQ,
      fogQ,
      fogKey,
      layer: srcImg,
      canvas: c?.canvas ?? null,
      partialAlpha: false,
    };
    return { img: srcImg, partialAlpha: false };
  }

  let layerCanvas = c && c.canvas && c.canvas.width === lw && c.canvas.height === lh
    ? c.canvas
    : createCanvas(lw, lh);
  const lctx = layerCanvas.getContext('2d');
  lctx.globalCompositeOperation = 'source-over';
  lctx.globalAlpha = 1;
  lctx.clearRect(0, 0, lw, lh);

  const mrF = mrQ / 255;
  const mgF = mgQ / 255;
  const mbF = mbQ / 255;
  const f = fogQ / 255;
  let partialAlpha = false;

  if (backHex !== null) {
    const [hr, hg, hb] = parseHexRgb(backHex);
    let r = clamp(hr * mrF, 0, 255);
    let g = clamp(hg * mgF, 0, 255);
    let bl = clamp(hb * mbF, 0, 255);
    if (f > 0) {
      r += (fogR - r) * f;
      g += (fogG - g) * f;
      bl += (fogB - bl) * f;
    }
    const ri = (r + 0.5) | 0;
    const gi = (g + 0.5) | 0;
    const bi = (bl + 0.5) | 0;

    if (srcImg) {
      lctx.drawImage(srcImg, 0, 0, lw, lh);
      const imgData = lctx.getImageData(0, 0, lw, lh);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        data[i] = ri;
        data[i + 1] = gi;
        data[i + 2] = bi;
      }
      partialAlpha = hasOnlyPartialAlpha(data);
      lctx.putImageData(imgData, 0, 0);
    } else {
      lctx.fillStyle = `rgb(${ri},${gi},${bi})`;
      lctx.fillRect(0, 0, lw, lh);
    }
  } else {
    lctx.drawImage(srcImg, 0, 0, lw, lh);
    const imgData = lctx.getImageData(0, 0, lw, lh);
    const data = imgData.data;
    if (mrQ !== 255 || mgQ !== 255 || mbQ !== 255 || fogQ > 0) {
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        let r = data[i] * mrF;
        let g = data[i + 1] * mgF;
        let bl = data[i + 2] * mbF;
        if (r > 255) r = 255;
        if (g > 255) g = 255;
        if (bl > 255) bl = 255;
        if (f > 0) {
          r += (fogR - r) * f;
          g += (fogG - g) * f;
          bl += (fogB - bl) * f;
        }
        data[i] = (r + 0.5) | 0;
        data[i + 1] = (g + 0.5) | 0;
        data[i + 2] = (bl + 0.5) | 0;
      }
      lctx.putImageData(imgData, 0, 0);
    }
    partialAlpha = hasOnlyPartialAlpha(data);
  }

  card._cache = {
    srcRef: srcImg,
    backHex,
    lw,
    lh,
    mrQ,
    mgQ,
    mbQ,
    fogQ,
    fogKey,
    layer: layerCanvas,
    canvas: layerCanvas,
    partialAlpha,
  };
  return { img: layerCanvas, partialAlpha };
}

function computeScalarLightAt(scene, px, py, pz, b) {
  let lum = scene.ambient;
  const lights = scene.lights;
  // Camera-facing normal for billboard point/dir light modulation
  const nx = -b.fx, ny = -b.fy, nz = -b.fz;
  for (let i = 0; i < lights.length; i++) {
    const l = lights[i];
    if (l.type === 'dir') {
      const ndotl = nx * l.ndx + ny * l.ndy + nz * l.ndz;
      if (ndotl > 0) lum += ndotl * l.intensity * l.lum;
    } else {
      const lx = l.x - px;
      const ly = l.y - py;
      const lz = l.z - pz;
      const distSq = lx * lx + ly * ly + lz * lz;
      const att = l.intensity / (1 + distSq / l.rangeSq);
      lum += att * l.lum;
    }
  }
  return clamp01(lum);
}

const TMP_LIGHT = new Float64Array(3);

function computeLighting(scene, px, py, pz, nx, ny, nz, out) {
  let lr = scene.ambient;
  let lg = scene.ambient;
  let lb = scene.ambient;
  const lights = scene.lights;

  for (let i = 0; i < lights.length; i++) {
    const l = lights[i];
    if (l.type === 'dir') {
      const ndotl = nx * l.ndx + ny * l.ndy + nz * l.ndz;
      if (ndotl > 0) {
        const c = ndotl * l.intensity;
        lr += c * l.r1;
        lg += c * l.g1;
        lb += c * l.b1;
      }
    } else {
      const lx = l.x - px;
      const ly = l.y - py;
      const lz = l.z - pz;
      const distSq = lx * lx + ly * ly + lz * lz;
      let ndotl;
      if (distSq > 1e-12) {
        const invDist = 1 / Math.sqrt(distSq);
        ndotl = (nx * lx + ny * ly + nz * lz) * invDist;
      } else {
        ndotl = 1;
      }
      if (ndotl > 0) {
        const c = (ndotl * l.intensity) / (1 + distSq / l.rangeSq);
        lr += c * l.r1;
        lg += c * l.g1;
        lb += c * l.b1;
      }
    }
  }
  out[0] = lr;
  out[1] = lg;
  out[2] = lb;
}

function computeFogFactor(fog, depth) {
  if (!fog) return 0;
  const span = fog.far - fog.near;
  const f = span > 1e-9 ? (depth - fog.near) / span : (depth >= fog.near ? 1 : 0);
  return clamp01(f);
}

function computeFaceColor(scene, face, b, avgDepth) {
  let nx = face.nx;
  let ny = face.ny;
  let nz = face.nz;
  if (face.doubleSided) {
    const toCamX = b.cx - face.cx;
    const toCamY = b.cy - face.cy;
    const toCamZ = b.cz - face.cz;
    if (nx * toCamX + ny * toCamY + nz * toCamZ < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
  }

  computeLighting(scene, face.cx, face.cy, face.cz, nx, ny, nz, TMP_LIGHT);
  const em = face.emissive;
  let r = face.r * (TMP_LIGHT[0] + em);
  let g = face.g * (TMP_LIGHT[1] + em);
  let bl = face.b * (TMP_LIGHT[2] + em);
  if (r > 255) r = 255; else if (r < 0) r = 0;
  if (g > 255) g = 255; else if (g < 0) g = 0;
  if (bl > 255) bl = 255; else if (bl < 0) bl = 0;

  const fog = scene.fog;
  if (fog) {
    const f = computeFogFactor(fog, avgDepth);
    if (f > 0) {
      r += (fog.r - r) * f;
      g += (fog.g - g) * f;
      bl += (fog.b - bl) * f;
    }
  }

  return `rgb(${(r + 0.5) | 0},${(g + 0.5) | 0},${(bl + 0.5) | 0})`;
}

// Reusable scratch buffers for camera-space face transformation & near-plane clipping
let SCRATCH_CAM = new Float64Array(48);  // grows dynamically as needed (vertices * 3)
let SCRATCH_CLIP = new Float64Array(48); // grows dynamically as needed (vertices * 3)
let CARD_GRID_CAM = new Float64Array(256 * 3);
let CARD_GRID_SCR = new Float64Array(256 * 2);
let CARD_SCRATCH_CANVAS = null;
let CARD_SCRATCH_CTX = null;

function getCardScratch(w, h) {
  const tw = Math.max(1, Math.ceil(w));
  const th = Math.max(1, Math.ceil(h));
  if (!CARD_SCRATCH_CANVAS || CARD_SCRATCH_CANVAS.width < tw || CARD_SCRATCH_CANVAS.height < th) {
    const nw = Math.max(tw, CARD_SCRATCH_CANVAS ? CARD_SCRATCH_CANVAS.width : 0);
    const nh = Math.max(th, CARD_SCRATCH_CANVAS ? CARD_SCRATCH_CANVAS.height : 0);
    CARD_SCRATCH_CANVAS = createCanvas(nw, nh);
    CARD_SCRATCH_CTX = CARD_SCRATCH_CANVAS.getContext('2d');
  }
  return { canvas: CARD_SCRATCH_CANVAS, ctx: CARD_SCRATCH_CTX };
}

function buildCardTriGeom(w, h, i0, i1, i2, u0, v0, u1, v1, u2, v2, near) {
  const z0 = CARD_GRID_CAM[i0 * 3 + 2];
  const z1 = CARD_GRID_CAM[i1 * 3 + 2];
  const z2 = CARD_GRID_CAM[i2 * 3 + 2];
  if (z0 < near || z1 < near || z2 < near) return null;

  const x0 = CARD_GRID_SCR[i0 * 2];
  const y0 = CARD_GRID_SCR[i0 * 2 + 1];
  const x1 = CARD_GRID_SCR[i1 * 2];
  const y1 = CARD_GRID_SCR[i1 * 2 + 1];
  const x2 = CARD_GRID_SCR[i2 * 2];
  const y2 = CARD_GRID_SCR[i2 * 2 + 1];

  const minX = x0 < x1 ? (x0 < x2 ? x0 : x2) : (x1 < x2 ? x1 : x2);
  const maxX = x0 > x1 ? (x0 > x2 ? x0 : x2) : (x1 > x2 ? x1 : x2);
  const minY = y0 < y1 ? (y0 < y2 ? y0 : y2) : (y1 < y2 ? y1 : y2);
  const maxY = y0 > y1 ? (y0 > y2 ? y0 : y2) : (y1 > y2 ? y1 : y2);
  if (maxX < -2 || minX > w + 2 || maxY < -2 || minY > h + 2) return null;

  const dx1 = x1 - x0;
  const dy1 = y1 - y0;
  const dx2 = x2 - x0;
  const dy2 = y2 - y0;
  if (Math.abs(dx1 * dy2 - dx2 * dy1) < 1e-4) return null;

  const du1 = u1 - u0;
  const dv1 = v1 - v0;
  const du2 = u2 - u0;
  const dv2 = v2 - v0;
  const det = du1 * dv2 - du2 * dv1;
  if (Math.abs(det) < 1e-9) return null;
  const invDet = 1 / det;

  const a = (dx1 * dv2 - dx2 * dv1) * invDet;
  const c = (du1 * dx2 - du2 * dx1) * invDet;
  const b = (dy1 * dv2 - dy2 * dv1) * invDet;
  const d = (du1 * dy2 - du2 * dy1) * invDet;
  const e = x0 - a * u0 - c * v0;
  const f = y0 - b * u0 - d * v0;

  return {
    depth: (z0 + z1 + z2) / 3,
    minX,
    maxX,
    minY,
    maxY,
    x0,
    y0,
    x1,
    y1,
    x2,
    y2,
    a,
    b,
    c,
    d,
    e,
    f,
  };
}

function edgeOutNormal(ax, ay, bx, by, cx, cy) {
  const ex = bx - ax;
  const ey = by - ay;
  const len = Math.hypot(ex, ey);
  if (len <= 1e-6) return [0, 0];
  let nx = -ey / len;
  let ny = ex / len;
  if (nx * (cx - ax) + ny * (cy - ay) > 0) {
    nx = -nx;
    ny = -ny;
  }
  return [nx, ny];
}

function traceExpandedTriBevel(ctx, x0, y0, x1, y1, x2, y2, pad) {
  const [n01x, n01y] = edgeOutNormal(x0, y0, x1, y1, x2, y2);
  const [n12x, n12y] = edgeOutNormal(x1, y1, x2, y2, x0, y0);
  const [n20x, n20y] = edgeOutNormal(x2, y2, x0, y0, x1, y1);
  ctx.beginPath();
  ctx.moveTo(x0 + n20x * pad, y0 + n20y * pad);
  ctx.lineTo(x0 + n01x * pad, y0 + n01y * pad);
  ctx.lineTo(x1 + n01x * pad, y1 + n01y * pad);
  ctx.lineTo(x1 + n12x * pad, y1 + n12y * pad);
  ctx.lineTo(x2 + n12x * pad, y2 + n12y * pad);
  ctx.lineTo(x2 + n20x * pad, y2 + n20y * pad);
  ctx.closePath();
}

/** Render a 3D scene onto a 2D canvas context. Returns {drawn, culled, clipped}. */
export function renderScene3D(ctx, scene, cam, w, h, t = 0) {
  const prevFill = ctx.fillStyle;
  const prevStroke = ctx.strokeStyle;
  const prevAlpha = ctx.globalAlpha;
  const prevComp = ctx.globalCompositeOperation;
  const prevFilter = ctx.filter;
  const prevLineWidth = ctx.lineWidth;
  const prevTransform = ctx.getTransform();
  ctx.save();
  try {
    if (typeof scene.background === 'function') {
      ctx.save();
      try {
        scene.background(ctx, w, h, t);
      } finally {
        ctx.restore();
      }
    } else if (typeof scene.background === 'string') {
      ctx.fillStyle = scene.background;
      ctx.fillRect(0, 0, w, h);
    }

    const b = buildCameraBasis(cam);
    const near = cam.near ?? 0.05;
    const px = w / 540;
    const halfW = w * 0.5;
    const halfH = h * 0.5;
    const focal = computeFocal(cam, h);

    let culled = 0;
    let clipped = 0;

    const faces = scene.faces;
    const drawList = [];
    // Flat buffer for projected polygon vertices [x0, y0, x1, y1, ...]
    let polyCoords = new Float64Array(Math.max(256, faces.length * 10));
    let polyLen = 0;

    const ensureCoords = (needed) => {
      if (polyLen + needed > polyCoords.length) {
        const next = new Float64Array(Math.max(polyCoords.length * 2, polyLen + needed));
        next.set(polyCoords.subarray(0, polyLen));
        polyCoords = next;
      }
    };

    for (let i = 0; i < faces.length; i++) {
      const face = faces[i];
      const pts = face.pts;
      const p0 = pts[0];

      if (!face.doubleSided) {
        const dot = face.nx * (p0.x - b.cx) + face.ny * (p0.y - b.cy) + face.nz * (p0.z - b.cz);
        if (dot >= 0) {
          culled++;
          continue;
        }
      }

      const nPts = pts.length;
      const neededCam = nPts * 3;
      if (neededCam > SCRATCH_CAM.length) {
        SCRATCH_CAM = new Float64Array(Math.max(SCRATCH_CAM.length * 2, neededCam));
      }

      let allIn = true;
      let allOut = true;

      for (let j = 0; j < nPts; j++) {
        const p = pts[j];
        const base = j * 3;
        worldToCamXYZ(b, p.x, p.y, p.z, SCRATCH_CAM, base);
        const cz = SCRATCH_CAM[base + 2];
        if (cz < near) allIn = false;
        else allOut = false;
      }

      if (allOut) {
        culled++;
        continue;
      }

      let vertBuf = SCRATCH_CAM;
      let vertCount = nPts;

      if (!allIn) {
        // Sutherland-Hodgman clip against camera z >= near
        const maxClip = (nPts * 2 + 2) * 3;
        if (maxClip > SCRATCH_CLIP.length) {
          SCRATCH_CLIP = new Float64Array(Math.max(SCRATCH_CLIP.length * 2, maxClip));
        }

        let outCount = 0;
        let prevIdx = (nPts - 1) * 3;
        let pxCam = SCRATCH_CAM[prevIdx];
        let pyCam = SCRATCH_CAM[prevIdx + 1];
        let pzCam = SCRATCH_CAM[prevIdx + 2];
        let prevIn = pzCam >= near;

        for (let j = 0; j < nPts; j++) {
          const curIdx = j * 3;
          const cx = SCRATCH_CAM[curIdx];
          const cy = SCRATCH_CAM[curIdx + 1];
          const cz = SCRATCH_CAM[curIdx + 2];
          const curIn = cz >= near;

          if (curIn) {
            if (!prevIn) {
              const k = (near - pzCam) / (cz - pzCam);
              const o = outCount * 3;
              SCRATCH_CLIP[o] = pxCam + (cx - pxCam) * k;
              SCRATCH_CLIP[o + 1] = pyCam + (cy - pyCam) * k;
              SCRATCH_CLIP[o + 2] = near;
              outCount++;
            }
            const o = outCount * 3;
            SCRATCH_CLIP[o] = cx;
            SCRATCH_CLIP[o + 1] = cy;
            SCRATCH_CLIP[o + 2] = cz;
            outCount++;
          } else if (prevIn) {
            const k = (near - pzCam) / (cz - pzCam);
            const o = outCount * 3;
            SCRATCH_CLIP[o] = pxCam + (cx - pxCam) * k;
            SCRATCH_CLIP[o + 1] = pyCam + (cy - pyCam) * k;
            SCRATCH_CLIP[o + 2] = near;
            outCount++;
          }

          pxCam = cx;
          pyCam = cy;
          pzCam = cz;
          prevIn = curIn;
        }

        if (outCount < 3) {
          culled++;
          continue;
        }
        clipped++;
        vertBuf = SCRATCH_CLIP;
        vertCount = outCount;
      }

      ensureCoords(vertCount * 2);
      const off = polyLen;
      let depthSum = 0;
      let minX = Infinity, maxX = -Infinity;
      let minY = Infinity, maxY = -Infinity;

      for (let j = 0; j < vertCount; j++) {
        const idx = j * 3;
        const vx = vertBuf[idx];
        const vy = vertBuf[idx + 1];
        const vz = vertBuf[idx + 2];
        depthSum += vz;
        projectCamXYZ(vx, vy, vz, focal, halfW, halfH, polyCoords, polyLen);
        const sx = polyCoords[polyLen];
        const sy = polyCoords[polyLen + 1];
        polyLen += 2;
        if (sx < minX) minX = sx;
        if (sx > maxX) maxX = sx;
        if (sy < minY) minY = sy;
        if (sy > maxY) maxY = sy;
      }

      if (maxX < -2 || minX > w + 2 || maxY < -2 || minY > h + 2) {
        polyLen = off;
        culled++;
        continue;
      }

      const avgDepth = depthSum / vertCount;
      const colorStr = computeFaceColor(scene, face, b, avgDepth);
      drawList.push({
        kind: 0,
        depth: avgDepth,
        order: drawList.length,
        off,
        count: vertCount,
        color: colorStr,
      });
    }

    // Lines
    const lines = scene.lines;
    const fog = scene.fog;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      worldToCamXYZ(b, line.ax, line.ay, line.az, TMP_CAM, 0);
      let ax = TMP_CAM[0], ay = TMP_CAM[1], az = TMP_CAM[2];
      worldToCamXYZ(b, line.bx, line.by, line.bz, TMP_CAM, 0);
      let bx = TMP_CAM[0], by = TMP_CAM[1], bz = TMP_CAM[2];

      if (az < near && bz < near) {
        culled++;
        continue;
      }
      if (az < near) {
        const k = (near - az) / (bz - az);
        ax = ax + (bx - ax) * k;
        ay = ay + (by - ay) * k;
        az = near;
        clipped++;
      } else if (bz < near) {
        const k = (near - bz) / (az - bz);
        bx = bx + (ax - bx) * k;
        by = by + (ay - by) * k;
        bz = near;
        clipped++;
      }

      const sa = projectCamXYZ(ax, ay, az, focal, halfW, halfH, TMP_SCR, 0);
      const lx0 = TMP_SCR[0], ly0 = TMP_SCR[1];
      const sb = projectCamXYZ(bx, by, bz, focal, halfW, halfH, TMP_SCR, 0);
      const lx1 = TMP_SCR[0], ly1 = TMP_SCR[1];
      const avgDepth = 0.5 * (az + bz);
      const pxWidth = Math.max(px, (line.width * px) / Math.max(1e-4, avgDepth));

      let r = line.r, g = line.g, bl = line.b;
      const f = computeFogFactor(fog, avgDepth);
      if (f > 0) {
        r += (fog.r - r) * f;
        g += (fog.g - g) * f;
        bl += (fog.b - bl) * f;
      }

      drawList.push({
        kind: 1,
        depth: avgDepth,
        order: drawList.length,
        x0: lx0,
        y0: ly0,
        x1: lx1,
        y1: ly1,
        pxWidth,
        color: `rgb(${(r + 0.5) | 0},${(g + 0.5) | 0},${(bl + 0.5) | 0})`,
      });
    }

    // Billboards
    const billboards = scene.billboards;
    for (let i = 0; i < billboards.length; i++) {
      const bb = billboards[i];
      worldToCamXYZ(b, bb.x, bb.y, bb.z, TMP_CAM, 0);
      const cz = TMP_CAM[2];
      if (cz < near) {
        culled++;
        continue;
      }
      const scale = projectCamXYZ(TMP_CAM[0], TMP_CAM[1], cz, focal, halfW, halfH, TMP_SCR, 0);
      const pxW = bb.w * scale;
      const pxH = bb.h * scale;
      const sx = TMP_SCR[0] - pxW * 0.5;
      const sy = TMP_SCR[1] - pxH;

      const fogFactor = computeFogFactor(fog, cz);
      const light = computeScalarLightAt(scene, bb.x, bb.y, bb.z, b);

      drawList.push({
        kind: 2,
        depth: cz,
        order: drawList.length,
        sx,
        sy,
        pxW,
        pxH,
        bb,
        info: { depth: cz, fog: fogFactor, light, t },
      });
    }

    // Cards
    const cards = scene.cards;
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      if (card.visible === false) {
        culled++;
        continue;
      }
      const cardAlpha = clamp01(card.alpha ?? 1);
      if (cardAlpha <= 0) {
        culled++;
        continue;
      }
      const pts = card.points;
      if (!pts || pts.length < 4) {
        culled++;
        continue;
      }
      const p00 = pts[0];
      const p10 = pts[1];
      const p11 = pts[2];
      const p01 = pts[3];

      const ax = p10.x - p00.x, ay = p10.y - p00.y, az = p10.z - p00.z;
      const bx = p11.x - p00.x, by = p11.y - p00.y, bz = p11.z - p00.z;
      let nx = ay * bz - az * by;
      let ny = az * bx - ax * bz;
      let nz = ax * by - ay * bx;
      let nLen = Math.hypot(nx, ny, nz);
      if (nLen < 1e-9) {
        const cx2 = p01.x - p00.x, cy2 = p01.y - p00.y, cz2 = p01.z - p00.z;
        nx = by * cz2 - bz * cy2;
        ny = bz * cx2 - bx * cz2;
        nz = bx * cy2 - by * cx2;
        nLen = Math.hypot(nx, ny, nz);
      }
      if (nLen < 1e-9) {
        culled++;
        continue;
      }
      const invLen = 1 / nLen;
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const cx = 0.25 * (p00.x + p10.x + p11.x + p01.x);
      const cy = 0.25 * (p00.y + p10.y + p11.y + p01.y);
      const cz = 0.25 * (p00.z + p10.z + p11.z + p01.z);
      const dot = nx * (cx - b.cx) + ny * (cy - b.cy) + nz * (cz - b.cz);
      const isBack = dot >= 0;
      const lnx = isBack ? -nx : nx;
      const lny = isBack ? -ny : ny;
      const lnz = isBack ? -nz : nz;

      let srcImg = card.image;
      let backHex = null;
      if (isBack) {
        const back = card.back ?? '#efe6d6';
        if (typeof back === 'string') {
          backHex = back;
        } else {
          srcImg = back;
        }
      }
      if (!srcImg && backHex === null) {
        culled++;
        continue;
      }

      const subdiv = Math.max(1, Math.floor(card.subdiv ?? 4));
      const cols = subdiv + 1;
      const totalVerts = cols * cols;
      if (totalVerts * 3 > CARD_GRID_CAM.length) {
        CARD_GRID_CAM = new Float64Array(totalVerts * 3);
        CARD_GRID_SCR = new Float64Array(totalVerts * 2);
      }

      let depthSum = 0;
      let depthCount = 0;
      let minX = Infinity, maxX = -Infinity;
      let minY = Infinity, maxY = -Infinity;
      let anyIn = false;

      for (let iv = 0; iv < cols; iv++) {
        const v = iv / subdiv;
        const omv = 1 - v;
        for (let iu = 0; iu < cols; iu++) {
          const u = iu / subdiv;
          const omu = 1 - u;
          const w00 = omu * omv;
          const w10 = u * omv;
          const w11 = u * v;
          const w01 = omu * v;
          const wx = p00.x * w00 + p10.x * w10 + p11.x * w11 + p01.x * w01;
          const wy = p00.y * w00 + p10.y * w10 + p11.y * w11 + p01.y * w01;
          const wz = p00.z * w00 + p10.z * w10 + p11.z * w11 + p01.z * w01;
          const idx = iv * cols + iu;
          const cOff = idx * 3;
          worldToCamXYZ(b, wx, wy, wz, CARD_GRID_CAM, cOff);
          const czCam = CARD_GRID_CAM[cOff + 2];
          if (czCam >= near) {
            anyIn = true;
            const sOff = idx * 2;
            projectCamXYZ(
              CARD_GRID_CAM[cOff],
              CARD_GRID_CAM[cOff + 1],
              czCam,
              focal,
              halfW,
              halfH,
              CARD_GRID_SCR,
              sOff
            );
            const sx = CARD_GRID_SCR[sOff];
            const sy = CARD_GRID_SCR[sOff + 1];
            if (sx < minX) minX = sx;
            if (sx > maxX) maxX = sx;
            if (sy < minY) minY = sy;
            if (sy > maxY) maxY = sy;
            depthSum += czCam;
            depthCount++;
          }
        }
      }

      if (!anyIn || maxX < -2 || minX > w + 2 || maxY < -2 || minY > h + 2) {
        culled++;
        continue;
      }

      let spanW = maxX - minX;
      let spanH = maxY - minY;
      const trIdx = subdiv;
      const blIdx = (cols - 1) * cols;
      const brIdx = totalVerts - 1;
      if (
        CARD_GRID_CAM[2] >= near &&
        CARD_GRID_CAM[trIdx * 3 + 2] >= near &&
        CARD_GRID_CAM[brIdx * 3 + 2] >= near &&
        CARD_GRID_CAM[blIdx * 3 + 2] >= near
      ) {
        const topLen = Math.hypot(
          CARD_GRID_SCR[trIdx * 2] - CARD_GRID_SCR[0],
          CARD_GRID_SCR[trIdx * 2 + 1] - CARD_GRID_SCR[1]
        );
        const botLen = Math.hypot(
          CARD_GRID_SCR[brIdx * 2] - CARD_GRID_SCR[blIdx * 2],
          CARD_GRID_SCR[brIdx * 2 + 1] - CARD_GRID_SCR[blIdx * 2 + 1]
        );
        const leftLen = Math.hypot(
          CARD_GRID_SCR[blIdx * 2] - CARD_GRID_SCR[0],
          CARD_GRID_SCR[blIdx * 2 + 1] - CARD_GRID_SCR[1]
        );
        const rightLen = Math.hypot(
          CARD_GRID_SCR[brIdx * 2] - CARD_GRID_SCR[trIdx * 2],
          CARD_GRID_SCR[brIdx * 2 + 1] - CARD_GRID_SCR[trIdx * 2 + 1]
        );
        spanW = Math.max(topLen, botLen);
        spanH = Math.max(leftLen, rightLen);
      }

      const lw = srcImg ? pickCardLayerDim(spanW, srcImg.width) : 8;
      const lh = srcImg ? pickCardLayerDim(spanH, srcImg.height) : 8;
      const avgCardDepth = depthCount > 0 ? depthSum / depthCount : 0;
      const em = card.emissive ?? 0;
      let mr, mg, mb;
      if (card.lit !== false) {
        computeLighting(scene, cx, cy, cz, lnx, lny, lnz, TMP_LIGHT);
        mr = TMP_LIGHT[0] + em;
        mg = TMP_LIGHT[1] + em;
        mb = TMP_LIGHT[2] + em;
      } else {
        mr = 1 + em;
        mg = 1 + em;
        mb = 1 + em;
      }
      const fogF = computeFogFactor(fog, avgCardDepth);
      const shaded = getShadedCardLayer(card, srcImg, backHex, lw, lh, mr, mg, mb, fog, fogF);
      const needsScratch = cardAlpha < 1 || shaded.partialAlpha;

      const stepU = lw / subdiv;
      const stepV = lh / subdiv;
      let pushed = 0;
      const scratchTris = needsScratch ? [] : null;
      let sMinX = Infinity, sMinY = Infinity, sMaxX = -Infinity, sMaxY = -Infinity;

      for (let iv = 0; iv < subdiv; iv++) {
        const v0 = iv * stepV;
        const v1 = (iv + 1) * stepV;
        for (let iu = 0; iu < subdiv; iu++) {
          const u0 = iu * stepU;
          const u1 = (iu + 1) * stepU;
          const i00 = iv * cols + iu;
          const i10 = i00 + 1;
          const i01 = i00 + cols;
          const i11 = i01 + 1;
          const t1 = buildCardTriGeom(w, h, i00, i10, i11, u0, v0, u1, v0, u1, v1, near);
          if (t1) {
            if (needsScratch) {
              scratchTris.push(t1);
              if (t1.minX < sMinX) sMinX = t1.minX;
              if (t1.minY < sMinY) sMinY = t1.minY;
              if (t1.maxX > sMaxX) sMaxX = t1.maxX;
              if (t1.maxY > sMaxY) sMaxY = t1.maxY;
            } else {
              drawList.push({
                kind: 3,
                depth: t1.depth,
                order: drawList.length,
                img: shaded.img,
                alpha: cardAlpha,
                x0: t1.x0, y0: t1.y0,
                x1: t1.x1, y1: t1.y1,
                x2: t1.x2, y2: t1.y2,
                a: t1.a, b: t1.b, c: t1.c, d: t1.d, e: t1.e, f: t1.f,
              });
            }
            pushed++;
          }
          const t2 = buildCardTriGeom(w, h, i00, i11, i01, u0, v0, u1, v1, u0, v1, near);
          if (t2) {
            if (needsScratch) {
              scratchTris.push(t2);
              if (t2.minX < sMinX) sMinX = t2.minX;
              if (t2.minY < sMinY) sMinY = t2.minY;
              if (t2.maxX > sMaxX) sMaxX = t2.maxX;
              if (t2.maxY > sMaxY) sMaxY = t2.maxY;
            } else {
              drawList.push({
                kind: 3,
                depth: t2.depth,
                order: drawList.length,
                img: shaded.img,
                alpha: cardAlpha,
                x0: t2.x0, y0: t2.y0,
                x1: t2.x1, y1: t2.y1,
                x2: t2.x2, y2: t2.y2,
                a: t2.a, b: t2.b, c: t2.c, d: t2.d, e: t2.e, f: t2.f,
              });
            }
            pushed++;
          }
        }
      }
      if (needsScratch && pushed > 0) {
        drawList.push({
          kind: 4,
          depth: avgCardDepth,
          order: drawList.length,
          img: shaded.img,
          alpha: cardAlpha,
          minX: sMinX,
          minY: sMinY,
          maxX: sMaxX,
          maxY: sMaxY,
          tris: scratchTris,
        });
      }
      if (pushed === 0) culled++;
    }

    // Sort far to near by average camera depth
    drawList.sort((a, c) => (c.depth - a.depth) || (a.order - c.order));

    ctx.lineWidth = px;
    ctx.lineJoin = 'round';

    const seamPad = 0.75 * px;

    for (let i = 0; i < drawList.length; i++) {
      const item = drawList[i];
      if (item.kind === 0) {
        ctx.fillStyle = item.color;
        ctx.strokeStyle = item.color;
        ctx.beginPath();
        const off = item.off;
        const cnt = item.count;
        ctx.moveTo(polyCoords[off], polyCoords[off + 1]);
        for (let j = 1; j < cnt; j++) {
          ctx.lineTo(polyCoords[off + j * 2], polyCoords[off + j * 2 + 1]);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (item.kind === 1) {
        ctx.strokeStyle = item.color;
        ctx.lineWidth = item.pxWidth;
        ctx.beginPath();
        ctx.moveTo(item.x0, item.y0);
        ctx.lineTo(item.x1, item.y1);
        ctx.stroke();
        ctx.lineWidth = px;
      } else if (item.kind === 2) {
        ctx.save();
        ctx.translate(item.sx, item.sy);
        item.bb.draw(ctx, item.pxW, item.pxH, item.info);
        ctx.restore();
      } else if (item.kind === 3) {
        ctx.save();
        traceExpandedTriBevel(ctx, item.x0, item.y0, item.x1, item.y1, item.x2, item.y2, seamPad);
        ctx.clip();
        ctx.setTransform(item.a, item.b, item.c, item.d, item.e, item.f);
        ctx.drawImage(item.img, 0, 0);
        ctx.restore();
      } else {
        const bx = Math.max(0, Math.floor(item.minX) - 1);
        const by = Math.max(0, Math.floor(item.minY) - 1);
        const bw = Math.min(w, Math.ceil(item.maxX) + 1) - bx;
        const bh = Math.min(h, Math.ceil(item.maxY) + 1) - by;
        if (bw <= 0 || bh <= 0) continue;
        const { canvas: scratchCanvas, ctx: sctx } = getCardScratch(w, h);
        sctx.save();
        sctx.setTransform(1, 0, 0, 1, 0, 0);
        sctx.globalCompositeOperation = 'source-over';
        sctx.globalAlpha = 1;
        sctx.clearRect(bx, by, bw, bh);
        sctx.beginPath();
        sctx.rect(bx, by, bw, bh);
        sctx.clip();
        sctx.globalCompositeOperation = 'lighter';
        const tris = item.tris;
        for (let ti = 0; ti < tris.length; ti++) {
          const tr = tris[ti];
          sctx.save();
          sctx.beginPath();
          sctx.moveTo(tr.x0, tr.y0);
          sctx.lineTo(tr.x1, tr.y1);
          sctx.lineTo(tr.x2, tr.y2);
          sctx.closePath();
          sctx.clip();
          sctx.setTransform(tr.a, tr.b, tr.c, tr.d, tr.e, tr.f);
          sctx.drawImage(item.img, 0, 0);
          sctx.restore();
        }
        sctx.restore();

        ctx.save();
        if (item.alpha !== 1) {
          ctx.globalAlpha = prevAlpha * item.alpha;
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(scratchCanvas, bx, by, bw, bh, bx, by, bw, bh);
        ctx.restore();
      }
    }

    return { drawn: drawList.length, culled, clipped };
  } finally {
    ctx.restore();
    ctx.setTransform(prevTransform);
    ctx.fillStyle = prevFill;
    ctx.strokeStyle = prevStroke;
    ctx.globalAlpha = prevAlpha;
    ctx.globalCompositeOperation = prevComp;
    ctx.filter = prevFilter;
    ctx.lineWidth = prevLineWidth;
  }
}
