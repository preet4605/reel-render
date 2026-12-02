/**
 * scene3d.mjs — Deterministic fake-3D perspective renderer for @napi-rs/canvas 2D contexts.
 * Right-handed meters: +x right, +y up, +z forward. Angles in degrees.
 *
 * Corridor example:
 *   import { createScene3D, addPlane, addBox, createCamera, lookAt, renderScene3D } from './scene3d.mjs';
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

/** Transform a world point {x, y, z} into camera space {x, y, z} (z = forward depth). */
export function worldToCamera(cam, p) {
  const b = buildCameraBasis(cam);
  const dx = p.x - b.cx;
  const dy = p.y - b.cy;
  const dz = p.z - b.cz;
  return {
    x: dx * b.rx + dy * b.ry + dz * b.rz,
    y: dx * b.ux + dy * b.uy + dz * b.uz,
    z: dx * b.fx + dy * b.fy + dz * b.fz,
  };
}

/** Project a world point to pixel {x, y, depth, scale} or null when depth < cam.near. */
export function project(cam, p, w, h) {
  const cp = worldToCamera(cam, p);
  const near = cam.near ?? 0.05;
  if (cp.z < near) return null;
  const rawFov = cam.fov ?? 60;
  const fov = Number.isFinite(rawFov) ? clamp(rawFov, 1, 179) : 60;
  const focal = (h * 0.5) / Math.tan(fov * 0.5 * DEG_TO_RAD);
  const scale = focal / cp.z;
  return {
    x: w * 0.5 + cp.x * scale,
    y: h * 0.5 - cp.y * scale,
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
      const lx = l.x - face.cx;
      const ly = l.y - face.cy;
      const lz = l.z - face.cz;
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

  const em = face.emissive;
  let r = face.r * (lr + em);
  let g = face.g * (lg + em);
  let bl = face.b * (lb + em);
  if (r > 255) r = 255; else if (r < 0) r = 0;
  if (g > 255) g = 255; else if (g < 0) g = 0;
  if (bl > 255) bl = 255; else if (bl < 0) bl = 0;

  const fog = scene.fog;
  if (fog) {
    const span = fog.far - fog.near;
    let f = span > 1e-9 ? (avgDepth - fog.near) / span : (avgDepth >= fog.near ? 1 : 0);
    if (f > 0) {
      if (f > 1) f = 1;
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

/** Render a 3D scene onto a 2D canvas context. Returns {drawn, culled, clipped}. */
export function renderScene3D(ctx, scene, cam, w, h, t = 0) {
  const prevFill = ctx.fillStyle;
  const prevStroke = ctx.strokeStyle;
  const prevAlpha = ctx.globalAlpha;
  const prevComp = ctx.globalCompositeOperation;
  const prevFilter = ctx.filter;
  const prevLineWidth = ctx.lineWidth;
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
    const rawFov = cam.fov ?? 60;
    const fov = Number.isFinite(rawFov) ? clamp(rawFov, 1, 179) : 60;
    const px = w / 540;
    const halfW = w * 0.5;
    const halfH = h * 0.5;
    const focal = halfH / Math.tan(fov * 0.5 * DEG_TO_RAD);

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
        const dx = p.x - b.cx;
        const dy = p.y - b.cy;
        const dz = p.z - b.cz;
        const cz = dx * b.fx + dy * b.fy + dz * b.fz;
        const base = j * 3;
        SCRATCH_CAM[base] = dx * b.rx + dy * b.ry + dz * b.rz;
        SCRATCH_CAM[base + 1] = dx * b.ux + dy * b.uy + dz * b.uz;
        SCRATCH_CAM[base + 2] = cz;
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
        const s = focal / vz;
        const sx = halfW + vx * s;
        const sy = halfH - vy * s;
        polyCoords[polyLen++] = sx;
        polyCoords[polyLen++] = sy;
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
      const adx = line.ax - b.cx, ady = line.ay - b.cy, adz = line.az - b.cz;
      const bdx = line.bx - b.cx, bdy = line.by - b.cy, bdz = line.bz - b.cz;
      let ax = adx * b.rx + ady * b.ry + adz * b.rz;
      let ay = adx * b.ux + ady * b.uy + adz * b.uz;
      let az = adx * b.fx + ady * b.fy + adz * b.fz;
      let bx = bdx * b.rx + bdy * b.ry + bdz * b.rz;
      let by = bdx * b.ux + bdy * b.uy + bdz * b.uz;
      let bz = bdx * b.fx + bdy * b.fy + bdz * b.fz;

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

      const sa = focal / az;
      const sb = focal / bz;
      const avgDepth = 0.5 * (az + bz);
      const pxWidth = Math.max(px, (line.width * px) / Math.max(1e-4, avgDepth));

      let r = line.r, g = line.g, bl = line.b;
      if (fog) {
        const span = fog.far - fog.near;
        let f = span > 1e-9 ? (avgDepth - fog.near) / span : (avgDepth >= fog.near ? 1 : 0);
        if (f > 0) {
          if (f > 1) f = 1;
          r += (fog.r - r) * f;
          g += (fog.g - g) * f;
          bl += (fog.b - bl) * f;
        }
      }

      drawList.push({
        kind: 1,
        depth: avgDepth,
        order: drawList.length,
        x0: halfW + ax * sa,
        y0: halfH - ay * sa,
        x1: halfW + bx * sb,
        y1: halfH - by * sb,
        pxWidth,
        color: `rgb(${(r + 0.5) | 0},${(g + 0.5) | 0},${(bl + 0.5) | 0})`,
      });
    }

    // Billboards
    const billboards = scene.billboards;
    for (let i = 0; i < billboards.length; i++) {
      const bb = billboards[i];
      const dx = bb.x - b.cx;
      const dy = bb.y - b.cy;
      const dz = bb.z - b.cz;
      const cz = dx * b.fx + dy * b.fy + dz * b.fz;
      if (cz < near) {
        culled++;
        continue;
      }
      const cx = dx * b.rx + dy * b.ry + dz * b.rz;
      const cy = dx * b.ux + dy * b.uy + dz * b.uz;
      const scale = focal / cz;
      const pxW = bb.w * scale;
      const pxH = bb.h * scale;
      const sx = halfW + cx * scale - pxW * 0.5;
      const sy = halfH - cy * scale - pxH;

      let fogFactor = 0;
      if (fog) {
        const span = fog.far - fog.near;
        fogFactor = span > 1e-9 ? clamp01((cz - fog.near) / span) : (cz >= fog.near ? 1 : 0);
      }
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

    // Sort far to near by average camera depth
    drawList.sort((a, c) => (c.depth - a.depth) || (a.order - c.order));

    ctx.lineWidth = px;
    ctx.lineJoin = 'round';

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
      } else {
        ctx.save();
        ctx.translate(item.sx, item.sy);
        item.bb.draw(ctx, item.pxW, item.pxH, item.info);
        ctx.restore();
      }
    }

    return { drawn: drawList.length, culled, clipped };
  } finally {
    ctx.restore();
    ctx.fillStyle = prevFill;
    ctx.strokeStyle = prevStroke;
    ctx.globalAlpha = prevAlpha;
    ctx.globalCompositeOperation = prevComp;
    ctx.filter = prevFilter;
    ctx.lineWidth = prevLineWidth;
  }
}
