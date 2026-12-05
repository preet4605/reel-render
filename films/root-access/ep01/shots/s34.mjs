/**
 * S34 (f2628..f2732, 105 f / 3.5 s) — ECU · Face-Off & Smash to Black
 * Val's face front-on, rain streaming down, orange eye-rings and cyan neck lines glowing;
 * Iden's crimson-orange visor ring reflects inside his pupils. Hold, then smash cut to #000000
 * (transitionOut: smashToBlack:4f handled by render_ep01.mjs compositor).
 *
 * Contract: TU slow push-in 1.00 -> 1.05 linear; cadence 1s (rain/flicker), 2s (ring pulse).
 * FX: ringPulse [{ f: 45 }], rainFlicker [{ f: 75 }].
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
import * as idenChar from '../../assets/characters/iden.mjs';
import * as rootVeins from '../../assets/fx/root_veins.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import { drawSceneCharacterLight, microHeadDrift, organicBreath } from './_shop_common.mjs';

export const meta = {
  id: 'S34',
  frames: 105,
  satsuei: 'root_ignition',
  captions: [],
};

const W = 1080;
const H = 1920;

function drawIdenVisorReflection(ctx, eyeX, eyeY, sharpness) {
  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = hexToRgba(PALETTE.WARDEN_RED, 0.58 * sharpness);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeY, 11, 5.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    drawGlow(ctx, eyeX, eyeY, 16, PALETTE.HEAT_ORANGE, 0.25 * sharpness);
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;

  // Contract: TU visible push-in 1.00 -> 1.16 linear
  const t01 = f / Math.max(1, meta.frames - 1);
  const zoom = lerp(1.0, 1.16, t01);
  const cam = { x: Math.sin(t * 0.9) * 2.5, y: lerp(14, -18, t01), zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const br = organicBreath(motion, t2, { rate: 0.28, amp: 1.5, lagFrames: 3 });
  const drift = microHeadDrift(t, seed + 14, 0.7);

  // Acting: subtle resolute head turn (-0.18 -> 0.0) & chin-set over f0..f40 as he locks onto Iden
  const lockU = clamp01(f2 / 40);
  const headTurn = lerp(-0.18, 0.0, motion.overshoot(lockU, 1.2));
  const headTilt = lerp(-0.04, 0.03, clamp01(f2 / 55));
  const gazeX = lerp(-0.22, 0.0, lockU);

  // f0-f44: Iden's visor ring reflection sharpens in Val's pupils
  const reflectionSharpness = lerp(0.55, 1.0, clamp01(f / 44));
  // f45: subtle orange ring pulse (2s)
  const ringPulse = f2 >= 45 && f2 <= 59 ? Math.sin(((f2 - 45) / 14) * Math.PI) : 0;
  // f75: rain flicker (1s)
  const rainFlicker = f >= 75 && f <= 81 ? 0.55 + 0.45 * Math.sin((f - 75) * 2.1) : 1.0;

  const valLight = {
    key: PALETTE.SLIT_WHITE,
    keyDir: [0.1, -0.95],
    keyIntensity: 0.72 * rainFlicker,
    rim: PALETTE.ROOT_CYAN,
    rimSide: 'both',
    rimIntensity: 0.78,
    ambient: 0.14,
  };

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const bgCam = { ...cam, x: cam.x * 0.4, y: cam.y * 0.4, zoom: 1 + (cam.zoom - 1) * 0.4 };
    const envOpts = {
      width: W,
      height: H,
      view: 'perspective',
      state: 'neon_rain',
      pose: 'cam_center',
      cam: bgCam,
      t,
      seed,
      alley: { angle: 'narrow', signs: 'dense_neon', neonPalette: 'red_cyan', clutter: 'clean', streetDepth: 'narrow' },
    };
    withDofBlur(ctx, W, H, 0.68, (bctx) => {
      withCleanCtx(bctx, () => {
        bctx.translate(W * 0.5, H * 0.5);
        bctx.scale(1.3, 1.3);
        bctx.translate(-W * 0.5, -H * 0.5);
        rainAlley.drawLayer(bctx, 'sky', envOpts);
        rainAlley.drawLayer(bctx, 'far', envOpts);
      });
    });

    drawSceneCharacterLight(ctx, {
      x: 540,
      y: 940,
      keyColor: PALETTE.SLIT_WHITE,
      keySide: 'left',
      rimColor: PALETTE.ROOT_CYAN,
      keyAlpha: 0.22 * rainFlicker,
      rimAlpha: 0.34,
      aoAlpha: 0.56,
    });

    // 1.0x Subject layer: Real Face-Off!
    // f0-f34: Val ECU with out-of-focus Iden behind him
    // f35-f66: Intercut to Iden's ECU crimson visor pushing in
    // f67-f104: Diagonal anime split-screen face-off pushing in on BOTH until smash to black
    const isIdenBeat = f >= 35 && f <= 66;
    const isSplitBeat = f >= 67;

    const drawValFace = (targetCtx, yOffset = 0, extraZoom = 1) => {
      withCleanCtx(targetCtx, () => {
        if (extraZoom !== 1) {
          targetCtx.translate(W * 0.5, H * 0.5);
          targetCtx.scale(extraZoom, extraZoom);
          targetCtx.translate(-W * 0.5, -H * 0.5);
        }
        targetCtx.translate(0, yOffset);
        valChar.draw(targetCtx, {
          x: 540 + drift.x,
          y: 8680 + br.shoulderY + drift.y,
          scale: 18.5,
          view: 'front',
          state: 'root_active',
          pose: 'stand_idle',
          expression: 'determined',
          headTurn: headTurn + drift.turn,
          headTilt: headTilt + drift.tilt,
          gazeX,
          t: t2,
          seed: seed + 1,
          light: valLight,
        });

        // Glowing cyan neck lines
        withCleanCtx(targetCtx, () => {
          targetCtx.beginPath();
          targetCtx.rect(240, 1120 + br.shoulderY, 600, 620);
          targetCtx.clip();
          rootVeins.draw(targetCtx, {
            x: 540 + drift.x,
            y: 1520 + br.shoulderY,
            scale: 0.72,
            state: 'neck_veins',
            progress: 0.92,
            t,
            seed: seed + 2,
          });
        });

        // Orange eye-ring pulse + Iden's crimson-orange visor ring reflected in his pupils
        const eyeY = 875 + br.headY + drift.y;
        const eyeLX = 300 + drift.x;
        const eyeRX = 818 + drift.x;
        if (ringPulse > 0.01) {
          withCleanCtx(targetCtx, () => {
            targetCtx.globalCompositeOperation = 'lighter';
            drawGlow(targetCtx, eyeLX, eyeY, 60, PALETTE.HEAT_ORANGE, 0.48 * ringPulse);
            drawGlow(targetCtx, eyeRX, eyeY, 60, PALETTE.HEAT_ORANGE, 0.48 * ringPulse);
          });
        }
        drawIdenVisorReflection(targetCtx, eyeLX, eyeY, reflectionSharpness);
        drawIdenVisorReflection(targetCtx, eyeRX, eyeY, reflectionSharpness);
      });
    };

    const drawIdenVisor = (targetCtx, yOffset = 0, extraZoom = 1) => {
      const idenPushU = isIdenBeat ? clamp01((f - 35) / 31) : clamp01((f - 67) / 37);
      const idenZ = lerp(1.0, 1.12, idenPushU) * extraZoom;
      withCleanCtx(targetCtx, () => {
        targetCtx.translate(W * 0.5, H * 0.5);
        targetCtx.scale(idenZ, idenZ);
        targetCtx.translate(-W * 0.5, -H * 0.5);
        targetCtx.translate(0, yOffset);

        idenChar.draw(targetCtx, {
          x: 540 - drift.x * 0.6,
          y: 4160 + br.shoulderY * 0.5,
          width: W,
          height: H,
          scale: 8.4,
          view: 'front',
          state: 'armored',
          pose: 'stand_symmetrical',
          expression: 'visored_ring',
          t: t2 * 1.3,
          seed: seed + 8,
          light: {
            key: PALETTE.SLIT_WHITE,
            keyDir: [-0.15, -0.92],
            keyIntensity: 0.88,
            rim: PALETTE.WARDEN_RED,
            rimSide: 'both',
            rimIntensity: 0.85,
            ambient: 0.16,
          },
          data: { noEffects: true },
        });

        // Crimson-orange visor flare + cyan reflection of Val in her visor
        withCleanCtx(targetCtx, () => {
          targetCtx.globalCompositeOperation = 'lighter';
          const vy = 620 + br.shoulderY * 0.5;
          const flare = 0.65 + 0.35 * Math.sin(t * 7);
          drawGlow(targetCtx, 540, vy, 210, PALETTE.WARDEN_RED, 0.55 * flare);
          drawGlow(targetCtx, 540, vy, 95, PALETTE.HEAT_ORANGE, 0.45 * flare);
          // Cyan reflection slash of Val's active Root aura across her visor
          targetCtx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.48);
          targetCtx.lineWidth = 4;
          targetCtx.beginPath();
          targetCtx.moveTo(410, vy + 8);
          targetCtx.lineTo(670, vy - 6);
          targetCtx.stroke();
        });
      });
    };

    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      if (!isIdenBeat && !isSplitBeat) {
        // Out-of-focus Iden looming behind Val on upper-right during Beat 1
        withDofBlur(sctx, W, H, 0.72, (bctx) => {
          idenChar.draw(bctx, {
            x: 840,
            y: 1780,
            width: W,
            height: H,
            scale: 2.35,
            view: '3/4',
            state: 'armored',
            pose: 'stand_symmetrical',
            expression: 'visored_ring',
            t: t2,
            seed: seed + 9,
            light: { key: PALETTE.SLIT_WHITE, keyDir: [0, -1], keyIntensity: 0.5, rim: PALETTE.WARDEN_RED, rimSide: 'left', rimIntensity: 0.75, ambient: 0.1 },
          });
        });
        drawValFace(sctx, 0, 1);
      } else if (isIdenBeat) {
        // Dark backdrop behind Iden ECU
        sctx.fillStyle = hexToRgba(PALETTE.ECLIPSE_BLACK, 0.42);
        sctx.fillRect(0, 0, W, H);
        drawIdenVisor(sctx, 180, 1);
      } else {
        // Split-screen Face-Off (f67-f104): Iden top diagonal, Val bottom diagonal
        const splitY1 = 870;
        const splitY2 = 1010;
        const splitZoom = lerp(1.0, 1.08, clamp01((f - 67) / 37));

        // Top half: Iden's visor
        withCleanCtx(sctx, () => {
          sctx.beginPath();
          sctx.moveTo(0, 0);
          sctx.lineTo(W, 0);
          sctx.lineTo(W, splitY2);
          sctx.lineTo(0, splitY1);
          sctx.closePath();
          sctx.clip();
          sctx.fillStyle = hexToRgba(PALETTE.ECLIPSE_BLACK, 0.5);
          sctx.fillRect(0, 0, W, H);
          drawIdenVisor(sctx, -80, splitZoom);
        });

        // Bottom half: Val's eyes & cyan neck veins
        withCleanCtx(sctx, () => {
          sctx.beginPath();
          sctx.moveTo(0, splitY1);
          sctx.lineTo(W, splitY2);
          sctx.lineTo(W, H);
          sctx.lineTo(0, H);
          sctx.closePath();
          sctx.clip();
          drawValFace(sctx, 360, splitZoom);
        });

        // Razor-sharp split divider line
        sctx.strokeStyle = PALETTE.INK_BLACK;
        sctx.lineWidth = 14;
        sctx.beginPath();
        sctx.moveTo(0, splitY1);
        sctx.lineTo(W, splitY2);
        sctx.stroke();

        sctx.strokeStyle = PALETTE.HEAT_WHITE_HOT;
        sctx.lineWidth = 4;
        sctx.beginPath();
        sctx.moveTo(0, splitY1);
        sctx.lineTo(W, splitY2);
        sctx.stroke();
      }

      // Final rain bead drip falling off jaw at f90
      if (f >= 82 && f <= 98 && !isIdenBeat) {
        const dropU = clamp01((f - 82) / 16);
        const dropY = lerp(965, 1145, dropU * dropU) + (isSplitBeat ? 360 : 0);
        sctx.fillStyle = hexToRgba(PALETTE.RAIN_FROZEN, 0.85 * (1 - dropU * 0.4));
        sctx.beginPath();
        sctx.ellipse(518, dropY, 4, 8, 0, 0, Math.PI * 2);
        sctx.fill();
      }
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // 1.6x Rain streaming down foreground
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: 'heavy',
      t,
      seed: seed + 3,
      cam,
    });
  });
}
