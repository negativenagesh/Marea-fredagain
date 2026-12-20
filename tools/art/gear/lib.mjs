// Gear art toolkit: one low wide camera over the booth table, units as boxes on
// that table, and the control "components" (knob, fader, jog, pad, ...) that
// draw a static socket into the base and register the moving cap as a part.
//
// Everything is authored in STAGE px (1920x1080) and exported at 2x.
import { INK, PALETTE as P } from '../style.mjs';

export { INK, P };

// ------------------------------------------------------------------ camera
// Pinhole looking horizontally: horizon at yh, table plane H units below the
// eye, F = focal length in px. One table unit is one stage px where s = 1.
// `bow` is the fisheye sag of everything toward the frame edges.
export const CAM = { yh: 120, H: 800, F: 1460, cx: 960, bow: 24, bowW: 1100 };
export const bowY = (x) => CAM.bow * ((x - CAM.cx) / CAM.bowW) ** 2;

export const f1 = (n) => String(Math.round(n * 10) / 10);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function mix(c1, c2, t) {
  const h = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const a = h(c1), b = h(c2);
  return '#' + a.map((v, i) => Math.round(lerp(v, b[i], t)).toString(16).padStart(2, '0')).join('');
}

/** Deterministic RNG (no Math.random in art either, so builds are reproducible). */
export function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

// ------------------------------------------------------------------ svg bits
export const A = ({ f = 'none', s, w = 0, o, d, cap = 'round', join = 'round', x = '' } = {}) =>
  `fill="${f}"` +
  (s ? ` stroke="${s}" stroke-width="${f1(w)}" stroke-linecap="${cap}" stroke-linejoin="${join}"` : '') +
  (o != null ? ` opacity="${o}"` : '') + (d ? ` stroke-dasharray="${d}"` : '') + (x ? ' ' + x : '');
export const pathD = (pts, close = true) => 'M' + pts.map((p) => f1(p[0]) + ' ' + f1(p[1])).join('L') + (close ? 'Z' : '');
export const Pth = (pts, style, close = true) => `<path d="${pathD(pts, close)}" ${A(style)}/>`;
export const Ell = (cx, cy, rx, ry, style) => `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(rx)}" ry="${f1(ry)}" ${A(style)}/>`;
export const Cir = (cx, cy, r, style) => `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}" ${A(style)}/>`;
export const Ln = (a, b, style) => `<path d="M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}" ${A(style)}/>`;
export const Grp = (inner, attrs = '') => `<g ${attrs}>${inner}</g>`;

export const DEFS = `<defs>
<filter id="glowS" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="2.4"/></filter>
<filter id="glowM" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="5"/></filter>
<filter id="glowL" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="9"/></filter>
<filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter>
</defs>`;

// ------------------------------------------------------------------ palette
export const C = {
  table: '#19161d', tableHi: '#2a2530', tableLo: '#100e14',
  panel: '#2b2e3b', panelLo: '#1a1c25', panelHi: '#3d4152', seam: '#12131a',
  face: '#3a3d4b', faceLo: '#24262f', side: '#1b1c24',
  knob: '#16171d', knobHi: '#2c2e3a',
  metal: P.gearMetal, metalHi: '#c9cedb', metalLo: '#565b6b',
  white: '#f4f1ea', pale: '#e6e1d3', paleLo: '#b3aea2',
  glass: '#0a0c15', glassHi: '#1b2238',
  rimWarm: '#8a4034', rimCool: '#48646c',
  tick: '#9aa0b3',
  jack: '#eadfb4', jackLo: '#b9aa78', cableA: '#e3d7a4', cableB: '#8e8f9c', cableC: '#22232b', cableD: P.ember,
};
const DARK = '#101117';
export const unlit = (c) => mix(c, DARK, 0.74);
export const hot = (c) => mix(c, '#ffffff', 0.55);

// ------------------------------------------------------------------ scene registry
export const scene = {
  table: [], units: [], top: [],   // base layers, back -> front
  parts: {},                       // booth.parts
  props: {},                       // lit overlays + boothFront
  ledCount: {},
  dbg: [],
};
export function addPart(name, def) { scene.parts[name] = def; }
export function addProp(name, def) { scene.props[name] = def; }

const bboxOf = (pts, pad = 4) => {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
};
export { bboxOf };

