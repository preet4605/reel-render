/**
 * S02 (f45..f89, 45 f / 1.5 s) — ECU · Val's Sparking Copper Spike
 * Whip-cut to Val's right hand in pouring rain: calloused fingers wrap tightly around
 * the knurled grip of the copper grounding spike, braided copper wire running to wrist
 * capacitor rig under grey hoodie sleeve and black duster cuff. Cyan-orange sparks crackle.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as copperSpike from '../../assets/props/copper_spike.mjs';
import * as plasmaSparks from '../../assets/fx/plasma_and_sparks.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import * as steamAndFrost from '../../assets/fx/steam_and_frost.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S02',
  frames: 45,
  satsuei: 'root_ignition',
  satsueiOverrides: {
    bloom: { threshold: 0.58, radius: 32, intensity: 0.85 },
  },
  captions: [],
};

const W = 1080;
const H = 1920;

function drawValForearmAndGrip(c, tightenU, tiltDeg) {
  // Val's right forearm entering from lower-left (black duster cuff over grey hoodie sleeve)
  c.save();
  c.translate(490, 1140);
  c.rotate((tiltDeg * Math.PI) / 180);

  // Black duster sleeve (outer layer, NO olive vest)
  c.beginPath();
  c.moveTo(-460, 420);
  c.lineTo(-140, 120);
  c.lineTo(-50, 210);
  c.lineTo(-340, 560);
  c.closePath();
  c.fillStyle = '#181B22';
  c.fill();
  c.strokeStyle = PALETTE.INK_BLACK;
  c.lineWidth = 4.5;
  c.stroke();

  // Grey hoodie inner cuff protruding from duster sleeve
  c.beginPath();
  c.roundRect(-145, 75, 115, 130, 18);
  c.fillStyle = '#4B525E';
  c.fill();
  c.stroke();

  // Wrist capacitor rig & braided copper wire
  c.beginPath();
  c.roundRect(-95, 35, 86, 48, 10);
  c.fillStyle = '#252B36';
  c.fill();
  c.stroke();
  c.strokeStyle = '#D97B3A';
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(-55, 40);
  c.quadraticCurveTo(-18, -12, 12, -38);
  c.stroke();

  // Palm heel behind handle
  c.fillStyle = '#C99B7B';
  c.strokeStyle = PALETTE.INK_BLACK;
  c.lineWidth = 4;
  c.beginPath();
  c.ellipse(-10, 18, 56, 72, -0.35, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.restore();
}

function drawWrappedFingers(c, tightenU, tiltDeg) {
  // Drawn OVER the copper spike handle so fingers visibly wrap around the grip
  c.save();
  c.translate(490, 1140);
  c.rotate((tiltDeg * Math.PI) / 180);
  const squeeze = tightenU * 4;

  const skin = '#D4A585';
  const shadow = '#A47558';
  c.strokeStyle = PALETTE.INK_BLACK;
  c.lineWidth = 3.8;

  // Four wrapped fingers across the knurled copper grip
  for (let i = 0; i < 4; i++) {
    const fy = -68 + i * 38;
    const fw = 92 - Math.abs(i - 1.5) * 6;
    c.beginPath();
    c.roundRect(-24 + squeeze, fy, fw, 31, 14);
    c.fillStyle = i % 2 === 0 ? skin : shadow;
    c.fill();
    c.stroke();
    // Knuckle crease
    c.beginPath();
    c.moveTo(24 + squeeze, fy + 6);
    c.lineTo(24 + squeeze, fy + 25);
    c.stroke();
  }

  // Thumb clamping across upper grip
  c.beginPath();
  c.roundRect(-34 + squeeze * 0.5, -104, 78, 34, 15);
  c.fillStyle = skin;
  c.fill();
  c.stroke();
  c.restore();
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit } = env;
  const { onTwos, whipPan } = kit.camera_fx;
  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Whip-in settle f0..f8 + strong push-in 1.00 -> 1.22 + tilt/shake across f0..f44
  const whip = whipPan(f, { at: 0, frames: 8, distancePx: 360, dir: 'L' });
  const pushU = clamp01(f / (meta.frames - 1));
  const zoom = lerp(1.0, 1.22, ease(pushU, 'easeInOutQuad'));
  const hh = handheldShake(t, 4.2, 2.4, seed + 1);
  const cam = {
    x: (whip.x + 360) + hh.x,
    y: lerp(18, -16, pushU) + hh.y,
    zoom,
    dutchDeg: lerp(5.5, 1.5, pushU),
  };

  // Knuckles tighten continuously f4-f40, shifting copper tip forward into ready position
  const tightenU = ease(clamp01((f2 - 4) / 36), 'easeInOutCubic');
  const tiltDeg = lerp(-20, -8, tightenU);

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    // 0.5x Rain alley blurred background
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#070C14');
    bg.addColorStop(0.5, '#0F1824');
    bg.addColorStop(1, '#05080E');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    withCleanCtx(ctx, () => {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 640, 620, 420, PALETTE.ROOT_CYAN, 0.25);
      drawGlow(ctx, 220, 1320, 300, PALETTE.HEAT_ORANGE, 0.16);
    });

    rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
      t,
      seed: seed + 2,
      density: 0.9,
      wind: -0.18,
      opacity: 0.55,
    });

    // 1.0x Subject: forearm + copper spike + wrapped fingers
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      drawValForearmAndGrip(sctx, tightenU, tiltDeg);

      // Copper grounding spike anchored inside Val's hand
      sctx.save();
      sctx.translate(490, 1140);
      sctx.rotate(((tiltDeg + 22) * Math.PI) / 180);
      copperSpike.draw(sctx, {
        x: 34,
        y: -155,
        scale: 3.1,
        view: 'macro',
        state: 'root_cyan_arc',
        t: t2,
        seed: seed + 3,
      });
      sctx.restore();

      // Wrapped fingers OVER the spike handle (no floating prop)
      drawWrappedFingers(sctx, tightenU, tiltDeg);

      // Crackling cyan-orange sparks & growing cyan electrical arcs across f0..f44
      const tipX = 635 + tightenU * 26;
      const tipY = 560 + tightenU * 14;
      const arcGrow = lerp(0.65, 1.45, pushU);
      withCleanCtx(sctx, () => {
        sctx.globalCompositeOperation = 'lighter';
        drawGlow(sctx, tipX, tipY, 170 * arcGrow, PALETTE.ROOT_CYAN, 0.45 + 0.32 * pushU);
        drawGlow(sctx, tipX, tipY, 75 * arcGrow, PALETTE.HEAT_ORANGE, 0.42 + 0.2 * pushU);

        // Growing cyan electrical arcs along spike shaft & tip
        for (let a = 0; a < 4; a++) {
          const ang = (a / 4) * Math.PI * 2 + t * 8;
          const rMax = (110 + a * 35) * arcGrow;
          sctx.beginPath();
          sctx.moveTo(tipX, tipY);
          const midX = tipX + Math.cos(ang + 0.35) * rMax * 0.55;
          const midY = tipY + Math.sin(ang + 0.35) * rMax * 0.55;
          const endX = tipX + Math.cos(ang) * rMax;
          const endY = tipY + Math.sin(ang) * rMax;
          sctx.lineTo(midX, midY);
          sctx.lineTo(endX, endY);
          sctx.strokeStyle = PALETTE.ROOT_CYAN;
          sctx.lineWidth = 5.5;
          sctx.stroke();
          sctx.strokeStyle = PALETTE.PURE_WHITE;
          sctx.lineWidth = 2;
          sctx.stroke();
        }
      });
      plasmaSparks.draw(sctx, {
        x: tipX,
        y: tipY,
        width: Math.round(340 * arcGrow),
        height: Math.round(340 * arcGrow),
        state: 'solder_sparks',
        t,
        seed: seed + 4,
      });
      steamAndFrost.draw(sctx, {
        x: tipX - 110,
        y: tipY - 140,
        width: 220,
        height: 220,
        state: 'collar_steam',
        t,
        seed: seed + 5,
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
      seed: seed + 6,
      density: 1.0,
      wind: -0.2,
      opacity: 0.72,
    });
  });
}

export default { meta, draw };
