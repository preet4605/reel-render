/**
 * S28 (f2430..f2525, 96 f / 3.2 s) — MCU (3/4-Front OTS) · Ser Grabs Val's Sleeve
 * Over-the-shoulder behind Val's right shoulder: Val in left foreground (spiky black hair,
 * dark duster jacket with orange trim) filling ~35-40% of frame; Ser in right/centre midground
 * (3/4-front, sharp focus, pleading fear), reaching with both real bent arms to grip and tug
 * Val's sleeve. Warm shop lamp from above/behind rims both characters' hair.
 *
 * Contract: FOLLOW 35mm handheld 4.0 px @ 1.15 Hz + slow push-in 1.00 -> 1.13; cadence 2s.
 * Voice: EP01_L12 SER ("वाल, मत! वार्डन का ऑडिट है… पूरा ब्लॉक मिट जाएगा!") f14..f90.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  mixHex,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as serChar from '../../assets/characters/ser.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import {
  drawSceneCharacterLight,
  drawShopBgDepth,
  LIGHT_WARM_SHOP,
  microHeadDrift,
  organicBreath,
} from './_shop_common.mjs';

export const meta = {
  id: 'S28',
  frames: 96,
  satsuei: 'shop_night',
  captions: [
    { t0: 14 / 30, t1: 90 / 30, text: 'Val, mat! Warden ka audit hai…\npoora block mit jaayega!' },
  ],
};

const W = 1080;
const H = 1920;

const LIGHT_SER_OTS = Object.freeze({
  key: PALETTE.HEAT_AMBER,
  keyDir: [-0.35, -0.85],
  keyIntensity: 0.78,
  rim: PALETTE.HEAT_WHITE_HOT,
  rimSide: 'left',
  rimIntensity: 0.42,
  ambient: 0.24,
});

function sampleSerMouth(f, env) {
  try {
    const m = env.lipsync.mouthAt(env.globalT, 'SER');
    if (m && m.talking) return m;
  } catch {
    // Fallback to syllable-rate mouth flap over EP01_L12 window
  }
  // f14..f90 with 250ms (~7f) pause around f49..f55 after "hai..."
  if (f < 14 || f > 90 || (f >= 49 && f <= 55)) {
    return { open: 0, shape: 'closed', talking: false };
  }
  const f2 = env.kit.camera_fx.onTwos(f, 2);
  const shapes = ['O', 'A', 'O', 'E', 'M', 'O'];
  const shape = shapes[Math.floor((f2 - 14) / 4) % shapes.length];
  const open = shape === 'A' ? 0.62 : shape === 'O' ? 0.56 : shape === 'E' ? 0.42 : 0.16;
  return { open, shape, talking: true };
}

/**
 * Draw a smooth tapered limb segment between (ax, ay) and (bx, by) with radius rA -> rB,
 * cel-shaded + ink outline.
 */
function drawTaperedSegment(ctx, ax, ay, bx, by, rA, rB, fillCol, shadCol, opts = {}) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);
  const nx = -dy / len;
  const ny = dx / len;

  const segPath = (c) => {
    c.beginPath();
    c.moveTo(ax + nx * rA, ay + ny * rA);
    c.lineTo(bx + nx * rB, by + ny * rB);
    c.arc(bx, by, rB, ang + Math.PI * 0.5, ang - Math.PI * 0.5, true);
    c.lineTo(ax - nx * rA, ay - ny * rA);
    c.arc(ax, ay, rA, ang - Math.PI * 0.5, ang + Math.PI * 0.5, true);
    c.closePath();
  };

  withCleanCtx(ctx, () => {
    segPath(ctx);
    ctx.fillStyle = fillCol;
    ctx.fill();

    // Cel shadow along underside
    ctx.save();
    segPath(ctx);
    ctx.clip();
    ctx.fillStyle = shadCol;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + nx * (rB + 16), by + ny * (rB + 16));
    ctx.lineTo(ax + nx * (rA + 16), ay + ny * (rA + 16));
    ctx.closePath();
    ctx.fill();

    if (opts.hiVis) {
      const mx = lerp(ax, bx, 0.55);
      const my = lerp(ay, by, 0.55);
      const mr = lerp(rA, rB, 0.55);
      ctx.strokeStyle = PALETTE.HEAT_AMBER;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(mx - nx * mr, my - ny * mr);
      ctx.lineTo(mx + nx * mr, my + ny * mr);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.SLIT_WHITE;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(mx - nx * mr, my - ny * mr);
      ctx.lineTo(mx + nx * mr, my + ny * mr);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = opts.lw ?? 5.5;
    ctx.lineJoin = 'round';
    segPath(ctx);
    ctx.stroke();
  });
}

/**
 * Draw one of Ser's real arms: olive jacket upper arm from shoulder -> bent elbow ->
 * rolled cuff -> tapered skin forearm -> wrist.
 */
