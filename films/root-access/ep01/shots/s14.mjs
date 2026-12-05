/**
 * S14 (0:42.9–0:46.2, 99 f) — WS · Shutter Slit POV
 * Through the horizontal shutter slit: street crowd splits into doorways as the
 * matte-black/ceramic Inquisition armored transport ("INQUISITION · AUDIT UNIT")
 * descends over flooded asphalt (f0-f55), slams down with heavy jolt + splash at f55,
 * rear ramp drops (f64-f78), then settles with steam, thruster hiss & sweeping floodlights (f55-f98).
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawSafeText,
  easeInOutQuad,
  easeOutCubic,
  ensureFontsLoaded,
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
  frames: 99,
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

  // Camera: slit POV handheld 4 px + push-in 1.04->1.20 + heavy vertical impact jolt f55-f61
  const hh = handheldShake(t, 4.0, 1.1, seed);
  const slam = impactShake(f, { at: 55, ampPx: 11, decayFrames: 10, freqHz: 18, seed });
  const vertJolt = (f >= 55 && f <= 61) ? Math.sin(((f - 55) / 6) * Math.PI) * 16 : 0;
  const zoom = lerp(1.04, 1.20, ease(t01, 'easeInOutQuad'));
  const cam = {
    x: hh.x + slam.x,
    y: hh.y + slam.y + vertJolt + lerp(-44, 0, easeOutCubic(t01)),
    zoom,
    shakeX: 0,
    shakeY: 0,
    dutchDeg: 0,
  };

  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Transport descent (f0-f55) -> heavy settle bounce at f55 -> ramp drop f64 -> settle w/ sweeping lights
  // Full-frame 9:16 composition (no dead black letterbox bands)
  const landU = clamp01(f / 55);
  const settleBounce = f >= 55 ? motion.spring(t - 55 / fps, [{ t0: 0, amp: 52 }], { freq: 3.4, damping: 0.26 }) : 0;
  const shipX = lerp(790, 540, easeOutCubic(landU));
  const shipY = lerp(490, 1020, easeInOutQuad(landU)) + settleBounce;
  const shipScale = lerp(0.92, 1.78, easeOutCubic(landU));
  const shipPose = f >= 64 ? 'ramp_open' : (f2 >= 32 && f2 < 55 ? 'landing' : 'idle');
  const shipState = f < 68 ? 'landing_vapor' : 'parked_lights_on';

  // Crowd scatters left/right into alcoves f0-f42
  const scatterU = clamp01(f / 42);
  const leftCrowdX = lerp(380, 130, easeOutCubic(scatterU));
  const rightCrowdX = lerp(700, 950, easeOutCubic(scatterU));

  const sub = env.layer('subject');
  const subCtx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const envOpts = { width: W, height: H, view: 'perspective', state: 'neon_rain', pose: 'cam_center', cam, t, seed, alley: { angle: 'reverse', signs: 'kat4_cyan', neonPalette: 'cold_white', clutter: 'pipes_heavy', streetDepth: 'narrow' } };
    rainAlley.drawLayer(ctx, 'sky', envOpts);
    rainAlley.drawLayer(ctx, 'far', envOpts);
    rainAlley.drawLayer(ctx, 'mid', envOpts);

    // Thruster rain wash ripples & heavy touchdown splash on asphalt
    if (f >= 10 && f <= 82) {
      withCameraTransform(ctx, W, H, cam, () => {
        ripples(ctx, { x: shipX - 125, y: 1245, frame: f, at: 20, count: 4, seed: seed + 1, size: 1.5 });
        ripples(ctx, { x: shipX + 125, y: 1245, frame: f, at: 36, count: 4, seed: seed + 2, size: 1.5 });
        ripples(ctx, { x: shipX, y: 1270, frame: f, at: 55, count: 6, seed: seed + 3, size: 2.2 });
        kit.physics.splash(ctx, { x: shipX - 95, y: 1265, frame: f, at: 55, size: 1.85, seed: seed + 31 });
        kit.physics.splash(ctx, { x: shipX + 95, y: 1265, frame: f, at: 55, size: 1.85, seed: seed + 32 });
      });
    }

    // Subject layer: scattering crowd + armored transport
    subCtx.save();
    subCtx.scale(env.scale ?? 1, env.scale ?? 1);
    withCameraTransform(subCtx, W, H, cam, () => {
      bystanders.draw(subCtx, {
        x: leftCrowdX,
        y: 1230,
        scale: 0.86,
        view: 'back',
        state: 'doorway_watchers',
        pose: 'coat_worker',
        t,
        seed: seed + 4,
        light: ALLEY_LIGHT,
      });
      bystanders.draw(subCtx, {
        x: rightCrowdX,
        y: 1235,
        scale: 0.88,
        view: 'back',
        state: 'doorway_watchers',
        pose: 'hooded_youth',
        t,
        seed: seed + 5,
        light: ALLEY_LIGHT,
      });

      // Hydraulic struts unfolding indicator (2s)
      if (f2 >= 32) {
        const strutDrop = clamp01((f2 - 32) / 14) * 36;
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
        t: f >= 32 && f < 64 ? t2 : t,
        seed: seed + 6,
        light: ALLEY_LIGHT,
      });

      // Stencil hull label "INQUISITION · AUDIT UNIT" lit by the ship's own lights
      ensureFontsLoaded();
      withCleanCtx(subCtx, () => {
        subCtx.translate(shipX, shipY);
        subCtx.scale(shipScale, shipScale);
        if (shipPose === 'landing' || shipState === 'landing_vapor') {
          subCtx.rotate(-0.045);
        }
        // Dark stencil plate on upper-rear hull above the crimson stripe, lit by hull floodlights
        subCtx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.8);
        subCtx.beginPath();
        subCtx.roundRect(-146, -46, 206, 24, 3);
        subCtx.fill();
        subCtx.strokeStyle = hexToRgba(PALETTE.SLIT_WHITE, 0.55);
        subCtx.lineWidth = 1.2;
        subCtx.stroke();

        // Subtle self-illuminated sheen over the stencil plate
        const litGrad = subCtx.createLinearGradient(-146, -46, 60, -22);
        litGrad.addColorStop(0, hexToRgba(PALETTE.SLIT_WHITE, 0.16));
        litGrad.addColorStop(0.5, hexToRgba(PALETTE.SYSTEM_WHITE, 0.24));
        litGrad.addColorStop(1, hexToRgba(PALETTE.SLIT_WHITE, 0.08));
        subCtx.fillStyle = litGrad;
        subCtx.fillRect(-144, -45, 202, 22);

        drawSafeText(subCtx, 'INQUISITION · AUDIT UNIT', -43, -34, {
          s: 1,
          size: 13,
          bold: true,
          color: PALETTE.PURE_WHITE,
          strokeColor: PALETTE.INK_BLACK,
          strokeWidth: 2.4,
          align: 'center',
          baseline: 'middle',
        });
      });
    });
    subCtx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Sweeping floodlight cones during settle (f56-f98)
    if (f >= 56) {
      const sweepU = clamp01((f - 56) / 42);
      const sweepAngle = Math.sin(sweepU * Math.PI * 2.2) * 0.38;
      withCameraTransform(ctx, W, H, cam, () => {
        withCleanCtx(ctx, () => {
          ctx.globalCompositeOperation = 'lighter';
          for (const side of [-1, 1]) {
            const ox = shipX + side * 120 * shipScale * 0.45;
            const oy = shipY + 25 * shipScale * 0.45;
            ctx.save();
            ctx.translate(ox, oy);
            ctx.rotate(sweepAngle + side * 0.14);
            const beam = ctx.createLinearGradient(0, 0, 0, 620);
            beam.addColorStop(0, hexToRgba(PALETTE.PURE_WHITE, 0.34));
            beam.addColorStop(0.5, hexToRgba(PALETTE.SLIT_WHITE, 0.15));
            beam.addColorStop(1, hexToRgba(PALETTE.SLIT_WHITE, 0));
            ctx.fillStyle = beam;
            ctx.beginPath();
            ctx.moveTo(-24, 0);
            ctx.lineTo(24, 0);
            ctx.lineTo(190, 620);
            ctx.lineTo(-190, 620);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        });
      });
    }

    // Undercarriage steam billowing after slam (f55-f98)
    if (f >= 55) {
      const steamSlide = lerp(0, 180, clamp01((f - 55) / 43));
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

    // Radial thruster rain blast (f10-f60) + 3-layer alley rain filling full 1080x1920 frame
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: f >= 10 && f <= 60 ? 'wind_gust' : 'heavy',
      t,
      seed: seed + 8,
      cam,
      wind: f >= 10 && f <= 60 ? 0.35 : 0.16,
    });
  });
}
