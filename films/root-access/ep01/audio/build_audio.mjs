#!/usr/bin/env node
/**
 * build_audio.mjs — EP01 v4.1 procedural audio mixer for ROOT ACCESS.
 *
 * 4-stem architecture (48 kHz stereo, 24-bit pcm_s24le intermediates):
 *   1. stem_beds.wav  — ambience beds (ducked under active VO)
 *   2. stem_music.wav — title sting, motifs, sub-bass drones (ducked under active VO)
 *   3. stem_sfx.wav   — one-shot foley, UI ticks, breath cues, transitions
 *   4. stem_vo.wav    — dialogue lines (skipped with warning if missing, or --no-vo)
 *
 * Usage:
 *   node films/root-access/ep01/audio/build_audio.mjs --no-vo
 *   node films/root-access/ep01/audio/build_audio.mjs --from 0 --to 7 --out out.wav
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EP01_LINE_SPEAKERS } from '../lib/lipsync.mjs';
import { listRecipes, renderAmbience, renderSfx, SAMPLE_RATE } from './sfx.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../../../..');
const DEFAULT_CUES_PATH = path.join(__dirname, 'cues.json');
const DEFAULT_OUT_DIR = path.join(REPO_ROOT, 'films/root-access/renders/ep01_v4/audio');
const DEFAULT_OUT_PATH = path.join(DEFAULT_OUT_DIR, 'ep01_audio.wav');
const DEFAULT_PREVIEW_PATH = path.join(DEFAULT_OUT_DIR, 'sfx_music_preview.wav');

const TARGET_LUFS = -14.0;
const TRUE_PEAK_LIMIT = 0.78; // ensures inter-sample true peak <= -1.0 dBTP
const VO_TARGET_LUFS = -18.0;
const VO_TRUE_PEAK_LIMIT = 0.891; // -1.0 dBTP per-line ceiling
const EXTERNAL_MUSIC_BASE_GAIN_DB = -5.0;
const VO_DUCK_MUSIC_DB = -7.5;
const VO_DUCK_BEDS_DB = -3.5;
const VO_DUCK_SFX_DB = -3.5;
const VO_DUCK_LEAD_IN_SEC = 0.15;
const VO_DUCK_FADE_DOWN_SEC = 0.35;
const VO_DUCK_FADE_UP_SEC = 0.9;
const VO_DUCK_MERGE_GAP_SEC = 2.5;
const SHOP_WET_GAIN = '0.035'; // ~ -29.1 dB
const ALLEY_WET_GAIN = '1.0';
const ALLEY_CLOSE_WET_GAIN = '0.50';

function parseArgs(argv) {
  let from = null;
  let to = null;
  let out = null;
  let cuesPath = DEFAULT_CUES_PATH;
  let noVo = false;
  let aacOut = null;
  let voStem = null;
  let bgStem = null;
  let musicStem = null;
  let voReel = null;
  let musicFile = null;
  const voOverrides = {};

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--from' && argv[i + 1]) from = Number(argv[++i]);
    else if (a === '--to' && argv[i + 1]) to = Number(argv[++i]);
    else if (a === '--out' && argv[i + 1]) out = path.resolve(argv[++i]);
    else if (a === '--cues' && argv[i + 1]) cuesPath = path.resolve(argv[++i]);
    else if (a === '--no-vo') noVo = true;
    else if (a === '--aac' && argv[i + 1]) aacOut = path.resolve(argv[++i]);
    else if (a === '--vo-stem' && argv[i + 1]) voStem = path.resolve(argv[++i]);
    else if (a === '--bg-stem' && argv[i + 1]) bgStem = path.resolve(argv[++i]);
    else if (a === '--music-stem' && argv[i + 1]) musicStem = path.resolve(argv[++i]);
    else if (a === '--vo-reel' && argv[i + 1]) voReel = path.resolve(argv[++i]);
    else if (a === '--music' && argv[i + 1]) musicFile = path.resolve(argv[++i]);
    else if (a === '--vo-override' && argv[i + 1]) {
      const spec = argv[++i];
      const eq = spec.indexOf('=');
      if (eq > 0) {
        voOverrides[spec.slice(0, eq)] = path.resolve(spec.slice(eq + 1));
      }
    }
  }

  if (!out) {
    out = noVo ? DEFAULT_PREVIEW_PATH : DEFAULT_OUT_PATH;
  }
  if (!voReel && !noVo && from === null && to === null) {
    voReel = path.join(path.dirname(out), 'vo_reel.wav');
  }

  return { from, to, out, cuesPath, noVo, aacOut, voStem, bgStem, musicStem, voReel, musicFile, voOverrides };
}

function runFfmpeg(args) {
  execFileSync('timeout', ['300', 'ffmpeg', '-y', '-nostdin', '-threads', '1', '-hide_banner', '-loglevel', 'error', ...args], {
    stdio: 'pipe',
  });
}

function measureIntegratedLufs(wavPath) {
  const out = execFileSync(
    'timeout',
    ['300', 'ffmpeg', '-hide_banner', '-i', wavPath, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
  // ffmpeg writes ebur128 summary to stderr, which execFileSync throws or captures;
  // redirect via shell or read stderr from spawnSync if needed.
  return out;
}

function getIntegratedLufs(wavPath) {
  try {
    const res = execFileSync(
      'bash',
      ['-lc', `timeout 300 ffmpeg -nostdin -threads 1 -hide_banner -i "${wavPath}" -af ebur128=peak=true -f null - 2>&1`],
      { encoding: 'utf8' },
    );
    const match = res.match(/Summary:[\s\S]*?I:\s+(-?\d+(?:\.\d+)?)\s+LUFS/);
    return match ? Number(match[1]) : null;
  } catch {
    return null;
  }
}

function measureLufsWithFilters(wavPath, filters = []) {
  try {
    const af = [...filters, 'ebur128=peak=true'].join(',');
    const res = execFileSync(
      'bash',
      ['-lc', `timeout 120 ffmpeg -nostdin -threads 1 -hide_banner -i "${wavPath}" -af "${af}" -f null - 2>&1`],
      { encoding: 'utf8' },
    );
    const match = res.match(/Summary:[\s\S]*?I:\s+(-?\d+(?:\.\d+)?)\s+LUFS/);
    return match ? Number(match[1]) : null;
  } catch {
    return null;
  }
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function writeStereoWav24(outPath, sampleRate, left, right) {
  const n = left.length;
  const dataBytes = n * 2 * 3;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2 * 3, 28);
  buf.writeUInt16LE(6, 32);
  buf.writeUInt16LE(24, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  let off = 44;
  for (let i = 0; i < n; i++) {
    for (const val of [left[i], right[i]]) {
      const clamped = Math.max(-1, Math.min(1, val));
      const iv = Math.round(clamped * 8388607);
      const u = iv < 0 ? iv + 16777216 : iv;
      buf[off++] = u & 0xff;
      buf[off++] = (u >> 8) & 0xff;
      buf[off++] = (u >> 16) & 0xff;
    }
  }
  fs.writeFileSync(outPath, buf);
}

function generateSpaceIr(space, outPath) {
  const sr = SAMPLE_RATE;
  if (space === 'shop') {
    // Early reflections only (< 0.2 s), no long diffuse tail
    const dur = 0.18;
    const n = Math.round(dur * sr);
    const left = new Float64Array(n);
    const right = new Float64Array(n);
    const taps = [
      [0.011, 0.55, 0.013, 0.50],
      [0.016, 0.38, 0.0175, 0.40],
      [0.022, 0.24, 0.024, 0.22],
      [0.031, 0.12, 0.034, 0.11],
    ];
    for (const [tl, gl, tr, gr] of taps) {
      const il = Math.round(tl * sr);
      const ir = Math.round(tr * sr);
      if (il < n) left[il] += gl;
      if (ir < n) right[ir] += gr;
    }
    writeStereoWav24(outPath, sr, left, right);
    return outPath;
  }

  if (space === 'alley') {
    const dur = 0.24;
    const n = Math.round(dur * sr);
    const left = new Float64Array(n);
    const right = new Float64Array(n);
    const rand = mulberry32(0x414c4c45);
    // Single soft concrete wall slapback at ~-28 dB (0.040 linear)
    const slap = Math.round(0.085 * sr);
    if (slap < n) {
      left[slap] += 0.040;
      right[slap] += 0.035;
    }
    // Short diffuse concrete tail at ~-32 dB (0.025 linear), fading out before 0.24 s
    let lpL = 0;
    let lpR = 0;
    const startIdx = Math.round(0.020 * sr);
    const fadeStart = Math.round(0.19 * sr);
    for (let i = startIdx; i < n; i++) {
      const t = i / sr;
      const env = Math.exp((-6.907755 * t) / 0.16);
      const fade = i > fadeStart ? Math.max(0, (n - i) / (n - fadeStart)) : 1.0;
      const nL = (rand() * 2 - 1) * env * fade * 0.025;
      const nR = (rand() * 2 - 1) * env * fade * 0.025;
      lpL = lpL * 0.55 + nL * 0.45;
      lpR = lpR * 0.55 + nR * 0.45;
      left[i] += lpL;
      right[i] += lpR;
    }
    writeStereoWav24(outPath, sr, left, right);
    return outPath;
  }

  return null;
}

function getWavDuration(wavPath) {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', wavPath],
    { encoding: 'utf8' },
  );
  return Number(out.trim());
}

function getVoOffsetDb(cue, speaker) {
  let offset = 0.0;
  if (cue.fx === 'whisper-eq') offset -= 2.0;
  else if (cue.fx === 'helmet-eq' || cue.fx === 'pa-vocoder') offset += 0.0;
  else if (speaker !== 'KAEL' && (cue.shout || cue.panic)) offset += 1.0;

  if (cue.space === 'alley') {
    if (cue.distance === 'wide') offset -= 2.0;
    else if (cue.distance === 'medium') offset -= 1.5;
  }
  return offset;
}

function prepareLeveledVoEntry(cue, wavPath, tmpDir, from, spaceAssets) {
  const speaker = cue.speaker || EP01_LINE_SPEAKERS[cue.lineId] || 'UNKNOWN';
  const fxFilters = [...getVoFxFilters(cue.fx)];
  if (speaker === 'KAEL') {
    // Tame bright kid voice above 4 kHz and soften sibilance before leveling
    fxFilters.push('highshelf=f=4000:t=q:w=0.7:g=-2', 'deesser=i=0.25:m=0.4:f=0.5:s=o');
  }

  const space = cue.space || 'none';
  if (space === 'shop') {
    // Small cluttered room warmth
    fxFilters.push('equalizer=f=240:t=q:w=1.2:g=2.0');
  } else if (space === 'alley' && (cue.distance === 'wide' || cue.distance === 'medium')) {
    // Gentle HF roll-off above ~8 kHz for wide/medium shots
    fxFilters.push('highshelf=f=8000:t=q:w=0.7:g=-5.0');
  }

  const spaceWavPath = path.join(tmpDir, `vo_space_${cue.lineId}.wav`);
  const irPath = spaceAssets.irs[space] || null;
  if (irPath) {
    const wetGain =
      space === 'shop'
        ? SHOP_WET_GAIN
        : cue.distance === 'close'
          ? ALLEY_CLOSE_WET_GAIN
          : ALLEY_WET_GAIN;
    const preChain = fxFilters.length > 0 ? `${fxFilters.join(',')},` : '';
    const fc = `[0:a]aformat=channel_layouts=stereo,${preChain}asplit=2[dry][wet_in];[wet_in][1:a]afir=dry=1.0:wet=1.0:gtype=none:irnorm=-1:irgain=1.0,volume=${wetGain}[wet];[dry][wet]amix=inputs=2:duration=first:normalize=0[out]`;
    runFfmpeg([
      '-i',
      wavPath,
      '-i',
      irPath,
      '-filter_complex',
      fc,
      '-map',
      '[out]',
      '-ar',
      String(SAMPLE_RATE),
      '-ac',
      '2',
      '-c:a',
      'pcm_s24le',
      spaceWavPath,
    ]);
  } else {
    const chain = fxFilters.length > 0 ? fxFilters : ['anull'];
    runFfmpeg([
      '-i',
      wavPath,
      '-af',
      chain.join(','),
      '-ar',
      String(SAMPLE_RATE),
      '-ac',
      '2',
      '-c:a',
      'pcm_s24le',
      spaceWavPath,
    ]);
  }

  const postFxLufs = getIntegratedLufs(spaceWavPath);
  const offsetDb = getVoOffsetDb(cue, speaker);
  const targetLufs = VO_TARGET_LUFS + offsetDb;
  let gainDb = 0;
  if (postFxLufs !== null && Number.isFinite(postFxLufs) && postFxLufs > -60) {
    gainDb = Math.max(-18, Math.min(18, targetLufs - postFxLufs));
  }

  const leveledWavPath = path.join(tmpDir, `vo_leveled_${cue.lineId}.wav`);
  const levelChain = [
    `volume=${gainDb.toFixed(2)}dB`,
    `alimiter=limit=${VO_TRUE_PEAK_LIMIT}:attack=5:release=50:level=disabled`,
  ];

  if (space === 'alley') {
    const dur = getWavDuration(spaceWavPath);
    const bleedPath = path.join(tmpDir, `vo_rain_bleed_${cue.lineId}.wav`);
    renderAmbience('rain_wash', Math.max(0.2, dur), bleedPath);
    const fadeOutSt = Math.max(0, dur - 0.04);
    const bleedFilter = `[0:a]${levelChain.join(',')}[v];[1:a]atrim=0:${dur.toFixed(4)},afade=t=in:st=0:d=0.04,afade=t=out:st=${fadeOutSt.toFixed(4)}:d=0.04,volume=-28dB[rb];[v][rb]amix=inputs=2:duration=first:normalize=0[out]`;
    runFfmpeg([
      '-i',
      spaceWavPath,
      '-i',
      bleedPath,
      '-filter_complex',
      bleedFilter,
      '-map',
      '[out]',
      '-ar',
      String(SAMPLE_RATE),
      '-ac',
      '2',
      '-c:a',
      'pcm_s24le',
      leveledWavPath,
    ]);
  } else {
    runFfmpeg([
      '-i',
      spaceWavPath,
      '-af',
      levelChain.join(','),
      '-ar',
      String(SAMPLE_RATE),
      '-ac',
      '2',
      '-c:a',
      'pcm_s24le',
      leveledWavPath,
    ]);
  }

  return {
    wavPath: leveledWavPath,
    offsetSec: cue.t - from,
    dur: 0,
    gainDb: 0,
    fadeIn: 0,
    fadeOut: 0,
    fx: 'none',
    lineId: cue.lineId,
    speaker,
    space,
    postFxLufs,
    targetLufs,
    levelGainDb: gainDb,
  };
}

function buildVoReel(voEntries, outPath) {
  if (voEntries.length === 0) return;
  const args = [];
  const filterParts = [];
  const concatInputs = [];
  voEntries.forEach((entry, idx) => {
    args.push('-i', entry.wavPath);
    if (idx < voEntries.length - 1) {
      filterParts.push(`[${idx}:a]apad=pad_dur=0.5[v${idx}]`);
      concatInputs.push(`[v${idx}]`);
    } else {
      filterParts.push(`[${idx}:a]anull[v${idx}]`);
      concatInputs.push(`[v${idx}]`);
    }
  });
  filterParts.push(`${concatInputs.join('')}concat=n=${voEntries.length}:v=0:a=1[out]`);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  runFfmpeg([
    ...args,
    '-filter_complex',
    filterParts.join(';'),
    '-map',
    '[out]',
    '-ar',
    String(SAMPLE_RATE),
    '-ac',
    '2',
    '-c:a',
    'pcm_s24le',
    outPath,
  ]);
}

function getVoFxFilters(fx) {
  switch (fx) {
    case 'whisper-eq':
      return ['highpass=f=180', 'lowpass=f=3800'];
    case 'helmet-eq':
      return [
        'highpass=f=220',
        'lowpass=f=3600',
        'equalizer=f=1100:t=q:w=1.4:g=3',
        'aecho=0.8:0.85:12:0.08',
      ];
    case 'pa-vocoder':
      return [
        'highpass=f=300',
        'lowpass=f=2800',
        'tremolo=f=30:d=0.45',
        'aecho=0.8:0.6:18:0.09',
      ];
    default:
      return [];
  }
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
    chain.push(...getVoFxFilters(entry.fx));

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
    'pcm_s24le',
    outWav,
  );

  runFfmpeg(args);
  return true;
}

function buildEnvelopeFilters(windows, dur, isVacuum) {
  if (windows.length === 0) return [];
  const filters = ['asetnsamples=n=256'];
  for (const win of windows) {
    const fi = Math.max(0, win.fadeIn);
    const fo = Math.max(0, win.fadeOut);
    const a = Math.max(0, win.s0 - fi);
    const b = Math.min(dur, win.s1 + fo);
    const d = isVacuum ? 0 : Math.pow(10, win.dipDb / 20);
    const dStr = d.toFixed(6);
    const lnD = !isVacuum && d > 0 ? Math.log(d).toFixed(6) : null;

    let afterS1 = '1';
    if (b > win.s1) {
      const upExpr = lnD
        ? `exp(${lnD}*(1-(t-${win.s1.toFixed(4)})/${(b - win.s1).toFixed(4)}))`
        : `${dStr}+(1-${dStr})*(t-${win.s1.toFixed(4)})/${(b - win.s1).toFixed(4)}`;
      afterS1 = `if(lt(t,${b.toFixed(4)}),${upExpr},1)`;
    }

    const fromS0 = `if(lt(t,${win.s1.toFixed(4)}),${dStr},${afterS1})`;
    let expr;
    if (win.s0 > a) {
      const downExpr = lnD
        ? `exp(${lnD}*(t-${a.toFixed(4)})/${(win.s0 - a).toFixed(4)})`
        : `1-(1-${dStr})*(t-${a.toFixed(4)})/${(win.s0 - a).toFixed(4)}`;
      expr = `if(lt(t,${a.toFixed(4)}),1,if(lt(t,${win.s0.toFixed(4)}),${downExpr},${fromS0}))`;
    } else {
      expr = `if(lt(t,${win.s0.toFixed(4)}),1,${fromS0})`;
    }
    filters.push(`volume='${expr}':eval=frame`);
  }
  return filters;
}

function mergeVoSpans(voEntries, dur) {
  if (voEntries.length === 0) return [];
  const spans = voEntries
    .map((e) => {
      const d = getWavDuration(e.wavPath);
      return [Math.max(0, e.offsetSec), Math.min(dur, e.offsetSec + d)];
    })
    .sort((a, b) => a[0] - b[0]);

  const merged = [];
  for (const [s, e] of spans) {
    if (merged.length && s - merged[merged.length - 1][1] < VO_DUCK_MERGE_GAP_SEC) {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], e);
    } else {
      merged.push([s, e]);
    }
  }
  return merged;
}

function buildVoDuckWindows(mergedSpans, dur, duckDb) {
  return mergedSpans.map(([s, e]) => {
    const a = Math.max(0, s - VO_DUCK_LEAD_IN_SEC);
    const s0 = Math.min(e, a + VO_DUCK_FADE_DOWN_SEC);
    const fadeIn = Math.max(0, s0 - a);
    const fadeOut = Math.min(VO_DUCK_FADE_UP_SEC, Math.max(0, dur - e));
    return { s0, s1: e, fadeIn, fadeOut, dipDb: duckDb };
  });
}

function collectBedEntries(cuesList, from, to, tmpDir, prefix) {
  const entries = [];
  const { ambience } = listRecipes();
  const ambienceSet = new Set(ambience);
  (cuesList || []).forEach((cue, i) => {
    const clipStart = Math.max(cue.start, from);
    const clipEnd = Math.min(cue.end, to);
    if (clipEnd <= clipStart) return;

    const clipDur = clipEnd - clipStart;
    const wavPath = path.join(tmpDir, `${prefix}_${i}_${cue.name}.wav`);
    let actualDur = clipDur;
    if (ambienceSet.has(cue.name)) {
      renderAmbience(cue.name, clipDur, wavPath);
    } else {
      actualDur = renderSfx(cue.name, wavPath);
    }

    entries.push({
      wavPath,
      offsetSec: clipStart - from,
      dur: Math.min(clipDur, actualDur),
      gainDb: cue.gainDb ?? 0,
      fadeIn: clipStart === cue.start ? (cue.fadeIn ?? 0) : 0,
      fadeOut: clipEnd === cue.end ? (cue.fadeOut ?? 0) : 0,
      fx: 'none',
    });
  });
  return entries;
}

function buildIntroBoostFilter(introBoost, timeOffsetSec = 0) {
  const rawPoints = introBoost?.points;
  if (!Array.isArray(rawPoints) || rawPoints.length === 0) return null;
  const pts = rawPoints
    .map((p) => ({ t: Number(p.t), db: Number(p.db) }))
    .filter((p) => Number.isFinite(p.t) && Number.isFinite(p.db))
    .sort((a, b) => a.t - b.t);
  if (pts.length === 0) return null;
  const lnGain = (db) => (db * Math.LN10) / 20;
  const tt = timeOffsetSec > 0 ? `(t+${timeOffsetSec.toFixed(4)})` : 't';
  let expr = Math.exp(lnGain(pts[pts.length - 1].db)).toFixed(6);
  for (let i = pts.length - 2; i >= 0; i--) {
    const a = pts[i];
    const b = pts[i + 1];
    const ga = lnGain(a.db).toFixed(6);
    const gb = lnGain(b.db).toFixed(6);
    const seg =
      b.t > a.t
        ? `exp(${ga}+(${gb}-${ga})*(${tt}-${a.t.toFixed(4)})/${(b.t - a.t).toFixed(4)})`
        : Math.exp(lnGain(a.db)).toFixed(6);
    expr = `if(lt(${tt},${b.t.toFixed(4)}),${seg},${expr})`;
  }
  return `asetnsamples=n=256,volume='${expr}':eval=frame`;
}

function buildMusicStem(bedFile, outro, fullDur, from, to, introBoost, outWav) {
  const dur = to - from;
  const compChain = `acompressor=threshold=-22dB:ratio=2.5:attack=80:release=600:makeup=2dB,volume=${EXTERNAL_MUSIC_BASE_GAIN_DB}dB`;
  const trimSlice =
    from > 0 || to < fullDur
      ? `,atrim=start=${from.toFixed(4)}:end=${to.toFixed(4)},asetpts=PTS-STARTPTS`
      : '';
  const tailChain = `apad=whole_dur=${fullDur.toFixed(4)},atrim=0:${fullDur.toFixed(4)}${trimSlice},apad=whole_dur=${dur.toFixed(4)},atrim=0:${dur.toFixed(4)}`;

  const cfDur = Number(outro?.crossfadeDurSec ?? 0);
  const cfStart = Number(outro?.crossfadeStartSec ?? NaN);
  const srcStart = Number(outro?.sourceStartSec ?? NaN);
  if (!outro?.sourceFile || !(cfDur > 0) || !Number.isFinite(cfStart) || !Number.isFinite(srcStart)) {
    const boost = buildIntroBoostFilter(introBoost, from);
    const chain = boost ? `${compChain},${boost}` : compChain;
    runFfmpeg([
      '-ss',
      from.toFixed(4),
      '-t',
      dur.toFixed(4),
      '-i',
      bedFile,
      '-af',
      `${chain},apad=whole_dur=${dur.toFixed(4)},atrim=0:${dur.toFixed(4)}`,
      '-ar',
      String(SAMPLE_RATE),
      '-ac',
      '2',
      '-c:a',
      'pcm_s24le',
      outWav,
    ]);
    return;
  }

  const endingFile = path.resolve(REPO_ROOT, outro.sourceFile);
  if (!fs.existsSync(endingFile)) {
    throw new Error(`Outro ending music file not found: ${endingFile}`);
  }
  const cfEnd = cfStart + cfDur;
  const inGainDb = Number(outro.incomingGainDb ?? 0);
  const inGainChain = inGainDb !== 0 ? `,volume=${inGainDb.toFixed(2)}dB` : '';
  const boost = buildIntroBoostFilter(introBoost, 0);
  const postChain = boost ? `${compChain},${boost}` : compChain;
  const filterParts = [
    `[0:a]aresample=${SAMPLE_RATE},aformat=channel_layouts=stereo,asetpts=PTS-STARTPTS,apad=whole_dur=${cfEnd.toFixed(4)},atrim=0:${cfEnd.toFixed(4)}[ahead]`,
    `[1:a]aresample=${SAMPLE_RATE},aformat=channel_layouts=stereo,asetpts=PTS-STARTPTS${inGainChain}[bend]`,
    `[ahead][bend]acrossfade=d=${cfDur.toFixed(4)}:c1=qsin:c2=qsin[join]`,
    `[join]${postChain},${tailChain}[out]`,
  ];

  runFfmpeg([
    '-i',
    bedFile,
    '-ss',
    srcStart.toFixed(4),
    '-i',
    endingFile,
    '-filter_complex',
    filterParts.join(';'),
    '-map',
    '[out]',
    '-ar',
    String(SAMPLE_RATE),
    '-ac',
    '2',
    '-c:a',
    'pcm_s24le',
    outWav,
  ]);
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
    // 1. Ambience beds -> stem_beds.wav
    const bedEntries = collectBedEntries(cues.ambience, from, to, tmpDir, 'bed');

    // 2. Music cues -> stem_music.wav (or external --music stem)
    const musicWav = path.join(tmpDir, 'stem_music.wav');
    let musicEntries = [];
    let hasMusic = false;
    if (opts.musicFile) {
      if (!fs.existsSync(opts.musicFile)) {
        throw new Error(`External music file not found: ${opts.musicFile}`);
      }
      buildMusicStem(opts.musicFile, cues.outroMusic, cues.durationSec, from, to, cues.introBoost, musicWav);
      hasMusic = true;
    } else {
      musicEntries = collectBedEntries(cues.music, from, to, tmpDir, 'music');
      hasMusic = mixStem(musicEntries, dur, musicWav);
    }

    // 3. One-shot SFX -> stem_sfx.wav
    const sfxEntries = [];
    const sfxCache = new Map();
    (cues.sfx || []).forEach((cue) => {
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

    // 4. Optional VO lines -> stem_vo.wav (skip with warning if wav missing)
    const voEntries = [];
    if (!opts.noVo) {
      const spaceAssets = {
        irs: {
          shop: generateSpaceIr('shop', path.join(tmpDir, 'ir_shop.wav')),
          alley: generateSpaceIr('alley', path.join(tmpDir, 'ir_alley.wav')),
        },
      };
      const voDir = path.resolve(REPO_ROOT, cues.voDir || path.join(__dirname, 'vo'));
      (cues.vo || []).forEach((cue) => {
        if (cue.t < from || cue.t >= to) return;
        const wavPath = opts.voOverrides[cue.lineId] || path.join(voDir, `${cue.lineId}.wav`);
        if (!fs.existsSync(wavPath)) {
          console.warn(`[WARN] Missing VO file, skipping: ${wavPath}`);
          return;
        }

        voEntries.push(prepareLeveledVoEntry(cue, wavPath, tmpDir, from, spaceAssets));
      });
    }

    const bedsWav = path.join(tmpDir, 'stem_beds.wav');
    const hasBeds = mixStem(bedEntries, dur, bedsWav);

    const sfxWav = path.join(tmpDir, 'stem_sfx.wav');
    const hasSfx = mixStem(sfxEntries, dur, sfxWav);

    const voWav = path.join(tmpDir, 'stem_vo.wav');
    const hasVo = mixStem(voEntries, dur, voWav);

    if (hasVo && opts.voStem) {
      fs.mkdirSync(path.dirname(opts.voStem), { recursive: true });
      fs.copyFileSync(voWav, opts.voStem);
    }
    if (hasVo && opts.voReel) {
      buildVoReel(voEntries, opts.voReel);
    }

    // Combine stems with VO ducking (-10 to -12 dB on beds & music when VO is active)
    const args = [];
    const filterParts = [];
    const mixInputs = [];
    let inputIdx = 0;

    let bedsIdx = null;
    let musicIdx = null;
    let sfxIdx = null;
    let voIdx = null;

    if (hasBeds) {
      args.push('-i', bedsWav);
      bedsIdx = inputIdx++;
    }
    if (hasMusic) {
      args.push('-i', musicWav);
      musicIdx = inputIdx++;
    }
    if (hasSfx) {
      args.push('-i', sfxWav);
      sfxIdx = inputIdx++;
    }
    if (hasVo) {
      args.push('-i', voWav);
      voIdx = inputIdx++;
    }

    const dipWindows = [];
    const vacuumWindows = [];
    for (const sil of cues.silences || []) {
      const s0 = Math.max(sil.start, from) - from;
      const s1 = Math.min(sil.end, to) - from;
      if (s1 <= s0) continue;
      const mode = sil.mode || 'dip';
      if (mode === 'vacuum') {
        vacuumWindows.push({
          s0,
          s1,
          fadeIn: sil.fadeIn ?? 0,
          fadeOut: sil.fadeOut ?? 0,
          dipDb: -Infinity,
        });
      } else {
        dipWindows.push({
          s0,
          s1,
          fadeIn: sil.fadeIn ?? 0.08,
          fadeOut: sil.fadeOut ?? 0.08,
          dipDb: sil.dipDb ?? -16,
        });
      }
    }

    let bedsLabel = hasBeds ? `[${bedsIdx}:a]` : null;
    let musicLabel = hasMusic ? `[${musicIdx}:a]` : null;
    let sfxLabel = hasSfx ? `[${sfxIdx}:a]` : null;
    let voLabel = hasVo ? `[${voIdx}:a]` : null;

    if (inputIdx === 0) {
      args.push('-f', 'lavfi', '-i', `anullsrc=r=${SAMPLE_RATE}:cl=stereo:d=${dur.toFixed(4)}`);
      filterParts.push('[0:a]anull[pre]');
    } else {

      if (hasVo && (hasBeds || hasMusic || hasSfx)) {
        const mergedVoSpans = mergeVoSpans(voEntries, dur);
        if (hasBeds) {
          const bedDuck = buildEnvelopeFilters(buildVoDuckWindows(mergedVoSpans, dur, VO_DUCK_BEDS_DB), dur, false).join(',');
          filterParts.push(`${bedsLabel}${bedDuck}[beds_d]`);
          bedsLabel = '[beds_d]';
        }
        if (hasMusic) {
          const musicDuck = buildEnvelopeFilters(buildVoDuckWindows(mergedVoSpans, dur, VO_DUCK_MUSIC_DB), dur, false).join(',');
          filterParts.push(`${musicLabel}${musicDuck}[music_d]`);
          musicLabel = '[music_d]';
        }
        if (hasSfx) {
          const sfxDuck = buildEnvelopeFilters(buildVoDuckWindows(mergedVoSpans, dur, VO_DUCK_SFX_DB), dur, false).join(',');
          filterParts.push(`${sfxLabel}${sfxDuck}[sfx_d]`);
          sfxLabel = '[sfx_d]';
        }
      }

      if (dipWindows.length > 0) {
        const dipChain = buildEnvelopeFilters(dipWindows, dur, false).join(',');
        if (musicLabel) {
          filterParts.push(`${musicLabel}${dipChain}[music_dip]`);
          musicLabel = '[music_dip]';
        }
        if (sfxLabel) {
          filterParts.push(`${sfxLabel}${dipChain}[sfx_dip]`);
          sfxLabel = '[sfx_dip]';
        }
      }

      if (bedsLabel) mixInputs.push(bedsLabel);
      if (musicLabel) mixInputs.push(musicLabel);
      if (voLabel) mixInputs.push(voLabel);
      if (sfxLabel) mixInputs.push(sfxLabel);

      if (mixInputs.length === 1) {
        filterParts.push(`${mixInputs[0]}anull[pre]`);
      } else {
        filterParts.push(
          `${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=longest:normalize=0[pre]`,
        );
      }
    }

    // Apply explicit vacuum windows and optional masterFade to the full mix
    const vacuumFilters = buildEnvelopeFilters(vacuumWindows, dur, true);
    const masterFadeFilters = [];
    if (cues.masterFade && cues.masterFade.outEndSec > cues.masterFade.outStartSec) {
      const fadeSt = cues.masterFade.outStartSec - from;
      const fadeEnd = cues.masterFade.outEndSec - from;
      if (fadeEnd > 0 && fadeSt < dur) {
        const stClamped = Math.max(0, fadeSt);
        const fadeDur = Math.max(0.01, fadeEnd - stClamped);
        const curve = cues.masterFade.curve || 'cbr';
        masterFadeFilters.push(`afade=t=out:st=${stClamped.toFixed(4)}:d=${fadeDur.toFixed(4)}:curve=${curve}`);
      }
    }
    const preMasterWav = path.join(tmpDir, 'pre_master.wav');
    const preFilters = [...vacuumFilters, ...masterFadeFilters];
    const preChain = preFilters.length > 0 ? preFilters.join(',') : 'anull';
    filterParts.push(`[pre]${preChain},apad=whole_dur=${dur.toFixed(4)},atrim=0:${dur.toFixed(4)}[pre_sil]`);

    runFfmpeg([
      ...args,
      '-filter_complex',
      filterParts.join(';'),
      '-map',
      '[pre_sil]',
      '-t',
      dur.toFixed(4),
      '-ar',
      String(SAMPLE_RATE),
      '-ac',
      '2',
      '-c:a',
      'pcm_s24le',
      preMasterWav,
    ]);

    // Linear gain calibration to target -14.0 LUFS + true-peak limiter <= -1.0 dBTP
    const measuredLufs = getIntegratedLufs(preMasterWav);
    let gainDb = 4.0;
    if (measuredLufs !== null && Number.isFinite(measuredLufs) && measuredLufs > -60) {
      gainDb = Math.max(-12, Math.min(18, TARGET_LUFS - measuredLufs));
    }

    const masterFilter = `volume=${gainDb.toFixed(2)}dB,alimiter=limit=${TRUE_PEAK_LIMIT}:attack=5:release=50:level=disabled,apad=whole_dur=${dur.toFixed(4)},atrim=0:${dur.toFixed(4)}`;

    if (opts.bgStem) {
      const bgInputs = [bedsLabel, musicLabel, sfxLabel].filter(Boolean);
      const bgPreWav = path.join(tmpDir, 'bg_pre.wav');
      if (bgInputs.length > 0) {
        const bgFilterParts = [...filterParts.filter((f) => !f.includes('[vo_out]') && !f.includes('[pre]') && !f.includes('[pre_sil]'))];
        if (bgInputs.length === 1) {
          bgFilterParts.push(`${bgInputs[0]}volume=${gainDb.toFixed(2)}dB,apad=whole_dur=${dur.toFixed(4)},atrim=0:${dur.toFixed(4)}[bg_out]`);
        } else {
          bgFilterParts.push(`${bgInputs.join('')}amix=inputs=${bgInputs.length}:duration=longest:normalize=0,volume=${gainDb.toFixed(2)}dB,apad=whole_dur=${dur.toFixed(4)},atrim=0:${dur.toFixed(4)}[bg_out]`);
        }
        const bgAllArgs = [];
        if (hasBeds) bgAllArgs.push('-i', bedsWav);
        if (hasMusic) bgAllArgs.push('-i', musicWav);
        if (hasSfx) bgAllArgs.push('-i', sfxWav);
        if (hasVo) bgAllArgs.push('-f', 'lavfi', '-i', `anullsrc=r=${SAMPLE_RATE}:cl=stereo:d=${dur.toFixed(4)}`);
        fs.mkdirSync(path.dirname(opts.bgStem), { recursive: true });
        runFfmpeg([
          ...bgAllArgs,
          '-filter_complex',
          bgFilterParts.join(';'),
          '-map',
          '[bg_out]',
          '-t',
          dur.toFixed(4),
          '-ar',
          String(SAMPLE_RATE),
          '-ac',
          '2',
          '-c:a',
          'pcm_s24le',
          bgPreWav,
        ]);
        fs.copyFileSync(bgPreWav, opts.bgStem);
      }
    }
    if (opts.musicStem && hasMusic) {
      const musFilterParts = [];
      let curMus = '[0:a]';
      if (hasVo) {
        const mergedVoSpans = mergeVoSpans(voEntries, dur);
        const musicDuck = buildEnvelopeFilters(buildVoDuckWindows(mergedVoSpans, dur, VO_DUCK_MUSIC_DB), dur, false).join(',');
        musFilterParts.push(`${curMus}${musicDuck}[mus_d]`);
        curMus = '[mus_d]';
      }
      if (dipWindows.length > 0) {
        const dipChain = buildEnvelopeFilters(dipWindows, dur, false).join(',');
        musFilterParts.push(`${curMus}${dipChain}[mus_dip]`);
        curMus = '[mus_dip]';
      }
      const postFilters = [...vacuumFilters, ...masterFadeFilters, `volume=${gainDb.toFixed(2)}dB`, `apad=whole_dur=${dur.toFixed(4)}`, `atrim=0:${dur.toFixed(4)}`];
      musFilterParts.push(`${curMus}${postFilters.join(',')}[mus_out]`);
      fs.mkdirSync(path.dirname(opts.musicStem), { recursive: true });
      runFfmpeg([
        '-i',
        musicWav,
        '-filter_complex',
        musFilterParts.join(';'),
        '-map',
        '[mus_out]',
        '-t',
        dur.toFixed(4),
        '-ar',
        String(SAMPLE_RATE),
        '-ac',
        '2',
        '-c:a',
        'pcm_s24le',
        opts.musicStem,
      ]);
    }
    const isAacOut = /\.(m4a|aac)$/i.test(opts.out);

    if (isAacOut) {
      runFfmpeg([
        '-i',
        preMasterWav,
        '-af',
        masterFilter,
        '-ar',
        String(SAMPLE_RATE),
        '-ac',
        '2',
        '-c:a',
        'aac',
        '-b:a',
        '256k',
        opts.out,
      ]);
    } else {
      runFfmpeg([
        '-i',
        preMasterWav,
        '-af',
        masterFilter,
        '-ar',
        String(SAMPLE_RATE),
        '-ac',
        '2',
        '-c:a',
        'pcm_s24le',
        opts.out,
      ]);
    }

    if (opts.aacOut) {
      fs.mkdirSync(path.dirname(opts.aacOut), { recursive: true });
      runFfmpeg([
        '-i',
        preMasterWav,
        '-af',
        masterFilter,
        '-ar',
        String(SAMPLE_RATE),
        '-ac',
        '2',
        '-c:a',
        'aac',
        '-b:a',
        '256k',
        opts.aacOut,
      ]);
    }

    console.log(
      `Built EP01 audio [${from.toFixed(2)}s..${to.toFixed(2)}s] -> ${opts.out} (beds=${bedEntries.length}, music=${opts.musicFile ? 'external' : musicEntries.length}, sfx=${sfxEntries.length}, vo=${voEntries.length}, gain=${gainDb.toFixed(2)}dB)`,
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
