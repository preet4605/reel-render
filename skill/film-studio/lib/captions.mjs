import { mulberry32, clamp01 } from '../engine/lib/widgets.mjs';

let cachedCaptionMapKey = null;
let cachedCaptionWordMap = null;

/** Map each caption object to its corresponding word timing entries in timeline.words. */
export function buildCaptionWordMap(timeline) {
  if (cachedCaptionMapKey === timeline && cachedCaptionWordMap) return cachedCaptionWordMap;
  const wordsByLine = new Map();
  for (const w of timeline.words || []) {
    if (!wordsByLine.has(w.line_id)) wordsByLine.set(w.line_id, []);
    wordsByLine.get(w.line_id).push(w);
  }
  const lineOffsets = new Map();
  const map = new Map();
  for (const cap of timeline.captions || []) {
    const offset = lineOffsets.get(cap.line_id) || 0;
    const lineWords = wordsByLine.get(cap.line_id) || [];
    const capTokens = cap.text.split(/\s+/).filter(Boolean);
    const mapped = [];
    for (let i = 0; i < capTokens.length; i++) {
      mapped.push(lineWords[offset + i] || null);
    }
    map.set(cap, mapped);
    lineOffsets.set(cap.line_id, offset + capTokens.length);
  }
  cachedCaptionMapKey = timeline;
  cachedCaptionWordMap = map;
  return map;
}

/**
 * Draw multi-row hook title before the first caption appears.
 * rows: array of [text, fontSizePx, color], e.g. [['रात 3 बजे', 64, '#ffffff'], ...]
 */
export function drawHookTitle(ctx, s, caps, t, opts = {}) {
  const {
    rows = null,
    font = '"Noto Sans Devanagari", "Noto Sans", sans-serif',
    centerX = 480,
    startY = 330
  } = opts;
  if (!rows || rows.length === 0) return;

  const first = caps && caps.length ? caps[0].start_s : 2.0;
  if (t >= first) return;
  const a = Math.min(clamp01((t - 0.08) / 0.22), clamp01((first - t) / 0.15));
  if (a <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  let y = startY;
  for (const [txt, px, col] of rows) {
    ctx.font = `bold ${Math.round(px * s)}px ${font}`;
    ctx.lineWidth = 8 * s;
    ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    ctx.strokeText(txt, centerX * s, y * s);
    ctx.fillStyle = col;
    ctx.fillText(txt, centerX * s, y * s);
    y += px * 1.35;
  }
  ctx.restore();
}

/**
 * Draw word-highlighted captions from timeline.captions and timeline.words.
 */
export function drawCaptions(ctx, s, timeline, t, opts = {}) {
  const {
    font = '"Noto Sans Devanagari", "Noto Sans", sans-serif',
    size = 58,
    centerX = 480,
    zoneY = [1300, 1520],
    maxW = 780,
    color = '#fff',
    highlight = '#ffb347',
    whisperLine = null,
    whisperColor = '#ff3b3b',
    hideAfter = null,
    hookTitleRows = null
  } = opts;

  const caps = timeline?.captions || [];
  let activeCap = null;
  for (let i = 0; i < caps.length; i++) {
    if (t >= caps[i].start_s && t <= caps[i].end_s) {
      activeCap = caps[i];
      break;
    }
  }
  if (hideAfter != null && t >= hideAfter) activeCap = null;
  if (!activeCap) {
    if (hookTitleRows) {
      drawHookTitle(ctx, s, caps, t, { rows: hookTitleRows, font, centerX });
    }
    return;
  }

  const fadeIn = clamp01((t - activeCap.start_s) / 0.12);
  const fadeOut = clamp01((activeCap.end_s - t) / 0.12);
  const alpha = Math.min(fadeIn, fadeOut);
  if (alpha <= 0.01) return;

  const isWhisper = whisperLine != null && activeCap.line_id === whisperLine;
  const wordMap = buildCaptionWordMap(timeline);
  const mappedWords = wordMap.get(activeCap) || [];

  const lines = activeCap.text.split('\n');
  let fontPx = size * s;
  ctx.save();
  ctx.font = `bold ${Math.round(fontPx)}px ${font}`;

  const scaledMaxW = maxW * s;
  let widest = 0;
  for (const ln of lines) {
    widest = Math.max(widest, ctx.measureText(ln).width);
  }
  if (widest > scaledMaxW && widest > 0) {
    fontPx = fontPx * (scaledMaxW / widest);
    ctx.font = `bold ${Math.round(fontPx)}px ${font}`;
  }

  let jitterX = 0;
  let jitterY = 0;
  if (isWhisper) {
    const rng = mulberry32(Math.floor(t * 30) * 4099 + 13);
    jitterX = (rng() - 0.5) * 6 * s;
    jitterY = (rng() - 0.5) * 5 * s;
  }

  ctx.globalAlpha = alpha;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.lineWidth = 6 * s;
  ctx.strokeStyle = '#000000';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 10 * s;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 3 * s;

  const cx = centerX * s + jitterX;
  const lineGap = fontPx * 1.32;
  const singleY = (zoneY[0] + zoneY[1]) * 0.5 + 10;
  const twoLineY = zoneY[0] + 65;
  const baseY = (lines.length === 1 ? singleY : twoLineY) * s + jitterY;
  const spaceW = ctx.measureText(' ').width;

  let wordIdx = 0;
  for (let li = 0; li < lines.length; li++) {
    const tokens = lines[li].split(/\s+/).filter(Boolean);
    const widths = tokens.map((tk) => ctx.measureText(tk).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + Math.max(0, tokens.length - 1) * spaceW;
    let curX = cx - totalW * 0.5;
    const curY = baseY + li * lineGap;

    for (let ti = 0; ti < tokens.length; ti++) {
      const token = tokens[ti];
      const wEntry = mappedWords[wordIdx] || null;
      wordIdx++;

      const isSpoken = wEntry && t >= wEntry.start_s && t < wEntry.end_s;
      ctx.strokeText(token, curX, curY);
      ctx.fillStyle = isWhisper ? whisperColor : isSpoken ? highlight : color;
      ctx.fillText(token, curX, curY);

      curX += widths[ti] + spaceW;
    }
  }

  ctx.restore();
}

/** Draw a CEA-608 style black-box closed caption centered at (centerX, y). */
export function drawCC608(ctx, text, opts = {}) {
  if (!text) return;
  const {
    centerX = 540,
    y = 1220,
    s = 1,
    font = '"Noto Sans Devanagari", sans-serif'
  } = opts;

  const fontSize = Math.round(40 * s);
  ctx.save();
  ctx.font = `bold ${fontSize}px ${font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const metrics = ctx.measureText(text);
  const boxPadX = Math.round(18 * s);
  const boxPadY = Math.round(10 * s);
  const boxW = metrics.width + boxPadX * 2;
  const boxH = fontSize * 1.28 + boxPadY;

  ctx.fillStyle = '#000000';
  ctx.fillRect(centerX - boxW * 0.5, y - boxH * 0.5, boxW, boxH);

  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, centerX, y + Math.round(2 * s));
  ctx.restore();
}
