/**
 * S08 (f600..f719, 120 f / 4.0 s) — Macro CU · Spike Into Flood Grate (37.0°C -> 37.8°C)
 * Tight low-angle Macro CU: Val's right hand (fingers wrapped tightly around copper grip,
 * bare thumb touching port-linked lead) slams the spike straight between the iron bars of
 * the flooded municipal power grate. Cyan root veins ignite up the BACK/side of Val's neck
 * beneath his grey hoodie collar. Top-left HUD ticks 37.0°C -> 37.8°C.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as floodGrate from '../../assets/props/flood_grate.mjs';
import * as copperSpike from '../../assets/props/copper_spike.mjs';
import * as heatHud from '../../assets/hud/heat_hud.mjs';
import * as rootVeins from '../../assets/fx/root_veins.mjs';
import * as plasmaSparks from '../../assets/fx/plasma_and_sparks.mjs';
import * as steamAndFrost from '../../assets/fx/steam_and_frost.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S08',
  frames: 120,
  satsuei: 'root_ignition',
  satsueiOverrides: {
    bloom: { threshold: 0.56, radius: 34, intensity: 0.9, tint: PALETTE.ROOT_CYAN },
  },
  captions: [],
};

const W = 1080;
const H = 1920;

function drawSpikeDriveHand(c, handX, handY) {
  // Val's right forearm (grey hoodie sleeve + black duster cuff) & wrapped fingers driving spike downward
  c.save();
  c.translate(handX, handY);
  c.strokeStyle = PALETTE.INK_BLACK;
  c.lineWidth = 4;

  // Forearm angled down from upper-right
  c.beginPath();
  c.moveTo(95, -280);
  c.lineTo(185, -240);
  c.lineTo(54, -20);
  c.lineTo(-24, -42);
  c.closePath();
  c.fillStyle = '#4B525E'; // grey hoodie sleeve
  c.fill();
  c.stroke();

  // Black duster cuff edge
  c.beginPath();
  c.moveTo(85, -265);
  c.lineTo(195, -225);
  c.lineTo(155, -145);
  c.lineTo(48, -185);
  c.closePath();
  c.fillStyle = '#181B22';
  c.fill();
  c.stroke();

  // Wrapped fingers & bare thumb clamping the copper spike handle
  const skin = '#D4A585';
  const shadow = '#A47558';
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.roundRect(-34, -44 + i * 24, 72, 20, 9);
    c.fillStyle = i % 2 === 0 ? skin : shadow;
    c.fill();
    c.stroke();
  }
  // Bare thumb pressing port-linked copper lead
  c.beginPath();
  c.roundRect(-48, -60, 42, 26, 11);
  c.fillStyle = skin;
  c.fill();
  c.stroke();
  c.restore();
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit } = env;
  const { onTwos } = kit.camera_fx;
  const { hitStop, impactBurst, impactShake, splash, ripples } = kit.impact
    ? { ...kit.impact, ...kit.physics }
    : { ...kit.physics };

  // Hit-stop 3 frames at slam impact f22..f24 (hitStop returns a number)
  const simF = hitStop(f, { at: 22, hold: 3 });
  const f2 = onTwos(simF);
  const t2 = f2 / fps;

  // Camera: 45 deg downward push-in 1.00 -> 1.12 + 4 px impact shake at f22-f34
  const pushU = clamp01(f / (meta.frames - 1));
  const shake = impactShake(f, { at: 22, ampPx: 6, decayFrames: 14, freqHz: 22, seed });
  const cam = {
    x: shake.x,
    y: lerp(-12, 16, pushU) + shake.y,
    zoom: lerp(1.0, 1.12, ease(pushU, 'easeOutQuad')),
    dutchDeg: -3,
  };

  // Arm drives down f0-f22, locks into grate at f22, cyan veins flare f24-f90
  const driveU = ease(clamp01(simF / 22), 'easeInCubic');
  const ignited = f >= 22;
  const veinU = ignited ? clamp01((f - 24) / 48) : 0;
  const spikeHandX = lerp(655, 590, driveU);
  const spikeHandY = lerp(740, 1280, driveU);

  // Top-left heat HUD: 37.0°C -> 37.8°C
  const tempC = lerp(37.0, 37.8, ease(clamp01((f - 22) / 36), 'easeOutCubic'));

  const sceneLight = {
    key: ignited ? PALETTE.ROOT_CYAN_PALE : PALETTE.SLIT_WHITE,
    keyDir: [0.25, 0.85],
    keyIntensity: ignited ? 0.88 : 0.68,
    rim: PALETTE.ROOT_CYAN,
    rimSide: 'right',
    rimIntensity: ignited ? 0.78 : 0.28,
    ambient: 0.2,
  };

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    // Dark wet street & rain backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#060A11');
    bg.addColorStop(0.6, '#0D1520');
    bg.addColorStop(1, '#05080D');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    withCameraTransform(ctx, W, H, cam, () => {
      // Flooded municipal power grate at bottom-center
      floodGrate.draw(ctx, {
        x: 560,
        y: 1510,
        scale: 2.3,
        view: '3/4',
        state: ignited ? 'cyan_undervolt' : 'wet_dark',
        t,
        seed: seed + 1,
      });

      if (ignited) {
        withCleanCtx(ctx, () => {
          ctx.globalCompositeOperation = 'lighter';
          drawGlow(ctx, 575, 1460, 420, PALETTE.ROOT_CYAN, 0.45 * clamp01((f - 22) / 14));
        });
        ripples(ctx, [
          { x: 575, y: 1475, at: 22 / fps, maxR: 260 },
          { x: 575, y: 1475, at: 32 / fps, maxR: 340 },
        ], t);
        splash(ctx, [{ x: 575, y: 1465, at: 22 / fps, seed: seed + 2 }], t);
      }
    });

    rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
      t,
      seed: seed + 3,
      density: 0.9,
      wind: -0.15,
      opacity: 0.48,
    });

    // 1.0x Subject: Val's profile/back-of-neck (upper-left) + right hand slamming spike into grate
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      // Val upper-left macro showing BACK/side of neck (never front throat!)
      valChar.draw(sctx, {
        x: 245,
        y: 1210,
        scale: 3.1,
        facing: 1,
        view: 'macro_neck_port',
        state: ignited ? 'root_active' : 'duster_cold',
        expression: 'strained',
        t: t2,
        seed: seed + 4,
        light: sceneLight,
      });

      // Cyan root veins strictly on BACK/side of neck beneath grey hoodie collar
      if (ignited) {
        withCleanCtx(sctx, () => {
          sctx.beginPath();
          sctx.rect(40, 390, 390, 480);
          sctx.clip();
          rootVeins.draw(sctx, {
            x: 220,
            y: 650,
            scale: 0.58,
            state: 'neck_veins',
            progress: veinU,
            t,
            seed: seed + 5,
          });
        });
      }

      // Copper grounding spike driven straight down between grate bars
      copperSpike.draw(sctx, {
        x: spikeHandX - 4,
        y: spikeHandY + 115,
        scale: 1.95,
        facing: 1,
        view: 'front',
        state: ignited ? 'root_cyan_arc' : 'wet_rain',
        t,
        seed: seed + 6,
      });

      // Val's right hand & wrapped fingers gripping spike handle
      drawSpikeDriveHand(sctx, spikeHandX, spikeHandY);

      if (ignited) {
        plasmaSparks.draw(sctx, {
          x: 575,
          y: 1460,
          width: 420,
          height: 360,
          state: 'baton_arc',
          t,
          seed: seed + 7,
        });
        steamAndFrost.draw(sctx, {
          x: 440,
          y: 1250,
          width: 280,
          height: 260,
          state: 'water_boil',
          t,
          seed: seed + 8,
        });
      }
    });
    sctx.restore();
  });

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(sub, 0, 0);
  ctx.restore();

  withLogical1080(ctx, env, () => {
    // Impact burst at slam frame f22
    impactBurst(ctx, {
      x: 575,
      y: 1465,
      radius: 360,
      color: PALETTE.ROOT_CYAN,
      frame: f,
      at: 22,
      seed: seed + 9,
    });

    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      t,
      seed: seed + 10,
      density: 1.0,
      wind: -0.16,
      opacity: 0.65,
    });

    // Top-left heat HUD: 37.0°C -> 37.8°C
    heatHud.draw(ctx, {
      x: 0,
      y: 0,
      width: W,
      height: H,
      state: 'normal_cyan_white',
      value: tempC,
      t,
      seed: seed + 11,
    });
  });
}

export default { meta, draw };
