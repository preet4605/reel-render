/**
 * S28a (f2097..f2120, 24 f / 0.8 s) — CU Insert · Freeing the Sleeve
 * Tight close-up on Val's left hand covering Ser's white-knuckled fingers clutching his
 * outer-layer sleeve; gently, deliberately, he peels her fingers off the cloth.
 *
 * Contract: TU 35mm handheld 1.5 px, slight follow down 8 px; cadence 2s (hands/cloth).
 * Choreo: f0-f6 palm covers hand; f7-f18 gently lifts her fingers off fabric (f10-f16),
 * cloth creases release; f19-f23 hand slips free, Ser's empty fingers curl in air.
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  hexToRgba,
  lerp,
  mixHex,
  shadeHex,
  withCleanCtx,
  withDofBlur,
} from '../../assets/core.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';
import { drawShopScene } from './_shop_common.mjs';

export const meta = {
  id: 'S28a',
  frames: 24,
  satsuei: 'shop_night',
  captions: [],
};

const W = 1080;
const H = 1920;

function drawArticulatedFinger(ctx, segs, baseW, tipW, skinCol, shadCol, nailCol) {
  // segs: array of { len, ang } in local finger space (pointing leftwards when ang=0)
  const ptsTop = [];
  const ptsBot = [];
  let cx = 0;
  let cy = 0;
  let accAng = 0;

  ptsTop.push([0, -baseW * 0.5]);
  ptsBot.push([0, baseW * 0.5]);

  for (let i = 0; i < segs.length; i++) {
    accAng += segs[i].ang;
    cx += Math.cos(accAng) * segs[i].len;
    cy += Math.sin(accAng) * segs[i].len;
    const u = (i + 1) / segs.length;
    const w = lerp(baseW, tipW, u) * 0.5;
    const nx = -Math.sin(accAng);
    const ny = Math.cos(accAng);
    ptsTop.push([cx - nx * w, cy - ny * w]);
    ptsBot.push([cx + nx * w, cy + ny * w]);
  }

  // Finger silhouette
  ctx.beginPath();
  ctx.moveTo(ptsTop[0][0], ptsTop[0][1]);
  for (let i = 1; i < ptsTop.length; i++) {
    ctx.lineTo(ptsTop[i][0], ptsTop[i][1]);
  }
  const lastTop = ptsTop[ptsTop.length - 1];
  const lastBot = ptsBot[ptsBot.length - 1];
  const tipCx = (lastTop[0] + lastBot[0]) * 0.5 + Math.cos(accAng) * (tipW * 0.45);
  const tipCy = (lastTop[1] + lastBot[1]) * 0.5 + Math.sin(accAng) * (tipW * 0.45);
  ctx.quadraticCurveTo(tipCx, tipCy, lastBot[0], lastBot[1]);
  for (let i = ptsBot.length - 2; i >= 0; i--) {
    ctx.lineTo(ptsBot[i][0], ptsBot[i][1]);
  }
  ctx.closePath();

  ctx.fillStyle = skinCol;
  ctx.fill();

  // One cel-shade along underside of finger
  ctx.save();
  ctx.clip();
  ctx.fillStyle = shadCol;
  ctx.beginPath();
  ctx.moveTo(ptsBot[0][0], ptsBot[0][1]);
  for (let i = 1; i < ptsBot.length; i++) {
    ctx.lineTo(ptsBot[i][0], ptsBot[i][1]);
  }
  ctx.lineTo(tipCx, tipCy);
  for (let i = ptsBot.length - 1; i >= 0; i--) {
    const mx = (ptsTop[i][0] + ptsBot[i][0]) * 0.5;
    const my = (ptsTop[i][1] + ptsBot[i][1]) * 0.5;
    ctx.lineTo(mx, my + 2);
  }
  ctx.closePath();
  ctx.fill();

  // Subtle fingernail / distal crease (bright warm-lit nail bed so fingers read clearly)
  if (nailCol) {
    ctx.fillStyle = mixHex(skinCol, PALETTE.HEAT_WHITE_HOT, 0.42);
    ctx.beginPath();
    ctx.ellipse(
      (lastTop[0] + lastBot[0]) * 0.5 - Math.cos(accAng) * 2,
      (lastTop[1] + lastBot[1]) * 0.5 - Math.sin(accAng) * 2,
      tipW * 0.28,
      tipW * 0.22,
      accAng,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.strokeStyle = nailCol;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();

  // Crisp warm key-light highlight along upper edge of finger for clear separation
  ctx.save();
  ctx.strokeStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.55);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ptsTop[0][0] + 4, ptsTop[0][1] + 2);
  for (let i = 1; i < ptsTop.length; i++) {
    ctx.lineTo(ptsTop[i][0], ptsTop[i][1] + 2);
  }
  ctx.stroke();
  ctx.restore();

  // Crisp anime ink outline
  ctx.strokeStyle = PALETTE.INK_BLACK;
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Joint crease ticks
  ctx.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.55);
  ctx.lineWidth = 2.4;
  for (let i = 1; i < ptsTop.length - 1; i++) {
    ctx.beginPath();
    ctx.moveTo(
      lerp(ptsTop[i][0], ptsBot[i][0], 0.25),
      lerp(ptsTop[i][1], ptsBot[i][1], 0.25),
    );
    ctx.lineTo(
      lerp(ptsTop[i][0], ptsBot[i][0], 0.68),
      lerp(ptsTop[i][1], ptsBot[i][1], 0.68),
    );
    ctx.stroke();
  }
}

function drawSleeveAndHands(ctx, f2) {
  // Normalized phases on 2s
  const coverU = ease(clamp01(f2 / 6), 'easeOutCubic');
  const peelU = f2 >= 7 ? ease(clamp01((f2 - 7) / 11), 'easeInOutQuad') : 0;
  const freeU = f2 >= 19 ? ease(clamp01((f2 - 19) / 4), 'easeOutCubic') : 0;

  const creaseTension = 1 - peelU;
  const sleeveColor = mixHex(PALETTE.VAL_DUSTER || PALETTE.CHARCOAL_DARK, PALETTE.SHOP_STEEL_LIGHT, 0.48);
  const sleeveLit = mixHex(sleeveColor, PALETTE.HEAT_AMBER, 0.22);
  const sleeveShadow = PALETTE.VAL_DUSTER_SHADOW || shadeHex(sleeveColor, 0.55);
  const sleeveRim = PALETTE.HEAT_WHITE_HOT;

  withCleanCtx(ctx, () => {
    // Scale & angle hands + sleeve so they fill >= 60% of the 9:16 frame at every frame
    ctx.translate(540, 960);
    ctx.scale(2.35, 2.35);
    ctx.rotate(-0.32);
    ctx.translate(-480, -935);
    // 1. Val's dark outer-layer duster sleeve diagonal across frame
    ctx.save();
    ctx.translate(420, 980);
    ctx.rotate(-0.14);

    // Tapered forearm sleeve silhouette
    ctx.beginPath();
    ctx.moveTo(-580, -215);
    ctx.quadraticCurveTo(-80, -238, 460, -195);
    ctx.lineTo(475, 195);
    ctx.quadraticCurveTo(-80, 238, -580, 215);
    ctx.closePath();
    ctx.fillStyle = sleeveLit;
    ctx.fill();

    // One cel shadow band along lower half of sleeve
    ctx.save();
    ctx.clip();
    ctx.fillStyle = sleeveShadow;
    ctx.beginPath();
    ctx.moveTo(-540, 22);
    ctx.quadraticCurveTo(-60, 40 - 16 * creaseTension, 440, 18);
    ctx.lineTo(440, 220);
    ctx.lineTo(-540, 220);
    ctx.closePath();
    ctx.fill();

    // Pinched cloth crease shadows where Ser's fingers grip (relax as peelU -> 1)
    if (creaseTension > 0.03) {
      ctx.fillStyle = hexToRgba(PALETTE.INK_BLACK, 0.55 * creaseTension);
      for (let i = 0; i < 4; i++) {
        const cy = -82 + i * 44;
        const pinch = (18 + i * 3) * creaseTension;
        ctx.beginPath();
        ctx.moveTo(45, cy - pinch * 0.45);
        ctx.quadraticCurveTo(-65, cy + pinch * 0.7, -190, cy - pinch * 0.25);
        ctx.quadraticCurveTo(-65, cy + pinch * 1.15, 45, cy + pinch * 0.35);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();

    // Ink outline + cuff seam + cold slit rim
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 7;
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(sleeveRim, 0.48);
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-480, -184);
    ctx.quadraticCurveTo(-80, -204, 390, -166);
    ctx.stroke();

    // Cloth pinch crease lines radiating from Ser's fingertips
    ctx.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.85 * creaseTension + 0.15);
    ctx.lineWidth = 4;
    for (let i = 0; i < 5; i++) {
      const cy = -92 + i * 40;
      const pinch = (16 + i * 3.5) * creaseTension;
      ctx.beginPath();
      ctx.moveTo(-165, cy - pinch * 0.35);
      ctx.quadraticCurveTo(-35, cy + pinch, 95, cy - pinch * 0.25);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Ser's slimmer hand (olive jacket cuff, SKIN_SER) gripping sleeve & peeling open f7-f18
    const serHandX = lerp(555, 625, peelU) + freeU * 28;
    const serHandY = lerp(945, 995, peelU) + freeU * 30;
    ctx.save();
    ctx.translate(serHandX, serHandY);
    ctx.rotate(lerp(-0.08, 0.08, freeU));

    // Olive dock-jacket cuff (tapered forearm)
    ctx.beginPath();
    ctx.moveTo(118, -54);
    ctx.lineTo(520, -76);
    ctx.lineTo(540, 128);
    ctx.lineTo(128, 96);
    ctx.closePath();
    ctx.fillStyle = PALETTE.SER_JACKET;
    ctx.fill();

    // One cel shade on cuff
    ctx.save();
    ctx.clip();
    ctx.fillStyle = PALETTE.SER_JACKET_SHADOW;
    ctx.fillRect(110, 26, 440, 120);
    ctx.restore();

    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 6;
    ctx.stroke();

    // Cuff stitch seam
    ctx.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.5);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(148, -50);
    ctx.lineTo(156, 94);
    ctx.stroke();

    // Ser's slim anatomical back-of-hand (bright warm shop-lit SKIN_SER, clear knuckles)
    const serSkin = mixHex(PALETTE.SKIN_SER, PALETTE.HEAT_AMBER, 0.24 + 0.1 * creaseTension);
    const serShade = PALETTE.SKIN_SER_SHADOW;
    ctx.beginPath();
    ctx.moveTo(132, -38); // wrist top
    ctx.bezierCurveTo(86, -54, 28, -58, -14, -46); // index knuckle arch
    ctx.quadraticCurveTo(-24, 6, -20, 58); // knuckle ridge
    ctx.bezierCurveTo(18, 86, 82, 86, 134, 72); // hypothenar / wrist bottom
    ctx.closePath();
    ctx.fillStyle = serSkin;
    ctx.fill();

    // Cel shade on palm lower edge & tendon hollows
    ctx.save();
    ctx.clip();
    ctx.fillStyle = serShade;
    ctx.beginPath();
    ctx.moveTo(-26, 20);
    ctx.quadraticCurveTo(44, 40, 138, 30);
    ctx.lineTo(138, 92);
    ctx.lineTo(-26, 92);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 5.5;
    ctx.stroke();

    // Metacarpal tendon lines & distinct knuckle bumps
    ctx.strokeStyle = hexToRgba(PALETTE.INK_BLACK, 0.42);
    ctx.lineWidth = 2.2;
    for (let k = 0; k < 4; k++) {
      const ky = -32 + k * 27;
      ctx.beginPath();
      ctx.moveTo(86, ky * 0.55 + 10);
      ctx.lineTo(6, ky);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-6, ky, 6.5, Math.PI * 0.55, Math.PI * 1.45);
      ctx.stroke();
    }

    // Ser's opposing thumb bracing upper sleeve crease (peels back with peelU)
    ctx.save();
    ctx.translate(18 + peelU * 14, -46 - peelU * 12);
    ctx.rotate(Math.PI + lerp(0.52, 0.24, peelU) + freeU * 0.18);
    drawArticulatedFinger(
      ctx,
      [
        { len: 40, ang: lerp(-0.22, 0.05, peelU) },
        { len: 30, ang: lerp(-0.28, 0.08, peelU) },
      ],
      26,
      17,
      serSkin,
      serShade,
      hexToRgba(PALETTE.SKIN_SER_SHADOW, 0.72),
    );
    ctx.restore();

    // Four distinct articulated fingers peeling off one by one (index -> pinky stagger, wider separation)
    const fingerSpecs = [
      { y: -44, baseW: 25, tipW: 16, lens: [46, 36, 26], gripAng: -0.32 },
      { y: -12, baseW: 26, tipW: 17, lens: [52, 40, 28], gripAng: -0.35 },
      { y: 22, baseW: 24, tipW: 16, lens: [48, 36, 26], gripAng: -0.34 },
      { y: 54, baseW: 21, tipW: 14, lens: [38, 28, 20], gripAng: -0.30 },
    ];
    for (let i = 0; i < 4; i++) {
      const sp = fingerSpecs[i];
      // Peel one by one: i=0 starts first, i=3 last
      const stagger = clamp01((peelU - i * 0.14) / 0.58);
      const liftY = -stagger * 18 + freeU * (12 + i * 3);
      const liftX = stagger * 16 + freeU * 14;
      // When gripping (stagger=0): hooked inward; when peeled: straightens then curls gently in air
      const curlAmt = lerp(sp.gripAng, 0.08, stagger) - freeU * (0.28 + i * 0.05);
      const baseAngle = Math.PI + lerp(-0.18, 0.15, stagger) + freeU * 0.12;

      ctx.save();
      ctx.translate(-12 + liftX, sp.y + liftY);
      ctx.rotate(baseAngle);
      drawArticulatedFinger(
        ctx,
        [
          { len: sp.lens[0], ang: curlAmt * 0.35 },
          { len: sp.lens[1], ang: curlAmt * 0.85 },
          { len: sp.lens[2], ang: curlAmt * 1.05 },
        ],
        sp.baseW,
        sp.tipW,
        serSkin,
        serShade,
        hexToRgba(PALETTE.SKIN_SER_SHADOW, 0.7),
      );
      ctx.restore();
    }
    ctx.restore();

    // 3. Val's hand (fingerless glove, SKIN_VAL) covering & peeling Ser's fingers off one by one
    const valHandX = lerp(345, 475, coverU) - freeU * 110;
    const valHandY = lerp(825, 895, coverU) - peelU * 42 - freeU * 70;
    const valAlpha = 1 - freeU * 0.2;
    ctx.save();
    ctx.globalAlpha = valAlpha;
    ctx.translate(valHandX, valHandY);
    ctx.rotate(lerp(-0.22, -0.06, peelU));

    // Val's bare forearm/wrist tapering into fingerless glove (bright warm shop key light)
    const valSkin = mixHex(PALETTE.SKIN_VAL, PALETTE.HEAT_AMBER, 0.24);
    ctx.beginPath();
    ctx.moveTo(-290, -44);
    ctx.quadraticCurveTo(-210, -52, -138, -50);
    ctx.lineTo(-130, 88);
    ctx.quadraticCurveTo(-210, 102, -285, 106);
    ctx.closePath();
    ctx.fillStyle = valSkin;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = PALETTE.SKIN_VAL_SHADOW;
    ctx.fillRect(-295, 34, 170, 85);
    ctx.restore();
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 6;
    ctx.stroke();

    // Anatomical fingerless glove body (warm-lit charcoal leather, distinct from dark sleeve)
    const gloveCol = mixHex(PALETTE.SHOP_STEEL, PALETTE.HEAT_AMBER, 0.14);
    const gloveShade = PALETTE.VAL_HOODIE_SHADOW;
    ctx.beginPath();
    ctx.moveTo(-142, -56);
    ctx.bezierCurveTo(-82, -74, -12, -72, 42, -52);
    ctx.quadraticCurveTo(54, 18, 48, 86);
    ctx.bezierCurveTo(-8, 108, -82, 108, -136, 94);
    ctx.closePath();
    ctx.fillStyle = gloveCol;
    ctx.fill();

    // One cel shade on glove
    ctx.save();
    ctx.clip();
    ctx.fillStyle = hexToRgba(gloveShade, 0.62);
    ctx.fillRect(-150, 28, 210, 90);
    ctx.restore();

    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 6;
    ctx.stroke();

    // Glove knuckle padding & wrist strap detail
    ctx.strokeStyle = hexToRgba(PALETTE.SLIT_WHITE, 0.35);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-125, -56);
    ctx.quadraticCurveTo(-35, -64, 32, -48);
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(PALETTE.SLIT_WHITE, 0.22);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-116, -42);
    ctx.lineTo(-112, 88);
    ctx.stroke();

    // Val's exposed fingers (SKIN_VAL) lifting/peeling Ser's fingers
    const valFingers = [
      { y: -38, baseW: 30, tipW: 20, lens: [48, 38, 28], ang: 0.24 },
      { y: -4, baseW: 31, tipW: 21, lens: [54, 42, 30], ang: 0.26 },
      { y: 30, baseW: 29, tipW: 19, lens: [50, 38, 28], ang: 0.25 },
      { y: 64, baseW: 25, tipW: 17, lens: [40, 30, 22], ang: 0.22 },
    ];
    for (let i = 0; i < 4; i++) {
      const vf = valFingers[i];
      const liftHook = peelU * 0.18 * (1 - i * 0.1);
      ctx.save();
      ctx.translate(42, vf.y);
      ctx.rotate(-0.08 + liftHook);
        drawArticulatedFinger(
        ctx,
        [
          { len: vf.lens[0], ang: vf.ang * 0.4 },
          { len: vf.lens[1], ang: vf.ang * 0.7 },
          { len: vf.lens[2], ang: vf.ang * 0.8 },
        ],
        vf.baseW,
        vf.tipW,
        valSkin,
        PALETTE.SKIN_VAL_SHADOW,
        hexToRgba(PALETTE.SKIN_VAL_SHADOW, 0.65),
      );
      ctx.restore();
    }

    // Val's thumb bracing the lower edge of the glove
    ctx.save();
    ctx.translate(8, 86);
    ctx.rotate(0.58);
    drawArticulatedFinger(
      ctx,
      [
        { len: 42, ang: -0.18 },
        { len: 34, ang: -0.22 },
      ],
      32,
      22,
      PALETTE.SKIN_VAL,
      PALETTE.SKIN_VAL_SHADOW,
      null,
    );
    ctx.restore();

    ctx.restore();
  });
}

export function draw(ctx, f, env) {
  const { t, seed, kit, motion } = env;
  const { onTwos } = kit.camera_fx;

  // Contract: TU 35mm handheld + follow down + visible 12% push-in on finger-by-finger peel
  const t01 = f / Math.max(1, meta.frames - 1);
  const hh = handheldShake(t, 4.0, 1.8, seed);
  const followDown = lerp(-12, 24, ease(t01, 'easeInOutQuad'));
  const zoom = lerp(1.0, 1.12, motion.easeInOut(t01));
  const cam = { x: hh.x + lerp(-14, 14, t01), y: hh.y + followDown, zoom, shakeX: 0, shakeY: 0, dutchDeg: 0 };

  const f2 = onTwos(f);

  const sub = env.layer('subject');
  const sctx = sub.getContext('2d');

  withLogical1080(ctx, env, () => {
    // Blurred, lighter warm-lit shop background so dark sleeve and fingers separate cleanly
    withDofBlur(ctx, W, H, 0.58, (bctx) => {
      drawShopScene(bctx, { state: 'warm_tungsten', cam, t, seed, skipNear: true, skipFg: true });
      bctx.fillStyle = hexToRgba(PALETTE.HEAT_AMBER, 0.24);
      bctx.fillRect(0, 0, W, H);
      bctx.fillStyle = hexToRgba(PALETTE.SYSTEM_WHITE, 0.14);
      bctx.fillRect(0, 0, W, H);
    });

    // Warm tungsten shop overhead key light illuminating the hands
    withCleanCtx(ctx, () => {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 480, 720, 820, PALETTE.HEAT_AMBER, 0.36);
      drawGlow(ctx, 540, 920, 520, PALETTE.HEAT_WHITE_HOT, 0.22);
    });

    sctx.save();
    if (env.scale && Math.abs(env.scale - 1) > 1e-4) sctx.scale(env.scale, env.scale);
    withCameraTransform(sctx, W, H, cam, () => {
      drawSleeveAndHands(sctx, f2);
    });
    sctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sub, 0, 0);
    ctx.restore();
  });
}
