# Crowd, screen-right half (crowd07 – crowd12)

Layered PNG parts generated from code. Regenerate everything with

    node tools/art/crowd-right/build.mjs            # parts + src/assets/crowd-right/manifest.json
    node tools/art/crowd-right/preview.mjs          # docs/art/crowd-right-sheet.png

(`build.mjs crowd08` rebuilds one character; `preview.mjs --panels <dir> --solo <dir>` writes separate review panels and per-character pose tests.)

## Cast

| id | who | head centre (stage) | depth scale | layer / z |
|---|---|---|---|---|
| crowd07 | forties, salt-and-pepper crop and beard, olive overcoat, striped knit scarf; peeks past the DJ | 1296, 345 | 0.88 | crowdBack / 10 |
| crowd12 | twenties, black high ponytail, lilac striped pyjama shirt; films with a phone | 1545, 285 | 0.88 | crowdBack / 20 |
| crowd10 | tall night porter: pillbox cap, white shirt with rolled sleeves, navy waistcoat; looks up and away, grin | 1690, 262 | 0.90 | crowdBack / 30 |
| crowd08 | long copper curls, satin dressing gown over a camisole, sleep mask pushed up; eyes closed, singing | 1440, 335 | 0.95 | crowdBack / 40 |
| crowd09 | shorter, seen from behind with her head in profile toward crowd10; coily puff, brass headwrap, ember bomber, suitcase strap | 1580, 475 | 0.90 | crowdBack / 50 |
| crowd11 | fifties, silver bob, round brass glasses, plum overcoat, chunky cream scarf; cropped by the frame edge | 1862, 365 | 1.05 | crowdFront / 100 |

Skin ramps used: 1, 1, 3, 2, 4, 0 (rows above). No text, logos or brand marks anywhere.

## Manifest conventions

- All numbers are texture px (art authored at stage px, exported at 2x); `scale` = 0.5 × depth scale.
- Extra keys beyond the contract, all optional for consumers:
  - `layer` and `z`: draw the characters in ascending `z` inside their layer (table order above).
  - `extras.<name>.replaces`: the bone whose sprite the extra swaps (same offset, own pivot).
    Every character has `head_closed` and `head_shout`; crowd08 has `hand_R_bottle`; crowd12 has `hand_L_phone`.
  - `pose.angles` (degrees, clockwise positive, relative to the art as drawn) and `pose.swap`: a suggested
    signature pose, shown in the third panel of the sheet. Convert to radians for Pixi.
  - `size`: PNG size, used by the preview only.
- Every limb is drawn hanging straight down from its pivot, so rest rotation is 0 and a bone's child sits at
  `[0, length]`. Raising the screen-left arm is a positive (clockwise) shoulder rotation, the screen-right arm negative.
- Joints are round caps centred on the pivots (elbow cap un-inked), so shoulders ±160° and elbows 0–140° stay closed.
- `hair` holds the loose volume and pivots near the crown; the skull hair is baked into `head`, so the spring can
  swing a few degrees without exposing scalp. crowd10's `hair` is his cap.
- Collars and scarves that must sit in front of the neck are part of the `neck` sprite (buildRig draws the neck above the chest).
- crowd08's bottle is upright when her forearm points about 60° inward from hanging; crowd12's phone is upright when
  forearm + hand rotations total 180° (arm raised). The phone shows its back and lens cluster to the camera: she films the DJ.

## Known limits

- crowd10's hand on crowd09's shoulder cannot read with whole-character layering: he is behind her, so the hand is hidden.
- Clothing below the chest is simple; it is hidden by the gear in the wide shot.
- Rim lights are baked into the parts and rotate with the limbs.
