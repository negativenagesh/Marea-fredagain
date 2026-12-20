# Crowd, screen-left half (crowd01..crowd06)

Regenerate everything: `node tools/art/crowd-left/build.mjs`, then `node tools/art/crowd-left/preview.mjs` for `docs/art/crowd-left-sheet.png`.

| id | who | head (stage) | scale | layer |
|---|---|---|---|---|
| crowd01 | 40s man, velvet dressing gown over a tee, short crop, greying boxed beard, bottle | ~(72, 330), cropped by the left edge | 1.05 | crowdFront |
| crowd02 | tall woman, high-bun locs with brass tips, amber shades, camel overcoat, chevron scarf | ~(317, 300) | 1.0 | crowdBack |
| crowd03 | short woman, striped pyjama shirt, auburn bob, sleep mask pushed up, singing with eyes closed | ~(508, 420) | 0.92 | crowdBack |
| crowd04 | 50s conductor, cap, wire glasses, silver moustache, loosened tie | ~(198, 370) | 0.88 | crowdBack |
| crowd05 | 20s man, bleached buzz cut, freckles, ember track top, travel neck pillow | ~(438, 306) | 0.9 | crowdBack |
| crowd06 | 30s woman, coily afro with satin headband, lilac knit, filming on her phone | ~(651, 387) | 0.88 | crowdBack |

## For the animator

- Manifest order is draw order: 04, 05, 06 (back row), 02, 03 (front row), 01 (crowdFront).
- Positions were nudged from the brief so the back row reads between the front-row heads (01 moved left, 04 and 05 raised).
- All arms are authored hanging straight down; rotation 0 = hanging. Positive rotation swings an arm toward screen-left. Joints are round caps, so any shoulder or elbow angle is gap-free.
- There are no `shoulder_L/R` parts; `upperArm_*` offsets are relative to the chest pivot.
- `length` on `upperArm_*` / `forearm_*` is in texture px, like pivots and offsets. `scale` is 0.5 x depth scale.
- `extras` per character: `head_closed`, `head_shout`. crowd03's default head is the singing one, so she also has `head_open` (eyes open, smiling). crowd01 has `hand_R_bottle`, crowd06 has `hand_L_phone`.
- `hints.restPose` / `hints.handsUp` (degrees, plus `<bone>_swap` naming an extra) are the poses used in the sheet. They are suggestions only; `buildRig` ignores them. crowd03's hand-by-the-face pose folds the elbow to about 158 degrees.
- The bottle sits across the fist, so it is upright when the forearm is roughly horizontal across the body.

## Known weaknesses

- Faces are a parametric front / slight three-quarter construction; cleaner and a little more cartoon than the reference's hand-drawn realism.
- Hands are one open back-of-hand drawing per character, so raised hands show knuckles and nails rather than palms.
- Chest shoulders are round balls under the sleeves; with arms fully up the armpit silhouette is simplified.
- Rim light is baked, so it turns with a rotating limb (it is limited to the straight run of each arm segment to hide this).
- Long hair behind the neck lives in the head sprite, so it does not swing separately from the head.
