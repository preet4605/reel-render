/**
 * shots/index.mjs — Ordered shot registry for ROOT ACCESS – EP02 v2 (DELETE)
 * (106.0 s = 3,180 frames @ 30 fps: 28 shots S01–S27 = 2,940 f + S28 Outro = 240 f).
 *
 * Auto-discovers s01.mjs..s28.mjs via dynamic import() so parallel builders
 * never edit this file. Missing shots fall back to drawMissingShotSlate().
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { drawMissingShotSlate } from '../lib/captions.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const EP02_FPS = 30;
export const EP02_MAIN_FRAMES = 2940;
export const EP02_END_CARD_FRAMES = 240;
export const EP02_SHOT_TOTAL_FRAMES = 3180;
export const EP02_STATED_TOTAL_FRAMES = 3180;
export const EP02_MAIN_SEC = EP02_MAIN_FRAMES / EP02_FPS;             // 98.0 s
export const EP02_END_CARD_SEC = EP02_END_CARD_FRAMES / EP02_FPS;     // 8.0 s
export const EP02_SHOT_TOTAL_SEC = EP02_SHOT_TOTAL_FRAMES / EP02_FPS; // 106.0 s
export const EP02_TOTAL_SEC = EP02_STATED_TOTAL_FRAMES / EP02_FPS;    // 106.0 s

export const EP02_META = Object.freeze({
  episode: 'EP02',
  title: 'DELETE',
  hinglishTitle: 'Delete',
  fps: EP02_FPS,
  shotCount: 28,
  mainFrames: EP02_MAIN_FRAMES,
  outroFrames: EP02_END_CARD_FRAMES,
  totalFrames: EP02_STATED_TOTAL_FRAMES,
  totalSec: EP02_TOTAL_SEC,
  width: 1080,
  height: 1920,
});

/**
 * Authoritative 28-shot schedule from films/root-access/script/EP02_v2.md.
 * S01–S27 = 2,940 f (98.0 s); S28 Outro = 240 f (8.0 s); Total = 3,180 f (106.0 s @ 30 fps).
 */
