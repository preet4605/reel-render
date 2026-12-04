/**
 * P0 Prop Asset: Hanging Tungsten Workshop Lamp & Brass Toggle Switch
 * (EP01 S04–S19, EP04 S05, S21, EP05 S02, S06).
 * Conforms strictly to CONTRACT.md, LOOK.md, and palette.mjs.
 */

import { PALETTE } from '../palette.mjs';
import {
  resolveOpts,
  drawGlow,
  drawSoftShadow,
  withDofBlur,
  mulberry32,
  hashSeed,
  hexToRgba,
  mixHex,
  shadeHex,
  applyFogColor,
  clamp01,
} from '../core.mjs';

const P = PALETTE;

export const META = {
  id: 'lamp_switch',
  name: 'Workshop Lamp & Brass Switch',
  category: 'props',
  priority: 'P0',
  anchor: [0.5, 0.5],
  baseSize: [230, 260],
  views: ['3/4', 'macro'],
  states: ['on_warm', 'off_dark', 'swinging'],
  poses: ['idle'],
  expressions: ['neutral'],
  defaultView: '3/4',
  defaultState: 'on_warm',
  defaultPose: 'idle',
  defaultExpression: 'neutral',
  episodes: ['EP01', 'EP04', 'EP05'],
};

function fillMinusShift(c, addPath, dx, dy, fillStyle) {
  c.save();
  c.beginPath();
  addPath(c);
  c.clip();
  c.beginPath();
  c.rect(-1e4, -1e4, 2e4, 2e4);
  c.translate(dx, dy);
  addPath(c);
  c.fillStyle = fillStyle;
  c.fill('evenodd');
  c.restore();
}

function celLayer(c, o, addPath, baseHex, shadowHex, opts = {}) {
  const L = o.light;
  const len = Math.hypot(L.keyDir[0], L.keyDir[1]) || 1;
  const kx = (L.keyDir[0] / len) * o.facing;
  const ky = L.keyDir[1] / len;
  const off = opts.off ?? 6;
  const lw = opts.lw ?? 2.8;

  c.save();
  c.beginPath();
  addPath(c);
  c.fillStyle = applyFogColor(baseHex, L);
  c.fill();

  fillMinusShift(c, addPath, kx * off, ky * off, applyFogColor(shadowHex, L));

  if (opts.hiHex) {
    fillMinusShift(
      c,
      addPath,
      -kx * off * 0.4,
      -ky * off * 0.4,
      hexToRgba(applyFogColor(opts.hiHex, L), opts.hiAlpha ?? 0.6)
    );
  }

  let rimSide = L.rimSide;
  if (o.facing === -1) {
    rimSide = rimSide === 'left' ? 'right' : rimSide === 'right' ? 'left' : rimSide;
  }
  if (rimSide !== 'none' && L.rimIntensity > 0.01 && opts.rim !== false) {
    const rCol = hexToRgba(L.rim, clamp01(L.rimIntensity * (opts.rimK ?? 0.85)));
    const rw = opts.rimW ?? 2.4;
    if (rimSide === 'left' || rimSide === 'both') fillMinusShift(c, addPath, rw, 0, rCol);
    if (rimSide === 'right' || rimSide === 'both') fillMinusShift(c, addPath, -rw, 0, rCol);
    if (rimSide === 'top') fillMinusShift(c, addPath, 0, rw, rCol);
  }

  if (lw > 0) {
    c.beginPath();
    addPath(c);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.strokeStyle = P.INK_BLACK;
    c.lineWidth = lw;
    c.stroke();
  }
  c.restore();
}

