// Striped scarf: scarf_0 = loose wrap resting on the chest, scarf_1..5 = tail chain that
// droops from a knot at the screen-left side of the neck, then curves away to screen-left
// (each segment ~110 px, tapered, generous round overlaps so the chain bends as cloth).
import { INK, LINE, PALETTE as P, PIV, wrap, inkPass, line, tline, stroke, fill, ell, uid, r2 } from './lib.mjs';

const SEG = 110;
const STRIPES = [[P.ember, 23], [P.brass, 8], [P.ice, 23], [P.brass, 8]];
const PERIOD = STRIPES.reduce((a, s) => a + s[1], 0);
export const TAIL_START = [882, 432];
// rest direction of each tail segment, stage degrees (90 = straight down, 180 = screen-left)
export const TAIL_ANGLES = [122, 148, 170, 186, 196];
const halfW = (s) => 27 - (s / (5 * SEG)) * 7; // taper along the whole tail (s = distance from the knot)
const WAVE = 6;

/** stripes across a band running along +x from x0 to x1, with pattern phase s0 at x = 0 */
function bandStripes(x0, x1, h, s0) {
  let s = `<rect x="${x0}" y="${-h}" width="${x1 - x0}" height="${2 * h}" fill="${P.ember}"/>`;
  let x = Math.floor((x0 + s0) / PERIOD) * PERIOD - s0;
  while (x < x1) {
    let o = 0;
    for (const [c, w] of STRIPES) {
      s += `<rect x="${r2(x + o)}" y="${-h}" width="${w + 0.4}" height="${2 * h}" fill="${c}"/>`;
      s += `<rect x="${r2(x + o - 0.7)}" y="${-h}" width="1.4" height="${2 * h}" fill="${INK}" opacity=".32"/>`;
      o += w;
    }
    x += PERIOD;
  }
  return s;
}

