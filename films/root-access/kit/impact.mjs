/**
 * impact.mjs — Pure, deterministic anime impact & limited-animation VFX toolkit
 * for ROOT ACCESS (1080×1920 logical canvas, 30 fps).
 *
 * Every function is stateless and depends only on its arguments and seed so frames
 * can render independently in parallel.
 *
 * Note: For general full-frame flash/whip overlays, see `assets/fx/screen_fx.mjs`
 * (`white_flash`, `whip_smear`).
 */

import { createCanvas } from '../../../skill/film-studio/engine/lib/canvas.mjs';
import {
  clamp,
  clamp01,
  easeOutCubic,
  hashSeed,
  hexToRgba,
  mulberry32,
  parseHexRgb,
  withCleanCtx,
} from '../assets/core.mjs';
import { PALETTE } from '../assets/palette.mjs';

const TWO_PI = Math.PI * 2;
const DEFAULT_FPS = 30;

/**
 * Maximum number of impact frames allowed within any 1-second sliding window
 * (photosensitivity / WCAG safety guard).
 *
 * Use when: validating impact frame placement in a shot or episode timeline.
 */
export const IMPACT_MAX_PER_SEC = 3;

/**
 * Check whether placing an impact frame at `frame` respects the photosensitivity
 * limit (`IMPACT_MAX_PER_SEC` within any 1-second window).
 *
 * Use when: gating `impactFrame()` calls across a shot or edit so no 1 s window
 * exceeds 3 impact flashes.
 *
 * @param {number[]} framesOfPreviousImpacts - Frame indices of prior impact frames.
 * @param {number} frame - Candidate frame index for the new impact.
 * @param {number} [fps=30] - Timeline frame rate.
 * @returns {boolean} True if adding an impact at `frame` is safe.
 */
export function impactAllowed(framesOfPreviousImpacts, frame, fps = DEFAULT_FPS) {
  if (!Array.isArray(framesOfPreviousImpacts) || framesOfPreviousImpacts.length === 0) {
    return true;
  }
  const win = Math.max(1, fps);
  let count = 0;
  for (const prev of framesOfPreviousImpacts) {
    if (Number.isFinite(prev) && prev <= frame && frame - prev < win) {
      count++;
      if (count >= IMPACT_MAX_PER_SEC) return false;
    }
  }
  return true;
}

/**
 * Apply an anime 2-frame impact treatment to the current canvas pixels via
 * `getImageData` / `putImageData`, plus jagged radial crack lines for `'ink'`,
 * `'white'`, and `'red'` styles.
 * Always uses `INK_BLACK` (`#06080C`), never pure `#000000` (except `'invert'`
 * which mathematically inverts pixel channels).
 *
 * Use when: a hit, reveal or power ignition needs to land — max one per beat;
 * never on dialogue (check `impactAllowed` first).
 *
 * Passing `opts.subject` (a canvas of the same `w × h` containing only the
 * character layer(s) on a transparent background) is the recommended path for
 * `style: 'ink'` so the character silhouette always separates cleanly from
 * bright rim/glow halos.
 *
 * @param {CanvasRenderingContext2D} ctx - Target 2D context.
 * @param {number} w - Canvas width in pixels (typically 1080).
 * @param {number} h - Canvas height in pixels (typically 1920).
 * @param {{
 *   style?: 'ink' | 'invert' | 'white' | 'red',
 *   subject?: HTMLCanvasElement | OffscreenCanvas | { getContext: Function },
 *   focus?: { x: number, y: number },
 *   focusRadius?: number,
 *   frame?: number,
 *   seed?: number,
 *   threshold?: number,
 *   invertSubject?: boolean,
 * }} [opts]
 */
