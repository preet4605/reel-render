# fake3d-demo Notes

15-second picture-only fake-3D reel (`540x960` @ 15 fps draft, `1080x1920` @ 30 fps target) across three environments:
- **0–5 s (`platform_bench5`)**: `railway-platform` (seed `3`, `{ station: 'BHULGANJ' }`)
- **5–10 s (`level_crossing`)**: `level-crossing` (seed `2`)
- **10–15 s (`haveli_corridor`)**: `haveli-corridor` (seed `4`)

## Render Performance (540x960)

Measured via `VideoClock.draw` over 15 evenly spaced frames per scene (after 1 warmup frame):

- `platform_bench5` (`railway-platform`): **40.10 ms/frame**
- `level_crossing` (`level-crossing`): **25.02 ms/frame**
- `haveli_corridor` (`haveli-corridor`): **38.27 ms/frame**

Total draft encode (`226` frames at 15 fps, `540x960`, `libx264` / `yuv420p` / `crf 23`): `15.067 s` at `out/fake3d-demo_draft.mp4`.

## Maximum Figure Screen Height

Measured across all `226` frames (`t = 0.00..15.00 s` at `540x960`) for every visible figure (`envA` seated figures, `envA.subject`, `envB.subject`, `envC.subject`):

- **Maximum figure screen height**: **`523.8 px` (`0.546` of `960 px` frame height)** at `t = 4.93 s` (`envA.subject`, depth `3.46 m`), staying below the `0.60` limit for the entire film.

## Look Check

Run without `--record`:
```
node skill/film-studio/scripts/look_check.mjs --video films/fake3d-demo/out/fake3d-demo_draft.mp4 --slug fake3d-demo --account horrorbypreet --json > films/fake3d-demo/out/look_check.json
```
- **Verdict**: `ok` (`darkWarning: false`, mean `lum: 30.26`, `sat: 92.31`)
- **Nearest film (`horrorbypreet`)**: `paanch-niyam` at distance **`48.69`** (`nearestAny`: `bhulganj-bench` at **`43.00`**, well above the `28` warn threshold)

## Engine & Demo Updates

- **`drawFigure` & `figureBillboard` in `skill/film-studio/lib/envs3d.mjs`**:
  - Upgraded `drawFigure` with `garment` (`'shawl' | 'kurta' | 'frock' | 'none'`), `hair` (`'long-loose' | 'covered' | 'short'`), `build` (`'normal' | 'tall-thin' | 'hunched'`), `headTilt`, `rimSide` (`'left' | 'right'`), unified filled polygon/bezier silhouettes (tapered torso, drapes, splayed thin-fingered hands), full-body offset rim under the body fill, and radial eye glow (`radius = 3x` eye radius, `alpha = 0.35`).
  - Exported `figureBillboard(scene, { x, z, height = 1.7, ...figOpts })` (`w = height * 0.55`, `h = height`). Chose to draw the soft radial-gradient contact shadow ellipse inside the billboard callback beneath the feet (rather than a ground `addQuad`) so segmented floor/track planes never painter-occlude the shadow and the shadow edge stays softly feathered.
- **Demo figure casting & simplified `drawReadableFigure` in `films/fake3d-demo/scene.mjs`**:
  - Scene A (`railway-platform`): `garment: 'kurta'`, `build: 'tall-thin'`, `headTilt: 0.18`, `eyes: '#ff3b3b'`. Capped `envA.cameras.push` progress at `u * 0.72` so the figure stays `<= 0.6` of frame height (`max = 0.546`).
  - Scene B (`level-crossing`): switched to `figureBillboard` with `garment: 'shawl'`, `hair: 'long-loose'`, standing still behind the striped barrier.
  - Scene C (`haveli-corridor`): `garment: 'frock'`, `build: 'hunched'`, `headTilt: -0.3`, `eyes: '#ffd294'` (hunched child reveal).
  - Removed the redundant offset-rim workaround from `drawReadableFigure`, keeping only a soft contact shadow and subtle backlight halo where the background is near-black (Scene C and light subtle fill in Scene A).

## Engine Notes & Workarounds

1. **`level-crossing` hardcoded letterbox in `env.fx`**:
   `buildLevelCrossing`'s built-in `fx` calls `drawLetterbox(..., { progress: 1 })`, which snaps the letterbox bars fully closed from frame 0. To animate `progress` from `0 → 1` over the first `0.6 s` of Scene B, `renderSceneB` calls `renderScene3D` followed by the environment's `atmos3d` passes (`drawMist`, `drawGlow`, `bloomPass`, `drawVignette3D`) and `drawLetterbox` with animated `progress`.

2. **Barrier occlusion / painter-sort in `level-crossing`**:
   `anchors.subject` is at `z = barrierZ + 5.5` (`16.34 m`), behind the striped boom barrier (`z = 10.84 m`). Drawing the figure via `project()` after `renderScene3D` would place it *in front* of the barrier. Adding the figure once at module load via `figureBillboard(envB.scene, ...)` lets `renderScene3D`'s painter sort place the figure accurately behind the barrier.

3. **`haveli-corridor` `reveal` camera framing**:
   With `seed: 4`, `reveal` pans from the far mirror (`x = 0`) toward `door3` (`x = 1.25`), moving `anchors.subject` (`x = 0, z = 13.8`) toward the left frame edge at `u = 1` (`x ≈ 44 px` at `540 px` width). Transitioning from `pov` to `reveal` at `t = 13.3 s` keeps the lantern-lit figure framed cleanly in the center-left through `14.5 s` before the `0.3 s` cut to near-black (`14.7–15.0 s`).
