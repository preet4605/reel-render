/**
 * S18 (0:54.2–0:56.1, 57 f) — ECU · Wide-Eyed Panic -> Back-of-Neck Port Glow
 * f0-f27: Kael's face front-on: wide dilated pupils (+30% f0-f12), catchlights flicker off at f6,
 *   short breath, tremble, hard flinch at f14 as heat spikes behind his eyes.
 * f28-f56: Camera drifts around to show the BACK of Kael's neck where his port glows orange-red,
 *   with a small S07-style HUD tag "CLOCK 188% · ILLEGAL" next to it.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawSafeText,
  easeInOutQuad,
  ensureFontsLoaded,
  hexToRgba,
  lerp,
  withCleanCtx,
  withDofBlur,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as kaelChar from '../../assets/characters/kael.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import {
  handheldShake,
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';
import { drawSceneCharacterLight, organicBreath } from './_shop_common.mjs';

const W = 1080;
const H = 1920;

export const meta = {
  id: 'S18',
  frames: 57,
  satsuei: 'alley_rain',
  captions: [],
};

const ALLEY_LIGHT = Object.freeze({
  key: PALETTE.SLIT_WHITE,
  keyDir: [0.15, -0.92],
  keyIntensity: 0.8,
  rim: PALETTE.HEAT_ORANGE,
  rimSide: 'right',
  rimIntensity: 0.45,
  ambient: 0.18,
});

function drawClockIllegalHudTag(ctx, portX, portY, f, t) {
  if (f < 30) return;
  const alpha = clamp01((f - 30) / 6);
  if (alpha <= 0.01) return;
  ensureFontsLoaded();

  const boxW = 390;
  const boxH = 64;
  const tagX = clamp01((portX + 80) / W) > 0.58 ? portX - boxW - 54 : portX + 74;
  const tagY = portY - 96;
  const pulse = 0.72 + 0.28 * Math.sin(t * 10);

  withCleanCtx(ctx, () => {
    ctx.globalAlpha = alpha;

    // Leader line from neck port to HUD tag
    ctx.strokeStyle = hexToRgba(PALETTE.HEAT_ORANGE, 0.9);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(portX, portY);
    ctx.lineTo(tagX < portX ? tagX + boxW : tagX, tagY + boxH * 0.5);
    ctx.stroke();

    // S07-style dark steel/ink HUD plate with left accent bar
    ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.88);
    ctx.strokeStyle = hexToRgba(PALETTE.ALERT_RED, 0.82 * pulse);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(tagX, tagY, boxW, boxH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.ALERT_RED;
    ctx.fillRect(tagX, tagY, 7, boxH);

    drawSafeText(ctx, 'CLOCK 188% · ILLEGAL', tagX + 22, tagY + boxH * 0.5 + 1, {
      s: 1,
      size: 26,
      bold: true,
      color: PALETTE.HEAT_AMBER,
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: 3.5,
      align: 'left',
      baseline: 'middle',
    });
  });
}

/**
 * Draw the back of Kael's head in the same spiky ash-white/silver cel-shaded style
 * as his front view (jagged spiky silhouette, cel shadow, cyan streak, wet rain
 * highlights, ears, and nape clumps ending cleanly above the glowing neck port).
 */