export function impactFrame(ctx, w, h, opts = {}) {
  const iw = Math.round(w);
  const ih = Math.round(h);
  if (iw <= 0 || ih <= 0) return;

  const {
    style = 'ink',
    subject,
    focus = { x: iw * 0.5, y: ih * 0.5 },
    focusRadius,
    frame = 0,
    seed = 1,
    threshold,
    invertSubject = true,
  } = opts;

  const img = ctx.getImageData(0, 0, iw, ih);
  const data = img.data;
  const inkRgb = parseHexRgb(PALETTE.INK_BLACK);
  const whiteRgb = parseHexRgb(PALETTE.PURE_WHITE);
  const redRgb = parseHexRgb(PALETTE.ALERT_RED);

  if (style === 'invert') {
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 255 - data[i];
      data[i + 1] = 255 - data[i + 1];
      data[i + 2] = 255 - data[i + 2];
    }
    ctx.putImageData(img, 0, 0);
    return;
  }

  if (style === 'white') {
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3] / 255;
      const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) * a;
      const hi = lum >= 72;
      const rgb = hi ? whiteRgb : inkRgb;
      data[i] = rgb[0];
      data[i + 1] = rgb[1];
      data[i + 2] = rgb[2];
      data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    drawImpactCracks(ctx, iw, ih, focus, frame, seed, PALETTE.INK_BLACK, PALETTE.PURE_WHITE, 10);
    return;
  }

  if (style === 'red') {
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3] / 255;
      const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) * a;
      const hi = lum >= 112;
      const rgb = hi ? redRgb : inkRgb;
      data[i] = rgb[0];
      data[i + 1] = rgb[1];
      data[i + 2] = rgb[2];
      data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    drawImpactCracks(ctx, iw, ih, focus, frame, seed, PALETTE.PURE_WHITE, PALETTE.INK_BLACK, 14);
    return;
  }

  // Default: 'ink' — subject-mask path when `opts.subject` is provided, else blurred Otsu + darkest 35% fallback.
  const crackCount = 6 + (hashSeed(seed, 'ink_crack_count', frame) % 4); // 6-9 cracks
  const crackPrimary = invertSubject ? PALETTE.INK_BLACK : PALETTE.PURE_WHITE;
  const crackSecondary = invertSubject ? PALETTE.PURE_WHITE : PALETTE.INK_BLACK;

  if (subject && typeof subject.getContext === 'function') {
    const thickMask = applyInkSubjectMask(data, iw, ih, subject, invertSubject, inkRgb, whiteRgb);
    ctx.putImageData(img, 0, 0);
    drawImpactCracks(ctx, iw, ih, focus, frame, seed, crackPrimary, crackSecondary, crackCount, 1, {
      taper: true,
      minWidth: 2,
      maxWidth: 6,
      subjectMask: thickMask,
      minStartRadius: focusRadius ?? Math.min(iw, ih) * 0.08,
    });
    return;
  }

  applyInkFallback(data, iw, ih, threshold, invertSubject, inkRgb, whiteRgb);
  ctx.putImageData(img, 0, 0);
  drawImpactCracks(ctx, iw, ih, focus, frame, seed, crackPrimary, crackSecondary, crackCount, 1, {
    taper: true,
    minWidth: 2,
    maxWidth: 6,
    minStartRadius: focusRadius ?? Math.min(iw, ih) * 0.18,
  });
}

/**
 * Subject-mask 'ink' pass: fills subject alpha > 0.5 with INK_BLACK (or PURE_WHITE when
 * invertSubject=false), thickens the subject outline by 3 px, and preserves only high-threshold
 * half-res background edges so smooth glows never form black blobs.
 */
function applyInkSubjectMask(data, iw, ih, subject, invertSubject, inkRgb, whiteRgb) {
  const totalPixels = iw * ih;
  const subCtx = subject.getContext('2d');
  const subData = subCtx.getImageData(0, 0, iw, ih).data;

  const subMask = new Uint8Array(totalPixels);
  for (let p = 0, i = 3; p < totalPixels; p++, i += 4) {
    if (subData[i] > 127) subMask[p] = 1;
  }

  // Thicken subject outline by 3 px (Euclidean radius 3 on boundary pixels)
  const thickMask = new Uint8Array(subMask);
  for (let y = 0; y < ih; y++) {
    const row = y * iw;
    for (let x = 0; x < iw; x++) {
      const p = row + x;
      if (subMask[p] === 0) continue;
      const isBoundary =
        x === 0 ||
        x === iw - 1 ||
        y === 0 ||
        y === ih - 1 ||
        subMask[p - 1] === 0 ||
        subMask[p + 1] === 0 ||
        subMask[p - iw] === 0 ||
        subMask[p + iw] === 0;
      if (!isBoundary) continue;

      const yMin = y - 3 < 0 ? 0 : y - 3;
      const yMax = y + 3 >= ih ? ih - 1 : y + 3;
      const xMin = x - 3 < 0 ? 0 : x - 3;
      const xMax = x + 3 >= iw ? iw - 1 : x + 3;
      for (let yy = yMin; yy <= yMax; yy++) {
        const dy = yy - y;
        const dy2 = dy * dy;
        const tRow = yy * iw;
        for (let xx = xMin; xx <= xMax; xx++) {
          const dx = xx - x;
          if (dx * dx + dy2 <= 9) {
            thickMask[tRow + xx] = 1;
          }
        }
      }
    }
  }

  // High-threshold half-res edge detection on original frame for thin background linework
  const hw = Math.max(1, (iw + 1) >> 1);
  const hh = Math.max(1, (ih + 1) >> 1);
  const halfLum = computeHalfResLum(data, iw, ih, hw, hh);
  const bgEdgeHalf = detectHalfResEdges(halfLum, hw, hh, 56);

  const subColor = invertSubject ? inkRgb : whiteRgb;
  const fieldColor = invertSubject ? whiteRgb : inkRgb;
  const sR = subColor[0], sG = subColor[1], sB = subColor[2];
  const fR = fieldColor[0], fG = fieldColor[1], fB = fieldColor[2];

  for (let y = 0; y < ih; y++) {
    const rowOff = y * iw;
    const halfRowOff = (y >> 1) * hw;
    for (let x = 0; x < iw; x++) {
      const p = rowOff + x;
      const isFg = thickMask[p] === 1 || bgEdgeHalf[halfRowOff + (x >> 1)] === 1;
      const i = p * 4;
      if (isFg) {
        data[i] = sR;
        data[i + 1] = sG;
        data[i + 2] = sB;
      } else {
        data[i] = fR;
        data[i + 1] = fG;
        data[i + 2] = fB;
      }
      data[i + 3] = 255;
    }
  }

  return thickMask;
}

