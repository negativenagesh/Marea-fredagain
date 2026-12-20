// Regenerates every screen-left crowd part + manifest:  node tools/art/crowd-left/build.mjs
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rasterize, closeRasterizer } from '../rasterize.mjs';
import { CHARACTERS } from './characters.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = path.join(ROOT, 'src/assets/crowd-left');
const VB = { x: -720, y: -1180, w: 1440, h: 1560 };
const SCALE = 2;
const PARENT = { torso: 'root', chest: 'torso', neck: 'chest', head: 'neck', hair: 'head', upperArm_L: 'chest', forearm_L: 'upperArm_L', hand_L: 'forearm_L', upperArm_R: 'chest', forearm_R: 'upperArm_R', hand_R: 'forearm_R' };
const ORDER = ['torso', 'chest', 'neck', 'head', 'hair', 'upperArm_L', 'forearm_L', 'hand_L', 'upperArm_R', 'forearm_R', 'hand_R'];
const doc = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${VB.w}" height="${VB.h}" viewBox="${VB.x} ${VB.y} ${VB.w} ${VB.h}">${inner}</svg>`;
const r1 = (n) => Math.round(n * 10) / 10;

const only = process.argv.slice(2);
const manifest = { characters: {} };
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

await Promise.all(CHARACTERS.map(async (make) => {
  const ch = make();
  if (only.length && !only.includes(ch.id)) return;
  const entry = { scale: r1(ch.scale * 0.5 * 1000) / 1000, rootPosition: ch.root, layer: ch.layer, parts: {}, extras: {}, hints: { restPose: ch.restPose, handsUp: ch.upPose } };
  const piv = { root: [0, 0], ...ch.pivots };
  const jobs = [
    ...ORDER.map((name) => ({ name, svg: ch.parts[name], bone: name, extra: false })),
    ...Object.entries(ch.extras).map(([name, e]) => ({ name, svg: e.svg, bone: e.bone, extra: true })),
  ];
  for (const j of jobs) {
    const file = `crowd-left/${ch.id}/${j.name}.png`;
    const info = await rasterize({ svg: doc(j.svg), out: path.join(ROOT, 'src/assets', file), scale: SCALE, trim: true });
    const p = piv[j.bone];
    const pivot = [r1((p[0] - VB.x) * SCALE - info.trimX), r1((p[1] - VB.y) * SCALE - info.trimY)];
    if (j.extra) entry.extras[j.name] = { file, pivot };
    else {
      const par = piv[PARENT[j.name]];
      const part = { file, pivot, offset: [r1((p[0] - par[0]) * SCALE), r1((p[1] - par[1]) * SCALE)] };
      if (j.name.startsWith('upperArm')) part.length = r1(ch.lengths.upper * SCALE);
      if (j.name.startsWith('forearm')) part.length = r1(ch.lengths.fore * SCALE);
      entry.parts[j.name] = part;
    }
  }
  manifest.characters[ch.id] = entry;
  console.log('built', ch.id);
}));
await closeRasterizer();
// keep draw order: back row first
const ordered = { characters: {} };
for (const make of CHARACTERS) { const id = make.name; if (manifest.characters[id]) ordered.characters[id] = manifest.characters[id]; }
writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(ordered, null, 1) + '\n');
console.log('manifest written');
