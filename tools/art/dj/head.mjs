// Head (4 expressions), hair and headphones. Authored in head-local px:
// origin = head centre (stage 960,215), +y down; placed with a translate.
// The head is tipped slightly down with a hint of 3/4 turn to screen-left: the
// feature axis sits left of centre, the screen-right cheek is broader and in shadow.
import { INK, LINE, PALETTE as P, SKIN, HAIR, PHONE, PIV, HEAD_C, wrap, inkPass, fillPass, line, tline, stroke, fill, circ, ell, uid, r2, rng } from './lib.mjs';

const T = `translate(${HEAD_C[0]},${HEAD_C[1]})`;
const flip = (s) => `<g transform="scale(-1,1)">${s}</g>`;
const both = (s) => s + flip(s);
const LIP = { upper: '#a9604f', lower: '#c57a66', hi: '#e6a791' };
const BROW = '#7d5a2e';
const AX = -6; // feature axis offset (3/4 hint)

function facePath(d) {
  return `M -82,-50 C -87,-20 -86,12 -82,40 C -78,62 -72,78 -63,${91 + d * 0.5} C -55,${104 + d * 0.8} -43,${116 + d} -29,${122 + d} C -21,${125 + d} -12,${126 + d} -4,${126 + d} C 6,${126 + d} 16,${125 + d} 25,${121 + d} C 40,${116 + d} 54,${104 + d * 0.8} 64,${91 + d * 0.5} C 74,78 82,62 86,40 C 90,12 91,-20 86,-50 C 82,-96 42,-116 2,-116 C -40,-116 -78,-96 -82,-50 Z`;
}
const EAR_L = 'M -80,-12 C -92,-22 -101,-4 -98,20 C -95,38 -88,48 -79,42 Z';
const EAR_R = 'M 84,-14 C 99,-26 110,-6 106,20 C 103,40 94,50 83,44 Z';

