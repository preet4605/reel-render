#!/usr/bin/env bash
# Compute PSNR and SSIM between a Remotion still and an old-engine still,
# and write a side-by-side comparison PNG (old left, remotion right).
# Usage: bash remotion/compare.sh <remotion.png> <old.png> <out_side_by_side.png>
set -euo pipefail

REMOTION_PNG="${1:?usage: compare.sh <remotion.png> <old.png> <out_side_by_side.png>}"
OLD_PNG="${2:?usage: compare.sh <remotion.png> <old.png> <out_side_by_side.png>}"
OUT_PNG="${3:?usage: compare.sh <remotion.png> <old.png> <out_side_by_side.png>}"

test -f "$REMOTION_PNG" || { echo "missing file: $REMOTION_PNG" >&2; exit 1; }
test -f "$OLD_PNG" || { echo "missing file: $OLD_PNG" >&2; exit 1; }
mkdir -p "$(dirname "$OUT_PNG")"

PSNR_OUT=$(timeout 120 ffmpeg -nostdin -hide_banner \
  -i "$REMOTION_PNG" -i "$OLD_PNG" \
  -lavfi "[0:v][1:v]psnr" -f null - 2>&1)
echo "$PSNR_OUT" | grep "PSNR" || true

SSIM_OUT=$(timeout 120 ffmpeg -nostdin -hide_banner \
  -i "$REMOTION_PNG" -i "$OLD_PNG" \
  -lavfi "[0:v][1:v]ssim" -f null - 2>&1)
echo "$SSIM_OUT" | grep "SSIM" || true

timeout 120 ffmpeg -nostdin -y -hide_banner -loglevel error \
  -i "$OLD_PNG" -i "$REMOTION_PNG" \
  -lavfi "[0:v][1:v]hstack=inputs=2[out]" \
  -map "[out]" "$OUT_PNG"

echo "Wrote side-by-side (old left, remotion right): $OUT_PNG"
