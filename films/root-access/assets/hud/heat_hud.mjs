/**
 * heat_hud.mjs — P0 top-left body-temperature telemetry badge.
 * Lives strictly inside x:60..380, y:160..240 on a 1080x1920 frame.
 * Value/t driven: opts.value, opts.data.temp or META state default.
 */

import { PALETTE } from '../palette.mjs';
import {
  resolveOpts,
  drawSafeText,
  clamp01,
  lerp,
  mixHex,
  hexToRgba,
  drawGlow,
} from '../core.mjs';

export const META = {
  id: 'heat_hud',
  name: 'Body Temperature HUD',
  category: 'hud',
  priority: 'P0',
  anchor: [0, 0],
  baseSize: [1080, 1920],
  views: ['front'],
  states: [
    'base_brief',
    'normal_cyan_white',
    'amber_warn',
    'red_threshold',
    'red_blink_42',
    'eclipse_uncapped',
    'linked_kael',
  ],
  poses: ['idle'],
  expressions: ['neutral'],
  defaultView: 'front',
  defaultState: 'normal_cyan_white',
  defaultPose: 'idle',
  defaultExpression: 'neutral',
  episodes: ['EP01', 'EP03', 'EP04', 'EP05', 'EP06', 'EP07', 'EP08', 'EP09', 'EP10'],
};

const STATE_TEMP = {
  base_brief: 37.8,
  normal_cyan_white: 37.8,
  amber_warn: 39.6,
  red_threshold: 41.0,
  red_blink_42: 42.6,
  eclipse_uncapped: 39.1,
  linked_kael: 36.0,
};

const STATE_TAG = {
  base_brief: 'CLOCK: BASE',
  normal_cyan_white: 'STABLE // BODY',
  amber_warn: '39° // WARN',
  red_threshold: 'LIMIT // 41°',
  red_blink_42: 'LIMIT EXCEEDED',
  eclipse_uncapped: 'CLOCK: UNCAPPED',
  linked_kael: 'LINK // ECLIPSE',
};

const STATE_NOTE = {
  base_brief: 'BODY: 37.8°C',
  normal_cyan_white: 'NO ROUTINE',
  amber_warn: 'APPROACHING LIMIT',
  red_threshold: '41°C = वापसी नहीं',
  red_blink_42: '41°C = वापसी नहीं',
  eclipse_uncapped: 'BODY: 39.1°C',
  linked_kael: 'काएल 01:02:14',
};

const DEV_RE = /[\u0900-\u097F]/;

/** Cyan -> white -> amber -> orange -> alert-red temperature ramp. */
export function heatColor(tempC) {
  const t = tempC;
  if (t >= 41) return PALETTE.ALERT_RED;
  if (t >= 40) return mixHex(PALETTE.HEAT_ORANGE, PALETTE.ALERT_RED, clamp01(t - 40));
  if (t >= 39) return mixHex(PALETTE.HEAT_AMBER, PALETTE.HEAT_ORANGE, clamp01(t - 39));
  if (t >= 38) return mixHex(PALETTE.SYSTEM_WHITE, PALETTE.HEAT_AMBER, clamp01((t - 38) * 0.9));
  return mixHex(PALETTE.ROOT_CYAN, PALETTE.SYSTEM_WHITE, clamp01((t - 36) / 2));
}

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

export function draw(ctx, opts = {}) {
  const o = resolveOpts(opts, META);
  if (o.scale <= 0) return;
  const raw = opts || {};
  const { state, t } = o;
  const s = o.width / 1080;
  if (!(s > 0)) return;

  let temp = typeof raw.value === 'number' && Number.isFinite(raw.value)
    ? raw.value
    : (typeof raw.data?.temp === 'number' ? raw.data.temp : (STATE_TEMP[state] ?? 37.8));
  const tremor = state === 'amber_warn' || state === 'red_threshold' || state === 'red_blink_42'
    ? Math.sin(t * 5.3) * 0.05
    : 0;
  temp = Math.max(36, Math.min(43, temp + tremor));

  const col = heatColor(temp);
  const blinkPhase = Math.floor(t * 2.4);
  const blink = state === 'red_blink_42' ? (blinkPhase % 2 === 0 ? 1 : 0.34)
    : state === 'amber_warn' ? (0.86 + 0.14 * Math.sin(t * 3.1))
      : 1;

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(s, s);

  // Badge shell — 320 x 80, top-left safe zone.
  ctx.beginPath();
  ctx.roundRect(60, 160, 320, 80, 8);
  ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.82);
  ctx.fill();
  ctx.strokeStyle = hexToRgba(col, 0.5 * blink);
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = hexToRgba(col, 0.92 * blink);
  ctx.fillRect(60, 160, 5, 80);

  // Header tag.
  text(ctx, STATE_TAG[state] || 'STABLE // BODY', 76, 181, 15, PALETTE.SYSTEM_SILVER, {
    strokeWidth: 2,
    maxWidth: 150,
  });

  // Main numeric readout.
  const label = `${temp.toFixed(1)}°C`;
  text(ctx, label, 76, 216, 40, col, { strokeWidth: 4, maxWidth: 152 });
  drawGlow(ctx, 140, 202, 54, col, 0.28 * blink);

  // Mini scale 36..43 with a fixed 41.0 red tick and a moving marker.
  const barX = 234;
  const barW = 132;
  const barY = 198;
  ctx.fillStyle = hexToRgba(PALETTE.RAIN_LIGHT, 0.9);
  ctx.fillRect(barX, barY, barW, 8);
  ctx.strokeStyle = hexToRgba(PALETTE.SYSTEM_SILVER, 0.45);
  ctx.lineWidth = 1.5;
  for (let d = 36; d <= 43; d++) {
    const tx = barX + ((d - 36) / 7) * barW;
    ctx.beginPath();
    ctx.moveTo(tx, barY - 3);
    ctx.lineTo(tx, barY + 11);
    ctx.stroke();
  }
  const tick41 = barX + (5 / 7) * barW;
  ctx.strokeStyle = PALETTE.ALERT_RED;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(tick41, barY - 8);
  ctx.lineTo(tick41, barY + 16);
  ctx.stroke();
  text(ctx, '41', tick41 - 8, 234, 11, PALETTE.ALERT_RED, { strokeWidth: 1.5 });

  const markerX = barX + clamp01((temp - 36) / 7) * barW;
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(markerX, barY + 4, 5, 0, Math.PI * 2);
  ctx.fill();
  drawGlow(ctx, markerX, barY + 4, 18, col, 0.6 * blink);

  // State note, Devanagari when present.
  const note = STATE_NOTE[state] || 'NO ROUTINE';
  text(ctx, note, 76, 235, 13, state === 'red_threshold' || state === 'red_blink_42'
    ? PALETTE.ALERT_RED
    : PALETTE.SYSTEM_SILVER, { strokeWidth: 2, maxWidth: 150 });

  ctx.restore();
}

export default { META, draw, heatColor };
