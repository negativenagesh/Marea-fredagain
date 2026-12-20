// Hands. Canonical frame: wrist joint at (0,0), fingers toward +y, thumb on +x.
// Back-of-hand views are used as authored for the SCREEN-LEFT hand and mirrored
// for the right; the open palm is the opposite (palm faces the camera when the
// arm is raised and the bone is rotated ~180deg).
import { ARM_REST, WRIST_L } from './body.mjs';
import { INK, LINE, SKIN, PIV, mirror, mirrorVb, mirrorPt, wrap, inkPass, fillPass, celFill, line, tline, stroke, fill, circ, ell, uid, r2 } from './lib.mjs';

const NAIL = '#f4cdb3';
const D2R = Math.PI / 180;
const RAD = { pinky: [10.6, 10.2, 9.5, 8.4], ring: [11.6, 11.2, 10.4, 9.2], middle: [12.2, 11.8, 10.9, 9.6], index: [12, 11.6, 10.7, 9.5], thumb: [15.5, 14.4, 13, 11] };
const HAND_SCALE = 1.14;
const BASES = { pinky: [-31, 60], ring: [-11, 66], middle: [10, 68], index: [31, 62], thumb: [24, 16] };
const BACK = 'M -27,-2 C -31,16 -42,36 -43,54 C -43,63 -38,68 -31,70 L -12,76 L 10,78 L 31,72 C 39,69 43,62 42,52 C 41,36 31,16 27,-2 Z';
const PALM = 'M -27,-2 C -34,20 -46,50 -45,80 C -45,91 -40,97 -32,99 L -12,104 L 10,105 L 32,100 C 41,97 45,89 45,78 C 47,56 35,22 27,-2 Z';
const PBASES = { pinky: [-32, 90], ring: [-12, 96], middle: [10, 97], index: [32, 92], thumb: [28, 38] };

// angles: degrees from +y toward +x; each entry [startAngle, lens[3], bends[3]]
const POSES = {
  rest: { view: 'back', tip: [6, 112],
    pinky: [-21, [24, 15, 11], [0, 6, 6]], ring: [-8, [30, 18, 12], [0, 3, 3]], middle: [3, [32, 19, 13], [0, 0, -2]], index: [14, [29, 18, 12], [0, -4, -4]],
    thumb: [58, [33, 25, 18], [0, -30, -12]] },
  flat: { view: 'back', tip: [8, 132],
    pinky: [-9, [30, 20, 15], [0, 1, 1]], ring: [-3.5, [37, 24, 18], [0, 0, 0]], middle: [1.5, [40, 26, 19], [0, 0, 0]], index: [7, [36, 23, 18], [0, -1, -1]],
    thumb: [42, [32, 26, 20], [0, -26, -8]] },
  pinch: { view: 'back', tip: [56, 97],
    pinky: [-14, [21, 12, 8], [0, 10, 12]], ring: [-3, [25, 14, 9], [0, 10, 12]], middle: [24, [26, 16, 11], [0, 6, 6]], index: [22, [24, 15, 11], [0, 6, 4]],
    thumb: [48, [32, 27, 22], [0, -22, -22]] },
  point: { view: 'back', tip: [39, 142],
    pinky: [-14, [20, 8, 3], [0, 14, 10]], ring: [-5, [23, 9, 3], [0, 10, 10]], middle: [3, [24, 9, 3], [0, 6, 6]], index: [5, [38, 25, 19], [0, 0, -1]],
    thumb: [50, [30, 22, 16], [0, -40, -25]], curled: ['pinky', 'ring', 'middle'] },
  open: { view: 'palm', tip: [0, 62],
    pinky: [-24, [27, 19, 17], [0, 0, 0]], ring: [-9, [35, 24, 20], [0, 0, 0]], middle: [3, [38, 26, 21], [0, 0, 0]], index: [16, [34, 23, 20], [0, 0, 0]],
    thumb: [66, [34, 28, 22], [0, -14, -8]] },
};

function chain(base, a0, lens, bends) {
  const pts = [base]; let a = a0;
  for (let i = 0; i < lens.length; i++) { a += bends[i] || 0; const p = pts[pts.length - 1]; pts.push([p[0] + Math.sin(a * D2R) * lens[i], p[1] + Math.cos(a * D2R) * lens[i]]); }
  return pts;
}
function capsule(pts, rad) {
  const ds = [];
  for (let i = 0; i < pts.length; i++) {
    ds.push(circ(pts[i][0], pts[i][1], rad[i]));
    if (i) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l, ra = rad[i - 1], rb = rad[i];
      ds.push(`M${r2(ax + nx * ra)},${r2(ay + ny * ra)}L${r2(bx + nx * rb)},${r2(by + ny * rb)}L${r2(bx - nx * rb)},${r2(by - ny * rb)}L${r2(ax - nx * ra)},${r2(ay - ny * ra)}Z`);
    }
  }
  return ds;
}
const dirOf = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
/** short crease across a finger at point p, perpendicular to direction u */
const crease = (p, u, half, bow = 2) => `M${r2(p[0] - u[1] * half)},${r2(p[1] + u[0] * half)}q${r2(u[1] * half + u[0] * bow)},${r2(-u[0] * half + u[1] * bow)} ${r2(2 * u[1] * half)},${r2(-2 * u[0] * half)}`;

