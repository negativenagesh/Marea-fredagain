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
  'train',      // carriage roof, hatch, sequencer windows on the carriage side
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
  establish: { x: 960, y: 480, zoom: 0.78, rot: 0 },
  wide:      { x: 960, y: 560, zoom: 1.0,  rot: 0 },
  booth:     { x: 960, y: 520, zoom: 1.45, rot: 0 },
  hands:     { x: 960, y: 820, zoom: 2.1,  rot: 0 },
  crowd:     { x: 960, y: 470, zoom: 1.25, rot: 0 },
  outro:     { x: 960, y: 420, zoom: 0.7,  rot: 0 },
};

// ---------------------------------------------------------------- layout
/**
 * Shared stage layout (wide shot, zoom 1). Art, rig, crowd and world agents all
 * use these numbers; tune only via an orchestrator PR.
 *
 *  - Booth: gear top surface seen slightly from above, from its far edge at
 *    y = BOOTH_FAR_Y to its near edge at y = BOOTH_NEAR_Y; front lip below that
 *    to the frame bottom. It spans wider than the frame (fisheye crops it).
 *  - DJ: root (hips) at DJ_ROOT. NOTHING of the DJ except upper arms, forearms
 *    and hands may draw below BOOTH_FAR_Y + 5 (art keeps a 15 px margin; the
 *    animator keeps root bounce under 12 px). Arms reach onto the gear.
 *  - Every interactive gear target must lie within REACH px of the matching
 *    shoulder at rest (leaning may add ~60 px).
 *  - Crowd stands on the carriage roof behind the booth: hips between
 *    CROWD_ROOT_Y[0] and [1], scale 0.7..1.0 by depth, heads roughly y 380..600.
 *  - Train roof (our carriage) is the floor from y ~620 (far) to the booth.
 *    The rest of the train curves away behind on the viaduct in the band
 *    y 480..680, its lit windows visible; the ringed planet sits upper right.
 *  - Wind blows from screen right to screen left (engine is off-screen right).
 */
export const LAYOUT = {
  BOOTH_FAR_Y: 800,
  BOOTH_NEAR_Y: 990,
  DJ_ROOT: [960, 800] as [number, number],
  DJ_HEAD_CENTER: [960, 410] as [number, number],
  DJ_HEAD_HEIGHT: 190,          // cartoon proportions: big head
  DJ_SHOULDERS: [[820, 575], [1100, 575]] as [[number, number], [number, number]],
  ARM: { upper: 175, fore: 165, hand: 60 },
  REACH: 400,
  GEAR_CENTERS: {               // x centre of each unit on the gear surface, y of its centre
    sampler: [330, 900], deckL: [610, 900], mixer: [960, 905], deckR: [1310, 900], fxUnit: [1610, 900],
  } as Record<string, [number, number]>,
  CROWD_ROOT_Y: [690, 790] as [number, number],
  ROOF_FAR_Y: 620,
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