/**
 * Fallback 'ink' pass when no `opts.subject` is provided:
 * computes Otsu threshold on a blurred half-res luminance and caps it at the
 * darkest 35% percentile so bright glow halos stay white and dark figures read
 * as INK_BLACK on PURE_WHITE with crisp ink edges.
 */
function applyInkFallback(data, iw, ih, threshold, invertSubject, inkRgb, whiteRgb) {
  const hw = Math.max(1, (iw + 1) >> 1);
  const hh = Math.max(1, (ih + 1) >> 1);
  const halfLum = computeHalfResLum(data, iw, ih, hw, hh);
  const blurredLum = boxBlurHalfRes(halfLum, hw, hh, 4);

  const thresh = Number.isFinite(threshold)
    ? threshold
    : computeBlurredDarkThreshold(blurredLum);

  const edgeHalf = detectHalfResEdges(halfLum, hw, hh, 40);

  const inkR = inkRgb[0], inkG = inkRgb[1], inkB = inkRgb[2];
  const wR = whiteRgb[0], wG = whiteRgb[1], wB = whiteRgb[2];

  for (let y = 0; y < ih; y++) {
    const rowOff = y * iw;
    const halfRowOff = (y >> 1) * hw;
    for (let x = 0; x < iw; x++) {
      const p = rowOff + x;
      const i = p * 4;
      const a = data[i + 3] / 255;
      const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) * a;
      const isDark = lum <= thresh;
      const isEdge = edgeHalf[halfRowOff + (x >> 1)] === 1;
      const isInk = invertSubject ? (isDark || isEdge) : (!isDark || isEdge);
      if (isInk) {
        data[i] = inkR;
        data[i + 1] = inkG;
        data[i + 2] = inkB;
      } else {
        data[i] = wR;
        data[i + 1] = wG;
        data[i + 2] = wB;
      }
      data[i + 3] = 255;
    }
  }
}

function computeHalfResLum(data, iw, ih, hw, hh) {
  const lum = new Uint8Array(hw * hh);
  for (let hy = 0; hy < hh; hy++) {
    const y = hy * 2 < ih ? hy * 2 : ih - 1;
    const rowOff = y * iw;
    const hRow = hy * hw;
    for (let hx = 0; hx < hw; hx++) {
      const x = hx * 2 < iw ? hx * 2 : iw - 1;
      const i = (rowOff + x) * 4;
      const a = data[i + 3] / 255;
      const l = ((0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) * a) | 0;
      lum[hRow + hx] = l < 0 ? 0 : l > 255 ? 255 : l;
    }
  }
  return lum;
}

function boxBlurHalfRes(src, hw, hh, radius) {
  const tmp = new Uint8Array(hw * hh);
  const dst = new Uint8Array(hw * hh);

  // Horizontal pass using sliding sum
  for (let y = 0; y < hh; y++) {
    const row = y * hw;
    let sum = 0;
    let count = 0;
    for (let x = 0; x <= radius && x < hw; x++) {
      sum += src[row + x];
      count++;
    }
    for (let x = 0; x < hw; x++) {
      tmp[row + x] = (sum / count) | 0;
      const removeIdx = x - radius;
      if (removeIdx >= 0) {
        sum -= src[row + removeIdx];
        count--;
      }
      const addIdx = x + radius + 1;
      if (addIdx < hw) {
        sum += src[row + addIdx];
        count++;
      }
    }
  }

  // Vertical pass using sliding sum
  for (let x = 0; x < hw; x++) {
    let sum = 0;
    let count = 0;
    for (let y = 0; y <= radius && y < hh; y++) {
      sum += tmp[y * hw + x];
      count++;
    }
    for (let y = 0; y < hh; y++) {
      dst[y * hw + x] = (sum / count) | 0;
      const removeIdx = y - radius;
      if (removeIdx >= 0) {
        sum -= tmp[removeIdx * hw + x];
        count--;
      }
      const addIdx = y + radius + 1;
      if (addIdx < hh) {
        sum += tmp[addIdx * hw + x];
        count++;
      }
    }
  }

  return dst;
}

/**
 * Compute min(Otsu threshold, 35th percentile) on blurred luminance so bright
 * glow halos never pull the threshold high enough to turn the glow black.
 */
