/**
 * S09 (f720..f839, 120 f / 4.0 s) — WS Top-Down · Cyan Puddle-Web
 * 90° top-down bird's-eye WS of Rain Alley: from Val's glowing copper spike on screen-left,
 * a jagged web of blinding cyan electrical arcs races across every black puddle toward the
 * two charging lead grunts and the 3rd grunt holding Kael on screen-right.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hashSeed,
  hexToRgba,
  lerp,
  mulberry32,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as idenChar from '../../assets/characters/iden.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as grunts from '../../assets/characters/grunts.mjs';
import * as floodGrate from '../../assets/props/flood_grate.mjs';
import * as rootVeins from '../../assets/fx/root_veins.mjs';
import * as plasmaSparks from '../../assets/fx/plasma_and_sparks.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S09',
  frames: 120,
  satsuei: 'root_ignition',
  satsueiOverrides: {
    bloom: { threshold: 0.52, radius: 42, intensity: 0.95, tint: PALETTE.ROOT_CYAN },
  },
  captions: [],
};

const W = 1080;
const H = 1920;

function drawTopDownAlleyPuddles(ctx, t, surgeU, seed) {
  // Wet black asphalt base
  ctx.fillStyle = '#070A10';
  ctx.fillRect(0, 0, W, H);

  // Alley curb lines & wet concrete slabs
  ctx.strokeStyle = 'rgba(130, 155, 190, 0.16)';
  ctx.lineWidth = 3;
  ctx.strokeRect(80, 0, W - 160, H);
  for (let y = 160; y < H; y += 260) {
    ctx.beginPath();
    ctx.moveTo(80, y);
    ctx.lineTo(W - 80, y);
    ctx.stroke();
  }

  // Floodwater puddles across the alley floor
  const puddles = [
    { x: 240, y: 980, rx: 190, ry: 250 },
    { x: 520, y: 1050, rx: 240, ry: 310 },
    { x: 780, y: 860, rx: 190, ry: 260 },
    { x: 640, y: 1420, rx: 210, ry: 210 },
    { x: 420, y: 580, rx: 220, ry: 180 },
  ];
  for (const p of puddles) {
    const g = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, Math.max(p.rx, p.ry));
    g.addColorStop(0, `rgba(0, 229, 255, ${0.06 + 0.18 * surgeU})`);
    g.addColorStop(0.65, 'rgba(18, 34, 52, 0.65)');
    g.addColorStop(1, 'rgba(7, 10, 16, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawJaggedArc(ctx, x0, y0, x1, y1, progress, seed, width = 5) {
  if (progress <= 0.01) return;
  const rng = mulberry32(hashSeed(seed, 'arc'));
  const steps = 12;
  const maxStep = Math.floor(steps * clamp01(progress));
  if (maxStep < 1) return;

  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let i = 1; i <= maxStep; i++) {
    const u = i / steps;
    const jit = i === steps ? 0 : (rng() - 0.5) * 68;
    const px = lerp(x0, x1, u) + jit * 0.5;
    const py = lerp(y0, y1, u) + jit;
    ctx.lineTo(px, py);
  }
  ctx.strokeStyle = PALETTE.ROOT_CYAN;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.strokeStyle = PALETTE.PURE_WHITE;
  ctx.lineWidth = Math.max(1.5, width * 0.38);
  ctx.stroke();
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit } = env;
  const { onTwos } = kit.camera_fx;
  const { ripples } = kit.physics;
  const { speedLines } = kit.impact;
  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Camera: WS 90 deg top-down strong crane pull-back 1.32 -> 0.98 + pan from grate
  const pullU = clamp01(f / (meta.frames - 1));
  const cam = {
    x: lerp(-90, 0, ease(pullU, 'easeOutCubic')),
    y: lerp(15, 0, ease(pullU, 'easeOutCubic')),
    zoom: lerp(1.32, 0.98, ease(pullU, 'easeInOutQuad')),
    dutchDeg: 0,
  };

  // Phase 1 (f0-f25): bright core at grate; Phase 2 (f25-f70): race across puddles; Phase 3 (f70-f119): envelop all 3 grunts
  const coreU = ease(clamp01(f / 25), 'easeOutQuad');
  const raceU = ease(clamp01((f - 22) / 48), 'easeOutCubic');
  const surgeU = clamp01(0.18 * coreU + 0.82 * raceU);
  const hitBootsU = clamp01((f - 65) / 35);
  const grateX = 210;
  const grateY = 980;

  const topLight = {
    key: PALETTE.ROOT_CYAN_PALE,
    keyDir: [-0.8, 0.1],
    keyIntensity: 0.85,
    rim: PALETTE.ROOT_CYAN,
    rimSide: 'left',
    rimIntensity: 0.72,
    ambient: 0.22,
  };

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    withCameraTransform(ctx, W, H, cam, () => {
      drawTopDownAlleyPuddles(ctx, t, surgeU, seed);

      // Flood grate on screen-left glowing cyan
      floodGrate.draw(ctx, {
        x: grateX,
        y: grateY,
        scale: 0.9,
        view: 'top',
        state: 'cyan_undervolt',
        t,
        seed: seed + 1,
      });

      // Branching cyan electrical puddle-web racing from grate toward all 3 forward grunts
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, grateX, grateY, lerp(120, 320, coreU), PALETTE.ROOT_CYAN, 0.72);
        drawGlow(ctx, grateX, grateY, lerp(48, 120, coreU), PALETTE.PURE_WHITE, 0.52);

        rootVeins.draw(ctx, {
          x: grateX,
          y: grateY,
          scale: lerp(0.55, 1.75, surgeU),
          state: 'water_surge_rings',
          progress: surgeU,
          t,
          seed: seed + 2,
        });

        const arcTargets = [
          [560, 820],
          [620, 1140],
          [840, 740],
          [850, 1020],
          [680, 1460],
          [490, 560],
        ];
        arcTargets.forEach(([tx, ty], i) => {
          const arcProg = clamp01(0.15 * coreU + raceU * 1.15 - i * 0.05);
          drawJaggedArc(ctx, grateX, grateY, tx, ty, arcProg, seed + 10 + i + Math.floor(f / 2), 9);
        });

        // Enveloping cyan surge rings around all 3 forward grunts (f70-f119)
        if (hitBootsU > 0.05) {
          for (const [gx, gy] of [[560, 820], [620, 1140], [840, 740]]) {
            drawGlow(ctx, gx, gy, 155 * hitBootsU, PALETTE.ROOT_CYAN, 0.58 * hitBootsU);
            ctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.75 * hitBootsU);
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(gx, gy, 72 + 28 * hitBootsU, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      });

      ripples(ctx, [
        { x: grateX, y: grateY, at: (f % 20) / 20, maxR: 220 },
        { x: 580, y: 840, at: ((f + 8) % 20) / 20, maxR: 130 },
        { x: 630, y: 1140, at: ((f + 14) % 20) / 20, maxR: 130 },
      ], t);
    });

    // 1.0x Subject: Top-down characters (Val at grate, 2 lead grunts, 3rd grunt + Kael, Iden in dry circle)
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      // Val crouched at flood grate screen-left
      valChar.draw(sctx, {
        x: 155,
        y: 1030,
        scale: 0.72,
        facing: 1,
        view: 'top',
        state: 'root_active',
        t: t2,
        seed: seed + 20,
        light: topLight,
      });

      // 2 Lead grunts caught in surge
      const leadTargets = [
        { x: 560, y: 820, idx: 0 },
        { x: 620, y: 1140, idx: 1 },
      ];
      for (const lt of leadTargets) {
        grunts.draw(sctx, {
          x: lt.x,
          y: lt.y,
          scale: 0.72,
          facing: -1,
          view: 'top',
          state: hitBootsU > 0.3 ? 'stunned_dark' : 'patrol',
          pose: hitBootsU > 0.3 ? 'jolted' : 'charge_baton',
          t: t2,
          seed: seed + 21 + lt.idx,
          light: topLight,
        });
        if (hitBootsU > 0.1) {
          plasmaSparks.draw(sctx, {
            x: lt.x,
            y: lt.y - 30,
            width: 240,
            height: 240,
            state: 'baton_arc',
            t,
            seed: seed + 25 + lt.idx,
          });
        }
      }

      // 3rd grunt still holding Kael on right-upper, caught in surge
      grunts.draw(sctx, {
        x: 840,
        y: 740,
        scale: 0.7,
        facing: -1,
        view: 'top',
        state: hitBootsU > 0.5 ? 'stunned_dark' : 'patrol',
        pose: 'corner_lift_kael',
        t: t2,
        seed: seed + 28,
        light: topLight,
      });
      kaelChar.draw(sctx, {
        x: 790,
        y: 720,
        scale: 0.58,
        facing: -1,
        view: 'top',
        state: 'burning_orange',
        t: t2,
        seed: seed + 29,
        light: topLight,
      });
      if (hitBootsU > 0.25) {
        plasmaSparks.draw(sctx, {
          x: 840,
          y: 730,
          width: 220,
          height: 220,
          state: 'baton_arc',
          t,
          seed: seed + 30,
        });
      }

      // Iden in her 1 m dry circle (untouched, lower-right)
      idenChar.draw(sctx, {
        x: 790,
        y: 1380,
        scale: 0.74,
        facing: -1,
        view: 'top',
        state: 'armored',
        t: t2,
        seed: seed + 31,
        light: topLight,
      });
    });
    sctx.restore();
  });

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(sub, 0, 0);
  ctx.restore();

  withLogical1080(ctx, env, () => {
    if (f >= 12 && f <= 52) {
      speedLines(ctx, W, H, {
        cx: grateX,
        cy: grateY,
        count: 32,
        color: PALETTE.ROOT_CYAN,
        alpha: 0.36 * (1 - clamp01((f - 12) / 40)),
        seed: seed + 32,
      });
    }

    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      t,
      seed: seed + 33,
      density: 0.9,
      wind: -0.1,
      opacity: 0.5,
    });
  });
}

export default { meta, draw };