// ------------------------------------------------------------------ unit
export class Unit {
  /** at = stage px of the local anchor point (default: centre of the far edge) at panel height. */
  constructor({ key, at, anchor = [0, 0], vx, rot = 0, W, D, h }) {
    Object.assign(this, { key, W, Dp: D, h, rot });
    this.vx = vx ?? at[0];
    const y0 = at[1] - bowY(at[0]);
    const s0 = (y0 - CAM.yh) / (CAM.H - h);
    this.D0 = CAM.F / s0;
    this.X0 = (at[0] - this.vx) / s0;
    [this.ua, this.wa] = anchor;
    this.c = Math.cos((rot * Math.PI) / 180);
    this.sn = Math.sin((rot * Math.PI) / 180);
    this.out = [];
  }
  tbl(u, w) {
    const du = u - this.ua, dw = w - this.wa;
    return [this.X0 + du * this.c + dw * this.sn, this.D0 - dw * this.c + du * this.sn];
  }
  /** local (u across, w from far edge toward camera, dh above the panel) -> stage px */
  p(u, w, dh = 0) {
    const [X, D] = this.tbl(u, w);
    const s = CAM.F / D;
    const x = this.vx + X * s;
    return [x, CAM.yh + (CAM.H - this.h - dh) * s + bowY(x)];
  }
  s(u, w) { return CAM.F / this.tbl(u, w)[1]; }
  q(u, w, dh = 0) { return (CAM.H - this.h - dh) / this.tbl(u, w)[1]; }
  /** stage px on the panel -> local (u, w) */
  inv(x, y, dh = 0) {
    const s = (y - bowY(x) - CAM.yh) / (CAM.H - this.h - dh);
    const dX = (x - this.vx) / s - this.X0, dD = CAM.F / s - this.D0;
    return [this.ua + dX * this.c + dD * this.sn, this.wa + dX * this.sn - dD * this.c];
  }
  add(...s) { this.out.push(...s); return this; }
  poly(pts, style, dh = 0, close = true) { return Pth(pts.map(([u, w]) => this.p(u, w, dh)), style, close); }
  ln(u0, w0, u1, w1, style, dh = 0) { return Ln(this.p(u0, w0, dh), this.p(u1, w1, dh), style); }
  rrPts(u0, w0, u1, w1, r = 0, n = 4) {
    if (r <= 0) return [[u0, w0], [u1, w0], [u1, w1], [u0, w1]];
    const pts = [];
    const cs = [[u1 - r, w0 + r, -90], [u1 - r, w1 - r, 0], [u0 + r, w1 - r, 90], [u0 + r, w0 + r, 180]];
    for (const [cu, cw, a0] of cs) for (let i = 0; i <= n; i++) {
      const a = ((a0 + (90 * i) / n) * Math.PI) / 180;
      pts.push([cu + r * Math.cos(a), cw + r * Math.sin(a)]);
    }
    return pts;
  }
  rr(u0, w0, u1, w1, r, style, dh = 0) { return this.poly(this.rrPts(u0, w0, u1, w1, r), style, dh); }
  ciPts(u, w, r, n = 30) {
    return Array.from({ length: n }, (_, i) => [u + r * Math.cos((i / n) * 2 * Math.PI), w + r * Math.sin((i / n) * 2 * Math.PI)]);
  }
  ci(u, w, r, style, dh = 0, n = 30) { return this.poly(this.ciPts(u, w, r, n), style, dh); }
  /** two flat light bands across the top (tube lights overhead); call after the inset plates */
  sheen(k = 0.16, o = 0.05) {
    const { W, Dp } = this, a = -W / 2;
    const band = (t0, t1) => this.poly([[a + W * t0, 3], [a + W * t1, 3], [a + W * (t1 - 0.16), Dp - 3], [a + W * (t0 - 0.16), Dp - 3]], { f: '#ffffff', o });
    return band(k + 0.16, k + 0.3) + band(k + 0.34, k + 0.38) + band(k + 0.72, k + 0.8);
  }
  /** point on the near (camera-facing) face: t units below the panel edge */
  face(u, t) { return this.p(u, this.Dp, -t); }
  facePoly(pts, style) { return Pth(pts.map(([u, t]) => this.face(u, t)), style); }

  /** Box: contact shadow, four side faces back-to-front, top panel with bevel + seam. */
  body({ top = C.panel, front = C.face, side = C.side, bevel = C.panelHi, r = 10 } = {}) {
    const { W, Dp, h } = this, a = -W / 2, b = W / 2;
    const sh = [[a - 8, -6], [b + 8, -6], [b + 14, Dp + 16], [a - 14, Dp + 16]].map(([u, w]) => this.p(u, w, -h));
    let g = Pth(sh, { f: '#000', o: 0.5 });
    const faces = [
      { pts: [[a, 0], [b, 0]], f: side }, { pts: [[b, 0], [b, Dp]], f: side },
      { pts: [[b, Dp], [a, Dp]], f: front }, { pts: [[a, Dp], [a, 0]], f: side },
    ].map((fc) => {
      const [m, n] = fc.pts;
      const quad = [this.p(m[0], m[1]), this.p(n[0], n[1]), this.p(n[0], n[1], -h), this.p(m[0], m[1], -h)];
      return { quad, f: fc.f, y: (quad[2][1] + quad[3][1]) / 2 };
    }).sort((x, y) => x.y - y.y);
    for (const fc of faces) g += Pth(fc.quad, { f: fc.f, s: INK, w: 3.4 });
    g += this.rr(a, 0, b, Dp, r, { f: top, s: INK, w: 3.6 });
    // bevel highlight just inside the far + left edges, shade inside the near edge
    g += this.poly([[a + 6, Dp - 8], [a + 6, 8], [b - 6, 8]].map((p) => p), { s: bevel, w: 1.6, o: 0.9 }, 0, false);
    g += this.poly([[a + 8, Dp - 5], [b - 6, Dp - 5], [b - 6, 10]], { s: C.seam, w: 1.6, o: 0.9 }, 0, false);
    // scene rim lights: ember on the screen-left edge, ice on the screen-right edge
    g += this.ln(a + 2.6, 9, a + 2.6, Dp - 9, { s: P.emberGlow, w: 1.7, o: 0.6 }) + this.ln(b - 2.6, 9, b - 2.6, Dp - 9, { s: P.ice, w: 1.5, o: 0.45 });
    // warm key light catching the top of the camera-side face, shade along its foot
    g += Ln(this.face(a + 5, 2.5), this.face(b - 5, 2.5), { s: mix(front, P.brass, 0.35), w: 1.8, o: 0.9 });
    g += Pth([this.face(a + 2, h * 0.72), this.face(b - 2, h * 0.72), this.face(b - 2, h - 2), this.face(a + 2, h - 2)], { f: '#000', o: 0.28 });
    return g;
  }
}

