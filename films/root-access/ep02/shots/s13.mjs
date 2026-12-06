/**
 * S13 (f1200..f1319, 120 f / 4.0 s) — MS · Val Slides Through Puddles to Kael
 * Low water-skimming tracking MS in the dark, breaker-blown alley (blackout_dead) lit by
 * Kael's fierce orange neck glow: Val sprints and drops into a fast knee-slide across the
 * flooded asphalt straight to slumped Kael against the pillar.
 * Val wears grey hoodie + black duster coat (NO olive vest). HUD ticks DELETE 91%.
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
import * as valChar from '../../assets/characters/val.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as deleteBar from '../../assets/hud/delete_bar.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S13',
  frames: 120,
  satsuei: 'alley_rain',
  captions: [],
};

const W = 1080;
const H = 1920;

function drawSlideWaterSpray(ctx, x, y, slideU, t) {
  if (slideU <= 0.02 || slideU >= 0.98) return;
  withCleanCtx(ctx, () => {
    const intensity = Math.sin(slideU * Math.PI);
    for (let i = 0; i < 18; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const u = ((t * 2.8 + i * 0.11) % 1);
      const sx = x + side * (24 + u * 165) - slideU * 35;
      const sy = y - Math.sin(u * Math.PI) * (55 + (i % 4) * 18) + u * 18;
      const len = 14 + (i % 3) * 10;
      ctx.strokeStyle = hexToRgba(PALETTE.RAIN_FROZEN, 0.55 * intensity * (1 - u * 0.5));
      ctx.lineWidth = 2.5 + (i % 2);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - side * len, sy + len * 0.45);
      ctx.stroke();
    }
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;
  const { splash, ripples } = kit.physics;

  const t01 = f / Math.max(1, meta.frames - 1);
  // Low water-skimming tracking pan + push-in 1.00 -> 1.14, handheld 3 px @ 1.5 Hz
  const hh = handheldShake(t, 3.0, 1.5, seed + 13);
  const zoom = lerp(1.0, 1.14, ease(t01, 'easeOutCubic'));
  const cam = {
    x: lerp(70, -25, ease(t01, 'easeOutCubic')) + hh.x,
    y: lerp(26, 4, t01) + hh.y,
    zoom,
    shakeX: 0,
    shakeY: 0,
    dutchDeg: 0,
  };

  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const br = motion.breath(t2, { rate: 0.4, amp: 1.4 });

  // Val choreo: f0-f24 low crouch sprint left-to-right, f25-f80 fast knee-slide, f81-f119 settled beside Kael
  const sprintU = clamp01(f2 / 24);
  const slideU = clamp01((f2 - 25) / 55);
  const isSliding = f2 >= 25 && f2 < 82;

  let valX;
  let valY;
  let valPose;
  let valTilt = 0;
  if (f2 < 25) {
    valX = lerp(110, 300, ease(sprintU, 'easeInOutQuad'));
    valY = 1750;
    valPose = 'crouch_duck';
    valTilt = 0.08;
  } else if (f2 < 82) {
    valX = lerp(300, 515, ease(slideU, 'easeOutCubic'));
    valY = 1765;
    valPose = 'slide_kneel';
    valTilt = lerp(0.14, 0.04, slideU);
  } else {
    valX = 515;
    valY = 1765;
    valPose = 'slide_kneel';
    valTilt = 0.04;
  }

  const kaelX = 815;
  const kaelY = 1765;
  const orangeGlow = 0.52 + 0.14 * Math.sin(t * 9);

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const envOpts = {
      width: W,
      height: H,
      view: 'perspective',
      state: 'blackout_dead',
      pose: 'cam_center',
      cam,
      t,
      seed,
      alley: { angle: 'puddle_low', signs: 'sparse', neonPalette: 'amber_cyan', clutter: 'barrels_right', streetDepth: 'normal' },
    };
    rainAlley.drawLayer(ctx, 'sky', envOpts);
    rainAlley.drawLayer(ctx, 'far', envOpts);
    rainAlley.drawLayer(ctx, 'mid', envOpts);

    withCameraTransform(ctx, W, H, cam, () => {
      // Kael's orange neck glow lighting the blacked-out alley
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, kaelX - 10, kaelY - 260, 320, PALETTE.HEAT_ORANGE, 0.34 * orangeGlow);
      });

      // Boot splashes during sprint + slide wake
      if (f >= 10) {
        splash(ctx, { x: 260, y: 1650, frame: f, at: 10, size: 1.5, seed: seed + 2 });
        ripples(ctx, { x: 260, y: 1650, frame: f, at: 10, count: 3, size: 1.6, seed: seed + 2 });
      }
      if (f >= 36) {
        splash(ctx, { x: valX, y: 1675, frame: f, at: 36, size: 2.1, seed: seed + 3 });
        ripples(ctx, { x: valX, y: 1675, frame: f, at: 36, count: 5, size: 2.2, seed: seed + 3 });
      }
    });

    // 1.0x Subject layer: Slumped Kael + sliding Val (duster over grey hoodie, NO olive vest)
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      kaelChar.draw(sctx, {
        x: kaelX,
        y: kaelY + br.shoulderY * 0.5,
        scale: 2.45,
        view: '3/4',
        noFrontNeckFx: true,
        facing: -1,
        state: 'burning_orange',
        pose: 'slump_pillar',
        expression: 'pain_convulse',
        t: t2,
        seed: seed + 4,
        light: {
          key: PALETTE.HEAT_ORANGE,
          keyDir: [-0.4, -0.7],
          keyIntensity: 0.78,
          rim: PALETTE.SLIT_WHITE,
          rimSide: 'left',
          rimIntensity: 0.32,
          ambient: 0.14,
        },
      });

      sctx.save();
      sctx.translate(valX, valY + br.shoulderY * 0.6);
      sctx.rotate(valTilt);
      valChar.draw(sctx, {
        x: 0,
        y: 0,
        scale: 2.45,
        view: '3/4',
        facing: 1,
        state: 'duster_8',
        pose: valPose,
        expression: 'determined',
        t: t2,
        seed: seed + 5,
        light: {
          key: PALETTE.HEAT_ORANGE,
          keyDir: [0.65, -0.55],
          keyIntensity: 0.68,
          rim: PALETTE.SLIT_WHITE,
          rimSide: 'left',
          rimIntensity: 0.38,
          ambient: 0.16,
        },
        physics: {
          t: t2,
          vel: { x: isSliding ? 7.5 : 2.5, y: 0 },
          wind: { dir: -1, strength: isSliding ? 3.2 : 1.2 },
          seed: seed + 5,
        },
      });
      sctx.restore();

      drawSlideWaterSpray(sctx, valX, valY - 25, isSliding ? slideU : 0, t);
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Diegetic HUD cleanly in top HUD zone (y ~ 10-14% of 1920, never over Val/Kael faces)
    deleteBar.draw(ctx, {
      x: 60,
      y: -370,
      width: W,
      height: H,
      state: 'deleting',
      progress: 0.91,
      t,
      seed: seed + 6,
    });

    // Foreground rain streaks
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: 'heavy',
      t,
      seed: seed + 7,
      cam,
    });
  });
}
