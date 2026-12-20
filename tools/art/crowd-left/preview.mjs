// Contact sheet: assembles the rigs exactly like src/core/assets.ts buildRig and renders docs/art/crowd-left-sheet.png
//   node tools/art/crowd-left/preview.mjs [extraOutDir]
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rasterize, closeRasterizer } from '../rasterize.mjs';
import { PALETTE } from '../style.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const A = path.join(ROOT, 'src/assets');
const manifest = JSON.parse(readFileSync(path.join(A, 'crowd-left/manifest.json'), 'utf8'));
const spec = readFileSync(path.join(ROOT, 'contracts/rig-spec.ts'), 'utf8');
const strip = (s) => s.replace(/\/\/.*$/gm, '');
const PART_ORDER = [...strip(spec.match(/PART_ORDER = \[([\s\S]*?)\];/)[1]).matchAll(/'([^']+)'/g)].map((m) => m[1]);
const BONES = Object.fromEntries([...strip(spec.match(/BONES[^=]*= \{([\s\S]*?)\};/)[1]).matchAll(/(\w+):\s*('(\w+)'|null)/g)].map((m) => [m[1], m[3] ?? null]));

const imgCache = {};
const img = (file) => {
  if (!imgCache[file]) { const b = readFileSync(path.join(A, file)); imgCache[file] = { uri: `data:image/png;base64,${b.toString('base64')}`, w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; }
  return imgCache[file];
};

/** Same nesting, offsets, pivots, z-order and scale as buildRig. pose = { bone: degrees }, swap = { bone: extraName }. */
function rig(name, pose = {}, swap = {}) {
  const def = manifest.characters[name];
  const names = Object.keys(BONES).filter((b) => b === 'root' || def.parts[b]);
  const kids = {};
  for (const b of names) {
    if (b === 'root') continue;
    let parent = BONES[b];
    while (parent && !names.includes(parent)) parent = BONES[parent];
    (kids[parent ?? 'root'] ??= []).push(b);
  }
  const bone = (b) => {
    const p = swap[b] ? { ...def.parts[b], ...def.extras[swap[b]] } : def.parts[b];
    const off = def.parts[b]?.offset ?? [0, 0];
    let s = `<g transform="translate(${off[0]} ${off[1]}) rotate(${pose[b] ?? 0})">`;
    if (p) { const im = img(p.file); s += `<image href="${im.uri}" x="${-p.pivot[0]}" y="${-p.pivot[1]}" width="${im.w}" height="${im.h}"/>`; }
    const ch = (kids[b] ?? []).slice().sort((x, y) => Math.max(0, PART_ORDER.indexOf(x)) - Math.max(0, PART_ORDER.indexOf(y)));
    for (const c of ch) s += bone(c);
    return s + '</g>';
  };
  return `<g transform="translate(${def.rootPosition[0]} ${def.rootPosition[1]}) scale(${def.scale})">${bone('root')}</g>`;
}
const poseOf = (hint) => {
  const pose = {}, swap = {};
  for (const [k, v] of Object.entries(hint ?? {})) { if (k.endsWith('_swap')) swap[k.replace('_swap', '')] = v; else pose[k] = v; }
  return [pose, swap];
};
function stage(hintKey) {
  let s = `<rect width="1920" height="1080" fill="${PALETTE.space}"/>`;
  const ids = Object.keys(manifest.characters);
  const draw = (layer) => ids.filter((i) => manifest.characters[i].layer === layer).map((i) => rig(i, ...poseOf(manifest.characters[i].hints[hintKey]))).join('');
  s += draw('crowdBack');
  // DJ stand-in (x 660..1260, y 90..800)
  s += `<g fill="#6b6e7a" stroke="#3b3d47" stroke-width="4"><path d="M700 800L690 470Q700 400 830 380L880 340L1040 340L1090 380Q1220 400 1230 470L1220 800Z"/><ellipse cx="960" cy="215" rx="100" ry="125"/><path d="M700 430Q650 620 780 800L700 800L660 600Z"/><path d="M1220 430Q1270 620 1140 800L1220 800L1260 600Z"/></g>`;
  s += `<rect x="660" y="90" width="600" height="710" fill="none" stroke="#6b6e7a" stroke-width="2" stroke-dasharray="10 8"/>`;
  s += draw('crowdFront');
  s += `<rect x="0" y="780" width="1920" height="300" fill="#101118"/><rect x="0" y="780" width="1920" height="6" fill="#2b2d3a"/>`;
  return s;
}
function faces() {
  let s = `<rect width="1920" height="700" fill="${PALETTE.space}"/>`;
  const ids = Object.keys(manifest.characters).sort();
  ids.forEach((id, i) => {
    const def = manifest.characters[id];
    const cell = (expr, cx, cy, k) => {
      const hd = expr ? def.extras[expr] : def.parts.head, hr = def.parts.hair, nk = def.parts.neck, hi = img(hd.file), ri = img(hr.file), ni = img(nk.file);
      const ho = def.parts.head.offset, ro = def.parts.hair.offset;
      // neck pivot at origin
      return `<g transform="translate(${cx} ${cy}) scale(${k})"><image href="${ni.uri}" x="${-nk.pivot[0]}" y="${-nk.pivot[1]}" width="${ni.w}" height="${ni.h}"/><g transform="translate(${ho[0]} ${ho[1]})"><image href="${hi.uri}" x="${-hd.pivot[0]}" y="${-hd.pivot[1]}" width="${hi.w}" height="${hi.h}"/><g transform="translate(${ro[0]} ${ro[1]})"><image href="${ri.uri}" x="${-hr.pivot[0]}" y="${-hr.pivot[1]}" width="${ri.w}" height="${ri.h}"/></g></g></g>`;
    };
    const x = 160 + i * 320;
    s += `<svg x="${i * 320}" y="0" width="320" height="700" viewBox="${i * 320} 0 320 700">`;
    s += cell(null, x, 400, 0.62);
    s += cell('head_closed', x - 80, 660, 0.3) + cell('head_shout', x + 80, 660, 0.3);
    s += '</svg>';
  });
  return s;
}

const panels = [stage('restPose'), stage('handsUp'), faces()];
const H = [1080, 1080, 700];
let y = 0, body = '';
panels.forEach((p, i) => { body += `<svg x="0" y="${y}" width="1920" height="${H[i]}" viewBox="0 0 1920 ${H[i]}">${p}</svg>`; y += H[i]; });
const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="${y}" viewBox="0 0 1920 ${y}">${body}</svg>`;
await rasterize({ svg: sheet, out: path.join(ROOT, 'docs/art/crowd-left-sheet.png'), scale: 1 });
const extra = process.argv[2];
if (extra) {
  const names = ['rest', 'up', 'faces'];
  for (let i = 0; i < 3; i++) await rasterize({ svg: `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="${H[i]}" viewBox="0 0 1920 ${H[i]}">${panels[i]}</svg>`, out: path.join(extra, `${names[i]}.png`), scale: 1 });
  // left-half crop of the rest pose at 1:1 is the most useful view
  await rasterize({ svg: `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="800" viewBox="0 60 900 800">${panels[0]}</svg>`, out: path.join(extra, 'rest-crop.png'), scale: 1.6 });
  await rasterize({ svg: `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="700" viewBox="0 0 960 700">${panels[2]}</svg>`, out: path.join(extra, 'faces-a.png'), scale: 1.5 });
  await rasterize({ svg: `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="700" viewBox="960 0 960 700">${panels[2]}</svg>`, out: path.join(extra, 'faces-b.png'), scale: 1.5 });
}
await closeRasterizer();
console.log('sheet written');
