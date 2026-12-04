#!/usr/bin/env node
/**
 * render_ep01.mjs — EP01 v4.1 video renderer, compositor, contact-sheet builder, and audio muxer.
 *
 * Usage:
 *   node films/root-access/ep01/render_ep01.mjs --shots S01-S05
 *   node films/root-access/ep01/render_ep01.mjs --shots S26a --draft --keep-frames
 *   node films/root-access/ep01/render_ep01.mjs --frames 0-9 --draft --video-only
 *   node films/root-access/ep01/render_ep01.mjs --all --draft
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createCanvas, loadImage } from '../../../skill/film-studio/engine/lib/canvas.mjs';
import { PALETTE } from '../assets/palette.mjs';
import { clamp01, drawSafeText, ensureFontsLoaded, hexToRgba } from '../assets/core.mjs';
import { drawShotCaptions } from './lib/captions.mjs';
import { applyGrade } from './lib/grade.mjs';
import * as motion from './lib/motion.mjs';
import * as lipsync from './lib/lipsync.mjs';
import * as impact from '../kit/impact.mjs';
import * as camera_fx from '../kit/camera_fx.mjs';
import * as satsuei from '../kit/satsuei.mjs';
import * as physics from '../kit/physics.mjs';
import {
  EP01_END_CARD_FRAMES,
  EP01_END_CARD_SEC,
  EP01_FPS,
  EP01_SHOT_TOTAL_FRAMES,
  EP01_SHOT_TOTAL_SEC,
  EP01_STATED_TOTAL_FRAMES,
  loadShots,
} from './shots/index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_ACCESS_DIR = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT_ACCESS_DIR, 'renders', 'ep01');
const FRAMES_DIR = path.join(OUT_DIR, 'frames');
const AUDIO_SCRIPT = path.join(__dirname, 'audio', 'build_audio.mjs');
const FPS = EP01_FPS;

const KIT = Object.freeze({ impact, camera_fx, satsuei, physics });

const CUT_ONLY_TRANSITIONS = new Set(['hardCut', 'cut', 'jCut', 'J', 'lCut', 'L']);

function shotSeed(shotId) {
  let h = 101;
  for (let i = 0; i < shotId.length; i++) {
    h = (h * 31 + shotId.charCodeAt(i)) >>> 0;
  }
  return h;
}

/**
 * Draw the EP01 v4.1 END CARD (39 f / 1.3 s):
 * Hold #000000 for 6 f (f0..f5), fade in `EP02: Delete` (f6..f20), hold (f21..f38).
 */
export function drawEndCard(ctx, width, height, localF = 38) {
  ensureFontsLoaded();
  const s = width / 1080;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);

  if (localF < 6) return;
  const alpha = localF <= 20 ? clamp01((localF - 6) / 14) : 1;
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  drawSafeText(ctx, 'EP02: Delete', width * 0.5, height * 0.5, {
    s,
    size: 62,
    bold: true,
    color: PALETTE.SYSTEM_WHITE,
    strokeColor: PALETTE.INK_BLACK,
    strokeWidth: 8,
    align: 'center',
    baseline: 'middle',
  });
  ctx.restore();
}

/**
 * Build a stateless per-frame compositor for EP01 v4.1.
 */
