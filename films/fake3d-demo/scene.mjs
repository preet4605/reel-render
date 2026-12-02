import {
  clamp01,
  lerp,
  easeInOutQuad,
} from '../../skill/film-studio/engine/lib/widgets.mjs';
import {
  buildEnvironment,
  renderEnvironment,
  drawFigure,
  figureBillboard,
} from '../../skill/film-studio/lib/envs3d.mjs';
import {
  project,
  renderScene3D,
} from '../../skill/film-studio/lib/scene3d.mjs';
import {
  drawMist,
  drawGlow,
  bloomPass,
  drawVignette3D,
  drawLetterbox,
  drawIris,
  drawCounterHUD,
} from '../../skill/film-studio/lib/atmos3d.mjs';
import { drawCaptions } from '../../skill/film-studio/lib/captions.mjs';
import { drawFilmGrain } from '../../skill/film-studio/lib/fx2d.mjs';

// Build the three environments once at module level and reuse them every frame.
const envA = buildEnvironment('railway-platform', { seed: 3, labels: { station: 'BHULGANJ' } });
const envB = buildEnvironment('level-crossing', { seed: 2 });
const envC = buildEnvironment('haveli-corridor', { seed: 4 });

/**
 * Draw a readable figure with a subtle atmospheric halo only where the background
 * is near-black, relying on drawFigure's built-in full-body rim for edge separation.
 */
