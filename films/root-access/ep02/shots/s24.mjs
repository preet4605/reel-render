/**
 * S24 (f2430..2534, 105 f / 3.5 s) — MCU · Iden Clicks Tablet Off & Steps Forward
 * 85 mm clinical MCU. Her gloved left thumb clicks the dead diagnostic tablet OFF (f14)
 * and lowers/locks it to the hip clamp (f30–f50), then one measured armored boot steps
 * forward (f55–f85) as her 1 m dry circle glides with her and the visor ring brightens.
 * STRICTLY ONE tablet: the asset's internal held tablet is covered exactly by a single
 * external tablet anchored to projected gloved hands with wrapped fingers (s32 pattern).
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
import * as idenChar from '../../assets/characters/iden.mjs';
import * as wardenTablet from '../../assets/props/warden_tablet.mjs';
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S24',
  frames: 105,
  satsuei: 'iden_reveal',
  captions: [],
};

const W = 1080;
const H = 1920;

const IDEN_LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [-0.25, -0.9],
  keyIntensity: 0.86,
  rim: PALETTE.WARDEN_RED,
  rimSide: 'right',
  rimIntensity: 0.6,
  ambient: 0.14,
});

const IDEN_SCALE = 4.1;
const TABLET_HANDS = {
  hold_tablet: [[-18, -292], [24, -294]],
  walk_dry_circle: [[-12, -224], [66, -230]],
};

function projectHand(raw, side, view, pose) {
  const xScale = view === 'front' || view === 'back' ? 1 : view === '3/4' ? 0.78 : 0.34;
  let x = raw[0] * xScale;
  if (view === 'profile') x += side === 0 ? -4 : 6;
  if (view === '3/4') x += side === 0 ? -2.5 : 1.5;
  return [x, raw[1]];
}

function handLogical(raw, side, view, pose, ix, iy) {
  const [px, py] = projectHand(raw, side, view, pose);
  return [ix + px * IDEN_SCALE, iy + py * IDEN_SCALE];
}

/** Gloved fingers wrapping ONE tablet edge; thumb rests on the front face. */
function drawTabletGrip(ctx, handX, handY, side) {
  const dir = side === 0 ? 1 : -1;
  withCleanCtx(ctx, () => {
    ctx.save();
    ctx.translate(handX, handY);
    ctx.scale(dir * 1.3, 1.3);
    ctx.rotate(0.38);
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

  // 85mm locked clinical push-in 1.00 -> 1.12 (easeOutQuad), zero shake.
  const u = clamp01(f / (meta.frames - 1));
  const cam = {
    x: 0,
    y: lerp(6, -12, u),
    zoom: lerp(1.0, 1.12, ease(u, 'easeOutQuad')),
    shakeX: 0,
    shakeY: 0,
    dutchDeg: 0,
  };

  // Thumb click f14; tablet lowers to hip f30..f50; heavy step f55..f85.
  const clickU = clamp01((f - 12) / 5);
  const lowerU = clamp01((f - 28) / 22);
  const stepU = f >= 55 ? ease(clamp01((f - 55) / 30), 'easeInOutQuad') : 0;
  const stepX = lerp(0, -58, stepU);
  const stepBob = f >= 55 && f <= 85 ? Math.abs(Math.sin(stepU * Math.PI)) * -12 : 0;
  const visorBright = 0.5 + 0.5 * clamp01((f - 50) / 40);
  const br = motion.breath(t, { rate: 0.2, amp: 0.7 });
  const idenView = '3/4';
  const idenPose = f < 52 ? 'hold_tablet' : 'walk_dry_circle';
  let ix = 540;
  let centerX = 540;
  let centerY = 1320;

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const bgOpts = {
      width: W, height: H, view: 'perspective', state: 'blackout_dead', pose: 'cam_center',
      cam: { ...cam, zoom: 1 + (cam.zoom - 1) * 0.4 }, t, seed,
      alley: { angle: 'wall_cu', signs: 'dark_breaker', neonPalette: 'dead', clutter: 'clean', streetDepth: 'shallow' },
    };
    withDofBlur(ctx, W, H, 0.64, (bctx) => {
      withCleanCtx(bctx, () => {
        bctx.translate(W * 0.5, H * 0.5);
        bctx.scale(1.3, 1.3);
        bctx.translate(-W * 0.5, -H * 0.5);
        rainAlley.drawLayer(bctx, 'sky', bgOpts);
        rainAlley.drawLayer(bctx, 'far', bgOpts);
      });
    });

    rainSystem.drawRainLayer(ctx, 'back', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer', pose: 'normal', t, seed: seed + 9, cam,
    });

    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      ix = 540 + stepX;
      const iy = 2340 + br.shoulderY + stepBob;

      idenChar.draw(sctx, {
        x: ix,
        y: iy,
        scale: IDEN_SCALE,
        view: idenView,
        state: 'armored',
        pose: idenPose,
        expression: 'visored_ring',
        t: t * 1.2,
        seed: seed + 1,
        light: IDEN_LIGHT,
      });

      // ONE tablet, anchored to the active hand(s); internal tablet is fully covered.
      const rawHands = TABLET_HANDS[idenPose];
      const h0 = handLogical(rawHands[0], 0, idenView, idenPose, ix, iy);
      const h1 = handLogical(rawHands[1], 1, idenView, idenPose, ix, iy);
      let grips;
      if (idenPose === 'hold_tablet') {
        const p0 = projectHand(rawHands[0], 0, idenView, idenPose);
        const p1 = projectHand(rawHands[1], 1, idenView, idenPose);
        const tx = (p0[0] + p1[0]) * 0.5;
        const ty = (p0[1] + p1[1]) * 0.5 - 12;
        centerX = ix + tx * IDEN_SCALE;
        centerY = iy + ty * IDEN_SCALE - 30 - lowerU * 170;
        grips = [{ hand: h0, side: 0 }, { hand: h1, side: 1 }];
      } else {
        centerX = h1[0] - 92;
        centerY = h1[1] - 85;
        grips = [{ hand: h1, side: 1 }];
      }

      wardenTablet.draw(sctx, {
        x: centerX,
        y: centerY,
        scale: 1.12,
        view: '3/4',
        state: clickU > 0.5 ? 'screen_off' : 'delete_ready',
        t,
        seed: seed + 2,
        light: IDEN_LIGHT,
      });
      for (const g of grips) drawTabletGrip(sctx, g.hand[0], g.hand[1], g.side);
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Visor ring brightens as she commits; crisp click flash at f14.
    withCameraTransform(ctx, W, H, cam, () => {
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'lighter';
        const vy = 594 + br.shoulderY * 0.5 + stepBob * 0.4;
        drawGlow(ctx, ixVisor(idenView, ix), vy, 48 + 30 * visorBright, PALETTE.WARDEN_RED, 0.45 + 0.35 * visorBright);
        if (f >= 13 && f <= 18) {
          drawGlow(ctx, centerX, centerY, 70, PALETTE.ROOT_CYAN_PALE, 0.4 * clamp01(1 - Math.abs(f - 15) / 3));
        }
      });
    });

    rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer', pose: 'normal', t, seed: seed + 10, cam,
    });
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer', pose: 'heavy', t, seed: seed + 11, cam,
    });
  });
}

function ixVisor(view, ix) {
  return view === 'profile' ? ix - 45 : ix;
}
