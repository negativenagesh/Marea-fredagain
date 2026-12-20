// Our carriage: the iron-and-brass truss canopy over the booth, the tube lights clamped to it,
// and the riveted roof floor with its brass railing and open hatch.
import { INK, PALETTE, LINE } from '../style.mjs';
import { emit, rng, r1, mix, pts, poly, memberClass, lerp } from './lib.mjs';

// ------------------------------------------------------------------ canopy geometry
// A fan of rafters converging on a hub above the frame, tied by concentric bowed rings.
// CP(s, t): s = 0 at the hub .. 1 at the eave ring; t = -1 .. 1 across the frame (posts at t = +-1).
const HUB = [960, -170];
const EAVE = (t) => [960 + 920 * t, 150 + 180 * t * t];
export const CP = (s, t) => {
  const e = EAVE(t);
  return [HUB[0] + s * (e[0] - HUB[0]) + 46 * t * Math.sin(Math.PI * Math.min(s, 1)), HUB[1] + s * (e[1] - HUB[1])];
};
const T_END = 1.13;
const ringPts = (s, t0 = -T_END, t1 = T_END, n = 72) => Array.from({ length: n + 1 }, (_, i) => CP(s, lerp(t0, t1, i / n)));
const rafterPts = (t, s0, s1, n = 16) => Array.from({ length: n + 1 }, (_, i) => CP(lerp(s0, s1, i / n), t));

const IRON = '#2a2740', IRON_SH = '#17162a', IRON_HI = '#7d4344', IRON_COOL = '#3d4470';
const BRASS = '#a27a30', BRASS_HI = '#e2b352', BRASS_SH = '#5e4520';
const OUT = LINE.outer * 0.5;

function lattice(cls, sA, sB, t0, t1, step, wChord, wWeb) {
  const zig = [];
  let flip = false;
  for (let t = t0; t <= t1 + 1e-6; t += step / 2) { zig.push(CP(flip ? sB : sA, t)); flip = !flip; }
  cls.add(poly(zig), wWeb, IRON, { o: OUT * 0.75 });
  cls.add(poly(ringPts(sB, t0, t1)), wChord, IRON, { hi: IRON_HI, sh: IRON_SH });
  cls.add(poly(ringPts(sA, t0, t1)), wChord, IRON, { hi: IRON_HI, sh: IRON_SH });
}

function rivets(list, r = 1.7, col = BRASS, op = 0.75) {
  return `<g fill="${col}" opacity="${op}">${list.map((p) => `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="${r}"/>`).join('')}</g>`;
}

function gusset(p, r, brass = false) {
  const f = brass ? BRASS : IRON, hi = brass ? BRASS_HI : IRON_HI, sh = brass ? BRASS_SH : IRON_SH;
  const dots = [0, 1, 2, 3, 4, 5].map((i) => [p[0] + Math.cos(i * 1.047 + 0.5) * r * 0.62, p[1] + Math.sin(i * 1.047 + 0.5) * r * 0.62]);
  return `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="${r}" fill="${f}" stroke="${INK}" stroke-width="${OUT * 1.6}"/>
    <path d="M${r1(p[0] - r * 0.78)},${r1(p[1] + r * 0.2)} A${r * 0.8},${r * 0.8} 0 0 0 ${r1(p[0] + r * 0.2)},${r1(p[1] + r * 0.78)}" fill="none" stroke="${hi}" stroke-width="${r1(r * 0.22)}" stroke-linecap="round"/>
    <path d="M${r1(p[0] + r * 0.78)},${r1(p[1] - r * 0.2)} A${r * 0.8},${r * 0.8} 0 0 0 ${r1(p[0] - r * 0.2)},${r1(p[1] - r * 0.78)}" fill="none" stroke="${sh}" stroke-width="${r1(r * 0.2)}" stroke-linecap="round"/>
    ${rivets(dots, r * 0.13, brass ? BRASS_SH : BRASS, 0.9)}`;
}

const POST_BASE_Y = 752;
const postX = (sg, y) => {
  // fisheye: posts bow outward in the middle
  const top = EAVE(sg), u = (y - top[1]) / (POST_BASE_Y - top[1]);
  return top[0] + sg * 34 * Math.sin(Math.PI * Math.min(Math.max(u, 0), 1));
};

