/**
 * S15 (0:46.2–0:48.2, 60 f) — MS Low-Angle · Grunts Lockstep
 * Four Inquisition grunts march off the ramp in mechanical 2x2 lockstep.
 * 85mm tele-compressed slow track forward 1.00->1.15.
 * Visor amber LEDs sweep left->right (1s). Boots slam into flooded asphalt
 * staggered by 2 frames (f14..f20, f30..f36, f46..f52) with splashes.
 * Shoulder armour carries "AUDIT" patch.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawSafeText,
  easeOutCubic,
  ensureFontsLoaded,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as hoverTransport from '../../assets/props/hover_transport.mjs';
import * as grunts from '../../assets/characters/grunts.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import {
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';

const W = 1080;
const H = 1920;

export const meta = {
  id: 'S15',
  frames: 60,
  satsuei: 'alley_rain',
  captions: [],
};

const ALLEY_LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [0.3, -0.9],
  keyIntensity: 0.72,
  rim: PALETTE.ROOT_CYAN,
  rimSide: 'left',
  rimIntensity: 0.58,
  ambient: 0.2,
});

const SQUAD_SLOTS = [
  { x0: 410, x1: 310, y0: 1120, y1: 1320, s0: 0.85, s1: 1.12, stomp1: 14, stomp2: 30, stomp3: 46, seedOff: 1 },
  { x0: 670, x1: 770, y0: 1120, y1: 1320, s0: 0.85, s1: 1.12, stomp1: 16, stomp2: 32, stomp3: 48, seedOff: 2 },
  { x0: 465, x1: 445, y0: 1190, y1: 1445, s0: 0.98, s1: 1.28, stomp1: 18, stomp2: 34, stomp3: 50, seedOff: 3 },
  { x0: 615, x1: 635, y0: 1190, y1: 1445, s0: 0.98, s1: 1.28, stomp1: 20, stomp2: 36, stomp3: 52, seedOff: 4 },
];

export function draw(ctx, f, env) {
  const { fps, t, seed, kit } = env;
  const { onTwos } = kit.camera_fx;
  const { splash, ripples } = kit.physics;
  const t01 = clamp01(f / (meta.frames - 1));

  // 85mm tele-compressed track forward 1.00->1.16 + low-angle rise + stomp jolts
  const zoom = lerp(1.0, 1.16, easeOutCubic(t01));
  const camY = lerp(24, -26, t01);
  const stompHit = kit.impact.impactShake(f, { at: 14, ampPx: 5, decayFrames: 6, freqHz: 16, seed }).y
    + kit.impact.impactShake(f, { at: 30, ampPx: 6, decayFrames: 6, freqHz: 16, seed: seed + 1 }).y
    + kit.impact.impactShake(f, { at: 46, ampPx: 6, decayFrames: 6, freqHz: 16, seed: seed + 2 }).y;
  const cam = { x: 0, y: camY + stompHit, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const marchU = clamp01(f2 / 54);
  const fanU = f2 >= 36 ? easeOutCubic((f2 - 36) / 22) : 0;

  const sub = env.layer('subject');
  const subCtx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    // Far layer (0.4x): alley + parked transport hull
    const envOpts = { width: W, height: H, view: 'perspective', state: 'neon_rain', pose: 'cam_center', cam, t, seed, alley: { angle: 'low', signs: 'mods_magenta', neonPalette: 'red_cyan', clutter: 'clean', streetDepth: 'wide' } };
    rainAlley.drawLayer(ctx, 'sky', envOpts);
    rainAlley.drawLayer(ctx, 'far', envOpts);
    withCameraTransform(ctx, W, H, { x: 0, y: 0, zoom: 1 + (zoom - 1) * 0.4 }, () => {
      hoverTransport.draw(ctx, {
        x: 540,
        y: 860,
        scale: 1.38,
        view: 'front',
        state: 'parked_lights_on',
        pose: 'ramp_open',
        t,
        seed: seed + 10,
        light: ALLEY_LIGHT,
      });
    });
    rainAlley.drawLayer(ctx, 'mid', envOpts);

    // Boot puddle splashes & ripples on staggered 2-frame cadence
    withCameraTransform(ctx, W, H, cam, () => {
      for (const g of SQUAD_SLOTS) {
        const gx = lerp(g.x0, g.x1, fanU);
        const gy = lerp(g.y0, g.y1, marchU);
        splash(ctx, { x: gx, y: gy, frame: f, at: g.stomp1, size: 1.15, seed: seed + g.seedOff });
        ripples(ctx, { x: gx, y: gy, frame: f, at: g.stomp1, count: 3, seed: seed + g.seedOff, size: 1.1 });
        splash(ctx, { x: gx, y: gy + 14, frame: f, at: g.stomp2, size: 1.25, seed: seed + g.seedOff + 10 });
        ripples(ctx, { x: gx, y: gy + 14, frame: f, at: g.stomp2, count: 3, seed: seed + g.seedOff + 10, size: 1.2 });
        splash(ctx, { x: gx, y: gy + 28, frame: f, at: g.stomp3, size: 1.35, seed: seed + g.seedOff + 20 });
        ripples(ctx, { x: gx, y: gy + 28, frame: f, at: g.stomp3, count: 3, seed: seed + g.seedOff + 20, size: 1.3 });
      }
    });

    // Midground (1.0x): 4 grunts in 2x2 lockstep wedge
    subCtx.save();
    subCtx.scale(env.scale ?? 1, env.scale ?? 1);
    withCameraTransform(subCtx, W, H, cam, () => {
      for (const g of SQUAD_SLOTS) {
        const gx = lerp(g.x0, g.x1, fanU);
        const gy = lerp(g.y0, g.y1, marchU);
        const gs = lerp(g.s0, g.s1, marchU);
        // Subtle vertical lockstep stomp bounce on 2s
        const stompBounce = (f2 === g.stomp1 || f2 === g.stomp2 || f2 === g.stomp3) ? 6 : 0;

        grunts.draw(subCtx, {
          x: gx,
          y: gy + stompBounce,
          scale: gs,
          view: 'front',
          state: 'patrol',
          pose: f2 < 44 ? 'march_unison' : 'shield_advance',
          expression: 'visored_blank',
          t: t2,
          seed: seed + g.seedOff,
          light: ALLEY_LIGHT,
        });

        // "AUDIT" patch on outer shoulder pauldron (left for left-side grunts, right for right-side)
        ensureFontsLoaded();
        withCleanCtx(subCtx, () => {
          const isLeftGuard = g.seedOff === 1 || g.seedOff === 3;
          const px = gx + (isLeftGuard ? -68 : 68) * gs;
          const py = gy - 348 * gs + stompBounce;
          const pw = 52 * gs;
          const ph = 20 * gs;
          subCtx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.9);
          subCtx.strokeStyle = hexToRgba(PALETTE.WARDEN_CRIMSON, 0.95);
          subCtx.lineWidth = Math.max(1.5, 2 * gs);
          subCtx.beginPath();
          subCtx.roundRect(px - pw * 0.5, py - ph * 0.5, pw, ph, 3 * gs);
          subCtx.fill();
          subCtx.stroke();
          drawSafeText(subCtx, 'AUDIT', px, py, {
            s: 1,
            size: Math.round(12 * gs),
            bold: true,
            color: PALETTE.SYSTEM_WHITE,
            strokeColor: PALETTE.INK_BLACK,
            strokeWidth: 2,
            align: 'center',
            baseline: 'middle',
          });
        });

        // Amber LED visor sweep left->right on 1s (f0-f14 and continuous)
        const scanU = ((f + g.seedOff * 2) % 16) / 15;
        const ledX = gx + lerp(-22, 22, scanU) * gs;
        const ledY = gy - 392 * gs + stompBounce;
        withCleanCtx(subCtx, () => {
          subCtx.globalCompositeOperation = 'lighter';
          subCtx.fillStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.9);
          subCtx.beginPath();
          subCtx.arc(ledX, ledY, 4.5 * gs, 0, Math.PI * 2);
          subCtx.fill();
        });
      }
    });
    subCtx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Foreground rain (1.6x)
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: 'heavy',
      t,
      seed: seed + 20,
      cam,
    });
  });
}
