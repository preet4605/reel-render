/**
 * S21 · 0:48.1–0:50.9 (84 f) · MS · Kael Hoisted (Held Breath)
 * Massive black-armored grunt grabs Kael by the collar and hoists him off the
 * flooded street; Kael kicks weakly, clutching the armored wrist, orange burn
 * glowing through rain.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawSafeText,
  drawSoftShadow,
  ensureFontsLoaded,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import {
  ease,
  handheldShake,
  sway,
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';

export const meta = {
  id: 'S21',
  frames: 99,
  satsuei: 'alley_rain',
  satsueiOverrides: {},
  captions: [
    { t0: 12 / 30, t1: 68 / 30, text: 'Fuse kheencho! Wipe mat karo!' },
  ],
};

const W = 1080;
const H = 1920;

const LIGHT_ALLEY_HOIST = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [-0.45, -0.82],
  keyIntensity: 0.78,
  rim: PALETTE.HEAT_ORANGE,
  rimSide: 'right',
  rimIntensity: 0.58,
  ambient: 0.24,
});

function getKaelMouth(env, f) {
  // Voice EP01_L09: f12..f68, choked sob break f42..f48
  if (f < 12 || f > 68) return 'closed';
  if (f >= 42 && f <= 48) return 'O';
  try {
    const res = env.lipsync?.mouthAt?.(env.globalT, 'KAEL');
    if (res && res.shape && res.shape !== 'closed') return res.shape;
  } catch {
    // Fallback below when WAVs are absent or being re-recorded
  }
  const shapes = ['A', 'O', 'E', 'A', 'M'];
  const idx = Math.floor((f - 12) / 3) % shapes.length;
  return shapes[idx];
}

function drawCapsuleLimb(ctx, ax, ay, bx, by, rA, rB, fill, shadow, rimColor, outline = PALETTE.INK_BLACK, lw = 5) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);
  const nx = -dy / len;
  const ny = dx / len;

  const traceCapsule = (ox = 0, oy = 0) => {
    ctx.beginPath();
    ctx.moveTo(ax + ox + nx * rA, ay + oy + ny * rA);
    ctx.lineTo(bx + ox + nx * rB, by + oy + ny * rB);
    ctx.arc(bx + ox, by + oy, rB, ang + Math.PI / 2, ang - Math.PI / 2, true);
    ctx.lineTo(ax + ox - nx * rA, ay + oy - ny * rA);
    ctx.arc(ax + ox, ay + oy, rA, ang - Math.PI / 2, ang + Math.PI / 2, true);
    ctx.closePath();
  };

  withCleanCtx(ctx, () => {
    traceCapsule(0, 0);
    ctx.fillStyle = fill;
    ctx.fill();

    // Cel shadow along lower-left side
    ctx.save();
    ctx.clip();
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.rect(Math.min(ax, bx) - 80, Math.min(ay, by) - 80, Math.abs(dx) + 160, Math.abs(dy) + 160);
    ctx.moveTo(ax + nx * rA - 8, ay + ny * rA - 5);
    ctx.lineTo(bx + nx * rB - 8, by + ny * rB - 5);
    ctx.arc(bx - 8, by - 5, rB, ang + Math.PI / 2, ang - Math.PI / 2, true);
    ctx.lineTo(ax - nx * rA - 8, ay - ny * rA - 5);
    ctx.arc(ax - 8, ay - 5, rA, ang - Math.PI / 2, ang + Math.PI / 2, true);
    ctx.fill('evenodd');

    if (rimColor) {
      ctx.strokeStyle = hexToRgba(rimColor, 0.55);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(ax + nx * (rA - 2), ay + ny * (rA - 2));
      ctx.lineTo(bx + nx * (rB - 2), by + ny * (rB - 2));
      ctx.stroke();
    }
    ctx.restore();

    traceCapsule(0, 0);
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  });
}

function drawGruntBody(ctx, x, groundY, leanX, shoulderDrop, elbowPos, wristPos, t) {
  const hipY = groundY - 560;
  const shY = groundY - 940 + shoulderDrop;
  const headX = x + 16 + leanX * 1.1;
  const headY = groundY - 1085 + shoulderDrop;

  const armor = PALETTE.GRUNT_ARMOR;
  const shadow = PALETTE.GRUNT_ARMOR_SHADOW;
  const rim = PALETTE.HEAT_ORANGE;

  withCleanCtx(ctx, () => {
    // Back (left) leg
    drawCapsuleLimb(ctx, x - 62, hipY, x - 92, groundY - 270, 44, 34, shadow, PALETTE.ECLIPSE_BLACK, null);
    drawCapsuleLimb(ctx, x - 92, groundY - 270, x - 98, groundY - 18, 34, 28, shadow, PALETTE.ECLIPSE_BLACK, null);
    // Back boot
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.beginPath();
    ctx.roundRect(x - 142, groundY - 48, 92, 54, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ECLIPSE_BLACK;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Back (left) arm braced down/back
    drawCapsuleLimb(ctx, x - 118 + leanX * 0.6, shY + 18, x - 148 + leanX * 0.4, shY + 190, 32, 26, shadow, PALETTE.ECLIPSE_BLACK, null);
    drawCapsuleLimb(ctx, x - 148 + leanX * 0.4, shY + 190, x - 122 + leanX * 0.3, shY + 355, 25, 22, shadow, PALETTE.ECLIPSE_BLACK, null);

    // Front (right) leg planted forward for leverage
    drawCapsuleLimb(ctx, x + 52, hipY, x + 76, groundY - 265, 48, 36, armor, shadow, rim);
    drawCapsuleLimb(ctx, x + 76, groundY - 265, x + 64, groundY - 16, 36, 30, armor, shadow, rim);
    // Knee pad
    ctx.fillStyle = PALETTE.SHOP_STEEL;
    ctx.beginPath();
    ctx.roundRect(x + 42, groundY - 302, 66, 68, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 5;
    ctx.stroke();
    // Front boot
    ctx.fillStyle = armor;
    ctx.beginPath();
    ctx.roundRect(x + 24, groundY - 48, 112, 56, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Broad masculine V-torso leaning in toward Kael
    ctx.beginPath();
    ctx.moveTo(x - 138 + leanX, shY - 18);
    ctx.lineTo(x + 148 + leanX, shY - 22);
    ctx.lineTo(x + 92 + leanX * 0.35, hipY + 14);
    ctx.lineTo(x - 88 + leanX * 0.35, hipY + 14);
    ctx.closePath();
    ctx.fillStyle = armor;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = shadow;
    ctx.fillRect(x - 160, shY - 40, 175, 460);
    ctx.strokeStyle = hexToRgba(rim, 0.52);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x + 146 + leanX, shY - 20);
    ctx.lineTo(x + 90 + leanX * 0.35, hipY + 12);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 6;
    ctx.stroke();

    // Heavy chest armor plate & shoulder pauldrons
    ctx.fillStyle = PALETTE.SHOP_STEEL;
    ctx.beginPath();
    ctx.roundRect(x - 96 + leanX * 0.85, shY + 12, 204, 155, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Left & right massive pauldrons
    for (const [px, pw] of [[x - 154 + leanX, 74], [x + 88 + leanX, 82]]) {
      ctx.fillStyle = armor;
      ctx.beginPath();
      ctx.roundRect(px, shY - 34, pw, 86, 18);
      ctx.fill();
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 5;
      ctx.stroke();
    }

    // Utility belt
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.beginPath();
    ctx.roundRect(x - 94 + leanX * 0.35, hipY - 24, 192, 46, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.SHOP_STEEL_LIGHT;
    ctx.fillRect(x + 4 + leanX * 0.35, hipY - 16, 36, 30);

    // Armored neck connecting torso to helmet
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.beginPath();
    ctx.roundRect(headX - 30, headY + 38, 60, shY - headY - 24, 10);
    ctx.fill();

    // Visored Helmet
    ctx.fillStyle = armor;
    ctx.beginPath();
    ctx.roundRect(headX - 66, headY - 82, 134, 148, 32);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 6;
    ctx.stroke();

    // Helmet antenna
    ctx.strokeStyle = PALETTE.SHOP_STEEL_LIGHT;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(headX - 62, headY - 30);
    ctx.lineTo(headX - 72, headY - 128);
    ctx.stroke();
    ctx.fillStyle = PALETTE.HEAT_AMBER;
    ctx.beginPath();
    ctx.arc(headX - 72, headY - 128, 6, 0, Math.PI * 2);
    ctx.fill();

    // Flat horizontal visor bar with paired amber dots
    ctx.fillStyle = PALETTE.ECLIPSE_BLACK;
    ctx.beginPath();
    ctx.roundRect(headX - 38, headY - 24, 96, 34, 8);
    ctx.fill();
    const eyePulse = 0.88 + 0.12 * Math.sin(t * 7);
    drawGlow(ctx, headX - 6, headY - 7, 22, PALETTE.HEAT_AMBER, 0.45 * eyePulse);
    drawGlow(ctx, headX + 34, headY - 7, 22, PALETTE.HEAT_AMBER, 0.45 * eyePulse);
    ctx.fillStyle = PALETTE.HEAT_AMBER;
    ctx.beginPath();
    ctx.arc(headX - 6, headY - 7, 7, 0, Math.PI * 2);
    ctx.arc(headX + 34, headY - 7, 7, 0, Math.PI * 2);
    ctx.fill();

    // Right arm extending to Kael's collar (upper arm + forearm up to wrist)
    const rShX = x + 128 + leanX;
    const rShY = shY + 14;
    drawCapsuleLimb(ctx, rShX, rShY, elbowPos.x, elbowPos.y, 35, 29, armor, shadow, rim);
    drawCapsuleLimb(ctx, elbowPos.x, elbowPos.y, wristPos.x, wristPos.y, 29, 25, armor, shadow, rim);
  });
}

function drawGruntGauntletOverCollar(ctx, wristPos, collarPos) {
  const ang = Math.atan2(collarPos.y - wristPos.y, collarPos.x - wristPos.x);
  withCleanCtx(ctx, () => {
    ctx.translate(collarPos.x, collarPos.y);
    ctx.rotate(ang);

    // Heavy armored gauntlet cuff & fist clamping the collar
    ctx.fillStyle = PALETTE.GRUNT_ARMOR;
    ctx.beginPath();
    ctx.roundRect(-42, -28, 66, 56, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Knuckle plates & curled fingers gripping over the yellow/dark collar
    ctx.fillStyle = PALETTE.SHOP_STEEL;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.roundRect(-2 + i * 2, -24 + i * 12, 28, 11, 5);
      ctx.fill();
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }

    // Thumb clamping from top
    ctx.fillStyle = PALETTE.GRUNT_ARMOR;
    ctx.beginPath();
    ctx.roundRect(-14, -34, 30, 16, 7);
    ctx.fill();
    ctx.stroke();
  });
}

function drawKaelHoisted(ctx, collarPos, wristPos, swayAngle, kickL, kickR, headTiltBack, mouth, blink, t) {
  withCleanCtx(ctx, () => {
    // Pivot Kael from the collar grab point so his body swings like a pendulum
    ctx.translate(collarPos.x, collarPos.y);
    ctx.rotate(swayAngle);

    // Local coordinates relative to collar (collar is at [0, 0])
    const neckX = 8;
    const neckY = 12;
    const shLX = -44;
    const shLY = 42;
    const shRX = 52;
    const shRY = 46;
    const hipY = 258;
    const hipLX = -22;
    const hipRX = 26;

    // Legs kicking weakly (thigh -> knee -> shin -> boot)
    const thighLen = 138;
    const shinLen = 136;

    const lThighA = Math.PI * 0.5 + kickL.hip;
    const lKnX = hipLX + Math.cos(lThighA) * thighLen;
    const lKnY = hipY + Math.sin(lThighA) * thighLen;
    const lShinA = lThighA + kickL.knee;
    const lFtX = lKnX + Math.cos(lShinA) * shinLen;
    const lFtY = lKnY + Math.sin(lShinA) * shinLen;

    const rThighA = Math.PI * 0.5 + kickR.hip;
    const rKnX = hipRX + Math.cos(rThighA) * thighLen;
    const rKnY = hipY + Math.sin(rThighA) * thighLen;
    const rShinA = rThighA + kickR.knee;
    const rFtX = rKnX + Math.cos(rShinA) * shinLen;
    const rFtY = rKnY + Math.sin(rShinA) * shinLen;

    // Draw legs (real teen volume: baggy cargo shorts, visible knees, calves with muscle, matching sneakers)
    for (const [hx, kx, ky, fx, fy, isFront] of [
      [hipLX, lKnX, lKnY, lFtX, lFtY, false],
      [hipRX, rKnX, rKnY, rFtX, rFtY, true],
    ]) {
      const pant = isFront ? PALETTE.VAL_HOODIE : PALETTE.VAL_HOODIE_SHADOW;
      const shortX = lerp(hx, kx, 0.86);
      const shortY = lerp(hipY, ky, 0.86);
      // Calf with gastrocnemius volume
      drawCapsuleLimb(ctx, kx, ky, fx, fy, 18, 13, PALETTE.SKIN_KAEL, PALETTE.SKIN_KAEL_SHADOW, null, PALETTE.INK_BLACK, 4.5);
      // Crew sock
      const sockX = lerp(kx, fx, 0.72);
      const sockY = lerp(ky, fy, 0.72);
      drawCapsuleLimb(ctx, sockX, sockY, fx, fy, 14.5, 13.5, isFront ? PALETTE.SYSTEM_SILVER : PALETTE.LAB_SHADOW, PALETTE.INK_BLACK, null, PALETTE.INK_BLACK, 4);
      // Visible teen knee
      ctx.fillStyle = PALETTE.SKIN_KAEL;
      ctx.beginPath();
      ctx.ellipse(kx, ky, 16, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 4.5;
      ctx.stroke();
      // Baggy cargo shorts (~0.5x head width)
      drawCapsuleLimb(ctx, hx, hipY, shortX, shortY, 29, 24, pant, PALETTE.INK_BLACK, null, PALETTE.INK_BLACK, 4.5);

      // Muddy sneaker/boot sized to match
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(isFront ? kickR.knee * 0.4 : kickL.knee * 0.4);
      ctx.fillStyle = PALETTE.SHOP_RUST;
      ctx.beginPath();
      ctx.roundRect(-38, -14, 64, 32, 10);
      ctx.fill();
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.fillStyle = PALETTE.SYSTEM_SILVER;
      ctx.fillRect(-34, 9, 56, 8);
      ctx.restore();
    }

    // Yellow raincoat poncho (swaying slightly with body)
    const hemSwing = swayAngle * -95 + Math.sin(t * 5.2) * 8;
    ctx.beginPath();
    ctx.moveTo(shLX - 18, shLY - 8);
    ctx.lineTo(shRX + 22, shRY - 6);
    ctx.lineTo(shRX + 54 + hemSwing * 0.5, hipY + 46);
    ctx.lineTo(24 + hemSwing, hipY + 74);
    ctx.lineTo(-4 + hemSwing, hipY + 44);
    ctx.lineTo(-34 + hemSwing, hipY + 76);
    ctx.lineTo(shLX - 44 + hemSwing * 0.5, hipY + 48);
    ctx.closePath();
    ctx.fillStyle = PALETTE.KAEL_PONCHO;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = PALETTE.KAEL_PONCHO_SHADOW;
    ctx.fillRect(-130, 0, 125, 360);
    ctx.restore();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Dark collar pulled up tight around neck
    ctx.fillStyle = PALETTE.VAL_HOODIE_SHADOW;
    ctx.beginPath();
    ctx.roundRect(-38, -14, 84, 34, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Courier satchel strap & pouch
    ctx.strokeStyle = PALETTE.SHOP_RUST;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(shRX - 10, shRY);
    ctx.lineTo(-44 + hemSwing * 0.3, hipY - 12);
    ctx.stroke();
    ctx.fillStyle = PALETTE.COPPER_COLD;
    ctx.beginPath();
    ctx.roundRect(-64 + hemSwing * 0.3, hipY - 22, 48, 42, 7);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Orange burn glow at neck port
    const burnPulse = 0.78 + 0.22 * Math.sin(t * 14.0);
    drawGlow(ctx, neckX - 10, neckY + 10, 88, PALETTE.HEAT_ORANGE, 0.72 * burnPulse);
    drawGlow(ctx, neckX - 10, neckY + 10, 34, PALETTE.HEAT_WHITE_HOT, 0.45 * burnPulse);

    // Head tilted back in held-breath terror (clear above the collar grip)
    ctx.save();
    ctx.translate(neckX + 10, neckY - 24);
    ctx.rotate(headTiltBack);

    // Yellow hood back
    ctx.fillStyle = PALETTE.KAEL_PONCHO;
    ctx.beginPath();
    ctx.arc(4, -56, 66, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Face
    ctx.fillStyle = PALETTE.SKIN_KAEL;
    ctx.beginPath();
    ctx.ellipse(-6, -54, 48, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Messy white-silver bangs
    ctx.fillStyle = PALETTE.HAIR_KAEL;
    ctx.beginPath();
    ctx.moveTo(-52, -74);
    ctx.lineTo(-34, -104);
    ctx.lineTo(-10, -82);
    ctx.lineTo(14, -106);
    ctx.lineTo(38, -76);
    ctx.lineTo(26, -58);
    ctx.lineTo(4, -68);
    ctx.lineTo(-16, -56);
    ctx.lineTo(-36, -68);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Eyes (wide terrified or squeezed in pain)
    if (blink) {
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-34, -56);
      ctx.lineTo(-16, -56);
      ctx.moveTo(4, -56);
      ctx.lineTo(22, -56);
      ctx.stroke();
    } else {
      for (const ex of [-25, 11]) {
        ctx.fillStyle = PALETTE.PURE_WHITE;
        ctx.beginPath();
        ctx.ellipse(ex, -56, 11, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = PALETTE.INK_BLACK;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = PALETTE.INK_BLACK;
        ctx.beginPath();
        ctx.arc(ex - 2, -58, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Mouth (lipsynced)
    ctx.fillStyle = PALETTE.WARDEN_CRIMSON;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 3;
    if (mouth === 'closed' || mouth === 'M') {
      ctx.beginPath();
      ctx.moveTo(-18, -26);
      ctx.lineTo(2, -24);
      ctx.stroke();
    } else if (mouth === 'O') {
      ctx.beginPath();
      ctx.ellipse(-8, -24, 9, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(-8, -24, 14, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Compute Grunt's wrist in Kael's local rotated space so BOTH hands grip the wrist!
    const dxW = wristPos.x - collarPos.x;
    const dyW = wristPos.y - collarPos.y;
    const cosA = Math.cos(-swayAngle);
    const sinA = Math.sin(-swayAngle);
    const lwX = dxW * cosA - dyW * sinA;
    const lwY = dxW * sinA + dyW * cosA;

    // Left arm (bandaged forearm) reaching up to grip the grunt's wrist
    const lElX = (shLX + lwX) * 0.5 - 32;
    const lElY = (shLY + lwY) * 0.5 + 26;
    drawCapsuleLimb(ctx, shLX, shLY, lElX, lElY, 17, 14, PALETTE.KAEL_PONCHO, PALETTE.KAEL_PONCHO_SHADOW, null, PALETTE.INK_BLACK, 4);
    drawCapsuleLimb(ctx, lElX, lElY, lwX - 8, lwY + 6, 14, 12, PALETTE.SYSTEM_SILVER, PALETTE.LAB_SHADOW, null, PALETTE.INK_BLACK, 4);

    // Right arm reaching up to grip the grunt's wrist
    const rElX = (shRX + lwX) * 0.5 + 34;
    const rElY = (shRY + lwY) * 0.5 + 28;
    drawCapsuleLimb(ctx, shRX, shRY, rElX, rElY, 17, 14, PALETTE.KAEL_PONCHO, PALETTE.KAEL_PONCHO_SHADOW, null, PALETTE.INK_BLACK, 4);
    drawCapsuleLimb(ctx, rElX, rElY, lwX + 6, lwY - 4, 14, 12, PALETTE.SKIN_KAEL, PALETTE.SKIN_KAEL_SHADOW, null, PALETTE.INK_BLACK, 4);

    // Both hands wrapped around the grunt's wrist
    for (const [hx, hy] of [[lwX - 8, lwY + 6], [lwX + 6, lwY - 4]]) {
      ctx.fillStyle = PALETTE.SKIN_KAEL;
      ctx.beginPath();
      ctx.ellipse(hx, hy, 17, 13, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  });
}

function drawRuleCard(ctx, f) {
  if (f < 60 || f > 98) return;
  ensureFontsLoaded();
  const alpha = clamp01((f - 60) / 6);
  if (alpha <= 0.01) return;

  withCleanCtx(ctx, () => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.84);
    ctx.fillRect(54, 152, 870, 62);
    ctx.fillStyle = PALETTE.ALERT_RED;
    ctx.fillRect(54, 152, 8, 62);

    drawSafeText(ctx, 'WIPE = PORT DELETED · REMOTELY', 80, 194, {
      s: 1,
      size: 27,
      bold: true,
      color: PALETTE.SYSTEM_WHITE,
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: 4,
      align: 'left',
      baseline: 'alphabetic',
    });
  });
}

export function draw(ctx, f, env) {
  const t = env.t;
  const seed = env.seed ?? 2101;
  const { kit, motion } = env;

  // Continuous 10% camera push-in + subtle handheld + hoist tilt-up (no frozen frames)
  const shake = handheldShake(t, 4.0, 1.35, seed);
  const drift = sway(t, 4.5, 3.5, 0.35, seed + 7);
  const hoistU = ease(clamp01(f / 26), 'easeOutCubic');
  const tiltUpY = lerp(-90, -155, hoistU);
  const camZoom = lerp(1.16, 1.28, ease(clamp01(f / 98), 'easeInOutSine'));

  const cam = {
    x: shake.x + drift.x,
    y: tiltUpY + shake.y + drift.y,
    zoom: camZoom,
    dutchDeg: lerp(0, -1.1, hoistU),
  };

  // Hoist & pendulum sway:
  // Kael's feet lift clearly (30%+ of his height) off the flooded street,
  // with overshoot & damped pendulum settle + continuous tension micro-sway.
  const liftRaw = ease(clamp01(f / 24), 'easeOutBack');
  const kaelLiftY = lerp(135, 255, liftRaw) + Math.sin(t * 2.6) * 5;
  const swayAngle =
    Math.sin(Math.max(0, f - 6) * 0.17) * 0.13 * Math.exp(-Math.max(0, f - 6) * 0.022) +
    Math.sin(t * 2.4) * 0.022;

  // 3 weak kicks with follow-through across 99 frames (f8..f34, f36..f62, f64..f92)
  const kick1 = Math.sin(clamp01((f - 8) / 26) * Math.PI * 2) * 0.42;
  const kick2 = Math.sin(clamp01((f - 36) / 26) * Math.PI * 2) * 0.34;
  const kick3 = Math.sin(clamp01((f - 64) / 28) * Math.PI * 2) * 0.24;
  const kickAmp = kick1 + kick2 + kick3;
  const kickL = {
    hip: 0.18 + kickAmp * 0.85 + Math.sin(t * 4.5) * 0.04,
    knee: 0.32 - kickAmp * 0.65,
  };
  const kickR = {
    hip: -0.14 - kickAmp * 0.78 - Math.sin(t * 4.5) * 0.04,
    knee: 0.44 + kickAmp * 0.55,
  };

  // Head tilts back as he gasps/struggles
  const headTiltBack = lerp(0.08, 0.28, ease(clamp01(f / 30), 'easeOutCubic')) + Math.sin(t * 3.1) * 0.03;

  const br = motion.breath(t, { rate: 0.85, amp: 2.0 });
  const blk = motion.blink(t, seed + 19);

  // Grunt leans weight back as he hoists Kael high with a raised bent elbow
  const gruntX = 375;
  const groundY = 1720;
  const leanX = lerp(-4, -26, hoistU) + Math.sin(t * 1.8) * 2.5;
  const shoulderDrop = lerp(10, -14, hoistU) + br.shoulderY * 0.5;

  // Collar & wrist world coordinates (locked together)
  const collarPos = {
    x: 636 + Math.sin(swayAngle) * 18,
    y: groundY - 620 - kaelLiftY + br.shoulderY * 0.4,
  };
  const wristPos = {
    x: collarPos.x - 56,
    y: collarPos.y + 14,
  };
  const elbowPos = {
    x: lerp(gruntX + 128 + leanX, wristPos.x, 0.46) - 18,
    y: lerp(groundY - 940 + shoulderDrop + 14, wristPos.y, 0.46) + 74,
  };

  const mouth = getKaelMouth(env, f);

  withLogical1080(ctx, env, () => {
    withCameraTransform(ctx, W, H, cam, () => {
      // 1. Background (Rain Alley parallax layers)
      const alleyOpts = {
        width: W,
        height: H,
        view: 'establish',
        state: 'neon_rain',
        pose: 'cam_center',
        cam,
        t,
        seed,
        alley: { angle: 'low', signs: 'mods_magenta', neonPalette: 'magenta_cyan', clutter: 'barrels_right', streetDepth: 'normal' },
      };
      rainAlley.drawLayer(ctx, 'sky', alleyOpts);
      rainAlley.drawLayer(ctx, 'far', alleyOpts);
      rainAlley.drawLayer(ctx, 'mid', alleyOpts);

      // Wet street shadows (Grunt planted, Kael hovering above puddle)
      drawSoftShadow(ctx, gruntX + 10, groundY + 14, 185, 34, 0.62, PALETTE.INK_BLACK);
      drawSoftShadow(ctx, collarPos.x + 12, groundY + 18, 120, 26, 0.34, PALETTE.INK_BLACK);

      // 2. Physics env (back rain + splashes & ripples under Kael's hoisted boots)
      rainSystem.drawRainLayer(ctx, 'back', { x: 0, y: 0, w: W, h: H }, {
        state: 'falling_3layer',
        pose: 'heavy',
        t,
        seed,
        cam,
        groundY,
      });

      if (f < 30) {
        kit.physics.splash(ctx, {
          x: collarPos.x + 10,
          y: groundY + 8,
          frame: f,
          at: 4,
          size: 1.45,
          seed: seed + 3,
          color: PALETTE.RAIN_FROZEN,
        });
      }
      kit.physics.ripples(ctx, {
        x: collarPos.x + 10,
        y: groundY + 10,
        frame: f,
        at: 2,
        radius: 145,
        count: 5,
        seed: seed + 11,
        color: PALETTE.RAIN_STREAK,
      });

      // 3. Characters onto env.layer('subject')
      const subCanvas = env.layer('subject');
      const sctx = subCanvas.getContext('2d');
      withLogical1080(sctx, env, () => {
        withCameraTransform(sctx, W, H, cam, () => {
          // Grunt body + right arm reaching to wristPos
          drawGruntBody(sctx, gruntX, groundY, leanX, shoulderDrop, elbowPos, wristPos, t);

          // Kael hoisted, swaying, kicking, head tilted back, both hands gripping wristPos
          drawKaelHoisted(sctx, collarPos, wristPos, swayAngle, kickL, kickR, headTiltBack, mouth, blk, t);

          // Grunt's heavy gauntlet drawn OVER Kael's coat collar
          drawGruntGauntletOverCollar(sctx, wristPos, collarPos);
        });
      });

      // Composite subject layer onto main ctx
      withCleanCtx(ctx, () => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(subCanvas, 0, 0);
      });

      // Foreground alley & heavy rain streaks
      rainAlley.drawLayer(ctx, 'near', alleyOpts);
      rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
        state: 'falling_3layer',
        pose: 'heavy',
        t,
        seed: seed + 29,
        cam,
        groundY,
      });
      rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
        state: 'falling_3layer',
        pose: 'heavy',
        t,
        seed: seed + 41,
        cam,
        groundY,
      });
      rainAlley.drawLayer(ctx, 'fg', alleyOpts);
    });

    drawRuleCard(ctx, f);
  });
}
