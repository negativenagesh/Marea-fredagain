# Contracts

Every agent codes against these files. Changes need an orchestrator PR.

| File | What it fixes |
|---|---|
| `types.ts` | `Beatmap` (data/beatmap.json), `Choreo` (data/choreo.json), `FrameContext`, `SceneHandle` (`window.__scene`) |
| `rig-spec.ts` | Stage coordinates (1920×1080), layer order, camera shots, bone names and hierarchy, asset manifest format, gear target names |
| `modules.ts` | Fixed-step simulation model (`SIM_DT = 1/60`) and the `SceneModule` interface each feature folder exports |

## Folder ownership

| Path | Owner |
|---|---|
| `contracts/`, `src/core/`, `src/scene/`, `src/main.ts`, `index.html`, `vite.config.mjs` | Orchestrator |
| `analysis/`, `data/beatmap.json`, `docs/music-breakdown.md` | Music Analyst |
| `docs/motion-study.md` | Motion Analyst |
| `src/assets/`, `docs/art-bible.md`, `docs/mockup.png` | Art Director |
| `data/choreo.json`, `docs/shotlist.md` | DJ & Film Director |
| `src/rig/`, `src/anim/` | DJ & Booth Animator |
| `src/crowd/` | Crowd Animator |
| `src/stage/` | World, Lights & Camera |
| `tools/render/`, render scripts in `package.json` | Render Pipeline |

## Determinism rules

- The scene is a function of time. `window.__scene.renderAt(t)` must draw the same frame for the same `t`.
- Never use `Math.random`, `Date.now`, `performance.now` or frame timing. Use `src/core/rng.ts`.
- Modules may keep simulation state (springs, particles) updated only inside `update(ctx)`; `reset()` must restore t = 0.

## URLs

- `/` live preview with audio. `/?t=42.5` draws a single still at 42.5 s. `/?render=1` is the render-tool mode.
- `/media/track.mp3` is served from the shared, uncommitted `media/` folder (see `tools/paths.mjs`).
