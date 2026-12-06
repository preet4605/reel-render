/**
 * S11 (f960..f1079, 120 f / 4.0 s) — MWS · Rear Grunt Jolted & Block Blows Black
 * Looking past fallen foreground grunts and slumped Kael toward the white hover-transport ramp:
 * the cyan puddle surge jolts the rear perimeter grunt backward onto the ramp steps while
 * the block's main breaker blows — sodium streetlamps and neon signs pop and snap dark
 * block-by-block toward the camera (neon_rain -> blackout_dead).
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
import * as hoverTransport from '../../assets/props/hover_transport.mjs';
import * as grunts from '../../assets/characters/grunts.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as rootVeins from '../../assets/fx/root_veins.mjs';
import * as plasmaSparks from '../../assets/fx/plasma_and_sparks.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S11',
  frames: 120,
  satsuei: 'alley_rain',
  captions: [],
};

const W = 1080;
const H = 1920;

const LAMP_KILL_FRAMES = [35, 48, 60, 69];

function lampAlive(idx, f) {
  const kf = LAMP_KILL_FRAMES[idx];
  if (f < kf - 8) return 1.0;
  if (f < kf) return (f % 3 === 0) ? 0.95 : 0.14; // pre-pop flicker
  return 0.0;
}

function drawBreakerLamps(ctx, f, t) {
  const lamps = [
    { x: 540, y: 260, r: 240, idx: 0 }, // far
    { x: 430, y: 340, r: 300, idx: 1 }, // mid-far
    { x: 670, y: 420, r: 360, idx: 2 }, // mid-near
    { x: 260, y: 490, r: 440, idx: 3 }, // near camera
  ];
  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    for (const lp of lamps) {
      const alive = lampAlive(lp.idx, f);
      const kf = LAMP_KILL_FRAMES[lp.idx];
      if (alive > 0.01) {
        drawGlow(ctx, lp.x, lp.y, lp.r, PALETTE.HEAT_AMBER, 0.28 * alive);
        drawGlow(ctx, lp.x, lp.y, lp.r * 0.34, PALETTE.HEAT_WHITE_HOT, 0.44 * alive);
      }
      // Pop spark burst + falling sparks for 18 frames when breaker blows
      if (f >= kf && f <= kf + 18) {
        const u = (f - kf) / 18;
        drawGlow(ctx, lp.x, lp.y, 130 * (1 - u * 0.4), PALETTE.ROOT_CYAN_PALE, 0.72 * (1 - u));
        plasmaSparks.draw(ctx, {
          x: lp.x,
          y: lp.y + u * 90,
          scale: 0.78,
          state: 'solder_sparks',
          t,
          seed: 1100 + lp.idx,
        });
        for (let s = 0; s < 5; s++) {
          const sx = lp.x + (s - 2) * 18 + Math.sin(u * 12 + s) * 10;
          const sy = lp.y + u * u * (240 + s * 45);
          ctx.strokeStyle = hexToRgba(PALETTE.HEAT_ORANGE, (1 - u) * 0.9);
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx, sy - 24);
          ctx.stroke();
        }
      }
    }
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;
  const { splash, ripples } = kit.physics;

  const t01 = f / Math.max(1, meta.frames - 1);
  // Slow pull-back 1.12 -> 1.00 matching cascading blackout toward lens
  const zoom = lerp(1.12, 1.0, t01);
  const joltShake = f >= 8 && f <= 48 ? handheldShake(t, 2.5 * (1 - (f - 8) / 40), 2.2, seed + 1) : { x: 0, y: 0 };
  const cam = { x: joltShake.x, y: lerp(-12, 8, t01) + joltShake.y, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const br = motion.breath(t2, { rate: 0.35, amp: 1.2 });

  const isBlackout = f >= 70;
  const alleyState = f < 35
    ? 'neon_rain'
    : f < 70
      ? (f % 4 < 2 ? 'neon_rain' : 'blackout_dead')
      : 'blackout_dead';
  const surgeU = clamp01(f / 42);
  const rearJoltU = ease(clamp01((f2 - 10) / 36), 'easeOutCubic');
  const rearX = lerp(720, 835, rearJoltU);
  const rearY = lerp(1300, 1255, rearJoltU);

  const sceneLight = {
    key: isBlackout ? PALETTE.ROOT_CYAN_PALE : PALETTE.HEAT_AMBER,
    keyDir: [-0.35, -0.85],
    keyIntensity: isBlackout ? 0.42 : 0.72,
    rim: PALETTE.ROOT_CYAN,
    rimSide: 'left',
    rimIntensity: f < 55 ? 0.75 : 0.35,
    ambient: isBlackout ? 0.12 : 0.2,
  };

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const envOpts = {
      width: W,
      height: H,
      view: 'perspective',
      state: alleyState,
      pose: 'cam_center',
      cam,
      t,
      seed,
      alley: { angle: 'wide_ramp', signs: 'sparse', neonPalette: 'amber_cyan', clutter: 'barrels_right', streetDepth: 'deep' },
    };
    rainAlley.drawLayer(ctx, 'sky', envOpts);
    rainAlley.drawLayer(ctx, 'far', envOpts);
    rainAlley.drawLayer(ctx, 'mid', envOpts);

    // Block-by-block sodium lamp pops
    drawBreakerLamps(ctx, f, t);

    // Cyan surge racing across puddles toward hover-transport ramp (f0-f50)
    withCameraTransform(ctx, W, H, cam, () => {
      if (f <= 58) {
        const surgeAlpha = f < 40 ? 1.0 : 1.0 - (f - 40) / 18;
        withCleanCtx(ctx, () => {
          ctx.globalAlpha = clamp01(surgeAlpha);
          rootVeins.draw(ctx, {
            x: lerp(260, 740, surgeU),
            y: 1420,
            scale: 1.15,
            state: 'bus_overload_arc',
            progress: surgeU,
            t,
            seed: seed + 3,
          });
          rootVeins.draw(ctx, {
            x: 740,
            y: 1350,
            scale: 0.75,
            state: 'water_surge_rings',
            progress: surgeU,
            t,
            seed: seed + 4,
          });
        });
      }

      // Hover-transport parked far right (headlights stay dimly lit in blackout)
      hoverTransport.draw(ctx, {
        x: 840,
        y: 1290,
        scale: 1.12,
        view: '3/4',
        state: isBlackout ? 'parked_dark' : 'parked_lights_on',
        pose: 'ramp_open',
        t: t2,
        seed: seed + 5,
        light: sceneLight,
      });

      // Transport headlight cone cutting through the dark storm
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'lighter';
        const hl = ctx.createLinearGradient(760, 1180, 420, 1480);
        hl.addColorStop(0, hexToRgba(PALETTE.SLIT_WHITE, 0.24));
        hl.addColorStop(1, hexToRgba(PALETTE.SLIT_WHITE, 0));
        ctx.fillStyle = hl;
        ctx.beginPath();
        ctx.moveTo(770, 1170);
        ctx.lineTo(420, 1420);
        ctx.lineTo(540, 1540);
        ctx.lineTo(790, 1220);
        ctx.closePath();
        ctx.fill();
      });

      // Puddle splash as rear grunt staggers back onto ramp steps
      if (f >= 18) {
        splash(ctx, { x: 760, y: 1330, frame: f, at: 18, size: 1.35, seed: seed + 6 });
        ripples(ctx, { x: 760, y: 1330, frame: f, at: 18, count: 3, size: 1.4, seed: seed + 6 });
      }
    });

    // 1.0x Subject layer: Rear grunt jolted on ramp, fallen foreground grunts, slumped Kael on wet pavement
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      // Rear perimeter grunt jolted backward onto transport ramp
      grunts.draw(sctx, {
        x: rearX,
        y: rearY,
        scale: 1.45,
        view: '3/4',
        facing: -1,
        state: f < 28 ? 'patrol' : 'stunned_dark',
        pose: 'jolted',
        expression: f < 28 ? 'visored_blank' : 'visored_off',
        t: t2,
        seed: seed + 7,
        light: sceneLight,
      });
      if (f >= 6 && f <= 38) {
        plasmaSparks.draw(sctx, {
          x: rearX - 18,
          y: rearY - 140,
          scale: 0.72,
          state: 'baton_arc',
          t,
          seed: seed + 8,
        });
      }

      // Fallen lead grunts in foreground puddles (shorted out in S10)
      grunts.draw(sctx, {
        x: 340,
        y: 1620,
        scale: 2.05,
        view: 'profile',
        state: 'stunned_dark',
        pose: 'jolted',
        expression: 'visored_off',
        t: t2 * 0.3,
        seed: seed + 9,
        light: sceneLight,
      });

      // Kael slumped/kneeling on the wet pavement (matching S10 end), orange neck glow lighting the dark alley
      kaelChar.draw(sctx, {
        x: 235,
        y: 1720 + br.shoulderY * 0.4,
        scale: 2.25,
        view: '3/4',
        noFrontNeckFx: true,
        state: 'burning_orange',
        pose: 'slump_pillar',
        expression: 'pain_convulse',
        t: t2,
        seed: seed + 10,
        light: {
          key: PALETTE.HEAT_ORANGE,
          keyDir: [0.3, -0.7],
          keyIntensity: 0.75,
          rim: PALETTE.ROOT_CYAN,
          rimSide: 'right',
          rimIntensity: isBlackout ? 0.25 : 0.5,
          ambient: 0.14,
        },
      });
      withCleanCtx(sctx, () => {
        sctx.globalCompositeOperation = 'lighter';
        drawGlow(sctx, 230, 1475, 95, PALETTE.HEAT_ORANGE, 0.42 + 0.12 * Math.sin(t * 9));
      });
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Foreground rain streaks
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: 'heavy',
      t,
      seed: seed + 11,
      cam,
    });
  });
}
