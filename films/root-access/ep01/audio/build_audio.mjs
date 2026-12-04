#!/usr/bin/env node
/**
 * build_audio.mjs — EP01 procedural audio mixer for ROOT ACCESS.
 *
 * Usage:
 *   node films/root-access/ep01/audio/build_audio.mjs
 *   node films/root-access/ep01/audio/build_audio.mjs --from 0 --to 7 --out out.wav
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderAmbience, renderSfx, SAMPLE_RATE } from './sfx.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../../../..');
const DEFAULT_CUES_PATH = path.join(__dirname, 'cues.json');
const DEFAULT_OUT_PATH = path.join(REPO_ROOT, 'films/root-access/renders/ep01/ep01_audio.wav');

function parseArgs(argv) {
  let from = null;
  let to = null;
  let out = DEFAULT_OUT_PATH;
  let cuesPath = DEFAULT_CUES_PATH;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--from' && argv[i + 1]) from = Number(argv[++i]);
    else if (a === '--to' && argv[i + 1]) to = Number(argv[++i]);
    else if (a === '--out' && argv[i + 1]) out = path.resolve(argv[++i]);
    else if (a === '--cues' && argv[i + 1]) cuesPath = path.resolve(argv[++i]);
  }

  return { from, to, out, cuesPath };
}

function runFfmpeg(args) {
  execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...args], {
    stdio: 'pipe',
  });
}

function mixStem(entries, dur, outWav) {
  if (entries.length === 0) return false;

  const args = ['-f', 'lavfi', '-i', `anullsrc=r=${SAMPLE_RATE}:cl=stereo:d=${dur.toFixed(4)}`];
  const filterParts = [];
  const mixLabels = ['[0:a]'];

  entries.forEach((entry, idx) => {
    const inputIdx = idx + 1;
    args.push('-i', entry.wavPath);

    const chain = [];
    if (entry.fadeIn > 0) {
      chain.push(`afade=t=in:st=0:d=${entry.fadeIn.toFixed(3)}`);
    }
    if (entry.fadeOut > 0 && entry.dur > entry.fadeOut) {
      const st = Math.max(0, entry.dur - entry.fadeOut);
      chain.push(`afade=t=out:st=${st.toFixed(3)}:d=${entry.fadeOut.toFixed(3)}`);
    }
    if (entry.fx === 'whisper-eq') {
      chain.push('highpass=f=180', 'lowpass=f=3800');
    }
    if (typeof entry.gainDb === 'number' && entry.gainDb !== 0) {
      chain.push(`volume=${entry.gainDb}dB`);
    }
    const delayMs = Math.max(0, Math.round(entry.offsetSec * 1000));
    if (delayMs > 0) {
      chain.push(`adelay=${delayMs}|${delayMs}`);
    }

    const label = `[s${idx}]`;
    const body = chain.length > 0 ? chain.join(',') : 'anull';
    filterParts.push(`[${inputIdx}:a]${body}${label}`);
    mixLabels.push(label);
  });

  filterParts.push(
    `${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=first:normalize=0[out]`,
  );

  args.push(
    '-filter_complex',
    filterParts.join(';'),
    '-map',
    '[out]',
    '-t',
    dur.toFixed(4),
    '-ar',
    String(SAMPLE_RATE),
    '-ac',
    '2',
    '-c:a',
    'pcm_s16le',
    outWav,
  );

  runFfmpeg(args);
  return true;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const cues = JSON.parse(fs.readFileSync(opts.cuesPath, 'utf8'));

  const from = opts.from ?? 0;
  const to = opts.to ?? cues.durationSec;
  const dur = to - from;
  if (!(dur > 0)) {
    throw new Error(`Invalid audio range [${from}..${to}]`);
  }

  fs.mkdirSync(path.dirname(opts.out), { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ep01-audio-'));

  try {
    const bedEntries = [];
    const sfxEntries = [];
    const voEntries = [];
    const sfxCache = new Map();

    // 1. Ambience beds
    cues.ambience.forEach((cue, i) => {
      const clipStart = Math.max(cue.start, from);
      const clipEnd = Math.min(cue.end, to);
      if (clipEnd <= clipStart) return;

      const clipDur = clipEnd - clipStart;
      const wavPath = path.join(tmpDir, `bed_${i}_${cue.name}.wav`);
      renderAmbience(cue.name, clipDur, wavPath);

      bedEntries.push({
        wavPath,
        offsetSec: clipStart - from,
        dur: clipDur,
        gainDb: cue.gainDb ?? 0,
        fadeIn: clipStart === cue.start ? (cue.fadeIn ?? 0) : 0,
        fadeOut: clipEnd === cue.end ? (cue.fadeOut ?? 0) : 0,
        fx: 'none',
      });
    });

    // 2. One-shot SFX
    cues.sfx.forEach((cue) => {
      if (cue.t < from || cue.t >= to) return;

      let cachedPath = sfxCache.get(cue.name);
      if (!cachedPath) {
        cachedPath = path.join(tmpDir, `sfx_${cue.name}.wav`);
        renderSfx(cue.name, cachedPath);
        sfxCache.set(cue.name, cachedPath);
      }

      sfxEntries.push({
        wavPath: cachedPath,
        offsetSec: cue.t - from,
        dur: 0,
        gainDb: cue.gainDb ?? 0,
        fadeIn: 0,
        fadeOut: 0,
        fx: 'none',
      });
    });

    // 3. Optional VO lines (skip silently if wav not recorded yet)
    const voDir = path.resolve(REPO_ROOT, cues.voDir || path.join(__dirname, 'vo'));
    cues.vo.forEach((cue) => {
      if (cue.t < from || cue.t >= to) return;
      const wavPath = path.join(voDir, `${cue.lineId}.wav`);
      if (!fs.existsSync(wavPath)) return;

      voEntries.push({
        wavPath,
        offsetSec: cue.t - from,
        dur: 0,
        gainDb: cue.gainDb ?? 0,
        fadeIn: 0,
        fadeOut: 0,
        fx: cue.fx ?? 'none',
      });
    });

    // Pre-mix stems separately to keep ffmpeg filtergraph small & fast
    const stems = [];
    const bedsWav = path.join(tmpDir, 'stem_beds.wav');
    if (mixStem(bedEntries, dur, bedsWav)) stems.push(bedsWav);

    const sfxWav = path.join(tmpDir, 'stem_sfx.wav');
    if (mixStem(sfxEntries, dur, sfxWav)) stems.push(sfxWav);

    const voWav = path.join(tmpDir, 'stem_vo.wav');
    if (mixStem(voEntries, dur, voWav)) stems.push(voWav);

    const args = [];
    const filterParts = [];

    if (stems.length === 0) {
      args.push('-f', 'lavfi', '-i', `anullsrc=r=${SAMPLE_RATE}:cl=stereo:d=${dur.toFixed(4)}`);
      filterParts.push('[0:a]anull[pre]');
    } else if (stems.length === 1) {
      args.push('-i', stems[0]);
      filterParts.push('[0:a]anull[pre]');
    } else {
      stems.forEach((s) => args.push('-i', s));
      const labels = stems.map((_, idx) => `[${idx}:a]`).join('');
      filterParts.push(`${labels}amix=inputs=${stems.length}:duration=first:normalize=0[pre]`);
    }

    // Apply explicit silence windows
    const silenceFilters = [];
    for (const sil of cues.silences || []) {
      const s0 = Math.max(sil.start, from) - from;
      const s1 = Math.min(sil.end, to) - from;
      if (s1 > s0) {
        silenceFilters.push(`volume=enable='between(t,${s0.toFixed(4)},${s1.toFixed(4)})':volume=0`);
      }
    }

    const postChain = [...silenceFilters, 'volume=4.0dB', 'alimiter=limit=0.84:level=disabled'].join(',');
    filterParts.push(`[pre]${postChain}[final]`);

    args.push(
      '-filter_complex',
      filterParts.join(';'),
      '-map',
      '[final]',
      '-t',
      dur.toFixed(4),
      '-ar',
      String(SAMPLE_RATE),
      '-ac',
      '2',
      '-c:a',
      'pcm_s16le',
      opts.out,
    );

    runFfmpeg(args);
    console.log(
      `Built EP01 audio [${from.toFixed(2)}s..${to.toFixed(2)}s] -> ${opts.out} (beds=${bedEntries.length}, sfx=${sfxEntries.length}, vo=${voEntries.length})`,
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
