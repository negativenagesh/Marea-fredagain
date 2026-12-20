// Shared drawing toolkit for the screen-left crowd: geometry, inked shapes,
// head / face / hand / arm / body builders. Everything returns SVG markup in
// character-local stage px (origin = root bone, +y down).
import { INK, LINE, PALETTE, LIGHT } from '../style.mjs';

export { INK, LINE, PALETTE, LIGHT };

// ------------------------------------------------------------------ basics
let uid = 0;
export const nid = (p = 'u') => `${p}${++uid}`;
const r1 = (n) => Math.round(n * 10) / 10;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rad = (d) => (d * Math.PI) / 180;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export function mix(c1, c2, t) {
  const a = hex(c1), b = hex(c2);
  return '#' + a.map((v, i) => Math.round(lerp(v, b[i], t)).toString(16).padStart(2, '0')).join('');
}
export const darken = (c, t) => mix(c, '#06060c', t);
export const lighten = (c, t) => mix(c, '#fff6e6', t);

// ------------------------------------------------------------------ splines
function segments(pts, closed, k) {
  const n = pts.length, segs = [];
  const get = (i) => (closed ? pts[((i % n) + n) % n] : pts[clamp(i, 0, n - 1)]);
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const c1 = p1[2] === 'c' ? [p1[0], p1[1]] : [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    const c2 = p2[2] === 'c' ? [p2[0], p2[1]] : [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    segs.push([p1, c1, c2, p2]);
  }
  return segs;
}
/** Smooth path through points. A point [x, y, 'c'] is a sharp corner. */
export function spl(pts, closed = false, k = 1 / 6) {
  const s = segments(pts, closed, k);
  let d = `M${r1(pts[0][0])} ${r1(pts[0][1])}`;
  for (const [, c1, c2, p] of s) d += `C${r1(c1[0])} ${r1(c1[1])} ${r1(c2[0])} ${r1(c2[1])} ${r1(p[0])} ${r1(p[1])}`;
  return d + (closed ? 'Z' : '');
}
/** Continue a path (no initial M): line to first point then curve on. */
export function splTo(pts, k = 1 / 6) {
  return 'L' + spl(pts, false, k).slice(1);
}
export function sample(pts, closed = false, per = 8, k = 1 / 6) {
  const out = [];
  const s = segments(pts, closed, k);
  s.forEach(([p0, c1, c2, p3], si) => {
    for (let j = si === 0 ? 0 : 1; j <= per; j++) {
      const t = j / per, u = 1 - t;
      out.push([
        u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p3[1],
      ]);
    }
  });
  return out;
}
export const poly = (pts, closed = true) => 'M' + pts.map((p) => `${r1(p[0])} ${r1(p[1])}`).join('L') + (closed ? 'Z' : '');

function sides(pts, widths, per) {
  const S = pts.length > 2 || per > 1 ? sample(pts, false, per) : pts;
  const len = [0];
  for (let i = 1; i < S.length; i++) len.push(len[i - 1] + Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1]));
  const tot = len[len.length - 1] || 1;
  const L = [], R = [];
  S.forEach((p, i) => {
    const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
    const t = (len[i] / tot) * (widths.length - 1);
    const i0 = Math.min(widths.length - 2, Math.floor(t));
    const w = widths.length === 1 ? widths[0] : lerp(widths[i0], widths[i0 + 1], t - i0);
    L.push([p[0] - dy * w / 2, p[1] + dx * w / 2]);
    R.push([p[0] + dy * w / 2, p[1] - dx * w / 2]);
  });
  return { S, L, R };
}
/** Filled, variable-width ink stroke along a spline. widths are spread evenly along the length. */
export function taper(pts, widths, per = 8) {
  const { L, R } = sides(pts, widths, per);
  return poly([...L, ...R.reverse()]);
}
export const ink = (pts, widths, fill = INK, extra = '') => `<path d="${taper(pts, widths)}" fill="${fill}" ${extra}/>`;
/** Tube with a round tip (fingers, locs): fill is closed, stroke is open at the base. */
export function tube(pts, widths, per = 6) {
  const { S, L, R } = sides(pts, widths, per);
  const e = S[S.length - 1], p = S[S.length - 2];
  const a0 = Math.atan2(L[L.length - 1][1] - e[1], L[L.length - 1][0] - e[0]);
  const rr = widths[widths.length - 1] / 2;
  const dir = Math.atan2(e[1] - p[1], e[0] - p[0]);
  // sweep from the L side through the forward direction to the R side
  let sweep = dir - a0; while (sweep > Math.PI) sweep -= 2 * Math.PI; while (sweep < -Math.PI) sweep += 2 * Math.PI;
  const tip = [];
  for (let i = 1; i < 8; i++) { const a = a0 + (sweep * 2 * i) / 8; tip.push([e[0] + Math.cos(a) * rr, e[1] + Math.sin(a) * rr]); }
  const all = [...L, ...tip, ...R.reverse()];
  return { fill: poly(all, true), stroke: poly(all, false) };
}
export function arc(cx, cy, r, a0, a1, n = 10) {
  const out = [];
  for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return out;
}

// ------------------------------------------------------------------ inked shapes
export const g = (inner, tf = '', extra = '') => `<g ${tf ? `transform="${tf}"` : ''} ${extra}>${inner}</g>`;
/** Band of `color` hugging one edge of shape d: the part of d not covered by d moved by (dx, dy). */
export function crescent(d, dx, dy, color, opacity = 1) {
  const m = nid('m');
  return `<mask id="${m}" maskUnits="userSpaceOnUse" x="-2000" y="-2000" width="4000" height="4000"><path d="${d}" fill="#fff"/><path d="${d}" fill="#000" transform="translate(${dx} ${dy})"/></mask><path d="${d}" fill="${color}" opacity="${opacity}" mask="url(#${m})"/>`;
}
export function clip(d, inner) {
  const c = nid('c');
  return `<clipPath id="${c}"><path d="${d}"/></clipPath><g clip-path="url(#${c})">${inner}</g>`;
}
/**
 * A filled, cel-shaded, outlined shape.
 * opts: fill, inner (markup clipped inside), shade [dx, dy, color], rimL / rimR widths (0 = off),
 *       stroke (false = none), sw, strokeD (alternative, e.g. open, outline path)
 */
