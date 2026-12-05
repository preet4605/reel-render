/**
 * S22 · 0:50.9–0:52.5 (48 f) · CU · White Hatch Unseals
 * Behind the grunts, a sleek sterile white hatch (#F4F7FA) on the transport
 * unseals; red warning strips pulse along the frame, pressurized steam jets burst
 * from the seal edges before the hatch jolts and lifts with heavy ease-in,
 * spilling cold white vapor onto black wet asphalt.
 * Layers: vapor (1.6x), hatch (1.0x), alley (0.4x).
 * TransitionOut: steamWipe:8f (vapor rolls to fill lower frame).
 */

import { PALETTE } from '../../assets/palette.mjs';
import {
  clamp01,
  drawGlow,
  drawSafeText,
  ensureFontsLoaded,
  hashSeed,
  hexToRgba,
  lerp,
  mulberry32,
  withCleanCtx,
} from '../../assets/core.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import * as hoverTransport from '../../assets/props/hover_transport.mjs';
import * as rainSystem from '../../assets/fx/rain_system.mjs';
import * as steamFrost from '../../assets/fx/steam_and_frost.mjs';
import { ease, handheldShake, withCameraTransform, withLogical1080 } from '../lib/camera.mjs';

export const meta = {
  id: 'S22',
  frames: 66,
  satsuei: 'alley_rain',
  satsueiOverrides: {},
  captions: [],
};

const W = 1080;
const H = 1920;

function drawWarningStripes(ctx, x, y, w, h, stripeW = 28) {
  withCleanCtx(ctx, () => {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = PALETTE.INK_BLACK;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = PALETTE.HEAT_AMBER;
    for (let sx = -h; sx < w + h; sx += stripeW * 2) {
      ctx.beginPath();
      ctx.moveTo(x + sx, y + h);
      ctx.lineTo(x + sx + stripeW, y + h);
      ctx.lineTo(x + sx + stripeW + h, y);
      ctx.lineTo(x + sx + h, y);
      ctx.closePath();
      ctx.fill();
    }
  });
}

function hatchSlideOffset(f) {
  if (f < 22) return 0;
  if (f < 26) {
    // Short mechanical jolt downward as hydraulic latches release (f22..f25)
    const joltSeq = [10, 15, 7, 11];
    return joltSeq[f - 22] ?? 10;
  }
  // Heavy ease-in lift (f26..f60)
  const u = clamp01((f - 26) / 34);
  const heavyEase = 0.72 * ease(u, 'easeInCubic') + 0.28 * ease(u, 'easeInQuad');
  return lerp(11, -560, heavyEase);
}

function drawWarningLightStrips(ctx, t) {
  const pulse = 0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.sin(t * 15.0), 1.5);

  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';

    // Left & right vertical warning light strips along the hatch frame
    const stripCoords = [
      { x: 126, y: 390, w: 12, h: 720 },
      { x: 942, y: 390, w: 12, h: 720 },
      { x: 200, y: 314, w: 680, h: 12 },
    ];
    for (const s of stripCoords) {
      ctx.fillStyle = hexToRgba(PALETTE.WARDEN_RED, 0.35 + 0.65 * pulse);
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = hexToRgba(PALETTE.HEAT_WHITE_HOT, 0.35 * pulse);
      ctx.fillRect(s.x + 2, s.y + 2, Math.max(2, s.w - 4), Math.max(2, s.h - 4));
    }

    // Pulsing red glow halos along the jambs and lintel
    for (const gy of [460, 740, 1020]) {
      drawGlow(ctx, 132, gy, 150, PALETTE.ALERT_RED, 0.52 * pulse);
      drawGlow(ctx, 948, gy, 150, PALETTE.ALERT_RED, 0.52 * pulse);
    }
    drawGlow(ctx, 540, 320, 240, PALETTE.ALERT_RED, 0.45 * pulse);
  });
}