function canopySvg() {
  const S1 = 1.0, S1B = 0.925, S2 = 0.7, S2B = 0.652, S3 = 0.44, S4 = 0.2;
  const RAFT = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
  const rods = memberClass({ ink: INK, outline: OUT * 0.7 });
  const inner = memberClass({ ink: INK, outline: OUT });
  const raft = memberClass({ ink: INK, outline: OUT });
  const eave = memberClass({ ink: INK, outline: OUT });
  const post = memberClass({ ink: INK, outline: OUT });
  const extra = [];

  // diagonal tie rods, alternating direction, mirrored about the centre
  for (let i = 0; i < RAFT.length - 1; i++) {
    const a = RAFT[i], b = RAFT[i + 1], left = (a + b) / 2 < 0;
    const [p, q] = left ? [a, b] : [b, a];
    rods.add(poly([CP(S2, q), CP(S1B, p)]), 4.5, IRON, { hi: IRON_HI });
    rods.add(poly([CP(S3, p), CP(S2B, q)]), 4, IRON);
    // ring where rods meet the rafters, a small Victorian flourish
    extra.push(`<circle cx="${r1((CP(S2, q)[0] + CP(S1B, p)[0]) / 2)}" cy="${r1((CP(S2, q)[1] + CP(S1B, p)[1]) / 2)}" r="6.5" fill="none" stroke="${INK}" stroke-width="${4 + OUT * 1.4}"/><circle cx="${r1((CP(S2, q)[0] + CP(S1B, p)[0]) / 2)}" cy="${r1((CP(S2, q)[1] + CP(S1B, p)[1]) / 2)}" r="6.5" fill="none" stroke="${BRASS}" stroke-width="3"/>`);
  }
  // overhang bays
  for (const sg of [-1, 1]) {
    rods.add(poly([CP(S2, sg * T_END), CP(S1B, sg)]), 4, IRON);
  }

  // inner rings
  inner.add(poly(ringPts(S4)), 7, IRON, { hi: IRON_HI, sh: IRON_SH });
  inner.add(poly(ringPts(S3)), 9, IRON, { hi: IRON_HI, sh: IRON_SH });
  lattice(inner, S2, S2B, -T_END, T_END, 0.09, 7.5, 3.6);

  // rafters
  for (const t of RAFT) {
    const main = Math.abs(t) === 1;
    raft.add(poly(rafterPts(t, 0.02, 1.0)), main ? 17 : 11.5, IRON, { hi: IRON_HI, sh: IRON_SH, hiDir: t > 0 ? [-0.24, 0.16] : [-0.24, -0.1] });
  }
  for (const sg of [-1, 1]) raft.add(poly(rafterPts(sg * T_END, 0.02, 1.0)), 9, IRON, { hi: IRON_HI, sh: IRON_SH });

  // eave: the heavy lattice ring with a brass strip under it
  lattice(eave, S1, S1B, -T_END, T_END, 0.0625, 10, 4.2);
  eave.raw(`<path d="${poly(ringPts(S1 + 0.012))}" stroke="${BRASS}" stroke-width="3.2" transform="translate(0 3)"/>`);
  eave.raw(`<path d="${poly(ringPts(S1 + 0.012, -T_END, -0.02))}" stroke="${BRASS_HI}" stroke-width="1.3" transform="translate(0 2.2)" stroke-dasharray="70 26"/>`);
  eave.raw(`<path d="${poly(ringPts(S1 + 0.012, 0.02, T_END))}" stroke="${BRASS_HI}" stroke-width="1.3" transform="translate(0 2.2)" stroke-dasharray="50 34"/>`);

  // rivets along rafters and gussets at the joints
  const rv = [];
  for (const t of RAFT) for (let s = 0.08; s < 0.99; s += 0.03) if (Math.abs(s - S2) > 0.03 && Math.abs(s - S3) > 0.02) rv.push(CP(s, t));
  const gus = [];
  for (const t of RAFT) {
    gus.push(gusset(CP((S1 + S1B) / 2, t), Math.abs(t) === 1 ? 19 : 15, true));
    gus.push(gusset(CP((S2 + S2B) / 2, t), 12));
    gus.push(gusset(CP(S3, t), 8));
  }
  for (const sg of [-1, 1]) gus.push(gusset(CP((S1 + S1B) / 2, sg * T_END), 11, true));

  // posts: lattice columns that bow outward, on iron plinths; brackets with ring infill
  const deco = [];
  for (const sg of [-1, 1]) {
    const top = EAVE(sg);
    const col = (off) => Array.from({ length: 21 }, (_, i) => { const y = lerp(top[1] - 6, POST_BASE_Y, i / 20); return [postX(sg, y) + off, y]; });
    const zig = [];
    for (let y = top[1] + 8, f = 0; y < POST_BASE_Y - 6; y += 23, f ^= 1) zig.push([postX(sg, y) + (f ? 13 : -13), y]);
    post.add(poly(zig), 4, IRON, { o: OUT * 0.75 });
    post.add(poly(col(-14)), 8.5, IRON, { hi: IRON_HI, sh: IRON_SH });
    post.add(poly(col(14)), 8.5, IRON, { hi: IRON_HI, sh: IRON_SH });
    // inner knee bracket (arch-like), with a strut and two rings in the spandrel
    const A = [postX(sg, 520) - sg * 14, 520], B = CP(S1, sg * 0.77);
    const arc = `M${pts([A])} C${r1(A[0])},${r1(A[1] - 130)} ${r1(B[0] + sg * 110)},${r1(B[1] + 26)} ${pts([B])}`;
    post.add(arc, 8, IRON, { hi: IRON_HI, sh: IRON_SH });
    const c1 = [top[0] - sg * 58, top[1] + 46];
    const c2 = [top[0] - sg * 118, top[1] + 8];
    const c3 = [top[0] - sg * 34, top[1] + 112];
    for (const [c, r] of [[c1, 27], [c2, 13], [c3, 13]]) {
      deco.push(`<circle cx="${r1(c[0])}" cy="${r1(c[1])}" r="${r}" fill="none" stroke="${INK}" stroke-width="${6 + 2 * OUT}"/><circle cx="${r1(c[0])}" cy="${r1(c[1])}" r="${r}" fill="none" stroke="${IRON}" stroke-width="6"/>
        <path d="M${r1(c[0] - r)},${r1(c[1] + 2)} A${r},${r} 0 0 0 ${r1(c[0] + 2)},${r1(c[1] + r)}" fill="none" stroke="${IRON_HI}" stroke-width="1.8" transform="translate(-1.2 1.2)"/>`);
    }
    // outer bracket under the overhang
    const A2 = [postX(sg, 420) + sg * 14, 420], B2 = CP(S1, sg * T_END);
    post.add(`M${pts([A2])} Q${r1(A2[0] + sg * 8)},${r1(B2[1] + 24)} ${pts([B2])}`, 6.5, IRON, { hi: IRON_HI });
    // plinth and collar
    const bx = postX(sg, POST_BASE_Y);
    deco.push(`<path d="M${bx - 30},${POST_BASE_Y - 4} h60 l8,30 h-76Z" fill="${IRON}" stroke="${INK}" stroke-width="${OUT * 2}" stroke-linejoin="round"/>
      <path d="M${bx - 30},${POST_BASE_Y + 2} h60" stroke="${BRASS}" stroke-width="3"/><path d="M${bx - 34},${POST_BASE_Y + 18} h10" stroke="${IRON_HI}" stroke-width="2.4"/>
      <rect x="${top[0] - 24}" y="${top[1] + 10}" width="48" height="11" rx="3" fill="${BRASS}" stroke="${INK}" stroke-width="${OUT * 1.6}"/>
      <path d="M${top[0] - 19},${top[1] + 17.5} h18" stroke="${BRASS_HI}" stroke-width="2" stroke-linecap="round"/>`);
  }

  // hub boss with a finial
  const hub = `<path d="M${HUB[0] - 7},${HUB[1] - 20} L${HUB[0]},${HUB[1] - 62} L${HUB[0] + 7},${HUB[1] - 20}Z" fill="${BRASS}" stroke="${INK}" stroke-width="${OUT * 2}" stroke-linejoin="round"/>
    <circle cx="${HUB[0]}" cy="${HUB[1] - 66}" r="7" fill="${BRASS_HI}" stroke="${INK}" stroke-width="${OUT * 1.6}"/>
    ${gusset(HUB, 30, true)}<circle cx="${HUB[0]}" cy="${HUB[1]}" r="11" fill="${IRON}" stroke="${INK}" stroke-width="${OUT * 1.6}"/>`;

  return `${rods.svg()}${extra.join('')}${inner.svg()}${raft.svg()}${rivets(rv, 1.5, BRASS, 0.55)}${eave.svg()}${post.svg()}${deco.join('')}${gus.join('')}${hub}`;
}

