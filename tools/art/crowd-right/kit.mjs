// Shared drawing toolkit for the screen-right crowd (crowd07..crowd12).
// Everything is authored in "local px" (stage px at the DJ's scale) with the
// part's pivot at the origin, then exported at 2x by build.mjs.
import { INK, LINE, PALETTE, LIGHT } from '../style.mjs';
export { INK, LINE, PALETTE, LIGHT };

// ------------------------------------------------------------ maths / colour
export const r1 = (n) => Math.round(n * 10) / 10;
const pt = (p) => `${r1(p[0])} ${r1(p[1])}`;
export const lerp = (a, b, t) => a + (b - a) * t;
export const rot = (p, deg) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; };
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const h2r = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const mix = (a, b, t) => { const A = h2r(a), B = h2r(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
/** cel-shadow tone (cool night shadow) and warm key highlight of a local colour */
export const shd = (c, t = 0.36) => mix(c, '#0a0d2a', t);
export const lit = (c, t = 0.28) => mix(c, LIGHT.key, t);

// ------------------------------------------------------------ paths
/** Catmull-Rom spline through points. A point [x, y, 1] is a hard corner. */
export function spline(pts, closed = false, k = 1 / 6) {
  const n = pts.length;
  const g = (i) => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const tan = (i) => { const p = g(i); if (p[2]) return [0, 0]; const a = g(i - 1), b = g(i + 1); return [(b[0] - a[0]) * k, (b[1] - a[1]) * k]; };
  let d = `M${pt(pts[0])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p = g(i), q = g(i + 1), t0 = tan(i), t1 = tan(i + 1);
    d += `C${pt([p[0] + t0[0], p[1] + t0[1]])} ${pt([q[0] - t1[0], q[1] - t1[1]])} ${pt(q)}`;
  }
  return d + (closed ? 'Z' : '');
}
/** Sample the same spline into a polyline. */
export function sample(pts, closed = false, per = 10, k = 1 / 6) {
  const n = pts.length, out = [];
  const g = (i) => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const tan = (i) => { const p = g(i); if (p[2]) return [0, 0]; const a = g(i - 1), b = g(i + 1); return [(b[0] - a[0]) * k, (b[1] - a[1]) * k]; };
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p = g(i), q = g(i + 1), t0 = tan(i), t1 = tan(i + 1);
    const c1 = [p[0] + t0[0], p[1] + t0[1]], c2 = [q[0] - t1[0], q[1] - t1[1]];
    for (let j = 0; j < per; j++) {
      const t = j / per, m = 1 - t;
      out.push([m * m * m * p[0] + 3 * m * m * t * c1[0] + 3 * m * t * t * c2[0] + t * t * t * q[0], m * m * m * p[1] + 3 * m * m * t * c1[1] + 3 * m * t * t * c2[1] + t * t * t * q[1]]);
    }
  }
  if (!closed) out.push(pts[n - 1].slice(0, 2));
  return out;
}
export function resample(pts, closed, step) {
  const s = sample(pts, closed, 12); if (closed) s.push(s[0]);
  const L = [0]; for (let i = 1; i < s.length; i++) L.push(L[i - 1] + Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]));
  const total = L[L.length - 1], n = Math.max(3, Math.round(total / step)), out = [];
  let j = 0;
  for (let i = 0; i <= n - (closed ? 1 : 0); i++) {
    const target = (i * total) / n;
    while (j < L.length - 2 && L[j + 1] < target) j++;
    const u = (target - L[j]) / (L[j + 1] - L[j] || 1);
    out.push([lerp(s[j][0], s[j + 1][0], u), lerp(s[j][1], s[j + 1][1], u)]);
  }
  return out;
}
/** Clumpy outline: little arcs bulging outward along a (clockwise) path. Curls, coils, knit, fleece. */
export function scallop(pts, { closed = true, step = 22, amp = 0.7, sweep = 1, seed = 1, jit = 0.3 } = {}) {
  const q = resample(pts, closed, step), R = rng(seed);
  // jitter points along the tangent so bumps are irregular
  const n = q.length;
  const qq = q.map((p, i) => { if (!closed && (i === 0 || i === n - 1)) return p; const a = q[(i - 1 + n) % n], b = q[(i + 1) % n]; const t = (R() - 0.5) * jit; return [p[0] + (b[0] - a[0]) * t, p[1] + (b[1] - a[1]) * t]; });
  let d = `M${pt(qq[0])}`;
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) { const a = qq[i], b = qq[(i + 1) % n]; const dist = Math.hypot(b[0] - a[0], b[1] - a[1]); const r = dist * (0.52 + (1 - amp) * 0.7); d += `A${r1(r)} ${r1(r)} 0 0 ${sweep} ${pt(b)}`; }
  return d + (closed ? 'Z' : '');
}
/** Variable-width ink stroke along a spline (tapered ends) as a filled shape. */
export function taper(pts, w, o = {}) {
  const { from = 0.3, to = 0.3, color = INK, min = 0.1 } = o;
  const s = sample(pts, false, 10), n = s.length, L = [], Rr = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), a = s[Math.max(0, i - 1)], b = s[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    let k = 1;
    if (from > 0 && t < from) k = Math.min(k, min + (1 - min) * Math.sin((t / from) * Math.PI / 2));
    if (to > 0 && t > 1 - to) k = Math.min(k, min + (1 - min) * Math.sin(((1 - t) / to) * Math.PI / 2));
    const h = (w * k) / 2;
    L.push([s[i][0] - dy * h, s[i][1] + dx * h]); Rr.push([s[i][0] + dy * h, s[i][1] - dx * h]);
  }
  return `<path d="M${[...L, ...Rr.reverse()].map(pt).join('L')}Z" fill="${color}"/>`;
}
export const line = (pts, w = LINE.inner, color = INK, extra = '') => `<path d="${typeof pts === 'string' ? pts : spline(pts)}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
export const fillp = (d, fill, extra = '') => `<path d="${typeof d === 'string' ? d : spline(d, true)}" fill="${fill}" ${extra}/>`;

let uid = 0;
export const nextId = (p = 'k') => `${p}${uid++}`;
/**
 * A cel-shaded shape: flat fill, shadow shapes clipped inside, optional rim lights
 * (ember on screen-left edges, ice on screen-right edges), ink contour on top.
 * opts.inside: markup clipped to the shape; opts.rim: [left px, right px];
 * opts.sw: contour weight (0 = none); opts.open: separate path for the contour
 * (so joint ends can stay unstroked).
 */
export function shape(d, fill, opts = {}) {
  const { sw = LINE.outer, inside = '', rim = null, stroke = INK, open = null } = opts;
  const id = nextId('c');
  let rimM = '';
  if (rim) {
    const [l, r] = rim;
    const box = 'maskUnits="userSpaceOnUse" x="-900" y="-900" width="1800" height="1800"';
    const rect = '<rect x="-900" y="-900" width="1800" height="1800" fill="#fff"/>';
    if (r) rimM += `<mask id="${id}r" ${box}>${rect}<path d="${d}" transform="translate(${-r},${r * 0.3})" fill="#000"/></mask><path d="${d}" fill="${LIGHT.rimRight}" opacity="0.5" mask="url(#${id}r)"/>`;
    if (l) rimM += `<mask id="${id}l" ${box}>${rect}<path d="${d}" transform="translate(${l},${l * 0.3})" fill="#000"/></mask><path d="${d}" fill="${LIGHT.rimLeft}" opacity="0.92" mask="url(#${id}l)"/>`;
  }
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${fill}"/><g clip-path="url(#${id})">${inside}${rimM}</g>` +
    (sw ? `<path d="${open ?? d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>` : '');
}
export const clipTo = (d, inner) => { const id = nextId('c'); return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`; };
export const group = (inner, transform) => `<g transform="${transform}">${inner}</g>`;
export const circle = (c, r, fill, extra = '') => `<circle cx="${r1(c[0])}" cy="${r1(c[1])}" r="${r1(r)}" fill="${fill}" ${extra}/>`;
export const ellipse = (c, rx, ry, fill, extra = '') => `<ellipse cx="${r1(c[0])}" cy="${r1(c[1])}" rx="${r1(rx)}" ry="${r1(ry)}" fill="${fill}" ${extra}/>`;

// ------------------------------------------------------------ head (front .. three-quarter)
// Contour templates, origin = head pivot (skull base on the neck axis), 18 points
// clockwise from the crown. F = facing the viewer, Q = turned 0.6 rad to screen-left.
// Index 1..8 = side the face turns toward ("far" side), 10..17 = near side / back of skull.
const F = [[0, -206], [-42, -198], [-66, -170], [-73, -135], [-73, -112], [-71, -92], [-66, -66], [-56, -40], [-34, -14], [0, -3], [34, -14], [56, -40], [66, -66], [71, -92], [73, -112], [73, -135], [66, -170], [42, -198]];
const Q = [[12, -208], [-32, -201], [-57, -176], [-65, -143], [-61, -121], [-64, -99], [-60, -73], [-56, -47], [-50, -23], [-36, -6], [-14, -8], [22, -27], [49, -50], [63, -78], [76, -106], [84, -135], [81, -170], [56, -198]];
const JW = { 6: 0.35, 7: 0.85, 8: 1, 9: 1, 10: 1, 11: 0.85, 12: 0.35 };
const DW = { 6: 0.15, 7: 0.5, 8: 0.9, 9: 1, 10: 0.9, 11: 0.5, 12: 0.15 };

const MOUTHS = {
  soft: { w: 1, up: 1.2, open: 0, drop: 0 },
  smile: { w: 1.18, up: 4.2, open: 0, drop: 0 },
  grin: { w: 1.32, up: 5.5, open: 7, teeth: 1, drop: 2 },
  sing: { w: 0.92, up: 0.5, open: 11, teeth: 0.3, tongue: 1, drop: 5 },
  laugh: { w: 1.28, up: 5, open: 15, teeth: 0.36, tongue: 1, drop: 8 },
  shout: { w: 1.05, up: -0.5, open: 25, teeth: 0.22, tongue: 1, drop: 13 },
  ooh: { w: 0.7, up: 0, open: 9, teeth: 0, drop: 4 },
};

/** Geometry of a head: contour points and a face-surface mapper S(u, y, dz). */
export function headGeom(o) {
  const yaw = o.yaw ?? 0, a = Math.abs(yaw), dir = yaw > 0 ? 1 : -1, t = a / 0.6;
  const m = MOUTHS[o.expr?.mouth ?? 'soft'];
  const jaw = o.jaw ?? 1, chin = o.chin ?? 0, drop = m.drop, cheek = o.cheek ?? 0;
  let C = F.map((p, i) => [lerp(p[0], Q[i][0], t), lerp(p[1], Q[i][1], t)]);
  const midx = C[9][0];
  C = C.map((p, i) => {
    let [x, y] = p;
    if (JW[i]) { x = midx + (x - midx) * (1 + (jaw - 1) * JW[i]); y += chin * DW[i] + drop * DW[i]; }
    if (i === 5 || i === 6 || i === 12 || i === 13) x += Math.sign(x - midx) * cheek * (i === 5 || i === 13 ? 0.5 : 1);
    return [x, y];
  });
  const sx = dir * 20 * t;
  C = C.map(([x, y]) => [(dir > 0 ? -x : x) + sx, y]);
  const D = 60, cs = Math.cos(yaw), sn = Math.sin(yaw);
  const pitch = o.pitch ?? 0;
  /** u: px across the face (+ = screen-right when facing the viewer); y: head-space height; dz: px proud of the face. */
  const S = (u, y, dz = 0) => { const z = D - (u * u) / 90 + dz; return [u * cs + z * sn + sx, y - pitch * 9 - pitch * dz * 0.35]; };
  return { C, S, yaw, dir, t, sx, near: -dir, mouth: m, eyeY: o.eyeY ?? -108, noseY: o.noseY ?? -67, mouthY: (o.mouthY ?? -47), drop, o };
}

function eyeM(g, s, f, ex, skin) {
  const E = f.eye ?? {}, h0 = E.h ?? 5.6, cant = E.cant ?? 1.5;
  const mode = ex.eyes ?? 'open';
  const pin = g.S(s * 13.5, g.eyeY + 0.5), pout = g.S(s * 43, g.eyeY - cant);
  const out = pout[0] > pin[0] ? 1 : -1; // screen direction of the outer corner
  const [a, b] = pin[0] < pout[0] ? [pin, pout] : [pout, pin];
  const w = b[0] - a[0]; if (w < 6) return '';
  const k = Math.min(1, w / 27), hh = h0 * (0.6 + 0.4 * k) * (mode === 'wide' ? 1.3 : mode === 'half' ? 0.62 : 1);
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const lidW = (E.lid ?? 3.3) * (0.75 + 0.25 * k);
  const crease = line([[a[0] + w * 0.12, a[1] - hh * 1.5], [mid[0], mid[1] - hh * 2.05], [b[0] - w * 0.08, b[1] - hh * 1.35]], 1.4, skin[2]);
  if (mode === 'closed' || mode === 'joy') {
    const sg = mode === 'closed' ? 1 : -1;
    const y0 = sg > 0 ? 1.5 : 2.5;
    const A = [a[0], a[1] + y0], B = [b[0], b[1] + y0], M = [mid[0], mid[1] + y0 + sg * hh * (sg > 0 ? 0.95 : 1.15)];
    let s2 = taper([A, [lerp(A[0], M[0], 0.5), lerp(A[1], M[1], 0.78)], M, [lerp(B[0], M[0], 0.5), lerp(B[1], M[1], 0.78)], B], lidW + 0.6, { from: 0.25, to: 0.2, min: 0.35 });
    if (E.lash) { const oc = out > 0 ? B : A; for (let i = 0; i < 3; i++) { const q = [lerp(oc[0], M[0], i * 0.3), lerp(oc[1], M[1], i * 0.42 + 0.05)]; s2 += line([q, [q[0] + out * (4.5 - i), q[1] + (sg > 0 ? 4.5 : 3)]], 1.6); } }
    if (mode === 'joy') { const oc = out > 0 ? B : A; s2 += line([[oc[0] + out * 3, oc[1] - 2], [oc[0] + out * 9, oc[1] - 4]], 1.3, skin[2]) + line([[oc[0] + out * 3, oc[1] + 2], [oc[0] + out * 8, oc[1] + 4]], 1.3, skin[2]); }
    return (mode === 'closed' ? crease : '') + s2;
  }
  const up = `C${pt([a[0] + w * 0.22, a[1] - hh * 1.32])} ${pt([b[0] - w * 0.28, b[1] - hh * 1.32])} ${pt(b)}`;
  const d = `M${pt(a)}${up}C${pt([b[0] - w * 0.3, b[1] + hh * 0.82])} ${pt([a[0] + w * 0.3, a[1] + hh * 0.82])} ${pt(a)}Z`;
  const gz = ex.gaze ?? [0, 0], ir = Math.min(6.4 * (w / 29), 6.8) * (E.iris ?? 1);
  const ic = [mid[0] + gz[0] * (w / 29), mid[1] - hh * 0.12 + gz[1]];
  const ins = `<path d="M${pt(a)}${up}" fill="none" stroke="#a79aa6" stroke-width="5.5"/>` + circle(ic, ir, E.color ?? '#4a2c1a') + circle(ic, ir, 'none', `stroke="${INK}" stroke-width="1.6"`) + circle(ic, ir * 0.48, INK) + circle([ic[0] - ir * 0.38, ic[1] - ir * 0.42], ir * 0.27, '#fff');
  let s2 = shape(d, '#f3eee7', { sw: 0, inside: ins });
  s2 += `<path d="M${pt(a)}${up}" fill="none" stroke="${INK}" stroke-width="${r1(lidW)}" stroke-linecap="round"/>`;
  const oc = out > 0 ? b : a, icn = out > 0 ? a : b;
  if (E.lash) s2 += taper([oc, [oc[0] + out * 4, oc[1] - 2.5], [oc[0] + out * 7.5, oc[1] - 6]], 3.2, { from: 0, to: 0.7 });
  s2 += line([[oc[0] - out * 1, oc[1] + 0.6], [lerp(oc[0], icn[0], 0.35), oc[1] + hh * 0.66], [lerp(oc[0], icn[0], 0.72), icn[1] + hh * 0.5]], 1.3, mix(skin[2], INK, 0.3));
  return crease + s2;
}

function browM(g, s, f, ex) {
  const B = f.brow ?? {}, th = B.th ?? 6, raise = (ex.brow ?? 0) + (Array.isArray(ex.brows) ? ex.brows[s < 0 ? 0 : 1] : 0);
  const by = g.eyeY - (B.gap ?? 18) - raise;
  const p0 = g.S(s * 9, by + (B.in ?? 2) + (ex.browIn ?? 0)), p1 = g.S(s * 28, by - (B.arch ?? 4)), p2 = g.S(s * 50, by + (B.out ?? 3));
  if (Math.abs(p2[0] - p0[0]) < 7) return '';
  const sm = sample([p0, p1, p2], false, 10), n = sm.length, L = [], Rr = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), a = sm[Math.max(0, i - 1)], b = sm[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const k = t < 0.12 ? 0.55 + (t / 0.12) * 0.45 : 1 - Math.pow((t - 0.12) / 0.88, 1.5) * 0.88;
    const h = (th * k) / 2; L.push([sm[i][0] - dy * h, sm[i][1] + dx * h]); Rr.push([sm[i][0] + dy * h, sm[i][1] - dx * h]);
  }
  return `<path d="M${[...L, ...Rr.reverse()].map(pt).join('L')}Z" fill="${B.color ?? INK}" stroke="${B.color ?? INK}" stroke-width="0.8" stroke-linejoin="round"/>`;
}

function noseM(g, f, skin) {
  const N = f.nose ?? {}, proj = N.proj ?? 18, nw = N.w ?? 11, ny = g.noseY, dir = g.dir, near = g.near;
  let s = '';
  const dark = mix(skin[2], INK, 0.55);
  if (g.t < 0.3) {
    // front: underside, wings, nostrils, a soft plane on the shadow side
    s += fillp([g.S(1, g.eyeY + 2, 3), g.S(nw * 0.9, ny - 12, 1), g.S(nw * 1.15, ny - 4, 0), g.S(3, ny + 1, 6), g.S(6, ny - 14, proj * 0.6)], skin[1]);
    s += taper([g.S(-nw * 0.55, ny - 2.5, 6), g.S(0, ny + 1.5, proj * 0.6), g.S(nw * 0.55, ny - 2.5, 6)], 2.6, { from: 0.3, to: 0.3 });
    for (const q of [-1, 1]) {
      s += taper([g.S(q * nw * 0.9, ny - 12), g.S(q * nw * 1.2, ny - 6), g.S(q * nw * 0.82, ny - 1.5)], 2.3, { from: 0.5, to: 0.2 });
      s += ellipse(g.S(q * nw * 0.5, ny - 2.6, 4), 3, 1.7, dark);
    }
    return s;
  }
  const b0 = g.S(dir * 5, g.eyeY - 9, 5), b1 = g.S(dir * 4, lerp(g.eyeY, ny, 0.5) - 3, proj * 0.58 + (N.bump ?? 0)), tip = g.S(dir * 2, ny - 9 - (N.up ?? 0), proj), und = g.S(0, ny, proj * 0.42), base = g.S(-dir * 1, ny + 0.5, 3);
  const w0 = g.S(near * nw, ny - 12, 2), w1 = g.S(near * nw * 1.22, ny - 5.5, 0), w2 = g.S(near * nw * 0.72, ny - 0.5, 2);
  // shadow plane on the screen-right side of the nose
  if (near > 0) s += fillp([b1, tip, und, w2, w1, w0, g.S(near * 5, lerp(g.eyeY, ny, 0.45), 4)], skin[1]);
  else s += fillp([tip, und, base, g.S(dir * 9, ny - 6, 2)], skin[1]);
  s += fillp([[tip[0] - dir * 1, tip[1] - 5], [tip[0] - dir * 5.5, tip[1] - 2], [tip[0] - dir * 3, tip[1] + 2.5]], skin[3], 'opacity="0.9"');
  s += taper([b0, b1, [tip[0] + dir * 0.6, tip[1] - 3], [tip[0], tip[1] + 2.5], und, base], 2.9, { from: 0.4, to: 0.18, min: 0.2 });
  s += taper([w0, w1, w2], 2.4, { from: 0.5, to: 0.2 });
  s += fillp([und, g.S(near * nw * 0.35, ny - 3.6, 5), g.S(near * nw * 0.72, ny - 2.2, 3), g.S(near * nw * 0.4, ny - 0.6, 4)], dark);
  return s;
}

function mouthM(g, f, ex, skin) {
  const L = f.lips ?? {}, m = g.mouth, mw = (L.w ?? 17) * m.w, lt = L.top ?? 4.6, lb = L.bot ?? 7, my = g.mouthY + (m.open > 12 ? 1 : 0);
  const lipC = L.color ?? mix(skin[1], '#b4474c', 0.45), lipHi = mix(lipC, skin[3], 0.45), lipTop = mix(lipC, INK, 0.16);
  const up = m.up, op = m.open;
  const cL = g.S(-mw, my - up, 0), cR = g.S(mw, my - up, 0);
  const P = (u, y, dz = 4) => g.S(u * mw, my + y, dz);
  const upperTop = [cL, P(-0.55, -lt * 0.72 - up * 0.42), P(-0.24, -lt - 0.3, 5), P(0, -lt + 1.5, 5.5), P(0.24, -lt - 0.3, 5), P(0.55, -lt * 0.72 - up * 0.42), cR];
  const upperBot = op ? [cR, P(0.5, -up * 0.3 + 0.8), P(0, 1.2 + Math.min(2, op * 0.08), 5), P(-0.5, -up * 0.3 + 0.8), cL] : [cR, P(0.5, -up * 0.36 + 0.6), P(0, 1.6, 5), P(-0.5, -up * 0.36 + 0.6), cL];
  const lowTop = op ? [cL, P(-0.6, -up * 0.2 + op * 0.72), P(0, op, 4), P(0.6, -up * 0.2 + op * 0.72), cR] : upperBot.slice().reverse();
  const lowBot = [cR, P(0.62, op * 0.78 + lb * 0.72 - up * 0.3), P(0, op + lb, 4.5), P(-0.62, op * 0.78 + lb * 0.72 - up * 0.3), cL];
  const dU = spline([...upperTop, ...upperBot.slice(1, -1)], true), dL = spline([...lowTop, ...lowBot.slice(1, -1)], true);
  let s = '';
  if (op) {
    const dI = spline([...lowTop, ...upperBot.slice(1, -1)], true);
    let ins = '';
    if (m.tongue) ins += ellipse(P(0.05, op * 0.92, 2), mw * 0.6, op * 0.42, '#c25a66') + line([P(0.05, op * 0.62, 2), P(0.05, op * 0.95, 2)], 1.2, '#8f3a48');
    if (m.teeth) {
      const th = m.teeth >= 1 ? op + 3 : Math.max(4.2, op * m.teeth);
      ins += fillp([cL, ...upperBot.slice(1, -1).reverse(), cR, P(0.62, -up * 0.2 + th * 0.8), P(0, th + 1.2, 4), P(-0.62, -up * 0.2 + th * 0.8)], '#f4efe6');
      if (m.teeth >= 1) ins += line([P(-0.8, op * 0.45 - up * 0.3), P(0, op * 0.62 + 0.6), P(0.8, op * 0.45 - up * 0.3)], 1.1, '#b9aaa8');
    }
    s += shape(dI, '#3a121f', { sw: 0, inside: ins });
    s += line(dI, 2.1, INK);
  }
  s += fillp(dL, lipC) + fillp([P(-0.32, op + lb * 0.3), P(0, op + lb * 0.22, 5), P(0.34, op + lb * 0.3), P(0, op + lb * 0.62, 5)], lipHi, 'opacity="0.85"');
  s += fillp(dU, lipTop);
  if (!op) s += taper([[cL[0] - 1.5, cL[1] - (up > 2 ? 1.2 : 0)], ...upperBot.slice(1, -1).reverse(), [cR[0] + 1.5, cR[1] - (up > 2 ? 1.2 : 0)]], 2.7, { from: 0.25, to: 0.25, min: 0.45 });
  else { s += circle(cL, 1.3, INK) + circle(cR, 1.3, INK); }
  // lower-lip underline and cupid's bow hint
  s += line([P(-0.42, op * 0.9 + lb + 1.6), P(0, op + lb + 2.4, 4), P(0.42, op * 0.9 + lb + 1.6)], 1.5, mix(skin[2], INK, 0.25));
  s += line([P(-0.26, -lt - 0.5, 5), P(0, -lt + 1.3, 5.5), P(0.26, -lt - 0.5, 5)], 1.1, mix(skin[2], INK, 0.2));
  if (up > 4.5 || op > 12 || f.lines) { // smile folds
    for (const q of [-1, 1]) {
      const a = g.S(q * 13, g.noseY - 5), b = g.S(q * (mw + 6.5), my - up - 3 + op * 0.2), c = g.S(q * (mw + 6), my + 4 + op * 0.45);
      if (Math.abs(b[0] - g.S(0, my)[0]) > 9) s += taper([a, b, c], 1.9, { from: 0.6, to: 0.4, color: mix(skin[2], INK, 0.35) });
    }
  }
  return s;
}

function earM(g, s, skin, o) {
  const yaw = g.yaw, vis = s * yaw; // ear on side s is turned away when s*yaw > 0
  if (vis > 0.28) return '';
  const c = g.S(s * (73 - 15 * g.t), -99, -0.8);
  const wid = 0.62 + 0.75 * Math.max(0, -vis) + (g.t < 0.2 ? 0.1 : 0);
  const k = o.earK ?? 1;
  const P = (x, y) => [c[0] + s * x * wid * k, c[1] + y * k];
  const d = spline([P(-5, -19), P(7, -23), P(14, -10), P(11, 7), P(3, 21), P(-5, 15), P(-7, -2)], true);
  return shape(d, skin[0], { sw: 3.4, inside: fillp([P(-8, -30), P(9, -12), P(4, 8), P(-8, 22)], skin[1]) }) + line([P(1, -13), P(7, -9), P(5, 3), P(0, 9)], 1.7, mix(skin[2], INK, 0.3));
}

/**
 * Hair "cap": skull hair from the hairline back, in head space.
 * hl = hairline points [v, y] from the far sideburn to the near sideburn (v = px across the face, + = near side).
 * Returns the path d (closed).
 */
export function capPath(g, hl, grow = 6, { bumps = 0, seed = 3 } = {}) {
  const cx = (g.C[3][0] + g.C[15][0]) / 2, cy = -118;
  const ex = (i, gr = grow) => { const p = g.C[i]; const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy); return [p[0] + (dx / l) * gr, p[1] + (dy / l) * gr]; };
  const back = [13, 14, 15, 16, 17, 0, 1, 2, 3].map((i) => ex(i, i === 13 ? grow * 0.4 : i === 3 ? grow * 0.5 : grow));
  const front = hl.map(([v, y]) => g.S(v * g.near, y));
  if (bumps) return scallop([...back, ...front], { closed: true, step: bumps, amp: 0.5, seed, sweep: g.dir < 0 ? 1 : 0 });
  return spline([...back, ...front], true);
}

/**
 * Head art (skin, ear, features). o: { skin: ramp, yaw, pitch, jaw, chin, cheek, face:{eye,brow,nose,lips},
 * expr:{eyes,mouth,gaze,brow}, under(g), cap(g), over(g), beard(g) } -> markup with the pivot at the origin.
 */
export function head(o) {
  const g = headGeom(o), skin = o.skin, f = o.face ?? {}, ex = o.expr ?? {};
  const d = spline(g.C, true);
  const S = g.S;
  // shadow side (screen-right), cheek hollow, under-lip
  const sh = [S(46, -230), S(50, -150), S(50, -116), S(46, -92), S(34, -66), S(26, -44), S(14, -16 + g.drop), S(6, 12 + g.drop), [260, 30], [260, -240]];
  let ins = fillp(spline(sh, true), skin[1]);
  ins += fillp([S(-24, g.eyeY - 13), S(-36, g.eyeY - 12), S(-46, g.eyeY - 2), S(-30, g.eyeY + 3), S(-14, g.eyeY)], skin[1], 'opacity="0.55"');
  ins += fillp([S(24, g.eyeY - 13), S(36, g.eyeY - 12), S(46, g.eyeY - 2), S(30, g.eyeY + 3), S(14, g.eyeY)], skin[1], 'opacity="0.55"');
  // warm cheek + highlight on the lit (screen-left) cheekbone
  ins += ellipse(S(-34, g.eyeY + 22), 15, 9, o.blush ?? mix(skin[0], '#e4572e', 0.22), 'opacity="0.55"');
  ins += ellipse(S(34, g.eyeY + 22), 13, 8, mix(skin[1], '#e4572e', 0.2), 'opacity="0.5"');
  ins += fillp([S(-44, g.eyeY + 8), S(-30, g.eyeY + 10), S(-40, g.eyeY + 17)], skin[3], 'opacity="0.8"');
  let s = '';
  if (g.t < 0.25) s += earM(g, -1, skin, o) + earM(g, 1, skin, o);
  s += shape(d, skin[0], { inside: ins + (o.beard ? o.beard(g) : ''), rim: o.rim ?? [6, 3], sw: 4.8 });
  if (o.under) s += o.under(g);
  s += noseM(g, f, skin) + mouthM(g, f, ex, skin);
  s += eyeM(g, -1, f, { ...ex, eyes: Array.isArray(ex.eyes) ? ex.eyes[0] : ex.eyes }, skin) + eyeM(g, 1, f, { ...ex, eyes: Array.isArray(ex.eyes) ? ex.eyes[1] : ex.eyes }, skin);
  if (o.mid) s += o.mid(g);
  if (o.cap) s += o.cap(g);
  if (g.t >= 0.25) s += earM(g, g.near, skin, o);
  s += browM(g, -1, f, ex) + browM(g, 1, f, ex);
  if (o.over) s += o.over(g);
  return { g, svg: s };
}

// ------------------------------------------------------------ profile head (crowd09)
/** Profile head facing screen-right, pivot at the skull base. Returns contour + landmarks. */
export function profileHead(o) {
  const skin = o.skin, ex = o.expr ?? {}, m = MOUTHS[ex.mouth ?? 'soft'];
  const op = m.open * 0.8, dr = m.drop * 0.9, up = m.up;
  const X = (x) => -(x - 20); // authored facing left with the neck centre at x=20, mirrored to face right
  const P = (x, y) => [X(x), y];
  const C = [P(18, -207), P(-28, -201), P(-55, -176), P(-63, -150), P(-62, -133), P(-58, -121), P(-66, -103), P(-78, -86), P(-80, -80), P(-72, -74), P(-63, -72),
    P(-66, -64), P(-70, -58 - up * 0.2), P(-64, -53 - up * 0.3, 1),
    P(-66, -49 + op * 0.9), P(-68, -43 + op), P(-61, -37 + op), P(-62, -27 + dr), P(-56, -13 + dr), P(-42, -6 + dr), P(-16, -14 + dr * 0.6), P(14, -26 + dr * 0.2), P(30, -42), P(38, -70), P(62, -66), P(84, -104), P(86, -150), P(62, -192)];
  const d = spline(C, true);
  const eyeC = P(-45, -113);
  let ins = fillp([P(-20, -230), P(-18, -150), P(-10, -100), P(-20, -60), P(-30, -30 + dr), P(-20, 10 + dr), P(140, 20), P(140, -230)], skin[1]);
  ins += ellipse(P(-36, -88), 14, 9, mix(skin[0], '#e4572e', 0.2), 'opacity="0.5"');
  ins += fillp([P(-62, -122), P(-70, -104), P(-78, -88), P(-72, -90), P(-63, -106)], skin[3], 'opacity="0.9"') + fillp([P(-50, -100), P(-34, -98), P(-42, -90)], skin[3], 'opacity="0.8"') + fillp([P(-58, -170), P(-50, -150), P(-56, -140), P(-62, -152)], skin[3], 'opacity="0.6"');
  let s = shape(d, skin[0], { inside: ins, rim: [5, 5], sw: 4.8 });
  // mouth: lips are part of the contour; add colour + the parting line / opening
  const lipC = o.lipColor ?? mix(skin[1], '#a8414a', 0.5);
  const corner = P(-47 + up * 0.5, -55 - up * 0.9);
  if (op) {
    const dI = spline([P(-66, -50), corner, P(-65, -49 + op * 0.9)], true);
    s += clipTo(d, fillp(dI, '#3a121f') + (m.teeth ? fillp([P(-68, -52), [corner[0] + 4, corner[1]], P(-62, -46)], '#f4efe6') : '') + fillp([P(-73, -62), P(-62, -64), corner, P(-64, -51), P(-72, -55)], lipC) + fillp([P(-70, -48 + op), corner, P(-60, -36 + op), P(-70, -40 + op)], lipC));
    s += line([P(-65, -52), corner, P(-64, -48 + op * 0.9)], 2.1);
  } else {
    s += clipTo(d, fillp([P(-73, -64), P(-62, -66), corner, P(-60, -36), P(-72, -40)], lipC));
    s += taper([P(-65, -53 - up * 0.3), P(-56, -53 - up * 0.2), corner], 2.6, { from: 0.1, to: 0.5 });
  }
  if (up > 3 || op > 10) s += taper([P(-58, -72), P(-44, -62 - up * 0.5), P(-42, -48 + op * 0.3)], 1.9, { from: 0.5, to: 0.5, color: mix(skin[2], INK, 0.35) });
  // nostril wing
  s += taper([P(-60, -86), P(-56, -78), P(-62, -73)], 2.3, { from: 0.5, to: 0.2 }) + ellipse(P(-67, -75), 3.2, 1.6, mix(skin[2], INK, 0.55));
  // eye (side view)
  const mode = ex.eyes ?? 'open', E = o.eye ?? {};
  const a = P(-57, -112), b = P(-33, -114);
  if (mode === 'closed' || mode === 'joy') {
    const sg = mode === 'closed' ? 1 : -1;
    s += taper([[a[0], a[1] + 1], [(a[0] + b[0]) / 2, a[1] + 1 + sg * 5], [b[0], b[1] + 1]], 3.4, { from: 0.25, to: 0.2, min: 0.4 });
    s += line([[b[0] - 1, b[1] + 1], [b[0] - 7, b[1] + (sg > 0 ? 5 : -1)]], 1.6) + line([[a[0] + 2, a[1] + 2 + sg * 2], [a[0] + 7, a[1] + 6 * sg + 1]], 1.6);
  } else {
    const hh = mode === 'wide' ? 9 : 7.2;
    const dE = `M${pt(a)}C${pt([a[0] - 3, a[1] - hh * 1.3])} ${pt([b[0] + 6, b[1] - hh * 1.3])} ${pt(b)}C${pt([b[0] + 6, b[1] + hh * 0.8])} ${pt([a[0] - 4, a[1] + hh * 0.7])} ${pt(a)}Z`;
    const ic = [a[0] - 6.5, a[1] - 0.8];
    s += shape(dE, '#f3eee7', { sw: 0, inside: ellipse(ic, 5.4, 7, E.color ?? '#3a2314') + ellipse([ic[0] + 1.2, ic[1]], 2.6, 3.4, INK) + circle([ic[0] - 0.5, ic[1] - 2.6], 1.5, '#fff') });
    s += taper([[b[0] + 3, b[1] - 3], [b[0], b[1]], [(a[0] + b[0]) / 2 + 2, a[1] - hh * 1.02], [a[0], a[1] - 1]], 3.8, { from: 0.4, to: 0.15, min: 0.3 });
    s += line([[b[0] - 2, b[1] + 3], [a[0] - 2, a[1] + hh * 0.55]], 1.3, mix(skin[2], INK, 0.3));
    s += line([[a[0] + 2, a[1] - hh * 1.9], [(a[0] + b[0]) / 2 + 3, a[1] - hh * 2]], 1.3, skin[2]);
  }
  // brow
  const raise = ex.brow ?? 0;
  s += taper([P(-60, -131 - raise), P(-48, -137 - raise), P(-30, -130 - raise * 0.6)], o.browTh ?? 6, { from: 0.25, to: 0.6, min: 0.2 });
  // ear
  const ec = P(8, -100);
  const EP = (x, y) => [ec[0] - x, ec[1] + y];
  s += shape(spline([EP(-9, -18), EP(4, -24), EP(14, -12), EP(11, 8), EP(1, 22), EP(-7, 14), EP(-5, -2)], true), skin[0], { sw: 3.4, inside: fillp([EP(-2, -30), EP(20, -20), EP(16, 24), EP(2, 24)], skin[1]) }) + line([EP(-2, -12), EP(7, -12), EP(6, 3), EP(0, 9)], 1.7, mix(skin[2], INK, 0.3));
  return { svg: s, C, P, d, ear: ec, eye: eyeC };
}

// ------------------------------------------------------------ neck
/** Neck column, pivot at the neck base. Sits ON TOP of the chest art, so the bottom is an unstroked U. */
export function neck({ skin, nw = 34, top = -78, bottom = 12, lean = 0, shadow = -18, over = '', adam = false }) {
  const tx = lean; // x shift at the top (toward the head)
  const d = spline([[-nw + tx, top], [nw + tx, top], [nw - 1 + tx * 0.5, -30], [nw + 3, -4], [nw + 5, bottom - 6, 0], [0, bottom + 6], [-nw - 5, bottom - 6], [-nw - 3, -4], [-nw + 1 + tx * 0.5, -30]], true);
  const ins = fillp([[-80, top - 5], [80, top - 5], [80, shadow - 6], [nw * 0.2, shadow + 5], [-nw * 0.7, shadow - 2], [-80, shadow - 12]], skin[1]) +
    fillp([[nw * 0.35, shadow], [nw + 10, shadow], [nw + 10, bottom + 10], [nw * 0.6, bottom + 10], [nw * 0.5, -6]], skin[1]) +
    fillp([[-80, top - 5], [80, top - 5], [80, shadow - 26], [0, shadow - 20], [-80, shadow - 30]], skin[2], 'opacity="0.6"');
  let s = shape(d, skin[0], { sw: 0, inside: ins });
  s += line([[-nw + tx * 0.8, top + 26], [-nw + 1 + tx * 0.5, -30], [-nw - 3, -5]], LINE.outer * 0.75) + line([[nw + tx * 0.8, top + 26], [nw - 1 + tx * 0.5, -30], [nw + 3, -5]], LINE.outer * 0.75);
  s += taper([[nw * 0.55 + tx * 0.6, -34], [nw * 0.25, -14], [6, 2]], 1.8, { from: 0.5, to: 0.5, color: mix(skin[2], INK, 0.3) });
  if (adam) s += taper([[-3 + tx * 0.5, -32], [-6 + tx * 0.4, -26], [-3 + tx * 0.3, -19]], 1.7, { from: 0.5, to: 0.5, color: mix(skin[2], INK, 0.3) });
  return s + over;
}

// ------------------------------------------------------------ arms
/** Upper arm hanging straight down from the shoulder pivot (origin). side: -1 screen-left arm, +1 screen-right arm. */
export function upperArm({ len, r0, r1: re, side, fill, skin, sleeve = 'long', sleeveLen = 0.5, folds = true, rim = [5, 0], hem = null, inside = '' }) {
  const o = side; // outer side sign
  const body = (R0, R1, bulge = 1.14) => `M${-R0} 0A${R0} ${R0} 0 0 1 ${R0} 0C${r1((o > 0 ? bulge : 1.02) * R0)} ${r1(len * 0.36)} ${r1(R1 * (o > 0 ? 1.12 : 1.04))} ${r1(len * 0.74)} ${R1} ${len}A${R1} ${R1} 0 0 1 ${-R1} ${len}C${r1(-R1 * (o < 0 ? 1.12 : 1.04))} ${r1(len * 0.74)} ${r1(-(o < 0 ? bulge : 1.02) * R0)} ${r1(len * 0.36)} ${-R0} 0Z`;
  const d = body(r0, re);
  const band = (c) => fillp([[r0 * 0.3, -r0 - 5], [r0 * 0.42, len * 0.3], [re * 0.35, len + re + 5], [r0 * 2, len + re + 5], [r0 * 2, -r0 - 5]], c);
  let s = '';
  if (sleeve === 'long') {
    let ins = band(shd(fill)) + inside;
    s += shape(d, fill, { inside: ins, rim });
    if (folds) s += taper([[-o * re * 0.9, len - re * 0.7], [-o * re * 0.1, len - re * 0.25], [o * re * 0.55, len - re * 0.75]], 2.4) + taper([[o * r0 * 0.95, len * 0.42], [o * r0 * 0.4, len * 0.48], [o * r0 * 0.1, len * 0.4]], 2.2) + taper([[-o * r0 * 0.9, r0 * 1.2], [-o * r0 * 0.45, r0 * 1.7], [-o * r0 * 0.2, r0 * 2.6]], 2.2);
  } else {
    const sk = skin;
    s += shape(d, sk[0], { inside: band(sk[1]) + fillp([[-r0 * 2, len * sleeveLen - 4], [r0 * 2, len * sleeveLen - 4], [r0 * 2, len * sleeveLen + 13], [-r0 * 2, len * sleeveLen + 9]], sk[1]), rim });
    s += taper([[o * re * 0.3, len * 0.72], [o * re * 0.55, len * 0.84], [o * re * 0.35, len * 0.95]], 1.7, { color: mix(sk[2], INK, 0.3) });
    if (sleeve !== 'none') {
      const sl = len * sleeveLen, wS = r0 * 1.16, wO = hem?.flare ?? 1.1;
      const dS = `M${-r0 - 1.5} 0A${r0 + 1.5} ${r0 + 1.5} 0 0 1 ${r0 + 1.5} 0C${r1(r0 * 1.16)} ${r1(sl * 0.5)} ${r1(wS * (o > 0 ? wO : 1))} ${r1(sl * 0.8)} ${r1(wS * (o > 0 ? wO : 1))} ${r1(sl + (o > 0 ? -5 : 4))}Q0 ${r1(sl + 9)} ${r1(-wS * (o < 0 ? wO : 1))} ${r1(sl + (o < 0 ? -5 : 4))}C${r1(-wS * (o < 0 ? wO : 1))} ${r1(sl * 0.8)} ${r1(-r0 * 1.16)} ${r1(sl * 0.5)} ${-r0 - 1.5} 0Z`;
      s += shape(dS, fill, { inside: band(shd(fill)) + inside, rim });
      s += taper([[-o * r0 * 0.85, r0 * 1.1], [-o * r0 * 0.4, r0 * 1.5], [-o * r0 * 0.25, sl * 0.9]], 2.2);
      if (hem?.color) s += clipTo(dS, `<path d="M${r1(-wS * 1.3)} ${r1(sl - 6)}Q0 ${r1(sl + 1)} ${r1(wS * 1.3)} ${r1(sl - 6)}" fill="none" stroke="${hem.color}" stroke-width="5"/>`);
    }
  }
  return s;
}

/** Forearm hanging straight down from the elbow pivot. The elbow cap is filled but not inked. */
export function forearm({ len, r0, r1: rw, side, fill = null, skin, cuff = null, cuffAt = 14, rolled = false, inside = '', rim = [4, 0] }) {
  const o = side;
  const d = `M${-r0} 0A${r0} ${r0} 0 0 1 ${r0} 0C${r1(r0 * (o > 0 ? 1.1 : 1.0))} ${r1(len * 0.3)} ${r1(rw * 1.1)} ${r1(len * 0.8)} ${rw} ${len}A${rw} ${rw} 0 0 1 ${-rw} ${len}C${r1(-rw * 1.1)} ${r1(len * 0.8)} ${r1(-r0 * (o < 0 ? 1.1 : 1.0))} ${r1(len * 0.3)} ${-r0} 0Z`;
  const open = `M${r0} 0C${r1(r0 * (o > 0 ? 1.1 : 1.0))} ${r1(len * 0.3)} ${r1(rw * 1.1)} ${r1(len * 0.8)} ${rw} ${len}M${-rw} ${len}C${r1(-rw * 1.1)} ${r1(len * 0.8)} ${r1(-r0 * (o < 0 ? 1.1 : 1.0))} ${r1(len * 0.3)} ${-r0} 0`;
  const band = (c) => fillp([[r0 * 0.35, -r0 - 5], [r0 * 0.3, len * 0.4], [rw * 0.3, len + rw + 5], [r0 * 2, len + rw + 5], [r0 * 2, -r0 - 5]], c);
  let s = shape(d, skin[0], { inside: band(skin[1]), open, rim: fill ? null : rim });
  if (!fill) { s += taper([[-o * r0 * 0.2, r0 * 0.5], [o * r0 * 0.1, len * 0.3], [0, len * 0.55]], 1.6, { color: mix(skin[2], INK, 0.3) }); s += taper([[o * rw * 0.5, len - 10], [o * rw * 0.85, len - 3]], 1.5, { color: mix(skin[2], INK, 0.3) }); }
  if (fill) {
    const e = len - cuffAt, wE = lerp(rw, r0, cuffAt / len) * 1.22 + 3;
    const dS = `M${-r0 - 1} 0A${r0 + 1} ${r0 + 1} 0 0 1 ${r0 + 1} 0C${r1(r0 * 1.12)} ${r1(len * 0.3)} ${r1(wE * 1.02)} ${r1(e * 0.8)} ${r1(wE)} ${r1(e)}Q0 ${r1(e + 7)} ${r1(-wE)} ${r1(e)}C${r1(-wE * 1.02)} ${r1(e * 0.8)} ${r1(-r0 * 1.12)} ${r1(len * 0.3)} ${-r0 - 1} 0Z`;
    const oS = `M${r0 + 1} 0C${r1(r0 * 1.12)} ${r1(len * 0.3)} ${r1(wE * 1.02)} ${r1(e * 0.8)} ${r1(wE)} ${r1(e)}Q0 ${r1(e + 7)} ${r1(-wE)} ${r1(e)}C${r1(-wE * 1.02)} ${r1(e * 0.8)} ${r1(-r0 * 1.12)} ${r1(len * 0.3)} ${-r0 - 1} 0`;
    let ins = band(shd(fill)) + inside;
    if (cuff) ins += `<path d="M${r1(-wE * 1.3)} ${r1(e - 13)}Q0 ${r1(e - 6)} ${r1(wE * 1.3)} ${r1(e - 13)}L${r1(wE * 1.3)} ${r1(e + 10)}L${r1(-wE * 1.3)} ${r1(e + 10)}Z" fill="${cuff}"/>`;
    s += shape(dS, fill, { inside: ins, open: oS, rim });
    if (cuff) s += clipTo(dS, `<path d="M${r1(-wE * 1.3)} ${r1(e - 13)}Q0 ${r1(e - 6)} ${r1(wE * 1.3)} ${r1(e - 13)}" fill="none" stroke="${INK}" stroke-width="2.4"/>`);
    s += taper([[o * r0 * 0.9, r0 * 0.9], [o * r0 * 0.3, r0 * 1.2], [-o * r0 * 0.3, r0 * 0.8]], 2.3) + taper([[-o * wE * 0.9, e - 34], [-o * wE * 0.2, e - 24], [o * wE * 0.3, e - 30]], 2.1);
    if (rolled) s += taper([[-wE, e - 16], [0, e - 9], [wE, e - 17]], 2.2, { from: 0.1, to: 0.1 });
  }
  return s;
}

// ------------------------------------------------------------ hands
const fingerPts = (bx, by, ang, len, w, bend) => {
  const a0 = (ang * Math.PI) / 180, a1 = ((ang + bend) * Math.PI) / 180;
  const d0 = [Math.sin(a0), Math.cos(a0)], d1 = [Math.sin(a1), Math.cos(a1)];
  const n0 = [d0[1], -d0[0]], n1 = [d1[1], -d1[0]];
  const p1 = [bx + d0[0] * len * 0.48, by + d0[1] * len * 0.48], p2 = [p1[0] + d1[0] * len * 0.52, p1[1] + d1[1] * len * 0.52], p15 = [p1[0] + d1[0] * len * 0.36, p1[1] + d1[1] * len * 0.36];
  const h = w / 2;
  return { pts: [[bx - n0[0] * h, by - n0[1] * h], [p1[0] - n0[0] * h * 0.97, p1[1] - n0[1] * h * 0.97], [p15[0] - n1[0] * h * 0.88, p15[1] - n1[1] * h * 0.88], [p2[0] - n1[0] * h * 0.5, p2[1] - n1[1] * h * 0.5 - d1[1] * 1], [p2[0] + d1[0] * 2, p2[1] + d1[1] * 2], [p2[0] + n1[0] * h * 0.5, p2[1] + n1[1] * h * 0.5 - d1[1] * 1], [p15[0] + n1[0] * h * 0.88, p15[1] + n1[1] * h * 0.88], [p1[0] + n0[0] * h * 0.97, p1[1] + n0[1] * h * 0.97], [bx + n0[0] * h, by + n0[1] * h]], p1, p2, n1, d1, h };
};
/**
 * Relaxed open hand pointing straight down from the wrist pivot. side: +1 = screen-right hand
 * (thumb toward the body = screen-left), -1 mirrored. k: size.
 */
export function hand({ skin, side = 1, k = 1, rw = 23, spread = 1, curl = 1, nails = null }) {
  const T = -side; // thumb x direction
  const sw = 3.3, crease = mix(skin[2], INK, 0.3);
  const F4 = [ // base x (thumb side negative before flip), base y, angle, len, width, bend
    [-21, 57, -7 * spread, 50, 14.2, 7 * curl], [-6.5, 61, -1.5 * spread, 56, 14.6, 4 * curl], [8, 59, 4 * spread, 51, 13.8, -3 * curl], [21, 53, 11 * spread, 40, 12.2, -9 * curl],
  ];
  let fingers = '', marks = '';
  for (const i of [3, 2, 1, 0]) {
    const [bx, by, ang, len, w, bend] = F4[i];
    const fp = fingerPts(bx * -T * k, by * k, ang * -T, len * k, w * k, bend * -T);
    const d = spline(fp.pts);
    fingers += `<path d="${d}" fill="${skin[0]}"/>` + clipTo(d + 'Z', fillp([[fp.p2[0] + 3 * k, fp.p2[1] + 8], [fp.pts[5][0] + 2, fp.pts[5][1]], [fp.pts[8][0] + 2, fp.pts[8][1]], [fp.pts[8][0] - 4 * k, fp.pts[8][1]]].map((p) => [p[0] + (side > 0 ? 0 : 0), p[1]]), skin[1])) + line(d, sw);
    marks += line([[fp.p1[0] - fp.h * 0.5, fp.p1[1] - 0.5], [fp.p1[0] + fp.h * 0.5, fp.p1[1] + 0.5]], 1.3, crease);
    if (nails) marks += fillp([[fp.p2[0] - fp.n1[0] * fp.h * 0.36 - fp.d1[0] * 9 * k, fp.p2[1] - fp.n1[1] * fp.h * 0.36 - fp.d1[1] * 9 * k], [fp.p2[0] - fp.n1[0] * fp.h * 0.34, fp.p2[1] - fp.n1[1] * fp.h * 0.34 - 1.5], [fp.p2[0] + fp.n1[0] * fp.h * 0.34, fp.p2[1] + fp.n1[1] * fp.h * 0.34 - 1.5], [fp.p2[0] + fp.n1[0] * fp.h * 0.36 - fp.d1[0] * 9 * k, fp.p2[1] + fp.n1[1] * fp.h * 0.36 - fp.d1[1] * 9 * k]], nails);
    else marks += line([[fp.p2[0] - fp.n1[0] * fp.h * 0.3 - fp.d1[0] * 8 * k, fp.p2[1] - fp.n1[1] * fp.h * 0.3 - fp.d1[1] * 8 * k], [fp.p2[0] + fp.n1[0] * fp.h * 0.3 - fp.d1[0] * 8 * k, fp.p2[1] + fp.n1[1] * fp.h * 0.3 - fp.d1[1] * 8 * k]], 1.1, crease);
  }
  const X = (x) => x * -T * k, Y = (y) => y * k;
  const palmPts = [[X(-rw), Y(-6)], [X(-rw - 2), Y(12)], [X(-30), Y(34)], [X(-29.5), Y(56)], [X(-14), Y(66)], [X(0), Y(68)], [X(15), Y(65)], [X(28.5), Y(56)], [X(28), Y(30)], [X(rw + 1), Y(8)], [X(rw), Y(-6)]];
  const dPalm = spline(palmPts, true);
  let s = circle([0, 0], rw * k, skin[0]) + fingers;
  s += shape(dPalm, skin[0], { sw: 0, inside: fillp(side > 0 ? [[6, -20], [14 * k, 30 * k], [10 * k, 80 * k], [60 * k, 80 * k], [60 * k, -20]] : [[10 * k, -20], [20 * k, 30 * k], [18 * k, 80 * k], [60 * k, 80 * k], [60 * k, -20]], skin[1]) });
  s += line([palmPts[0], palmPts[1], palmPts[2], palmPts[3]], sw) + line([palmPts[10], palmPts[9], palmPts[8], palmPts[7]], sw);
  // knuckles + tendons
  for (const [bx, by] of F4) marks += line([[X(bx - 4.5), Y(by - 5)], [X(bx), Y(by - 7.5)], [X(bx + 4.5), Y(by - 5)]], 1.4, crease);
  marks += line([[X(-4), Y(18)], [X(-6), Y(44)]], 1.1, crease, 'opacity="0.6"') + line([[X(7), Y(18)], [X(8), Y(42)]], 1.1, crease, 'opacity="0.6"');
  s += marks;
  // thumb
  const tp = fingerPts(X(-24), Y(22), -40 * -T, 50 * k, 17 * k, 14 * -T);
  const dT = spline(tp.pts);
  s += fillp([[X(-14), Y(2)], [X(-28), Y(14)], [X(-33), Y(34)], [X(-18), Y(44)], [X(-8), Y(24)]], skin[0]);
  s += `<path d="${dT}" fill="${skin[0]}"/>` + line(dT, sw) + line([[tp.p1[0] - tp.h * 0.5, tp.p1[1]], [tp.p1[0] + tp.h * 0.4, tp.p1[1] + 2]], 1.3, crease);
  s += taper([[X(-12), Y(30)], [X(-19), Y(42)], [X(-27), Y(50)]], 1.8, { color: crease, from: 0.5, to: 0.3 });
  return s;
}

/** Gripping fingers: stacked knuckle bars from (x0) to (x1), y from y0, each `h` tall. */
export function gripFingers({ skin, x0, x1, y0, h = 13, n = 4, slant = 0, sw = 3.2, taperK = 0.9 }) {
  let s = '';
  for (let i = n - 1; i >= 0; i--) {
    const y = y0 + i * h * 0.96, hh = h * (i === n - 1 ? taperK : 1), sl = slant * (x1 - x0);
    const x1i = x1 + (i === n - 1 ? (x0 - x1) * 0.1 : i === 0 ? (x0 - x1) * 0.04 : 0);
    const d = spline([[x0, y - 1], [lerp(x0, x1i, 0.6), y + sl * 0.6 - 1], [x1i, y + sl + 1.5], [x1i + (x1 - x0) * 0.05, y + sl + hh * 0.55], [x1i, y + sl + hh], [lerp(x0, x1i, 0.6), y + sl * 0.6 + hh + 1], [x0, y + hh + 1]]);
    s += `<path d="${d}" fill="${skin[0]}"/>` + clipTo(d + 'Z', fillp([[x0, y + hh * 0.62], [x1i, y + sl + hh * 0.62], [x1i, y + sl + hh + 4], [x0, y + hh + 4]], skin[1])) + line(d, sw);
    s += line([[lerp(x0, x1i, 0.42), y + sl * 0.42 + 1.5], [lerp(x0, x1i, 0.45), y + sl * 0.45 + hh - 1.5]], 1.2, mix(skin[2], INK, 0.3));
  }
  return s;
}

// ------------------------------------------------------------ body
/** Chest outline (front or back), pivot at the waist, bottom edge un-inked. */
export function bodyGeom({ sw, ar, nw, ww, neckY = -200, sy = null, drop = [0, 0], bottom = 46 }) {
  const syv = sy ?? neckY + 18 + ar;
  const sideP = (q, dy) => [[q * ww, bottom], [q * (ww + 3), -24], [q * (sw - ar * 0.12), syv + dy + ar * 1.25], [q * (sw + ar * 0.8), syv + dy + ar * 0.55], [q * (sw + ar * 0.98), syv + dy - ar * 0.15], [q * (sw + ar * 0.55), syv + dy - ar * 0.82], [q * (sw - ar * 0.35), syv + dy - ar * 1.03], [q * (nw + 28), neckY + 5 + dy * 0.5], [q * (nw + 3), neckY - 16]];
  const Lp = sideP(-1, drop[0]), Rp = sideP(1, drop[1]).reverse();
  const pts = [...Lp, [0, neckY - 18], ...Rp];
  const d = spline(pts, true);
  const open = spline(pts);
  return { d, open, pts, sy: syv, shoulders: [[-sw, syv + drop[0]], [sw, syv + drop[1]]], sw, ar, nw, ww, neckY, bottom };
}
export function hipsPath({ ww, hw, top = -40, bottom = 130 }) {
  return spline([[-ww - 1, top], [-ww, 0], [-hw, 70], [-hw - 3, bottom], [hw + 3, bottom], [hw, 70], [ww, 0], [ww + 1, top]], true);
}
/** screen-right shadow band for a torso-ish shape */
export const sideShade = (x, c, y0 = -320, y1 = 320, wob = 10) => fillp([[x, y0], [x + wob, lerp(y0, y1, 0.3)], [x - wob * 0.6, lerp(y0, y1, 0.6)], [x + wob * 0.4, y1], [x + 500, y1], [x + 500, y0]], c);
/** stripes clipped by the caller */
export function stripes({ x0 = -300, x1 = 300, y0 = -320, y1 = 320, gap = 16, w = 4, color, angle = 0 }) {
  let s = ''; for (let x = x0; x <= x1; x += gap) s += `<path d="M${r1(x)} ${y0}L${r1(x + Math.tan((angle * Math.PI) / 180) * (y1 - y0))} ${y1}" stroke="${color}" stroke-width="${w}" fill="none"/>`;
  return s;
}
/** wavy lock of hair: tapered ribbon along a spline with an ink edge */
export function lock(pts, w, fill, { sw = 2.4, from = 0.15, to = 0.55 } = {}) {
  const s = sample(pts, false, 10), n = s.length, L = [], Rr = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), a = s[Math.max(0, i - 1)], b = s[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    let k = 1; if (t < from) k = 0.5 + 0.5 * (t / from); if (t > 1 - to) k = Math.max(0.04, Math.sin(((1 - t) / to) * Math.PI / 2));
    const h = (w * k) / 2; L.push([s[i][0] - dy * h, s[i][1] + dx * h]); Rr.push([s[i][0] + dy * h, s[i][1] - dx * h]);
  }
  const d = `M${[...L, ...Rr.reverse()].map(pt).join('L')}Z`;
  return `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>`;
}
