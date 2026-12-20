// Shared helpers for the DJ part generators. All art is authored in STAGE px
// (rest pose, stage coordinates) and exported at SCALE via tools/art/rasterize.mjs.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INK, LINE, PALETTE, LIGHT } from '../style.mjs';

export { INK, LINE, PALETTE, LIGHT };
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const OUT_DIR = path.join(ROOT, 'src/assets/dj');
export const SCALE = 2;

// ---- DJ-local colours (hair / lips / details are not in the shared palette)
export const SKIN = { base: PALETTE.skin[1][0], shade: PALETTE.skin[1][1], deep: PALETTE.skin[1][2], hi: PALETTE.skin[1][3] };
export const HAIR = { base: '#dcb970', shade: '#b48d4e', deep: '#7b5a31', hi: '#f6e2aa', root: '#a5834a' };
export const NAVY_HI = '#34498c';
export const PHONE = { body: PALETTE.gearBody, panel: PALETTE.gearPanel, edge: PALETTE.gearEdge, metal: PALETTE.gearMetal };

// ---- stage pivots (rest pose). L/R = SCREEN left/right.
export const PIV = {
  root: [960, 800], torso: [960, 800], chest: [960, 600], neck: [960, 395], head: [960, 318],
  hair: [960, 150], headphones: [960, 215],
  upperArm_L: [700, 410], forearm_L: [700, 650], hand_L: [700, 880],
  upperArm_R: [1220, 410], forearm_R: [1220, 650], hand_R: [1220, 880],
  scarf_0: [960, 395],
};
export const HEAD_C = [960, 215];

export const r2 = (n) => Math.round(n * 100) / 100;
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
let uidN = 0;
export const uid = (p = 'u') => `${p}${++uidN}`;

export const circ = (cx, cy, r) => `M${r2(cx - r)},${r2(cy)}a${r2(r)},${r2(r)} 0 1,0 ${r2(2 * r)},0a${r2(r)},${r2(r)} 0 1,0 ${r2(-2 * r)},0Z`;
export const ell = (cx, cy, rx, ry) => `M${r2(cx - rx)},${r2(cy)}a${r2(rx)},${r2(ry)} 0 1,0 ${r2(2 * rx)},0a${r2(rx)},${r2(ry)} 0 1,0 ${r2(-2 * rx)},0Z`;
const paths = (ds) => ds.map((d) => `<path d="${d}"/>`).join('');

/** Ink pass for a union of shapes (outline of the union once the fills are drawn on top). */
export function inkPass(ds, lw = LINE.outer, clip = '') {
  return `<g fill="${INK}" stroke="${INK}" stroke-width="${r2(2 * lw)}" stroke-linejoin="round" stroke-linecap="round" ${clip}>${paths(ds)}</g>`;
}
/** Flat fill of a union of shapes. */
export function fillPass(ds, fill) { return `<g fill="${fill}">${paths(ds)}</g>`; }
/** Cel-shaded fill: shade colour everywhere, base colour copy shifted by (dx,dy), clipped to the union. Returns {svg, clip}. */
export function celFill(ds, base, shade, dx, dy, inner = '') {
  const id = uid('c');
  return {
    clip: id,
    svg: `<clipPath id="${id}">${paths(ds)}</clipPath><g clip-path="url(#${id})">${fillPass(ds, shade)}<g transform="translate(${dx},${dy})">${fillPass(ds, base)}</g>${inner}</g>`,
  };
}
/** Outlined union with flat fill. */
export function outlined(ds, fill, lw = LINE.outer, clip = '') { return inkPass(ds, lw, clip) + fillPass(ds, fill); }

/** Plain ink line. */
export function line(d, w = LINE.inner, extra = '') {
  return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
}
/** Ink line with tapered ends (three stacked strokes of growing weight toward the middle). */
export function tline(d, w = LINE.inner, extra = '', color = INK) {
  const s = (ww, a, b) => `<path d="${d}" pathLength="1" fill="none" stroke="${color}" stroke-width="${r2(ww)}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${b - a} 2" stroke-dashoffset="${-a}" ${extra}/>`;
  return s(w * 0.5, 0, 1) + s(w * 0.78, 0.1, 0.9) + s(w, 0.24, 0.76);
}
export const stroke = (d, color, w, extra = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
export const fill = (d, color, extra = '') => `<path d="${d}" fill="${color}" ${extra}/>`;

/**
 * Wrap part markup into a full SVG. Adds the scene rim lights (LIGHT) automatically:
 * an ember band just inside the ink on screen-left edges and a faint ice band on
 * screen-right edges of the part silhouette. `rimExclude` = black shapes (stage px)
 * where the rim must not appear (joint caps that sit on top of a parent part).
 */
export function wrap({ vb, body, rim = true, rimExclude = '', defs = '', rimL = 1, rimR = 1 }) {
  const [x, y, w, h] = vb;
  const fr = `filterUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}" color-interpolation-filters="sRGB"`;
  const rimDefs = rim ? `
    <filter id="rimL" ${fr}><feMorphology in="SourceAlpha" operator="erode" radius="2.6" result="a"/><feOffset in="a" dx="5.5" dy="-1.5" result="o"/><feComposite in="a" in2="o" operator="out" result="b"/><feFlood flood-color="${LIGHT.rimLeft}" flood-opacity="${0.92 * rimL}"/><feComposite in2="b" operator="in"/></filter>
    <filter id="rimR" ${fr}><feMorphology in="SourceAlpha" operator="erode" radius="2.6" result="a"/><feOffset in="a" dx="-3.2" dy="-0.8" result="o"/><feComposite in="a" in2="o" operator="out" result="b"/><feFlood flood-color="${LIGHT.rimRight}" flood-opacity="${0.6 * rimR}"/><feComposite in2="b" operator="in"/></filter>
    <mask id="rimM" maskUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/><g fill="#000" stroke="#000">${rimExclude}</g></mask>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}">
  <defs>${rimDefs}${defs}</defs>
  <g id="art">${body}</g>
  ${rim ? `<g mask="url(#rimM)"><use href="#art" filter="url(#rimL)"/><use href="#art" filter="url(#rimR)"/></g>` : ''}
</svg>`;
}

/** Mirror stage-space markup about the DJ centre line (x = 960). */
export const mirror = (s) => `<g transform="translate(1920,0) scale(-1,1)">${s}</g>`;
export const mirrorVb = ([x, y, w, h]) => [1920 - (x + w), y, w, h];
export const mirrorPt = ([x, y]) => [1920 - x, y];
