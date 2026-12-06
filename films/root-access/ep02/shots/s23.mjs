/**
 * S23 (f2325..2429, 105 f / 3.5 s) — MS · Val Clocks the Timer, Then Iden
 * Val screen-left glances down at Kael's ticking 01:59:59 port off-frame (f0–f28),
 * jaw tightens, then snaps his gaze up toward Iden across the flooded street (f30–f45)
 * as he rises defensively, right knuckles tightening on the copper spike (f60).
 * Wardrobe: long black duster open over grey hoodie — NO olive vest. Spike is held by
 * a visible bare hand with wrapped fingers; nothing floats. Ports back-of-neck only.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawSafeText,
  hexToRgba,
  lerp,
  withCleanCtx,
  withDofBlur,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as idenChar from '../../assets/characters/iden.mjs';
import * as copperSpike from '../../assets/props/copper_spike.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S23',
  frames: 105,
  satsuei: 'alley_rain',
  captions: [],
};

const W = 1080;
const H = 1920;

const VAL_LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [0.12, -0.94],
  keyIntensity: 0.6,
  rim: PALETTE.ROOT_CYAN,
  rimSide: 'both',
  rimIntensity: 0.6,
  ambient: 0.11,
});

/** Visible bare right hand (glove came off in S15) wrapping the copper spike grip. */
function drawWrappedFist(ctx, x, y) {
  withCleanCtx(ctx, () => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.22);
    // Forearm from black duster cuff.
    ctx.fillStyle = PALETTE.VAL_DUSTER;
    ctx.beginPath();
    ctx.roundRect(-96, -16, 80, 32, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.SKIN_VAL;
    ctx.beginPath();
    ctx.roundRect(-34, -22, 60, 44, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.SKIN_VAL_SHADOW;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-34, -22, 60, 44, 16);
    ctx.stroke();
    // Four wrapped fingers over the dark grip.
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.roundRect(-18 + i * 13, -18, 11, 36, 5);
      ctx.fillStyle = PALETTE.SKIN_VAL;
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  });
}

export function draw(ctx, f, env) {
  const { t, seed, motion } = env;

  const u = clamp01(f / (meta.frames - 1));
  const shake = handheldShake(t, 2.5, 1.0, seed + 7);
  const cam = {
    x: shake.x,
    y: lerp(6, -12, u) + shake.y,
    zoom: lerp(1.0, 1.1, ease(u, 'easeInOutQuad')),
    shakeX: 0,
    shakeY: 0,
    dutchDeg: 0,
  };

  // Acting: down-glance f0..28, head lift to Iden f30..45 with a small overshoot.
  const downU = clamp01(f / 28);
  const upU = clamp01((f - 30) / 15);
  const headTilt = lerp(0.2, 0.0, downU) + lerp(0, -0.06, motion.overshoot(upU, 1.1));
  const gazeY = lerp(0.42, 0.0, downU) + lerp(0, -0.12, upU);
  const jaw = 0.35 + 0.65 * clamp01((f - 30) / 30);
  const br = motion.breath(t, { rate: 0.26, amp: 1.1 });
  const gripT = clamp01((f - 50) / 12);

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const bgOpts = {
      width: W, height: H, view: 'perspective', state: 'blackout_dead', pose: 'cam_center',
      cam: { ...cam, zoom: 1 + (cam.zoom - 1) * 0.4 }, t, seed,
      alley: { angle: 'reverse', signs: 'dark_breaker', neonPalette: 'dead', clutter: 'barrels_right', streetDepth: 'normal' },
    };
    withDofBlur(ctx, W, H, 0.55, (bctx) => {
      withCleanCtx(bctx, () => {
        bctx.translate(W * 0.5, H * 0.5);
        bctx.scale(1.22, 1.22);
        bctx.translate(-W * 0.5, -H * 0.5);
        rainAlley.drawLayer(bctx, 'sky', bgOpts);
        rainAlley.drawLayer(bctx, 'far', bgOpts);
        rainAlley.drawLayer(bctx, 'mid', bgOpts);
      });
    });

    rainSystem.drawRainLayer(ctx, 'back', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer', pose: 'normal', t, seed: seed + 10, cam,
    });

    // Iden blurred screen-right inside her dry circle.
    withDofBlur(ctx, W, H, 0.72, (bctx) => {
      withCameraTransform(bctx, W, H, { ...cam, zoom: 1 + (cam.zoom - 1) * 0.45 }, () => {
        idenChar.draw(bctx, {
          x: 918,
          y: 1660,
          scale: 1.92,
          view: '3/4',
          state: 'armored',
          pose: 'stand_symmetrical',
          expression: 'visored_ring',
          t: t * 1.1,
          seed: seed + 5,
          light: { ...VAL_LIGHT, rim: PALETTE.WARDEN_RED, rimSide: 'right', rimIntensity: 0.5 },
        });
      });
    });

    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      valChar.draw(sctx, {
        x: 352,
        y: 1660 + br.shoulderY,
        scale: 2.95,
        view: '3/4',
        state: 'duster_cold',
        pose: 'stand_idle',
        expression: 'determined',
        expressionMix: jaw,
        browEmphasis: jaw * 0.7,
        headTilt,
        gazeY,
        blink: motion.blink(t, seed + 20),
        breath: br,
        t,
        seed: seed + 1,
        light: VAL_LIGHT,
        data: { coat: 'on', sinks: 'cold' },
      });

      // Single copper spike, anchored to the visible right hand (no duplicate prop).
      const gripX = 258;
      const gripY = 1320;
      withCleanCtx(sctx, () => {
        sctx.translate(gripX, gripY);
        sctx.rotate(-0.1 + gripT * 0.06);
        copperSpike.draw(sctx, {
          x: 0,
          y: -40,
          scale: 1.32,
          view: '3/4',
          state: 'wet_rain',
          t,
          seed: seed + 2,
          light: VAL_LIGHT,
        });
      });
      drawWrappedFist(sctx, gripX, gripY);
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Cyan tick glow from Kael's port just off-frame bottom-left (back of neck).
    withCleanCtx(ctx, () => {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 520, 1780, 90 + 16 * Math.sin(t * 4), PALETTE.ROOT_CYAN, 0.28);
    });

    withCameraTransform(ctx, W, H, cam, () => {
      withCleanCtx(ctx, () => {
        drawSafeText(ctx, '39.0°C', 118, 148, {
          s: 1, size: 44, bold: true, color: PALETTE.HEAT_ORANGE,
          strokeColor: PALETTE.INK_BLACK, strokeWidth: 8, align: 'left',
        });
      });
    });

    rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer', pose: 'normal', t, seed: seed + 11, cam,
    });
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer', pose: 'heavy', t, seed: seed + 12, cam,
    });
  });
}