/** local frame: joint at (0,0), child joint at (SEG,0); a ribbon whose centre line arches between the joints */
function tailSeg(i) {
  const last = i === 4, first = i === 0, sign = i % 2 ? -1 : 1;
  const xs = first ? -6 : -16, xe = last ? SEG - 4 : SEG + 15;
  const c = (x) => sign * WAVE * Math.sin((Math.PI * x) / SEG), h = (x) => halfW(i * SEG + x);
  const top = [], bot = [];
  for (let x = xs; x <= xe + 0.01; x += (xe - xs) / 16) { top.push([x, c(x) - h(x)]); bot.push([x, c(x) + h(x)]); }
  const pl = (pts) => pts.map((p) => `${r2(p[0])},${r2(p[1])}`).join(' L ');
  const he = h(xe), hs = h(xs);
  const d = `M ${pl(top)} ${last ? 'L' : `A ${r2(he)} ${r2(he)} 0 0 1`} ${pl(bot.slice().reverse())} A ${r2(hs)} ${r2(hs)} 0 0 1 ${r2(top[0][0])},${r2(top[0][1])} Z`;
  const id = uid('sc');
  let s = '';
  if (last) { // fringe
    const cols = [P.ember, P.brass, P.ice];
    for (let k = 0; k < 8; k++) {
      const y = c(xe) - he + 3 + (k * (2 * he - 6)) / 7, l = 18 + ((k * 7) % 5) * 2.6, dy = (k - 3.5) * 1.2;
      const fd = `M ${xe - 2},${r2(y)} q ${l * 0.5},${r2(dy - 2)} ${l},${r2(dy + (k % 2 ? 4 : -2))}`;
      s += stroke(fd, INK, 6.4) + stroke(fd, cols[k % 3], 3.2);
    }
  }
  s += `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">`;
  s += bandStripes(xs - 40, xe + 10, 44, i * SEG + 30);
  // cloth form: shaded lower third, a soft diagonal fold, a lit top edge
  const off = (pts, k) => pts.map((p, j) => [p[0], top[j][1] + (bot[j][1] - top[j][1]) * k]);
  s += `<path d="M ${pl(off(top, 0.66))} L ${pl(bot.slice().reverse())} Z" fill="${P.navyDark}" opacity=".32"/>`;
  s += `<path d="M ${r2(SEG * 0.12)},${r2(c(SEG * 0.12) - h(0))} C ${SEG * 0.4},${r2(-h(0) * 0.2)} ${SEG * 0.6},${r2(h(0) * 0.2)} ${SEG * 0.8},${r2(c(SEG * 0.8) + h(0))} L ${SEG * 0.98},${r2(c(SEG * 0.9) + h(0))} C ${SEG * 0.76},${r2(h(0) * 0.1)} ${SEG * 0.56},${r2(-h(0) * 0.3)} ${SEG * 0.3},${r2(c(SEG * 0.3) - h(0))} Z" fill="${P.navyDark}" opacity=".2"/>`;
  s += `<path d="M ${pl(top)} L ${pl(off(top, 0.12).reverse())} Z" fill="#fff" opacity=".22"/>`;
  s += '</g>';
  // contour: long edges only, so the chain bends without seams
  const cut = (pts) => pts.filter((p) => p[0] >= (first ? xs : -10) && p[0] <= xe);
  s += stroke(`M ${pl(cut(top))}`, INK, LINE.outer * 0.9) + stroke(`M ${pl(cut(bot))}`, INK, LINE.outer * 0.9);
  if (last) s += stroke(`M ${r2(xe)},${r2(c(xe) - he)} L ${r2(xe)},${r2(c(xe) + he)}`, INK, LINE.inner);
  // the far end cap is inked: it hides under the next segment when straight and closes the outside of a bend
  else s += stroke(`M ${r2(xe)},${r2(c(xe) - he)} A ${r2(he)} ${r2(he)} 0 0 1 ${r2(xe)},${r2(c(xe) + he)}`, INK, LINE.outer * 0.9);
  // fold lines
  s += tline(`M ${SEG * 0.16},${r2(c(SEG * 0.16) - h(0) * 0.86)} C ${SEG * 0.4},${r2(-h(0) * 0.3)} ${SEG * 0.56},${r2(h(0) * 0.1)} ${SEG * 0.76},${r2(c(SEG * 0.76) + h(0) * 0.8)}`, LINE.hair * 1.3, 'opacity=".6"');
  s += tline(`M ${SEG * 0.5},${r2(c(SEG * 0.5) + h(0) * 0.3)} C ${SEG * 0.66},${r2(c(SEG * 0.6) + h(0) * 0.46)} ${SEG * 0.84},${r2(c(SEG * 0.8) + h(0) * 0.4)} ${SEG * 1.02},${r2(c(SEG) + h(SEG) * 0.3)}`, LINE.hair * 1.1, 'opacity=".45"');
  if (first) { // the knot the tail hangs from
    const kd = 'M -20,-22 C -6,-32 16,-28 22,-12 C 28,4 24,24 8,29 C -10,34 -26,22 -28,4 C -29,-6 -26,-16 -20,-22 Z';
    const kid = uid('kn');
    s += inkPass([kd], LINE.outer * 0.9);
    s += `<clipPath id="${kid}"><path d="${kd}"/></clipPath><g clip-path="url(#${kid})"><g transform="rotate(64)">${bandStripes(-60, 60, 50, 18)}</g>`;
    s += `<rect x="-40" y="-40" width="80" height="80" fill="${P.navyDark}" opacity=".18"/>` + fill('M -34,6 C -10,22 14,20 30,4 L 30,44 L -34,44 Z', P.navyDark, 'opacity=".34"') + fill('M -22,-20 C -8,-34 18,-32 26,-14 C 10,-24 -8,-24 -22,-20 Z', '#fff', 'opacity=".25"') + '</g>';
    s += tline('M -18,-12 C -6,-2 8,0 22,-8', LINE.hair * 1.3, 'opacity=".65"') + tline('M -24,8 C -10,18 8,18 22,10', LINE.hair * 1.3, 'opacity=".6"');
  }
  return s;
}