export function createFrameCompositor({ allShots, width, height, draft = false }) {
  const scale = width / 1080;
  const offscreenA = createCanvas(width, height);
  const ctxA = offscreenA.getContext('2d');
  const offscreenB = createCanvas(width, height);
  const ctxB = offscreenB.getContext('2d');

  const layerCache = new Map();

  function makeLayerGetter(frameKey) {
    return (name) => {
      const key = String(name || 'default');
      let entry = layerCache.get(key);
      if (!entry) {
        const canvas = createCanvas(width, height);
        entry = { canvas, ctx: canvas.getContext('2d'), lastFrameKey: null };
        layerCache.set(key, entry);
      }
      if (entry.lastFrameKey !== frameKey) {
        entry.ctx.setTransform(1, 0, 0, 1, 0, 0);
        entry.ctx.globalCompositeOperation = 'source-over';
        entry.ctx.globalAlpha = 1;
        entry.ctx.clearRect(0, 0, width, height);
        entry.lastFrameKey = frameKey;
      }
      return entry.canvas;
    };
  }

  function makeEnv(localF, globalFrameIdx, frameKey) {
    const t = localF / FPS;
    const globalT = globalFrameIdx / FPS;
    return {
      w: width,
      h: height,
      width,
      height,
      scale,
      fps: FPS,
      t,
      globalT,
      frameIdx: globalFrameIdx,
      shotFrameIdx: localF,
      draft,
      kit: KIT,
      motion,
      lipsync,
      layer: makeLayerGetter(frameKey),
    };
  }

  function findShotIndex(gf) {
    for (let i = 0; i < allShots.length; i++) {
      const s = allShots[i];
      if (gf >= s.startFrame && gf < s.startFrame + s.frames) {
        return i;
      }
    }
    return -1;
  }

  function findTransitionWindow(gf) {
    for (let i = 0; i < allShots.length; i++) {
      const shotA = allShots[i];
      const shotB = i + 1 < allShots.length ? allShots[i + 1] : null;
      const spec = shotA.transitionOut || (shotB ? shotB.transitionIn : 'hardCut');
      const trans = camera_fx.parseTransition(spec);
      if (CUT_ONLY_TRANSITIONS.has(trans.name) || trans.frames <= 1) continue;

      const boundary = shotA.startFrame + shotA.frames;
      const halfBefore = Math.floor(trans.frames / 2);
      const winStart = boundary - halfBefore;
      const winEnd = winStart + trans.frames;
      if (gf >= winStart && gf < winEnd) {
        return {
          shotA,
          shotB,
          trans,
          transFrame: gf - winStart,
        };
      }
    }
    return null;
  }

  function drawShotTo(targetCtx, shot, localF, globalFrameIdx, frameKey) {
    targetCtx.setTransform(1, 0, 0, 1, 0, 0);
    targetCtx.globalCompositeOperation = 'source-over';
    targetCtx.globalAlpha = 1;
    targetCtx.clearRect(0, 0, width, height);
    const env = makeEnv(localF, globalFrameIdx, frameKey);
    env.seed = shotSeed(shot.id);
    shot.draw(targetCtx, localF, env);
    return env;
  }

  function renderFrame(ctx, globalFrameIdx) {
    if (globalFrameIdx < 0 || globalFrameIdx >= EP01_STATED_TOTAL_FRAMES) {
      throw new Error(`Global frame ${globalFrameIdx} out of range [0, ${EP01_STATED_TOTAL_FRAMES - 1}]`);
    }

    const transWin = findTransitionWindow(globalFrameIdx);
    const isEndCard = globalFrameIdx >= EP01_SHOT_TOTAL_FRAMES;

    if (transWin) {
      const { shotA, shotB, trans, transFrame } = transWin;
      const transFn = camera_fx.TRANSITIONS[trans.name];
      if (!transFn) {
        throw new Error(`Unknown transition "${trans.name}" between ${shotA.id} and ${shotB ? shotB.id : 'END_CARD'}`);
      }

      const localFA = Math.max(0, Math.min(shotA.frames - 1, globalFrameIdx - shotA.startFrame));
      drawShotTo(ctxA, shotA, localFA, globalFrameIdx, `${globalFrameIdx}:A`);

      if (shotB) {
        const localFB = Math.max(0, Math.min(shotB.frames - 1, globalFrameIdx - shotB.startFrame));
        drawShotTo(ctxB, shotB, localFB, globalFrameIdx, `${globalFrameIdx}:B`);
      } else {
        const endF = Math.max(0, Math.min(EP01_END_CARD_FRAMES - 1, globalFrameIdx - EP01_SHOT_TOTAL_FRAMES));
        ctxB.setTransform(1, 0, 0, 1, 0, 0);
        ctxB.clearRect(0, 0, width, height);
        drawEndCard(ctxB, width, height, endF);
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, width, height);

      transFn(ctx, width, height, {
        frame: transFrame,
        frames: trans.frames,
        seed: shotSeed(shotA.id),
        drawA: (c) => c.drawImage(offscreenA, 0, 0),
        drawB: (c) => c.drawImage(offscreenB, 0, 0),
      });

      if (!isEndCard) {
        const activeIdx = findShotIndex(globalFrameIdx);
        const activeShot = allShots[activeIdx];
        const localF = globalFrameIdx - activeShot.startFrame;
        const env = makeEnv(localF, globalFrameIdx, `${globalFrameIdx}:post`);
        const seed = shotSeed(activeShot.id);
        satsuei.satsueiPass(ctx, width, height, activeShot.satsuei || 'alley_rain', {
          frame: globalFrameIdx,
          seed,
          overrides: activeShot.satsueiOverrides || {},
        });
        applyGrade(ctx, width, height, globalFrameIdx, seed, activeShot.gradeOpts || {});
        drawShotCaptions(ctx, activeShot.captions, localF / FPS, env);
      }
      return { shot: isEndCard ? null : allShots[findShotIndex(globalFrameIdx)], isEndCard, transition: trans.name };
    }

    if (isEndCard) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, width, height);
      drawEndCard(ctx, width, height, globalFrameIdx - EP01_SHOT_TOTAL_FRAMES);
      return { shot: null, isEndCard: true, transition: null };
    }

    const activeIdx = findShotIndex(globalFrameIdx);
    const activeShot = allShots[activeIdx];
    const localF = globalFrameIdx - activeShot.startFrame;
    const env = drawShotTo(ctx, activeShot, localF, globalFrameIdx, `${globalFrameIdx}`);
    const seed = env.seed;

    satsuei.satsueiPass(ctx, width, height, activeShot.satsuei || 'alley_rain', {
      frame: globalFrameIdx,
      seed,
      overrides: activeShot.satsueiOverrides || {},
    });
    applyGrade(ctx, width, height, globalFrameIdx, seed, activeShot.gradeOpts || {});
    drawShotCaptions(ctx, activeShot.captions, localF / FPS, env);

    return { shot: activeShot, isEndCard: false, transition: null };
  }

  return { renderFrame };
}

