#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
MANIFEST="$PROJECT_DIR/cache/render_manifest.json"
CONCAT_LIST="$PROJECT_DIR/cache/draft_concat.txt"
OUT_DIR="$PROJECT_DIR/out"
OUT_MP4="$OUT_DIR/fake3d-demo_draft.mp4"

if [ ! -f "$MANIFEST" ]; then
  echo "Error: manifest not found at $MANIFEST" >&2
  exit 1
fi

mkdir -p "$OUT_DIR"

node -e '
const fs = require("node:fs");
const path = require("node:path");
const manifestPath = process.argv[1];
const concatPath = process.argv[2];
const m = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const fps = m.fps || 15;
const dur = (1 / fps).toFixed(10);
const lines = ["ffconcat version 1.0"];
let lastFrame = null;
for (const sc of m.scenes) {
  for (let i = 0; i < sc.frameCount; i++) {
    const fp = path.join(sc.cacheDir, `frame_${String(i).padStart(6, "0")}.png`);
    if (!fs.existsSync(fp)) {
      throw new Error(`Missing frame: ${fp}`);
    }
    const escaped = fp.replace(/\x27/g, "\\\x27");
    lines.push(`file \x27${escaped}\x27`);
    lines.push(`duration ${dur}`);
    lastFrame = escaped;
  }
}
if (lastFrame) {
  lines.push(`file \x27${lastFrame}\x27`);
}
fs.writeFileSync(concatPath, lines.join("\n") + "\n", "utf8");
' "$MANIFEST" "$CONCAT_LIST"

FPS=$(node -e 'const m = require(process.argv[1]); console.log(m.fps || 15);' "$MANIFEST")

ffmpeg -y -hide_banner -loglevel error \
  -f concat -safe 0 -i "$CONCAT_LIST" \
  -vf "fps=${FPS},format=yuv420p" \
  -c:v libx264 -crf 23 -movflags +faststart \
  "$OUT_MP4"

echo "Encoded $OUT_MP4"
