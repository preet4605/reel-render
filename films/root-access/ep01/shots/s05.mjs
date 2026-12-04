/**
 * S05 (11.0–14.0 s) — MCU (OTS) · handheld
 * Over Val's dark trench-coat shoulder (orange lining at collar) onto the back of Ser's head,
 * her round hair bun, and the neck scar beside the port. Val steadies her shoulder and holsters
 * the soldering iron at his hip cleanly.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hashSeed,
  hexToRgba,
  lerp,
  mixHex,
  mulberry32,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as valsShop from '../../assets/envs/vals_shop.mjs';
import * as serChar from '../../assets/characters/ser.mjs';
import * as solderingIron from '../../assets/props/soldering_iron.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S05',
  start: 11.0,
  dur: 3.0,
  desc: "MCU OTS handheld: over Val's trench-coat shoulder onto Ser's bun & neck scar.",
  captions: [
    { t0: 1.40, t1: 2.25, text: 'Hil mat.' },
  ],
  sfx: ['soldering iron settles into hip holster with clink', 'muted rain drumming on iron shutter'],
  vo: ['VAL: Hil mat.'],
};

const W = 1080;
const H = 1920;

function drawDustMotes(ctx, t) {
  const rng = mulberry32(hashSeed(505, 's05_motes'));
  withCleanCtx(ctx, () => {
    for (let i = 0; i < 22; i++) {
      const bx = 260 + rng() * 680;
      const by = 180 + rng() * 1100;
      const dx = Math.sin(t * (0.6 + rng() * 0.5) + i) * 18;
      const dy = -t * (12 + rng() * 14);
      const y = ((by + dy) % 1200) + 120;
      const a = 0.25 + 0.35 * Math.sin(t * 2 + i * 1.7);
      ctx.fillStyle = hexToRgba(PALETTE.HEAT_AMBER, Math.max(0.05, a));
      ctx.beginPath();
      ctx.arc(bx + dx, y, 2 + rng() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function drawValLeftThumbOnShoulder(ctx, x, y) {
  withCleanCtx(ctx, () => {
    ctx.translate(x, y);
    // Fingerless-gloved left hand/thumb steadying Ser's shoulder
    ctx.fillStyle = PALETTE.VAL_HOODIE_SHADOW;
    ctx.beginPath();
    ctx.roundRect(-24, -14, 96, 52, 18);
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.stroke();

    // Exposed thumb tip
    ctx.fillStyle = PALETTE.SKIN_VAL;
    ctx.beginPath();
    ctx.ellipse(-28, 6, 22, 13, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Warm tungsten highlight on knuckles
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.55);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, -10);
    ctx.lineTo(48, -10);
    ctx.stroke();
  });
}

function drawValOtsShoulderFg(ctx, localT) {
  // Out-of-focus foreground trench-coat shoulder filling ~30% screen-right
  const holsterU = ease(clamp01(localT / 1.8), 'easeOutCubic');
  const ironY = lerp(1280, 1520, holsterU);

  withCleanCtx(ctx, () => {
    ctx.filter = 'blur(6px)';

    // Trench-coat shoulder & torso silhouette on right 30%
    const coat = (c) => {
      c.beginPath();
      c.moveTo(1140, 320);
      c.quadraticCurveTo(880, 360, 775, 590);
      c.quadraticCurveTo(680, 860, 695, 1340);
      c.lineTo(720, 1960);
      c.lineTo(1140, 1960);
      c.closePath();
    };
    coat(ctx);
    const cGrad = ctx.createLinearGradient(690, 500, 1100, 1400);
    cGrad.addColorStop(0, PALETTE.VAL_HOODIE_SHADOW);
    cGrad.addColorStop(0.6, PALETTE.VAL_DUSTER);
    cGrad.addColorStop(1, PALETTE.INK_BLACK);
    ctx.fillStyle = cGrad;
    ctx.fill();

    // Orange lining visible at Val's asymmetric trench-coat collar
    ctx.fillStyle = PALETTE.HEAT_ORANGE;
    ctx.beginPath();
    ctx.moveTo(855, 365);
    ctx.quadraticCurveTo(790, 485, 815, 625);
    ctx.lineTo(860, 610);
    ctx.quadraticCurveTo(845, 490, 905, 375);
    ctx.closePath();
    ctx.fill();

    // Warm tungsten rim along outer shoulder edge
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.52);
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(855, 385);
    ctx.quadraticCurveTo(775, 580, 710, 960);
    ctx.stroke();

    ctx.filter = 'none';
  });

  // Right hand holstering soldering iron cleanly at hip
  withCleanCtx(ctx, () => {
    ctx.globalAlpha = 0.88;
    solderingIron.draw(ctx, {
      x: 840,
      y: ironY,
      heightPx: 360,
      view: 'profile',
      state: 'cold_worn',
      facing: -1,
      t: localT,
      seed: 505,
      dof: 0.45,
      light: {
        key: PALETTE.HEAT_AMBER,
        keyDir: [-0.6, -0.7],
        keyIntensity: 0.75,
        rim: PALETTE.HEAT_ORANGE,
        rimSide: 'left',
        rimIntensity: 0.5,
        ambient: 0.2,
      },
    });
  });
}

export function render(ctx, localT, _frameIdx, env) {
  const shake = handheldShake(localT, 2.5, 0.8, 505);

  withLogical1080(ctx, env, () => {
    // Background (0.3x parallax): dark rusted tool wall of Val's shop
    withCleanCtx(ctx, () => {
      valsShop.draw(ctx, {
        x: 0,
        y: 0,
        width: W,
        height: H,
        view: 'interior',
        state: 'tungsten_warm',
        cam: { x: -110 + shake.x * 0.3, y: -120 + shake.y * 0.3, zoom: 1.18 },
        t: localT,
        seed: 505,
        dof: 0.35,
      });
      // Deepen room shadow for moody MCU OTS contrast
      ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.42);
      ctx.fillRect(0, 0, W, H);
    });

    // Midground (1.0x): Ser seated on stool, back/3-4 view showing bun, neck scar & port
    withCameraTransform(ctx, W, H, { x: shake.x, y: shake.y, zoom: 1 }, () => {
      const serOpts = {
        x: 375,
        y: 1920,
        heightPx: 2150,
        view: 'back',
        pose: 'sit_stool',
        state: 'default',
        t: localT,
        seed: 505,
        light: {
          key: PALETTE.HEAT_AMBER,
          keyDir: [0.8, -0.5],
          keyIntensity: 0.95,
          rim: PALETTE.ROOT_CYAN,
          rimSide: 'left',
          rimIntensity: 0.35,
          ambient: 0.22,
        },
      };
      serChar.draw(ctx, serOpts);

      // Highlight the neck scar beside the port on Ser's nape
      const anchors = serChar.getAnchors(serOpts);
      if (anchors.port) {
        const [px, py] = anchors.port;
        withCleanCtx(ctx, () => {
          ctx.lineCap = 'round';
          ctx.strokeStyle = hexToRgba(PALETTE.SCAR_PALE, 0.82);
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(px - 44, py - 24);
          ctx.quadraticCurveTo(px - 26, py - 4, px - 18, py + 18);
          ctx.stroke();
        });
      }

      // Val's fingerless-gloved left thumb steadying Ser's right shoulder
      const shX = anchors.chest ? anchors.chest[0] + 150 : 525;
      const shY = anchors.chest ? anchors.chest[1] - 40 : 880;
      drawValLeftThumbOnShoulder(ctx, shX, shY);

      // Warm tungsten bench lamp cone from right + floating dust motes
      withCleanCtx(ctx, () => {
        ctx.globalCompositeOperation = 'screen';
        const pool = ctx.createRadialGradient(840, 520, 40, 520, 880, 860);
        pool.addColorStop(0, hexToRgba(PALETTE.HEAT_AMBER, 0.28));
        pool.addColorStop(0.55, hexToRgba(PALETTE.HEAT_ORANGE, 0.1));
        pool.addColorStop(1, hexToRgba(PALETTE.INK_BLACK, 0));
        ctx.fillStyle = pool;
        ctx.fillRect(0, 0, W, H);
      });
      drawDustMotes(ctx, localT);
    });

    // Foreground (1.6x parallax): Val's OTS trench-coat shoulder & holstering iron
    withCleanCtx(ctx, () => {
      ctx.translate(shake.x * 1.6, shake.y * 1.6);
      drawValOtsShoulderFg(ctx, localT);
    });
  });
}
