/**
 * S14 (f1320..f1439, 120 f / 4.0 s) — CU · Kael at 94%
 * Tight CU on Kael kneeling/slumped in the dark rain, crimson/orange glow lighting his
 * terrified face from behind his neck, orange fractal veins blazing as DELETE races 91% -> 94%.
 * Val's gloved hands frame Kael's shoulders. Active lipsync for EP02_L03.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  withCleanCtx,
  withDofBlur,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as deleteBar from '../../assets/hud/delete_bar.mjs';
import * as burnFractals from '../../assets/fx/burn_fractals.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S14',
  frames: 120,
  satsuei: 'root_ignition',
  captions: [
    { t0: 0.30, t1: 3.30, text: 'Bhai… mera port… phat jaayega!' },
  ],
};

const W = 1080;
const H = 1920;

function sampleKaelMouth(f, env) {
  try {
    const m = env.lipsync.mouthAt(env.globalT, 'KAEL');
    if (m && m.talking) return m;
  } catch {
    // Fallback syllable flap for EP02_L03 ("Bhai… mera port… phat jaayega!")
  }
  const p1 = f >= 10 && f <= 26;
  const p2 = f >= 34 && f <= 98;
  if (!p1 && !p2) return { open: 0, shape: 'closed', talking: false };
  const f2 = env.kit.camera_fx.onTwos(f, 2);
  const shapes = ['A', 'E', 'O', 'A', 'M', 'A'];
  const shape = shapes[Math.floor(f2 / 4) % shapes.length];
  const open = shape === 'A' ? 0.68 : shape === 'O' ? 0.56 : shape === 'E' ? 0.44 : 0.14;
  return { open, shape, talking: true };
}

function drawValFramingHands(ctx, f, t) {
  const gripPulse = Math.sin(t * 7) * 2;
  withCleanCtx(ctx, () => {
    // Left and right dark gloved hands gripping Kael's shoulders at frame edges
    for (const side of [-1, 1]) {
      const hx = side === -1 ? 115 : 965;
      const hy = 1520 + gripPulse * side;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.scale(side, 1);
      ctx.rotate(-0.22);
      ctx.beginPath();
      ctx.roundRect(-70, -45, 135, 90, 24);
      ctx.fillStyle = PALETTE.INK_BLACK;
      ctx.fill();
      ctx.strokeStyle = PALETTE.HEAT_EMBER;
      ctx.lineWidth = 3;
      ctx.stroke();
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.roundRect(45, i * 26 - 11, 52, 20, 9);
        ctx.fillStyle = PALETTE.INK_BLACK;
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;

  const t01 = f / Math.max(1, meta.frames - 1);
  // CU, handheld 2.5 px @ 1.4 Hz, push-in 1.00 -> 1.12
  const hh = handheldShake(t, 2.5, 1.4, seed + 14);
  const zoom = lerp(1.0, 1.12, ease(t01, 'easeOutCubic'));
  const cam = { x: hh.x, y: lerp(18, -10, t01) + hh.y, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const br = motion.breath(t2, { rate: 0.65, amp: 1.8 });
  const shiver = Math.sin(t * 22) * (f >= 10 && f <= 60 ? 3.5 : 1.8);
  const archOffset = f >= 10 && f <= 55 ? Math.sin(((f - 10) / 45) * Math.PI) * -28 : 0;

  const mouth = sampleKaelMouth(f, env);
  const deletePct = lerp(0.91, 0.94, clamp01(f / 90));
  const expr = f < 38 ? 'pain_convulse' : 'terrified';

  const kaelLight = {
    key: PALETTE.HEAT_ORANGE,
    keyDir: [0.35, -0.65],
    keyIntensity: 0.88,
    rim: PALETTE.ALERT_RED,
    rimSide: 'right',
    rimIntensity: 0.85,
    ambient: 0.16,
  };

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const bgCam = { ...cam, x: cam.x * 0.4, y: cam.y * 0.4, zoom: 1 + (zoom - 1) * 0.4 };
    const envOpts = {
      width: W,
      height: H,
      view: 'perspective',
      state: 'blackout_dead',
      pose: 'cam_center',
      cam: bgCam,
      t,
      seed,
      alley: { angle: 'narrow', signs: 'sparse', neonPalette: 'amber_cyan', clutter: 'clean', streetDepth: 'narrow' },
    };

    withDofBlur(ctx, W, H, 0.62, (bctx) => {
      withCleanCtx(bctx, () => {
        bctx.translate(W * 0.5, H * 0.5);
        bctx.scale(1.25, 1.25);
        bctx.translate(-W * 0.5, -H * 0.5);
        rainAlley.drawLayer(bctx, 'sky', envOpts);
        rainAlley.drawLayer(bctx, 'far', envOpts);
      });
    });

    // Intense crimson/orange back-of-neck aura BEHIND Kael's neck/hood (never on front throat!)
    withCleanCtx(ctx, () => {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 560, 1240 + archOffset, 480, PALETTE.ALERT_RED, 0.42 + 0.12 * Math.sin(t * 11));
      drawGlow(ctx, 560, 1250 + archOffset, 260, PALETTE.HEAT_ORANGE, 0.48);
    });

    // 1.0x Subject layer: Kael emotional CU (eyes ~44% height, shoulders crop at bottom, caption below chin)
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      // Blazing burn fractals behind Kael's neck/hood
      withCleanCtx(sctx, () => {
        sctx.globalCompositeOperation = 'lighter';
        burnFractals.draw(sctx, {
          x: 615 + shiver,
          y: 1220 + br.shoulderY + archOffset,
          scale: 0.95,
          state: 'pulsing_orange',
          progress: 0.94,
          t,
          seed: seed + 2,
        });
      });

      kaelChar.draw(sctx, {
        x: 540 + shiver,
        y: 1950 + br.shoulderY + archOffset,
        scale: 6.0,
        view: 'cu',
        state: 'burning_orange',
        pose: 'slump_pillar',
        expression: expr,
        viseme: mouth.shape,
        mouthOpen: mouth.open,
        t: t2,
        seed: seed + 1,
        light: kaelLight,
        noFrontNeckFx: true,
      });

      // Breath vapor in cold rain
      withCleanCtx(sctx, () => {
        sctx.globalCompositeOperation = 'lighter';
        const u = (t * 0.85) % 1;
        drawGlow(sctx, 520 + u * 35, 1130 - u * 65, 36 + u * 24, PALETTE.STEAM_WHITE, Math.sin(u * Math.PI) * 0.16);
      });

      drawValFramingHands(sctx, f, t);
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Diegetic HUD racing DELETE 91% -> 94% cleanly at top (~10-14%)
    deleteBar.draw(ctx, {
      x: 60,
      y: -370,
      width: W,
      height: H,
      state: 'deleting',
      progress: deletePct,
      t,
      seed: seed + 3,
    });

    // Foreground rain streaks
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: 'heavy',
      t,
      seed: seed + 4,
      cam,
    });
  });
}