function parseArgs(argv) {
  let shotsArg = null;
  let framesArg = null;
  let all = false;
  let draft = false;
  let keepFrames = false;
  let resume = false;
  let videoOnly = false;
  let assembleDir = null;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--all') all = true;
    else if (a === '--draft') draft = true;
    else if (a === '--keep-frames') keepFrames = true;
    else if (a === '--resume') { resume = true; keepFrames = true; }
    else if (a === '--video-only') videoOnly = true;
    else if (a === '--assemble' && argv[i + 1]) {
      assembleDir = argv[++i];
    } else if (a.startsWith('--assemble=')) {
      assembleDir = a.slice('--assemble='.length);
    } else if (a === '--shots' && argv[i + 1]) {
      shotsArg = argv[++i];
    } else if (a.startsWith('--shots=')) {
      shotsArg = a.slice('--shots='.length);
    } else if (a === '--frames' && argv[i + 1]) {
      framesArg = argv[++i];
    } else if (a.startsWith('--frames=')) {
      framesArg = a.slice('--frames='.length);
    }
  }

  if (!all && !shotsArg && !framesArg && !assembleDir) {
    console.error(
      'Usage: node films/root-access/ep01/render_ep01.mjs --shots S01-S03 | --frames 0-9 | --all | --assemble <dir> [--draft] [--video-only] [--keep-frames]',
    );
    process.exit(1);
  }
  if (assembleDir && (all || shotsArg || framesArg)) {
    throw new Error('--assemble cannot be combined with --all, --shots, or --frames.');
  }
  return { shotsArg, framesArg, all, draft, keepFrames, resume, videoOnly, assembleDir };
}

