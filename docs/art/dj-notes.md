# DJ character art notes

Regenerate everything: `node tools/art/dj/build.mjs` (parts + `src/assets/dj/manifest.json`), then
`node tools/art/dj/preview.mjs` (review sheet `docs/art/dj-sheet.png`, rig assembled with the same maths as `buildRig`).

## Design
Original character: late 20s, short textured blonde crop with faded sides, light stubble, eyes cast down at the gear
(head tipped down, slight 3/4 turn to screen-left). Black over-ear headphones with a cable from the screen-left cup,
white crew-neck tee, open sleeveless navy conductor waistcoat (brass piping, lapel facing, brass buttons, watch chain,
embroidered brass wheel-and-star on the screen-right panel), ember / brass / ice striped scarf, brass wristband on the
screen-right wrist. Ink, line weights, palette and lighting come from `tools/art/style.mjs`; rim lights (ember on
screen-left edges, faint ice on screen-right) are added per part by a filter in `tools/art/dj/lib.mjs`.

## Rig conventions
- Art is authored in stage px in the rest pose and exported at 2x. Manifest numbers are TEXTURE px, character `scale` 0.5.
- Rest pose is the working pose: elbows out, forearms angled down-forward, hands resting at y 850-1000.
- `shoulder_L/R` have no art and are omitted, so `buildRig` parents `upperArm_*` to `chest`; arm offsets are relative to the chest pivot.
- Arm, hand and scarf-tail parts carry `restAngle` (stage degrees, 90 = down, 180 = screen-left): the direction the art points at rotation 0.
  For IK: `rotation = wantedWorldAngle - restAngle - (parent's wantedWorldAngle - parent's restAngle)` (see `reach()` in `preview.mjs`).
- Hands carry `tip` (texture px): the contact point (finger pads, pinch point, fingertip, or palm centre for `open`); `length` = wrist to tip.
- `hand_*_open` is a palm view meant for a raised arm (bone rotated about 180 degrees). All other hands are back-of-hand views.
- Effective draw order from `buildRig` nesting: torso, chest, left arm, neck, scarf (0 then 1..5 on top), head, hair, headphones, right arm.
- Nothing but arms and hands draws below y 785 at rest. Rotating `torso` swings its flat bottom edge below that line: lean with `chest` (and root offset) instead.

## Joint limits (no gaps inside these)
| Joint | Range | How it is covered |
|---|---|---|
| shoulder (`upperArm_*`) | +/-70 deg from rest (tested to a fully raised arm) | sleeve cap is a disc centred on the joint, armhole piping on the chest |
| elbow (`forearm_*`) | 0-140 deg flexion | upper arm ends in an inked round cap, forearm cap sits over it uninked |
| wrist (`hand_*`) | +/-40 deg | forearm ends in an inked round cap, hand cap over it |
| neck | +/-20 deg | base tucked under the scarf wrap, top hidden behind the jaw |
| head | +/-25 deg | pivot at the skull base, neck top is a disc centred on it |
| chest on torso | about +/-8 deg | chest bottom fades out over the torso, shared front drawing lines up at rest |
| scarf tail joints | about +/-30 deg each | round overlaps, far cap inked so the outside of a bend stays closed |

## Parts
`torso`, `chest`, `neck`, `head`, `hair`, `headphones`, `upperArm_L/R` (with sleeve), `forearm_L/R` (wristband on R),
`hand_L/R`, `scarf_0` (wrap) and `scarf_1`..`scarf_5` (tail, 110 px each, knot on `scarf_1`, fringe on `scarf_5`).

Extras (`characters.dj.extras`, same pivot as the bone they replace): `head_eyesUp`, `head_eyesClosed`, `head_shout`,
`hand_L/R_flat`, `hand_L/R_pinch`, `hand_L/R_point`, `hand_L/R_open`.

## Runtime posing notes (p4 polish)
- On-gear arms: the upper arm stays inside a world range (elbow below the shoulder, slightly outward) and the
  forearm is foreshortened (sprite scaled along the bone, child joint moved) as it comes toward the camera;
  raised arms foreshorten both bones uniformly. Sleeve cap shortened to ~95 px so it reads as a tee sleeve.
- Scarf tail is simulated in world angles: calm drape over the chest / left shoulder (gravity floor), wind lift
  and a travelling flutter wave toward screen-left; joint rotations still clamped to +/-30 deg.