export const EP02_SHOT_TABLE = Object.freeze([
  // SCENE 1 — Hook & The Standoff (0:00.0–0:16.0 · S01–S06 · 480 f)
  { id: 'S01', startFrame: 0,    frames: 45,  shotSize: 'Macro ECU',          title: "Kael's Burning Port Hook",              satsuei: 'root_ignition', transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S02', startFrame: 45,   frames: 45,  shotSize: 'ECU',                title: "Val's Sparking Copper Spike",           satsuei: 'root_ignition', transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S03', startFrame: 90,   frames: 105, shotSize: 'WS',                 title: '180° Rain Alley Standoff',              satsuei: 'alley_rain',    transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S04', startFrame: 195,  frames: 105, shotSize: 'MCU',                title: "Iden's Tablet Alert & Silent Signal",   satsuei: 'iden_reveal',   transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S05', startFrame: 300,  frames: 90,  shotSize: 'MWS',                title: 'Lead Grunts Charge',                    satsuei: 'alley_rain',    transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S06', startFrame: 390,  frames: 90,  shotSize: 'MCU',                title: 'Hoisted Kael Panics',                   satsuei: 'alley_rain',    transitionIn: 'hardCut',         transitionOut: 'hardCut' },

  // SCENE 2 — Undervolt Action (0:16.0–0:48.0 · S07–S14 · 960 f)
  { id: 'S07', startFrame: 480,  frames: 120, shotSize: 'MS',                 title: 'Speed-Ramped Baton Swing & Duck',       satsuei: 'alley_rain',    transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S08', startFrame: 600,  frames: 120, shotSize: 'Macro CU',           title: 'Spike Into Flood Grate',                satsuei: 'root_ignition', transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S09', startFrame: 720,  frames: 120, shotSize: 'WS Top-Down',        title: 'Cyan Puddle-Web',                       satsuei: 'root_ignition', transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S10', startFrame: 840,  frames: 120, shotSize: 'MWS',                title: 'Grunts Short Out & Drop Kael',          satsuei: 'alley_rain',    transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S11', startFrame: 960,  frames: 120, shotSize: 'MWS',                title: 'Rear Grunt Jolted & Block Blows Black', satsuei: 'alley_rain',    transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S12', startFrame: 1080, frames: 120, shotSize: 'WS',                 title: "Surge Bends Around Iden's Dry Circle",  satsuei: 'iden_reveal',   transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S13', startFrame: 1200, frames: 120, shotSize: 'MS',                 title: 'Val Slides Through Puddles to Kael',    satsuei: 'alley_rain',    transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S14', startFrame: 1320, frames: 120, shotSize: 'CU',                 title: 'Kael at 94%',                           satsuei: 'root_ignition', transitionIn: 'hardCut',         transitionOut: 'hardCut' },

  // SCENE 3 — Climax: sudo kill -9 (0:48.0–1:10.0 · S15–S20 · 660 f)
  { id: 'S15', startFrame: 1440, frames: 105, shotSize: 'Macro',              title: "Bare Fingers Clamp Kael's Port",        satsuei: 'root_ignition', transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S16', startFrame: 1545, frames: 135, shotSize: 'ECU -> Snap Zoom',   title: 'sudo kill -9',                          satsuei: 'root_ignition', transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S17', startFrame: 1680, frames: 105, shotSize: 'HUD Splice & Macro', title: 'DELETE Shatters',                       satsuei: 'root_ignition', transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S18', startFrame: 1785, frames: 90,  shotSize: 'ECU',                title: 'Val 39.0°C & Nosebleed',                satsuei: 'alley_rain',    transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S19', startFrame: 1875, frames: 120, shotSize: 'MCU',                title: "Iden's Calm Shock",                     satsuei: 'iden_reveal',   transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S20', startFrame: 1995, frames: 105, shotSize: 'WS',                 title: 'Val Wipes Nosebleed & 2.5 s Rain Silence', satsuei: 'alley_rain', transitionIn: 'hardCut',         transitionOut: 'hardCut' },

  // SCENE 4 — Cliffhanger: Two-Hour Clock & Upward Rain (1:10.0–1:38.0 · S21–S27 · 840 f)
  { id: 'S21', startFrame: 2100, frames: 120, shotSize: 'Macro',              title: '02:00:00 -> 01:59:59',                  satsuei: 'root_ignition', transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S22', startFrame: 2220, frames: 105, shotSize: 'CU',                 title: 'Kael Gasps & Looks Up',                 satsuei: 'alley_rain',    transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S23', startFrame: 2325, frames: 105, shotSize: 'MS',                 title: 'Val Clocks Timer & Iden',               satsuei: 'alley_rain',    transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S24', startFrame: 2430, frames: 105, shotSize: 'MCU',                title: 'Iden Clicks Tablet Off & Steps Forward', satsuei: 'iden_reveal',  transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S25', startFrame: 2535, frames: 135, shotSize: 'Macro',              title: 'Open White Palm & gravity_distortion',  satsuei: 'iden_reveal',   transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S26', startFrame: 2670, frames: 135, shotSize: 'MWS -> MCU',         title: 'Rain Freezes, Trembles, Shoots Upward', satsuei: 'alley_rain',    transitionIn: 'hardCut',         transitionOut: 'hardCut' },
  { id: 'S27', startFrame: 2805, frames: 135, shotSize: 'WS',                 title: 'Upward Storm Cliffhanger & Smash Cut',  satsuei: 'alley_rain',    transitionIn: 'hardCut',         transitionOut: 'smashToBlack:4f' },

  // SCENE 5 — Outro (1:38.0–1:46.0 · S28 · 240 f)
  { id: 'S28', startFrame: 2940, frames: 240, shotSize: 'END CARD',           title: 'ROOT ACCESS -> NEXT · EP03: DUSTER',    satsuei: 'title',         transitionIn: 'smashToBlack:4f', transitionOut: 'hardCut' },
]);

/**
 * Assert that EP02_SHOT_TABLE is contiguous, ordered, and matches EP02_v2.md totals.
 */
export function validateShotTable(table = EP02_SHOT_TABLE) {
  if (table.length !== 28) {
    throw new Error(`EP02_SHOT_TABLE expected 28 shots, got ${table.length}`);
  }
  let cursor = 0;
  for (let i = 0; i < table.length; i++) {
    const s = table[i];
    if (!Number.isInteger(s.frames) || s.frames <= 0) {
      throw new Error(`Shot ${s.id} has invalid frames: ${s.frames}`);
    }
    if (s.startFrame !== cursor) {
      throw new Error(`Shot ${s.id} startFrame ${s.startFrame} != expected contiguous ${cursor}`);
    }
    cursor += s.frames;
  }
  if (cursor !== EP02_SHOT_TOTAL_FRAMES) {
    throw new Error(`EP02_SHOT_TABLE sum ${cursor} f != EP02_SHOT_TOTAL_FRAMES ${EP02_SHOT_TOTAL_FRAMES} f`);
  }
  if (cursor !== EP02_STATED_TOTAL_FRAMES) {
    throw new Error(`EP02 total ${cursor} f != EP02_STATED_TOTAL_FRAMES ${EP02_STATED_TOTAL_FRAMES} f`);
  }
  return true;
}

validateShotTable();

/**
 * Load all 28 shots (S01..S28) in script order.
 * Missing shot files become slate entries with `implemented: false`.
 */
export async function loadShots() {
  const shots = [];

  for (const spec of EP02_SHOT_TABLE) {
    const fileName = `${spec.id.toLowerCase()}.mjs`;
    const filePath = path.join(__dirname, fileName);
    const startSec = spec.startFrame / EP02_FPS;
    const durSec = spec.frames / EP02_FPS;

    if (fs.existsSync(filePath)) {
      const mod = await import(pathToFileURL(filePath).href);
      const drawFn = mod.draw;
      if (typeof drawFn !== 'function' || !mod.meta) {
        throw new Error(`Shot module ${fileName} must export both \`meta\` and \`draw\`.`);
      }
      shots.push({
        ...spec,
        ...mod.meta,
        id: spec.id,
        startFrame: spec.startFrame,
        frames: mod.meta.frames ?? spec.frames,
        start: startSec,
        dur: durSec,
        satsuei: mod.meta.satsuei ?? spec.satsuei,
        satsueiOverrides: mod.meta.satsueiOverrides ?? {},
        captions: mod.meta.captions ?? [],
        implemented: true,
        draw: drawFn,
        filePath,
      });
    } else {
      const slateSpec = {
        ...spec,
        start: startSec,
        dur: durSec,
        camera: spec.shotSize,
        description: spec.title,
      };
      shots.push({
        ...spec,
        start: startSec,
        dur: durSec,
        satsueiOverrides: {},
        captions: [],
        sfx: [],
        vo: [],
        implemented: false,
        draw: (ctx, f, env) => {
          drawMissingShotSlate(ctx, slateSpec, f / EP02_FPS, env);
        },
        filePath: null,
      });
    }
  }

  return shots;
}
