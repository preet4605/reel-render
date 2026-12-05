/**
 * S30 (f2220..f2255, 36 f / 1.2 s) — CU · Copper Spike (Burst)
 * Val unlatches a scarred lead-lined steel case beneath the bench and pulls out a
 * jury-rigged copper grounding spike wired to a wrist capacitor rig.
 *
 * Contract: TU 35mm handheld + fast push-in / whip towards the spike; burst feel.
 * Choreo:
 * - f0-f5:   Case closed; Val's hand enters from lower-right toward the latch.
 * - f6-f11:  Brass latch snaps open (f6); case opens with spike inside; hand reaches to grip.
 * - f12-f14: Decisive grab + 3-frame hit-stop on the grip moment (case is now open_empty;
 *            only ONE spike exists, held in Val's hand).
 * - f15-f27: Fast lift with slight overshoot (f22-f24) and settle (f25-f27); cyan energy
 *            crackles ignite along the spike shaft and bright tip.
 * - f28-f35: Heroic raised hold filling the frame, cyan crackles arcing along the blade.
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
import * as leadCase from '../../assets/props/lead_case.mjs';
import * as copperSpike from '../../assets/props/copper_spike.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import { drawShopScene, LIGHT_COLD_SHUTTER } from './_shop_common.mjs';

export const meta = {
  id: 'S30',
  frames: 36,
  satsuei: 'root_ignition',
  captions: [],
};

const W = 1080;
const H = 1920;

// In copper_spike.mjs ('3/4' view), spike() draws with rot=0.28, L=266, w=11.5.
// Grip center in unrotated local coords is (0, -77.8).
const SPIKE_BASE_ROT = 0.28;
const GRIP_LOCAL_Y = -77.8;
const POMMEL_LOCAL_Y = -146.8;
const TIP_LOCAL_Y = 133;

function drawCapsuleShape(ctx, x0, y0, x1, y1, r0, r1) {
  const ang = Math.atan2(y1 - y0, x1 - x0);
  ctx.beginPath();
  ctx.moveTo(x0 + Math.cos(ang + Math.PI / 2) * r0, y0 + Math.sin(ang + Math.PI / 2) * r0);
  ctx.arc(x0, y0, r0, ang + Math.PI / 2, ang - Math.PI / 2, false);
  ctx.arc(x1, y1, r1, ang - Math.PI / 2, ang + Math.PI / 2, false);
  ctx.closePath();
}

/**
 * Draw Val's forearm (dark duster sleeve + orange piping + wrist capacitor rig),
 * wrist, palm, and braided wire BEHIND the copper spike.
 */
