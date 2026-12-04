/**
 * sfx.mjs — Procedural sound design for ROOT ACCESS EP01 using ffmpeg lavfi only.
 *
 * Synthesizes ambience beds and one-shot SFX as 48 kHz stereo PCM WAV files.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const SAMPLE_RATE = 48000;

function runLavfi(filterGraph, outPath) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-f',
      'lavfi',
      '-i',
      filterGraph,
      '-ar',
      String(SAMPLE_RATE),
      '-ac',
      '2',
      '-c:a',
      'pcm_s16le',
      outPath,
    ],
    { stdio: 'pipe' },
  );
}

/**
 * Ambience bed recipes: (durationSec) => ffmpeg lavfi filtergraph string.
 */
const AMBIENCE_RECIPES = {
  rain_on_tin: (d) =>
    `anoisesrc=d=${d}:c=white:r=${SAMPLE_RATE}:a=0.45,highpass=f=900,bandpass=f=2600:w=2200,tremolo=f=11:d=0.35,aecho=0.7:0.6:28|52:0.3|0.2`,

  rain_wash: (d) =>
    `anoisesrc=d=${d}:c=pink:r=${SAMPLE_RATE}:a=0.5,lowpass=f=4200,highpass=f=320,tremolo=f=4.5:d=0.22`,

  rain_muffled: (d) =>
    `anoisesrc=d=${d}:c=brown:r=${SAMPLE_RATE}:a=0.55,lowpass=f=750,highpass=f=90,tremolo=f=3.2:d=0.18`,

  city_hum: (d) =>
    `anoisesrc=d=${d}:c=brown:r=${SAMPLE_RATE}:a=0.45,lowpass=f=180,highpass=f=35`,

  shop_room_tone: (d) =>
    `anoisesrc=d=${d}:c=brown:r=${SAMPLE_RATE}:a=0.38,lowpass=f=240,highpass=f=45`,

  buzzing_tube_light: (d) =>
    `sine=f=100:d=${d}:r=${SAMPLE_RATE},tremolo=f=12:d=0.25,bandpass=f=200:w=280,volume=0.35`,

  shop_pipe_hum: (d) =>
    `sine=f=72:d=${d}:r=${SAMPLE_RATE},lowpass=f=160,tremolo=f=2.4:d=0.2,volume=0.45`,

  hover_turbine_hum: (d) =>
    `aevalsrc=exprs=(0.45*sin(2*PI*(95-12*t/4)*t)+0.25*sin(2*PI*(190-24*t/4)*t))*0.6:d=${d}:s=${SAMPLE_RATE},lowpass=f=420`,

  mechanical_ramp_down: (d) =>
    `aevalsrc=exprs=(0.5*sin(2*PI*(180-38*t)*t)+0.25*sin(2*PI*68*t))*exp(-0.25*t):d=${d}:s=${SAMPLE_RATE},lowpass=f=500`,

  sub_bass_drone: (d) =>
    `aevalsrc=exprs=(0.65*sin(2*PI*46*t)+0.35*sin(2*PI*92*t))*(0.5+0.5*sin(2*PI*0.35*t)):d=${d}:s=${SAMPLE_RATE},lowpass=f=150`,

  floodlight_hum: (d) =>
    `aevalsrc=exprs=(0.4*sin(2*PI*(220+18*t)*t)+0.25*sin(2*PI*110*t)):d=${d}:s=${SAMPLE_RATE},bandpass=f=320:w=260`,
};

/**
 * One-shot SFX recipes: { dur, filter: () => lavfi filtergraph string }.
 */
