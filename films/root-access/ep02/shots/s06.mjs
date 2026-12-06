/**
 * S06 (f390..f479, 90 f / 3.0 s) — MCU · Hoisted Kael Panics
 * 35 mm MCU on Kael held off the ground by the 3rd grunt's matte-black forearm/hand
 * gripping his poncho collar: Kael's eyes wide with terror, orange fractal burn crawling
 * up his right shoulder toward back-of-neck port (DELETE 90%).
 * Caption synced to EP02_L02: "Bhaiya, jal raha hai… stop nahi ho raha!"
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
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as burnFractals from '../../assets/fx/burn_fractals.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S06',
  frames: 90,
  satsuei: 'alley_rain',
  captions: [
    { t0: 0.3, t1: 2.6, text: 'Bhaiya, jal raha hai… stop nahi ho raha!' },
  ],
};

const W = 1080;
const H = 1920;

function sampleKaelMouth(f, env) {
  try {
    const m = env.lipsync.mouthAt(env.globalT, 'KAEL');
    if (m && m.talking) return m;
  } catch {
    // Fallback syllable mouth flap across EP02_L02 (0.3s..2.6s -> f9..f78, gasp beat f38..f45)
  }
  const talking = (f >= 9 && f <= 37) || (f >= 46 && f <= 78);
  if (!talking) return { open: 0, shape: 'closed', talking: false };
  const f2 = env.kit.camera_fx.onTwos(f, 2);
  const shapes = ['A', 'E', 'O', 'A', 'M', 'O'];
  const shape = shapes[Math.floor(f2 / 4) % shapes.length];
  const open = shape === 'A' ? 0.72 : shape === 'O' ? 0.58 : shape === 'E' ? 0.45 : 0.14;
  return { open, shape, talking: true };
}

function drawHoistingGruntArm(c, kaelX, kaelY, thrashX) {
  // 3rd grunt's matte-black armored forearm & gloved fist gripping Kael's poncho collar
  c.save();
  c.strokeStyle = PALETTE.INK_BLACK;
  c.lineWidth = 4.5;

  // Armored forearm entering from upper-right frame edge
  c.beginPath();
  c.moveTo(1160, 960);
  c.lineTo(kaelX + 185 + thrashX * 0.3, kaelY - 75);
  c.lineTo(kaelX + 225 + thrashX * 0.3, kaelY + 35);
  c.lineTo(1180, 1110);
  c.closePath();
  c.fillStyle = '#1B2029';
  c.fill();
  c.stroke();

  // Matte-black gloved fist clamping poncho collar/shoulder
  c.beginPath();
  c.roundRect(kaelX + 115 + thrashX * 0.4, kaelY - 85, 108, 112, 24);
  c.fillStyle = '#13171F';
  c.fill();
  c.stroke();
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.roundRect(kaelX + 104 + thrashX * 0.4, kaelY - 68 + i * 32, 64, 26, 10);
    c.fillStyle = '#232936';
    c.fill();
    c.stroke();
  }
  c.restore();
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;
  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // MCU handheld 3.5 px @ 1.5 Hz + push-in 1.00 -> 1.14
  const pushU = clamp01(f / (meta.frames - 1));
  const hh = handheldShake(t, 3.5, 1.5, seed + 1);
  const cam = {
    x: hh.x,
    y: lerp(10, -10, pushU) + hh.y,
    zoom: lerp(1.0, 1.14, ease(pushU, 'easeInOutQuad')),
    dutchDeg: 2.2,
  };

  // Kael thrashes, trembles & turns head in panic across f0..f89
  const thrash = Math.sin(t2 * 6.5) * 16 + Math.sin(t * 24) * 3;
  const bounceY = Math.sin(t2 * 5.2) * 14;
  const headTurn = Math.sin(t2 * 3.8) * 0.14 + thrash * 0.008;
  const headTilt = -0.06 + Math.sin(t2 * 2.5) * 0.05;
  const mouth = sampleKaelMouth(f, env);
  const blk = motion.blink ? motion.blink(t, seed + 2) : 0;

  const kaelLight = {
    key: PALETTE.SLIT_WHITE,
    keyDir: [-0.25, -0.88],
    keyIntensity: 0.72,
    rim: PALETTE.HEAT_ORANGE,
    rimSide: 'right',
    rimIntensity: 0.72,
    ambient: 0.22,
  };

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    withCameraTransform(ctx, W, H, { zoom: lerp(1.0, 1.04, pushU) }, () => {
      rainAlley.draw(ctx, {
        width: W,
        height: H,
        state: 'neon_rain',
        dof: 5.0,
        t,
        seed: seed + 3,
      });
      ctx.fillStyle = hexToRgba('#070A10', 0.42);
      ctx.fillRect(0, 0, W, H);
    });

    rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
      t,
      seed: seed + 4,
      density: 0.85,
      wind: -0.15,
      opacity: 0.45,
    });

    // 1.0x Subject: Kael MCU (eyes ~42% height, shoulders crop at bottom, caption cleanly below chin)
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      const kx = 490 + thrash;
      const ky = 1950 + bounceY;

      // Subtle orange glow & burn fractals BEHIND his neck/collar (never on front throat!)
      withCleanCtx(sctx, () => {
        sctx.globalCompositeOperation = 'lighter';
        drawGlow(sctx, kx + 95, 1310 + bounceY, 175, PALETTE.HEAT_ORANGE, 0.48 + 0.12 * Math.sin(t * 10));
      });
      burnFractals.draw(sctx, {
        x: kx + 10,
        y: 1210 + bounceY,
        width: 240,
        height: 240,
        state: 'pulsing_orange',
        progress: 0.85,
        t,
        seed: seed + 6,
      });

      // Hoisting grunt's matte-black forearm entering from right, gripping Kael's collar
      drawHoistingGruntArm(sctx, kx, 1410 + bounceY, thrash);

      kaelChar.draw(sctx, {
        x: kx,
        y: ky,
        scale: 6.2,
        facing: 1,
        view: 'cu',
        state: 'burning_orange',
        expression: 'pain_convulse',
        headTurn,
        headTilt,
        blink: blk,
        mouth,
        t: t2,
        seed: seed + 5,
        light: kaelLight,
        noFrontNeckFx: true,
      });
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
      seed: seed + 7,
      density: 1.0,
      wind: -0.18,
      opacity: 0.65,
    });
  });
}

export default { meta, draw };
