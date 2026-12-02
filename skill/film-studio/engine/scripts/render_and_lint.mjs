#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createCanvas, GlobalFonts } from '../lib/canvas.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STUDIO_ROOT = path.resolve(__dirname, '..');
const graphemeSegmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });

export function graphemeLength(str) {
  let count = 0;
  for (const _ of graphemeSegmenter.segment(str)) count++;
  return count;
}

export function registerBundledFonts() {
  const fontsDir = path.join(STUDIO_ROOT, 'fonts');
  if (!fs.existsSync(fontsDir)) return [];
  const registered = [];
  for (const file of fs.readdirSync(fontsDir).sort()) {
    if (/\.(ttf|otf)$/i.test(file)) {
      const fullPath = path.join(fontsDir, file);
      GlobalFonts.registerFromPath(fullPath);
      registered.push(file);
    }
  }
  return registered;
}

function parseArgs(argv) {
  const opts = { project: null, draft: false, reel720: false, dryRun: false, json: false, noCache: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--project') opts.project = argv[++i];
    else if (a === '--draft') opts.draft = true;
    else if (a === '--reel-720') opts.reel720 = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--no-cache') opts.noCache = true;
  }
  return opts;
}

export function lintTimeline(timeline) {
  const errors = [];
  const warnings = [];

  for (const key of ['version', 'slug', 'width', 'height', 'fps', 'duration_s', 'scenes']) {
    if (timeline[key] === undefined) errors.push(`Missing required field: ${key}`);
  }
  if (!Array.isArray(timeline.scenes) || timeline.scenes.length === 0) {
    errors.push('timeline.scenes must be a non-empty array');
    return { ok: false, errors, warnings, stats: {} };
  }

  let totalBeats = 0;
  let holdBeats = 0;

  // Scene continuity check: ordered, no gaps > 0.05s, no overlaps < -0.05s, covers [0, duration_s]
  const firstStart = timeline.scenes[0].start_s;
  if (Math.abs(firstStart) > 0.05) {
    errors.push(`Scene continuity: first scene starts at ${firstStart}s instead of 0s`);
  }
  for (let si = 0; si < timeline.scenes.length; si++) {
    const sc = timeline.scenes[si];
    if (si > 0) {
      const prevEnd = timeline.scenes[si - 1].end_s;
      const delta = sc.start_s - prevEnd;
      if (delta > 0.05) errors.push(`Scene continuity gap: ${prevEnd}s -> ${sc.start_s}s before ${sc.id}`);
      if (delta < -0.05) errors.push(`Scene continuity overlap: ${prevEnd}s -> ${sc.start_s}s before ${sc.id}`);
    }
  }
  const lastEnd = timeline.scenes[timeline.scenes.length - 1].end_s;
  if (Math.abs(timeline.duration_s - lastEnd) > 0.05) {
    errors.push(`Scene continuity: last scene ends at ${lastEnd}s, duration_s is ${timeline.duration_s}s`);
  }

  // 9:16 Safe-Zone Gate helper (safe margins on 1080x1920: x in [60, 900], y in [160, 1560])
  const isVertical916 = timeline.aspect === '9:16' || (timeline.width * 16 === timeline.height * 9);
  const checkBoxSafeZone = (label, box) => {
    if (!isVertical916 || !box) return;
    const minX = (60 / 1080) * timeline.width;
    const maxX = (900 / 1080) * timeline.width;
    const minY = (160 / 1920) * timeline.height;
    const maxY = (1560 / 1920) * timeline.height;
    const x1 = box.x ?? 0;
    const y1 = box.y ?? 0;
    const x2 = x1 + (box.w ?? 0);
    const y2 = y1 + (box.h ?? 0);
    if (x1 < minX || x2 > maxX || y1 < minY || y2 > maxY) {
      errors.push(`9:16 safe-zone violation (${label}): [${x1},${y1}..${x2},${y2}] outside [${minX.toFixed(0)},${minY.toFixed(0)}..${maxX.toFixed(0)},${maxY.toFixed(0)}]`);
    }
  };

  for (const scene of timeline.scenes) {
    if (scene.safe_zone === false) {
      errors.push(`Scene ${scene.id}: safe_zone explicitly false`);
    }
    if (scene.focal_point) checkBoxSafeZone(`scene:${scene.id}.focal_point`, scene.focal_point);
    if (scene.caption_box) checkBoxSafeZone(`scene:${scene.id}.caption_box`, scene.caption_box);

    if (scene.end_s <= scene.start_s) {
      errors.push(`Scene ${scene.id}: end_s (${scene.end_s}) <= start_s (${scene.start_s})`);
    }
    const beats = scene.beats || [];
    if (beats.length === 0) errors.push(`Scene ${scene.id}: must have >= 1 beat`);

    for (let idx = 0; idx < beats.length; idx++) {
      const b = beats[idx];
      totalBeats++;
      const props = Array.isArray(b.animated_properties) ? b.animated_properties : [];
      const isSuspenseAmbient = scene.mood === 'suspense' && scene.ambient_motion === true;

      if (b.hold) {
        if (!isSuspenseAmbient) holdBeats++;
      } else if (props.length < 1 && !isSuspenseAmbient) {
        errors.push(`Scene ${scene.id} beat[${idx}]: must animate >= 1 property (or mark hold/suspense+ambient)`);
      }

      if (typeof b.flashes_per_sec === 'number' && b.flashes_per_sec > 3) {
        errors.push(`Scene ${scene.id} beat[${idx}]: flashes_per_sec=${b.flashes_per_sec} exceeds WCAG 2.3.1 cap (<= 3/s)`);
      }
    }
  }

  const holdRatio = totalBeats > 0 ? holdBeats / totalBeats : 0;
  if (holdRatio > 0.20) {
    errors.push(`Static hold ratio ${(holdRatio * 100).toFixed(1)}% exceeds 20% cap`);
  }

  for (let i = 0; i < (timeline.captions || []).length; i++) {
    const c = timeline.captions[i];
    if (c.safe_zone === false) {
      errors.push(`Caption[${i}]: safe_zone explicitly false`);
    }
    if (c.caption_box) checkBoxSafeZone(`caption[${i}].caption_box`, c.caption_box);
    const dur = c.end_s - c.start_s;
    if (dur <= 0) {
      errors.push(`Caption[${i}]: end_s <= start_s`);
      continue;
    }
    const lines = c.text.split('\n');
    if (lines.length > 2) errors.push(`Caption[${i}]: ${lines.length} lines > max 2`);
    for (const ln of lines) {
      const gLen = graphemeLength(ln);
      if (gLen > 42) errors.push(`Caption[${i}]: line length ${gLen} > max 42 chars`);
    }
    const cps = graphemeLength(c.text.replace(/\n/g, '')) / dur;
    if (cps > 18) errors.push(`Caption[${i}]: CPS ${cps.toFixed(1)} > max 18`);
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats: { scenes: timeline.scenes.length, totalBeats, holdBeats, holdRatio: Number(holdRatio.toFixed(3)) }
  };
}

