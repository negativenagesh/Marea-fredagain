// Regenerates every DJ part PNG and src/assets/dj/manifest.json:  node tools/art/dj/build.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { rasterize, closeRasterizer } from '../rasterize.mjs';
import { ROOT, OUT_DIR, SCALE, PIV } from './lib.mjs';
import { torso, chest, neck, arms } from './body.mjs';
import { heads, hair, headphones } from './head.mjs';
import { hands } from './hands.mjs';
import { scarf } from './scarf.mjs';

// bone hierarchy comes from the contract (parsed, the file is TypeScript)
const spec = readFileSync(path.join(ROOT, 'contracts/rig-spec.ts'), 'utf8');
const BONES = new Function('return ' + spec.match(/export const BONES[^=]*=\s*(\{[\s\S]*?\n\});/)[1])();

const all = [torso(), chest(), neck(), ...heads(), hair(), headphones(), ...arms(), ...hands(), ...scarf()];
const only = process.argv.slice(2);
mkdirSync(OUT_DIR, { recursive: true });
if (!only.length) for (const f of readdirSync(OUT_DIR)) if (f.endsWith('.png')) rmSync(path.join(OUT_DIR, f));

const byName = Object.fromEntries(all.map((p) => [p.name, p]));
const parentPivot = (bone) => {
  let p = BONES[bone];
  while (p && p !== 'root' && !byName[p]) p = BONES[p];
  return !p || p === 'root' ? PIV.root : byName[p].pivot;
};
const r1 = (n) => Math.round(n * 10) / 10;
const manifestPath = path.join(OUT_DIR, 'manifest.json');
let prev = null;
try { prev = JSON.parse(readFileSync(manifestPath, 'utf8')).characters.dj; } catch {}
const parts = {}, extras = {};
for (const p of all) {
  const file = `dj/${p.name}.png`;
  const isExtra = !!p.replaces;
  if (only.length && !only.some((o) => p.name.startsWith(o))) {
    const old = isExtra ? prev?.extras?.[p.name] : prev?.parts?.[p.name];
    if (old) { (isExtra ? extras : parts)[p.name] = old; continue; }
  }
  const info = await rasterize({ svg: p.svg, out: path.join(OUT_DIR, `${p.name}.png`), scale: SCALE, trim: true });
  const pivot = [r1((p.pivot[0] - p.vb[0]) * SCALE - info.trimX), r1((p.pivot[1] - p.vb[1]) * SCALE - info.trimY)];
  const tip = p.tip ? [r1((p.tip[0] - p.vb[0]) * SCALE - info.trimX), r1((p.tip[1] - p.vb[1]) * SCALE - info.trimY)] : undefined;
  if (isExtra) {
    extras[p.name] = { file, pivot, replaces: p.replaces, ...(tip ? { tip } : {}) };
  } else {
    const pp = parentPivot(p.name);
    parts[p.name] = {
      file, pivot,
      offset: [r1((p.pivot[0] - pp[0]) * SCALE), r1((p.pivot[1] - pp[1]) * SCALE)],
      ...(p.length ? { length: p.length * SCALE } : {}),
      ...(p.restAngle !== undefined ? { restAngle: p.restAngle } : {}),
      ...(tip ? { tip } : {}),
    };
  }
  console.log(`${p.name.padEnd(18)} ${info.width}x${info.height}`);
}
await closeRasterizer();
const manifest = { characters: { dj: { scale: 1 / SCALE, rootPosition: PIV.root, parts, extras } } };
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
console.log(`wrote ${path.relative(ROOT, manifestPath)}: ${Object.keys(parts).length} parts, ${Object.keys(extras).length} extras`);
