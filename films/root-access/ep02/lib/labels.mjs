/**
 * labels.mjs — Phone-readable on-screen story labels for EP01 (1080x1920 logical space).
 *
 * Exports:
 *   - drawNameCard(ctx, { name, role, x, y, alpha, ... })
 *   - drawRuleCard(ctx, { text, x, y, alpha, ... })
 *   - drawHudTag(ctx, { text, x, y, alpha, color, ... })
 *   - fadeAlpha(f, startF, endF, fadeFrames)
 *   - LABEL_SAFE_AREA
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp,
  clamp01,
  drawSafeText,
  ensureFontsLoaded,
  hexToRgba,
  withCleanCtx,
} from '../../assets/core.mjs';

export const LABEL_SAFE_AREA = Object.freeze({
  minX: 60,
  maxX: 1020,
  minY: 160,  // > 8% of 1920 (153.6 px) — clear of top mobile/Instagram UI
  maxY: 1490, // < 78% of 1920 (1497.6 px) — clear of bottom 22% captions
});

const FONT_STACK = '"Noto Sans", "Noto Sans Devanagari", "DejaVu Sans", sans-serif';

export function fadeAlpha(f, startF, endF, fadeFrames = 6) {
  if (f < startF || f > endF) return 0;
  const fadeIn = fadeFrames > 0 ? clamp01((f - startF) / fadeFrames) : 1;
  const fadeOut = fadeFrames > 0 ? clamp01((endF - f) / fadeFrames) : 1;
  return Math.min(fadeIn, fadeOut);
}

function measureTextWidth(ctx, text, px, bold = true) {
  ctx.save();
  ctx.font = `${bold ? 'bold' : 'normal'} ${px}px ${FONT_STACK}`;
  const w = ctx.measureText(String(text ?? '')).width;
  ctx.restore();
  return w;
}

function wrapToLines(ctx, text, px, bold, maxInnerW, explicitLines = null) {
  if (Array.isArray(explicitLines) && explicitLines.length > 0) {
    return explicitLines.map((l) => String(l));
  }
  const raw = String(text ?? '');
  if (raw.includes('\n')) {
    return raw.split('\n').map((l) => l.trim()).filter(Boolean);
  }
  if (measureTextWidth(ctx, raw, px, bold) <= maxInnerW) {
    return [raw];
  }

  // Prefer splitting on a middle '·' separator if it yields two balanced lines
  const dotParts = raw.split(' · ');
  if (dotParts.length >= 2) {
    let best = null;
    let bestDiff = Infinity;
    for (let i = 1; i < dotParts.length; i++) {
      const l1 = dotParts.slice(0, i).join(' · ');
      const l2 = dotParts.slice(i).join(' · ');
      const w1 = measureTextWidth(ctx, l1, px, bold);
      const w2 = measureTextWidth(ctx, l2, px, bold);
      if (w1 <= maxInnerW && w2 <= maxInnerW) {
        const diff = Math.abs(w1 - w2);
        if (diff < bestDiff) {
          bestDiff = diff;
          best = [l1, l2];
        }
      }
    }
    if (best) return best;
  }

  // Fallback word-wrap
  const words = raw.split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const word of words) {
    const cand = cur ? `${cur} ${word}` : word;
    if (!cur || measureTextWidth(ctx, cand, px, bold) <= maxInnerW) {
      cur = cand;
    } else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function clampBoxToSafeArea(x, y, w, h, clampSafe) {
  if (!clampSafe) return { x, y };
  const cx = clamp(x, LABEL_SAFE_AREA.minX, Math.max(LABEL_SAFE_AREA.minX, LABEL_SAFE_AREA.maxX - w));
  const cy = clamp(y, LABEL_SAFE_AREA.minY, Math.max(LABEL_SAFE_AREA.minY, LABEL_SAFE_AREA.maxY - h));
  return { x: cx, y: cy };
}

function drawBackingPlate(ctx, x, y, w, h, accentColor, borderColor, bgOpacity = 0.78, radius = 8) {
  ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, bgOpacity);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();

  if (borderColor) {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Thin left accent bar in the show's style
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();
  ctx.fillStyle = accentColor;
  ctx.fillRect(x, y, 10, h);
  ctx.restore();
}

function applyTextShadow(ctx, fn) {
  ctx.save();
  ctx.shadowColor = hexToRgba(PALETTE.INK_BLACK, 0.9);
  ctx.shadowBlur = 4;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 2;
  fn();
  ctx.restore();
}

/**
 * Draw a character name card (name 52 px bold, optional role line 34 px bold).
 */