const LEGACY_MATRIX_LABELS = Object.freeze([
  'S01-S04',
  'S05-S08',
  'S09-S12',
  'S13-S16',
  'S17-S20',
  'S21-S24',
]);

/**
 * Map the six legacy 24-shot cloud matrix labels to six contiguous, roughly equal
 * frame chunks of the 2,772-frame v4.1 timeline on shot boundaries.
 */
export function resolveLegacyMatrixChunks(allShots) {
  const n = LEGACY_MATRIX_LABELS.length;
  const chunkSize = EP01_STATED_TOTAL_FRAMES / n;
  const cuts = [0];
  for (let c = 1; c < n; c++) {
    const target = c * chunkSize;
    let bestIdx = cuts[c - 1] + 1;
    let bestDist = Infinity;
    for (let i = cuts[c - 1] + 1; i <= allShots.length - (n - c); i++) {
      const dist = Math.abs(allShots[i].startFrame - target);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    cuts.push(bestIdx);
  }
  cuts.push(allShots.length);

  const chunks = new Map();
  for (let c = 0; c < n; c++) {
    const label = LEGACY_MATRIX_LABELS[c];
    const idx0 = cuts[c];
    const idx1 = cuts[c + 1] - 1;
    const includeEndCard = c === n - 1;
    const startFrame = allShots[idx0].startFrame;
    const endFrame = includeEndCard
      ? EP01_STATED_TOTAL_FRAMES - 1
      : allShots[idx1].startFrame + allShots[idx1].frames - 1;
    chunks.set(label, {
      label,
      idx0,
      idx1,
      startFrame,
      endFrame,
      selected: allShots.slice(idx0, idx1 + 1),
      rangeTag: label,
      includeEndCard,
    });
  }
  return chunks;
}

function parseShotSelection(shotsArg, all, allShots) {
  if (all) {
    return { selected: allShots, rangeTag: 'all', includeEndCard: true };
  }

  const normalized = String(shotsArg).trim().toUpperCase();
  const legacyChunks = resolveLegacyMatrixChunks(allShots);
  if (legacyChunks.has(normalized)) {
    const chunk = legacyChunks.get(normalized);
    return {
      selected: chunk.selected,
      rangeTag: chunk.rangeTag,
      includeEndCard: chunk.includeEndCard,
    };
  }

  const m = normalized.match(/^(S\d{2}[A-Z]?)(?:-(S\d{2}[A-Z]?))?$/);
  if (!m) {
    throw new Error(`Invalid --shots value "${shotsArg}". Expected e.g. S01, S26a, or S01-S05.`);
  }
  const id0 = m[1];
  const id1 = m[2] || id0;
  const idx0 = allShots.findIndex((s) => s.id.toUpperCase() === id0);
  const idx1 = allShots.findIndex((s) => s.id.toUpperCase() === id1);

  if (idx0 === -1 || idx1 === -1 || idx1 < idx0) {
    throw new Error(`Shot range ${id0}-${id1} invalid or out of order.`);
  }

  const selected = allShots.slice(idx0, idx1 + 1);
  const rangeTag = m[2] ? `${allShots[idx0].id}-${allShots[idx1].id}` : allShots[idx0].id;
  return { selected, rangeTag, includeEndCard: idx0 === 0 && idx1 === allShots.length - 1 };
}

function parseFrameRange(framesArg) {
  const m = String(framesArg).trim().match(/^(\d+)(?:-(\d+))?$/);
  if (!m) {
    throw new Error(`Invalid --frames value "${framesArg}". Expected e.g. 0-9 or 150.`);
  }
  const f0 = parseInt(m[1], 10);
  const f1 = m[2] !== undefined ? parseInt(m[2], 10) : f0;
  if (f0 < 0 || f1 >= EP01_STATED_TOTAL_FRAMES || f1 < f0) {
    throw new Error(`Frame range ${f0}-${f1} out of bounds [0, ${EP01_STATED_TOTAL_FRAMES - 1}].`);
  }
  return { f0, f1, rangeTag: `f${f0}-${f1}` };
}

async function buildContactSheet(samples, outPath, width, height) {
  if (samples.length === 0) return;
  ensureFontsLoaded();
  const cols = Math.min(4, Math.max(1, samples.length));
  const rows = Math.ceil(samples.length / cols);
  const cellW = Math.round(width / Math.min(3, cols));
  const cellH = Math.round(cellW * (16 / 9));
  const sheetW = cols * cellW;
  const sheetH = rows * cellH;

  const sheet = createCanvas(sheetW, sheetH);
  const ctx = sheet.getContext('2d');
  ctx.fillStyle = PALETTE.INK_BLACK;
  ctx.fillRect(0, 0, sheetW, sheetH);

  const pad = Math.max(6, Math.round(cellW * 0.03));
  const drawW = cellW - pad * 2;
  const drawH = cellH - pad * 2;
  const s = sheetW / 1080;

  for (let i = 0; i < samples.length; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const dx = col * cellW + pad;
    const dy = row * cellH + pad;

    const img = await loadImage(samples[i].file);
    ctx.drawImage(img, dx, dy, drawW, drawH);

    ctx.strokeStyle = hexToRgba(PALETTE.SHOP_STEEL_LIGHT, 0.5);
    ctx.lineWidth = Math.max(1, Math.round(2 * s));
    ctx.strokeRect(dx, dy, drawW, drawH);

    const label = `${samples[i].id} · ${samples[i].t.toFixed(2)}s`;
    drawSafeText(ctx, label, dx + 10 * s, dy + 28 * s, {
      s: Math.max(0.55, s * 0.8),
      size: 26,
      bold: true,
      color: PALETTE.SYSTEM_WHITE,
      strokeColor: PALETTE.INK_BLACK,
      strokeWidth: 5,
      align: 'left',
      baseline: 'alphabetic',
    });
  }

  fs.writeFileSync(outPath, sheet.toBuffer('image/png'));
}

async function assembleSegments(assembleDir, allShots) {
  const dir = path.resolve(assembleDir);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    throw new Error(`--assemble directory does not exist: ${dir}`);
  }

  const legacyChunks = resolveLegacyMatrixChunks(allShots);
  const segPattern = /^ep01_(S\d{2}[a-z]?)(?:-(S\d{2}[a-z]?))?_video\.mp4$/i;
  const collectFiles = (rootDir) => {
    const out = [];
    for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
      const fullPath = path.join(rootDir, entry.name);
      if (entry.isDirectory()) out.push(...collectFiles(fullPath));
      else if (entry.isFile()) out.push({ name: entry.name, filePath: fullPath });
    }
    return out;
  };
  const segments = [];
  for (const { name, filePath } of collectFiles(dir)) {
    const m = name.match(segPattern);
    if (!m) continue;
    const id0 = m[1].toUpperCase();
    const id1 = (m[2] || m[1]).toUpperCase();
    const rawTag = m[2] ? `${id0}-${id1}` : id0;
    const legacy = legacyChunks.get(rawTag);
    const idx0 = legacy ? legacy.idx0 : allShots.findIndex((s) => s.id.toUpperCase() === id0);
    const idx1 = legacy ? legacy.idx1 : allShots.findIndex((s) => s.id.toUpperCase() === id1);
    if (idx0 === -1 || idx1 === -1 || idx1 < idx0) continue;
    segments.push({
      name,
      rangeTag: legacy ? legacy.rangeTag : (m[2] ? `${allShots[idx0].id}-${allShots[idx1].id}` : allShots[idx0].id),
      idx0,
      idx1,
      filePath,
    });
  }

  segments.sort((a, b) => a.idx0 - b.idx0 || a.idx1 - b.idx1);
  if (segments.length === 0) {
    throw new Error(`No segment mp4 files (ep01_Sxx[-Syy]_video.mp4) found in ${dir}`);
  }

  const coveredSet = new Set();
  const coveredShots = [];
  for (const seg of segments) {
    for (let idx = seg.idx0; idx <= seg.idx1; idx++) {
      if (!coveredSet.has(idx)) {
        coveredSet.add(idx);
        coveredShots.push(allShots[idx]);
      }
    }
  }
  coveredShots.sort((a, b) => a.startFrame - b.startFrame);

  const missingIds = allShots
    .filter((_, idx) => !coveredSet.has(idx))
    .map((s) => s.id);
  const allPresent = missingIds.length === 0;
  if (!allPresent) {
    console.warn(`Warning: partial assemble (${coveredShots.length}/${allShots.length} shots present; missing: ${missingIds.join(', ')})`);
  }

  const probeJson = execFileSync(
    'ffprobe',
    [
      '-v', 'error',
      '-select_streams', 'v:0',
      '-show_entries', 'stream=width,height',
      '-of', 'json',
      segments[0].filePath,
    ],
    { encoding: 'utf8' },
  );
  const probe = JSON.parse(probeJson);
  const width = probe.streams?.[0]?.width || 1080;
  const height = probe.streams?.[0]?.height || 1920;

  const lastIdx = allShots.length - 1;
  const hasLastShot = coveredSet.has(lastIdx);
  let endCardInSegment = false;
  if (hasLastShot) {
    const lastSeg = segments[segments.length - 1];
    const expectedLastSegShotsDur = allShots
      .slice(lastSeg.idx0, lastSeg.idx1 + 1)
      .reduce((acc, s) => acc + s.dur, 0);
    const lastDurStr = execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', lastSeg.filePath],
      { encoding: 'utf8' },
    ).trim();
    const lastDur = parseFloat(lastDurStr) || 0;
    if (lastDur >= expectedLastSegShotsDur + EP01_END_CARD_SEC - 0.1) {
      endCardInSegment = true;
    }
  }
  const addEndCard = hasLastShot && !endCardInSegment;

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = path.join(OUT_DIR, '.assemble_tmp');
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  try {
    const concatFiles = segments.map((s) => s.filePath);

    if (addEndCard) {
      const endFramesDir = path.join(tmpDir, 'endcard_frames');
      fs.mkdirSync(endFramesDir, { recursive: true });
      const endCanvas = createCanvas(width, height);
      const endCtx = endCanvas.getContext('2d');
      for (let f = 0; f < EP01_END_CARD_FRAMES; f++) {
        drawEndCard(endCtx, width, height, f);
        fs.writeFileSync(
          path.join(endFramesDir, `${String(f).padStart(5, '0')}.png`),
          endCanvas.toBuffer('image/png'),
        );
      }
      const endCardMp4 = path.join(tmpDir, 'endcard.mp4');
      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-framerate', String(FPS),
          '-start_number', '0',
          '-i', path.join(endFramesDir, '%05d.png'),
          '-an',
          '-c:v', 'libx264',
          '-pix_fmt', 'yuv420p',
          '-crf', '18',
          endCardMp4,
        ],
        { stdio: 'inherit' },
      );
      concatFiles.push(endCardMp4);
      console.log(`END_CARD ('EP02: Delete'): ${EP01_END_CARD_FRAMES} frames`);
    }

    const concatListPath = path.join(tmpDir, 'concat.txt');
    const concatBody = concatFiles
      .map((f) => `file '${f.replace(/'/g, "'\\''")}'`)
      .join('\n') + '\n';
    fs.writeFileSync(concatListPath, concatBody);

    const silentVideoPath = path.join(tmpDir, 'concat_video.mp4');
    execFileSync(
      'ffmpeg',
      ['-y', '-f', 'concat', '-safe', '0', '-i', concatListPath, '-c', 'copy', silentVideoPath],
      { stdio: 'inherit' },
    );

    const rangeStart = coveredShots[0].start;
    const lastShot = coveredShots[coveredShots.length - 1];
    const rangeEnd = hasLastShot
      ? EP01_SHOT_TOTAL_SEC + EP01_END_CARD_SEC
      : lastShot.start + lastShot.dur;

    let wavPath = null;
    if (fs.existsSync(AUDIO_SCRIPT)) {
      wavPath = path.join(OUT_DIR, 'ep01_all.wav');
      console.log(`Building audio [${rangeStart.toFixed(2)}s..${rangeEnd.toFixed(2)}s] via ${AUDIO_SCRIPT}...`);
      execFileSync(
        'node',
        [AUDIO_SCRIPT, '--from', String(rangeStart), '--to', String(rangeEnd), '--out', wavPath],
        { stdio: 'inherit' },
      );
    }

    const mp4Path = path.join(OUT_DIR, 'ep01_all.mp4');
    const muxArgs = ['-y', '-i', silentVideoPath];
    if (wavPath && fs.existsSync(wavPath)) {
      muxArgs.push('-i', wavPath, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', mp4Path);
    } else {
      muxArgs.push('-c:v', 'copy', '-an', mp4Path);
    }
    execFileSync('ffmpeg', muxArgs, { stdio: 'inherit' });
    console.log(`Assembled video: ${mp4Path} (${segments.length} segments, ${width}x${height})`);

    const contactSamples = [];
    for (const shot of coveredShots) {
      const relMidT = Math.max(0, (shot.start - rangeStart) + shot.dur * 0.5);
      const frameFile = path.join(tmpDir, `contact_${shot.id}.png`);
      execFileSync(
        'ffmpeg',
        ['-y', '-ss', relMidT.toFixed(3), '-i', mp4Path, '-frames:v', '1', frameFile],
        { stdio: 'pipe' },
      );
      contactSamples.push({ id: shot.id, t: shot.start + shot.dur * 0.5, file: frameFile });
    }
    const contactPath = path.join(OUT_DIR, 'ep01_all_contact.png');
    await buildContactSheet(contactSamples, contactPath, width, height);
    console.log(`Wrote contact sheet: ${contactPath}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function main() {
  const { shotsArg, framesArg, all, draft, keepFrames, resume, videoOnly, assembleDir } = parseArgs(process.argv.slice(2));
  const allShots = await loadShots();

  if (assembleDir) {
    await assembleSegments(assembleDir, allShots);
    return;
  }

  const width = draft ? 540 : 1080;
  const height = draft ? 960 : 1920;

  let startGlobalFrame = 0;
  let endGlobalFrame = 0;
  let rangeTag = '';
  let selectedShots = [];

  if (framesArg) {
    const fr = parseFrameRange(framesArg);
    startGlobalFrame = fr.f0;
    endGlobalFrame = fr.f1;
    rangeTag = fr.rangeTag;
    selectedShots = allShots.filter(
      (s) => s.startFrame + s.frames > startGlobalFrame && s.startFrame <= endGlobalFrame,
    );
  } else {
    const sel = parseShotSelection(shotsArg, all, allShots);
    selectedShots = sel.selected;
    rangeTag = sel.rangeTag;
    startGlobalFrame = selectedShots[0].startFrame;
    const lastShot = selectedShots[selectedShots.length - 1];
    endGlobalFrame = sel.includeEndCard
      ? EP01_STATED_TOTAL_FRAMES - 1
      : lastShot.startFrame + lastShot.frames - 1;
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  if (!resume) fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
  fs.mkdirSync(FRAMES_DIR, { recursive: true });

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const compositor = createFrameCompositor({ allShots, width, height, draft });

  let outFrameIdx = 0;
  const contactSamples = [];
  const midByShot = new Map();
  for (const s of selectedShots) {
    midByShot.set(s.id, s.startFrame + Math.floor(s.frames / 2));
  }

  const t0 = performance.now();
  for (let gf = startGlobalFrame; gf <= endGlobalFrame; gf++) {
    const filePath = path.join(FRAMES_DIR, `${String(outFrameIdx).padStart(5, '0')}.png`);
    if (resume && fs.existsSync(filePath)) {
      const matchShot = selectedShots.find((s) => midByShot.get(s.id) === gf);
      if (matchShot) contactSamples.push({ id: matchShot.id, t: gf / FPS, file: filePath });
      outFrameIdx++;
      continue;
    }

    const res = compositor.renderFrame(ctx, gf);
    fs.writeFileSync(filePath, canvas.toBuffer('image/png'));

    if (res.shot && midByShot.get(res.shot.id) === gf) {
      contactSamples.push({ id: res.shot.id, t: gf / FPS, file: filePath });
    }
    outFrameIdx++;
  }

  const elapsedSec = (performance.now() - t0) / 1000;
  const rssMb = (process.memoryUsage().rss / (1024 * 1024)).toFixed(1);
  console.log(
    `Rendered ${outFrameIdx} frames (${rangeTag}: f${startGlobalFrame}..f${endGlobalFrame}) in ${elapsedSec.toFixed(2)}s (${((elapsedSec * 1000) / Math.max(1, outFrameIdx)).toFixed(1)} ms/frame) [rss ${rssMb} MB]`,
  );

  if (videoOnly) {
    const mp4Path = path.join(OUT_DIR, `ep01_${rangeTag}_video.mp4`);
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-framerate', String(FPS),
        '-start_number', '0',
        '-i', path.join(FRAMES_DIR, '%05d.png'),
        '-an',
        '-c:v', 'libx264',
        '-pix_fmt', 'yuv420p',
        '-crf', '18',
        mp4Path,
      ],
      { stdio: 'inherit' },
    );
    console.log(`Encoded silent video segment: ${mp4Path} (${outFrameIdx} frames, ${(outFrameIdx / FPS).toFixed(2)}s)`);

    if (!keepFrames) {
      fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
      console.log('Cleaned up PNG frames.');
    }
    return;
  }

  const contactPath = path.join(OUT_DIR, `ep01_${rangeTag}_contact.png`);
  await buildContactSheet(contactSamples, contactPath, width, height);
  if (contactSamples.length > 0) console.log(`Wrote contact sheet: ${contactPath}`);

  const mp4Path = path.join(OUT_DIR, `ep01_${rangeTag}.mp4`);
  const rangeStart = startGlobalFrame / FPS;
  const rangeEnd = (endGlobalFrame + 1) / FPS;

  let wavPath = null;
  if (fs.existsSync(AUDIO_SCRIPT)) {
    wavPath = path.join(OUT_DIR, `ep01_${rangeTag}.wav`);
    console.log(`Building audio [${rangeStart.toFixed(2)}s..${rangeEnd.toFixed(2)}s] via ${AUDIO_SCRIPT}...`);
    execFileSync(
      'node',
      [AUDIO_SCRIPT, '--from', String(rangeStart), '--to', String(rangeEnd), '--out', wavPath],
      { stdio: 'inherit' },
    );
  }

  const ffArgs = [
    '-y',
    '-framerate', String(FPS),
    '-start_number', '0',
    '-i', path.join(FRAMES_DIR, '%05d.png'),
  ];
  if (wavPath && fs.existsSync(wavPath)) {
    ffArgs.push('-i', wavPath, '-c:a', 'aac', '-b:a', '192k', '-shortest');
  } else {
    ffArgs.push('-an');
  }
  ffArgs.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', mp4Path);

  execFileSync('ffmpeg', ffArgs, { stdio: 'inherit' });
  console.log(`Encoded video: ${mp4Path} (${outFrameIdx} frames, ${(outFrameIdx / FPS).toFixed(2)}s)`);

  if (!keepFrames) {
    fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
    console.log('Cleaned up PNG frames.');
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