function drawReadableFigure(ctx, pxW, pxH, info, opts) {
  const {
    backlightRgb = '210, 230, 240',
    backlightAlpha = 0,
    ...figOpts
  } = opts;

  ctx.save();
  if (backlightAlpha > 0) {
    const cx = pxW * 0.5;
    const cy = pxH * 0.44;
    const r = Math.max(pxW, pxH) * 0.62;
    const grad = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    grad.addColorStop(0, `rgba(${backlightRgb}, ${backlightAlpha.toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(${backlightRgb}, ${(backlightAlpha * 0.4).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${backlightRgb}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ground contact shadow beneath feet
  const fog = clamp01(info?.fog ?? 0);
  const rx = Math.max(1, pxW * 0.44);
  const ry = Math.max(1, pxH * 0.028);
  ctx.save();
  ctx.translate(pxW * 0.5, pxH * 0.985);
  ctx.scale(1, ry / rx);
  const sGrad = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
  const sa = 0.52 * (1 - fog * 0.7);
  sGrad.addColorStop(0, `rgba(3, 4, 6, ${sa.toFixed(3)})`);
  sGrad.addColorStop(1, 'rgba(3, 4, 6, 0)');
  ctx.fillStyle = sGrad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawFigure(ctx, pxW, pxH, info, figOpts);
  ctx.restore();
}

// Add the Scene B figure directly inside envB.scene via figureBillboard so painter-sort
// places her cleanly beyond the striped boom barrier (z = barrierZ + 5.5) at real scale.
figureBillboard(envB.scene, {
  x: envB.anchors.subject.x,
  y: envB.anchors.subject.y,
  z: envB.anchors.subject.z,
  height: 1.72,
  pose: 'stand',
  garment: 'shawl',
  hair: 'long-loose',
  color: '#040a0e',
  eyes: '#ff3b3b',
  rim: envB.look.key,
  rimSide: 'left',
  fogColor: envB.look.fog,
});

let currentTime = 0;

/**
 * Draw a projected figure at a 3D world anchor {x, y, z} using real-scale height * 0.55 aspect.
 */
function drawProjectedFigure(ctx, cam, anchor, w, h, fogNear, fogFar, opts) {
  const proj = project(cam, anchor, w, h);
  if (!proj) return;
  const height = opts.height ?? 1.75;
  const pxW = height * 0.55 * proj.scale;
  const pxH = height * proj.scale;
  const sx = proj.x - pxW * 0.5;
  const sy = proj.y - pxH;
  const fogFactor = clamp01((proj.depth - fogNear) / Math.max(0.1, fogFar - fogNear));

  ctx.save();
  ctx.translate(sx, sy);
  drawReadableFigure(ctx, pxW, pxH, { depth: proj.depth, fog: fogFactor, light: 0.5, t: currentTime }, opts);
  ctx.restore();
}

function renderSceneA(ctx, w, h, t) {
  // 0..2.2 s: establish slowly pushes in; 2.2..5.0 s: push toward bench 5, capped at u=0.72
  // so on-screen figure height stays <= 0.6 of the frame height.
  const cam = t < 2.2
    ? envA.cameras.establish(t / 2.2)
    : envA.cameras.push(((t - 2.2) / 2.8) * 0.72);

  renderEnvironment(ctx, envA, cam, w, h, t);

  // At ~3.6 s tall-thin kurta man with red eyes appears at bench-5 anchor
  if (t >= 3.6) {
    const appearAlpha = clamp01((t - 3.6) / 0.16);
    ctx.save();
    ctx.globalAlpha = appearAlpha;
    drawProjectedFigure(ctx, cam, envA.anchors.subject, w, h, 4.0, 26.0, {
      height: 1.75,
      pose: 'stand',
      garment: 'kurta',
      build: 'tall-thin',
      headTilt: 0.18,
      color: '#060709',
      eyes: '#ff3b3b',
      rim: envA.look.key,
      rimSide: 'left',
      fogColor: envA.look.fog,
      backlightRgb: '205, 222, 240',
      backlightAlpha: 0.14,
    });
    ctx.restore();
  }

  // Counter HUD at top: BENCH 4 -> 5 at 3.2 s with alert=true and brief glitch
  const flipped = t >= 3.2;
  const glitch = flipped && t < 3.72 ? clamp01(1 - (t - 3.2) / 0.52) : 0;
  drawCounterHUD(ctx, w, h, {
    x: 0.5,
    y: 0.105,
    label: 'BENCH',
    value: flipped ? 5 : 4,
    alert: flipped,
    t,
    glitch,
  });
}

function renderSceneB(ctx, w, h, t) {
  const localT = t - 5.0;
  // low then establish camera
  const cam = localT < 2.5
    ? envB.cameras.low(localT / 2.5)
    : envB.cameras.establish((localT - 2.5) / 2.5);

  // Render 3D scene (includes barrier + figure behind it) and Scene B atmos pass
  // with animated letterbox progress 0->1 over 0.6 s.
  renderScene3D(ctx, envB.scene, cam, w, h, t);
  drawMist(ctx, w, h, t, {
    color: '#2c6c77',
    y: 0.51,
    height: 0.16,
    alpha: 0.42,
    speed: 0.015,
    layers: 3,
    seed: envB.seed,
  });
  drawGlow(ctx, cam, w, h, {
    pos: envB.anchors.signal,
    radius: 0.85,
    color: envB.look.accent,
    intensity: 0.85,
    t,
    flicker: 0.14,
  });
  bloomPass(ctx, w, h, { strength: 0.22, radius: 0.014 });
  drawVignette3D(ctx, w, h, { strength: 0.48, color: envB.look.shadow });

  const lbProgress = clamp01(localT / 0.6);
  drawLetterbox(ctx, w, h, { visible: 0.62, color: '#000000', progress: lbProgress });

  // Last 1.2 s: iris closes from r 0.6 to 0.18 centred on the figure's projected position
  if (localT >= 3.8) {
    const irisU = clamp01((localT - 3.8) / 1.2);
    const irisR = lerp(0.6, 0.18, easeInOutQuad(irisU));
    const subj = envB.anchors.subject;
    const proj = project(cam, { x: subj.x, y: subj.y + 1.05, z: subj.z }, w, h);
    const cx = proj ? clamp01(proj.x / w) : 0.5;
    const cy = proj ? clamp01(proj.y / h) : 0.48;
    drawIris(ctx, w, h, {
      cx,
      cy,
      r: irisR,
      feather: 0.045,
      color: '#000000',
      ring: 'rgba(168, 230, 242, 0.28)',
    });
  }

  // Brief 2-frame white-flash blip at the A->B cut
  if (localT >= 0 && localT < 0.08) {
    const flashA = 0.28 * (1 - localT / 0.08);
    ctx.save();
    ctx.fillStyle = `rgba(255, 255, 255, ${flashA.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

function renderSceneC(ctx, w, h, t) {
  const localT = t - 10.0;

  // Finish with a 0.3 s cut to near-black (14.7..15.0 s)
  if (localT >= 4.7) {
    ctx.fillStyle = '#050404';
    ctx.fillRect(0, 0, w, h);
    return;
  }

  // pov camera walking forward (handheld from preset), then reveal
  const cam = localT < 3.3
    ? envC.cameras.pov(localT / 3.3)
    : envC.cameras.reveal((localT - 3.3) / 1.7);

  renderEnvironment(ctx, envC, cam, w, h, t);

  // At ~13.4 s figure appears at far end (anchors.subject) lit by lantern glow
  if (t >= 13.4) {
    const appearAlpha = clamp01((t - 13.4) / 0.18);
    const subj = envC.anchors.subject;
    ctx.save();
    ctx.globalAlpha = appearAlpha;
    drawGlow(ctx, cam, w, h, {
      pos: { x: subj.x, y: subj.y + 1.35, z: subj.z + 0.55 },
      radius: 1.55,
      color: envC.look.key,
      intensity: 0.95,
      t,
      flicker: 0.16,
    });
    drawProjectedFigure(ctx, cam, subj, w, h, 2.0, 16.5, {
      height: 1.65,
      pose: 'stand',
      garment: 'frock',
      build: 'hunched',
      headTilt: -0.3,
      color: '#080504',
      eyes: '#ffd294',
      rim: envC.look.accent,
      rimSide: 'left',
      fogColor: envC.look.fog,
      backlightRgb: '245, 205, 130',
      backlightAlpha: 0.34,
    });
    ctx.restore();
  }
}

export const VideoClock = {
  setTime(t) {
    currentTime = Number(t) || 0;
  },
  draw(ctx, width, height, timeline) {
    const t = currentTime;
    const s = width / 1080;

    if (t < 5.0) {
      renderSceneA(ctx, width, height, t);
    } else if (t < 10.0) {
      renderSceneB(ctx, width, height, t);
    } else {
      renderSceneC(ctx, width, height, t);
    }

    drawCaptions(ctx, s, timeline, t, {
      highlight: '#e5383b',
      zoneY: [1300, 1520],
    });
    drawFilmGrain(ctx, width, height, s, t, { calm: true });
  },
};