/** One eye, authored for the screen-left eye (negative x); mirrored for the other. */
function eye(kind) {
  let s = '';
  if (kind === 'down') {
    // heavy lid, a thin crescent of eye with the iris low: looking down at the gear
    const id = uid('e'), op = 'M -60,14 C -50,19.5 -31,20.5 -20,15 C -28,26.5 -52,26.5 -60,14 Z';
    s += fill('M -62,12 C -52,0 -30,0 -18,11 C -30,20 -50,20 -62,12 Z', SKIN.hi, 'opacity=".5"');
    s += `<clipPath id="${id}"><path d="${op}"/></clipPath>` + fill(op, '#d8cdc4');
    s += `<g clip-path="url(#${id})"><circle cx="-40" cy="17.5" r="8" fill="#3d5b6e"/><circle cx="-40" cy="19" r="3.6" fill="${INK}"/></g>`;
    s += tline('M -63,7 C -53,-2.5 -30,-2.5 -17,8', LINE.hair * 1.5, 'opacity=".85"');
    s += tline('M -63,12.5 C -51,20 -31,21 -17.5,13.5', 5);
    s += line('M -62,13.5 l -5,1.6 M -58,16.6 l -4.4,3.2', LINE.hair * 1.2);
    s += tline('M -56,23 C -48,27.6 -32,27.6 -24,22.4', LINE.hair * 1.1, 'opacity=".7"');
  } else if (kind === 'closed') {
    s += fill('M -62,12 C -52,0 -30,0 -18,11 C -30,22 -50,22 -62,12 Z', SKIN.hi, 'opacity=".5"');
    s += tline('M -62,5 C -52,-4 -31,-4 -18,6', LINE.hair * 1.5, 'opacity=".8"');
    s += tline('M -63,12 C -53,24 -30,25 -17.5,13', 5);
    s += line('M -62,13 l -5,2.6 M -57,18 l -4,4.4 M -50,21.4 l -2.2,4.8', LINE.hair * 1.2);
  } else if (kind === 'joy') {
    s += tline('M -62,4 C -52,-5 -31,-5 -19,4', LINE.hair * 1.5, 'opacity=".8"');
    s += tline('M -63,18 C -53,6 -30,5 -17.5,16', 5);
    s += line('M -63,18 l -5,1.4', LINE.hair * 1.2);
    s += tline('M -57,25 C -46,20 -32,20 -23,25', LINE.hair * 1.1, 'opacity=".55"');
    s += tline('M -66,10 l -6,-2 M -67,15 l -6.4,1.6', LINE.hair, 'opacity=".55"');
  } else { // open, looking out at the crowd
    const id = uid('e');
    const ed = 'M -61,13 C -52,0.5 -30,-0.5 -18,12 C -27,22 -50,23 -61,13 Z';
    s += `<clipPath id="${id}"><path d="${ed}"/></clipPath>`;
    s += fill(ed, '#f3ece2');
    s += `<g clip-path="url(#${id})"><path d="M -64,-4 L -14,-4 L -14,7 C -30,2 -50,2 -64,9 Z" fill="#b9aeac" opacity=".85"/>`;
    s += `<circle cx="-40" cy="10" r="9" fill="#4d7186" stroke="${INK}" stroke-width="1.8"/><circle cx="-40" cy="10" r="4.1" fill="${INK}"/><circle cx="-43.2" cy="6.8" r="2.2" fill="#fff"/></g>`;
    s += tline('M -62,4 C -52,-6 -31,-7 -18,3', LINE.hair * 1.5, 'opacity=".8"');
    s += tline('M -63,13.5 C -52,0 -30,-1 -17,12', 5);
    s += line('M -63,13.5 l -5,-0.8', LINE.hair * 1.2);
    s += tline('M -55,19.6 C -46,23.6 -32,23.6 -23,18.4', LINE.hair * 1.2, 'opacity=".75"');
    s += tline('M -54,29 C -46,32 -36,32 -28,29', LINE.hair, 'opacity=".35"');
  }
  return s;
}
function brow(kind) {
  const dy = kind === 'up' ? -6 : kind === 'joy' ? -10 : kind === 'closed' ? -5 : 0;
  const d = kind === 'joy' || kind === 'closed'
    ? 'M -69,0 C -58,-17 -34,-19 -13,-8 C -13,-4 -14,-1 -16,2 C -34,-8 -54,-8 -69,0 Z'
    : 'M -69,-4 C -57,-15 -34,-14 -12,-3 C -12,1 -13,4 -15,7 C -34,-3 -53,-5 -69,-4 Z';
  let s = `<g transform="translate(0,${dy})">` + fill(d, BROW);
  for (let i = 0; i < 7; i++) { const x = -62 + i * 7; s += stroke(`M ${x},${-5 + (i > 4 ? 3 : 0)} l 4.6,-4.4`, '#55391a', 1.3, 'opacity=".75"'); }
  return s + '</g>';
}
function mouth(kind, d) {
  let s = '';
  if (kind === 'calm') {
    s += fill('M -25,88 C -14,81 -5,81 0,84 C 5,81 14,81 25,88 C 12,86.5 5,89.5 0,88.8 C -5,89.5 -12,86.5 -25,88 Z', LIP.upper);
    s += fill('M -21,89 C -10,91.5 10,91.5 21,89 C 14,100.5 -14,100.5 -21,89 Z', LIP.lower);
    s += fill(ell(-2, 94, 7, 2.2), LIP.hi, 'opacity=".7"');
    s += tline('M -27,88.4 C -13,86.4 -5,89.8 0,88.9 C 5,89.8 13,86.4 27,88.4', 3);
    s += tline('M -11,103 C -4,105.6 4,105.6 11,103', LINE.hair * 1.2, 'opacity=".65"');
    s += line('M -28.5,87.4 l -2.2,1.4 M 28.5,87.4 l 2.2,1.4', LINE.hair, 'opacity=".6"');
  } else if (kind === 'smile') {
    s += fill('M -29,85 C -15,80 -5,81 0,83.6 C 5,81 15,80 29,85 C 14,90.5 5,91.5 0,91.2 C -5,91.5 -14,90.5 -29,85 Z', LIP.upper);
    s += fill('M -24,88.6 C -10,93 10,93 24,88.6 C 15,101.5 -15,101.5 -24,88.6 Z', LIP.lower);
    s += fill(ell(-2, 95.4, 8, 2.2), LIP.hi, 'opacity=".7"');
    s += tline('M -31,84 C -16,91.8 -5,92 0,91.6 C 5,92 16,91.8 31,84', 3);
    s += tline('M -11,104.4 C -4,107 4,107 11,104.4', LINE.hair * 1.2, 'opacity=".6"');
    s += both(tline('M -35,80 C -37,84 -36,88 -33,90', LINE.hair * 1.1, 'opacity=".7"'));
    s += both(tline('M -27,58 C -36,66 -40,74 -40,82', LINE.hair, 'opacity=".35"'));
  } else if (kind === 'bliss') {
    s += fill('M -27,86 C -14,80.5 -5,81 0,83.8 C 5,81 14,80.5 27,86 C 13,89.6 5,90.6 0,90.2 C -5,90.6 -13,89.6 -27,86 Z', LIP.upper);
    s += fill('M -22,88.6 C -10,92 10,92 22,88.6 C 14,101 -14,101 -22,88.6 Z', LIP.lower);
    s += fill(ell(-2, 95, 7.5, 2.2), LIP.hi, 'opacity=".7"');
    s += tline('M -29,85 C -15,90.6 -5,91 0,90.6 C 5,91 15,90.6 29,85', 3);
    s += tline('M -11,104 C -4,106.6 4,106.6 11,104', LINE.hair * 1.2, 'opacity=".6"');
    s += both(tline('M -32.5,81.5 C -34,84.5 -33.5,87 -31.5,89', LINE.hair, 'opacity=".6"'));
  } else { // shout: open, joyful
    const id = uid('m');
    const md = `M -31,82 C -17,77 -6,79 0,81 C 6,79 17,77 31,82 C 32,${100 + d * 0.6} 17,${108 + d} 0,${108 + d} C -17,${108 + d} -32,${100 + d * 0.6} -31,82 Z`;
    s += `<clipPath id="${id}"><path d="${md}"/></clipPath>`;
    s += fill(md, '#3b1218');
    s += `<g clip-path="url(#${id})">`;
    s += fill(ell(0, 108 + d, 19, 11), '#c95f5c') + stroke(`M 0,${99 + d} v 9`, '#a04648', 1.6);
    s += fill('M -30,76 L 30,76 L 28,88 C 14,92.5 -14,92.5 -28,88 Z', '#f4efe6');
    s += stroke('M -10,80 v 10 M 0,81 v 10.5 M 10,80 v 10 M -19,80 v 8.6 M 19,80 v 8.6', '#cfc6bf', 1.1);
    s += fill(`M -26,${104 + d * 0.7} C -12,${99 + d} 12,${99 + d} 26,${104 + d * 0.7} L 26,${116 + d} L -26,${116 + d} Z`, '#ece4d8', 'opacity=".0"');
    s += '</g>';
    s += fill('M -31,82 C -17,73 -6,75 0,77.6 C 6,75 17,73 31,82 C 17,78.6 6,80.6 0,82 C -6,80.6 -17,78.6 -31,82 Z', LIP.upper);
    s += fill(`M -27,${99 + d * 0.7} C -14,${108.5 + d} 14,${108.5 + d} 27,${99 + d * 0.7} C 20,${115 + d} -20,${115 + d} -27,${99 + d * 0.7} Z`, LIP.lower);
    s += fill(ell(-3, 111 + d, 8, 2), LIP.hi, 'opacity=".7"');
    s += tline(md, 3);
    s += tline(`M -10,${118.5 + d} C -4,${120.5 + d} 4,${120.5 + d} 10,${118.5 + d}`, LINE.hair * 1.2, 'opacity=".55"');
    s += both(tline('M -36,76 C -40,84 -40,94 -35,102', LINE.hair * 1.2, 'opacity=".7"'));
    s += both(tline('M -27,58 C -38,66 -43,76 -43,88', LINE.hair * 1.1, 'opacity=".45"'));
  }
  return s;
}