export function drawNameCard(ctx, opts = {}) {
  const {
    name = '',
    role = '',
    x = 60,
    y = 1340,
    alpha = 1,
    accentColor = PALETTE.HEAT_ORANGE,
    nameSize = 52,
    roleSize = 34,
    clampSafe = true,
  } = opts;

  const a = clamp01(alpha);
  if (!name || a <= 0.01) return null;
  ensureFontsLoaded();

  const padLeft = 28;
  const padRight = 28;
  const padY = 18;
  const gap = role ? 10 : 0;
  const maxBoxW = LABEL_SAFE_AREA.maxX - LABEL_SAFE_AREA.minX;
  const maxInnerW = maxBoxW - padLeft - padRight;

  const nameW = Math.min(maxInnerW, measureTextWidth(ctx, name, nameSize, true));
  const roleW = role ? Math.min(maxInnerW, measureTextWidth(ctx, role, roleSize, true)) : 0;
  const boxW = Math.min(maxBoxW, Math.ceil(Math.max(nameW, roleW) + padLeft + padRight));
  const boxH = Math.ceil(padY * 2 + nameSize + (role ? gap + roleSize : 0));
  const pos = clampBoxToSafeArea(x, y, boxW, boxH, clampSafe);

  withCleanCtx(ctx, () => {
    ctx.globalAlpha *= a;
    drawBackingPlate(
      ctx,
      pos.x,
      pos.y,
      boxW,
      boxH,
      accentColor,
      hexToRgba(accentColor, 0.55),
      0.78,
      8
    );

    applyTextShadow(ctx, () => {
      drawSafeText(ctx, name, pos.x + padLeft, pos.y + padY + nameSize * 0.5, {
        s: 1,
        size: nameSize,
        bold: true,
        color: PALETTE.SYSTEM_WHITE,
        strokeColor: PALETTE.INK_BLACK,
        strokeWidth: 6,
        align: 'left',
        baseline: 'middle',
        maxWidth: maxInnerW,
      });

      if (role) {
        drawSafeText(ctx, role, pos.x + padLeft, pos.y + padY + nameSize + gap + roleSize * 0.5, {
          s: 1,
          size: roleSize,
          bold: true,
          color: PALETTE.SYSTEM_SILVER,
          strokeColor: PALETTE.INK_BLACK,
          strokeWidth: 5,
          align: 'left',
          baseline: 'middle',
          maxWidth: maxInnerW,
        });
      }
    });
  });

  return { x: pos.x, y: pos.y, w: boxW, h: boxH };
}

/**
 * Draw a story rule / location card (42-46 px bold, wraps up to 2 lines).
 */
