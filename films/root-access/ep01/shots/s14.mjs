/**
 * S14 (0:35.2–0:37.2, 60 f) — WS · Shutter Slit POV
 * Through the horizontal shutter slit (letterbox 0.42): street crowd splits into
 * doorways as the matte-black Inquisition armored transport descends over flooded
 * asphalt, hydraulic legs extend (f18), thrusters blast rain outward (f7-f34),
 * slams down at f30, rear ramp drops (f36-f49).
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  easeInOutQuad,
  easeOutCubic,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as bystanders from '../../assets/characters/bystanders.mjs';
import * as hoverTransport from '../../assets/props/hover_transport.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import * as steamAndFrost from '../../assets/fx/steam_and_frost.mjs';
import {
  ease,
  handheldShake,
  letterbox,
  pushIn,
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';

const W = 1080;
const H = 1920;

export const meta = {
  id: 'S14',
  frames: 60,
  satsuei: 'alley_rain',
  captions: [],
};

const ALLEY_LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [-0.45, -0.85],
  keyIntensity: 0.78,
  rim: PALETTE.ROOT_CYAN,
  rimSide: 'right',
  rimIntensity: 0.55,
  ambient: 0.18,
});

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;
  const { impactShake } = kit.impact;
  const { ripples } = kit.physics;
  const t01 = clamp01(f / (meta.frames - 1));

  // Camera: slit POV handheld 4 px + push-in 1.00->1.14 + 5-frame vertical impact jolt f30-f35
  const hh = handheldShake(t, 4.0, 1.1, seed);
  const slam = impactShake(f, { at: 30, ampPx: 9, decayFrames: 8, freqHz: 18, seed });
  const vertJolt = (f >= 30 && f <= 35) ? Math.sin(((f - 30) / 5) * Math.PI) * 14 : 0;
  const zoom = pushIn(t01, 0.14, 'easeInOutQuad');
  const cam = {
    x: hh.x + slam.x,
    y: hh.y + slam.y + vertJolt,
    zoom,
    shakeX: 0,
    shakeY: 0,
    dutchDeg: 0,
  };

  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Transport descent (f0-f30) -> heavy settle bounce at f30 -> ramp drop f36-f49 -> settle
  // At scale 1.55 (440 * 1.55 = 682 px), transport fills ~63% of frame width at landing (>= 45%)
  const landU = clamp01(f / 30);
  const settleBounce = f >= 30 ? motion.spring(t - 30 / fps, [{ t0: 0, amp: 42 }], { freq: 3.6, damping: 0.28 }) : 0;
  const shipX = lerp(780, 540, easeOutCubic(landU));
  const shipY = lerp(650, 965, easeInOutQuad(landU)) + settleBounce;
  const shipScale = lerp(0.78, 1.55, easeOutCubic(landU));
  const shipPose = f >= 36 ? 'ramp_open' : (f2 >= 18 && f2 < 30 ? 'landing' : 'idle');
  const shipState = f < 41 ? 'landing_vapor' : 'parked_lights_on';

  // Crowd scatters left/right into alcoves f0-f24
  const scatterU = clamp01(f / 24);
  const leftCrowdX = lerp(390, 145, easeOutCubic(scatterU));
  const rightCrowdX = lerp(690, 935, easeOutCubic(scatterU));

  const sub = env.layer('subject');
  const subCtx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const envOpts = { width: W, height: H, view: 'perspective', state: 'neon_rain', pose: 'cam_center', cam, t, seed, alley: { angle: 'reverse', signs: 'kat4_cyan', neonPalette: 'cold_white', clutter: 'pipes_heavy', streetDepth: 'narrow' } };
    rainAlley.drawLayer(ctx, 'sky', envOpts);
    rainAlley.drawLayer(ctx, 'far', envOpts);
    rainAlley.drawLayer(ctx, 'mid', envOpts);

    // Thruster rain wash ripples on asphalt (f7-f34)
    if (f >= 7 && f <= 45) {
      withCameraTransform(ctx, W, H, cam, () => {
        ripples(ctx, { x: shipX - 110, y: 1170, frame: f, at: 12, count: 4, seed: seed + 1, size: 1.4 });
        ripples(ctx, { x: shipX + 110, y: 1170, frame: f, at: 18, count: 4, seed: seed + 2, size: 1.4 });
        ripples(ctx, { x: shipX, y: 1190, frame: f, at: 30, count: 5, seed: seed + 3, size: 1.8 });
      });
    }

    // Subject layer: scattering crowd + armored transport
    subCtx.save();
    subCtx.scale(env.scale ?? 1, env.scale ?? 1);
    withCameraTransform(subCtx, W, H, cam, () => {
      bystanders.draw(subCtx, {
        x: leftCrowdX,
        y: 1150,
        scale: 0.72,
        view: 'back',
        state: 'doorway_watchers',
        pose: 'coat_worker',
        t,
        seed: seed + 4,
        light: ALLEY_LIGHT,
      });
      bystanders.draw(subCtx, {
        x: rightCrowdX,
        y: 1155,
        scale: 0.74,
        view: 'back',
        state: 'doorway_watchers',
        pose: 'hooded_youth',
        t,
        seed: seed + 5,
        light: ALLEY_LIGHT,
      });

      // Hydraulic struts unfolding indicator (2s)
      if (f2 >= 18) {
        const strutDrop = clamp01((f2 - 18) / 10) * 34;
        subCtx.strokeStyle = PALETTE.SHOP_STEEL_LIGHT;
        subCtx.lineWidth = 6;
        for (const sx of [-120, 120]) {
          subCtx.beginPath();
          subCtx.moveTo(shipX + sx, shipY + 30);
          subCtx.lineTo(shipX + sx * 1.08, shipY + 55 + strutDrop);
          subCtx.stroke();
        }
      }

      hoverTransport.draw(subCtx, {
        x: shipX,
        y: shipY,
        scale: shipScale,
        view: '3/4',
        state: shipState,
        pose: shipPose,
        t: f >= 18 && f < 36 ? t2 : t,
        seed: seed + 6,
        light: ALLEY_LIGHT,
      });
    });
    subCtx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Undercarriage steam billowing after slam (f30-f59)
    if (f >= 30) {
      const steamSlide = lerp(0, 140, clamp01((f - 30) / 29));
      withCameraTransform(ctx, W, H, cam, () => {
        steamAndFrost.draw(ctx, {
          x: shipX - steamSlide,
          y: 1130,
          scale: 1.75,
          state: 'boiler_fog',
          t,
          seed: seed + 7,
        });
        steamAndFrost.draw(ctx, {
          x: shipX + steamSlide,
          y: 1140,
          scale: 1.65,
          state: 'boiler_fog',
          t: t + 0.3,
          seed: seed + 17,
        });
      });
    }

    // Radial thruster rain blast (f7-f34) + 3-layer alley rain
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: f >= 7 && f <= 34 ? 'wind_gust' : 'heavy',
      t,
      seed: seed + 8,
      cam,
      wind: f >= 7 && f <= 34 ? 0.35 : 0.16,
    });

    // Horizontal shutter slit letterbox mask (0.42 open ratio) + corrugated slit edge (1.6x)
    letterbox(ctx, W, H, 0.42, PALETTE.INK_BLACK);

    const openH = H * 0.42;
    const barH = (H - openH) * 0.5;
    withCleanCtx(ctx, () => {
      const edgeY = cam.y * 0.6;
      ctx.strokeStyle = hexToRgba(PALETTE.SLIT_WHITE, 0.32);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, barH + edgeY);
      ctx.lineTo(W, barH + edgeY);
      ctx.moveTo(0, H - barH + edgeY);
      ctx.lineTo(W, H - barH + edgeY);
      ctx.stroke();
    });
  });
}
