/**
 * lipsync.mjs — Voice-driven lip sync & speaking intensity for ROOT ACCESS – EP01 (30 fps).
 *
 * Parses PCM WAV files directly (16-bit, 24-bit, 32-bit int, 32-bit float; mono/stereo),
 * caches per-file 30 fps mouth tracks in memory, and maps episode global time + speaker
 * via `ep01/audio/cues.json`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EP01_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(EP01_DIR, '../../..');
const DEFAULT_CUES_PATH = path.join(EP01_DIR, 'audio', 'cues.json');

export const FPS = 30;
export const MOUTH_SHAPES = Object.freeze(['closed', 'A', 'E', 'O', 'M']);

/**
 * Authoritative speaker mapping for EP01 voice lines (from voice/EP01_lines.json).
 * Can be overridden per cue if `cues.json` includes a `speaker` field.
 */
export const EP01_LINE_SPEAKERS = Object.freeze({
  EP01_L00: 'VAL',
  EP01_L01: 'VAL',
  EP01_L02: 'VAL',
  EP01_L03: 'SER',
  EP01_L04: 'SER',
  EP01_L05: 'SER',
  EP01_L06: 'VAL',
  EP01_L07: 'KAEL',
  EP01_L08: 'KAEL',
  EP01_L09: 'KAEL',
  EP01_L10: 'IDEN',
  EP01_L11: 'IDEN',
  EP01_L12: 'SER',
  EP01_L13: 'VAL',
  EP01_L14: 'IDEN',
  EP01_L15: 'VAL',
  EP01_L16: 'GRUNT',
});

/** Module-level cache: lineId -> { sampleRate, durationSec, track } */
const trackCache = new Map();

let cachedCues = null;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function loadCues(cuesPath = DEFAULT_CUES_PATH) {
  if (cachedCues && cuesPath === DEFAULT_CUES_PATH) return cachedCues;
  const raw = JSON.parse(fs.readFileSync(cuesPath, 'utf8'));
  if (cuesPath === DEFAULT_CUES_PATH) cachedCues = raw;
  return raw;
}

/**
 * Parse a RIFF/WAVE PCM buffer into mono Float32Array samples in [-1, 1].
 * Supports 16-bit int, 24-bit int, 32-bit int, and 32-bit IEEE float (mono or multi-channel).
 *
 * @param {Buffer} buf - Raw WAV file bytes.
 * @returns {{ sampleRate: number, channels: number, bitsPerSample: number, durationSec: number, samples: Float32Array }}
 */
