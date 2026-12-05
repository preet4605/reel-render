/**
 * S32 (f2340..f2453, 114 f / 3.8 s) — MS · Iden Snaps Toward Shop
 * Outside in Rain Alley: Iden's thumb halts a millimeter above the red button; her white
 * helmet snaps 90° toward Val's dark doorway; her orange-red ring visor flares.
 *
 * Contract: PAN 1-frame horizontal smear at f12, then 85mm locked push 1.00 -> 1.04.
 * Cadence: 1s (smear/visor), 2s (tablet/servo).
 * FX: smear [{ f: 12, dir: 'left' }].
 * Voice: EP01_L14 IDEN ("किसी का क्लॉक अभी टूटा। …वहाँ से। सामने आइए।")
 *        helmet snaps f12, servo settles f40, line lands f24..f106 (no mouth; visor light pulse).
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
import * as idenChar from '../../assets/characters/iden.mjs';
import * as grunts from '../../assets/characters/grunts.mjs';
import * as wardenTablet from '../../assets/props/warden_tablet.mjs';
import * as rootVeins from '../../assets/fx/root_veins.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import { drawSceneCharacterLight, organicBreath } from './_shop_common.mjs';

export const meta = {
  id: 'S32',
  frames: 114,
  satsuei: 'iden_reveal',
  captions: [
    { t0: 24 / 30, t1: 108 / 30, text: 'Kisi ka clock abhi toota.\n…Wahan se. Step out.' },
  ],
};

const W = 1080;
const H = 1920;

const IDEN_LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [-0.25, -0.9],
  keyIntensity: 0.82,
  rim: PALETTE.WARDEN_RED,
  rimSide: 'right',
  rimIntensity: 0.55,
  ambient: 0.18,
});

function sampleVisorSpeechPulse(f, env) {
  try {
    const m = env.lipsync.mouthAt(env.globalT, 'IDEN');
    if (m && m.talking) return clamp01(0.25 + m.open * 0.75);
  } catch {
    // Fallback to cadence pulse over EP01_L14 window
  }
  // f24..f46 ("Kisi ka clock abhi toota."), pause f47..f55, f56..f106 ("…Wahan se. Saamne aaiye.")
  if ((f >= 24 && f <= 46) || (f >= 56 && f <= 106)) {
    return 0.35 + 0.55 * Math.abs(Math.sin(f * 0.52));
  }
  return 0;
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;
  const { smear } = kit.impact;

  // Camera: 1-frame horizontal smear at f12, then 85mm locked push 1.00 -> 1.15 + slow truck
  const pushU = f >= 12 ? clamp01((f - 12) / (meta.frames - 13)) : 0;
  const zoom = lerp(1.0, 1.15, ease(pushU, 'easeOutCubic'));
  const panX = f === 12 ? -22 : f > 12 ? lerp(-10, 26, ease(pushU, 'easeInOutQuad')) : 0;
  const cam = { x: panX, y: lerp(0, -16, pushU), zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const br = organicBreath(motion, t2, { rate: 0.25, amp: 1.0, lagFrames: 3 });
  const idenSway = motion.sway(t2, seed + 4, 1.1);

  // Head/view snap at f12: front/3/4 -> profile (90 deg toward Val's doorway)
  const idenView = f < 12 ? '3/4' : 'profile';
  // Servo settle micro-overshoot f12..f40 on 2s
  const servoRecoil =
    f >= 12 && f <= 40
      ? Math.sin(((f2 - 12) / 28) * Math.PI * 2.5) * Math.exp(-(f2 - 12) * 0.12) * 8
      : 0;

  // Tablet lowers 6 cm (approx 44 px in MS) f22..f38 on 2s
  const tabletLowerU = f2 >= 22 ? ease(clamp01((f2 - 22) / 16), 'easeInOutQuad') : 0;
  const tabletDropY = lerp(0, 46, tabletLowerU);

  // Acting f46-f113: Iden takes two slow heavy steps toward Val's shop doorway, weight shift, deliberate head tilt per line
  const step1U = f2 >= 36 ? ease(clamp01((f2 - 36) / 30), 'easeInOutQuad') : 0;
  const step2U = f2 >= 86 ? ease(clamp01((f2 - 86) / 26), 'easeInOutQuad') : 0;
  const idenStepX = lerp(0, -48, step1U) + lerp(0, -42, step2U);
  const stepBobY =
    (f2 >= 36 && f2 <= 66 ? Math.abs(Math.sin(((f2 - 36) / 30) * Math.PI)) * -12 : 0) +
    (f2 >= 86 && f2 <= 112 ? Math.abs(Math.sin(((f2 - 86) / 26) * Math.PI)) * -10 : 0);
  const line1Tilt = f >= 24 && f <= 46 ? lerp(0, 3.2, Math.sin(((f - 24) / 22) * Math.PI)) : 0;
  const line2Tilt = f >= 56 ? lerp(0, -6.5, clamp01((f - 56) / 16)) : 0;
  const headLockTiltRad = ((line1Tilt + line2Tilt) * Math.PI) / 180;
  const idenPose =
    f2 < 22 ? 'hold_tablet'
      : f2 < 36 ? 'stand_symmetrical'
        : f2 < 66 ? 'walk_dry_circle'
          : f2 < 86 ? 'palm_gravity_one'
            : 'walk_dry_circle';

  // Visor flare at f15 + cold speech pulse (no mouth)
  const visorFlare = f >= 15 && f <= 26 ? Math.sin(((f - 15) / 11) * Math.PI) : 0;
  const speechPulse = sampleVisorSpeechPulse(f, env);
  const visorGlow = clamp01(0.32 + visorFlare * 0.68 + speechPulse * 0.45);

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const bgCam = { ...cam, x: cam.x * 0.4, y: cam.y * 0.4, zoom: 1 + (zoom - 1) * 0.4 };
    const envOpts = {
      width: W,
      height: H,
      view: 'perspective',
      state: 'neon_rain',
      pose: 'cam_center',
      cam: bgCam,
      t,
      seed,
      alley: { angle: 'reverse', signs: 'chai_amber', neonPalette: 'red_cyan', clutter: 'barrels_right', streetDepth: 'normal' },
    };
    withDofBlur(ctx, W, H, 0.54, (bctx) => {
      withCleanCtx(bctx, () => {
        bctx.translate(W * 0.5, H * 0.5);
        bctx.scale(1.24, 1.24);
        bctx.translate(-W * 0.5, -H * 0.5);
        rainAlley.drawLayer(bctx, 'sky', envOpts);
        rainAlley.drawLayer(bctx, 'far', envOpts);
      });

      // Background 0.4x: distant grunts & transport silhouette
      withCameraTransform(bctx, W, H, { x: cam.x * 0.4, y: 0, zoom: 1 + (zoom - 1) * 0.4 }, () => {
        grunts.draw(bctx, {
          x: 175,
          y: 1380,
          scale: 0.85,
          view: '3/4',
          state: 'patrol',
          pose: 'march_unison',
          t: t2 * 0.4,
          seed: seed + 5,
          light: { ...IDEN_LIGHT, keyIntensity: 0.4, rimIntensity: 0.2, ambient: 0.12 },
        });
        grunts.draw(bctx, {
          x: 905,
          y: 1390,
          scale: 0.82,
          view: '3/4',
          state: 'patrol',
          pose: 'march_unison',
          t: t2 * 0.4,
          seed: seed + 6,
          light: { ...IDEN_LIGHT, keyIntensity: 0.4, rimIntensity: 0.2, ambient: 0.12 },
        });
      });
    });

    drawSceneCharacterLight(ctx, {
      x: 540,
      y: 880,
      keyColor: PALETTE.SLIT_WHITE,
      keySide: 'left',
      rimColor: PALETTE.WARDEN_RED,
      keyAlpha: 0.22,
      rimAlpha: 0.28 + visorFlare * 0.18,
      aoAlpha: 0.52,
    });

    // Subject layer (1.0x): Iden MS (waist-up, body continues past bottom) + Warden Tablet
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      const ix = 540 + servoRecoil + idenStepX + idenSway.x * 0.5;
      const iy = 2340 + br.shoulderY + stepBobY;

      withCleanCtx(sctx, () => {
        sctx.translate(ix, iy - 1200);
        sctx.rotate(headLockTiltRad);
        sctx.translate(-ix, -(iy - 1200));

        idenChar.draw(sctx, {
          x: ix,
          y: iy,
          scale: 4.1,
          view: idenView,
          state: 'armored',
          pose: idenPose,
          expression: 'visored_ring',
          t: t2 * 1.4, // lively cape sway in rain wind
          seed: seed + 1,
          light: IDEN_LIGHT,
        });
      });

      // Warden tablet held in foreground hand; lowers 6 cm f22..f38 and follows her step
      wardenTablet.draw(sctx, {
        x: 335 + servoRecoil * 0.6 + idenStepX,
        y: 1240 + tabletDropY + br.shoulderY + stepBobY,
        scale: 1.12,
        view: '3/4',
        state: 'delete_ready',
        t: t2,
        seed: seed + 2,
        light: IDEN_LIGHT,
      });
    });
    sctx.restore();

    // Composite subject: 1-frame horizontal smear at f12, otherwise clean composite
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (f === 12) {
      smear(ctx, sub, { dir: 'left', distancePx: 38, samples: 6, alpha: 0.85 });
    } else {
      ctx.drawImage(sub, 0, 0);
    }
    ctx.restore();

    // Visor light pulse & flare (no mouth; cold through-helmet delivery)
    withCameraTransform(ctx, W, H, cam, () => {
      const vx = (idenView === 'profile' ? 495 : 540) + servoRecoil + idenStepX;
      const vy = 594 + br.shoulderY + stepBobY;
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, vx, vy, 58 + visorFlare * 42, PALETTE.WARDEN_RED, visorGlow * 0.65);
        drawGlow(ctx, vx, vy, 26 + visorFlare * 18, PALETTE.HEAT_ORANGE, visorGlow * 0.5);
        // Horizontal visor slit pulse
        ctx.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, visorGlow * 0.75);
        ctx.lineWidth = 3 + visorFlare * 2;
        ctx.beginPath();
        ctx.moveTo(vx - 26, vy);
        ctx.lineTo(vx + 22, vy);
        ctx.stroke();
      });
    });

    // Foreground 1.6x rain streaks
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: 'heavy',
      t,
      seed: seed + 9,
      cam,
    });
  });
}
