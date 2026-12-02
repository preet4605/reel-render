#!/usr/bin/env bash
# CI entry point for Lemo (WebGL) renders on GitHub Actions; run by .github/workflows/lemo.yml.
# Usage: bash tools/lemo_ci.sh probe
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

cmd="${1:-probe}"; shift || true
case "$cmd" in
  probe) probe "$@" ;;
  *) echo "unknown command: $cmd" >&2; exit 2 ;;
esac
