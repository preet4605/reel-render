/**
 * S05 (f300..f389, 90 f / 3.0 s) — MWS · Lead Grunts Charge
 * Two bulky matte-black lead grunts break forward in mechanical unison toward Val,
 * raising crackling blue-white stun batons held in visible gloved hands, kicking up
 * black puddle water. Caption synced to EP02_L01: "Target lock. Hato!"
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as grunts from '../../assets/characters/grunts.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as stunBaton from '../../assets/props/stun_baton.mjs';
import * as plasmaSparks from '../../assets/fx/plasma_and_sparks.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S05',
  frames: 90,
  satsuei: 'alley_rain',
  captions: [
    { t0: 0.25, t1: 2.45, text: 'Target lock. Hato!' },
  ],
};

const W = 1080;
const H = 1920;

export function draw(ctx, f, env) {
  const { fps, t, seed, kit } = env;
  const { onTwos } = kit.camera_fx;
  const { splash, ripples } = kit.physics;
  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Tighter ~30%+ framing: active push-in 1.08 -> 1.28 as grunts charge + handheld 3.5 px @ 1.6 Hz
  const pullU = clamp01(f / (meta.frames - 1));
  const hh = handheldShake(t, 3.5, 1.6, seed + 1);
  const cam = {
    x: lerp(22, -16, pullU) + hh.x,
    y: lerp(38, -12, pullU) + hh.y,
    zoom: lerp(1.08, 1.28, ease(pullU, 'easeOutQuad')),
    dutchDeg: -2.0,
  };

  // Vocoder visor flash synced to EP02_L01 (0.25 s .. 2.45 s -> f8..f74)
  const vocoderPulse = f >= 8 && f <= 74 ? 0.45 + 0.55 * Math.abs(Math.sin(f * 0.65)) : 0;

  // Charge stride forward across f0..f89 (boot stomps at f8, f30, f52, f74)
  const chargeU = ease(clamp01(f2 / 86), 'easeInOutQuad');
  const strideBob = Math.abs(Math.sin((f2 / 22) * Math.PI)) * -20;

  const gruntLight = {
    key: PALETTE.SLIT_WHITE,
    keyDir: [-0.3, -0.88],
    keyIntensity: 0.78,
    rim: PALETTE.CYAN_GLOW,
    rimSide: 'left',
    rimIntensity: 0.52,
    ambient: 0.2,
  };

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    withCameraTransform(ctx, W, H, { ...cam, zoom: lerp(1.08, 1.0, pullU) }, () => {
      rainAlley.draw(ctx, {
        width: W,
        height: H,
        state: 'neon_rain',
        t,
        seed: seed + 2,
      });
    });

    rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
      t,
      seed: seed + 3,
      density: 0.9,
      wind: -0.18,
      opacity: 0.5,
    });

    // Puddle splashes on boot stomps (f8, f30, f52, f74)
    const splashes = [];
    for (const stomp of [8, 30, 52, 74]) {
      if (f >= stomp && f <= stomp + 22) {
        splashes.push({ x: lerp(640, 360, stomp / 90), y: 1620, at: stomp / fps, seed: seed + stomp });
        splashes.push({ x: lerp(780, 500, stomp / 90), y: 1565, at: stomp / fps, seed: seed + stomp + 1 });
      }
    }
    if (splashes.length > 0) splash(ctx, splashes, t);
    ripples(ctx, [
      { x: 480, y: 1620, at: (f % 24) / 24, maxR: 72 },
      { x: 660, y: 1590, at: ((f + 12) % 24) / 24, maxR: 65 },
    ], t);

    // 1.0x Subject: 3rd grunt hoisting Kael in bg right + 2 charging lead grunts
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      // Continuity: 3rd grunt holding Kael in background right
      grunts.draw(sctx, {
        x: 920,
        y: 1470,
        scale: 0.9,
        facing: -1,
        view: '3/4',
        state: 'patrol',
        pose: 'corner_lift_kael',
        dof: 2.2,
        t: t2,
        seed: seed + 4,
        light: gruntLight,
      });
      kaelChar.draw(sctx, {
        x: 865,
        y: 1345 + Math.sin(t2 * 5) * 5,
        scale: 0.8,
        facing: -1,
        view: '3/4',
        noFrontNeckFx: true,
        state: 'burning_orange',
        pose: 'dangling_lifted',
        expression: 'terrified',
        dof: 2.2,
        t: t2,
        seed: seed + 5,
        light: gruntLight,
      });

      // 2 Lead charging grunts dominating center of 9:16 frame with crackling stun batons
      const leads = [
        { x0: 760, x1: 580, y0: 1520, y1: 1595, s: 1.56, idx: 0 },
        { x0: 610, x1: 375, y0: 1615, y1: 1715, s: 1.82, idx: 1 },
      ];
      for (const lg of leads) {
        const gx = lerp(lg.x0, lg.x1, chargeU);
        const gy = lerp(lg.y0, lg.y1, chargeU) + strideBob;
        const gOpts = {
          x: gx,
          y: gy,
          scale: lg.s,
          facing: -1,
          view: '3/4',
          state: 'patrol',
          pose: 'charge_baton',
          t: t2,
          seed: seed + 6 + lg.idx,
          light: gruntLight,
        };
        grunts.draw(sctx, gOpts);
        const ga = grunts.getAnchors(gOpts);

        // Vocoder visor flash when barking "Target lock. Hato!"
        if (vocoderPulse > 0.05) {
          withCleanCtx(sctx, () => {
            sctx.globalCompositeOperation = 'lighter';
            drawGlow(sctx, ga.visor[0], ga.visor[1], 34 * lg.s, PALETTE.HEAT_AMBER, 0.55 * vocoderPulse);
          });
        }

        // Crackling stun baton anchored in right hand
        stunBaton.draw(sctx, {
          x: ga.rightPalm[0] - 12,
          y: ga.rightPalm[1] - 18,
          scale: 0.72 * lg.s,
          facing: -1,
          view: '3/4',
          state: 'arcing',
          t,
          seed: seed + 10 + lg.idx,
        });
        // Wrapped gloved fist over baton handle
        sctx.beginPath();
        sctx.arc(ga.rightPalm[0], ga.rightPalm[1], 13 * lg.s, 0, Math.PI * 2);
        sctx.fillStyle = '#1B202A';
        sctx.fill();
        sctx.strokeStyle = PALETTE.INK_BLACK;
        sctx.lineWidth = 2.8;
        sctx.stroke();

        // Blue-white electric arcs off baton tip
        plasmaSparks.draw(sctx, {
          x: ga.rightPalm[0] - 32 * lg.s,
          y: ga.rightPalm[1] - 68 * lg.s,
          width: 220,
          height: 220,
          state: 'baton_arc',
          t,
          seed: seed + 14 + lg.idx,
        });
      }
    });
    sctx.restore();
  });

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(sub, 0, 0);
  ctx.restore();

  withLogical1080(ctx, env, () => {
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      t,
      seed: seed + 18,
      density: 1.0,
      wind: -0.2,
      opacity: 0.72,
    });
  });
}

export default { meta, draw };
