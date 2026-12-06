# Remotion Phase-1 Spike Report (Phone / PRoot ARM64)

**Date:** 2026-12-06  
**Remotion version:** `4.0.548` (`remotion`, `@remotion/cli`, `@remotion/bundler`, `@remotion/renderer`, `@remotion/captions`)  
**Other packages:** `react@^19.0.0`, `react-dom@^19.0.0`, `zod@4.6.7`, `typescript@^5.7.0`  
**Environment:** Ubuntu 24.04 (noble) arm64 under PRoot on Android (Node `v24.19.0`, npm `11.17.0`).

---

## 1. Summary

- **Webpack bundling & adapter (`npx remotion bundle`):** **PASS** (`25.67s`, exit `0`). Existing `films/fake3d-demo/scene.mjs` and `skill/film-studio/lib/*` bundled unchanged.
- **Remotion Studio (`5d`):** **PASS** (`Built in 6581ms`, answered HTTP 200 on `http://127.0.0.1:3123`).
- **Remotion Still (`5a`) & Render (`5c`):** **FAIL** on phone PRoot. Remotion's `chrome-headless-shell` (`158.0.8127.2-remotion-v3/linux-arm64/headless_shell`) crashes immediately on launch with `SIGTRAP` (exit `133`) under PRoot.
- **Old engine baseline (`5b`, `5c`):**
  - `1080x1920` single still (`t=5.0s`): `0.490s` (`490 ms`) -> `remotion/out/fakedemo_t5_old.png` (`301 KB`).
  - `540x960` 60 frames (`0..59` @ 30fps): `2291.8 ms` total (`38.20 ms/frame`).
- **PSNR / side-by-side (`5b`):** **Not computed** because `remotion still` could not produce `remotion/out/fakedemo_t5.png` on PRoot.

---

## 2. Adapter & Node-Only APIs Shimmed

No existing files outside `remotion/` (other than `.gitignore`) were modified.

1. **`remotion/src/shim/napi-canvas.ts`** (aliases `@napi-rs/canvas` and `skill/film-studio/engine/lib/canvas.mjs`):
   - `createCanvas(w, h)` -> `document.createElement('canvas')` sized to `w x h`.
   - `GlobalFonts` -> `families` pre-populated with `Noto Sans`, `Noto Sans Bold`, `Noto Sans Devanagari` so `ensureFontsLoaded()` in `atmos3d.mjs` and `envs3d.mjs` short-circuits; `registerFromPath(path, family)` loads `/fonts/<basename>` via browser `FontFace`.
   - `loadImage(src)`, `Image`, `Path2D` -> browser `window.Image` and `window.Path2D`.
2. **`remotion/src/shim/node-stubs.ts`** (aliases `node:fs`, `fs`, `node:path`, `path`, `node:url`, `url`, `node:os`, `os`, `node:module`, `module`):
   - Stubs `existsSync`, `readdirSync`, `readFileSync`, `resolve`, `dirname`, `join`, `fileURLToPath` imported by `atmos3d.mjs` and `envs3d.mjs`.
3. **`remotion/remotion.config.ts`**:
   - Uses `process.cwd()` for shim paths (`__dirname` resolves inside `node_modules/@remotion/cli/dist`).
   - Adds a `normalModuleFactory.beforeResolve` plugin to strip the `node:` URI scheme (avoiding Webpack 5 `UnhandledSchemeError`) and redirect `.../engine/lib/canvas.mjs` imports to `src/shim/napi-canvas.ts`.
   - Sets `resolve.fullySpecified: false` on `.m?js` so external `.mjs` imports from `../films/` and `../skill/` resolve cleanly.
4. **`remotion/src/SceneCanvas.tsx` + `remotion/public/fonts/`**:
   - Copies `NotoSans-Regular.ttf`, `NotoSans-Bold.ttf`, `NotoSansDevanagari-Bold.ttf` from `skill/film-studio/engine/fonts/` into `remotion/public/fonts/`.
   - Preloads them with `FontFace` + `delayRender` / `continueRender` before drawing frame 0.
   - Calls `VideoClock.setTime(frame / fps)` and `VideoClock.draw(ctx, width, height, timeline)` synchronously inside `useLayoutEffect`.

---

## 3. Phone Feasibility Test Results (5a–5d)