export async function buildCanopy() {
  const body = canopySvg();
  // split at the centre line so each half stays under 4096 px at 2x
  await emit('canopy_L', { body, box: [-130, -250, 1090, 1050], layer: 'train', z: 20, scale: 2, parallax: 1 });
  await emit('canopy_R', { body, box: [960, -250, 1090, 1050], layer: 'train', z: 20, scale: 2, parallax: 1 });
}

// ------------------------------------------------------------------ tube lights
const TUBES = [
  { x: 250, y0: 72, y1: 400, kind: 'ember' },
  { x: 560, y0: 60, y1: 388, kind: 'ember' },
  { x: 1180, y0: 78, y1: 400, kind: 'ember' },
  { x: 1420, y0: 60, y1: 384, kind: 'ember' },
  { x: 1700, y0: 70, y1: 400, kind: 'ember' },
  { x: 1820, y0: 96, y1: 396, kind: 'ice' },
];
const TUBE_COL = {
  ember: { glass: '#3a1c22', glassHi: '#6a2c2c', edge: PALETTE.emberGlow, mid: '#ffb38f', hot: '#fff4e6', glow: '#ff5a3c', glow2: '#ff3b30' },
  ice: { glass: '#1c2f3e', glassHi: '#2f5568', edge: '#7fd6ee', mid: '#c9f1f7', hot: '#ffffff', glow: '#4fc3ea', glow2: '#3aa0ff' },
};
const TW = 16;

