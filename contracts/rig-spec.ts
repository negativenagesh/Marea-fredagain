/**
 * RIG + ASSET + STAGE SPEC — Starline Sleeper.
 *
 * Stage: logical 1920 x 1080, origin top-left, +y down, angles in radians, 0 = +x.
 * Layer order (back -> front), each is a Pixi Container created by src/scene:
 */
export const LAYERS = [
  'sky',        // gradient deep space
  'starsFar',
  'planets',    // ringed world + small planets, parallax
  'starsNear',
  'steam',      // engine steam trailing back
  'viaduct',    // arches scrolling below the train
  'train',      // overhead truss canopy + tube lights, carriage roof, hatch, the train curving away with sequencer windows
  'crowdBack',  // crowd behind the DJ (most of the crowd)
  'booth',      // gear top surface + all moving parts (knobs, faders, platters, LEDs) — BEHIND the DJ so hands sit on top
  'dj',
  'crowdFront', // 1-3 people at the booth edges, partly cropped
  'boothFront', // booth front lip/panel, dangling cables, bottles — in front of everything in the world
  'fx',         // star streak overlay, flashes
] as const;
export type LayerName = (typeof LAYERS)[number];

/** Camera: world is drawn in stage space, camera transforms the world container. */
export interface CameraState { x: number; y: number; zoom: number; rot: number }
/** Named shots, values are stage-space centre + zoom. Stage agent may tune. */
export const SHOTS: Record<string, CameraState> = {
  establish: { x: 960, y: 430, zoom: 0.8,  rot: 0 },
  wide:      { x: 960, y: 540, zoom: 1.0,  rot: 0 },
  booth:     { x: 960, y: 430, zoom: 1.35, rot: 0 },
  hands:     { x: 1000, y: 880, zoom: 1.9, rot: 0 },
  crowd:     { x: 960, y: 380, zoom: 1.2,  rot: 0 },
  outro:     { x: 960, y: 360, zoom: 0.75, rot: 0 },
};

// ---------------------------------------------------------------- layout
/**
 * Shared stage layout (wide shot, zoom 1), measured from the style reference
 * (media/reference.webp scaled to 1920x1080). Composition must read like it:
 * close, low, slightly fisheye camera right at the booth; the DJ big in the
 * centre third; a dense crowd packed shoulder to shoulder right behind and
 * beside him, heads overlapping, nearly as large as the DJ; gear filling the
 * bottom third; an overhead truss canopy with glowing vertical tube lights.
 * Near-realistic proportions (head about 1/7 of body height), NOT chibi.
 *
 *  - Booth: gear top surface from y = BOOTH_FAR_Y to the frame bottom, wider
 *    than the frame (fisheye curves it). Front lip mostly below frame.
 *  - DJ: root (hips) at DJ_ROOT, hidden by the gear. NOTHING of the DJ except
 *    upper arms, forearms and hands may draw below BOOTH_FAR_Y + 5 (art keeps
 *    a 15 px margin; the animator keeps root bounce under 12 px). He leans over
 *    the gear; arms reach well onto it.
 *  - Interactive gear targets lie within REACH px of the matching shoulder
 *    (screen-left shoulder for deckL/sampler/ch1-2, screen-right for the rest);
 *    leaning adds ~60 px.
 *  - Crowd: hips hidden behind gear/each other between CROWD_ROOT_Y[0..1],
 *    scale 0.85..1.05, heads roughly y 200..560, filling the width either side
 *    of the DJ in 2-3 overlapping rows; 1-2 people at each booth corner in
 *    crowdFront, cropped by the frame edge.
 *  - Background shows only above/between heads (y < ~420): the truss canopy
 *    (layer train) with tube lights, the rest of the train curving away on the
 *    viaduct in the band y 260..440, the ringed planet upper right, stars.
 *  - Wind blows from screen right to screen left (engine is off-screen right).
 *  - L/R suffixes always mean SCREEN left/right.
 */
export const LAYOUT = {
  BOOTH_FAR_Y: 780,
  BOOTH_NEAR_Y: 1080,
  DJ_ROOT: [960, 800] as [number, number],
  DJ_HEAD_CENTER: [960, 215] as [number, number],
  DJ_HEAD_HEIGHT: 250,          // incl. hair; near-realistic proportions
  DJ_SHOULDERS: [[700, 410], [1220, 410]] as [[number, number], [number, number]],
  ARM: { upper: 240, fore: 230, hand: 90 },
  REACH: 560,
  GEAR_CENTERS: {               // centre of each unit on the gear surface (stage px)
    deckL: [170, 850], sampler: [550, 870], mixer: [1000, 960], deckR: [1560, 860], fxUnit: [1840, 910],
  } as Record<string, [number, number]>,
  CROWD_ROOT_Y: [760, 900] as [number, number],
  ROOF_FAR_Y: 600,
};

// ---------------------------------------------------------------- skeleton
/**
 * Character skeleton. Every character (DJ + crowd) uses these bone names.
 * Parent is listed for each bone. Characters are seen from the front, cut at
 * the hips/thighs by the booth or by people in front.
 */
