/**
 * S16 (0:48.2–0:50.6, 72 f) — CU Low-Angle · Baton Arming
 * Lead grunt's gauntlet raises magnetic riot baton; cyan-white arcs snap at f34;
 * helmet snaps 15 deg down-left toward Kael on 4-frame punch-in (f34-f38).
 * Voice: EP01_L16 GRUNT "Audit hai. Surrender karo." (f8-f58) — pulsing helmet speaker/visor.
 * Shoulder armour carries "AUDIT" patch.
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
  withDofBlur,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as grunts from '../../assets/characters/grunts.mjs';
import * as stunBaton from '../../assets/props/stun_baton.mjs';
import * as plasmaAndSparks from '../../assets/fx/plasma_and_sparks.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import {
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';
import { drawSceneCharacterLight, microHeadDrift, organicBreath } from './_shop_common.mjs';

const W = 1080;
const H = 1920;

export const meta = {
  id: 'S16',
  frames: 72,
  satsuei: 'alley_rain',
  captions: [
    { t0: 8 / 30, t1: 58 / 30, text: 'Audit hai. Surrender karo.' },
  ],
};

const ALLEY_LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [-0.4, -0.85],
  keyIntensity: 0.78,
  rim: PALETTE.ROOT_CYAN,
  rimSide: 'right',
  rimIntensity: 0.7,
  ambient: 0.16,
});

function sampleGruntSpeechPulse(f, env) {
  try {
    const m = env.lipsync.mouthAt(env.globalT, 'GRUNT');
    if (m && m.talking) return m.open;
  } catch {
    // Fallback if WAV missing or empty
  }
  if (f >= 8 && f <= 58) {
    // 2-phrase cadence with 230ms (7f) beat after "Audit hai." (~f24-f31)
    if (f >= 24 && f <= 31) return 0.08;
    return 0.35 + 0.65 * Math.abs(Math.sin((f - 8) * 0.72));
  }
  return 0;
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;

  // Camera: slow push 1.00->1.06 f0-f33, 4-frame punch-in 1.06->1.20 f34-f38, settle push 1.20->1.26 f38-f71
  let zoom = 1.0;
  if (f < 34) {
    zoom = lerp(1.0, 1.06, f / 33);
  } else if (f <= 38) {
    zoom = lerp(1.06, 1.20, easeOutCubic((f - 34) / 4));
  } else {
    zoom = lerp(1.20, 1.26, (f - 38) / 33);
  }
  const dutchDeg = f >= 34 && f <= 42 ? lerp(-2.4, -0.6, (f - 34) / 8) : (f > 42 ? -0.6 : 0);
  const cam = { x: 0, y: 0, zoom, shakeX: 0, shakeY: 0, dutchDeg };

  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const br = organicBreath(motion, t2, { rate: 0.3, amp: 1.15, lagFrames: 3 });
  const drift = microHeadDrift(t, seed + 8, 0.7);

  // Baton swing up into vertical lock (f0-f30), arcs active from f34
  const raiseU = clamp01(f2 / 30);
  const batonAngle = lerp(0.85, -0.18, easeInOutQuad(raiseU));
  const batonX = lerp(700, 650, easeInOutQuad(raiseU));
  const batonY = lerp(1240, 880, easeInOutQuad(raiseU));
  const arcsOn = f >= 34;

  // Helmet snaps 15 deg down-left toward Kael at f34 with overshoot settle (on 2s)
  const headSnapU = f2 >= 34 ? motion.overshoot(clamp01((f2 - 34) / 12), 1.45) : 0;
  const headTilt = lerp(0.06, -0.22, headSnapU);

  const speakerPulse = sampleGruntSpeechPulse(f, env);
  const squelchFlicker = (f === 7 || f === 59) ? 1 : 0;

  const sub = env.layer('subject');
  const subCtx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const bgCam = { ...cam, x: cam.x * 0.4, y: cam.y * 0.4, zoom: 1 + (cam.zoom - 1) * 0.4 };
    const envOpts = { width: W, height: H, view: 'perspective', state: 'neon_rain', pose: 'cam_center', cam: bgCam, t, seed, alley: { angle: 'side_right', signs: 'chai_amber', neonPalette: 'amber_red', clutter: 'pipes_heavy', streetDepth: 'narrow' } };
    withDofBlur(ctx, W, H, 0.56, (bctx) => {
      withCleanCtx(bctx, () => {
        bctx.translate(W * 0.5, H * 0.5);
        bctx.scale(1.26, 1.26);
        bctx.translate(-W * 0.5, -H * 0.5);
        rainAlley.drawLayer(bctx, 'sky', envOpts);
        rainAlley.drawLayer(bctx, 'far', envOpts);
        rainAlley.drawLayer(bctx, 'mid', envOpts);
      });
    });

    drawSceneCharacterLight(ctx, {
      x: 470,
      y: 940,
      keyColor: PALETTE.SLIT_WHITE,
      keySide: 'left',
      rimColor: arcsOn ? PALETTE.ROOT_CYAN : PALETTE.HEAT_AMBER,
      keyAlpha: 0.22,
      rimAlpha: arcsOn ? 0.36 : 0.2,
      aoAlpha: 0.52,
    });

    // Subject layer (1.0x): Lead grunt CU low-angle + pulsing helmet speaker/visor (body continues past bottom)
    subCtx.save();
    subCtx.scale(env.scale ?? 1, env.scale ?? 1);
    withCameraTransform(subCtx, W, H, cam, () => {
      subCtx.save();
      subCtx.translate(470 + drift.x, 920 + drift.y + br.headY);
      subCtx.rotate(headTilt + drift.tilt);
      grunts.draw(subCtx, {
        x: 0,
        y: 4560 + br.shoulderY,
        scale: 11.2,
        view: '3/4',
        state: 'patrol',
        pose: 'charge_baton',
        expression: 'visored_blank',
        t: t2,
        seed: seed + 1,
        light: ALLEY_LIGHT,
      });

      // "AUDIT" patch on visible shoulder armour pauldron
      ensureFontsLoaded();
      withCleanCtx(subCtx, () => {
        const px = 310;
        const py = 540 + br.shoulderY;
        subCtx.translate(px, py);
        subCtx.rotate(-0.08);
        subCtx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.9);
        subCtx.strokeStyle = hexToRgba(PALETTE.WARDEN_CRIMSON, 0.95);
        subCtx.lineWidth = 4;
        subCtx.beginPath();
        subCtx.roundRect(-84, -30, 168, 60, 8);
        subCtx.fill();
        subCtx.stroke();
        drawSafeText(subCtx, 'AUDIT', 0, 2, {
          s: 1,
          size: 36,
          bold: true,
          color: PALETTE.SYSTEM_WHITE,
          strokeColor: PALETTE.INK_BLACK,
          strokeWidth: 4,
          align: 'center',
          baseline: 'middle',
        });
      });

      // Pulsing helmet PA speaker grille + amber visor dots for EP01_L16
      if (speakerPulse > 0.05 || squelchFlicker) {
        withCleanCtx(subCtx, () => {
          subCtx.globalCompositeOperation = 'lighter';
          const a = squelchFlicker ? 0.9 : speakerPulse * 0.78;
          const col = squelchFlicker ? PALETTE.ROOT_CYAN_PALE : PALETTE.HEAT_AMBER;
          subCtx.fillStyle = hexToRgba(col, a);
          for (let bar = -1; bar <= 1; bar++) {
            subCtx.fillRect(60, 175 + bar * 14, 72 * (0.5 + 0.5 * speakerPulse), 6);
          }
        });
      }
      subCtx.restore();
    });
    subCtx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Near layer (1.3x): Gauntlet + magnetic riot baton + jagged cyan-white arcs (1s)
    withCameraTransform(ctx, W, H, { x: cam.x * 1.3, y: cam.y * 1.3, zoom: 1 + (zoom - 1) * 1.3 }, () => {
      withCleanCtx(ctx, () => {
        ctx.translate(batonX, batonY);
        ctx.rotate(batonAngle);
        stunBaton.draw(ctx, {
          x: 0,
          y: 0,
          scale: 2.1,
          view: '3/4',
          state: arcsOn ? 'arcing' : 'idle',
          t,
          seed: seed + 2,
          light: ALLEY_LIGHT,
        });
      });

      if (arcsOn) {
        plasmaAndSparks.draw(ctx, {
          x: batonX - 35,
          y: batonY - 220,
          scale: 0.55,
          state: 'baton_arc',
          t,
          seed: seed + 3 + f,
        });
      }
    });

    // Rain (0.4x / fg)
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: 'heavy',
      t,
      seed: seed + 4,
      cam,
    });
  });
}
