/**
 * S04 (f195..f299, 105 f / 3.5 s) — MCU · Iden's Tablet Alert & Silent Signal
 * 85 mm MCU on Iden: gloved left hand grips ONE black diagnostic tablet (CLOCK: OVERRIDE /
 * DELETE 90% pulsing); orange-red visor ring narrows; right hand tilts two gloved fingers
 * forward in a cold silent command. Proper MCU framing (torso crops at bottom, shoulders at edges).
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as idenChar from '../../assets/characters/iden.mjs';
import * as wardenTablet from '../../assets/props/warden_tablet.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S04',
  frames: 105,
  satsuei: 'iden_reveal',
  captions: [],
};

const W = 1080;
const H = 1920;

function drawAttachedLeftArmToTablet(c, shoulderX, shoulderY, handX, handY) {
  // White armored left arm attached cleanly from Iden's left shoulder -> elbow -> gloved grip on tablet
  const elbowX = shoulderX - 115;
  const elbowY = shoulderY + 305;
  c.save();
  c.strokeStyle = PALETTE.INK_BLACK;
  c.lineWidth = 4;
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // Upper arm (shoulder -> elbow)
  c.beginPath();
  c.moveTo(shoulderX - 28, shoulderY);
  c.lineTo(shoulderX + 36, shoulderY + 12);
  c.lineTo(elbowX + 38, elbowY + 10);
  c.lineTo(elbowX - 32, elbowY - 8);
  c.closePath();
  c.fillStyle = PALETTE.SYSTEM_SILVER;
  c.fill();
  c.stroke();

  // Forearm (elbow -> wrist/cuff at tablet)
  c.beginPath();
  c.moveTo(elbowX - 30, elbowY - 12);
  c.lineTo(elbowX + 32, elbowY + 28);
  c.lineTo(handX + 12, handY + 38);
  c.lineTo(handX - 18, handY - 12);
  c.closePath();
  c.fillStyle = PALETTE.SYSTEM_WHITE;
  c.fill();
  c.stroke();
  c.restore();
}

function drawGloveGripOnTablet(c, x, y) {
  // White-gloved left hand gripping left bezel of tablet (fingers wrap front, thumb along side)
  c.save();
  c.translate(x, y);
  c.strokeStyle = PALETTE.INK_BLACK;
  c.lineWidth = 3.5;

  // Four gloved fingers wrapping over tablet edge
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.roundRect(-12, -38 + i * 24, 48, 19, 8);
    c.fillStyle = i % 2 === 0 ? PALETTE.SYSTEM_WHITE : PALETTE.SYSTEM_SILVER;
    c.fill();
    c.stroke();
  }
  c.restore();
}

function drawAttachedRightCommandArm(c, shoulderX, shoulderY, signalU) {
  // Right armored arm attached cleanly from right shoulder -> elbow -> bent forearm + two-finger signal (f45..f104)
  const elbowX = shoulderX + 82;
  const elbowY = shoulderY + 295;
  const forearmAngle = lerp(0.55, -0.22, signalU);
  const wristLen = lerp(195, 225, signalU);
  const handX = elbowX + Math.sin(forearmAngle) * wristLen * 0.45;
  const handY = elbowY - Math.cos(forearmAngle) * wristLen;

  c.save();
  c.strokeStyle = PALETTE.INK_BLACK;
  c.lineWidth = 4;
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // Upper arm (shoulder -> elbow)
  c.beginPath();
  c.moveTo(shoulderX - 34, shoulderY + 12);
  c.lineTo(shoulderX + 34, shoulderY);
  c.lineTo(elbowX + 36, elbowY - 6);
  c.lineTo(elbowX - 30, elbowY + 16);
  c.closePath();
  c.fillStyle = PALETTE.SYSTEM_SILVER;
  c.fill();
  c.stroke();

  // Forearm (elbow -> wrist)
  const dx = handX - elbowX;
  const dy = handY - elbowY;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = (-dy / len) * 32;
  const ny = (dx / len) * 32;
  c.beginPath();
  c.moveTo(elbowX - nx, elbowY - ny);
  c.lineTo(elbowX + nx, elbowY + ny);
  c.lineTo(handX + nx * 0.78, handY + ny * 0.78);
  c.lineTo(handX - nx * 0.78, handY - ny * 0.78);
  c.closePath();
  c.fillStyle = PALETTE.SYSTEM_WHITE;
  c.fill();
  c.stroke();

  // Gloved hand & two-finger command at wrist
  c.translate(handX, handY);
  c.rotate(forearmAngle);

  // Curled ring & pinky fingers
  c.beginPath();
  c.roundRect(-34, -14, 46, 54, 14);
  c.fillStyle = PALETTE.SYSTEM_SILVER;
  c.fill();
  c.stroke();

  // Two extended command fingers (index + middle)
  for (let i = 0; i < 2; i++) {
    c.beginPath();
    c.roundRect(-6 + i * 22, -112, 19, 110, 9);
    c.fillStyle = PALETTE.SYSTEM_WHITE;
    c.fill();
    c.stroke();
  }
  c.restore();
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit } = env;
  const { onTwos } = kit.camera_fx;
  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Camera: 85 mm locked clinical push-in ~15% tighter (1.00 -> 1.15), zero shake
  const pushU = clamp01(f / (meta.frames - 1));
  const zoom = lerp(1.0, 1.15, ease(pushU, 'easeInOutQuad'));
  const cam = { x: 0, y: lerp(14, -8, pushU), zoom, dutchDeg: 0 };

  // Iden helmet tilts 3 deg down toward tablet (f0-f25), snaps level to Val (f30-f48),
  // right hand gives two-finger signal (f45-f104)
  let headTiltDeg = 0;
  if (f2 < 25) headTiltDeg = lerp(0, 3.2, ease(f2 / 24, 'easeOutCubic'));
  else if (f2 < 30) headTiltDeg = 3.2;
  else if (f2 < 48) headTiltDeg = lerp(3.2, 0, ease((f2 - 30) / 18, 'easeOutCubic'));

  const signalU = f2 >= 45 ? ease(clamp01((f2 - 45) / 28), 'easeOutCubic') : 0;

  const idenLight = {
    key: PALETTE.SLIT_WHITE,
    keyDir: [-0.25, -0.9],
    keyIntensity: 0.85,
    rim: PALETTE.WARDEN_RED,
    rimSide: 'right',
    rimIntensity: 0.58,
    ambient: 0.2,
  };

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    // Soft background with rain depth
    withCameraTransform(ctx, W, H, { zoom: lerp(1.0, 1.05, pushU) }, () => {
      rainAlley.draw(ctx, {
        width: W,
        height: H,
        state: 'neon_rain',
        dof: 4.5,
        t,
        seed: seed + 1,
      });
      ctx.fillStyle = hexToRgba('#060910', 0.45);
      ctx.fillRect(0, 0, W, H);
    });

    rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
      t,
      seed: seed + 2,
      density: 0.8,
      wind: -0.1,
      opacity: 0.4,
    });

    // 1.0x Subject: Iden MCU (torso cropped cleanly at bottom, shoulders near edges)
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      // Using stand_symmetrical (hands behind back) so NO internal duplicate tablet is drawn
      idenChar.draw(sctx, {
        x: 540,
        y: 2320,
        scale: 3.6,
        facing: -1,
        view: '3/4',
        state: 'armored',
        pose: 'stand_symmetrical',
        expression: 'visored_ring',
        headTilt: (headTiltDeg * Math.PI) / 180,
        t: t2,
        seed: seed + 3,
        light: idenLight,
      });

      // Strictly ONE diagnostic tablet held in her attached gloved left hand
      const tabX = 415;
      const tabY = 1395;
      drawAttachedLeftArmToTablet(sctx, 375, 1065, tabX - 108, tabY + 18);
      wardenTablet.draw(sctx, {
        x: tabX,
        y: tabY,
        scale: 1.65,
        view: '3/4',
        state: 'clock_gauge_spike',
        t: t2,
        seed: seed + 4,
        light: idenLight,
      });
      drawGloveGripOnTablet(sctx, tabX - 108, tabY + 18);

      // Alert glow onto Iden's visor & chest
      withCleanCtx(sctx, () => {
        sctx.globalCompositeOperation = 'lighter';
        drawGlow(sctx, tabX, tabY - 20, 190, PALETTE.HEAT_ORANGE, 0.24);
      });

      // Right arm attached cleanly to right shoulder -> two-finger forward command (f45..f104)
      drawAttachedRightCommandArm(sctx, 705, 1065, signalU);
    });
    sctx.restore();
  });

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(sub, 0, 0);
  ctx.restore();

  withLogical1080(ctx, env, () => {
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      t,
      seed: seed + 5,
      density: 0.9,
      wind: -0.12,
      opacity: 0.55,
    });

    // Subtle 1 m dry circle mist edge visible at bottom frame
    const mist = ctx.createLinearGradient(0, H - 160, 0, H);
    mist.addColorStop(0, 'rgba(180, 220, 255, 0)');
    mist.addColorStop(1, 'rgba(180, 220, 255, 0.14)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, H - 160, W, 160);
  });
}

export default { meta, draw };
