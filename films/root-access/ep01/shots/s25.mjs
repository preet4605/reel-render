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
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import * as idenChar from '../../assets/characters/iden.mjs';
import * as wardenTablet from '../../assets/props/warden_tablet.mjs';
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S25',
  frames: 96,
  satsuei: 'iden_reveal',
  satsueiOverrides: {},
  captions: [
    { t0: 18 / 30, t1: 90 / 30, text: 'Avaidh overclock. Port atthasi.' },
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

    // Diegetic PORT 88% readout
    const warnPulse = f >= 50 ? (0.85 + 0.15 * Math.sin(t * 10)) : 1;
    drawSafeText(ctx, 'PORT 88%', x + w * 0.5, y + h * 0.78, {
      s: 1,
      size: 32,
      bold: true,
      color: PALETTE.HEAT_ORANGE,
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: 4,
      align: 'center',
      baseline: 'middle',
    });
    drawGlow(ctx, x + w * 0.5, y + h * 0.5, 110, PALETTE.ROOT_CYAN, 0.26 * warnPulse);
  });
}

export function draw(ctx, f, env) {
  const t = env.t;
  const seed = env.seed ?? 2501;
  const { kit } = env;

  const f2 = kit.camera_fx.onTwos(f, 2);
  const t2 = f2 / env.fps;

  // Contract: 85mm locked slow push-in 1.00 -> 1.04 linear
  const cam = {
    x: 0,
    y: 0,
    zoom: lerp(1.0, 1.04, clamp01(f / 95)),
    dutchDeg: 0,
  };

  // Choreo:
  // f0-f22: right hand unclips tablet from hip (f8) and raises to chest level (f20)
  // f23-f49: visor scan-line sweeps horizontally across faceplate (1s)
  // f50-f68: helmet tilts 4 deg downward (f50)
  // f69-f95: rigid settle
  const raiseU = ease(clamp01((f2 - 8) / 12), 'easeOutCubic');
  const tiltU = ease(clamp01((f - 50) / 10), 'easeInOutQuad');
  const speechPulse = getVisorSpeechPulse(f);

  const subCanvas = env.layer('subject');
  const sctx = subCanvas.getContext('2d');

  withLogical1080(ctx, env, () => {
    withCameraTransform(ctx, W, H, cam, () => {
      // 1. Background Rain Alley
      const alleyOpts = {
        width: W,
        height: H,
        view: 'establish',
        state: 'neon_rain',
        pose: 'cam_center',
        cam: { ...cam, x: cam.x * 0.4, y: cam.y * 0.4 },
        t,
        seed,
      };
      rainAlley.drawLayer(ctx, 'sky', alleyOpts);
      rainAlley.drawLayer(ctx, 'far', alleyOpts);
      rainAlley.drawLayer(ctx, 'mid', alleyOpts);

      rainSystem.drawRainLayer(ctx, 'back', { x: 0, y: 0, w: W, h: H }, {
        state: 'falling_3layer',
        pose: 'normal',
        t,
        seed,
        cam,
      });

      // 2. Iden MS + Tablet on subject layer
      withLogical1080(sctx, env, () => {
        withCameraTransform(sctx, W, H, cam, () => {
          const idenPose = f2 >= 16 ? 'hold_tablet' : 'stand_symmetrical';
          idenChar.draw(sctx, {
            x: 540,
            y: 1755,
            width: W,
            height: H,
            scale: 2.66,
            facing: 1,
            view: 'front',
            state: 'armored',
            pose: idenPose,
            expression: 'visored_ring',
            light: LIGHT_DIAGNOSIS,
            t: t2,
            seed,
            data: {
              headTiltDeg: tiltU * 4,
              noEffects: true,
            },
          });

          // Helmet visor speech pulse (cold, never loud, no mouth)
          if (speechPulse > 0.05) {
            drawGlow(sctx, 540, 565 + tiltU * 8, 95, PALETTE.WARDEN_RED, 0.38 * speechPulse);
          }

          // Visor horizontal scan-line sweep f23..f49 (1s cadence)
          if (f >= 23 && f <= 49) {
            const scanU = (f - 23) / 26;
            const scanX = lerp(455, 625, scanU);
            withCleanCtx(sctx, () => {
              sctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.85);
              sctx.lineWidth = 4;
              sctx.beginPath();
              sctx.moveTo(scanX, 530);
              sctx.lineTo(scanX, 595);
              sctx.stroke();
              drawGlow(sctx, scanX, 562, 36, PALETTE.ROOT_CYAN, 0.45);
            });
          }

          // Diagnostic tablet raised from hip (f8) to chest level (f20)
          const tabX = lerp(695, 540, raiseU);
          const tabY = lerp(1250, 960, raiseU);
          const tabScale = lerp(0.66, 0.92, raiseU);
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
            drawTabletWaveOverlay(sctx, tabX - 102 * tabScale, tabY - 122 * tabScale, 204 * tabScale, 244 * tabScale, t, f);
            drawGlow(sctx, 540, 860, 190, PALETTE.ROOT_CYAN, 0.22 * raiseU);
            drawGlow(sctx, 540, 880, 130, PALETTE.SAFE_GREEN, 0.14 * raiseU);
          }
        });
      });

      withCleanCtx(ctx, () => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(subCanvas, 0, 0);
      });

      // 3. Rain streaking past white pauldrons (1s)
      rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
        state: 'falling_3layer',
        pose: 'normal',
        t,
        seed: seed + 17,
        cam,
      });
      rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
        state: 'falling_3layer',
        pose: 'normal',
        t,
        seed: seed + 31,
        cam,
      });
    });
  });
}
