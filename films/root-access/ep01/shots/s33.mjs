/**
 * S33 (f2454..f2627, 174 f / 5.8 s) — LA Full-Body -> Front-On MCU · Hero Walk Into Rain
 * Val steps out of the dark doorway into the flooded street in his outer layer (soaked,
 * hem catching the wind), copper spike sparking in his right hand; white steam hisses off
 * his collar and forearms; cyan lines glow on his neck. At f90 camera punches to front-on MCU.
 *
 * Contract: TU LA full-body push-in 1.00 -> 1.08 f0-f89, punch to front-on MCU 35mm handheld
 *           2 px f90-f173; cadence 2s (stride/cloth), 1s (rain/steam/sparks).
 * Voice: EP01_L15 VAL ("बस मोहल्ले का मिस्त्री। जो तुम लोग तोड़ते हो… मैं जोड़ता हूँ।")
 *        f48-f82 + f94-f166.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  withCleanCtx,
  withDofBlur,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as copperSpike from '../../assets/props/copper_spike.mjs';
import * as plasmaSparks from '../../assets/fx/plasma_and_sparks.mjs';
import * as rootVeins from '../../assets/fx/root_veins.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import { drawSceneCharacterLight, microHeadDrift, organicBreath } from './_shop_common.mjs';

export const meta = {
  id: 'S33',
  frames: 174,
  satsuei: 'alley_rain',
  captions: [
    { t0: 48 / 30, t1: 86 / 30, text: 'Bas mohalle ka mechanic.' },
    { t0: 88 / 30, t1: 168 / 30, text: 'Jo tum log todte ho… main jodta hoon.' },
  ],
};

const W = 1080;
const H = 1920;

function sampleValMouth(f, env) {
  try {
    const m = env.lipsync.mouthAt(env.globalT, 'VAL');
    if (m && m.talking) return m;
  } catch {
    // Fallback to syllable-rate mouth flap over EP01_L15 windows
  }
  const inPhrase1 = f >= 48 && f <= 82;
  const inPhrase2 = f >= 94 && f <= 166 && !(f >= 126 && f <= 135);
  if (!inPhrase1 && !inPhrase2) {
    return { open: 0, shape: 'closed', talking: false };
  }
  const f2 = env.kit.camera_fx.onTwos(f, 2);
  const shapes = ['A', 'M', 'E', 'O', 'A', 'E'];
  const shape = shapes[Math.floor(f2 / 4) % shapes.length];
  const open = shape === 'A' ? 0.62 : shape === 'O' ? 0.52 : shape === 'E' ? 0.4 : 0.12;
  return { open, shape, talking: true };
}

function drawCollarSteam(ctx, x, y, t, intensity) {
  withCleanCtx(ctx, () => {
    for (let i = 0; i < 8; i++) {
      const u = (i / 8 + t * 0.65) % 1;
      const sx = x + Math.sin(u * 4.5 + i * 1.4 + t * 3) * (36 + u * 44);
      const sy = y - u * 110;
      const r = 10 + u * 26;
      const a = Math.sin(u * Math.PI) * 0.28 * intensity;
      ctx.fillStyle = hexToRgba(PALETTE.STEAM_WHITE, a);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;
  const { splash, ripples, drawRainOnBody } = kit.physics;

  const isMCU = f >= 90;
  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const br = organicBreath(motion, t2, { rate: 0.3, amp: isMCU ? 1.45 : 1.1, lagFrames: 3 });
  const drift = microHeadDrift(t, seed + 13, isMCU ? 0.85 : 0.3);
  const blk = motion.blink(t, seed + 11);

  // Camera: f0-f89 low-angle LA full-body push-in 1.00 -> 1.12; f90-f173 punch to front-on MCU 35mm handheld 4.5 px + push 1.00 -> 1.14
  let cam;
  if (!isMCU) {
    const pushU = clamp01(f / 89);
    const zoom = lerp(1.0, 1.12, ease(pushU, 'easeInOutQuad'));
    cam = { x: 0, y: lerp(64, 4, pushU), zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };
  } else {
    const hh = handheldShake(t, 4.5, 1.35, seed + 33);
    const punchU = clamp01((f - 90) / 83);
    cam = { x: hh.x, y: hh.y, zoom: lerp(1.0, 1.14, ease(punchU, 'easeInOutQuad')), shakeX: 0, shakeY: 0, dutchDeg: 0 };
  }

  // MCU acting (f90-f173): head turns from slight 3/4 (-0.24) to dead-on (0.0) with overshoot settle, chin lifts on "main jodta hoon"
  const mcuTurnU = isMCU ? motion.overshoot(clamp01((f2 - 90) / 22), 1.3) : 0;
  const mcuHeadTurn = isMCU ? lerp(-0.24, 0.0, mcuTurnU) : 0;
  const mcuHeadTilt = isMCU ? lerp(-0.05, 0.04, ease(clamp01((f2 - 125) / 24), 'easeInOutQuad')) : 0;
  const mcuGazeX = isMCU ? lerp(-0.25, 0.0, clamp01((f2 - 90) / 18)) : 0;

  // Hero walk stride f0-f47: steps out of doorway into rain (f18 puddle splash)
  const walkU = clamp01(f2 / 47);
  const valScaleLA = lerp(2.25, 2.65, ease(walkU, 'easeOutCubic'));
  const valYLA = lerp(1640, 1745, ease(walkU, 'easeOutCubic'));
  const valPoseLA = f2 < 15 ? 'stand_idle' : f2 < 46 ? 'step_rain' : 'stand_idle';

  // Cyan neck pulse once at f132 ("main jodta hoon.")
  const neckPulse = f >= 132 && f <= 148 ? Math.sin(((f - 132) / 16) * Math.PI) : 0;
  const mouth = sampleValMouth(f, env);
  const expr = f >= 120 ? 'determined' : 'focused';

  const valLight = {
    key: PALETTE.SLIT_WHITE,
    keyDir: [0.22, -0.92],
    keyIntensity: 0.78,
    rim: PALETTE.ROOT_CYAN,
    rimSide: 'left',
    rimIntensity: 0.65 + neckPulse * 0.25,
    ambient: 0.18,
  };

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const bgCam = isMCU ? { ...cam, x: cam.x * 0.4, y: cam.y * 0.4, zoom: 1 + (cam.zoom - 1) * 0.4 } : cam;
    const envOpts = {
      width: W,
      height: H,
      view: 'perspective',
      state: 'neon_rain',
      pose: 'cam_center',
      cam: bgCam,
      t,
      seed,
      alley: { angle: 'puddle_low', signs: 'kat4_cyan', neonPalette: 'cyan_amber', clutter: 'clean', streetDepth: 'wide' },
    };
    if (isMCU) {
      withDofBlur(ctx, W, H, 0.58, (bctx) => {
        withCleanCtx(bctx, () => {
          bctx.translate(W * 0.5, H * 0.5);
          bctx.scale(1.26, 1.26);
          bctx.translate(-W * 0.5, -H * 0.5);
          rainAlley.drawLayer(bctx, 'sky', envOpts);
          rainAlley.drawLayer(bctx, 'far', envOpts);
        });
      });
      drawSceneCharacterLight(ctx, {
        x: 540,
        y: 890,
        keyColor: PALETTE.SLIT_WHITE,
        keySide: 'right',
        rimColor: PALETTE.ROOT_CYAN,
        keyAlpha: 0.24,
        rimAlpha: 0.3 + neckPulse * 0.14,
        aoAlpha: 0.52,
      });
    } else {
      rainAlley.drawLayer(ctx, 'sky', envOpts);
      rainAlley.drawLayer(ctx, 'far', envOpts);
      rainAlley.drawLayer(ctx, 'mid', envOpts);
    }

    // Puddle splash & ripples on footstep at f18
    if (!isMCU && f >= 18) {
      withCameraTransform(ctx, W, H, cam, () => {
        splash(ctx, { x: 525, y: 1735, frame: f, at: 18, size: 1.75, seed: seed + 1 });
        ripples(ctx, { x: 525, y: 1735, frame: f, at: 18, count: 4, size: 1.85, seed: seed + 1 });
      });
    }

    // 1.0x Subject layer: Val LA full-body (f0-89) -> Front-On MCU (f90-173)
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      if (!isMCU) {
        valChar.draw(sctx, {
          x: 540,
          y: valYLA + br.shoulderY,
          scale: valScaleLA,
          view: 'front',
          state: 'root_active',
          pose: valPoseLA,
          expression: expr,
          viseme: mouth.shape,
          mouthOpen: mouth.open,
          t: t2,
          seed: seed + 2,
          light: valLight,
          physics: {
            t: t2,
            vel: { x: 0, y: f2 < 46 ? 4.8 : 1.2 },
            wind: { dir: -1, strength: 1.35 },
            seed: seed + 2,
          },
        });

        // Copper spike in Val's right hand sparking cyan-orange
        const spX = 320;
        const spY = valYLA - 600 + br.shoulderY;
        copperSpike.draw(sctx, {
          x: spX,
          y: spY,
          scale: 1.72,
          view: '3/4',
          state: 'root_cyan_arc',
          t,
          seed: seed + 3,
          light: valLight,
        });
        if (f >= 10) {
          plasmaSparks.draw(sctx, {
            x: spX - 58,
            y: spY + 215,
            scale: 0.72,
            state: 'solder_sparks',
            t,
            seed: seed + 4,
          });
        }
      } else {
        // Front-on MCU (f90-f173) with head turn, chin tilt, blink & breath (body continues past bottom)
        valChar.draw(sctx, {
          x: 540 + drift.x,
          y: 4760 + br.shoulderY + drift.y,
          scale: 9.2,
          view: 'front',
          state: 'root_active',
          pose: 'stand_idle',
          expression: expr,
          blink: blk,
          headTurn: mcuHeadTurn + drift.turn,
          headTilt: mcuHeadTilt + drift.tilt,
          gazeX: mcuGazeX,
          viseme: mouth.shape,
          mouthOpen: mouth.open,
          t: t2,
          seed: seed + 2,
          light: valLight,
          physics: {
            t: t2,
            vel: { x: 0, y: 0 },
            wind: { dir: -1, strength: 0.85 },
            seed: seed + 2,
          },
        });

        // Cyan neck lines pulse at f132
        withCleanCtx(sctx, () => {
          sctx.beginPath();
          sctx.rect(340, 1020 + br.shoulderY, 400, 420);
          sctx.clip();
          rootVeins.draw(sctx, {
            x: 540 + drift.x,
            y: 1260 + br.shoulderY,
            scale: 0.48,
            state: 'neck_veins',
            progress: 0.72 + neckPulse * 0.28,
            t,
            seed: seed + 5,
          });
        });
      }
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Rain spray ticks off Val's shoulders + hot-skin collar steam (1s)
    withCameraTransform(ctx, W, H, cam, () => {
      if (!isMCU && f >= 15) {
        drawRainOnBody(ctx, { x: 540, y: valYLA - 980, w: 380, h: 200 }, { frame: f, seed, rate: 1.25 });
        drawCollarSteam(ctx, 540, valYLA - 950, t, 1.0);
      } else if (isMCU) {
        drawRainOnBody(ctx, { x: 540, y: 1120, w: 380, h: 140 }, { frame: f, seed, rate: 1.3 });
        drawCollarSteam(ctx, 540, 1140, t, 0.85);
      }
    });

    // 1.6x Rain foreground layer
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: 'heavy',
      t,
      seed: seed + 7,
      cam,
    });
  });
}