function computeBlurredDarkThreshold(blurredLum) {
  const hist = new Int32Array(256);
  const total = blurredLum.length;
  if (total === 0) return 64;

  let totalSum = 0;
  for (let i = 0; i < total; i++) {
    const v = blurredLum[i];
    hist[v]++;
    totalSum += v;
  }

  // 35th percentile
  const p35Target = Math.ceil(total * 0.35);
  let cum = 0;
  let p35 = 64;
  for (let t = 0; t < 256; t++) {
    cum += hist[t];
    if (cum >= p35Target) {
      p35 = t;
      break;
    }
  }

  // Otsu threshold
  let wB = 0;
  let sumB = 0;
  let maxVar = -1;
  let otsu = p35;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (totalSum - sumB) / wF;
    const betweenVar = wB * wF * (mB - mF) * (mB - mF);
    if (betweenVar > maxVar) {
      maxVar = betweenVar;
      otsu = t;
    }
  }

  return Math.min(otsu, p35);
}

function detectHalfResEdges(halfLum, hw, hh, gradThreshold) {
  const edges = new Uint8Array(hw * hh);
  for (let hy = 0; hy < hh - 1; hy++) {
    const row = hy * hw;
    const nextRow = (hy + 1) * hw;
    for (let hx = 0; hx < hw - 1; hx++) {
      const c = halfLum[row + hx];
      const grad = Math.abs(halfLum[row + hx + 1] - c) + Math.abs(halfLum[nextRow + hx] - c);
      if (grad >= gradThreshold) {
        edges[row + hx] = 1;
      }
    }
  }
  return edges;
}

function strokeCrackPath(ctx, width, col, outlineCol, outlineWidth) {
  if (outlineWidth > 0) {
    ctx.strokeStyle = outlineCol;
    ctx.lineWidth = width + outlineWidth * 2;
    ctx.stroke();
  }
  ctx.strokeStyle = col;
  ctx.lineWidth = width;
  ctx.stroke();
}

function strokeTaperedCrack(ctx, pts, baseW, col, outlineCol, outlineWidth) {
  if (pts.length < 2) return;
  const n = pts.length;
  const left = new Array(n);
  const right = new Array(n);

  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const halfW = Math.max(0.35, baseW * 0.5 * (1 - u * 0.85));
    const prev = i > 0 ? pts[i - 1] : pts[i];
    const next = i < n - 1 ? pts[i + 1] : pts[i];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    left[i] = { x: pts[i].x + nx * halfW, y: pts[i].y + ny * halfW };
    right[i] = { x: pts[i].x - nx * halfW, y: pts[i].y - ny * halfW };
  }

  ctx.beginPath();
  ctx.moveTo(left[0].x, left[0].y);
  for (let i = 1; i < n; i++) ctx.lineTo(left[i].x, left[i].y);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
  ctx.closePath();

  if (outlineWidth > 0) {
    ctx.strokeStyle = outlineCol;
    ctx.lineWidth = outlineWidth * 2;
    ctx.stroke();
  }
  ctx.fillStyle = col;
  ctx.fill();
}

function findCrackStartRadius(fx, fy, angle, w, h, maxDist, subjectMask, minStartRadius, rng) {
  const baseMin = minStartRadius ?? 14;
  if (!subjectMask) {
    return baseMin + rng() * 28;
  }

  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  let lastInsideR = -1;
  const step = 4;
  const scanLimit = Math.min(maxDist, Math.max(w, h) * 0.85);

  for (let r = 0; r <= scanLimit; r += step) {
    const sx = Math.round(fx + cos * r);
    const sy = Math.round(fy + sin * r);
    if (sx < 0 || sx >= w || sy < 0 || sy >= h) break;
    if (subjectMask[sy * w + sx] === 1) {
      lastInsideR = r;
    }
  }

  if (lastInsideR >= 0) {
    return Math.max(baseMin, lastInsideR + 12 + rng() * 16);
  }
  return baseMin + rng() * 24;
}