function drawKaelBackHead(ctx, hx, hy, napeCutoffY, t) {
  const rx = 285;
  const ry = 280;
  const sway = (idx, amp = 3.5) => Math.sin(t * 3.1 + idx * 1.15) * amp;
  const lockBottom = Math.min(hy + 198, napeCutoffY - 22);

  withCleanCtx(ctx, () => {
    // Clean bare nape skin column behind the hair & port
    ctx.fillStyle = PALETTE.SKIN_KAEL;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.roundRect(hx - 78, hy + 110, 156, Math.max(90, napeCutoffY - hy - 65), 14);
    ctx.fill();
    ctx.stroke();

    // Ears peeking out on left and right
    for (const side of [-1, 1]) {
      ctx.fillStyle = PALETTE.SKIN_KAEL;
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(hx + side * (rx - 6), hy + 44, 34, 58, side * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = PALETTE.SKIN_KAEL_SHADOW;
      ctx.beginPath();
      ctx.ellipse(hx + side * (rx - 2), hy + 50, 16, 32, side * 0.08, 0, Math.PI * 2);
      ctx.fill();
    }

    // Back/under-layer darker hair spikes peeking out for anime depth (tucked behind ears)
    const underSpikes = (c) => {
      c.moveTo(hx - 255, hy - 40);
      c.quadraticCurveTo(hx - 270, hy + 55, hx - 292, hy + 136 + sway(1, 3.0));
      c.quadraticCurveTo(hx - 258, hy + 110, hx - 242, hy + 88);
      c.quadraticCurveTo(hx - 238, hy + 158, hx - 202, hy + 196 + sway(2, 3.0));
      c.quadraticCurveTo(hx - 168, hy + 146, hx - 150, hy + 124);
      c.quadraticCurveTo(hx - 124, hy + 178, hx - 98, lockBottom + 8 + sway(3, 2.4));
      c.quadraticCurveTo(hx - 54, hy + 138, hx, hy + 130);
      c.quadraticCurveTo(hx + 62, hy + 142, hx + 106, lockBottom + 6 + sway(4, 2.4));
      c.quadraticCurveTo(hx + 140, hy + 144, hx + 162, hy + 122);
      c.quadraticCurveTo(hx + 188, hy + 174, hx + 210, hy + 194 + sway(5, 3.0));
      c.quadraticCurveTo(hx + 240, hy + 140, hx + 248, hy + 86);
      c.quadraticCurveTo(hx + 272, hy + 122, hx + 294, hy + 134 + sway(6, 3.0));
      c.quadraticCurveTo(hx + 272, hy + 48, hx + 255, hy - 42);
      c.closePath();
    };

    ctx.fillStyle = PALETTE.HAIR_KAEL_SHADOW;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 7.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    underSpikes(ctx);
    ctx.fill();
    ctx.stroke();

    // Main jagged spiky hair silhouette (8 clumps pointing down/out + tousled crown tufts)
    // Drawn narrower at ear height (hy + 10..70) so both ears remain clearly visible
    const hairPath = (c) => {
      // Left side up to crown with spiky tufts
      c.moveTo(hx - 254, hy + 16);
      c.quadraticCurveTo(hx - 282, hy - 42, hx - 308, hy - 104 + sway(0, 2.0));
      c.quadraticCurveTo(hx - 274, hy - 118, hx - 258, hy - 136);
      c.quadraticCurveTo(hx - 228, hy - 234, hx - 144, hy - 272);
      // Crown cowlick tuft
      c.quadraticCurveTo(hx - 96, hy - 320, hx - 46, hy - 330 + sway(7, 2.2));
      c.quadraticCurveTo(hx - 40, hy - 300, hx - 12, hy - 292);
      c.quadraticCurveTo(hx + 72, hy - 310, hx + 144, hy - 268);
      // Upper-right spiky tuft
      c.quadraticCurveTo(hx + 206, hy - 284, hx + 238, hy - 252 + sway(8, 2.0));
      c.quadraticCurveTo(hx + 230, hy - 218, hx + 252, hy - 192);
      c.quadraticCurveTo(hx + 286, hy - 128, hx + 254, hy + 16);

      // 7 organic spiky clumps fanning down & out (longer at sides/nape-sides, parting above port)
      // 1. Right side-temple spike (below ear)
      c.quadraticCurveTo(hx + 266, hy + 78, hx + 276, hy + 148 + sway(1, 3.2));
      c.quadraticCurveTo(hx + 242, hy + 122, hx + 224, hy + 96);
      // 2. Right lower-side spike
      c.quadraticCurveTo(hx + 236, hy + 150, hx + 216, hy + 196 + sway(2, 3.4));
      c.quadraticCurveTo(hx + 184, hy + 152, hx + 168, hy + 118);
      // 3. Right nape spike
      c.quadraticCurveTo(hx + 158, hy + 168, hx + 122, lockBottom + 10 + sway(3, 3.0));
      c.quadraticCurveTo(hx + 90, hy + 146, hx + 68, hy + 114);
      // 4. Center nape spike (short & parted cleanly above the bare nape port)
      c.quadraticCurveTo(hx + 46, hy + 156, hx + 16, lockBottom - 16 + sway(4, 2.5));
      c.quadraticCurveTo(hx - 14, hy + 144, hx - 34, hy + 110);
      // 5. Left-center nape spike
      c.quadraticCurveTo(hx - 62, hy + 162, hx - 94, lockBottom - 4 + sway(5, 2.8));
      c.quadraticCurveTo(hx - 122, hy + 142, hx - 134, hy + 110);
      // 6. Left nape/lower-side spike
      c.quadraticCurveTo(hx - 168, hy + 168, hx - 196, hy + 194 + sway(6, 3.4));
      c.quadraticCurveTo(hx - 214, hy + 142, hx - 216, hy + 98);
      // 7. Left side-temple spike (below ear)
      c.quadraticCurveTo(hx - 246, hy + 132, hx - 278, hy + 152 + sway(7, 3.2));
      c.quadraticCurveTo(hx - 266, hy + 82, hx - 254, hy + 16);
      c.closePath();
    };

    ctx.fillStyle = PALETTE.HAIR_KAEL;
    ctx.beginPath();
    hairPath(ctx);
    ctx.fill();

    // Cel shading, cyan streak, inner clump shadows & wet rain highlights clipped to hair
    ctx.save();
    ctx.beginPath();
    hairPath(ctx);
    ctx.clip();

    // Darker grey cel shadow along the right side & lower nape
    ctx.fillStyle = PALETTE.HAIR_KAEL_SHADOW;
    ctx.beginPath();
    ctx.moveTo(hx + 45, hy - 335);
    ctx.quadraticCurveTo(hx + 160, hy - 220, hx + 110, hy - 40);
    ctx.quadraticCurveTo(hx + 50, hy + 75, hx - 140, hy + 150);
    ctx.lineTo(hx - 350, hy + 240);
    ctx.lineTo(hx + 360, hy + 240);
    ctx.lineTo(hx + 360, hy - 340);
    ctx.closePath();
    ctx.fill();

    // Shadow wedges tucked under individual clumps for layered volume
    ctx.fillStyle = PALETTE.HAIR_KAEL_SHADOW;
    ctx.globalAlpha = 0.72;
    for (const [x0, y0, x1, y1, x2, y2] of [
      [hx - 266, hy + 70, hx - 208, hy + 125, hx - 245, hy + 190],
      [hx - 190, hy + 95, hx - 115, hy + 125, hx - 158, hy + 205],
      [hx - 95, hy + 100, hx - 20, hy + 120, hx - 58, hy + 190],
      [hx + 22, hy - 80, hx + 120, hy + 25, hx + 85, hy + 145],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x1, y1, x2, y2);
      ctx.lineTo(x0 - 18, y2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Signature cyan streak on the left side (matching front view)
    ctx.fillStyle = PALETTE.ROOT_CYAN_PALE;
    ctx.beginPath();
    ctx.moveTo(hx - 152, hy - 148);
    ctx.quadraticCurveTo(hx - 206, hy - 46, hx - 224, hy + 74);
    ctx.quadraticCurveTo(hx - 196, hy + 18, hx - 174, hy - 44);
    ctx.quadraticCurveTo(hx - 154, hy - 98, hx - 134, hy - 138);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = PALETTE.ROOT_CYAN;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx - 152, hy - 142);
    ctx.quadraticCurveTo(hx - 198, hy - 44, hx - 220, hy + 68);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Wet rain-slicked highlights (thin crisp white/slit-white ribbons along crown & strands)
    ctx.lineCap = 'round';
    ctx.strokeStyle = PALETTE.PURE_WHITE;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(hx - 165, hy - 210);
    ctx.quadraticCurveTo(hx - 75, hy - 252, hx + 28, hy - 238);
    ctx.stroke();

    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(hx - 238, hy - 92);
    ctx.quadraticCurveTo(hx - 272, hy - 8, hx - 285, hy + 72);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(hx - 102, hy - 122);
    ctx.quadraticCurveTo(hx - 136, hy - 18, hx - 152, hy + 115);
    ctx.stroke();

    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(hx + 76, hy - 195);
    ctx.quadraticCurveTo(hx + 165, hy - 135, hx + 220, hy - 32);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.restore();

    // Natural broken anime hair-clump lines (crown cowlick + clump partings near tips)
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineCap = 'round';
    ctx.lineWidth = 5.5;
    for (const [x0, y0, cx1, cy1, x1, y1] of [
      [hx - 36, hy - 285, hx - 58, hy - 210, hx - 28, hy - 148],
      [hx - 18, hy - 132, hx - 118, hy - 55, hx - 208, hy + 58],
      [hx - 146, hy + 42, hx - 166, hy + 88, hx - 196, hy + 132],
      [hx - 96, hy + 28, hx - 114, hy + 72, hx - 134, hy + 110],
      [hx + 22, hy - 95, hx + 96, hy + 5, hx + 158, hy + 108],
      [hx + 162, hy - 25, hx + 206, hy + 42, hx + 224, hy + 96],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx1, cy1, x1, y1);
      ctx.stroke();
    }

    // Crisp dark ink outline matching the show's line weight
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 8.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    hairPath(ctx);
    ctx.stroke();
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;
  const { impactShake } = kit.impact;

  const isBackView = f >= 28;
  const frontT01 = clamp01(f / 27);
  const backT01 = clamp01((f - 28) / 28);

  // Camera: front push-in 1.00->1.15 (f0-f27) + micro-shake + f14 flinch;
  // then drifts across & pushes in 1.04->1.18 on back-of-neck (f28-f56)
  const hh = handheldShake(t, isBackView ? 3.2 : 4.5, 12, seed);
  const flinch = impactShake(f, { at: 14, ampPx: 12, decayFrames: 8, freqHz: 18, seed });
  const driftPanX = isBackView
    ? lerp(-38, 18, easeInOutQuad(backT01))
    : lerp(0, 36, easeInOutQuad(clamp01((f - 20) / 8)));
  const driftPanY = isBackView ? lerp(12, -16, easeInOutQuad(backT01)) : 0;
  const pushZoom = isBackView
    ? lerp(1.04, 1.18, motion.easeInOut(backT01))
    : lerp(1.0, 1.15, motion.easeInOut(frontT01));
  const cam = {
    x: hh.x + flinch.x + driftPanX,
    y: hh.y + flinch.y + driftPanY,
    zoom: pushZoom,
    shakeX: 0,
    shakeY: 0,
    dutchDeg: 0,
  };

  const f2 = onTwos(f);
  const t2 = f2 / fps;

  // Pupils dilate wide (+30% diameter) f0-f12; catchlights flicker off at f6-f10
  const dilateU = clamp01(f / 12);
  const catchlightOff = f >= 6 && f <= 10 ? 0.35 : (f > 10 && f < 28 ? 0.2 : 0);

  // Acting: f14 hard flinch (head jerks back & tilts -8.5 deg), short breath & jaw tremble
  const flinchU = f >= 14 ? clamp01((f - 14) / 10) : 0;
  const flinchCurve = f >= 14 && f < 28 ? motion.overshoot(flinchU, 1.9) : 0;
  const headTiltRad = isBackView
    ? Math.sin(t2 * 4.5) * 0.025
    : ((-8.5 * Math.PI) / 180) * flinchCurve * (1 - 0.35 * clamp01((f - 22) / 6));
  const flinchDropY = flinchCurve * 26;
  const jawTremble = Math.sin(f2 * 2.8) * (isBackView ? 2.2 : 3.8);
  const kaelBreath = organicBreath(motion, t2, { rate: 0.85, amp: 2.4, lagFrames: 2 });
  const expr = f2 < 14 ? 'scared_wide' : f2 <= 20 ? 'pain_convulse' : 'terrified';
  const gaspOpen = 0.38 + (f >= 2 && f <= 8 ? 0.35 : 0) + (f >= 16 && f <= 26 ? 0.42 : 0) + Math.abs(Math.sin(f2 * 1.6)) * 0.18;

  const sub = env.layer('subject');
  const subCtx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    const envOpts = {
      width: W,
      height: H,
      view: 'perspective',
      state: 'neon_rain',
      pose: 'cam_center',
      cam: { ...cam, x: cam.x * 0.4, y: cam.y * 0.4 },
      t,
      seed,
      alley: { angle: 'wall_cu', signs: 'chai_amber', neonPalette: 'amber_red', clutter: 'pipes_heavy', streetDepth: 'narrow' },
    };
    withDofBlur(ctx, W, H, 0.65, (bctx) => {
      withCleanCtx(bctx, () => {
        bctx.translate(W * 0.5, H * 0.5);
        bctx.scale(1.3, 1.3);
        bctx.translate(-W * 0.5, -H * 0.5);
        rainAlley.drawLayer(bctx, 'sky', envOpts);
        rainAlley.drawLayer(bctx, 'far', envOpts);
      });
    });

    drawSceneCharacterLight(ctx, {
      x: W * 0.5,
      y: H * 0.5,
      keyColor: PALETTE.SLIT_WHITE,
      keySide: 'left',
      rimColor: PALETTE.HEAT_ORANGE,
      keyAlpha: 0.24,
      rimAlpha: 0.3,
      aoAlpha: 0.5,
    });

    // Subject layer (1.0x): f0-f27 front ECU face; f28-f56 back-of-neck ECU with glowing orange-red port + HUD tag
    let backPortScreen = null;
    subCtx.save();
    subCtx.scale(env.scale ?? 1, env.scale ?? 1);
    withCameraTransform(subCtx, W, H, cam, () => {
      if (!isBackView) {
        withCleanCtx(subCtx, () => {
          subCtx.translate(W * 0.5, H * 0.52);
          subCtx.rotate(headTiltRad);
          subCtx.translate(-W * 0.5, -H * 0.52);

          kaelChar.draw(subCtx, {
            x: W * 0.5 + flinch.x * 0.4,
            y: 6820 + jawTremble + flinchDropY + kaelBreath.headY * 2.2,
            scale: 20.5 + dilateU * 0.5,
            view: 'front',
            state: 'burning_orange',
            pose: 'stand_idle',
            expression: expr,
            viseme: f >= 14 ? 'A' : 'O',
            mouthOpen: clamp01(gaspOpen),
            t: t2,
            seed: seed + 1,
            light: ALLEY_LIGHT,
          });
        });

        // Heat spike behind eyes at f14..f27 + catchlight-off dim at f6
        if (f >= 14) {
          const spikePulse = 0.45 + 0.55 * Math.sin((f - 14) * 0.65);
          withCleanCtx(subCtx, () => {
            subCtx.globalCompositeOperation = 'lighter';
            subCtx.fillStyle = hexToRgba(PALETTE.HEAT_ORANGE, 0.14 * spikePulse);
            subCtx.fillRect(0, 0, W, H);
          });
        }
        if (catchlightOff > 0) {
          withCleanCtx(subCtx, () => {
            subCtx.fillStyle = hexToRgba(PALETTE.INK_BLACK, catchlightOff);
            subCtx.fillRect(0, 0, W, H);
          });
        }
      } else {
        const backOpts = {
          x: W * 0.5,
          y: 3560 + jawTremble + kaelBreath.headY * 1.8,
          scale: 10.2,
          view: 'back',
          hood: 'down',
          state: 'burning_orange',
          pose: 'stand_idle',
          expression: 'terrified',
          t: t2,
          seed: seed + 1,
          light: ALLEY_LIGHT,
        };
        const anchors = kaelChar.getAnchors(backOpts);
        const np = anchors.neckPort;
        const hc = anchors.head;
        backPortScreen = np;

        withCleanCtx(subCtx, () => {
          subCtx.translate(W * 0.5, H * 0.52);
          subCtx.rotate(headTiltRad);
          subCtx.translate(-W * 0.5, -H * 0.52);

          // Draw Kael's shoulders, pushed-down yellow raincoat hood, collar, neck & port socket
          // while clipping out the jagged back-hair polygon above the port
          withCleanCtx(subCtx, () => {
            subCtx.beginPath();
            subCtx.rect(-W, np[1] - 12, W * 3, H * 2);
            subCtx.clip();
            kaelChar.draw(subCtx, backOpts);
          });

          // Reinforce pushed-down yellow raincoat hood bunched on his shoulders behind the collar
          withCleanCtx(subCtx, () => {
            const hoodY = np[1] + 150;
            subCtx.fillStyle = PALETTE.KAEL_PONCHO;
            subCtx.strokeStyle = PALETTE.INK_BLACK;
            subCtx.lineWidth = 7;
            subCtx.beginPath();
            subCtx.moveTo(hc[0] - 260, hoodY - 12);
            subCtx.quadraticCurveTo(hc[0], hoodY + 125, hc[0] + 260, hoodY - 12);
            subCtx.quadraticCurveTo(hc[0] + 130, hoodY + 52, hc[0], hoodY + 58);
            subCtx.quadraticCurveTo(hc[0] - 130, hoodY + 52, hc[0] - 260, hoodY - 12);
            subCtx.closePath();
            subCtx.fill();
            subCtx.stroke();
          });

          // Draw clean rounded ash-silver back-of-head matching front view style
          drawKaelBackHead(subCtx, hc[0], hc[1], np[1], t2);
        });

        // Intense pulsing orange-red glow at the back-of-neck port
        const portPulse = 0.72 + 0.28 * Math.sin(t * 14);
        withCleanCtx(subCtx, () => {
          subCtx.globalCompositeOperation = 'lighter';
          drawGlow(subCtx, np[0], np[1], 115, PALETTE.HEAT_ORANGE, 0.65 * portPulse);
          drawGlow(subCtx, np[0], np[1], 56, PALETTE.ALERT_RED, 0.85 * portPulse);
        });
      }
    });
    subCtx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();

    if (isBackView && backPortScreen) {
      withCameraTransform(ctx, W, H, cam, () => {
        drawClockIllegalHudTag(ctx, backPortScreen[0], backPortScreen[1], f, t);
      });
    }

    // Rain streaks down cheeks / foreground (1.6x)
    rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
      state: 'falling_3layer',
      pose: 'heavy',
      t,
      seed: seed + 2,
      cam: { ...cam, x: cam.x * 1.6, y: cam.y * 1.6 },
    });
  });
}
