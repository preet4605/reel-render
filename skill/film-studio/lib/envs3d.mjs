/**
 * envs3d.mjs — 6 distinct fake-3D horror environments for 9:16 Reels,
 * built on scene3d.mjs and atmos3d.mjs.
 *
 * Exports:
 *   ENV_NAMES, ENV_MOODS, buildEnvironment, renderEnvironment, drawFigure, figureBillboard
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createScene3D,
  addBox,
  addQuad,
  addPlane,
  addLine,
  addBillboard,
  createCamera,
  lookAt,
  cameraPath,
  handheld,
  project,
  renderScene3D,
  mixHex,
  shadeHex,
} from './scene3d.mjs';
import {
  drawLightCone,
  drawGlow,
  drawDust,
  drawRain,
  drawMist,
  bloomPass,
  drawLetterbox,
  drawVignette3D,
} from './atmos3d.mjs';
import { GlobalFonts } from '../engine/lib/canvas.mjs';
import { mulberry32 } from '../engine/lib/widgets.mjs';

export const ENV_NAMES = [
  'railway-platform',
  'level-crossing',
  'haveli-corridor',
  'village-lane',
  'hospital-ward',
  'forest-trail',
];

export const ENV_MOODS = {
  'railway-platform': ['cold-tube', 'sodium-rain', 'blackout-signal'],
  'level-crossing': ['moonlit-teal', 'monsoon-storm', 'dawn-fog'],
  'haveli-corridor': ['lantern-amber', 'moonbeam-blue', 'diya-red'],
  'village-lane': ['blue-moon', 'bonfire-orange', 'fog-white'],
  'hospital-ward': ['sick-green', 'emergency-red', 'cold-dawn'],
  'forest-trail': ['torch-green', 'violet-moon', 'grey-mist'],
};

const DEG_TO_RAD = Math.PI / 180;
let fontsLoaded = false;

function ensureFontsLoaded() {
  if (fontsLoaded) return;
  fontsLoaded = true;
  if (
    Array.isArray(GlobalFonts.families) &&
    GlobalFonts.families.some((f) => f && String(f.family).includes('Noto Sans'))
  ) {
    return;
  }
  const fontsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../engine/fonts');
  if (!fs.existsSync(fontsDir)) return;
  for (const file of fs.readdirSync(fontsDir).sort()) {
    if (/\.(ttf|otf)$/i.test(file)) {
      GlobalFonts.registerFromPath(path.join(fontsDir, file));
    }
  }
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function clamp01(v) {
  if (!(v > 0)) return 0;
  return v >= 1 ? 1 : v;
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

/** Shift a #rrggbb color's hue by deg (clamped to [-10, 10]) while preserving #rrggbb format. */
function shiftHue(hex, deg) {
  const [r0, g0, b0] = parseHexRgb(hex);
  const r = r0 / 255;
  const g = g0 / 255;
  const b = b0 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) * 0.5;
  if (max === min) return toHexRgb(r0, g0, b0);

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h /= 6;

  const delta = clamp(deg, -10, 10) / 360;
  h = (((h + delta) % 1) + 1) % 1;

  const hue2rgb = (p, q, t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return toHexRgb(
    hue2rgb(p, q, h + 1 / 3) * 255,
    hue2rgb(p, q, h) * 255,
    hue2rgb(p, q, h - 1 / 3) * 255
  );
}

/** Split long 3D lines into ~segLen m pieces for accurate painter depth sorting. */
function addSegmentedLine(scene, a, b, color, width = 2, segLen = 1.5) {
  const dist = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  const segs = Math.max(1, Math.ceil(dist / segLen));
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    addLine(scene, {
      a: {
        x: a.x + (b.x - a.x) * t0,
        y: a.y + (b.y - a.y) * t0,
        z: a.z + (b.z - a.z) * t0,
      },
      b: {
        x: a.x + (b.x - a.x) * t1,
        y: a.y + (b.y - a.y) * t1,
        z: a.z + (b.z - a.z) * t1,
      },
      color,
      width,
    });
  }
}

/** Build a normalized camera preset function (u, opts) from cameraPath keys. */
function makePreset(keys, seed, defaultHandheld = 0) {
  const rng = mulberry32(seed + 7);
  const dx = (rng() * 2 - 1) * 0.35;
  const dy = (rng() * 2 - 1) * 0.15;
  const dfov = (rng() * 2 - 1) * 4;
  return (u = 0, opts = {}) => {
    const tNorm = clamp01(u);
    const base = cameraPath(keys, tNorm);
    const cam = {
      ...base,
      x: base.x + dx,
      y: base.y + dy,
      fov: clamp((base.fov ?? 60) + dfov, 15, 150),
    };
    const hh = opts && opts.handheld !== undefined ? opts.handheld : defaultHandheld;
    return hh > 0 ? handheld(cam, tNorm * 6, { amount: hh, seed }) : cam;
  };
}

/** Construct a cameraPath keyframe aimed at target {x,y,z}. */
function lookKey(t, pos, target, { roll = 0, fov = 60, ease = 'inOut' } = {}) {
  const c = lookAt(createCamera({ x: pos.x, y: pos.y, z: pos.z, roll, fov }), target);
  return { t, x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: c.pitch, roll: c.roll, fov: c.fov, ease };
}

/** Build the standard 6 camera presets from anchor & env layout coordinates. */
function buildStandardCameras({ establish, push, low, dutch, pov, reveal }, seed) {
  return {
    establish: makePreset(establish, seed + 101, 0),
    push: makePreset(push, seed + 102, 0),
    low: makePreset(low, seed + 103, 0),
    dutch: makePreset(dutch, seed + 104, 0),
    pov: makePreset(pov, seed + 105, 0.4),
    reveal: makePreset(reveal, seed + 106, 0),
  };
}

/** Compute camera forward and up vectors matching scene3d.mjs camera conventions. */
function cameraVectors(cam) {
  const yaw = (cam.yaw ?? 0) * DEG_TO_RAD;
  const pitch = (cam.pitch ?? 0) * DEG_TO_RAD;
  const sy = Math.sin(yaw);
  const cy = Math.cos(yaw);
  const sp = Math.sin(pitch);
  const cp = Math.cos(pitch);
  return {
    fwd: { x: sy * cp, y: sp, z: cy * cp },
    up: { x: -sy * sp, y: cp, z: -cy * sp },
  };
}