function drawSerArmLimbs(ctx, sh, el, wr, isNear) {
  const cuff = [lerp(el[0], wr[0], 0.24), lerp(el[1], wr[1], 0.24)];
  const jCol = isNear ? PALETTE.SER_JACKET : mixHex(PALETTE.SER_JACKET, PALETTE.INK_BLACK, 0.14);
  const jShad = PALETTE.SER_JACKET_SHADOW;
  const sCol = isNear ? PALETTE.SKIN_SER : mixHex(PALETTE.SKIN_SER, PALETTE.SKIN_SER_SHADOW, 0.2);
  const sShad = PALETTE.SKIN_SER_SHADOW;

  // Upper arm (shoulder -> elbow)
  drawTaperedSegment(ctx, sh[0], sh[1], el[0], el[1], 44, 34, jCol, jShad, { hiVis: true, lw: 5.5 });
  // Upper forearm sleeve (elbow -> cuff)
  drawTaperedSegment(ctx, el[0], el[1], cuff[0], cuff[1], 34, 31, jCol, jShad, { lw: 5.5 });

  // Rolled olive cuff ring
  const dx = wr[0] - el[0];
  const dy = wr[1] - el[1];
  const len = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);
  withCleanCtx(ctx, () => {
    ctx.translate(cuff[0], cuff[1]);
    ctx.rotate(ang);
    ctx.fillStyle = jCol;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(-14, -33, 24, 66, 10);
    ctx.fill();
    ctx.stroke();
  });

  // Bare tapered forearm (cuff -> wrist)
  drawTaperedSegment(ctx, cuff[0], cuff[1], wr[0], wr[1], 27, 17, sCol, sShad, { lw: 5 });

  // Warm rim along top edge of near arm
  if (isNear) {
    withCleanCtx(ctx, () => {
      const nx = -dy / len;
      const ny = dx / len;
      ctx.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.45);
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cuff[0] - nx * 24, cuff[1] - ny * 24);
      ctx.lineTo(wr[0] - nx * 15, wr[1] - ny * 15);
      ctx.stroke();
    });
  }
}

/**
 * Draw Ser's hand + fingerless glove + 4 curled fingers + thumb wrapping OVER Val's sleeve.
 * Drawn as one continuous wrist-to-palm-to-glove silhouette (no ball-joint seam).
 */
function drawSerGrippingHand(ctx, wr, palm, rot, gripTightness, isUpper) {
  withCleanCtx(ctx, () => {
    const dx = palm[0] - wr[0];
    const dy = palm[1] - wr[1];
    const wristDist = Math.hypot(dx, dy) || 24;

    ctx.translate(palm[0], palm[1]);
    ctx.rotate(rot);

    // Continuous wrist + fingerless glove back-of-hand silhouette
    const handBody = (c) => {
      c.beginPath();
      c.moveTo(wristDist + 6, -15);
      c.quadraticCurveTo(16, -26, -10, -28);
      c.quadraticCurveTo(-24, -18, -22, 0);
      c.quadraticCurveTo(-24, 18, -10, 28);
      c.quadraticCurveTo(16, 26, wristDist + 6, 15);
      c.closePath();
    };

    handBody(ctx);
    ctx.fillStyle = PALETTE.SCAR_METAL;
    ctx.fill();

    ctx.save();
    handBody(ctx);
    ctx.clip();
    // Skin wrist peeking out of glove cuff
    ctx.fillStyle = PALETTE.SKIN_SER;
    ctx.fillRect(14, -22, wristDist + 10, 44);
    // Glove cel shadow on lower half
    ctx.fillStyle = PALETTE.SHOP_STEEL;
    ctx.beginPath();
    ctx.ellipse(0, 14, 28, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4.8;
    ctx.lineJoin = 'round';
    handBody(ctx);
    ctx.stroke();

    // 4 fingers curling leftwards around the outer fabric of Val's sleeve
    const curlReach = lerp(30, 40, gripTightness);
    const fingerSpecs = [
      { y: -22, len: curlReach - 4, h: 14, ang: -0.18 },
      { y: -7, len: curlReach + 4, h: 15, ang: -0.05 },
      { y: 8, len: curlReach + 2, h: 14.5, ang: 0.06 },
      { y: 22, len: curlReach - 7, h: 13.5, ang: 0.18 },
    ];

    for (const f of fingerSpecs) {
      withCleanCtx(ctx, () => {
        ctx.translate(-14, f.y);
        ctx.rotate(f.ang);
        ctx.fillStyle = PALETTE.SKIN_SER;
        ctx.strokeStyle = PALETTE.INK_BLACK;
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(4, -f.h * 0.5);
        ctx.quadraticCurveTo(-f.len * 0.55, -f.h * 0.65, -f.len, -f.h * 0.12);
        ctx.quadraticCurveTo(-f.len - 7, f.h * 0.42, -f.len * 0.7, f.h * 0.62);
        ctx.quadraticCurveTo(-f.len * 0.25, f.h * 0.58, 4, f.h * 0.48);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Knuckle crease
        ctx.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.55);
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-f.len * 0.48, -f.h * 0.3);
        ctx.lineTo(-f.len * 0.48, f.h * 0.3);
        ctx.stroke();
      });
    }

    // Thumb clamping opposite the fingers
    withCleanCtx(ctx, () => {
      const thumbY = isUpper ? -30 : 28;
      const thumbAng = isUpper ? -0.58 : 0.58;
      ctx.translate(-6, thumbY);
      ctx.rotate(thumbAng);
      ctx.fillStyle = PALETTE.SKIN_SER;
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.roundRect(-26, -7.5, 30, 15, 7.5);
      ctx.fill();
      ctx.stroke();
    });
  });
}

