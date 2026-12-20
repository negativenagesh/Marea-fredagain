// The rest of the train curving away on the viaduct, its sequencer windows, and the viaduct flipbook.
//
// Everything is placed along one track path: d = distance along the track in "carriage units"
// (0 near, at the right edge of the painting; larger = further away, toward the vanishing point
// at far screen-left) and v = height (0 roof line, 1 rail level, >1 down the piers).
import { INK, PALETTE } from '../style.mjs';
import { emit, rng, r1, clamp, mix, pts, poly } from './lib.mjs';

const VP = [40, 306], W = 2560, D0 = 3.2, Q = 0.8, VA = 12, VB = 183;
const K = (d) => 1 / (1 + d / D0);
const X = (d) => VP[0] + W * K(d) ** Q;
const pt = (d, v) => [X(d), VP[1] + K(d) * (VA + VB * v)];
const HAZE = '#1a1d4c';
const hz = (col, d, amt = 0.78) => mix(col, HAZE, clamp(1 - K(d) / 0.62) * amt);
const lw = (d, base = 3.2) => r1(Math.max(0.6, base * K(d) ** 0.8));

const edge = (d0, d1, v) => {
  const n = Math.max(2, Math.ceil(Math.abs(X(d0) - X(d1)) / 14) + 1);
  return Array.from({ length: n + 1 }, (_, i) => pt(d0 + ((d1 - d0) * i) / n, v));
};
const strip = (d0, d1, v0, v1) => [...edge(d0, d1, v0), ...edge(d1, d0, v1)];
const quad = (d0, d1, v0, v1) => [pt(d0, v0), pt(d1, v0), pt(d1, v1), pt(d0, v1)];

// ------------------------------------------------------------------ train
const CAR_LEN = 1.6, CAR_PITCH = 1.68, CAR_O = 0.5, CAR_FIRST = -1, CAR_LAST = 12;
const NAVY = '#1c2a58', NAVY_LO = '#141e44', ROOF = '#262f55', GLASS = '#0b112c';
const carSpan = (j) => [CAR_O + CAR_PITCH * j, CAR_O + CAR_PITCH * j + CAR_LEN];
const PANE_S = [0, 1, 2, 3, 4, 5].map((i) => 0.135 + i * 0.128);
const PANE_W = 0.086, PANE_V0 = 0.3, PANE_V1 = 0.565;
const paneQuad = (j, i, grow = 0) => {
  const [a] = carSpan(j);
  const d0 = a + PANE_S[i] * CAR_LEN, d1 = d0 + PANE_W * CAR_LEN;
  return quad(d0 - grow, d1 + grow, PANE_V0 - grow * 1.5, PANE_V1 + grow * 1.5);
};