export function drawRuleCard(ctx, opts = {}) {
  const {
    text = '',
    x = 60,
    y = 165,
    alpha = 1,
    accentColor = PALETTE.ALERT_RED,
    color = PALETTE.SYSTEM_WHITE,
    size = 44,
    lines: explicitLines = null,
    maxWidth = 900,
    clampSafe = true,
  } = opts;

  const a = clamp01(alpha);
  if ((!text && !explicitLines) || a <= 0.01) return null;
  ensureFontsLoaded();

  const padLeft = 28;
  const padRight = 28;
  const padY = 18;
  const maxBoxW = Math.min(LABEL_SAFE_AREA.maxX - LABEL_SAFE_AREA.minX, maxWidth + padLeft + padRight);
  const maxInnerW = maxBoxW - padLeft - padRight;

  const lines = wrapToLines(ctx, text, size, true, maxInnerW, explicitLines);
  const lineH = Math.round(size * 1.2);
  let widest = 0;
  for (const line of lines) {
    widest = Math.max(widest, measureTextWidth(ctx, line, size, true));
  }
  const boxW = Math.min(maxBoxW, Math.ceil(Math.min(maxInnerW, widest) + padLeft + padRight));
  const boxH = Math.ceil(padY * 2 + lines.length * lineH - (lineH - size));
  const pos = clampBoxToSafeArea(x, y, boxW, boxH, clampSafe);

  withCleanCtx(ctx, () => {
    ctx.globalAlpha *= a;
    drawBackingPlate(
      ctx,
      pos.x,
      pos.y,
      boxW,
      boxH,
      accentColor,
      hexToRgba(accentColor, 0.55),
      0.78,
      8
    );

    applyTextShadow(ctx, () => {
      for (let i = 0; i < lines.length; i++) {
        const ly = pos.y + padY + size * 0.5 + i * lineH;
        drawSafeText(ctx, lines[i], pos.x + padLeft, ly, {
          s: 1,
          size,
          bold: true,
          color,
          strokeColor: PALETTE.INK_BLACK,
          strokeWidth: 6,
          align: 'left',
          baseline: 'middle',
          maxWidth: maxInnerW,
        });
      }
    });
  });

  return { x: pos.x, y: pos.y, w: boxW, h: boxH };
}

/**
 * Draw a diegetic HUD tag (44 px bold default, dark backing plate + accent bar + shadow/outline).
 */
export function drawHudTag(ctx, opts = {}) {
  const {
    text = '',
    x = 60,
    y = 220,
    alpha = 1,
    color = PALETTE.HEAT_AMBER,
    accentColor = null,
    borderColor = null,
    size = 44,
    lines: explicitLines = null,
    lineColors = null,
    maxWidth = 900,
    padLeft = 28,
    padRight = 26,
    padY = 16,
    extraBottom = 0,
    minWidth = 0,
    clampSafe = true,
  } = opts;

  const a = clamp01(alpha);
  if ((!text && !explicitLines) || a <= 0.01) return null;
  ensureFontsLoaded();

  const barColor = accentColor ?? color;
  const maxBoxW = clampSafe
    ? Math.min(LABEL_SAFE_AREA.maxX - LABEL_SAFE_AREA.minX, maxWidth + padLeft + padRight)
    : maxWidth + padLeft + padRight;
  const maxInnerW = maxBoxW - padLeft - padRight;

  const lines = wrapToLines(ctx, text, size, true, maxInnerW, explicitLines);
  const lineH = Math.round(size * 1.2);
  let widest = 0;
  for (const line of lines) {
    widest = Math.max(widest, measureTextWidth(ctx, line, size, true));
  }
  const boxW = Math.max(minWidth, Math.min(maxBoxW, Math.ceil(Math.min(maxInnerW, widest) + padLeft + padRight)));
  const boxH = Math.ceil(padY * 2 + lines.length * lineH - (lineH - size) + extraBottom);
  const pos = clampBoxToSafeArea(x, y, boxW, boxH, clampSafe);

  withCleanCtx(ctx, () => {
    ctx.globalAlpha *= a;
    drawBackingPlate(
      ctx,
      pos.x,
      pos.y,
      boxW,
      boxH,
      barColor,
      borderColor ?? hexToRgba(barColor, 0.65),
      0.78,
      8
    );

    applyTextShadow(ctx, () => {
      for (let i = 0; i < lines.length; i++) {
        const ly = pos.y + padY + size * 0.5 + i * lineH;
        const lColor = Array.isArray(lineColors) && lineColors[i] ? lineColors[i] : color;
        drawSafeText(ctx, lines[i], pos.x + padLeft, ly, {
          s: 1,
          size,
          bold: true,
          color: lColor,
          strokeColor: PALETTE.INK_BLACK,
          strokeWidth: 5,
          align: 'left',
          baseline: 'middle',
          maxWidth: maxInnerW,
        });
      }
    });
  });

  return { x: pos.x, y: pos.y, w: boxW, h: boxH };
}
