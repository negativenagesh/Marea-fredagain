// Torso, chest (tee + open conductor waistcoat), neck, upper arms and forearms.
import { INK, LINE, PALETTE as P, LIGHT, SKIN, NAVY_HI, PIV, wrap, mirror, mirrorVb, mirrorPt, inkPass, fillPass, celFill, line, tline, stroke, fill, circ, ell, uid, r2 } from './lib.mjs';

// Inner (front) edge of the screen-left waistcoat panel; one drawing is shared by chest and torso
// so the two parts line up exactly at rest.
const EDGE = 'M 903,340 C 899,388 892,420 888,450 C 882,520 878,600 876,658 C 875,700 874,750 873,794';
const edgeX = (y) => (y <= 450 ? 903 - (y - 352) * 0.153 : y <= 658 ? 888 - (y - 450) * 0.0577 : 876 - (y - 658) * 0.022);
const CHEST_HALF = 'M 960,348 L 908,348 C 872,354 800,364 745,372 C 712,376 694,392 692,414 C 694,442 706,458 720,470 C 732,540 748,600 766,660 L 960,660 Z';
const TORSO_HALF = 'M 960,600 L 772,600 C 762,600 757,612 760,626 C 763,640 765,650 767,660 C 775,700 784,745 792,787 L 960,787 Z';

