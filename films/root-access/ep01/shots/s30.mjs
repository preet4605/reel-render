/**
 * S30 (f2220..f2255, 36 f / 1.2 s) — CU · Copper Spike (Burst)
 * Val unlatches a scarred lead-lined steel case beneath the bench and pulls out a
 * jury-rigged copper grounding spike wired to a wrist capacitor rig.
 *
 * Contract: TU 35mm handheld 2 px + push 1.00 -> 1.05; cadence 2s (hand/spike).
 * Choreo: f0-f10 thumb snaps brass latch open (f6); f11-f28 calloused hand wraps around
 * copper grip and yanks spike clear of foam (f14-f26), braided wire whips taut (2s);
 * f29-f35 spike clears frame edge.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  shadeHex,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as leadCase from '../../assets/props/lead_case.mjs';
import * as copperSpike from '../../assets/props/copper_spike.mjs';
import { ease, handheldShake, pushIn, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import { drawShopScene, LIGHT_COLD_SHUTTER } from './_shop_common.mjs';

export const meta = {
  id: 'S30',
  frames: 36,
  satsuei: 'root_ignition',
  captions: [],
};

const W = 1080;
const H = 1920;

function drawHandAndWire(ctx, spikeX, spikeY, whipAmp, yankU) {
  withCleanCtx(ctx, () => {
    // Braided copper wire whipping taut from wrist capacitor rig (bottom-left) to spike pommel ring
    const wx0 = 150;
    const wy0 = 1670;
    const wx1 = spikeX + 96;
    const wy1 = spikeY - 350;
    const midX = lerp(wx0, wx1, 0.5) + whipAmp * 45;
    const midY = lerp(wy0, wy1, 0.5) + (1 - yankU) * 110 + whipAmp * 28;

    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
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

    // Wrist capacitor rig hint at bottom-left
    ctx.fillStyle = PALETTE.SHOP_STEEL;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(70, 1610, 140, 88, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.COPPER_BRIGHT;
    ctx.fillRect(102, 1626, 28, 56);
    ctx.fillRect(148, 1626, 28, 56);

    // Val's calloused fingers wrapping directly around the wrapped grip of the tilted spike
    ctx.save();
    ctx.translate(spikeX + 62, spikeY - 210);
    ctx.scale(1.38, 1.38);
    ctx.rotate(0.28);
    ctx.fillStyle = PALETTE.SKIN_VAL;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 5.5;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.roundRect(-34, -36 + k * 21, 68, 19, 8);
      ctx.fill();
      ctx.stroke();
    }
    // Thumb bracing collar
    ctx.fillStyle = shadeHex(PALETTE.SKIN_VAL, 0.88);
    ctx.beginPath();
    ctx.roundRect(-22, -48, 52, 20, 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit } = env;
  const { onTwos } = kit.camera_fx;

  // Contract: TU 35mm handheld 4.0 px + pushed-in framing so spike fills ~50%+ of frame height
  const t01 = f / Math.max(1, meta.frames - 1);
  const hh = handheldShake(t, 4.0, 2.2, seed);
  const zoom = lerp(1.12, 1.28, ease(t01, 'easeOutCubic'));
  const cam = { x: hh.x, y: hh.y - 30, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // f0-f10: latch snaps at f6; f11-f28: spike yanked clear f14-f26; f29-f35: clears frame edge
  const caseOpen = f >= 6;
  const yankU = f2 >= 14 ? ease(clamp01((f2 - 14) / 12), 'easeOutCubic') : 0;
  const clearU = f2 >= 28 ? ease(clamp01((f2 - 28) / 7), 'easeInCubic') : 0;

  const spikeX = lerp(520, 590, yankU) + clearU * 440;
  const spikeY = lerp(1060, 770, yankU) - clearU * 390;
  const whipAmp = f2 >= 14 && f2 <= 28 ? Math.sin(((f2 - 14) / 14) * Math.PI * 2) * (1 - yankU * 0.5) : 0;

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    // 0.4x shop floor beneath bench
    drawShopScene(ctx, { state: 'shutter_slit_cold', cam, t, seed, skipNear: true, skipFg: true });

    // 1.0x Subject: Lead-lined steel case + copper spike + Val's hand & capacitor wire
    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      leadCase.draw(sctx, {
        x: 540,
        y: 1120,
        scale: 3.1,
        view: '3/4',
        state: !caseOpen ? 'closed' : f2 < 14 ? 'open_with_spike' : 'open_empty',
        t: t2,
        seed: seed + 1,
        light: LIGHT_COLD_SHUTTER,
      });

      if (f2 >= 11) {
        copperSpike.draw(sctx, {
          x: spikeX,
          y: spikeY,
          scale: 3.35,
          view: '3/4',
          state: 'dry_glint',
          t: t2,
          seed: seed + 2,
          light: LIGHT_COLD_SHUTTER,
        });
        // Glowing induction coil near lower shaft so coil reads clearly on phone
        withCleanCtx(sctx, () => {
          sctx.globalCompositeOperation = 'lighter';
          const coilX = spikeX - 24;
          const coilY = spikeY + 95;
          drawGlow(sctx, coilX, coilY, 150, PALETTE.HEAT_ORANGE, 0.72);
          drawGlow(sctx, coilX, coilY, 64, PALETTE.HEAT_WHITE_HOT, 0.65);
        });
        drawHandAndWire(sctx, spikeX, spikeY, whipAmp, yankU);
      }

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