export function parseWav(buf) {
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Invalid WAV header: expected RIFF/WAVE');
  }

  let audioFormat = 0;
  let channels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let dataOffset = -1;
  let dataSize = 0;

  let offset = 12;
  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString('ascii', offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    const chunkBody = offset + 8;

    if (chunkId === 'fmt ') {
      if (chunkSize < 16 || chunkBody + 16 > buf.length) {
        throw new Error('Truncated WAV fmt chunk');
      }
      audioFormat = buf.readUInt16LE(chunkBody);
      channels = buf.readUInt16LE(chunkBody + 2);
      sampleRate = buf.readUInt32LE(chunkBody + 4);
      bitsPerSample = buf.readUInt16LE(chunkBody + 14);

      // Handle WAVEFORMATEXTENSIBLE (0xFFFE): subFormat first uint32 is 1 (PCM) or 3 (float)
      if (audioFormat === 0xFFFE && chunkSize >= 40 && chunkBody + 28 <= buf.length) {
        audioFormat = buf.readUInt32LE(chunkBody + 24);
      }
    } else if (chunkId === 'data') {
      dataOffset = chunkBody;
      dataSize = Math.min(chunkSize, buf.length - chunkBody);
      break;
    }

    // RIFF chunks are word-aligned (2-byte padded)
    offset = chunkBody + chunkSize + (chunkSize & 1);
  }

  if (!sampleRate || !channels || dataOffset < 0) {
    throw new Error('WAV missing fmt or data chunk');
  }
  if (audioFormat !== 1 && audioFormat !== 3) {
    throw new Error(`Unsupported WAV audioFormat=${audioFormat} (expected PCM=1 or IEEE float=3)`);
  }

  const bytesPerSample = bitsPerSample >> 3;
  const blockAlign = channels * bytesPerSample;
  if (bytesPerSample === 0 || blockAlign === 0) {
    throw new Error(`Invalid WAV bitsPerSample=${bitsPerSample}`);
  }

  const frameCount = Math.floor(dataSize / blockAlign);
  const samples = new Float32Array(frameCount);
  const invCh = 1 / channels;

  for (let i = 0; i < frameCount; i++) {
    let sum = 0;
    const base = dataOffset + i * blockAlign;
    for (let ch = 0; ch < channels; ch++) {
      const pos = base + ch * bytesPerSample;
      let s = 0;
      if (audioFormat === 3 && bitsPerSample === 32) {
        s = buf.readFloatLE(pos);
      } else if (audioFormat === 1 && bitsPerSample === 16) {
        s = buf.readInt16LE(pos) / 32768;
      } else if (audioFormat === 1 && bitsPerSample === 24) {
        let v = buf[pos] | (buf[pos + 1] << 8) | (buf[pos + 2] << 16);
        if (v & 0x800000) v |= ~0xffffff;
        s = v / 8388608;
      } else if (audioFormat === 1 && bitsPerSample === 32) {
        s = buf.readInt32LE(pos) / 2147483648;
      } else {
        throw new Error(`Unsupported WAV format=${audioFormat}, bitsPerSample=${bitsPerSample}`);
      }
      sum += s;
    }
    samples[i] = sum * invCh;
  }

  return {
    sampleRate,
    channels,
    bitsPerSample,
    durationSec: frameCount / sampleRate,
    samples,
  };
}

function resolveVoPath(lineId, cues = loadCues()) {
  const voDir = path.resolve(REPO_ROOT, cues.voDir || path.join(EP01_DIR, 'audio', 'vo'));
  return path.join(voDir, `${lineId}.wav`);
}