function clampYs(x) {
  const ys = [];
  const t1 = (x - 960) / 920;
  ys.push(150 + 180 * t1 * t1 - 12);
  const t2 = (x - 960) / (0.676 * 920 + 46 * Math.sin(Math.PI * 0.676));
  if (Math.abs(t2) <= T_END) ys.push(CP(0.676, t2)[1]);
  return ys;
}

export async function buildTubes() {
  for (let i = 0; i < TUBES.length; i++) {
    const { x, y0, y1, kind } = TUBES[i], c = TUBE_COL[kind];
    const piv = [x, y0];
    const cl = clampYs(x).filter((y) => y > y0 + 14 && y < y1 - 14);
    const clamps = cl.map((y) => `<rect x="${x - 19}" y="${r1(y - 8)}" width="38" height="16" rx="3" fill="${IRON}" stroke="${INK}" stroke-width="${OUT * 1.7}"/>
      <path d="M${x - 15},${r1(y + 4)} h10" stroke="${IRON_HI}" stroke-width="2" stroke-linecap="round"/>
      <circle cx="${x - 13}" cy="${r1(y - 2)}" r="1.8" fill="${BRASS_HI}"/><circle cx="${x + 13}" cy="${r1(y - 2)}" r="1.8" fill="${BRASS_HI}"/>`).join('');
    const cap = (y, flip) => `<rect x="${x - 12}" y="${y - (flip ? 0 : 15)}" width="24" height="15" rx="3.5" fill="${IRON}" stroke="${INK}" stroke-width="${OUT * 1.7}"/>
      <path d="M${x - 12},${y - (flip ? -11 : 11)} h24" stroke="${BRASS}" stroke-width="2.6"/><path d="M${x - 9},${y - (flip ? -4 : 4)} v${flip ? 5 : -5}" stroke="${IRON_HI}" stroke-width="2" stroke-linecap="round"/>`;
    // unlit body: dark glass, one soft reflection, iron caps with brass bands, clamps onto the truss
    const bodySvg = `${clamps}
      <rect x="${x - TW / 2}" y="${y0 + 6}" width="${TW}" height="${y1 - y0 - 12}" rx="6" fill="${c.glass}" stroke="${INK}" stroke-width="${OUT * 1.7}"/>
      <rect x="${x - 2.5}" y="${y0 + 16}" width="5" height="${y1 - y0 - 32}" rx="2.5" fill="${c.glassHi}" opacity="0.7"/>
      <path d="M${x - 4.6},${y0 + 22} V${y1 - 60}" stroke="#cfe6ff" stroke-opacity="0.22" stroke-width="1.6" stroke-linecap="round"/>
      ${cap(y0 + 15, false)}${cap(y1 - 15, true)}
      ${cl.map((y) => `<rect x="${x - 11}" y="${r1(y - 5)}" width="22" height="10" rx="2" fill="${IRON}" stroke="${INK}" stroke-width="${OUT * 1.3}"/><path d="M${x - 11},${r1(y)} h22" stroke="${BRASS}" stroke-width="1.8"/>`).join('')}`;
    await emit(`tube_${i}_body`, { body: bodySvg, box: [x - 40, y0 - 10, 80, y1 - y0 + 20], layer: 'train', z: 30 + i, scale: 2, parallax: 1, pivot: piv, extra: { group: 'tube', tube: i, kind } });
    // lit core: hot centre, coloured edge, a tight bloom so it reads as light on its own
    const cy0 = y0 + 19, ch = y1 - y0 - 38;
    const segs = cl.length ? [cy0, ...cl.flatMap((y) => [y - 9, y + 9]), cy0 + ch] : [cy0, cy0 + ch];
    let core = '';
    for (let s = 0; s < segs.length; s += 2) {
      core += `<rect x="${x - 6.5}" y="${r1(segs[s])}" width="13" height="${r1(segs[s + 1] - segs[s])}" rx="5.5" fill="url(#cg)"/>`;
    }
    await emit(`tube_${i}_core`, {
      defs: `<linearGradient id="cg" gradientUnits="userSpaceOnUse" x1="${x - 6.5}" x2="${x + 6.5}" y1="0" y2="0"><stop offset="0" stop-color="${c.edge}"/><stop offset="0.3" stop-color="${c.mid}"/><stop offset="0.5" stop-color="${c.hot}"/><stop offset="0.7" stop-color="${c.mid}"/><stop offset="1" stop-color="${c.edge}"/></linearGradient>
        <filter id="tb" filterUnits="userSpaceOnUse" x="${x - 40}" y="${y0 - 20}" width="80" height="${y1 - y0 + 40}"><feGaussianBlur stdDeviation="5"/></filter>`,
      body: `<rect x="${x - 8}" y="${cy0 - 2}" width="16" height="${ch + 4}" rx="7" fill="${c.glow}" opacity="0.85" filter="url(#tb)"/>${core}`,
      box: [x - 40, y0 - 20, 80, y1 - y0 + 40], layer: 'train', z: 40 + i, scale: 2, parallax: 1, pivot: piv, extra: { group: 'tube', tube: i, kind },
    });
    // big soft glow (additive)
    const gx = 300, gy = 250;
    await emit(`tube_${i}_glow`, {
      defs: `<filter id="g1" filterUnits="userSpaceOnUse" x="${x - gx}" y="${y0 - gy}" width="${2 * gx}" height="${y1 - y0 + 2 * gy}"><feGaussianBlur stdDeviation="24 30"/></filter>
        <filter id="g2" filterUnits="userSpaceOnUse" x="${x - gx}" y="${y0 - gy}" width="${2 * gx}" height="${y1 - y0 + 2 * gy}"><feGaussianBlur stdDeviation="72 70"/></filter>`,
      body: `<rect x="${x - 34}" y="${y0 + 10}" width="68" height="${y1 - y0 - 20}" rx="30" fill="${c.glow2}" opacity="0.6" filter="url(#g2)"/>
        <rect x="${x - 13}" y="${y0 + 12}" width="26" height="${y1 - y0 - 24}" rx="13" fill="${c.glow}" opacity="0.85" filter="url(#g1)"/>`,
      box: [x - gx, y0 - gy, 2 * gx, y1 - y0 + 2 * gy], layer: 'train', z: 50 + i, scale: 0.5, parallax: 1, blend: 'add', trim: false,
      pivot: [x, (y0 + y1) / 2], extra: { group: 'tube', tube: i, kind },
    });
  }
}

