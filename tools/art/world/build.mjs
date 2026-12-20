// Regenerates every world PNG and src/assets/world/manifest.json.
//   node tools/art/world/build.mjs            full build
//   node tools/art/world/build.mjs canopy sky partial rebuild (manifest entries are merged)
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { closeRasterizer } from '../rasterize.mjs';
import { entries, OUT_DIR, MANIFEST, LAYER_ORDER } from './lib.mjs';
import { buildSky, buildStars, buildFx } from './sky.mjs';
import { buildPlanets } from './planets.mjs';
import { buildTrain, buildViaduct } from './fartrain.mjs';
import { buildCanopy, buildTubes, buildRoof } from './canopy.mjs';
import { buildSteam } from './steam.mjs';

const steps = { sky: buildSky, stars: buildStars, planets: buildPlanets, steam: buildSteam, viaduct: buildViaduct, train: buildTrain, roof: buildRoof, canopy: buildCanopy, tubes: buildTubes, fx: buildFx };
const want = process.argv.slice(2);
const partial = want.length > 0;
mkdirSync(OUT_DIR, { recursive: true });
const t0 = Date.now();
for (const [name, fn] of Object.entries(steps)) {
  if (partial && !want.includes(name)) continue;
  await fn();
  console.log(`  ${name} done (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
}
await closeRasterizer();

let all = {};
if (partial && existsSync(MANIFEST)) all = JSON.parse(readFileSync(MANIFEST, 'utf8')).world ?? {};
Object.assign(all, entries);
const sorted = Object.entries(all).sort(([an, a], [bn, b]) =>
  LAYER_ORDER.indexOf(a.layer) - LAYER_ORDER.indexOf(b.layer) || (a.z ?? 0) - (b.z ?? 0) || an.localeCompare(bn));
writeFileSync(MANIFEST, JSON.stringify({ world: Object.fromEntries(sorted) }, null, 1) + '\n');
if (!partial) {
  // drop PNGs that no longer belong to the manifest
  const keep = new Set(sorted.map(([, e]) => path.basename(e.file)));
  for (const f of readdirSync(OUT_DIR)) if (f.endsWith('.png') && !keep.has(f)) rmSync(path.join(OUT_DIR, f));
}
console.log(`${sorted.length} parts -> ${path.relative(process.cwd(), MANIFEST)}`);
