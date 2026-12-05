/**
 * S17 (0:40.8–0:43.8, 90 f) — HA WS -> Front-On MCU · Kael Cornered
 * Opens high-angle looking down into the ring of grunts: Kael pressed against
 * corroded steel bulkhead; boot slips in puddle (f8), slides into crouch (f19-f45),
 * camera pushes 1.00->1.45 easeOutCubic settling on front-on MCU (f40-f90).
 * Voice: EP01_L07 KAEL "Bhai, sacchi… maine kuch nahi churaya—" (f28-f86).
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
  withDofBlur,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as grunts from '../../assets/characters/grunts.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import {
  ease,
  handheldShake,
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';
import { drawSceneCharacterLight, organicBreath } from './_shop_common.mjs';

const W = 1080;
const H = 1920;

export const meta = {
  id: 'S17',
  frames: 90,
  satsuei: 'alley_rain',
  captions: [
    { t0: 28 / 30, t1: 86 / 30, text: 'Bhai, kasam se… maine kuch nahi churaya—' },
  ],
};

const ALLEY_LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [0.25, -0.9],
  keyIntensity: 0.78,
  rim: PALETTE.ROOT_CYAN,
  rimSide: 'left',
  rimIntensity: 0.55,
  ambient: 0.2,
});

function sampleKaelMouth(f, env) {
  try {
    const m = env.lipsync.mouthAt(env.globalT, 'KAEL');
    if (m && m.talking) return m;
  } catch {
    // Fallback if WAV missing or empty
  }
  if (f >= 28 && f <= 86) {
    // Stammer pause ~f48-f56 after "sacchi..."
    if (f >= 48 && f <= 56) return { open: 0.12, shape: 'M', talking: false };
    const shapes = ['A', 'E', 'O', 'A', 'M'];
    const idx = Math.floor((f - 28) / 3) % shapes.length;
    return { open: 0.35 + 0.45 * Math.abs(Math.sin((f - 28) * 0.6)), shape: shapes[idx], talking: true };
  }
  return { open: 0, shape: 'closed', talking: false };
}

function drawNameCard(ctx, f) {
  if (f < 42 || f > 85) return;
  const alpha = f < 47 ? (f - 42) / 5 : (f > 80 ? (85 - f) / 5 : 1);
  if (alpha <= 0.01) return;
  ensureFontsLoaded();
  withCleanCtx(ctx, () => {
    ctx.globalAlpha = clamp01(alpha);
    ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.84);
    ctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN, 0.7);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(64, 1340, 420, 56, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.ROOT_CYAN;
    ctx.fillRect(64, 1340, 6, 56);

    drawSafeText(ctx, 'KAEL "PATCH" · NQ-217 · 15', 84, 1368, {
      s: 1,
      size: 22,
      bold: true,
      color: PALETTE.SYSTEM_WHITE,
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: 3,
      align: 'left',
      baseline: 'middle',
    });
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;
  const { splash, ripples } = kit.physics;
  const t01 = clamp01(f / (meta.frames - 1));

  // Eye-level / low camera push-in 1.10->1.34 across shot + handheld 4.5 px so Kael fills 50-65% of frame height
  const pushU = clamp01(f / 55);
  const latePush = f > 55 ? ease((f - 55) / 34, 'easeInOutQuad') * 0.08 : 0;
  const zoom = lerp(1.10, 1.28, easeOutCubic(pushU)) + latePush;
  const hh = handheldShake(t, 4.5, 0.9, seed);
  const camY = lerp(30, -18, easeOutCubic(pushU));
  const cam = { x: hh.x, y: camY + hh.y, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Kael slip f4-f18, hit bulkhead f16, slide down into crouch f19-f45, pleading tremble + gesture f46-f89
  // Push-in transitions from HA WS (scale 2.35) into Front-On MCU (scale 7.8, body continuing past bottom)
  const mcuU = ease(clamp01((f - 18) / 38), 'easeInOutCubic');
  const kaelScale = lerp(2.35, 7.8, mcuU);
  const slipX = f2 >= 4 && f2 <= 18 ? Math.sin(((f2 - 4) / 14) * Math.PI) * -72 : 0;
  const slipTilt = f2 >= 4 && f2 <= 18 ? Math.sin(((f2 - 4) / 14) * Math.PI) * -0.16
    : f2 >= 26 && f2 <= 74 ? Math.sin((f2 - 26) * 0.25) * 0.04 : 0;
  const crouchU = f2 >= 19 ? motion.overshoot(clamp01((f2 - 19) / 26), 1.25) : 0;
  const baseKaelY = lerp(1365, 1455, crouchU);
  const kaelY = lerp(baseKaelY, 2680, mcuU);
  const trembleX = f2 >= 46 ? Math.sin(f2 * 1.9) * 6.5 : 0;
  const kaelBreath = organicBreath(motion, t2, { rate: 0.55, amp: 2.0, lagFrames: 3 });
  const mouth = sampleKaelMouth(f2, env);

  const sub = env.layer('subject');
  const subCtx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    // Far layer (0.4x): alley + corroded steel bulkhead behind Kael, softening with push-in
    const bgCam = { ...cam, x: cam.x * 0.4, y: cam.y * 0.4, zoom: 1 + (cam.zoom - 1) * 0.4 };
    const envOpts = { width: W, height: H, view: 'perspective', state: 'neon_rain', pose: 'cam_center', cam: bgCam, t, seed, alley: { angle: 'reverse', signs: 'mods_magenta', neonPalette: 'magenta_cyan', clutter: 'crates_left', streetDepth: 'normal' } };
    withDofBlur(ctx, W, H, lerp(0.18, 0.58, mcuU), (bctx) => {
      rainAlley.drawLayer(bctx, 'sky', envOpts);
      rainAlley.drawLayer(bctx, 'far', envOpts);

      withCameraTransform(bctx, W, H, { x: 0, y: camY * 0.4, zoom: 1 + (zoom - 1) * 0.4 }, () => {
        const bh = bctx.createLinearGradient(0, 320, 0, 1240);
        bh.addColorStop(0, PALETTE.RAIN_BG);
        bh.addColorStop(0.55, PALETTE.SHOP_STEEL);
        bh.addColorStop(1, PALETTE.SHOP_RUST);
        bctx.fillStyle = bh;
        bctx.fillRect(-60, 320, W + 120, 920);
        bctx.strokeStyle = PALETTE.INK_BLACK;
        bctx.lineWidth = 4;
        for (let px = 60; px < W; px += 240) {
          bctx.beginPath();
          bctx.moveTo(px, 320);
          bctx.lineTo(px, 1240);
          bctx.stroke();
        }
        bctx.beginPath();
        bctx.moveTo(-60, 1240);
        bctx.lineTo(W + 60, 1240);
        bctx.stroke();
      });
    });

    drawSceneCharacterLight(ctx, {
      x: 540,
      y: 860,
      keyColor: PALETTE.SLIT_WHITE,
      keySide: 'right',
      rimColor: PALETTE.ROOT_CYAN,
      keyAlpha: 0.2 * mcuU,
      rimAlpha: 0.24 * mcuU,
      aoAlpha: 0.45 * mcuU,
    });

    // Puddle slip splash at f8 & f18
    withCameraTransform(ctx, W, H, cam, () => {
      splash(ctx, { x: 520, y: 1440, frame: f, at: 8, size: 1.6, seed: seed + 1 });
      ripples(ctx, { x: 520, y: 1440, frame: f, at: 8, count: 4, seed: seed + 1, size: 1.65 });
      splash(ctx, { x: 560, y: 1460, frame: f, at: 18, size: 1.35, seed: seed + 11 });
    });

    // Midground (1.0x): Kael cornered against bulkhead -> Front-On MCU
    subCtx.save();
    subCtx.scale(env.scale ?? 1, env.scale ?? 1);
    withCameraTransform(subCtx, W, H, cam, () => {
      subCtx.save();
      subCtx.translate(540 + slipX + trembleX, kaelY + kaelBreath.shoulderY);
      subCtx.rotate(slipTilt);
      kaelChar.draw(subCtx, {
        x: 0,
        y: 0,
        scale: kaelScale,
        view: 'front',
        state: 'burning_orange',
        pose: crouchU > 0.25 ? 'corner_cower' : 'kneel_splash_water',
        expression: f2 >= 46 ? 'fear' : 'terrified',
        viseme: mouth.shape,
        mouthOpen: mouth.open,
        t: t2,
        seed: seed + 2,
        light: ALLEY_LIGHT,
      });
      subCtx.restore();
    });
    subCtx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Near layer (1.3x): Grunts' backs framing left and right edges (softened into fg framing)
    const gruntSpread = easeOutCubic(pushU) * 190;
    withDofBlur(ctx, W, H, lerp(0.15, 0.65, mcuU), (bctx) => {
      withCameraTransform(bctx, W, H, { x: 0, y: camY * 1.3, zoom: 1 + (zoom - 1) * 1.3 }, () => {
        grunts.draw(bctx, {
          x: 135 - gruntSpread,
          y: 1640,
          scale: 1.65,
          view: 'back',
          state: 'patrol',
          pose: 'shield_advance',
          t,
          seed: seed + 3,
          light: ALLEY_LIGHT,
        });
        grunts.draw(bctx, {
          x: 945 + gruntSpread,
          y: 1640,
          scale: 1.65,
          view: 'back',
          state: 'patrol',
          pose: 'shield_advance',
          t,
          seed: seed + 4,
          light: ALLEY_LIGHT,
        });
      });
    });

    // Foreground rain (1.6x)
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: 'heavy',
      t,
      seed: seed + 5,
      cam,
    });

    drawNameCard(ctx, f);
  });
}