function drawImpactCracks(
  ctx,
  w,
  h,
  focus,
  frame,
  seed,
  primaryColor,
  secondaryColor,
  count,
  outlineWidth = 0,
  crackOpts = {},
) {
  const {
    taper = false,
    minWidth = 4,
    maxWidth = 14,
    subjectMask = null,
    minStartRadius,
  } = crackOpts;

  const fx = focus?.x ?? w * 0.5;
  const fy = focus?.y ?? h * 0.5;
  const maxDist = Math.hypot(Math.max(fx, w - fx), Math.max(fy, h - fy)) + 60;
  const rng = mulberry32(hashSeed(seed, 'impact_cracks', frame));

  withCleanCtx(ctx, () => {
    if (typeof ctx.setTransform === 'function') {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';

    for (let i = 0; i < count; i++) {
      const baseAngle = (i / count) * TWO_PI + (rng() - 0.5) * (TWO_PI / count) * 0.7;
      const startR = findCrackStartRadius(fx, fy, baseAngle, w, h, maxDist, subjectMask, minStartRadius, rng);
      const endR = Math.max(startR + 60, maxDist * (0.48 + rng() * 0.52));
      const segs = 6 + Math.floor(rng() * 5);
      const isSecondary = !taper && i % 3 === 0;
      const col = isSecondary ? secondaryColor : primaryColor;
      const outlineCol = isSecondary ? primaryColor : secondaryColor;
      const baseW = minWidth + rng() * (maxWidth - minWidth);

      let px = fx + Math.cos(baseAngle) * startR;
      let py = fy + Math.sin(baseAngle) * startR;

      const pts = [{ x: px, y: py }];
      for (let s = 1; s <= segs; s++) {
        const u = s / segs;
        const r = startR + (endR - startR) * u;
        const jitterAngle = baseAngle + (rng() - 0.5) * 0.24 * (1 - u * 0.4);
        px = fx + Math.cos(jitterAngle) * r;
        py = fy + Math.sin(jitterAngle) * r;
        pts.push({ x: px, y: py });
      }

      if (taper) {
        strokeTaperedCrack(ctx, pts, baseW, col, outlineCol, outlineWidth);
      } else {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let s = 1; s < pts.length; s++) {
          ctx.lineTo(pts[s].x, pts[s].y);
        }
        strokeCrackPath(ctx, baseW, col, outlineCol, outlineWidth);
      }

      // Secondary branching fracture on every second crack
      if (i % 2 === 0 && pts.length > 3) {
        const branchIdx = 1 + Math.floor(rng() * (pts.length - 2));
        const bp = pts[branchIdx];
        const bAngle = baseAngle + (rng() < 0.5 ? -1 : 1) * (0.28 + rng() * 0.35);
        const bLen = 70 + rng() * 140;
        const bPts = [
          bp,
          {
            x: bp.x + Math.cos(bAngle) * bLen * 0.55,
            y: bp.y + Math.sin(bAngle) * bLen * 0.55,
          },
          {
            x: bp.x + Math.cos(bAngle + (rng() - 0.5) * 0.25) * bLen,
            y: bp.y + Math.sin(bAngle + (rng() - 0.5) * 0.25) * bLen,
          },
        ];
        if (taper) {
          strokeTaperedCrack(ctx, bPts, Math.max(1.5, baseW * 0.55), col, outlineCol, outlineWidth);
        } else {
          ctx.beginPath();
          ctx.moveTo(bPts[0].x, bPts[0].y);
          ctx.lineTo(bPts[1].x, bPts[1].y);
          ctx.lineTo(bPts[2].x, bPts[2].y);
          strokeCrackPath(ctx, baseW * 0.55, col, outlineCol, outlineWidth);
        }
      }
    }
  });
}

/**
 * Deterministic time-remap for anime hit-stop (impact freeze).
 * Holds frame `at` for exactly `hold` frames, then resumes playback with the
 * held frames absorbed so there is no jump.
 *
 * Use when: freezing a punch, blade clash, or power surge at the moment of
 * contact before resuming motion.
 *
 * @param {number} localFrame - Current shot-local frame index.
 * @param {{ at?: number, hold?: number }} [opts]
 * @returns {number} Remapped frame index to evaluate.
 */
export function hitStop(localFrame, { at = 0, hold = 4 } = {}) {
  const h = Math.max(1, Math.round(hold));
  if (localFrame < at || h <= 1) return localFrame;
  if (localFrame < at + h) return at;
  return localFrame - (h - 1);
}

/**
 * Damped camera/layer impact shake.
 * Lands with full kick on frame `at`, then decays (exponential × cosine) to 0
 * over `decayFrames` (typically 6–12 frames). Guaranteed `{ x: 0, y: 0, rot: 0 }`
 * before `at` and at/after `at + decayFrames`.
 *
 * Use when: adding physical weight to a landing, slam, or shockwave on the
 * hit frame; never on Iden's locked-off shots.
 *
 * @param {number} frame - Current frame index.
 * @param {{
 *   at?: number,
 *   ampPx?: number,
 *   decayFrames?: number,
 *   freqHz?: number,
 *   seed?: number,
 * }} [opts]
 * @returns {{ x: number, y: number, rot: number }} Pixel offsets and rotation in radians.
 */
