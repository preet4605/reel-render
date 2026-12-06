/**
 * S28 (f2940..3179, 240 f / 8.0 s) — END CARD · ROOT ACCESS -> NEXT · EP03: DUSTER
 * Cinematic branded outro modeled on ep01/shots/outro.mjs:
 *   f6..f58   ROOT ACCESS glitch slam (cyan/red channel split, overshoot settle)
 *   f60..f230 Warden-red / cyan NEXT · EP03 / DUSTER panel over a dark rain silhouette
 *             of Val's copper-sink duster back; ticking 01:59:59 / 01:59:58 motif
 *   f75..f225 visual-only CTA "Follow karo — EP03 jald" (NO spoken caption / VO)
 *   f225..f239 smooth fade to black over the final ~0.5 s
 * Continuous subtle push-in + rain + embers across all 240 f (only the tail fades).
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp,
  clamp01,
  drawGlow,
  drawSafeText,
  ensureFontsLoaded,
  hexToRgba,
  lerp,
  mulberry32,
  hashSeed,
  withCleanCtx,
} from '../../assets/core.mjs';
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import { LABEL_SAFE_AREA, drawHudTag } from '../lib/labels.mjs';

export const meta = {
  id: 'S28',
  frames: 240,
  satsuei: 'title',
  captions: [], // visual-only CTA — no spoken line (EP02_L07 removed)
};

const W = 1080;
const H = 1920;
const LOGO_Y = 690;
const EPISODE_Y = 585;
const PANEL_X = 180;
const PANEL_Y = 830;
const PANEL_W = 720;
const PANEL_H = 260;
const FOLLOW_Y = 1150;
const FONT_STACK = '"Noto Sans", "Noto Sans Devanagari", "DejaVu Sans", sans-serif';

function fadeToBlack(o) {
  if (o < 225) return 0;
  return ease(clamp01((o - 225) / 14), 'easeOutCubic'); // full black by o239
}

function drawBackground(ctx, o, t) {
  const bgA = clamp01(o / 28);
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

    // Rain-soaked skyline, buildings running off the bottom of frame.
    const rng = mulberry32(hashSeed(202, 'ep02_outro_skyline'));
    let bx = -60;
    while (bx < W + 60) {
      const bw = 55 + rng() * 95;
      const top = 1185 + rng() * 190;
      ctx.fillStyle = hexToRgba(PALETTE.ECLIPSE_BLACK, 0.92);
      ctx.fillRect(bx, top, bw, H + 80 - top);
      if (rng() < 0.45) ctx.fillRect(bx + (bw * rng()), top - 16 - rng() * 26, bw * (0.35 + rng() * 0.3), 42);
      for (let i = 0; i < 6; i++) {
        if (rng() < 0.5) continue;
        ctx.fillStyle = hexToRgba(rng() < 0.22 ? PALETTE.WARDEN_RED : PALETTE.ROOT_CYAN_PALE, 0.3 + rng() * 0.3);
        ctx.fillRect(bx + 7 + rng() * Math.max(10, bw - 18), top + 16 + rng() * 300, 5, 8);
      }
      bx += bw + 2 + rng() * 14;
    }

    // Dark cyan-lit silhouette of Val's duster back, lower-right behind the panel.
    withCleanCtx(ctx, () => {
      ctx.globalAlpha = bgA * 0.5;
      const sx = 870;
      const sy = 1520;
      ctx.fillStyle = PALETTE.ECLIPSE_BLACK;
      ctx.beginPath();
      ctx.moveTo(sx - 96, sy + 260);
      ctx.lineTo(sx - 82, sy - 120);
      ctx.quadraticCurveTo(sx - 70, sy - 250, sx, sy - 262);
      ctx.quadraticCurveTo(sx + 70, sy - 250, sx + 82, sy - 120);
      ctx.lineTo(sx + 96, sy + 260);
      ctx.closePath();
      ctx.fill();
      // Duster sink-matrix glint (copper, off).
      ctx.fillStyle = hexToRgba(PALETTE.COPPER_COLD, 0.5);
      for (let i = 0; i < 6; i++) ctx.fillRect(sx - 46 + (i % 3) * 34, sy - 130 + Math.floor(i / 3) * 44, 22, 22);
    });

    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, W * 0.5, 720, 560, PALETTE.ROOT_CYAN_DIM, 0.36);
    drawGlow(ctx, W * 0.5, 720, 270, PALETTE.ROOT_CYAN, 0.16);
  });
}

function drawRain(ctx, o, t, fg = false) {
  const baseAlpha = (fg ? 0.1 : 0.34) * clamp01((o + 4) / 20);
  if (baseAlpha <= 0.01) return;
  const rng = mulberry32(hashSeed(202, fg ? 'ep02_outro_rain_fg' : 'ep02_outro_rain'));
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
  const rng = mulberry32(hashSeed(202, 'ep02_outro_embers'));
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
  if (o < 6) return 1;
  if (o <= 18) return lerp(1.14, 0.96, ease(clamp01((o - 6) / 12), 'easeOutCubic'));
  if (o <= 26) return lerp(0.96, 1.015, ease(clamp01((o - 18) / 8), 'easeInOutQuad'));
  if (o <= 34) return lerp(1.015, 1.0, ease(clamp01((o - 26) / 8), 'easeInOutQuad'));
  return 1;
}

function drawLogo(ctx, o) {
  if (o < 6) return;
  const alpha = clamp01((o - 6) / 12);
  if (alpha <= 0.01) return;
  let dx = 0;
  let dy = 0;
  if (o <= 28) {
    const u = clamp01((o - 6) / 22);
    const mag = lerp(18, 7, u);
    dx = o % 2 === 0 ? -mag : mag;
    dy = ((o % 3) - 1) * 3;
  }
  withCleanCtx(ctx, () => {
    ctx.globalAlpha = alpha;
    drawSafeText(ctx, 'EPISODE 02', W * 0.5 + dx * 0.4, EPISODE_Y, {
      s: 1, size: 44, bold: true, color: PALETTE.HEAT_AMBER,
      strokeColor: PALETTE.INK_BLACK, strokeWidth: 7, align: 'center', baseline: 'alphabetic',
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
      s: 1, size: 102, bold: true, strokeColor: PALETTE.INK_BLACK, strokeWidth: 12,
      align: 'center', baseline: 'alphabetic',
    };
    if (dx !== 0) {
      drawSafeText(ctx, 'ROOT ACCESS', dx, dy, { ...opts, color: PALETTE.WARDEN_RED });
      drawSafeText(ctx, 'ROOT ACCESS', -dx, -dy, { ...opts, color: PALETTE.ROOT_CYAN });
    }
    drawSafeText(ctx, 'ROOT ACCESS', 0, 0, { ...opts, color: PALETTE.PURE_WHITE });
    ctx.restore();
  });
}

function drawPanel(ctx, o, t) {
  const slideU = clamp01((o - 58) / 18);
  if (slideU <= 0) return;
  const eased = ease(slideU, 'easeOutCubic');
  const x = PANEL_X + (1 - eased) * 230;
  const y = PANEL_Y;

  withCleanCtx(ctx, () => {
    ctx.globalAlpha = eased;
    withCleanCtx(ctx, () => {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, x + PANEL_W * 0.5, y + PANEL_H * 0.48, 240, PALETTE.ALERT_RED, 0.3);
      drawGlow(ctx, x + PANEL_W * 0.5, y + PANEL_H * 0.48, 160, PALETTE.ROOT_CYAN, 0.14);
    });

    ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.88);
    ctx.beginPath();
    ctx.roundRect(x, y, PANEL_W, PANEL_H, 10);
    ctx.fill();
    ctx.fillStyle = hexToRgba(PALETTE.WARDEN_CRIMSON, 0.2);
    ctx.beginPath();
    ctx.roundRect(x, y, PANEL_W, PANEL_H, 10);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(PALETTE.ALERT_RED, 0.95);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, PANEL_W, PANEL_H, 10);
    ctx.stroke();

    // Left accent bar + HUD corner brackets.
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

    drawSafeText(ctx, 'NEXT · EP03', x + 42, y + 72, {
      s: 1, size: 46, bold: true, color: PALETTE.SYSTEM_WHITE,
      strokeColor: PALETTE.INK_BLACK, strokeWidth: 7, align: 'left', baseline: 'alphabetic',
    });
    drawSafeText(ctx, 'DUSTER', x + 40, y + 176, {
      s: 1, size: 96, bold: true, color: PALETTE.ALERT_RED,
      strokeColor: PALETTE.INK_BLACK, strokeWidth: 10, align: 'left', baseline: 'alphabetic',
    });

    // Ticking 01:59:59 -> 01:59:58 motif (visual, no audio).
    const tick = o >= 168 ? '01:59:58' : '01:59:59';
    drawSafeText(ctx, tick, x + PANEL_W - 42, y + 244, {
      s: 1, size: 34, bold: true, color: PALETTE.ROOT_CYAN_PALE,
      strokeColor: PALETTE.INK_BLACK, strokeWidth: 6, align: 'right', baseline: 'alphabetic',
    });

    // One red visor-light sweep across the panel (o90..124).
    if (o >= 90 && o <= 124) {
      const sx = lerp(x - 90, x + PANEL_W + 90, ease(clamp01((o - 90) / 34), 'easeInOutQuad'));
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
  const a = clamp01((o - 75) / 12) * (1 - clamp01((o - 225) / 12));
  if (a <= 0.01) return;
  const text = 'Follow karo — EP03 jald';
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

export function draw(ctx, f, env) {
  ensureFontsLoaded();
  const o = clamp(Math.round(f), 0, meta.frames - 1);
  const t = o / 30;

  withLogical1080(ctx, env, () => {
    ctx.fillStyle = PALETTE.ECLIPSE_BLACK;
    ctx.fillRect(0, 0, W, H);

    const zoom = 1 + 0.06 * ease(clamp01(o / (meta.frames - 1)), 'easeInOutQuad');
    withCameraTransform(ctx, W, H, { zoom }, () => {
      drawBackground(ctx, o, t);
      drawRain(ctx, o, t, false);
      drawEmbers(ctx, o, t);
      drawLogo(ctx, o);
      drawPanel(ctx, o, t);
      drawFollow(ctx, o);
      drawRain(ctx, o, t, true);
    });

    const black = fadeToBlack(o);
    if (black > 0.001) {
      ctx.fillStyle = hexToRgba(PALETTE.ECLIPSE_BLACK, black);
      ctx.fillRect(0, 0, W, H);
    }
  });
}
