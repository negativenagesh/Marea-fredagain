// Assembles the rigs exactly like src/core/assets.ts buildRig and renders the review sheet.
//   node tools/art/crowd-right/preview.mjs [--panels <dir>]
import { readFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rasterize, closeRasterizer } from '../rasterize.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const ASSETS = path.join(ROOT, 'src/assets');
const spec = readFileSync(path.join(ROOT, 'contracts/rig-spec.ts'), 'utf8');
const BONES = new Function(`return ${spec.match(/export const BONES[^=]*=\s*(\{[\s\S]*?\n\});/)[1]}`)();
const PART_ORDER = new Function(`return ${spec.match(/export const PART_ORDER\s*=\s*(\[[\s\S]*?\]);/)[1]}`)();
const man = JSON.parse(readFileSync(path.join(ASSETS, 'crowd-right/manifest.json'), 'utf8'));
const cache = {};
const uri = (f) => (cache[f] ??= 'data:image/png;base64,' + readFileSync(path.join(ASSETS, f)).toString('base64'));

/** Same maths as buildRig: bone container at `offset` from the parent pivot, sprite anchored at `pivot`, children sorted by PART_ORDER. */
function rig(def, pose = {}, swap = {}, from = 'root') {
  const has = (b) => b === 'root' || def.parts[b];
  const names = Object.keys(BONES).filter(has);
  const parentOf = (b) => { let p = BONES[b]; while (p && !has(p)) p = BONES[p]; return p ?? 'root'; };
  const bone = (b) => {
    const p = def.parts[b], art = swap[b] ? def.extras[swap[b]] : p;
    const kids = names.filter((k) => k !== 'root' && parentOf(k) === b).map((k, i) => [k, Math.max(0, PART_ORDER.indexOf(k)), i]).sort((a, c) => a[1] - c[1] || a[2] - c[2]);
    const off = p?.offset ?? [0, 0];
    let s = `<g transform="translate(${off[0]} ${off[1]}) rotate(${pose[b] ?? 0})">`;
    if (art) s += `<image x="${-art.pivot[0]}" y="${-art.pivot[1]}" width="${art.size[0]}" height="${art.size[1]}" href="${uri(art.file)}"/>`;
    for (const [k] of kids) s += bone(k);
    return s + '</g>';
  };
  return bone(from);
}
const place = (id, pose, swap) => { const d = man.characters[id]; return `<g transform="translate(${d.rootPosition[0]} ${d.rootPosition[1]}) scale(${d.scale})">${rig(d, pose, swap)}</g>`; };