export function shape(d, o = {}) {
  const { fill, inner = '', shade, rimL = 0, rimR = 0, stroke = INK, sw = LINE.outer, strokeD } = o;
  let s = `<path d="${d}" fill="${fill}"/>`;
  let ins = '';
  if (shade) ins += crescent(d, shade[0], shade[1], shade[2], shade[3] ?? 1);
  ins += inner;
  if (rimL) ins += crescent(d, rimL, rimL * 0.25, LIGHT.rimLeft, o.rimLOp ?? 0.9);
  if (rimR) ins += crescent(d, -rimR, rimR * 0.2, LIGHT.rimRight, o.rimROp ?? 0.55);
  if (ins) s += clip(d, ins);
  if (stroke) s += `<path d="${strokeD ?? d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>`;
  return s;
}
export const line = (d, sw = LINE.inner, color = INK, extra = '') =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
/** Cloud-like scalloped outline through a closed loop of points (curls, knit, fluff). */
export function scallop(pts, n, h, rand, k = 1 / 6) {
  const S = sample(pts, true, 10, k);
  const len = [0];
  for (let i = 1; i < S.length; i++) len.push(len[i - 1] + Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1]));
  const tot = len[len.length - 1];
  const at = (t) => {
    const L = ((t % 1) + 1) % 1 * tot;
    let i = 1; while (i < len.length - 1 && len[i] < L) i++;
    const f = (L - len[i - 1]) / (len[i] - len[i - 1] || 1);
    return [lerp(S[i - 1][0], S[i][0], f), lerp(S[i - 1][1], S[i][1], f)];
  };
  // signed area -> outward normal direction
  let area = 0;
  for (let i = 0; i < S.length - 1; i++) area += S[i][0] * S[i + 1][1] - S[i + 1][0] * S[i][1];
  const sgn = area > 0 ? 1 : -1;
  const ts = [];
  let t = 0;
  for (let i = 0; i < n; i++) { ts.push(t); t += (1 / n) * (0.7 + 0.6 * rand()); }
  const norm = ts.map((v) => v / t);
  let d = '';
  norm.forEach((t0, i) => {
    const t1 = i === n - 1 ? 1 : norm[i + 1];
    const a = at(t0), b = at(t1);
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const dx = b[0] - a[0], dy = b[1] - a[1], dl = Math.hypot(dx, dy) || 1;
    const hh = h * (0.7 + 0.6 * rand());
    const cx = mx + (dy / dl) * hh * 2 * sgn, cy = my - (dx / dl) * hh * 2 * sgn;
    if (i === 0) d += `M${r1(a[0])} ${r1(a[1])}`;
    d += `Q${r1(cx)} ${r1(cy)} ${r1(b[0])} ${r1(b[1])}`;
  });
  return d + 'Z';
}

// ------------------------------------------------------------------ head
export const HEAD_PIVOT_Y = 78; // head-local y of the neck joint (head centre = eye line = 0)
const R = 84;

/**
 * Face geometry for a set of features F. Returns helpers used by makeFace and by hair builders.
 * F.shape: { w, jw, jy, cw, cy, top }   F.turn: radians, + = turned to screen right
 */
export function headGeom(F, expr = 'default') {
  const sp = { w: 76, jw: 60, jy: 60, cw: 23, cy: 104, top: -106, ...F.shape };
  const th = F.turn || 0, st = Math.sin(th);
  const px = (u, depth = 0) => R * Math.sin(Math.asin(clamp(u / R, -0.98, 0.98)) + th) + depth * st;
  const ws = (u) => { const a = Math.asin(clamp(u / R, -0.98, 0.98)); return clamp(Math.cos(a + th) / Math.cos(a), 0.55, 1.1); };
  const drop = { shout: 11, sing: 6, grin: 3 }[expr] ?? 0;
  const chinShift = px(0) * 0.72;
  const xs = (x, y) => {
    const t = clamp((y + 50) / 150, 0, 1);
    const far = Math.sign(th) * x > 0;
    const sq = far ? 1 - 0.42 * Math.abs(st) * clamp((y + 90) / 60, 0, 1) : 1 + 0.06 * Math.abs(st);
    return x * sq + chinShift * t * t * (3 - 2 * t);
  };
  const { w, jw, jy, cw, cy, top } = sp;
  const half = [[w * 0.6, top + 13], [w * 0.95, -58], [w, -12], [w * 0.975, 28], [jw * 1.02, jy + drop * 0.3], [cw * 1.95, cy - 16 + drop * 0.8], [cw * 0.85, cy - 2 + drop]];
  const pts = [[0, top], ...half.map(([x, y]) => [-x, y]), [0, cy + 3 + drop], ...half.map(([x, y]) => [x, y]).reverse()].map(([x, y]) => [xs(x, y), y]);
  const d = spl(pts, true);
  const outline = sample(pts, true, 10);
  /** Points along the skull from the left side at yCut over the crown to the right side at yCut, grown outward. */
  const skull = (yL, yR = yL, grow = 0) => {
    const n = outline.length;
    let iL = 0; while (iL < n && outline[iL][1] < yL) iL++;
    let iR = n - 1; while (iR > 0 && outline[iR][1] < yR) iR--;
    const arcPts = [...outline.slice(0, iL).reverse(), ...outline.slice(iR + 1).reverse()];
    return arcPts.map(([x, y]) => { const dx = x, dy = y + 15, l = Math.hypot(dx, dy) || 1; return [x + (dx / l) * grow, y + (dy / l) * grow]; });
  };
  return { sp, th, st, px, ws, xs, d, pts, outline, skull, drop, chinShift };
}

const EYE_WHITE = '#efe9df';

