/**
 * shots/index.mjs — Ordered shot registry for ROOT ACCESS – EP01 v11
 * (105.7 s = 3,171 frames @ 30 fps: 37 shots S01–S34 + S09b, S26a, S28a = 3,132 f, plus 39 f End Card).
 *
 * Auto-discovers s01.mjs..s34.mjs (including s09b.mjs, s26a.mjs and s28a.mjs) via dynamic import()
 * so parallel builders never edit this file.
 * Missing shots fall back to a dark slate rendered by drawMissingShotSlate().
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { drawMissingShotSlate } from '../lib/captions.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const EP01_FPS = 30;
export const EP01_SHOT_TOTAL_FRAMES = 3162;
export const EP01_END_CARD_FRAMES = 39;
export const EP01_STATED_TOTAL_FRAMES = 3201;
export const EP01_SHOT_TOTAL_SEC = EP01_SHOT_TOTAL_FRAMES / EP01_FPS; // 105.4 s
export const EP01_END_CARD_SEC = EP01_END_CARD_FRAMES / EP01_FPS;   // 1.3 s
export const EP01_TOTAL_SEC = EP01_STATED_TOTAL_FRAMES / EP01_FPS;  // 106.7 s

/**
 * Authoritative 37-shot schedule from notes/ep01_retime_plan.md (v11).
 * Total shot frames = 3,132 f; End Card = 39 f; Episode total = 3,171 f (105.7 s @ 30 fps).
 */
