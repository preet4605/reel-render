#!/usr/bin/env node
/**
 * render_ep01.mjs — EP01 video renderer, contact-sheet builder, and audio muxer for ROOT ACCESS.
 *
 * Usage:
 *   node films/root-access/ep01/render_ep01.mjs --shots S01-S03
 *   node films/root-access/ep01/render_ep01.mjs --shots S01-S03 --draft --keep-frames
 *   node films/root-access/ep01/render_ep01.mjs --all --draft
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createCanvas, loadImage } from '../../../skill/film-studio/engine/lib/canvas.mjs';
import { PALETTE } from '../assets/palette.mjs';
import { drawSafeText, ensureFontsLoaded, hexToRgba } from '../assets/core.mjs';
import { drawShotCaptions } from './lib/captions.mjs';
import { applyGrade } from './lib/grade.mjs';
import {
  EP01_END_CARD_SEC,
  EP01_SHOT_TOTAL_SEC,
  loadShots,
} from './shots/index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_ACCESS_DIR = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT_ACCESS_DIR, 'renders', 'ep01');
const FRAMES_DIR = path.join(OUT_DIR, 'frames');
const AUDIO_SCRIPT = path.join(__dirname, 'audio', 'build_audio.mjs');
const FPS = 30;

function parseArgs(argv) {
  let shotsArg = null;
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
    }
  }

  if (!all && !shotsArg && !assembleDir) {
    console.error('Usage: node films/root-access/ep01/render_ep01.mjs --shots S01-S03 | --all | --assemble <dir> [--draft] [--video-only] [--keep-frames]');
    process.exit(1);
  }
  if (assembleDir && (all || shotsArg)) {
    throw new Error('--assemble cannot be combined with --all or --shots.');
  }
  return { shotsArg, all, draft, keepFrames, resume, videoOnly, assembleDir };
}

function parseShotSelection(shotsArg, all, allShots) {
  if (all) {
    return { selected: allShots, rangeTag: 'all', includeEndCard: true };
  }

  const m = String(shotsArg).trim().toUpperCase().match(/^S(\d{2})(?:-S(\d{2}))?$/);
  if (!m) {
    throw new Error(`Invalid --shots value "${shotsArg}". Expected e.g. S01 or S01-S03.`);
  }
  const n0 = parseInt(m[1], 10);
  const n1 = m[2] ? parseInt(m[2], 10) : n0;
  if (n0 < 1 || n1 > 24 || n1 < n0) {
    throw new Error(`Shot range S${String(n0).padStart(2, '0')}-S${String(n1).padStart(2, '0')} out of bounds (S01..S24).`);
  }

  const selected = allShots.slice(n0 - 1, n1);
  const rangeTag = m[2]
    ? `S${String(n0).padStart(2, '0')}-S${String(n1).padStart(2, '0')}`
    : `S${String(n0).padStart(2, '0')}`;
  return { selected, rangeTag, includeEndCard: n0 === 1 && n1 === 24 };
}

function drawEndCard(ctx, width, height) {
  ensureFontsLoaded();
  const s = width / 1080;
  ctx.fillStyle = PALETTE.INK_BLACK;
  ctx.fillRect(0, 0, width, height);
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
}

async function buildContactSheet(samples, outPath, width, height) {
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

  const segPattern = /^ep01_(S(\d{2})(?:-S(\d{2}))?)_video\.mp4$/i;
  const segments = [];
  for (const name of fs.readdirSync(dir)) {
    const m = name.match(segPattern);
    if (!m) continue;
    const n0 = parseInt(m[2], 10);
    const n1 = m[3] ? parseInt(m[3], 10) : n0;
    if (n0 < 1 || n1 > 24 || n1 < n0) continue;
    segments.push({
      name,
      rangeTag: m[1].toUpperCase(),
      n0,
      n1,
      filePath: path.join(dir, name),
    });
  }

  segments.sort((a, b) => a.n0 - b.n0 || a.n1 - b.n1);
  if (segments.length === 0) {
    throw new Error(`No segment mp4 files (ep01_Sxx[-Syy]_video.mp4) found in ${dir}`);
  }

  const coveredSet = new Set();
  const coveredShots = [];
  for (const seg of segments) {
    for (let n = seg.n0; n <= seg.n1; n++) {
      if (!coveredSet.has(n)) {
        coveredSet.add(n);
        coveredShots.push(allShots[n - 1]);
      }
    }
  }
  coveredShots.sort((a, b) => a.start - b.start);

  const missingIds = allShots
    .filter((_, idx) => !coveredSet.has(idx + 1))
    .map((s) => s.id);
  const allPresent = missingIds.length === 0;
  if (!allPresent) {
    console.warn(`Warning: partial assemble (${coveredShots.length}/24 shots present; missing: ${missingIds.join(', ')})`);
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

  // Check if the last segment already includes the 0.5 s end card (only relevant when S24 is present).
  const hasS24 = coveredSet.has(24);
  let endCardInSegment = false;
  if (hasS24) {
    const lastSeg = segments[segments.length - 1];
    const expectedLastSegShotsDur = allShots
      .slice(lastSeg.n0 - 1, lastSeg.n1)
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
  const addEndCard = hasS24 && !endCardInSegment;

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
      const endFrames = Math.round(EP01_END_CARD_SEC * FPS);
      for (let f = 0; f < endFrames; f++) {
        drawEndCard(endCtx, width, height);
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
      console.log(`END_CARD ('EP02: Delete'): ${endFrames} frames`);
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
    const rangeEnd = hasS24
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

    // Extract one frame per shot from the assembled mp4 for the contact sheet.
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
  const { shotsArg, all, draft, keepFrames, resume, videoOnly, assembleDir } = parseArgs(process.argv.slice(2));
  const allShots = await loadShots();

  if (assembleDir) {
    await assembleSegments(assembleDir, allShots);
    return;
  }

  const width = draft ? 540 : 1080;
  const height = draft ? 960 : 1920;
  const scale = width / 1080;

  const { selected, rangeTag, includeEndCard } = parseShotSelection(shotsArg, all, allShots);

  fs.mkdirSync(OUT_DIR, { recursive: true });
  // --resume keeps frames already on disk (e.g. after an app restart) and only renders missing ones.
  if (!resume) fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
  fs.mkdirSync(FRAMES_DIR, { recursive: true });

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  let outFrameIdx = 0;
  const contactSamples = [];
  const timings = [];

  for (const shot of selected) {
    const numFrames = Math.round(shot.dur * FPS);
    const midLocalIdx = Math.floor(numFrames / 2);
    const shotT0 = performance.now();

    for (let f = 0; f < numFrames; f++) {
      const localT = f / FPS;
      const globalT = shot.start + localT;
      const globalFrameIdx = Math.round(globalT * FPS);
      const resumePath = path.join(FRAMES_DIR, `${String(outFrameIdx).padStart(5, '0')}.png`);
      if (resume && fs.existsSync(resumePath)) {
        if (f === midLocalIdx) contactSamples.push({ id: shot.id, t: globalT, file: resumePath });
        outFrameIdx++;
        continue;
      }
      const env = {
        width,
        height,
        scale,
        fps: FPS,
        draft,
        shotFrameIdx: f,
        globalT,
      };

      ctx.clearRect(0, 0, width, height);
      shot.render(ctx, localT, globalFrameIdx, env);

      if (shot.implemented) {
        applyGrade(ctx, width, height, globalFrameIdx, 101 + Number(shot.id.slice(1)), shot.gradeOpts || {});
        drawShotCaptions(ctx, shot.captions, localT, env);
      }

      const filePath = path.join(FRAMES_DIR, `${String(outFrameIdx).padStart(5, '0')}.png`);
      fs.writeFileSync(filePath, canvas.toBuffer('image/png'));

      if (f === midLocalIdx) {
        contactSamples.push({ id: shot.id, t: globalT, file: filePath });
      }
      outFrameIdx++;
    }

    const elapsedMs = performance.now() - shotT0;
    const msPerFrame = elapsedMs / Math.max(1, numFrames);
    const rssMb = (process.memoryUsage().rss / (1024 * 1024)).toFixed(1);
    timings.push({ id: shot.id, frames: numFrames, elapsedMs, msPerFrame, implemented: shot.implemented });
    console.log(
      `${shot.id} (${shot.implemented ? 'shot' : 'slate'}): ${numFrames} frames in ${(elapsedMs / 1000).toFixed(2)}s (${msPerFrame.toFixed(1)} ms/frame) [rss ${rssMb} MB]`,
    );
  }

  if (includeEndCard) {
    const endFrames = Math.round(EP01_END_CARD_SEC * FPS);
    for (let f = 0; f < endFrames; f++) {
      drawEndCard(ctx, width, height);
      const filePath = path.join(FRAMES_DIR, `${String(outFrameIdx).padStart(5, '0')}.png`);
      fs.writeFileSync(filePath, canvas.toBuffer('image/png'));
      outFrameIdx++;
    }
    console.log(`END_CARD ('EP02: Delete'): ${endFrames} frames`);
  }

  if (videoOnly) {
    const mp4Path = path.join(OUT_DIR, `ep01_${rangeTag}_video.mp4`);
    const ffArgs = [
      '-y',
      '-framerate',
      String(FPS),
      '-start_number',
      '0',
      '-i',
      path.join(FRAMES_DIR, '%05d.png'),
      '-an',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '18',
      mp4Path,
    ];
    execFileSync('ffmpeg', ffArgs, { stdio: 'inherit' });
    console.log(`Encoded silent video segment: ${mp4Path} (${outFrameIdx} frames, ${(outFrameIdx / FPS).toFixed(2)}s)`);

    if (!keepFrames) {
      fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
      console.log('Cleaned up PNG frames.');
    }
    return;
  }

  const contactPath = path.join(OUT_DIR, `ep01_${rangeTag}_contact.png`);
  await buildContactSheet(contactSamples, contactPath, width, height);
  console.log(`Wrote contact sheet: ${contactPath}`);

  const mp4Path = path.join(OUT_DIR, `ep01_${rangeTag}.mp4`);
  const rangeStart = selected[0].start;
  const rangeEnd = includeEndCard
    ? EP01_SHOT_TOTAL_SEC + EP01_END_CARD_SEC
    : selected[selected.length - 1].start + selected[selected.length - 1].dur;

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
    '-framerate',
    String(FPS),
    '-start_number',
    '0',
    '-i',
    path.join(FRAMES_DIR, '%05d.png'),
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

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
