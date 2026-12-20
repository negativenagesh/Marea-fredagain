# Marea by Fredagain

**Live:** [mareafredagain.vercel.app](https://mareafredagain.vercel.app)

A 2D cartoon music video, rendered in the browser with PixiJS: a DJ on the roof of a night
train crossing a viaduct through space, every movement locked to the track.

## Setup

1. Put the track at `media/track.mp3` (never committed). Worktrees fall back to the
   `media/` folder next to the main checkout.
2. `npm install`
3. `npm run dev` and open the printed URL. `?t=SECONDS` shows a single still.

## Backend

`npm run server` starts the API on port 8787: `/api/health`, `/api/track`, `/api/beatmap`, `/api/choreo` and `/media/track.mp3` (range requests). The dev server proxies `/api` to it.

## Deploy (Vercel) and visit logging

`vercel.json` builds the static app (`npm run build` → `dist/`) plus `api/visit.js`, a serverless function that writes one row per visitor IP to Supabase (`site_visits`; the IP is stored only as an HMAC hash; repeat visits increment `visit_count`). Apply `supabase/migrations/0001_site_visits.sql` and set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in the Vercel project (the Supabase integration does this). The track is not deployed: visitors pick their own copy when they press play.

## Analysis

`python3 -m venv .venv && .venv/bin/pip install librosa` then `npm run analyze`
writes `data/beatmap.json`.

## Rendering

Needs ffmpeg/ffprobe (Homebrew paths are found automatically; override with `FFMPEG=` /
`FFPROBE=`). `npm install` downloads the headless Chromium used by Puppeteer.

```sh
npm run render                          # full song → out/starline-sleeper.mp4
npm run render -- --from 60 --to 80     # clip → out/clip-60-80.mp4
npm run render -- --check-determinism --at 42.5
```

How it works (`tools/render/`): starts the Vite dev server on a free port, opens
`/?render=1` in headless Chromium (GPU via ANGLE/Metal, falling back to SwiftShader; the
path used is printed), then for every frame `n` in `[round(from·fps), round(to·fps))` calls
`window.__scene.renderAt(n / fps)` and reads the canvas back as PNG. Frames go straight into
ffmpeg (H.264 High, yuv420p, CRF 18, `+faststart`) together with the matching audio range
(AAC 256k). Several pages render interleaved chunks in parallel; a reorder buffer keeps the
encoder input in frame order. At the end ffprobe checks the frame count equals
`round((to − from) · fps)` (8562 for the full song at 30 fps), and that video and audio
lengths differ by less than one frame, printing PASS/FAIL (exit code 1 on FAIL).

| Option | Default | |
|---|---|---|
| `--from`, `--to` | 0, end of audio | seconds |
| `--fps` | 30 | |
| `--out` | see above | |
| `--crf`, `--preset` | 18, medium | x264 settings |
| `--workers` | 3 | parallel browser pages |
| `--capture` | png | `png` (canvas.toDataURL), `cdp` (screenshot), `raw` (RGBA readback) |
| `--gl` | auto | force `gpu` or `swiftshader` |
| `--png` | off | write PNG frames to disk first, then encode — resumable |
| `--frames-dir` | `frames/` | frames live in `frames/<fps>fps-<scene hash>/f000123.png` |
| `--keep-frames` | off | keep the PNGs after a passing encode (implies `--png`) |

**Resume:** with `--png`, frames already on disk are skipped, so after Ctrl-C (or a crash)
re-run the same command. The cache folder name hashes `src/`, `contracts/`, `data/`,
`index.html` and the lockfile, so changed scene code never reuses stale frames.

**Determinism check** renders `--at` three ways — after a forward run from 0, after a
backwards jump (forces reset + replay), and on a fresh page jumping straight there — and
compares SHA-256 pixel hashes; it also checks `at + 0.5` differs (scene is not frozen).

See `contracts/README.md` for architecture, ownership and determinism rules.
