/**
 * S09b (f906..f959, 54 f / 1.8 s) — MCU · Val's Silent Look
 * Silent beat (~30.2–32.0 s): Val's hands stop working on the bench (holding the
 * now-idle soldering iron), he glances up toward Ser (head turn with overshoot
 * and settle), then camera eases and racks focus to Ser's kids' crayon drawing
 * pinned on the shop wall with a slow ~10% push-in. No captions.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  lerp,
  withCleanCtx,
  withDofBlur,
} from '../../assets/core.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as crayonDrawing from '../../assets/props/crayon_drawing.mjs';
import * as solderingIron from '../../assets/props/soldering_iron.mjs';
import {
  ease,
  handheldShake,
  pushIn,
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';
import {
  drawBlurredForeground,
  drawSceneCharacterLight,
  drawShopBgDepth,
  H,
  LIGHT_WARM_SHOP,
  microHeadDrift,
  organicBreath,
  W,
} from './_shop_common.mjs';

export const meta = {
  id: 'S09b',
  frames: 54,
  satsuei: 'shop_night',
  captions: [],
};

/**
 * Draw Val's gloved hand wrapping the idle soldering iron in the lower foreground,
 * slightly out of focus (DOF blur ~0.26) so the fingers clearly wrap the handle.
 */
function drawForegroundIronHand(ctx, cam, t, seed) {
  const fgCam = {
    x: cam.x * 1.22,
    y: cam.y * 1.22,
    zoom: 1 + (cam.zoom - 1) * 1.12,
    shakeX: 0,
    shakeY: 0,
    dutchDeg: 0,
  };
  withDofBlur(ctx, W, H, 0.26, (bctx) => {
    withCameraTransform(bctx, W, H, fgCam, () => {
      const hx = 475;
      const hy = 1595;
      const ang = -0.32;

      withCleanCtx(bctx, () => {
        bctx.translate(hx, hy);
        bctx.rotate(ang);

        // Forearm sleeve & fingerless glove palm behind the handle
        bctx.fillStyle = PALETTE.VAL_HOODIE_SHADOW;
        bctx.strokeStyle = PALETTE.INK_BLACK;
        bctx.lineWidth = 5;
        bctx.beginPath();
        bctx.roundRect(-295, 18, 175, 118, 22);
        bctx.fill();
        bctx.stroke();

        bctx.fillStyle = PALETTE.SHOP_STEEL;
        bctx.beginPath();
        bctx.roundRect(-165, -36, 148, 128, 34);
        bctx.fill();
        bctx.stroke();

        // Thumb wrapping upper side of handle
        bctx.fillStyle = PALETTE.SKIN_VAL_SHADOW;
        bctx.beginPath();
        bctx.ellipse(-62, -40, 42, 22, -0.25, 0, Math.PI * 2);
        bctx.fill();
        bctx.stroke();
      });

      // Idle soldering iron held diagonally across the palm
      solderingIron.draw(bctx, {
        x: hx + 48,
        y: hy - 14,
        scale: 2.3,
        view: 'profile',
        state: 'cold_worn',
        t,
        seed: seed + 9,
        light: LIGHT_WARM_SHOP,
      });

      // Four gloved fingers wrapping over the wooden handle
      withCleanCtx(bctx, () => {
        bctx.translate(hx, hy);
        bctx.rotate(ang);

        const fingers = [
          { x: -132, y: -14, w: 34, h: 72, r: 14 },
          { x: -94, y: -18, w: 34, h: 78, r: 14 },
          { x: -56, y: -16, w: 33, h: 76, r: 14 },
          { x: -18, y: -10, w: 30, h: 66, r: 13 },
        ];
        for (const fg of fingers) {
          // Black fingerless glove proximal segment
          bctx.fillStyle = PALETTE.INK_BLACK;
          bctx.strokeStyle = PALETTE.INK_BLACK;
          bctx.lineWidth = 4;
          bctx.beginPath();
          bctx.roundRect(fg.x, fg.y, fg.w, fg.h * 0.56, fg.r);
          bctx.fill();
          bctx.stroke();

          // Warm skin fingertip curling around the handle
          bctx.fillStyle = PALETTE.SKIN_VAL;
          bctx.beginPath();
          bctx.roundRect(fg.x + 2, fg.y + fg.h * 0.44, fg.w - 4, fg.h * 0.56, fg.r * 0.85);
          bctx.fill();
          bctx.stroke();

          // Subtle knuckle highlight
          bctx.fillStyle = PALETTE.SKIN_VAL_SHADOW;
          bctx.beginPath();
          bctx.ellipse(fg.x + fg.w * 0.5, fg.y + fg.h * 0.78, fg.w * 0.28, fg.h * 0.14, 0, 0, Math.PI * 2);
          bctx.fill();
        }
      });
    });
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos, onThrees } = kit.camera_fx;
  const t01 = clamp01(f / Math.max(1, meta.frames - 1));

  // Slow ~12% push-in + gentle handheld breath + camera ease toward the upper-left wall drawing
  const shake = handheldShake(t, 2.2, 0.75, seed + 19);
  const zoom = pushIn(t01, 0.12, 'easeInOutQuad');
  const rackU = f < 22 ? 0 : ease(clamp01((f - 22) / 26), 'easeInOutQuad');
  const camX = lerp(0, 138, rackU) + shake.x;
  const camY = lerp(0, 105, rackU) + shake.y;
  const cam = { x: camX, y: camY, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  // Rack focus: Val sharp -> soft (f22..f48), wall crayon drawing soft -> sharp
  const valBlur = lerp(0.0, 0.54, rackU);
  const wallBlur = lerp(0.58, 0.0, rackU);

  const f2 = onTwos(f);
  const f3 = onThrees(f);
  const t2 = f2 / fps;
  const t3 = f3 / fps;

  // Hands stop working -> calm breath, slight settle
  const br = organicBreath(motion, t3, { rate: 0.24, amp: 1.25, lagFrames: 3 });
  const sw = motion.sway(t3, seed + 5, 0.9);
  const drift = microHeadDrift(t, seed + 7, 0.7);

  // Head turn: f0-f7 looking down at idle iron -> f8-f26 glance up toward Ser (overshoot & settle)
  const headCurve = (tf) => {
    const ff = tf * fps;
    if (ff < 8) return -0.24;
    if (ff < 26) return lerp(-0.24, 0.28, motion.overshoot(clamp01((ff - 8) / 18), 1.35));
    return 0.28;
  };
  const headTurn = headCurve(t2);
  const headTilt = f2 < 8
    ? 0.16
    : f2 < 26
      ? lerp(0.16, -0.10, ease(clamp01((f2 - 8) / 18), 'easeOutCubic'))
      : -0.10;
  const gazeX = f2 < 8 ? -0.25 : lerp(-0.25, 0.52, clamp01((f2 - 8) / 12));
  const gazeY = f2 < 8 ? 0.45 : lerp(0.45, -0.14, clamp01((f2 - 8) / 12));
  const hairLag = motion.secondaryFromMotion(t2, headCurve, 'hair');
  const coatLag = motion.secondaryFromMotion(t2, headCurve, 'coat');

  // Subtle blink as he settles his gaze
  const blinkAmt = f >= 20 && f <= 23 ? Math.sin(((f - 20) / 3) * Math.PI) : 0;

  withLogical1080(ctx, env, () => {
    // 1. Background shop (0.4x parallax) with kids' crayon drawing beside Val's head (upper left)
    drawShopBgDepth(
      ctx,
      { state: 'tungsten_warm', cam, t, seed: seed + 1 },
      (c) => {
        withCleanCtx(c, () => {
          c.translate(-cam.x * 0.4, -cam.y * 0.4);
          crayonDrawing.draw(c, {
            x: 195,
            y: 475,
            scale: 0.78,
            view: 'front',
            state: 'taped_wall',
            t,
            seed: seed + 4,
            light: LIGHT_WARM_SHOP,
          });
        });
      },
      { blur: wallBlur, bgZoom: 1.24, darken: lerp(0.28, 0.14, rackU) },
    );

    // Scene-motivated contact AO & warm tungsten key / cool far-edge rim
    drawSceneCharacterLight(ctx, {
      x: 635,
      y: 780,
      keyColor: PALETTE.HEAT_AMBER,
      keySide: 'right',
      rimColor: PALETTE.ROOT_CYAN_PALE,
      keyAlpha: 0.24,
      rimAlpha: 0.20,
      aoAlpha: 0.48,
    });

    // Warm tungsten work lamp glow
    withCleanCtx(ctx, () => {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 820 - cam.x * 0.5, 340 - cam.y * 0.5, 440, PALETTE.HEAT_AMBER, 0.20);
    });

    // 2. Subject layer (1.0x): Real MCU — Val's eyes ~40% from top, shoulders cropped at both edges, body past bottom
    const sub = env.layer('subject');
    const sctx = sub.getContext('2d');
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);

    withCameraTransform(sctx, W, H, cam, () => {
      valChar.draw(sctx, {
        x: 635 + sw.x + drift.x,
        y: 5580 + br.shoulderY + sw.y + drift.y,
        scale: 11.4,
        view: '3/4',
        state: 'duster_cold',
        pose: 'stand_idle',
        expression: 'neutral_tired',
        expressionTo: 'focused',
        expressionMix: clamp01((f - 10) / 18),
        browEmphasis: 0.35,
        breath: br,
        headTurn: headTurn + drift.turn,
        headTilt: headTilt + drift.tilt,
        gazeX,
        gazeY,
        hairSwing: clamp01(Math.abs(hairLag)) * Math.sign(hairLag),
        clothSway: coatLag,
        blink: blinkAmt,
        t: t2,
        seed: seed + 2,
        light: LIGHT_WARM_SHOP,
        physics: {
          t: t2,
          vel: { x: (headCurve(t2) - headCurve(t2 - 0.05)) * 180, y: br.shoulderY * 5 },
          wind: { dir: 0, strength: 0.14 },
          seed: seed + 2,
        },
      });
    });
    sctx.restore();

    if (valBlur > 0.02) {
      withDofBlur(ctx, W, H, valBlur, (c) => {
        c.drawImage(sub, 0, 0, W, H);
      });
    } else {
      ctx.drawImage(sub, 0, 0, W, H);
    }

    // 3. Out-of-focus foreground (1.6x): Ser's OTS shoulder on far left + bench edge
    drawBlurredForeground(ctx, 'ots_ser', { cam, side: 'left', blur: 0.72, rimColor: PALETTE.HEAT_AMBER });
    drawBlurredForeground(ctx, 'bench', { cam, blur: 0.68 });

    // 4. Lower foreground gloved hand holding the idle soldering iron (large, slightly soft, unobstructed)
    drawForegroundIronHand(ctx, cam, t, seed);
  });
}