// ------------------------------------------------------------------ roof floor
const FVP = [960, 322], EDGE_Y = 600, X0 = -340, X1 = 2260, Y1 = 1290;
/** Floor mapping: u = lane (x where the lane crosses the far edge), y = screen depth row. Rows bow (fisheye). */
const bow = (x, y) => (16 + (y - EDGE_Y) * 0.1) * ((x - 960) / 1300) ** 2;
const FP = (u, y) => {
  const x = FVP[0] + (u - FVP[0]) * ((y - FVP[1]) / (EDGE_Y - FVP[1]));
  return [x, y - bow(x, y)];
};
const rowPts = (y, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const x = lerp(X0 - 20, X1 + 20, i / n); return [x, y - bow(x, y)]; });

const FLOOR_A = '#1b1d34', FLOOR_B = '#20233d', FLOOR_LINE = '#0f1022';

function roofSvg() {
  const rows = [EDGE_Y, 634, 682, 750, 846, 982, 1175, 1420];
  const lanes = [];
  for (let u = 960 - 150 * 9; u <= 960 + 150 * 9; u += 150) lanes.push(u);
  const o = [];
  o.push(`<path d="${poly([...rowPts(EDGE_Y), [X1 + 20, Y1 + 10], [X0 - 20, Y1 + 10]], true)}" fill="${FLOOR_A}"/>`);
  // riveted plates laid like brickwork: every other row is offset by half a plate
  const rv = [], rvHi = [];
  const R = rng(31);
  for (let r = 0; r < rows.length - 1; r++) {
    const off = r % 2 ? 75 : 0, ya = rows[r], yb = rows[r + 1];
    for (let l = 0; l < lanes.length - 1; l++) {
      const ua = lanes[l] + off, ub = ua + 150;
      if (R() < 0.42) o.push(`<path d="${poly([FP(ua, ya), FP(ub, ya), FP(ub, yb), FP(ua, yb)], true)}" fill="${R() < 0.5 ? FLOOR_B : '#181a2f'}"/>`);
      o.push(`<path d="${poly([FP(ua, ya), FP(ua, yb)])}" stroke="${FLOOR_LINE}" stroke-width="2.6"/>`);
      o.push(`<path d="${poly([FP(ua, ya), FP(ua, yb)])}" stroke="#34385e" stroke-width="1.1" transform="translate(-2.4 0)"/>`);
      const ka = (ya - FVP[1]) / (EDGE_Y - FVP[1]);
      for (let y = ya + 8 * ka, st = 9 * ka; y < yb - 4; y += st) {
        const k = (y - FVP[1]) / (EDGE_Y - FVP[1]);
        for (const d of [-9, 9]) { const p = FP(ua + d, y); rv.push([p[0], p[1], 1.25 * k]); }
      }
    }
  }
  for (const y of rows.slice(1)) {
    const k = (y - FVP[1]) / (EDGE_Y - FVP[1]);
    o.push(`<path d="${poly(rowPts(y))}" fill="none" stroke="${FLOOR_LINE}" stroke-width="${r1(2 * k)}"/>`);
    o.push(`<path d="${poly(rowPts(y))}" fill="none" stroke="#34385e" stroke-width="${r1(0.9 * k)}" transform="translate(0 ${r1(1.8 * k)})"/>`);
    for (let u = lanes[0]; u < lanes[lanes.length - 1]; u += 25) { const p = FP(u, y - 7 * k); rvHi.push([p[0], p[1], 1.15 * k]); }
  }
  o.push(`<g fill="#0c0d1c">${rv.map((p) => `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="${r1(p[2])}"/>`).join('')}${rvHi.map((p) => `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="${r1(p[2])}"/>`).join('')}</g>`);
  o.push(`<g fill="#474c7a" opacity="0.8">${rv.map((p) => `<circle cx="${r1(p[0] - p[2] * 0.5)}" cy="${r1(p[1] - p[2] * 0.5)}" r="${r1(p[2] * 0.45)}"/>`).join('')}</g>`);
  // warm pool from the booth and a cooler sheen toward the far edge
  o.push(`<path d="${poly([...rowPts(EDGE_Y), [X1 + 20, Y1 + 10], [X0 - 20, Y1 + 10]], true)}" fill="url(#pool)"/>`);
  o.push(`<path d="${poly([...rowPts(EDGE_Y), ...rowPts(690).reverse()], true)}" fill="url(#sheen)"/>`);

  // far edge: kick plate with a brass strip, then the low railing
  const edgeUp = (dy) => rowPts(EDGE_Y).map((p) => [p[0], p[1] + dy]);
  o.push(`<path d="${poly(edgeUp(1))}" fill="none" stroke="${INK}" stroke-width="13"/><path d="${poly(edgeUp(1))}" fill="none" stroke="#2a2d4c" stroke-width="8.6"/>
    <path d="${poly(edgeUp(-1.2))}" fill="none" stroke="${BRASS}" stroke-width="2.6"/>`);
  const rail = memberClass({ ink: INK, outline: OUT * 0.9 });
  const RH = 46;
  const knobs = [];
  for (let x = X0 + 10; x <= X1; x += 118) {
    const y = EDGE_Y - bow(x, EDGE_Y);
    rail.add(`M${r1(x)},${r1(y - 2)} V${r1(y - RH)}`, 6, '#7a5c26', { hi: BRASS_HI });
    knobs.push(`<circle cx="${r1(x)}" cy="${r1(y - RH - 5)}" r="5.2" fill="${BRASS}" stroke="${INK}" stroke-width="${OUT * 1.5}"/><circle cx="${r1(x - 1.5)}" cy="${r1(y - RH - 6.5)}" r="1.6" fill="${BRASS_HI}"/>
      <rect x="${r1(x - 7)}" y="${r1(y - 9)}" width="14" height="8" rx="2" fill="#7a5c26" stroke="${INK}" stroke-width="${OUT * 1.3}"/>`);
  }
  rail.add(poly(edgeUp(-RH + 23)), 3.6, '#5d4a2a');
  rail.add(poly(edgeUp(-RH + 1)), 6.5, BRASS, { hi: BRASS_HI, sh: BRASS_SH, hiDir: [0, -0.22] });
  o.push(rail.svg(), knobs.join(''));
  return o.join('');
}