### 5a. `remotion still` (frame 150 / `t=5.0s`, 1080x1920)
- **Command:**
  ```bash
  cd remotion && FONTCONFIG_FILE=/workspace/lemo-opuscelar/remotion/fonts.conf \
    npx remotion still src/index.ts FakeDemo out/fakedemo_t5.png --frame=150 \
    --chromium-flags='{"no-sandbox":true,"no-zygote":true,"single-process":true,"disable-gpu":true,"disable-dev-shm-usage":true}'
  ```
- **Result:** **FAIL** (`EXIT:1`, `21.25s`, log: `remotion/out/phone_5a.log`).
- **Diagnostics:**
  - Note: Remotion 4.0.548 requires `--chromium-flags` as a JSON object (keys without `--`), and `zod` pinned to `4.6.7`.
  - First run downloaded `chrome-headless-shell` (`158.0.8127.2-remotion-v3/linux-arm64/headless_shell`), which failed on missing `libnspr4.so`, `libnss3.so`, `libnssutil3.so`, and missing `/etc/fonts/fonts.conf`.
  - After unpacking `libnspr4` + `libnss3` into `/usr/lib/aarch64-linux-gnu/` and providing `remotion/fonts.conf` via `FONTCONFIG_FILE`, `ldd` reported all shared libraries found.
  - However, `headless_shell` still crashed with `SIGTRAP` (exit `133`) immediately after:
    `[ERROR:base/files/file_path_watcher_inotify.cc:925] Failed to read /proc/sys/fs/inotify/max_user_watches`
    Even direct invocation with `--no-sandbox --disable-seccomp-filter-sandbox --disable-setuid-sandbox --no-zygote --single-process --disable-gpu --disable-dev-shm-usage --user-data-dir=/tmp/chrome-test --dump-dom about:blank` hit `SIGTRAP` (`EXIT:133`).
  - Playwright's cached `/root/.cache/ms-playwright/chromium_headless_shell-1243/.../chrome-headless-shell` was also checked via `ldd` and is missing 16 X11/atk/dbus/gbm/alsa libraries on this container.

### 5b. Old engine comparison & PSNR
- **Command:**
  ```bash
  node skill/film-studio/scripts/frames_at.mjs --project films/fake3d-demo --size 1080x1920 5
  ```
- **Result:** **PASS** (`0.490s`, `490 ms/frame`), saved to `remotion/out/fakedemo_t5_old.png` (`301 KB`).
- **PSNR / `fakedemo_t5_compare.png`:** **Not run** (`remotion/out/fakedemo_t5.png` was not generated due to 5a `SIGTRAP`).

### 5c. Draft video (`frames=0-59`, `--scale=0.5`, 540x960)
- **Remotion command:**
  ```bash
  cd remotion && FONTCONFIG_FILE=/workspace/lemo-opuscelar/remotion/fonts.conf \
    npx remotion render src/index.ts FakeDemo out/fakedemo_draft.mp4 --frames=0-59 --scale=0.5 \
    --chromium-flags='{"no-sandbox":true,"no-zygote":true,"single-process":true,"disable-gpu":true,"disable-dev-shm-usage":true}'
  ```
- **Remotion result:** **FAIL** (`EXIT:1`, `7.16s`, log: `remotion/out/phone_5c.log`) — same `BrowserRunner.js` `SIGTRAP` at browser launch.
- **Old engine baseline (60 frames @ `540x960`):** `2291.8 ms` total (`38.20 ms/frame`).

### 5d. Remotion Studio (`--no-open --port 3123`)
- **Command:**
  ```bash
  cd remotion && npx remotion studio src/index.ts --no-open --port 3123
  ```
- **Result:** **PASS** (log: `remotion/out/studio.log`).
  - `Server ready - Local: http://localhost:3123`
  - `Built in 6581ms`
  - `curl -sSf http://127.0.0.1:3123` returned the `Remotion Studio` HTML page. Process stopped cleanly by PID.

---

## 4. Go / No-Go Takeaways

1. **Adapter & Studio work on the phone:** Existing `@napi-rs/canvas` + `engine/lib/canvas.mjs` scenes bundle and serve in Remotion Studio with **zero** edits to scene/lib files.
2. **Headless Chrome rendering does NOT work in PRoot on this phone:** `headless_shell` hits `SIGTRAP` under PRoot regardless of sandbox/single-process/fontconfig flags.
3. **Next step:** Run `remotion still` (frame 150) and `remotion render --frames=0-59 --scale=0.5` on GitHub Actions (standard Ubuntu runner without PRoot) to measure Remotion `ms/frame` and compute PSNR vs `fakedemo_t5_old.png`.
