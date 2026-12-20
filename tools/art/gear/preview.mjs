// Contact sheet for art review:  node tools/art/gear/preview.mjs  ->  docs/art/gear-sheet.png
//  (a) wide 1920x1080 composite with a grey DJ stand-in
//  (b) the `hands` camera crop (1.9x at 1000, 880)
//  (c) same crop with every knob at +90deg, faders at 80 % travel, jogs spun, everything lit
// Set GEAR_PREVIEW_DIR to also write the three panels (and extra crops) as separate PNGs.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rasterize, closeRasterizer } from '../rasterize.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const ASSETS = path.join(ROOT, 'src/assets');
const man = JSON.parse(readFileSync(path.join(ASSETS, 'gear/manifest.json'), 'utf8'));

const cache = {};
function img(file) {
  if (!cache[file]) {
    const buf = readFileSync(path.join(ASSETS, file));
    cache[file] = { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), uri: 'data:image/png;base64,' + buf.toString('base64') };
  }
  return cache[file];
}
const sprite = (file, pos, pivot, scale, { rot = 0, squashY = 1, alpha = 1 } = {}) => {
  const i = img(file);
  return `<image href="${i.uri}" width="${i.w}" height="${i.h}" opacity="${alpha}" transform="translate(${pos[0]} ${pos[1]}) scale(1 ${squashY}) rotate(${rot}) scale(${scale}) translate(${-pivot[0]} ${-pivot[1]})"/>`;
};

function compose({ moved = false, lit = 0.0, dj = true }) {
  let g = `<rect x="-600" y="-400" width="3200" height="2000" fill="#070b1f"/>`;
  const P = man.booth.parts, props = man.props;
  if (dj) { // torso + head stand-in, behind the gear
    g += `<g fill="#6d7183" stroke="#3a3d4b" stroke-width="4"><path d="M700 410C700 360 860 330 960 330S1220 360 1220 410L1190 800L730 800Z"/><ellipse cx="960" cy="215" rx="98" ry="125"/></g>`;
  }
  g += sprite(props.booth_base.file, props.booth_base.position, props.booth_base.pivot, props.booth_base.scale);
  for (const [k, p] of Object.entries(props)) if (p.layer === 'booth' && k !== 'booth_base' && lit > 0) g += sprite(p.file, p.position, p.pivot, p.scale, { alpha: lit });
  for (const [k, p] of Object.entries(P)) {
    let pos = p.position, o = {}, file = p.file;
    if (moved) {
      if (p.kind === 'knob') o.rot = 90;
      if (p.travel != null) pos = [pos[0] + p.travelDir[0] * p.travel * 0.8, pos[1] + p.travelDir[1] * p.travel * 0.8];
      if (p.on) file = p.on;
      if (p.variants) file = Object.values(p.variants)[1];
    }
    if (p.squashY != null) { o.squashY = p.squashY; o.rot = moved ? 140 : 0; }
    g += sprite(file, pos, p.pivot, p.scale, o);
  }
  if (dj) { // arms reaching onto the mixer, hands on top of the gear
    const hand = (sh, el, t) => `<path d="M${sh[0]} ${sh[1]}L${el[0]} ${el[1]}L${t[0]} ${t[1]}" fill="none" stroke="#3a3d4b" stroke-width="78" stroke-linecap="round" stroke-linejoin="round"/><path d="M${sh[0]} ${sh[1]}L${el[0]} ${el[1]}L${t[0]} ${t[1]}" fill="none" stroke="#6d7183" stroke-width="70" stroke-linecap="round" stroke-linejoin="round"/>`;
    const a = P['mixer.ch1.fader'].position, b = P['mixer.ch4.mid'].position;
    g += `<g opacity="0.82">${hand([700, 410], [640, 640], [a[0] - 8, a[1] - 30])}${hand([1220, 410], [1300, 640], [b[0] + 14, b[1] - 34])}</g>`;
  }
  for (const [, p] of Object.entries(props)) if (p.layer === 'boothFront') g += sprite(p.file, p.position, p.pivot, p.scale);
  return g;
}

const view = (body, [cx, cy], zoom, x, y, w = 1920, h = 1080) =>
  `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${cx - 960 / zoom} ${cy - 540 / zoom} ${1920 / zoom} ${1080 / zoom}">${body}</svg>`;
const wrap = (inner, w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`;

const A = compose({}), B = compose({ dj: false }), C = compose({ moved: true, lit: 1, dj: false });
const sheet = wrap(view(A, [960, 540], 1, 0, 0) + view(B, [1000, 880], 1.9, 0, 1080) + view(C, [1000, 880], 1.9, 0, 2160) +
  `<path d="M0 1080H1920M0 2160H1920" stroke="#ffffff" stroke-width="3"/>`, 1920, 3240);
await rasterize({ svg: sheet, out: path.join(ROOT, 'docs/art/gear-sheet.png'), scale: 1 });
const dir = process.env.GEAR_PREVIEW_DIR;
if (dir) {
  const L = compose({ lit: 1 });
  const shots = {
    a: view(A, [960, 540], 1, 0, 0), b: view(B, [1000, 880], 1.9, 0, 0), c: view(C, [1000, 880], 1.9, 0, 0),
    left: view(L, [420, 900], 2.2, 0, 0), right: view(L, [1640, 900], 2.2, 0, 0), wideLit: view(compose({ lit: 1, moved: true }), [960, 800], 1.35, 0, 0),
    far: view(B, [1000, 840], 3.2, 0, 0),
  };
  for (const [k, v] of Object.entries(shots)) await rasterize({ svg: wrap(v, 1920, 1080), out: path.join(dir, `${k}.png`), scale: 1 });
}
await closeRasterizer();
console.log('wrote docs/art/gear-sheet.png');
