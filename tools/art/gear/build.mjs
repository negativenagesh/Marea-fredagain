// Regenerates every gear asset:  node tools/art/gear/build.mjs
//   src/assets/gear/*.png + manifest.json, docs/art/gear-notes.md, and a reach table on stdout.
import { writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rasterize, closeRasterizer } from '../rasterize.mjs';
import { scene, DEFS, dist } from './lib.mjs';
import { buildAll } from './units.mjs';
import { TARGETS, shoulderOf, SHOULDERS, REACH, writeNotes } from './notes.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = path.join(ROOT, 'src/assets/gear');
const SCALE = 2;
const r1 = (v) => Math.round(v * 10) / 10;
const fileOf = (name) => name.replace(/\./g, '_') + '.png';

async function pool(jobs, n = 8) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) await jobs[i++](); }));
}

async function exportSvg(file, body, bbox, trim) {
  const x0 = Math.floor(bbox[0]), y0 = Math.floor(bbox[1]), w = Math.ceil(bbox[2]) - x0, h = Math.ceil(bbox[3]) - y0;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${x0} ${y0} ${w} ${h}">${DEFS}${body}</svg>`;
  const info = await rasterize({ svg, out: path.join(OUT, file), scale: SCALE, trim });
  return { ...info, x0, y0 };
}
const pivotOf = (origin, info) => [r1((origin[0] - info.x0) * SCALE - info.trimX), r1((origin[1] - info.y0) * SCALE - info.trimY)];

buildAll();
if (existsSync(OUT)) rmSync(OUT, { recursive: true });
mkdirSync(OUT, { recursive: true });

const manifest = { booth: { base: 'gear/base.png', parts: {} }, props: {} };
const jobs = [];

// ---- base
const BASE = [-200, 730, 2120, 1210];
const baseBody = scene.table.join('') + scene.units.sort((a, b) => a.z - b.z).map((u) => u.svg()).join('') + scene.top.join('');
jobs.push(async () => {
  await exportSvg('base.png', baseBody, BASE, false);
  manifest.props.booth_base = { file: 'gear/base.png', position: [BASE[0], BASE[1]], pivot: [0, 0], scale: 1 / SCALE, layer: 'booth' };
});

// ---- parts (far -> near so nearer caps overlap farther ones when added in manifest order)
const partNames = Object.keys(scene.parts).sort((a, b) => scene.parts[a].far - scene.parts[b].far);
const partDefs = {};
for (const name of partNames) {
  const d = scene.parts[name];
  jobs.push(async () => {
    const hasAlt = d.on || d.variants;
    const info = await exportSvg(fileOf(name), d.svg, d.bbox, !hasAlt);
    const e = { file: 'gear/' + fileOf(name), position: d.position.map(r1), pivot: pivotOf(d.origin, info), scale: 1 / SCALE, kind: d.kind };
    if (d.travel != null) { e.travel = d.travel; e.travelDir = d.travelDir.map((v) => Math.round(v * 1000) / 1000); }
    if (d.squashY != null) { e.squashY = d.squashY; e.radius = d.radius; }
    if (d.on) { const f = fileOf(name).replace('.png', '_on.png'); await exportSvg(f, d.on, d.bbox, false); e.on = 'gear/' + f; }
    if (d.variants) {
      e.variants = {};
      for (const [k, svg] of Object.entries(d.variants)) { const f = fileOf(name).replace('.png', `_${k}.png`); await exportSvg(f, svg, d.bbox, false); e.variants[k] = 'gear/' + f; }
    }
    if (d.keyPositions) e.keyPositions = d.keyPositions;
    partDefs[name] = e;
  });
}
// ---- props
const propDefs = {};
for (const [name, d] of Object.entries(scene.props)) {
  jobs.push(async () => {
    const info = await exportSvg(name + '.png', d.svg, d.bbox, true);
    const e = { file: `gear/${name}.png`, position: d.position.map(r1), pivot: pivotOf(d.origin, info), scale: 1 / SCALE, layer: d.layer };
    if (d.segments) { e.segments = d.segments; e.axis = d.axis.map((p) => p.map(r1)); }
    if (d.color) e.color = d.color;
    propDefs[name] = e;
  });
}
await pool(jobs);
await closeRasterizer();
for (const n of partNames) manifest.booth.parts[n] = partDefs[n];
for (const n of Object.keys(scene.props)) manifest.props[n] = propDefs[n];

// ---- reach table
const rows = [];
let bad = 0;
for (const t of TARGETS) {
  if (t === 'headphones') continue;
  const d = scene.parts[t];
  if (!d) { console.error('MISSING PART', t); bad++; continue; }
  const sh = shoulderOf(t), S = SHOULDERS[sh];
  const pts = [d.position, ...(d.end ? [d.end] : [])];
  const ds = pts.map((p) => dist(p, S));
  const touch = d.kind === 'jog' ? null : null;
  rows.push({ t, kind: d.kind ?? (d.travel != null ? 'fader' : '?'), pos: d.position.map(r1), end: d.end?.map(r1), sh, d0: r1(ds[0]), d1: ds[1] != null ? r1(ds[1]) : null, ok: Math.max(...ds) <= REACH });
  if (Math.max(...ds) > REACH) bad++;
}
console.log('target'.padEnd(20), 'pos'.padEnd(16), 'shoulder', 'dist', '(end dist)');
for (const r of rows) console.log(r.t.padEnd(20), String(r.pos).padEnd(16), r.sh.padEnd(8), String(r.d0).padEnd(6), r.d1 ?? '', r.ok ? '' : '  <-- OUT OF REACH');
console.log(bad ? `${bad} target problem(s)` : `all ${rows.length} targets within ${REACH}px`);

writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
writeNotes(path.join(ROOT, 'docs/art/gear-notes.md'), manifest, rows);
console.log(`wrote ${Object.keys(manifest.booth.parts).length} parts, ${Object.keys(manifest.props).length} props`);
if (bad) process.exitCode = 1;