function drawSealBurstJets(ctx, f, t, seed) {
  if (f < 18 || f > 42) return;
  const burstIn = clamp01((f - 18) / 4);
  const burstOut = 1 - clamp01((f - 28) / 14);
  const strength = burstIn * burstOut;
  if (strength <= 0.01) return;

  const rng = mulberry32(hashSeed(seed, 's22_seal_jets'));
  withCleanCtx(ctx, () => {
    ctx.globalCompositeOperation = 'lighter';

    // Side seal jets shooting horizontally from left (x=145) & right (x=935) seams
    const jetYs = [520, 740, 960, 1180];
    for (let i = 0; i < jetYs.length; i++) {
      const jy = jetYs[i];
      const reach = (110 + 180 * burstIn + (f - 18) * 12) * (0.85 + rng() * 0.3);

      // Left jet
      const gL = ctx.createLinearGradient(148, jy, 148 - reach, jy);
      gL.addColorStop(0, hexToRgba(PALETTE.PURE_WHITE, 0.85 * strength));
      gL.addColorStop(0.45, hexToRgba(PALETTE.SLIT_WHITE, 0.48 * strength));
      gL.addColorStop(1, hexToRgba(PALETTE.ROOT_CYAN_PALE, 0));
      ctx.fillStyle = gL;
      ctx.beginPath();
      ctx.moveTo(148, jy - 10);
      ctx.lineTo(148 - reach, jy - 46 - 16 * Math.sin(t * 18 + i));
      ctx.lineTo(148 - reach, jy + 46 + 16 * Math.cos(t * 16 + i));
      ctx.lineTo(148, jy + 10);
      ctx.closePath();
      ctx.fill();

      // Right jet
      const gR = ctx.createLinearGradient(932, jy, 932 + reach, jy);
      gR.addColorStop(0, hexToRgba(PALETTE.PURE_WHITE, 0.85 * strength));
      gR.addColorStop(0.45, hexToRgba(PALETTE.SLIT_WHITE, 0.48 * strength));
      gR.addColorStop(1, hexToRgba(PALETTE.ROOT_CYAN_PALE, 0));
      ctx.fillStyle = gR;
      ctx.beginPath();
      ctx.moveTo(932, jy - 10);
      ctx.lineTo(932 + reach, jy - 46 - 16 * Math.cos(t * 17 + i));
      ctx.lineTo(932 + reach, jy + 46 + 16 * Math.sin(t * 19 + i));
      ctx.lineTo(932, jy + 10);
      ctx.closePath();
      ctx.fill();
    }

    // Bottom seal pressurized blast shooting down/outward before the hatch lifts
    for (let k = 0; k < 10; k++) {
      const bx = 200 + k * 75 + (rng() - 0.5) * 24;
      const spread = (bx - 540) * 0.45 * burstIn;
      const by = 1340 + (45 + rng() * 110) * burstIn + (f - 18) * 7;
      const rad = (52 + rng() * 58) * (0.5 + 0.7 * burstIn);
      const gB = ctx.createRadialGradient(bx + spread, by, 0, bx + spread, by, rad);
      gB.addColorStop(0, hexToRgba(PALETTE.PURE_WHITE, 0.58 * strength));
      gB.addColorStop(0.55, hexToRgba(PALETTE.SLIT_WHITE, 0.28 * strength));
      gB.addColorStop(1, hexToRgba(PALETTE.SLIT_WHITE, 0));
      ctx.fillStyle = gB;
      ctx.beginPath();
      ctx.arc(bx + spread, by, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function drawWhiteHatchCloseUp(ctx, f, t) {
  // Pneumatic locks disengage at f18..f22; jolt at f22..f25; heavy ease-in lift at f26..f60
  const lockU = ease(clamp01((f - 18) / 5), 'easeOutCubic');
  const slideY = hatchSlideOffset(f);
  const openU = clamp01(-slideY / 560);

  // Transport hull backing frame (1.0x)
  ctx.fillStyle = PALETTE.RAIN_BG;
  ctx.fillRect(0, 260, W, 1140);

  // Deep interior bay revealed behind rising hatch (with ceiling ribs & depth)
  const bayGrad = ctx.createLinearGradient(0, 360, 0, 1340);
  bayGrad.addColorStop(0, PALETTE.ECLIPSE_BLACK);
  bayGrad.addColorStop(0.55, PALETTE.INK_BLACK);
  bayGrad.addColorStop(1, '#1A2433');
  ctx.fillStyle = bayGrad;
  ctx.fillRect(150, 360, 780, 980);

  // Recessed interior ribs/bulkheads for depth
  ctx.strokeStyle = hexToRgba(PALETTE.SLIT_WHITE, 0.14);
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const inset = 36 + i * 34;
    ctx.strokeRect(150 + inset, 360 + inset * 0.7, 780 - inset * 2, 980 - inset * 0.7);
  }

  // Interior cold sterile backlight glowing as hatch rises
  if (openU > 0.02) {
    drawGlow(ctx, 540, 1120, 460, PALETTE.SLIT_WHITE, 0.45 * openU);
    drawGlow(ctx, 540, 1240, 280, PALETTE.ROOT_CYAN_PALE, 0.25 * openU);
  }

  // Sliding sterile white hatch door (#F4F7FA) with panel seams & bevels
  withCleanCtx(ctx, () => {
    ctx.translate(0, slideY);

    // Main ceramic door body
    const doorGrad = ctx.createLinearGradient(145, 360, 935, 1340);
    doorGrad.addColorStop(0, PALETTE.SYSTEM_WHITE);
    doorGrad.addColorStop(0.65, PALETTE.LAB_WHITE);
    doorGrad.addColorStop(1, PALETTE.SYSTEM_SILVER);
    ctx.fillStyle = doorGrad;
    ctx.beginPath();
    ctx.roundRect(145, 360, 790, 980, 12);
    ctx.fill();

    // Panel seams (horizontal & vertical recessed grooves with highlight/shadow)
    const seamsH = [560, 750, 970, 1170];
    for (const sy of seamsH) {
      ctx.strokeStyle = hexToRgba(PALETTE.LAB_SHADOW, 0.65);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(155, sy);
      ctx.lineTo(925, sy);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(PALETTE.PURE_WHITE, 0.8);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(155, sy + 3);
      ctx.lineTo(925, sy + 3);
      ctx.stroke();
    }
    for (const sx of [340, 740]) {
      ctx.strokeStyle = hexToRgba(PALETTE.LAB_SHADOW, 0.5);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx, 370);
      ctx.lineTo(sx, 1330);
      ctx.stroke();
    }

    // Recessed vent louver panel at top of hatch
    ctx.fillStyle = hexToRgba(PALETTE.LAB_SHADOW, 0.32);
    ctx.fillRect(230, 415, 620, 95);
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 3;
    ctx.strokeRect(230, 415, 620, 95);
    for (let ly = 432; ly < 500; ly += 16) {
      ctx.fillStyle = PALETTE.RAIN_MID;
      ctx.fillRect(248, ly, 584, 6);
    }

    // Cel shadow band on right & bottom bevel
    ctx.fillStyle = hexToRgba(PALETTE.LAB_SHADOW, 0.45);
    ctx.fillRect(865, 360, 70, 980);
    ctx.fillRect(145, 1270, 790, 70);

    // Cold rim light along bottom edge of rising door
    ctx.strokeStyle = hexToRgba(PALETTE.SLIT_WHITE, 0.85);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(152, 1334);
    ctx.lineTo(928, 1334);
    ctx.stroke();

    // Ink outline
    ctx.strokeStyle = PALETTE.INK_BLACK;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(145, 360, 790, 980, 12);
    ctx.stroke();

    // Red Warden stencil markings & hazard stripe
    ensureFontsLoaded();
    ctx.fillStyle = PALETTE.WARDEN_CRIMSON;
    ctx.fillRect(210, 810, 660, 14);
    drawSafeText(ctx, 'WARDEN // UNIT-04', 210, 785, {
      s: 1,
      size: 34,
      bold: true,
      color: PALETTE.INK_BLACK,
      strokeWidth: 0,
      align: 'left',
    });
    drawSafeText(ctx, 'PRESSURIZED SEAL · DO NOT OBSTRUCT', 210, 862, {
      s: 1,
      size: 26,
      bold: true,
      color: PALETTE.WARDEN_RED,
      strokeWidth: 0,
      align: 'left',
    });

    // Pneumatic side locks (retract outward at f6..f10)
    const boltRetract = lockU * 46;
    for (const yBolt of [620, 1060]) {
      ctx.fillStyle = PALETTE.SHOP_STEEL;
      ctx.fillRect(115 - boltRetract, yBolt, 85, 34);
      ctx.strokeStyle = PALETTE.INK_BLACK;
      ctx.lineWidth = 4;
      ctx.strokeRect(115 - boltRetract, yBolt, 85, 34);
      ctx.fillRect(880 + boltRetract, yBolt, 85, 34);
      ctx.strokeRect(880 + boltRetract, yBolt, 85, 34);
    }

    // Center seam & status LED (pulsing red -> white-cyan on unseal)
    const ledColor = lockU > 0.5 ? PALETTE.SLIT_WHITE : PALETTE.WARDEN_RED;
    ctx.fillStyle = ledColor;
    ctx.beginPath();
    ctx.arc(540, 1210, 12, 0, Math.PI * 2);
    ctx.fill();
    drawGlow(ctx, 540, 1210, 56, ledColor, 0.75 + 0.25 * Math.sin(t * 14));
  });

  // Outer armored transport bezel framing the hatch (with panel seams & recessed jambs)
  const hullGrad = ctx.createLinearGradient(0, 0, W, 0);
  hullGrad.addColorStop(0, PALETTE.SYSTEM_SILVER);
  hullGrad.addColorStop(0.15, PALETTE.LAB_WHITE);
  hullGrad.addColorStop(0.85, PALETTE.LAB_WHITE);
  hullGrad.addColorStop(1, PALETTE.LAB_SHADOW);
  ctx.fillStyle = hullGrad;
  ctx.fillRect(0, 0, 120, 1365);
  ctx.fillRect(960, 0, 120, 1365);
  ctx.fillRect(0, 0, W, 335);

  // Recessed chamfered inner frame around hatch opening
  ctx.fillStyle = PALETTE.RAIN_MID;
  ctx.beginPath();
  ctx.moveTo(120, 335);
  ctx.lineTo(148, 360);
  ctx.lineTo(148, 1345);
  ctx.lineTo(120, 1365);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = PALETTE.INK_BLACK;
  ctx.beginPath();
  ctx.moveTo(960, 335);
  ctx.lineTo(932, 360);
  ctx.lineTo(932, 1345);
  ctx.lineTo(960, 1365);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = PALETTE.SHOP_STEEL;
  ctx.beginPath();
  ctx.moveTo(120, 335);
  ctx.lineTo(960, 335);
  ctx.lineTo(932, 360);
  ctx.lineTo(148, 360);
  ctx.closePath();
  ctx.fill();

  // Warning stripes along top lintel and side jambs
  drawWarningStripes(ctx, 148, 340, 784, 20, 26);
  drawWarningStripes(ctx, 124, 1140, 22, 205, 18);
  drawWarningStripes(ctx, 934, 1140, 22, 205, 18);

  // Outer hull panel seams & rivets
  ctx.strokeStyle = hexToRgba(PALETTE.LAB_SHADOW, 0.7);
  ctx.lineWidth = 3;
  for (const hy of [165, 540, 880, 1180]) {
    ctx.beginPath();
    ctx.moveTo(0, hy);
    ctx.lineTo(120, hy);
    ctx.moveTo(960, hy);
    ctx.lineTo(W, hy);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(360, 0);
  ctx.lineTo(360, 335);
  ctx.moveTo(720, 0);
  ctx.lineTo(720, 335);
  ctx.stroke();

  // Rim light on recessed frame inner edges
  ctx.strokeStyle = hexToRgba(PALETTE.SLIT_WHITE, 0.75);
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(148, 360);
  ctx.lineTo(148, 1345);
  ctx.moveTo(932, 360);
  ctx.lineTo(932, 1345);
  ctx.stroke();

  ctx.strokeStyle = PALETTE.INK_BLACK;
  ctx.lineWidth = 6;
  ctx.strokeRect(145, 360, 790, 990);
  ctx.strokeRect(120, 335, 840, 1030);

  // Pulsing red warning light strips along the frame (active from f0)
  drawWarningLightStrips(ctx, t);

  // Specular highlights on wet white ceramic
  ctx.fillStyle = hexToRgba(PALETTE.PURE_WHITE, 0.36 + 0.08 * Math.sin(t * 5));
  ctx.fillRect(160, 380, 14, 920);
}

function drawPressurizedVaporRoll(ctx, f, t, seed) {
  if (f < 18) return;
  const spillU = ease(clamp01((f - 18) / 26), 'easeOutCubic');
  const rollU = ease(clamp01((f - 40) / 25), 'easeInOutCubic');

  // Steam & frost base jet
  steamFrost.draw(ctx, {
    x: 540,
    y: 1350,
    width: W,
    height: H,
    scale: 3.1 * (0.42 + 0.58 * spillU),
    state: 'boiler_fog',
    pose: 'idle',
    t: t * 1.5,
    seed,
  });

  // Foreground 1.6x vapor plumes rolling toward camera lens to fill lower frame for steamWipe
  const rng = mulberry32(hashSeed(seed, 's22_vapor_roll'));
  withCleanCtx(ctx, () => {
    const count = 26;
    for (let i = 0; i < count; i++) {
      const rx0 = 80 + rng() * 920;
      const baseY = 1360 + rng() * 240;
      const py = lerp(baseY, 1080 + rng() * 760, rollU);
      const px = rx0 + (rx0 - 540) * 0.25 * rollU + Math.sin(t * 2.5 + i) * 18;
      const rad = (95 + rng() * 140) * (0.5 + 0.7 * spillU + 0.55 * rollU);
      const alpha = (0.18 + rng() * 0.18) * spillU * (0.6 + 0.4 * rollU);

      const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
      g.addColorStop(0, hexToRgba(PALETTE.PURE_WHITE, alpha));
      g.addColorStop(0.55, hexToRgba(PALETTE.SYSTEM_WHITE, alpha * 0.58));
      g.addColorStop(1, hexToRgba(PALETTE.SYSTEM_WHITE, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lower-frame vapor blanket supporting S22->S23 steamWipe:8f
    if (rollU > 0.05) {
      const fogGrad = ctx.createLinearGradient(0, 920, 0, H);
      fogGrad.addColorStop(0, hexToRgba(PALETTE.SYSTEM_WHITE, 0));
      fogGrad.addColorStop(0.45, hexToRgba(PALETTE.SYSTEM_WHITE, 0.42 * rollU));
      fogGrad.addColorStop(1, hexToRgba(PALETTE.PURE_WHITE, 0.8 * rollU));
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, 920, W, H - 920);
    }
  });
}

export function draw(ctx, f, env) {
  const t = env.t;
  const seed = env.seed ?? 2201;
  const { kit } = env;

  // Cadence: 1s (vapor/hatch), 2s (puddle)
  const f2 = kit.camera_fx.onTwos(f, 2);

  // Low-angle slow push-in (12% zoom) + upward tilt + held tense beat rumble (f0..f19) -> seal-break rumble (f20..f34)
  const uCam = ease(clamp01(f / (meta.frames - 1)), 'easeInOutQuad');
  let rumbleAmp = 2.4;
  if (f >= 20 && f <= 34) {
    rumbleAmp = 6.5 * (1 - (f - 20) / 14);
  } else if (f > 34) {
    rumbleAmp = 1.6;
  }
  const rumble = handheldShake(t, rumbleAmp, 14.0, seed + 31);

  const cam = {
    x: rumble.x,
    y: lerp(28, -22, uCam) + rumble.y,
    zoom: lerp(1.0, 1.12, uCam),
    dutchDeg: 0,
  };

  withLogical1080(ctx, env, () => {
    withCameraTransform(ctx, W, H, cam, () => {
      // 1. Alley background (0.4x)
      const alleyOpts = {
        width: W,
        height: H,
        view: 'establish',
        state: 'neon_rain',
        pose: 'cam_center',
        cam: { ...cam, x: cam.x * 0.4, y: cam.y * 0.4 },
        t,
        seed,
        alley: { angle: 'reverse', signs: 'kat4_cyan', neonPalette: 'cold_white', clutter: 'cables_dense', streetDepth: 'wide' },
      };
      rainAlley.drawLayer(ctx, 'sky', alleyOpts);
      rainAlley.drawLayer(ctx, 'far', alleyOpts);

      // Subtle parked transport silhouette in background
      hoverTransport.draw(ctx, {
        x: 540,
        y: 880,
        width: W,
        height: H,
        scale: 2.2,
        view: 'front',
        state: 'parked_lights_on',
        pose: 'ramp_open',
        t,
        seed,
      });

      // 2. Hatch CU (1.0x)
      drawWhiteHatchCloseUp(ctx, f, t);

      // Wet black asphalt at bottom of frame + cold light spill from open hatch
      const asphaltGrad = ctx.createLinearGradient(0, 1340, 0, H);
      asphaltGrad.addColorStop(0, PALETTE.INK_BLACK);
      asphaltGrad.addColorStop(1, PALETTE.RAIN_BG);
      ctx.fillStyle = asphaltGrad;
      ctx.fillRect(0, 1340, W, H - 1340);

      const spillU = clamp01(-hatchSlideOffset(f) / 560);
      if (spillU > 0.02) {
        withCleanCtx(ctx, () => {
          const spillGrad = ctx.createLinearGradient(540, 1340, 540, H);
          spillGrad.addColorStop(0, hexToRgba(PALETTE.SLIT_WHITE, 0.52 * spillU));
          spillGrad.addColorStop(0.55, hexToRgba(PALETTE.ROOT_CYAN_PALE, 0.24 * spillU));
          spillGrad.addColorStop(1, hexToRgba(PALETTE.SLIT_WHITE, 0));
          ctx.fillStyle = spillGrad;
          ctx.beginPath();
          ctx.moveTo(150, 1340);
          ctx.lineTo(930, 1340);
          ctx.lineTo(1080, H);
          ctx.lineTo(0, H);
          ctx.closePath();
          ctx.fill();
          drawGlow(ctx, 540, 1460, 340, PALETTE.SLIT_WHITE, 0.25 * spillU);
        });
      }

      // Puddle ripples on 2s cadence
      kit.physics.ripples(ctx, {
        x: 540,
        y: 1520,
        frame: f2,
        at: 2,
        radius: 220,
        count: 5,
        seed: seed + 7,
        color: PALETTE.SLIT_WHITE,
      });

      // 3. Continuous rain streaks from f0
      rainSystem.drawRainLayer(ctx, 'mid', { x: 0, y: 0, w: W, h: H }, {
        state: 'falling_3layer',
        pose: 'heavy',
        t,
        seed,
        cam,
      });

      // 4. Pressurized steam jets from seal edges (f5..f24) + rolling vapor (1.6x)
      drawSealBurstJets(ctx, f, t, seed);
      drawPressurizedVaporRoll(ctx, f, t, seed);

      // Foreground rain streaks across hatch & steam
      rainSystem.drawRainLayer(ctx, 'fg', { x: 0, y: 0, w: W, h: H }, {
        state: 'falling_3layer',
        pose: 'heavy',
        t,
        seed: seed + 13,
        cam,
      });
    });
  });
}