function wrapArt() {
  const C = [960, 318];
  // back loop: a loose cowl drooping onto the chest
  const cres = 'M 894,338 C 846,396 874,492 962,492 C 1050,492 1074,396 1026,338 L 1010,338 C 1032,392 1000,426 960,426 C 920,426 888,392 910,338 Z';
  const id = uid('w');
  let s = inkPass([cres], LINE.outer * 0.9);
  s += `<clipPath id="${id}"><path d="${cres}"/></clipPath><g clip-path="url(#${id})">`;
  s += `<rect x="830" y="320" width="260" height="190" fill="${P.ember}"/>`;
  let a = -8;
  while (a < 190) {
    for (const [c, w] of STRIPES) {
      const da = w * 0.46, a0 = (a * Math.PI) / 180, a1 = ((a + da) * Math.PI) / 180;
      s += `<path d="M ${C[0]},${C[1]} L ${r2(C[0] + Math.cos(a0) * 260)},${r2(C[1] + Math.sin(a0) * 260)} L ${r2(C[0] + Math.cos(a1) * 260)},${r2(C[1] + Math.sin(a1) * 260)} Z" fill="${c}"/>`;
      s += stroke(`M ${C[0]},${C[1]} L ${r2(C[0] + Math.cos(a0) * 260)},${r2(C[1] + Math.sin(a0) * 260)}`, INK, 1.4, 'opacity=".32"');
      a += da;
    }
  }
  s += fill('M 856,420 C 880,474 920,494 962,494 C 1004,494 1046,474 1066,420 L 1066,440 C 1040,470 1000,468 962,468 C 924,468 886,466 860,440 Z', P.navyDark, 'opacity=".32"');
  s += fill('M 900,336 C 880,400 924,436 960,436 C 996,436 1040,400 1020,336 Z', P.navyDark, 'opacity=".36"');
  s += fill('M 996,340 L 1080,340 L 1080,500 L 1030,500 C 1054,450 1046,384 996,340 Z', P.navyDark, 'opacity=".2"');
  s += '</g>';
  s += tline('M 894,420 C 906,452 932,472 958,474', LINE.hair * 1.3, 'opacity=".6"');
  s += tline('M 1032,414 C 1024,444 1006,462 986,470', LINE.hair * 1.3, 'opacity=".6"');
  
  // front loop crossing over, running down to the knot on screen-left
  const over = 'M 1042,350 C 1060,366 1058,394 1040,410 C 1004,442 950,464 898,456 C 874,452 858,434 862,414 C 866,396 884,388 900,396 C 940,408 986,392 1012,358 C 1020,346 1034,344 1042,350 Z';
  const id2 = uid('w');
  s += inkPass([over], LINE.outer * 0.9);
  s += `<clipPath id="${id2}"><path d="${over}"/></clipPath><g clip-path="url(#${id2})">`;
  s += `<g transform="translate(960,410) rotate(-21) scale(-1,1)">${bandStripes(-150, 150, 90, 55)}</g>`;
  s += fill('M 860,424 C 900,462 992,444 1054,392 L 1066,420 C 1004,466 900,474 852,446 Z', P.navyDark, 'opacity=".32"');
  s += fill('M 898,388 C 940,402 990,386 1020,354 L 1034,348 C 1004,394 940,412 894,398 Z', '#fff', 'opacity=".22"');
  s += '</g>';
  s += tline('M 910,424 C 950,432 1002,414 1034,384', LINE.hair * 1.3, 'opacity=".55"');
  s += tline('M 1040,362 C 1046,372 1044,384 1036,394', LINE.hair * 1.2, 'opacity=".5"');
  return s;
}

export function scarf() {
  const out = [];
  const vb0 = [830, 320, 260, 190];
  out.push({ name: 'scarf_0', vb: vb0, pivot: PIV.scarf_0, svg: wrap({ vb: vb0, body: wrapArt(), rimR: 0.8 }) });
  let p = TAIL_START;
  for (let i = 0; i < 5; i++) {
    const ang = TAIL_ANGLES[i], rad = (ang * Math.PI) / 180;
    const vb = [Math.floor(p[0] - 190), Math.floor(p[1] - 190), 380, 380];
    const body = `<g transform="translate(${r2(p[0])},${r2(p[1])}) rotate(${ang - 180}) scale(-1,1)">${tailSeg(i)}</g>`;
    out.push({ name: `scarf_${i + 1}`, vb, pivot: [...p], length: SEG, restAngle: ang, svg: wrap({ vb, body, rim: false }) });
    p = [p[0] + Math.cos(rad) * SEG, p[1] + Math.sin(rad) * SEG];
  }
  return out;
}
