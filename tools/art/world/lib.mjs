// Shared helpers for the world art generators (Starline Sleeper backdrop).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rasterize } from '../rasterize.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const OUT_DIR = path.join(ROOT, 'src/assets/world');
export const MANIFEST = path.join(OUT_DIR, 'manifest.json');

/** Painted world extents in stage px (covers the establish and outro pull-backs). */
export const WORLD = { x0: -340, y0: -420, x1: 2260, y1: 1290 };
WORLD.w = WORLD.x1 - WORLD.x0;
WORLD.h = WORLD.y1 - WORLD.y0;

export const LAYER_ORDER = ['sky', 'starsFar', 'planets', 'starsNear', 'steam', 'viaduct', 'train', 'crowdBack', 'booth', 'dj', 'crowdFront', 'boothFront', 'fx'];

export const r1 = (n) => Math.round(n * 10) / 10;
export const r2 = (n) => Math.round(n * 100) / 100;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/** Deterministic RNG (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  return f;
}

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** Mix two #rrggbb colours. */
export function mix(a, b, t) {
  const A = hex(a), B = hex(b);
  return '#' + A.map((v, i) => Math.round(lerp(v, B[i], clamp(t))).toString(16).padStart(2, '0')).join('');
}

export const pts = (list) => list.map((p) => `${r1(p[0])},${r1(p[1])}`).join(' ');
export const poly = (list, close = false) => `M${pts(list)}${close ? 'Z' : ''}`;

/** name -> manifest entry (+ private z used for ordering inside a layer). */
export const entries = {};

/**
 * Rasterise one part and register it in the manifest.
 *  box    [x, y, w, h] in stage px (the SVG viewBox)
 *  pivot  stage position of the pivot (default: top-left of the trimmed PNG)
 * Manifest `position` is the stage position of the pivot, `pivot` is in PNG px.
 */
export async function emit(name, { body, defs = '', box, layer, z = 0, scale = 2, parallax = 0, tile = false, blend = 'normal', trim = true, pivot = null, extra = {} }) {
  const [x, y, w, h] = box;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}"><defs>${defs}</defs>${body}</svg>`;
  const info = await rasterize({ svg, out: path.join(OUT_DIR, `${name}.png`), scale, trim });
  const tlx = x + info.trimX / scale, tly = y + info.trimY / scale;
  const piv = pivot ?? [tlx, tly];
  entries[name] = {
    file: `world/${name}.png`,
    layer,
    position: [r2(piv[0]), r2(piv[1])],
    pivot: [r2((piv[0] - tlx) * scale), r2((piv[1] - tly) * scale)],
    scale: Math.round(10000 / scale) / 10000,
    parallax,
    tile,
    blend,
    size: [info.width, info.height],
    z,
    ...extra,
  };
  return info;
}

/** Stroked member classes: ink pass, fill pass, then a lit and a shadow edge line (cel shading for beams). */
export function memberClass({ ink, outline = 2.4 }) {
  const a = [], b = [], c = [];
  return {
    add(d, w, col, { hi = null, sh = null, o = outline, hiDir = [-0.2, 0.24] } = {}) {
      a.push(`<path d="${d}" stroke="${ink}" stroke-width="${r1(w + 2 * o)}"/>`);
      b.push(`<path d="${d}" stroke="${col}" stroke-width="${r1(w)}"/>`);
      if (sh) c.push(`<path d="${d}" stroke="${sh}" stroke-width="${r1(w * 0.34)}" transform="translate(${r1(-hiDir[0] * w)},${r1(-hiDir[1] * w)})"/>`);
      if (hi) c.push(`<path d="${d}" stroke="${hi}" stroke-width="${r1(w * 0.26)}" transform="translate(${r1(hiDir[0] * w * 1.15)},${r1(hiDir[1] * w * 1.15)})"/>`);
    },
    raw(s) { c.push(s); },
    svg() {
      return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${a.join('')}${b.join('')}${c.join('')}</g>`;
    },
  };
}