function analyzeSamplesToTrack(samples, sampleRate, fps = FPS) {
  const totalSamples = samples.length;
  const durationSec = totalSamples / sampleRate;
  const frameCount = Math.max(1, Math.round(durationSec * fps));
  const samplesPerFrame = sampleRate / fps;

  const rmsArr = new Float32Array(frameCount);
  const zcrArr = new Float32Array(frameCount);

  for (let f = 0; f < frameCount; f++) {
    const i0 = Math.floor(f * samplesPerFrame);
    const i1 = Math.min(totalSamples, Math.floor((f + 1) * samplesPerFrame));
    const n = Math.max(1, i1 - i0);

    let sumSq = 0;
    let crossings = 0;
    let prev = samples[i0] || 0;

    for (let i = i0; i < i1; i++) {
      const s = samples[i];
      sumSq += s * s;
      if ((s >= 0 && prev < 0) || (s < 0 && prev >= 0)) {
        crossings++;
      }
      prev = s;
    }

    rmsArr[f] = Math.sqrt(sumSq / n);
    // Normalized zero-crossing rate in [0, 1] relative to ~6 kHz speech ceiling
    const zcrHz = (crossings * 0.5) / (n / sampleRate);
    zcrArr[f] = clamp(zcrHz / 5000, 0, 1);
  }

  // Peak RMS (98th percentile of active frames or max, so isolated clicks don't crush speech)
  const sortedRms = Array.from(rmsArr).sort((a, b) => a - b);
  const p98 = sortedRms[Math.min(sortedRms.length - 1, Math.floor(sortedRms.length * 0.98))] || 0;
  const maxRms = sortedRms[sortedRms.length - 1] || 0;
  const peakRef = Math.max(p98, maxRms * 0.78, 1e-4);
  const noiseGate = Math.max(peakRef * 0.045, 0.004);

  // Fast-attack (~30 ms) / slow-release (~80 ms) envelope follower
  const dt = 1 / fps;
  const alphaAttack = 1 - Math.exp(-dt / 0.030);
  const alphaRelease = 1 - Math.exp(-dt / 0.080);

  const openArr = new Float32Array(frameCount);
  let env = 0;
  for (let f = 0; f < frameCount; f++) {
    const rms = rmsArr[f];
    const norm = rms <= noiseGate ? 0 : clamp((rms - noiseGate) / (peakRef - noiseGate), 0, 1);
    const shaped = Math.pow(norm, 0.75);
    const alpha = shaped > env ? alphaAttack : alphaRelease;
    env += alpha * (shaped - env);
    openArr[f] = env < 0.035 ? 0 : clamp(env, 0, 1);
  }

  // Initial per-frame shape classification
  const shapes = new Array(frameCount);
  for (let f = 0; f < frameCount; f++) {
    const open = openArr[f];
    if (open < 0.05) {
      shapes[f] = 'closed';
      continue;
    }

    const prevOpen = f > 0 ? openArr[f - 1] : 0;
    const nextOpen = f + 1 < frameCount ? openArr[f + 1] : 0;
    const isDip = open < 0.20 && prevOpen > open + 0.05 && nextOpen > open + 0.05;

    if (open < 0.14 || isDip) {
      shapes[f] = 'M';
      continue;
    }

    const zcr = zcrArr[f];
    if (zcr > 0.34) {
      shapes[f] = 'E';
    } else if (open > 0.52) {
      shapes[f] = zcr < 0.11 ? 'O' : 'A';
    } else if (zcr < 0.20) {
      shapes[f] = 'O';
    } else {
      shapes[f] = open > 0.34 ? 'A' : 'E';
    }
  }

  // De-jitter: enforce minimum 2-frame hold for active (non-closed) mouth shapes
  for (let f = 1; f < frameCount - 1; f++) {
    if (shapes[f] === 'closed') continue;
    if (shapes[f] !== shapes[f - 1] && shapes[f] !== shapes[f + 1]) {
      if (shapes[f - 1] !== 'closed') {
        shapes[f] = shapes[f - 1];
      } else if (shapes[f + 1] !== 'closed') {
        shapes[f] = shapes[f + 1];
      }
    }
  }

  const track = new Array(frameCount);
  for (let f = 0; f < frameCount; f++) {
    track[f] = {
      open: shapes[f] === 'closed' ? 0 : Number(openArr[f].toFixed(4)),
      shape: shapes[f],
    };
  }
  return { durationSec, track };
}

function getLineData(lineId) {
  if (trackCache.has(lineId)) return trackCache.get(lineId);

  const wavPath = resolveVoPath(lineId);
  if (!fs.existsSync(wavPath)) {
    const empty = { sampleRate: 48000, durationSec: 0, track: [] };
    trackCache.set(lineId, empty);
    return empty;
  }

  const parsed = parseWav(fs.readFileSync(wavPath));
  const { durationSec, track } = analyzeSamplesToTrack(parsed.samples, parsed.sampleRate, FPS);
  const entry = {
    sampleRate: parsed.sampleRate,
    channels: parsed.channels,
    bitsPerSample: parsed.bitsPerSample,
    durationSec,
    track,
  };
  trackCache.set(lineId, entry);
  return entry;
}

/**
 * Get the precomputed 30 fps mouth track for a voice line.
 * Results are cached per `lineId` in memory.
 *
 * @param {string} lineId - Voice line ID (e.g. 'EP01_L00').
 * @returns {Array<{ open: number, shape: 'closed'|'A'|'E'|'O'|'M' }>} Per-frame mouth states (`open` in 0..1).
 */
export function getMouthTrack(lineId) {
  return getLineData(lineId).track;
}

/**
 * Get metadata (durationSec, sampleRate, channels, bitsPerSample) for a voice line WAV.
 *
 * @param {string} lineId - Voice line ID (e.g. 'EP01_L00').
 * @returns {{ sampleRate: number, channels?: number, bitsPerSample?: number, durationSec: number, frameCount: number }}
 */
export function getLineInfo(lineId) {
  const d = getLineData(lineId);
  return {
    sampleRate: d.sampleRate,
    channels: d.channels,
    bitsPerSample: d.bitsPerSample,
    durationSec: d.durationSec,
    frameCount: d.track.length,
  };
}

