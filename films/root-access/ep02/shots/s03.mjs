/**
 * S03 (f90..f194, 105 f / 3.5 s) — WS · 180° Rain Alley Standoff
 * Val screen-left in rain (grey hoodie + black duster, NO olive vest, holding copper spike),
 * Iden center-right inside her 1 m dry circle (holding single tablet — NO duplicate tablet),
 * 3rd grunt hoisting Kael (DELETE 90%), 2 lead grunts flanking Iden, 1 rear grunt by hover_transport.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawSafeText,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as idenChar from '../../assets/characters/iden.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as grunts from '../../assets/characters/grunts.mjs';
import * as copperSpike from '../../assets/props/copper_spike.mjs';
import * as stunBaton from '../../assets/props/stun_baton.mjs';
import * as hoverTransport from '../../assets/props/hover_transport.mjs';
import * as floodGrate from '../../assets/props/flood_grate.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import * as steamAndFrost from '../../assets/fx/steam_and_frost.mjs';
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S03',
  frames: 105,
  satsuei: 'alley_rain',
  captions: [],
};

const W = 1080;
const H = 1920;

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;
  const { ripples } = kit.physics;
  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Camera: WS eye-level strong lateral dolly + push-in across f0..f104
  const pushU = clamp01(f / (meta.frames - 1));
  const cam = {
    x: lerp(-48, 44, ease(pushU, 'easeInOutSine')),
    y: lerp(18, -14, pushU),
    zoom: lerp(1.04, 1.22, pushU),
    dutchDeg: 0,
  };

  // Val shifts weight onto front boot f30-f60, steady breathing
  const weightU = ease(clamp01((f2 - 30) / 30), 'easeInOutQuad');
  const valX = lerp(180, 200, weightU);
  const valY = 1715;
  const valBreath = motion.breath ? motion.breath(t2, 0.35, 3).shoulderY : Math.sin(t2 * 2.2) * 2.5;

  // Kael kicks weakly on 2s in grunt's grip
  const kaelKick = Math.sin(t2 * 4.5) * 10;

  const alleyLight = {
    key: PALETTE.SLIT_WHITE,
    keyDir: [-0.25, -0.9],
    keyIntensity: 0.72,
    rim: PALETTE.NEON_CYAN,
    rimSide: 'left',
    rimIntensity: 0.45,
    ambient: 0.2,
  };

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    // 1. Background: Rain Alley establishing view (zoom >= 1.10 covers lateral dolly)
    withCameraTransform(ctx, W, H, { ...cam, x: cam.x * 0.5, zoom: lerp(1.10, 1.15, pushU) }, () => {
      rainAlley.draw(ctx, {
        width: W,
        height: H,
        state: 'neon_rain',
        t,
        seed: seed + 1,
      });

      // Flood grate in foreground street left-center (target for S08)
      floodGrate.draw(ctx, {
        x: 320,
        y: 1715,
        scale: 1.25,
        view: '3/4',
        state: 'wet_dark',
        t,
        seed: seed + 2,
      });

      // White hover-transport parked far right
      hoverTransport.draw(ctx, {
        x: 960,
        y: 1500,
        scale: 1.05,
        view: '3/4',
        state: 'parked_lights_on',
        t,
        seed: seed + 3,
      });
    });

    // 2. Physics env: mid-ground rain & puddle ripples
    rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
      t,
      seed: seed + 4,
      density: 0.85,
      wind: -0.14,
      opacity: 0.45,
    });
    ripples(ctx, [
      { x: 240, y: 1595, at: (f % 30) / 30, maxR: 54 },
      { x: 460, y: 1630, at: ((f + 15) % 30) / 30, maxR: 48 },
    ], t);

    // 3. Characters on subject layer
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      // Rear perimeter grunt by hover_transport ramp (far right, ~1.8x closer)
      grunts.draw(sctx, {
        x: 1020,
        y: 1600,
        scale: 1.56,
        facing: -1,
        view: '3/4',
        state: 'patrol',
        pose: 'patrol',
        t: t2,
        seed: seed + 5,
        light: alleyLight,
      });

      // 3rd grunt hoisting Kael by poncho collar (right-center, ~1.8x closer)
      grunts.draw(sctx, {
        x: 920,
        y: 1695,
        scale: 1.90,
        facing: -1,
        view: '3/4',
        state: 'patrol',
        pose: 'corner_lift_kael',
        t: t2,
        seed: seed + 6,
        light: alleyLight,
      });
      kaelChar.draw(sctx, {
        x: 815,
        y: 1445 + kaelKick,
        scale: 1.68,
        facing: -1,
        view: '3/4',
        noFrontNeckFx: true,
        state: 'burning_orange',
        pose: 'dangling_lifted',
        expression: 'terrified',
        t: t2,
        seed: seed + 7,
        light: alleyLight,
      });
      // Kael back-of-neck orange port glow + 90% tag
      const kAnch = kaelChar.getAnchors({
        x: 815,
        y: 1445 + kaelKick,
        scale: 1.68,
        facing: -1,
        view: '3/4',
        pose: 'dangling_lifted',
      });
      withCleanCtx(sctx, () => {
        sctx.globalCompositeOperation = 'lighter';
        drawGlow(sctx, kAnch.neckPort[0], kAnch.neckPort[1], 76, PALETTE.HEAT_ORANGE, 0.75);
      });
      drawSafeText(sctx, 'DELETE 90%', kAnch.neckPort[0] - 44, kAnch.neckPort[1] - 50, {
        size: 25,
        color: PALETTE.ALERT_RED,
        strokeColor: PALETTE.INK_BLACK,
        strokeWidth: 4,
        bold: true,
      });

      // 2 lead grunts flanking Iden (~1.8x closer)
      const leadPositions = [
        { x: 475, y: 1715, s: 1.92, idx: 0 },
        { x: 565, y: 1660, s: 1.82, idx: 1 },
      ];
      for (const lg of leadPositions) {
        const gOpts = {
          x: lg.x,
          y: lg.y,
          scale: lg.s,
          facing: -1,
          view: '3/4',
          state: 'patrol',
          pose: 'shield_advance',
          t: t2,
          seed: seed + 8 + lg.idx,
          light: alleyLight,
        };
        grunts.draw(sctx, gOpts);
        const ga = grunts.getAnchors(gOpts);
        stunBaton.draw(sctx, {
          x: ga.rightPalm[0],
          y: ga.rightPalm[1],
          scale: 0.55 * lg.s,
          view: '3/4',
          state: 'idle',
          t: t2,
          seed: seed + 12 + lg.idx,
        });
      }

      // Iden center-right inside her 1 m dry circle (~1.8x closer)
      idenChar.draw(sctx, {
        x: 680,
        y: 1695,
        scale: 2.04,
        facing: -1,
        view: '3/4',
        state: 'armored',
        pose: 'hold_tablet',
        expression: 'visored_ring',
        t: t2,
        seed: seed + 14,
        light: alleyLight,
      });

      // Val screen-left in black duster over grey hoodie (~1.8x closer) + copper spike in handR
      const valOpts = {
        x: valX,
        y: valY + valBreath * 0.4,
        scale: 2.08,
        facing: 1,
        view: '3/4',
        state: 'duster_cold',
        pose: 'stand_idle',
        expression: 'determined',
        t: t2,
        seed: seed + 15,
        light: alleyLight,
      };
      valChar.draw(sctx, valOpts);
      const va = valChar.getAnchors(valOpts);
      copperSpike.draw(sctx, {
        x: va.handR[0] + 22,
        y: va.handR[1] + 52,
        scale: 1.12,
        facing: 1,
        view: '3/4',
        state: 'wet_rain',
        t: t2,
        seed: seed + 16,
      });
      // Wrapped hand over spike grip
      sctx.beginPath();
      sctx.arc(va.handR[0], va.handR[1], 18, 0, Math.PI * 2);
      sctx.fillStyle = '#C99B7B';
      sctx.fill();
      sctx.strokeStyle = PALETTE.INK_BLACK;
      sctx.lineWidth = 3.5;
      sctx.stroke();

      // Val breathing steady steam into the rain
      steamAndFrost.draw(sctx, {
        x: va.head[0] + 16,
        y: va.head[1] - 16,
        width: 170,
        height: 170,
        state: 'collar_steam',
        t,
        seed: seed + 17,
      });
    });
    sctx.restore();
  });

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(sub, 0, 0);
  ctx.restore();

  // 4. Foreground rain + upper-left episode title overlay (f10-f85)
  withLogical1080(ctx, env, () => {
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      t,
      seed: seed + 18,
      density: 1.0,
      wind: -0.15,
      opacity: 0.68,
    });

    if (f >= 10 && f <= 85) {
      const a = f < 22 ? clamp01((f - 10) / 12) : f > 73 ? clamp01((85 - f) / 12) : 1;
      withCleanCtx(ctx, () => {
        ctx.globalAlpha = a;
        ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.72);
        ctx.fillRect(54, 150, 310, 68);
        ctx.fillStyle = PALETTE.HEAT_ORANGE;
        ctx.fillRect(54, 150, 5, 68);
        drawSafeText(ctx, 'EP02: DELETE', 74, 195, {
          size: 32,
          color: PALETTE.SYSTEM_WHITE,
          strokeColor: PALETTE.INK_BLACK,
          strokeWidth: 3,
          bold: true,
        });
      });
    }
  });
}

export default { meta, draw };
