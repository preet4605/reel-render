/**
 * S03 (4.0–7.0 s) — EWS · crane-down
 * The Cut at night under diagonal rain: towering white Clean Zone spires vanish into upper fog
 * as the camera cranes swiftly down past rust tenements, cyan/magenta billboard spill, and
 * sagging cables—settling cleanly onto the "वाल — रिपेयर" sign above Val's corrugated awning
 * as warm tungsten light bleeds from beneath the half-drawn shutter.
 * Title card "The Cut" in center-top safe zone.
 */

import { PALETTE } from '../../assets/palette.mjs';
import * as rainAlley from '../../assets/envs/rain_alley.mjs';
import { renderFrame } from '../../scene.mjs';
import { drawTitleOverlay } from '../lib/captions.mjs';

export const meta = {
  id: 'S03',
  start: 4.0,
  dur: 3.0,
  desc: 'EWS crane-down: rain alley at night, spires in fog, settle on "वाल — रिपेयर" sign.',
  captions: [],
  sfx: ['heavy rain wash on corrugated tin awning', 'distant low city hum', 'muffled metal tool clink (J-cut)'],
  vo: [],
};

const SHUTTER_SHAFT = {
  x0: 2.52,
  z0: 7.55,
  x1: 2.52,
  z1: 11.15,
  yTop: 1.54,
  tx0: -0.35,
  tz0: 7.35,
  tx1: -0.2,
  tz1: 11.45,
  tyBot: 0,
  color: PALETTE.HEAT_AMBER,
  intensity: 0.30,
  flicker: 2.9,
  rainCount: 68,
};

export function render(ctx, localT, frameIdx, env) {
  const width = env?.width ?? 1080;
  const height = env?.height ?? 1920;
  const fps = env?.fps ?? 30;

  const shotSpec = {
    mode: 'perspective',
    width,
    height,
    fps,
    seed: 303,
    startTime: 0,
    env: rainAlley,
    envState: 'neon_rain',
    camera: [
      {
        t: 0.0,
        x: -0.45,
        y: 6.55,
        z: -1.8,
        yawDeg: 2.0,
        pitchDeg: -22.5,
        zoom: 1.0,
        shakeAmp: 0,
      },
      {
        t: 3.0,
        x: -0.95,
        y: 2.25,
        z: 3.35,
        yawDeg: 19.5,
        pitchDeg: 4.0,
        zoom: 1.12,
        shakeAmp: 0,
        ease: 'easeInOutCubic',
      },
    ],
    lightShafts: [SHUTTER_SHAFT],
    fgDof: 0.58,
    rain: {
      state: 'falling_3layer',
      pose: 'normal',
      density: 1.15,
      wind: 0.14,
      fgDof: 0.36,
    },
    // Grade is applied centrally by render_ep01.mjs
    grade: {
      vignette: 0,
      grain: 0,
      aberration: 0,
    },
  };

  renderFrame(ctx, shotSpec, frameIdx, { width, height, fps, t: localT });

  drawTitleOverlay(
    ctx,
    {
      mode: 'top_safe',
      title: 'The Cut',
      subtitle: 'EPISODE 01 · BASE CLOCK',
      start: 0.35,
      end: 2.65,
      fadeIn: 0.35,
      fadeOut: 0.35,
    },
    localT,
    env,
  );
}
