# World art notes — Starline Sleeper backdrop

Regenerate everything: `node tools/art/world/build.mjs` (partial: `build.mjs canopy tubes`).
Review sheet: `node tools/art/world/preview.mjs` → `docs/art/world-sheet.png`.

All parts are PNGs with alpha in `src/assets/world/`, listed in `src/assets/world/manifest.json` under `world`.

## Manifest fields

| Field | Meaning |
|---|---|
| `position` | stage position of the part's pivot |
| `pivot` | pivot inside the PNG, in PNG pixels (set `sprite.pivot`) |
| `scale` | sprite scale to get stage px (0.5 for 2x art, 2 for half-res glows) |
| `size` | PNG width, height in px |
| `parallax` | 0 = fixed far background, 1 = moves fully with the foreground camera |
| `tile` | repeat horizontally (tile width = `size[0] * scale` = 2600 stage px for the stars) |
| `blend` | `normal` or `add` |
| `z` | draw order inside the layer (the manifest is already sorted by layer, then `z`) |
| `visible: false` | do not show by default (flipbook frames, the streak sprite) |
| `sprite: true` | particle sprite, not placed in the scene; spawn it yourself |
| `screenSpace: true` | draw over the final frame, outside the camera (vignette, grain) |
| `group`, `step`, `tube`, `kind`, `frame`, `frames`, `tint`, `alpha` | animation hints, see below |

Painted extents: x −340..2260, y −420..1290 (sky and stars), enough for `establish` and `outro`.

## Layers and parts

| Layer | Parts | Parallax | Notes |
|---|---|---|---|
| sky | `sky` | 0 | gradient + nebula wash, ember bloom low right; 1x |
| starsFar | `stars_far` | 0.02 | tileable, 2600 px wide; drift slowly to screen-left |
| planets | `planet_glow`, `ring_back`, `planet`, `ring_front`, `moon_a`, `moon_b` | 0.08 / 0.05 / 0.04 | planet centre (1500, 190), r 210; all four planet parts share that pivot |
| starsNear | `stars_near` | 0.06 | tileable, with 4-point glints (none behind the DJ) |
| steam | `steam_0..5`, `steam_wisp_0..2` | 0.5 | particle sprites, pivot at centre |
| viaduct | `viaduct`, `viaduct_f1..f7` | 0.25 | 8-frame flipbook, show one frame at a time |
| train | `train_far`, `win_00..31`, `tail_lamp`, `roof`, `hatch`, `hatch_glow`, `canopy_L`, `canopy_R`, `tube_0..5_body`, `tube_0..5_core`, `tube_0..5_glow` | 0.25 (far train, windows, lamp) / 1 (our carriage) | |
| fx | `star_streak`, `vignette`, `grain` | — | streak is a sprite; vignette and grain are screen-space |

## How to animate each group

- **Windows `win_00..win_31`** — lit overlays, numbered left to right (far to near); `step` is the index. The base `train_far` has the unlit glass. Show/hide or fade alpha per step: 32 steps = two bars of 16ths. `win_00..07` are groups of three panes on the far carriages, `win_08..31` are single panes on the four near carriages. In the wide shot the crowd hides most of the band, so the pattern reads best in `establish`/`outro`; `win_26..31` sit right of x 1750.
- **Tubes `tube_N_body|core|glow`** — N 0..4 ember (x 250, 560, 1180, 1420, 1700), N 5 ice (x 1820). Body is always on. Pulse `core` alpha 0..1 and `glow` alpha 0..1 (add blend; scale the glow 0.9..1.25 about its centre pivot on kicks). Body and core pivot at the tube's top centre.
- **Viaduct flipbook** — `frame = floor(phase * 8) % 8` with phase advancing at train speed; piers then run away toward the vanishing point at far left. Cross-fading two neighbouring frames hides the stepping. All frames share position and size.
- **Planet** — tint `planet_glow` (white, add; suggested `tint` and `alpha` in the manifest) and pulse it on downbeats. Keep `ring_back` < `planet` < `ring_front` in order.
- **Stars** — scroll the two strips at different speeds (wrap at 2600 px). `star_streak`: spawn copies on drops, pivot at its bright head, stretch `scale.x` and move right to left.
- **Steam** — spawn `steam_*` at the right edge around y 250..420, move right to left, grow and fade; wisps for the small trailing bits.
- **Hatch** — `hatch_glow` (add) breathes with the bass or flickers; `hatch` itself is static.
- **Tail lamp** — `tail_lamp` (add) can blink on the beat.
- **Canopy** — static, split in two halves at x = 960 only to stay under 4096 px.

## Geometry reference (for anyone adding parts)

- Canopy: hub (960, −170); eave ring through (960, 150) and the post tops (40, 330), (1880, 330); posts stand at y 752.
- Roof far edge y 600 at the centre, bowing up 16 px at the painting's edges; floor vanishing point (960, 322).
- Far train and viaduct: vanishing point (40, 306); rail level at x 1920 is about y 440.
