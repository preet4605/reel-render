/**
 * S22 (f2220..2324, 105 f / 3.5 s) — CU · Kael Gasps & Looks Up at Val
 * High-angle CU on Kael slumped against the wet pillar: eyelids snap open (f8), chest
 * heaves, pale cyan scars glow along the back/side of his neck as he stares up toward
 * Val. Caption synced to EP02_L06 ("Bhai… ye timer kya hai?") with live lipsync from
 * env.lipsync.mouthAt(globalT, 'KAEL') and a deterministic cadence fallback.
 * Camera-framed CU: shoulders crop at frame edges, body runs off bottom, rain depth bg.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  hexToRgba,
  lerp,
  withCleanCtx,
  withDofBlur,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S22',
  frames: 105,
  satsuei: 'alley_rain',
  captions: [
    { t0: 0.4, t1: 2.9, text: 'Bhai… ye timer kya hai?' },
  ],
};

const W = 1080;
const H = 1920;

const CU_LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [-0.1, -0.96],
  keyIntensity: 0.78,
  rim: PALETTE.ROOT_CYAN_PALE,
  rimSide: 'right',
  rimIntensity: 0.72,
  ambient: 0.12,
});

/** Mouth opening that follows the mixed-Hinglish voice track (fallback cadence if no cues). */
function sampleMouth(f, env) {
  try {
    const m = env.lipsync.mouthAt(env.globalT, 'KAEL');
    if (m && m.talking) return clamp01(m.open);
  } catch {
    // cues.json not built yet — fall through to deterministic cadence.
  }
  if (f < 24 || f > 96) return 0;
  return 0.24 + 0.52 * Math.abs(Math.sin((f - 24) * 0.47));
}

export function draw(ctx, f, env) {
  const { t, seed, motion } = env;

  // CU highangle push-in 1.00 -> 1.10 + gentle handheld 2 px @ 1 Hz.
  const u = clamp01(f / (meta.frames - 1));
  const shake = handheldShake(t, 2.0, 1.0, seed + 6);
  const cam = {
    x: shake.x,
    y: lerp(18, -14, u) + shake.y,
    zoom: lerp(1.0, 1.1, ease(u, 'easeOutCubic')),
    shakeX: 0,
    shakeY: 0,
    dutchDeg: 0,
  };

  // Sharp waking gasp f8..f18: chest/head lift with a small overshoot, then settle.
  const gaspU = clamp01((f - 8) / 12);
  const gasp = f < 8 ? 0 : Math.sin(gaspU * Math.PI) * (1 - 0.25 * gaspU);
  const settle = f > 20 ? Math.exp(-(f - 20) * 0.06) : 1;
  const br = motion.breath(t, { rate: 0.34, amp: 1.35 });
  const headY = br.headY - gasp * 16 + settle * 1.5;
  const shoulderY = br.shoulderY - gasp * 9;
  const mouthOpen = sampleMouth(f, env) * (0.5 + 0.5 * clamp01((f - 6) / 8));

  const kaelX = 540;
  const kaelY = 2300 + shoulderY - gasp * 8;
  const headCenterY = kaelY - 186 * 7.5 + headY;

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    // Soft out-of-focus rain alley behind the CU (depth, never a flat wall).
    const bgOpts = {
      width: W, height: H, view: 'perspective', state: 'blackout_dead', pose: 'cam_center',
      cam: { ...cam, zoom: 1 + (cam.zoom - 1) * 0.35 }, t, seed,
      alley: { angle: 'wall_cu', signs: 'dark_breaker', neonPalette: 'dead', clutter: 'clean', streetDepth: 'shallow' },
    };
    withDofBlur(ctx, W, H, 0.78, (bctx) => {
      withCleanCtx(bctx, () => {
        bctx.translate(W * 0.5, H * 0.5);
        bctx.scale(1.42, 1.42);
        bctx.translate(-W * 0.5, -H * 0.5);
        rainAlley.drawLayer(bctx, 'sky', bgOpts);
        rainAlley.drawLayer(bctx, 'far', bgOpts);
      });
    });

    // Val towering above, blurred foreground silhouette screen-left/up (OTS scale, not shrunken).
    withDofBlur(ctx, W, H, 0.7, (bctx) => {
      withCameraTransform(bctx, W, H, { ...cam, zoom: 1 + (cam.zoom - 1) * 0.4 }, () => {
        valChar.draw(bctx, {
          x: 250,
          y: 2050,
          scale: 1.65,
          view: '3/4',
          state: 'duster_cold',
          pose: 'stand_idle',
          expression: 'determined',
          t: t * 0.6,
          seed: seed + 4,
          light: CU_LIGHT,
          data: { coat: 'on', sinks: 'cold' },
        });
      });
    });

    rainSystem.drawRainLayer(ctx, 'back', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer', pose: 'normal', t, seed: seed + 9, cam,
    });

    // 1.0x Subject: Kael CU — shoulders crop at edges, body runs off bottom.
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      kaelChar.draw(sctx, {
        x: kaelX,
        y: kaelY,
        scale: 7.5,
        view: 'cu',
        state: 'cooled_cyan',
        pose: 'slump_pillar',
        expression: 'shaken_awed',
        blink: motion.blink(t, seed + 18) * (f < 8 ? 1 : 0.15),
        breath: br,
        t,
        seed: seed + 1,
        light: CU_LIGHT,
        data: { cuView: '3/4' },
        noFrontNeckFx: true,
      });

      // Live lipsync: small dark mouth opening under the nose, scaled by spoken amplitude.
      if (mouthOpen > 0.02) {
        withCleanCtx(sctx, () => {
          sctx.globalAlpha = clamp01(mouthOpen);
          sctx.fillStyle = PALETTE.INK_BLACK;
          sctx.beginPath();
          sctx.ellipse(kaelX + 6, headCenterY + 96, 9 + mouthOpen * 15, 4 + mouthOpen * 12, 0, 0, Math.PI * 2);
          sctx.fill();
          sctx.strokeStyle = hexToRgba(PALETTE.SKIN_KAEL_SHADOW, 0.7);
          sctx.lineWidth = 1.6;
          sctx.stroke();
        });
      }
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer', pose: 'normal', t, seed: seed + 10, cam,
    });
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer', pose: 'heavy', t, seed: seed + 11, cam,
    });
  });
}