function drawBrassSwitchBox(c, o, cx, cy, s, isMacro) {
  const isOn = o.state !== 'off_dark';
  const warmCol = isOn ? P.HEAT_AMBER : P.RAIN_LIGHT;
  const bw = 64 * s;
  const bh = 96 * s;
  const bx = cx - bw * 0.5;
  const by = cy - bh * 0.5;

  c.save();
  if (!isMacro) {
    drawSoftShadow(c, cx + 4 * s, cy + bh * 0.5 + 8 * s, bw * 0.5, 8 * s, 0.4, P.INK_BLACK);
  }

  // Heavy steel junction box housing
  const boxPath = (cc) => {
    cc.roundRect(bx, by, bw, bh, 7 * s);
  };
  celLayer(c, o, boxPath, P.SHOP_STEEL, P.VAL_HOODIE_SHADOW, {
    off: 7 * s,
    lw: isMacro ? 4 : 2.8,
    hiHex: isOn ? P.HEAT_AMBER : P.SYSTEM_SILVER,
    hiAlpha: isOn ? 0.35 : 0.2,
  });

  // Inner brass faceplate
  const platePath = (cc) => {
    cc.roundRect(bx + 9 * s, by + 11 * s, bw - 18 * s, bh - 22 * s, 4 * s);
  };
  celLayer(c, o, platePath, P.COPPER_COLD, shadeHex(P.SHOP_RUST, 0.75), {
    off: 4 * s,
    lw: isMacro ? 2.8 : 2.0,
    hiHex: P.COPPER_BRIGHT,
    hiAlpha: isOn ? 0.55 : 0.22,
    rim: false,
  });

  // Corner slotted brass screws
  const screwPts = [
    [bx + 15 * s, by + 17 * s],
    [bx + bw - 15 * s, by + 17 * s],
    [bx + 15 * s, by + bh - 17 * s],
    [bx + bw - 15 * s, by + bh - 17 * s],
  ];
  for (const [sx, sy] of screwPts) {
    c.fillStyle = P.COPPER_BRIGHT;
    c.strokeStyle = P.INK_BLACK;
    c.lineWidth = 1.6 * s;
    c.beginPath();
    c.arc(sx, sy, 3.6 * s, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(sx - 2 * s, sy - 1.5 * s);
    c.lineTo(sx + 2 * s, sy + 1.5 * s);
    c.stroke();
  }

  // Center pivot collar nut
  const pivotX = cx;
  const pivotY = cy + 2 * s;
  const nutPath = (cc) => {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = pivotX + Math.cos(a) * 12 * s;
      const py = pivotY + Math.sin(a) * 12 * s;
      if (i === 0) cc.moveTo(px, py);
      else cc.lineTo(px, py);
    }
    cc.closePath();
  };
  celLayer(c, o, nutPath, P.COPPER_BRIGHT, P.COPPER_COLD, {
    off: 3 * s,
    lw: 2.2 * s,
    hiHex: P.HEAT_WHITE_HOT,
    hiAlpha: isOn ? 0.5 : 0.15,
    rim: false,
  });

  // Heavy toggle lever (UP = ON, DOWN = OFF, slight flicker in swinging)
  const leverDir = isOn ? -1 : 1;
  const tipX = pivotX + (isMacro ? 14 : 9) * s;
  const tipY = pivotY + leverDir * 28 * s;

  const leverPath = (cc) => {
    cc.moveTo(pivotX - 4 * s, pivotY);
    cc.lineTo(tipX - 6 * s, tipY);
    cc.arc(tipX, tipY, 6 * s, Math.PI, 0, leverDir < 0);
    cc.lineTo(pivotX + 4 * s, pivotY);
    cc.closePath();
  };
  celLayer(
    c,
    o,
    leverPath,
    isOn ? mixHex(P.COPPER_BRIGHT, P.HEAT_AMBER, 0.35) : P.COPPER_COLD,
    P.SHOP_RUST,
    {
      off: 3.5 * s,
      lw: 2.4 * s,
      hiHex: isOn ? P.HEAT_WHITE_HOT : P.SYSTEM_SILVER,
      hiAlpha: isOn ? 0.72 : 0.25,
      rim: false,
    }
  );

  // Pilot indicator jewel above switch
  const ledY = by + 20 * s;
  c.fillStyle = isOn ? P.HEAT_ORANGE : P.SINK_DEAD;
  c.strokeStyle = P.INK_BLACK;
  c.lineWidth = 1.6 * s;
  c.beginPath();
  c.arc(pivotX, ledY, 4.2 * s, 0, Math.PI * 2);
  c.fill();
  c.stroke();

  if (isOn) {
    drawGlow(c, pivotX, ledY, 16 * s, P.HEAT_ORANGE, 0.75);
    drawGlow(c, tipX, tipY, 22 * s, warmCol, 0.32);
  }

  // Scuffs & grime on steel casing
  const rng = mulberry32(hashSeed(o.seed, 'switch_wear'));
  c.strokeStyle = hexToRgba(P.SYSTEM_SILVER, 0.24);
  c.lineWidth = 1.1 * s;
  for (let i = 0; i < 8; i++) {
    const wx = bx + 6 * s + rng() * (bw - 12 * s);
    const wy = by + 6 * s + rng() * (bh - 12 * s);
    c.beginPath();
    c.moveTo(wx, wy);
    c.lineTo(wx + (rng() - 0.5) * 14 * s, wy + (rng() - 0.5) * 8 * s);
    c.stroke();
  }
  c.restore();
}