export const BONES: Record<string, string | null> = {
  root: null,          // hips centre, placed on the stage
  torso: 'root',
  chest: 'torso',
  neck: 'chest',
  head: 'neck',
  hair: 'head',        // spring
  shoulder_L: 'chest', upperArm_L: 'shoulder_L', forearm_L: 'upperArm_L', hand_L: 'forearm_L',
  shoulder_R: 'chest', upperArm_R: 'shoulder_R', forearm_R: 'upperArm_R', hand_R: 'forearm_R',
  // DJ-only extras (crowd characters may omit):
  headphones: 'head',
  coatTail_L: 'torso', coatTail_R: 'torso',            // springs
  scarf_0: 'neck', scarf_1: 'scarf_0', scarf_2: 'scarf_1',
  scarf_3: 'scarf_2', scarf_4: 'scarf_3', scarf_5: 'scarf_4', // spring chain, trails to screen-left
};
export type BoneName = keyof typeof BONES;

/** Draw order within a character, back -> front. */
export const PART_ORDER = [
  'scarf_5', 'scarf_4', 'scarf_3', 'scarf_2', 'scarf_1', 'scarf_0',
  'coatTail_L', 'coatTail_R',
  'upperArm_L', 'forearm_L', 'hand_L',        // far arm behind body when crossing
  'torso', 'chest', 'neck', 'head', 'hair', 'headphones',
  'upperArm_R', 'forearm_R', 'hand_R',
];

// ---------------------------------------------------------------- assets
/**
 * Asset manifests: every manifest*.json in any folder under src/assets is merged at load time.
 * Characters art writes src/assets/characters/manifest.json; world/booth art writes
 * src/assets/world/manifest.json. File paths inside are relative to src/assets/.
 *
 * {
 *   "characters": {
 *     "dj": {
 *       "scale": 1,
 *       "rootPosition": [960, 740],                  // stage position of the root bone
 *       "parts": {
 *         "<boneName>": {
 *           "file": "dj/chest.svg",                  // path under src/assets/
 *           "pivot": [x, y],                         // joint position INSIDE the svg, px
 *           "offset": [x, y],                        // pivot position relative to the PARENT pivot, px
 *           "length": 120                            // optional, bone length (arms: pivot to child pivot)
 *         }
 *       }
 *     },
 *     "crowd01": { ... }, ... "crowd12": { ... }
 *   },
 *   "props":  { "<name>": { "file": "...", "pivot": [x, y], "position": [x, y], "layer": "train" } },
 *   "world":  { "<name>": { "file": "...", "layer": "planets", "position": [x, y], "pivot": [x, y], "parallax": 0.2 } },
 *   "booth":  { "base": "...", "parts": { "<TargetName>": { "file": "...", "position": [x,y], "pivot": [x,y] } } }
 * }
 *
 * SVG rules: viewBox in px, no external refs, no text elements, no brand marks,
 * outlines baked in as strokes (see docs/art-bible.md). Parts are loaded as textures
 * at resolution 2 so close-up shots stay crisp.
 */

// ---------------------------------------------------------------- gear targets
/**
 * Named hit targets on the booth. Stage-space coordinates live in
 * src/assets/manifest.json -> booth.parts[<TargetName>].position.
 * Hands reach these with two-bone IK. Values are normalised 0..1.
 */
export const TARGETS = [
  'deckL.jog', 'deckL.play', 'deckL.cue', 'deckL.pitch',
  'deckR.jog', 'deckR.play', 'deckR.cue', 'deckR.pitch',
  ...[1, 2, 3, 4].flatMap((c) => [
    `mixer.ch${c}.gain`, `mixer.ch${c}.hi`, `mixer.ch${c}.mid`, `mixer.ch${c}.low`,
    `mixer.ch${c}.filter`, `mixer.ch${c}.fader`,
  ]),
  'mixer.xfader', 'mixer.master', 'mixer.fx.level', 'mixer.fx.select',
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((p) => `sampler.pad${p}`),
  'sampler.keys',
  'headphones', // reaching up to the headphone cup
] as const;
export type TargetName = (typeof TARGETS)[number];

/** How a target moves when its value changes. */
export const TARGET_KIND = (name: string): 'knob' | 'fader' | 'xfader' | 'button' | 'jog' | 'pad' | 'keys' | 'body' => {
  if (name === 'headphones') return 'body';
  if (name.endsWith('.jog')) return 'jog';
  if (name === 'mixer.xfader') return 'xfader';
  if (name.endsWith('.fader') || name.endsWith('.pitch')) return 'fader';
  if (name.startsWith('sampler.pad')) return 'pad';
  if (name === 'sampler.keys') return 'keys';
  if (name.endsWith('.play') || name.endsWith('.cue')) return 'button';
  return 'knob';
};
/** Knob sweep: value 0 -> -135deg, 1 -> +135deg. Fader travel in px is set per part in the manifest ("travel"). */
export const KNOB_SWEEP = (135 * Math.PI) / 180;