function headArt({ eyes, mouthKind }) {
  const d = mouthKind === 'shout' ? 15 : 0;
  const face = facePath(d), id = uid('f'), rnd = rng(77);
  const LW = LINE.outer * 0.86;
  let s = inkPass([EAR_L, EAR_R, face], LW);
  // ears
  s += fill(EAR_L, SKIN.base) + fill('M -84,-6 C -94,-12 -96,10 -93,24 C -90,34 -86,38 -82,36 Z', SKIN.shade) + tline('M -91,-2 C -95,8 -94,24 -88,33', LINE.hair * 1.2);
  s += fill(EAR_R, SKIN.shade) + fill('M 88,-6 C 99,-12 102,10 98,26 C 95,36 90,40 86,38 Z', SKIN.deep, 'opacity=".6"') + tline('M 96,-4 C 102,8 100,26 92,35', LINE.hair * 1.2);
  s += `<clipPath id="${id}"><path d="${face}"/></clipPath>`;
  s += `<g clip-path="url(#${id})">`;
  s += fill(face, SKIN.base);
  // scalp under the hair sprite (so the springy hair never reveals skin) + short faded sides
  s += fill('M -92,8 C -96,-100 -40,-122 2,-122 C 42,-122 98,-100 94,8 L 83,8 C 85,-14 83,-30 77,-40 C 62,-52 30,-58 0,-58 C -30,-58 -58,-52 -72,-40 C -78,-30 -80,-14 -78,8 Z', HAIR.root);
  s += fill('M -92,8 L -78,8 C -80,-14 -78,-30 -72,-40 L -92,-40 Z M 94,8 L 83,8 C 85,-14 83,-30 77,-40 L 94,-40 Z', HAIR.deep, 'opacity=".5"');
  // --- form: screen-right side plane and under-jaw in shadow
  s += fill(`M 88,-52 C 92,-20 92,15 87,46 C 83,${70 + d * 0.3} 72,${90 + d * 0.6} 55,${106 + d * 0.8} C 42,${114 + d} 30,${120 + d} 20,${123 + d} C 34,${110 + d * 0.8} 46,${94 + d * 0.5} 52,74 C 58,56 56,40 50,26 C 46,10 52,-30 88,-52 Z`, SKIN.shade);
  s += fill(`M -58,${100 + d * 0.8} C -42,${116 + d} -20,${125 + d} -4,${126 + d} C 12,${126 + d} 30,${122 + d} 44,${112 + d} C 28,${117 + d} 10,${119 + d} -4,${119 + d} C -22,${119 + d} -42,${112 + d} -58,${100 + d * 0.8} Z`, SKIN.shade, 'opacity=".85"');
  // cheek hollow on the lit side
  s += fill(`M -80,36 C -74,56 -66,72 -54,${86 + d * 0.4} C -60,70 -62,54 -62,40 C -68,34 -76,32 -80,36 Z`, SKIN.shade, 'opacity=".5"');
  s += `<g transform="translate(${AX},0)">`;
  // brow ridge + sockets
  s += fill('M -70,-6 C -50,-16 -20,-12 -8,-2 L 8,-2 C 20,-12 50,-16 72,-6 C 74,4 70,12 62,16 C 52,4 30,2 16,14 L 10,20 L -10,20 L -16,14 C -30,2 -52,4 -62,16 C -70,12 -72,4 -70,-6 Z', SKIN.shade, 'opacity=".62"');
  s += fill('M 12,-6 C 30,-14 54,-14 72,-6 C 74,4 70,12 62,16 C 50,6 30,4 16,14 Z', SKIN.deep, 'opacity=".25"');
  // nose planes: lit bridge, shadowed screen-right side, shadow under the tip
  s += fill('M 4,6 C 8,28 12,44 19,55 C 24,62 21,69 12,70 C 13,56 6,34 0,6 Z', SKIN.shade);
  s += fill('M -19,66 C -9,73.5 9,73.5 19,66 C 14,80 -14,80 -19,66 Z', SKIN.shade);
  s += fill(ell(-4, 53, 5.5, 8), SKIN.hi, 'opacity=".8"') + fill('M -6,2 C -8,20 -8,34 -6,46 L -1,46 C -2,32 -2,18 -1,2 Z', SKIN.hi, 'opacity=".55"');
  s += '</g>';
  s += fill(ell(-52, 44, 14, 6), SKIN.hi, 'opacity=".2"');
  s += fill(ell(-50, 58, 19, 11), '#e0664e', 'opacity=".08"') + fill(ell(40, 58, 17, 10), '#e0664e', 'opacity=".06"') + fill(ell(AX, 58, 12, 8), '#e0664e', 'opacity=".12"');
  // --- stubble: a tone mass along jaw, chin and round the mouth, cheeks left clear, plus stipple
  const k = d;
  const stub = `M -84,10 C -85,40 -79,70 -66,${91 + k * 0.5} C -57,${104 + k * 0.8} -44,${116 + k} -30,${122 + k} C -21,${126 + k} -12,${127 + k} -4,${127 + k} C 6,${127 + k} 16,${126 + k} 25,${122 + k} C 41,${116 + k} 56,${104 + k * 0.8} 67,${91 + k * 0.5} C 80,70 88,40 87,10 L 81,24 C 80,50 73,68 62,${82 + k * 0.4} C 54,${91 + k * 0.5} 44,${92 + k * 0.5} 38,${85 + k * 0.4} C 34,78 28,73 20,71 C 12,69 6,71 2,73 C -3,75 -9,75 -14,73 C -18,71 -24,69 -32,72 C -40,74 -44,80 -48,${86 + k * 0.4} C -54,${92 + k * 0.5} -60,${90 + k * 0.5} -65,${82 + k * 0.4} C -74,68 -78,50 -79,24 Z`;
  const sid = uid('s');
  s += `<clipPath id="${sid}"><path d="${stub}"/></clipPath>`;
  s += fill(stub, '#7d5c40', 'opacity=".3"');
  s += `<g clip-path="url(#${sid})">` + stroke(stub, '#7d5c40', 9, 'opacity=".0"');
  let dots = '';
  for (let i = 0; i < 620; i++) {
    const x = (rnd() * 2 - 1) * 86, y = 12 + rnd() * (116 + d);
    const a = Math.PI / 2 + (rnd() - 0.5) * 1.1 + x * 0.006, l = 1.4 + rnd() * 2.4;
    dots += `M${r2(x)},${r2(y)}l${r2(Math.cos(a) * l)},${r2(Math.sin(a) * l)}`;
  }
  s += stroke(dots, '#5f452e', 1.15, 'opacity=".55"') + '</g>';
  s += `<g transform="translate(${AX},0)">` + fill(`M -17,${102 + d} C -7,${107 + d} 7,${107 + d} 17,${102 + d} C 11,${112 + d} -11,${112 + d} -17,${102 + d} Z`, SKIN.shade, 'opacity=".8"') + '</g>';
  s += fill(ell(AX, 117 + d, 15, 4), SKIN.hi, 'opacity=".3"');
  s += '</g>';
  // --- features (on the 3/4 axis; the far eye is a touch narrower)
  s += `<g transform="translate(${AX},0)">`;
  s += `<g transform="translate(0,3)"><g transform="translate(2.5,0) scale(.94,1)">${brow(eyes)}${eye(eyes)}</g>${flip(brow(eyes) + eye(eyes))}</g>`;
  // nose: bridge contour on the far side, tip, wings, nostrils
  s += tline('M -8,24 C -10,36 -13,45 -17,51', LINE.hair * 1.3, 'opacity=".7"');
  s += tline('M -17,51 C -24,57 -23,66.5 -15,67.5', LINE.inner);
  s += tline('M 19,53 C 25,59 23,67 16,68', LINE.inner * 0.95);
  s += tline('M -14,66.6 C -10,71.6 -5,68 -1,71 C 4,68 10,71.6 14,66.6', LINE.inner);
  s += fill('M -13,65.4 c 2,-3.2 6,-3.4 7.8,0.4 c -2.6,1.6 -5.8,1.4 -7.8,-0.4 Z M 13.5,65.6 c -2.6,-3.6 -7.6,-3.6 -9.4,0.6 c 3.2,1.6 7,1.6 9.4,-0.6 Z', '#3a1c14');
  s += tline('M -3,76 C -4,79 -4,81 -3,83', LINE.hair, 'opacity=".3"');
  s += mouth(mouthKind, d);
  s += '</g>';
  // cheekbone, jaw corner and ear overlaps
  s += tline('M -81,-14 C -84,8 -83,28 -80,44', LINE.inner, 'opacity=".9"');
  s += tline('M 85,-14 C 88,8 88,28 85,44', LINE.inner, 'opacity=".9"');
  s += tline(`M -74,58 C -70,70 -64,80 -56,${88 + d * 0.4}`, LINE.hair * 1.1, 'opacity=".45"');
  s += tline(`M 30,${112 + d} C 20,${116 + d} 8,${118 + d} -4,${118 + d}`, LINE.hair, 'opacity=".35"');
  return s;
}

