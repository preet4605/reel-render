#!/usr/bin/env bash
# CI entry point for Lemo (WebGL) renders on GitHub Actions; run by .github/workflows/lemo.yml.
# Usage: bash tools/lemo_ci.sh <probe|stills|video> ...
# Everything to keep goes in ci-out/ (uploaded as the run's artifact).
set -euo pipefail
LEMO_REF="${LEMO_REF:-439b98a}"          # pinned lemo-opuscar commit (same as the phone's clone)
LIB="${LIB:-$PWD/.lemo}"
OUT="$PWD/ci-out"; mkdir -p "$OUT"

setup_lemo() {
  if [ ! -d "$LIB/.git" ]; then
    git clone -q https://github.com/lemomo-ai/lemo-opuscar.git "$LIB"
  fi
  git -C "$LIB" checkout -q "$LEMO_REF"
  (cd "$LIB" && npm ci --no-audit --no-fund --silent)
  (cd "$LIB" && npx --yes playwright-core install-deps chromium-headless-shell > /dev/null 2>&1 || sudo node node_modules/playwright-core/cli.js install-deps chromium-headless-shell > /dev/null)
  (cd "$LIB" && node node_modules/playwright-core/cli.js install chromium-headless-shell)
}

setup_ffmpeg() {
  local ffdir="$PWD/.ffmpeg"
  if [ ! -x "$ffdir/ffmpeg" ] && [ ! -x "$ffdir/bin/ffmpeg" ]; then
    mkdir -p "$ffdir"
    if ! curl -4 -fsSL --connect-timeout 15 --retry 2 --retry-delay 2 -o "$ffdir/ffmpeg.tar.xz" \
      https://johnvansickle.com/ffmpeg/releases/ffmpeg-release-amd64-static.tar.xz; then
      echo "johnvansickle.com unreachable; falling back to BtbN static ffmpeg build" >&2
      curl -fsSL --connect-timeout 15 --retry 3 --retry-delay 2 -o "$ffdir/ffmpeg.tar.xz" \
        https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-n8.1-latest-linux64-gpl-8.1.tar.xz
    fi
    tar -xJf "$ffdir/ffmpeg.tar.xz" --strip-components=1 -C "$ffdir"
    rm -f "$ffdir/ffmpeg.tar.xz"
  fi
  export PATH="$ffdir:$ffdir/bin:$PATH"
  ffmpeg -version | head -1
}

setup_hdri() {
  if [ ! -f "$LIB/core/assets/polyhaven/lythwood_lounge_2k.hdr" ]; then
    (cd "$LIB" && sh tools/fetch.sh hdri)
  fi
}

validate_film() {
  local film="$1"
  if [[ ! "$film" =~ ^[a-z0-9-]+$ ]]; then
    echo "invalid film name '$film' (must match ^[a-z0-9-]+$)" >&2
    exit 2
  fi
  if [ ! -f "$PWD/films/$film/index.html" ]; then
    echo "missing films/$film/index.html" >&2
    exit 2
  fi
}

validate_size() {
  local size="$1"
  if [[ ! "$size" =~ ^[0-9]+x[0-9]+$ ]]; then
    echo "invalid size '$size' (must match ^[0-9]+x[0-9]+$)" >&2
    exit 2
  fi
}

probe() {
  setup_lemo
  echo "nproc=$(nproc)"
  cat > "$OUT/probe.mjs" <<'EOF'
import { chromium } from 'playwright-core';
const angle = process.env.LEMO_ANGLE || 'swiftshader';
const b = await chromium.launch({ args: [`--use-angle=${angle}`, '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage();
const r = await p.evaluate(() => {
  const c = document.createElement('canvas'); const g = c.getContext('webgl2') || c.getContext('webgl');
  if (!g) return { ok: false };
  const e = g.getExtension('WEBGL_debug_renderer_info');
  return { ok: true, webgl2: !!c.getContext('webgl2'), renderer: e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?' };
});
console.log('WEBGL', angle, JSON.stringify(r));
await b.close();
EOF
  (cd "$LIB" && cp "$OUT/probe.mjs" ./_probe.mjs && LEMO_ANGLE=swiftshader node _probe.mjs && LEMO_ANGLE=default node _probe.mjs) | tee "$OUT/probe.txt"
}

stills() {
  local film="${1:?usage: stills <film> <WxH> <t>...}"
  local size="${2:?usage: stills <film> <WxH> <t>...}"
  shift 2
  [ "$#" -ge 1 ] || { echo "usage: stills <film> <WxH> <t>..." >&2; exit 2; }
  validate_film "$film"
  validate_size "$size"
  local root="$PWD" t0 t1
  setup_lemo
  setup_ffmpeg
  setup_hdri
  t0=$(python3 -c 'import time; print(time.monotonic())')
  (cd "$LIB" && LEMO_ANGLE=swiftshader node "$LIB/core/render/still.mjs" "$root/films/$film" "$@" --size "$size" --out "$OUT/stills")
  t1=$(python3 -c 'import time; print(time.monotonic())')
  python3 -c 'import sys; print(f"STILLS_SECONDS={float(sys.argv[2]) - float(sys.argv[1]):.2f}")' "$t0" "$t1"
}

video() {
  local film="${1:?usage: video <film> <WxH> <fps> [workers=2]}"
  local size="${2:?usage: video <film> <WxH> <fps> [workers=2]}"
  local fps="${3:?usage: video <film> <WxH> <fps> [workers=2]}"
  local workers="${4:-2}"
  validate_film "$film"
  validate_size "$size"
  if [[ ! "$fps" =~ ^[0-9]+([.][0-9]+)?$ ]] || [[ ! "$workers" =~ ^[0-9]+$ ]] || [ "$workers" -lt 1 ]; then
    echo "invalid fps '$fps' or workers '$workers'" >&2
    exit 2
  fi
  local root="$PWD" t0 t1 frames
  setup_lemo
  setup_ffmpeg
  setup_hdri
  t0=$(python3 -c 'import time; print(time.monotonic())')
  (cd "$LIB" && LEMO_ANGLE=swiftshader node "$LIB/core/render/video.mjs" "$root/films/$film" --fps "$fps" --workers "$workers" --size "$size" --out "$OUT/$film.mp4")
  t1=$(python3 -c 'import time; print(time.monotonic())')
  frames=$(ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of default=nw=1:nk=1 "$OUT/$film.mp4" || echo 0)
  if [ -z "$frames" ] || [ "$frames" = "N/A" ]; then
    frames=$(ffprobe -v error -select_streams v:0 -count_packets -show_entries stream=nb_read_packets -of default=nw=1:nk=1 "$OUT/$film.mp4" || echo 0)
  fi
  python3 - "$t0" "$t1" "$frames" <<'PY'
import sys
dt = float(sys.argv[2]) - float(sys.argv[1])
n = int(sys.argv[3] or 0)
spf = dt / n if n > 0 else 0.0
print(f"VIDEO_SECONDS={dt:.2f} FRAMES={n} SEC_PER_FRAME={spf:.3f}")
PY
  ffprobe -v error -show_entries stream=width,height,r_frame_rate,nb_frames -show_entries format=duration,size "$OUT/$film.mp4"
}

cmd="${1:-probe}"; shift || true
case "$cmd" in
  probe) probe "$@" ;;
  stills) stills "$@" ;;
  video) video "$@" ;;
  *) echo "unknown command: $cmd" >&2; exit 2 ;;
esac