// ------------------------------------------------------------------ small details
export function screw(U, u, w, r = 4.2) {
  const a = ((u * 37 + w * 11) % 180) * (Math.PI / 180);
  return U.ci(u, w, r, { f: C.metalLo, s: INK, w: 1.2 }, 0, 12) + U.ci(u, w, r * 0.55, { f: C.metal }, 0.5, 10) +
    U.ln(u - r * 0.8 * Math.cos(a), w - r * 0.8 * Math.sin(a), u + r * 0.8 * Math.cos(a), w + r * 0.8 * Math.sin(a), { s: INK, w: 1 }, 0.5);
}
export function vents(U, u0, w0, u1, w1, n, style = { s: INK, w: 2.2 }) {
  let g = '';
  for (let i = 0; i < n; i++) { const u = lerp(u0, u1, n === 1 ? 0.5 : i / (n - 1)); g += U.ln(u, w0, u, w1, style) + U.ln(u + 1.4, w0, u + 1.4, w1, { s: C.panelHi, w: 0.8, o: 0.7 }); }
  return g;
}
/** printed panel graphics: a row of abstract pips (count marks a channel, no numerals) */
export function pips(U, u, w, n, gap = 5, style = { f: C.tick }) {
  let g = '';
  for (let i = 0; i < n; i++) g += U.ci(u + (i - (n - 1) / 2) * gap, w, 1.6, style, 0, 8);
  return g;
}

// ------------------------------------------------------------------ knob
const CAPS = {
  pale: { ring: '#1d1e27', face: C.pale, shade: C.paleLo, ptr: INK },
  brass: { ring: P.brassDark, face: P.brass, shade: P.brassDark, ptr: INK },
  ember: { ring: '#7c2a18', face: P.ember, shade: '#a53c1e', ptr: C.white },
  ice: { ring: '#2d5964', face: P.ice, shade: P.iceDeep, ptr: INK },
  dark: { ring: '#0c0d11', face: '#30323e', shade: '#1d1e27', ptr: C.white },
  metal: { ring: C.metalLo, face: C.metalHi, shade: C.metal, ptr: INK },
};
export function capSvg(R, kind = 'pale') {
  const c = CAPS[kind];
  let g = Cir(0, 0, R, { f: c.ring, s: INK, w: 1.9 });
  for (let i = 0; i < 14; i++) {
    const a = ((i + 0.5) / 14) * 2 * Math.PI;
    g += Ln([Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8], [Math.cos(a) * R * 0.97, Math.sin(a) * R * 0.97], { s: INK, w: 0.9, o: 0.75 });
  }
  g += Cir(0, 0, R * 0.72, { f: c.face, s: INK, w: 1.3 });
  g += Cir(0, 0, R * 0.46, { s: c.shade, w: 1.1 });
  g += Ln([0, -R * 0.06], [0, -R * 0.96], { s: c.ptr === INK ? INK : INK, w: Math.max(2.4, R * 0.3) });
  if (c.ptr !== INK) g += Ln([0, -R * 0.12], [0, -R * 0.9], { s: c.ptr, w: Math.max(1.1, R * 0.13) });
  else g += Cir(0, 0, R * 0.13, { f: INK });
  return g;
}
/**
 * Knob: skirt + tapered wall + panel ticks go to the base; the round cap (top
 * face, pointer at 12 o'clock = value 0.5) is the part, rotated about its centre.
 */
export function knob(U, u, w, { rb = 14, rc = 11, hk = 20, name, cap = 'pale', ticks = 11, rot = 0, dots = false } = {}) {
  const [x0, y0] = U.p(u, w), [x1, y1] = U.p(u, w, hk);
  const s = U.s(u, w), q = U.q(u, w);
  const rx = rb * s, ry = rx * q, R = rc * s;
  let b = '';
  for (let i = 0; i < ticks; i++) {
    const a = ((-135 + (270 * i) / (ticks - 1)) * Math.PI) / 180, big = i === 0 || i === ticks - 1 || i === (ticks - 1) / 2;
    const r1 = rb + 4.5, r2 = rb + (big ? 10 : 7.5);
    if (dots) b += U.ci(u + r2 * Math.sin(a), w - r2 * Math.cos(a), big ? 1.8 : 1.2, { f: C.tick }, 0, 8);
    else b += U.ln(u + r1 * Math.sin(a), w - r1 * Math.cos(a), u + r2 * Math.sin(a), w - r2 * Math.cos(a), { s: C.tick, w: big ? 1.5 : 1, o: 0.9 });
  }
  b += Ell(x0, y0 + 1.5 * s, rx * 1.22, ry * 1.3, { f: '#000', o: 0.5 });
  b += `<path d="M${f1(x0 - rx)} ${f1(y0)}A${f1(rx)} ${f1(ry)} 0 0 0 ${f1(x0 + rx)} ${f1(y0)}L${f1(x1 + R)} ${f1(y1)}A${f1(R)} ${f1(R)} 0 0 0 ${f1(x1 - R)} ${f1(y1)}Z" ${A({ f: C.knob, s: INK, w: 2 })}/>`;
  // grip flutes + rim light (ember on screen-left, ice on screen-right)
  for (const t of [-0.45, 0, 0.45]) b += Ln([x0 + rx * t, y0 + ry * Math.sqrt(1 - t * t) - 1], [x1 + R * t, y1 + R * 0.5], { s: C.knobHi, w: 1 });
  b += Ln([x0 - rx + 1.6, y0 - 0.5], [x1 - R + 1.4, y1 + 1], { s: C.rimWarm, w: 1.3 });
  b += Ln([x0 + rx - 1.6, y0 - 0.5], [x1 + R - 1.4, y1 + 1], { s: C.rimCool, w: 1.1 });
  U.add(b);
  if (name) {
    addPart(name, { svg: capSvg(R, cap), bbox: [-R - 3, -R - 3, R + 3, R + 3], origin: [0, 0], position: [x1, y1], kind: 'knob', far: y0 });
  } else {
    U.add(Grp(capSvg(R, cap), `transform="translate(${f1(x1)} ${f1(y1)}) rotate(${rot})"`));
  }
  return [x1, y1];
}