function findActiveCue(globalTimeSec, speaker, cues = loadCues()) {
  const normSpeaker = String(speaker || '').trim().toUpperCase();
  if (!normSpeaker) return null;

  for (const cue of cues.vo || []) {
    const cueSpeaker = String(cue.speaker || EP01_LINE_SPEAKERS[cue.lineId] || '').trim().toUpperCase();
    if (cueSpeaker !== normSpeaker) continue;

    const info = getLineData(cue.lineId);
    if (info.track.length === 0) continue;

    const speed = typeof cue.speed === 'number' && cue.speed > 0 ? cue.speed : 1;
    const trimStart = Math.max(0, cue.trimStart ?? 0);
    const trimEnd = Math.max(0, cue.trimEnd ?? 0);
    const playableDur = Math.max(0, (info.durationSec - trimStart - trimEnd) / speed);
    const endT = cue.t + playableDur;

    if (globalTimeSec >= cue.t && globalTimeSec < endT) {
      const localSec = (globalTimeSec - cue.t) * speed + trimStart;
      return { cue, info, localSec, playableDur };
    }
  }
  return null;
}

/**
 * Sample the mouth state for `speaker` at episode `globalTimeSec` (seconds).
 * Matches VO placement in `ep01/audio/cues.json` and `ep01/audio/build_audio.mjs`.
 *
 * @param {number} globalTimeSec - Episode global time in seconds.
 * @param {'SER'|'VAL'|string} speaker - Character name (case-insensitive).
 * @returns {{ open: number, shape: 'closed'|'A'|'E'|'O'|'M', talking: boolean }}
 */
export function mouthAt(globalTimeSec, speaker) {
  const active = findActiveCue(globalTimeSec, speaker);
  if (!active) {
    return { open: 0, shape: 'closed', talking: false };
  }

  const { track } = active.info;
  const fFloat = active.localSec * FPS;
  const idx = clamp(Math.floor(fFloat), 0, track.length - 1);
  const nextIdx = Math.min(track.length - 1, idx + 1);
  const frac = fFloat - Math.floor(fFloat);

  const cur = track[idx];
  const nxt = track[nextIdx];
  const open = cur.shape === 'closed' && nxt.shape === 'closed'
    ? 0
    : clamp(cur.open * (1 - frac) + nxt.open * frac, 0, 1);

  const shape = open < 0.04 ? 'closed' : cur.shape;
  return {
    open: shape === 'closed' ? 0 : Number(open.toFixed(4)),
    shape,
    talking: shape !== 'closed',
  };
}

/**
 * Slow speaking intensity (0..1) for `speaker` at `globalTimeSec`,
 * suitable for driving gesture amplitude, head nods, or brow emphasis.
 *
 * @param {number} globalTimeSec - Episode global time in seconds.
 * @param {'SER'|'VAL'|string} speaker - Character name (case-insensitive).
 * @returns {number} Normalized slow intensity in [0, 1].
 */
export function speakingIntensity(globalTimeSec, speaker) {
  const active = findActiveCue(globalTimeSec, speaker);
  if (!active) return 0;

  const { track } = active.info;
  const center = Math.floor(active.localSec * FPS);
  const halfWin = 5; // +/- 5 frames (~0.36 s window)

  let sum = 0;
  let weightSum = 0;
  for (let k = -halfWin; k <= halfWin; k++) {
    const idx = clamp(center + k, 0, track.length - 1);
    const w = 1 - Math.abs(k) / (halfWin + 1);
    sum += track[idx].open * w;
    weightSum += w;
  }

  const avg = weightSum > 0 ? sum / weightSum : 0;
  // Soft ramp at cue edges (~80 ms) so gestures don't pop on/off
  const edgeIn = clamp(active.localSec / 0.08, 0, 1);
  const edgeOut = clamp((active.info.durationSec - active.localSec) / 0.08, 0, 1);
  return Number(clamp(avg * 1.35 * Math.min(edgeIn, edgeOut), 0, 1).toFixed(4));
}