function eye(E, sc, mirror, expr, S, colors) {
  const a = E.w / 2, h = E.h * (expr === 'shout' ? 1.08 : 1);
  const tl = E.tilt ?? 0; // outer corner rise
  const lash = E.lash ?? 0.3;
  let s = '';
  const closed = E.closed || expr === 'closed' || expr === 'sing';
  if (!closed) {
    const up = `M${-a} 2C${-a * 0.55} ${-h * 0.98} ${a * 0.3} ${-h * 1.18 - tl * 0.5} ${a} ${-1.5 - tl}`;
    const lo = `C${a * 0.5} ${h * 0.58 - tl * 0.3} ${-a * 0.4} ${h * 0.62} ${-a} 2Z`;
    const scl = up + lo;
    const ir = h * 0.77, gx = (E.gaze ?? 0) * mirror, gy = -h * 0.2 + (E.gazeY ?? 0);
    s += `<path d="${scl}" fill="${EYE_WHITE}"/>`;
    s += clip(scl, `<circle cx="${gx}" cy="${gy}" r="${ir}" fill="${colors.iris}"/><circle cx="${gx}" cy="${gy}" r="${ir}" fill="none" stroke="${INK}" stroke-width="1.6"/><circle cx="${gx}" cy="${gy}" r="${ir * 0.48}" fill="${INK}"/><path d="${scl}" fill="${darken(S[2], 0.2)}" opacity="0.38" transform="translate(0 ${-h * 1.45})"/><circle cx="${gx - mirror * ir * 0.42}" cy="${gy - ir * 0.42}" r="${ir * 0.2}" fill="#fff"/>`);
    // lower lid, crease, upper lid with lash wing
    s += ink([[a * 0.95, 0.5 - tl], [a * 0.45, h * 0.5 - tl * 0.3], [-a * 0.35, h * 0.56], [-a * 0.8, 3]], [1.4, 1.3, 0.9, 0.3], darken(S[2], 0.35));
    s += ink([[-a * 0.9, -h * 0.85], [-a * 0.2, -h * 1.75], [a * 0.5, -h * 1.8 - tl * 0.5], [a * 1.08, -h * 0.75 - tl]], [0.5, 1.5, 1.6, 0.6], darken(S[2], 0.25));
    s += ink([[-a * 1.02, 2.6], [-a * 0.5, -h * 0.72], [a * 0.25, -h * 1.0 - tl * 0.5], [a * 0.98, -2 - tl], [a * 1.0 + 4 * lash + 2, -3.5 - tl - 3 * lash]], [1.2, 3.2 + lash, 4 + lash * 1.5, 3.2 + lash * 2, 0.8]);
  } else {
    const smile = expr === 'closed' ? 1 : 0.7;
    const c = [[-a * 1.02, 0.5], [-a * 0.45, h * 0.55 * smile], [a * 0.35, h * 0.6 * smile], [a * 1.02, -1.5 - tl * 0.6], [a * 1.0 + 3 + 3 * lash, -3.5 - tl * 0.6 - 2 * lash]];
    s += ink(c, [1.2, 3.2 + lash, 3.8 + lash, 2.6 + lash, 0.6]);
    // lashes + lid crease
    if (lash > 0.5) for (const t of [0.15, 0.45, 0.72]) s += ink([[a * t, h * 0.5 * smile - t * 2], [a * t + 2.5, h * 0.5 * smile + 5 - t * 3]], [1.6, 0.4]);
    s += ink([[-a * 0.85, -h * 0.75], [-a * 0.1, -h * 1.25], [a * 0.9, -h * 0.85 - tl]], [0.5, 1.4, 0.5], darken(S[2], 0.25));
  }
  return g(s, `scale(${r1(sc * mirror * 100) / 100} 1)`);
}

function brow(B, E, mirror, sc, expr, color) {
  const a = E.w / 2;
  const lift = { closed: -3, sing: -4, shout: -6, grin: -3 }[expr] ?? 0;
  const inner = { sing: -4, closed: -2 }[expr] ?? 0; // inner end raised (emotive)
  const t = B.thick, arch = B.arch ?? 3, tilt = B.tilt ?? 0;
  const pts = [[-a * 1.2, 2 + tilt + inner], [-a * 0.3, -2 - arch * 0.6 + inner * 0.4], [a * 0.6, -3 - arch], [a * 1.42, 1.5 + (B.droop ?? 0) - tilt * 0.3]];
  return g(`<path d="${taper(pts, [t * 0.8, t, t * 0.78, 1.2])}" fill="${color}"/>`, `translate(0 ${lift}) scale(${r1(sc * mirror * 100) / 100} 1)`);
}

function nose(N, S, st, shadeSide) {
  const nw = N.w, ny = 0; // local origin = nose base centre
  const L = N.len;
  let s = '';
  // side plane shadow + cast shadow under the tip
  const sd = shadeSide;
  s += `<path d="${spl([[sd * 2, -L * 0.9], [sd * (nw * 0.75), -L * 0.35], [sd * (nw + 2.5), -6], [sd * (nw + 1), 3], [sd * 4, 6], [sd * 1.5, -8], [sd * -1, -L * 0.5]], true)}" fill="${S[1]}"/>`;
  s += `<path d="${spl([[-nw * 0.8, 4], [0, 7.5], [nw * 0.9, 4], [nw * 0.5, 10], [0, 12.5], [-nw * 0.5, 9]], true)}" fill="${S[1]}" opacity="0.9"/>`;
  // bridge line on the far / shadow side
  const bs = Math.abs(st) > 0.08 ? Math.sign(st) : sd;
  s += ink([[bs * 4 - st * 18, -L * 0.98], [bs * 5 - st * 8, -L * 0.55], [bs * (nw * 0.55), -L * 0.22], [bs * (nw * 0.8), -9]], [0.3, 1.2 + Math.abs(st) * 2.4, 1.4 + Math.abs(st) * 1.8, 0.8], darken(S[2], 0.3));
  // wings
  for (const m of [-1, 1]) s += ink([[m * (nw - 1), -9], [m * (nw + 2.5), -4], [m * (nw + 1.5), 2], [m * (nw - 4), 3.2]], [0.5, 1.8, 2.1, 0.8], darken(S[2], 0.45));
  // underside of the tip + nostrils
  s += ink([[-nw * 0.55, 3.5], [0, 7], [nw * 0.55, 3.5]], [1, 2.3, 1], darken(S[2], 0.45));
  for (const m of [-1, 1]) s += `<ellipse cx="${m * nw * 0.52}" cy="2.2" rx="${nw * 0.26}" ry="1.9" fill="${INK}" transform="rotate(${m * -14} ${m * nw * 0.52} 2.2)"/>`;
  // tip highlight
  s += `<ellipse cx="${-sd * 2}" cy="-7" rx="3.4" ry="2.4" fill="${S[3]}" opacity="0.75"/>`;
  return s;
}