// open hatch: lane u 250..410 at rows 624..664 (centre about (330, 640) on stage)
const HU = [350, 488], HY = [622, 662];
function hatchSvg() {
  const nl = FP(HU[0], HY[1]), nr = FP(HU[1], HY[1]), fr = FP(HU[1], HY[0]), fl = FP(HU[0], HY[0]);
  const grow = (du, dy) => [FP(HU[0] - du, HY[1] + dy), FP(HU[1] + du, HY[1] + dy), FP(HU[1] + du, HY[0] - dy * 0.7), FP(HU[0] - du, HY[0] - dy * 0.7)];
  const outer = grow(12, 7);
  const o = [];
  // lid, hinged on the far edge and thrown back; its underside catches the warm light
  const lidTop = [[fl[0] + 6, fl[1] - 112], [fr[0] + 26, fr[1] - 106]];
  const lid = [fl, fr, lidTop[1], lidTop[0]];
  o.push(`<path d="${poly(lid, true)}" fill="url(#lid)" stroke="${INK}" stroke-width="${OUT * 2}" stroke-linejoin="round"/>`);
  const li = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  for (const t of [0.25, 0.5, 0.75]) o.push(`<path d="M${pts([li(fl, fr, t), li(lidTop[0], lidTop[1], t)])}" stroke="#5a3418" stroke-width="2.4"/>`);
  o.push(`<path d="M${pts([li(fl, lidTop[0], 0.12), li(fr, lidTop[1], 0.12)])}" stroke="#ffd9a0" stroke-opacity="0.7" stroke-width="2.2"/>`);
  const wc = li(li(fl, fr, 0.5), li(lidTop[0], lidTop[1], 0.5), 0.52);
  o.push(`<ellipse cx="${r1(wc[0])}" cy="${r1(wc[1])}" rx="24" ry="20" fill="none" stroke="${INK}" stroke-width="8"/><ellipse cx="${r1(wc[0])}" cy="${r1(wc[1])}" rx="24" ry="20" fill="none" stroke="${BRASS}" stroke-width="4.4"/>
    <path d="M${r1(wc[0] - 24)},${r1(wc[1])}h48M${r1(wc[0])},${r1(wc[1] - 20)}v40" stroke="${BRASS}" stroke-width="3"/><circle cx="${r1(wc[0])}" cy="${r1(wc[1])}" r="5" fill="${BRASS_HI}" stroke="${INK}" stroke-width="2"/>`);
  o.push(`<path d="M${pts([lidTop[0], lidTop[1]])}" stroke="${IRON_COOL}" stroke-width="3" stroke-linecap="round" transform="translate(0 -1)"/>`);
  // stay rod
  o.push(`<path d="M${pts([li(fr, lidTop[1], 0.7), [nr[0] + 4, nr[1] - 6]])}" stroke="${INK}" stroke-width="5.4" stroke-linecap="round"/><path d="M${pts([li(fr, lidTop[1], 0.7), [nr[0] + 4, nr[1] - 6]])}" stroke="${BRASS}" stroke-width="2.4" stroke-linecap="round"/>`);
  // coaming and the lit well
  o.push(`<path d="${poly(outer, true)}" fill="#2c2f50" stroke="${INK}" stroke-width="${OUT * 2}" stroke-linejoin="round"/>`);
  o.push(`<path d="${poly([nl, nr, fr, fl], true)}" fill="url(#well)" stroke="${INK}" stroke-width="${OUT * 1.6}" stroke-linejoin="round"/>`);
  o.push(`<path d="${poly([fl, fr, [fr[0] - 4, fr[1] + 15], [fl[0] + 2, fl[1] + 15]], true)}" fill="#c7602a" opacity="0.8"/>`);
  o.push(`<path d="M${pts([outer[0], outer[1]])}" stroke="${BRASS}" stroke-width="2.6" transform="translate(0 -2.4)"/>`);
  // ladder hoops rising out of the well
  for (const t of [0.2, 0.52]) {
    const b = li(nl, nr, t), b2 = li(fl, fr, t - 0.06);
    const d = `M${pts([b])} C${r1(b[0] - 6)},${r1(b[1] - 62)} ${r1(b2[0] - 4)},${r1(b2[1] - 60)} ${pts([[b2[0], b2[1] + 8]])}`;
    o.push(`<path d="${d}" fill="none" stroke="${INK}" stroke-width="8.4" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${BRASS}" stroke-width="4.2" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${BRASS_HI}" stroke-width="1.4" stroke-linecap="round" transform="translate(-1.2 0)"/>`);
  }
  return o.join('');
}