const HEAD_VB = [820, 60, 290, 320];
export function heads() {
  const mk = (name, eyes, mouthKind, replaces) => ({
    name, replaces, vb: HEAD_VB, pivot: PIV.head,
    svg: wrap({ vb: HEAD_VB, body: `<g transform="${T}">${headArt({ eyes, mouthKind })}</g>`, rimL: 0.9 }),
  });
  return [
    mk('head', 'down', 'calm'),
    mk('head_eyesUp', 'up', 'smile', 'head'),
    mk('head_eyesClosed', 'closed', 'bliss', 'head'),
    mk('head_shout', 'joy', 'shout', 'head'),
  ];
}

// ------------------------------------------------------------------ hair
// Short textured crop: compact clumped silhouette, tight curl marks, darker faded sides.
export function hair() {
  const vb = [840, 60, 250, 200];
  const rnd = rng(2024);
  const base = 'M -87,-12 C -95,-58 -84,-100 -52,-117 C -30,-128 32,-128 54,-117 C 87,-100 99,-58 91,-12 C 87,-20 85,-30 82,-40 C 76,-50 62,-55 46,-57 C 32,-64 12,-59 0,-62 C -14,-57 -32,-64 -46,-57 C -60,-55 -73,-50 -79,-40 C -82,-30 -84,-20 -87,-12 Z';
  const crown = [base], fringe = [];
  const N = 26;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), a = Math.PI * (1.06 + 0.88 * t);
    const r = 7 + rnd() * 3.2;
    crown.push(circ(2 + Math.cos(a) * (89 - r * 0.7), -32 + Math.sin(a) * (95 - r * 0.7), r));
  }
  for (let x = -62; x <= 64; x += 10.5) {
    const r = 5 + rnd() * 2.6;
    fringe.push(circ(x + (rnd() - 0.5) * 4, -56 - Math.cos(x / 44) * 4 + (rnd() - 0.5) * 4, r));
  }
  const ds = [...crown, ...fringe];
  const id = uid('h'), top = uid('ht');
  // heavy contour on the crown only; the hairline is a fine dark-blonde edge
  let s = `<clipPath id="${top}"><path d="M -130,-150 L 130,-150 L 130,0 L 84,0 L 78,-46 L -76,-46 L -82,0 L -130,0 Z"/></clipPath>`;
  s += inkPass(crown, LINE.outer * 0.8, `clip-path="url(#${top})"`);
  s += `<g fill="${HAIR.deep}" stroke="${HAIR.deep}" stroke-width="3.6" stroke-linejoin="round">${fringe.map((d) => `<path d="${d}"/>`).join('')}<path d="${base}"/></g>`;
  s += `<clipPath id="${id}">${ds.map((d) => `<path d="${d}"/>`).join('')}</clipPath><g clip-path="url(#${id})">`;
  s += fillPass(ds, HAIR.base);
  // tone: faded sides, shadowed roots along the hairline, screen-right in shadow, lit crown
  s += fill('M -100,0 L -100,-70 C -88,-58 -80,-52 -70,-50 L -76,-30 L -82,0 Z M 104,0 L 104,-70 C 90,-58 82,-52 72,-50 L 79,-30 L 86,0 Z', HAIR.root);
  s += fill('M -100,0 L -100,-40 L -78,-40 L -82,0 Z M 104,0 L 104,-40 L 80,-40 L 86,0 Z', HAIR.deep, 'opacity=".4"');
  s += fill('M 34,-136 C 74,-118 98,-80 102,-40 L 102,0 L 72,-44 C 64,-70 54,-100 34,-136 Z', HAIR.shade, 'opacity=".9"');
  s += fill('M -80,-42 C -50,-62 50,-62 82,-42 L 82,-58 C 50,-76 -50,-76 -80,-58 Z', HAIR.shade, 'opacity=".75"');
  s += fill(ell(-22, -104, 44, 14), HAIR.hi, 'opacity=".6"');
  // texture: short tight curl marks arranged in clumps
  const arc = (x, y, r, a0, sweep) => {
    const a1 = a0 + sweep;
    return `M${r2(x + Math.cos(a0) * r)},${r2(y + Math.sin(a0) * r)}A${r2(r)},${r2(r)} 0 0 ${sweep > 0 ? 1 : 0} ${r2(x + Math.cos(a1) * r)},${r2(y + Math.sin(a1) * r)}`;
  };
  const L = { shade: '', deep: '', hi: '', ink: '' };
  for (let gy = -122; gy < -50; gy += 10.5) for (let gx = -84; gx < 90; gx += 11) {
    const x = gx + (rnd() - 0.5) * 9 + ((gy / 10.5) % 2 ? 5 : 0), y = gy + (rnd() - 0.5) * 8;
    const edge = (x * x) / (90 * 90) + ((y + 34) * (y + 34)) / (96 * 96);
    if (edge > 0.98 || y > -50) continue;
    const r = 3.4 + rnd() * 2.4, a0 = rnd() * 6.28, sw = (rnd() < 0.5 ? -1 : 1) * (2.2 + rnd() * 1.8);
    const lit = x < 10 && y < -78;
    L.shade += arc(x, y, r, a0, sw);
    if (rnd() < (lit ? 0.7 : 0.3)) L.hi += arc(x - 1.6, y - 1.6, r * 0.8, a0 + 0.4, sw * 0.6);
    if (rnd() < 0.34) L.deep += arc(x + 1.2, y + 1.4, r * 1.05, a0 + 2.6, sw * 0.5);
    if (rnd() < 0.13) L.ink += arc(x + 1.2, y + 1.6, r * 1.1, a0 + 2.8, sw * 0.42);
  }
  for (let i = 0; i < 90; i++) { // clipped sides: tiny ticks
    const sx = rnd() < 0.5 ? -1 : 1, x = sx * (73 + rnd() * 16) + 2, y = -50 + rnd() * 40;
    L.deep += `M${r2(x)},${r2(y)}l${r2(sx * 1.2)},${r2(2.6 + rnd() * 2.6)}`;
  }
  s += stroke(L.shade, HAIR.shade, 2.4) + stroke(L.deep, HAIR.deep, 1.7, 'opacity=".85"') + stroke(L.hi, HAIR.hi, 2.1) + stroke(L.ink, INK, LINE.hair, 'opacity=".7"');
  s += '</g>';
  return { name: 'hair', vb, pivot: PIV.hair, svg: wrap({ vb, body: `<g transform="${T}">${s}</g>`, rimL: 0.45, rimR: 0.5, rimExclude: `<rect x="840" y="168" width="250" height="100"/><rect x="884" y="140" width="156" height="60"/>` }) };
}

