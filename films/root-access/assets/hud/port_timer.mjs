/**
 * port_timer.mjs — P1 Kael neck-port countdown readout (HH:MM:SS + KEY % + cyan lock).
 * All coordinates are 1080x1920 virtual space, scaled by width/1080.
 */

import { PALETTE } from '../palette.mjs';
import {
  resolveOpts,
  drawSafeText,
  clamp01,
  hexToRgba,
  drawGlow,
} from '../core.mjs';

export const META = {
  id: 'port_timer',
  name: 'Neck Port Countdown',
  category: 'hud',
  priority: 'P1',
  anchor: [0, 0],
  baseSize: [1080, 1920],
  views: ['front'],
  states: ['cyan_tick', 'urgent_red', 'frozen_cyan'],
  poses: ['idle'],
  expressions: ['neutral'],
  defaultView: 'front',
  defaultState: 'cyan_tick',
  defaultPose: 'idle',
  defaultExpression: 'neutral',
  episodes: ['EP03', 'EP04', 'EP06', 'EP07', 'EP08', 'EP09', 'EP10'],
};

const STATE_SECONDS = {
  cyan_tick: 2 * 3600, // 02:00:00 down toward 00:01:09 (ASSETS.md §4.4)
  urgent_red: 29, // 00:00:53 .. 00:00:29 urgent band
  frozen_cyan: 3,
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

function hhmmss(totalSeconds) {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const p2 = (v) => String(v).padStart(2, '0');
  return `${p2(h)}:${p2(m)}:${p2(s)}`;
}

/** Fixed-advance glyphs give the timer a tabular terminal feel. */
function tabular(ctx, str, x, y, size, color, advance) {
  let cx = x;
  for (const ch of str) {
    text(ctx, ch, cx, y, size, color, { strokeWidth: 3 });
    cx += advance;
  }
}

function padlock(ctx, cx, cy, color, alpha) {
  ctx.save();
  ctx.strokeStyle = hexToRgba(color, alpha);
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy - 9, 12, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = hexToRgba(color, alpha * 0.9);
  ctx.beginPath();
  ctx.roundRect(cx - 20, cy - 8, 40, 32, 5);
  ctx.fill();
  ctx.fillStyle = PALETTE.INK_BLACK;
  ctx.beginPath();
  ctx.arc(cx, cy + 6, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function draw(ctx, opts = {}) {
  const o = resolveOpts(opts, META);
  if (o.scale <= 0) return;
  const raw = opts || {};
  const { state, t, seed } = o;
  const s = o.width / 1080;
  if (!(s > 0)) return;

  const isUrgent = state === 'urgent_red';
  const isFrozen = state === 'frozen_cyan';
  const accent = isUrgent ? PALETTE.ALERT_RED : PALETTE.ROOT_CYAN;
  const blinkPhase = Math.floor(t * 2.2);
  const blink = isUrgent ? (blinkPhase % 2 === 0 ? 1 : 0.3) : 1;

  let seconds = STATE_SECONDS[state] ?? STATE_SECONDS.cyan_tick;
  if (typeof raw.data?.timer === 'string') seconds = null;
  const timeText = typeof raw.data?.timer === 'string'
    ? raw.data.timer
    : hhmmss(seconds - (state === 'cyan_tick' ? Math.floor(t) : 0));
  const keyPct = typeof raw.data?.key === 'number'
    ? clamp01(raw.data.key / 100)
    : (isFrozen ? 1 : 0.68);

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(s, s);

  // Panel.
  ctx.beginPath();
  ctx.roundRect(60, 300, 440, 150, 10);
  ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.84);
  ctx.fill();
  ctx.strokeStyle = hexToRgba(accent, 0.55 * blink);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = hexToRgba(accent, 0.9 * blink);
  ctx.fillRect(60, 300, 5, 150);

  // Owner label + lock state.
  text(ctx, 'काएल // PORT', 78, 335, 20, accent, { strokeWidth: 3 });
  text(ctx, isFrozen ? 'LOCKED' : isUrgent ? 'CRITICAL' : 'TICKING', 300, 334, 15,
    isUrgent ? PALETTE.ALERT_RED : PALETTE.ROOT_CYAN_PALE, { strokeWidth: 2 });
  padlock(ctx, 462, 330, accent, isFrozen ? 1 : 0.55);
  drawGlow(ctx, 462, 332, 34, accent, (isFrozen ? 0.6 : 0.28) * blink);

  // Digits.
  tabular(ctx, timeText, 78, 408, 64, hexToRgba(accent, blink), 39);
  drawGlow(ctx, 250, 388, 120, accent, 0.16 * blink);

  // Key bar.
  text(ctx, `KEY: ${Math.round(keyPct * 100)}%`, 78, 440, 18, PALETTE.SYSTEM_SILVER, {
    strokeWidth: 2,
  });
  const kx = 212;
  const kw = 260;
  ctx.fillStyle = hexToRgba(PALETTE.RAIN_LIGHT, 0.92);
  ctx.fillRect(kx, 426, kw, 10);
  ctx.fillStyle = hexToRgba(accent, 0.9 * blink);
  ctx.fillRect(kx, 426, kw * keyPct, 10);
  ctx.strokeStyle = hexToRgba(PALETTE.SYSTEM_SILVER, 0.4);
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 5; i++) {
    const gx = kx + (kw * i) / 5;
    ctx.beginPath();
    ctx.moveTo(gx, 424);
    ctx.lineTo(gx, 438);
    ctx.stroke();
  }
  // Deterministic idle scan shimmer.
  const shimmer = 0.5 + 0.5 * Math.sin(t * 2.1 + seed * 0.13);
  ctx.fillStyle = hexToRgba(PALETTE.SYSTEM_WHITE, 0.05 + 0.05 * shimmer);
  ctx.fillRect(kx + kw * ((t * 0.3) % 1), 426, 14, 10);

  ctx.restore();
}

export default { META, draw };
