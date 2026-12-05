/**
 * S25 · 0:56.8–1:00.0 (96 f) · MS · Port 88% Diagnosis
 * Iden detaches a rugged diagnostic tablet from her hip harness; cyan-green
 * wave-graphs reflect off her white IV BIS chest plate. Tablet UI clearly reads:
 * PORT 88%. Posture rigid, zero malice, zero mercy.
 * Helmeted voice (EP01_L10): visor light pulse, no mouth.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawSafeText,
  ensureFontsLoaded,
  hexToRgba,
  lerp,
  withCleanCtx,
  withDofBlur,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import * as idenChar from '../../assets/characters/iden.mjs';
import * as wardenTablet from '../../assets/props/warden_tablet.mjs';
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import { drawSceneCharacterLight, organicBreath } from './_shop_common.mjs';
import { drawHudTag } from '../lib/labels.mjs';

export const meta = {
  id: 'S25',
  frames: 96,
  satsuei: 'iden_reveal',
  satsueiOverrides: {},
  captions: [
    { t0: 18 / 30, t1: 90 / 30, text: 'Illegal overclock. Port jal chuka.' },
  ],
};

const W = 1080;
const H = 1920;

const LIGHT_DIAGNOSIS = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [0.2, -0.88],
  keyIntensity: 0.88,
  rim: PALETTE.ROOT_CYAN,
  rimSide: 'left',
  rimIntensity: 0.45,
  ambient: 0.24,
});

function getVisorSpeechPulse(f) {
  // EP01_L10: f18..f88, 300ms (9f) pause around f45..f54
  if (f < 18 || f > 88) return 0;
  if (f >= 45 && f <= 54) return 0.1;
  return 0.45 + 0.55 * (0.5 + 0.5 * Math.sin((f - 18) * 1.15));
}

function drawTabletWaveOverlay(ctx, x, y, w, h, t, f) {
  ensureFontsLoaded();
  withCleanCtx(ctx, () => {
    // Crisp tablet screen overlay showing scrolling cyan-green wave-graphs & PORT 88%
    ctx.fillStyle = hexToRgba(PALETTE.THERMAL_BLUE, 0.92);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();

    ctx.strokeStyle = PALETTE.ROOT_CYAN;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Scrolling cyan-green wave-graph
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 8, y + 8, w - 16, h - 16);
    ctx.clip();

    ctx.strokeStyle = PALETTE.SAFE_GREEN;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let px = 0; px <= w - 16; px += 6) {
      const wave = Math.sin(px * 0.08 - t * 9.5) * 16 + Math.sin(px * 0.21 + t * 14) * 7;
      const py = y + h * 0.36 + wave;
      if (px === 0) ctx.moveTo(x + 8 + px, py);
      else ctx.lineTo(x + 8 + px, py);
    }
    ctx.stroke();

    ctx.strokeStyle = PALETTE.ROOT_CYAN_PALE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let px = 0; px <= w - 16; px += 6) {
      const wave = Math.cos(px * 0.1 - t * 7.2) * 12;
      const py = y + h * 0.42 + wave;
      if (px === 0) ctx.moveTo(x + 8 + px, py);
      else ctx.lineTo(x + 8 + px, py);
    }
    ctx.stroke();
    ctx.restore();

    // Diegetic PORT DAMAGE 88% readout (large, phone-readable on tablet)
    const warnPulse = f >= 50 ? (0.85 + 0.15 * Math.sin(t * 10)) : 1;
    drawHudTag(ctx, {
      lines: ['PORT DAMAGE', '88%'],
      lineColors: [PALETTE.HEAT_ORANGE, PALETTE.ALERT_RED],
      x: x + 8,
      y: y + h * 0.44,
      size: 42,
      accentColor: PALETTE.HEAT_ORANGE,
      borderColor: hexToRgba(PALETTE.ROOT_CYAN, 0.65),
      maxWidth: Math.max(120, w - 36),
      minWidth: Math.max(120, w - 16),
      padLeft: 16,
      padRight: 10,
      padY: 10,
      clampSafe: false,
    });
    drawGlow(ctx, x + w * 0.5, y + h * 0.5, 110, PALETTE.ROOT_CYAN, 0.26 * warnPulse);
  });
}

export function draw(ctx, f, env) {
  const t = env.t;
  const seed = env.seed ?? 2501;
  const { kit, motion } = env;

  const f2 = kit.camera_fx.onTwos(f, 2);
  const t2 = f2 / env.fps;
  const t01 = clamp01(f / (meta.frames - 1));

  // Camera: visible 14% push-in + slow deliberate arc/truck (-24 -> +24 px) with parallax
  const cam = {
    x: lerp(-26, 26, motion.easeInOut(t01)),
    y: lerp(14, -18, motion.easeInOut(t01)),
    zoom: lerp(1.0, 1.14, motion.easeInOut(t01)),
    dutchDeg: 0,
  };

  // Choreo & Acting (Iden heavy and controlled, never static > 1s):
  // f0-f15: weight shifts onto left foot (stand_symmetrical, 3/4)
  // f16-f44: right arm unclips & lifts tablet to chest (hold_tablet, front), first line "Avaidh overclock."
  // f45-f69: deliberate head tilt & weight shift on "Port atthasi." (palm_gravity_one, 3/4)
  // f70-f95: tablet lowers back toward hip, controlled settle (hold_tablet, front)
  const raiseRaw = clamp01((f2 - 8) / 14);
  const lowerRaw = f2 >= 72 ? ease(clamp01((f2 - 72) / 20), 'easeInOutQuad') : 0;
  const raiseU = (f2 >= 8 ? motion.overshoot(raiseRaw, 1.2) : 0) * (1 - lowerRaw * 0.72);
  const line1Tilt = f >= 18 && f <= 44 ? Math.sin(((f - 18) / 26) * Math.PI) * 3.5 : 0;
  const tiltRaw = clamp01((f - 50) / 12);
  const tiltU = f >= 50 ? motion.overshoot(tiltRaw, 1.4) : 0;
  const settleU = ease(clamp01((f2 - 68) / 24), 'easeInOutQuad');

  const idenSway = motion.sway(t2, seed + 3, 1.35);
  const idenBreath = organicBreath(motion, t2, { rate: 0.28, amp: 1.15, lagFrames: 3 });
  const weightShiftX = lerp(-18, 16, ease(clamp01(f2 / 28), 'easeInOutQuad')) - settleU * 24 + Math.sin(t2 * 1.4) * 6;
  const bodyShiftX = weightShiftX + idenSway.x * 1.1;
  const bodyTiltRad = ((lerp(-2.4, 2.0, ease(clamp01((f2 - 14) / 34), 'easeInOutQuad')) + line1Tilt + tiltU * 3.2 - settleU * 2.2) * Math.PI) / 180;
  const speechPulse = getVisorSpeechPulse(f);

  const subCanvas = env.layer('subject');
  const sctx = subCanvas.getContext('2d');

  withLogical1080(ctx, env, () => {
    withCameraTransform(ctx, W, H, cam, () => {
      // 1. Background Rain Alley (0.4x parallax, DOF blurred)
      const alleyOpts = {
        width: W,
        height: H,
        view: 'establish',
        state: 'neon_rain',
        pose: 'cam_center',
        cam: { ...cam, x: cam.x * 0.4, y: cam.y * 0.4, zoom: 1 + (cam.zoom - 1) * 0.4 },
        t,
        seed,
        alley: { angle: 'side_right', signs: 'mods_magenta', neonPalette: 'cyan_amber', clutter: 'pipes_heavy', streetDepth: 'narrow' },
      };
      withDofBlur(ctx, W, H, 0.54, (bctx) => {
        withCleanCtx(bctx, () => {
          bctx.translate(W * 0.5, H * 0.5);
          bctx.scale(1.24, 1.24);
          bctx.translate(-W * 0.5, -H * 0.5);
          rainAlley.drawLayer(bctx, 'sky', alleyOpts);
          rainAlley.drawLayer(bctx, 'far', alleyOpts);
          rainAlley.drawLayer(bctx, 'mid', alleyOpts);
        });
      });

      drawSceneCharacterLight(ctx, {
        x: 540,
        y: 860,
        keyColor: PALETTE.SLIT_WHITE,
        keySide: 'right',
        rimColor: PALETTE.ROOT_CYAN,
        keyAlpha: 0.22,
        rimAlpha: 0.26,
        aoAlpha: 0.5,
      });

      rainSystem.drawRainLayer(ctx, 'back', { x: 0, y: 0, w: W, h: H }, {
        state: 'falling_3layer',
        pose: 'normal',
        t,
        seed,
        cam: { ...cam, x: cam.x * 0.4, y: cam.y * 0.4 },
      });

      // 2. Iden MS (waist-up, body continues past bottom) + Tablet on subject layer (1.0x)
      withLogical1080(sctx, env, () => {
        withCameraTransform(sctx, W, H, cam, () => {
          const idenPose = f2 < 16 ? 'stand_symmetrical' : f2 < 45 ? 'hold_tablet' : f2 < 70 ? 'palm_gravity_one' : 'hold_tablet';
          const idenView = (f2 >= 45 && f2 < 70) || f2 < 12 ? '3/4' : 'front';
          const ix = 540 + bodyShiftX;
          const iy = 2380 + idenBreath.shoulderY * 1.1 + idenSway.y * 0.9;

          withCleanCtx(sctx, () => {
            sctx.translate(ix, iy - 1200);
            sctx.rotate(bodyTiltRad);
            sctx.translate(-ix, -(iy - 1200));

            idenChar.draw(sctx, {
              x: ix,
              y: iy,
              width: W,
              height: H,
              scale: 4.2,
              facing: 1,
              view: idenView,
              state: 'armored',
              pose: idenPose,
              expression: 'visored_ring',
              light: LIGHT_DIAGNOSIS,
              t: t2 * 1.35,
              seed,
              data: {
                headTiltDeg: tiltU * 8,
                noEffects: true,
              },
            });
          });

          // Helmet visor speech pulse (cold, never loud, no mouth)
          if (speechPulse > 0.05) {
            drawGlow(sctx, ix, 591 + tiltU * 14, 125, PALETTE.WARDEN_RED, 0.42 * speechPulse);
          }

          // Visor horizontal scan-line sweep f23..f49 (1s cadence)
          if (f >= 23 && f <= 49) {
            const scanU = (f - 23) / 26;
            const scanX = lerp(ix - 110, ix + 110, scanU);
            withCleanCtx(sctx, () => {
              sctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.88);
              sctx.lineWidth = 4;
              sctx.beginPath();
              sctx.moveTo(scanX, 550);
              sctx.lineTo(scanX, 630);
              sctx.stroke();
              drawGlow(sctx, scanX, 590, 44, PALETTE.ROOT_CYAN, 0.48);
            });
          }

          // Diagnostic tablet raised from hip (f8) to chest level (f20) with subtle arm tilt
          const tabX = lerp(740, 540, raiseU) + bodyShiftX * 0.7;
          const tabY = lerp(1640, 1220, raiseU) + idenBreath.shoulderY * 0.6 + tiltU * 12;
          const tabScale = lerp(0.85, 1.24, clamp01(raiseU));
          wardenTablet.draw(sctx, {
            x: tabX,
            y: tabY,
            width: W,
            height: H,
            scale: tabScale,
            view: 'front',
            state: 'scan_beam',
            t,
            seed,
          });

          // Cyan-green wave-graph + PORT 88% readout on tablet + reflection on IV BIS chest plate
          if (raiseU > 0.15) {
            drawTabletWaveOverlay(sctx, tabX - 114 * tabScale, tabY - 125 * tabScale, 228 * tabScale, 250 * tabScale, t, f);
            drawGlow(sctx, ix, 860, 195, PALETTE.ROOT_CYAN, 0.24 * clamp01(raiseU));
            drawGlow(sctx, ix, 880, 135, PALETTE.SAFE_GREEN, 0.16 * clamp01(raiseU));
          }
        });
      });

      withCleanCtx(ctx, () => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(subCanvas, 0, 0);
      });

      // 3. Rain streaking past white pauldrons (1.6x foreground parallax)
      rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
        state: 'falling_3layer',
        pose: 'normal',
        t,
        seed: seed + 17,
        cam: { ...cam, x: cam.x * 1.3, y: cam.y * 1.3 },
      });
      rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
        state: 'falling_3layer',
        pose: 'normal',
        t,
        seed: seed + 29,
        cam: { ...cam, x: cam.x * 1.6, y: cam.y * 1.6 },
      });
    });
  });
}
