#!/usr/bin/env bash
# Encode a render_and_lint frame cache to MP4.
# Usage: encode.sh films/<name> <out.mp4>
# Muxes timeline.json audio_file when the film has one.
set -euo pipefail
PROJECT_DIR="$(cd "$1" && pwd)"
OUT_MP4="$2"
MANIFEST="$PROJECT_DIR/cache/render_manifest.json"
CONCAT="$PROJECT_DIR/cache/encode_concat.txt"
test -f "$MANIFEST" || { echo "no manifest: $MANIFEST" >&2; exit 1; }
mkdir -p "$(dirname "$OUT_MP4")"

node -e '
const fs = require("node:fs"), path = require("node:path");
const [manifestPath, concatPath] = process.argv.slice(1);
const m = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const dur = (1 / (m.fps || 30)).toFixed(10);
const lines = ["ffconcat version 1.0"];
let last = null;
for (const sc of m.scenes) {
  for (let i = 0; i < sc.frameCount; i++) {
    const fp = path.join(sc.cacheDir, `frame_${String(i).padStart(6, "0")}.png`);
    if (!fs.existsSync(fp)) throw new Error(`Missing frame: ${fp}`);
    const esc = fp.replace(/\x27/g, "\\\x27");
    lines.push(`file \x27${esc}\x27`, `duration ${dur}`);
    last = esc;
  }
}
if (last) lines.push(`file \x27${last}\x27`);
fs.writeFileSync(concatPath, lines.join("\n") + "\n");
' "$MANIFEST" "$CONCAT"

FPS=$(node -e 'console.log(require(process.argv[1]).fps || 30)' "$MANIFEST")
AUDIO=$(node -e 'const t=require(process.argv[1]); console.log(t.audio_file || "")' "$PROJECT_DIR/timeline.json")

if [ -n "$AUDIO" ] && [ -f "$PROJECT_DIR/$AUDIO" ]; then
  ffmpeg -y -hide_banner -loglevel error -f concat -safe 0 -i "$CONCAT" -i "$PROJECT_DIR/$AUDIO" \
    -vf "fps=${FPS},format=yuv420p" -c:v libx264 -preset medium -crf 18 \
    -c:a aac -b:a 192k -shortest -movflags +faststart "$OUT_MP4"
else
  ffmpeg -y -hide_banner -loglevel error -f concat -safe 0 -i "$CONCAT" \
    -vf "fps=${FPS},format=yuv420p" -c:v libx264 -preset medium -crf 18 \
    -movflags +faststart "$OUT_MP4"
fi
echo "Encoded $OUT_MP4"