const ids = Object.keys(man.characters).sort((a, b) => (man.characters[a].z ?? 0) - (man.characters[b].z ?? 0));
const UP = { crowd07: [166, -12, -160, 22], crowd08: [162, -20, -158, 30], crowd09: [158, -28, -168, 14], crowd10: [170, -10, -162, 26], crowd11: [160, -30, -172, 12], crowd12: [168, -8, -156, 34] };
function panel(kind) {
  let back = '', front = '';
  for (const id of ids) {
    const d = man.characters[id];
    let pose = {}, swap = {};
    if (kind === 'up') { const u = UP[id] ?? [155, -30, -155, 30]; pose = { upperArm_L: u[0], forearm_L: u[1], upperArm_R: u[2], forearm_R: u[3], head: id.endsWith('8') ? -4 : 3 }; }
    if (kind === 'sig') { pose = d.pose?.angles ?? {}; swap = d.pose?.swap ?? {}; }
    (d.layer === 'crowdFront' ? (front += place(id, pose, swap)) : (back += place(id, pose, swap)));
  }
  const label = { rest: 'REST (art as drawn)', up: 'ARMS UP', sig: 'SUGGESTED SIGNATURE POSE (manifest pose.angles + pose.swap)' }[kind];
  return `<rect width="1920" height="1080" fill="#070b1f"/>${back}<rect x="660" y="90" width="600" height="710" rx="40" fill="#5a5d68"/><rect x="0" y="780" width="1920" height="300" fill="#15161d"/>${front}<rect x="12" y="12" width="${label.length * 11 + 20}" height="30" fill="#000" opacity="0.6"/><text x="22" y="33" font-family="monospace" font-size="18" fill="#fff">${label}</text>`;
}
function faces() {
  let s = '<rect width="1920" height="1140" fill="#1a2040"/>';
  const order = Object.keys(man.characters).sort();
  order.forEach((id, i) => {
    const d = man.characters[id];
    ['head', 'head_closed', 'head_shout'].forEach((h, j) => {
      const sw = j ? { head: h } : {};
      const k = 1.12;
      // walk root -> chest so the chest sits behind the head
      const c = d.parts.chest, n = d.parts.neck, hd = d.parts.head;
      const hx = c.offset[0] + n.offset[0] + hd.offset[0], hy = c.offset[1] + n.offset[1] + hd.offset[1];
      s += `<svg x="${i * 320}" y="${j * 380}" width="320" height="380" viewBox="0 0 320 380"><g transform="translate(160 300) scale(${k * 0.5}) translate(${-hx} ${-hy + 0})">${rig(d, {}, sw, 'chest')}</g></svg>`;
    });
    s += `<text x="${i * 320 + 10}" y="24" font-family="monospace" font-size="18" fill="#fff">${id}</text>`;
  });
  return s;
}
const svg = (w, h, inner) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`;
const P = { rest: panel('rest'), up: panel('up'), sig: panel('sig') }, Fc = faces();
const sheet = svg(1920, 1080 * 3 + 1140, `${P.rest}<g transform="translate(0 1080)">${P.up}</g><g transform="translate(0 2160)">${P.sig}</g><g transform="translate(0 3240)">${Fc}</g>`);
await rasterize({ svg: sheet, out: path.join(ROOT, 'docs/art/crowd-right-sheet.png'), scale: 1 });
const pi = process.argv.indexOf('--panels');
if (pi > 0) {
  const dir = process.argv[pi + 1]; mkdirSync(dir, { recursive: true });
  for (const k of ['rest', 'up', 'sig']) await rasterize({ svg: svg(1920, 1080, P[k]), out: path.join(dir, `${k}.png`), scale: 1 });
  await rasterize({ svg: svg(1920, 1140, Fc), out: path.join(dir, 'faces.png'), scale: 1 });
  // right-half crops at 1:1 for close inspection
  for (const k of ['rest', 'up', 'sig']) await rasterize({ svg: `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="900" viewBox="1160 60 760 900">${P[k]}</svg>`, out: path.join(dir, `${k}-crop.png`), scale: 1.6 });
}
const si = process.argv.indexOf('--solo');
if (si > 0) {
  const dir = process.argv[si + 1]; mkdirSync(dir, { recursive: true });
  for (const id of Object.keys(man.characters)) {
    const d = man.characters[id];
    const poses = [{}, { upperArm_L: 168, forearm_L: -14, upperArm_R: -160, forearm_R: 28 }, { upperArm_L: 40, forearm_L: 95, upperArm_R: -60, forearm_R: -135, hand_R: 20, head: 8, chest: 4 }, { upperArm_L: 95, forearm_L: 60, upperArm_R: -100, forearm_R: 0, neck: -6, hair: 6 }];
    let s = '<rect width="2400" height="900" fill="#1a2040"/>';
    poses.forEach((p, i) => { s += `<g transform="translate(${300 + i * 600} 640) scale(${0.5 * 0.82})">${rig(d, p, i === 2 ? (d.pose?.swap ?? {}) : {})}</g>`; });
    await rasterize({ svg: svg(2400, 900, s), out: path.join(dir, `${id}.png`), scale: 1 });
  }
}
await closeRasterizer();
console.log('wrote docs/art/crowd-right-sheet.png');
