/**
 * S27 (f1911..f2000, 90 f / 3.0 s) — WS · Silent Alley Whine (Held Breath)
 * Dead silence in Rain Alley: citizens cower behind pillars in deep shadow; in the center
 * the grunt holds Kael, shoulder burning bright orange; Iden stands motionless over them.
 * Kael's eyes squeeze shut as white smoke vents from his neck port.
 *
 * Contract: TB slow pull-back scale 1.04 -> 1.00 linear; cadence 1s (whine/smoke), 3s (Kael squeeze).
 * TransitionOut: J-cut (10 f whine/breath bleed into S28 — audio-only).
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawSoftShadow,
  hashSeed,
  hexToRgba,
  lerp,
  mulberry32,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as idenChar from '../../assets/characters/iden.mjs';
import * as grunts from '../../assets/characters/grunts.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as rootVeins from '../../assets/fx/root_veins.mjs';
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S27',
  frames: 90,
  satsuei: 'alley_rain',
  captions: [],
};

const W = 1080;
const H = 1920;

const ALLEY_LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [0.15, -0.92],
  keyIntensity: 0.72,
  rim: PALETTE.HEAT_ORANGE,
  rimSide: 'right',
  rimIntensity: 0.42,
  ambient: 0.16,
});

function drawCoweringCitizens(ctx, shrinkPx) {
  // Two shadowed steel pillars flanking the alley with cowering citizen silhouettes
  withCleanCtx(ctx, () => {
    const pillars = [
      { px: 65, pw: 96, cx: 132 + shrinkPx * -1, flip: 1 },
      { px: 919, pw: 96, cx: 948 + shrinkPx, flip: -1 },
    ];
    for (const p of pillars) {
      // Cowering silhouette tucked behind pillar
      ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.9);
      ctx.beginPath();
      ctx.ellipse(p.cx, 1405, 38, 48, 0, 0, Math.PI * 2); // hunched shoulders
      ctx.arc(p.cx + p.flip * 6, 1342, 24, 0, Math.PI * 2); // head
      ctx.fillRect(p.cx - 32, 1410, 64, 180);
      ctx.fill();

      // Pillar in front
      const g = ctx.createLinearGradient(p.px, 0, p.px + p.pw, 0);
      g.addColorStop(0, PALETTE.INK_BLACK);
      g.addColorStop(0.6, PALETTE.RAIN_MID);
      g.addColorStop(1, PALETTE.INK_BLACK);
      ctx.fillStyle = g;
      ctx.fillRect(p.px, 240, p.pw, 1480);
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 4;
      ctx.strokeRect(p.px, 240, p.pw, 1480);
    }
  });
}

function drawGruntHoistArmAndGauntlet(ctx, shX, shY, collarX, collarY, drawGauntlet) {
  const wristX = collarX - 24;
  const wristY = collarY + 8;
  const elbowX = lerp(shX, wristX, 0.45) - 6;
  const elbowY = lerp(shY, wristY, 0.45) + 52;

  const drawSeg = (ax, ay, bx, by, rA, rB) => {
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx);
    const nx = -dy / len;
    const ny = dx / len;
    ctx.beginPath();
    ctx.moveTo(ax + nx * rA, ay + ny * rA);
    ctx.lineTo(bx + nx * rB, by + ny * rB);
    ctx.arc(bx, by, rB, ang + Math.PI / 2, ang - Math.PI / 2, true);
    ctx.lineTo(ax - nx * rA, ay - ny * rA);
    ctx.arc(ax, ay, rA, ang - Math.PI / 2, ang + Math.PI / 2, true);
    ctx.closePath();
    ctx.fillStyle = PALETTE.GRUNT_ARMOR;
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4.5;
    ctx.stroke();
  };

  if (!drawGauntlet) {
    withCleanCtx(ctx, () => {
      drawSeg(shX, shY, elbowX, elbowY, 24, 20);
      drawSeg(elbowX, elbowY, wristX, wristY, 20, 17);
    });
    return;
  }

  const ang = Math.atan2(collarY - wristY, collarX - wristX);
  withCleanCtx(ctx, () => {
    ctx.translate(collarX, collarY);
    ctx.rotate(ang);
    ctx.fillStyle = PALETTE.GRUNT_ARMOR;
    ctx.beginPath();
    ctx.roundRect(-28, -19, 44, 38, 9);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = PALETTE.SHOP_STEEL;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.roundRect(-2 + i * 1.5, -16 + i * 8, 19, 8, 3.5);
      ctx.fill();
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 2.8;
      ctx.stroke();
    }
  });
}

function drawNeckSmokeRibbon(ctx, x, y, t, intensity) {
  withCleanCtx(ctx, () => {
    for (let i = 0; i < 8; i++) {
      const u = (i / 8 + t * 0.45) % 1;
      const sx = x + Math.sin(u * 5.2 + t * 2.4 + i) * (8 + u * 20);
      const sy = y - u * (110 + intensity * 70);
      const r = 7 + u * (22 + intensity * 14);
      const a = Math.sin(u * Math.PI) * (0.28 + intensity * 0.22);
      ctx.fillStyle = hexToRgba(PALETTE.STEAM_WHITE, a);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit } = env;
  const { onThrees } = kit.camera_fx;

  // Contract: TB slow pull-back linear, closer/lower framing so main figures fill 55-70% height
  const t01 = f / Math.max(1, meta.frames - 1);
  const zoom = lerp(1.26, 1.21, t01);
  const cam = { x: 0, y: -145, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  // Cadence: 1s (whine/smoke/burn pulse), 3s (Kael squeeze)
  const f3 = onThrees(f);
  const t3 = f3 / fps;

  // f0-f35: Kael's eyes squeeze shut tighter (3s); smoke ribbon thickens (1s)
  const squeezeU = clamp01(f3 / 35);
  const smokeIntensity = lerp(0.35, 1.0, clamp01(f / 45));

  // f36-f70: Citizens shrink 2 px deeper behind pillars
  const shrinkPx = f >= 36 ? lerp(0, 2, ease(clamp01((f - 36) / 34), 'easeInOutQuad')) : 0;

  // f71-f89: Burn glow pulses brighter across wet asphalt
  const burnPulse =
    f >= 71
      ? 0.55 + 0.45 * Math.sin(((f - 71) / 18) * Math.PI)
      : 0.35 + 0.12 * Math.sin(t * 4.5);

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const envOpts = {
      width: W,
      height: H,
      view: 'establish',
      state: 'neon_rain',
      pose: 'cam_center',
      cam,
      t,
      seed,
      alley: { angle: 'normal', signs: 'sparse', neonPalette: 'amber_red', clutter: 'crates_left', streetDepth: 'wide' },
    };
    rainAlley.drawLayer(ctx, 'sky', envOpts);
    rainAlley.drawLayer(ctx, 'far', envOpts);
    rainAlley.drawLayer(ctx, 'mid', envOpts);

    withCameraTransform(ctx, W, H, cam, () => {
      // Wet asphalt burn reflection pulse
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, 430, 1705, 330, PALETTE.HEAT_ORANGE, 0.24 * burnPulse);
        drawGlow(ctx, 430, 1705, 170, PALETTE.HEAT_AMBER, 0.18 * burnPulse);
      });

      // Iden's dry circle parting on wet asphalt
      rootVeins.draw(ctx, {
        x: 745,
        y: 1725,
        scale: 1.15,
        state: 'dry_circle_parting',
        progress: 0.85,
        t,
        seed: seed + 11,
      });

      // Wet asphalt shadows (Grunt planted, Kael hoisted clear above street)
      drawSoftShadow(ctx, 335, 1722, 145, 26, 0.55, PALETTE.INK_BLACK);
      drawSoftShadow(ctx, 516, 1722, 92, 20, 0.36, PALETTE.INK_BLACK);

      // Cowering citizens behind side pillars
      drawCoweringCitizens(ctx, shrinkPx);
    });

    // Subject layer (1.0x): Grunt holding Kael + Iden motionless
    const kaelX = 516;
    const kaelY = 1525 + squeezeU * 2;
    const collarX = kaelX + 4;
    const collarY = kaelY - 296 * 2.2;
    const kaelSway = Math.sin(t * 2.1) * 0.032 + Math.sin(t * 4.3) * 0.008;

    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      // Grunt holding Kael (rigid armor; stand_idle keeps left arm naturally at side)
      grunts.draw(sctx, {
        x: 335,
        y: 1715,
        scale: 2.55,
        view: '3/4',
        state: 'patrol',
        pose: 'stand_idle',
        expression: 'visored_blank',
        t: 0, // rigid motionless hold
        seed: seed + 2,
        light: ALLEY_LIGHT,
      });

      // Kael hoisted, pivoting from the collar grip with slight dangle and sway
      withCleanCtx(sctx, () => {
        sctx.translate(collarX, collarY);
        sctx.rotate(kaelSway);
        sctx.translate(-collarX, -collarY);
        kaelChar.draw(sctx, {
          x: kaelX,
          y: kaelY,
          scale: 2.20,
          view: '3/4',
          state: 'burning_orange',
          pose: 'dangling_lifted',
          expression: 'pain_convulse',
          blink: lerp(0.7, 1.0, squeezeU),
          t: t3,
          seed: seed + 3,
          light: {
            ...ALLEY_LIGHT,
            rim: PALETTE.HEAT_ORANGE,
            rimIntensity: 0.55 + burnPulse * 0.35,
          },
        });
      });

      // Grunt's raised right arm + armored gauntlet gripping OVER Kael's collar
      drawGruntHoistArmAndGauntlet(sctx, 438, 892, collarX, collarY, false);
      drawGruntHoistArmAndGauntlet(sctx, 438, 892, collarX, collarY, true);

      // Iden: controlled heavy acting — weight shift, slow step forward (f25-f55), gravity palm (f56-f89), cape sway
      const idenStepU = f3 >= 25 ? ease(clamp01((f3 - 25) / 30), 'easeInOutQuad') : 0;
      const idenWeightX = lerp(0, -32, idenStepU) + Math.sin(t3 * 1.4) * 4;
      const idenStepBob = f3 >= 25 && f3 <= 55 ? Math.abs(Math.sin(((f3 - 25) / 30) * Math.PI)) * -9 : 0;
      const idenTilt = f3 >= 56 ? lerp(0, -0.04, clamp01((f3 - 56) / 18)) : lerp(0.02, -0.01, clamp01(f3 / 24));
      const idenPose = f3 < 25 ? 'stand_symmetrical' : f3 < 56 ? 'walk_dry_circle' : 'palm_gravity_one';

      withCleanCtx(sctx, () => {
        const ix = 745 + idenWeightX;
        const iy = 1725 + idenStepBob;
        sctx.translate(ix, iy - 400);
        sctx.rotate(idenTilt);
        sctx.translate(-ix, -(iy - 400));

        idenChar.draw(sctx, {
          x: ix,
          y: iy,
          scale: 2.65,
          view: '3/4',
          state: 'armored',
          pose: idenPose,
          expression: 'visored_ring',
          t: t * 1.35, // live cape sway & breath, never frozen
          seed: seed + 4,
          light: {
            key: PALETTE.SLIT_WHITE,
            keyDir: [0.1, -0.95],
            keyIntensity: 0.78,
            rim: PALETTE.WARDEN_RED,
            rimSide: 'left',
            rimIntensity: 0.35 + burnPulse * 0.18,
            ambient: 0.16,
          },
        });
      });
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // 1s cadence: white smoke ribbon venting from Kael's neck port + burn glow
    withCameraTransform(ctx, W, H, cam, () => {
      drawNeckSmokeRibbon(ctx, 518, 865, t, smokeIntensity);
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, 532, 895, 150, PALETTE.HEAT_ORANGE, 0.28 + burnPulse * 0.25);
      });
    });

    // Subtle held-breath suspended mist motes (rain muted to near-zero)
    const rng = mulberry32(hashSeed(seed, 'suspended_mist'));
    withCleanCtx(ctx, () => {
      for (let i = 0; i < 18; i++) {
        const mx = rng() * W;
        const my = (rng() * H + f * 0.35) % H;
        ctx.fillStyle = hexToRgba(PALETTE.RAIN_FROZEN, 0.14 + rng() * 0.12);
        ctx.beginPath();
        ctx.arc(mx, my, 1.5 + rng() * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    rainAlley.drawLayer(ctx, 'near', envOpts);
  });
}