export async function buildRoof() {
  const hc = [(FP(HU[0], 645)[0] + FP(HU[1], 645)[0]) / 2, 645];
  const defs = `
    <radialGradient id="pool" gradientUnits="userSpaceOnUse" cx="960" cy="930" r="1000" gradientTransform="translate(960 930) scale(1 0.42) translate(-960 -930)">
      <stop offset="0" stop-color="${mix('#ffe2b8', '#ff9a5a', 0.3)}" stop-opacity="0.26"/><stop offset="0.5" stop-color="#ff8a5a" stop-opacity="0.09"/><stop offset="1" stop-color="#ff8a5a" stop-opacity="0"/></radialGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6f7fc0" stop-opacity="0.22"/><stop offset="1" stop-color="#6f7fc0" stop-opacity="0"/></linearGradient>
    <linearGradient id="lid" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#e88a3c"/><stop offset="0.55" stop-color="#8a4a2a"/><stop offset="1" stop-color="#3a2a3a"/></linearGradient>
    <linearGradient id="well" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb060"/><stop offset="1" stop-color="#fff0c8"/></linearGradient>
    <radialGradient id="spill" gradientUnits="userSpaceOnUse" cx="${r1(hc[0])}" cy="${hc[1]}" r="230" gradientTransform="translate(${r1(hc[0])} ${hc[1]}) scale(1 0.3) translate(${r1(-hc[0])} ${-hc[1]})">
      <stop offset="0" stop-color="#ffb066" stop-opacity="0.55"/><stop offset="1" stop-color="#ff8a4a" stop-opacity="0"/></radialGradient>`;
  const body = `${roofSvg()}<path d="${poly([...rowPts(EDGE_Y), [X1 + 20, Y1 + 10], [X0 - 20, Y1 + 10]], true)}" fill="url(#spill)"/>`;
  await emit('roof', { defs, body, box: [X0, EDGE_Y - 70, X1 - X0, Y1 - EDGE_Y + 70], layer: 'train', z: 10, scale: 1.5, parallax: 1 });
  await emit('hatch', { defs, body: hatchSvg(), box: [200, 470, 380, 230], layer: 'train', z: 11, scale: 2, parallax: 1 });
  // warm light spilling up out of the hatch (additive, pulse it)
  const gx = Math.round(hc[0]), gy = hc[1];
  await emit('hatch_glow', {
    defs: `<radialGradient id="h1" gradientUnits="userSpaceOnUse" cx="${gx}" cy="${gy - 20}" r="210">
        <stop offset="0" stop-color="#ffd9a0" stop-opacity="0.7"/><stop offset="0.35" stop-color="#ff9a52" stop-opacity="0.28"/><stop offset="1" stop-color="#ff7a3a" stop-opacity="0"/></radialGradient>
      <linearGradient id="h2" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${gy}" y2="${gy - 250}"><stop offset="0" stop-color="#ffc98a" stop-opacity="0.5"/><stop offset="1" stop-color="#ffc98a" stop-opacity="0"/></linearGradient>
      <filter id="hb" filterUnits="userSpaceOnUse" x="${gx - 320}" y="${gy - 360}" width="640" height="640"><feGaussianBlur stdDeviation="20"/></filter>`,
    body: `<circle cx="${gx}" cy="${gy - 20}" r="210" fill="url(#h1)"/>
      <path d="M${gx - 70},${gy - 6} L${gx - 110},${gy - 250} L${gx + 150},${gy - 250} L${gx + 84},${gy - 6}Z" fill="url(#h2)" filter="url(#hb)"/>`,
    box: [gx - 320, gy - 360, 640, 640], layer: 'train', z: 12, scale: 0.5, parallax: 1, blend: 'add', trim: false, pivot: hc,
  });
}