function mouth(M, expr, S, lipC) {
  const mw = M.w / 2, up = M.upper, lo = M.lower;
  const mode = expr === 'default' ? (M.mode ?? 'smile') : expr === 'closed' ? 'smile' : expr;
  const smile = expr === 'closed' ? Math.max(0.8, M.smile ?? 0.5) : (M.smile ?? 0.4);
  const cr = smile * 5; // corner lift
  const asym = M.asym ?? 0; // half-smile: right corner higher
  const [lip, lipDark, lipHi] = lipC;
  let s = '';
  if (mode === 'smile') {
    const ml = [[-mw, -cr + asym * 2], [-mw * 0.5, 1.2], [0, 1.6 + smile], [mw * 0.5, 1.0 - asym], [mw, -cr - asym * 3]];
    const top = [[-mw, -cr + asym * 2], [-mw * 0.5, -up * 0.72], [-5.5, -up * 1.02], [0, -up * 0.7], [5.5, -up * 1.02], [mw * 0.5, -up * 0.72 - asym], [mw, -cr - asym * 3]];
    const bot = [[mw, -cr - asym * 3], [mw * 0.55, lo * 0.82], [0, lo + 1], [-mw * 0.55, lo * 0.82], [-mw, -cr + asym * 2]];
    s += `<path d="${spl([[-mw * 0.6, lo + 2.5], [0, lo + 4.5], [mw * 0.6, lo + 2.5], [0, lo + 8]], true)}" fill="${S[1]}"/>`;
    s += `<path d="${spl(top)}${splTo(ml.slice().reverse())}Z" fill="${lipDark}"/>`;
    s += `<path d="${spl(ml)}${splTo(bot)}Z" fill="${lip}"/>`;
    s += `<ellipse cx="${-mw * 0.12}" cy="${lo * 0.48}" rx="${mw * 0.3}" ry="${lo * 0.2}" fill="${lipHi}" opacity="0.8"/>`;
    s += ink(ml, [1.4, 2.6, 2.2, 2.6, 1.4]);
    s += ink([[-mw - 2.5, -cr + asym * 2 - 2.5], [-mw, -cr + asym * 2 + 0.5]], [0.6, 2.2]) + ink([[mw + 2.5, -cr - asym * 3 - 3], [mw, -cr - asym * 3 + 0.5]], [0.6, 2.2]);
    s += ink([[-mw * 0.45, lo + 1.6], [0, lo + 3], [mw * 0.45, lo + 1.6]], [0.4, 1.3, 0.4], darken(S[2], 0.3));
  } else if (mode === 'grin') {
    // open smile showing the upper teeth
    const oh = M.grinH ?? 13, gw = mw * 1.12;
    const topL = [[-gw, -cr - 1], [-gw * 0.5, -1], [0, 0.5], [gw * 0.5, -1], [gw, -cr - 1]];
    const botL = [[gw, -cr - 1], [gw * 0.6, oh * 0.75], [0, oh], [-gw * 0.6, oh * 0.75], [-gw, -cr - 1]];
    const cav = `${spl(topL)}${splTo(botL)}Z`;
    s += `<path d="${spl([[-gw * 0.6, oh + lo + 1.5], [0, oh + lo + 4], [gw * 0.6, oh + lo + 1.5], [0, oh + lo + 8]], true)}" fill="${S[1]}"/>`;
    s += `<path d="${spl([[-gw - 1, -cr - 1], [-gw * 0.5, -up * 0.8 - 1], [-5.5, -up * 1.0 - 0.5], [0, -up * 0.7], [5.5, -up * 1.0 - 0.5], [gw * 0.5, -up * 0.8 - 1], [gw + 1, -cr - 1]])}${splTo(topL.slice().reverse())}Z" fill="${lipDark}"/>`;
    s += `<path d="${spl([[gw, -cr - 1], [gw * 0.62, oh * 0.75 + lo * 0.75], [0, oh + lo], [-gw * 0.62, oh * 0.75 + lo * 0.75], [-gw, -cr - 1]])}${splTo(botL.slice().reverse().slice(0, -1))}Z" fill="${lip}"/>`;
    s += `<path d="${cav}" fill="#3b0f16"/>`;
    s += clip(cav, `<path d="${spl(topL)}L${gw} ${oh * 0.62}L${-gw} ${oh * 0.62}Z" fill="#f6f1e7"/><path d="${spl([[-gw, oh * 0.62], [0, oh * 0.78], [gw, oh * 0.62]])}" fill="none" stroke="#b9b3a8" stroke-width="1.2"/><ellipse cx="0" cy="${oh * 1.05}" rx="${gw * 0.45}" ry="${oh * 0.3}" fill="#b5485a"/>`);
    s += `<ellipse cx="${-mw * 0.1}" cy="${oh + lo * 0.45}" rx="${mw * 0.3}" ry="${lo * 0.2}" fill="${lipHi}" opacity="0.8"/>`;
    s += line(cav, 2.2);
    s += ink([[-gw - 3, -cr - 4.5], [-gw, -cr - 0.5]], [0.6, 2.4]) + ink([[gw + 3, -cr - 4.5], [gw, -cr - 0.5]], [0.6, 2.4]);
  } else {
    // open: shout (wide, tall) or sing (rounder, smaller)
    const big = mode === 'shout';
    const ow = mw * (big ? 0.98 : 0.7), oh = big ? (M.shoutH ?? 30) : (M.singH ?? 19);
    const topL = [[-ow, 1], [-ow * 0.5, big ? -3.5 : -4.5], [0, big ? -2.5 : -4], [ow * 0.5, big ? -3.5 : -4.5], [ow, 1]];
    const botL = [[ow, 1], [ow * 0.72, oh * 0.72], [0, oh], [-ow * 0.72, oh * 0.72], [-ow, 1]];
    const cav = `${spl(topL)}${splTo(botL)}Z`;
    s += `<path d="${spl([[-ow * 0.6, oh + lo + 2], [0, oh + lo + 4.5], [ow * 0.6, oh + lo + 2], [0, oh + lo + 8.5]], true)}" fill="${S[1]}"/>`;
    s += `<path d="${spl([[-ow - 2, 1], [-ow * 0.55, -up - 3.5], [-5, -up - 4.5], [0, -up - 2.5], [5, -up - 4.5], [ow * 0.55, -up - 3.5], [ow + 2, 1]])}${splTo(topL.slice().reverse())}Z" fill="${lipDark}"/>`;
    s += `<path d="${spl([[ow + 2, 1], [ow * 0.8, oh * 0.74 + lo * 0.7], [0, oh + lo], [-ow * 0.8, oh * 0.74 + lo * 0.7], [-ow - 2, 1]])}${splTo(botL.slice().reverse().slice(0, -1))}Z" fill="${lip}"/>`;
    s += `<path d="${cav}" fill="#34090f"/>`;
    s += clip(cav, `<path d="${spl(topL)}L${ow} ${big ? 6.5 : 4.5}Q0 ${big ? 9 : 6.5} ${-ow} ${big ? 6.5 : 4.5}Z" fill="#f6f1e7"/><ellipse cx="0" cy="${oh * 0.98}" rx="${ow * 0.62}" ry="${oh * 0.36}" fill="#b5485a"/><path d="M0 ${oh * 0.7}L0 ${oh}" stroke="#8c2f42" stroke-width="1.4"/>`);
    s += `<ellipse cx="${-ow * 0.1}" cy="${oh + lo * 0.5}" rx="${ow * 0.35}" ry="${lo * 0.2}" fill="${lipHi}" opacity="0.8"/>`;
    s += line(cav, 2.3);
  }
  return s;
}