function carriage(j) {
  const [a, b] = carSpan(j), m = (a + b) / 2;
  const c = (col, amt) => hz(col, m, amt);
  const o = [];
  const w = lw(m);
  // gangway to the next carriage
  o.push(`<path d="${poly(strip(b - 0.02, b + CAR_PITCH - CAR_LEN + 0.02, 0.2, 0.84), true)}" fill="${c('#0b0e22')}"/>`);
  // underframe + bogies
  o.push(`<path d="${poly(strip(a + 0.04, b - 0.04, 0.8, 0.93), true)}" fill="${c('#0c0f24')}"/>`);
  for (const s of [0.1, 0.76]) {
    const d0 = a + s * CAR_LEN;
    o.push(`<path d="${poly(strip(d0, d0 + 0.14 * CAR_LEN, 0.86, 0.985), true)}" fill="${c('#090b1c')}"/>`);
    for (const ws of [0.03, 0.11]) {
      const [x, y] = pt(d0 + ws * CAR_LEN, 0.925), rr = 0.07 * VB * K(d0);
      if (rr > 2.2) o.push(`<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rr * 0.8)}" ry="${r1(rr)}" fill="${c('#151a36')}" stroke="${INK}" stroke-width="${r1(w * 0.5)}"/>`);
    }
  }
  // body
  o.push(`<path d="${poly(strip(a, b, 0.08, 0.82), true)}" fill="${c(NAVY)}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`);
  o.push(`<path d="${poly(strip(a, b, 0.63, 0.82), true)}" fill="${c(NAVY_LO)}"/>`);
  // window band, slightly lighter panel behind the panes
  o.push(`<path d="${poly(strip(a + 0.03, b - 0.03, 0.26, 0.6), true)}" fill="${c(mix(NAVY, '#2d3d78', 0.6))}"/>`);
  // roof (curved cap, ice rim from the planet light)
  const roof = [...edge(a + 0.05, b - 0.05, 0), ...edge(b, a, 0.125)];
  o.push(`<path d="${poly(roof, true)}" fill="${c(ROOF)}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`);
  o.push(`<path d="${poly(edge(a + 0.09, b - 0.09, 0.03))}" fill="none" stroke="${c('#7f9fd0', 0.5)}" stroke-width="${r1(w * 0.55)}" stroke-linecap="round"/>`);
  // roof vents
  if (K(m) > 0.2) for (const s of [0.22, 0.5, 0.78]) {
    const d0 = a + s * CAR_LEN;
    o.push(`<path d="${poly(quad(d0, d0 + 0.06, -0.055, 0.0), true)}" fill="${c(ROOF)}" stroke="${INK}" stroke-width="${r1(w * 0.6)}" stroke-linejoin="round"/>`);
  }
  // brass trim
  const brass = c(PALETTE.brassDark, 0.6), brassHi = c(PALETTE.brass, 0.6);
  o.push(`<path d="${poly(edge(a + 0.01, b - 0.01, 0.135))}" fill="none" stroke="${brass}" stroke-width="${r1(w * 0.7)}"/>`);
  o.push(`<path d="${poly(edge(a + 0.01, b - 0.01, 0.235))}" fill="none" stroke="${brassHi}" stroke-width="${r1(w * 0.55)}"/>`);
  o.push(`<path d="${poly(edge(a + 0.01, b - 0.01, 0.63))}" fill="none" stroke="${brass}" stroke-width="${r1(w * 0.8)}"/>`);
  o.push(`<path d="${poly(edge(a + 0.01, b - 0.01, 0.8))}" fill="none" stroke="${c('#0c1030')}" stroke-width="${r1(w * 0.6)}"/>`);
  // doors at both ends
  for (const s of [0.035, 0.915]) {
    const d0 = a + s * CAR_LEN, d1 = d0 + 0.05 * CAR_LEN;
    o.push(`<path d="${poly(quad(d0, d1, 0.22, 0.8), true)}" fill="${c(NAVY_LO)}" stroke="${INK}" stroke-width="${r1(w * 0.5)}" stroke-linejoin="round"/>`);
    o.push(`<path d="${poly(quad(d0 + 0.014, d1 - 0.014, 0.3, 0.5), true)}" fill="${c(GLASS)}"/>`);
  }
  // panes: unlit glass for the sequencer carriages, a baked dim glow for the tiny far ones
  for (let i = 0; i < 6; i++) {
    const q = paneQuad(j, i);
    if (j <= 7) {
      o.push(`<path d="${poly(q, true)}" fill="${c(GLASS)}" stroke="${INK}" stroke-width="${r1(w * 0.55)}" stroke-linejoin="round"/>`);
      if (K(m) > 0.3) o.push(`<path d="M${pts([[q[0][0] * 0.3 + q[1][0] * 0.7, q[0][1] + 2], [q[3][0] * 0.55 + q[2][0] * 0.45, q[3][1] - 2]])}" stroke="${c('#34457e')}" stroke-width="${r1(w * 0.8)}" fill="none"/>`);
    } else {
      o.push(`<path d="${poly(q, true)}" fill="${hz('#e0a85c', m, 0.45)}" opacity="${(i + j) % 3 === 0 ? 0.35 : 0.85}"/>`);
    }
  }
  return o.join('');
}