export const EP01_SHOT_TABLE = Object.freeze([
  // SCENE 1 — Hook & The World (0:00.0–0:10.0 · S01–S04)
  { id: 'S01', startFrame: 0,    frames: 75,  shotSize: 'ECU',                       title: 'Macro Spark Hook',              satsuei: 'shop_night',    transitionIn: 'hardCut',      transitionOut: 'matchCut:6f' },
  { id: 'S02', startFrame: 75,   frames: 90,  shotSize: 'EWS',                       title: 'Canyon Crane-Down',             satsuei: 'alley_rain',    transitionIn: 'matchCut:6f',  transitionOut: 'lCut' },
  { id: 'S03', startFrame: 165,  frames: 75,  shotSize: 'WS',                        title: 'Street Vents & Billboard',      satsuei: 'alley_rain',    transitionIn: 'lCut',         transitionOut: 'jCut' },
  { id: 'S04', startFrame: 240,  frames: 60,  shotSize: 'MS',                        title: "Val's Shop Exterior",           satsuei: 'alley_rain',    transitionIn: 'jCut',         transitionOut: 'smashToBlack:4f' },

  // SCENE 2 — Series Sting (0:10.0–0:14.0 · S05)
  { id: 'S05', startFrame: 300,  frames: 120, shotSize: 'Title',                     title: 'Series Sting',                  satsuei: 'title',         transitionIn: 'smashToBlack:4f', transitionOut: 'jCut' },

  // SCENE 3 — Val's Shop: The Base Clock (0:14.0–0:32.0 · S06–S09b)
  { id: 'S06', startFrame: 420,  frames: 102, shotSize: 'MCU (3/4-Front)',           title: "Inside Val's Shop",             satsuei: 'shop_night',    transitionIn: 'jCut',         transitionOut: 'hardCut' },
  { id: 'S07', startFrame: 522,  frames: 156, shotSize: 'OTS Macro',                 title: "Ser's Neck Port",               satsuei: 'shop_night',    transitionIn: 'hardCut',      transitionOut: 'hardCut' },
  { id: 'S08', startFrame: 678,  frames: 84,  shotSize: 'CU (3/4-Front)',            title: "Ser's Exhaustion",              satsuei: 'shop_night',    transitionIn: 'hardCut',      transitionOut: 'hardCut' },
  { id: 'S09', startFrame: 762,  frames: 174, shotSize: 'CU (Front-On)',             title: "Ser's Stakes",                  satsuei: 'shop_night',    transitionIn: 'hardCut',      transitionOut: 'hardCut' },
  { id: 'S09b', startFrame: 936, frames: 54,  shotSize: 'MCU',                       title: "Val's Silent Look",             satsuei: 'shop_night',    transitionIn: 'hardCut',      transitionOut: 'hardCut' },

  // SCENE 4 — The Tremor (0:32.0–0:42.9 · S10–S13)
  { id: 'S10', startFrame: 990,  frames: 72,  shotSize: 'MS',                        title: 'The Mug Slide',                 satsuei: 'shop_night',    transitionIn: 'hardCut',      transitionOut: 'jCut' },
  { id: 'S11', startFrame: 1062, frames: 63,  shotSize: 'Macro Insert',              title: 'The Bench Tremor',              satsuei: 'shop_night',    transitionIn: 'jCut',         transitionOut: 'hardCut' },
  { id: 'S12', startFrame: 1125, frames: 108, shotSize: 'CU Low-Angle',              title: 'Val Freezes',                   satsuei: 'shop_night',    transitionIn: 'hardCut',      transitionOut: 'hardCut' },
  { id: 'S13', startFrame: 1233, frames: 84,  shotSize: 'MCU (Front-On)',            title: 'Kill the Light',                satsuei: 'shop_night',    transitionIn: 'hardCut',      transitionOut: 'jCut' },

  // SCENE 5 — The Audit (0:42.9–1:00.3 · S14–S20)
  { id: 'S14', startFrame: 1317, frames: 99,  shotSize: 'WS',                        title: 'Shutter Slit POV',              satsuei: 'alley_rain',    transitionIn: 'jCut',         transitionOut: 'hardCut' },
  { id: 'S15', startFrame: 1416, frames: 60,  shotSize: 'MS Low-Angle',              title: 'Grunts Lockstep',               satsuei: 'alley_rain',    transitionIn: 'hardCut',      transitionOut: 'hardCut' },
  { id: 'S16', startFrame: 1476, frames: 72,  shotSize: 'CU Low-Angle',              title: 'Baton Arming',                  satsuei: 'alley_rain',    transitionIn: 'hardCut',      transitionOut: 'hardCut' },
  { id: 'S17', startFrame: 1548, frames: 108, shotSize: 'HA WS -> Front-On MCU',     title: 'Kael Cornered',                 satsuei: 'alley_rain',    transitionIn: 'hardCut',      transitionOut: 'hardCut' },
  { id: 'S18', startFrame: 1656, frames: 57,  shotSize: 'ECU',                       title: 'Wide-Eyed Panic (Burst)',       satsuei: 'alley_rain',    transitionIn: 'hardCut',      transitionOut: 'hardCut' },
  { id: 'S19', startFrame: 1713, frames: 84,  shotSize: 'MS',                        title: 'The Burn Flares',               satsuei: 'alley_rain',    transitionIn: 'hardCut',      transitionOut: 'hardCut' },
  { id: 'S20', startFrame: 1797, frames: 42,  shotSize: 'Macro',                     title: 'Burn & 41.6°C (Burst)',         satsuei: 'alley_rain',    transitionIn: 'hardCut',      transitionOut: 'hardCut' },

  // SCENE 6 — The Warden (1:00.3–1:20.0 · S21–S27)
  { id: 'S21', startFrame: 1839, frames: 99,  shotSize: 'MS',                        title: 'Kael Hoisted (Held Breath)',    satsuei: 'alley_rain',    transitionIn: 'hardCut',      transitionOut: 'hardCut' },
  { id: 'S22', startFrame: 1938, frames: 66,  shotSize: 'CU',                        title: 'White Hatch Unseals',           satsuei: 'alley_rain',    transitionIn: 'hardCut',      transitionOut: 'steamWipe:8f' },
  { id: 'S23', startFrame: 2004, frames: 96,  shotSize: 'LA Full-Body',              title: "Iden's Entrance",               satsuei: 'iden_reveal',   transitionIn: 'steamWipe:8f', transitionOut: 'hardCut' },
  { id: 'S24', startFrame: 2100, frames: 33,  shotSize: 'ECU',                       title: 'Visor Lock (Burst)',            satsuei: 'iden_reveal',   transitionIn: 'hardCut',      transitionOut: 'hardCut' },
  { id: 'S25', startFrame: 2133, frames: 96,  shotSize: 'MS',                        title: 'Port 88% Diagnosis',            satsuei: 'iden_reveal',   transitionIn: 'hardCut',      transitionOut: 'hardCut' },
  { id: 'S26', startFrame: 2229, frames: 90,  shotSize: 'Macro',                     title: 'Thumb Over Deletion',           satsuei: 'iden_reveal',   transitionIn: 'hardCut',      transitionOut: 'hardCut' },
  { id: 'S26a', startFrame: 2319, frames: 21, shotSize: 'ECU Insert',                title: 'ARMED',                         satsuei: 'iden_reveal',   transitionIn: 'hardCut',      transitionOut: 'hardCut' },
  { id: 'S27', startFrame: 2340, frames: 90,  shotSize: 'WS',                        title: 'Silent Alley Whine (Held Breath)', satsuei: 'alley_rain', transitionIn: 'hardCut',      transitionOut: 'jCut' },

  // SCENE 7 — The Turn (1:20.0–1:44.4 · S28–S34)
  { id: 'S28', startFrame: 2430, frames: 96,  shotSize: 'MCU (3/4-Front)',           title: "Ser Grabs Val's Sleeve",        satsuei: 'shop_night',    transitionIn: 'jCut',         transitionOut: 'hardCut' },
  { id: 'S28a', startFrame: 2526, frames: 24, shotSize: 'CU Insert',                 title: 'Freeing the Sleeve',            satsuei: 'shop_night',    transitionIn: 'hardCut',      transitionOut: 'hardCut' },
  { id: 'S29', startFrame: 2550, frames: 99,  shotSize: 'CU (Front-On)',             title: 'The Crayon Drawing & Resolve',  satsuei: 'shop_night',    transitionIn: 'hardCut',      transitionOut: 'hardCut' },
  { id: 'S30', startFrame: 2649, frames: 36,  shotSize: 'CU',                        title: 'Copper Spike (Burst)',          satsuei: 'root_ignition', transitionIn: 'hardCut',      transitionOut: 'hardCut' },
  { id: 'S31', startFrame: 2685, frames: 84,  shotSize: 'ECU',                       title: 'Cyan Lines Ignite (Held Breath)', satsuei: 'root_ignition', transitionIn: 'hardCut',    transitionOut: 'hardCut' },
  { id: 'S32', startFrame: 2769, frames: 114, shotSize: 'MS',                        title: 'Iden Snaps Toward Shop',        satsuei: 'iden_reveal',   transitionIn: 'hardCut',      transitionOut: 'hardCut' },
  { id: 'S33', startFrame: 2883, frames: 174, shotSize: 'LA Full-Body -> Front-On MCU', title: 'Hero Walk Into Rain',        satsuei: 'alley_rain',    transitionIn: 'hardCut',      transitionOut: 'hardCut' },
  { id: 'S34', startFrame: 3057, frames: 105, shotSize: 'ECU',                       title: 'Face-Off & Smash to Black',     satsuei: 'root_ignition', transitionIn: 'hardCut',      transitionOut: 'smashToBlack:4f' },
]);