/**
 * Draw Val's foreground OTS figure on the left ~35-40% of frame in a "lost profile"
 * 3/4-back view: near-black spiky hair (same shape language as val.mjs) with long
 * sharp spikes sweeping screen-left + thin yellow streak, right cheek/jawline + ear,
 * bunched grey hoodie hood at nape, headphones around neck, and black duster coat
 * with orange trim + sleeve bunching where Ser's hands grip.
 */
function drawValOtsForeground(ctx, valX, valY, tiltRad, gripY, gripTightness, t) {
  // Match val.mjs COL palette constants, slightly darkened for foreground OTS depth
  const hairBase = mixHex(mixHex(PALETTE.HAIR_BLACK, PALETTE.SPIRE_STEEL, 0.14), PALETTE.INK_BLACK, 0.16);
  const hairShad = mixHex(PALETTE.HAIR_BLACK, PALETTE.INK_BLACK, 0.72);
  const hairHi = mixHex(PALETTE.SYSTEM_SILVER, PALETTE.THERMAL_MID, 0.55);
  const hairYellow = mixHex(PALETTE.HEAT_AMBER, PALETTE.HEAT_WHITE_HOT, 0.18);

  const hoodieBase = mixHex(PALETTE.VAL_HOODIE, PALETTE.INK_BLACK, 0.18);
  const hoodieShad = mixHex(PALETTE.VAL_HOODIE_SHADOW, PALETTE.INK_BLACK, 0.28);
  const hoodieHi = mixHex(PALETTE.VAL_HOODIE, PALETTE.RAIN_LIGHT, 0.25);

  const skinBase = mixHex(PALETTE.SKIN_VAL, PALETTE.INK_BLACK, 0.16);
  const skinShad = mixHex(PALETTE.SKIN_VAL_SHADOW, PALETTE.INK_BLACK, 0.22);

  const sway = (i, amp = 2.6) => Math.sin(t * 2.2 + i * 1.37) * amp + Math.sin(t * 1.15 + i * 2.1) * amp * 0.35;

  withCleanCtx(ctx, () => {
    ctx.translate(valX, valY);
    ctx.rotate(tiltRad);

    // 1. Dark duster torso + broad masculine shoulder + upper arm/sleeve (running off left & bottom edges)
    const jacketPath = (c) => {
      c.beginPath();
      c.moveTo(-260, 120);
      c.lineTo(-80, 56);
      // Neck/collar rise
      c.quadraticCurveTo(35, 42, 125, 76);
      // Broad masculine shoulder slope
      c.quadraticCurveTo(260, 112, 316, 224);
      // Outer upper arm descending toward grip zone
      c.quadraticCurveTo(340, 320, 325, 420);
      // Fabric pinch inward where Ser's hands clamp his sleeve
      c.quadraticCurveTo(298 - gripTightness * 10, 475, 322, 540);
      c.quadraticCurveTo(345, 680, 325, 920);
      c.lineTo(310, 1250);
      c.lineTo(-260, 1250);
      c.closePath();
    };

    jacketPath(ctx);
    ctx.fillStyle = PALETTE.VAL_DUSTER;
    ctx.fill();

    // Jacket cel shadow + orange trim + sleeve folds clipped inside jacket
    ctx.save();
    jacketPath(ctx);
    ctx.clip();

    // Deep shadow on left/back of coat
    ctx.fillStyle = PALETTE.VAL_DUSTER_SHADOW;
    ctx.beginPath();
    ctx.moveTo(-260, 56);
    ctx.lineTo(140, 78);
    ctx.quadraticCurveTo(192, 320, 166, 680);
    ctx.lineTo(155, 1250);
    ctx.lineTo(-260, 1250);
    ctx.closePath();
    ctx.fill();

    // Signature orange trim piping along shoulder seam & outer sleeve edge
    ctx.strokeStyle = PALETTE.HEAT_ORANGE;
    ctx.lineWidth = 8.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(108, 82);
    ctx.quadraticCurveTo(242, 120, 296, 230);
    ctx.quadraticCurveTo(316, 330, 296, 440);
    ctx.stroke();

    // Thin warm amber rim catch on very top edge of shoulder
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.5);
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(120, 78);
    ctx.quadraticCurveTo(252, 114, 308, 222);
    ctx.stroke();

    // Sleeve bunching folds around grip zone
    const localGripY = gripY - valY;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 5;
    for (const [yOff, curve] of [[-48, 18], [-16, 24], [18, 22], [52, 16]]) {
      ctx.beginPath();
      ctx.moveTo(215, localGripY + yOff - 12);
      ctx.quadraticCurveTo(270, localGripY + yOff + curve, 330, localGripY + yOff);
      ctx.stroke();
    }
    ctx.strokeStyle = hexToRgba(PALETTE.SHOP_STEEL_LIGHT, 0.42);
    ctx.lineWidth = 3.5;
    for (const yOff of [-32, 4, 38]) {
      ctx.beginPath();
      ctx.moveTo(232, localGripY + yOff);
      ctx.quadraticCurveTo(276, localGripY + yOff + 10, 316, localGripY + yOff - 2);
      ctx.stroke();
    }
    ctx.restore();

    // Crisp ink outline for jacket
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    jacketPath(ctx);
    ctx.stroke();

    // 2. High asymmetric duster collar (from val.mjs drawCollar back view) + orange trim
    const hx = 108;
    const hy = -196;

    const backCollar = (c) => {
      c.beginPath();
      c.moveTo(hx - 138, 92);
      c.quadraticCurveTo(hx - 146, 8, hx - 114, -36);
      c.lineTo(hx - 28, -22);
      c.quadraticCurveTo(hx + 24, -10, hx + 104, -4);
      c.quadraticCurveTo(hx + 132, 28, hx + 122, 94);
      c.quadraticCurveTo(hx - 6, 112, hx - 138, 92);
      c.closePath();
    };
    backCollar(ctx);
    ctx.fillStyle = PALETTE.VAL_DUSTER;
    ctx.fill();
    ctx.save();
    backCollar(ctx);
    ctx.clip();
    ctx.fillStyle = PALETTE.VAL_DUSTER_SHADOW;
    ctx.fillRect(hx - 150, -42, 150, 160);
    ctx.restore();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 7.5;
    ctx.lineJoin = 'round';
    backCollar(ctx);
    ctx.stroke();

    // Orange inner lining trim along top rim of collar
    ctx.strokeStyle = PALETTE.HEAT_ORANGE;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx - 110, -31);
    ctx.lineTo(hx - 28, -19);
    ctx.lineTo(hx + 98, -2);
    ctx.stroke();

    // 3. Grey hoodie hood bunched at the nape above/over the duster collar + white drawstring
    const hoodPath = (c) => {
      c.beginPath();
      c.moveTo(hx - 132, 26);
      c.quadraticCurveTo(hx - 154, 78, hx - 86, 122);
      c.quadraticCurveTo(hx + 4, 146, hx + 96, 114);
      c.quadraticCurveTo(hx + 144, 70, hx + 116, 14);
      c.quadraticCurveTo(hx - 8, 50, hx - 132, 26);
      c.closePath();
    };
    hoodPath(ctx);
    ctx.fillStyle = hoodieBase;
    ctx.fill();
    ctx.save();
    hoodPath(ctx);
    ctx.clip();
    // Cel shadow on lower/left bunched hood
    ctx.fillStyle = hoodieShad;
    ctx.beginPath();
    ctx.moveTo(hx - 160, 10);
    ctx.lineTo(hx + 12, 22);
    ctx.quadraticCurveTo(hx + 22, 88, hx + 112, 128);
    ctx.lineTo(hx - 160, 156);
    ctx.closePath();
    ctx.fill();
    // Soft cool highlight on upper right hood roll
    ctx.strokeStyle = hexToRgba(hoodieHi, 0.55);
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx - 24, 42);
    ctx.quadraticCurveTo(hx + 52, 52, hx + 108, 28);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    hoodPath(ctx);
    ctx.stroke();

    // Bunched hood fold creases
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx - 96, 58);
    ctx.quadraticCurveTo(hx - 18, 92, hx + 76, 72);
    ctx.moveTo(hx - 64, 92);
    ctx.quadraticCurveTo(hx + 10, 118, hx + 86, 94);
    ctx.stroke();

    // White hoodie drawstring peeking on right side of collar/hood
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(hx + 102, 36);
    ctx.quadraticCurveTo(hx + 124, 82, hx + 112, 138);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.SYSTEM_SILVER;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(hx + 102, 36);
    ctx.quadraticCurveTo(hx + 124, 82, hx + 112, 138);
    ctx.stroke();

    // 4. Compact neck tucked into hood & collar
    ctx.fillStyle = skinShad;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(hx - 68, hy + 135);
    ctx.lineTo(hx + 68, hy + 135);
    ctx.lineTo(hx + 78, 38);
    ctx.quadraticCurveTo(hx, 56, hx - 78, 38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 5. Black/grey headphones around his neck (band + chunky right earcup)
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx - 88, 24);
    ctx.quadraticCurveTo(hx - 4, 56, hx + 80, 30);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.SHOP_STEEL;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(hx - 86, 24);
    ctx.quadraticCurveTo(hx - 4, 54, hx + 78, 30);
    ctx.stroke();
    // Silver metallic slider accent on band
    ctx.fillStyle = PALETTE.SYSTEM_SILVER;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.roundRect(hx + 34, 20, 26, 17, 4);
    ctx.fill();
    ctx.stroke();

    // Chunky headphone earcup resting on the right side of his neck
    withCleanCtx(ctx, () => {
      ctx.translate(hx + 94, 12);
      ctx.rotate(-0.2);
      ctx.fillStyle = PALETTE.VAL_DUSTER;
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.ellipse(-7, 0, 28, 44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.SHOP_STEEL;
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(9, 0, 24, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = PALETTE.SYSTEM_SILVER;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(11, 0, 13, 22, 0, 0, Math.PI * 2);
      ctx.stroke();
    });

    // 6. "Lost profile" 3/4-back face: right cheek, brow ridge, sharp V-jawline & chin
    const lostProfileFace = (c) => {
      c.beginPath();
      c.moveTo(hx + 82, hy - 102); // temple
      c.quadraticCurveTo(hx + 154, hy - 44, hx + 158, hy - 2); // brow/upper cheek
      c.quadraticCurveTo(hx + 150, hy + 22, hx + 154, hy + 34); // cheekbone notch
      c.lineTo(hx + 138, hy + 90); // jaw angle
      c.quadraticCurveTo(hx + 116, hy + 142, hx + 72, hy + 170); // sharp V-jaw to chin
      c.quadraticCurveTo(hx + 20, hy + 154, hx - 12, hy + 104);
      c.lineTo(hx + 26, hy - 92);
      c.closePath();
    };
    lostProfileFace(ctx);
    ctx.fillStyle = skinBase;
    ctx.fill();
    ctx.save();
    lostProfileFace(ctx);
    ctx.clip();
    // Cel shadow along underside of jaw & cheek
    ctx.fillStyle = skinShad;
    ctx.beginPath();
    ctx.moveTo(hx - 12, hy + 72);
    ctx.quadraticCurveTo(hx + 82, hy + 88, hx + 162, hy + 56);
    ctx.lineTo(hx + 170, hy + 185);
    ctx.lineTo(hx - 18, hy + 185);
    ctx.closePath();
    ctx.fill();
    // Thin warm lamp rim on outer right cheek edge
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.55);
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(hx + 152, hy - 22);
    ctx.quadraticCurveTo(hx + 154, hy + 24, hx + 134, hy + 94);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    lostProfileFace(ctx);
    ctx.stroke();

    // Right ear (between back-of-head hair and cheek)
    ctx.fillStyle = skinBase;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.ellipse(hx + 82, hy + 38, 24, 44, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = skinShad;
    ctx.beginPath();
    ctx.ellipse(hx + 82, hy + 40, 12, 24, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // 7. Val's signature near-black spiky hair (scaled to match/exceed Ser's head size,
    //    6 long sharp straight-edged clumps swept screen-left + nape clumps + messy right temple fringe)
    const backHairPath = (c) => {
      c.beginPath();
      c.moveTo(hx - 122, hy + 62);
      // Spike 1: lower-left sweeping out-left
      c.quadraticCurveTo(hx - 166, hy + 104, hx - 208, hy + 126 + sway(0));
      c.quadraticCurveTo(hx - 148, hy + 86, hx - 134, hy + 24);
      // Spike 2: mid-lower long sharp spike sweeping far screen-left
      c.quadraticCurveTo(hx - 188, hy + 36, hx - 226, hy + 26 + sway(1));
      c.quadraticCurveTo(hx - 170, hy - 10, hx - 136, hy - 44);
      // Spike 3: mid-upper long sharp spike sweeping far screen-left
      c.quadraticCurveTo(hx - 186, hy - 56, hx - 220, hy - 96 + sway(2));
      c.quadraticCurveTo(hx - 162, hy - 96, hx - 114, hy - 106);
      // Spike 4: upper-left spike sweeping up-left
      c.quadraticCurveTo(hx - 164, hy - 156, hx - 184, hy - 214 + sway(3));
      c.quadraticCurveTo(hx - 118, hy - 176, hx - 60, hy - 162);
      // Spike 5: crown spike sweeping up-left
      c.quadraticCurveTo(hx - 90, hy - 230, hx - 92, hy - 280 + sway(4));
      c.quadraticCurveTo(hx - 30, hy - 220, hx + 18, hy - 182);
      // Spike 6: top-right crown spike sweeping up-left
      c.quadraticCurveTo(hx + 30, hy - 242, hx + 58, hy - 270 + sway(5));
      c.quadraticCurveTo(hx + 76, hy - 204, hx + 86, hy - 158);
      // Right temple curve down to ear/nape
      c.quadraticCurveTo(hx + 134, hy - 122, hx + 132, hy - 56);
      c.quadraticCurveTo(hx + 106, hy - 24, hx + 86, hy + 10);
      // Nape spikes overlapping hood/collar
      c.quadraticCurveTo(hx + 94, hy + 86, hx + 72, hy + 144 + sway(6, 1.8));
      c.quadraticCurveTo(hx + 56, hy + 102, hx + 36, hy + 86);
      c.quadraticCurveTo(hx + 28, hy + 158, hx + 4, hy + 186 + sway(7, 2.0));
      c.quadraticCurveTo(hx - 10, hy + 124, hx - 28, hy + 104);
      c.quadraticCurveTo(hx - 50, hy + 160, hx - 78, hy + 174 + sway(8, 2.0));
      c.quadraticCurveTo(hx - 74, hy + 112, hx - 86, hy + 86);
      c.quadraticCurveTo(hx - 108, hy + 124, hx - 136, hy + 134 + sway(9, 1.8));
      c.quadraticCurveTo(hx - 120, hy + 86, hx - 122, hy + 62);
      c.closePath();
    };

    backHairPath(ctx);
    ctx.fillStyle = hairShad;
    ctx.fill();

    // Inner front hair layer (lighter near-black `hairBase` with swept clumps)
    const frontHairPath = (c) => {
      c.beginPath();
      c.moveTo(hx - 98, hy + 42);
      c.quadraticCurveTo(hx - 148, hy + 44, hx - 182, hy + 34 + sway(1, 2.0));
      c.quadraticCurveTo(hx - 136, hy + 6, hx - 108, hy - 28);
      c.quadraticCurveTo(hx - 158, hy - 52, hx - 188, hy - 90 + sway(2, 2.0));
      c.quadraticCurveTo(hx - 134, hy - 92, hx - 86, hy - 108);
      c.quadraticCurveTo(hx - 120, hy - 154, hx - 134, hy - 194 + sway(3, 2.0));
      c.quadraticCurveTo(hx - 74, hy - 166, hx - 28, hy - 160);
      c.quadraticCurveTo(hx - 40, hy - 210, hx - 32, hy - 240 + sway(4, 2.0));
      c.quadraticCurveTo(hx + 14, hy - 188, hx + 48, hy - 158);
      c.quadraticCurveTo(hx + 98, hy - 150, hx + 120, hy - 92);
      c.quadraticCurveTo(hx + 106, hy - 28, hx + 74, hy + 30);
      c.quadraticCurveTo(hx + 28, hy + 86, hx - 40, hy + 80);
      c.closePath();
    };
    frontHairPath(ctx);
    ctx.fillStyle = hairBase;
    ctx.fill();

    // Clip inside full hair silhouette for cool sheen arcs, thin yellow streak & thin edge rim
    ctx.save();
    backHairPath(ctx);
    ctx.clip();

    // Cool blue-grey sheen arcs on crown (val.mjs drawHairBand)
    ctx.strokeStyle = hexToRgba(hairHi, 0.45);
    ctx.lineWidth = 8.5;
    ctx.lineCap = 'round';
    for (const [a0, a1] of [[1.15, 1.32], [1.38, 1.56], [1.62, 1.76]]) {
      ctx.beginPath();
      ctx.ellipse(hx + 6, hy - 62, 108, 92, 0, Math.PI * a0, Math.PI * a1);
      ctx.stroke();
    }

    // Thin crisp YELLOW/AMBER streak in the left-swept spikes (matching S06_f35.png)
    ctx.fillStyle = hairYellow;
    ctx.beginPath();
    ctx.moveTo(hx - 132, hy - 62);
    ctx.quadraticCurveTo(hx - 178, hy - 74, hx - 216, hy - 94 + sway(2));
    ctx.quadraticCurveTo(hx - 176, hy - 80, hx - 130, hy - 70);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(hx - 138, hy + 2);
    ctx.quadraticCurveTo(hx - 184, hy + 16, hx - 222, hy + 24 + sway(1));
    ctx.quadraticCurveTo(hx - 184, hy + 10, hx - 138, hy - 6);
    ctx.closePath();
    ctx.fill();

    // Thin warm lamp rim on ONLY the very top-right outer edge (no brown wash!)
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.72);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(hx + 56, hy - 262 + sway(5));
    ctx.quadraticCurveTo(hx + 84, hy - 196, hx + 130, hy - 68);
    ctx.stroke();
    ctx.restore();

    // Inner anime hair clump lines
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    for (const [x0, y0, cx1, cy1, x1, y1] of [
      [hx - 114, hy - 106, hx - 60, hy - 68, hx - 40, hy - 16],
      [hx - 60, hy - 162, hx - 12, hy - 110, hx + 2, hy - 44],
      [hx + 18, hy - 182, hx + 48, hy - 120, hx + 44, hy - 50],
      [hx + 36, hy + 86, hx + 30, hy + 40, hx + 32, hy + 8],
      [hx - 28, hy + 104, hx - 30, hy + 56, hx - 20, hy + 18],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx1, cy1, x1, y1);
      ctx.stroke();
    }

    // Crisp outer ink outline for hair
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    backHairPath(ctx);
    ctx.stroke();

    // Messy fringe / sideburn spikes sweeping forward along his right temple
    const fringePath = (c) => {
      c.beginPath();
      c.moveTo(hx + 80, hy - 146);
      c.quadraticCurveTo(hx + 144, hy - 118, hx + 174, hy - 52 + sway(10, 1.5));
      c.quadraticCurveTo(hx + 144, hy - 68, hx + 128, hy - 72);
      c.quadraticCurveTo(hx + 146, hy - 34, hx + 148, hy + 6 + sway(11, 1.5));
      c.quadraticCurveTo(hx + 118, hy - 22, hx + 106, hy - 40);
      c.quadraticCurveTo(hx + 96, hy - 86, hx + 80, hy - 146);
      c.closePath();
    };
    fringePath(ctx);
    ctx.fillStyle = hairBase;
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 6.5;
    ctx.lineJoin = 'round';
    fringePath(ctx);
    ctx.stroke();
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;

  // Contract: FOLLOW 35mm handheld 4.0 px @ 1.15 Hz + slow push-in 1.00 -> 1.13
  const t01 = clamp01(f / (meta.frames - 1));
  const hh = handheldShake(t, 4.0, 1.15, seed);
  const tugJolt = kit.impact.impactShake(f, { at: 20, ampPx: 4.5, decayFrames: 6, freqHz: 12, seed: seed + 9 });
  const cam = {
    x: hh.x + tugJolt.x,
    y: hh.y + tugJolt.y,
    zoom: lerp(1.0, 1.13, motion.easeInOut(t01)),
    shakeX: 0,
    shakeY: 0,
    dutchDeg: 0,
  };

  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Acting: f0-f14 Ser leans in & clamps sleeve; f15-f44 tugs back on "mat!" (overshoot + settle);
  // f55-f82 small pleading head shake on "poora block"
  const gripTightness = f2 <= 12 ? lerp(0.65, 1.0, clamp01(f2 / 12)) : 1.0;
  const tugIn = f2 >= 15 ? motion.overshoot(clamp01((f2 - 15) / 14), 1.45) : 0;
  const tugSettle = f2 >= 29 ? clamp01((f2 - 29) / 28) : 0;
  const tugAmt = tugIn * (1 - 0.55 * ease(tugSettle, 'easeOutQuad'));

  const serPullX = tugAmt * 32;
  const serLeanRad = lerp(0.04, -0.055, tugAmt);
  const valPullX = tugAmt * 16;
  const valTiltRad = tugAmt * 0.032;

  const serBr = organicBreath(motion, t2, { rate: 0.46, amp: 1.8, lagFrames: 3 });
  const valBr = organicBreath(motion, t2, { rate: 0.25, amp: 1.1, lagFrames: 3 });
  const serSw = motion.sway(t2, seed + 1, 0.85);
  const serDrift = microHeadDrift(t, seed + 10, 0.75);
  const mouth = sampleSerMouth(f, env);

  // Small pleading head shake on "poora block" (f54..f82)
  const shakeEnv = f >= 54 && f <= 82 ? Math.sin(((f - 54) / 28) * Math.PI) : 0;
  const headShakeTurn = Math.sin((f - 54) * 0.52) * 0.14 * shakeEnv;
  const serBlink = f >= 66 && f <= 69 ? Math.sin(((f - 66) / 3) * Math.PI) : 0;
  const serHeadTilt = lerp(-0.03, 0.04, tugAmt) + shakeEnv * 0.04;

  const serSub = env.layer('ser_subject');
  const serCtx = serSub.getContext('2d');
  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  // Arm & grip anchor coordinates (in 1080x1920 camera space)
  const serBaseX = 738 + serPullX * 0.65 + serSw.x + serDrift.x * 0.6;
  const serBaseY = 3850 + serBr.shoulderY + serSw.y;
  const serOpts = {
    x: 0,
    y: serBaseY,
    scale: 8.3,
    view: '3/4',
    state: 'default',
    pose: 'stand_idle',
    expression: 'fear',
    blink: serBlink,
    headTurn: serDrift.turn + headShakeTurn,
    headTilt: serHeadTilt + serDrift.tilt,
    gazeX: -0.32,
    gazeY: -0.04,
    viseme: mouth.talking ? 'O' : undefined,
    mouthOpen: mouth.talking ? mouth.open : 0,
    t: t2,
    seed: seed + 2,
    light: LIGHT_SER_OTS,
    physics: {
      t: t2,
      vel: { x: serPullX * 0.08, y: 0 },
      wind: { dir: 1, strength: 0.28 },
      seed: seed + 2,
    },
  };

  // Compute Ser's face anchors for wet tear glints
  const serAnchorsLocal = serChar.getAnchors(serOpts);

  // Val foreground OTS base & grip target on Val's upper arm/sleeve
  const valX = 95 + valPullX;
  const valY = 925 + valBr.shoulderY;
  const gripX = 352 + valPullX * 0.9 + serPullX * 0.22;
  const gripY = 1400 + valBr.shoulderY * 0.8 + serSw.y * 0.3;

  // Ser's shoulders -> elbows -> wrists (real bent arms, elbows below hands)
  const shNear = [serBaseX - 126, 1362 + serBr.shoulderY];
  const elNear = [lerp(shNear[0], gripX, 0.44) + 22, 1562 + serBr.shoulderY * 0.5];
  const wrNear = [gripX + 46, gripY - 8];
  const palmNear = [gripX + 22, gripY - 20];

  const shFar = [serBaseX + 122, 1368 + serBr.shoulderY];
  const elFar = [serBaseX - 58, 1602 + serBr.shoulderY * 0.5];
  const wrFar = [gripX + 54, gripY + 74];
  const palmFar = [gripX + 26, gripY + 62];

  withLogical1080(ctx, env, () => {
    // 1. Soft DOF-blurred shop interior wall (calendar, shelves, poster)
    drawShopBgDepth(ctx, { state: 'shutter_slit_cold', cam, t, seed }, null, { blur: 0.58, bgZoom: 1.28, darken: 0.28 });

    // Warm shop lamp glow from above/behind
    withCleanCtx(ctx, () => {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 560, 160, 620, PALETTE.HEAT_AMBER, 0.22);
      drawGlow(ctx, 540, 220, 320, PALETTE.HEAT_WHITE_HOT, 0.14);
    });

    drawSceneCharacterLight(ctx, {
      x: 640,
      y: 960,
      keyColor: PALETTE.HEAT_AMBER,
      keySide: 'right',
      rimColor: PALETTE.HEAT_WHITE_HOT,
      keyAlpha: 0.20,
      rimAlpha: 0.16,
      aoAlpha: 0.44,
    });

    // 2. Ser midground layer (head, ponytail, neck, torso; hanging stand_idle arms clipped out)
    serCtx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) serCtx.scale(env.scale, env.scale);
    withCameraTransform(serCtx, W, H, cam, () => {
      withCleanCtx(serCtx, () => {
        // Clip out default hanging arms below armpits while keeping full head, ponytail & torso
        serCtx.beginPath();
        serCtx.moveTo(serBaseX - 420, 300);
        serCtx.lineTo(serBaseX + 420, 300);
        serCtx.lineTo(serBaseX + 420, 1345);
        serCtx.lineTo(serBaseX + 146, 1368);
        serCtx.lineTo(serBaseX + 114, 1435);
        serCtx.lineTo(serBaseX + 114, 2000);
        serCtx.lineTo(serBaseX - 104, 2000);
        serCtx.lineTo(serBaseX - 104, 1435);
        serCtx.lineTo(serBaseX - 142, 1368);
        serCtx.lineTo(serBaseX - 420, 1345);
        serCtx.closePath();
        serCtx.clip();

        serCtx.translate(serBaseX, 1180);
        serCtx.rotate(serLeanRad);
        serCtx.translate(0, -1180);
        serCtx.scale(-1, 1);
        serChar.draw(serCtx, serOpts);

        // Pleading lifted/pinched inner brows + subtle wet tear glint under both wide eyes
        const eyeL = [-serAnchorsLocal.eyeL[0], serAnchorsLocal.eyeL[1]];
        const eyeR = [-serAnchorsLocal.eyeR[0], serAnchorsLocal.eyeR[1]];
        serCtx.strokeStyle = PALETTE.HAIR_SER;
        serCtx.lineCap = 'round';
        serCtx.lineWidth = 6.5;
        // Inner brows lifted & pinched upward toward nose bridge
        serCtx.beginPath();
        serCtx.moveTo(eyeL[0] - 24, eyeL[1] - 40);
        serCtx.quadraticCurveTo(eyeL[0] - 6, eyeL[1] - 32, eyeL[0] + 18, eyeL[1] - 26);
        serCtx.moveTo(eyeR[0] + 22, eyeR[1] - 38);
        serCtx.quadraticCurveTo(eyeR[0] + 4, eyeR[1] - 30, eyeR[0] - 18, eyeR[1] - 24);
        serCtx.stroke();

        const shimmer = 0.72 + 0.28 * Math.sin(t * 7.5);
        for (const [ex, ey] of [eyeL, eyeR]) {
          serCtx.fillStyle = hexToRgba(PALETTE.SLIT_WHITE, 0.78 * shimmer);
          serCtx.beginPath();
          serCtx.ellipse(ex, ey + 20, 12, 4.5, 0, 0, Math.PI * 2);
          serCtx.fill();
          serCtx.fillStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.52 * shimmer);
          serCtx.beginPath();
          serCtx.ellipse(ex + 3, ey + 34, 4.5, 11, 0.1, 0, Math.PI * 2);
          serCtx.fill();
        }
      });
    });
    serCtx.restore();
    if (typeof serSub.data === 'function') serSub.data();

    // 3. Foreground + arms layer:
    //    (a) Ser's far arm behind Val's sleeve
    //    (b) Val's foreground OTS head, shoulder, and sleeve
    //    (c) Ser's near arm + BOTH gripping hands & curled fingers ON TOP of Val's sleeve
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      // (a) Ser's far arm reaching from her right shoulder
      drawSerArmLimbs(sctx, shFar, elFar, wrFar, false);

      // (b) Val's foreground OTS figure (drawn before Ser's fingers so her fingers wrap on top)
      drawValOtsForeground(sctx, valX, valY, valTiltRad, gripY, gripTightness, t2);

      // (c) Ser's near arm reaching from her left shoulder + both hands wrapping Val's sleeve
      drawSerArmLimbs(sctx, shNear, elNear, wrNear, true);
      drawSerGrippingHand(sctx, wrFar, palmFar, 0.08, gripTightness, false);
      drawSerGrippingHand(sctx, wrNear, palmNear, -0.06, gripTightness, true);
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(serSub, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Soft warm hair rim accent from overhead shop lamp
    withCameraTransform(ctx, W, H, cam, () => {
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, 210, 620, 170, PALETTE.HEAT_AMBER, 0.14);
        drawGlow(ctx, 730, 640, 190, PALETTE.HEAT_AMBER, 0.14);
      });
    });
  });
}