const SFX_RECIPES = {
  electric_sizzle: {
    dur: 0.45,
    filter: () =>
      `anoisesrc=d=0.45:c=white:r=${SAMPLE_RATE}:a=0.8,bandpass=f=4200:w=2800,tremolo=f=42:d=0.65,afade=t=in:st=0:d=0.02,afade=t=out:st=0.18:d=0.27`,
  },
  metallic_sizzle: {
    dur: 0.65,
    filter: () =>
      `anoisesrc=d=0.65:c=white:r=${SAMPLE_RATE}:a=0.85,bandpass=f=3600:w=2400,tremolo=f=35:d=0.7,aecho=0.8:0.7:18:0.4,afade=t=in:st=0:d=0.02,afade=t=out:st=0.3:d=0.35`,
  },
  tweezer_tick: {
    dur: 0.14,
    filter: () =>
      `aevalsrc=exprs=(sin(2*PI*2950*t)+0.6*sin(2*PI*4420*t))*exp(-38*t):d=0.14:s=${SAMPLE_RATE},highpass=f=1200`,
  },
  distant_thunder: {
    dur: 2.2,
    filter: () =>
      `anoisesrc=d=2.2:c=brown:r=${SAMPLE_RATE}:a=0.9,lowpass=f=130,afade=t=in:st=0:d=0.35,afade=t=out:st=0.8:d=1.4`,
  },
  tool_clink_muffled: {
    dur: 0.25,
    filter: () =>
      `aevalsrc=exprs=(sin(2*PI*1180*t)+0.5*sin(2*PI*1860*t))*exp(-22*t):d=0.25:s=${SAMPLE_RATE},lowpass=f=1600,aecho=0.7:0.5:35:0.3`,
  },
  electrical_hiss: {
    dur: 0.55,
    filter: () =>
      `anoisesrc=d=0.55:c=white:r=${SAMPLE_RATE}:a=0.65,bandpass=f=5200:w=2200,afade=t=in:st=0:d=0.04,afade=t=out:st=0.25:d=0.30`,
  },
  pipe_drip: {
    dur: 0.18,
    filter: () =>
      `aevalsrc=exprs=sin(2*PI*(620+980*t)*t)*exp(-28*t):d=0.18:s=${SAMPLE_RATE},aecho=0.8:0.6:65:0.35`,
  },
  iron_stand_clink: {
    dur: 0.32,
    filter: () =>
      `aevalsrc=exprs=(sin(2*PI*1420*t)+0.7*sin(2*PI*2680*t))*exp(-18*t):d=0.32:s=${SAMPLE_RATE},aecho=0.7:0.5:22:0.25`,
  },
  chip_drop_tray: {
    dur: 0.28,
    filter: () =>
      `aevalsrc=exprs=(sin(2*PI*3450*t)+0.5*sin(2*PI*5100*t))*exp(-26*t):d=0.28:s=${SAMPLE_RATE},highpass=f=1500,aecho=0.7:0.5:19:0.3`,
  },
  chip_clatter_bench: {
    dur: 0.38,
    filter: () =>
      `aevalsrc=exprs='sin(2*PI*2400*t)*exp(-24*t)+0.6*sin(2*PI*2700*(t-0.09))*exp(-28*max(0,t-0.09))*gte(t,0.09)':d=0.38:s=${SAMPLE_RATE},highpass=f=1000`,
  },
  fabric_rustle: {
    dur: 0.45,
    filter: () =>
      `anoisesrc=d=0.45:c=pink:r=${SAMPLE_RATE}:a=0.55,bandpass=f=1500:w=1100,afade=t=in:st=0:d=0.08,afade=t=out:st=0.2:d=0.25`,
  },
  steam_whisper: {
    dur: 0.9,
    filter: () =>
      `anoisesrc=d=0.9:c=pink:r=${SAMPLE_RATE}:a=0.55,bandpass=f=3200:w=1800,afade=t=in:st=0:d=0.15,afade=t=out:st=0.45:d=0.45`,
  },
  rag_wipe: {
    dur: 0.4,
    filter: () =>
      `anoisesrc=d=0.4:c=pink:r=${SAMPLE_RATE}:a=0.5,bandpass=f=1200:w=900,afade=t=in:st=0:d=0.06,afade=t=out:st=0.18:d=0.22`,
  },
  port_click: {
    dur: 0.14,
    filter: () =>
      `aevalsrc=exprs=(sin(2*PI*1950*t)+0.8*sin(2*PI*3800*t))*exp(-45*t):d=0.14:s=${SAMPLE_RATE}`,
  },
  breaker_switch: {
    dur: 0.25,
    filter: () =>
      `aevalsrc=exprs=(0.8*sin(2*PI*210*t)+0.6*sin(2*PI*1280*t))*exp(-25*t):d=0.25:s=${SAMPLE_RATE},aecho=0.7:0.5:30:0.25`,
  },
  gutter_trickle: {
    dur: 1.4,
    filter: () =>
      `anoisesrc=d=1.4:c=pink:r=${SAMPLE_RATE}:a=0.45,bandpass=f=1900:w=1200,tremolo=f=9:d=0.55,afade=t=in:st=0:d=0.2,afade=t=out:st=0.9:d=0.5`,
  },
  sub_bass_pulse: {
    dur: 1.0,
    filter: () =>
      `aevalsrc=exprs=sin(2*PI*44*t)*sin(PI*t):d=1.0:s=${SAMPLE_RATE},lowpass=f=100`,
  },
  mug_setdown: {
    dur: 0.22,
    filter: () =>
      `aevalsrc=exprs=(0.7*sin(2*PI*290*t)+0.5*sin(2*PI*760*t))*exp(-24*t):d=0.22:s=${SAMPLE_RATE}`,
  },
  transport_thud: {
    dur: 0.9,
    filter: () =>
      `aevalsrc=exprs=(0.85*sin(2*PI*(62-22*t)*t)+0.4*sin(2*PI*115*t))*exp(-3.8*t):d=0.9:s=${SAMPLE_RATE},lowpass=f=180`,
  },
  shutter_rattle: {
    dur: 0.75,
    filter: () =>
      `anoisesrc=d=0.75:c=pink:r=${SAMPLE_RATE}:a=0.75,bandpass=f=680:w=520,tremolo=f=24:d=0.85,afade=t=in:st=0:d=0.03,afade=t=out:st=0.35:d=0.4`,
  },
  hydraulic_hiss: {
    dur: 0.85,
    filter: () =>
      `anoisesrc=d=0.85:c=white:r=${SAMPLE_RATE}:a=0.65,bandpass=f=3800:w=2200,afade=t=in:st=0:d=0.05,afade=t=out:st=0.35:d=0.5`,
  },
  thruster_rain_hiss: {
    dur: 1.1,
    filter: () =>
      `anoisesrc=d=1.1:c=white:r=${SAMPLE_RATE}:a=0.6,highpass=f=2200,tremolo=f=16:d=0.4,afade=t=in:st=0:d=0.1,afade=t=out:st=0.5:d=0.6`,
  },
  turbine_whine_down: {
    dur: 1.1,
    filter: () =>
      `aevalsrc=exprs=sin(2*PI*(520-340*t)*t)*exp(-1.5*t):d=1.1:s=${SAMPLE_RATE},bandpass=f=380:w=340`,
  },
  ground_lock_klunk: {
    dur: 0.45,
    filter: () =>
      `aevalsrc=exprs=(0.9*sin(2*PI*125*t)+0.6*sin(2*PI*490*t))*exp(-14*t):d=0.45:s=${SAMPLE_RATE},aecho=0.7:0.5:35:0.3`,
  },
  light_switch_click: {
    dur: 0.14,
    filter: () =>
      `aevalsrc=exprs=(0.8*sin(2*PI*1650*t)+0.7*sin(2*PI*3300*t)+0.5*sin(2*PI*420*t))*exp(-48*t):d=0.14:s=${SAMPLE_RATE}`,
  },
  limiter_tick: {
    dur: 0.1,
    filter: () =>
      `aevalsrc=exprs=sin(2*PI*2400*t)*exp(-55*t):d=0.1:s=${SAMPLE_RATE}`,
  },
  pneumatic_ramp_hiss: {
    dur: 1.2,
    filter: () =>
      `anoisesrc=d=1.2:c=white:r=${SAMPLE_RATE}:a=0.75,bandpass=f=2800:w=2200,afade=t=in:st=0:d=0.04,afade=t=out:st=0.55:d=0.65`,
  },
  boot_stomp_splash: {
    dur: 0.36,
    filter: () =>
      `aevalsrc=exprs=(0.85*sin(2*PI*(110-45*t)*t)*exp(-16*t))+(0.4*sin(2*PI*1400*t)*exp(-22*t)):d=0.36:s=${SAMPLE_RATE}`,
  },
  baton_crackle: {
    dur: 0.45,
    filter: () =>
      `anoisesrc=d=0.45:c=white:r=${SAMPLE_RATE}:a=0.75,bandpass=f=4800:w=2600,tremolo=f=55:d=0.85,afade=t=in:st=0:d=0.02,afade=t=out:st=0.22:d=0.23`,
  },
  vocoder_bark_muffled: {
    dur: 0.55,
    filter: () =>
      `aevalsrc=exprs=(sin(2*PI*190*t)+0.6*sin(2*PI*380*t)+0.4*sin(2*PI*570*t))*(0.5+0.5*sin(2*PI*14*t)):d=0.55:s=${SAMPLE_RATE},lowpass=f=750,aecho=0.7:0.6:55:0.35,afade=t=in:st=0:d=0.04,afade=t=out:st=0.35:d=0.2`,
  },
  electronic_sweep_rise: {
    dur: 3.3,
    filter: () =>
      `aevalsrc=exprs=0.6*sin(2*PI*(160+480*(t/3.3)*(t/3.3))*t):d=3.3:s=${SAMPLE_RATE},afade=t=in:st=0:d=0.4,afade=t=out:st=3.15:d=0.15`,
  },
  beam_lock_chime: {
    dur: 0.5,
    filter: () =>
      `aevalsrc=exprs=(0.7*sin(2*PI*1760*t)+0.45*sin(2*PI*2640*t))*exp(-3.5*t):d=0.5:s=${SAMPLE_RATE},afade=t=out:st=0.44:d=0.06`,
  },
  boy_scream_jcut: {
    dur: 0.48,
    filter: () =>
      `aevalsrc=exprs=tanh(2.5*(sin(2*PI*(580+360*t-220*t*t)*t)+0.55*sin(2*PI*(1160+720*t)*t)))*0.55:d=0.48:s=${SAMPLE_RATE},bandpass=f=1350:w=1400,afade=t=in:st=0:d=0.02,afade=t=out:st=0.43:d=0.05`,
  },
};

export function renderAmbience(name, durationSec, outPath) {
  const recipe = AMBIENCE_RECIPES[name];
  if (!recipe) {
    throw new Error(`Unknown ambience recipe: "${name}"`);
  }
  const d = Math.max(0.05, Number(durationSec));
  runLavfi(recipe(d.toFixed(3)), outPath);
}

export function renderSfx(name, outPath) {
  const recipe = SFX_RECIPES[name];
  if (!recipe) {
    throw new Error(`Unknown SFX recipe: "${name}"`);
  }
  runLavfi(recipe.filter(), outPath);
  return recipe.dur;
}

export function listRecipes() {
  return {
    ambience: Object.keys(AMBIENCE_RECIPES),
    sfx: Object.keys(SFX_RECIPES),
  };
}