function litWindow(panes, id) {
  const all = panes.flat();
  const ys = all.map((p) => p[1]), xs = all.map((p) => p[0]);
  const y0 = Math.min(...ys), y1 = Math.max(...ys), x0 = Math.min(...xs), x1 = Math.max(...xs);
  const h = y1 - y0, blur = Math.max(1.5, h * 0.3);
  const pad = blur * 3.2 + 2;
  const defs = `<linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${r1(y0)}" y2="${r1(y1)}"><stop offset="0" stop-color="#fff3cf"/><stop offset="0.55" stop-color="#ffd27a"/><stop offset="1" stop-color="#ffab52"/></linearGradient>
    <filter id="${id}b" filterUnits="userSpaceOnUse" x="${r1(x0 - pad)}" y="${r1(y0 - pad)}" width="${r1(x1 - x0 + 2 * pad)}" height="${r1(h + 2 * pad)}"><feGaussianBlur stdDeviation="${r1(blur)}"/></filter>`;
  const body = panes.map((q) => {
    const wq = q[1][0] - q[0][0];
    // curtains: two flat warm triangles in the top corners
    const cur = h > 12
      ? `<path d="M${pts([q[0], [q[0][0] + wq * 0.34, q[0][1] + (q[1][1] - q[0][1]) * 0.34], [q[0][0], q[0][1] + h * 0.62]])}Z" fill="#e8893e" opacity="0.85"/>
         <path d="M${pts([q[1], [q[1][0] - wq * 0.34, q[1][1] - (q[1][1] - q[0][1]) * 0.34], [q[1][0], q[1][1] + h * 0.62]])}Z" fill="#e8893e" opacity="0.85"/>`
      : '';
    return `<path d="${poly(q, true)}" fill="#ff9a4a" opacity="0.75" filter="url(#${id}b)"/>
      <path d="${poly(q, true)}" fill="url(#${id}g)" stroke="#5a2a12" stroke-width="${r1(Math.max(0.6, h * 0.05))}" stroke-linejoin="round"/>${cur}`;
  }).join('');
  return { defs, body, box: [Math.floor(x0 - pad), Math.floor(y0 - pad), Math.ceil(x1 - x0 + 2 * pad) + 1, Math.ceil(h + 2 * pad) + 1] };
}

export async function buildTrain() {
  const P = 0.25;
  const cars = [];
  for (let j = CAR_LAST; j >= CAR_FIRST; j--) cars.push(carriage(j));
  // tail lamp housing on the last carriage
  const [, tb] = carSpan(CAR_LAST);
  const tail = pt(tb + 0.02, 0.66);
  cars.push(`<circle cx="${r1(tail[0])}" cy="${r1(tail[1])}" r="1.8" fill="#ff6a4a"/>`);
  await emit('train_far', { body: cars.join(''), box: [460, 280, 2140, 250], layer: 'train', z: 0, scale: 1.8, parallax: P });
  await emit('tail_lamp', {
    defs: `<radialGradient id="t"><stop offset="0" stop-color="#ffd0b0"/><stop offset="0.2" stop-color="#ff5a3a" stop-opacity="0.9"/><stop offset="1" stop-color="#ff3b30" stop-opacity="0"/></radialGradient>`,
    body: `<circle cx="${r1(tail[0])}" cy="${r1(tail[1])}" r="16" fill="url(#t)"/>`,
    box: [Math.floor(tail[0]) - 18, Math.floor(tail[1]) - 18, 36, 36], layer: 'train', z: 2, scale: 2, parallax: P, blend: 'add', trim: false, pivot: tail,
  });
  // sequencer windows: 6 single panes on carriages 0..3, two triple-pane groups on carriages 4..7
  const wins = [];
  for (let j = 0; j <= 7; j++) {
    if (j <= 3) for (let i = 0; i < 6; i++) wins.push([paneQuad(j, i)]);
    else { wins.push([0, 1, 2].map((i) => paneQuad(j, i))); wins.push([3, 4, 5].map((i) => paneQuad(j, i))); }
  }
  const cx = (g) => g.flat().reduce((s, p) => s + p[0], 0) / (g.length * 4);
  wins.sort((g1, g2) => cx(g1) - cx(g2));
  for (let n = 0; n < wins.length; n++) {
    const name = `win_${String(n).padStart(2, '0')}`;
    const { defs, body, box } = litWindow(wins[n], name);
    const g = wins[n].flat();
    const c = [cx(wins[n]), g.reduce((s, p) => s + p[1], 0) / g.length];
    await emit(name, { defs, body, box, layer: 'train', z: 1, scale: 2, parallax: P, pivot: c, extra: { group: 'win', step: n } });
  }
  return wins.length;
}

// ------------------------------------------------------------------ viaduct
const STONE = '#2c3158', STONE_SH = '#181b38', STONE_HI = '#414878', IRON = '#1a1d38';
const BAY = 1.2, HW = 0.17, V_DECK = 1.14, V_CROWN = 1.3, V_SPRING = 2.25, V_BOT = 5.6;
export const VIADUCT_FRAMES = 8;

