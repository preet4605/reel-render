/**
 * S10 (f840..f959, 120 f / 4.0 s) — MWS · Grunts Short Out & Drop Kael
 * Street-level MWS: 2-frame B&W/cyan impact frame (f14-f15) + 3-frame hit-stop (f16-f18)
 * as cyan sparks erupt from lead grunts' shoulder joints and back power packs!
 * Visor dots die (f24), both lead troopers crash into puddles (f45-f70).
 * Beside the pillar, 3rd grunt's armor seizes and he DROPS KAEL CLEANLY onto wet pavement.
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
  id: 'S10',
  frames: 120,
  satsuei: 'alley_rain',
  captions: [],
};

const W = 1080;
const H = 1920;

const IMPACT_FRAMES = [14, 15];

export function draw(ctx, f, env) {
  const { fps, t, seed, kit } = env;
  const { onTwos } = kit.camera_fx;
  const { splash, ripples } = kit.physics;
  const { impactAllowed, impactFrame, hitStop, impactShake, impactBurst } = kit.impact;

  // Hit-stop at f16-f18 (3 frames) right after impact frame f14-f15 (hitStop returns a number)
  const simF = hitStop(f, { at: 16, hold: 3 });
  const f2 = onTwos(simF);
  const t2 = f2 / fps;

  // Camera: MWS ~25% tighter framing + handheld 3.5 px + push-in 1.05 -> 1.18 + impact shake
  const pushU = clamp01(f / (meta.frames - 1));
  const hh = handheldShake(t, 3.5, 1.6, seed + 1);
  const shk = impactShake(f, { at: 14, ampPx: 14, decayFrames: 12, freqHz: 26, seed });
  const cam = {
    x: hh.x + shk.x,
    y: lerp(24, -4, pushU) + hh.y + shk.y,
    zoom: lerp(1.05, 1.18, ease(pushU, 'easeOutQuad')),
    dutchDeg: 0,
  };

  const isImpact = IMPACT_FRAMES.includes(f) && impactAllowed(f, IMPACT_FRAMES);
  const visorsDead = f >= 24;
  const fallU = ease(clamp01((simF - 26) / 48), 'easeInQuad');
  const kaelDropU = ease(clamp01((simF - 52) / 36), 'easeInCubic');

  const sceneLight = {
    key: PALETTE.SLIT_WHITE,
    keyDir: [-0.2, -0.9],
    keyIntensity: 0.72,
    rim: PALETTE.ROOT_CYAN,
    rimSide: 'left',
    rimIntensity: f < 45 ? 0.82 : 0.4,
    ambient: 0.2,
  };

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    withCameraTransform(ctx, W, H, { ...cam, zoom: lerp(1.06, 1.12, pushU) }, () => {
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
      wind: -0.15,
      opacity: 0.5,
    });

    // Puddle splashes when lead grunts crash (f55-f70) and Kael drops (f78)
    const splashes = [];
    if (f >= 55 && f <= 82) splashes.push({ x: 320, y: 1740, at: 55 / fps, seed: seed + 4 });
    if (f >= 62 && f <= 88) splashes.push({ x: 500, y: 1690, at: 62 / fps, seed: seed + 5 });
    if (f >= 78 && f <= 105) splashes.push({ x: 730, y: 1740, at: 78 / fps, seed: seed + 6 });
    if (splashes.length > 0) splash(ctx, splashes, t);
    ripples(ctx, [
      { x: 320, y: 1740, at: 55 / fps, maxR: 150 },
      { x: 730, y: 1740, at: 78 / fps, maxR: 120 },
    ], t);

    // 1.0x Subject: 2 lead grunts shorting out + 3rd grunt seizing & dropping Kael cleanly
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      // 3rd grunt beside pillar (right): seizes violently and releases Kael (f52+)
      const g3Pose = simF < 52 ? 'corner_lift_kael' : 'jolted';
      grunts.draw(sctx, {
        x: 865,
        y: 1670,
        scale: 1.92,
        facing: -1,
        view: '3/4',
        state: visorsDead ? 'stunned_dark' : 'patrol',
        pose: g3Pose,
        expression: visorsDead ? 'visored_off' : 'visored_blank',
        t: t2,
        seed: seed + 7,
        light: sceneLight,
      });

      // Kael released cleanly from hoisted height -> drops onto knees/hands in puddle (f60-f119)
      const kaelY = lerp(1395, 1735, kaelDropU);
      const kaelX = lerp(755, 715, kaelDropU);
      const kaelPose = kaelDropU < 0.2 ? 'dangling_lifted' : kaelDropU < 0.72 ? 'carried_limp' : 'slump_pillar';
      kaelChar.draw(sctx, {
        x: kaelX,
        y: kaelY,
        scale: 1.82,
        facing: -1,
        view: '3/4',
        state: 'burning_orange',
        noFrontNeckFx: true, // port is back-of-neck only (AGENTS.md §3)
        pose: kaelPose,
        expression: 'pain_convulse',
        t: t2,
        seed: seed + 8,
        light: sceneLight,
      });

      // 2 Lead grunts convulsing and collapsing backward into puddles (f26-f75)
      const leads = [
        { x: 500, y: 1685, s: 2.12, idx: 0 },
        { x: 300, y: 1735, s: 2.38, idx: 1 },
      ];
      for (const lg of leads) {
        const joltX = simF < 40 ? Math.sin(simF * 2.2 + lg.idx) * 12 : 0;
        const gx = lg.x + joltX + fallU * 26;
        const gy = lg.y + fallU * 62;
        const gOpts = {
          x: gx,
          y: gy,
          scale: lg.s,
          facing: -1,
          view: '3/4',
          state: visorsDead ? 'stunned_dark' : 'patrol',
          pose: fallU > 0.35 ? 'stunned_fall' : 'jolted',
          expression: visorsDead ? 'visored_off' : 'visored_blank',
          t: t2,
          seed: seed + 9 + lg.idx,
          light: sceneLight,
        };
        grunts.draw(sctx, gOpts);
        const ga = grunts.getAnchors(gOpts);

        // Stun batons jarring/shorted in their hands
        stunBaton.draw(sctx, {
          x: ga.rightPalm[0] - 8,
          y: ga.rightPalm[1] - 12,
          scale: 0.68 * lg.s,
          facing: -1,
          view: '3/4',
          state: 'shorted',
          t,
          seed: seed + 12 + lg.idx,
        });

        // Violent cyan electrical arcs erupting from shoulder joints & power packs (f0..f45)
        if (f <= 48) {
          withCleanCtx(sctx, () => {
            sctx.globalCompositeOperation = 'lighter';
            drawGlow(sctx, gx, gy - 260 * lg.s, Math.round(115 * lg.s), PALETTE.ROOT_CYAN, 0.52);
          });
          plasmaSparks.draw(sctx, {
            x: gx,
            y: gy - 260 * lg.s,
            width: Math.round(215 * lg.s),
            height: Math.round(215 * lg.s),
            state: 'baton_arc',
            t,
            seed: seed + 16 + lg.idx,
          });
        }
      }
    });
    sctx.restore();
  });

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(sub, 0, 0);
  ctx.restore();

  // 2-frame B&W/cyan impact frame at f14-f15
  if (isImpact) {
    impactFrame(ctx, env.w, env.h, {
      style: 'ink',
      subject: sub,
      focus: { x: env.w * 0.45, y: env.h * 0.62 },
      frame: f,
      seed,
    });
  }

  withLogical1080(ctx, env, () => {
    impactBurst(ctx, {
      x: 400,
      y: 1120,
      radius: 480,
      color: PALETTE.ROOT_CYAN,
      frame: f,
      at: 14,
      seed: seed + 20,
    });

    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      t,
      seed: seed + 21,
      density: 1.0,
      wind: -0.18,
      opacity: 0.68,
    });
  });
}

export default { meta, draw };
