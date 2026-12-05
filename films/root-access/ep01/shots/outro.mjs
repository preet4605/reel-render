/**
 * outro.mjs — EP01 240-frame (8.0 s) picture outro drawing.
 *
 * Global frames 3162..3401 (o = globalFrame - 3162), immediately after
 * S34 (3057..3161) smash-to-black. Kept separate from shot table: S34 and
 * its smash are unchanged; this replaces the old 39-frame end card.
 *
 * Beats (o, logical 1080x1920):
 *   0–11    black hold, faint rain starts
 *   12–70   ROOT ACCESS logo glitches in (cyan/red channel split, overshoot
 *           settle), small EPISODE 01 above; dark rain city + embers behind,
 *           slow ~8% push-in over the whole outro
 *   70–170  Warden-red NEXT / DELETE panel slides in, 88%->89% progress tease,
 *           one red visor sweep across the panel
 *   150–210 "Follow karo — EP02 jald" line under the panel
 *   200–239 smooth ease-out fade to full black by o236 (last 3 frames black)
 *
 * All text sits inside LABEL_SAFE_AREA (clear of top 8% / bottom 22%).
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp,
  clamp01,
  drawGlow,
  drawSafeText,
  ensureFontsLoaded,
  hashSeed,
  hexToRgba,
  lerp,
  mulberry32,
  withCleanCtx,
} from '../../assets/core.mjs';
import { ease, withCameraTransform } from '../lib/camera.mjs';
import { LABEL_SAFE_AREA, drawHudTag } from '../lib/labels.mjs';

export const OUTRO_FRAMES = 240;

const W = 1080;
const H = 1920;
// Layout (logical px, all inside LABEL_SAFE_AREA y160..1490)
const LOGO_Y = 690;
const EPISODE_Y = 585;
const PANEL_X = 180;
const PANEL_Y = 830;
const PANEL_W = 720;
const PANEL_H = 260;
const FOLLOW_Y = 1150;
const FONT_STACK = '"Noto Sans", "Noto Sans Devanagari", "DejaVu Sans", sans-serif';

function fadeToBlack(o) {
  if (o < 200) return 0;
  return ease(clamp01((o - 200) / 36), 'easeOutCubic'); // 1 at o236
}

function drawBackground(ctx, o) {
  const bgA = clamp01(o / 28); // black hold -> deep-blue haze by o28
  if (bgA <= 0.01 && o < 12) return;

  withCleanCtx(ctx, () => {
    ctx.globalAlpha = bgA;
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, PALETTE.RAIN_BG);
    grad.addColorStop(0.45, PALETTE.SPIRE_NAVY);
    grad.addColorStop(0.78, PALETTE.INK_BLACK);
    grad.addColorStop(1, PALETTE.ECLIPSE_BLACK);
    ctx.fillStyle = grad;
    ctx.fillRect(-160, -160, W + 320, H + 320);

    // Distant rain-soaked skyline, low in frame behind the panel text zone.
    // Buildings run off the bottom of frame (no shelf line) and merge into
    // the black lower gradient; varied widths/tops + rooftop blocks.
    const rng = mulberry32(hashSeed(190, 'outro_skyline'));
    let bx = -60;
    while (bx < W + 60) {
      const bw = 55 + rng() * 95;
      const top = 1185 + rng() * 190;
      ctx.fillStyle = hexToRgba(PALETTE.ECLIPSE_BLACK, 0.92);
      ctx.fillRect(bx, top, bw, H + 80 - top);
      if (rng() < 0.45) {
        const rw = bw * (0.35 + rng() * 0.3);
        ctx.fillRect(bx + (bw - rw) * rng(), top - 16 - rng() * 26, rw, 42);
      }
      // Sparse lit windows (upper part of each silhouette)
      for (let i = 0; i < 6; i++) {
        if (rng() < 0.5) continue;
        const wx = bx + 7 + rng() * Math.max(10, bw - 18);
        const wy = top + 16 + rng() * 300;
        ctx.fillStyle = hexToRgba(rng() < 0.22 ? PALETTE.WARDEN_RED : PALETTE.ROOT_CYAN_PALE, 0.3 + rng() * 0.3);
        ctx.fillRect(wx, wy, 5, 8);
      }
      bx += bw + 2 + rng() * 14;
    }

    // Deep-blue haze glow behind the logo zone.
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, W * 0.5, 720, 560, PALETTE.ROOT_CYAN_DIM, 0.36);
    drawGlow(ctx, W * 0.5, 720, 270, PALETTE.ROOT_CYAN, 0.16);
  });
}

function drawRain(ctx, o, t, fg = false) {
  const baseAlpha = (fg ? 0.10 : 0.34) * clamp01((o + 4) / 20);
  if (baseAlpha <= 0.01) return;
  const rng = mulberry32(hashSeed(190, fg ? 'outro_rain_fg' : 'outro_rain'));
  const count = fg ? 26 : 95;
  withCleanCtx(ctx, () => {
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const bx = rng() * (W + 120) - 60;
      const by = rng() * 2100;
      const speed = 620 + rng() * 560;
      const len = 26 + rng() * 46;
      const aVar = 0.35 + rng() * 0.65;
      let y = (by + t * speed) % 2100;
      if (y < 0) y += 2100;
      y -= 100;
      ctx.strokeStyle = hexToRgba(PALETTE.RAIN_STREAK, baseAlpha * aVar);
      ctx.lineWidth = 1.4 + rng() * 1.2;
      ctx.beginPath();
      ctx.moveTo(bx, y);
      ctx.lineTo(bx - len * 0.16, y + len);
      ctx.stroke();
    }
  });
}

function drawEmbers(ctx, o, t) {
  const a = clamp01((o - 10) / 22);
  if (a <= 0.01) return;
  const rng = mulberry32(hashSeed(190, 'outro_embers'));
  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 38; i++) {
      const bx = 60 + rng() * 960;
      const by = rng() * 1500;
      const speed = 36 + rng() * 85;
      const r = 2 + rng() * 3.4;
      let y = (by - t * speed) % 1560;
      if (y < 0) y += 1560;
      y += 170;
      const x = bx + Math.sin(t * 1.7 + i * 1.37) * 26;
      ctx.fillStyle = hexToRgba(i % 3 === 0 ? PALETTE.ROOT_CYAN_PALE : PALETTE.ROOT_CYAN, 0.75 * a);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function logoScale(o) {
  if (o < 12) return 1;
  if (o <= 24) return lerp(1.13, 0.96, ease(clamp01((o - 12) / 12), 'easeOutCubic'));
  if (o <= 32) return lerp(0.96, 1.015, ease(clamp01((o - 24) / 8), 'easeInOutQuad'));
  if (o <= 40) return lerp(1.015, 1.0, ease(clamp01((o - 32) / 8), 'easeInOutQuad'));
  return 1;
}

function drawLogo(ctx, o) {
  if (o < 12) return;
  const alpha = clamp01((o - 12) / 16);
  if (alpha <= 0.01) return;

  // Channel-split jitter during the glitch-in (o12..32), then clean.
  let dx = 0;
  let dy = 0;
  if (o <= 32) {
    const u = clamp01((o - 12) / 20);
    const mag = lerp(16, 8, u);
    dx = (o % 2 === 0 ? -mag : mag);
    dy = ((o % 3) - 1) * 3;
  }

  withCleanCtx(ctx, () => {
    ctx.globalAlpha = alpha;
    // Small line above the logo.
    drawSafeText(ctx, 'EPISODE 01', W * 0.5 + dx * 0.4, EPISODE_Y, {
      s: 1,
      size: 44,
      bold: true,
      color: PALETTE.HEAT_AMBER,
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: 7,
      align: 'center',
      baseline: 'alphabetic',
    });

    ctx.save();
    ctx.translate(W * 0.5, LOGO_Y);
    ctx.scale(logoScale(o), logoScale(o));

    withCleanCtx(ctx, () => {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 0, -28, 390, PALETTE.ROOT_CYAN, 0.42);
      drawGlow(ctx, 0, -28, 200, PALETTE.PURE_WHITE, 0.16);
    });

    const opts = {
      s: 1,
      size: 102,
      bold: true,
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: 12,
      align: 'center',
      baseline: 'alphabetic',
    };
    if (dx !== 0) {
      drawSafeText(ctx, 'ROOT ACCESS', dx, dy, { ...opts, color: PALETTE.ALERT_RED });
      drawSafeText(ctx, 'ROOT ACCESS', -dx, -dy, { ...opts, color: PALETTE.ROOT_CYAN });
    }
    drawSafeText(ctx, 'ROOT ACCESS', 0, 0, { ...opts, color: PALETTE.PURE_WHITE });

    // (No letter sweep: a clipped band left a hard edge below the glyphs in
    // review frames; the cyan glow + channel-split glitch carry the logo.)
    ctx.restore();
  });
}

function drawPanel(ctx, o) {
  const slideU = clamp01((o - 70) / 18);
  if (slideU <= 0) return;
  const eased = ease(slideU, 'easeOutCubic');
  const x = PANEL_X + (1 - eased) * 230;
  const y = PANEL_Y;
  const prog = lerp(0.88, 0.89, clamp01((o - 70) / 100));

  withCleanCtx(ctx, () => {
    ctx.globalAlpha = eased;

    // Red glow spill behind panel.
    withCleanCtx(ctx, () => {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, x + PANEL_W * 0.5, y + PANEL_H * 0.48, 240, PALETTE.ALERT_RED, 0.30);
    });

    ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.88);
    ctx.beginPath();
    ctx.roundRect(x, y, PANEL_W, PANEL_H, 10);
    ctx.fill();
    ctx.fillStyle = hexToRgba(PALETTE.WARDEN_CRIMSON, 0.20);
    ctx.beginPath();
    ctx.roundRect(x, y, PANEL_W, PANEL_H, 10);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(PALETTE.ALERT_RED, 0.95);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, PANEL_W, PANEL_H, 10);
    ctx.stroke();

    // Left accent bar + corner brackets (Warden HUD feel).
    ctx.fillStyle = PALETTE.ALERT_RED;
    ctx.fillRect(x + 3, y + 14, 10, PANEL_H - 28);
    ctx.strokeStyle = hexToRgba(PALETTE.ALERT_RED, 0.9);
    ctx.lineWidth = 5;
    const br = 34;
    for (const [cx, cy, sx, sy] of [
      [x + 10, y + 10, 1, 1],
      [x + PANEL_W - 10, y + 10, -1, 1],
      [x + 10, y + PANEL_H - 10, 1, -1],
      [x + PANEL_W - 10, y + PANEL_H - 10, -1, -1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * br, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * br);
      ctx.stroke();
    }

    drawSafeText(ctx, 'NEXT · EP02', x + 42, y + 72, {
      s: 1, size: 46, bold: true, color: PALETTE.SYSTEM_WHITE,
      strokeColor: PALETTE.INK_BLACK, strokeWidth: 7, align: 'left', baseline: 'alphabetic',
    });

    drawSafeText(ctx, 'DELETE', x + 40, y + 182, {
      s: 1, size: 96, bold: true, color: PALETTE.ALERT_RED,
      strokeColor: PALETTE.INK_BLACK, strokeWidth: 10, align: 'left', baseline: 'alphabetic',
    });

    // Thin progress bar ticking 88% -> 89%, with percent readout at right.
    const barX = x + 42;
    const barW = PANEL_W - 84;
    const barY = y + 208;
    ctx.fillStyle = hexToRgba(PALETTE.SYSTEM_SILVER, 0.28);
    ctx.fillRect(barX, barY, barW, 10);
    ctx.fillStyle = PALETTE.ALERT_RED;
    ctx.fillRect(barX, barY, barW * prog, 10);
    ctx.fillStyle = hexToRgba(PALETTE.PURE_WHITE, 0.85);
    for (let i = 1; i < 10; i++) ctx.fillRect(barX + (barW * i) / 10, barY - 4, 2, 18);
    drawSafeText(ctx, `${Math.round(prog * 100)}%`, x + PANEL_W - 42, y + 252, {
      s: 1, size: 34, bold: true, color: PALETTE.SYSTEM_SILVER,
      strokeColor: PALETTE.INK_BLACK, strokeWidth: 6, align: 'right', baseline: 'alphabetic',
    });

    // One red visor-light sweep across the panel (o95..123 only).
    const sweepU = clamp01((o - 95) / 28);
    if (o >= 95 && o <= 123) {
      const sx = lerp(x - 90, x + PANEL_W + 90, ease(sweepU, 'easeInOutQuad'));
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, PANEL_W, PANEL_H, 10);
      ctx.clip();
      const g = ctx.createLinearGradient(sx - 55, 0, sx + 55, 0);
      g.addColorStop(0, hexToRgba(PALETTE.ALERT_RED, 0));
      g.addColorStop(0.5, hexToRgba(PALETTE.WARDEN_RED, 0.38));
      g.addColorStop(0.72, hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.22));
      g.addColorStop(1, hexToRgba(PALETTE.ALERT_RED, 0));
      ctx.fillStyle = g;
      ctx.fillRect(sx - 45, y, 90, PANEL_H);
      ctx.restore();
    }
  });
}

function drawFollow(ctx, o) {
  const a = clamp01((o - 150) / 12);
  if (a <= 0.01) return;
  const text = 'Follow karo — EP02 jald';
  ctx.save();
  ctx.font = `bold 40px ${FONT_STACK}`;
  const boxW = ctx.measureText(text).width + 54;
  ctx.restore();
  const x = clamp(W * 0.5 - boxW / 2, LABEL_SAFE_AREA.minX, LABEL_SAFE_AREA.maxX - boxW);
  drawHudTag(ctx, {
    text,
    x,
    y: FOLLOW_Y,
    alpha: a,
    size: 40,
    color: PALETTE.SYSTEM_WHITE,
    accentColor: PALETTE.ROOT_CYAN,
    clampSafe: true,
  });
}

/**
 * Draw outro frame `o` (0..239) on ctx sized width x height.
 * Scales logical 1080x1920 drawing to the canvas size.
 */
