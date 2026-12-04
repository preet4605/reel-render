/**
 * title_cards.mjs — P0 Hinglish (Noto Sans Bold) title / flashback / end / eclipse cards.
 * Episode titles are read from films/root-access/CAPTION_TITLES.md at import with a hardcoded fallback.
 * Typewriter ("sudo kill -9"), status tags, and threshold captions ("41°C = wapsi nahi") only appear
 * when requested via dedicated states or opts.data.
 * Safe zone (1080x1920): top >= 220, bottom <= 1540, right <= 940 (card block x:46..934, ~82% width).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PALETTE } from '../palette.mjs';
import {
  resolveOpts,
  drawSafeText,
  hexToRgba,
  shadeHex,
  mixHex,
  drawGlow,
  clamp01,
  lerp,
  easeOutCubic,
} from '../core.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CAPTION_TITLES_PATH = path.resolve(__dirname, '../../CAPTION_TITLES.md');

const FALLBACK_EPISODE_TITLES = Object.freeze({
  EP01: { ep: 'EP01', devanagari: 'बेस क्लॉक', hinglish: 'Base Clock', endCard: '' },
  EP02: { ep: 'EP02', devanagari: 'डिलीट', hinglish: 'Delete', endCard: 'EP02: Delete' },
  EP03: { ep: 'EP03', devanagari: 'सूडो किल', hinglish: 'Sudo Kill', endCard: 'EP03: Sudo Kill' },
  EP04: { ep: 'EP04', devanagari: 'डस्टर', hinglish: 'Duster', endCard: 'EP04: Duster' },
  EP05: { ep: 'EP05', devanagari: 'ताला', hinglish: 'Taala', endCard: 'EP05: Taala' },
  EP06: { ep: 'EP06', devanagari: 'फ़सल', hinglish: 'Fasal', endCard: 'EP06: Fasal' },
  EP07: { ep: 'EP07', devanagari: 'रूट', hinglish: 'Root', endCard: 'EP07: Root' },
  EP08: { ep: 'EP08', devanagari: 'निशान', hinglish: 'Nishaan', endCard: 'EP08: Nishaan' },
  EP09: { ep: 'EP09', devanagari: 'ECLIPSE', hinglish: 'Eclipse', endCard: 'EP09: ECLIPSE' },
  EP10: { ep: 'EP10', devanagari: 'दरार', hinglish: 'Daraar', endCard: 'EP10: Daraar' },
});

function loadEpisodeTitles() {
  const result = {};
  for (const [k, v] of Object.entries(FALLBACK_EPISODE_TITLES)) {
    result[k] = { ...v };
  }
  try {
    const md = fs.readFileSync(CAPTION_TITLES_PATH, 'utf8');
    for (const line of md.split(/\r?\n/)) {
      const m = line.match(/^\|\s*(EP\d{2})\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|/);
      if (!m) continue;
      const ep = m[1].trim();
      const devanagari = m[2].trim();
      const hinglish = m[3].trim();
      const rawEnd = m[4].trim().replace(/`/g, '');
      const endCard = rawEnd.startsWith('—') ? '' : rawEnd;
      result[ep] = {
        ep,
        devanagari: devanagari || FALLBACK_EPISODE_TITLES[ep]?.devanagari || '',
        hinglish: hinglish || FALLBACK_EPISODE_TITLES[ep]?.hinglish || ep,
        endCard: endCard || FALLBACK_EPISODE_TITLES[ep]?.endCard || '',
      };
    }
  } catch (_) {
    // Use hardcoded fallback EPISODE_TITLES if CAPTION_TITLES.md cannot be read.
  }
  return Object.freeze(result);
}

export const EPISODE_TITLES = loadEpisodeTitles();

export const META = {
  id: 'title_cards',
  name: 'Episode Title Cards',
  category: 'hud',
  priority: 'P0',
  anchor: [0, 0],
  baseSize: [1080, 1920],
  views: ['front'],
  states: ['ep01_the_cut', 'flashback_9yrs', 'ep_end_card', 'ep09_eclipse', 'finale_root_access'],
  poses: ['idle'],
  expressions: ['neutral'],
  defaultView: 'front',
  defaultState: 'ep01_the_cut',
  defaultPose: 'idle',
  defaultExpression: 'neutral',
  episodes: ['EP01', 'EP02', 'EP03', 'EP04', 'EP05', 'EP06', 'EP07', 'EP08', 'EP09', 'EP10'],
};

const DEV_RE = /[\u0900-\u097F]/;
const CARD_X1 = 46;
const CARD_X2 = 934;
const CARD_W = CARD_X2 - CARD_X1; // 888 px = 82.2% of 1080
const CARD_CX = (CARD_X1 + CARD_X2) * 0.5; // 490
const CARD_CY = 840; // slightly above vertical middle (960)
const TEXT_MAX_W = 840;

function text(ctx, str, x, y, size, color, opts = {}) {
  drawSafeText(ctx, str, x, y, {
    s: 1,
    size,
    color,
    devanagari: opts.devanagari ?? DEV_RE.test(str),
    bold: opts.bold !== false,
    strokeColor: opts.strokeColor ?? PALETTE.INK_BLACK,
    strokeWidth: opts.strokeWidth ?? 5,
    align: opts.align || 'center',
    maxWidth: opts.maxWidth || null,
  });
}

/** Draw main title with 2.5D parallax extrude depth layers and a t-driven light sweep glint. */
function drawTitle3D(ctx, str, x, y, size, color, extrudeColor, t, seed, opts = {}) {
  const maxWidth = opts.maxWidth ?? TEXT_MAX_W;
  const strokeWidth = opts.strokeWidth ?? 9;
  const px = Math.sin(t * 1.1 + (seed % 17)) * 2.5;
  const py = Math.cos(t * 0.85 + (seed % 13)) * 1.5;

  // 2.5D extrude depth layers
  const layers = 4;
  for (let i = layers; i >= 1; i--) {
    const ox = i * 2.3 - px * (i * 0.25);
    const oy = i * 2.7 - py * (i * 0.25);
    const depthCol = shadeHex(extrudeColor, 0.22 + (layers - i) * 0.08);
    text(ctx, str, x + ox, y + oy, size, depthCol, {
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: Math.max(4, strokeWidth - 1),
      maxWidth,
    });
  }

  const faceX = x + px * 0.4;
  const faceY = y + py * 0.4;
  text(ctx, str, faceX, faceY, size, color, {
    strokeColor: PALETTE.INK_BLACK,
    strokeWidth,
    maxWidth,
  });

  // Thin diagonal light sweep / glint across the title glyphs driven by t
  const sweepU = clamp01(((t * 0.72 + (seed % 7) * 0.11) % 1.45) / 1.05);
  if (sweepU > 0.02 && sweepU < 0.98) {
    const halfSpan = maxWidth * 0.52;
    const g = ctx.createLinearGradient(
      faceX - halfSpan,
      faceY - size * 0.9,
      faceX + halfSpan,
      faceY + size * 0.25,
    );
    const a = clamp01(sweepU - 0.09);
    const b = clamp01(sweepU + 0.09);
    g.addColorStop(0, hexToRgba(PALETTE.PURE_WHITE, 0));
    if (a > 0) g.addColorStop(a, hexToRgba(PALETTE.PURE_WHITE, 0));
    g.addColorStop(sweepU, hexToRgba(PALETTE.PURE_WHITE, 0.62));
    if (b < 1) g.addColorStop(b, hexToRgba(PALETTE.PURE_WHITE, 0));
    g.addColorStop(1, hexToRgba(PALETTE.PURE_WHITE, 0));

    ctx.save();
    const fontFam = DEV_RE.test(str)
      ? '"Noto Sans Devanagari", "Noto Sans", "DejaVu Sans", sans-serif'
      : '"Noto Sans", "Noto Sans Devanagari", "DejaVu Sans", sans-serif';
    ctx.font = `bold ${Math.round(size)}px ${fontFam}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = g;
    ctx.fillText(str, faceX, faceY, maxWidth);
    ctx.restore();
  }
}

/** Draw cinema vignette plate, letterbox framing bars, light streaks, and corner ticks. */
function drawCardFrame(ctx, yTop, yBot, accentColor, secondaryColor, t, pulse) {
  const platePad = 70;
  const grad = ctx.createLinearGradient(0, yTop - platePad, 0, yBot + platePad);
  grad.addColorStop(0, hexToRgba(PALETTE.INK_BLACK, 0));
  grad.addColorStop(0.18, hexToRgba(PALETTE.INK_BLACK, 0.78));
  grad.addColorStop(0.5, hexToRgba(mixHex(PALETTE.INK_BLACK, accentColor, 0.08), 0.84));
  grad.addColorStop(0.82, hexToRgba(PALETTE.INK_BLACK, 0.78));
  grad.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
  ctx.fillStyle = grad;
  ctx.fillRect(CARD_X1, yTop - platePad, CARD_W, yBot - yTop + platePad * 2);

  // Top & bottom letterbox bars + light streaks
  const barH = 10;
  const drawStreakBar = (y, col, phase) => {
    ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.9);
    ctx.fillRect(CARD_X1, y - barH * 0.5, CARD_W, barH);

    const streakU = clamp01(0.2 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.1 + phase)));
    const sg = ctx.createLinearGradient(CARD_X1, y, CARD_X2, y);
    sg.addColorStop(0, hexToRgba(col, 0));
    sg.addColorStop(0.15, hexToRgba(col, 0.65 * pulse));
    sg.addColorStop(streakU, hexToRgba(PALETTE.PURE_WHITE, 0.9 * pulse));
    sg.addColorStop(0.85, hexToRgba(col, 0.65 * pulse));
    sg.addColorStop(1, hexToRgba(col, 0));
    ctx.fillStyle = sg;
    ctx.fillRect(CARD_X1, y - 1.5, CARD_W, 3);
  };
  drawStreakBar(yTop, accentColor, 0);
  drawStreakBar(yBot, secondaryColor, 1.4);

  // Subtle corner framing ticks
  const tick = 24;
  ctx.strokeStyle = hexToRgba(accentColor, 0.65 * pulse);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(CARD_X1, yTop + tick);
  ctx.lineTo(CARD_X1, yTop);
  ctx.lineTo(CARD_X1 + tick, yTop);
  ctx.moveTo(CARD_X2 - tick, yTop);
  ctx.lineTo(CARD_X2, yTop);
  ctx.lineTo(CARD_X2, yTop + tick);
  ctx.moveTo(CARD_X1, yBot - tick);
  ctx.lineTo(CARD_X1, yBot);
  ctx.lineTo(CARD_X1 + tick, yBot);
  ctx.moveTo(CARD_X2 - tick, yBot);
  ctx.lineTo(CARD_X2, yBot);
  ctx.lineTo(CARD_X2, yBot - tick);
  ctx.stroke();
}

function parseEpisodeNum(epInput) {
  if (typeof epInput === 'number' && Number.isFinite(epInput)) {
    return Math.max(1, Math.min(10, Math.round(epInput)));
  }
  if (typeof epInput === 'string') {
    const m = epInput.match(/(\d+)/);
    if (m) return Math.max(1, Math.min(10, Number(m[1])));
  }
  return 1;
}

function tag(ctx, label, x, y, color) {
  const width = label.length * 22 + 44;
  ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.85);
  ctx.beginPath();
  ctx.roundRect(x, y, width, 56, 8);
  ctx.fill();
  ctx.strokeStyle = hexToRgba(color, 0.7);
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, x + width / 2, y + 40, 40, color, { strokeWidth: 3, bold: true });
  return width;
}

/** Typewriter reveal, pure function of t and seed. */
export function typewriter(ctx, str, x, y, t, size, color, opts = {}) {
  const speed = opts.speed ?? 6;
  const count = Math.min(str.length, Math.floor(t * speed));
  text(ctx, str.slice(0, count), x, y, size, color, {
    align: opts.align || 'center',
    strokeWidth: opts.strokeWidth ?? 6,
    maxWidth: opts.maxWidth ?? TEXT_MAX_W,
  });
  if (count < str.length && Math.floor(t * 3) % 2 === 0) {
    const w = count * size * 0.56;
    ctx.fillStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.85);
    ctx.fillRect(
      x - (opts.align === 'center' ? (str.length * size * 0.56 - w) / 2 : 0) + w,
      y - size * 0.78,
      size * 0.45,
      size * 0.82,
    );
  }
}

export function draw(ctx, opts = {}) {
  const o = resolveOpts(opts, META);
  if (o.scale <= 0) return;
  const raw = opts || {};
  const state = raw.state === 'sudo_typewriter' || raw.state === 'threshold_warn' ? raw.state : o.state;
  const { t, seed } = o;
  const s = o.width / 1080;
  if (!(s > 0)) return;

  const pulse = 0.78 + 0.22 * Math.sin(t * 1.6);
  const introU = easeOutCubic(clamp01(t / 0.6));
  const introScale = lerp(1.08, 1.0, introU);

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(s, s);

  // Gentle scale-in 1.08 -> 1.0 over first ~0.6 s centered on card block
  ctx.translate(CARD_CX, CARD_CY);
  ctx.scale(introScale, introScale);
  ctx.translate(-CARD_CX, -CARD_CY);

  if (state === 'sudo_typewriter') {
    drawCardFrame(ctx, 700, 960, PALETTE.ROOT_CYAN, PALETTE.ROOT_CYAN_PALE, t, pulse);
    const command = typeof raw.data?.typewriter === 'string' ? raw.data.typewriter : 'sudo kill -9';
    typewriter(ctx, command, CARD_CX, 860, t, 96, PALETTE.ROOT_CYAN, { speed: 8, maxWidth: TEXT_MAX_W });
  } else if (state === 'threshold_warn') {
    drawCardFrame(ctx, 640, 1020, PALETTE.ALERT_RED, PALETTE.HEAT_ORANGE, t, pulse);
    drawTitle3D(ctx, '41°C = wapsi nahi', CARD_CX, 860, 96, PALETTE.ALERT_RED, PALETTE.HEAT_EMBER, t, seed);
  } else if (state === 'flashback_9yrs') {
    drawCardFrame(ctx, 620, 1030, PALETTE.ROOT_CYAN, PALETTE.SYSTEM_SILVER, t, pulse);
    drawGlow(ctx, CARD_CX, 810, 340, PALETTE.ROOT_CYAN, 0.14 * pulse);
    drawTitle3D(ctx, 'Spire Lab', CARD_CX, 775, 98, PALETTE.SYSTEM_WHITE, PALETTE.ROOT_CYAN, t, seed);
    drawTitle3D(ctx, '9 saal pehle', CARD_CX, 885, 98, PALETTE.SYSTEM_WHITE, PALETTE.ROOT_CYAN, t, seed + 3);
    text(ctx, 'EP09 · FLASHBACK', CARD_CX, 965, 44, PALETTE.ROOT_CYAN_PALE, {
      strokeWidth: 5,
      maxWidth: TEXT_MAX_W,
    });
  } else if (state === 'ep_end_card') {
    const epNum = parseEpisodeNum(raw.ep ?? raw.data?.ep ?? raw.data?.episode);
    const nextNum = epNum + 1;
    const isBeforeFinale = epNum === 9;
    drawCardFrame(ctx, 640, 1020, PALETTE.HEAT_AMBER, PALETTE.HEAT_ORANGE, t, pulse);
    drawGlow(ctx, CARD_CX, 830, 340, PALETTE.HEAT_AMBER, 0.12 * pulse);

    if (epNum < 10) {
      const nextKey = `EP${String(nextNum).padStart(2, '0')}`;
      const nextInfo = EPISODE_TITLES[nextKey] || EPISODE_TITLES.EP02;
      const nextTitle = nextInfo.endCard || `${nextInfo.ep}: ${nextInfo.hinglish}`;
      text(ctx, 'Agla episode:', CARD_CX, 745, 44, PALETTE.HEAT_AMBER, {
        strokeWidth: 5,
        maxWidth: TEXT_MAX_W,
      });
      drawTitle3D(ctx, nextTitle, CARD_CX, 868, 104, PALETTE.SYSTEM_WHITE, PALETTE.HEAT_AMBER, t, seed);
      if (isBeforeFinale) {
        text(ctx, 'Arc 1 · jaari hai…', CARD_CX, 952, 44, PALETTE.SYSTEM_SILVER, {
          strokeWidth: 5,
          maxWidth: TEXT_MAX_W,
        });
      }
    } else {
      text(ctx, 'Arc 1', CARD_CX, 745, 44, PALETTE.HEAT_AMBER, {
        strokeWidth: 5,
        maxWidth: TEXT_MAX_W,
      });
      drawTitle3D(ctx, 'ROOT ACCESS', CARD_CX, 868, 104, PALETTE.SYSTEM_WHITE, PALETTE.HEAT_AMBER, t, seed);
    }
  } else if (state === 'ep09_eclipse') {
    const ec = EPISODE_TITLES.EP09;
    drawCardFrame(ctx, 395, 995, PALETTE.PURE_WHITE, PALETTE.SYSTEM_SILVER, t, pulse);
    const discY = 550;
    const discR = 115;
    drawGlow(ctx, CARD_CX, discY, 220, PALETTE.PURE_WHITE, 0.22 * pulse);
    // Sacred ECLIPSE disc + corona ring placed cleanly above the title text
    ctx.fillStyle = PALETTE.ECLIPSE_BLACK;
    ctx.beginPath();
    ctx.arc(CARD_CX, discY, discR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(PALETTE.PURE_WHITE, 0.94 * pulse);
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(PALETTE.PURE_WHITE, 0.35 * pulse);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(CARD_CX, discY, discR + 8, 0, Math.PI * 2);
    ctx.stroke();

    drawTitle3D(
      ctx,
      ec.hinglish.toUpperCase(),
      CARD_CX,
      845,
      116,
      PALETTE.PURE_WHITE,
      PALETTE.SYSTEM_SILVER,
      t,
      seed,
    );
    text(ctx, ec.endCard || 'EP09: ECLIPSE', CARD_CX, 922, 44, PALETTE.SYSTEM_SILVER, {
      strokeWidth: 5,
      maxWidth: TEXT_MAX_W,
    });
  } else if (state === 'finale_root_access') {
    drawCardFrame(ctx, 645, 1015, PALETTE.ROOT_CYAN, PALETTE.HEAT_ORANGE, t, pulse);
    drawGlow(ctx, CARD_CX, 815, 360, PALETTE.ROOT_CYAN, 0.16 * pulse);
    drawTitle3D(ctx, 'ROOT ACCESS', CARD_CX, 805, 104, PALETTE.SYSTEM_WHITE, PALETTE.ROOT_CYAN, t, seed);
    text(ctx, EPISODE_TITLES.EP10.endCard || 'EP10: Daraar', CARD_CX, 882, 46, PALETTE.ROOT_CYAN, {
      strokeWidth: 5,
      maxWidth: TEXT_MAX_W,
    });
    text(ctx, 'EPISODE 10 · END OF ARC ONE', CARD_CX, 945, 42, PALETTE.SYSTEM_SILVER, {
      strokeWidth: 5,
      maxWidth: TEXT_MAX_W,
    });
  } else {
    // ep01_the_cut
    drawCardFrame(ctx, 665, 985, PALETTE.HEAT_ORANGE, PALETTE.ROOT_CYAN, t, pulse);
    drawGlow(ctx, CARD_CX, 815, 350, PALETTE.HEAT_ORANGE, 0.14 * pulse);
    drawTitle3D(ctx, 'THE CUT', CARD_CX, 832, 120, PALETTE.SYSTEM_WHITE, PALETTE.HEAT_ORANGE, t, seed);
    text(
      ctx,
      `EPISODE 01 · ${EPISODE_TITLES.EP01.hinglish.toUpperCase()}`,
      CARD_CX,
      910,
      44,
      PALETTE.HEAT_ORANGE,
      { strokeWidth: 5, maxWidth: TEXT_MAX_W },
    );
  }

  // Optional overlays only appear when explicitly provided via opts.data.
  if (typeof raw.data?.typewriter === 'string' && state !== 'sudo_typewriter') {
    typewriter(ctx, raw.data.typewriter, CARD_CX, 1110, t, 46, PALETTE.ROOT_CYAN, { speed: 5, maxWidth: TEXT_MAX_W });
  }
  if (Array.isArray(raw.data?.tags) && raw.data.tags.length > 0) {
    let tx = 80;
    for (const [label, color] of raw.data.tags) {
      tx += tag(ctx, label, tx, 1160, color || PALETTE.ROOT_CYAN) + 16;
    }
  }
  if (typeof raw.data?.caption === 'string' || raw.data?.showThreshold) {
    const cap = typeof raw.data?.caption === 'string' ? raw.data.caption : '41°C = wapsi nahi';
    text(ctx, cap, CARD_CX, 1380, 50, PALETTE.SYSTEM_WHITE, {
      strokeWidth: 6,
      maxWidth: TEXT_MAX_W,
    });
  }

  ctx.restore();
}

export default { META, EPISODE_TITLES, draw, typewriter };