function drawHandBack(ctx, {
  gripX,
  gripY,
  armAngle,
  handScale,
  pommelWorld,
  whipAmp,
  yankU,
  hasWire,
}) {
  withCleanCtx(ctx, () => {
    ctx.translate(gripX, gripY);
    ctx.rotate(armAngle);
    ctx.scale(handScale, handScale);

    const skin = PALETTE.SKIN_VAL;
    const skinSh = PALETTE.SKIN_VAL_SHADOW;
    const skinHi = mixHex(PALETTE.SKIN_VAL, PALETTE.HEAT_WHITE_HOT, 0.24);
    const sleeve = PALETTE.VAL_DUSTER;
    const sleeveSh = PALETTE.VAL_DUSTER_SHADOW;

    // Forearm + dark duster sleeve extending off bottom-right frame edge
    drawCapsuleShape(ctx, 42, 760, 12, 165, 92, 66);
    ctx.fillStyle = sleeve;
    ctx.fill();
    // Sleeve shadow on lower-right side
    ctx.save();
    ctx.clip();
    drawCapsuleShape(ctx, 68, 760, 38, 165, 86, 60);
    ctx.fillStyle = sleeveSh;
    ctx.fill();
    // Orange piping along sleeve seam & cuff trim (matches Val's duster)
    ctx.strokeStyle = PALETTE.HEAT_ORANGE;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-42, 740);
    ctx.lineTo(-46, 172);
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-54, 174);
    ctx.quadraticCurveTo(10, 186, 76, 168);
    ctx.stroke();
    ctx.restore();

    // Sleeve ink outline
    drawCapsuleShape(ctx, 42, 760, 12, 165, 92, 66);
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 7;
    ctx.stroke();

    // Wrist & forearm skin
    drawCapsuleShape(ctx, 10, 172, 2, 42, 50, 56);
    ctx.fillStyle = skin;
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawCapsuleShape(ctx, 28, 172, 22, 42, 46, 52);
    ctx.fillStyle = skinSh;
    ctx.fill();
    ctx.restore();
    drawCapsuleShape(ctx, 10, 172, 2, 42, 50, 56);
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 6.5;
    ctx.stroke();

    // Palm behind the spike's grip
    ctx.beginPath();
    ctx.moveTo(-58, 36);
    ctx.quadraticCurveTo(-68, -28, -42, -56);
    ctx.quadraticCurveTo(4, -68, 48, -46);
    ctx.quadraticCurveTo(68, -6, 52, 50);
    ctx.quadraticCurveTo(0, 70, -58, 36);
    ctx.closePath();
    ctx.fillStyle = skin;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.arc(28, 12, 54, 0, Math.PI * 2);
    ctx.fillStyle = skinSh;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-26, -18, 22, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(skinHi, 0.35);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 6.5;
    ctx.stroke();

    // Wrist capacitor rig strapped on forearm cuff
    ctx.save();
    ctx.translate(-8, 146);
    ctx.rotate(-0.08);
    ctx.fillStyle = PALETTE.SHOP_STEEL;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.roundRect(-52, -32, 104, 62, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.COPPER_BRIGHT;
    ctx.fillRect(-34, -20, 22, 38);
    ctx.fillRect(10, -20, 22, 38);
    ctx.strokeStyle = PALETTE.HEAT_ORANGE;
    ctx.lineWidth = 3;
    ctx.strokeRect(-34, -20, 22, 38);
    ctx.strokeRect(10, -20, 22, 38);
    ctx.restore();
  });

  // Braided copper wire from wrist capacitor rig to spike pommel ring
  if (hasWire && pommelWorld) {
    const rad = armAngle;
    const rigLocalX = -8 * handScale;
    const rigLocalY = 146 * handScale;
    const wx0 = gripX + rigLocalX * Math.cos(rad) - rigLocalY * Math.sin(rad);
    const wy0 = gripY + rigLocalX * Math.sin(rad) + rigLocalY * Math.cos(rad);
    const wx1 = pommelWorld.x;
    const wy1 = pommelWorld.y;
    const midX = lerp(wx0, wx1, 0.5) - 36 + whipAmp * 32;
    const midY = lerp(wy0, wy1, 0.5) + (1 - yankU) * 75 + whipAmp * 20;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(wx0, wy0);
    ctx.quadraticCurveTo(midX, midY, wx1, wy1);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.COPPER_BRIGHT;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(wx0, wy0);
    ctx.quadraticCurveTo(midX, midY, wx1, wy1);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Draw Val's 4 fingers and thumb wrapping IN FRONT OF the spike's grip.
 */
function drawHandFront(ctx, { gripX, gripY, spikeAngle, handScale, gripClosed }) {
  withCleanCtx(ctx, () => {
    ctx.translate(gripX, gripY);
    // Align fingers perpendicular to the spike shaft so they wrap cleanly across the grip
    ctx.rotate(spikeAngle);
    ctx.scale(handScale, handScale);

    const skin = PALETTE.SKIN_VAL;
    const skinSh = PALETTE.SKIN_VAL_SHADOW;
    const skinHi = mixHex(PALETTE.SKIN_VAL, PALETTE.HEAT_WHITE_HOT, 0.28);

    // 4 fingers: open/reaching when gripClosed < 1, wrapping tightly across grip when gripClosed == 1
    const openSpread = (1 - gripClosed) * 38;
    for (let k = 0; k < 4; k++) {
      const fy = -54 + k * 34;
      const fx0 = 48 + openSpread * 0.45;
      const fx1 = lerp(42, -44 + (k === 0 || k === 3 ? 6 : 0), gripClosed);
      const fy1 = fy + 4 - (1 - gripClosed) * (18 - k * 4);
      const r = k === 3 ? 13.5 : 15.5;

      drawCapsuleShape(ctx, fx0, fy, fx1, fy1, r, r * 0.92);
      ctx.fillStyle = skin;
      ctx.fill();

      ctx.save();
      ctx.clip();
      // Underside shadow
      drawCapsuleShape(ctx, fx0, fy + 8, fx1, fy1 + 8, r * 0.85, r * 0.8);
      ctx.fillStyle = skinSh;
      ctx.fill();
      // Top knuckle highlight
      drawCapsuleShape(ctx, fx0 - 6, fy - 7, fx1 + 10, fy1 - 6, r * 0.35, r * 0.3);
      ctx.fillStyle = hexToRgba(skinHi, 0.45);
      ctx.fill();
      ctx.restore();

      // Finger outline
      drawCapsuleShape(ctx, fx0, fy, fx1, fy1, r, r * 0.92);
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 5.5;
      ctx.stroke();

      // Knuckle crease
      if (gripClosed > 0.5) {
        ctx.strokeStyle = hexToRgba(skinSh, 0.8);
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(6, fy - r * 0.45);
        ctx.lineTo(4, fy + r * 0.45);
        ctx.stroke();
      }
    }

    // Thumb bracing across the top-left of the grip collar
    const tx0 = -48 - openSpread * 0.25;
    const ty0 = 28;
    const tx1 = lerp(-62, 18, gripClosed);
    const ty1 = lerp(-34, -46, gripClosed);
    drawCapsuleShape(ctx, tx0, ty0, tx1, ty1, 18, 14.5);
    ctx.fillStyle = skin;
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawCapsuleShape(ctx, tx0 + 6, ty0 + 8, tx1 + 6, ty1 + 8, 16, 13);
    ctx.fillStyle = skinSh;
    ctx.fill();
    ctx.restore();
    drawCapsuleShape(ctx, tx0, ty0, tx1, ty1, 18, 14.5);
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 5.5;
    ctx.stroke();
  });
}

/**
 * Draw cyan energy crackles along the copper spike shaft and tip during the lift.
 */
function drawCyanCrackles(ctx, { gripX, gripY, spikeAngle, spikeScale, f, seed, intensity }) {
  if (intensity <= 0.01) return;
  const rng = mulberry32(hashSeed(seed, 's30_crackle', Math.floor(f / 2)));

  withCleanCtx(ctx, () => {
    ctx.translate(gripX, gripY);
    ctx.rotate(spikeAngle);

    const tipDist = (TIP_LOCAL_Y - GRIP_LOCAL_Y) * spikeScale;
    const coilDist = (-8.5 - GRIP_LOCAL_Y) * spikeScale;

    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 0, tipDist, 140 * intensity, PALETTE.ROOT_CYAN, 0.65 * intensity);
    drawGlow(ctx, 0, tipDist, 52 * intensity, PALETTE.PURE_WHITE, 0.72 * intensity);
    drawGlow(ctx, 0, coilDist, 130 * intensity, PALETTE.HEAT_ORANGE, 0.52);
    drawGlow(ctx, 0, coilDist, 68 * intensity, PALETTE.ROOT_CYAN, 0.42 * intensity);

    // Jagged cyan arcs crawling along shaft to tip
    const arcCount = Math.round(4 + intensity * 5);
    for (let k = 0; k < arcCount; k++) {
      let y = lerp(20 * spikeScale, tipDist, rng() * 0.85);
      let x = (rng() - 0.5) * 28;
      const pts = [[x, y]];
      const steps = 4 + Math.floor(rng() * 3);
      for (let j = 0; j < steps; j++) {
        x += (rng() - 0.5) * 58;
        y += (24 + rng() * 44) * (rng() < 0.82 ? 1 : -0.4);
        pts.push([x, y]);
      }

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = hexToRgba(PALETTE.ROOT_CYAN, 0.88 * intensity);
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let j = 1; j < pts.length; j++) ctx.lineTo(pts[j][0], pts[j][1]);
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(PALETTE.PURE_WHITE, 0.92 * intensity);
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit } = env;
  const { onTwos } = kit.camera_fx;

  // Timeline:
  // f0-f5:   case closed, hand enters from lower-right
  // f6-f11:  case open_with_spike, hand reaches grip
  // f12-f14: 3-frame hit-stop on grab moment (case open_empty, spike in hand)
  // f15-f27: fast lift + overshoot (f22-f24) + settle (f25-f27)
  // f28-f35: held high, cyan crackles flaring
  const caseOpen = f >= 6;
  const grabbed = f >= 12;

  // Hit-stop freezes hand/spike motion on f12..f14
  const liftF = f < 12 ? f : f <= 14 ? 12 : f - 2;
  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Lift progress u in [0, 1] across f15..f27 (liftF 13..25)
  const rawLiftU = clamp01((liftF - 12) / 12);
  // Slight overshoot around u=0.82 then settle to 1.0
  const liftEase = rawLiftU < 0.78
    ? ease(rawLiftU / 0.78, 'easeOutCubic') * 1.06
    : lerp(1.06, 1.0, ease((rawLiftU - 0.78) / 0.22, 'easeInOutQuad'));
  const yankU = grabbed ? liftEase : 0;

  // Camera: fast push-in + whip pan up toward the lifted spike, burst handheld
  const hh = handheldShake(t, grabbed ? 4.5 : 2.5, 2.4, seed);
  const pushU = f < 12 ? ease(f / 11, 'easeOutCubic') * 0.22 : 0.22 + ease(clamp01((liftF - 12) / 15), 'easeOutCubic') * 0.78;
  const zoom = lerp(1.02, 1.24, pushU);
  const camY = lerp(20, -55, ease(clamp01((liftF - 12) / 14), 'easeOutCubic'));
  const burstShake = f >= 15 && f <= 20
    ? Math.sin((f - 15) * 2.4) * (1 - (f - 15) / 6) * 10
    : 0;
  const cam = { x: hh.x + burstShake, y: camY + hh.y, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  // Resting grip position inside the open case (f12..f14) -> heroic raised pose (f25..f35)
  const caseGripX = 430;
  const caseGripY = 1135;
  const raisedGripX = 460;
  const raisedGripY = 1045;

  // Before grab (f0-f11): hand enters from lower-right (880, 1620) toward caseGrip
  const reachU = ease(clamp01(f / 11), 'easeOutCubic');
  const gripX = grabbed ? lerp(caseGripX, raisedGripX, yankU) : lerp(860, caseGripX + 40, reachU);
  const gripY = grabbed ? lerp(caseGripY, raisedGripY, yankU) : lerp(1580, caseGripY + 45, reachU);

  // Spike rotation: matches horizontal-ish case angle (-1.64) at grab, swings up-right (-2.55)
  const spikeAngle = lerp(-1.64, -2.55, yankU);
  const armAngle = grabbed ? lerp(-0.55, -0.36, yankU) : lerp(-0.22, -0.55, reachU);
  const spikeScale = lerp(2.55, 2.95, clamp01(yankU));
  const handScale = grabbed ? lerp(1.05, 1.26, clamp01(yankU)) : lerp(1.1, 1.05, reachU);
  const gripClosed = grabbed ? 1 : clamp01((f - 9) / 3) * 0.25;
  const whipAmp = f >= 15 && f <= 28 ? Math.sin(((f - 15) / 13) * Math.PI * 2) * (1 - clamp01(yankU) * 0.5) : 0;
  const crackleIntensity = f >= 16 ? ease(clamp01((f - 16) / 12), 'easeOutCubic') : 0;

  // Compute pommel world pos for the braided wire
  const pommelOffsetY = (POMMEL_LOCAL_Y - GRIP_LOCAL_Y) * spikeScale;
  const pommelWorld = {
    x: gripX - pommelOffsetY * Math.sin(spikeAngle),
    y: gripY + pommelOffsetY * Math.cos(spikeAngle),
  };

  // Offset needed so copperSpike.draw's grip center lands at (0, 0) in spikeAngle-rotated space
  const sin0 = Math.sin(SPIKE_BASE_ROT);
  const cos0 = Math.cos(SPIKE_BASE_ROT);
  const spikeDrawX = -(-GRIP_LOCAL_Y * sin0 * spikeScale);
  const spikeDrawY = -(GRIP_LOCAL_Y * cos0 * spikeScale);

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    // 0.4x shop floor beneath bench
    drawShopScene(ctx, { state: 'shutter_slit_cold', cam, t, seed, skipNear: true, skipFg: true });

    // 1.0x Subject: Lead-lined steel case + Val's hand & single copper spike
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      // Case has spike ONLY while open and BEFORE Val grabs it (never a duplicate)
      const caseState = !caseOpen ? 'closed' : !grabbed ? 'open_with_spike' : 'open_empty';
      leadCase.draw(sctx, {
        x: 540,
        y: 1120,
        scale: 3.1,
        view: '3/4',
        state: caseState,
        t: t2,
        seed: seed + 1,
        light: LIGHT_COLD_SHUTTER,
      });

      // Back of hand (forearm, duster sleeve with orange piping, wrist rig, palm, wire)
      drawHandBack(sctx, {
        gripX,
        gripY,
        armAngle,
        handScale,
        pommelWorld,
        whipAmp,
        yankU: clamp01(yankU),
        hasWire: grabbed,
      });

      // Single copper spike (only once grabbed from the case)
      if (grabbed) {
        withCleanCtx(sctx, () => {
          sctx.translate(gripX, gripY);
          sctx.rotate(spikeAngle - SPIKE_BASE_ROT);
          copperSpike.draw(sctx, {
            x: spikeDrawX,
            y: spikeDrawY,
            scale: spikeScale,
            view: '3/4',
            state: f >= 18 ? 'root_cyan_arc' : 'dry_glint',
            t: t2,
            seed: seed + 2,
            light: LIGHT_COLD_SHUTTER,
          });
        });

        drawCyanCrackles(sctx, {
          gripX,
          gripY,
          spikeAngle,
          spikeScale,
          f,
          seed,
          intensity: crackleIntensity,
        });
      }

      // Front of hand (4 wrapped fingers + thumb) drawn IN FRONT OF the spike grip
      drawHandFront(sctx, {
        gripX,
        gripY,
        spikeAngle,
        handScale,
        gripClosed,
      });

      // Latch snap glint at f6-f9
      if (f >= 6 && f <= 9) {
        withCleanCtx(sctx, () => {
          sctx.globalCompositeOperation = 'lighter';
          drawGlow(sctx, 360, 1180, 95, PALETTE.HEAT_WHITE_HOT, 0.72);
        });
      }
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    // 1.3x Case edge framing in foreground bottom
    withCameraTransform(ctx, W, H, { x: cam.x * 1.3, y: cam.y * 1.3, zoom: 1 + (zoom - 1) * 1.3 }, () => {
      withCleanCtx(ctx, () => {
        ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.88);
        ctx.fillRect(-40, 1740, W + 80, 220);
      });
    });
  });
}
