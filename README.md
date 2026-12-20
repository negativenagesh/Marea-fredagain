# Starline Sleeper

A 2D cartoon music video, rendered in the browser with PixiJS: a DJ on the roof of a night
train crossing a viaduct through space, every movement locked to the track.

## Setup

1. Put the track at `media/track.mp3` (never committed). Worktrees fall back to the
   `media/` folder next to the main checkout.
2. `npm install`
3. `npm run dev` and open the printed URL. `?t=SECONDS` shows a single still.

## Analysis

`python3 -m venv .venv && .venv/bin/pip install librosa` then `npm run analyze`
writes `data/beatmap.json`.

## Rendering

See `tools/render/` (added in Phase 3).

See `contracts/README.md` for architecture, ownership and determinism rules.