export function impactShake(
  frame,
  { at = 0, ampPx = 24, decayFrames = 10, freqHz = 18, seed = 1 } = {},
) {
  const dt = frame - at;
  if (dt < 0 || decayFrames <= 0 || dt >= decayFrames || ampPx === 0) {
    return { x: 0, y: 0, rot: 0 };
  }

  const rng = mulberry32(hashSeed(seed, 'impactShake', at));
  const dirAngle = rng() * TWO_PI;
  const phaseX = rng() * 0.6;
  const phaseY = rng() * 0.6 + 0.9;
  const phaseRot = rng() * TWO_PI;

  const u = dt / decayFrames;
  const env = Math.exp(-3.4 * u) * (1 - u);
  const tSec = dt / DEFAULT_FPS;
  const omega = TWO_PI * freqHz;

  const primaryX = Math.cos(dirAngle) * 0.78 + 0.22;
  const primaryY = Math.sin(dirAngle) * 0.78 + 0.22;

  const x = ampPx * env * Math.cos(omega * tSec + phaseX) * primaryX;
  const y = ampPx * env * Math.cos(omega * tSec * 1.13 + phaseY) * primaryY;
  const rot = (ampPx / 24) * 0.024 * env * Math.cos(omega * tSec * 0.85 + phaseRot);

  return {
    x: x === 0 ? 0 : x,
    y: y === 0 ? 0 : y,
    rot: rot === 0 ? 0 : rot,
  };
}

/**
 * Draw manga-style speed lines: either radial concentration lines (`'focus'`,
 * shuchūsen) leaving a clear centre, or directional motion streaks (`'parallel'`).
 * Re-randomised every 2 frames (on 2s) for authentic anime cycling.
 *
 * Use when: framing a sudden dash, power surge, or intense close-up reaction.
 *
 * @param {CanvasRenderingContext2D} ctx - Target 2D context.
 * @param {number} w - Canvas width in pixels.
 * @param {number} h - Canvas height in pixels.
 * @param {{
 *   mode?: 'focus' | 'parallel',
 *   focus?: { x: number, y: number },
 *   angle?: number,
 *   count?: number,
 *   innerRadius?: number,
 *   color?: string,
 *   alpha?: number,
 *   frame?: number,
 *   seed?: number,
 * }} [opts]
 */
export function speedLines(ctx, w, h, opts = {}) {
  const {
    mode = 'focus',
    focus = { x: w * 0.5, y: h * 0.5 },
    angle = 0,
    count = 60,
    innerRadius = 260,
    color = PALETTE.PURE_WHITE,
    alpha = 0.85,
    frame = 0,
    seed = 1,
  } = opts;

  const stepFrame = Math.floor(frame / 2);
  const rng = mulberry32(hashSeed(seed, 'speedLines', mode, stepFrame));

  withCleanCtx(ctx, () => {
    ctx.fillStyle = hexToRgba(color, alpha);

    if (mode === 'parallel') {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const span = Math.hypot(w, h) + 200;
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      for (let i = 0; i < count; i++) {
        const y = (rng() - 0.5) * span;
        const len = span * (0.28 + rng() * 0.62);
        const xStart = (rng() - 0.5) * span * 0.65 - len * 0.5;
        const halfThick = 1.2 + rng() * 4.5;
        const lineAlpha = alpha * (0.35 + rng() * 0.65);

        ctx.fillStyle = hexToRgba(color, lineAlpha);
        ctx.beginPath();
        ctx.moveTo(xStart, y);
        ctx.lineTo(xStart + len * 0.45, y - halfThick);
        ctx.lineTo(xStart + len, y);
        ctx.lineTo(xStart + len * 0.45, y + halfThick);
        ctx.closePath();
        ctx.fill();
      }
      return;
    }

    // 'focus': radial shuchūsen wedges with clear centre >= innerRadius
    const fx = focus?.x ?? w * 0.5;
    const fy = focus?.y ?? h * 0.5;
    const outerR = Math.hypot(Math.max(fx, w - fx), Math.max(fy, h - fy)) + 120;

    for (let i = 0; i < count; i++) {
      const a = (i / count) * TWO_PI + (rng() - 0.5) * (TWO_PI / Math.max(1, count)) * 0.85;
      const rIn = Math.max(0, innerRadius) + rng() * (innerRadius * 0.48 + 30);
      const rOut = outerR;
      const halfSpread = 0.004 + rng() * 0.018;
      const lineAlpha = alpha * (0.4 + rng() * 0.6);

      const x0 = fx + Math.cos(a) * rIn;
      const y0 = fy + Math.sin(a) * rIn;
      const x1 = fx + Math.cos(a - halfSpread) * rOut;
      const y1 = fy + Math.sin(a - halfSpread) * rOut;
      const x2 = fx + Math.cos(a + halfSpread) * rOut;
      const y2 = fy + Math.sin(a + halfSpread) * rOut;

      ctx.fillStyle = hexToRgba(color, lineAlpha);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fill();
    }
  });
}

const RAINBOW_TRAIL_COLORS = [
  PALETTE.ROOT_CYAN,
  PALETTE.NEON_MAGENTA,
  PALETTE.HEAT_ORANGE,
  PALETTE.HEAT_AMBER,
  PALETTE.ALERT_RED,
  PALETTE.ROOT_CYAN_PALE,
];