// ------------------------------------------------------------------ fader
const FCAPS = {
  pale: { top: C.pale, side1: C.paleLo, side2: '#7f7b72', line: P.ember },
  dark: { top: '#383a47', side1: '#25262f', side2: '#15161c', line: C.white },
  brass: { top: P.brass, side1: P.brassDark, side2: '#7d5a1c', line: INK },
  ice: { top: P.ice, side1: P.iceDeep, side2: '#3b6e7a', line: INK },
};
/** Fader from a (value 0) to b (value 1), local coords. Cap is a little tapered block. */
export function fader(U, a, b, { name, capW = 30, capL = 15, hc = 12, color = 'pale', plateW = 22, marks = 11, slotOnly = false, val = 0.5 } = {}) {
  const L = dist(a, b), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-d[1], d[0]];
  const at = (t, k = 0) => [a[0] + d[0] * L * t + n[0] * k, a[1] + d[1] * L * t + n[1] * k];
  const ext = 9 / L;
  let g = U.poly([at(-ext * 1.6, -plateW), at(1 + ext * 1.6, -plateW), at(1 + ext * 1.6, plateW), at(-ext * 1.6, plateW)], { f: C.panelLo, s: INK, w: 1.4 });
  for (let i = 0; i < marks; i++) {
    const t = i / (marks - 1), big = i % 5 === 0;
    for (const sg of [-1, 1]) {
      const p0 = at(t, sg * 7), p1 = at(t, sg * (big ? 17 : 12));
      g += U.ln(p0[0], p0[1], p1[0], p1[1], { s: C.tick, w: big ? 1.5 : 0.9, o: big ? 1 : 0.8 });
    }
  }
  const s0 = at(-ext), s1 = at(1 + ext);
  g += U.ln(s0[0], s0[1], s1[0], s1[1], { s: INK, w: 6.4 * U.s(a[0], a[1]) });
  g += U.ln(s0[0], s0[1], s1[0], s1[1], { s: '#3a3d4b', w: 1.2, o: 0.7 });
  U.add(g);

  // cap, drawn at mid-travel perspective
  const c = FCAPS[color], M = at(0.5);
  const cornersAt = (hl, hw, dh) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => U.p(M[0] + d[0] * hl * i + n[0] * hw * j, M[1] + d[1] * hl * i + n[1] * hw * j, dh));
  const bot = cornersAt(capL / 2, capW / 2, 0.5), top = cornersAt(capL / 2 - 2.2, capW / 2 - 1.5, hc);
  const o = U.p(M[0], M[1], hc);
  let cg = Pth(cornersAt(capL / 2 + 2.5, capW / 2 + 3, 0).map(([x, y]) => [x + 1.5, y + 1.5]), { f: '#000', o: 0.45 });
  const sides = [0, 1, 2, 3].map((i) => ({ quad: [bot[i], bot[(i + 1) % 4], top[(i + 1) % 4], top[i]] }))
    .map((sd) => ({ ...sd, y: (sd.quad[0][1] + sd.quad[1][1]) / 2 })).sort((x, y) => x.y - y.y);
  sides.forEach((sd, i) => { cg += Pth(sd.quad, { f: i === 3 ? c.side1 : c.side2, s: INK, w: 1.7 }); });
  cg += Pth(top, { f: c.top, s: INK, w: 1.7 });
  const lp = (j, i = 0) => U.p(M[0] + n[0] * (capW / 2 - 4.5) * j + d[0] * i, M[1] + n[1] * (capW / 2 - 4.5) * j + d[1] * i, hc);
  cg += Ln(lp(-1), lp(1), { s: c.line, w: 2.4 });
  for (const i of [-3.4, 3.4]) cg += Ln(lp(-1, i), lp(1, i), { s: INK, w: 0.9, o: 0.55 });
  const allPts = [...bot, ...top].map(([x, y]) => [x - o[0], y - o[1]]);
  const pos = U.p(a[0], a[1], hc), end = U.p(b[0], b[1], hc), travel = dist(pos, end);
  const def = {
    svg: Grp(cg, `transform="translate(${f1(-o[0])} ${f1(-o[1])})"`), bbox: bboxOf(allPts, 6), origin: [0, 0], position: pos,
    travel: Math.round(travel * 10) / 10, travelDir: [(end[0] - pos[0]) / travel, (end[1] - pos[1]) / travel], end, far: Math.min(pos[1], end[1]),
  };
  if (name) addPart(name, def);
  else U.add(Grp(def.svg, `transform="translate(${f1(lerp(pos[0], end[0], val))} ${f1(lerp(pos[1], end[1], val))})"`));
  return def;
}

