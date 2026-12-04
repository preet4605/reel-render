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

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--all') all = true;
    else if (a === '--draft') draft = true;
    else if (a === '--keep-frames') keepFrames = true;
    else if (a === '--resume') { resume = true; keepFrames = true; }
    else if (a === '--shots' && argv[i + 1]) {
      shotsArg = argv[++i];
    } else if (a.startsWith('--shots=')) {
      shotsArg = a.slice('--shots='.length);
    }
  }

  if (!all && !shotsArg) {
    console.error('Usage: node films/root-access/ep01/render_ep01.mjs --shots S01-S03 | --all [--draft] [--keep-frames]');
    process.exit(1);
  }
  return { shotsArg, all, draft, keepFrames, resume };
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

async function main() {
  const { shotsArg, all, draft, keepFrames, resume } = parseArgs(process.argv.slice(2));
  const width = draft ? 540 : 1080;
  const height = draft ? 960 : 1920;
  const scale = width / 1080;

  const allShots = await loadShots();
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
    timings.push({ id: shot.id, frames: numFrames, elapsedMs, msPerFrame, implemented: shot.implemented });
    console.log(
      `${shot.id} (${shot.implemented ? 'shot' : 'slate'}): ${numFrames} frames in ${(elapsedMs / 1000).toFixed(2)}s (${msPerFrame.toFixed(1)} ms/frame)`,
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
