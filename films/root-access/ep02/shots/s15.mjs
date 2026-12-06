/**
 * S15 (f1440..f1544, 105 f / 3.5 s) — Macro · Bare Fingers Clamp Kael's Port
 * Macro on Kael's smoking back-of-neck port (DELETE 94%): Val peels off his right glove
 * cleanly (f0-f24) and clamps his bare, wet thumb and forefinger directly onto the scorching
 * metal rim of Kael's back-of-neck socket (f28-f104). Cyan sparks fight crimson burn fractals;
 * steam hisses off his fingertips. Strong camera push-in.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as burnFractals from '../../assets/fx/burn_fractals.mjs';
import * as rootVeins from '../../assets/fx/root_veins.mjs';
import * as plasmaSparks from '../../assets/fx/plasma_and_sparks.mjs';
import * as steamAndFrost from '../../assets/fx/steam_and_frost.mjs';
import * as deleteBar from '../../assets/hud/delete_bar.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S15',
  frames: 105,
  satsuei: 'root_ignition',
  captions: [],
};

const W = 1080;
const H = 1920;

function drawPeelingGlove(ctx, f) {
  if (f >= 24) return;
  const u = ease(clamp01(f / 24), 'easeInCubic');
  const gx = lerp(740, 1140, u);
  const gy = lerp(1120, 1420, u);
  const rot = lerp(0.15, 0.72, u);
  withCleanCtx(ctx, () => {
    ctx.globalAlpha = 1 - u * 0.65;
    ctx.translate(gx, gy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.roundRect(-55, -80, 110, 165, 22);
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.fill();
    ctx.strokeStyle = PALETTE.SYSTEM_SILVER;
    ctx.lineWidth = 3;
    ctx.stroke();
  });
}

function drawBareClampingHand(ctx, portX, portY, f, t) {
  // Hand enters from right f12..f28 and clamps thumb + forefinger firmly onto port rim
  const reachU = ease(clamp01((f - 10) / 18), 'easeOutCubic');
  if (reachU <= 0.01) return;

  const pinch = f >= 28 ? 1.0 : lerp(0.2, 1.0, reachU);
  const cx = lerp(portX + 340, portX + 55, reachU);
  const cy = lerp(portY + 120, portY + 14, reachU);
  const tremor = f >= 28 ? Math.sin(t * 28) * 1.6 : 0;

  withCleanCtx(ctx, () => {
    ctx.translate(cx + tremor, cy);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Forearm / grey hoodie cuff + black duster edge entering from right
    ctx.beginPath();
    ctx.roundRect(130, -58, 340, 130, 24);
    ctx.fillStyle = PALETTE.VAL_HOODIE || '#4D5560';
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Palm & back of bare wet hand
    ctx.beginPath();
    ctx.roundRect(-24, -46, 175, 112, 34);
    ctx.fillStyle = PALETTE.SKIN_VAL || '#D8B6A0';
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Forefinger clamping top rim of back-of-neck port
    const topSpread = lerp(48, 18, pinch);
    ctx.beginPath();
    ctx.roundRect(-84, -topSpread - 18, 92, 30, 14);
    ctx.fillStyle = PALETTE.SKIN_VAL || '#D8B6A0';
    ctx.fill();
    ctx.stroke();

    // Thumb clamping bottom rim of back-of-neck port
    const botSpread = lerp(52, 22, pinch);
    ctx.beginPath();
    ctx.roundRect(-72, botSpread - 8, 86, 32, 15);
    ctx.fillStyle = PALETTE.SKIN_VAL || '#D8B6A0';
    ctx.fill();
    ctx.stroke();

    // Curled middle/ring fingers gripping behind
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.roundRect(-36, 10 + i * 24, 62, 22, 10);
      ctx.fill();
      ctx.stroke();
    }
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit } = env;
  const { onTwos } = kit.camera_fx;

  const t01 = f / Math.max(1, meta.frames - 1);
  // Strong Macro push-in 1.00 -> 1.16 + tight 2.5 px handheld tremor
  const hh = handheldShake(t, 2.5, 1.8, seed + 15);
  const zoom = lerp(1.0, 1.16, ease(t01, 'easeOutCubic'));
  const cam = { x: hh.x, y: lerp(16, -12, t01) + hh.y, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;

  const clamped = f >= 28;
  const cyanFight = clamped ? clamp01((f - 28) / 55) : 0;

  // Back-of-neck port coordinates in 1080x1920 logical space
  const portX = 485;
  const portY = 980;

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const envOpts = {
      width: W,
      height: H,
      view: 'perspective',
      state: 'blackout_dead',
      pose: 'cam_center',
      cam: { ...cam, x: cam.x * 0.35, y: cam.y * 0.35, zoom: 1 + (zoom - 1) * 0.35 },
      t,
      seed,
      alley: { angle: 'narrow', signs: 'sparse', neonPalette: 'amber_cyan', clutter: 'clean', streetDepth: 'narrow' },
    };
    rainAlley.drawLayer(ctx, 'sky', envOpts);
    rainAlley.drawLayer(ctx, 'far', envOpts);

    // 1.0x Subject layer: Macro back-of-neck port + burn fractals + Val's bare clamping hand + cyan veins
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      kaelChar.draw(sctx, {
        x: 560,
        y: 1580,
        scale: 3.1,
        view: 'macro_neck_burn_fractal',
        state: 'burning_orange',
        pose: 'slump_pillar',
        expression: 'pain_convulse',
        t: t2,
        seed: seed + 1,
        light: {
          key: clamped ? PALETTE.ROOT_CYAN_PALE : PALETTE.HEAT_ORANGE,
          keyDir: [0.4, -0.7],
          keyIntensity: 0.85,
          rim: PALETTE.ALERT_RED,
          rimSide: 'left',
          rimIntensity: 0.72,
          ambient: 0.16,
        },
      });

      // Scorching crimson/orange burn fractals fighting incoming cyan sparks
      withCleanCtx(sctx, () => {
        sctx.globalCompositeOperation = 'lighter';
        burnFractals.draw(sctx, {
          x: portX + 20,
          y: portY + 40,
          scale: 0.9,
          state: 'pulsing_orange',
          progress: 0.94,
          t,
          seed: seed + 2,
        });
        drawGlow(sctx, portX, portY, 150, PALETTE.HEAT_ORANGE, 0.45 * (1 - cyanFight * 0.35));
      });

      // Peeling glove (f0-f24) -> Bare fingers clamping port (f28+)
      drawPeelingGlove(sctx, f);
      drawBareClampingHand(sctx, portX, portY, f, t);

      // Instant cyan root veins + sparks + steam hiss on contact (f28+)
      if (clamped) {
        withCleanCtx(sctx, () => {
          sctx.globalCompositeOperation = 'lighter';
          rootVeins.draw(sctx, {
            x: portX + 180,
            y: portY - 40,
            scale: 0.55,
            state: 'neck_veins',
            progress: cyanFight,
            t,
            seed: seed + 3,
          });
          drawGlow(sctx, portX, portY, 120, PALETTE.ROOT_CYAN, 0.48 * cyanFight);
        });

        plasmaSparks.draw(sctx, {
          x: portX,
          y: portY,
          scale: 0.92,
          state: 'solder_sparks',
          t,
          seed: seed + 4,
        });

        steamAndFrost.draw(sctx, {
          x: portX - 10,
          y: portY - 25,
          scale: 1.05,
          state: 'collar_steam',
          t,
          seed: seed + 5,
        });
      }
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // DELETE 94% HUD
    deleteBar.draw(ctx, {
      x: 110,
      y: 230,
      scale: 0.58,
      width: W,
      height: H,
      state: 'deleting',
      progress: 0.94,
      t,
      seed: seed + 6,
    });

    // Foreground rain streaks
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: 'heavy',
      t,
      seed: seed + 7,
      cam,
    });
  });
}