// ------------------------------------------------------------------ LEDs
/** shape(fill, stroke) -> svg in stage px. Base gets the unlit version, the prop the lit one with glow. */
export function led(U, shape, centre, color, { glow = 'glowS', unit = U.key, r = 12 } = {}) {
  U.add(shape(unlit(color), INK));
  const n = (scene.ledCount[unit] = (scene.ledCount[unit] ?? 0) + 1);
  const lit = Grp(shape(color, color), `filter="url(#${glow})" opacity="0.95"`) + shape(mix(color, '#ffffff', 0.25), INK) +
    Grp(shape(hot(color), 'none'), `transform="translate(${f1(centre[0])} ${f1(centre[1])}) scale(0.5) translate(${f1(-centre[0])} ${f1(-centre[1])})"`);
  addProp(`led_${unit}_${n}`, { svg: lit, bbox: [centre[0] - r, centre[1] - r, centre[0] + r, centre[1] + r], origin: centre, position: centre, layer: 'booth', color });
}
export function ledDot(U, u, w, r, color, opt) {
  const c = U.p(u, w, 1), s = U.s(u, w), q = U.q(u, w);
  led(U, (f, st) => Ell(c[0], c[1], r * s, Math.max(r * s * q, r * s * 0.6), { f, s: st === 'none' ? undefined : INK, w: 1.1 }), c, color, { r: r * s + 9, ...opt });
}
/** small lit push button (rounded rect cap, slightly raised) */
export function ledBtn(U, u0, w0, u1, w1, color, opt = {}) {
  const c = U.p((u0 + u1) / 2, (w0 + w1) / 2, 3), pts = U.rrPts(u0, w0, u1, w1, 2.5, 2);
  U.add(U.poly(pts, { f: INK, s: INK, w: 2 }, 0));
  led(U, (f, st) => U.poly(pts, { f, s: st === 'none' ? undefined : INK, w: 1.3 }, 3) +
    (st === 'none' ? '' : U.ln(u0 + 2.5, w0 + 2.2, u1 - 2.5, w0 + 2.2, { s: mix(f, '#ffffff', 0.35), w: 1, o: 0.8 }, 3)),
    c, color, { r: Math.max(u1 - u0, w1 - w0) * U.s(u0, w0) * 0.5 + 10, ...opt });
}

// ------------------------------------------------------------------ button (play / cue)
export function button(U, u, w, { r = 19, name, color = P.ledGreen, icon = 'play', hb = 5 }) {
  const s = U.s(u, w);
  U.add(U.ci(u, w, r + 5, { f: C.panelLo, s: INK, w: 1.5 }) + U.ci(u, w, r + 2.2, { s: C.metalLo, w: 1.6 }));
  const draw = (lit) => {
    const [x0, y0] = U.p(u, w), [x1, y1] = U.p(u, w, hb), rx = r * s, ry0 = rx * U.q(u, w), ry1 = rx * U.q(u, w, hb);
    let g = `<path d="M${f1(x0 - rx)} ${f1(y0)}A${f1(rx)} ${f1(ry0)} 0 0 0 ${f1(x0 + rx)} ${f1(y0)}L${f1(x1 + rx)} ${f1(y1)}A${f1(rx)} ${f1(ry1)} 0 0 0 ${f1(x1 - rx)} ${f1(y1)}Z" ${A({ f: lit ? mix(color, INK, 0.45) : C.knob, s: INK, w: 1.8 })}/>`;
    g += Ell(x1, y1, rx, ry1, { f: lit ? mix(color, '#ffffff', 0.18) : '#2a2c37', s: INK, w: 1.8 });
    g += U.ci(u, w, r - 4, { s: lit ? hot(color) : unlit(color), w: lit ? 2.2 : 2 }, hb);
    const ic = lit ? C.white : mix(color, DARK, 0.45);
    if (icon === 'play') g += U.poly([[u - 6, w - 6], [u + 6, w - 6], [u, w + 7]], { f: ic, s: INK, w: 1 }, hb);
    else if (icon === 'cue') g += U.ci(u, w, 5.5, { f: ic, s: INK, w: 1 }, hb, 14);
    if (lit) g = Ell(x1, y1 + 1, rx * 1.25, ry1 * 1.5, { f: color, o: 0.8, x: 'filter="url(#glowM)"' }) + g;
    return g;
  };
  const pos = U.p(u, w, hb), R = r * s + 20;
  addPart(name, { svg: draw(false), on: draw(true), bbox: [pos[0] - R, pos[1] - R, pos[0] + R, pos[1] + R], origin: pos, position: pos, kind: 'button', fixed: true, far: pos[1] });
}

// ------------------------------------------------------------------ pad
export function pad(U, u, w, size, { name, color, hb = 6 }) {
  const h2 = size / 2, pts = U.rrPts(u - h2, w - h2, u + h2, w + h2, 5, 3), pin = U.rrPts(u - h2 + 5, w - h2 + 5, u + h2 - 5, w + h2 - 5, 3, 2);
  U.add(U.rr(u - h2 - 3, w - h2 - 3, u + h2 + 3, w + h2 + 3, 6, { f: C.seam, s: INK, w: 1.2 }));
  const draw = (lit) => {
    let g = U.poly(pts, { f: INK, s: INK, w: 2 }, 0.5);
    g += U.poly(pts, { f: lit ? color : '#3c3e4b', s: INK, w: 1.8 }, hb);
    g += U.poly(pin, { f: lit ? mix(color, '#ffffff', 0.38) : '#4a4d5c', s: lit ? hot(color) : '#5a5d6e', w: 1 }, hb);
    g += U.ln(u - h2 + 7, w + h2 - 4, u + h2 - 7, w + h2 - 4, { s: lit ? C.white : unlit(color), w: 2.2, o: lit ? 0.9 : 1 }, hb);
    if (lit) g = Grp(U.poly(pts, { f: color }, hb), 'filter="url(#glowM)" opacity="0.9"') + g;
    return g;
  };
  const pos = U.p(u, w, hb), R = size * U.s(u, w) * 0.75 + 16;
  addPart(name, { svg: draw(false), on: draw(true), bbox: [pos[0] - R, pos[1] - R, pos[0] + R, pos[1] + R], origin: pos, position: pos, kind: 'pad', fixed: true, far: pos[1] });
}

