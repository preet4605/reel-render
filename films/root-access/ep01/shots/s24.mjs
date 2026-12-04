/**
 * S24 (75.0–79.0 s) — ECU · locked static (TRAILER SHOT)
 * Val's right eye framed behind the razor-thin gap of the iron shutter.
 * His orange ring burns steady on the dark iris as a blinding white floodlight sweeps
 * left-to-right across the shutter—and STOPS dead on the slit, holding full glare for 0.5 s
 * (78.5–79.0 s), where Val's orange ring flares white-hot for 2 frames before slamming hard to black.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import { ease, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S24',
  start: 75.0,
  dur: 4.0,
  desc: 'ECU locked static: floodlight sweeps and stops dead on Val eye for 0.5s, white-hot ring flare 2 frames, cut to black.',
  captions: [],
  sfx: [
    'high rising electronic sweep',
    '0.2s total silence on 0.5s beam stop',
    'piercing sharp chime',
    'EP02 cold-open boy scream J-cut over black',
  ],
  vo: [],
};

const W = 1080;
const H = 1920;

function drawShutterSlitBevel(ctx, eyeY, beamCenterX, beamActive) {
  const gapHalf = 172;
  const topY = eyeY - gapHalf;
  const botY = eyeY + gapHalf;

  withCleanCtx(ctx, () => {
    // Corrugated iron shutter plates above and below the razor-thin slit
    ctx.fillStyle = PALETTE.ECLIPSE_BLACK;
    ctx.fillRect(0, 0, W, topY);
    ctx.fillRect(0, botY, W, H - botY);

    // Subtle steel bevel gradients right at the slit lips
    const topBevel = ctx.createLinearGradient(0, topY - 90, 0, topY);
    topBevel.addColorStop(0, PALETTE.ECLIPSE_BLACK);
    topBevel.addColorStop(1, PALETTE.SHOP_STEEL);
    ctx.fillStyle = topBevel;
    ctx.fillRect(0, topY - 90, W, 90);

    const botBevel = ctx.createLinearGradient(0, botY, 0, botY + 90);
    botBevel.addColorStop(0, PALETTE.SHOP_STEEL);
    botBevel.addColorStop(1, PALETTE.ECLIPSE_BLACK);
    ctx.fillStyle = botBevel;
    ctx.fillRect(0, botY, W, 90);

    // Cold-white specular catch on the bevels where the floodlight passes
    const lipGradTop = ctx.createLinearGradient(beamCenterX - 240, 0, beamCenterX + 240, 0);
    lipGradTop.addColorStop(0, hexToRgba(PALETTE.SLIT_WHITE, 0.15));
    lipGradTop.addColorStop(0.5, hexToRgba(PALETTE.PURE_WHITE, beamActive ? 0.98 : 0.72));
    lipGradTop.addColorStop(1, hexToRgba(PALETTE.SLIT_WHITE, 0.15));

    ctx.strokeStyle = lipGradTop;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, topY);
    ctx.lineTo(W, topY);
    ctx.moveTo(0, botY);
    ctx.lineTo(W, botY);
    ctx.stroke();
  });
}

function drawFloodlightGlare(ctx, eyeX, eyeY, beamX, locked, whiteHotFlare) {
  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';

    // Sweeping vertical floodlight column across the eye
    const halfW = locked ? 250 : 185;
    const peakA = locked ? 0.62 : 0.44;
    const beam = ctx.createLinearGradient(beamX - halfW, 0, beamX + halfW, 0);
    beam.addColorStop(0, hexToRgba(PALETTE.PURE_WHITE, 0));
    beam.addColorStop(0.5, hexToRgba(PALETTE.PURE_WHITE, peakA));
    beam.addColorStop(1, hexToRgba(PALETTE.PURE_WHITE, 0));
    ctx.fillStyle = beam;
    ctx.fillRect(beamX - halfW, eyeY - 165, halfW * 2, 330);

    // Corneal glare + Warden red visor glint when locked on Val's eye
    if (locked) {
      drawGlow(ctx, eyeX + 22, eyeY - 8, 95, PALETTE.PURE_WHITE, 0.55);
      // Tiny Warden red visor reflection across cornea
      ctx.strokeStyle = hexToRgba(PALETTE.WARDEN_RED, 0.85);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(eyeX + 18, eyeY - 4, 34, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    // 2-frame white-hot ring flare right before black cut
    if (whiteHotFlare) {
      drawGlow(ctx, eyeX + 12, eyeY - 6, 175, PALETTE.HEAT_WHITE_HOT, 0.92);
      ctx.strokeStyle = hexToRgba(PALETTE.PURE_WHITE, 0.98);
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(eyeX + 14, eyeY - 6, 56, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.85);
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(eyeX + 14, eyeY - 6, 56, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
}

export function render(ctx, localT, _frameIdx, env) {
  const fps = env?.fps ?? 30;
  const localFrame = Math.round(localT * fps);

  // Hard cut to pure black on the final 2 frames (localFrame >= 118 -> ~3.93-4.00 s)
  if (localFrame >= 118) {
    withLogical1080(ctx, env, () => {
      ctx.fillStyle = PALETTE.ECLIPSE_BLACK;
      ctx.fillRect(0, 0, W, H);
    });
    return;
  }

  // Sweep left-to-right from t=0..3.45s, then STOP dead on Val's eye (x=540) for ~0.48s (t=3.45..3.93s)
  const sweepEndT = 3.45;
  const sweepU = ease(clamp01(localT / sweepEndT), 'easeInOutCubic');
  const eyeCenterX = 540;
  const eyeCenterY = 635; // Upper third (y ≈ 33%)
  const beamX = localT < sweepEndT ? lerp(-160, eyeCenterX, sweepU) : eyeCenterX;
  const locked = localT >= sweepEndT;

  // 2-frame white-hot ring flare right before the black cut (frames 116-117)
  const whiteHotFlare = localFrame === 116 || localFrame === 117;

  withLogical1080(ctx, env, () => {
    ctx.fillStyle = PALETTE.ECLIPSE_BLACK;
    ctx.fillRect(0, 0, W, H);

    // Match S02 ECU eye scale & upper-third placement (val.mjs uses `scale`, not `heightPx`)
    const eyeHeightPx = 1120;
    const eyeScale = eyeHeightPx / 455;
    const valY = eyeCenterY + 238 * eyeScale;

    valChar.draw(ctx, {
      x: 520,
      y: valY,
      scale: eyeScale,
      view: 'macro_eye',
      expression: 'determined',
      t: localT,
      seed: 2401,
      data: {
        eye: locked ? 'visor_reflect' : 'orange',
        ring: 'orange',
      },
      light: {
        key: PALETTE.SLIT_WHITE,
        keyDir: [(beamX - eyeCenterX) / 540, -0.15],
        keyIntensity: locked ? 1.0 : 0.68,
        rim: PALETTE.PURE_WHITE,
        rimSide: beamX < eyeCenterX ? 'left' : 'right',
        rimIntensity: locked ? 0.85 : 0.5,
        ambient: 0.14,
      },
    });

    drawFloodlightGlare(ctx, eyeCenterX, eyeCenterY, beamX, locked, whiteHotFlare);

    // Softly fade left & right edges of the face box into pitch-black interior shadow
    const sideMaskL = ctx.createLinearGradient(160, 0, 340, 0);
    sideMaskL.addColorStop(0, PALETTE.ECLIPSE_BLACK);
    sideMaskL.addColorStop(1, hexToRgba(PALETTE.ECLIPSE_BLACK, 0));
    ctx.fillStyle = sideMaskL;
    ctx.fillRect(0, eyeCenterY - 220, 340, 440);

    const sideMaskR = ctx.createLinearGradient(740, 0, 920, 0);
    sideMaskR.addColorStop(0, hexToRgba(PALETTE.ECLIPSE_BLACK, 0));
    sideMaskR.addColorStop(1, PALETTE.ECLIPSE_BLACK);
    ctx.fillStyle = sideMaskR;
    ctx.fillRect(740, eyeCenterY - 220, 340, 440);

    drawShutterSlitBevel(ctx, eyeCenterY, beamX, locked);
  });
}
