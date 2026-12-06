/**
 * S27 (f2805..2939, 135 f / 4.5 s) — WS · Upward Storm Cliffhanger & Smash Cut
 * Wide symmetrical cliffhanger: Iden center-right with open white palm raised; roaring
 * sheets of rain tear STRAIGHT UPWARD off the flooded puddles toward the black sky.
 * Rear grunts bolt up the white hover-transport ramp; Val stands braced screen-left
 * shielding Kael. Water droplets lift straight off Val's face and coat upward.
 * Camera slow pull-back 1.12 -> 1.00 (easeInQuad); final 4 frames smash to black.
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
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as idenChar from '../../assets/characters/iden.mjs';
import * as grunts from '../../assets/characters/grunts.mjs';
import * as hoverTransport from '../../assets/props/hover_transport.mjs';
import * as wardenTablet from '../../assets/props/warden_tablet.mjs';
import * as gravityDistortion from '../../assets/fx/gravity_distortion.mjs';
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S27',
  frames: 135,
  satsuei: 'alley_rain',
  captions: [],
};

const W = 1080;
const H = 1920;

const LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [-0.16, -0.94],
  keyIntensity: 0.6,
  rim: PALETTE.ROOT_CYAN_PALE,
  rimSide: 'both',
  rimIntensity: 0.72,
  ambient: 0.12,
});

/** Droplets lifting straight up off Val's face and duster coat. */
function drawLiftingOffVal(ctx, x, y, t, seed) {
  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++) {
      const bx = x - 90 + ((i * 71 + seed) % 190);
      const phase = (t * (0.55 + (i % 4) * 0.1) + i * 0.137) % 1;
      const by = y - phase * 640 + (i % 3) * 36;
      const a = (1 - phase) * 0.8;
      ctx.strokeStyle = hexToRgba(PALETTE.RAIN_FROZEN, a);
      ctx.lineWidth = 2 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx, by - 26 - (i % 4) * 8);
      ctx.stroke();
      ctx.fillStyle = hexToRgba(PALETTE.PURE_WHITE, a * 0.9);
      ctx.beginPath();
      ctx.arc(bx, by - 26 - (i % 4) * 8, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/** Gloved fingers wrapping ONE tablet edge in Iden's lowered hand. */
function drawTabletGrip(ctx, handX, handY) {
  withCleanCtx(ctx, () => {
    ctx.save();
    ctx.translate(handX, handY);
    ctx.scale(-0.78, 0.78);
    ctx.rotate(0.32);
    ctx.beginPath();
    ctx.roundRect(-16, -21, 22, 42, 9);
    ctx.fillStyle = PALETTE.SYSTEM_WHITE;
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 3;
    ctx.stroke();
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.roundRect(-8, i * 16 - 7, 36, 13, 6);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.roundRect(6, 18, 12, 32, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });
}

export function draw(ctx, f, env) {
  const { t, seed, motion } = env;

  // WS slow arc + pull-back 1.14 -> 1.00 (easeInQuad), revealing the face-off across the rising storm.
  const u = clamp01(f / (meta.frames - 1));
  const cam = {
    x: lerp(-16, 16, ease(u, 'easeInOutSine')),
    y: lerp(-18, 8, u),
    zoom: lerp(1.14, 1.0, ease(u, 'easeInQuad')),
    shakeX: 0,
    shakeY: 0,
    dutchDeg: 0,
  };

  const brVal = motion.breath(t, { rate: 0.3, amp: 1.4 });
  const brIden = motion.breath(t, { rate: 0.22, amp: 0.7 });
  const fleeU = clamp01((f - 15) / 80);
  const braceU = clamp01((f - 20) / 105);

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const bgOpts = {
      width: W, height: H, view: 'perspective', state: 'blackout_dead', pose: 'cam_center',
      cam: { ...cam, zoom: 1 + (cam.zoom - 1) * 0.45 }, t, seed,
      alley: { angle: 'reverse', signs: 'dark_breaker', neonPalette: 'dead', clutter: 'clean', streetDepth: 'normal' },
    };
    withDofBlur(ctx, W, H, 0.5, (bctx) => {
      withCleanCtx(bctx, () => {
        bctx.translate(W * 0.5, H * 0.5);
        bctx.scale(1.18, 1.18);
        bctx.translate(-W * 0.5, -H * 0.5);
        rainAlley.drawLayer(bctx, 'sky', bgOpts);
        rainAlley.drawLayer(bctx, 'far', bgOpts);
        rainAlley.drawLayer(bctx, 'mid', bgOpts);
      });
    });

    // White hover transport parked dark far right with its ramp open.
    withDofBlur(ctx, W, H, 0.48, (bctx) => {
      withCameraTransform(bctx, W, H, { ...cam, zoom: 1 + (cam.zoom - 1) * 0.5 }, () => {
        hoverTransport.draw(bctx, {
          x: 940,
          y: 1420,
          scale: 1.05,
          view: '3/4',
          state: 'parked_dark',
          pose: 'ramp_open',
          t,
          seed: seed + 6,
          light: LIGHT,
        });
        // Rear grunts scrambling up the ramp (f15..f95).
        for (let i = 0; i < 2; i++) {
          const p = clamp01(fleeU - i * 0.12);
          if (p <= 0) continue;
          grunts.draw(bctx, {
            x: 880 - p * 120,
            y: 1390 - p * 210,
            scale: 0.62,
            view: 'back',
            state: 'patrol',
            pose: 'retreat_ramp',
            expression: 'visored_blank',
            t: t * 1.4,
            seed: seed + 7 + i,
            light: LIGHT,
          });
        }
      });
    });

    rainSystem.drawRainLayer(ctx, 'back', { x: 0, y: 0, w: W, h: H }, {
      state: 'upward_rain', pose: 'heavy', t, seed: seed + 10, cam,
    });

    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      // Kael slumped behind Val on the far left (canonical 0.82x child scale), leaving center gap clear.
      kaelChar.draw(sctx, {
        x: 135,
        y: 1640 + brVal.shoulderY,
        scale: 1.88,
        facing: 1,
        view: '3/4',
        noFrontNeckFx: true,
        state: 'cooled_cyan',
        pose: 'slump_pillar',
        expression: 'shaken_awed',
        t,
        seed: seed + 1,
        light: LIGHT,
      });

      // Val on screen-left facing right across the rising storm.
      valChar.draw(sctx, {
        x: 245,
        y: 1652 + brVal.shoulderY,
        scale: lerp(2.26, 2.36, braceU),
        facing: 1,
        view: '3/4',
        state: 'duster_cold',
        pose: 'stand_idle',
        expression: 'determined',
        headTilt: lerp(0, -0.16, braceU),
        gazeY: lerp(0, -0.4, braceU),
        blink: motion.blink(t, seed + 24) * (1 - braceU * 0.6),
        breath: brVal,
        t,
        seed: seed + 2,
        light: LIGHT,
        data: { coat: 'on', sinks: 'cold' },
      });

      // Iden on screen-right facing left across the storm: armored helmet, ONE tablet in lowered hand,
      // open white palm raised toward the gap.
      const idenX = 820;
      const idenY = 1644 + brIden.shoulderY;
      const idenScale = 2.32;
      const idenLight = { ...LIGHT, rim: PALETTE.WARDEN_RED, rimSide: 'left', rimIntensity: 0.6 };
      idenChar.draw(sctx, {
        x: idenX,
        y: idenY,
        scale: idenScale,
        facing: -1,
        view: '3/4',
        state: 'armored',
        pose: 'palm_gravity_one',
        expression: 'visored_ring',
        t: t * 1.2,
        seed: seed + 3,
        light: idenLight,
      });

      // ONE tablet held in Iden's lowered right hand (ha[0] = [-18, -242], mirrored by facing: -1).
      const tabHandX = idenX + 18 * 0.78 * idenScale;
      const tabHandY = idenY - 242 * 0.99 * idenScale;
      wardenTablet.draw(sctx, {
        x: tabHandX - 18,
        y: tabHandY - 8,
        scale: 0.66,
        view: '3/4',
        state: 'screen_off',
        t,
        seed: seed + 8,
        light: idenLight,
      });
      drawTabletGrip(sctx, tabHandX + 26, tabHandY - 8);
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Gravity pressure above Iden's raised left palm + water lifting off Val's face/coat.
    withCameraTransform(ctx, W, H, cam, () => {
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'lighter';
        gravityDistortion.draw(ctx, {
          x: 662, y: 818, scale: 1.5,
          state: 'air_shimmer', progress: 0.7 + 0.3 * u, t, seed: seed + 4,
        });
      });
      drawLiftingOffVal(ctx, 245, 900 - brVal.headY, t, seed + 5);
    });

    rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
      state: 'upward_rain', pose: 'heavy', t, seed: seed + 11, cam,
    });
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'upward_rain', pose: 'heavy', t, seed: seed + 12, cam,
    });

    // smashToBlack:4f — compositor also handles the S27->S28 transition; drawing it
    // here keeps a standalone shot render honest.
    if (f >= 131) {
      withCleanCtx(ctx, () => {
        ctx.fillStyle = hexToRgba(PALETTE.ECLIPSE_BLACK, clamp01((f - 130) / 4));
        ctx.fillRect(0, 0, W, H);
      });
    }
  });
}
