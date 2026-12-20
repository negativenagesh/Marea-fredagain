import { Assets, Container, Sprite, Texture } from 'pixi.js';
import { BONES, PART_ORDER } from '../../contracts/rig-spec';

/** All art under src/assets (PNG/WebP with alpha, or SVG), keyed by path relative to src/assets (e.g. "dj/chest.png"). */
const svgUrls = import.meta.glob('../assets/**/*.{png,webp,svg}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
// Every manifest*.json under src/assets is merged (characters/props/world/booth keys combined).
const manifests = import.meta.glob('../assets/**/manifest*.json', { eager: true, import: 'default' }) as Record<string, Partial<Manifest>>;

export interface PartDef { file: string; pivot: [number, number]; offset?: [number, number]; length?: number; travel?: number; position?: [number, number] }
export interface CharacterDef { scale?: number; rootPosition: [number, number]; parts: Record<string, PartDef> }
export interface Manifest {
  characters: Record<string, CharacterDef>;
  props?: Record<string, PartDef & { layer: string }>;
  world?: Record<string, PartDef & { layer: string; parallax?: number }>;
  booth?: { base?: string; parts: Record<string, PartDef> };
}

export interface AssetLib {
  manifest: Manifest;
  /** Texture for a file path relative to src/assets. Empty texture if missing. */
  tex(file: string): Texture;
}

const EMPTY_MANIFEST: Manifest = { characters: {} };

export async function loadAssets(): Promise<AssetLib> {
  const manifest: Manifest = { ...EMPTY_MANIFEST, characters: {} };
  for (const m of Object.values(manifests)) {
    Object.assign(manifest.characters, m.characters ?? {});
    if (m.props) manifest.props = { ...(manifest.props ?? {}), ...m.props };
    if (m.world) manifest.world = { ...(manifest.world ?? {}), ...m.world };
    if (m.booth) manifest.booth = { base: m.booth.base ?? manifest.booth?.base, parts: { ...(manifest.booth?.parts ?? {}), ...m.booth.parts } };
  }
  const byFile: Record<string, Texture> = {};
  await Promise.all(
    Object.entries(svgUrls).map(async ([key, url]) => {
      const file = key.replace('../assets/', '');
      // SVGs rasterise at 2x; bitmaps are used at native pixels (author them at 2x and set scale 0.5 if needed)
      byFile[file] = await Assets.load(file.endsWith('.svg') ? { src: url, data: { resolution: 2 } } : url);
    }),
  );
  return { manifest, tex: (f) => byFile[f] ?? Texture.EMPTY };
}

export interface Rig {
  root: Container;
  bones: Record<string, Container>;
  /** rest rotation/position of every bone, to reset each step */
  rest: Record<string, { x: number; y: number; rotation: number }>;
  def: CharacterDef;
}

/**
 * Build a character rig from manifest.characters[name] following BONES.
 * Each bone is a Container placed at its pivot (offset from parent pivot);
 * the bone's sprite is a child anchored at the svg pivot. Draw order follows
 * PART_ORDER by re-parenting sprites into per-character "z-slots" is avoided:
 * instead every bone container sets zIndex from PART_ORDER and the root sorts.
 */
export function buildRig(lib: AssetLib, name: string): Rig | null {
  const def = lib.manifest.characters[name];
  if (!def) return null;
  const root = new Container();
  root.label = name;
  const bones: Record<string, Container> = {};
  const rest: Rig['rest'] = {};

  // create bones present in the def (root is always created)
  const names = Object.keys(BONES).filter((b) => b === 'root' || def.parts[b]);
  for (const b of names) {
    const c = new Container();
    c.label = b;
    const p = def.parts[b];
    if (p) {
      const s = new Sprite(lib.tex(p.file));
      s.label = `${b}:sprite`;
      // pivot in svg px; texture resolution 2 keeps px units
      s.pivot.set(p.pivot[0], p.pivot[1]);
      c.addChild(s);
    }
    bones[b] = c;
  }
  // hierarchy: flatten into root for draw order, but keep transform hierarchy by
  // nesting. Pixi sorts children only within a parent, so we nest and rely on
  // PART_ORDER to choose the child order inside each parent.
  for (const b of names) {
    if (b === 'root') continue;
    let parent = BONES[b];
    while (parent && !bones[parent]) parent = BONES[parent];
    const pc = bones[parent ?? 'root'];
    pc.addChild(bones[b]);
    pc.sortableChildren = true;
    const order = PART_ORDER.indexOf(b);
    bones[b].zIndex = order < 0 ? 0 : order;
  }
  for (const b of names) {
    const off = def.parts[b]?.offset ?? [0, 0];
    bones[b].position.set(off[0], off[1]);
    rest[b] = { x: off[0], y: off[1], rotation: 0 };
  }
  root.addChild(bones.root);
  root.position.set(def.rootPosition[0], def.rootPosition[1]);
  root.scale.set(def.scale ?? 1);
  return { root, bones, rest, def };
}

/** Restore every bone to its rest pose (call at the start of each step before layering animation). */
export function resetPose(rig: Rig) {
  for (const [b, r] of Object.entries(rig.rest)) {
    const c = rig.bones[b];
    c.position.set(r.x, r.y);
    c.rotation = r.rotation;
    c.scale.set(1);
  }
}