function finger(name, pts, rad, sh, view, curled) {
  const ds = capsule(pts, rad), LW = LINE.inner * 1.25;
  let s = inkPass(ds, LW);
  let inner = '';
  const u2 = dirOf(pts[2], pts[3]), u1 = dirOf(pts[1], pts[2]), u0 = dirOf(pts[0], pts[1]);
  if (view === 'back') {
    if (!curled) {
      // nail
      const c = [pts[3][0] + u2[0] * rad[3] * 0.12, pts[3][1] + u2[1] * rad[3] * 0.12];
      const ang = Math.atan2(u2[1], u2[0]) / D2R - 90;
      inner += `<g transform="translate(${r2(c[0])},${r2(c[1])}) rotate(${r2(ang)})"><path d="M ${-rad[3] * 0.62},${-rad[3] * 0.5} C ${-rad[3] * 0.66},${rad[3] * 0.5} ${-rad[3] * 0.4},${rad[3] * 0.78} 0,${rad[3] * 0.8} C ${rad[3] * 0.4},${rad[3] * 0.78} ${rad[3] * 0.66},${rad[3] * 0.5} ${rad[3] * 0.62},${-rad[3] * 0.5} C ${rad[3] * 0.3},${-rad[3] * 0.78} ${-rad[3] * 0.3},${-rad[3] * 0.78} ${-rad[3] * 0.62},${-rad[3] * 0.5} Z" fill="${NAIL}" stroke="${INK}" stroke-width="1.3" stroke-opacity=".7"/><path d="M ${-rad[3] * 0.3},${rad[3] * 0.1} q ${rad[3] * 0.1},${rad[3] * 0.4} ${rad[3] * 0.3},${rad[3] * 0.45}" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".7"/></g>`;
    } else {
      inner += fill(circ(pts[3][0], pts[3][1], rad[3] * 1.5), SKIN.deep, 'opacity=".45"');
    }
    // knuckle creases
    const um = dirOf(pts[0], pts[2]);
    inner += tline(crease(pts[1], um, rad[1] * 0.62, 2.4), LINE.hair, 'opacity=".75"');
    inner += tline(crease([pts[1][0] - um[0] * 3.4, pts[1][1] - um[1] * 3.4], um, rad[1] * 0.46, 2), LINE.hair * 0.9, 'opacity=".55"');
    if (!curled) inner += tline(crease(pts[2], u1, rad[2] * 0.56, 1.8), LINE.hair * 0.9, 'opacity=".6"');
    inner += fill(circ(pts[1][0] - sh * 2, pts[1][1] + 1.5, rad[1] * 0.34), SKIN.hi, 'opacity=".5"');
  } else {
    // palm side: full creases + soft pads
    for (const [p, u, r] of [[pts[1], u0, rad[1]], [pts[2], u1, rad[2]]]) inner += tline(crease(p, u, r * 0.82, -1.6), LINE.hair, 'opacity=".7"');
    const b = [pts[0][0] + u0[0] * rad[0] * 0.5, pts[0][1] + u0[1] * rad[0] * 0.5];
    inner += tline(crease(b, u0, rad[0] * 0.8, -2), LINE.hair, 'opacity=".6"');
    const pad = [(pts[2][0] + pts[3][0]) / 2 + u2[0] * 2, (pts[2][1] + pts[3][1]) / 2 + u2[1] * 2];
    inner += fill(circ(pad[0] - sh * 1.5, pad[1], rad[3] * 0.5), SKIN.hi, 'opacity=".55"');
  }
  s += celFill(ds, SKIN.base, SKIN.shade, -sh * rad[1] * 0.52, -1.5, inner).svg;
  return s;
}

