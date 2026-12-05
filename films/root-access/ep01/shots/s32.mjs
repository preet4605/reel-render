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

// ─── Held tablet anchoring (single tablet, always in a hand) ─────────────────
// Raw hand joints (rig units) per pose, mirrored from assets/characters/iden.mjs
// POSES/BASE_RIG, projected with the same rules as its projectPose() mapPt().
// Logical hand pos = (ix + projX * IDEN_SCALE, iy + projY * IDEN_SCALE).
const IDEN_SCALE = 4.1;
const TABLET_HANDS = {
  hold_tablet: [[-18, -292], [24, -294]],
  walk_dry_circle: [[-12, -224], [66, -230]],
  palm_gravity_one: [[-18, -242], [88, -356]],
};

function projectHand(raw, side, view, pose) {
  const xScale = view === 'front' || view === 'back' ? 1 : view === '3/4' ? 0.78 : 0.34;
  let x = raw[0] * xScale;
  if (view === 'profile') x += side === 0 ? -4 : 6;
  if (pose === 'palm_gravity_one' || pose === 'palm_gravity_two') {
    x = raw[0] * lerp(xScale, 0.92, 0.45);
  }
  if (view === 'profile' && Math.abs(raw[0]) < 34) x += side === 0 ? -4 : 4;
  if (view === '3/4') x += side === 0 ? -2.5 : 1.5;
  return [x, raw[1]];
}

function handLogical(raw, side, view, pose, ix, iy) {
  const [px, py] = projectHand(raw, side, view, pose);
  return [ix + px * IDEN_SCALE, iy + py * IDEN_SCALE];
}

// Gloved fingers wrapping a tablet edge: side 0 = left edge (fingers point
// right/inward), side 1 = right edge (fingers point left/inward). Drawn after
// the tablet so fingers sit OVER the bezel; thumb rests on the front face
// below the finger row, clear of the DELETE button.
function drawTabletGrip(c, handX, handY, side, withCuff = false) {
  const dir = side === 0 ? 1 : -1;
  c.save();
  c.translate(handX, handY);
  c.scale(dir * 1.3, 1.3);
  if (withCuff) {
    // Far wrist emerging from behind the tablet/torso (palm-gesture segment).
    c.save();
    c.translate(-22, 10);
    c.rotate(0.5);
    c.beginPath();
    c.roundRect(-30, -13, 56, 26, 10);
    c.fillStyle = PALETTE.SYSTEM_WHITE;
    c.fill();
    c.lineJoin = 'round';
    c.strokeStyle = PALETTE.INK_BLACK;
    c.lineWidth = 3;
    c.stroke();
    c.restore();
  }
  c.rotate(0.38);
  // Knuckle/palm over the outer bezel
  c.beginPath();
  c.roundRect(-16, -21, 22, 42, 9);
  c.fillStyle = PALETTE.SYSTEM_WHITE;
  c.fill();
  c.strokeStyle = PALETTE.INK_BLACK;
  c.lineWidth = 3;
  c.stroke();
  // Three fingers wrapping inward (angled down so tips clear the button)
  c.fillStyle = PALETTE.SYSTEM_WHITE;
  for (let i = -1; i <= 1; i++) {
    c.beginPath();
    c.roundRect(-8, i * 16 - 7, 36, 13, 6);
    c.fill();
    c.stroke();
  }
  // Thumb on the front face, below the fingers near the lower corner
  c.beginPath();
  c.roundRect(6, 18, 12, 32, 6);
  c.fill();
  c.stroke();
  c.restore();
}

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
  // Held-prop fix: hold_tablet is extended through the old stand_symmetrical
  // window (hands clasped behind the back cannot hold the tablet at her chest).
  const idenPose =
    f2 < 36 ? 'hold_tablet'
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

      // ONE warden tablet (delete_ready screen), anchored to the holding
      // hand(s) projected from the active pose so it is never floating:
      //  - hold_tablet:      both hands at her chest. Centered (30 px up) over
      //                      the character's own held tablet so that prop is
      //                      fully covered — exactly one tablet on screen.
      //  - walk_dry_circle:  near (right) hand grips the right edge low.
      //  - palm_gravity_one: right hand raised (glow), far (left) hand grips
      //                      the left edge low, cuff drawn emerging behind it.
      // Drawn under the same head-lock rotation as the character.
      {
        const rawHands = TABLET_HANDS[idenPose];
        const h0 = handLogical(rawHands[0], 0, idenView, idenPose, ix, iy);
        const h1 = handLogical(rawHands[1], 1, idenView, idenPose, ix, iy);
        let centerX;
        let centerY;
        let grips;
        if (idenPose === 'hold_tablet') {
          const p0 = projectHand(rawHands[0], 0, idenView, idenPose);
          const p1 = projectHand(rawHands[1], 1, idenView, idenPose);
          const tx = (p0[0] + p1[0]) * 0.5;
          const ty = (p0[1] + p1[1]) * 0.5 - 12; // drawHeldTablet centre in iden.mjs
          centerX = ix + tx * IDEN_SCALE;
          centerY = iy + ty * IDEN_SCALE - 30;
          grips = [
            { hand: h0, side: 0 },
            { hand: h1, side: 1 },
          ];
        } else if (idenPose === 'palm_gravity_one') {
          centerX = h0[0] + 92;
          centerY = h0[1] - 85;
          grips = [{ hand: h0, side: 0, cuff: true }];
        } else {
          centerX = h1[0] - 92;
          centerY = h1[1] - 85;
          grips = [{ hand: h1, side: 1 }];
        }

        sctx.save();
        sctx.translate(ix, iy - 1200);
        sctx.rotate(headLockTiltRad);
        sctx.translate(-ix, -(iy - 1200));
        wardenTablet.draw(sctx, {
          x: centerX,
          y: centerY,
          scale: 1.12,
          view: '3/4',
          state: 'delete_ready',
          t: t2,
          seed: seed + 2,
          light: IDEN_LIGHT,
        });
        for (const g of grips) drawTabletGrip(sctx, g.hand[0], g.hand[1], g.side, g.cuff);
        sctx.restore();
      }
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
