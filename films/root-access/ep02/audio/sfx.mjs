/**
 * sfx.mjs — Procedural sound design for ROOT ACCESS EP02 using ffmpeg lavfi only.
 *
 * Synthesizes ambience beds and one-shot SFX as 48 kHz stereo PCM WAV files.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const SAMPLE_RATE = 48000;

function deterministicSeed(key) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h % 2147483646) + 1;
}

function seedFilterGraph(name, filterGraph) {
  let idx = 0;
  return filterGraph.replace(/(anoisesrc=[^,;\[]+)/g, (match) => {
    if (/(^|:)seed=/.test(match)) return match;
    const seed = deterministicSeed(`${name}#${idx++}`);
    return `${match}:seed=${seed}`;
  });
}

function runLavfi(filterGraph, outPath) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  execFileSync(
    'timeout',
    [
      '300',
      'ffmpeg',
      '-y',
      '-nostdin',
      '-threads',
      '1',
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
      'pcm_s24le',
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

  inquisition_transport_approach: (d) =>
    `aevalsrc=exprs='(0.50*sin(2*PI*(40+18*pow(t/${d},1.3))*t)+0.28*sin(2*PI*(40.7+18.3*pow(t/${d},1.3))*t)+0.24*sin(2*PI*2*(40+18*pow(t/${d},1.3))*t)+0.14*sin(2*PI*3*(40+18*pow(t/${d},1.3))*t)+0.22*sin(2*PI*(135+95*pow(t/${d},1.4))*t)+0.12*sin(2*PI*2*(135+95*pow(t/${d},1.4))*t))*(0.12+0.48*min(1,pow(t/5.6,1.3))+0.40*max(0,(t-9.8)/0.6))':d=${d}:s=${SAMPLE_RATE}[eng];anoisesrc=d=${d}:c=brown:r=${SAMPLE_RATE}:a=0.65,lowpass=f=520,tremolo=f=18:d=0.28,volume='0.14+0.46*min(1,pow(t/5.6,1.3))+0.40*max(0,(t-9.8)/0.6)':eval=frame[rum];[eng][rum]amix=inputs=2:duration=first:normalize=0,lowpass=f=650,equalizer=f=440:t=q:w=1.8:g=3.5,afade=t=in:st=0:d=0.15`,

  mechanical_ramp_down: (d) =>
    `aevalsrc=exprs=(0.5*sin(2*PI*(180-38*t)*t)+0.25*sin(2*PI*68*t))*exp(-0.25*t):d=${d}:s=${SAMPLE_RATE},lowpass=f=500`,

  sub_bass_drone: (d) =>
    `aevalsrc=exprs=(0.65*sin(2*PI*46*t)+0.35*sin(2*PI*92*t))*(0.5+0.5*sin(2*PI*0.35*t)):d=${d}:s=${SAMPLE_RATE},lowpass=f=150`,

  floodlight_hum: (d) =>
    `aevalsrc=exprs=(0.4*sin(2*PI*(220+18*t)*t)+0.25*sin(2*PI*110*t)):d=${d}:s=${SAMPLE_RATE},bandpass=f=320:w=260`,

  vents: (d) =>
    `anoisesrc=d=${d}:c=pink:r=${SAMPLE_RATE}:a=0.4,bandpass=f=420:w=300,tremolo=f=6:d=0.15`,

  billboard_pa: (d) =>
    `anoisesrc=d=${d}:c=pink:r=${SAMPLE_RATE}:a=0.35,bandpass=f=900:w=700,tremolo=f=4.2:d=0.5,aecho=0.7:0.5:85|140:0.35|0.25`,

  overclock_whine: (d) =>
    `aevalsrc=exprs=(0.45*sin(2*PI*(900+2300*(t/${d}))*t)+0.35*sin(2*PI*45*t)*sin(2*PI*3800*t)):d=${d}:s=${SAMPLE_RATE},bandpass=f=2200:w=2600`,

  iden_motif: (d) =>
    `aevalsrc=exprs=(0.55*sin(2*PI*146.8*t)+0.45*sin(2*PI*220*t))*(0.5+0.5*sin(2*PI*0.5*t)):d=${d}:s=${SAMPLE_RATE},lowpass=f=1200`,

  val_motif: (d) =>
    `aevalsrc=exprs='(0.55*sin(2*PI*55*t)+0.32*sin(2*PI*220*t)*exp(-1.4*mod(t,2.4))+0.25*sin(2*PI*261.6*t)*exp(-1.6*mod(max(0,t-1.2),2.4))*gte(t,1.2))':d=${d}:s=${SAMPLE_RATE},lowpass=f=1600`,

  val_motif_sustained: (d) =>
    `aevalsrc=exprs=(0.40*sin(2*PI*55*t)+0.45*sin(2*PI*220*t)):d=${d}:s=${SAMPLE_RATE},lowpass=f=1200`,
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
  eye_ring_flicker: {
    dur: 0.06,
    filter: () =>
      `aevalsrc=exprs=0.6*sin(2*PI*1800*t)*exp(-40*t):d=0.06:s=${SAMPLE_RATE}`,
  },
  hud_blink_tick: {
    dur: 0.08,
    filter: () =>
      `aevalsrc=exprs=0.7*sin(2*PI*3200*t)*exp(-60*t):d=0.08:s=${SAMPLE_RATE}`,
  },
  title_sting: {
    dur: 1.8,
    filter: () =>
      `aevalsrc=exprs=(0.65*sin(2*PI*55*t)*exp(-2.2*t)+0.35*sin(2*PI*220*t)*exp(-1.8*t)+0.25*sin(2*PI*330*t)*exp(-2.4*t)+0.15*sin(2*PI*660*t)*exp(-3.5*t)):d=1.8:s=${SAMPLE_RATE},afade=t=in:st=0:d=0.015,afade=t=out:st=1.4:d=0.4`,
  },
  reverse_swell_title: {
    dur: 0.6,
    filter: () =>
      `aevalsrc=exprs=(0.45*sin(2*PI*220*t)+0.30*sin(2*PI*440*t))*exp(4*(t-0.60)):d=0.60:s=${SAMPLE_RATE},afade=t=in:st=0:d=0.04`,
  },
  breath_exhale: {
    dur: 0.28,
    filter: () =>
      `anoisesrc=d=0.28:c=pink:r=${SAMPLE_RATE}:a=0.55,bandpass=f=1300:w=900,afade=t=in:st=0:d=0.05,afade=t=out:st=0.10:d=0.18`,
  },
  breath_inhale_sharp: {
    dur: 0.22,
    filter: () =>
      `anoisesrc=d=0.22:c=pink:r=${SAMPLE_RATE}:a=0.65,bandpass=f=1900:w=1100,afade=t=in:st=0:d=0.02,afade=t=out:st=0.12:d=0.10`,
  },
  breath_laugh_tired: {
    dur: 0.35,
    filter: () =>
      `anoisesrc=d=0.35:c=pink:r=${SAMPLE_RATE}:a=0.50,bandpass=f=1100:w=700,tremolo=f=14:d=0.65,afade=t=in:st=0:d=0.03,afade=t=out:st=0.15:d=0.20`,
  },
  swallow_tight: {
    dur: 0.16,
    filter: () =>
      `aevalsrc=exprs=0.6*sin(2*PI*(240-110*t)*t)*exp(-24*t):d=0.16:s=${SAMPLE_RATE},lowpass=f=800`,
  },
  mug_slide_metal: {
    dur: 0.53,
    filter: () =>
      `anoisesrc=d=0.53:c=pink:r=${SAMPLE_RATE}:a=0.65,bandpass=f=1450:w=900,aecho=0.6:0.4:12:0.2,afade=t=in:st=0:d=0.04,afade=t=out:st=0.38:d=0.15`,
  },
  radio_squelch: {
    dur: 0.12,
    filter: () =>
      `anoisesrc=d=0.12:c=white:r=${SAMPLE_RATE}:a=0.55,bandpass=f=2400:w=1600,afade=t=in:st=0:d=0.01,afade=t=out:st=0.07:d=0.05`,
  },
  baton_charge_up: {
    dur: 0.55,
    filter: () =>
      `aevalsrc=exprs=(0.5*sin(2*PI*(180+740*t)*t)+0.25*sin(2*PI*360*t))*(0.5+0.5*sin(2*PI*55*t)):d=0.55:s=${SAMPLE_RATE},bandpass=f=1800:w=2400,afade=t=in:st=0:d=0.03,afade=t=out:st=0.38:d=0.17`,
  },
  overclock_crackle: {
    dur: 1.2,
    filter: () =>
      `aevalsrc=exprs=(0.45*sin(2*PI*(900+2300*(t/1.2))*t)+0.35*sin(2*PI*45*t)*sin(2*PI*3800*t)):d=1.20:s=${SAMPLE_RATE},bandpass=f=2200:w=2600,afade=t=in:st=0:d=0.08,afade=t=out:st=0.90:d=0.30`,
  },
  ui_port_scan: {
    dur: 0.5,
    filter: () =>
      `aevalsrc=exprs='sin(2*PI*(1200+400*floor(mod(t*16,4)))*t)*lt(mod(t,0.0625),0.025)':d=0.50:s=${SAMPLE_RATE}`,
  },
  ui_delete_tick: {
    dur: 0.8,
    filter: () =>
      `aevalsrc=exprs='sin(2*PI*(1400+180*floor(t*10))*t)*exp(-45*mod(t,0.1))':d=0.80:s=${SAMPLE_RATE}`,
  },
  ui_armed_pulse: {
    dur: 0.35,
    filter: () =>
      `aevalsrc=exprs='(0.6*sin(2*PI*880*t)*lt(mod(t,0.16),0.07)+0.4*sin(2*PI*440*t))':d=0.35:s=${SAMPLE_RATE},afade=t=out:st=0.25:d=0.10`,
  },
  ui_error_buzz: {
    dur: 0.3,
    filter: () =>
      `aevalsrc=exprs=tanh(2.2*(sin(2*PI*140*t)+0.7*sin(2*PI*210*t)))*0.5:d=0.30:s=${SAMPLE_RATE},bandpass=f=350:w=400,afade=t=out:st=0.20:d=0.10`,
  },
  gravity_whomp: {
    dur: 0.75,
    filter: () =>
      `aevalsrc=exprs=(0.9*sin(2*PI*(78-46*t)*t)+0.35*sin(2*PI*36*t))*exp(-3.2*t):d=0.75:s=${SAMPLE_RATE},lowpass=f=120,afade=t=in:st=0:d=0.015`,
  },
  // EP01 outro: one deep physical logo impact (sub sweep + low noise thump + short
  // lowpassed echo tail). No tonal/high partials — the user asked to remove "ting ting".
  outro_logo_boom: {
    dur: 1.6,
    filter: () =>
      `aevalsrc=exprs='(0.85*sin(2*PI*(72-42*t)*t)+0.30*sin(2*PI*34*t))*exp(-2.6*t)*(1-exp(-28*t))':d=1.6:s=${SAMPLE_RATE}[sub];anoisesrc=d=0.28:c=brown:r=${SAMPLE_RATE}:a=0.7,lowpass=f=300,afade=t=out:st=0.02:d=0.26[hit];[sub][hit]amix=inputs=2:duration=first:normalize=0,lowpass=f=160,aecho=0.8:0.85:85|170:0.30|0.18,afade=t=in:st=0:d=0.01,afade=t=out:st=1.15:d=0.45`,
  },
  puddles_press_flat: {
    dur: 0.55,
    filter: () =>
      `anoisesrc=d=0.55:c=pink:r=${SAMPLE_RATE}:a=0.7,bandpass=f=650:w=550,aecho=0.8:0.5:14:0.2,afade=t=in:st=0:d=0.03,afade=t=out:st=0.22:d=0.33`,
  },
  iden_heavy_step: {
    dur: 0.32,
    filter: () =>
      `aevalsrc=exprs=(0.85*sin(2*PI*(95-53*t)*t)*exp(-14*t)+0.4*sin(2*PI*1600*t)*exp(-42*t)):d=0.32:s=${SAMPLE_RATE},lowpass=f=2200`,
  },
  helmet_servo: {
    dur: 0.35,
    filter: () =>
      `aevalsrc=exprs='(0.45*sin(2*PI*(280+160*t)*t)*(1-exp(-20*t))+0.5*sin(2*PI*2200*max(0,t-0.22))*exp(-45*max(0,t-0.22))*gte(t,0.22))':d=0.35:s=${SAMPLE_RATE},bandpass=f=900:w=1400`,
  },
  floodlight_sweep_whine: {
    dur: 0.9,
    filter: () =>
      `aevalsrc=exprs=0.45*sin(2*PI*(260+140*t)*t)*(1-exp(-15*t)):d=0.90:s=${SAMPLE_RATE},bandpass=f=420:w=360,afade=t=out:st=0.65:d=0.25`,
  },
  white_hot_flare: {
    dur: 0.067,
    filter: () =>
      `anoisesrc=d=0.067:c=white:r=${SAMPLE_RATE}:a=0.85,highpass=f=800,afade=t=out:st=0.02:d=0.047`,
  },
  cloth_sleeve_slide: {
    dur: 0.35,
    filter: () =>
      `anoisesrc=d=0.35:c=pink:r=${SAMPLE_RATE}:a=0.45,bandpass=f=1100:w=800,afade=t=in:st=0:d=0.06,afade=t=out:st=0.18:d=0.17`,
  },
  val_heartbeat: {
    dur: 0.9,
    filter: () =>
      `aevalsrc=exprs='(0.8*sin(2*PI*48*t)*exp(-14*t)+0.55*sin(2*PI*42*max(0,t-0.24))*exp(-16*max(0,t-0.24))*gte(t,0.24))':d=0.90:s=${SAMPLE_RATE},lowpass=f=110`,
  },
  spike_case_unlatch: {
    dur: 0.35,
    filter: () =>
      `aevalsrc=exprs='(0.85*sin(2*PI*1600*t)*exp(-42*t)+0.65*sin(2*PI*3400*max(0,t-0.08))*exp(-32*max(0,t-0.08))*gte(t,0.08))':d=0.35:s=${SAMPLE_RATE},aecho=0.6:0.4:16:0.2`,
  },
  cyan_circuit_ignition: {
    dur: 0.85,
    filter: () =>
      `aevalsrc=exprs='(0.55*sin(2*PI*(180+1420*t*t)*t)+0.25*sin(2*PI*2640*t)*gte(mod(t,0.06),0.045)+0.3*sin(2*PI*3520*t)*exp(-4*t))':d=0.85:s=${SAMPLE_RATE},highpass=f=120,afade=t=in:st=0:d=0.02,afade=t=out:st=0.55:d=0.30`,
  },
  val_step_puddle: {
    dur: 0.45,
    filter: () =>
      `aevalsrc=exprs=(0.85*sin(2*PI*(90-40*t)*t)*exp(-14*t))+(0.45*sin(2*PI*1250*t)*exp(-18*t)):d=0.45:s=${SAMPLE_RATE},afade=t=out:st=0.25:d=0.20`,
  },
  whip_pan_whoosh: {
    dur: 0.24,
    filter: () =>
      `anoisesrc=d=0.24:c=pink:r=${SAMPLE_RATE}:a=0.75,bandpass=f=800:w=1200,afade=t=in:st=0:d=0.04,afade=t=out:st=0.12:d=0.12`,
  },
  smash_cut_riser: {
    dur: 1.2,
    filter: () =>
      `aevalsrc=exprs=0.65*sin(2*PI*(140+620*(t/1.2)*(t/1.2))*t):d=1.20:s=${SAMPLE_RATE},afade=t=in:st=0:d=0.25`,
  },
  flash_frame_hit: {
    dur: 0.1,
    filter: () =>
      `aevalsrc=exprs=(0.9*sin(2*PI*62*t)*exp(-25*t)+0.5*sin(2*PI*2100*t)*exp(-65*t)):d=0.10:s=${SAMPLE_RATE}`,
  },
  // EP02_v2 procedural SFX recipes
  grate_electric_surge: {
    dur: 1.4,
    filter: () =>
      `aevalsrc=exprs='(0.70*sin(2*PI*(110+420*t)*t)*exp(-1.8*t)+0.45*sin(2*PI*58*t)*(1-exp(-25*t)))':d=1.4:s=${SAMPLE_RATE}[sub];anoisesrc=d=1.4:c=white:r=${SAMPLE_RATE}:a=0.75,bandpass=f=3400:w=2800,tremolo=f=48:d=0.75,afade=t=in:st=0:d=0.02,afade=t=out:st=0.75:d=0.65[arc];[sub][arc]amix=inputs=2:duration=first:normalize=0,afade=t=out:st=1.05:d=0.35`,
  },
  puddle_electrocute: {
    dur: 1.6,
    filter: () =>
      `anoisesrc=d=1.6:c=white:r=${SAMPLE_RATE}:a=0.80,bandpass=f=3900:w=3000,tremolo=f=56:d=0.85,aecho=0.75:0.65:22|45:0.35|0.22,afade=t=in:st=0:d=0.03,afade=t=out:st=0.95:d=0.65`,
  },
  streetlight_blowout: {
    dur: 0.48,
    filter: () =>
      `aevalsrc=exprs='(0.80*sin(2*PI*(145-95*t)*t)*exp(-11*t)+0.55*sin(2*PI*2850*t)*exp(-38*t))':d=0.48:s=${SAMPLE_RATE}[pop];anoisesrc=d=0.35:c=white:r=${SAMPLE_RATE}:a=0.65,highpass=f=1800,afade=t=out:st=0.06:d=0.29[spark];[pop][spark]amix=inputs=2:duration=first:normalize=0`,
  },
  sudo_kill_shatter: {
    dur: 1.1,
    filter: () =>
      `aevalsrc=exprs='(0.75*sin(2*PI*(95-52*t)*t)*exp(-5.5*t)+0.55*sin(2*PI*2420*t)*exp(-24*t)+0.45*sin(2*PI*4180*t)*exp(-30*t))':d=1.1:s=${SAMPLE_RATE}[hit];anoisesrc=d=0.85:c=white:r=${SAMPLE_RATE}:a=0.75,highpass=f=2200,aecho=0.8:0.7:16|34:0.45|0.25,afade=t=out:st=0.35:d=0.50[glass];[hit][glass]amix=inputs=2:duration=first:normalize=0`,
  },
  port_timer_beep: {
    dur: 0.14,
    filter: () =>
      `aevalsrc=exprs='(0.70*sin(2*PI*1980*t)+0.35*sin(2*PI*3960*t))*exp(-32*t)':d=0.14:s=${SAMPLE_RATE}`,
  },
  gravity_rain_freeze: {
    dur: 1.8,
    filter: () =>
      `aevalsrc=exprs='(0.75*sin(2*PI*(68-28*min(1,t/1.2))*t)+0.35*sin(2*PI*136*t))*(0.6+0.4*sin(2*PI*14*t))':d=1.8:s=${SAMPLE_RATE},lowpass=f=260,afade=t=in:st=0:d=0.08,afade=t=out:st=1.35:d=0.45`,
  },
  gravity_rain_reverse: {
    dur: 2.2,
    filter: () =>
      `anoisesrc=d=2.2:c=pink:r=${SAMPLE_RATE}:a=0.75,bandpass=f=2600:w=2200,tremolo=f=9:d=0.30,afade=t=in:st=0:d=0.45,afade=t=out:st=1.75:d=0.45[air];aevalsrc=exprs='0.50*sin(2*PI*(55+180*(t/2.2)*(t/2.2))*t)':d=2.2:s=${SAMPLE_RATE},lowpass=f=420,afade=t=in:st=0:d=0.25[sub];[air][sub]amix=inputs=2:duration=first:normalize=0`,
  },
  nosebleed_drip: {
    dur: 0.22,
    filter: () =>
      `aevalsrc=exprs='sin(2*PI*(480+760*t)*t)*exp(-26*t)':d=0.22:s=${SAMPLE_RATE},lowpass=f=1800,aecho=0.7:0.5:48:0.25`,
  },
  tablet_power_off: {
    dur: 0.24,
    filter: () =>
      `aevalsrc=exprs='(0.75*sin(2*PI*(1520-980*t)*t)*exp(-20*t)+0.55*sin(2*PI*2900*t)*exp(-52*t))':d=0.24:s=${SAMPLE_RATE}`,
  },
  kael_choke_cough: {
    dur: 0.36,
    filter: () =>
      `anoisesrc=d=0.36:c=pink:r=${SAMPLE_RATE}:a=0.70,bandpass=f=950:w=750,tremolo=f=22:d=0.70,afade=t=in:st=0:d=0.02,afade=t=out:st=0.16:d=0.20`,
  },
  kael_whimper: {
    dur: 0.42,
    filter: () =>
      `aevalsrc=exprs='0.40*sin(2*PI*(340-65*t)*t)*sin(PI*t/0.42)':d=0.42:s=${SAMPLE_RATE},bandpass=f=520:w=420[tone];anoisesrc=d=0.42:c=pink:r=${SAMPLE_RATE}:a=0.35,bandpass=f=1400:w=900,afade=t=in:st=0:d=0.06,afade=t=out:st=0.22:d=0.20[air];[tone][air]amix=inputs=2:duration=first:normalize=0`,
  },
  grunt_drop_splash: {
    dur: 0.65,
    filter: () =>
      `aevalsrc=exprs='0.90*sin(2*PI*(82-38*t)*t)*exp(-9*t)':d=0.65:s=${SAMPLE_RATE},lowpass=f=180[thud];anoisesrc=d=0.55:c=pink:r=${SAMPLE_RATE}:a=0.75,bandpass=f=1550:w=1350,afade=t=in:st=0:d=0.02,afade=t=out:st=0.18:d=0.37[splash];[thud][splash]amix=inputs=2:duration=first:normalize=0`,
  },
  transport_ramp_boots: {
    dur: 0.85,
    filter: () =>
      `aevalsrc=exprs='(0.75*sin(2*PI*115*t)*exp(-18*t)+0.65*sin(2*PI*125*max(0,t-0.22))*exp(-18*max(0,t-0.22))*gte(t,0.22)+0.60*sin(2*PI*110*max(0,t-0.46))*exp(-18*max(0,t-0.46))*gte(t,0.46))':d=0.85:s=${SAMPLE_RATE},aecho=0.7:0.5:38:0.25`,
  },
};

// Breath/effort cue aliases (EP02_SFX_B01..EP02_SFX_B10) mapped to procedural recipes
const BREATH_CUE_MAP = {
  EP02_SFX_B01: 'breath_inhale_sharp',
  EP02_SFX_B02: 'breath_exhale',
  EP02_SFX_B03: 'breath_inhale_sharp',
  EP02_SFX_B04: 'breath_inhale_sharp',
  EP02_SFX_B05: 'breath_exhale',
  EP02_SFX_B06: 'breath_exhale',
  EP02_SFX_B07: 'swallow_tight',
  EP02_SFX_B08: 'rag_wipe',
  EP02_SFX_B09: 'breath_inhale_sharp',
  EP02_SFX_B10: 'breath_inhale_sharp',
};
for (const [cueId, baseName] of Object.entries(BREATH_CUE_MAP)) {
  SFX_RECIPES[cueId] = SFX_RECIPES[baseName];
}

export function renderAmbience(name, durationSec, outPath) {
  const recipe = AMBIENCE_RECIPES[name];
  if (!recipe) {
    throw new Error(`Unknown ambience recipe: "${name}"`);
  }
  const d = Math.max(0.05, Number(durationSec));
  runLavfi(seedFilterGraph(`ambience:${name}`, recipe(d.toFixed(3))), outPath);
}

export function renderSfx(name, outPath) {
  const recipe = SFX_RECIPES[name];
  if (!recipe) {
    throw new Error(`Unknown SFX recipe: "${name}"`);
  }
  runLavfi(seedFilterGraph(`sfx:${name}`, recipe.filter()), outPath);
  return recipe.dur;
}

export function listRecipes() {
  return {
    ambience: Object.keys(AMBIENCE_RECIPES),
    sfx: Object.keys(SFX_RECIPES),
  };
}