function hexWithAlpha(hex, alpha) {
  const [r, g, b] = parseHexRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp01(alpha).toFixed(3)})`;
}

/** Draw a single continuous limb polygon (joint0 -> midJoint -> joint1) with smooth width taper. */
function drawContinuousLimb(ctx, x0, y0, xm, ym, x1, y1, r0, rm, r1) {
  const d0x = xm - x0;
  const d0y = ym - y0;
  const l0 = Math.hypot(d0x, d0y) || 1;
  const u0x = d0x / l0;
  const u0y = d0y / l0;
  const n0x = -u0y;
  const n0y = u0x;

  const d1x = x1 - xm;
  const d1y = y1 - ym;
  const l1 = Math.hypot(d1x, d1y) || 1;
  const u1x = d1x / l1;
  const u1y = d1y / l1;
  const n1x = -u1y;
  const n1y = u1x;

  let nmx = n0x + n1x;
  let nmy = n0y + n1y;
  const lm = Math.hypot(nmx, nmy);
  if (lm > 1e-4) {
    nmx /= lm;
    nmy /= lm;
  } else {
    nmx = n0x;
    nmy = n0y;
  }

  ctx.beginPath();
  ctx.moveTo(x0 + n0x * r0, y0 + n0y * r0);
  ctx.lineTo(xm + nmx * rm, ym + nmy * rm);
  ctx.lineTo(x1 + n1x * r1, y1 + n1y * r1);
  ctx.quadraticCurveTo(x1 + u1x * r1 * 1.15, y1 + u1y * r1 * 1.15, x1 - n1x * r1, y1 - n1y * r1);
  ctx.lineTo(xm - nmx * rm, ym - nmy * rm);
  ctx.lineTo(x0 - n0x * r0, y0 - n0y * r0);
  ctx.quadraticCurveTo(x0 - u0x * r0 * 1.15, y0 - u0y * r0 * 1.15, x0 + n0x * r0, y0 + n0y * r0);
  ctx.closePath();
  ctx.fill();
}

/** Draw an eerie narrow palm with elongated splayed fingers from wrist (wx, wy). */
function drawHandWithFingers(ctx, wx, wy, dirX, dirY, scale, fingerMul = 1.0) {
  const dLen = Math.hypot(dirX, dirY) || 1;
  const ux = dirX / dLen;
  const uy = dirY / dLen;
  const px = -uy;
  const py = ux;

  const palmLen = scale * 0.020 * fingerMul;
  const palmW = Math.max(1, scale * 0.0095);
  const fLen = scale * 0.042 * fingerMul;
  const fw = Math.max(1, scale * 0.0038);

  const px1 = wx + ux * palmLen;
  const py1 = wy + uy * palmLen;

  // Tapered palm
  ctx.beginPath();
  ctx.moveTo(wx + px * palmW * 0.65, wy + py * palmW * 0.65);
  ctx.lineTo(px1 + px * palmW, py1 + py * palmW);
  ctx.lineTo(px1 - px * palmW, py1 - py * palmW);
  ctx.lineTo(wx - px * palmW * 0.65, wy - py * palmW * 0.65);
  ctx.closePath();
  ctx.fill();

  // 4 long thin splayed fingers
  const splays = [-0.48, -0.15, 0.16, 0.48];
  const lens = [0.80, 1.04, 0.96, 0.76];
  for (let i = 0; i < splays.length; i++) {
    const sp = splays[i];
    const fx = ux * Math.cos(sp) - px * Math.sin(sp);
    const fy = uy * Math.cos(sp) - py * Math.sin(sp);
    const bx = px1 + px * (i - 1.5) * fw * 1.15;
    const by = py1 + py * (i - 1.5) * fw * 1.15;
    const tipX = bx + fx * fLen * lens[i];
    const tipY = by + fy * fLen * lens[i];
    const fnx = -fy;
    const fny = fx;
    const fTipW = Math.max(1, fw * 0.45);
    ctx.beginPath();
    ctx.moveTo(bx + fnx * fw, by + fny * fw);
    ctx.lineTo(tipX + fnx * fTipW, tipY + fny * fTipW);
    ctx.lineTo(tipX - fnx * fTipW, tipY - fny * fTipW);
    ctx.lineTo(bx - fnx * fw, by - fny * fw);
    ctx.closePath();
    ctx.fill();
  }
}

/** Draw a small dark foot silhouette anchored at ankle (ax, ay) pointing by dir. */
function drawFoot(ctx, ax, ay, footW, footH, dir = 0) {
  ctx.beginPath();
  ctx.ellipse(ax + dir * footW * 0.3, ay, Math.max(1, footW), Math.max(1, footH), 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Draw a readable 3D-feeling horror figure silhouette inside a billboard box (pxW x pxH).
 * Bottom-center (pxW*0.5, pxH) is ground contact. Reduces contrast toward fog via info.fog.
 */
export function drawFigure(
  ctx,
  pxW,
  pxH,
  info = {},
  {
    pose = 'stand',
    garment = 'shawl',
    hair = null,
    build = 'normal',
    headTilt = 0,
    color = '#07080a',
    eyes = null,
    rim = null,
    rimSide = 'left',
    phase = 0,
    fogColor = null,
  } = {}
) {
  if (pxW < 1 || pxH < 1) return;
  const fog = clamp01(info?.fog ?? 0);
  const targetFogHex = fogColor ?? info?.fogColor ?? null;
  const bodyHex = targetFogHex ? mixHex(color, targetFogHex, fog * 0.84) : color;
  const alphaFade = targetFogHex ? 1 : clamp01(1 - fog * 0.78);
  const resolvedHair = hair ?? (garment === 'shawl' ? 'covered' : 'short');

  const cx = pxW * 0.5;
  const isChild = garment === 'frock';
  const stature = isChild ? 0.82 : 1.0;

  const groundY = pxH * 0.985;
  const yAt = (norm) => {
    if (pose === 'hang') {
      return pxH * 0.14 + (norm - 0.14) * pxH * stature;
    }
    return groundY - (0.985 - norm) * pxH * stature;
  };

  // Build proportions
  const isTall = build === 'tall-thin';
  const isHunched = build === 'hunched';
  const shoulderMul = (isTall ? 0.80 : isHunched ? 0.94 : 1.0) * (isChild ? 0.84 : 1.0);
  const torsoMul = (isTall ? 0.76 : isHunched ? 1.04 : 1.0) * (isChild ? 0.86 : 1.0);
  const neckMul = isTall ? 1.38 : isHunched ? 0.72 : 1.0;
  const armMul = isTall ? 1.18 : 1.0;
  const fingerMul = isTall ? 1.24 : isChild ? 0.88 : 1.0;

  const headRy = pxH * (isChild ? 0.062 : isTall ? 0.056 : 0.058);
  const headRx = headRy * (isChild ? 0.92 : isTall ? 0.72 : 0.80);

  const swayHang = pose === 'hang' ? Math.sin(phase) * pxW * 0.045 : 0;
  const stride = pose === 'walk' ? Math.sin(phase + 0.85) : 0;
  const walkBob = pose === 'walk' ? Math.abs(stride) * pxH * 0.016 : 0;

  const shHalf = pxW * (garment === 'kurta' ? 0.215 : garment === 'shawl' ? 0.185 : 0.17) * shoulderMul;
  const waistHalf = pxW * 0.122 * torsoMul;
  const hipHalf = pxW * 0.138 * torsoMul;

  let shX = cx + swayHang * 0.55;
  let shY = yAt(0.242) + walkBob;
  let hipX = cx + swayHang;
  let hipY = yAt(isTall ? 0.50 : 0.54) + walkBob;
  let neckBaseX = shX;
  let neckBaseY = shY - pxH * 0.008 * stature;
  let neckTopX = shX + (isTall ? pxW * 0.022 : isHunched ? pxW * 0.088 : 0);
  let neckTopY = neckBaseY - pxH * 0.038 * stature * neckMul + (isHunched ? pxH * 0.044 * stature : 0);
  const spineBow = isHunched ? -pxW * 0.072 : isTall ? -pxW * 0.018 : 0;

  if (pose === 'sit') {
    shX = cx + (isHunched ? pxW * 0.05 : pxW * 0.015);
    shY = yAt(0.32);
    hipX = cx - pxW * 0.085;
    hipY = yAt(0.625);
    neckBaseX = shX + pxW * 0.01;
    neckBaseY = shY - pxH * 0.006 * stature;
    neckTopX = neckBaseX + (isHunched ? pxW * 0.082 : pxW * 0.024);
    neckTopY = neckBaseY - pxH * 0.038 * stature * neckMul + (isHunched ? pxH * 0.034 * stature : 0);
  } else if (pose === 'hang') {
    shY = yAt(0.28);
    hipY = yAt(isTall ? 0.54 : 0.57);
    neckBaseX = shX;
    neckBaseY = shY - pxH * 0.006 * stature;
    neckTopX = shX + swayHang * 0.12 + (isHunched ? pxW * 0.06 : 0);
    neckTopY = neckBaseY - pxH * 0.036 * stature * neckMul + (isHunched ? pxH * 0.035 * stature : 0);
  }

  const totalTilt = (pose === 'hang' ? 0.25 : 0) + headTilt;
  const headCy = -headRy * 0.85;
  const nwBot = Math.max(1, pxW * (isTall ? 0.040 : 0.050) * torsoMul);
  const nwTop = Math.max(1, nwBot * 0.82);

  // Paint complete figure silhouette (rim pass uses rimCol shifted; main pass uses bodyHex)
  const paintSilhouette = (fillHex, isRimPass) => {
    ctx.fillStyle = fillHex;
    ctx.strokeStyle = fillHex;

    // --- Body, garments & limbs ---
    if (pose === 'sit') {
      const kneeX = cx + pxW * 0.19;
      const kneeY = yAt(0.645);
      const footX = cx + pxW * 0.215;
      const footY = yAt(0.96);
      const thighR = Math.max(1, pxW * (garment === 'kurta' ? 0.072 : 0.062) * torsoMul);
      const kneeR = Math.max(1, pxW * (garment === 'kurta' ? 0.056 : 0.046) * torsoMul);
      const ankleR = Math.max(1, pxW * 0.030 * torsoMul);

      // Single continuous leg (emerging from hip/hem without internal joint circle)
      const legStartX = hipX + pxW * 0.04;
      const legStartY = hipY - pxH * 0.01;
      drawContinuousLimb(ctx, legStartX, legStartY, kneeX, kneeY, footX, footY, thighR, kneeR, ankleR);
      drawFoot(ctx, footX, footY, pxW * 0.048, pxH * 0.014, 1);

      // Seated convex back + garment silhouette (joined smoothly to neckBase)
      const backTopX = shX - shHalf * 0.44;
      const seatX = hipX - pxW * 0.055;
      const backMidX = (backTopX + seatX) * 0.5 - pxW * 0.012 + spineBow * 0.5;
      const backMidY = (shY + hipY) * 0.5;
      const chestX = shX + shHalf * 0.46;

      if (garment === 'shawl') {
        // Woman in drooping shawl: rounded draped back + shawl skirt hanging past knees with ragged edge
        const hemY = kneeY + (footY - kneeY) * 0.42;
        ctx.beginPath();
        ctx.moveTo(neckBaseX - nwBot * 1.1, neckBaseY);
        ctx.quadraticCurveTo(backTopX, shY + pxH * 0.015, backMidX, backMidY);
        ctx.quadraticCurveTo(seatX - pxW * 0.02, hipY + pxH * 0.03, seatX + pxW * 0.04, hipY + pxH * 0.07);
        ctx.lineTo(kneeX - pxW * 0.06, hemY + pxH * 0.015);
        ctx.lineTo(kneeX + pxW * 0.005, hemY - pxH * 0.03);
        ctx.lineTo(kneeX + pxW * 0.045, kneeY + pxH * 0.04);
        ctx.quadraticCurveTo(kneeX + pxW * 0.03, kneeY - pxH * 0.05, chestX, shY + pxH * 0.03);
        ctx.quadraticCurveTo(chestX * 0.6 + neckBaseX * 0.4, shY - pxH * 0.005, neckBaseX + nwBot * 1.1, neckBaseY);
        ctx.closePath();
        ctx.fill();
      } else if (garment === 'frock') {
        // Seated child in frock: slim curved back + flared dress skirt over lap
        ctx.beginPath();
        ctx.moveTo(neckBaseX - nwBot, neckBaseY);
        ctx.quadraticCurveTo(backTopX, shY + pxH * 0.01, backMidX, backMidY);
        ctx.quadraticCurveTo(seatX - pxW * 0.015, hipY + pxH * 0.025, seatX + pxW * 0.07, hipY + pxH * 0.06);
        ctx.lineTo(kneeX - pxW * 0.02, kneeY + pxH * 0.03);
        ctx.quadraticCurveTo(kneeX - pxW * 0.04, kneeY - pxH * 0.06, chestX, shY + pxH * 0.02);
        ctx.quadraticCurveTo(neckBaseX + nwBot * 2.2, shY - pxH * 0.005, neckBaseX + nwBot, neckBaseY);
        ctx.closePath();
        ctx.fill();
      } else {
        // Seated torso (kurta or none) with natural back line and lap
        const lapX = kneeX - pxW * 0.04;
        ctx.beginPath();
        ctx.moveTo(neckBaseX - nwBot, neckBaseY);
        ctx.quadraticCurveTo(backTopX, shY + pxH * 0.01, backMidX, backMidY);
        ctx.quadraticCurveTo(seatX - pxW * 0.015, hipY + pxH * 0.035, lapX, hipY + pxH * 0.045);
        ctx.lineTo(kneeX, kneeY - pxH * 0.025);
        ctx.quadraticCurveTo(chestX + pxW * 0.02, (shY + hipY) * 0.5, chestX, shY + pxH * 0.015);
        ctx.quadraticCurveTo(neckBaseX + nwBot * 2.2, shY - pxH * 0.005, neckBaseX + nwBot, neckBaseY);
        ctx.closePath();
        ctx.fill();
      }

      // Seated resting arm + long-fingered hand
      const armStartX = shX + pxW * 0.03;
      const armStartY = shY + pxH * 0.035;
      const elbowX = shX + pxW * 0.095;
      const elbowY = shY + pxH * 0.15 * stature;
      const wristX = kneeX - pxW * 0.055;
      const wristY = kneeY - pxH * 0.04 * stature;
      const armR = Math.max(1, pxW * 0.040 * torsoMul);
      drawContinuousLimb(ctx, armStartX, armStartY, elbowX, elbowY, wristX, wristY, armR, armR * 0.8, Math.max(1, armR * 0.56));
      drawHandWithFingers(ctx, wristX, wristY, 0.35, 1.0, pxH * stature, fingerMul);
    } else {
      // Standing / Walking / Hanging
      const absStride = Math.abs(stride);
      const kneeY = yAt(isTall ? 0.725 : 0.745) + walkBob * 0.5 + (isHunched ? pxH * 0.024 : 0);
      const kneeFwd = isHunched ? pxW * 0.038 : 0;
      const footYBase = yAt(pose === 'hang' ? 0.945 : 0.975);

      // Walk stride opens into an A-stance without crossing legs into an X
      const stepSpread = pose === 'walk' ? pxW * 0.09 * absStride : 0;
      const lLift = pose === 'walk' && stride > 0 ? pxH * 0.022 * stride : 0;
      const rLift = pose === 'walk' && stride < 0 ? pxH * 0.022 * (-stride) : 0;

      const legTopY = garment === 'shawl'
        ? yAt(0.86)
        : garment === 'kurta' || garment === 'frock'
          ? yAt(0.64)
          : hipY - pxH * 0.02;

      const hipOff = garment === 'frock' ? pxW * 0.062 : pxW * 0.075 * torsoMul;
      const legTopR = Math.max(1, pxW * (garment === 'kurta' ? 0.068 : 0.050) * torsoMul);
      const legKneeR = Math.max(1, pxW * (garment === 'kurta' ? 0.054 : 0.041) * torsoMul);
      const legAnkleR = Math.max(1, pxW * (garment === 'kurta' ? 0.033 : 0.028) * torsoMul);

      const lHipX = hipX - hipOff;
      const rHipX = hipX + hipOff;
      const lKneeX = lHipX - stepSpread * 0.55 + kneeFwd + (pose === 'walk' ? stride * pxW * 0.025 : 0);
      const rKneeX = rHipX + stepSpread * 0.55 + kneeFwd + (pose === 'walk' ? stride * pxW * 0.025 : 0);
      const lFootX = lHipX - stepSpread + swayHang * 0.25;
      const rFootX = rHipX + stepSpread + swayHang * 0.35;
      const lFootY = footYBase - lLift;
      const rFootY = footYBase - rLift;

      // Draw legs ONLY from legTopY down to ankles (no hidden overlaps inside skirts/shawl)
      const tL = clamp01((legTopY - hipY) / Math.max(1, kneeY - hipY));
      const lStartX = lHipX + (lKneeX - lHipX) * tL;
      const rStartX = rHipX + (rKneeX - rHipX) * tL;
      const lStartR = legTopR + (legKneeR - legTopR) * tL;

      if (legTopY < kneeY - 1) {
        drawContinuousLimb(ctx, lStartX, legTopY, lKneeX, kneeY, lFootX, lFootY, lStartR, legKneeR, legAnkleR);
        drawContinuousLimb(ctx, rStartX, legTopY, rKneeX, kneeY, rFootX, rFootY, lStartR, legKneeR, legAnkleR);
      } else {
        drawContinuousLimb(ctx, lKneeX, legTopY, (lKneeX + lFootX) * 0.5, (legTopY + lFootY) * 0.5, lFootX, lFootY, legKneeR * 0.85, legAnkleR * 1.15, legAnkleR);
        drawContinuousLimb(ctx, rKneeX, legTopY, (rKneeX + rFootX) * 0.5, (legTopY + rFootY) * 0.5, rFootX, rFootY, legKneeR * 0.85, legAnkleR * 1.15, legAnkleR);
      }

      const footDir = pose === 'hang' ? 0 : 0.4;
      const fW = pxW * 0.038 * (isChild ? 0.85 : 1);
      const fH = pxH * (pose === 'hang' ? 0.020 : 0.012);
      drawFoot(ctx, lFootX, lFootY, fW, fH, -footDir);
      drawFoot(ctx, rFootX, rFootY, fW, fH, footDir);

      // Arms (start at shoulder edge, swing naturally outward/downward without crossing body)
      const armRTop = Math.max(1, pxW * (garment === 'kurta' ? 0.048 : 0.036) * torsoMul);
      const armRElbow = Math.max(1, armRTop * 0.78);
      const armRWrist = Math.max(1, armRTop * 0.54);
      const armDrop = pxH * 0.305 * stature * armMul;

      const drawSideArm = (side, swingSign) => {
        const hunchArmOff = side < 0 && isHunched ? spineBow * 0.55 : 0;
        const sx = shX + side * shHalf * 0.90 + hunchArmOff;
        const sy = shY + pxH * 0.042 * stature;
        const swingOut = pose === 'walk' ? swingSign * stride * pxW * 0.042 : 0;
        const ex = sx + side * pxW * 0.046 + swingOut * 0.5 + (isHunched ? pxW * 0.024 : 0);
        const ey = sy + armDrop * 0.50;
        const wx = sx + side * pxW * 0.068 + swingOut + (isHunched ? pxW * 0.042 : 0);
        const wy = sy + armDrop;
        drawContinuousLimb(ctx, sx, sy, ex, ey, wx, wy, armRTop, armRElbow, armRWrist);
        drawHandWithFingers(ctx, wx, wy, side * 0.14 + swingOut * 0.01, 1.0, pxH * stature, fingerMul);
      };

      if (garment === 'shawl') {
        // Woman in drooping shawl / saree pallu: smooth sloping shoulders down to A-line ragged hem
        const hemBaseY = yAt(0.895) + walkBob * 0.4;
        const hemHalfW = pxW * (pose === 'hang' ? 0.18 : pose === 'walk' ? 0.27 : 0.245) * shoulderMul;
        const leftFlare = pose === 'walk' ? -absStride * pxW * 0.045 : 0;
        const rightFlare = pose === 'walk' ? absStride * pxW * 0.045 : 0;
        const shSlopeY = shY + pxH * 0.045 * stature;

        ctx.beginPath();
        // Smooth draped neckline into sloping curved shoulders (no flat boxy corners!)
        ctx.moveTo(neckBaseX - nwBot * 1.15, neckBaseY);
        ctx.quadraticCurveTo(shX - shHalf * 0.95, shY - pxH * 0.005 * stature, shX - shHalf * 1.08, shSlopeY);
        // Left A-line drape edge (bowed out if hunched)
        ctx.bezierCurveTo(
          shX - shHalf * 1.18 + spineBow, shY + pxH * 0.25 * stature,
          hipX - hemHalfW * 0.88 + spineBow * 0.6, hipY + pxH * 0.12 * stature,
          hipX - hemHalfW + leftFlare, hemBaseY - pxH * 0.01 * stature
        );
        // Ragged tattered hem across bottom (6 uneven notches)
        const notches = [
          [-0.72, 0.022], [-0.46, -0.028], [-0.20, 0.020],
          [0.06, -0.034], [0.34, 0.022], [0.62, -0.024], [0.84, 0.014],
        ];
        for (let i = 0; i < notches.length; i++) {
          const [nf, dyf] = notches[i];
          const nx = hipX + nf * hemHalfW + (nf < 0 ? leftFlare : rightFlare) * Math.abs(nf);
          const flutter = Math.sin(phase * 1.4 + i * 1.3) * pxH * 0.008;
          ctx.lineTo(nx, hemBaseY + dyf * pxH * stature + flutter);
        }
        ctx.lineTo(hipX + hemHalfW + rightFlare, hemBaseY);
        // Right A-line drape + subtle asymmetric saree pallu curve
        ctx.bezierCurveTo(
          hipX + hemHalfW * 0.96, hipY + pxH * 0.14 * stature,
          shX + shHalf * 1.24, shY + pxH * 0.24 * stature,
          shX + shHalf * 1.08, shSlopeY
        );
        ctx.quadraticCurveTo(shX + shHalf * 0.95, shY - pxH * 0.005 * stature, neckBaseX + nwBot * 1.15, neckBaseY);
        ctx.closePath();
        ctx.fill();

        // Emerging ghostly forearm & elongated hand on the left edge of the shawl
        const ewX = shX - shHalf * 1.04 + spineBow * 0.45;
        const ewY = shSlopeY + armDrop * 0.56;
        const wHandX = ewX - pxW * 0.028;
        const wHandY = shSlopeY + armDrop * 0.90;
        drawContinuousLimb(ctx, ewX, ewY, (ewX + wHandX) * 0.5, (ewY + wHandY) * 0.5, wHandX, wHandY, armRElbow * 0.88, armRElbow * 0.72, armRWrist);
        drawHandWithFingers(ctx, wHandX, wHandY, -0.14, 1.0, pxH * stature, fingerMul);
      } else if (garment === 'kurta') {
        // Long kurta: straight shoulders curving into torso + split knee-length hem
        const hemY = yAt(isTall ? 0.66 : 0.68) + walkBob * 0.5;
        const hemHalf = shHalf * 1.06;
        const slitH = pxH * 0.05 * stature;

        ctx.beginPath();
        ctx.moveTo(neckBaseX - nwBot * 1.05, neckBaseY);
        ctx.lineTo(shX - shHalf * 0.88, shY + pxH * 0.004 * stature);
        ctx.quadraticCurveTo(shX - shHalf * 1.02, shY + pxH * 0.015 * stature, shX - shHalf * 0.92, shY + pxH * 0.06 * stature);
        ctx.bezierCurveTo(
          shX - waistHalf * 0.92 + spineBow, (shY + hipY) * 0.48,
          hipX - hemHalf * 0.90 + spineBow * 0.5, hipY,
          hipX - hemHalf, hemY
        );
        ctx.lineTo(hipX - pxW * 0.018, hemY);
        ctx.lineTo(hipX, hemY - slitH);
        ctx.lineTo(hipX + pxW * 0.018, hemY);
        ctx.lineTo(hipX + hemHalf, hemY);
        ctx.bezierCurveTo(
          hipX + hemHalf * 0.90, hipY,
          shX + waistHalf * 0.92, (shY + hipY) * 0.48,
          shX + shHalf * 0.92, shY + pxH * 0.06 * stature
        );
        ctx.quadraticCurveTo(shX + shHalf * 1.02, shY + pxH * 0.015 * stature, shX + shHalf * 0.88, shY + pxH * 0.004 * stature);
        ctx.lineTo(neckBaseX + nwBot * 1.05, neckBaseY);
        ctx.closePath();
        ctx.fill();

        drawSideArm(-1, 1);
        drawSideArm(1, -1);
      } else if (garment === 'frock') {
        // Child frock: slim fitted bodice + flared bell skirt with scalloped/tattered hem
        const waistY = yAt(0.42) + walkBob * 0.6;
        const hemY = yAt(0.66) + walkBob * 0.5;
        const flareHalf = pxW * (pose === 'hang' ? 0.175 : 0.235);

        ctx.beginPath();
        ctx.moveTo(neckBaseX - nwBot, neckBaseY);
        ctx.quadraticCurveTo(shX - shHalf * 0.72 + spineBow * 0.5, shY - pxH * 0.005 * stature, shX - shHalf * 0.92 + spineBow * 0.5, shY + pxH * 0.045 * stature);
        ctx.quadraticCurveTo(shX - waistHalf * 0.82 + spineBow, (shY + waistY) * 0.5, hipX - waistHalf * 0.80 + spineBow * 0.7, waistY);
        ctx.quadraticCurveTo(hipX - flareHalf * 0.95 + spineBow * 0.4, (waistY + hemY) * 0.55, hipX - flareHalf, hemY);
        const fNotches = [-0.65, -0.30, 0, 0.32, 0.68];
        for (let i = 0; i < fNotches.length; i++) {
          const dip = (i % 2 === 0 ? -0.020 : 0.016) * pxH * stature;
          ctx.lineTo(hipX + fNotches[i] * flareHalf, hemY + dip);
        }
        ctx.lineTo(hipX + flareHalf, hemY);
        ctx.quadraticCurveTo(hipX + flareHalf * 0.95, (waistY + hemY) * 0.55, hipX + waistHalf * 0.80, waistY);
        ctx.quadraticCurveTo(shX + waistHalf * 0.82, (shY + waistY) * 0.5, shX + shHalf * 0.88, shY + pxH * 0.04 * stature);
        ctx.quadraticCurveTo(shX + shHalf * 0.9, shY, neckBaseX + nwBot, neckBaseY);
        ctx.closePath();
        ctx.fill();

        drawSideArm(-1, 1);
        drawSideArm(1, -1);
      } else {
        // 'none': unified tapered polygon torso + continuous tapered limbs
        ctx.beginPath();
        ctx.moveTo(neckBaseX - nwBot, neckBaseY);
        ctx.quadraticCurveTo(shX - shHalf * 0.92, shY, shX - shHalf * 0.88, shY + pxH * 0.05 * stature);
        ctx.bezierCurveTo(
          shX - waistHalf * 0.90 + spineBow, (shY + hipY) * 0.55,
          hipX - hipHalf * 0.95 + spineBow * 0.5, hipY - pxH * 0.04,
          hipX - hipHalf * 0.92, hipY + pxH * 0.01
        );
        ctx.lineTo(hipX + hipHalf * 0.92, hipY + pxH * 0.01);
        ctx.bezierCurveTo(
          hipX + hipHalf * 0.95, hipY - pxH * 0.04,
          shX + waistHalf * 0.90, (shY + hipY) * 0.55,
          shX + shHalf * 0.88, shY + pxH * 0.05 * stature
        );
        ctx.quadraticCurveTo(shX + shHalf * 0.92, shY, neckBaseX + nwBot, neckBaseY);
        ctx.closePath();
        ctx.fill();

        drawSideArm(-1, 1);
        drawSideArm(1, -1);
      }
    }

    // Neck (drawn right below head, tucked seamlessly behind neckBase)
    ctx.beginPath();
    ctx.moveTo(neckBaseX - nwBot, neckBaseY + pxH * 0.008);
    ctx.lineTo(neckTopX - nwTop, neckTopY);
    ctx.lineTo(neckTopX + nwTop, neckTopY);
    ctx.lineTo(neckBaseX + nwBot, neckBaseY + pxH * 0.008);
    ctx.closePath();
    ctx.fill();

    // --- Head + Hair / Shawl Hood (rotated around neckTop by totalTilt) ---
    ctx.save();
    ctx.translate(neckTopX, neckTopY);
    ctx.rotate(totalTilt);

    if (resolvedHair === 'covered') {
      // Unified draped shawl/pallu hood flowing smoothly down into the shoulder cape
      ctx.beginPath();
      ctx.moveTo(-headRx * 1.25, headCy + headRy * 0.85);
      ctx.bezierCurveTo(-headRx * 1.32, headCy - headRy * 0.52, -headRx * 0.82, headCy - headRy * 1.18, 0, headCy - headRy * 1.16);
      ctx.bezierCurveTo(headRx * 0.90, headCy - headRy * 1.18, headRx * 1.38, headCy - headRy * 0.45, headRx * 1.28, headCy + headRy * 0.92);
      ctx.quadraticCurveTo(headRx * 1.54, headCy + headRy * 1.72, headRx * 0.78, headCy + headRy * 1.66);
      ctx.lineTo(-headRx * 0.86, headCy + headRy * 1.62);
      ctx.quadraticCurveTo(-headRx * 1.44, headCy + headRy * 1.50, -headRx * 1.25, headCy + headRy * 0.85);
      ctx.closePath();
      ctx.fill();
    } else {
      // Unified skull + tapered jaw (with slightly fuller crown for 'short' hair so no cap seam appears)
      const crownScale = resolvedHair === 'short' ? 1.06 : 1.02;
      ctx.beginPath();
      ctx.moveTo(0, headCy - headRy * crownScale);
      ctx.bezierCurveTo(headRx * 1.08, headCy - headRy * crownScale, headRx * 1.04, headCy + headRy * 0.08, headRx * 0.50, headCy + headRy * 0.78);
      ctx.quadraticCurveTo(0, headCy + headRy * 1.02, -headRx * 0.50, headCy + headRy * 0.78);
      ctx.bezierCurveTo(-headRx * 1.04, headCy + headRy * 0.08, -headRx * 1.08, headCy - headRy * crownScale, 0, headCy - headRy * crownScale);
      ctx.closePath();
      ctx.fill();

      if (resolvedHair === 'long-loose') {
        // Thick upper hair volume framing the sides of the head/neck + long loose swaying strands
        const hairLen = pxH * (isChild ? 0.22 : 0.27);
        const cosT = Math.cos(-totalTilt * 0.65);
        const sinT = Math.sin(-totalTilt * 0.65);
        const swayMain = Math.sin(phase * 1.3) * pxW * 0.020;

        ctx.beginPath();
        ctx.moveTo(-headRx * 1.15, headCy - headRy * 0.1);
        ctx.bezierCurveTo(-headRx * 1.22, headCy - headRy * 1.05, -headRx * 0.6, headCy - headRy * 1.16, 0, headCy - headRy * 1.14);
        ctx.bezierCurveTo(headRx * 0.6, headCy - headRy * 1.16, headRx * 1.22, headCy - headRy * 1.05, headRx * 1.15, headCy - headRy * 0.1);
        ctx.quadraticCurveTo(headRx * 1.38 + swayMain, headCy + hairLen * 0.55, headRx * 1.18 + swayMain, headCy + hairLen * 0.82);
        ctx.lineTo(headRx * 0.55, headCy + headRy * 1.15);
        ctx.lineTo(-headRx * 0.55, headCy + headRy * 1.15);
        ctx.lineTo(-headRx * 1.18 + swayMain, headCy + hairLen * 0.82);
        ctx.quadraticCurveTo(-headRx * 1.38 + swayMain, headCy + hairLen * 0.55, -headRx * 1.15, headCy - headRy * 0.1);
        ctx.closePath();
        ctx.fill();

        const strandCount = 6;
        for (let i = 0; i < strandCount; i++) {
          const side = i < 3 ? -1 : 1;
          const idx = i % 3;
          const rootX = side * headRx * (0.68 + idx * 0.16);
          const rootY = headCy - headRy * (0.42 - idx * 0.22);
          const sway = Math.sin(phase * 1.3 + i * 1.15) * pxW * 0.028;
          const dX = side * headRx * (0.48 + idx * 0.22) + sway;
          const dY = hairLen * (0.82 + (idx % 2) * 0.24);
          const tipX = rootX + dX * cosT - dY * sinT;
          const tipY = rootY + dX * sinT + dY * cosT;
          const ctrlX = (rootX + tipX) * 0.5 + side * headRx * 0.30 + sway * 0.6;
          const ctrlY = (rootY + tipY) * 0.5;
          const wRoot = Math.max(1, headRx * 0.30);
          const wTip = Math.max(1, headRx * 0.07);
          ctx.beginPath();
          ctx.moveTo(rootX - wRoot * 0.5, rootY);
          ctx.quadraticCurveTo(ctrlX - wTip, ctrlY, tipX - wTip * 0.5, tipY);
          ctx.lineTo(tipX + wTip * 0.5, tipY);
          ctx.quadraticCurveTo(ctrlX + wTip, ctrlY, rootX + wRoot * 0.5, rootY);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Eyes with faint radial glow (main pass only)
    if (!isRimPass && eyes) {
      const eyeCol = targetFogHex ? mixHex(eyes, targetFogHex, fog * 0.65) : eyes;
      const er = Math.max(1, headRy * 0.15);
      const glowR = er * 3.0;
      const sep = headRx * 0.38;
      const ey = headCy - headRy * 0.05;

      for (const sideX of [-sep, sep]) {
        const grad = ctx.createRadialGradient(sideX, ey, er * 0.15, sideX, ey, glowR);
        grad.addColorStop(0, hexWithAlpha(eyeCol, 0.35));
        grad.addColorStop(1, hexWithAlpha(eyeCol, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sideX, ey, glowR, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = eyeCol;
      for (const sideX of [-sep, sep]) {
        ctx.beginPath();
        ctx.arc(sideX, ey, er, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  };

  ctx.save();
  ctx.globalAlpha *= alphaFade;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (pose === 'hang') {
    ctx.strokeStyle = bodyHex;
    ctx.lineWidth = Math.max(1, pxW * 0.024);
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(neckTopX, neckTopY);
    ctx.stroke();
  }

  // Full-body silhouette rim: draw silhouette again offset 1-2% of pxW toward the light, under body fill
  if (rim) {
    const rimCol = targetFogHex ? mixHex(rim, targetFogHex, fog * 0.8) : rim;
    const rimDx = (rimSide === 'right' ? 1 : -1) * Math.max(1, pxW * 0.018);
    const rimDy = -pxH * 0.002;
    ctx.save();
    ctx.translate(rimDx, rimDy);
    paintSilhouette(rimCol, true);
    ctx.restore();
  }

  paintSilhouette(bodyHex, false);

  ctx.restore();
}

/**
 * Add a real-scale horror figure billboard anchored at ground (x, y, z) with w = height * 0.55.
 * Draws a soft contact shadow ellipse at the bottom of the billboard box beneath the feet
 * before calling drawFigure (chosen over a flat ground addQuad so segmented floor planes never
 * painter-occlude the shadow and the shadow edge stays softly feathered).
 */
export function figureBillboard(scene, { x = 0, y = 0, z = 0, height = 1.7, ...figOpts } = {}) {
  const w = height * 0.55;
  const h = height;
  return addBillboard(scene, {
    x,
    y,
    z,
    w,
    h,
    draw: (ctx, pw, ph, info) => {
      if (pw < 1 || ph < 1) return;
      const fog = clamp01(info?.fog ?? 0);
      const targetFogHex = figOpts.fogColor ?? info?.fogColor ?? null;
      const shadowHex = targetFogHex ? mixHex('#030406', targetFogHex, fog * 0.85) : '#030406';
      const baseAlpha = figOpts.pose === 'hang' ? 0.28 : 0.56;
      const shadowAlpha = baseAlpha * clamp01(1 - fog * 0.7);
      const rx = Math.max(1, pw * 0.44);
      const ry = Math.max(1, ph * 0.028);

      ctx.save();
      ctx.translate(pw * 0.5, ph * 0.985);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
      grad.addColorStop(0, hexWithAlpha(shadowHex, shadowAlpha));
      grad.addColorStop(0.6, hexWithAlpha(shadowHex, shadowAlpha * 0.45));
      grad.addColorStop(1, hexWithAlpha(shadowHex, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const resolvedOpts = figOpts.phase !== undefined
        ? figOpts
        : { ...figOpts, phase: (info?.t ?? 0) * 1.6 };
      drawFigure(ctx, pw, ph, info, resolvedOpts);
    },
  });
}

// ---------------------------------------------------------------------------
// 1. Railway Platform
// ---------------------------------------------------------------------------
function buildRailwayPlatform(seed, labels = {}, mood = 'cold-tube') {
  const rng = mulberry32(seed);
  const hue = (rng() * 2 - 1) * 9.5;
  const s = (hex) => shiftHue(hex, hue);

  const MOODS = {
    'cold-tube': {
      bg: s('#060709'),
      fog: s('#181b20'),
      fogNear: 4.0,
      fogFar: 26,
      ambient: 0.12,
      key: s('#dce4ec'),
      accent: s('#e63b3b'),
      shadow: s('#07080a'),
      keyLight: 'tube',
      bloom: 0.2,
      mist: 0.14,
      dust: 0.34,
    },
    'sodium-rain': {
      bg: s('#070605'),
      fog: s('#1a1510'),
      fogNear: 3.8,
      fogFar: 24,
      ambient: 0.12,
      key: s('#ff9f46'),
      accent: s('#e63b3b'),
      shadow: s('#060504'),
      keyLight: 'sodium',
      bloom: 0.22,
      mist: 0.18,
      dust: 0,
    },
    'blackout-signal': {
      bg: s('#070405'),
      fog: s('#2c1114'),
      fogNear: 2.8,
      fogFar: 20,
      ambient: 0.12,
      key: s('#cdd6dc'),
      accent: s('#ff2e3a'),
      shadow: s('#050203'),
      keyLight: 'signal',
      bloom: 0.24,
      mist: 0.36,
      dust: 0.18,
    },
  };
  const cfg = MOODS[mood];
  const look = {
    bg: cfg.bg,
    fog: cfg.fog,
    key: cfg.key,
    accent: cfg.accent,
    shadow: cfg.shadow,
    keyLight: cfg.keyLight,
    letterbox: false,
    bloom: cfg.bloom,
    mist: cfg.mist,
    dust: cfg.dust,
  };

  const tubePositions = [
    { x: -2.1, y: 3.35, z: 5.0 + (rng() - 0.5) * 1.0 },
    { x: -2.1, y: 3.35, z: 12.0 + (rng() - 0.5) * 1.2 },
    { x: -2.1, y: 3.35, z: 19.5 + (rng() - 0.5) * 1.2 },
  ];
  const signalPos = { x: 2.35, y: 2.35, z: 23.5 };

  const sceneLights =
    mood === 'blackout-signal'
      ? [
          {
            type: 'point',
            x: tubePositions[1].x,
            y: tubePositions[1].y - 0.2,
            z: tubePositions[1].z,
            color: look.key,
            intensity: 0.85,
            range: 6.5,
          },
          {
            type: 'point',
            x: signalPos.x,
            y: signalPos.y,
            z: signalPos.z,
            color: look.accent,
            intensity: 1.85,
            range: 14.0,
          },
          {
            type: 'dir',
            dir: [-0.45, -0.35, -0.8],
            color: s('#cc323c'),
            intensity: 0.55,
          },
        ]
      : [
          ...tubePositions.map((p) => ({
            type: 'point',
            x: p.x,
            y: p.y - 0.2,
            z: p.z,
            color: look.key,
            intensity: mood === 'sodium-rain' ? 1.15 : 1.05,
            range: mood === 'sodium-rain' ? 7.2 : 7.0,
          })),
          {
            type: 'point',
            x: signalPos.x,
            y: signalPos.y,
            z: signalPos.z,
            color: look.accent,
            intensity: mood === 'sodium-rain' ? 0.72 : 0.85,
            range: 5.5,
          },
        ];

  const scene = createScene3D({
    background: look.bg,
    fog: { color: look.fog, near: cfg.fogNear, far: cfg.fogFar },
    ambient: cfg.ambient,
    lights: sceneLights,
  });

  // Concrete platform slab (top y=0, extends x: -4.8..-0.22 so it doesn't overlap yellow edge)
  addPlane(scene, {
    x: -2.51, y: 0, z: 14, w: 4.58, d: 28, axis: 'y',
    color: s('#31353a'),
    stripes: { count: 16, color: s('#222529'), width: 0.08 },
  });
  // Yellow safety edge line along platform rim (16 segments matching platform stripes to avoid sawtooth)
  addPlane(scene, {
    x: -0.11, y: 0, z: 14, w: 0.22, d: 28, axis: 'y',
    color: s('#b89422'),
    stripes: { count: 16, color: s('#997a1a'), width: 0.08 },
  });
  // Platform vertical curb down to track bed
  addPlane(scene, {
    x: 0, y: -0.38, z: 14, w: 0.76, d: 28, axis: 'x',
    color: s('#1a1d21'),
  });

  // Track bed & sleepers (x: 0..3.6, y = -0.76)
  addPlane(scene, {
    x: 1.8, y: -0.76, z: 14, w: 3.6, d: 28, axis: 'y',
    color: s('#111316'),
    stripes: { count: 28, color: s('#1f1c19'), width: 0.28 },
  });
  addSegmentedLine(scene, { x: 0.95, y: -0.73, z: 0.5 }, { x: 0.95, y: -0.73, z: 27.5 }, s('#6a7178'), 5, 1.5);
  addSegmentedLine(scene, { x: 2.35, y: -0.73, z: 0.5 }, { x: 2.35, y: -0.73, z: 27.5 }, s('#6a7178'), 5, 1.5);

  // Back wall & canopy ceiling
  addPlane(scene, {
    x: -4.8, y: 1.8, z: 14, w: 3.6, d: 28, axis: 'x',
    color: s('#25292e'),
    stripes: { count: 10, color: s('#191c20'), width: 0.08 },
  });
  addPlane(scene, {
    x: -2.3, y: 3.6, z: 14, w: 5.2, d: 28, axis: 'y',
    color: s('#14171a'),
  });

  // Shuttered blue-grey windows along back wall
  for (let wz = 4; wz <= 22; wz += 4.5) {
    addQuad(scene, {
      points: [
        { x: -4.76, y: 1.2, z: wz - 0.7 },
        { x: -4.76, y: 2.4, z: wz - 0.7 },
        { x: -4.76, y: 2.4, z: wz + 0.7 },
        { x: -4.76, y: 1.2, z: wz + 0.7 },
      ],
      color: s('#111c26'),
    });
  }

  // Far end station room wall + dark doorway
  addPlane(scene, { x: -2.4, y: 1.8, z: 26, w: 4.8, d: 3.6, axis: 'z', color: s('#171c1e') });
  addBox(scene, { x: -2.5, y: 0, z: 25.8, w: 1.1, h: 2.2, d: 0.15, color: s('#050607') });

  // Overhead tube light fixtures
  for (let i = 0; i < tubePositions.length; i++) {
    const tp = tubePositions[i];
    let fixtureCol = s('#e4f7f2');
    let fixtureEm = 1.0;
    if (mood === 'sodium-rain') {
      fixtureCol = s('#ffb86c');
    } else if (mood === 'blackout-signal') {
      if (i === 1) {
        fixtureCol = s('#c8d4da');
        fixtureEm = 0.9;
      } else {
        fixtureCol = s('#15181c');
        fixtureEm = 0;
      }
    }
    addBox(scene, {
      x: tp.x, y: tp.y, z: tp.z, w: 0.22, h: 0.08, d: 1.5,
      color: fixtureCol, emissive: fixtureEm,
    });
  }

  // Benches (3-5) with seated figures
  const benchCount = 3 + Math.floor(rng() * 3);
  const benchZBase = 5.5;
  const benchStep = 14.5 / benchCount;
  let bench5Pos = { x: -3.2, y: 0, z: 12.5 };

  for (let i = 0; i < benchCount; i++) {
    const bz = benchZBase + i * benchStep + (rng() - 0.5) * 0.7;
    const bx = -3.35 + (rng() - 0.5) * 0.25;
    addBox(scene, { x: bx, y: 0, z: bz, w: 0.65, h: 0.45, d: 1.65, color: s('#1a1f21') });
    addBox(scene, { x: bx - 0.28, y: 0.45, z: bz, w: 0.1, h: 0.55, d: 1.65, color: s('#131718') });

    const figSide = rng() > 0.5 ? 0.2 : -0.2;
    addBillboard(scene, {
      x: bx + 0.05, y: 0.28, z: bz + figSide, w: 0.75, h: 1.15,
      draw: (ctx, pw, ph, info) => {
        drawFigure(ctx, pw, ph, info, {
          pose: 'sit',
          color: look.shadow,
          rim: look.key,
          fogColor: look.fog,
        });
      },
    });
    if (i === Math.min(2, benchCount - 1)) {
      bench5Pos = { x: bx + 0.45, y: 0, z: bz };
    }
  }

  // Trash bin / pillar prop
  addBox(scene, { x: -1.1, y: 0, z: 16.5 + (rng() - 0.5) * 2, w: 0.48, h: 0.75, d: 0.48, color: s('#161b1d') });

  // Wall clock billboard
  const clockZ = 11.2 + (rng() - 0.5) * 1.0;
  addBillboard(scene, {
    x: -3.65, y: 2.35, z: clockZ, w: 0.85, h: 0.85,
    draw: (ctx, pw, ph, info) => {
      const f = info.fog;
      const r = Math.min(pw, ph) * 0.44;
      ctx.save();
      ctx.fillStyle = mixHex('#c8d4d2', look.fog, f * 0.85);
      ctx.strokeStyle = mixHex('#182022', look.fog, f * 0.85);
      ctx.lineWidth = Math.max(1, pw * 0.06);
      ctx.beginPath();
      ctx.arc(pw * 0.5, ph * 0.5, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pw * 0.5, ph * 0.5);
      ctx.lineTo(pw * 0.5, ph * 0.5 - r * 0.62);
      ctx.moveTo(pw * 0.5, ph * 0.5);
      ctx.lineTo(pw * 0.5 + r * 0.52, ph * 0.5 + r * 0.25);
      ctx.stroke();
      ctx.restore();
    },
  });

  // Station board billboard (labels.station || 'BHULGANJ')
  const stationText = String(labels.station || 'BHULGANJ').toUpperCase();
  const boardZ = 18.2 + (rng() - 0.5) * 1.0;
  addBillboard(scene, {
    x: -3.2, y: 2.2, z: boardZ, w: 2.1, h: 0.72,
    draw: (ctx, pw, ph, info) => {
      ensureFontsLoaded();
      const f = info.fog;
      ctx.save();
      ctx.fillStyle = mixHex('#13191c', look.fog, f * 0.8);
      ctx.strokeStyle = mixHex('#b87436', look.fog, f * 0.8);
      ctx.lineWidth = Math.max(1, ph * 0.08);
      ctx.fillRect(0, 0, pw, ph);
      ctx.strokeRect(0, 0, pw, ph);
      const fontSize = Math.max(6, Math.round(ph * 0.44));
      ctx.font = `bold ${fontSize}px "Noto Sans", "DejaVu Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = mixHex('#d8b68e', look.fog, f * 0.8);
      ctx.fillText(stationText, pw * 0.5, ph * 0.53, pw * 0.88);
      ctx.restore();
    },
  });

  // Distant red signal post
  addBox(scene, { x: signalPos.x, y: -0.76, z: signalPos.z, w: 0.14, h: 3.1, d: 0.14, color: s('#202628') });
  addBox(scene, { x: signalPos.x, y: signalPos.y, z: signalPos.z - 0.08, w: 0.22, h: 0.22, d: 0.12, color: look.accent, emissive: 1.0 });

  const anchors = {
    subject: { x: bench5Pos.x, y: 0, z: bench5Pos.z },
    bench5: bench5Pos,
    near: { x: -1.4, y: 0, z: 4.5 },
    far: { x: -1.6, y: 0, z: 23.0 },
    signal: signalPos,
    board: { x: -3.2, y: 2.2, z: boardZ },
  };

  const cameras = buildStandardCameras(
    {
      establish: [
        lookKey(0, { x: -0.7, y: 1.65, z: 1.2 }, { x: -2.0, y: 1.3, z: 16 }, { fov: 62 }),
        lookKey(1, { x: -0.85, y: 1.65, z: 4.2 }, { x: -2.1, y: 1.3, z: 18 }, { fov: 60 }),
      ],
      push: [
        lookKey(0, { x: -1.4, y: 1.45, z: 4.5 }, { x: bench5Pos.x, y: 1.0, z: bench5Pos.z }, { fov: 56 }),
        lookKey(1, { x: -1.9, y: 1.35, z: bench5Pos.z - 2.6 }, { x: bench5Pos.x, y: 0.95, z: bench5Pos.z }, { fov: 50 }),
      ],
      low: [
        lookKey(0, { x: -0.35, y: 0.28, z: 2.5 }, { x: -2.1, y: 2.2, z: 16 }, { fov: 66 }),
        lookKey(1, { x: -0.45, y: 0.32, z: 5.5 }, { x: -2.2, y: 2.3, z: 18 }, { fov: 64 }),
      ],
      dutch: [
        lookKey(0, { x: -1.2, y: 1.55, z: 3.0 }, { x: -2.2, y: 1.25, z: 16 }, { roll: 9.5, fov: 58 }),
        lookKey(1, { x: -1.3, y: 1.5, z: 6.5 }, { x: -2.3, y: 1.25, z: 17 }, { roll: 13.0, fov: 56 }),
      ],
      pov: [
        lookKey(0, { x: -1.5, y: 1.6, z: 2.5 }, { x: -2.2, y: 1.4, z: 18 }, { roll: -1.2, fov: 62, ease: 'linear' }),
        lookKey(0.25, { x: -1.45, y: 1.66, z: 4.8 }, { x: -2.2, y: 1.4, z: 18 }, { roll: 1.0, fov: 62, ease: 'linear' }),
        lookKey(0.5, { x: -1.52, y: 1.58, z: 7.2 }, { x: -2.3, y: 1.35, z: 18 }, { roll: -1.1, fov: 62, ease: 'linear' }),
        lookKey(0.75, { x: -1.46, y: 1.65, z: 9.5 }, { x: -2.3, y: 1.35, z: 18 }, { roll: 1.1, fov: 62, ease: 'linear' }),
        lookKey(1, { x: -1.5, y: 1.6, z: 11.8 }, { x: -2.3, y: 1.3, z: 18 }, { roll: 0, fov: 62, ease: 'linear' }),
      ],
      reveal: [
        lookKey(0, { x: -0.9, y: 1.5, z: 5.5 }, { x: 2.2, y: 0.4, z: 17 }, { fov: 58 }),
        lookKey(1, { x: -1.2, y: 1.4, z: 6.8 }, { x: bench5Pos.x, y: 1.0, z: bench5Pos.z }, { fov: 54 }),
      ],
    },
    seed
  );

  const fx = (ctx, cam, w, h, t) => {
    if (mood === 'sodium-rain') {
      for (let i = 0; i < tubePositions.length; i++) {
        const tp = tubePositions[i];
        const flk = i === 1 ? 0.14 : 0.06;
        drawLightCone(ctx, cam, w, h, {
          origin: { x: tp.x, y: tp.y - 0.05, z: tp.z },
          dir: { x: 0, y: -1, z: 0 },
          length: 3.4,
          spread: 34,
          color: look.key,
          intensity: 0.16,
          t,
          flicker: flk,
        });
        drawGlow(ctx, cam, w, h, {
          pos: { x: tp.x, y: tp.y - 0.04, z: tp.z },
          radius: 0.7,
          color: look.key,
          intensity: 0.52,
          t,
          flicker: flk,
        });
        // Wet floor sheen: faint warm reflection stretched along platform concrete
        const fp = project(cam, { x: tp.x, y: 0.02, z: tp.z }, w, h);
        if (fp) {
          const rx = Math.max(8, 0.72 * fp.scale);
          const ry = Math.max(12, 1.85 * fp.scale);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.translate(fp.x, fp.y);
          ctx.scale(1, ry / rx);
          const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
          grad.addColorStop(0, 'rgba(255, 168, 82, 0.24)');
          grad.addColorStop(0.5, 'rgba(255, 138, 52, 0.09)');
          grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      drawGlow(ctx, cam, w, h, {
        pos: signalPos,
        radius: 0.85,
        color: look.accent,
        intensity: 0.55,
        t,
        flicker: 0.1,
      });
      drawRain(ctx, cam, w, h, t, {
        seed: seed + 1000,
        count: 220,
        box: { min: { x: -4.4, y: -0.7, z: 1.0 }, max: { x: 3.4, y: 3.5, z: 22 } },
        color: s('#ffd4a3'),
        alpha: 0.34,
        speed: 9.5,
        angle: 0.13,
        length: 0.36,
      });
      drawMist(ctx, w, h, t, {
        color: s('#3b2816'),
        y: 0.75,
        height: 0.22,
        alpha: 0.18,
        speed: 0.015,
        layers: 2,
        seed: seed + 1000,
      });
      bloomPass(ctx, w, h, { strength: 0.22, radius: 0.015 });
      drawVignette3D(ctx, w, h, { strength: 0.62, color: look.shadow });
      return;
    }

    if (mood === 'blackout-signal') {
      const tp = tubePositions[1];
      drawLightCone(ctx, cam, w, h, {
        origin: { x: tp.x, y: tp.y - 0.05, z: tp.z },
        dir: { x: 0, y: -1, z: 0 },
        length: 3.3,
        spread: 32,
        color: look.key,
        intensity: 0.16,
        t,
        flicker: 0.42,
      });
      drawGlow(ctx, cam, w, h, {
        pos: { x: tp.x, y: tp.y - 0.04, z: tp.z },
        radius: 0.62,
        color: look.key,
        intensity: 0.58,
        t,
        flicker: 0.42,
      });
      drawMist(ctx, w, h, t, {
        color: s('#5c1c24'),
        y: 0.66,
        height: 0.38,
        alpha: 0.36,
        speed: 0.012,
        layers: 3,
        seed: seed + 1000,
      });
      drawGlow(ctx, cam, w, h, {
        pos: signalPos,
        radius: 2.8,
        color: look.accent,
        intensity: 1.0,
        t,
        flicker: 0.12,
      });
      drawGlow(ctx, cam, w, h, {
        pos: signalPos,
        radius: 0.65,
        color: '#ffb8bc',
        intensity: 0.95,
        t,
        flicker: 0.12,
      });
      drawDust(ctx, cam, w, h, t, {
        seed: seed + 1000,
        count: 40,
        box: { min: { x: -4.2, y: 0.2, z: 1.5 }, max: { x: 2.2, y: 3.0, z: 18 } },
        color: s('#ff8c92'),
        size: 0.013,
        alpha: 0.24,
        lights: [{ pos: signalPos, range: 9, intensity: 1.3, color: look.accent }],
      });
      bloomPass(ctx, w, h, { strength: 0.24, radius: 0.016 });
      drawVignette3D(ctx, w, h, { strength: 0.68, color: look.shadow });
      return;
    }

    for (let i = 0; i < tubePositions.length; i++) {
      const tp = tubePositions[i];
      const flk = i === 1 ? 0.18 : 0.06;
      drawLightCone(ctx, cam, w, h, {
        origin: { x: tp.x, y: tp.y - 0.05, z: tp.z },
        dir: { x: 0, y: -1, z: 0 },
        length: 3.4,
        spread: 32,
        color: look.key,
        intensity: 0.14,
        t,
        flicker: flk,
      });
      drawGlow(ctx, cam, w, h, {
        pos: { x: tp.x, y: tp.y - 0.04, z: tp.z },
        radius: 0.65,
        color: look.key,
        intensity: 0.48,
        t,
        flicker: flk,
      });
    }
    drawGlow(ctx, cam, w, h, {
      pos: signalPos,
      radius: 0.9,
      color: look.accent,
      intensity: 0.65,
      t,
      flicker: 0.1,
    });
    drawDust(ctx, cam, w, h, t, {
      seed,
      count: 65,
      box: { min: { x: -4.2, y: 0.2, z: 1.5 }, max: { x: 2.2, y: 3.0, z: 18 } },
      color: look.key,
      size: 0.014,
      alpha: 0.34,
      lights: tubePositions.map((p) => ({ pos: p, range: 4.5, intensity: 1.0, color: look.key })),
    });
    bloomPass(ctx, w, h, { strength: 0.18, radius: 0.015 });
    drawVignette3D(ctx, w, h, { strength: 0.62, color: look.shadow });
  };

  return { name: 'railway-platform', seed, mood, scene, look, anchors, cameras, fx };
}

// ---------------------------------------------------------------------------
// 2. Level Crossing
// ---------------------------------------------------------------------------
function stormLightning(t) {
  // At most 2 brief pulses per 5 s window, >= 2.2 s apart (never > 3 flashes/s)
  const phase = ((t % 5) + 5) % 5;
  const pulse = (center, width) => {
    const d = Math.abs(phase - center);
    return d < width ? Math.pow(1 - d / width, 2) : 0;
  };
  return Math.max(pulse(1.5, 0.18), pulse(3.8, 0.16));
}

function buildLevelCrossing(seed, labels = {}, mood = 'moonlit-teal') {
  void labels;
  const rng = mulberry32(seed);
  const hue = (rng() * 2 - 1) * 9.5;
  const s = (hex) => shiftHue(hex, hue);

  const MOODS = {
    'moonlit-teal': {
      bg: s('#04151a'),
      fog: s('#1a454f'),
      fogNear: 6,
      fogFar: 36,
      ambient: 0.26,
      key: s('#a8ebf2'),
      keyIntensity: 1.1,
      accent: s('#ff2e38'),
      shadow: s('#030d11'),
      keyLight: 'moon',
      bloom: 0.26,
      mist: 0.56,
      dust: 0.12,
    },
    'monsoon-storm': {
      bg: s('#060b16'),
      fog: s('#16253c'),
      fogNear: 4.5,
      fogFar: 28,
      ambient: 0.22,
      key: s('#88a8d6'),
      keyIntensity: 0.92,
      accent: s('#ff2e38'),
      shadow: s('#04070e'),
      keyLight: 'storm',
      bloom: 0.22,
      mist: 0.34,
      dust: 0,
    },
    'dawn-fog': {
      bg: s('#211b24'),
      fog: s('#4c4050'),
      fogNear: 2.8,
      fogFar: 19.5,
      ambient: 0.22,
      key: s('#bfa8c2'),
      keyIntensity: 0.72,
      accent: s('#ff2e38'),
      shadow: s('#0c090e'),
      keyLight: 'dawn',
      bloom: 0.18,
      mist: 0.65,
      dust: 0,
    },
  };
  const cfg = MOODS[mood];
  const look = {
    bg: cfg.bg,
    fog: cfg.fog,
    key: cfg.key,
    accent: cfg.accent,
    shadow: cfg.shadow,
    keyLight: cfg.keyLight,
    letterbox: true,
    bloom: cfg.bloom,
    mist: cfg.mist,
    dust: cfg.dust,
  };

  const moonXNorm = 0.26 + rng() * 0.48;
  const moonYNorm = 0.21 + rng() * 0.07;
  const hillOffsets = Array.from({ length: 7 }, () => (rng() - 0.5) * 0.05);

  const backgroundFn = (ctx, w, h, t = 0) => {
    let skyTop = s('#031015');
    let skyMid = s('#0b2a33');
    let skyHoriz = s('#275f69');
    let gnd = s('#08181d');
    let hillCol = s('#0c242b');

    if (mood === 'monsoon-storm') {
      const flash = stormLightning(t);
      skyTop = flash > 0 ? mixHex(s('#050a14'), '#465e82', flash * 0.45) : s('#050a14');
      skyMid = flash > 0 ? mixHex(s('#0f1d33'), '#567098', flash * 0.5) : s('#0f1d33');
      skyHoriz = flash > 0 ? mixHex(s('#223859'), '#6b88b0', flash * 0.55) : s('#223859');
      gnd = s('#09101c');
      hillCol = s('#0b1526');
    } else if (mood === 'dawn-fog') {
      skyTop = s('#1b1620');
      skyMid = s('#362c3b');
      skyHoriz = s('#5d4d61');
      gnd = s('#131016');
      hillCol = s('#221b26');
    }

    const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.54);
    skyGrad.addColorStop(0, skyTop);
    skyGrad.addColorStop(0.55, skyMid);
    skyGrad.addColorStop(1, skyHoriz);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h * 0.55);

    ctx.fillStyle = gnd;
    ctx.fillRect(0, h * 0.52, w, h * 0.48);

    if (mood === 'moonlit-teal') {
      // Big glowing moon
      const mx = w * moonXNorm;
      const my = h * moonYNorm;
      const mr = w * 0.056;
      const mHalo = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 3.4);
      mHalo.addColorStop(0, 'rgba(218, 246, 250, 0.72)');
      mHalo.addColorStop(0.35, 'rgba(130, 215, 226, 0.24)');
      mHalo.addColorStop(1, 'rgba(39, 95, 105, 0)');
      ctx.fillStyle = mHalo;
      ctx.beginPath();
      ctx.arc(mx, my, mr * 3.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = s('#e2f7fa');
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant hill silhouettes along horizon
    const hy = h * 0.51;
    ctx.fillStyle = hillCol;
    ctx.beginPath();
    ctx.moveTo(0, hy + h * 0.05);
    for (let i = 0; i <= 6; i++) {
      const px = (i / 6) * w;
      const py = hy - Math.sin((i / 6) * Math.PI * 2.2 + seed) * h * 0.032 + hillOffsets[i] * h;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(w, hy + h * 0.05);
    ctx.closePath();
    ctx.fill();
  };

  const signalPos = { x: -1.65, y: 2.4, z: 14.2 };
  const barrierZ = 10.5 + (rng() - 0.5) * 1.2;

  const scene = createScene3D({
    background: backgroundFn,
    fog: { color: look.fog, near: cfg.fogNear, far: cfg.fogFar },
    ambient: cfg.ambient,
    lights: [
      { type: 'dir', dir: [0.3, -0.75, 0.55], color: look.key, intensity: cfg.keyIntensity },
      { type: 'point', x: signalPos.x, y: signalPos.y, z: signalPos.z, color: look.accent, intensity: 0.9, range: 5 },
    ],
  });

  // Ground & gravel track bed (track bed slightly recessed at y=-0.04 so rails at y=0.06 never clip)
  addPlane(scene, { x: -9.6, y: 0, z: 22, w: 16.8, d: 44, axis: 'y', color: s('#0f2329') });
  addPlane(scene, { x: 9.6, y: 0, z: 22, w: 16.8, d: 44, axis: 'y', color: s('#0f2329') });
  for (let tz = 2; tz < 44; tz += 4) {
    addPlane(scene, { x: 0, y: -0.04, z: tz, w: 2.4, d: 4.0, axis: 'y', color: s('#13262c') });
  }
  // Road crossing strips beside tracks
  addPlane(scene, { x: -5.2, y: 0.01, z: barrierZ + 0.7, w: 8.0, d: 3.0, axis: 'y', color: s('#1b2e34') });
  addPlane(scene, { x: 5.2, y: 0.01, z: barrierZ + 0.7, w: 8.0, d: 3.0, axis: 'y', color: s('#1b2e34') });

  // Sleepers and converging steel rails (segmented to match depth cleanly)
  for (let sz = 1.0; sz <= 41.5; sz += 1.15) {
    addLine(scene, { a: { x: -1.05, y: 0.02, z: sz }, b: { x: 1.05, y: 0.02, z: sz }, color: s('#2c3b3d'), width: 5 });
  }
  addSegmentedLine(scene, { x: -0.75, y: 0.06, z: 0.5 }, { x: -0.75, y: 0.06, z: 42 }, s('#89a6ab'), 5, 1.15);
  addSegmentedLine(scene, { x: 0.75, y: 0.06, z: 0.5 }, { x: 0.75, y: 0.06, z: 42 }, s('#89a6ab'), 5, 1.15);

  // Boom barrier with black/white stripes
  addBox(scene, { x: -3.6, y: 0, z: barrierZ, w: 0.28, h: 1.55, d: 0.28, color: s('#141f22') });
  addBox(scene, { x: 3.6, y: 0, z: barrierZ, w: 0.22, h: 1.25, d: 0.22, color: s('#141f22') });
  const segCount = 10;
  const spanW = 7.0;
  const segW = spanW / segCount;
  for (let i = 0; i < segCount; i++) {
    const sx = -spanW * 0.5 + (i + 0.5) * segW;
    const isWhite = i % 2 === 0;
    addBox(scene, {
      x: sx, y: 1.12, z: barrierZ, w: segW * 0.98, h: 0.16, d: 0.12,
      color: isWhite ? s('#dceef0') : s('#171a1c'),
      emissive: isWhite ? 0.35 : 0,
    });
  }

  // Signal post + red lamp box
  addBox(scene, { x: signalPos.x, y: 0, z: signalPos.z, w: 0.14, h: 2.6, d: 0.14, color: s('#131c1e') });
  addBox(scene, { x: signalPos.x, y: signalPos.y, z: signalPos.z - 0.08, w: 0.24, h: 0.24, d: 0.14, color: look.accent, emissive: 1.0 });

  // Overhead utility poles & wires
  for (let pz = 14; pz <= 34; pz += 10) {
    addBox(scene, { x: 2.6, y: 0, z: pz, w: 0.12, h: 4.2, d: 0.12, color: s('#0f1c20') });
    addBox(scene, { x: -2.6, y: 0, z: pz, w: 0.12, h: 4.2, d: 0.12, color: s('#0f1c20') });
  }
  addSegmentedLine(scene, { x: -2.6, y: 4.0, z: 4 }, { x: -2.6, y: 4.0, z: 36 }, s('#24474f'), 2, 2.0);
  addSegmentedLine(scene, { x: 2.6, y: 4.0, z: 4 }, { x: 2.6, y: 4.0, z: 36 }, s('#24474f'), 2, 2.0);

  // Town silhouette blocks on left/right with small warm emissive windows
  const blockCount = 6 + Math.floor(rng() * 4);
  for (let i = 0; i < blockCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const bx = side * (5.2 + rng() * 3.8);
    const bz = 14 + i * 2.3 + rng() * 1.2;
    const bw = 2.0 + rng() * 1.6;
    const bh = 2.4 + rng() * 2.8;
    const bd = 2.0 + rng() * 1.4;
    addBox(scene, { x: bx, y: 0, z: bz, w: bw, h: bh, d: bd, color: s('#0a181c') });

    // 1-2 small warm emissive windows facing the crossing
    const winCount = 1 + Math.floor(rng() * 2);
    for (let wi = 0; wi < winCount; wi++) {
      const wy = 0.8 + rng() * (bh - 1.3);
      const wz = bz - bd * 0.5 - 0.02;
      const wx = bx + (rng() - 0.5) * (bw * 0.45);
      addQuad(scene, {
        points: [
          { x: wx - 0.18, y: wy - 0.22, z: wz },
          { x: wx - 0.18, y: wy + 0.22, z: wz },
          { x: wx + 0.18, y: wy + 0.22, z: wz },
          { x: wx + 0.18, y: wy - 0.22, z: wz },
        ],
        color: s('#ff9c3b'),
        emissive: mood === 'dawn-fog' ? 0.25 : 0.95,
      });
    }
  }

  const anchors = {
    subject: { x: 0, y: 0, z: barrierZ + 5.5 },
    barrier: { x: 0, y: 0, z: barrierZ },
    near: { x: 0, y: 0, z: 4.5 },
    far: { x: 0, y: 0, z: 30 },
    signal: signalPos,
    town: { x: -5.5, y: 0, z: 18 },
  };

  const cameras = buildStandardCameras(
    {
      establish: [
        lookKey(0, { x: 0, y: 1.35, z: 2.2 }, { x: 0, y: 1.15, z: 18 }, { fov: 58 }),
        lookKey(1, { x: 0, y: 1.38, z: 4.8 }, { x: 0, y: 1.1, z: 18 }, { fov: 56 }),
      ],
      push: [
        lookKey(0, { x: 0, y: 1.2, z: 4.0 }, { x: 0, y: 1.0, z: anchors.subject.z }, { fov: 54 }),
        lookKey(1, { x: 0, y: 1.15, z: barrierZ + 1.8 }, { x: 0, y: 1.0, z: anchors.subject.z }, { fov: 48 }),
      ],
      low: [
        lookKey(0, { x: 0.2, y: 0.24, z: 3.5 }, { x: 0, y: 2.1, z: barrierZ + 4 }, { fov: 64 }),
        lookKey(1, { x: -0.1, y: 0.28, z: 6.0 }, { x: 0, y: 2.0, z: barrierZ + 4 }, { fov: 62 }),
      ],
      dutch: [
        lookKey(0, { x: -0.6, y: 1.15, z: 3.5 }, { x: 0, y: 1.3, z: barrierZ + 4 }, { roll: 9.0, fov: 56 }),
        lookKey(1, { x: -0.4, y: 1.15, z: 6.5 }, { x: 0, y: 1.3, z: barrierZ + 4 }, { roll: 12.5, fov: 54 }),
      ],
      pov: [
        lookKey(0, { x: -0.3, y: 1.5, z: 2.5 }, { x: 0, y: 1.2, z: barrierZ + 4 }, { roll: -1.0, fov: 60, ease: 'linear' }),
        lookKey(0.5, { x: 0.25, y: 1.56, z: 5.5 }, { x: 0, y: 1.2, z: barrierZ + 4 }, { roll: 1.2, fov: 60, ease: 'linear' }),
        lookKey(1, { x: 0, y: 1.5, z: 8.5 }, { x: 0, y: 1.15, z: barrierZ + 4 }, { roll: 0, fov: 60, ease: 'linear' }),
      ],
      reveal: [
        lookKey(0, { x: 1.2, y: 1.35, z: 5.0 }, { x: -4.8, y: 1.8, z: 16 }, { fov: 56 }),
        lookKey(1, { x: 0.2, y: 1.3, z: 6.2 }, { x: anchors.subject.x, y: 1.0, z: anchors.subject.z }, { fov: 52 }),
      ],
    },
    seed
  );

  const fx = (ctx, cam, w, h, t) => {
    if (mood === 'monsoon-storm') {
      drawMist(ctx, w, h, t, {
        color: s('#1f324d'),
        y: 0.52,
        height: 0.18,
        alpha: 0.3,
        speed: 0.022,
        layers: 3,
        seed: seed + 1000,
      });
      drawRain(ctx, cam, w, h, t, {
        seed: seed + 1000,
        count: 290,
        box: { min: { x: -5, y: 0, z: 1 }, max: { x: 5, y: 5, z: 24 } },
        color: s('#9ebce0'),
        alpha: 0.42,
        speed: 12,
        angle: 0.22,
        length: 0.44,
      });
      drawGlow(ctx, cam, w, h, {
        pos: signalPos,
        radius: 0.9,
        color: look.accent,
        intensity: 0.9,
        t,
        flicker: 0.14,
      });
      const flash = stormLightning(t);
      if (flash > 0.01) {
        ctx.save();
        ctx.fillStyle = `rgba(195,218,250,${(flash * 0.22).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
      bloomPass(ctx, w, h, { strength: 0.2, radius: 0.014 });
      drawVignette3D(ctx, w, h, { strength: 0.54, color: look.shadow });
      drawLetterbox(ctx, w, h, { visible: 0.62, color: '#000000', progress: 1 });
      return;
    }

    if (mood === 'dawn-fog') {
      drawMist(ctx, w, h, t, {
        color: s('#7d6982'),
        y: 0.56,
        height: 0.28,
        alpha: 0.5,
        speed: 0.014,
        layers: 3,
        seed: seed + 1000,
      });
      drawGlow(ctx, cam, w, h, {
        pos: signalPos,
        radius: 0.95,
        color: look.accent,
        intensity: 0.92,
        t,
        flicker: 0.12,
      });
      bloomPass(ctx, w, h, { strength: 0.18, radius: 0.014 });
      drawVignette3D(ctx, w, h, { strength: 0.6, color: look.shadow });
      drawLetterbox(ctx, w, h, { visible: 0.62, color: '#000000', progress: 1 });
      return;
    }

    drawMist(ctx, w, h, t, {
      color: s('#2e6f7a'),
      y: 0.51,
      height: 0.16,
      alpha: 0.42,
      speed: 0.015,
      layers: 3,
      seed,
    });
    drawGlow(ctx, cam, w, h, {
      pos: signalPos,
      radius: 0.85,
      color: look.accent,
      intensity: 0.85,
      t,
      flicker: 0.14,
    });
    bloomPass(ctx, w, h, { strength: 0.22, radius: 0.014 });
    drawVignette3D(ctx, w, h, { strength: 0.48, color: look.shadow });
    drawLetterbox(ctx, w, h, { visible: 0.62, color: '#000000', progress: 1 });
  };

  return { name: 'level-crossing', seed, mood, scene, look, anchors, cameras, fx };
}

// ---------------------------------------------------------------------------
// 3. Haveli Corridor
// ---------------------------------------------------------------------------
function buildHaveliCorridor(seed, labels = {}, mood = 'lantern-amber') {
  void labels;
  const rng = mulberry32(seed);
  const hue = (rng() * 2 - 1) * 9.5;
  const s = (hex) => shiftHue(hex, hue);

  const MOODS = {
    'lantern-amber': {
      bg: s('#070504'),
      fog: s('#120e0b'),
      fogNear: 2.0,
      fogFar: 16.5,
      ambient: 0.05,
      key: s('#f5be82'),
      accent: s('#ffdfb5'),
      shadow: s('#060403'),
      keyLight: 'lantern',
      bloom: 0.22,
      mist: 0.08,
      dust: 0.45,
    },
    'moonbeam-blue': {
      bg: s('#03060c'),
      fog: s('#0b1524'),
      fogNear: 2.4,
      fogFar: 18.0,
      ambient: 0.07,
      key: s('#8cc2f5'),
      accent: s('#c4e4ff'),
      shadow: s('#02050a'),
      keyLight: 'moonbeam',
      bloom: 0.24,
      mist: 0.14,
      dust: 0.38,
    },
    'diya-red': {
      bg: s('#080707'),
      fog: s('#1d1a18'),
      fogNear: 2.2,
      fogFar: 17.5,
      ambient: 0.08,
      key: s('#ff683c'),
      accent: s('#ffbe78'),
      shadow: s('#050404'),
      keyLight: 'diya',
      bloom: 0.24,
      mist: 0.12,
      dust: 0.32,
    },
  };
  const cfg = MOODS[mood];
  const look = {
    bg: cfg.bg,
    fog: cfg.fog,
    key: cfg.key,
    accent: cfg.accent,
    shadow: cfg.shadow,
    keyLight: cfg.keyLight,
    letterbox: false,
    bloom: cfg.bloom,
    mist: cfg.mist,
    dust: cfg.dust,
  };

  const lanterns = [
    { x: (rng() - 0.5) * 0.35, y: 2.35, z: 4.8 + (rng() - 0.5) * 0.8, intensity: 1.1, range: 3.2 },
    { x: (rng() - 0.5) * 0.35, y: 2.35, z: 14.6 + (rng() - 0.5) * 0.9, intensity: 0.7, range: 2.6 },
  ];

  const moonFloorSpots = [
    { x: -0.15, y: 0.45, z: 5.8, intensity: 1.05, range: 4.2 },
    { x: 0.15, y: 0.45, z: 10.6, intensity: 0.92, range: 4.0 },
    { x: -0.15, y: 0.45, z: 15.2, intensity: 0.78, range: 3.8 },
  ];

  const diyaPositions = [
    { x: -1.18, y: 0.22, z: 4.5 },
    { x: 1.18, y: 0.22, z: 7.8 },
    { x: -1.18, y: 0.22, z: 11.4 },
    { x: 1.18, y: 0.22, z: 15.0 },
  ];

  let sceneLights;
  if (mood === 'moonbeam-blue') {
    sceneLights = [
      { type: 'dir', dir: [0.5, -0.8, 0.2], color: s('#6898c8'), intensity: 0.35 },
      ...moonFloorSpots.map((sp) => ({
        type: 'point',
        x: sp.x,
        y: sp.y,
        z: sp.z,
        color: s('#7cb8f0'),
        intensity: sp.intensity,
        range: sp.range,
      })),
    ];
  } else if (mood === 'diya-red') {
    sceneLights = diyaPositions.map((d) => ({
      type: 'point',
      x: d.x,
      y: d.y + 0.12,
      z: d.z,
      color: s('#ff9068'),
      intensity: 1.45,
      range: 4.5,
    }));
  } else {
    sceneLights = lanterns.map((l) => ({
      type: 'point',
      x: l.x,
      y: l.y - 0.15,
      z: l.z,
      color: look.key,
      intensity: l.intensity,
      range: l.range,
    }));
  }

  const scene = createScene3D({
    background: look.bg,
    fog: { color: look.fog, near: cfg.fogNear, far: cfg.fogFar },
    ambient: cfg.ambient,
    lights: sceneLights,
  });

  // Wooden floorboard corridor & timber ceiling (dark desaturated wood)
  addPlane(scene, {
    x: 0, y: 0, z: 11, w: 3.4, d: 22, axis: 'y',
    color: s('#2a201a'),
    stripes: { count: 24, color: s('#16100d'), width: 0.12 },
  });
  addPlane(scene, {
    x: 0, y: 3.2, z: 11, w: 3.4, d: 22, axis: 'y',
    color: s('#16110e'),
    stripes: { count: 10, color: s('#0c0907'), width: 0.14 },
  });

  // Dark aged timber/plaster side walls
  addPlane(scene, { x: -1.7, y: 1.6, z: 11, w: 3.2, d: 22, axis: 'x', color: s('#332620') });
  addPlane(scene, { x: 1.7, y: 1.6, z: 11, w: 3.2, d: 22, axis: 'x', color: s('#332620') });

  // Far end wall + dim mirror with carved frame
  addPlane(scene, { x: 0, y: 1.6, z: 21.5, w: 3.4, d: 3.2, axis: 'z', color: s('#1e1510') });
  addBox(scene, { x: 0, y: 0.72, z: 21.35, w: 1.25, h: 1.75, d: 0.1, color: s('#140d0a') });
  addQuad(scene, {
    points: [
      { x: -0.48, y: 0.86, z: 21.28 },
      { x: -0.48, y: 2.34, z: 21.28 },
      { x: 0.48, y: 2.34, z: 21.28 },
      { x: 0.48, y: 0.86, z: 21.28 },
    ],
    color: s('#3b464b'),
    emissive: 0.14,
  });

  // Carved arches & pillars
  for (let az = 3.5; az <= 19; az += 4.8) {
    addBox(scene, { x: -1.52, y: 0, z: az, w: 0.34, h: 2.55, d: 0.34, color: s('#1c130e') });
    addBox(scene, { x: 1.52, y: 0, z: az, w: 0.34, h: 2.55, d: 0.34, color: s('#1c130e') });
    addBox(scene, { x: 0, y: 2.55, z: az, w: 3.38, h: 0.65, d: 0.34, color: s('#170f0b') });
  }

  // Wooden doors with frames along both walls
  const doorZs = [5.8, 10.6, 15.4];
  let door3Pos = { x: 1.4, y: 0, z: 15.4 };
  for (let i = 0; i < doorZs.length; i++) {
    const dz = doorZs[i] + (rng() - 0.5) * 0.5;
    for (const side of [-1, 1]) {
      const dx = side * 1.66;
      addBox(scene, { x: dx, y: 0, z: dz, w: 0.14, h: 2.25, d: 1.18, color: s('#120b08') });
      addBox(scene, { x: dx - side * 0.04, y: 0.02, z: dz, w: 0.08, h: 2.1, d: 0.96, color: s('#221711') });
    }
    if (i === 2) {
      door3Pos = { x: rng() > 0.5 ? 1.25 : -1.25, y: 0, z: dz };
    }
  }

  // Hanging lantern fixtures
  for (const l of lanterns) {
    addBox(scene, { x: l.x, y: l.y + 0.18, z: l.z, w: 0.06, h: 0.65, d: 0.06, color: s('#120c08') });
    addBox(scene, {
      x: l.x,
      y: l.y - 0.06,
      z: l.z,
      w: 0.24,
      h: 0.28,
      d: 0.24,
      color: mood === 'lantern-amber' ? s('#ffd294') : s('#181b20'),
      emissive: mood === 'lantern-amber' ? 1.0 : 0,
    });
  }

  const anchors = {
    subject: { x: 0, y: 0, z: 13.8 },
    door3: door3Pos,
    mirror: { x: 0, y: 1.55, z: 21.25 },
    near: { x: 0, y: 0, z: 3.5 },
    far: { x: 0, y: 0, z: 20.0 },
    lantern: lanterns[0],
  };

  const cameras = buildStandardCameras(
    {
      establish: [
        lookKey(0, { x: 0.12, y: 1.5, z: 1.2 }, { x: 0, y: 1.45, z: 18 }, { fov: 62 }),
        lookKey(1, { x: -0.1, y: 1.5, z: 3.4 }, { x: 0, y: 1.45, z: 19 }, { fov: 60 }),
      ],
      push: [
        lookKey(0, { x: 0, y: 1.45, z: 4.5 }, { x: door3Pos.x * 0.6, y: 1.25, z: door3Pos.z }, { fov: 56 }),
        lookKey(1, { x: door3Pos.x * 0.25, y: 1.35, z: door3Pos.z - 2.6 }, { x: door3Pos.x, y: 1.2, z: door3Pos.z }, { fov: 50 }),
      ],
      low: [
        lookKey(0, { x: 0, y: 0.26, z: 2.2 }, { x: 0, y: 2.0, z: 15 }, { fov: 66 }),
        lookKey(1, { x: 0, y: 0.3, z: 5.0 }, { x: 0, y: 2.1, z: 16 }, { fov: 64 }),
      ],
      dutch: [
        lookKey(0, { x: 0.25, y: 1.5, z: 2.5 }, { x: 0, y: 1.4, z: 16 }, { roll: 10.0, fov: 58 }),
        lookKey(1, { x: 0.1, y: 1.48, z: 5.5 }, { x: 0, y: 1.4, z: 17 }, { roll: 13.5, fov: 56 }),
      ],
      pov: [
        lookKey(0, { x: -0.15, y: 1.55, z: 2.0 }, { x: 0, y: 1.45, z: 17 }, { roll: -1.4, fov: 62, ease: 'linear' }),
        lookKey(0.33, { x: 0.14, y: 1.63, z: 4.5 }, { x: 0, y: 1.45, z: 17 }, { roll: 1.2, fov: 62, ease: 'linear' }),
        lookKey(0.66, { x: -0.12, y: 1.54, z: 7.0 }, { x: 0, y: 1.45, z: 17 }, { roll: -1.2, fov: 62, ease: 'linear' }),
        lookKey(1, { x: 0.08, y: 1.6, z: 9.5 }, { x: 0, y: 1.4, z: 17 }, { roll: 0.4, fov: 62, ease: 'linear' }),
      ],
      reveal: [
        lookKey(0, { x: -0.4, y: 1.45, z: 8.5 }, { x: 0, y: 1.5, z: 21.2 }, { fov: 56 }),
        lookKey(1, { x: 0.2, y: 1.45, z: 9.8 }, { x: door3Pos.x, y: 1.25, z: door3Pos.z }, { fov: 52 }),
      ],
    },
    seed
  );

  const fx = (ctx, cam, w, h, t) => {
    if (mood === 'moonbeam-blue') {
      const shafts = [
        { ox: -1.58, z: 5.8, dx: 0.72, intensity: 0.44, spot: moonFloorSpots[0] },
        { ox: 1.58, z: 10.6, dx: -0.72, intensity: 0.38, spot: moonFloorSpots[1] },
        { ox: -1.58, z: 15.2, dx: 0.72, intensity: 0.32, spot: moonFloorSpots[2] },
      ];
      for (const sh of shafts) {
        drawLightCone(ctx, cam, w, h, {
          origin: { x: sh.ox, y: 2.15, z: sh.z },
          dir: { x: sh.dx, y: -0.69, z: 0.08 },
          length: 3.3,
          spread: 22,
          color: look.key,
          intensity: sh.intensity,
          t,
          flicker: 0.04,
        });
        drawGlow(ctx, cam, w, h, {
          pos: { x: sh.spot.x, y: 0.06, z: sh.spot.z },
          radius: 0.95,
          color: look.accent,
          intensity: 0.56,
          t,
          flicker: 0.04,
        });
      }
      drawDust(ctx, cam, w, h, t, {
        seed: seed + 1000,
        count: 65,
        box: { min: { x: -1.4, y: 0.2, z: 1.5 }, max: { x: 1.4, y: 2.9, z: 18 } },
        color: look.accent,
        size: 0.014,
        alpha: 0.34,
        lights: moonFloorSpots.map((sp) => ({ pos: sp, range: 3.5, intensity: sp.intensity, color: look.key })),
      });
      bloomPass(ctx, w, h, { strength: 0.24, radius: 0.016 });
      drawVignette3D(ctx, w, h, { strength: 0.64, color: look.shadow });
      return;
    }

    if (mood === 'diya-red') {
      for (let i = 0; i < diyaPositions.length; i++) {
        const d = diyaPositions[i];
        drawGlow(ctx, cam, w, h, {
          pos: d,
          radius: 0.85,
          color: look.key,
          intensity: 0.78,
          t: t + i * 0.7,
          flicker: 0.24,
        });
        drawGlow(ctx, cam, w, h, {
          pos: { x: d.x, y: d.y + 0.04, z: d.z },
          radius: 0.42,
          color: '#ffa058',
          intensity: 0.85,
          t: t + i * 0.7,
          flicker: 0.24,
        });
        drawGlow(ctx, cam, w, h, {
          pos: { x: d.x, y: d.y + 0.06, z: d.z },
          radius: 0.22,
          color: '#ffe4b8',
          intensity: 0.95,
          t: t + i * 0.7,
          flicker: 0.28,
        });
      }
      drawMist(ctx, w, h, t, {
        color: s('#2e221e'),
        y: 0.84,
        height: 0.22,
        alpha: 0.2,
        speed: 0.014,
        layers: 2,
        seed: seed + 1000,
      });
      drawDust(ctx, cam, w, h, t, {
        seed: seed + 1000,
        count: 50,
        box: { min: { x: -1.4, y: 0.1, z: 1.5 }, max: { x: 1.4, y: 2.0, z: 17 } },
        color: look.accent,
        size: 0.014,
        alpha: 0.34,
        lights: diyaPositions.map((d) => ({ pos: d, range: 3.5, intensity: 1.1, color: look.key })),
      });
      bloomPass(ctx, w, h, { strength: 0.24, radius: 0.016 });
      drawVignette3D(ctx, w, h, { strength: 0.64, color: look.shadow });
      return;
    }

    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i];
      const scale = i === 0 ? 1.0 : 0.72;
      drawLightCone(ctx, cam, w, h, {
        origin: { x: l.x, y: l.y - 0.05, z: l.z },
        dir: { x: 0, y: -1, z: 0 },
        length: 2.35,
        spread: 34,
        color: look.key,
        intensity: 0.28 * scale,
        t,
        flicker: 0.22,
      });
      drawGlow(ctx, cam, w, h, {
        pos: l,
        radius: 0.68,
        color: look.key,
        intensity: 0.76 * scale,
        t,
        flicker: 0.2,
      });
    }
    drawDust(ctx, cam, w, h, t, {
      seed,
      count: 65,
      box: { min: { x: -1.4, y: 0.2, z: 1.5 }, max: { x: 1.4, y: 2.9, z: 18 } },
      color: look.accent,
      size: 0.014,
      alpha: 0.36,
      lights: lanterns.map((l) => ({ pos: l, range: 3.5, intensity: l.intensity, color: look.key })),
    });
    bloomPass(ctx, w, h, { strength: 0.22, radius: 0.016 });
    drawVignette3D(ctx, w, h, { strength: 0.66, color: look.shadow });
  };

  return { name: 'haveli-corridor', seed, mood, scene, look, anchors, cameras, fx };
}

// ---------------------------------------------------------------------------
// 4. Village Lane
// ---------------------------------------------------------------------------
function buildVillageLane(seed, labels = {}, mood = 'blue-moon') {
  void labels;
  const rng = mulberry32(seed);
  const hue = (rng() * 2 - 1) * 9.5;
  const s = (hex) => shiftHue(hex, hue);

  const MOODS = {
    'blue-moon': {
      bg: s('#060910'),
      fog: s('#162030'),
      fogNear: 5,
      fogFar: 30,
      ambient: 0.13,
      key: s('#a4bddb'),
      accent: s('#ffae52'),
      shadow: s('#05080e'),
      keyLight: 'moon',
      bloom: 0.28,
      mist: 0.16,
      dust: 0.16,
    },
    'bonfire-orange': {
      bg: s('#080706'),
      fog: s('#1d1611'),
      fogNear: 4.5,
      fogFar: 26,
      ambient: 0.11,
      key: s('#ff903e'),
      accent: s('#ffbe5c'),
      shadow: s('#070504'),
      keyLight: 'bonfire',
      bloom: 0.28,
      mist: 0.3,
      dust: 0.35,
    },
    'fog-white': {
      bg: s('#101316'),
      fog: s('#3e444b'),
      fogNear: 2.0,
      fogFar: 16.5,
      ambient: 0.12,
      key: s('#bcc3ca'),
      accent: s('#e0b068'),
      shadow: s('#040507'),
      keyLight: 'overcast',
      bloom: 0.16,
      mist: 0.58,
      dust: 0,
    },
  };
  const cfg = MOODS[mood];
  const look = {
    bg: cfg.bg,
    fog: cfg.fog,
    key: cfg.key,
    accent: cfg.accent,
    shadow: cfg.shadow,
    keyLight: cfg.keyLight,
    letterbox: false,
    bloom: cfg.bloom,
    mist: cfg.mist,
    dust: cfg.dust,
  };

  // Precompute moon position outside backgroundFn so renders are strictly deterministic
  const moonXNorm = 0.68 + (rng() - 0.5) * 0.18;

  const backgroundFn = (ctx, w, h) => {
    if (mood === 'bonfire-orange') {
      const grad = ctx.createLinearGradient(0, 0, 0, h * 0.56);
      grad.addColorStop(0, s('#080707'));
      grad.addColorStop(0.65, s('#18120e'));
      grad.addColorStop(1, s('#2b1c12'));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h * 0.58);

      const fx = w * 0.38;
      const fy = h * 0.5;
      const fglow = ctx.createRadialGradient(fx, fy, 0, fx, fy, w * 0.52);
      fglow.addColorStop(0, 'rgba(255, 136, 42, 0.55)');
      fglow.addColorStop(0.45, 'rgba(210, 82, 20, 0.22)');
      fglow.addColorStop(1, 'rgba(43, 28, 18, 0)');
      ctx.fillStyle = fglow;
      ctx.fillRect(0, 0, w, h * 0.58);

      ctx.fillStyle = s('#100c09');
      ctx.fillRect(0, h * 0.52, w, h * 0.48);
      return;
    }

    if (mood === 'fog-white') {
      const grad = ctx.createLinearGradient(0, 0, 0, h * 0.56);
      grad.addColorStop(0, s('#101316'));
      grad.addColorStop(0.6, s('#252a30'));
      grad.addColorStop(1, s('#434950'));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h * 0.58);

      ctx.fillStyle = s('#0d0f12');
      ctx.fillRect(0, h * 0.52, w, h * 0.48);
      return;
    }

    const grad = ctx.createLinearGradient(0, 0, 0, h * 0.56);
    grad.addColorStop(0, s('#04060c'));
    grad.addColorStop(0.65, s('#0c1424'));
    grad.addColorStop(1, s('#1b2942'));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h * 0.58);

    ctx.fillStyle = s('#080d16');
    ctx.fillRect(0, h * 0.52, w, h * 0.48);

    const mx = w * moonXNorm;
    const my = h * 0.16;
    const mr = w * 0.048;
    const halo = ctx.createRadialGradient(mx, my, mr * 0.3, mx, my, mr * 4.6);
    halo.addColorStop(0, 'rgba(226, 238, 255, 0.85)');
    halo.addColorStop(0.35, 'rgba(145, 178, 222, 0.32)');
    halo.addColorStop(1, 'rgba(27, 41, 66, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(mx, my, mr * 4.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = s('#f2f7ff');
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
  };

  const hutCount = 4 + Math.floor(rng() * 4);
  const litIdx = Math.floor(rng() * hutCount);
  let warmWinPos = { x: -3.2, y: 1.3, z: 12 };

  // Pre-generate hut specs so we can register the warm window point light
  const huts = [];
  for (let i = 0; i < hutCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const hw = 3.0 + rng() * 1.1;
    const hh = 2.0 + rng() * 0.5;
    const hd = 3.2 + rng() * 1.1;
    const hx = side * (3.7 + rng() * 0.9);
    const hz = 5.8 + Math.floor(i / 2) * 5.2 + (rng() - 0.5) * 1.0;
    const hrot = (rng() - 0.5) * 12;
    huts.push({ side, hw, hh, hd, hx, hz, hrot });
    if (i === litIdx) {
      const rad = hrot * DEG_TO_RAD;
      const lx = -side * (hw * 0.5 + 0.05);
      const lz = 0.65;
      warmWinPos = {
        x: hx + lx * Math.cos(rad) + lz * Math.sin(rad),
        y: 1.25,
        z: hz - lx * Math.sin(rad) + lz * Math.cos(rad),
      };
    }
  }

  const bonfirePos = { x: -1.6, y: 1.7, z: 21.0 };
  let sceneLights;
  if (mood === 'bonfire-orange') {
    sceneLights = [
      { type: 'dir', dir: [0.35, -0.35, -0.82], color: s('#e87828'), intensity: 0.85 },
      { type: 'point', x: bonfirePos.x, y: bonfirePos.y, z: bonfirePos.z, color: s('#ff7820'), intensity: 2.3, range: 14 },
      { type: 'point', x: 0.2, y: 0.6, z: 11.5, color: s('#e06820'), intensity: 0.75, range: 6.5 },
    ];
  } else if (mood === 'fog-white') {
    sceneLights = [
      { type: 'dir', dir: [-0.2, -0.85, 0.45], color: s('#b8c0c8'), intensity: 0.48 },
      { type: 'point', x: warmWinPos.x, y: warmWinPos.y, z: warmWinPos.z, color: look.accent, intensity: 0.52, range: 3.2 },
    ];
  } else {
    sceneLights = [
      { type: 'dir', dir: [-0.4, -0.7, 0.5], color: look.key, intensity: 1.05 },
      { type: 'point', x: warmWinPos.x, y: warmWinPos.y, z: warmWinPos.z, color: look.accent, intensity: 1.25, range: 5.5 },
    ];
  }

  const scene = createScene3D({
    background: backgroundFn,
    fog: { color: look.fog, near: cfg.fogNear, far: cfg.fogFar },
    ambient: cfg.ambient,
    lights: sceneLights,
  });

  // Mud ground & central lane ruts
  addPlane(scene, { x: 0, y: 0, z: 18, w: 28, d: 36, axis: 'y', color: s('#131720') });
  addPlane(scene, {
    x: 0, y: 0.01, z: 18, w: 4.2, d: 36, axis: 'y',
    color: s('#1e2430'),
    stripes: { count: 22, color: s('#131822'), width: 0.25 },
  });

  // Huts (pale mud/plaster walls + overhanging dark thatch roof + dark door opening)
  for (let i = 0; i < huts.length; i++) {
    const h = huts[i];
    const rad = h.hrot * DEG_TO_RAD;
    const sinA = Math.sin(rad);
    const cosA = Math.cos(rad);
    const xf = (lx, ly, lz) => ({
      x: h.hx + lx * cosA + lz * sinA,
      y: ly,
      z: h.hz - lx * sinA + lz * cosA,
    });

    addBox(scene, {
      x: h.hx, y: 0, z: h.hz, w: h.hw, h: h.hh, d: h.hd, rotY: h.hrot,
      color: s('#3c4048'),
      faceColors: { top: s('#222429') },
    });

    // Overhanging thatch roof with distinct warm-grey-brown thatch tone
    const rhw = h.hw * 0.62;
    const rhd = h.hd * 0.62;
    const apex = xf(0, h.hh + 1.25, 0);
    const p00 = xf(-rhw, h.hh - 0.06, -rhd);
    const p10 = xf(rhw, h.hh - 0.06, -rhd);
    const p11 = xf(rhw, h.hh - 0.06, rhd);
    const p01 = xf(-rhw, h.hh - 0.06, rhd);
    const roofCol = s('#211c17');
    addQuad(scene, { points: [p00, p10, apex, apex], color: roofCol });
    addQuad(scene, { points: [p10, p11, apex, apex], color: roofCol });
    addQuad(scene, { points: [p11, p01, apex, apex], color: roofCol });
    addQuad(scene, { points: [p01, p00, apex, apex], color: roofCol });

    // Dark door opening on lane-facing wall
    const doorLx = -h.side * (h.hw * 0.5 + 0.025);
    const doorZ0 = -0.58;
    const doorZ1 = 0.24;
    addQuad(scene, {
      points: [
        xf(doorLx, 0.02, doorZ0),
        xf(doorLx, 1.48, doorZ0),
        xf(doorLx, 1.48, doorZ1),
        xf(doorLx, 0.02, doorZ1),
      ],
      color: s('#06070a'),
    });

    if (i === litIdx) {
      const winLx = -h.side * (h.hw * 0.5 + 0.03);
      addQuad(scene, {
        points: [
          xf(winLx, 0.96, 0.35),
          xf(winLx, 1.54, 0.35),
          xf(winLx, 1.54, 1.02),
          xf(winLx, 0.96, 1.02),
        ],
        color: mood === 'bonfire-orange' ? s('#120c08') : s('#ffd284'),
        emissive: mood === 'bonfire-orange' ? 0 : 1.0,
      });
    }
  }

  // Village well
  const wellPos = { x: (rng() > 0.5 ? 1 : -1) * (1.7 + rng() * 0.4), y: 0, z: 12.2 + (rng() - 0.5) * 1.5 };
  addBox(scene, { x: wellPos.x, y: 0, z: wellPos.z, w: 1.3, h: 0.72, d: 1.3, color: s('#2c3340') });
  addBox(scene, { x: wellPos.x - 0.55, y: 0.72, z: wellPos.z, w: 0.12, h: 1.1, d: 0.12, color: s('#1c212a') });
  addBox(scene, { x: wellPos.x + 0.55, y: 0.72, z: wellPos.z, w: 0.12, h: 1.1, d: 0.12, color: s('#1c212a') });
  addBox(scene, { x: wellPos.x, y: 1.75, z: wellPos.z, w: 1.4, h: 0.14, d: 0.14, color: s('#1c212a') });

  // Tree silhouette billboards
  for (let ti = 0; ti < 5; ti++) {
    const tx = (ti % 2 === 0 ? -1 : 1) * (6.0 + rng() * 3.5);
    const tz = 8 + ti * 4.2 + rng() * 1.5;
    const th = 4.6 + rng() * 1.8;
    const tw = th * 0.7;
    addBillboard(scene, {
      x: tx, y: 0, z: tz, w: tw, h: th,
      draw: (ctx, pw, ph, info) => {
        const col = mixHex(s('#090d16'), look.fog, info.fog * 0.85);
        ctx.fillStyle = col;
        ctx.fillRect(pw * 0.44, ph * 0.42, pw * 0.12, ph * 0.58);
        ctx.beginPath();
        ctx.arc(pw * 0.5, ph * 0.34, pw * 0.32, 0, Math.PI * 2);
        ctx.arc(pw * 0.34, ph * 0.42, pw * 0.22, 0, Math.PI * 2);
        ctx.arc(pw * 0.66, ph * 0.42, pw * 0.22, 0, Math.PI * 2);
        ctx.fill();
      },
    });
  }

  const anchors = {
    subject: { x: 0, y: 0, z: 14.5 },
    well: wellPos,
    near: { x: 0, y: 0, z: 4.5 },
    far: { x: 0, y: 0, z: 25.0 },
    window: warmWinPos,
    hut1: { x: huts[0].hx, y: 0, z: huts[0].hz },
  };

  const cameras = buildStandardCameras(
    {
      establish: [
        lookKey(0, { x: -0.3, y: 2.75, z: 1.5 }, { x: 0, y: 1.1, z: 16 }, { fov: 62 }),
        lookKey(1, { x: 0.2, y: 2.65, z: 4.0 }, { x: 0, y: 1.1, z: 18 }, { fov: 60 }),
      ],
      push: [
        lookKey(0, { x: 0, y: 1.55, z: 4.5 }, { x: wellPos.x * 0.6, y: 1.0, z: 14 }, { fov: 56 }),
        lookKey(1, { x: wellPos.x * 0.2, y: 1.4, z: 9.5 }, { x: wellPos.x, y: 0.9, z: wellPos.z }, { fov: 50 }),
      ],
      low: [
        lookKey(0, { x: 0, y: 0.3, z: 3.5 }, { x: 0, y: 2.1, z: 15 }, { fov: 66 }),
        lookKey(1, { x: 0.2, y: 0.35, z: 6.2 }, { x: 0, y: 2.2, z: 16 }, { fov: 64 }),
      ],
      dutch: [
        lookKey(0, { x: -0.5, y: 1.7, z: 3.5 }, { x: 0, y: 1.2, z: 15 }, { roll: 9.0, fov: 58 }),
        lookKey(1, { x: -0.3, y: 1.65, z: 6.8 }, { x: 0, y: 1.2, z: 16 }, { roll: 12.5, fov: 56 }),
      ],
      pov: [
        lookKey(0, { x: -0.25, y: 1.55, z: 2.8 }, { x: 0, y: 1.25, z: 17 }, { roll: -1.3, fov: 62, ease: 'linear' }),
        lookKey(0.5, { x: 0.2, y: 1.63, z: 6.2 }, { x: 0, y: 1.25, z: 17 }, { roll: 1.3, fov: 62, ease: 'linear' }),
        lookKey(1, { x: -0.1, y: 1.56, z: 9.6 }, { x: 0, y: 1.2, z: 17 }, { roll: -0.4, fov: 62, ease: 'linear' }),
      ],
      reveal: [
        lookKey(0, { x: -0.9, y: 1.8, z: 5.5 }, { x: warmWinPos.x, y: 1.4, z: warmWinPos.z }, { fov: 56 }),
        lookKey(1, { x: 0.2, y: 1.65, z: 7.5 }, { x: wellPos.x, y: 0.9, z: wellPos.z }, { fov: 52 }),
      ],
    },
    seed
  );

  const fx = (ctx, cam, w, h, t) => {
    if (mood === 'bonfire-orange') {
      drawGlow(ctx, cam, w, h, {
        pos: bonfirePos,
        radius: 2.8,
        color: s('#ff7b24'),
        intensity: 0.92,
        t,
        flicker: 0.28,
      });
      drawGlow(ctx, cam, w, h, {
        pos: bonfirePos,
        radius: 1.0,
        color: '#ffd080',
        intensity: 0.78,
        t,
        flicker: 0.32,
      });
      drawMist(ctx, w, h, t, {
        color: s('#4a3022'),
        y: 0.6,
        height: 0.36,
        alpha: 0.34,
        speed: 0.025,
        layers: 3,
        seed: seed + 1000,
      });
      drawDust(ctx, cam, w, h, t, {
        seed: seed + 1000,
        count: 65,
        box: { min: { x: -3.5, y: 0.1, z: 2.5 }, max: { x: 3.5, y: 3.2, z: 20 } },
        color: s('#ff9438'),
        size: 0.017,
        drift: { x: 0.06, y: 0.22, z: 0 },
        alpha: 0.65,
        lights: [{ pos: bonfirePos, range: 12, intensity: 1.2, color: look.key }],
      });
      bloomPass(ctx, w, h, { strength: 0.26, radius: 0.016 });
      drawVignette3D(ctx, w, h, { strength: 0.58, color: look.shadow });
      return;
    }

    if (mood === 'fog-white') {
      drawMist(ctx, w, h, t, {
        color: s('#7d848c'),
        y: 0.58,
        height: 0.42,
        alpha: 0.34,
        speed: 0.014,
        layers: 4,
        seed: seed + 1000,
      });
      drawMist(ctx, w, h, t, {
        color: s('#9098a0'),
        y: 0.8,
        height: 0.26,
        alpha: 0.22,
        speed: 0.01,
        layers: 2,
        seed: seed + 2000,
      });
      drawGlow(ctx, cam, w, h, {
        pos: warmWinPos,
        radius: 0.9,
        color: s('#e6b672'),
        intensity: 0.72,
        t,
        flicker: 0.08,
      });
      drawGlow(ctx, cam, w, h, {
        pos: warmWinPos,
        radius: 0.48,
        color: '#fff0d0',
        intensity: 1.0,
        t,
        flicker: 0.08,
      });
      bloomPass(ctx, w, h, { strength: 0.16, radius: 0.014 });
      drawVignette3D(ctx, w, h, { strength: 0.76, color: look.shadow });
      return;
    }

    drawMist(ctx, w, h, t, {
      color: s('#6d7f99'),
      y: 0.72,
      height: 0.26,
      alpha: 0.16,
      speed: 0.018,
      layers: 3,
      seed,
    });
    drawGlow(ctx, cam, w, h, {
      pos: warmWinPos,
      radius: 1.0,
      color: s('#ffc470'),
      intensity: 1.05,
      t,
      flicker: 0.14,
    });
    bloomPass(ctx, w, h, { strength: 0.28, radius: 0.016 });
    drawVignette3D(ctx, w, h, { strength: 0.56, color: look.shadow });
  };

  return { name: 'village-lane', seed, mood, scene, look, anchors, cameras, fx };
}

// ---------------------------------------------------------------------------
// 5. Hospital Ward
// ---------------------------------------------------------------------------
function buildHospitalWard(seed, labels = {}, mood = 'sick-green') {
  void labels;
  const rng = mulberry32(seed);
  const hue = (rng() * 2 - 1) * 9.5;
  const s = (hex) => shiftHue(hex, hue);

  const MOODS = {
    'sick-green': {
      bg: s('#040805'),
      fog: s('#0b160d'),
      fogNear: 4.5,
      fogFar: 26,
      ambient: 0.06,
      key: s('#72e87c'),
      accent: s('#dcf2d8'),
      shadow: s('#040805'),
      keyLight: 'tube',
      bloom: 0.22,
      mist: 0.12,
      dust: 0.24,
    },
    'emergency-red': {
      bg: s('#080607'),
      fog: s('#241b1c'),
      fogNear: 3.5,
      fogFar: 24,
      ambient: 0.11,
      key: s('#ff4a50'),
      accent: s('#ffaaaa'),
      shadow: s('#050304'),
      keyLight: 'emergency',
      bloom: 0.24,
      mist: 0.14,
      dust: 0.22,
    },
    'cold-dawn': {
      bg: s('#06090e'),
      fog: s('#16202e'),
      fogNear: 4.5,
      fogFar: 28,
      ambient: 0.08,
      key: s('#b8d6f5'),
      accent: s('#e6f2ff'),
      shadow: s('#04070b'),
      keyLight: 'window',
      bloom: 0.22,
      mist: 0.14,
      dust: 0.26,
    },
  };
  const cfg = MOODS[mood];
  const look = {
    bg: cfg.bg,
    fog: cfg.fog,
    key: cfg.key,
    accent: cfg.accent,
    shadow: cfg.shadow,
    keyLight: cfg.keyLight,
    letterbox: false,
    bloom: cfg.bloom,
    mist: cfg.mist,
    dust: cfg.dust,
  };

  // 4 ceiling tubes; switch at least half OFF by seed so there are clear dark gaps
  const onNear = Math.floor(rng() * 2);
  const onFar = 2 + Math.floor(rng() * 2);
  const tubes = [
    { x: 0, y: 2.98, z: 6.0 + (rng() - 0.5) * 0.5, on: onNear === 0 },
    { x: 0, y: 2.98, z: 10.6 + (rng() - 0.5) * 0.6, on: onNear === 1 },
    { x: 0, y: 2.98, z: 15.2 + (rng() - 0.5) * 0.6, on: onFar === 2 },
    { x: 0, y: 2.98, z: 19.8 + (rng() - 0.5) * 0.5, on: onFar === 3 },
  ];
  const workingTubes = tubes.filter((tb) => tb.on);

  const emergencyBeacons = [
    { x: -1.6, y: 2.65, z: 6.8 },
    { x: 1.6, y: 2.65, z: 14.5 },
  ];
  const dawnWindows = [
    { x: -3.02, y: 2.2, z: 7.4 },
    { x: -3.02, y: 2.2, z: 15.8 },
  ];

  let sceneLights;
  if (mood === 'emergency-red') {
    sceneLights = [
      { type: 'dir', dir: [0.1, -0.8, 0.55], color: s('#c4585c'), intensity: 0.48 },
      ...emergencyBeacons.map((b) => ({
        type: 'point',
        x: b.x,
        y: b.y,
        z: b.z,
        color: s('#ff585e'),
        intensity: 1.55,
        range: 8.5,
      })),
    ];
  } else if (mood === 'cold-dawn') {
    sceneLights = [
      { type: 'dir', dir: [0.82, -0.52, 0.22], color: s('#a8ccf0'), intensity: 0.72 },
      ...dawnWindows.map((w) => ({
        type: 'point',
        x: w.x + 0.5,
        y: w.y - 0.3,
        z: w.z,
        color: s('#cce4ff'),
        intensity: 0.95,
        range: 5.5,
      })),
    ];
  } else {
    sceneLights = workingTubes.map((tb) => ({
      type: 'point',
      x: tb.x,
      y: tb.y - 0.15,
      z: tb.z,
      color: look.key,
      intensity: 1.05,
      range: 4.4,
    }));
  }

  const scene = createScene3D({
    background: look.bg,
    fog: { color: look.fog, near: cfg.fogNear, far: cfg.fogFar },
    ambient: cfg.ambient,
    lights: sceneLights,
  });

  // Tiled clinical floor & ceiling
  addPlane(scene, {
    x: 0, y: 0, z: 12, w: 6.2, d: 24, axis: 'y',
    color: s('#1b241d'),
    stripes: { count: 24, color: s('#101612'), width: 0.1 },
  });
  addPlane(scene, { x: 0, y: 3.1, z: 12, w: 6.2, d: 24, axis: 'y', color: s('#0e1310') });

  // Clinical side walls & dado rail
  addPlane(scene, { x: -3.1, y: 1.55, z: 12, w: 3.1, d: 24, axis: 'x', color: s('#1f2922') });
  addPlane(scene, { x: 3.1, y: 1.55, z: 12, w: 3.1, d: 24, axis: 'x', color: s('#1f2922') });
  addSegmentedLine(scene, { x: -3.08, y: 1.15, z: 0.5 }, { x: -3.08, y: 1.15, z: 23.5 }, s('#111813'), 4, 1.5);
  addSegmentedLine(scene, { x: 3.08, y: 1.15, z: 0.5 }, { x: 3.08, y: 1.15, z: 23.5 }, s('#111813'), 4, 1.5);

  // Far end wall + dark exit door
  addPlane(scene, { x: 0, y: 1.55, z: 23.5, w: 6.2, d: 3.1, axis: 'z', color: s('#141c16') });
  addBox(scene, { x: 0, y: 0, z: 23.35, w: 1.3, h: 2.25, d: 0.12, color: s('#070a08') });

  // Ceiling fluorescent tubes (working vs unlit dead fixtures)
  const tubesLit = mood === 'sick-green';
  for (const tb of tubes) {
    const isOn = tubesLit && tb.on;
    addBox(scene, {
      x: tb.x,
      y: tb.y,
      z: tb.z,
      w: 1.5,
      h: 0.08,
      d: 0.22,
      color: isOn ? s('#d4ffd0') : s('#18201a'),
      emissive: isOn ? 1.0 : 0,
    });
  }

  // Two rows of hospital beds + curtains
  const rowsPerSide = 3 + Math.floor(rng() * 2);
  let bed4Pos = { x: 1.95, y: 0, z: 14.0 };
  const bed4Side = rng() > 0.5 ? 1 : -1;

  for (let i = 0; i < rowsPerSide; i++) {
    const bz = 5.2 + i * 4.4 + (rng() - 0.5) * 0.45;
    for (const side of [-1, 1]) {
      const bx = side * 1.98;
      // Frame + mattress + headboard
      addBox(scene, { x: bx, y: 0, z: bz, w: 1.75, h: 0.42, d: 1.0, color: s('#111712') });
      addBox(scene, { x: bx, y: 0.42, z: bz, w: 1.65, h: 0.18, d: 0.92, color: s('#38473b') });
      addBox(scene, { x: bx + side * 0.8, y: 0.42, z: bz, w: 0.1, h: 0.55, d: 0.96, color: s('#161e18') });

      // Curtain quad between beds
      const cz = bz + 2.15;
      const cw = 1.4 + rng() * 0.45;
      addQuad(scene, {
        points: [
          { x: bx - side * 0.85, y: 0.45, z: cz },
          { x: bx - side * 0.85, y: 2.55, z: cz },
          { x: bx - side * 0.85 + side * cw, y: 2.55, z: cz },
          { x: bx - side * 0.85 + side * cw, y: 0.45, z: cz },
        ],
        color: s('#222e24'),
      });

      if (i === 1 && side === bed4Side) {
        bed4Pos = { x: bx, y: 0.6, z: bz };
        // Sheeted figure on bed4
        addBox(scene, { x: bx, y: 0.6, z: bz, w: 1.35, h: 0.28, d: 0.58, color: s('#9ab59e'), emissive: 0.14 });
        addBox(scene, { x: bx + side * 0.48, y: 0.6, z: bz, w: 0.26, h: 0.36, d: 0.32, color: s('#a8c2ac'), emissive: 0.16 });
      }
    }
  }

  const anchors = {
    subject: { x: bed4Pos.x, y: 0, z: bed4Pos.z },
    bed4: bed4Pos,
    near: { x: 0, y: 0, z: 3.5 },
    far: { x: 0, y: 0, z: 21.5 },
    aisle: { x: 0, y: 0, z: 12.0 },
  };

  const cameras = buildStandardCameras(
    {
      establish: [
        lookKey(0, { x: 0, y: 1.55, z: 0.6 }, { x: bed4Pos.x * 0.12, y: 1.25, z: 16 }, { fov: 64 }),
        lookKey(1, { x: 0, y: 1.55, z: 3.0 }, { x: bed4Pos.x * 0.12, y: 1.25, z: 17 }, { fov: 62 }),
      ],
      push: [
        lookKey(0, { x: 0, y: 1.4, z: 3.5 }, { x: bed4Pos.x * 0.5, y: 1.0, z: bed4Pos.z }, { fov: 56 }),
        lookKey(1, { x: bed4Pos.x * 0.25, y: 1.3, z: bed4Pos.z - 2.6 }, { x: bed4Pos.x, y: 0.9, z: bed4Pos.z }, { fov: 50 }),
      ],
      low: [
        lookKey(0, { x: 0, y: 0.28, z: 2.2 }, { x: 0, y: 2.1, z: 15 }, { fov: 66 }),
        lookKey(1, { x: 0, y: 0.32, z: 4.8 }, { x: 0, y: 2.15, z: 16 }, { fov: 64 }),
      ],
      dutch: [
        lookKey(0, { x: -0.25, y: 1.45, z: 2.5 }, { x: 0, y: 1.25, z: 15 }, { roll: 10.0, fov: 58 }),
        lookKey(1, { x: -0.1, y: 1.45, z: 5.8 }, { x: 0, y: 1.25, z: 16 }, { roll: 13.5, fov: 56 }),
      ],
      pov: [
        lookKey(0, { x: -0.12, y: 1.55, z: 2.2 }, { x: 0, y: 1.3, z: 17 }, { roll: -1.1, fov: 62, ease: 'linear' }),
        lookKey(0.5, { x: 0.12, y: 1.63, z: 5.5 }, { x: 0, y: 1.3, z: 17 }, { roll: 1.2, fov: 62, ease: 'linear' }),
        lookKey(1, { x: -0.05, y: 1.56, z: 8.8 }, { x: 0, y: 1.25, z: 17 }, { roll: -0.4, fov: 62, ease: 'linear' }),
      ],
      reveal: [
        lookKey(0, { x: 0, y: 1.4, z: 5.5 }, { x: 0, y: 1.3, z: 21 }, { fov: 58 }),
        lookKey(1, { x: -bed4Side * 0.35, y: 1.35, z: bed4Pos.z - 2.8 }, { x: bed4Pos.x, y: 0.85, z: bed4Pos.z }, { fov: 52 }),
      ],
    },
    seed
  );

  const fx = (ctx, cam, w, h, t) => {
    if (mood === 'emergency-red') {
      const pulse = 0.65 + 0.35 * Math.sin(t * 2.1);
      for (const b of emergencyBeacons) {
        drawLightCone(ctx, cam, w, h, {
          origin: b,
          dir: { x: b.x < 0 ? 0.35 : -0.35, y: -0.92, z: 0.1 },
          length: 3.8,
          spread: 48,
          color: look.key,
          intensity: 0.36 * pulse,
          t,
          flicker: 0,
        });
        drawGlow(ctx, cam, w, h, {
          pos: b,
          radius: 1.4,
          color: look.key,
          intensity: 0.95 * pulse,
          t,
          flicker: 0,
        });
        drawGlow(ctx, cam, w, h, {
          pos: b,
          radius: 0.58,
          color: '#ffe4e6',
          intensity: 1.0,
          t,
          flicker: 0,
        });
      }
      drawDust(ctx, cam, w, h, t, {
        seed: seed + 1000,
        count: 45,
        box: { min: { x: -2.6, y: 0.2, z: 1.5 }, max: { x: 2.6, y: 2.8, z: 18 } },
        color: look.accent,
        size: 0.013,
        alpha: 0.32 * pulse,
        lights: emergencyBeacons.map((b) => ({ pos: b, range: 6.5, intensity: 1.2, color: look.key })),
      });
      bloomPass(ctx, w, h, { strength: 0.24, radius: 0.016 });
      drawVignette3D(ctx, w, h, { strength: 0.62, color: look.shadow });
      return;
    }

    if (mood === 'cold-dawn') {
      for (const dw of dawnWindows) {
        drawLightCone(ctx, cam, w, h, {
          origin: dw,
          dir: { x: 0.85, y: -0.52, z: 0.08 },
          length: 5.2,
          spread: 26,
          color: look.key,
          intensity: 0.32,
          t,
          flicker: 0.03,
        });
        drawGlow(ctx, cam, w, h, {
          pos: dw,
          radius: 1.15,
          color: '#dceeff',
          intensity: 0.85,
          t,
          flicker: 0.03,
        });
        drawGlow(ctx, cam, w, h, {
          pos: dw,
          radius: 0.45,
          color: '#f2f8ff',
          intensity: 0.88,
          t,
          flicker: 0.03,
        });
      }
      drawDust(ctx, cam, w, h, t, {
        seed: seed + 1000,
        count: 55,
        box: { min: { x: -2.6, y: 0.2, z: 1.5 }, max: { x: 2.6, y: 2.8, z: 18 } },
        color: look.accent,
        size: 0.013,
        alpha: 0.3,
        lights: dawnWindows.map((dw) => ({ pos: dw, range: 5.0, intensity: 1.0, color: look.key })),
      });
      bloomPass(ctx, w, h, { strength: 0.22, radius: 0.015 });
      drawVignette3D(ctx, w, h, { strength: 0.64, color: look.shadow });
      return;
    }

    for (let i = 0; i < workingTubes.length; i++) {
      const tb = workingTubes[i];
      const flk = i === 0 ? 0.25 : 0.38;
      drawLightCone(ctx, cam, w, h, {
        origin: { x: tb.x, y: tb.y - 0.05, z: tb.z },
        dir: { x: 0, y: -1, z: 0 },
        length: 3.1,
        spread: 34,
        color: look.key,
        intensity: 0.26,
        t,
        flicker: flk,
      });
      drawGlow(ctx, cam, w, h, {
        pos: tb,
        radius: 0.78,
        color: s('#e2ffdc'),
        intensity: 0.85,
        t,
        flicker: flk,
      });
    }
    drawDust(ctx, cam, w, h, t, {
      seed,
      count: 55,
      box: { min: { x: -2.6, y: 0.2, z: 1.5 }, max: { x: 2.6, y: 2.8, z: 18 } },
      color: look.accent,
      size: 0.013,
      alpha: 0.34,
      lights: workingTubes.map((tb) => ({ pos: tb, range: 4.5, intensity: 1.1, color: look.key })),
    });
    bloomPass(ctx, w, h, { strength: 0.2, radius: 0.015 });
    drawVignette3D(ctx, w, h, { strength: 0.62, color: look.shadow });
  };

  return { name: 'hospital-ward', seed, mood, scene, look, anchors, cameras, fx };
}

// ---------------------------------------------------------------------------
// 6. Forest Trail
// ---------------------------------------------------------------------------
function buildForestTrail(seed, labels = {}, mood = 'torch-green') {
  void labels;
  const rng = mulberry32(seed);
  const hue = (rng() * 2 - 1) * 9.5;
  const s = (hex) => shiftHue(hex, hue);

  const MOODS = {
    'torch-green': {
      bg: s('#020503'),
      fog: s('#071209'),
      fogNear: 1.4,
      fogFar: 13.5,
      ambient: 0.09,
      key: s('#dcf2cc'),
      accent: s('#c9ff42'),
      shadow: s('#010302'),
      keyLight: 'torch',
      bloom: 0.22,
      mist: 0.42,
      dust: 0.58,
    },
    'violet-moon': {
      bg: s('#060410'),
      fog: s('#150e29'),
      fogNear: 1.8,
      fogFar: 16.5,
      ambient: 0.1,
      key: s('#9e8aff'),
      accent: s('#cbb8ff'),
      shadow: s('#030208'),
      keyLight: 'moon',
      bloom: 0.24,
      mist: 0.38,
      dust: 0.78,
    },
    'grey-mist': {
      bg: s('#0a0c0e'),
      fog: s('#2c3136'),
      fogNear: 1.6,
      fogFar: 12.5,
      ambient: 0.14,
      key: s('#909aa4'),
      accent: s('#ff9f40'),
      shadow: s('#030405'),
      keyLight: 'lantern',
      bloom: 0.2,
      mist: 0.6,
      dust: 0.24,
    },
  };
  const cfg = MOODS[mood];
  const look = {
    bg: cfg.bg,
    fog: cfg.fog,
    key: cfg.key,
    accent: cfg.accent,
    shadow: cfg.shadow,
    keyLight: cfg.keyLight,
    letterbox: false,
    bloom: cfg.bloom,
    mist: cfg.mist,
    dust: cfg.dust,
  };

  const clearingPos = { x: (rng() - 0.5) * 0.8, y: 1.25, z: 16.5 };

  let sceneBg = look.bg;
  if (mood === 'violet-moon') {
    sceneBg = (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h * 0.65);
      grad.addColorStop(0, s('#04020c'));
      grad.addColorStop(1, s('#150e29'));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    };
  } else if (mood === 'grey-mist') {
    sceneBg = (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h * 0.68);
      grad.addColorStop(0, s('#0a0c0e'));
      grad.addColorStop(1, s('#2c3136'));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    };
  }

  let sceneLights;
  if (mood === 'violet-moon') {
    sceneLights = [
      { type: 'dir', dir: [0.2, -0.92, 0.35], color: s('#947cff'), intensity: 1.0 },
      { type: 'point', x: 0, y: 4.2, z: 6.5, color: s('#a48cff'), intensity: 1.05, range: 7.5 },
      { type: 'point', x: clearingPos.x, y: clearingPos.y + 0.5, z: clearingPos.z, color: s('#a48cff'), intensity: 1.05, range: 7.5 },
    ];
  } else if (mood === 'grey-mist') {
    sceneLights = [
      { type: 'dir', dir: [0, -1, 0.2], color: s('#8a949e'), intensity: 0.58 },
      { type: 'point', x: clearingPos.x, y: clearingPos.y, z: clearingPos.z, color: s('#ff9c3b'), intensity: 1.6, range: 6.5 },
    ];
  } else {
    sceneLights = [
      { type: 'point', x: 0, y: 1.6, z: 2.5, color: look.key, intensity: 0.9, range: 6.5 },
      { type: 'point', x: clearingPos.x, y: clearingPos.y, z: clearingPos.z, color: s('#9ecdb6'), intensity: 0.85, range: 5.5 },
    ];
  }

  const scene = createScene3D({
    background: sceneBg,
    fog: { color: look.fog, near: cfg.fogNear, far: cfg.fogFar },
    ambient: cfg.ambient,
    lights: sceneLights,
  });

  // Dark mossy ground & narrow dirt trail
  addPlane(scene, { x: 0, y: 0, z: 14, w: 24, d: 28, axis: 'y', color: s('#0b140c') });
  addPlane(scene, {
    x: 0, y: 0.01, z: 14, w: 1.5, d: 28, axis: 'y',
    color: s('#1a2117'),
    stripes: { count: 20, color: s('#10170f'), width: 0.22 },
  });

  // 25-40 trunks placed deterministically off the path
  const trunkCount = 25 + Math.floor(rng() * 16);
  for (let i = 0; i < trunkCount; i++) {
    const side = rng() > 0.5 ? 1 : -1;
    const tx = side * (1.2 + rng() * 5.8);
    const tz = 1.6 + rng() * 21.0;
    const tw = 0.2 + rng() * 0.34;
    const th = 5.0 + rng() * 4.0;
    const rotY = rng() * 45;
    addBox(scene, {
      x: tx, y: 0, z: tz, w: tw, h: th, d: tw * (0.85 + rng() * 0.3), rotY,
      color: s('#1c261b'),
      faceColors: {
        front: s('#222e20'),
        left: s('#141c13'),
        right: s('#161e15'),
      },
    });
  }

  const anchors = {
    subject: { x: 0, y: 0, z: 9.2 },
    clearing: clearingPos,
    near: { x: 0, y: 0, z: 3.5 },
    far: { x: 0, y: 0, z: 18.0 },
    trail: { x: 0, y: 0, z: 7.0 },
  };

  const cameras = buildStandardCameras(
    {
      establish: [
        lookKey(0, { x: 0, y: 1.5, z: 0.6 }, { x: clearingPos.x * 0.4, y: 1.25, z: 15 }, { fov: 60 }),
        lookKey(1, { x: 0.08, y: 1.5, z: 2.4 }, { x: clearingPos.x * 0.4, y: 1.25, z: 16 }, { fov: 58 }),
      ],
      push: [
        lookKey(0, { x: 0, y: 1.45, z: 2.5 }, { x: 0, y: 1.15, z: 10 }, { fov: 56 }),
        lookKey(1, { x: 0, y: 1.38, z: 6.5 }, { x: 0, y: 1.1, z: 11 }, { fov: 50 }),
      ],
      low: [
        lookKey(0, { x: 0, y: 0.25, z: 1.8 }, { x: 0, y: 2.3, z: 12 }, { fov: 66 }),
        lookKey(1, { x: 0.1, y: 0.28, z: 4.0 }, { x: 0, y: 2.3, z: 13 }, { fov: 64 }),
      ],
      dutch: [
        lookKey(0, { x: -0.2, y: 1.45, z: 1.8 }, { x: 0, y: 1.25, z: 12 }, { roll: 9.5, fov: 58 }),
        lookKey(1, { x: 0.1, y: 1.45, z: 4.5 }, { x: 0, y: 1.25, z: 13 }, { roll: 13.0, fov: 56 }),
      ],
      pov: [
        lookKey(0, { x: -0.1, y: 1.5, z: 1.2 }, { x: 0, y: 1.2, z: 13 }, { roll: -1.4, fov: 62, ease: 'linear' }),
        lookKey(0.33, { x: 0.1, y: 1.58, z: 3.4 }, { x: 0.1, y: 1.2, z: 13 }, { roll: 1.3, fov: 62, ease: 'linear' }),
        lookKey(0.66, { x: -0.08, y: 1.49, z: 5.6 }, { x: -0.1, y: 1.2, z: 13 }, { roll: -1.2, fov: 62, ease: 'linear' }),
        lookKey(1, { x: 0.05, y: 1.55, z: 7.8 }, { x: 0, y: 1.15, z: 13 }, { roll: 0.5, fov: 62, ease: 'linear' }),
      ],
      reveal: [
        lookKey(0, { x: 0, y: 1.45, z: 3.5 }, { x: -3.2, y: 1.3, z: 9.5 }, { fov: 56 }),
        lookKey(1, { x: 0, y: 1.45, z: 4.6 }, { x: 0, y: 1.15, z: 10.5 }, { fov: 54 }),
      ],
    },
    seed
  );

  const fx = (ctx, cam, w, h, t) => {
    if (mood === 'violet-moon') {
      const shafts = [
        { x: -0.6, y: 4.5, z: 5.5, intensity: 0.36 },
        { x: 0.5, y: 4.5, z: 9.5, intensity: 0.32 },
        { x: 0, y: 4.5, z: 14.5, intensity: 0.28 },
      ];
      for (const sh of shafts) {
        drawLightCone(ctx, cam, w, h, {
          origin: { x: sh.x, y: sh.y, z: sh.z },
          dir: { x: 0.08, y: -1, z: 0.12 },
          length: 5.2,
          spread: 20,
          color: look.key,
          intensity: sh.intensity,
          t,
          flicker: 0.05,
        });
      }
      drawGlow(ctx, cam, w, h, {
        pos: clearingPos,
        radius: 1.8,
        color: s('#a892ff'),
        intensity: 0.72,
        t,
        flicker: 0.05,
      });
      drawGlow(ctx, cam, w, h, {
        pos: clearingPos,
        radius: 0.65,
        color: '#ece4ff',
        intensity: 0.92,
        t,
        flicker: 0.05,
      });
      drawMist(ctx, w, h, t, {
        color: s('#241845'),
        y: 0.76,
        height: 0.28,
        alpha: 0.34,
        speed: 0.015,
        layers: 3,
        seed: seed + 1000,
      });
      drawDust(ctx, cam, w, h, t, {
        seed: seed + 1000,
        count: 145,
        box: { min: { x: -3.5, y: 0.2, z: 1.5 }, max: { x: 3.5, y: 3.0, z: 15 } },
        color: look.accent,
        size: 0.022,
        drift: { x: 0.03, y: 0.04, z: 0.01 },
        alpha: 0.92,
        lights: [{ pos: clearingPos, range: 6, intensity: 1.2, color: look.key }],
      });
      drawDust(ctx, cam, w, h, t, {
        seed: seed + 2000,
        count: 45,
        box: { min: { x: -3.0, y: 0.25, z: 2.0 }, max: { x: 3.0, y: 2.6, z: 13 } },
        color: s('#98d8ff'),
        size: 0.018,
        drift: { x: -0.02, y: 0.05, z: 0.01 },
        alpha: 0.85,
        lights: [{ pos: clearingPos, range: 5, intensity: 1.0, color: look.key }],
      });
      bloomPass(ctx, w, h, { strength: 0.24, radius: 0.016 });
      drawVignette3D(ctx, w, h, { strength: 0.7, color: look.shadow });
      return;
    }

    if (mood === 'grey-mist') {
      drawMist(ctx, w, h, t, {
        color: s('#6c737b'),
        y: 0.72,
        height: 0.42,
        alpha: 0.4,
        speed: 0.014,
        layers: 4,
        seed: seed + 1000,
      });
      drawMist(ctx, w, h, t, {
        color: s('#858d96'),
        y: 0.84,
        height: 0.26,
        alpha: 0.28,
        speed: 0.01,
        layers: 2,
        seed: seed + 2000,
      });
      drawGlow(ctx, cam, w, h, {
        pos: clearingPos,
        radius: 1.5,
        color: s('#ff9c3b'),
        intensity: 0.88,
        t,
        flicker: 0.22,
      });
      drawGlow(ctx, cam, w, h, {
        pos: clearingPos,
        radius: 0.62,
        color: '#fff0cc',
        intensity: 1.0,
        t,
        flicker: 0.22,
      });
      drawDust(ctx, cam, w, h, t, {
        seed: seed + 1000,
        count: 40,
        box: { min: { x: -3.5, y: 0.2, z: 1.5 }, max: { x: 3.5, y: 2.6, z: 14 } },
        color: '#bcc4cc',
        size: 0.014,
        drift: { x: 0.02, y: 0.03, z: 0 },
        alpha: 0.26,
        lights: [{ pos: clearingPos, range: 5, intensity: 1.4, color: '#ffae52' }],
      });
      bloomPass(ctx, w, h, { strength: 0.2, radius: 0.015 });
      drawVignette3D(ctx, w, h, { strength: 0.76, color: look.shadow });
      return;
    }

    // Torch cone derived from cam position/orientation each frame, offset forward past near plane
    const { fwd, up } = cameraVectors(cam);
    const torchOrigin = {
      x: cam.x + fwd.x * 0.65 - up.x * 0.26,
      y: cam.y + fwd.y * 0.65 - up.y * 0.26,
      z: cam.z + fwd.z * 0.65 - up.z * 0.26,
    };
    const torchDir = {
      x: fwd.x - up.x * 0.08,
      y: fwd.y - up.y * 0.08,
      z: fwd.z - up.z * 0.08,
    };
    const beamSpot = {
      x: cam.x + fwd.x * 4.5,
      y: Math.max(0.15, cam.y + fwd.y * 4.5 - 0.55),
      z: cam.z + fwd.z * 4.5,
    };

    drawLightCone(ctx, cam, w, h, {
      origin: torchOrigin,
      dir: torchDir,
      length: 7.5,
      spread: 18,
      color: look.key,
      intensity: 0.24,
      t,
      flicker: 0.08,
    });
    drawGlow(ctx, cam, w, h, {
      pos: beamSpot,
      radius: 1.65,
      color: '#e8fad8',
      intensity: 0.34,
      t,
      flicker: 0.08,
    });
    // Concentrated bright torch hotspot core
    drawGlow(ctx, cam, w, h, {
      pos: beamSpot,
      radius: 0.62,
      color: '#f6ffed',
      intensity: 0.72,
      t,
      flicker: 0.08,
    });

    // Distant pale clearing glow
    drawGlow(ctx, cam, w, h, {
      pos: clearingPos,
      radius: 1.4,
      color: s('#a9e0c6'),
      intensity: 0.56,
      t,
      flicker: 0.06,
    });

    // Ground mist & yellow-green firefly dust
    drawMist(ctx, w, h, t, {
      color: s('#183621'),
      y: 0.78,
      height: 0.26,
      alpha: 0.34,
      speed: 0.015,
      layers: 3,
      seed,
    });
    drawDust(ctx, cam, w, h, t, {
      seed,
      count: 60,
      box: { min: { x: -3.5, y: 0.2, z: 1.5 }, max: { x: 3.5, y: 2.8, z: 14 } },
      color: look.accent,
      size: 0.017,
      drift: { x: 0.03, y: 0.04, z: 0.01 },
      alpha: 0.72,
      lights: [{ pos: clearingPos, range: 5, intensity: 1.2, color: look.accent }],
    });

    bloomPass(ctx, w, h, { strength: 0.18, radius: 0.014 });
    drawVignette3D(ctx, w, h, { strength: 0.78, color: look.shadow });
  };

  return { name: 'forest-trail', seed, mood, scene, look, anchors, cameras, fx };
}

const BUILDERS = {
  'railway-platform': buildRailwayPlatform,
  'level-crossing': buildLevelCrossing,
  'haveli-corridor': buildHaveliCorridor,
  'village-lane': buildVillageLane,
  'hospital-ward': buildHospitalWard,
  'forest-trail': buildForestTrail,
};

/**
 * Build one of the 6 ready-made fake-3D horror environments.
 * @returns {{ name, seed, mood, scene, look, anchors, cameras, fx }}
 */
export function buildEnvironment(name, { seed = 1, labels = {}, mood = null } = {}) {
  const builder = BUILDERS[name];
  if (!builder) {
    throw new Error(`Unknown environment "${name}". Expected one of: ${ENV_NAMES.join(', ')}`);
  }
  const validMoods = ENV_MOODS[name];
  const resolvedMood = mood == null ? validMoods[0] : mood;
  if (!validMoods.includes(resolvedMood)) {
    throw new Error(
      `Unknown mood "${mood}" for environment "${name}". Valid moods: ${validMoods.join(', ')}`
    );
  }
  return builder(seed, labels, resolvedMood);
}

/**
 * Render an environment's static 3D scene followed by its dynamic atmosphere pass.
 */
export function renderEnvironment(ctx, env, cam, w, h, t = 0) {
  const stats = renderScene3D(ctx, env.scene, cam, w, h, t);
  env.fx(ctx, cam, w, h, t);
  return stats;
}