function sceneHash(scene, overlappingCaptions, width, height, fps, sceneCode) {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify({ scene, overlappingCaptions, width, height, fps, sceneCode }))
    .digest('hex')
    .slice(0, 12);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.project) {
    console.error('Usage: render_and_lint.mjs --project <dir> [--draft] [--dry-run] [--json]');
    process.exit(2);
  }

  const projectDir = path.resolve(opts.project);
  const timelinePath = path.join(projectDir, 'timeline.json');
  const sceneModulePath = path.join(projectDir, 'scene.mjs');

  const timeline = JSON.parse(fs.readFileSync(timelinePath, 'utf8'));
  const lint = lintTimeline(timeline);
  if (!lint.ok) {
    if (opts.json) console.log(JSON.stringify({ ok: false, lint }, null, 2));
    else console.error('LINT FAILED:\n' + lint.errors.join('\n'));
    process.exit(1);
  }

  const isVertical = timeline.aspect === '9:16' || (timeline.width * 16 === timeline.height * 9);
  let baseWidth = timeline.width;
  let baseHeight = timeline.height;
  if (opts.reel720 && isVertical) {
    baseWidth = 720;
    baseHeight = 1280;
  }
  const scale = opts.draft ? 0.5 : 1.0;
  const width = Math.round(baseWidth * scale);
  const height = Math.round(baseHeight * scale);
  const fps = opts.draft ? Math.min(15, timeline.fps) : (opts.reel720 ? 30 : timeline.fps);

  const sceneCode = fs.readFileSync(sceneModulePath, 'utf8');
  const captions = timeline.captions || [];
  const plan = timeline.scenes.map((scene) => {
    const startFrame = Math.round(scene.start_s * fps);
    const endFrame = Math.round(scene.end_s * fps);
    const frameCount = Math.max(1, endFrame - startFrame);
    const overlappingCaptions = captions.filter(
      (c) => c.end_s > scene.start_s && c.start_s < scene.end_s
    );
    const hash = sceneHash(scene, overlappingCaptions, width, height, fps, sceneCode);
    const cacheDir = path.join(projectDir, 'cache', `${scene.id}_${hash}`);
    return { id: scene.id, startFrame, endFrame, frameCount, hash, cacheDir };
  });

  if (opts.dryRun) {
    const out = { ok: true, dryRun: true, width, height, fps, lint, plan };
    console.log(opts.json ? JSON.stringify(out, null, 2) : `DRY-RUN OK: ${plan.length} scenes (${width}x${height}@${fps})`);
    return;
  }

  registerBundledFonts();

  const { VideoClock } = await import(pathToFileURL(sceneModulePath).href);
  if (!VideoClock || typeof VideoClock.setTime !== 'function' || typeof VideoClock.draw !== 'function') {
    throw new Error('scene.mjs must export VideoClock with setTime(seconds) and draw(ctx, width, height)');
  }

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const manifest = [];

  for (const item of plan) {
    const donePath = path.join(item.cacheDir, 'done.json');
    let cacheHit = false;
    if (!opts.noCache && fs.existsSync(donePath)) {
      const done = JSON.parse(fs.readFileSync(donePath, 'utf8'));
      if (done.frameCount === item.frameCount) {
        let allFramesPresent = true;
        for (let i = 0; i < item.frameCount; i++) {
          if (!fs.existsSync(path.join(item.cacheDir, `frame_${String(i).padStart(6, '0')}.png`))) {
            allFramesPresent = false;
            break;
          }
        }
        cacheHit = allFramesPresent;
      }
    }

    if (!cacheHit) {
      fs.mkdirSync(item.cacheDir, { recursive: true });
      for (let localIdx = 0; localIdx < item.frameCount; localIdx++) {
        const globalFrame = item.startFrame + localIdx;
        const tSeconds = globalFrame / fps;
        VideoClock.setTime(tSeconds);
        VideoClock.draw(ctx, width, height, timeline);
        const frameName = `frame_${String(localIdx).padStart(6, '0')}.png`;
        fs.writeFileSync(path.join(item.cacheDir, frameName), canvas.toBuffer('image/png'));
      }
      fs.writeFileSync(donePath, JSON.stringify({ id: item.id, frameCount: item.frameCount, width, height, fps }, null, 2));
    }

    manifest.push({ ...item, cacheHit });
  }

  fs.writeFileSync(path.join(projectDir, 'cache', 'render_manifest.json'), JSON.stringify({ width, height, fps, scenes: manifest }, null, 2));

  const result = { ok: true, width, height, fps, lint, renderedScenes: manifest.length, manifest };
  console.log(opts.json ? JSON.stringify(result, null, 2) : `RENDER OK: ${width}x${height}@${fps}, ${manifest.length} scenes`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