// ------------------------------------------------------------------ jog
export function jog(U, u, w, r, { name, hj = 13, ringName, ringColor = P.ledBlue, label = [P.ember, P.ice] }) {
  const s = U.s(u, w), [x0, y0] = U.p(u, w), [x1, y1] = U.p(u, w, hj);
  const q0 = U.q(u, w), q1 = U.q(u, w, hj), R = r * s, ry0 = R * q0, ry1 = R * q1;
  let g = U.ci(u, w, r + 22, { f: C.panelLo, s: INK, w: 1.8 }, 0, 56) + U.ci(u, w, r + 19, { s: C.panelHi, w: 1, o: 0.7 }, 0, 56);
  // ring light groove (analytic ellipse so the lit overlay fits exactly)
  const rr = (r + 11) * s;
  g += Ell(x0, y0, rr, rr * q0, { s: INK, w: 6.5 }) + Ell(x0, y0, rr, rr * q0, { s: unlit(ringColor), w: 3.4 });
  g += Ell(x0, y0 + 3, R * 1.02, ry0 * 1.04, { f: '#000', o: 0.55 });
  const wall = `M${f1(x0 - R)} ${f1(y0)}A${f1(R)} ${f1(ry0)} 0 0 0 ${f1(x0 + R)} ${f1(y0)}L${f1(x1 + R)} ${f1(y1)}A${f1(R)} ${f1(ry1)} 0 0 0 ${f1(x1 - R)} ${f1(y1)}Z`;
  g += `<path d="${wall}" ${A({ f: C.metalLo, s: INK, w: 2.4 })}/>`;
  for (let i = 1; i < 40; i++) {
    const t = (i / 40) * Math.PI, cx = Math.cos(t), sy = Math.sin(t);
    g += Ln([x0 - R * cx, y0 + ry0 * sy - 1.2], [x1 - R * cx, y1 + ry1 * sy + 1.2], { s: i % 2 ? INK : C.metal, w: i % 2 ? 1.1 : 0.9, o: i % 2 ? 0.8 : 0.7 });
  }
  g += Ln([x0 - R + 2, y0], [x1 - R + 2, y1], { s: P.emberGlow, w: 1.4, o: 0.7 }) + Ln([x0 + R - 2, y0], [x1 + R - 2, y1], { s: P.ice, w: 1.2, o: 0.6 });
  U.add(g);

  // platter top, authored as a true circle; the animator squashes the container by squashY
  let d = Cir(0, 0, R, { f: C.metal, s: INK, w: 3 });
  d += Cir(0, 0, R * 0.985, { s: C.metalHi, w: 1.2, o: 0.8 });
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * 2 * Math.PI, big = i % 4 === 0;
    d += Cir(Math.cos(a) * R * 0.92, Math.sin(a) * R * 0.92, big ? R * 0.028 : R * 0.016, { f: big ? C.white : INK });
  }
  d += Cir(0, 0, R * 0.85, { f: '#2c2e3a', s: INK, w: 2 });
  d += Cir(0, 0, R * 0.8, { f: '#14151b', s: INK, w: 1.2 });
  const sector = (a0, a1, r0, r1) => {
    const pt = (a, rad) => [Math.cos(a) * rad, Math.sin(a) * rad], n = 10, pts = [];
    for (let i = 0; i <= n; i++) pts.push(pt(lerp(a0, a1, i / n), r1));
    for (let i = n; i >= 0; i--) pts.push(pt(lerp(a0, a1, i / n), r0));
    return pts;
  };
  d += Pth(sector(-0.5, 0.25, R * 0.4, R * 0.78), { f: '#242631' }) + Pth(sector(Math.PI - 0.5, Math.PI + 0.25, R * 0.4, R * 0.78), { f: '#242631' });
  for (const k of [0.72, 0.64, 0.56, 0.48]) d += Cir(0, 0, R * k, { s: '#2e303d', w: 1 });
  d += Pth(sector(-Math.PI / 2 - 0.07, -Math.PI / 2 + 0.07, R * 0.42, R * 0.79), { f: P.brass, s: INK, w: 1.2 });
  d += Cir(Math.cos(0.9) * R * 0.62, Math.sin(0.9) * R * 0.62, R * 0.035, { f: C.white, s: INK, w: 1 });
  d += Cir(Math.cos(2.6) * R * 0.62, Math.sin(2.6) * R * 0.62, R * 0.035, { f: P.ember, s: INK, w: 1 });
  d += Cir(0, 0, R * 0.38, { f: label[0], s: INK, w: 2 });
  d += `<path d="M${f1(-R * 0.38)} 0A${f1(R * 0.38)} ${f1(R * 0.38)} 0 0 1 ${f1(R * 0.38)} 0Z" ${A({ f: label[1], s: INK, w: 1.4 })}/>`;
  d += Cir(0, 0, R * 0.2, { f: C.pale, s: INK, w: 1.4 }) + Ln([0, 0], [0, -R * 0.2], { s: INK, w: 2 }) + Cir(0, 0, R * 0.06, { f: C.metalLo, s: INK, w: 1 });
  addPart(name, { svg: d, bbox: [-R - 4, -R - 4, R + 4, R + 4], origin: [0, 0], position: [x1, y1], squashY: Math.round(q1 * 1000) / 1000, radius: Math.round(R * 10) / 10, kind: 'jog', far: y0 - ry0 });

  if (ringName) {
    const pad = rr + 30, clip = `M${f1(x0 - pad)} ${f1(y0 - pad)}h${f1(pad * 2)}v${f1(pad * 2)}h${f1(-pad * 2)}Z M${f1(x0 - R)} ${f1(y0)}A${f1(R)} ${f1(ry0)} 0 0 0 ${f1(x0 + R)} ${f1(y0)}L${f1(x1 + R)} ${f1(y1)}A${f1(R)} ${f1(ry1)} 0 0 0 ${f1(x1 - R)} ${f1(y1)}Z`;
    const id = `clip_${ringName}`;
    const lit = `<clipPath id="${id}"><path d="${clip}" clip-rule="evenodd"/></clipPath><g clip-path="url(#${id})">` +
      Grp(Ell(x0, y0, rr, rr * q0, { s: ringColor, w: 7 }), 'filter="url(#glowM)"') +
      Ell(x0, y0, rr, rr * q0, { s: ringColor, w: 3.6 }) + Ell(x0, y0, rr, rr * q0, { s: hot(ringColor), w: 1.5 }) + '</g>';
    addProp(ringName, { svg: lit, bbox: [x0 - pad, y0 - pad * 0.75, x0 + pad, y0 + pad * 0.75], origin: [x0, y0], position: [x0, y0], layer: 'booth', color: ringColor });
  }
}