/**
 * Draw ghosted, tinted afterimage trails by invoking `drawFn(ctx, tOffset)` on
 * an offscreen buffer, tinting each ghost, and compositing with decaying alpha.
 * Set `rainbow: true` for Edgerunners-style hue-stepped trails.
 *
 * Use when: selling superhuman speed, Sandevistan-style dilation, or a whip
 * dodge without adding extra limb inbetweens.
 *
 * @param {CanvasRenderingContext2D} ctx - Target 2D context.
 * @param {(ctx: CanvasRenderingContext2D, tOffset: number) => void} drawFn - Subject drawer.
 * @param {{
 *   trail?: Array<{ dx?: number, dy?: number, t?: number }>,
 *   count?: number,
 *   spacingFrames?: number,
 *   tint?: string,
 *   alphaFalloff?: number,
 *   rainbow?: boolean,
 * }} [opts]
 */
export function afterimages(ctx, drawFn, opts = {}) {
  const {
    trail,
    count = 4,
    spacingFrames = 2,
    tint = PALETTE.ROOT_CYAN,
    alphaFalloff = 0.6,
    rainbow = false,
  } = opts;

  const w = ctx.canvas?.width || 1080;
  const h = ctx.canvas?.height || 1920;
  const off = createCanvas(w, h);
  const offCtx = off.getContext('2d');
  const currentTransform = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;

  const entries = Array.isArray(trail) && trail.length > 0
    ? trail.map((item, idx) => ({
        dx: item.dx ?? 0,
        dy: item.dy ?? 0,
        tOffset: item.t ?? 0,
        step: idx + 1,
      }))
    : Array.from({ length: Math.max(0, count) }, (_, idx) => {
        const step = count - idx; // Draw oldest ghost first
        return {
          dx: 0,
          dy: 0,
          tOffset: -step * (spacingFrames / DEFAULT_FPS),
          step,
        };
      });

  withCleanCtx(ctx, () => {
    if (typeof ctx.setTransform === 'function') {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }

    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const ghostAlpha = clamp01(Math.pow(clamp01(alphaFalloff), entry.step));
      if (ghostAlpha <= 0.002) continue;

      offCtx.setTransform(1, 0, 0, 1, 0, 0);
      offCtx.clearRect(0, 0, w, h);
      offCtx.globalCompositeOperation = 'source-over';
      offCtx.globalAlpha = 1;

      if (currentTransform && typeof offCtx.setTransform === 'function') {
        offCtx.setTransform(currentTransform);
      }
      offCtx.translate(entry.dx, entry.dy);
      drawFn(offCtx, entry.tOffset);

      // Tint the rendered silhouette in place
      const ghostColor = rainbow
        ? RAINBOW_TRAIL_COLORS[i % RAINBOW_TRAIL_COLORS.length]
        : tint;
      offCtx.setTransform(1, 0, 0, 1, 0, 0);
      offCtx.globalCompositeOperation = 'source-atop';
      offCtx.fillStyle = hexToRgba(ghostColor, 0.78);
      offCtx.fillRect(0, 0, w, h);

      ctx.globalAlpha = ghostAlpha;
      ctx.drawImage(off, 0, 0);
    }
  });
}

/**
 * Render a 1-frame directional motion-blur / stretch smear of `srcCanvas`
 * onto an offscreen canvas and composite it onto `ctx`.
 *
 * Use when: bridging an extreme 1-frame swing, snap, or lunge instead of
 * drawing extra limb inbetweens.
 *
 * @param {CanvasRenderingContext2D} ctx - Target 2D context.
 * @param {HTMLCanvasElement|import('@napi-rs/canvas').Canvas} srcCanvas - Source subject layer.
 * @param {{
 *   from?: { x: number, y: number },
 *   to?: { x: number, y: number },
 *   strength?: number,
 *   frame?: number,
 * }} [opts]
 */
export function smear(ctx, srcCanvas, opts = {}) {
  const {
    from = { x: 0, y: 0 },
    to = { x: 0, y: 0 },
    strength = 1,
    frame = 0,
  } = opts;

  const dx = (to.x - from.x) * strength;
  const dy = (to.y - from.y) * strength;
  const dist = Math.hypot(dx, dy);

  if (dist < 0.5 || strength <= 0) {
    ctx.drawImage(srcCanvas, 0, 0);
    return;
  }

  const w = srcCanvas.width || ctx.canvas?.width || 1080;
  const h = srcCanvas.height || ctx.canvas?.height || 1920;
  const off = createCanvas(w, h);
  const offCtx = off.getContext('2d');

  // Subtle deterministic micro-jitter on 1s so repeated smears feel alive
  const rng = mulberry32(hashSeed(frame, 'smear'));
  const taps = 9;
  const angle = Math.atan2(dy, dx);
  const stretch = clamp(1 + dist / 420, 1, 1.35);

  offCtx.clearRect(0, 0, w, h);
  for (let i = 0; i < taps; i++) {
    const u = i / (taps - 1); // 0 = trailing tail, 1 = leading edge
    const ox = -dx * (1 - u) + (rng() - 0.5) * 2;
    const oy = -dy * (1 - u) + (rng() - 0.5) * 2;
    const tapAlpha = 0.08 + 0.32 * Math.pow(u, 1.6);

    offCtx.save();
    offCtx.globalAlpha = tapAlpha;
    offCtx.translate(w * 0.5 + ox, h * 0.5 + oy);
    offCtx.rotate(angle);
    offCtx.scale(stretch, 1 / Math.sqrt(stretch));
    offCtx.rotate(-angle);
    offCtx.drawImage(srcCanvas, -w * 0.5, -h * 0.5);
    offCtx.restore();
  }

  // Sharp leading-edge stamp
  offCtx.save();
  offCtx.globalAlpha = 0.72;
  offCtx.drawImage(srcCanvas, 0, 0);
  offCtx.restore();

  withCleanCtx(ctx, () => {
    ctx.drawImage(off, 0, 0);
  });
}