function drawHangingLamp(c, o, cx, topY) {
  const { state, t, seed } = o;
  const isOn = state !== 'off_dark';
  const isSwing = state === 'swinging';
  const swingAngle = isSwing ? Math.sin(t * 3.2 + (seed % 5)) * 0.24 : 0;
  const cordLen = 64;

  c.save();
  c.translate(cx, topY);
  c.rotate(swingAngle);

  // Braided cloth power cord
  c.strokeStyle = P.INK_BLACK;
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, cordLen);
  c.stroke();
  c.strokeStyle = P.SHOP_STEEL;
  c.lineWidth = 3.2;
  c.stroke();

  c.translate(0, cordLen);

  // Volumetric downward tungsten cone when lit
  if (isOn) {
    const flicker = isSwing ? 0.85 + 0.15 * Math.sin(t * 19.0) : 0.96 + 0.04 * Math.sin(t * 7.0);
    c.save();
    c.globalCompositeOperation = 'lighter';
    const cone = c.createLinearGradient(0, 26, 0, 185);
    cone.addColorStop(0, hexToRgba(P.HEAT_AMBER, 0.42 * flicker));
    cone.addColorStop(0.5, hexToRgba(P.HEAT_AMBER, 0.16 * flicker));
    cone.addColorStop(1, hexToRgba(P.HEAT_AMBER, 0));
    c.fillStyle = cone;
    c.beginPath();
    c.moveTo(-24, 24);
    c.lineTo(24, 24);
    c.lineTo(94, 185);
    c.lineTo(-94, 185);
    c.closePath();
    c.fill();
    c.restore();
  }

  // Brass socket neck
  const sockPath = (cc) => {
    cc.roundRect(-12, -4, 24, 20, 4);
  };
  celLayer(c, o, sockPath, P.COPPER_COLD, P.SHOP_RUST, {
    off: 4,
    lw: 2.6,
    hiHex: P.COPPER_BRIGHT,
    hiAlpha: 0.45,
  });

  // Rusted enamel conical shade
  const shadePath = (cc) => {
    cc.moveTo(-14, 12);
    cc.lineTo(14, 12);
    cc.quadraticCurveTo(46, 22, 54, 42);
    cc.lineTo(-54, 42);
    cc.quadraticCurveTo(-46, 22, -14, 12);
    cc.closePath();
  };
  celLayer(c, o, shadePath, P.SHOP_STEEL, P.RAIN_MID, {
    off: 8,
    lw: 3.0,
    hiHex: P.SHOP_STEEL_LIGHT,
    hiAlpha: 0.35,
  });

  // Rust patch along rim
  c.save();
  c.beginPath();
  shadePath(c);
  c.clip();
  c.fillStyle = hexToRgba(P.SHOP_RUST, 0.65);
  c.beginPath();
  c.ellipse(26, 36, 18, 7, -0.2, 0, Math.PI * 2);
  c.fill();
  // Warm underside glow reflection on inner lip
  if (isOn) {
    c.fillStyle = hexToRgba(P.HEAT_AMBER, 0.65);
    c.fillRect(-52, 36, 104, 6);
  }
  c.restore();

  // Tungsten glass bulb & filament
  const bulbPath = (cc) => {
    cc.arc(0, 46, 14, 0, Math.PI * 2);
  };
  if (isOn) {
    drawGlow(c, 0, 48, 78, P.HEAT_AMBER, 0.85);
    drawGlow(c, 0, 48, 34, P.HEAT_WHITE_HOT, 0.72);
    celLayer(c, o, bulbPath, P.HEAT_WHITE_HOT, P.HEAT_AMBER, {
      off: 4,
      lw: 2.4,
      rim: false,
    });
    // Glowing filament arc
    c.strokeStyle = P.PURE_WHITE;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-5, 42);
    c.lineTo(-2, 49);
    c.lineTo(2, 49);
    c.lineTo(5, 42);
    c.stroke();
  } else {
    celLayer(c, o, bulbPath, P.SHOP_STEEL_LIGHT, P.RAIN_MID, {
      off: 5,
      lw: 2.4,
      hiHex: P.SYSTEM_SILVER,
      hiAlpha: 0.35,
    });
  }

  // Protective wire bulb cage
  c.strokeStyle = P.INK_BLACK;
  c.lineWidth = 2.6;
  for (const rx of [-18, -6, 6, 18]) {
    c.beginPath();
    c.moveTo(rx * 1.4, 42);
    c.quadraticCurveTo(rx * 1.5, 68, 0, 74);
    c.stroke();
  }
  c.beginPath();
  c.ellipse(0, 56, 23, 6, 0, 0, Math.PI * 2);
  c.stroke();

  c.restore();
}

