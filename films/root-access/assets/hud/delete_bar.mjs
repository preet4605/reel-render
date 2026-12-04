/**
 * delete_bar.mjs — P1 DELETE progress bar, sudo kill -9 typewriter override,
 * and cyan shatter-cancel animation. 1080x1920 virtual coordinates.
 */

import { PALETTE } from '../palette.mjs';
import {
  resolveOpts,
  drawSafeText,
  clamp01,
  lerp,
  hashSeed,
  hexToRgba,
  drawGlow,
} from '../core.mjs';

export const META = {
  id: 'delete_bar',
  name: 'DELETE Progress Bar',
  category: 'hud',
  priority: 'P1',
  anchor: [0, 0],
  baseSize: [1080, 1920],
  views: ['front'],
  states: ['deleting', 'sudo_typing', 'shatter_cancel'],
  poses: ['idle'],
  expressions: ['neutral'],
  defaultView: 'front',
  defaultState: 'deleting',
  defaultPose: 'idle',
  defaultExpression: 'neutral',
  episodes: ['EP02', 'EP03'],
};

const DEV_RE = /[\u0900-\u097F]/;

function text(ctx, str, x, y, size, color, opts = {}) {
  drawSafeText(ctx, str, x, y, {
    s: 1,
    size,
    color,
    devanagari: DEV_RE.test(str),
    bold: opts.bold !== false,
    strokeColor: PALETTE.INK_BLACK,
    strokeWidth: opts.strokeWidth ?? 3,
    align: opts.align || 'left',
    maxWidth: opts.maxWidth || null,
  });
}

function progressFor(o, raw) {
  if (typeof raw.data?.progress === 'number') return clamp01(raw.data.progress);
  if (typeof raw.progress === 'number') return clamp01(raw.progress);
  if (o.state === 'deleting') {
    const h = hashSeed(o.seed, 'delete_fill') % 1000;
    return 0.12 + 0.79 * (h / 999);
  }
  if (o.state === 'shatter_cancel') return clamp01(0.55 - o.t * 0.1);
  return 0.68;
}

function segmentedBar(ctx, x, y, w, h, p, color, seed, fractured) {
  const n = 24;
  const gap = 4;
  const sw = (w - gap * (n - 1)) / n;
  const filled = Math.round(p * n);
  ctx.save();
  for (let i = 0; i < n; i++) {
    const sx = x + i * (sw + gap);
    const isOn = i < filled;
    const jitter = fractured ? ((hashSeed(seed, 'shard', i) % 100) / 100 - 0.5) * 34 : 0;
    const dy = fractured ? jitter * Math.min(1, (i - filled + 12) / 12) : 0;
    ctx.fillStyle = isOn
      ? hexToRgba(color, fractured ? 0.55 : 0.92)
      : hexToRgba(PALETTE.RAIN_LIGHT, 0.85);
    ctx.beginPath();
    ctx.roundRect(sx, y + dy, sw, h, 2);
    ctx.fill();
    if (isOn && i === filled - 1 && !fractured) {
      drawGlow(ctx, sx + sw * 0.5, y + h * 0.5, 26, color, 0.7);
    }
    if (fractured && isOn && i > filled - 4) {
      ctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.72);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx - 8, y + h + 8);
      ctx.lineTo(sx + sw * 0.4 + jitter, y - 12 - Math.abs(jitter) * 0.3);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function draw(ctx, opts = {}) {
  const o = resolveOpts(opts, META);
  if (o.scale <= 0) return;
  const raw = opts || {};
  const { state, t, seed } = o;
  const s = o.width / 1080;
  if (!(s > 0)) return;

  const p = progressFor(o, raw);
  const isSudo = state === 'sudo_typing';
  const isShatter = state === 'shatter_cancel';
  const accent = isSudo || isShatter ? PALETTE.ROOT_CYAN : PALETTE.ALERT_RED;
  const cursorOn = Math.floor(t * 3) % 2 === 0;

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(s, s);

  // Backing plate.
  ctx.beginPath();
  ctx.roundRect(60, 560, 840, 170, 12);
  ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.86);
  ctx.fill();
  ctx.strokeStyle = hexToRgba(accent, 0.42);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = hexToRgba(accent, 0.9);
  ctx.fillRect(60, 560, 5, 170);

  if (isSudo) {
    text(ctx, 'OVERRIDE', 78, 602, 22, PALETTE.ROOT_CYAN_PALE, { strokeWidth: 2 });
    text(ctx, 'ROOT ACCESS', 880, 602, 18, PALETTE.SYSTEM_SILVER, {
      align: 'right', strokeWidth: 2,
    });
    const full = 'sudo kill -9';
    const shown = Math.min(full.length, Math.floor(t * 6));
    text(ctx, full.slice(0, shown), 78, 666, 52, PALETTE.ROOT_CYAN, { strokeWidth: 4 });
    const advance = 30;
    const cursorX = 78 + shown * advance + 4;
    if (cursorOn) {
      ctx.fillStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.85);
      ctx.fillRect(cursorX, 624, 18, 46);
    }
    drawGlow(ctx, 78 + 90, 650, 130, PALETTE.ROOT_CYAN, 0.18);
    text(ctx, 'COMMAND ACCEPTED — PORT SILENT', 78, 710, 15, PALETTE.SYSTEM_SILVER, {
      strokeWidth: 2, maxWidth: 700,
    });
  } else if (isShatter) {
    text(ctx, 'CANCELLED', 78, 604, 44, PALETTE.ROOT_CYAN_PALE, { strokeWidth: 4 });
    text(ctx, `DELETE ABORTED @ ${Math.round(p * 100)}%`, 880, 604, 18,
      PALETTE.SYSTEM_SILVER, { align: 'right', strokeWidth: 2 });
    segmentedBar(ctx, 78, 632, 804, 40, p, PALETTE.WARDEN_CRIMSON, seed, true);
    const rngSeed = hashSeed(seed, 'cancel_shards');
    for (let i = 0; i < 16; i++) {
      const hv = hashSeed(rngSeed, i) % 1000;
      const sx = 78 + (hv / 999) * 804;
      const sy = 636 + ((hashSeed(rngSeed, i, 'y') % 100) / 100) * 34;
      const dx = ((hashSeed(rngSeed, i, 'dx') % 200) / 100 - 1) * 60;
      const dy = -40 - ((hashSeed(rngSeed, i, 'dy') % 100) / 100) * 70 * clamp01(t);
      ctx.strokeStyle = hexToRgba(i % 3 === 0 ? PALETTE.ALERT_RED : PALETTE.ROOT_CYAN_PALE, 0.7);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + dx, sy + dy);
      ctx.stroke();
    }
  } else {
    text(ctx, 'DELETE', 78, 606, 46, PALETTE.ALERT_RED, { strokeWidth: 4 });
    text(ctx, `${Math.round(p * 100)}%`, 880, 606, 42, PALETTE.ALERT_RED, {
      align: 'right', strokeWidth: 4,
    });
    segmentedBar(ctx, 78, 634, 804, 44, p, PALETTE.ALERT_RED, seed, false);
    text(ctx, 'PORT // KEY TRANSFER', 78, 708, 16, PALETTE.SYSTEM_SILVER, { strokeWidth: 2 });
    const sweep = (t * 0.35) % 1;
    ctx.fillStyle = hexToRgba(PALETTE.SYSTEM_WHITE, 0.06);
    ctx.fillRect(78 + sweep * 804, 634, 26, 44);
  }

  ctx.restore();
}

export default { META, draw };
