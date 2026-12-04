/**
 * captions.mjs — Bottom-20% Hinglish captions (Latin text, Noto Sans Bold, safe zones, fade in/out),
 * centered/top-safe title cards via assets/hud/title_cards.mjs, and missing-shot slates.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawSafeText,
  ensureFontsLoaded,
  hexToRgba,
  withCleanCtx,
} from '../../assets/core.mjs';
import { draw as drawTitleCardAsset } from '../../assets/hud/title_cards.mjs';

// 1080x1920 safe zones (LOOK.md §6.2 & title_cards.mjs)
export const SAFE_ZONE = Object.freeze({
  left: 90,
  right: 990,
  maxWidth: 860,
  centerX: 540,
  captionY: 1685, // Bottom 20% safe zone (1536..1920), clear of bottom mobile UI
  titleTopY: 255, // Center-top safe zone (>= 220)
});

/**
 * Draw a single Hinglish caption in the bottom-20% safe zone with fade in/out.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text - Latin Hinglish caption text
 * @param {number} alpha - Opacity in [0, 1]
 * @param {object} [opts] - { width, height, y, size }
 */
export function drawCaption(ctx, text, alpha = 1, opts = {}) {
  if (!text || alpha <= 0.01) return;
  ensureFontsLoaded();

  const width = opts.width ?? 1080;
  const s = width / 1080;
  const cx = (opts.x ?? SAFE_ZONE.centerX) * s;
  const cy = (opts.y ?? SAFE_ZONE.captionY) * s;
  const size = opts.size ?? 52;
  const lines = String(text).split('\n');
  const lineH = size * 1.25 * s;

  withCleanCtx(ctx, () => {
    ctx.globalAlpha = clamp01(alpha);
    for (let i = 0; i < lines.length; i++) {
      const ly = cy + (i - (lines.length - 1) * 0.5) * lineH;
      drawSafeText(ctx, lines[i], cx, ly, {
        s,
        size,
        bold: true,
        devanagari: false,
        color: PALETTE.SYSTEM_WHITE,
        strokeColor: PALETTE.INK_BLACK,
        strokeWidth: 9,
        align: 'center',
        baseline: 'middle',
        maxWidth: SAFE_ZONE.maxWidth * s,
      });
    }
  });
}

/**
 * Render active caption(s) from `meta.captions = [{ t0, t1, text }]` at `localT`.
 */
export function drawShotCaptions(ctx, captions = [], localT = 0, env = {}, opts = {}) {
  if (!Array.isArray(captions) || captions.length === 0) return;
  const fade = opts.fade ?? 0.16;

  for (let i = 0; i < captions.length; i++) {
    const cap = captions[i];
    if (!cap?.text) continue;
    const t0 = cap.t0 ?? 0;
    const t1 = cap.t1 ?? 999;
    if (localT < t0 || localT > t1) continue;

    const fadeIn = fade > 0 ? clamp01((localT - t0) / fade) : 1;
    const fadeOut = fade > 0 ? clamp01((t1 - localT) / fade) : 1;
    const alpha = Math.min(fadeIn, fadeOut);
    drawCaption(ctx, cap.text, alpha, {
      width: env.width ?? 1080,
      height: env.height ?? 1920,
      ...opts,
    });
  }
}

/**
 * Draw top-center safe-zone or centered title card using assets/hud/title_cards.mjs.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} cfg - { title, subtitle, state, start, end, fadeIn, fadeOut, mode: 'top_safe'|'hud_card'|'centered' }
 * @param {number} localT
 * @param {object} env - { width, height, seed }
 */