export function drawOutro(ctx, width, height, o = 0) {
  ensureFontsLoaded();
  const oo = clamp(Math.round(o || 0), 0, OUTRO_FRAMES - 1);
  const t = oo / 30;
  const s = (width || W) / W;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PALETTE.ECLIPSE_BLACK;
  ctx.fillRect(0, 0, width, height);
  ctx.scale(s, s);

  const zoom = 1 + 0.08 * ease(clamp01(oo / (OUTRO_FRAMES - 1)), 'easeInOutQuad');
  withCameraTransform(ctx, W, H, { zoom }, () => {
    drawBackground(ctx, oo);
    drawRain(ctx, oo, t, false);
    drawEmbers(ctx, oo, t);
    drawLogo(ctx, oo);
    drawPanel(ctx, oo);
    drawFollow(ctx, oo);
    drawRain(ctx, oo, t, true);
  });

  // Smooth ease-out to full black by o236; o237..239 pure black.
  const black = fadeToBlack(oo);
  if (black > 0.001) {
    ctx.fillStyle = hexToRgba(PALETTE.ECLIPSE_BLACK, black);
    // ctx is still scaled to canvas pixels: fill in logical space.
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

/** Shot-style alias: draw(ctx, width, height, outroFrame). */
export function draw(ctx, width, height, o = 0) {
  return drawOutro(ctx, width, height, o);
}

export default drawOutro;