// ------------------------------------------------------------------ screen
export function screen(U, u0, w0, u1, w1, { name, seed = 1, bars = 44, accent = P.ember, flip = false }) {
  U.add(U.rr(u0 - 7, w0 - 7, u1 + 7, w1 + 7, 6, { f: '#0d0e13', s: INK, w: 2 }) + U.rr(u0 - 4, w0 - 4, u1 + 4, w1 + 4, 4, { s: C.panelHi, w: 1, o: 0.6 }));
  U.add(U.rr(u0, w0, u1, w1, 3, { f: C.glass, s: INK, w: 1.2 }));
  const R = rng(seed), wm = lerp(w0, w1, 0.56), hh = (w1 - w0) * 0.34;
  const bg = U.rr(u0, w0, u1, w1, 3, { f: '#0e1c3f', s: INK, w: 1.2 });
  let g = U.rr(u0 + 2, w0 + 2, u1 - 2, lerp(w0, w1, 0.2), 1.5, { f: '#15295a' });
  // abstract UI blocks (no glyphs)
  for (let i = 0; i < 5; i++) { const a = lerp(u0 + 6, u1 - 6, i / 5), l = (u1 - u0) * (0.06 + R() * 0.08); g += U.rr(a, w0 + 4.5, a + l, lerp(w0, w1, 0.15), 1, { f: i === 1 ? accent : i === 3 ? P.brass : P.iceDeep }); }
  g += U.ln(u0 + 3, wm, u1 - 3, wm, { s: '#2a4b8f', w: 1 });
  let env = 0.5;
  for (let i = 0; i < bars; i++) {
    const t = (i + 0.5) / bars, u = lerp(u0 + 5, u1 - 5, t);
    env = clamp(env + (R() - 0.5) * 0.5, 0.15, 1);
    const kick = i % 4 === 0 ? 1 : 0.55 + R() * 0.3, a = hh * env * kick;
    const col = t < 0.42 ? P.ice : i % 4 === 0 ? accent : P.brass;
    g += U.ln(u, wm - a, u, wm + a * 0.8, { s: col, w: Math.max(1.6, ((u1 - u0) / bars) * 0.55 * U.s(u, wm)), cap: 'butt', o: t < 0.42 ? 0.75 : 1 });
  }
  const uh = lerp(u0, u1, 0.42);
  g += U.ln(uh, w0 + 3, uh, w1 - 3, { s: C.white, w: 1.8 });
  // mini overview strip
  const wo = lerp(w0, w1, 0.9);
  for (let i = 0; i < 30; i++) { const u = lerp(u0 + 5, u1 - 5, (i + 0.5) / 30); g += U.ln(u, wo - 1 - R() * 3, u, wo + 2, { s: i < 12 ? P.iceDeep : '#3b5fa8', w: 1.6, cap: 'butt' }); }
  U.add(Grp(g, 'opacity="0.2"')); // ghost image on the unlit glass
  U.add(U.poly([[lerp(u0, u1, 0.08), w0 + 2], [lerp(u0, u1, 0.26), w0 + 2], [lerp(u0, u1, 0.14), w1 - 2], [lerp(u0, u1, 0.02), w1 - 2]], { f: '#ffffff', o: 0.05 }));
  const cs = [U.p(u0, w0), U.p(u1, w0), U.p(u1, w1), U.p(u0, w1)];
  const glow = Grp(U.rr(u0, w0, u1, w1, 3, { f: '#3a6bd0' }), 'filter="url(#glowL)" opacity="0.55"');
  const c = U.p((u0 + u1) / 2, (w0 + w1) / 2);
  addProp(name, { svg: glow + bg + g, bbox: bboxOf(cs, 26), origin: c, position: c, layer: 'booth', color: '#3a6bd0' });
}

// ------------------------------------------------------------------ VU meter
export function vu(U, u, wPeak, wZero, { name, n = 10, width = 9 }) {
  const cols = (i) => (i >= n - 2 ? P.ledRed : i >= n - 4 ? P.ledAmber : P.ledGreen);
  const seg = (i) => { const a = lerp(wZero, wPeak, i / n), b = lerp(wZero, wPeak, (i + 0.72) / n); return [[u - width / 2, a], [u + width / 2, a], [u + width / 2, b], [u - width / 2, b]]; };
  U.add(U.rr(u - width / 2 - 3, Math.min(wPeak, wZero) - 3, u + width / 2 + 3, Math.max(wPeak, wZero) + 1, 2, { f: '#0b0c11', s: INK, w: 1.2 }));
  let lit = '', glow = '';
  const all = [];
  for (let i = 0; i < n; i++) {
    U.add(U.poly(seg(i), { f: unlit(cols(i)) }));
    glow += U.poly(seg(i), { f: cols(i) });
    lit += U.poly(seg(i), { f: mix(cols(i), '#ffffff', 0.3) });
    all.push(...seg(i).map(([a, b]) => U.p(a, b)));
  }
  const z = U.p(u, wZero), pk = U.p(u, wPeak);
  addProp(name, { svg: Grp(glow, 'filter="url(#glowS)" opacity="0.9"') + lit, bbox: bboxOf(all, 10), origin: z, position: z, layer: 'booth', segments: n, axis: [z, pk] });
}