/**
 * Assert that EP01_SHOT_TABLE is contiguous, ordered, and matches the script's stated totals.
 */
export function validateShotTable(table = EP01_SHOT_TABLE) {
  if (table.length !== 37) {
    throw new Error(`EP01_SHOT_TABLE expected 37 shots, got ${table.length}`);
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
  if (cursor !== EP01_SHOT_TOTAL_FRAMES) {
    throw new Error(`EP01_SHOT_TABLE sum ${cursor} f != EP01_SHOT_TOTAL_FRAMES ${EP01_SHOT_TOTAL_FRAMES} f`);
  }
  if (cursor + EP01_END_CARD_FRAMES !== EP01_STATED_TOTAL_FRAMES) {
    throw new Error(
      `EP01 total ${cursor + EP01_END_CARD_FRAMES} f != EP01_STATED_TOTAL_FRAMES ${EP01_STATED_TOTAL_FRAMES} f`,
    );
  }
  return true;
}

validateShotTable();

/**
 * Load all available shots (S01..S34 + S09b, S26a, S28a) in script order.
 * Missing shot files become slate entries with `implemented: false`.
 */
export async function loadShots() {
  const shots = [];

  for (const spec of EP01_SHOT_TABLE) {
    const fileName = `${spec.id.toLowerCase()}.mjs`;
    const filePath = path.join(__dirname, fileName);
    const startSec = spec.startFrame / EP01_FPS;
    const durSec = spec.frames / EP01_FPS;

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
          drawMissingShotSlate(ctx, slateSpec, f / EP01_FPS, env);
        },
        filePath: null,
      });
    }
  }

  return shots;
}
