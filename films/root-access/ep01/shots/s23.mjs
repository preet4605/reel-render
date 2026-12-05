/**
 * S23 · 0:52.5–0:55.7 (96 f) · LA Full-Body · Iden's Entrance (PEAK OPENS · 56.8%)
 * IDEN steps out of the mist — 190 cm, sterile white environmental armor (#F4F7FA)
 * with red stencils IV BIS / SN-114-K09, full-enclosure egg helmet with orange-to-red
 * ring visor (#FF3B1A). Around her boots, gravity ripples flatten rain and puddles
 * into a 1 m dry circle.
 * Layers: parting mist (1.6x), Iden (1.0x), grunts (0.4x).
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
import * as idenChar from '../../assets/characters/iden.mjs';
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
    // Matte dry asphalt circle where gravity presses puddles flat
    const grad = ctx.createRadialGradient(cx, cy, radius * 0.25, cx, cy, radius);
    grad.addColorStop(0, hexToRgba(PALETTE.INK_BLACK, 0.88));
    grad.addColorStop(0.84, hexToRgba(PALETTE.RAIN_BG, 0.78));
    grad.addColorStop(1, hexToRgba(PALETTE.RAIN_MID, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, radius, radius * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp boundary ring showing water pushed back at 1 m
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
  // Mist parts radially around Iden's silhouette (1.6x foreground layer)
  const partU = ease(clamp01(f / 42), 'easeOutCubic');
  const fadeU = 1 - clamp01((f - 55) / 40) * 0.65;

  const rng = mulberry32(hashSeed(seed, 's23_part_mist'));
  withCleanCtx(ctx, () => {
    for (let i = 0; i < 20; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const spread = (120 + rng() * 240) + partU * (220 + rng() * 260);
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

export function draw(ctx, f, env) {
  const { kit, motion } = env;
  const seed = env.seed ?? 2301;

  // Hit-stop at f24 boot strike (3 frames) for heavy gravity whomp weight
  const fEff = kit.impact.hitStop(f, { at: 24, hold: 3 });
  const f2 = kit.camera_fx.onTwos(fEff, 2);
  const t = fEff / env.fps;
  const t2 = f2 / env.fps;

  // Contract: 85mm locked-off (0 px shake), symmetrical centered push-in 1.00 -> 1.12
  // + slow tilt-up from boots to helmet f20..f75.
  // Brief impactShake ONLY on f24..f27 boot strike.
  const pushZoom = lerp(1.0, 1.12, clamp01(f / 95));
  const tiltU = ease(clamp01((f - 20) / 55), 'easeInOutCubic');
  const tiltY = lerp(-240, 32, tiltU); // low-angle boots -> towering full body & helmet
  const shake = f >= 24 && f <= 28
    ? kit.impact.impactShake(f, { at: 24, intensity: 10, decay: 0.45, seed })
    : { x: 0, y: 0, rot: 0 };

  const cam = {
    x: shake.x,
    y: tiltY + shake.y,
    zoom: pushZoom,
    dutchDeg: 0,
  };

  const groundY = 1710;
  const impactU = ease(clamp01((f - 24) / 14), 'easeOutCubic');
  const dryRadius = lerp(110, 340, impactU);

  // Iden stride: f0-f23 step forward, f24 boot strike, f42 second step, f69+ settle dead center
  const strideU = ease(clamp01(f2 / 68), 'easeInOutQuad');
  const idenScale = lerp(2.38, 2.52, strideU);
  const idenY = groundY + lerp(-12, 0, ease(clamp01(f2 / 24), 'easeOutCubic'));
  const idenPose = f2 < 68 ? 'walk_dry_circle' : 'stand_symmetrical';
  const br = motion.breath(t2, { rate: 0.18, amp: 0.35 });

  const subCanvas = env.layer('subject');
  const sctx = subCanvas.getContext('2d');

  withLogical1080(ctx, env, () => {
    withCameraTransform(ctx, W, H, cam, () => {
      // 1. Background (Rain Alley 0.4x/1.0x)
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

      // Background flanking Grunts (0.4x depth, bowed/still)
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
        t: t2,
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
        t: t2,
        seed: seed + 9,
      });

      // Dry circle floor + gravity whomp ripples at f24 boot strike
      drawDryCircleFloor(ctx, 540, groundY + 12, dryRadius, impactU);
      drawSoftShadow(ctx, 540, groundY + 10, 155, 32, 0.65, PALETTE.INK_BLACK);

      // 2. Physics env: gravity distortion + ripples + rain deflected around 1 m dry circle
      if (f >= 24 && f <= 54) {
        const ringProg = clamp01((f - 24) / 26);
        gravityDistortion.draw(ctx, {
          x: 540,
          y: groundY + 8,
          width: W,
          height: H,
          scale: 1.15,
          state: 'radial_blast_ring',
          t,
          seed,
          data: { progress: ringProg },
        });
        kit.physics.splash(ctx, {
          x: 540,
          y: groundY + 8,
          frame: f,
          at: 24,
          size: 1.8,
          seed: seed + 17,
          color: PALETTE.SLIT_WHITE,
        });
      }

      if (f >= 24) {
        kit.physics.ripples(ctx, {
          x: 540,
          y: groundY + 12,
          frame: f,
          at: 24,
          radius: 320,
          count: 6,
          seed: seed + 23,
          color: PALETTE.SLIT_WHITE,
        });
      }

      rainSystem.drawRainLayer(ctx, 'back', { x: 0, y: 0, w: W, h: H }, {
        state: 'dry_circle_deflect',
        pose: 'normal',
        t,
        seed,
        cam,
        dryCircle: { x: 540, y: groundY + 10, r: dryRadius },
        groundY,
      });

      // 3. Iden on env.layer('subject')
      withLogical1080(sctx, env, () => {
        withCameraTransform(sctx, W, H, cam, () => {
          idenChar.draw(sctx, {
            x: 540,
            y: idenY + br.shoulderY * 0.25,
            width: W,
            height: H,
            scale: idenScale,
            facing: 1,
            view: 'front',
            state: 'armored',
            pose: idenPose,
            expression: 'visored_ring',
            light: LIGHT_IDEN_REVEAL,
            t: t2,
            seed: seed + 31,
            data: {
              stepPhase: strideU,
              noEffects: false,
            },
          });
        });
      });

      withCleanCtx(ctx, () => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(subCanvas, 0, 0);
      });

      // Mid/fg rain deflected around dry circle + parting mist (1.6x)
      rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
        state: 'dry_circle_deflect',
        pose: 'normal',
        t,
        seed: seed + 43,
        cam,
        dryCircle: { x: 540, y: groundY + 10, r: dryRadius },
        groundY,
      });

    });

    drawPartingMist(ctx, fEff, t2, seed + 59);
    const partU = ease(clamp01(fEff / 42), 'easeOutCubic');
    steamFrost.draw(ctx, {
      x: 540,
      y: 1380,
      width: W,
      height: H,
      scale: 3.4,
      state: 'boiler_fog',
      pose: 'dry_circle_part',
      t: t2,
      seed: seed + 59,
      data: { dryCircle: { x: 540, y: groundY + 10, r: dryRadius * (0.5 + 0.5 * partU) } },
    });
  });

  // 4. Impact frame on boot strike f24..f25 (2 frames only, respecting impactAllowed)
  const prevImpacts = f === 25 ? [24] : [];
  if ((f === 24 || f === 25) && kit.impact.impactAllowed(prevImpacts, f, env.fps)) {
    kit.impact.impactFrame(ctx, env.w, env.h, {
      style: 'ink',
      subject: subCanvas,
      focus: { x: 540 * env.scale, y: (groundY - 40) * env.scale },
      focusRadius: 460 * env.scale,
      frame: f,
      seed,
    });
  }

  // Lower-left Name Card (f50..f90)
  withLogical1080(ctx, env, () => {
    drawNameCard(ctx, f);
  });
}