/**
 * Face + skull (no hair). Returns { svg, G } in head-local coords (eye line at y = 0).
 * F: skin (ramp index), turn, shape, eyes{dx,y,w,h,tilt,lash,gaze,iris}, brows{y,thick,arch,tilt,color},
 *    nose{w,len,y}, mouth{y,w,upper,lower,smile,asym,mode}, lips [lip, lipDark, lipHi] (optional),
 *    blush, shadeSide (+1 = screen right), ears, pre(G) / post(G) extra markup hooks, noEyes
 */
export function makeFace(F, expr = 'default') {
  const G = headGeom(F, expr);
  const S = PALETTE.skin[F.skin];
  const { px, ws, sp, st, d } = G;
  const sd = F.shadeSide ?? 1;
  const lt = F.lipTone ?? 0.42;
  const lipC = F.lips ?? [mix(S[1], '#b5433f', lt), mix(S[2], '#6e1f2b', lt + 0.03), mix(S[3], '#e58b84', lt)];
  let back = '';
  // ears (behind the skull)
  for (const m of [-1, 1]) {
    const far = Math.sign(st) === m && Math.abs(st) > 0.1;
    if (far || F.ears === false) continue;
    const near = Math.abs(st) > 0.1;
    const x = m * (sp.w - 3 - (near ? 2 : 0)) + G.chinShift * 0.25;
    const ep = [[x, -17], [x + m * 9, -24], [x + m * 17.5, -11], [x + m * 16, 9], [x + m * 10, 31], [x + m * 1, 37], [x - m * 8, 10]];
    back += shape(spl(ep, true), { fill: S[0], sw: LINE.inner + 1.2, inner: `<path d="${spl([[x + m * 4, -13], [x + m * 12, -9], [x + m * 11, 10], [x + m * 4, 22]], true)}" fill="${S[1]}"/>`, rimL: m < 0 ? 3 : 0 });
    back += ink([[x + m * 5, -14], [x + m * 12.5, -9], [x + m * 11, 9], [x + m * 6, 20]], [0.5, 1.8, 1.6, 0.5], darken(S[2], 0.4));
  }
  // skin shading (clipped to the skull)
  const { w, cw, cy } = sp;
  const xs = G.xs;
  const wS = sd * st > 0 ? 0.72 : 1; // shaded side is the far side -> narrower
  let ins = '';
  const sidePts = [[w * 0.74, -96], [w * 0.66, -40], [w * 0.74, 8], [w * 0.6, 44], [w * 0.36, 76], [cw * 0.9, cy + 16], [w * 1.4, cy + 30], [w * 1.5, -96]].map(([x, y]) => [xs(sd * (x * wS + (1 - wS) * w), y), y]);
  ins += `<path d="${spl(sidePts, true)}" fill="${S[1]}"/>`;
  if (F.foreheadShade) ins += `<path d="${spl(F.foreheadShade.map(([x, y]) => [xs(x, y), y]), true)}" fill="${S[1]}"/>`;
  if (F.pre) ins += F.pre(G, S, expr);
  // blush
  if (F.blush !== 0) for (const m of [-1, 1]) ins += `<ellipse cx="${r1(px(m * 46, -4))}" cy="34" rx="${r1(17 * ws(m * 46))}" ry="10" fill="#e0564a" opacity="${F.blush ?? 0.16}"/>`;
  // features
  let ft = '';
  const E = F.eyes, B = F.brows, N = F.nose, M = F.mouth;
  const browC = B.color ?? INK;
  for (const m of [-1, 1]) {
    const u = m * E.dx, ex = px(u, -3), sc = ws(u);
    if (!F.noEyes) {
      // socket shade under the brow
      ft += `<ellipse cx="${r1(ex)}" cy="${E.y - E.h * 0.9}" rx="${r1(E.w * 0.62 * sc)}" ry="${E.h * 0.95}" fill="${S[1]}" opacity="0.42"/>`;
      ft += g(eye(E, sc, m, expr, S, { iris: E.iris ?? '#3b2415' }), `translate(${r1(ex)} ${E.y})`);
    }
    ft += g(brow(B, E, m, sc, expr, browC), `translate(${r1(px(u, 0))} ${B.y})`);
  }
  const ny = N.y ?? 47;
  ft += g(nose(N, S, st, sd), `translate(${r1(px(0, 15))} ${ny})`);
  // philtrum
  const my = M.y + (G.drop ? G.drop * 0.25 : 0);
  ft += ink([[px(0, 11) + sd * 3.5, ny + 13], [px(0, 9) + sd * 3, my - M.upper - 2]], [0.3, 1.2, 0.3], S[1]);
  ft += g(mouth(M, expr, S, lipC), `translate(${r1(px(0, 8))} ${my}) scale(${r1(ws(0) * 100) / 100} 1)`);
  // chin crease
  ft += ink([[px(-9, 4), sp.cy - 19 + G.drop], [px(0, 5), sp.cy - 16.5 + G.drop], [px(9, 4), sp.cy - 19 + G.drop]], [0.3, 1.2, 0.3], S[1]);
  if (F.post) ft += F.post(G, S, expr);
  const svg = back + shape(d, { fill: S[0], inner: ins + ft, rimL: F.rimL ?? 5, rimR: F.rimR ?? 3 }) + (F.over ? F.over(G, S, expr) : '');
  return { svg, G, S };
}

