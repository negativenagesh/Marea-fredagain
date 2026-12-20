// Regenerates every PNG part + manifest for the screen-right crowd (crowd07..crowd12).
//   node tools/art/crowd-right/build.mjs [crowd08 ...]
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rasterize, closeRasterizer } from '../rasterize.mjs';
import { characters } from './chars.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = path.join(ROOT, 'src/assets/crowd-right');
const V = 640, SCALE = 2;
const only = process.argv.slice(2);
const wrap = (m) => `<svg xmlns="http://www.w3.org/2000/svg" width="${V * 2}" height="${V * 2}" viewBox="${-V} ${-V} ${V * 2} ${V * 2}">${m}</svg>`;
const r = (n) => Math.round(n * 10) / 10;

const manifestPath = path.join(OUT, 'manifest.json');
const manifest = existsSync(manifestPath) && only.length ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { characters: {} };

async function pool(jobs, n = 6) { const res = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const k = i++; res[k] = await jobs[k](); } })); return res; }

const jobs = [];
for (const c of characters()) {
  if (only.length && !only.includes(c.id)) continue;
  const def = { scale: r(0.5 * c.scale * 1000) / 1000, rootPosition: c.rootPosition.map(r), layer: c.layer, z: c.z, parts: {}, extras: {}, pose: c.pose ?? {}, note: c.note };
  manifest.characters[c.id] = def;
  for (const [group, list] of [['parts', c.parts], ['extras', c.extras]]) {
    for (const [name, p] of Object.entries(list)) {
      def[group][name] = null;
      jobs.push(async () => {
        const file = `crowd-right/${c.id}/${name}.png`;
        const info = await rasterize({ svg: wrap(p.svg), out: path.join(ROOT, 'src/assets', file), scale: SCALE, trim: true });
        const e = { file, pivot: [V * SCALE - info.trimX, V * SCALE - info.trimY], offset: [r(p.offset[0] * SCALE), r(p.offset[1] * SCALE)] };
        if (p.length) e.length = r(p.length * SCALE);
        if (p.replaces) e.replaces = p.replaces;
        e.size = [info.width, info.height];
        def[group][name] = e;
      });
    }
  }
}
await pool(jobs);
await closeRasterizer();
// stable key order
const sorted = { characters: {} };
for (const id of Object.keys(manifest.characters).sort()) sorted.characters[id] = manifest.characters[id];
writeFileSync(manifestPath, JSON.stringify(sorted, null, 1) + '\n');
console.log(`wrote ${jobs.length} parts -> ${path.relative(ROOT, OUT)}`);