function opening(da, db, shift) {
  const dL = da + HW - shift, dR = db - HW - shift, dc = (dL + dR) / 2, hw = (dR - dL) / 2;
  const p = [pt(dR, V_BOT), pt(dR, V_SPRING)];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * i) / n;
    p.push(pt(dc + hw * Math.cos(a), V_SPRING - (V_SPRING - V_CROWN) * Math.sin(a)));
  }
  p.push(pt(dL, V_BOT));
  return p;
}

function viaduct(phase) {
  const defs = [], out = [];
  const rnd = rng(5);
  const D_FAR = 64;
  for (let b = Math.ceil(D_FAR / BAY); b >= -2; b--) {
    const da = (b + phase) * BAY - 1.6, db = da + BAY, dm = (da + db) / 2;
    if (K(da) > 2.2 || da <= -D0 * 0.6) continue;
    const k = K(dm), c = (col, amt) => hz(col, dm, amt), w = lw(dm, 3);
    const id = `b${b}`;
    const yA = pt(dm, 2.7)[1], yB = pt(dm, V_BOT - 0.2)[1];
    defs.push(`<linearGradient id="g${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${r1(yA)}" y2="${r1(yB)}"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
      <mask id="m${id}" maskUnits="userSpaceOnUse" x="-400" y="250" width="3100" height="700"><rect x="-400" y="250" width="3100" height="700" fill="url(#g${id})"/></mask>`);
    const O = opening(da, db, 0), shift = Math.min(0.1 + 0.022 * Math.max(0, dm), 0.42), Os = opening(da, db, shift);
    defs.push(`<clipPath id="c${id}"><path d="${poly(O, true)}"/></clipPath>`);
    const wall = [...edge(da - 0.01, db + 0.01, V_DECK), pt(db + 0.01, V_BOT), pt(da - 0.01, V_BOT)];
    const g = [];
    // stone wall with the arch cut out
    g.push(`<path fill-rule="evenodd" d="${poly(wall, true)} ${poly(O, true)}" fill="${c(STONE)}"/>`);
    if (k > 0.1) {
      // string course under the girder and impost band at the springing
      g.push(`<path d="${poly(strip(da - 0.01, db + 0.01, V_DECK, V_DECK + 0.07), true)}" fill="${c(STONE_HI)}"/>`);
      for (const dp of [da, db]) {
        g.push(`<path d="${poly(quad(dp - HW - 0.012, dp + HW + 0.012, V_SPRING - 0.05, V_SPRING + 0.05), true)}" fill="${c(STONE_HI)}" clip-path="url(#w${id})"/>`);
      }
    }
    // pier side face seen through the arch (two-tone depth)
    g.push(`<g clip-path="url(#c${id})"><path fill-rule="evenodd" d="M-400,250H2700V950H-400Z ${poly(Os, true)}" fill="${c(STONE_SH)}"/>
      <path d="${poly(Os, true)}" fill="none" stroke="${INK}" stroke-width="${r1(w * 0.6)}"/></g>`);
    g.push(`<path d="${poly(O)}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`);
    if (k > 0.22) {
      // voussoirs round the arch, a few course lines on the pier
      const dL = da + HW, dR = db - HW, dc = (dL + dR) / 2, hw = (dR - dL) / 2;
      for (let i = 1; i < 10; i++) {
        const a = (Math.PI * i) / 10;
        const p0 = pt(dc + hw * Math.cos(a), V_SPRING - (V_SPRING - V_CROWN) * Math.sin(a));
        const p1 = pt(dc + (hw + 0.055) * Math.cos(a), V_SPRING - (V_SPRING - V_CROWN + 0.09) * Math.sin(a));
        g.push(`<path d="M${pts([p0, p1])}" stroke="${INK}" stroke-opacity="0.7" stroke-width="${r1(w * 0.45)}"/>`);
      }
      for (let i = 0; i < 5; i++) {
        const v = V_SPRING + 0.25 + i * 0.42 + rnd() * 0.1, s0 = rnd.range(-0.8, 0.2), s1 = s0 + rnd.range(0.3, 0.7);
        g.push(`<path d="M${pts([pt(db + HW * s0, v), pt(db + HW * Math.min(s1, 0.9), v)])}" stroke="${c(STONE_SH)}" stroke-width="${r1(w * 0.55)}" stroke-linecap="round"/>`);
      }
      // lit edge on the pier's left side (ember bloom is low right, the cool planet light comes from the left)
      g.push(`<path d="M${pts([pt(db + HW - 0.02, V_SPRING + 0.08), pt(db + HW - 0.02, V_BOT)])}" stroke="${c(STONE_HI)}" stroke-width="${r1(w * 0.8)}"/>`);
    }
    // iron lattice girder carrying the track
    g.push(`<path d="${poly(strip(da - 0.01, db + 0.01, 0.99, V_DECK), true)}" fill="${c(IRON)}"/>`);
    if (k > 0.16) {
      const n = 6, lat = [];
      for (let i = 0; i < n; i++) {
        const d0 = da + (BAY * i) / n, d1 = d0 + BAY / n;
        lat.push(`M${pts([pt(d0, 1.0), pt(d1, V_DECK)])}M${pts([pt(d0, V_DECK), pt(d1, 1.0)])}`);
      }
      g.push(`<path d="${lat.join('')}" stroke="${c('#3a4072')}" stroke-width="${r1(w * 0.5)}" fill="none"/>`);
      // low iron handrail on the near side of the deck
      const posts = [];
      for (let i = 0; i < 4; i++) { const d0 = da + (BAY * i) / 4; posts.push(`M${pts([pt(d0, 0.9), pt(d0, 1.0)])}`); }
      g.push(`<path d="${posts.join('')}${poly(edge(da, db + 0.01, 0.9))}" stroke="${c('#2b3060')}" stroke-width="${r1(w * 0.45)}" fill="none"/>`);
    }
    g.push(`<path d="${poly(edge(da - 0.01, db + 0.01, 0.99))}" stroke="${INK}" stroke-width="${r1(w * 0.8)}" fill="none"/>`);
    g.push(`<path d="${poly(edge(da - 0.01, db + 0.01, V_DECK))}" stroke="${INK}" stroke-width="${r1(w * 0.8)}" fill="none"/>`);
    g.push(`<path d="${poly(edge(da - 0.01, db + 0.01, 1.005))}" stroke="${c('#5f6fae', 0.6)}" stroke-width="${r1(w * 0.4)}" fill="none" transform="translate(0 ${r1(w * 0.7)})"/>`);
    defs.push(`<clipPath id="w${id}"><path clip-rule="evenodd" d="${poly(wall, true)} ${poly(O, true)}"/></clipPath>`);
    out.push(`<g mask="url(#m${id})">${g.join('')}</g>`);
  }
  // beyond the last drawn bay: a thin wedge running into the vanishing point
  const far = [...edge(D_FAR - 1, 900, 0.99), [VP[0] + 20, VP[1]], ...edge(900, D_FAR - 1, 2.2)];
  const wedge = `<path d="${poly(far, true)}" fill="${hz(STONE, 200)}"/>`;
  defs.push(`<linearGradient id="fadeX" gradientUnits="userSpaceOnUse" x1="90" x2="520" y1="0" y2="0"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient>
    <linearGradient id="fadeY" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="700" y2="880"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
    <mask id="mx" maskUnits="userSpaceOnUse" x="-400" y="250" width="3100" height="700"><rect x="-400" y="250" width="3100" height="700" fill="url(#fadeX)"/></mask>
    <mask id="my" maskUnits="userSpaceOnUse" x="-400" y="250" width="3100" height="700"><rect x="-400" y="250" width="3100" height="700" fill="url(#fadeY)"/></mask>`);
  return { defs: defs.join(''), body: `<g mask="url(#my)"><g mask="url(#mx)">${wedge}${out.join('')}</g></g>` };
}

export async function buildViaduct() {
  for (let f = 0; f < VIADUCT_FRAMES; f++) {
    const { defs, body } = viaduct(f / VIADUCT_FRAMES);
    await emit(f === 0 ? 'viaduct' : `viaduct_f${f}`, {
      defs, body, box: [-340, 280, 2940, 610], layer: 'viaduct', z: f, scale: 1.3, parallax: 0.25, trim: false,
      extra: { group: 'viaduct', frame: f, frames: VIADUCT_FRAMES, visible: f === 0 },
    });
  }
}