// ------------------------------------------------------------------ headphones
// Chunky closed-back over-ear cups hugging the head; the band sits down in the hair.
export function headphones() {
  const vb = [800, 60, 320, 520];
  const band = 'M -97,-34 C -102,-98 -60,-127 2,-127 C 64,-127 106,-98 101,-34';
  let s = '';
  // cable from the screen-left cup, falling across the scarf and fading out against the waistcoat
  const cable = 'M -108,50 C -116,96 -108,150 -100,196 C -94,232 -96,268 -104,300';
  const cg = uid('cg');
  s += `<linearGradient id="${cg}" gradientUnits="userSpaceOnUse" x1="0" y1="200" x2="0" y2="300"><stop offset="0" stop-color="${INK}"/><stop offset="1" stop-color="${INK}" stop-opacity="0"/></linearGradient>`;
  s += `<path d="${cable}" fill="none" stroke="url(#${cg})" stroke-width="4.4" stroke-linecap="round"/>`;
  s += stroke('M -109.6,60 C -116.6,100 -110,150 -101.6,196', PHONE.edge, 1.2, 'opacity=".8"');
  s += stroke(band, INK, 17) + stroke(band, PHONE.body, 12);
  s += stroke('M -93,-50 C -92,-96 -56,-121 2,-121', PHONE.edge, 2, 'opacity=".8"');
  const cup = () => {
    let g = '';
    // yoke + slider
    g += `<path d="M -104,-52 L -90,-52 L -88,-18 L -108,-18 Z" fill="${PHONE.metal}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`;
    g += stroke('M -99,-48 L -98,-22', '#c9cedd', 1.6);
    // cushion (against the head), then the shell
    g += `<path d="M -84,-30 C -92,-34 -98,-20 -98,4 C -98,28 -92,44 -84,40 C -80,26 -78,-16 -84,-30 Z" fill="${PHONE.edge}" stroke="${INK}" stroke-width="${LINE.outer * 0.75}" stroke-linejoin="round"/>`;
    g += stroke('M -90,-22 C -94,-8 -94,18 -90,32', '#585c70', 2);
    g += `<path d="M -92,-40 C -112,-44 -128,-24 -128,4 C -128,32 -112,54 -92,50 C -86,48 -84,28 -84,4 C -84,-18 -86,-38 -92,-40 Z" fill="${PHONE.body}" stroke="${INK}" stroke-width="${LINE.outer * 0.8}" stroke-linejoin="round"/>`;
    g += `<path d="M -98,-30 C -112,-30 -120,-14 -120,4 C -120,24 -112,40 -98,40 C -94,28 -92,-18 -98,-30 Z" fill="${PHONE.panel}"/>`;
    g += stroke('M -104,-26 C -114,-20 -116,-6 -116,4', PHONE.edge, 2);
    g += `<circle cx="-106" cy="6" r="4.4" fill="${P.brass}" stroke="${INK}" stroke-width="1.6"/><circle cx="-107.2" cy="4.8" r="1.2" fill="#fff3c9"/>`;
    return g;
  };
  s += `<g transform="translate(-1,0)">${cup()}</g><g transform="translate(5,0)">${flip(cup())}</g>`;
  // rim only on the outside of the headset: nothing on the inner band edge or where the cups meet the face
  const rimEx = `<g transform="${T}"><path d="${ell(2, -24, 97, 97)}"/><rect x="-96" y="-60" width="196" height="130"/></g>`;
  return { name: 'headphones', vb, pivot: PIV.headphones, svg: wrap({ vb, body: `<g transform="${T}">${s}</g>`, rimExclude: rimEx, rimL: 0.6, rimR: 0.8 }) };
}