// ------------------------------------------------------------------ keys
const BLACK_AFTER = [0, 1, 3, 4, 5]; // within an octave of 7 whites
export function keys(U, u0, u1, w0, w1, n, { name, downs = [1, 4, 6, 9] }) {
  const kw = (u1 - u0) / n, hw = 5, hbk = 11;
  U.add(U.rr(u0 - 5, w0 - 5, u1 + 5, w1 + 5, 4, { f: '#0c0d12', s: INK, w: 1.8 }));
  const wb = lerp(w0, w1, 0.4); // black keys cover the near 60% (hinge side is toward the camera)
  const draw = (down) => {
    let g = '';
    for (let i = 0; i < n; i++) {
      const a = u0 + kw * i + 0.6, b = u0 + kw * (i + 1) - 0.6, dn = i === down, dh = dn ? 1.2 : hw;
      // far end face of the key (toward the DJ) is hidden; draw top, then a thin shade at the hinge
      g += U.poly([[a, w0], [b, w0], [b, w1], [a, w1]], { f: dn ? '#d2cec2' : C.white, s: INK, w: 1.3 }, dh);
      g += U.poly([[a + 1, lerp(w0, w1, 0.82)], [b - 1, lerp(w0, w1, 0.82)], [b - 1, w1 - 1], [a + 1, w1 - 1]], { f: dn ? '#aaa69c' : P.teeShade, o: 0.9 }, dh);
    }
    for (let i = 0; i < n - 1; i++) {
      if (!BLACK_AFTER.includes(i % 7)) continue;
      const c = u0 + kw * (i + 1), a = c - kw * 0.3, b = c + kw * 0.3;
      g += U.poly([[a, wb], [b, wb], [b, w1], [a, w1]], { f: INK, s: INK, w: 1.6 }, hw);
      g += U.poly([[a, wb], [b, wb], [b, w1], [a, w1]], { f: INK, s: INK, w: 1.6 }, hw + hbk * 0.5);
      g += U.poly([[a + 0.8, wb + 1.5], [b - 0.8, wb + 1.5], [b - 0.8, w1 - 1], [a + 0.8, w1 - 1]], { f: '#23242d', s: INK, w: 1.3 }, hw + hbk);
      g += U.ln(a + 2, wb + 4, b - 2, wb + 4, { s: '#555869', w: 1.1 }, hw + hbk);
    }
    return g;
  };
  const cs = [U.p(u0, w0, hw + hbk), U.p(u1, w0, hw + hbk), U.p(u1, w1), U.p(u0, w1), U.p(u0, w0), U.p(u1, w0)];
  const wt = lerp(w0, w1, 0.2), pos = U.p((u0 + u1) / 2, wt, hw);
  const variants = {}, keyPositions = [];
  for (let i = 0; i < n; i++) keyPositions.push(U.p(u0 + kw * (i + 0.5), wt, hw).map((v) => Math.round(v * 10) / 10));
  downs.forEach((k) => { variants[`down${k}`] = draw(k); });
  addPart(name, { svg: draw(-1), variants, bbox: bboxOf(cs, 5), origin: pos, position: pos, kind: 'keys', fixed: true, keyPositions, far: pos[1] });
}

// ------------------------------------------------------------------ cables + jacks
export function cable(d, color = C.cableA, w = 5, { hi = true } = {}) {
  return `<path d="${d}" ${A({ s: INK, w: w + 3 })}/><path d="${d}" ${A({ s: color, w })}/>` +
    (hi ? `<path d="${d}" ${A({ s: mix(color, '#ffffff', 0.45), w: w * 0.28, o: 0.8, x: 'transform="translate(-0.8 -1)"' })}/>` : '');
}
/** plug at (x, y), pointing along `deg` (direction the tip points) */
export function plug(x, y, deg, { color = C.jack, len = 22, w = 9, tip = true } = {}) {
  let g = `<rect x="${f1(-len)}" y="${f1(-w / 2)}" width="${f1(len)}" height="${f1(w)}" rx="2.5" ${A({ f: color, s: INK, w: 1.8 })}/>`;
  g += `<rect x="${f1(-len)}" y="${f1(-w / 2)}" width="${f1(len * 0.34)}" height="${f1(w)}" rx="2" ${A({ f: mix(color, INK, 0.3), s: INK, w: 1.4 })}/>`;
  g += Ln([-len * 0.55, -w / 2 + 1.6], [-3, -w / 2 + 1.6], { s: C.white, w: 1.1, o: 0.8 });
  for (const k of [0.45, 0.58, 0.71]) g += Ln([-len * k, -w / 2 + 1], [-len * k, w / 2 - 1], { s: INK, w: 0.9, o: 0.6 });
  if (tip) g += `<rect x="0" y="${f1(-w * 0.3)}" width="${f1(len * 0.3)}" height="${f1(w * 0.6)}" rx="1.5" ${A({ f: C.metal, s: INK, w: 1.5 })}/>`;
  return Grp(g, `transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(deg)})"`);
}
/** round socket with a hex nut, on a vertical face (true circle) or on a panel (pass q for squash) */
export function socket(x, y, r, q = 1) {
  return Ell(x, y, r, r * q, { f: C.metalLo, s: INK, w: 1.6 }) + Ell(x, y, r * 0.68, r * 0.68 * q, { f: C.metal, s: INK, w: 1 }) + Ell(x, y, r * 0.36, r * 0.36 * q, { f: INK });
}