// ------------------------------------------------------------------ hands
/**
 * Open relaxed hand, back view. Wrist at (0,0), fingers toward +y.
 * side: -1 = screen-left hand (thumb toward +x / the body), +1 = screen-right hand.
 */
export function makeHand({ skin, side, len = 150, spread = 1, curl = 0.3, wristW = 44, nails = null, ring = null }) {
  const S = PALETTE.skin[skin];
  const k = len / 150, t = -side;
  const P = (x, y) => [t * x * k, y * k];
  let s = '';
  // wrist stub that merges into the forearm (no outline)
  s += `<circle cx="0" cy="0" r="${wristW / 2 - 1}" fill="${S[0]}"/>`;
  // thumb (behind the palm)
  const ta = rad(34 * spread);
  const tb = [25, 30], tl = 66;
  const tpts = [P(tb[0], tb[1]), P(tb[0] + Math.sin(ta) * tl * 0.55, tb[1] + Math.cos(ta) * tl * 0.55), P(tb[0] + Math.sin(ta) * tl * 0.55 + Math.sin(ta * 0.55) * tl * 0.5, tb[1] + Math.cos(ta) * tl * 0.55 + Math.cos(ta * 0.55) * tl * 0.5)];
  const th = tube(tpts, [24 * k, 19 * k, 14.5 * k]);
  s += shape(th.fill, { fill: S[0], strokeD: th.stroke, sw: LINE.inner + 1, shade: [t * -4, -2, S[1]] });
  // palm / back of the hand
  const palm = [[t * (-wristW / 2 + 1), -2, 'c'], P(-27, 24), P(-33, 54), P(-28, 74), P(-10, 84), P(9, 86), P(26, 80), P(34, 62), P(33, 34), [t * (wristW / 2 - 1), -2, 'c']];
  const pd = spl(palm, false);
  s += shape(pd + 'Z', { fill: S[0], strokeD: pd, sw: LINE.inner + 1.4, shade: [t * 5, -3, S[1]] });
  // fingers: pinky -> index
  const defs = [
    { b: [-25, 70], a: -15, l: 45, w: 14 },
    { b: [-9, 79], a: -6, l: 58, w: 16 },
    { b: [9, 82], a: 1.5, l: 63, w: 17 },
    { b: [26, 76], a: 8, l: 56, w: 16.5 },
  ];
  defs.forEach((f, i) => {
    const pts = [P(f.b[0], f.b[1] - 8)];
    let x = f.b[0], y = f.b[1], a = rad(f.a * spread);
    const cu = curl * (1 + (3 - i) * 0.12);
    [0.44, 0.31, 0.25].forEach((fr, j) => {
      const l = f.l * fr * Math.cos(cu * (j + 0.6) * 0.75);
      x += Math.sin(a) * l; y += Math.cos(a) * l;
      a += rad(3.5 - i * 1.6) * (0.6 + curl);
      pts.push(P(x, y));
    });
    const tb2 = tube(pts, [f.w * k, f.w * k * 0.97, f.w * k * 0.9, f.w * k * 0.8]);
    s += shape(tb2.fill, { fill: S[0], strokeD: tb2.stroke, sw: LINE.inner + 0.9, shade: [t * 3.5, -2, S[1]] });
    // knuckle + joint creases
    const kp = P(f.b[0], f.b[1] - 2);
    s += ink([[kp[0] - 5.5 * k, kp[1] + 1.5], [kp[0], kp[1] - 2.5], [kp[0] + 5.5 * k, kp[1] + 1.5]], [0.3, 1.7, 0.3], darken(S[2], 0.3));
    const j1 = pts[1], j2 = pts[2];
    for (const j of [j1, j2]) s += ink([[j[0] - f.w * k * 0.26, j[1]], [j[0] + f.w * k * 0.26, j[1] + 0.5]], [0.4, 1.3, 0.4], darken(S[2], 0.2));
    // nail
    const e = pts[3], p2 = pts[2];
    const dx = e[0] - p2[0], dy = e[1] - p2[1], dl = Math.hypot(dx, dy) || 1;
    const nc = [e[0] - (dx / dl) * 1.5, e[1] - (dy / dl) * 1.5];
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI - 90;
    s += `<rect x="${r1(nc[0] - f.w * k * 0.27)}" y="${r1(nc[1] - 5 * k)}" width="${r1(f.w * k * 0.54)}" height="${r1(10 * k)}" rx="${r1(3.2 * k)}" fill="${nails ?? S[3]}" stroke="${darken(S[2], 0.3)}" stroke-width="0.9" transform="rotate(${r1(ang)} ${r1(nc[0])} ${r1(nc[1])})"/>`;
  });
  // tendon hints on the back of the hand
  s += ink([P(-6, 36), P(-8, 66)], [0.3, 1.3, 0.3], S[1]) + ink([P(8, 34), P(9, 68)], [0.3, 1.3, 0.3], S[1]);
  if (ring) { const rp = P(-9.5, 96); s += `<rect x="${rp[0] - 8.5 * k}" y="${rp[1] - 3}" width="${17 * k}" height="6.5" rx="2" fill="${ring}" stroke="${INK}" stroke-width="1.4" transform="rotate(${t * 6} ${rp[0]} ${rp[1]})"/>`; }
  return s;
}

// ------------------------------------------------------------------ arms
/**
 * Hanging arm. Sh = shoulder pivot (char-local). Returns { upper, fore, E, W } markup + joint positions.
 * o: upLen, foreLen, r (shoulder cap radius), ew (elbow width), ww (wrist width), fill, shadeC, skin (ramp idx),
 *    sleeve: 'long' | 'short' | 'rolled' | 'three' , side (-1 = screen-left arm), cuff(markup fn), tex (pattern markup fn for garment fill)
 */
