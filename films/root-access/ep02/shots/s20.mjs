/**
 * S20 (f1995..2099, 105 f / 3.5 s) — WS · Val Wipes Nosebleed & 2.5 s Rain Silence
 * Blacked-out Rain Alley (blackout_dead). Val kneels beside slumped Kael screen-left,
 * wipes the dark-red nosebleed off his upper lip with the BACK of his bare right hand
 * (f10–f28), then rises slowly (f30–f75) to face Iden across the flooded street.
 * f67–f90 is the scripted 2.5 s rain-only `mode:"dip"` silence: music ducks, rain and
 * breathing continue, camera keeps a slow ~5% push + drift — never a static hold.
 *
 * Strict 180°: Val left / Iden right. NO olive vest (duster over grey hoodie).
 * Ports: Kael's cyan port is back-of-neck only. Deterministic: no Math.random/Date.now.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawSafeText,
  hexToRgba,
  lerp,
  withCleanCtx,
  withDofBlur,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as idenChar from '../../assets/characters/iden.mjs';
import * as grunts from '../../assets/characters/grunts.mjs';
import { ease, handheldShake, sway, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S20',
  frames: 105,
  satsuei: 'alley_rain',
  captions: [],
};

const W = 1080;
const H = 1920;

const ALLEY_LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [-0.18, -0.94],
  keyIntensity: 0.52,
  rim: PALETTE.ROOT_CYAN_PALE,
  rimSide: 'right',
  rimIntensity: 0.46,
  ambient: 0.12,
  fog: 0.18,
});

const IDEN_LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [-0.25, -0.9],
  keyIntensity: 0.62,
  rim: PALETTE.WARDEN_RED,
  rimSide: 'right',
  rimIntensity: 0.5,
  ambient: 0.13,
});

function breath(motion, t, rate, amp) {
  const lead = motion.breath(t, { rate, amp });
  const lag = motion.breath(Math.max(0, t - 0.1), { rate, amp });
  return { headY: lead.headY, shoulderY: lag.shoulderY, chestScale: lag.chestScale };
}

/** Back-of-hand nosebleed wipe: bare skin forearm + knuckles crossing the upper lip. */
function drawNoseWipe(ctx, x, y, u) {
  const px = lerp(x - 62, x + 44, ease(u, 'easeInOutQuad'));
  const py = lerp(y + 34, y + 86, ease(u, 'easeInCubic'));
  const alpha = u <= 0.02 || u >= 0.98 ? 0 : Math.min(1, u * 12, (1 - u) * 12);
  if (alpha <= 0.01) return;
  withCleanCtx(ctx, () => {
    ctx.globalAlpha = alpha;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(lerp(-0.32, 0.1, u));
    // Bare forearm emerging from the black duster cuff.
    ctx.fillStyle = PALETTE.VAL_HOODIE_SHADOW;
    ctx.beginPath();
    ctx.roundRect(-118, -13, 96, 26, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.SKIN_VAL;
    ctx.beginPath();
    ctx.roundRect(-40, -17, 74, 34, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.SKIN_VAL_SHADOW;
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-22 + i * 16, -14);
      ctx.lineTo(-22 + i * 16, 14);
      ctx.stroke();
    }
    ctx.restore();
    // Thin dark-red smear that fades as the hand moves away.
    if (u > 0.2 && u < 0.92) {
      ctx.globalAlpha = alpha * (1 - u) * 0.7;
      ctx.fillStyle = PALETTE.BLOOD_DARK;
      ctx.beginPath();
      ctx.ellipse(lerp(x - 10, x + 30, u), y + 58, 16, 4, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function draw(ctx, f, env) {
  const { t, seed, motion } = env;

  // WS slow push-in 1.00 -> 1.10 (linear) + subtle continuous drift/shake.
  const u = clamp01(f / (meta.frames - 1));
  const drift = sway(t, 6, 4, 0.25, seed + 2);
  const shake = handheldShake(t, 1.1, 0.8, seed + 3);
  const cam = {
    x: lerp(0, 12, u) + drift.x * 0.7 + shake.x,
    y: lerp(4, -10, u) + drift.y * 0.4 + shake.y,
    zoom: lerp(1.0, 1.10, u),
    shakeX: 0,
    shakeY: 0,
    dutchDeg: 0,
  };

  const valBr = breath(motion, t, 0.24, 1.2);
  const kaelBr = breath(motion, t, 0.31, 0.85);
  const idenBr = breath(motion, t, 0.2, 0.6);

  // Val rises from a kneel f30..f75; screen-left.
  const riseU = clamp01((f - 30) / 45);
  const valY = lerp(1680, 1560, ease(riseU, 'easeInOutQuad'));
  const valScale = lerp(2.45, 2.72, riseU);
  const wipeU = clamp01((f - 10) / 18);

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const bgCam = { ...cam, x: cam.x * 0.42, y: cam.y * 0.42, zoom: 1 + (cam.zoom - 1) * 0.42 };
    const envOpts = {
      width: W,
      height: H,
      view: 'perspective',
      state: 'blackout_dead',
      pose: 'cam_center',
      cam: bgCam,
      t,
      seed,
      alley: {
        angle: 'reverse',
        signs: 'dark_breaker',
        neonPalette: 'dead',
        clutter: 'barrels_right',
        streetDepth: 'normal',
      },
    };

    // Background layers 0.4x: rain-slick blacked-out alley, no lit signage.
    withDofBlur(ctx, W, H, 0.5, (bctx) => {
      withCleanCtx(bctx, () => {
        bctx.translate(W * 0.5, H * 0.5);
        bctx.scale(1.2, 1.2);
        bctx.translate(-W * 0.5, -H * 0.5);
        rainAlley.drawLayer(bctx, 'sky', envOpts);
        rainAlley.drawLayer(bctx, 'far', envOpts);
        rainAlley.drawLayer(bctx, 'mid', envOpts);
      });
    });

    // Fallen dark grunts + rear grunt by the transport ramp (background).
    withDofBlur(ctx, W, H, 0.62, (bctx) => {
      withCameraTransform(bctx, W, H, { ...cam, zoom: 1 + (cam.zoom - 1) * 0.5 }, () => {
        grunts.draw(bctx, {
          x: 690, y: 1510, scale: 0.92, view: '3/4', state: 'stunned_dark', pose: 'stunned_fall',
          expression: 'visored_off', t: t * 0.6, seed: seed + 5, light: ALLEY_LIGHT,
        });
        grunts.draw(bctx, {
          x: 980, y: 1450, scale: 0.86, view: 'back', state: 'patrol', pose: 'retreat_ramp',
          expression: 'visored_blank', t: t * 0.6, seed: seed + 6, light: ALLEY_LIGHT,
        });
      });
    });

    rainSystem.drawRainLayer(ctx, 'back', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer', pose: 'normal', t, seed: seed + 10, cam,
    });

    // Subject layer (1.0x): Kael slumped by the pillar, Val beside him, Iden screen-right.
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      // Kael: cyan cooled port, back of neck only, limp against pillar.
      kaelChar.draw(sctx, {
        x: 486,
        y: 1612 + kaelBr.shoulderY,
        scale: 1.76,
        view: '3/4',
        noFrontNeckFx: true,
        state: 'cooled_cyan',
        pose: 'slump_pillar',
        noTimerTag: true, // script: no timer before S21 boots it at 02:00:00
        expression: 'shaken_awed',
        blink: motion.blink(t, seed + 21),
        breath: kaelBr,
        t,
        seed: seed + 1,
        light: ALLEY_LIGHT,
      });

      // Val: black duster over grey hoodie (NO olive vest), bare right hand wiping nose.
      valChar.draw(sctx, {
        x: 330,
        y: valY + valBr.shoulderY,
        scale: valScale,
        view: '3/4',
        state: 'nosebleed',
        pose: riseU < 0.4 ? 'slide_kneel' : 'stand_idle',
        expression: 'strained',
        headTilt: lerp(0.12, -0.04, riseU),
        gazeY: lerp(0.35, 0, riseU),
        blink: motion.blink(t, seed + 22),
        breath: valBr,
        t,
        seed: seed + 2,
        light: ALLEY_LIGHT,
        data: { coat: 'on', nosebleed: f < 40, sinks: 'cold' },
      });
      drawNoseWipe(sctx, 330, valY - 390 * valScale, wipeU);

      // Iden: white armor inside her 1 m dry circle, visor locked on Val.
      idenChar.draw(sctx, {
        x: 884 + drift.x * 0.3,
        y: 1656 + idenBr.shoulderY,
        scale: 2.42,
        view: '3/4',
        state: 'armored',
        pose: 'stand_symmetrical',
        expression: 'visored_ring',
        t: t * 1.1,
        seed: seed + 3,
        light: IDEN_LIGHT,
      });
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // Mid + foreground rain keeps the dip beat alive with real motion.
    rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer', pose: 'normal', t, seed: seed + 11, cam,
    });

    // HUD: 39.0°C top-left (heat spike from S18).
    withCameraTransform(ctx, W, H, cam, () => {
      withCleanCtx(ctx, () => {
        drawSafeText(ctx, '39.0°C', 118, 148, {
          s: 1, size: 44, bold: true, color: PALETTE.HEAT_ORANGE,
          strokeColor: PALETTE.INK_BLACK, strokeWidth: 8, align: 'left',
        });
        drawGlow(ctx, 162, 140, 54, PALETTE.HEAT_ORANGE, 0.22);
      });
    });

    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer', pose: 'heavy', t, seed: seed + 12, cam,
    });
  });
}
