/**
 * S23 · 0:52.5–0:55.7 (96 f) · LA Full-Body · Iden's Entrance (PEAK OPENS · 56.8%)
 * IDEN steps out of the mist — 190 cm, sterile white environmental armor (#F4F7FA)
 * with red stencils IV BIS / SN-114-K09, full-enclosure egg helmet with orange-to-red
 * ring visor (#FF3B1A). Around his boots, gravity ripples flatten rain and puddles
 * into a 1 m dry circle.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawSafeText,
  drawSoftShadow,
  ensureFontsLoaded,
  hashSeed,
  hexToRgba,
  lerp,
  mulberry32,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import * as steamFrost from '../../assets/fx/steam_and_frost.mjs';
import * as gravityDistortion from '../../assets/fx/gravity_distortion.mjs';
import * as gruntsChar from '../../assets/characters/grunts.mjs';
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S23',
  frames: 96,
  satsuei: 'iden_reveal',
  satsueiOverrides: {},
  captions: [],
};

const W = 1080;
const H = 1920;

const LIGHT_IDEN_REVEAL = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [0.0, -0.92],
  keyIntensity: 0.92,
  rim: PALETTE.WARDEN_RED,
  rimSide: 'both',
  rimIntensity: 0.42,
  ambient: 0.25,
});

function drawNameCard(ctx, f) {
  if (f < 50 || f > 90) return;
  const inU = clamp01((f - 50) / 8);
  const outU = clamp01((90 - f) / 8);
  const alpha = Math.min(inU, outU);
  if (alpha <= 0.01) return;

  ensureFontsLoaded();
  withCleanCtx(ctx, () => {
    ctx.globalAlpha = alpha;
    const x = 64;
    const y = 1380;
    const w = 520;
    const h = 112;

    ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.84);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();

    ctx.fillStyle = PALETTE.WARDEN_RED;
    ctx.fillRect(x, y, 8, h);

    ctx.strokeStyle = hexToRgba(PALETTE.SYSTEM_WHITE, 0.35);
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    drawSafeText(ctx, 'IDEN', x + 26, y + 44, {
      s: 1,
      size: 36,
      bold: true,
      color: PALETTE.SYSTEM_WHITE,
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: 4,
      align: 'left',
    });
    drawSafeText(ctx, 'R&D Warden · SN-114-K09', x + 26, y + 86, {
      s: 1,
      size: 22,
      bold: false,
      color: PALETTE.SYSTEM_SILVER,
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: 3,
      align: 'left',
    });
  });
}

function drawDryCircleFloor(ctx, cx, cy, radius, impactU) {
  withCleanCtx(ctx, () => {
    const grad = ctx.createRadialGradient(cx, cy, radius * 0.25, cx, cy, radius);
    grad.addColorStop(0, hexToRgba(PALETTE.INK_BLACK, 0.88));
    grad.addColorStop(0.84, hexToRgba(PALETTE.RAIN_BG, 0.78));
    grad.addColorStop(1, hexToRgba(PALETTE.RAIN_MID, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, radius, radius * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    if (impactU > 0.01) {
      ctx.strokeStyle = hexToRgba(PALETTE.SLIT_WHITE, 0.42 * impactU);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy, radius, radius * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
}

function drawPartingMist(ctx, f, t, seed) {
  const partU = ease(clamp01(f / 46), 'easeOutCubic');
  const fadeU = 1 - clamp01((f - 55) / 40) * 0.65;

  const rng = mulberry32(hashSeed(seed, 's23_part_mist'));
  withCleanCtx(ctx, () => {
    for (let i = 0; i < 20; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const spread = (120 + rng() * 240) + partU * (240 + rng() * 260);
      const px = 540 + side * spread + Math.sin(t * 1.4 + i) * 10;
      const py = 720 + rng() * 980;
      const rad = (85 + rng() * 120) * (1 - partU * 0.2);
      const alpha = (0.16 + rng() * 0.14) * fadeU * (1 - partU * 0.35);

      ctx.fillStyle = hexToRgba(PALETTE.SYSTEM_WHITE, alpha * 0.38);
      ctx.beginPath();
      ctx.arc(px, py, rad * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hexToRgba(PALETTE.PURE_WHITE, alpha * 0.22);
      ctx.beginPath();
      ctx.arc(px, py, rad * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function drawArmoredSegment(ctx, ax, ay, bx, by, rA, rB, fill, shadow, outline = PALETTE.INK_BLACK, lw = 5) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);
  const nx = -dy / len;
  const ny = dx / len;

  withCleanCtx(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(ax + nx * rA, ay + ny * rA);
    ctx.lineTo(bx + nx * rB, by + ny * rB);
    ctx.arc(bx, by, rB, ang + Math.PI / 2, ang - Math.PI / 2, true);
    ctx.lineTo(ax - nx * rA, ay - ny * rA);
    ctx.arc(ax, ay, rA, ang - Math.PI / 2, ang + Math.PI / 2, true);
    ctx.closePath();

    ctx.fillStyle = fill;
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = shadow;
    ctx.fillRect(Math.min(ax, bx) - 60, Math.min(ay, by) - 60, Math.abs(dx) * 0.55 + 60, Math.abs(dy) + 120);
    ctx.restore();

    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  });
}

function drawIdenWalking(ctx, state) {
  const {
    cx,
    groundY,
    scale,
    weightShiftX,
    pelvisBobY,
    shoulderSwing,
    headTurnU,
    visorLitU,
    capeBillow,
    lFoot,
    rFoot,
    lKnee,
    rKnee,
    t,
  } = state;

  withCleanCtx(ctx, () => {
    ctx.translate(cx, groundY);
    ctx.scale(scale, scale);

    // Logical rig coordinates (height ~425 units -> ~1170 px at scale 2.75)
    const pelX = weightShiftX;
    const pelY = -205 + pelvisBobY;
    const shY = -362 + pelvisBobY * 0.85;
    const shSpread = 56;
    const shLX = pelX - shSpread + shoulderSwing * 10;
    const shRX = pelX + shSpread + shoulderSwing * 10;
    const shLY = shY - shoulderSwing * 4;
    const shRY = shY + shoulderSwing * 4;

    // 1. Flowing Red/White Cape behind Iden with physics-like lag
    const capeTopX = shLX - 8;
    const capeTopY = shLY - 10;
    const flutter1 = Math.sin(t * 4.6) * 10 + capeBillow * 34;
    const flutter2 = Math.sin(t * 4.6 - 1.1) * 14 + capeBillow * 48;

    withCleanCtx(ctx, () => {
      // Inner crimson lining
      ctx.beginPath();
      ctx.moveTo(capeTopX, capeTopY);
      ctx.quadraticCurveTo(capeTopX - 44 - flutter1 * 0.5, -220, capeTopX - 68 - flutter2, -28);
      ctx.lineTo(pelX + 26 - flutter2 * 0.4, -44);
      ctx.lineTo(shRX - 10, shRY + 16);
      ctx.closePath();
      ctx.fillStyle = PALETTE.WARDEN_CRIMSON;
      ctx.fill();
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 4;
      ctx.stroke();

      // Outer white ceramic cape fold on left side
      ctx.beginPath();
      ctx.moveTo(capeTopX, capeTopY);
      ctx.quadraticCurveTo(capeTopX - 38 - flutter1 * 0.5, -215, capeTopX - 58 - flutter2, -24);
      ctx.lineTo(capeTopX - 28 - flutter2 * 0.7, -20);
      ctx.quadraticCurveTo(capeTopX - 18 - flutter1 * 0.3, -200, capeTopX + 12, capeTopY + 10);
      ctx.closePath();
      ctx.fillStyle = PALETTE.SYSTEM_WHITE;
      ctx.fill();
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 4;
      ctx.stroke();
    });

    // 2. Legs (back/trailing leg first, then front/stepping leg)
    const legs = [
      { hipX: pelX - 24, knee: lKnee, foot: lFoot, isFront: lFoot.y >= rFoot.y },
      { hipX: pelX + 24, knee: rKnee, foot: rFoot, isFront: rFoot.y > lFoot.y },
    ].sort((a, b) => (a.isFront ? 1 : -1));

    for (const leg of legs) {
      const thighFill = leg.isFront ? PALETTE.SYSTEM_WHITE : PALETTE.LAB_WHITE;
      const shinFill = leg.isFront ? PALETTE.SYSTEM_WHITE : PALETTE.LAB_WHITE;
      drawArmoredSegment(ctx, leg.hipX, pelY + 6, leg.knee.x, leg.knee.y, 19, 15, thighFill, PALETTE.LAB_SHADOW, PALETTE.INK_BLACK, 4);
      drawArmoredSegment(ctx, leg.knee.x, leg.knee.y, leg.foot.x, leg.foot.y - 12, 15, 12, shinFill, PALETTE.LAB_SHADOW, PALETTE.INK_BLACK, 4);

      // Red armor stripe on thigh & shin
      ctx.strokeStyle = PALETTE.WARDEN_RED;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(leg.hipX + (leg.isFront ? 5 : -5), pelY + 18);
      ctx.lineTo(leg.knee.x + (leg.isFront ? 4 : -4), leg.knee.y - 8);
      ctx.stroke();

      // Knee guard
      ctx.fillStyle = PALETTE.LAB_WHITE;
      ctx.beginPath();
      ctx.roundRect(leg.knee.x - 13, leg.knee.y - 14, 26, 28, 7);
      ctx.fill();
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Boot with heel-strike pitch
      ctx.save();
      ctx.translate(leg.foot.x, leg.foot.y);
      ctx.rotate(leg.foot.pitch || 0);
      ctx.fillStyle = PALETTE.SYSTEM_WHITE;
      ctx.beginPath();
      ctx.roundRect(-18, -18, 38, 22, 7);
      ctx.fill();
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = PALETTE.IDEN_UNDERSUIT;
      ctx.fillRect(-16, -2, 34, 6);
      ctx.restore();
    }

    // 3. Undersuit waist & belt
    ctx.fillStyle = PALETTE.IDEN_UNDERSUIT;
    ctx.beginPath();
    ctx.roundRect(pelX - 34, pelY - 46, 68, 60, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Tassets (hip armor plates)
    for (const side of [-1, 1]) {
      ctx.fillStyle = PALETTE.SYSTEM_WHITE;
      ctx.beginPath();
      ctx.roundRect(pelX + side * 26 - 14, pelY - 12, 28, 44, 6);
      ctx.fill();
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }

    // Belt + red center buckle
    ctx.fillStyle = PALETTE.IDEN_UNDERSUIT_SHADOW;
    ctx.beginPath();
    ctx.roundRect(pelX - 38, pelY - 18, 76, 16, 4);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.WARDEN_RED;
    ctx.beginPath();
    ctx.arc(pelX, pelY - 10, 5, 0, Math.PI * 2);
    ctx.fill();

    // 4. White Ceramic Chestplate (V-tapered)
    ctx.beginPath();
    ctx.moveTo(shLX - 10, shLY - 6);
    ctx.lineTo(shRX + 10, shRY - 6);
    ctx.lineTo(pelX + 34, pelY - 44);
    ctx.lineTo(pelX, pelY - 26);
    ctx.lineTo(pelX - 34, pelY - 44);
    ctx.closePath();
    ctx.fillStyle = PALETTE.SYSTEM_WHITE;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = PALETTE.LAB_SHADOW;
    ctx.fillRect(pelX - 70, shY - 20, 46, 160);
    ctx.restore();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Red chest diamond emblem
    ctx.fillStyle = PALETTE.WARDEN_RED;
    ctx.beginPath();
    ctx.moveTo(pelX, shY + 18);
    ctx.lineTo(pelX + 11, shY + 34);
    ctx.lineTo(pelX, shY + 50);
    ctx.lineTo(pelX - 11, shY + 34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 5. Arms with natural walk counter-swing
    const lArmSwing = -shoulderSwing;
    const rArmSwing = shoulderSwing;
    for (const [sx, sy, swing, isLeft] of [
      [shLX, shLY, lArmSwing, true],
      [shRX, shRY, rArmSwing, false],
    ]) {
      const elX = sx + (isLeft ? -14 : 14) + swing * 10;
      const elY = sy + 64 - Math.abs(swing) * 6;
      const haX = elX + (isLeft ? 6 : -6) + swing * 18;
      const haY = elY + 62 - swing * 10;

      drawArmoredSegment(ctx, sx, sy, elX, elY, 13, 11, PALETTE.IDEN_UNDERSUIT, PALETTE.IDEN_UNDERSUIT_SHADOW, PALETTE.INK_BLACK, 3.5);
      drawArmoredSegment(ctx, elX, elY, haX, haY, 11, 9, PALETTE.SYSTEM_WHITE, PALETTE.LAB_SHADOW, PALETTE.INK_BLACK, 3.5);
      ctx.fillStyle = PALETTE.IDEN_UNDERSUIT;
      ctx.beginPath();
      ctx.arc(haX, haY, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Asymmetric cape pauldron (left) & standard pauldron (right)
    ctx.fillStyle = PALETTE.SYSTEM_WHITE;
    ctx.beginPath();
    ctx.roundRect(shLX - 22, shLY - 18, 42, 34, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = PALETTE.WARDEN_RED;
    ctx.fillRect(shLX - 10, shLY - 10, 12, 12);

    ctx.fillStyle = PALETTE.SYSTEM_WHITE;
    ctx.beginPath();
    ctx.roundRect(shRX - 18, shRY - 14, 34, 24, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4;
    ctx.stroke();

    // 6. Neck & Egg Helmet (head turns slightly toward camera)
    const headX = pelX + lerp(8, 0, headTurnU);
    const headY = shY - 54;

    ctx.fillStyle = PALETTE.IDEN_UNDERSUIT;
    ctx.fillRect(headX - 12, shY - 26, 24, 24);

    // Egg helmet shell
    ctx.fillStyle = PALETTE.SYSTEM_WHITE;
    ctx.beginPath();
    ctx.ellipse(headX, headY, 27, 35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = PALETTE.LAB_SHADOW;
    ctx.fillRect(headX - 30, headY - 40, 20, 80);
    ctx.restore();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Central red crest stripe
    ctx.fillStyle = PALETTE.WARDEN_RED;
    ctx.fillRect(headX - 3 + lerp(4, 0, headTurnU), headY - 34, 6, 20);

    // Visor slit (lights up bright red on the final step!)
    const visorOffsetX = lerp(6, 0, headTurnU);
    ctx.fillStyle = PALETTE.ECLIPSE_BLACK;
    ctx.beginPath();
    ctx.roundRect(headX - 18 + visorOffsetX, headY - 12, 36, 13, 5);
    ctx.fill();

    if (visorLitU > 0.02) {
      drawGlow(ctx, headX + visorOffsetX, headY - 5, 36 * visorLitU, PALETTE.WARDEN_RED, 0.72 * visorLitU);
      ctx.fillStyle = PALETTE.WARDEN_RED;
      ctx.beginPath();
      ctx.roundRect(headX - 15 + visorOffsetX, headY - 9, 30, 7, 3);
      ctx.fill();
      ctx.fillStyle = hexToRgba(PALETTE.HEAT_ORANGE, 0.85 * visorLitU);
      ctx.beginPath();
      ctx.roundRect(headX - 9 + visorOffsetX, headY - 7, 18, 3, 2);
      ctx.fill();
    } else {
      ctx.fillStyle = hexToRgba(PALETTE.WARDEN_CRIMSON, 0.45);
      ctx.beginPath();
      ctx.roundRect(headX - 14 + visorOffsetX, headY - 8, 28, 4, 2);
      ctx.fill();
    }
  });
}

export function draw(ctx, f, env) {
  const { kit } = env;
  const seed = env.seed ?? 2301;

  // Hit-stop of 2 frames at f0..f1 to match the music drop at 52.5 s
  const fEff = kit.impact.hitStop(f, { at: 0, hold: 2 });
  const t = fEff / env.fps;

  // Continuous slow push-in (~15%) + slight upward tilt through frame 95 (NO scale pop!)
  const camU = ease(clamp01(f / 95), 'easeInOutSine');
  const pushZoom = lerp(1.00, 1.15, camU);
  const tiltY = lerp(-36, 22, camU);

  // Brief impact shake on Step 1 (f0..f3) and Step 2 (f45..f48)
  let shake = { x: 0, y: 0 };
  if (f <= 3) {
    shake = kit.impact.impactShake(f, { at: 0, intensity: 8, decay: 0.5, seed });
  } else if (f >= 45 && f <= 48) {
    shake = kit.impact.impactShake(f, { at: 45, intensity: 7, decay: 0.5, seed: seed + 5 });
  }

  const cam = {
    x: shake.x,
    y: tiltY + shake.y,
    zoom: pushZoom,
    dutchDeg: 0,
  };

  const groundY = 1715;

  // 2-step walk cycle:
  // f0..f2: Step 1 (left foot planted forward on music drop)
  // f2..f45: Step 2 (right leg swings forward, heel strike lands at f45)
  // f45..f95: Weight settles onto right foot, left leg trails into grounded stance
  const walkU = ease(clamp01((fEff - 2) / 43), 'easeInOutSine');
  const settleU = ease(clamp01((fEff - 45) / 36), 'easeOutCubic');

  // Scale grows subtly as Iden walks 2 steps closer to camera (head stays top third, feet near bottom)
  const idenScale = lerp(2.68, 2.86, ease(clamp01(f / 95), 'easeOutSine'));
  const idenY = groundY + lerp(-18, 6, ease(clamp01(f / 95), 'easeOutSine'));

  // Alternating legs with heel strike, weight shift, and shoulder counter-swing
  const strideArc = Math.sin(walkU * Math.PI);
  const weightShiftX = lerp(-11, 12, walkU) * (1 - settleU * 0.85);
  const pelvisBobY = -strideArc * 14 + Math.sin(settleU * Math.PI) * 5;
  const shoulderSwing = lerp(-1.15, 1.2, walkU) * (1 - settleU * 0.78);

  // Left foot (planted forward at f0, pushes back during walkU, steps up smoothly during settleU)
  const lFoot = {
    x: weightShiftX - 26 + lerp(-4, -22, walkU) + lerp(0, 14, settleU),
    y: lerp(14, -22, walkU) * (1 - settleU) + lerp(-22, 4, settleU),
    pitch: lerp(0.04, -0.28, walkU) * (1 - settleU),
  };
  const lKnee = {
    x: weightShiftX - 26 + lerp(4, -14, walkU) + lerp(0, 10, settleU),
    y: -100 + pelvisBobY * 0.5 - strideArc * 8,
  };

  // Right foot (trailing at f0, swings high & forward with heel strike at f45)
  const rFoot = {
    x: weightShiftX + 26 + lerp(-16, 10, walkU),
    y: walkU < 0.85 ? lerp(-24, -44, strideArc) : lerp(-30 * (1 - walkU) / 0.15, 14, (walkU - 0.85) / 0.15),
    pitch: walkU < 0.75 ? lerp(-0.22, 0.28, walkU / 0.75) : lerp(0.28, 0.0, (walkU - 0.75) / 0.25),
  };
  const rKnee = {
    x: weightShiftX + 26 + lerp(-10, 12, walkU),
    y: -102 + pelvisBobY * 0.5 - strideArc * 42,
  };

  // Cape billows with physics-like lag behind the steps
  const capeBillow = strideArc * 0.85 + Math.sin(clamp01((fEff - 42) / 30) * Math.PI) * 0.45 + 0.15;

  // Head turns slightly toward camera; visor lights up red on final step (f45+)
  const headTurnU = ease(clamp01((fEff - 10) / 55), 'easeInOutCubic');
  const visorLitU = ease(clamp01((fEff - 44) / 10), 'easeOutCubic');

  // Dry circle & gravity ripple rings at Step 1 (f0) and Step 2 (f45)
  const impact1U = ease(clamp01(f / 20), 'easeOutCubic');
  const impact2U = ease(clamp01((f - 45) / 18), 'easeOutCubic');
  const dryRadius = lerp(170, 355, Math.max(impact1U * 0.65, impact2U));

  const subCanvas = env.layer('subject');
  const sctx = subCanvas.getContext('2d');

  withLogical1080(ctx, env, () => {
    withCameraTransform(ctx, W, H, cam, () => {
      // 1. Background (Rain Alley)
      const alleyOpts = {
        width: W,
        height: H,
        view: 'establish',
        state: 'neon_rain',
        pose: 'cam_center',
        cam: { ...cam, x: cam.x * 0.4, y: cam.y * 0.4 },
        t,
        seed,
        alley: { angle: 'puddle_low', signs: 'dense_neon', neonPalette: 'red_cyan', clutter: 'clean', streetDepth: 'wide' },
      };
      rainAlley.drawLayer(ctx, 'sky', alleyOpts);
      rainAlley.drawLayer(ctx, 'far', alleyOpts);
      rainAlley.drawLayer(ctx, 'mid', alleyOpts);

      // Background flanking Grunts (0.4x depth)
      gruntsChar.draw(ctx, {
        x: 185,
        y: groundY - 40,
        width: W,
        height: H,
        scale: 1.75,
        facing: 1,
        view: '3/4',
        state: 'patrol',
        pose: 'march_unison',
        expression: 'visored_blank',
        light: LIGHT_IDEN_REVEAL,
        dof: 0.45,
        t,
        seed: seed + 3,
      });
      gruntsChar.draw(ctx, {
        x: 895,
        y: groundY - 40,
        width: W,
        height: H,
        scale: 1.75,
        facing: -1,
        view: '3/4',
        state: 'patrol',
        pose: 'march_unison',
        expression: 'visored_blank',
        light: LIGHT_IDEN_REVEAL,
        dof: 0.45,
        t,
        seed: seed + 9,
      });

      // Dry circle floor + shadow
      drawDryCircleFloor(ctx, 540, idenY + 12, dryRadius, Math.max(impact1U, impact2U));
      drawSoftShadow(ctx, 540, idenY + 10, 165, 34, 0.65, PALETTE.INK_BLACK);

      // 2. Physics env: Step 1 ground ripple ring (f0..f30) + Step 2 ripple ring (f45..f75)
      if (f <= 30) {
        gravityDistortion.draw(ctx, {
          x: 540,
          y: idenY + 8,
          width: W,
          height: H,
          scale: 1.1,
          state: 'radial_blast_ring',
          t,
          seed,
          data: { progress: clamp01(f / 26) },
        });
        kit.physics.splash(ctx, {
          x: 540,
          y: idenY + 8,
          frame: f,
          at: 0,
          size: 1.7,
          seed: seed + 17,
          color: PALETTE.SLIT_WHITE,
        });
      }
      if (f >= 45 && f <= 75) {
        gravityDistortion.draw(ctx, {
          x: 540,
          y: idenY + 8,
          width: W,
          height: H,
          scale: 1.2,
          state: 'radial_blast_ring',
          t,
          seed: seed + 7,
          data: { progress: clamp01((f - 45) / 26) },
        });
        kit.physics.splash(ctx, {
          x: 540,
          y: idenY + 8,
          frame: f,
          at: 45,
          size: 1.8,
          seed: seed + 29,
          color: PALETTE.SLIT_WHITE,
        });
      }

      kit.physics.ripples(ctx, {
        x: 540,
        y: idenY + 12,
        frame: f,
        at: f >= 45 ? 45 : 0,
        radius: 320,
        count: 6,
        seed: seed + 23,
        color: PALETTE.SLIT_WHITE,
      });

      rainSystem.drawRainLayer(ctx, 'back', { x: 0, y: 0, w: W, h: H }, {
        state: 'dry_circle_deflect',
        pose: 'normal',
        t,
        seed,
        cam,
        dryCircle: { x: 540, y: idenY + 10, r: dryRadius },
        groundY: idenY,
      });

      // 3. Iden on env.layer('subject')
      withLogical1080(sctx, env, () => {
        withCameraTransform(sctx, W, H, cam, () => {
          drawIdenWalking(sctx, {
            cx: 540,
            groundY: idenY,
            scale: idenScale,
            weightShiftX,
            pelvisBobY,
            shoulderSwing,
            headTurnU,
            visorLitU,
            capeBillow,
            lFoot,
            rFoot,
            lKnee,
            rKnee,
            t,
          });
        });
      });

      withCleanCtx(ctx, () => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(subCanvas, 0, 0);
      });

      // Mid rain deflected around dry circle
      rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
        state: 'dry_circle_deflect',
        pose: 'normal',
        t,
        seed: seed + 43,
        cam,
        dryCircle: { x: 540, y: idenY + 10, r: dryRadius },
        groundY: idenY,
      });
    });

    // Steam parting around Iden
    drawPartingMist(ctx, fEff, t, seed + 59);
    const partU = ease(clamp01(fEff / 46), 'easeOutCubic');
    steamFrost.draw(ctx, {
      x: 540,
      y: 1380,
      width: W,
      height: H,
      scale: 3.4,
      state: 'boiler_fog',
      pose: 'dry_circle_part',
      t,
      seed: seed + 59,
      data: { dryCircle: { x: 540, y: idenY + 10, r: dryRadius * (0.5 + 0.5 * partU) } },
    });
  });

  // 4. Lower-left Name Card (f50..f90)
  withLogical1080(ctx, env, () => {
    drawNameCard(ctx, f);
  });
}