function button(x, y, r = 8.5) {
  return `<circle cx="${x + 1.5}" cy="${y + 2.5}" r="${r + 1.5}" fill="${P.navyDark}"/>` +
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${P.brass}" stroke="${INK}" stroke-width="2.2"/>` +
    `<path d="M ${x - r + 2},${y + 1} a ${r - 2},${r - 2} 0 0 0 ${2 * r - 4},0 a ${r - 2},${r - 2} 0 0 1 ${-(2 * r - 4)},0" fill="${P.brassDark}" opacity=".0"/>` +
    `<path d="M ${x - r * 0.62},${y + r * 0.3} a ${r * 0.7},${r * 0.7} 0 0 0 ${r * 1.24},0" fill="none" stroke="${P.brassDark}" stroke-width="2"/>` +
    `<circle cx="${x - 2.4}" cy="${y - 2.6}" r="2" fill="#fff3c9"/>`;
}
function buttonhole(x, y) {
  return stroke(`M ${x - 9},${y} L ${x + 7},${y}`, P.brass, 3.4) + stroke(`M ${x - 9},${y} L ${x + 7},${y}`, P.brassDark, 1, 'stroke-dasharray="2 2.4"');
}
/** Embroidered brass wheel with a star hub (no text). */
function wheelMotif(cx, cy, r) {
  let s = '';
  const st = (d, w = 2.6, c = P.brass) => stroke(d, c, w);
  s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${P.brassDark}" stroke-width="5.2"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${P.brass}" stroke-width="3.2" stroke-dasharray="5 1.6"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="${r - 6}" fill="none" stroke="${P.brass}" stroke-width="1.4" opacity=".8"/>`;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    s += st(`M ${r2(cx + Math.cos(a) * 9)},${r2(cy + Math.sin(a) * 9)} L ${r2(cx + Math.cos(a) * (r - 6))},${r2(cy + Math.sin(a) * (r - 6))}`, 2.4);
  }
  // five-point star hub
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 4.6 : 10.5;
    d += `${i ? 'L' : 'M'}${r2(cx + Math.cos(a) * rr)},${r2(cy + Math.sin(a) * rr)}`;
  }
  s += `<path d="${d}Z" fill="${P.brass}" stroke="${P.brassDark}" stroke-width="1.2" stroke-linejoin="round"/>`;
  // little wings / laurel strokes either side
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) {
    const x0 = cx + sx * (r + 5), y0 = cy + 6 - k * 7;
    s += st(`M ${x0},${y0} q ${sx * 9},${-3 - k} ${sx * (16 - k * 2)},${-9 - k * 1.5}`, 2.6 - k * 0.3);
  }
  return s;
}


/** Tee + open waistcoat, drawn once in stage space and clipped by the chest and torso silhouettes. */
function frontArt() {
  let s = `<rect x="600" y="320" width="720" height="480" fill="${P.tee}"/>`;
  // --- tee: shadow cast by head/scarf, shadows beside the waistcoat edges, long soft folds
  s += fill('M 880,340 L 1040,340 L 1040,470 C 1024,506 992,520 962,520 C 930,520 898,506 880,470 Z', P.teeShade);
  s += stroke(EDGE, P.teeShade, 34);
  s += mirror(stroke(EDGE, P.teeShade, 14));
  s += fill('M 932,530 C 950,590 948,680 926,792 L 950,792 C 962,680 960,590 932,530 Z', P.teeShade, 'opacity=".8"');
  s += fill('M 1002,560 C 996,640 1004,720 1018,792 L 1040,792 C 1016,720 1006,640 1002,560 Z', P.teeShade, 'opacity=".8"');
  s += fill('M 968,600 C 974,660 974,730 968,792 L 980,792 C 984,730 982,660 968,600 Z', P.teeShade, 'opacity=".5"');
  s += fill('M 870,748 C 920,768 1004,770 1052,750 L 1052,792 L 870,792 Z', P.teeShade, 'opacity=".5"');
  s += fill('M 1046,470 C 1030,500 1012,520 990,530 C 1014,528 1036,514 1048,492 Z', P.teeShade, 'opacity=".9"');
  s += tline('M 921,524 C 940,580 944,680 930,790', LINE.hair * 1.3, 'opacity=".75"');
  s += tline('M 996,548 C 992,630 998,720 1010,790', LINE.hair * 1.3, 'opacity=".75"');
  s += tline('M 966,522 C 971,546 970,566 964,590', LINE.hair * 1.1, 'opacity=".55"');
  s += tline('M 902,570 C 908,630 908,690 902,750', LINE.hair * 1.1, 'opacity=".5"');
  s += tline('M 1030,520 C 1022,560 1022,600 1028,650', LINE.hair * 1.1, 'opacity=".5"');
  s += tline('M 1044,478 C 1030,504 1012,520 992,528', LINE.hair * 1.2, 'opacity=".6"');
  // crew-neck collar
  const collar = 'M 900,346 C 898,396 930,418 960,418 C 990,418 1022,396 1020,346';
  s += stroke(collar, INK, 19) + stroke(collar, P.tee, 14) + stroke(collar, P.teeShade, 14, 'stroke-dasharray="1.6 5" opacity=".9"');
  // --- waistcoat panels
  const panelD = 'M 903,340 C 899,388 892,420 888,450 C 882,520 878,600 876,658 C 875,700 874,750 873,794 L 600,794 L 600,320 L 903,320 Z';
  const lapel = 'M 903,340 C 899,388 892,420 888,450 C 884,496 881,540 879,586 C 862,540 852,470 858,410 C 862,382 880,356 903,340 Z';
  const panel = (right) => {
    let g = fill(panelD, P.navy);
    g += fill('M 906,346 C 872,352 800,362 745,370 C 770,386 820,386 858,382 Z', NAVY_HI, 'opacity=".5"');
    g += fill('M 716,462 C 730,540 748,600 766,660 C 775,700 784,745 792,794 L 826,794 C 814,700 802,640 792,600 C 780,548 768,500 754,456 Z', P.navyDark, right ? '' : 'opacity=".62"');
    g += fill('M 822,440 C 836,520 842,640 838,794 L 853,794 C 857,640 852,520 836,436 Z', P.navyDark, 'opacity=".7"');
    g += fill('M 776,480 C 790,500 808,506 826,500 C 810,516 790,514 776,480 Z', P.navyDark, 'opacity=".8"');
    g += fill('M 800,700 C 820,716 846,718 868,708 L 868,724 C 846,734 820,730 800,700 Z', P.navyDark, 'opacity=".6"');
    g += stroke('M 808,450 C 822,530 826,640 822,792', NAVY_HI, 2.2, 'opacity=".8"');
    g += tline('M 772,476 C 788,498 808,506 828,498', LINE.hair * 1.2, 'opacity=".6"');
    g += tline('M 796,696 C 818,714 846,716 868,706', LINE.hair * 1.2, 'opacity=".55"');
    g += tline('M 842,362 C 846,370 846,378 844,386', LINE.hair * 1.2, 'opacity=".7"');
    // armhole: bound edge with brass piping, visible round the sleeve
    g += stroke('M 762,372 C 772,408 768,446 742,476', P.navyDark, 9, 'opacity=".9"');
    g += stroke('M 765,373 C 775,408 771,446 746,476', P.brass, 2.4);
    g += tline('M 770,372 C 781,408 777,448 751,480', LINE.hair * 1.2, 'opacity=".8"');
    // turned-back lapel facing along the open edge
    g += fill(lapel, NAVY_HI) + fill('M 879,586 C 862,540 852,470 858,410 C 858,470 866,540 879,586 Z', P.navyDark);
    g += tline('M 903,342 C 880,358 862,384 858,410 C 852,470 862,540 879,586', LINE.inner);
    g += stroke('M 895,356 C 878,372 868,392 866,412 C 862,460 868,512 876,548', P.brass, 2.2, 'opacity=".9"');
    g += `<g transform="translate(-9,0)"><path d="M 886.6,600 C 884,640 883,700 882,794" fill="none" stroke="${P.brass}" stroke-width="3"/></g>`;
    g += tline(EDGE, LINE.inner * 1.3);
    return g;
  };
  s += panel(false) + mirror(panel(true));
  s += wheelMotif(1124, 552, 24);
  for (const y of [616, 685, 754]) { s += buttonhole(edgeX(y) - 21, y); s += button(1920 - edgeX(y) + 22, y); }
  // welt pocket and watch chain on the screen-right panel
  s += stroke('M 1078,716 L 1124,709', P.navyDark, 7) + stroke('M 1078,713 L 1124,706', NAVY_HI, 1.8) + line('M 1078,719.5 L 1124,712.5', LINE.hair);
  const chain = `M ${1920 - edgeX(685) + 22},692 C 1072,724 1094,734 1106,712`;
  s += stroke(chain, P.brassDark, 4.4) + stroke(chain, P.brass, 2.4, 'stroke-dasharray="3.2 2.2"');
  return s;
}

// ------------------------------------------------------------------ torso
export function torso() {
  const vb = [740, 590, 440, 200];
  const id = uid('t');
  let s = `<clipPath id="${id}"><path d="${TORSO_HALF}"/><path d="${TORSO_HALF}" transform="translate(1920,0) scale(-1,1)"/></clipPath>`;
  s += `<g clip-path="url(#${id})">${frontArt()}</g>`;
  // contour: sides only (the bottom edge tucks behind the booth, the top is under the chest)
  const sideInk = 'M 760,630 C 763,640 765,650 767,660 C 775,700 784,745 792,787';
  s += stroke(sideInk, INK, LINE.outer) + mirror(stroke(sideInk, INK, LINE.outer));
  const rimEx = `<rect x="740" y="590" width="440" height="50"/>`;
  return { name: 'torso', vb, pivot: PIV.torso, svg: wrap({ vb, body: s, rimExclude: rimEx }) };
}

// ------------------------------------------------------------------ chest
export function chest() {
  const vb = [660, 320, 600, 350];
  const id = uid('ch'), ic = uid('ic');
  const halfR = `<path d="${CHEST_HALF}" transform="translate(1920,0) scale(-1,1)"/>`;
  let s = `<clipPath id="${ic}"><rect x="660" y="320" width="600" height="345"/></clipPath>`;
  s += `<g fill="${INK}" stroke="${INK}" stroke-width="${2 * LINE.outer}" stroke-linejoin="round" clip-path="url(#${ic})"><path d="${CHEST_HALF}"/>${halfR}</g>`;
  s += `<clipPath id="${id}"><path d="${CHEST_HALF}"/>${halfR}</clipPath>`;
  const fm = uid('fm'), fg = uid('fg');
  s += `<linearGradient id="${fg}" gradientUnits="userSpaceOnUse" x1="0" y1="632" x2="0" y2="660"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>`;
  s += `<mask id="${fm}" maskUnits="userSpaceOnUse" x="660" y="320" width="600" height="350"><rect x="660" y="320" width="600" height="350" fill="url(#${fg})"/></mask>`;
  s = `<g mask="url(#${fm})">${s}<g clip-path="url(#${id})">${frontArt()}</g></g>`;
  const rimEx = `<rect x="660" y="626" width="600" height="30"/><rect x="880" y="320" width="160" height="70"/>`;
  return { name: 'chest', vb, pivot: PIV.chest, svg: wrap({ vb, body: s, rimExclude: rimEx }) };
}

// ------------------------------------------------------------------ neck
export function neck() {
  const vb = [880, 250, 160, 200];
  const d = 'M 913,318 A 47 47 0 0 1 1007,318 C 1007,340 1009,356 1013,370 C 1008,394 986,406 960,406 C 934,406 912,394 907,370 C 911,356 913,340 913,318 Z';
  const id = uid('n');
  let s = '';
  s += `<clipPath id="${id}"><path d="${d}"/></clipPath>`;
  s += `<g clip-path="url(#${id})">`;
  s += fill(d, SKIN.base);
  s += fill('M 986,300 L 1030,300 L 1030,440 L 998,440 C 1002,400 998,350 986,300 Z', SKIN.shade, 'opacity=".85"');
  // cast shadow of the jaw
  s += fill('M 900,290 L 1020,290 L 1020,356 C 1004,380 982,392 960,392 C 938,392 916,380 900,356 Z', SKIN.shade);
  s += fill('M 900,290 L 1020,290 L 1020,340 C 1000,360 980,368 960,368 C 940,368 920,360 900,340 Z', SKIN.deep, 'opacity=".6"');
  s += tline('M 926,348 C 932,370 942,388 954,400', LINE.hair * 1.2, 'opacity=".7"');
  s += tline('M 994,348 C 988,370 978,388 966,400', LINE.hair * 1.2, 'opacity=".7"');
  s += tline('M 953,374 C 957,381 963,381 967,374', LINE.hair, 'opacity=".6"');
  s += '</g>';
  const side = 'M 913,326 C 913,342 911,356 907,370';
  s += tline(side, LINE.outer * 0.85) + mirror(tline(side, LINE.outer * 0.85));
  const rimEx = `<rect x="880" y="250" width="160" height="78"/><rect x="880" y="372" width="160" height="80"/>`;
  return { name: 'neck', vb, pivot: PIV.neck, svg: wrap({ vb, body: s, rimExclude: rimEx }) };
}

// ------------------------------------------------------------------ arms
// Drawn for the SCREEN-LEFT arm along +y from its joint, then rotated into the rest
// (working) pose: elbows out, forearms angled down-forward onto the gear. The right arm
// is the mirror. `sh` = local side that carries the form shadow (always screen-right / underside).
export const ARM_REST = { upper: 104, fore: 68, hand: 76 }; // screen-left arm, stage degrees (90 = straight down)
const D = Math.PI / 180;
const UA_LEN = 240, FA_LEN = 230;
export const ELBOW_L = [PIV.upperArm_L[0] + Math.cos(ARM_REST.upper * D) * UA_LEN, PIV.upperArm_L[1] + Math.sin(ARM_REST.upper * D) * UA_LEN];
export const WRIST_L = [ELBOW_L[0] + Math.cos(ARM_REST.fore * D) * FA_LEN, ELBOW_L[1] + Math.sin(ARM_REST.fore * D) * FA_LEN];

/** local frame: joint at (0,0), bone toward +y */
function upperArmArt(sh) {
  const L = UA_LEN;
  // bare arm: biceps / triceps swell, full contour round the elbow cap (it sits behind the forearm)
  const arm = `M -40,40 C -47,90 -47,150 -36,${L - 22} C -35,${L - 10} -34,${L - 4} -34,${L} A 34 34 0 0 0 34,${L} C 34,${L - 8} 36,${L - 20} 39,${L - 40} C 46,${L - 90} 46,80 40,40 Z`;
  let s = inkPass([arm], LINE.outer);
  s += celFill([arm], SKIN.base, SKIN.shade, -sh * 16, -4,
    fill(ell(-sh * 14, 176, 9, 30), SKIN.hi, 'opacity=".5"') +
    // shadow cast by the sleeve hem
    fill('M -60,120 C -20,140 30,138 60,124 L 60,150 C 30,166 -20,168 -60,152 Z', SKIN.shade, 'opacity=".9"') +
    fill(ell(sh * 4, L + 4, 20, 16), SKIN.shade, 'opacity=".45"')).svg;
  s += tline(`M ${sh * 8},150 C ${sh * 17},176 ${sh * 18},200 ${sh * 11},222`, LINE.hair * 1.25, 'opacity=".65"');
  s += tline(`M ${-sh * 27},190 C ${-sh * 22},208 ${-sh * 20},220 ${-sh * 23},232`, LINE.hair * 1.1, 'opacity=".5"');
  s += tline(`M ${-sh * 14},${L + 14} q ${sh * 10},9 ${sh * 24},3`, LINE.hair * 1.1, 'opacity=".5"');
  // tee sleeve: deltoid cap centred on the shoulder joint (covers it at any rotation) + loose tube to the hem
  const sleeve = `M -52,-2 C -52,-34 -28,-54 0,-54 C 28,-54 53,-34 53,0 C 55,50 53,96 50,128 C 24,146 -30,152 -62,138 C -63,96 -60,44 -52,-2 Z`;
  s += inkPass([sleeve], LINE.outer);
  s += celFill([sleeve], P.tee, P.teeShade, -sh * 15, -8,
    fill(`M ${-sh * 30},-34 C ${-sh * 8},16 ${-sh * 0},76 ${-sh * 8},140 L ${sh * 8},140 C ${sh * 14},76 ${sh * 6},16 ${-sh * 30},-34 Z`, P.teeShade, 'opacity=".7"') +
    fill('M -64,120 C -20,138 30,134 58,116 L 58,160 L -64,160 Z', P.teeShade, 'opacity=".5"') +
    fill(`M ${-sh * 44},40 C ${-sh * 36},70 ${-sh * 36},100 ${-sh * 42},128 L ${-sh * 52},126 C ${-sh * 48},100 ${-sh * 48},70 ${-sh * 44},40 Z`, P.teeShade, 'opacity=".6"')).svg;
  s += tline('M -60,126 C -24,142 28,138 51,118', LINE.hair * 1.4, 'opacity=".8"');
  s += tline(`M ${-sh * 34},-30 C ${-sh * 18},14 ${-sh * 12},56 ${-sh * 15},100`, LINE.hair * 1.4, 'opacity=".75"');
  s += tline(`M ${sh * 24},24 C ${sh * 31},60 ${sh * 31},92 ${sh * 26},120`, LINE.hair * 1.3, 'opacity=".65"');
  s += tline(`M ${-sh * 1},66 C ${sh * 6},92 ${sh * 6},110 ${sh * 1},130`, LINE.hair * 1.1, 'opacity=".55"');
  s += tline(`M ${-sh * 40},50 C ${-sh * 34},76 ${-sh * 34},100 ${-sh * 38},122`, LINE.hair * 1.1, 'opacity=".5"');
  return s;
}
function forearmArt(sh, band) {
  const L = FA_LEN, R = 37.5, r = 24;
  // outer side (local -x) carries the muscle belly below the elbow, inner side runs straighter to the wrist
  const left = `C -48,40 -44,110 -31,${L - 60} C -27,${L - 36} -25,${L - 16} -${r},${L}`;
  const rightUp = `C ${r + 1},${L - 20} 28,${L - 50} 33,${L - 90} C 39,${L - 140} 43,50 ${R},0`;
  const d = `M -${R},0 A ${R} ${R} 0 0 1 ${R},0 C 43,50 39,${L - 140} 33,${L - 90} C 28,${L - 50} ${r + 1},${L - 20} ${r},${L} A ${r} ${r} 0 0 1 -${r},${L} C -25,${L - 16} -27,${L - 36} -31,${L - 60} C -44,110 -48,40 -${R},0 Z`;
  const a = 40 * D, cx = R * Math.cos(a), cy = R * Math.sin(a);
  // contour: both sides + wrist cap, a little way up round the elbow cap, never across its top
  const ink = `M ${r2(-cx)},${r2(-cy)} A ${R} ${R} 0 0 0 -${R},0 ${left} A ${r} ${r} 0 0 0 ${r},${L} ${rightUp} A ${R} ${R} 0 0 0 ${r2(cx)},${r2(-cy)}`;
  let s = celFill([d], SKIN.base, SKIN.shade, -sh * 14, -3,
    fill(ell(-sh * 16, 70, 8, 44), SKIN.hi, 'opacity=".45"') +
    fill(`M ${sh * 2},0 C ${sh * 12},60 ${sh * 12},140 ${sh * 4},${L} L ${sh * 30},${L} L ${sh * 44},0 Z`, SKIN.shade, 'opacity=".35"')).svg;
  s += tline(ink, LINE.outer);
  s += tline(`M ${-sh * 12},6 C ${-sh * 3},50 ${sh * 4},100 ${sh * 6},156`, LINE.hair * 1.25, 'opacity=".55"');
  s += tline(`M ${-sh * 22},-4 q ${sh * 8},10 ${sh * 22},8`, LINE.hair * 1.2, 'opacity=".6"');
  s += tline(`M -20,${L - 16} c 5,-5 9,-3 10,3`, LINE.hair * 1.1, 'opacity=".6"');
  s += tline(`M ${sh * 4},${L - 40} C ${sh * 6},${L - 28} ${sh * 6},${L - 18} ${sh * 4},${L - 8}`, LINE.hair, 'opacity=".45"');
  if (band) {
    const y = L - 30;
    const bd = `M -28.5,${y - 5} C -10,${y + 1} 10,${y + 1} 29,${y - 5} L 28,${y + 6} C 10,${y + 12} -10,${y + 12} -27.5,${y + 6} Z`;
    s += `<path d="${bd}" fill="${P.brass}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`;
    s += stroke(`M -24,${y + 5} C -8,${y + 10} 8,${y + 10} 24,${y + 5}`, P.brassDark, 2.4);
    s += stroke(`M -20,${y - 0.5} C -12,${y + 2} -4,${y + 2.6} 2,${y + 2.6}`, '#fff3c9', 1.8);
  }
  return s;
}