function handArt(poseName, sh) {
  const pose = POSES[poseName], palm = pose.view === 'palm';
  const bases = palm ? PBASES : BASES, body = palm ? PALM : BACK;
  const bodyDs = [body, circ(0, 0, 27.5)];
  const LW = LINE.inner * 1.25;
  const noCap = uid('k');
  let s = `<clipPath id="${noCap}"><rect x="-140" y="-1" width="280" height="260"/></clipPath>`;
  s += inkPass(bodyDs, LW, `clip-path="url(#${noCap})"`);
  const fing = {};
  for (const n of ['pinky', 'ring', 'middle', 'index', 'thumb']) {
    const [a, lens, bends] = pose[n];
    fing[n] = chain(bases[n], a, lens, bends);
  }
  const thumbSvg = finger('thumb', fing.thumb, RAD.thumb, sh, pose.view, false);
  if (!pose.thumbFront) s += thumbSvg;
  for (const n of ['pinky', 'ring', 'middle', 'index']) s += finger(n, fing[n], RAD[n], sh, pose.view, pose.curled?.includes(n));
  // hand body over the finger roots
  let inner = '';
  if (!palm) {
    // tendons and knuckles
    for (const n of ['pinky', 'ring', 'middle', 'index']) {
      const [bx, by] = bases[n];
      inner += stroke(`M ${r2(bx * 0.42)},18 Q ${r2(bx * 0.8)},${by - 26} ${r2(bx * 0.97)},${by - 9}`, SKIN.shade, 2.2, 'opacity=".6"');
      inner += fill(ell(bx - sh * 1.5, by - 2, 7.5, 5.5), SKIN.hi, 'opacity=".55"');
      inner += tline(`M ${bx - 7.5},${by + 3} q 7.5,6.5 15,0`, LINE.hair * 1.1, 'opacity=".7"');
    }
    inner += fill(`M 24,2 C 30,18 40,34 42,52 L 30,60 C 30,40 24,20 16,6 Z`, SKIN.shade, sh > 0 ? 'opacity=".55"' : 'opacity=".0"');
    inner += fill(`M -24,2 C -30,18 -40,34 -42,52 L -30,60 C -30,40 -24,20 -16,6 Z`, SKIN.shade, sh < 0 ? 'opacity=".55"' : 'opacity=".0"');
    inner += tline('M -17,6 q 4,-4 8,-1', LINE.hair, 'opacity=".5"');
  } else {
    inner += fill(ell(-14, 60, 22, 24), SKIN.shade, 'opacity=".4"');
    inner += fill(ell(22, 52, 15, 26), SKIN.hi, 'opacity=".4"') + fill(ell(-30, 62, 9, 24), SKIN.hi, 'opacity=".3"');
    inner += tline('M 8,96 C -4,78 0,44 20,12', LINE.hair * 1.2, 'opacity=".6"');
    inner += tline('M -40,76 C -22,64 2,66 22,80', LINE.hair * 1.1, 'opacity=".5"');
    inner += tline('M -36,58 C -20,52 -4,54 8,62', LINE.hair, 'opacity=".4"');
    inner += tline('M -20,8 q 20,7 40,0', LINE.hair, 'opacity=".5"') + tline('M -17,14 q 17,5 34,0', LINE.hair * 0.9, 'opacity=".35"');
  }
  s += celFill(bodyDs, SKIN.base, SKIN.shade, palm ? -sh * 5 : -sh * 6, palm ? -3 : 0, inner).svg;
  if (pose.thumbFront) s += thumbSvg;
  if (!palm && !pose.thumbFront) {
    // web of the thumb folds over the hand edge
    s += tline('M 33,24 C 39,34 42,44 42,53', LINE.inner, 'opacity=".9"');
  }
  return s;
}

export function hands() {
  const out = [];
  const rot = (ARM_REST.hand - 90) * Math.PI / 180;
  for (const side of ['L', 'R']) {
    for (const poseName of Object.keys(POSES)) {
      const pose = POSES[poseName];
      const Fp = pose.view === 'palm' ? -1 : 1, R = side === 'R';
      // authored at the screen-left wrist, rotated to the rest hand direction; the right hand is the stage mirror
      const pl = WRIST_L;
      const art = `<g transform="translate(${r2(pl[0])},${r2(pl[1])}) rotate(${ARM_REST.hand - 90})"><g transform="scale(${Fp * HAND_SCALE},${HAND_SCALE})">${handArt(poseName, Fp * (R ? -1 : 1))}</g></g>`;
      const vbL = [Math.floor(pl[0] - 230), Math.floor(pl[1] - 230), 460, 460];
      const exL = `<g transform="translate(${r2(pl[0])},${r2(pl[1])}) rotate(${ARM_REST.hand - 90})"><rect x="-140" y="-70" width="280" height="70"/></g>`;
      const tx = Fp * pose.tip[0] * HAND_SCALE, ty = pose.tip[1] * HAND_SCALE;
      const tipL = [pl[0] + Math.cos(rot) * tx - Math.sin(rot) * ty, pl[1] + Math.sin(rot) * tx + Math.cos(rot) * ty];
      const base = poseName === 'rest';
      out.push({
        name: base ? `hand_${side}` : `hand_${side}_${poseName}`, replaces: base ? undefined : `hand_${side}`,
        vb: R ? mirrorVb(vbL) : vbL, pivot: R ? mirrorPt(pl) : pl, tip: R ? mirrorPt(tipL) : tipL,
        length: Math.round(Math.hypot(pose.tip[0], pose.tip[1]) * HAND_SCALE), restAngle: R ? 180 - ARM_REST.hand : ARM_REST.hand,
        svg: wrap({ vb: R ? mirrorVb(vbL) : vbL, body: R ? mirror(art) : art, rimExclude: R ? mirror(exL) : exL }),
      });
    }
  }
  return out;
}
