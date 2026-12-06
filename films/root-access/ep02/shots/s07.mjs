/**
 * S07 (f480..f599, 120 f / 4.0 s) — MS · Speed-Ramped Baton Swing & Duck
 * Lead grunt's crackling blue-white baton slashes downward through suspended raindrops
 * in a speed-ramped arc (100% -> 40% at f36-f80 -> snap!). Val ducks razor-low with full
 * body weight shift, black duster flaring, eyes locked on flooded grate, spike gripped in right hand.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  mixHex,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as grunts from '../../assets/characters/grunts.mjs';
import * as copperSpike from '../../assets/props/copper_spike.mjs';
import * as stunBaton from '../../assets/props/stun_baton.mjs';
import * as floodGrate from '../../assets/props/flood_grate.mjs';
import * as plasmaSparks from '../../assets/fx/plasma_and_sparks.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import { ease, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S07',
  frames: 120,
  satsuei: 'alley_rain',
  captions: [],
};

const W = 1080;
const H = 1920;

export function draw(ctx, f, env) {
  const { fps, seed, kit } = env;
  const { speedRamp } = kit.camera_fx;
  const { speedLines, smear } = kit.impact;

  // Speed ramp: 100% -> 40% slow-mo beat (f36-f80) -> snap! (f80-f119)
  const warpedF = speedRamp(f, [
    { until: 36, speed: 1.0 },
    { until: 80, speed: 0.4 },
    { until: 120, speed: 1.35 },
  ]);
  const warpedT = warpedF / fps;

  // Camera: low tracking push-in 1.00 -> 1.18 + 10 deg Dutch tilt settling level as Val ducks
  const camU = clamp01(f / (meta.frames - 1));
  const settleU = ease(clamp01((f - 24) / 68), 'easeOutCubic');
  const cam = {
    x: lerp(-22, 16, camU),
    y: lerp(28, 46, settleU),
    zoom: lerp(1.0, 1.18, ease(camU, 'easeOutQuad')),
    dutchDeg: lerp(10, 0, settleU),
  };

  // Baton swing arc driven by warpedF: sweeps from screen-right -> directly over Val's ducking head
  const swingU = clamp01(warpedF / 78);
  const batonAngle = lerp(-2.35, 1.15, ease(swingU, 'easeInOutCubic'));

  // Val ducks low f24..f78, coat flaring, spike raised in high block
  const duckU = ease(clamp01((warpedF - 18) / 34), 'easeOutCubic');
  const isBlocking = duckU > 0.25;
  const valY = isBlocking ? lerp(2180, 2290, duckU) : lerp(1760, 1840, duckU);
  const valX = isBlocking ? lerp(335, 325, duckU) : lerp(330, 400, duckU);
  const duckTilt = isBlocking ? lerp(0.14, 0.28, ease(clamp01((duckU - 0.25) / 0.55), 'easeOutCubic')) : 0;

  const sceneLight = {
    key: PALETTE.SLIT_WHITE,
    keyDir: [0.25, -0.9],
    keyIntensity: 0.78,
    rim: PALETTE.CYAN_GLOW,
    rimSide: 'right',
    rimIntensity: 0.6,
    ambient: 0.2,
  };

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');
  let smearFrom = { x: 480, y: 490 };
  let smearTo = { x: 310, y: 720 };

  withLogical1080(ctx, env, () => {
    withCameraTransform(ctx, W, H, { ...cam, zoom: lerp(1.18, 1.26, camU) }, () => {
      rainAlley.draw(ctx, {
        width: W,
        height: H,
        state: 'neon_rain',
        t: warpedT,
        seed: seed + 1,
      });

      // Flood grate directly beneath Val's boots
      floodGrate.draw(ctx, {
        x: 490,
        y: 1660,
        scale: 1.75,
        view: '3/4',
        state: 'wet_dark',
        t: warpedT,
        seed: seed + 2,
      });
    });

    // Rain droplets slowed during 40% speed ramp
    rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
      t: warpedT,
      seed: seed + 3,
      density: 0.9,
      wind: -0.16,
      opacity: 0.55,
    });

    // 1.0x Subject: Grunt swinging baton + Val ducking low with copper spike
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      // Lead grunt on right lunging forward (centered MS framing)
      const gOpts = {
        x: lerp(860, 750, swingU),
        y: 1750,
        scale: 2.95,
        facing: -1,
        view: '3/4',
        state: 'patrol',
        pose: 'charge_baton',
        t: warpedT,
        seed: seed + 4,
        light: { ...sceneLight, keyIntensity: 0.62, rimIntensity: 0.48 },
      };
      grunts.draw(sctx, gOpts);
      const ga = grunts.getAnchors(gOpts);

      // Crackling baton arc slashing above Val's head
      const bx = ga.rightPalm[0] - 65;
      const by = ga.rightPalm[1] - 18;
      smearFrom = { x: bx - 40, y: by - 190 };
      smearTo = { x: bx - 210, y: by + 40 };
      sctx.save();
      sctx.translate(bx, by);
      sctx.rotate(batonAngle);
      stunBaton.draw(sctx, {
        x: 0,
        y: -175,
        scale: 2.15,
        facing: -1,
        view: 'profile',
        state: 'arcing',
        t: warpedT,
        seed: seed + 5,
      });
      sctx.restore();

      // Blue-white electric arc trail along the baton's downward slash
      if (f >= 12 && f <= 105) {
        withCleanCtx(sctx, () => {
          sctx.globalCompositeOperation = 'lighter';
          sctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.85);
          sctx.lineWidth = 24;
          sctx.beginPath();
          sctx.arc(bx, by, 410, -2.45, batonAngle - 0.25);
          sctx.stroke();
          drawGlow(sctx, bx - 240, by - 130, 210, PALETTE.CYAN_GLOW, isBlocking ? 0.25 : 0.55);
        });
      }
      if (!isBlocking) {
        plasmaSparks.draw(sctx, {
          x: bx - 210,
          y: by - 150,
          width: 420,
          height: 420,
          state: 'baton_arc',
          t: warpedT,
          seed: seed + 6,
        });
      }

      // Val ducking razor-low underneath the baton arc (head at ~38-44% height, body off bottom)
      // Uses hands_in_pockets when blocking so no second hand appears behind/above his head.
      const valOpts = {
        x: valX,
        y: valY,
        scale: 3.05,
        facing: 1,
        view: '3/4',
        state: 'duster_cold',
        pose: isBlocking ? 'hands_in_pockets' : 'step_rain',
        expression: 'determined',
        t: warpedT,
        seed: seed + 7,
        light: sceneLight,
        physics: {
          t: warpedT,
          vel: { x: 2.2, y: 1.4 },
          wind: { dir: -1, strength: 1.6 },
          seed: seed + 7,
        },
      };
      const pivotY = valY - 600;
      sctx.save();
      if (duckTilt) {
        sctx.translate(valX, pivotY);
        sctx.rotate(duckTilt);
        sctx.translate(-valX, -pivotY);
      }
      valChar.draw(sctx, valOpts);
      sctx.restore();
      const va = valChar.getAnchors(valOpts);

      // Copper spike: at hip in step_rain (f0..f26), raised in a high side-block when ducking
      const valScale = valOpts.scale;
      let handPos = va.handR;
      let spikeAngle = 0.45;
      let spikeOffsetY = 68;
      let spikeView = '3/4';

      if (isBlocking) {
        // Raised right arm: upper arm goes up & out from rotated right shoulder, forearm near vertical
        // so the gloved hand sits ~220 px above the top of Val's hair and right of his head.
        const raiseU = ease(clamp01((duckU - 0.25) / 0.55), 'easeOutCubic');
        const shLocal = [54 * valScale, -362 * valScale];
        const cosT = Math.cos(duckTilt);
        const sinT = Math.sin(duckTilt);
        const relY = shLocal[1] + 600;
        const shW = [
          valX + shLocal[0] * cosT - relY * sinT,
          pivotY + shLocal[0] * sinT + relY * cosT,
        ];
        const elW = [lerp(shW[0] + 75, 760, raiseU), lerp(shW[1] - 90, 1045, raiseU)];
        const haW = [lerp(shW[0] + 65, 725, raiseU), lerp(shW[1] - 320, 690, raiseU)];
        handPos = haW;
        spikeAngle = lerp(1.92, 2.22, raiseU);
        spikeOffsetY = 118;
        spikeView = 'front';

        // Draw raised duster sleeve (upper arm + forearm + cyan rim + orange trim) over body
        drawDusterSleeve(sctx, shW, elW, haW, valScale);

        // Contact spark & glow at spike-baton intersection, away from Val's face
        const contactDist = 305;
        const contactX = haW[0] - Math.sin(spikeAngle) * contactDist;
        const contactY = haW[1] + Math.cos(spikeAngle) * contactDist;
        withCleanCtx(sctx, () => {
          sctx.globalCompositeOperation = 'lighter';
          drawGlow(sctx, contactX, contactY, 190, PALETTE.CYAN_GLOW, 0.65);
        });
        plasmaSparks.draw(sctx, {
          x: contactX - 210,
          y: contactY - 210,
          width: 420,
          height: 420,
          state: 'baton_arc',
          t: warpedT,
          seed: seed + 11,
        });
      }

      sctx.save();
      sctx.translate(handPos[0], handPos[1]);
      sctx.rotate(spikeAngle);
      copperSpike.draw(sctx, {
        x: 0,
        y: spikeOffsetY,
        scale: 1.52,
        facing: 1,
        view: spikeView,
        state: 'root_cyan_arc',
        t: warpedT,
        seed: seed + 8,
      });
      sctx.restore();

      // Gloved hand with fingers wrapped over the spike grip (fingerless glove, skin tips only)
      drawWrappedGlove(sctx, handPos[0], handPos[1], spikeAngle, valScale);
    });
    sctx.restore();
  });

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (f === 84) {
    smear(ctx, sub, {
      from: smearFrom,
      to: smearTo,
      strength: 0.65,
      frame: f,
    });
  } else {
    ctx.drawImage(sub, 0, 0);
  }
  ctx.restore();

  withLogical1080(ctx, env, () => {
    // Speed lines at f12-f35 during initial lunge
    if (f >= 12 && f <= 35) {
      speedLines(ctx, W, H, {
        cx: 520,
        cy: 860,
        count: 34,
        color: PALETTE.CYAN_GLOW,
        alpha: 0.42,
        seed: seed + 9,
      });
    }

    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      t: warpedT,
      seed: seed + 10,
      density: 1.0,
      wind: -0.18,
      opacity: 0.68,
    });
  });
}

function drawTaperedSegment(c, a, b, ra, rb, fill, strokeCol, lw) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  c.beginPath();
  c.moveTo(a[0] + nx * ra, a[1] + ny * ra);
  c.lineTo(b[0] + nx * rb, b[1] + ny * rb);
  c.arc(b[0], b[1], rb, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false);
  c.lineTo(a[0] - nx * ra, a[1] - ny * ra);
  c.arc(a[0], a[1], ra, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = strokeCol;
  c.lineWidth = lw;
  c.stroke();
}

function drawDusterSleeve(c, sh, el, ha, s) {
  const lw = Math.max(2.6, 1.35 * s);
  const dir = [ha[0] - el[0], ha[1] - el[1]];
  const dl = Math.hypot(dir[0], dir[1]) || 1;
  const ux = dir[0] / dl;
  const uy = dir[1] / dl;
  const cuffEnd = [ha[0] - ux * 3 * s, ha[1] - uy * 3 * s];

  const upDir = [el[0] - sh[0], el[1] - sh[1]];
  const ul = Math.hypot(upDir[0], upDir[1]) || 1;
  const uux = upDir[0] / ul;
  const uuy = upDir[1] / ul;

  const sleeveBase = mixHex(PALETTE.VAL_DUSTER, PALETTE.SPIRE_STEEL, 0.22);

  withCleanCtx(c, () => {
    // Soft dark separation shadow behind the sleeve so it pops off the grunt's torso
    c.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.55);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = 30 * s;
    c.beginPath();
    c.moveTo(sh[0], sh[1]);
    c.lineTo(el[0], el[1]);
    c.lineTo(cuffEnd[0], cuffEnd[1]);
    c.stroke();

    // Upper arm (shoulder -> elbow)
    drawTaperedSegment(c, sh, el, 14.0 * s, 10.5 * s, sleeveBase, PALETTE.INK_BLACK, lw);
    // Forearm (elbow -> cuff)
    drawTaperedSegment(c, el, cuffEnd, 11.5 * s, 8.2 * s, sleeveBase, PALETTE.INK_BLACK, lw);

    // Strong cyan rim light on the arm's outer/spark-facing edge (top of upper arm, left of forearm)
    const uNx = uuy;
    const uNy = -uux;
    const fNx = uy;
    const fNy = -ux;
    const rimPts = [
      [sh[0] + uNx * 12.2 * s, sh[1] + uNy * 12.2 * s],
      [el[0] + (uNx + fNx) * 5.2 * s, el[1] + (uNy + fNy) * 5.2 * s],
      [cuffEnd[0] + fNx * 7.6 * s, cuffEnd[1] + fNy * 7.6 * s],
    ];
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN, 0.85);
    c.lineWidth = 2.8 * s;
    c.beginPath();
    c.moveTo(rimPts[0][0], rimPts[0][1]);
    c.lineTo(rimPts[1][0], rimPts[1][1]);
    c.lineTo(rimPts[2][0], rimPts[2][1]);
    c.stroke();

    c.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.92);
    c.lineWidth = 1.15 * s;
    c.beginPath();
    c.moveTo(rimPts[0][0], rimPts[0][1]);
    c.lineTo(rimPts[1][0], rimPts[1][1]);
    c.lineTo(rimPts[2][0], rimPts[2][1]);
    c.stroke();

    // Orange trim stripe running along the outer sleeve seam
    const trimPts = [
      [sh[0] - uNx * 8.5 * s, sh[1] - uNy * 8.5 * s],
      [el[0] - (uNx + fNx) * 4.2 * s, el[1] - (uNy + fNy) * 4.2 * s],
      [cuffEnd[0] - fNx * 5.8 * s, cuffEnd[1] - fNy * 5.8 * s],
    ];
    c.strokeStyle = PALETTE.HEAT_ORANGE;
    c.lineWidth = 2.0 * s;
    c.beginPath();
    c.moveTo(trimPts[0][0], trimPts[0][1]);
    c.lineTo(trimPts[1][0], trimPts[1][1]);
    c.lineTo(trimPts[2][0], trimPts[2][1]);
    c.stroke();

    // Orange duster cuff band near wrist
    const cx = cuffEnd[0] - ux * 5.5 * s;
    const cy = cuffEnd[1] - uy * 5.5 * s;
    c.strokeStyle = PALETTE.HEAT_ORANGE;
    c.lineWidth = 2.4 * s;
    c.beginPath();
    c.moveTo(cx - uy * 8.2 * s, cy + ux * 8.2 * s);
    c.lineTo(cx + uy * 8.2 * s, cy - ux * 8.2 * s);
    c.stroke();
  });
}

function drawWrappedGlove(c, x, y, spikeAngle, s) {
  const gloveCol = mixHex(PALETTE.INK_BLACK, PALETTE.SHOP_STEEL, 0.45);
  const lw = Math.max(1.8, 0.7 * s);
  withCleanCtx(c, () => {
    c.translate(x, y);
    c.rotate(spikeAngle);
    c.scale(s * 0.95, s * 0.95);

    // Fingerless glove back/palm on the grip
    c.beginPath();
    c.roundRect(-10, -11, 20, 22, 5);
    c.fillStyle = gloveCol;
    c.fill();
    c.strokeStyle = PALETTE.INK_BLACK;
    c.lineWidth = lw / (s * 0.95);
    c.stroke();

    // Orange glove strap accent
    c.strokeStyle = PALETTE.HEAT_ORANGE;
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(-7, 6);
    c.lineTo(7, 6);
    c.stroke();

    // Four wrapped fingers: black glove over knuckles/proximal segments, skin only on fingertips
    const fingerYs = [-8.5, -3.2, 2.1, 7.2];
    for (const fy of fingerYs) {
      // Gloved proximal/middle segment wrapping the handle
      c.beginPath();
      c.roundRect(-5.5, fy - 2.2, 10.5, 4.4, 2.0);
      c.fillStyle = gloveCol;
      c.fill();
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 1.4;
      c.stroke();

      // Exposed skin fingertip at the end of the wrap
      c.beginPath();
      c.roundRect(-11.5, fy - 2.1, 6.8, 4.2, 2.1);
      c.fillStyle = PALETTE.SKIN_VAL;
      c.fill();
      c.strokeStyle = PALETTE.INK_BLACK;
      c.lineWidth = 1.4;
      c.stroke();
    }

    // Opposing thumb locking the grip: gloved base + exposed skin tip
    c.beginPath();
    c.roundRect(3.5, -6.5, 6.5, 7.5, 2.5);
    c.fillStyle = gloveCol;
    c.fill();
    c.strokeStyle = PALETTE.INK_BLACK;
    c.lineWidth = 1.4;
    c.stroke();

    c.beginPath();
    c.roundRect(3.5, -12, 6.5, 6.2, 3.0);
    c.fillStyle = PALETTE.SKIN_VAL;
    c.fill();
    c.strokeStyle = PALETTE.INK_BLACK;
    c.lineWidth = 1.4;
    c.stroke();
  });
}

export default { meta, draw };