export function arms() {
  const out = [];
  const place = (piv, deg, art) => `<g transform="translate(${r2(piv[0])},${r2(piv[1])}) rotate(${deg - 90})">${art}</g>`;
  const box = (piv, r) => [Math.floor(piv[0] - r), Math.floor(piv[1] - r), 2 * r, 2 * r];
  const sU = PIV.upperArm_L, uvb = box(sU, 320), fvb = box(ELBOW_L, 300);
  // rim must skip the forearm's elbow cap (it sits on top of the upper arm)
  const ex = place(ELBOW_L, ARM_REST.fore, `<rect x="-60" y="-60" width="120" height="60"/>`);
  out.push({ name: 'upperArm_L', vb: uvb, pivot: sU, length: UA_LEN, restAngle: ARM_REST.upper, svg: wrap({ vb: uvb, body: place(sU, ARM_REST.upper, upperArmArt(1)) }) });
  out.push({ name: 'upperArm_R', vb: mirrorVb(uvb), pivot: mirrorPt(sU), length: UA_LEN, restAngle: 180 - ARM_REST.upper, svg: wrap({ vb: mirrorVb(uvb), body: mirror(place(sU, ARM_REST.upper, upperArmArt(-1))) }) });
  out.push({ name: 'forearm_L', vb: fvb, pivot: ELBOW_L, length: FA_LEN, restAngle: ARM_REST.fore, svg: wrap({ vb: fvb, body: place(ELBOW_L, ARM_REST.fore, forearmArt(1, false)), rimExclude: ex }) });
  out.push({ name: 'forearm_R', vb: mirrorVb(fvb), pivot: mirrorPt(ELBOW_L), length: FA_LEN, restAngle: 180 - ARM_REST.fore, svg: wrap({ vb: mirrorVb(fvb), body: mirror(place(ELBOW_L, ARM_REST.fore, forearmArt(-1, true))), rimExclude: mirror(ex) }) });
  return out;
}
