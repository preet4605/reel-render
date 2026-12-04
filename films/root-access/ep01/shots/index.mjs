/**
 * shots/index.mjs — Ordered shot registry for ROOT ACCESS – EP01 (79.0 s + 0.5 s end card = 79.5 s).
 *
 * Auto-discovers s01.mjs..s24.mjs via dynamic import() so parallel builders never edit this file.
 * Missing shots fall back to a dark slate rendered by drawMissingShotSlate().
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { drawMissingShotSlate } from '../lib/captions.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Authoritative 24-shot schedule from films/root-access/script/EP01.md.
 * Total shot duration = 79.0 s.
 */
export const EP01_SHOT_TABLE = Object.freeze([
  { id: 'S01', start: 0, dur: 2, camera: 'Macro · static', description: 'Tweezers pull blackened blistered chip from Ser neck port; orange-lit smoke curls off charred pins.' },
  { id: 'S02', start: 2, dur: 2, camera: 'ECU · slow push-in', description: 'Val eye in upper third; orange ring glows under amber solder sparks, drops to black for 2 frames at ~3.8s.' },
  { id: 'S03', start: 4, dur: 3, camera: 'EWS · crane-down', description: 'Rain alley at night; white tower spires in fog, crane down past cables onto "वाल — रिपेयर" sign.' },
  { id: 'S04', start: 7, dur: 4, camera: 'Macro · handheld', description: 'Soldering tip meets Ser neck port; stamped metal dock ration tag glints on her olive collar.' },
  { id: 'S05', start: 11, dur: 3, camera: 'MCU (OTS) · handheld', description: 'Over Val shoulder onto back of Ser head, hair bun, and raised metal ring scar around neck port.' },
  { id: 'S06', start: 14, dur: 3, camera: 'Macro · static', description: 'Precision tweezers lift scorched governor chip clear of port and drop it onto steel tray.' },
  { id: 'S07', start: 17, dur: 4, camera: 'MWS (two-shot) · slow sway', description: 'Val shop two-shot: Ser rubs neck on stool; Val holds burnt chip up to warm tungsten bench lamp.' },
  { id: 'S08', start: 21, dur: 4, camera: 'MCU · slow sway', description: 'Ser glances sideways at burnt chip, rubbing her shoulder; tired defiance in warm bench light.' },
  { id: 'S09', start: 25, dur: 4, camera: 'MS · static', description: 'Val wipes hands on grease rag, opens metal locker drawer, pulls clean stock base-clock chip.' },
  { id: 'S10', start: 29, dur: 3, camera: 'MCU · handheld', description: 'Ser grimaces as Val presses clean chip into neck port; port ring clicks shut.' },
  { id: 'S11', start: 32, dur: 4, camera: 'CU · slow sway', description: 'Val reaches past camera, flips heavy iron breaker switch; ceiling hum drops, lamp steadies.' },
  { id: 'S12', start: 36, dur: 3, camera: 'MCU · slow push-in', description: 'Ser stands, tightens olive jacket collar, slides stamped metal ration tag onto bench.' },
  { id: 'S13', start: 39, dur: 4, camera: 'CU · slow sway', description: 'Val nudges the ration tag back across the bench toward Ser without looking up.' },
  { id: 'S14', start: 43, dur: 3, camera: 'MS · handheld', description: 'Ser pauses, snatches ration tag back, grabs door chain—then freezes as deep bass thrums outside.' },
  { id: 'S15', start: 46, dur: 4, camera: 'Macro · static', description: 'Tin mug of tea on steel bench ripples in concentric rings as sub-bass vibration rattles tools.' },
  { id: 'S16', start: 50, dur: 4, camera: 'MWS · static', description: 'Dust drifts from ceiling beams; blinding white searchlight beam slices under half-drawn shutter.' },
  { id: 'S17', start: 54, dur: 4, camera: 'MCU · slow sway', description: 'Ser steps back into shadow, eyes wide; white searchlight edge catches half her face.' },
  { id: 'S18', start: 58, dur: 3, camera: 'CU · handheld', description: 'Val freezes by the bench, hand hovering near soldering iron; orange ring reflects the white slit.' },
  { id: 'S19', start: 61, dur: 3, camera: 'Macro · static', description: 'Val boot steps slowly toward shutter gap; puddles on floor reflect pulsing white-cyan beacon.' },
  { id: 'S20', start: 64, dur: 3, camera: 'MCU · locked static', description: 'Val crouches to peer through the 6-inch shutter gap; harsh white backlight outlines his profile.' },
  { id: 'S21', start: 67, dur: 3, camera: 'WS (POV letterbox) · static', description: 'Shutter-slit POV: sleek white Clean Zone hover transport settles onto rain-slicked alley.' },
  { id: 'S22', start: 70, dur: 3, camera: 'MS · low angle', description: 'Rear ramp drops in steam; two white-armored Wardens step out under red visor glow.' },
  { id: 'S23', start: 73, dur: 2, camera: 'CU · handheld', description: 'Ser whispers from behind Val, staring at the white armor outside.' },
  { id: 'S24', start: 75, dur: 4, camera: 'ECU · locked static', description: 'Val eye in shutter-gap light: orange ring steadies coldly as Warden red visor reflects across cornea.' },
]);

export const EP01_SHOT_TOTAL_SEC = 79.0;
export const EP01_END_CARD_SEC = 0.5;
export const EP01_TOTAL_SEC = EP01_SHOT_TOTAL_SEC + EP01_END_CARD_SEC; // 79.5 s

/**
 * Load all available shots (S01..S24) in order.
 * Missing shot files become slate entries with `implemented: false`.
 */
export async function loadShots() {
  const shots = [];

  for (const spec of EP01_SHOT_TABLE) {
    const fileName = `${spec.id.toLowerCase()}.mjs`;
    const filePath = path.join(__dirname, fileName);

    if (fs.existsSync(filePath)) {
      const mod = await import(pathToFileURL(filePath).href);
      if (typeof mod.render !== 'function' || !mod.meta) {
        throw new Error(`Shot module ${fileName} must export both \`meta\` and \`render\`.`);
      }
      shots.push({
        ...spec,
        ...mod.meta,
        id: spec.id,
        start: mod.meta.start ?? spec.start,
        dur: mod.meta.dur ?? spec.dur,
        description: mod.meta.desc ?? spec.description,
        implemented: true,
        render: mod.render,
        filePath,
      });
    } else {
      shots.push({
        ...spec,
        desc: spec.description,
        captions: [],
        sfx: [],
        vo: [],
        implemented: false,
        render: (ctx, localT, _frameIdx, env) => {
          drawMissingShotSlate(ctx, spec, localT, env);
        },
        filePath: null,
      });
    }
  }

  return shots;
}