export function drawTitleOverlay(ctx, cfg, localT, env = {}) {
  if (!cfg) return;
  const start = cfg.start ?? 0;
  const end = cfg.end ?? 999;
  if (localT < start || localT > end) return;

  const fadeIn = clamp01((localT - start) / (cfg.fadeIn ?? 0.3));
  const fadeOut = clamp01((end - localT) / (cfg.fadeOut ?? 0.3));
  const alpha = Math.min(fadeIn, fadeOut);
  if (alpha <= 0.01) return;

  ensureFontsLoaded();
  const width = env.width ?? 1080;
  const height = env.height ?? 1920;
  const s = width / 1080;
  const seed = env.seed ?? 101;
  const mode = cfg.mode || 'top_safe';

  withCleanCtx(ctx, () => {
    ctx.globalAlpha = alpha;
    if (mode === 'hud_card') {
      const sc = (cfg.scale ?? 0.48) * s;
      const targetY = (cfg.y ?? SAFE_ZONE.titleTopY) * s;
      ctx.translate(width * 0.5 - 490 * sc, targetY - 840 * sc);
      ctx.scale(sc, sc);
      drawTitleCardAsset(ctx, {
        width: 1080,
        height: 1920,
        state: cfg.state || 'ep01_the_cut',
        t: localT - start,
        seed,
      });
    } else if (mode === 'centered') {
      ctx.scale(s, s);
      drawTitleCardAsset(ctx, {
        width: 1080,
        height: 1920,
        state: cfg.state || 'ep01_the_cut',
        t: localT - start,
        seed,
        data: cfg.data,
      });
    } else {
      // Clean top-center safe-zone title card (used in S03: "The Cut")
      const cx = width * 0.5;
      const cy = (cfg.y ?? SAFE_ZONE.titleTopY) * s;
      drawGlow(ctx, cx, cy, 240 * s, PALETTE.HEAT_ORANGE, 0.22 * alpha);
      drawSafeText(ctx, cfg.title || 'The Cut', cx, cy, {
        s,
        size: cfg.size ?? 72,
        bold: true,
        color: PALETTE.SYSTEM_WHITE,
        strokeColor: PALETTE.INK_BLACK,
        strokeWidth: 10,
        align: 'center',
        baseline: 'middle',
        maxWidth: SAFE_ZONE.maxWidth * s,
      });
      if (cfg.subtitle) {
        drawSafeText(ctx, cfg.subtitle, cx, cy + 56 * s, {
          s,
          size: 28,
          bold: true,
          color: PALETTE.HEAT_AMBER,
          strokeColor: PALETTE.INK_BLACK,
          strokeWidth: 6,
          align: 'center',
          baseline: 'middle',
          maxWidth: SAFE_ZONE.maxWidth * s,
        });
      }
    }
  });
}

/**
 * Render a clean black slate for missing/unimplemented shots so the full episode always assembles.
 */
export function drawMissingShotSlate(ctx, shotMeta, localT, env = {}) {
  ensureFontsLoaded();
  const width = env.width ?? 1080;
  const height = env.height ?? 1920;
  const s = width / 1080;

  withCleanCtx(ctx, () => {
    ctx.fillStyle = PALETTE.ECLIPSE_BLACK;
    ctx.fillRect(0, 0, width, height);

    // Subtle technical border inside safe zone
    ctx.strokeStyle = hexToRgba(PALETTE.SHOP_STEEL_LIGHT, 0.45);
    ctx.lineWidth = 2 * s;
    ctx.strokeRect(72 * s, 180 * s, (1080 - 144) * s, (1920 - 360) * s);

    drawSafeText(ctx, `${shotMeta.id} — PLACEHOLDER SLATE`, width * 0.5, 760 * s, {
      s,
      size: 48,
      bold: true,
      color: PALETTE.HEAT_ORANGE,
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: 6,
      align: 'center',
      maxWidth: 880 * s,
    });

    const tc = `${shotMeta.start.toFixed(1)}s – ${(shotMeta.start + shotMeta.dur).toFixed(1)}s (${shotMeta.dur.toFixed(1)}s) · ${shotMeta.camera || ''}`;
    drawSafeText(ctx, tc, width * 0.5, 840 * s, {
      s,
      size: 30,
      bold: true,
      color: PALETTE.SYSTEM_SILVER,
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: 4,
      align: 'center',
      maxWidth: 880 * s,
    });

    const desc = shotMeta.description || 'Shot module not yet implemented';
    const words = desc.split(/\s+/);
    const lines = [];
    let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length > 36) {
        lines.push(cur.trim());
        cur = w;
      } else {
        cur = (cur + ' ' + w).trim();
      }
    }
    if (cur) lines.push(cur.trim());

    for (let i = 0; i < lines.length; i++) {
      drawSafeText(ctx, lines[i], width * 0.5, (930 + i * 44) * s, {
        s,
        size: 32,
        bold: false,
        color: PALETTE.SYSTEM_WHITE,
        strokeColor: PALETTE.INK_BLACK,
        strokeWidth: 4,
        align: 'center',
        maxWidth: 880 * s,
      });
    }

    drawSafeText(ctx, `t = ${(shotMeta.start + localT).toFixed(2)}s`, width * 0.5, 1180 * s, {
      s,
      size: 26,
      bold: false,
      color: PALETTE.ROOT_CYAN,
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: 4,
      align: 'center',
    });
  });
}