function drawLampAndSwitch(c, o) {
  if (o.view === 'macro') {
    c.save();
    c.fillStyle = P.RAIN_BG;
    c.fillRect(-145, -165, 290, 330);
    // Cloth cord entering top and exiting bottom
    c.strokeStyle = P.INK_BLACK;
    c.lineWidth = 14;
    c.beginPath();
    c.moveTo(0, -165);
    c.lineTo(0, 165);
    c.stroke();
    c.strokeStyle = P.SHOP_STEEL;
    c.lineWidth = 7;
    c.stroke();
    c.restore();

    drawBrassSwitchBox(c, o, 0, 4, 1.85, true);
    return;
  }

  // 3/4 composite: hanging lamp upper-left + wired brass switch lower-right
  const lampX = -26;
  const lampTopY = -120;
  const switchX = 64;
  const switchY = 48;

  // Connecting cloth power cable looping from ceiling mount down to switch box
  c.save();
  c.strokeStyle = P.INK_BLACK;
  c.lineWidth = 6.5;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(lampX, lampTopY);
  c.quadraticCurveTo(22, -120, switchX, switchY - 46);
  c.stroke();
  c.strokeStyle = P.SHOP_STEEL;
  c.lineWidth = 3;
  c.stroke();
  c.restore();

  drawHangingLamp(c, o, lampX, lampTopY);
  drawBrassSwitchBox(c, o, switchX, switchY, 0.92, false);
}

export function draw(ctx, opts = {}) {
  const o = resolveOpts(opts, META);
  if (o.scale <= 0) return;

  const prevFill = ctx.fillStyle;
  const prevStroke = ctx.strokeStyle;
  ctx.save();
  try {
    withDofBlur(ctx, o.width, o.height, o.dof, (bctx) => {
      bctx.save();
      bctx.translate(o.x, o.y);
      bctx.scale(o.scale * o.facing, o.scale);
      if (o.view === 'macro') {
        const [bw, bh] = META.baseSize;
        bctx.beginPath();
        bctx.rect(-bw * 0.64, -bh * 0.64, bw * 1.28, bh * 1.28);
        bctx.clip();
      }
      drawLampAndSwitch(bctx, o);
      bctx.restore();
    });
  } finally {
    ctx.restore();
    ctx.fillStyle = prevFill;
    ctx.strokeStyle = prevStroke;
  }
}

export function getAnchors(opts = {}) {
  const o = resolveOpts(opts, META);
  const s = o.scale;
  const tf = (lx, ly) => [o.x + lx * s * o.facing, o.y + ly * s];
  if (o.view === 'macro') {
    const dir = o.state === 'off_dark' ? 1 : -1;
    return {
      switchPivot: tf(0, 8),
      toggleTip: tf(26, 8 + dir * 52),
      bulb: tf(0, -120),
    };
  }
  const dir = o.state === 'off_dark' ? 1 : -1;
  return {
    bulb: tf(-26, -8),
    switchPivot: tf(64, 50),
    toggleTip: tf(72, 50 + dir * 26),
  };
}