export function makeArm(Sh, o) {
  const { upLen, foreLen, r, ew, ww, fill, shadeC, skin, sleeve = 'long', side } = o;
  const S = PALETTE.skin[skin];
  const E = [Sh[0], Sh[1] + upLen], W = [Sh[0], Sh[1] + upLen + foreLen];
  const out = side; // outer direction in x
  const rimL = side < 0 ? (o.rim ?? 4.5) : 0, rimR = side > 0 ? 2.5 : 0;
  const rr = r - 3;
  const rimBand = (d, y0, y1) => clip(`M${Sh[0] - 200} ${y0}h400V${y1}h-400Z`, (rimL ? crescent(d, rimL, 0, LIGHT.rimLeft, 0.9) : '') + (rimR ? crescent(d, -rimR, 0, LIGHT.rimRight, 0.5) : ''));
  // ---- upper arm: cap circle at the shoulder, cap circle at the elbow
  const er = ew / 2;
  const upOutline = [
    ...arc(Sh[0], Sh[1], rr, Math.PI, 2 * Math.PI, 12),
    [Sh[0] + rr * 0.99, Sh[1] + upLen * 0.3], [Sh[0] + er * 1.04, Sh[1] + upLen * 0.72],
    ...arc(E[0], E[1], er, 0, Math.PI, 10),
    [Sh[0] - er * 1.04, Sh[1] + upLen * 0.72], [Sh[0] - rr * 0.99, Sh[1] + upLen * 0.3],
  ];
  const upD = poly(upOutline);
  const sideD = poly([...upOutline.slice(12), upOutline[0]], false); // without the shoulder cap
  const capD = poly(upOutline.slice(0, 13), false);
  const bare = sleeve === 'none';
  const shortS = sleeve === 'short';
  const upFill = bare || shortS ? S[0] : fill;
  const upShade = bare || shortS ? S[1] : shadeC;
  let upIn = o.tex && !(bare || shortS) ? o.tex() : '';
  let upOver = '';
  if (shortS) {
    const hemY = Sh[1] + upLen * (o.shortAt ?? 0.5);
    const sl = poly([[Sh[0] - r - 20, Sh[1] - r - 20], [Sh[0] + r + 20, Sh[1] - r - 20], [Sh[0] + r + 20, hemY - out * 5], [Sh[0] - r - 20, hemY + out * 5]]);
    upIn += `<path d="${sl}" fill="${fill}"/>` + (o.tex ? clip(sl, o.tex()) : '') + crescent(sl, 0, -9, shadeC) + line(`M${Sh[0] - r - 20} ${hemY + out * 5}L${Sh[0] + r + 20} ${hemY - out * 5}`, LINE.inner + 0.6);
  }
  // inner-side shade + folds
  upIn += `<path d="${poly([[Sh[0] - out * rr * 0.25, Sh[1] + rr * 0.4], [Sh[0] - out * er * 0.3, E[1] + er], [Sh[0] - out * (r + 10), E[1] + er], [Sh[0] - out * (r + 10), Sh[1]]])}" fill="${upShade}" opacity="${bare || shortS ? 0.85 : 1}"/>`;
  if (!bare && !shortS) {
    upIn += ink([[Sh[0] - out * rr * 0.9, Sh[1] + upLen * 0.2], [Sh[0] - out * rr * 0.2, Sh[1] + upLen * 0.32], [Sh[0] + out * rr * 0.3, Sh[1] + upLen * 0.3]], [0.4, 2, 0.3]);
    upIn += ink([[Sh[0] + out * er * 0.98, E[1] - 26], [Sh[0] + out * er * 0.2, E[1] - 12], [Sh[0] - out * er * 0.35, E[1] - 16]], [0.4, 2.2, 0.3]);
    upIn += ink([[Sh[0] - out * er * 0.98, E[1] - 46], [Sh[0] - out * er * 0.3, E[1] - 34]], [0.4, 1.8, 0.3]);
  }
  upIn += rimBand(upD, Sh[1] + 8, E[1] - 8);
  const upper = shape(upD, { fill: upFill, inner: upIn, strokeD: sideD }) + line(capD, LINE.inner, INK, 'opacity="0.9"') + upOver;
  // ---- forearm: unstroked cap at the elbow, tapering to the wrist
  const wr = ww / 2;
  const cuffY = W[1] - (o.cuffBack ?? 6);
  const three = sleeve === 'three' ? (o.threeAt ?? 0.62) : null;
  const skinFore = bare || shortS || sleeve === 'rolled';
  const foreOutline = [
    ...arc(E[0], E[1], er, Math.PI, 2 * Math.PI, 10),
    [E[0] + er * 1.0, E[1] + foreLen * 0.22], [E[0] + wr * 1.12, E[1] + foreLen * 0.75], [W[0] + wr, W[1]],
    ...arc(W[0], W[1], wr, 0, Math.PI, 6).slice(1, -1),
    [W[0] - wr, W[1]], [E[0] - wr * 1.12, E[1] + foreLen * 0.75], [E[0] - er * 1.0, E[1] + foreLen * 0.22],
  ];
  const fD = poly(foreOutline);
  const fSide1 = poly(foreOutline.slice(10, 14), false), fSide2 = poly(foreOutline.slice(-4).concat([foreOutline[0]]), false);
  let fIn = '', fOver = '';
  const fFill = S[0];
  fIn += `<path d="${poly([[E[0] - out * er * 0.3, E[1] - er], [W[0] - out * wr * 0.25, W[1] + wr], [E[0] - out * (er + 10), W[1] + wr], [E[0] - out * (er + 10), E[1] - er]])}" fill="${S[1]}" opacity="0.85"/>`;
  if (!skinFore) {
    const endY = three ? E[1] + foreLen * three : cuffY;
    const wEnd = three ? lerp(er, wr, three) + (o.flare ?? 6) : wr + (o.flare ?? 3);
    // sleeve body (slightly wider than the arm towards the cuff)
    const sl = [[E[0] - er - 12, E[1] - er - 6], [E[0] + er + 12, E[1] - er - 6], [E[0] + wEnd + 1.5, endY], [E[0] - wEnd - 1.5, endY]];
    const slD = poly(sl);
    fIn += `<path d="${slD}" fill="${fill}"/>` + clip(slD, (o.tex ? o.tex() : '') + `<path d="${poly([[E[0] - out * er * 0.3, E[1] - er], [W[0] - out * wr * 0.2, W[1]], [E[0] - out * (er + 20), W[1]], [E[0] - out * (er + 20), E[1] - er]])}" fill="${shadeC}"/>`);
    fIn += ink([[E[0] + out * er * 0.95, E[1] + 20], [E[0] + out * er * 0.1, E[1] + 9], [E[0] - out * er * 0.4, E[1] + 14]], [0.4, 2.2, 0.3]);
    fIn += ink([[E[0] - out * er * 0.9, E[1] + 44], [E[0] - out * er * 0.2, E[1] + 34]], [0.4, 1.8, 0.3]);
    fIn += ink([[E[0] + out * wEnd * 0.95, endY - 34], [E[0] + out * wEnd * 0.2, endY - 22]], [0.4, 1.8, 0.3]);
    if (o.cuff) fIn += o.cuff({ E, W, endY, wEnd, out });
    fIn += line(`M${E[0] - wEnd - 2} ${endY}L${E[0] + wEnd + 2} ${endY}`, LINE.inner + 0.8);
  } else if (sleeve === 'rolled') {
    const rollY = E[1] + (o.rollAt ?? 30);
    const sl = poly([[E[0] - er - 12, E[1] - er - 6], [E[0] + er + 12, E[1] - er - 6], [E[0] + er + 5, rollY], [E[0] - er - 5, rollY]]);
    fIn += `<path d="${sl}" fill="${fill}"/>` + clip(sl, (o.tex ? o.tex() : '') + crescent(sl, out * 10, 0, shadeC));
    const band = poly([[E[0] - er - 6, rollY - 20], [E[0] + er + 6, rollY - 20], [E[0] + er + 6, rollY], [E[0] - er - 6, rollY]]);
    fIn += `<path d="${band}" fill="${o.rollFill ?? lighten(fill, 0.1)}" stroke="${INK}" stroke-width="${LINE.inner}"/>`;
    fIn += ink([[E[0] + er * 0.2, rollY - 19], [E[0] + er * 0.05, rollY - 2]], [0.4, 1.6, 0.4]);
  }
  if (skinFore && o.wrist) fIn += o.wrist({ E, W, wr, out });
  fIn += rimBand(fD, E[1] + 8, W[1] + 30);
  const fore = shape(fD, { fill: fFill, inner: fIn, stroke: false }) + line(fSide1, LINE.outer) + line(fSide2, LINE.outer) + fOver;
  return { upper, fore, E, W };
}

