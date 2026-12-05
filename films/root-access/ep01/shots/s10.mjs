/**
 * S10 (f960..f1031, 72 f / 2.4 s) — MS · The Mug Slide
 * Val behind the bench; Ser's kids' crayon drawing taped by the shop door (0.4x).
 * Val's eyes drop to the dead chip, jaw tightens (f12), then flicks the battered
 * tin mug sliding across the steel bench toward Ser (slide starts ~f24).
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  easeOutCubic,
  hexToRgba,
  lerp,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as valsShop from '../../assets/envs/vals_shop.mjs';
import * as valChar from '../../assets/characters/val.mjs';
import * as tinMug from '../../assets/props/tin_mug.mjs';
import {
  ease,
  pushIn,
  sway as camSway,
  withCameraTransform,
  withLogical1080,
} from '../lib/camera.mjs';
import {
  drawLampFlickerOverlay,
  drawShopScene,
  drawSoftVignette,
  H,
  LIGHT_WARM_SHOP,
  W,
} from './_shop_common.mjs';

export const meta = {
  id: 'S10',
  frames: 72,
  satsuei: 'shop_night',
  captions: [],
};

function drawCrayonDrawing(ctx, x, y, scale = 1) {
  withCleanCtx(ctx, () => {
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(-0.04);

    // Taped paper sheet
    ctx.fillStyle = PALETTE.SYSTEM_WHITE;
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 2;
    ctx.fillRect(-38, -48, 76, 96);
    ctx.strokeRect(-38, -48, 76, 96);

    // Masking tape strips
    ctx.fillStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.72);
    ctx.fillRect(-16, -54, 32, 11);

    // Childlike crayon stick figures (mother + 2 kids + sun/heart)
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.ALERT_RED;
    ctx.beginPath();
    ctx.arc(0, -14, 9, 0, Math.PI * 2);
    ctx.moveTo(0, -5);
    ctx.lineTo(0, 22);
    ctx.moveTo(-12, 6);
    ctx.lineTo(12, 6);
    ctx.moveTo(0, 22);
    ctx.lineTo(-9, 36);
    ctx.moveTo(0, 22);
    ctx.lineTo(9, 36);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.ROOT_CYAN;
    ctx.lineWidth = 2.5;
    for (const dx of [-20, 20]) {
      ctx.beginPath();
      ctx.arc(dx, 6, 5.5, 0, Math.PI * 2);
      ctx.moveTo(dx, 11.5);
      ctx.lineTo(dx, 28);
      ctx.moveTo(dx - 6, 17);
      ctx.lineTo(dx + 6, 17);
      ctx.stroke();
    }

    ctx.fillStyle = PALETTE.HEAT_AMBER;
    ctx.beginPath();
    ctx.arc(22, -30, 7, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function draw(ctx, f, env) {
  const { fps, t, seed, kit, motion } = env;
  const { onTwos, onThrees } = kit.camera_fx;
  const t01 = clamp01(f / (meta.frames - 1));

  // Camera: living sway +/-5 px @ 0.35 Hz + truck left following mug + 1.14 -> 1.28 push-in
  // Framed closer as a medium shot (knees/waist up) so Val reads at phone size (45-50%+ frame height)
  // while keeping the hanging lamp, steel bench, and sliding mug in frame.
  const sw = camSway(t, 5, 3.5, 0.35, seed);
  const zoom = 1.12 + (pushIn(t01, 0.14, 'easeInOutQuad') - 1.0);
  const truckX = lerp(18, -24, ease(t01, 'easeInOutQuad'));
  const cam = { x: sw.x + truckX, y: sw.y - 55, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  // Pose cadences: 2s for hand/mug, 3s for posture
  const f2 = onTwos(f);
  const t2 = f2 / fps;
  const f3 = onThrees(f);
  const t3 = f3 / fps;

  // Val posture slump 12 px from f24 onward (on 3s) with overshoot settle
  const slumpU = f3 >= 24 ? motion.overshoot(clamp01((f3 - 24) / 18), 1.2) : 0;
  const slumpY = slumpU * 12;
  const valBreath = motion.breath(t3, { rate: 0.24, amp: 1.35 });
  const valSway = motion.sway(t3, seed + 11, 1.15);
  const blinkVal = (f >= 52 && f <= 55) ? Math.sin(((f - 52) / 3) * Math.PI) : 0;

  // Head turn/tilt down to dead chip then toward mug slide
  const headTurn = f3 < 18 ? lerp(-0.06, -0.30, ease(clamp01(f3 / 18), 'easeOutCubic'))
    : lerp(-0.30, -0.45, ease(clamp01((f3 - 18) / 28), 'easeInOutQuad'));
  const headTilt = f3 < 18 ? lerp(0.04, 0.16, ease(clamp01(f3 / 18), 'easeOutCubic'))
    : lerp(0.16, 0.10, clamp01((f3 - 18) / 28));
  const gazeX = f >= 22 ? -0.45 : -0.15;
  const gazeY = f >= 22 ? 0.35 : 0.45;

  // Mug slide choreography on 2s:
  // f0-f19 still -> f20-f23 anticipation (+12 px right) -> f24-f46 slide left -> f46-f54 settle
  let mugX = 685;
  let mugY = 1320;
  let mugRot = 0;
  if (f2 >= 20 && f2 < 24) {
    const u = (f2 - 20) / 4;
    mugX = lerp(685, 697, u);
  } else if (f2 >= 24 && f2 <= 46) {
    const u = easeOutCubic((f2 - 24) / 22);
    mugX = lerp(697, 255, u);
    mugRot = -0.025 * Math.sin(u * Math.PI);
  } else if (f2 > 46 && f2 <= 54) {
    const u = (f2 - 46) / 8;
    mugX = lerp(255, 263, easeOutCubic(u));
  } else if (f2 > 54) {
    mugX = 263;
  }

  // Val's wrist flick offset on 2s
  const handFlickX = f2 >= 22 && f2 <= 38
    ? Math.sin(((f2 - 22) / 16) * Math.PI) * -90
    : 0;

  const anchors = valsShop.getAnchors(W, H);
  const sub = env.layer('subject');
  const subCtx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    // Skip 'near' in drawShopScene so the lamp cone/pool are drawn BEHIND Val, not washed over him.
    drawShopScene(ctx, { state: 'tungsten_warm', cam, t, seed, skipNear: true }, (midCtx) => {
      // Far layer (0.4x): Ser's kids' crayon drawing taped by the shop door
      withCameraTransform(midCtx, W, H, { x: cam.x * 0.4, y: cam.y * 0.4, zoom: 1 + (zoom - 1) * 0.4 }, () => {
        drawCrayonDrawing(midCtx, 245, 760, 0.95);
      });

      // Near lamp cone/pool behind Val so the warm light illuminates the room without washing through him
      valsShop.drawLayer(midCtx, 'near', {
        width: W,
        height: H,
        view: 'interior',
        state: 'tungsten_warm',
        pose: 'cam_center',
        cam,
        t,
        seed,
      });

      // Mid layer (1.0x): Val behind the workbench, fully opaque & scaled for MS framing
      subCtx.save();
      subCtx.scale(env.scale ?? 1, env.scale ?? 1);
      withCameraTransform(subCtx, W, H, { x: cam.x, y: cam.y, zoom }, () => {
        valChar.draw(subCtx, {
          x: anchors.valSpot.x + 65 + valSway.x,
          y: anchors.valSpot.y + 510 + valBreath.shoulderY + slumpY,
          scale: 2.75,
          view: '3/4',
          state: 'vest',
          pose: 'stool_solder',
          expression: 'neutral_tired',
          expressionTo: 'focused',
          expressionMix: clamp01(f / 22),
          browEmphasis: 0.55,
          breath: valBreath,
          facing: -1,
          blink: blinkVal,
          headTurn,
          headTilt,
          gazeX,
          gazeY,
          t: t3,
          seed: seed + 1,
          physics: { t: t3, vel: { x: valSway.x * 8 + (f >= 22 && f <= 38 ? -120 : 0), y: slumpU * 35 }, wind: { dir: 0, strength: 0.14 }, seed: seed + 1 },
          light: LIGHT_WARM_SHOP,
        });
      });
      subCtx.restore();

      // Composite subject layer (100% opaque)
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.drawImage(sub, 0, 0);
      ctx.restore();

      // Warm rim highlight ON Val from the overhead tungsten lamp (without washing through him)
      withCameraTransform(midCtx, W, H, { x: cam.x, y: cam.y, zoom }, () => {
        withCleanCtx(midCtx, () => {
          midCtx.globalCompositeOperation = 'lighter';
          const rimGrad = midCtx.createRadialGradient(640, 740, 20, 640, 820, 280);
          rimGrad.addColorStop(0, hexToRgba(PALETTE.HEAT_AMBER, 0.16));
          rimGrad.addColorStop(0.55, hexToRgba(PALETTE.HEAT_AMBER, 0.06));
          rimGrad.addColorStop(1, hexToRgba(PALETTE.HEAT_AMBER, 0));
          midCtx.fillStyle = rimGrad;
          midCtx.beginPath();
          midCtx.arc(640, 820, 280, 0, Math.PI * 2);
          midCtx.fill();
        });
      });

      // Near layer (1.3x): Steel bench edge, chip tray, Val's flicking wrist, sliding tin mug
      withCameraTransform(midCtx, W, H, { x: cam.x * 1.3, y: cam.y * 1.3, zoom: 1 + (zoom - 1) * 1.3 }, () => {
        // Steel workbench surface
        const benchGrad = midCtx.createLinearGradient(0, 1260, 0, 1620);
        benchGrad.addColorStop(0, PALETTE.SHOP_STEEL);
        benchGrad.addColorStop(0.18, PALETTE.RAIN_MID);
        benchGrad.addColorStop(1, PALETTE.INK_BLACK);
        midCtx.fillStyle = benchGrad;
        midCtx.fillRect(-40, 1265, W + 80, 420);

        midCtx.strokeStyle = PALETTE.SHOP_STEEL_LIGHT;
        midCtx.lineWidth = 4;
        midCtx.beginPath();
        midCtx.moveTo(-40, 1265);
        midCtx.lineTo(W + 40, 1265);
        midCtx.stroke();

        // Dead chip tray on right
        midCtx.fillStyle = PALETTE.RAIN_BG;
        midCtx.strokeStyle = PALETTE.INK_BLACK;
        midCtx.lineWidth = 3;
        midCtx.beginPath();
        midCtx.roundRect(740, 1315, 190, 56, 8);
        midCtx.fill();
        midCtx.stroke();

        // Val's wrist/hand flicking the mug
        midCtx.save();
        midCtx.translate(770 + handFlickX, 1298);
        midCtx.fillStyle = PALETTE.SKIN_VAL;
        midCtx.strokeStyle = PALETTE.INK_BLACK;
        midCtx.lineWidth = 3;
        midCtx.beginPath();
        midCtx.roundRect(-28, -16, 64, 30, 12);
        midCtx.fill();
        midCtx.stroke();
        midCtx.restore();

        // Sliding tin mug
        midCtx.save();
        midCtx.translate(mugX, mugY);
        midCtx.rotate(mugRot);
        tinMug.draw(midCtx, {
          x: 0,
          y: 0,
          scale: 0.92,
          view: '3/4',
          state: 'cold_still',
          t: t2,
          seed: seed + 2,
          light: LIGHT_WARM_SHOP,
        });
        midCtx.restore();
      });
    });

    drawLampFlickerOverlay(ctx, t, 0.08, seed + 3);
    drawSoftVignette(ctx, 0.42);
  });
}