/**
 * Draw an 8-frame radial impact burst: short white core, expanding ring
 * shockwave, and deterministic spark shards. Finishes completely by `at + 8`.
 *
 * Use when: an impact, parry, or ignition connects at `(x, y)` on frame `at`.
 *
 * @param {CanvasRenderingContext2D} ctx - Target 2D context.
 * @param {{
 *   x?: number,
 *   y?: number,
 *   radius?: number,
 *   color?: string,
 *   frame?: number,
 *   at?: number,
 *   seed?: number,
 * }} [opts]
 */
export function impactBurst(ctx, opts = {}) {
  const {
    x = 540,
    y = 960,
    radius = 260,
    color = PALETTE.ROOT_CYAN,
    frame = 0,
    at = 0,
    seed = 1,
  } = opts;

  const dt = frame - at;
  if (dt < 0 || dt >= 8) return;

  const u = dt / 7;
  const eased = easeOutCubic(u);
  const fade = clamp01(1 - Math.pow(u, 1.35));
  const rng = mulberry32(hashSeed(seed, 'impactBurst', at));

  withCleanCtx(ctx, () => {
    // 1. Expanding ring shockwave
    const ringR = Math.max(4, radius * (0.16 + 0.84 * eased));
    const ringWidth = Math.max(1.5, 18 * (1 - u * 0.88));
    ctx.strokeStyle = hexToRgba(color, 0.92 * fade);
    ctx.lineWidth = ringWidth;
    ctx.beginPath();
    ctx.arc(x, y, ringR, 0, TWO_PI);
    ctx.stroke();

    // Inner crisp white rim on early frames
    if (dt <= 4) {
      const innerAlpha = clamp01(1 - dt / 4.5);
      ctx.strokeStyle = hexToRgba(PALETTE.PURE_WHITE, 0.85 * innerAlpha);
      ctx.lineWidth = Math.max(1, ringWidth * 0.42);
      ctx.beginPath();
      ctx.arc(x, y, ringR * 0.96, 0, TWO_PI);
      ctx.stroke();
    }

    // 2. Spark shards
    const shardCount = 16;
    for (let i = 0; i < shardCount; i++) {
      const a = (i / shardCount) * TWO_PI + (rng() - 0.5) * 0.25;
      const speedMul = 0.65 + rng() * 0.65;
      const rTip = radius * speedMul * (0.2 + 0.95 * eased);
      const shardLen = radius * (0.14 + rng() * 0.22) * (1 - u * 0.55);
      const rTail = Math.max(0, rTip - shardLen);
      const halfW = (2.5 + rng() * 4.5) * (1 - u * 0.65);

      const perpX = -Math.sin(a) * halfW;
      const perpY = Math.cos(a) * halfW;
      const midR = rTail + shardLen * 0.35;

      ctx.fillStyle = hexToRgba(i % 3 === 0 ? PALETTE.PURE_WHITE : color, 0.9 * fade);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * rTail, y + Math.sin(a) * rTail);
      ctx.lineTo(x + Math.cos(a) * midR + perpX, y + Math.sin(a) * midR + perpY);
      ctx.lineTo(x + Math.cos(a) * rTip, y + Math.sin(a) * rTip);
      ctx.lineTo(x + Math.cos(a) * midR - perpX, y + Math.sin(a) * midR - perpY);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Short white core (frames 0..2)
    if (dt < 3) {
      const coreAlpha = clamp01(1 - dt / 3);
      const coreR = radius * (0.28 - dt * 0.05);
      const grad = ctx.createRadialGradient(x, y, 0, x, y, coreR);
      grad.addColorStop(0, hexToRgba(PALETTE.PURE_WHITE, coreAlpha));
      grad.addColorStop(0.55, hexToRgba(PALETTE.PURE_WHITE, coreAlpha * 0.65));
      grad.addColorStop(1, hexToRgba(color, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, coreR, 0, TWO_PI);
      ctx.fill();
    }
  });
}