// ------------------------------------------------------------------ body
/**
 * Chest + torso silhouettes. B: { sy, sh, r, nb (neck base y), nw, cw, ww, hw, cp (chest pivot y), bottom }
 * Returns { chestD, chestStroke, torsoD, torsoStroke }.
 */
export function bodyShapes(B) {
  const { sy, sh, r, nb, nw, cw, ww, hw, cp, bottom = 330 } = B;
  const side = (m) => [
    [m * (nw - 2), nb - 26],
    [m * (nw + 26), sy - r * 0.98 - (B.trap ?? 10)],
    ...arc(m * sh, sy, r, m > 0 ? rad(-100) : rad(-80), m > 0 ? rad(30) : rad(-210), 9),
    [m * (cw + 4), sy + r * 1.3],
    [m * cw, sy + (cp - sy) * 0.6],
    [m * ww, cp + 8],
    [m * ww, cp + 55],
  ];
  const l = side(-1).reverse(), rgt = side(1);
  const all = [...l, ...rgt];
  const chestStroke = spl(all, false, 1 / 7);
  const chestD = chestStroke + 'Z';
  const tl = [[-ww + 1, cp - 50], [-ww, cp + 10], [-(ww + hw) / 2, cp + 90], [-hw, cp + 170], [-hw - 4, bottom]];
  const tr = tl.map(([x, y]) => [-x, y]);
  const torsoD = spl(tl) + splTo(tr.slice().reverse()) + 'Z';
  const torsoStroke = [spl(tl), spl(tr)];
  return { chestD, chestStroke, torsoD, torsoStroke };
}

/** Neck column. top y (hidden under the head), base pivot nb, bottom dips to nb + dip. Sides are inked, bottom is not. */
export function makeNeck({ skin, top, nb, nw, dip = 26, shadeY = 30, lean = 0, adam = false, over = '' }) {
  const S = PALETTE.skin[skin];
  const tw = nw * 0.9;
  const L = [[-tw + lean, top], [-tw * 0.98 + lean * 0.6, lerp(top, nb, 0.6)], [-nw - 2, nb - 10], [-nw - 14, nb + 5]];
  const Rr = L.map(([x, y], i) => [-x + [2 * lean, 1.2 * lean, 0, 0][i], y]);
  const bot = [[nw + 14, nb + 5], [nw * 0.6, nb + dip * 0.85], [0, nb + dip], [-nw * 0.6, nb + dip * 0.85], [-nw - 14, nb + 5]];
  const dd = `${spl(L)}${splTo(bot.slice().reverse())}${splTo(Rr.slice().reverse())}Z`;
  let ins = '';
  // cast shadow of the jaw
  ins += `<path d="${spl([[-nw * 2, top - 10], [-nw * 1.1, top + shadeY * 0.65], [0, top + shadeY + 9], [nw * 0.9, top + shadeY * 0.8], [nw * 2, top + shadeY * 0.4], [nw * 2, top - 10]], true)}" fill="${S[2]}"/>`;
  ins += `<path d="${poly([[nw * 0.35, top], [nw * 0.5, nb + dip + 5], [nw * 2.5, nb + dip + 5], [nw * 2.5, top]])}" fill="${S[1]}" opacity="0.9"/>`;
  // sternomastoid + collarbone hints
  ins += ink([[-tw * 0.6 + lean, lerp(top, nb, 0.62)], [-nw * 0.25, nb + dip - 12]], [0.3, 1.4, 0.3], darken(S[2], 0.1));
  ins += ink([[tw * 0.62 + lean, lerp(top, nb, 0.6)], [nw * 0.3, nb + dip - 12]], [0.3, 1.4, 0.3], darken(S[2], 0.2));
  if (adam) ins += ink([[lean * 0.5 - 3, lerp(top, nb, 0.5)], [lean * 0.5 + 3.5, lerp(top, nb, 0.58)], [lean * 0.5 - 1, lerp(top, nb, 0.68)]], [0.3, 1.5, 0.3], darken(S[2], 0.2));
  return shape(dd, { fill: S[0], inner: ins, stroke: false, rimL: 4 }) + line(spl(L), LINE.outer) + line(spl(Rr), LINE.outer) + over;
}

/** Fold / seam helper: tapered ink line. */
export const fold = (pts, w = 2.2, color = INK) => ink(pts, [0.3, w, w * 0.8, 0.3], color);
