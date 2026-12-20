// The six screen-left crowd characters. All original designs.
import {
  INK, LINE, PALETTE, spl, splTo, sample, poly, taper, ink, tube, arc, g, crescent, clip, shape, line, scallop,
  rng, mix, darken, lighten, rad, lerp, nid, fold,
} from './kit.mjs';
import { assemble, bg } from './assemble.mjs';

const BRASS = PALETTE.brass, BRASS_D = PALETTE.brassDark;

// ------------------------------------------------------------------ shared bits
/** Small curl / stubble marks scattered inside a region given by a sampler fn -> [x, y]. */
function marks(n, at, rand, color, len = 5, w = 1.4) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const [x, y] = at(rand);
    const a = rand() * Math.PI * 2;
    const dx = Math.cos(a) * len, dy = Math.sin(a) * len;
    s += `<path d="M${(x - dx).toFixed(1)} ${(y - dy).toFixed(1)}Q${(x - dy * 0.8).toFixed(1)} ${(y + dx * 0.8).toFixed(1)} ${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
  }
  return s;
}
/** One loc / twist: a tube with segment ticks, optional dyed tip and cuff. */
function loc(pts, w, col, o = {}) {
  const t = tube(pts, [w, w * 0.96, w * 0.9, w * 0.78]);
  const S = sample(pts, false, 6);
  let inner = '';
  for (let i = 2; i < S.length - 1; i += 2) {
    const a = S[i - 1], b = S[i + 1];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    inner += `<path d="M${(S[i][0] - dy * w * 0.5 - dx * 2).toFixed(1)} ${(S[i][1] + dx * w * 0.5 - dy * 2).toFixed(1)}L${(S[i][0] + dy * w * 0.5 + dx * 2).toFixed(1)} ${(S[i][1] - dx * w * 0.5 + dy * 2).toFixed(1)}" stroke="${o.tick ?? lighten(col, 0.22)}" stroke-width="1.5" fill="none"/>`;
  }
  if (o.tip) {
    const n = S.length, cut = Math.floor(n * (o.tipFrom ?? 0.72));
    const tt = tube(S.slice(cut), [w * 0.9, w * 0.78], 1);
    inner += `<path d="${tt.fill}" fill="${o.tip}"/>`;
  }
  inner += crescent(t.fill, -w * 0.38, 0, darken(col, 0.45), 0.9);
  let s = shape(t.fill, { fill: col, strokeD: t.stroke, sw: LINE.inner + 0.4, inner, rimL: o.rim ? 3 : 0 });
  if (o.cuff != null) {
    const i = Math.floor(S.length * o.cuff), a = S[i - 1], b = S[i + 1];
    const ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    s += `<rect x="${(S[i][0] - 5).toFixed(1)}" y="${(S[i][1] - w * 0.6).toFixed(1)}" width="10" height="${(w * 1.2).toFixed(1)}" rx="2.5" fill="${BRASS}" stroke="${INK}" stroke-width="1.6" transform="rotate(${ang.toFixed(1)} ${S[i][0].toFixed(1)} ${S[i][1].toFixed(1)})"/>`;
  }
  return s;
}
const button = (x, y, r, fill, hi) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="2"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${r * 0.32}" fill="${hi}"/>`;
const hoop = (x, y, r, w = 3.4) => `<ellipse cx="${x}" cy="${y + r}" rx="${r * 0.72}" ry="${r}" fill="none" stroke="${INK}" stroke-width="${w + 2.6}"/><ellipse cx="${x}" cy="${y + r}" rx="${r * 0.72}" ry="${r}" fill="none" stroke="${BRASS}" stroke-width="${w}"/><path d="M${x - r * 0.6} ${y + r * 0.55}A${r * 0.72} ${r} 0 0 1 ${x - r * 0.2} ${y + 0.3}" fill="none" stroke="#fff3c4" stroke-width="1.4"/>`;
function freckles(G, rand, color, n = 26) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const u = (rand() - 0.5) * 100, y = 12 + rand() * 26 - Math.abs(u) * 0.12;
    if (Math.abs(u) < 9 && y > 22) continue;
    s += `<circle cx="${G.px(u, 6).toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.9 + rand() * 0.8).toFixed(1)}" fill="${color}" opacity="0.7"/>`;
  }
  return s;
}

// ------------------------------------------------------------------ prop hands
/** Screen-right fist wrapped round a bottle. Bottle axis runs across the hand (top toward the thumb, -x). */
function bottleHand({ S, wristW }) {
  let s = '';
  const glass = '#1f5d49', glassD = '#123a2e', glassHi = '#7fd0b0';
  const cy = 64;
  // bottle: lip (-116) neck, shoulder, body (to +150)
  const half = [[-118, 13], [-108, 13.5], [-106, 11], [-52, 11.5], [-30, 17], [-8, 26], [4, 28], [140, 28], [150, 22], [152, 0]];
  const bp = [...half.map(([x, y]) => [x, cy - y]), ...half.slice(0, -1).reverse().map(([x, y]) => [x, cy + y])];
  const bd = spl(bp.map((p, i) => (i === 0 || i === bp.length - 1 || i === 1 || i === bp.length - 2 ? [...p, 'c'] : p)), true, 1 / 8);
  let bi = `<path d="${poly([[-130, cy + 6], [160, cy + 6], [160, cy + 40], [-130, cy + 40]])}" fill="${glassD}"/>`;
  bi += `<path d="${poly([[-104, cy - 7], [-56, cy - 7.5], [-30, cy - 11], [-8, cy - 19], [130, cy - 19], [130, cy - 13], [-6, cy - 13], [-30, cy - 6], [-56, cy - 3.5], [-104, cy - 3.5]])}" fill="${glassHi}" opacity="0.75"/>`;
  bi += `<rect x="-112" y="${cy - 16}" width="22" height="32" fill="${BRASS}"/><rect x="-112" y="${cy + 3}" width="22" height="14" fill="${BRASS_D}"/>`;
  bi += `<rect x="52" y="${cy - 30}" width="62" height="60" fill="${PALETTE.tee}"/><rect x="52" y="${cy + 6}" width="62" height="24" fill="${PALETTE.teeShade}"/><rect x="60" y="${cy - 30}" width="6" height="60" fill="${PALETTE.ember}"/>`;
  s += shape(bd, { fill: glass, inner: bi, sw: LINE.inner + 1.6 }) + line(`M-90 ${cy - 12}L-90 ${cy + 12}`, 1.8) + line(`M52 ${cy - 28}L52 ${cy + 28}M114 ${cy - 28}L114 ${cy + 28}`, 1.8);
  // wrist stub + back of the fist
  s += `<circle cx="0" cy="0" r="${wristW / 2 - 1}" fill="${S[0]}"/>`;
  const back = [[wristW / 2 - 1, -2, 'c'], [30, 22], [40, 52], [41, 78], [30, 86], [-36, 90], [-47, 80], [-44, 46], [-31, 20], [-wristW / 2 + 1, -2, 'c']];
  const bkd = spl(back, false);
  // thumb pad pressing on the neck side (behind the knuckles)
  const th = tube([[-30, 30], [-52, 56], [-56, 86], [-50, 104]], [24, 21, 18, 15]);
  s += shape(th.fill, { fill: S[0], strokeD: th.stroke, sw: LINE.inner + 1, shade: [4, -2, S[1]] });
  s += shape(bkd + 'Z', { fill: S[0], strokeD: bkd, sw: LINE.inner + 1.4, shade: [-5, -3, S[1]] });
  // first phalanges curling over the bottle (index at -x)
  const xs = [-33, -11.5, 9.5, 29], ws = [21, 21.5, 20.5, 17], ls = [112, 116, 113, 104];
  xs.forEach((x, i) => {
    const t = tube([[x, 74], [x + 0.5, 92], [x + 1, ls[i]]], [ws[i], ws[i], ws[i] * 0.94]);
    s += shape(t.fill, { fill: S[0], strokeD: t.stroke, sw: LINE.inner + 0.9, shade: [-3.5, -2, S[1]] });
    s += ink([[x - 6, 82], [x, 78.5], [x + 6, 82]], [0.3, 1.8, 0.3], darken(S[2], 0.3));
    s += ink([[x - ws[i] * 0.3, ls[i] - 9], [x + ws[i] * 0.3, ls[i] - 9]], [0.4, 1.3, 0.4], darken(S[2], 0.2));
  });
  s += ink([[-8, 34], [-10, 64]], [0.3, 1.3, 0.3], S[1]) + ink([[8, 32], [9, 64]], [0.3, 1.3, 0.3], S[1]);
  return s;
}
/** Screen-left hand holding a phone up, filming: we see the back of the phone and the fingers across it. */
function phoneHand({ S, wristW }) {
  let s = '';
  s += `<circle cx="0" cy="0" r="${wristW / 2 - 1}" fill="${S[0]}"/>`;
  // heel of the palm
  const heel = [[-wristW / 2 + 1, -2, 'c'], [-30, 22], [-40, 56], [-30, 80], [36, 80], [42, 52], [32, 22], [wristW / 2 - 1, -2, 'c']];
  const hd = spl(heel, false);
  s += shape(hd + 'Z', { fill: S[0], strokeD: hd, sw: LINE.inner + 1.4, shade: [5, -3, S[1]] });
  // thumb along the +x edge (behind the phone edge)
  const th = tube([[30, 34], [50, 62], [56, 96], [52, 118]], [24, 21, 18, 15]);
  s += shape(th.fill, { fill: S[0], strokeD: th.stroke, sw: LINE.inner + 1, shade: [-4, -2, S[1]] });
  // phone back
  const px0 = -46, py0 = 44, pw = 96, ph = 192;
  const pd = `M${px0 + 15} ${py0}h${pw - 30}a15 15 0 0 1 15 15v${ph - 30}a15 15 0 0 1 -15 15h${-(pw - 30)}a15 15 0 0 1 -15 -15v${-(ph - 30)}a15 15 0 0 1 15 -15Z`;
  let pi = `<path d="${poly([[px0 + pw * 0.55, py0], [px0 + pw, py0], [px0 + pw, py0 + ph], [px0 + pw * 0.72, py0 + ph]])}" fill="#11131b"/>`;
  pi += `<path d="${poly([[px0 + 6, py0 + ph * 0.9], [px0 + 12, py0 + ph * 0.9], [px0 + 12, py0 + 20], [px0 + 6, py0 + 20]])}" fill="${PALETTE.ice}" opacity="0.5"/>`;
  s += shape(pd, { fill: '#272a38', inner: pi, sw: LINE.inner + 1.6, rimL: 3 });
  // camera island at the far end
  const cx = px0 + 12, cyy = py0 + ph - 60;
  s += `<rect x="${cx}" y="${cyy}" width="44" height="46" rx="11" fill="#171922" stroke="${INK}" stroke-width="2.2"/>`;
  for (const [x, y] of [[cx + 13, cyy + 13], [cx + 13, cyy + 33], [cx + 31, cyy + 23]]) s += `<circle cx="${x}" cy="${y}" r="7.5" fill="#0a0b10" stroke="${PALETTE.gearMetal}" stroke-width="1.8"/><circle cx="${x - 2}" cy="${y - 2}" r="2.2" fill="${PALETTE.ledBlue}"/>`;
  s += `<circle cx="${cx + 32}" cy="${cyy + 9}" r="3" fill="#fff3c4"/>`;
  // fingers across the back (index is the most distal)
  [[150, 17], [126, 18], [102, 17.5], [80, 15]].forEach(([y, w], i) => {
    const t = tube([[-52, y - 4], [-28, y + 1], [4 - i * 3, y + 3 - i]], [w, w, w * 0.9]);
    s += shape(t.fill, { fill: S[0], strokeD: t.stroke, sw: LINE.inner + 0.9, shade: [0, -4, S[1]] });
    s += ink([[-22, y - w * 0.3], [-21, y + w * 0.34]], [0.4, 1.3, 0.4], darken(S[2], 0.2));
    s += `<rect x="${-8 - i * 3}" y="${y - 2.5 - i}" width="11" height="${w * 0.56}" rx="3" fill="${S[3]}" stroke="${darken(S[2], 0.3)}" stroke-width="0.9"/>`;
  });
  return s;
}

// ================================================================== crowd01
// Booth-corner regular, 40s: velvet dressing gown over a tee, short crop and a greying boxed beard, bottle in hand.
function crowd01() {
  const hc = -538;
  const B = { hc, sy: hc + 186, sh: 190, r: 45, nb: hc + 138, nw: 41, cw: 178, ww: 164, hw: 172, cp: hc + 415, trap: 16 };
  const C = '#7c2236', Cs = '#531427', satin = '#3b0e1c', satinHi = '#9c3b57', tee = PALETTE.navy;
  const hairC = '#17110f', grey = '#8f8b86';
  const rand = rng(101);
  const beard = (G, S) => {
    const { xs, sp } = G, w = sp.w;
    const P = (x, y) => [xs(x, y), y];
    const up = [P(-w - 8, -4), P(-w * 0.74, 26), P(-47, 55), P(-31, 61), P(-21, 55), P(0, 52), P(21, 55), P(31, 61), P(47, 55), P(w * 0.74, 26), P(w + 8, -4)];
    const d = spl(up) + `L${w + 60} 160L${-w - 60} 160Z`;
    let s = `<path d="${d}" fill="${hairC}"/>`;
    // skin island around the lips
    s += `<path d="${spl([P(-25, 66), P(0, 63), P(25, 66), P(20, 88), P(0, 93), P(-20, 88)], true)}" fill="${S[1]}"/>`;
    s += `<path d="${spl([P(-9, 92), P(0, 90), P(9, 92), P(6, 103), P(-6, 103)], true)}" fill="${hairC}"/>`;
    // greying chin + texture
    s += clip(d, marks(46, (r) => { const x = (r() - 0.5) * 64, y = 86 + r() * 26; return P(x, y); }, rand, grey, 2.2, 1.2)
      + marks(60, (r) => { const m = r() < 0.5 ? -1 : 1; const y = 10 + r() * 70; return P(m * (w * 0.95 - (y - 10) * 0.35 - r() * 16), y); }, rand, '#3a302b', 3.4, 1.4));
    for (let i = 0; i < up.length - 1; i++) s += ink([up[i], [lerp(up[i][0], up[i + 1][0], 0.5), lerp(up[i][1], up[i + 1][1], 0.5) - 1.5], up[i + 1]], [0.5, 2, 0.5], hairC);
    return s;
  };
  return assemble({
    id: 'crowd01', scale: 1.05, root: [68, 895], layer: 'crowdFront', skin: 2, B, hx: 4, tilt: 3, baseFill: C,
    F: {
      turn: 0.3, shape: { w: 78, jw: 64, jy: 62, cw: 27, cy: 106 },
      eyes: { dx: 33, y: 3, w: 29, h: 9.2, tilt: 0.5, lash: 0.2, gaze: 3.4, iris: '#2b1a10' },
      brows: { y: -18, thick: 9, arch: 2.5, tilt: 1.5, color: '#120d0b' },
      nose: { w: 15.5, len: 49, y: 48 },
      mouth: { y: 75, w: 50, upper: 5.5, lower: 8.5, smile: 0.6, asym: 1 },
      blush: 0.1, lipTone: 0.26,
      foreheadShade: [[-90, -120], [90, -120], [90, -58], [40, -64], [0, -66], [-40, -64], [-90, -54]],
      pre: beard,
      post: (G, S) => ink([[G.px(-52, 0), 22], [G.px(-44, 4), 34], [G.px(-43, 4), 48]], [0.3, 1.5, 0.3], darken(S[2], 0.2)) + ink([[G.px(50, 0), 20], [G.px(43, 4), 32], [G.px(42, 4), 46]], [0.3, 1.5, 0.3], darken(S[2], 0.2)),
    },
    hairFront: (G) => {
      const top = G.skull(14, -30, 13);
      const P = (x, y) => [G.xs(x, y), y];
      const hl = [P(72, -36), P(62, -62), P(42, -76), P(0, -79), P(-38, -76), P(-60, -62), P(-65, -40), P(-61, -16), P(-68, 8)];
      const loopPts = [...top, ...hl];
      const d = scallop(loopPts.filter((_, i) => i % 2 === 0 || i >= top.length), 44, 1.3, rand, 1 / 7);
      const at = (r) => { const p = top[Math.floor(r() * top.length)]; const t = 0.06 + r() * 0.3; return [p[0] * (1 - t), p[1] * (1 - t) - 15 * t]; };
      const inner = marks(120, at, rand, '#3b2f29', 3.4, 1.5) + marks(26, (r) => { const p = top[Math.floor(r() * 9)]; const t = 0.05 + r() * 0.12; return [p[0] * (1 - t), p[1] * (1 - t)]; }, rand, grey, 3, 1.4)
        + crescent(d, -8, -3, '#0a0706', 0.9);
      return shape(d, { fill: hairC, sw: LINE.inner + 1.6, inner, rimL: 5.5, rimR: 3 });
    },
    garment: (Bd) => {
      const { sy, nb, nw, cp } = Bd;
      const vy = sy + 186;
      let s = bg(C);
      s += `<path d="${spl([[92, sy - 90], [70, sy + 80], [96, cp + 30], [60, 400], [600, 400], [600, sy - 90]], true)}" fill="${Cs}"/>`;
      s += `<path d="${spl([[-150, sy + 150], [-90, sy + 190], [-50, cp + 40], [-120, cp + 60]], true)}" fill="${Cs}"/>`;
      // tee in the V + collar rib + chain
      s += `<path d="${poly([[-120, nb - 50], [120, nb - 50], [80, sy + 60], [10, vy + 10], [-70, sy + 60]])}" fill="${tee}"/>`;
      s += `<path d="${poly([[10, nb - 50], [120, nb - 50], [80, sy + 60], [10, vy + 10], [22, sy + 40]])}" fill="${PALETTE.navyDark}"/>`;
      const rib = [[-nw - 20, nb - 6], [-nw * 0.62, nb + 33], [0, nb + 42], [nw * 0.62, nb + 33], [nw + 20, nb - 6]];
      s += line(spl(rib), 11, INK) + line(spl(rib), 6.5, mix(tee, '#ffffff', 0.12));
      const ch = [[-nw - 6, nb + 6], [-17, nb + 66], [0, nb + 76], [17, nb + 66], [nw + 6, nb + 6]];
      s += line(spl(ch), 5.2, INK) + line(spl(ch), 2.6, BRASS, 'stroke-dasharray="5 2.4"');
      // shawl collar: screen-right lapel first, screen-left lapel wraps over it
      for (const m of [1, -1]) {
        const outer = [[m * (nw + 2), nb - 40], [m * (nw + 56), sy - 62], [m * 124, sy + 22], [m * 90, sy + 120], [10 + m * 3, vy + 26]];
        const inner = [[10 - m * 2, vy - 24], [m * 38, sy + 62], [m * (nw + 16), nb + 20], [m * (nw - 4), nb - 12]];
        const d = spl([...outer, ...inner], true);
        const hi = ink([[m * (nw + 40), sy - 40], [m * 96, sy + 26], [m * 66, sy + 112]], [0.5, 9, 7, 0.5], satinHi, 'opacity="0.8"');
        s += shape(d, { fill: satin, sw: LINE.inner + 1.2, inner: hi + crescent(d, m * 7, -4, '#24070f', 0.9) });
        s += line(spl(outer.map(([x, y]) => [x - m * 5.5, y + 1.5])), 2.4, BRASS);
      }
      // wrap edge, sash, folds
      s += fold([[12, vy + 24], [44, cp + 20], [92, cp + 170]], 3.2);
      s += `<path d="${poly([[-400, cp + 70], [400, cp + 54], [400, cp + 98], [-400, cp + 114]])}" fill="${satin}" stroke="${INK}" stroke-width="${LINE.inner}"/>`;
      s += line(`M-400 ${cp + 79}L400 ${cp + 63}`, 2.2, BRASS);
      s += fold([[-150, sy + 70], [-112, sy + 150], [-70, cp + 20]], 2.6) + fold([[150, sy + 80], [128, sy + 150], [108, cp + 10]], 2.6);
      s += fold([[-170, sy + 120], [-140, sy + 170]], 2.2) + fold([[-40, cp + 110], [-30, 200]], 2.6) + fold([[70, cp + 120], [82, 220]], 2.6);
      return s;
    },
    neck: { dip: 24, adam: true, shadeY: 34 },
    arm: {
      upLen: 238, foreLen: 214, ew: 78, ww: 50, fill: C, shadeC: Cs, sleeve: 'three', threeAt: 0.7, flare: 12,
      cuff: ({ E, endY, wEnd }) => `<path d="${poly([[E[0] - wEnd - 4, endY - 40], [E[0] + wEnd + 4, endY - 40], [E[0] + wEnd + 4, endY], [E[0] - wEnd - 4, endY]])}" fill="${satin}"/><path d="M${E[0] - wEnd - 4} ${endY - 40}L${E[0] + wEnd + 4} ${endY - 40}" stroke="${INK}" stroke-width="${LINE.inner}"/><path d="M${E[0] - wEnd - 4} ${endY - 33}L${E[0] + wEnd + 4} ${endY - 33}" stroke="${BRASS}" stroke-width="2.2"/>`,
    },
    hand: { len: 156, spread: 0.9, curl: 0.42 },
    extraHands: { hand_R_bottle: bottleHand },
    restPose: { upperArm_R: -14, forearm_R: 118, hand_R: -8, hand_R_swap: 'hand_R_bottle', upperArm_L: 4, forearm_L: -6 },
    upPose: { upperArm_L: 150, forearm_L: 18, upperArm_R: -150, forearm_R: -20 },
  });
}

// ================================================================== crowd02
// Tall, front row: high-bun locs with brass-dyed tips, amber tinted shades, camel overcoat, chevron scarf.
function crowd02() {
  const hc = -600;
  const B = { hc, sy: hc + 184, sh: 158, r: 37, nb: hc + 142, nw: 31, cw: 140, ww: 120, hw: 142, cp: hc + 415, trap: 6 };
  const coat = '#c9934c', coatS = '#96682f', coatD = '#6e4a1f', top = '#17171d';
  const hairC = '#1b1412', tipC = '#c9952f';
  const rand = rng(202);
  const scarfPat = () => {
    const id = nid('p');
    return {
      id, def: `<defs><pattern id="${id}" width="34" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(-14)"><rect width="34" height="26" fill="${PALETTE.ice}"/><path d="M-2 22L8.5 6L17 22L25.5 6L36 22" fill="none" stroke="${PALETTE.navy}" stroke-width="6.5" stroke-linejoin="miter"/><path d="M-2 9L8.5 -7L17 9L25.5 -7L36 9" fill="none" stroke="${PALETTE.ember}" stroke-width="2.4"/><path d="M-2 35L8.5 19L17 35L25.5 19L36 35" fill="none" stroke="${PALETTE.ember}" stroke-width="2.4"/></pattern></defs>`,
    };
  };
  const scarfShape = (d, shadeDx = -7) => {
    const p = scarfPat();
    return p.def + shape(d, { fill: PALETTE.ice, sw: LINE.inner + 1.4, inner: `<path d="${d}" fill="url(#${p.id})"/>` + crescent(d, shadeDx, -6, PALETTE.navyDark, 0.42), rimL: 4 });
  };
  const fringe = (x0, y0, x1, y1, n, len, ang) => {
    let s = '';
    for (let i = 0; i <= n; i++) {
      const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n);
      s += ink([[x, y], [x + Math.cos(ang) * len * 0.5 + (rand() - 0.5) * 4, y + Math.sin(ang) * len * 0.5], [x + Math.cos(ang + 0.3) * len, y + Math.sin(ang + 0.3) * len]], [3.2, 2.6, 1], i % 2 ? PALETTE.navy : PALETTE.ice) ;
    }
    return s;
  };
  return assemble({
    id: 'crowd02', scale: 1.0, root: [320, 900], layer: 'crowdBack', skin: 4, B, hx: -3, tilt: -4, baseFill: top,
    F: {
      turn: -0.13, shape: { w: 72, jw: 53, jy: 61, cw: 19, cy: 105 },
      eyes: { dx: 32, y: 2, w: 30, h: 9.5, tilt: 2.5, lash: 0.9, gaze: 1.5, iris: '#22140c' },
      brows: { y: -24, thick: 6, arch: 5.5, tilt: -0.5, color: '#0d0908' },
      nose: { w: 15, len: 46, y: 46 },
      mouth: { y: 72, w: 46, upper: 8, lower: 11.5, smile: 0.18 },
      lips: ['#8a2748', '#541029', '#c4688a'],
      blush: 0,
      foreheadShade: [[-90, -120], [90, -120], [90, -70], [30, -78], [-30, -78], [-90, -70]],
    },
    faceOver: (G) => {
      // amber tinted shades with a brass frame; eyes read through the lenses
      const { px, ws } = G;
      let s = '';
      const lens = (m) => {
        const cx = px(m * 33, 2), sc = ws(m * 33);
        const pts = [[-21, -11], [-6, -14], [16, -13], [25, -9], [22, 6], [10, 13], [-12, 12], [-22, 3]].map(([x, y]) => [cx + m * x * sc, y + 3]);
        return spl(pts, true, 1 / 5);
      };
      for (const m of [-1, 1]) {
        const d = lens(m);
        s += `<path d="${d}" fill="#f6a637" opacity="0.5"/>` + clip(d, `<path d="M${px(m * 33, 2) - 30} -4L${px(m * 33, 2) + 6} -14L${px(m * 33, 2) + 14} -14L${px(m * 33, 2) - 24} 2Z" fill="#fff" opacity="0.5"/>`);
        s += line(d, 5.4, INK) + line(d, 2.4, BRASS);
      }
      s += line(`M${px(-11, 8)} -4Q${px(0, 12)} -10 ${px(11, 8)} -4`, 5, INK) + line(`M${px(-11, 8)} -4Q${px(0, 12)} -10 ${px(11, 8)} -4`, 2.2, BRASS);
      s += line(`M${px(55, 0)} -6L${px(80, -8)} -10`, 5, INK) + line(`M${px(55, 0)} -6L${px(80, -8)} -10`, 2.2, BRASS);
      s += line(`M${px(-55, 0)} -6L${px(-82, -8)} -11`, 5, INK) + line(`M${px(-55, 0)} -6L${px(-82, -8)} -11`, 2.2, BRASS);
      // brass hoop on the screen-right ear
      s += hoop(G.sp.w + 6 + G.chinShift * 0.25, 30, 20);
      return s;
    },
    hairBack: () => {
      // locs behind the shoulders, lifted to screen-left by the wind
      let s = '';
      const L = [
        [[-50, -30], [-74, 50], [-84, 140], [-104, 214]], [[-56, -20], [-82, 70], [-98, 160], [-126, 236]],
        [[-44, -6], [-66, 80], [-70, 170], [-84, 262]], [[-36, 10], [-52, 100], [-52, 190], [-62, 284]],
        [[48, -30], [66, 50], [62, 140], [46, 222]],
        [[56, -44], [74, 30], [76, 116], [62, 196]], [[40, 0], [52, 90], [42, 180], [24, 262]],
      ];
      L.forEach((p, i) => { s += loc(p, 13.5 - (i % 3), hairC, { tip: i % 2 === 0 ? tipC : null, cuff: i % 3 === 1 ? 0.55 : null, rim: i < 5 }); });
      return s;
    },
    hairFront: (G) => {
      const P = (x, y) => [G.xs(x, y), y];
      let s = '';
      // scalp cap with partings running up to the bun
      const topArc = G.skull(-6, -6, 6);
      const hl = [P(71, -14), P(66, -50), P(44, -72), P(0, -79), P(-44, -72), P(-66, -50), P(-71, -14)];
      const d = spl([...topArc.filter((_, i) => i % 3 === 0), ...hl], true, 1 / 7);
      let inner = '';
      for (let i = -5; i <= 5; i++) inner += ink([P(i * 14, -80 - (25 - i * i) * 0.25), P(i * 9, -108), P(i * 3 - 4, -132)], [1.2, 2, 1.2], '#3c2a20');
      inner += crescent(d, -7, -2, '#0b0706', 0.9);
      s += shape(d, { fill: hairC, sw: LINE.inner + 1.6, inner, rimL: 5, rimR: 3 });
      // locs spilling out of the bun toward screen-left, then the bun itself
      const fall = [
        [[-10, -150], [-70, -168], [-128, -140], [-170, -92]], [[-16, -140], [-78, -138], [-120, -96], [-146, -40]],
        [[0, -158], [-50, -196], [-112, -190], [-160, -160]], [[-20, -132], [-74, -110], [-98, -60], [-110, -4]],
        [[8, -150], [44, -176], [76, -150], [86, -112]],
      ];
      fall.forEach((p, i) => { s += loc(p, 13 - (i % 2), hairC, { tip: i % 2 ? tipC : null, tipFrom: 0.66, cuff: i === 1 ? 0.5 : null, rim: true }); });
      // bun: stacked loops
      const loops = [
        [[-44, -112], [-58, -146], [-30, -172], [6, -170], [34, -150], [40, -118]],
        [[-30, -108], [-40, -138], [-16, -158], [14, -154], [30, -134], [28, -110]],
        [[-48, -122], [-30, -128], [0, -122], [30, -130], [44, -120]],
      ];
      const bun = spl([[-50, -104], [-62, -140], [-40, -174], [0, -184], [38, -170], [52, -138], [44, -104], [0, -96]], true);
      let bi = '';
      loops.forEach((p, i) => { bi += loc(p, 15 - i, hairC, {}); });
      bi += loc([[-40, -106], [-10, -98], [24, -100], [46, -110]], 14, hairC, { tick: BRASS });
      s += shape(bun, { fill: hairC, sw: LINE.inner + 1.6, inner: bi, rimL: 5 });
      s += `<rect x="-36" y="-110" width="72" height="11" rx="5" fill="${PALETTE.ember}" stroke="${INK}" stroke-width="2"/>`;
      // two face-framing locs
      s += loc([P(-60, -62), P(-78, -10), P(-82, 50), P(-92, 108)], 12, hairC, { tip: tipC, rim: true, cuff: 0.4 });
      s += loc([P(62, -60), P(74, -6), P(72, 52), P(60, 104)], 11.5, hairC, { tip: tipC });
      return s;
    },
    garment: (Bd) => {
      const { sy, nb, nw, cp } = Bd;
      let s = bg(top);
      s += fold([[-20, sy + 60], [-6, sy + 140], [-14, cp]], 2.4, '#34343f') + fold([[24, sy + 90], [14, sy + 180]], 2.4, '#34343f');
      for (const m of [1, -1]) {
        const panel = poly([[m * 30, nb - 60], [m * 62, sy + 40], [m * 44, cp + 30], [m * 58, 400], [m * 600, 400], [m * 600, nb - 300]]);
        let pi = '';
        pi += m > 0 ? `<path d="${poly([[96, sy - 90], [84, cp], [100, 400], [600, 400], [600, sy - 90]])}" fill="${coatS}"/>` : `<path d="${spl([[-62, sy + 60], [-80, sy + 170], [-46, cp + 40], [-60, cp + 100], [-110, cp + 30], [-120, sy + 130]], true)}" fill="${coatS}"/>`;
        s += `<path d="${panel}" fill="${coat}"/>` + clip(panel, pi) + line(`M${m * 62} ${sy + 40}L${m * 44} ${cp + 30}L${m * 58} 400`, LINE.inner + 1);
        // wide notched lapel
        const lap = [[m * (nw + 4), nb - 36], [m * (nw + 58), sy - 50], [m * 132, sy + 6, 'c'], [m * 112, sy + 34, 'c'], [m * 128, sy + 54, 'c'], [m * 62, sy + 196, 'c'], [m * 52, sy + 110], [m * 50, sy + 10]];
        const ld = spl(lap, true);
        s += shape(ld, { fill: lighten(coat, 0.12), sw: LINE.inner + 1.2, inner: crescent(ld, m * 9, -5, coatS) });
        s += fold([[m * 118, sy + 30], [m * 84, sy + 22]], 2.2);
        // folds on the coat front
        s += fold([[m * 150, sy + 60], [m * 124, sy + 150], [m * 100, cp + 10]], 2.6) + fold([[m * 96, cp + 60], [m * 104, 200]], 2.4);
      }
      s += button(92, cp + 40, 11, coatD, coat) + button(96, cp + 150, 11, coatD, coat);
      // hanging scarf tail down the front
      const tail = spl([[-36, nb + 8], [-10, nb + 14], [-6, sy + 120], [-22, sy + 250], [-78, sy + 244], [-64, sy + 120]], true, 1 / 7);
      s += fringe(-76, sy + 246, -24, sy + 252, 7, 20, Math.PI / 2 + 0.25);
      s += scarfShape(tail);
      return s;
    },
    neck: {
      dip: 20,
      over: (Bd) => {
        const { nb, nw } = Bd;
        let s = '';
        // tail whipped back over the screen-left shoulder by the wind
        const fly = spl([[-nw - 6, nb - 30], [-nw - 50, nb - 38], [-118, nb - 6], [-160, nb + 4], [-176, nb + 50], [-126, nb + 62], [-84, nb + 40], [-nw - 20, nb + 26]], true, 1 / 6);
        s += fringe(-162, nb + 6, -176, nb + 50, 6, 20, Math.PI + 0.5);
        s += scarfShape(fly);
        // the wrap round the neck
        const wrapD = spl([[-nw - 22, nb - 44], [-10, nb - 34], [nw + 20, nb - 46], [nw + 34, nb - 10], [nw + 14, nb + 26], [-6, nb + 38], [-nw - 24, nb + 24], [-nw - 36, nb - 10]], true);
        s += scarfShape(wrapD);
        s += fold([[-nw - 20, nb - 14], [-4, nb - 2], [nw + 22, nb - 18]], 3) + fold([[-nw - 10, nb + 12], [0, nb + 18], [nw + 6, nb + 8]], 2.4);
        return s;
      },
    },
    arm: { upLen: 240, foreLen: 216, ew: 64, ww: 42, fill: coat, shadeC: coatS, sleeve: 'long', flare: 6, cuffBack: 14 },
    hand: { len: 146, spread: 1, curl: 0.3, nails: '#8a2748', ring: BRASS },
    upPose: { upperArm_L: 158, forearm_L: 12, upperArm_R: -140, forearm_R: -45 },
  });
}

// ================================================================== crowd03
// Short, front row: striped pyjama shirt, auburn bob with a sleep mask pushed up, eyes closed, singing.
function crowd03() {
  const hc = -500;
  const B = { hc, sy: hc + 182, sh: 150, r: 35, nb: hc + 140, nw: 30, cw: 132, ww: 114, hw: 136, cp: hc + 400, trap: 6 };
  const cream = PALETTE.tee, creamS = PALETTE.teeShade, pipe = PALETTE.navy;
  const hairC = '#7d2e1c', hairS = '#531a10', hairHi = '#b8572e';
  const rand = rng(303);
  const stripes = () => {
    const id = nid('p');
    return `<defs><pattern id="${id}" width="20" height="20" patternUnits="userSpaceOnUse"><rect x="7" width="5.5" height="20" fill="${PALETTE.iceDeep}"/></pattern></defs><rect x="-900" y="-1300" width="1800" height="2000" fill="url(#${id})"/>`;
  };
  return assemble({
    id: 'crowd03', scale: 0.92, root: [505, 880], layer: 'crowdBack', skin: 1, B, hx: 3, tilt: 7, baseFill: cream, defaultExpr: 'sing',
    F: {
      turn: 0.14, shape: { w: 73, jw: 54, jy: 60, cw: 19, cy: 102 },
      eyes: { dx: 32, y: 3, w: 31, h: 11, tilt: 2, lash: 1, gaze: 2, iris: '#4a2c17' },
      brows: { y: -20, thick: 5.6, arch: 4.5, color: '#4a1d12' },
      nose: { w: 12.5, len: 44, y: 44 },
      mouth: { y: 70, w: 44, upper: 7, lower: 10, smile: 0.5, singH: 20 },
      lips: ['#d2605a', '#8f2f33', '#f0a59a'],
      blush: 0.24,
      foreheadShade: [[-90, -120], [90, -120], [90, -34], [40, -44], [-10, -40], [-50, -46], [-90, -36]],
      pre: (G) => freckles(G, rng(33), '#a8583a'),
    },
    hairBack: (G) => {
      // back of the bob, blown to screen-left
      const P = (x, y) => [G.xs(x, y) * 1, y];
      const d = spl([P(-70, -80), P(-96, -20), P(-112, 40), P(-134, 84), P(-104, 92), P(-84, 76), P(-60, 96), P(-30, 70), P(40, 74), P(70, 96), P(88, 60), P(86, -10), P(70, -80)], true);
      let inner = crescent(d, 0, -14, hairS);
      inner += ink([P(-92, -10), P(-108, 44), P(-124, 80)], [0.4, 2.2, 0.4]) + ink([P(-78, 10), P(-88, 54), P(-86, 74)], [0.4, 2, 0.4]) + ink([P(80, 0), P(84, 50), P(74, 90)], [0.4, 2, 0.4]);
      return shape(d, { fill: hairS, sw: LINE.inner + 1.6, inner, rimL: 5 });
    },
    hairFront: (G) => {
      const P = (x, y, c) => (c ? [G.xs(x, y), y, c] : [G.xs(x, y), y]);
      let s = '';
      // top + side panels + choppy fringe
      const d = spl([
        P(-6, -116), P(-52, -108), P(-84, -66), P(-92, -10), P(-100, 36), P(-118, 70, 'c'), P(-88, 62), P(-74, 80, 'c'), P(-66, 40), P(-68, -6), P(-62, -34, 'c'),
        P(-50, -24), P(-44, -40, 'c'), P(-28, -28), P(-16, -44, 'c'), P(-2, -30), P(14, -46, 'c'), P(30, -32), P(44, -50, 'c'), P(60, -34), P(68, -8), P(72, 40), P(84, 74, 'c'),
        P(92, 30), P(90, -30), P(78, -76), P(44, -108),
      ], true, 1 / 6);
      let inner = '';
      inner += `<path d="${spl([P(-40, -112), P(-70, -70), P(-80, -20), P(-60, -40), P(-30, -80), P(20, -100)], true)}" fill="${hairHi}" opacity="0.85"/>`;
      inner += crescent(d, -10, -4, hairS);
      for (const [a, b, c] of [[[-20, -112], [-40, -74], [-46, -36]], [[-4, -114], [-12, -76], [-14, -42]], [[16, -112], [24, -76], [32, -44]], [[36, -106], [52, -74], [58, -40]], [[-50, -100], [-76, -50], [-82, 0]], [[-84, 0], [-90, 36], [-104, 62]], [[80, -40], [82, 10], [84, 56]]]) inner += ink([P(...a), P(...b), P(...c)], [0.4, 2.2, 0.4]);
      s += shape(d, { fill: hairC, sw: LINE.inner + 1.6, inner, rimL: 5.5, rimR: 3 });
      // sleep mask pushed up on the hair
      const mk = spl([P(-70, -70), P(-52, -92), P(-22, -98), P(0, -90), P(22, -98), P(52, -92), P(70, -70), P(60, -52), P(30, -50), P(8, -62), P(-8, -62), P(-30, -50), P(-60, -52)], true);
      let mi = crescent(mk, 0, -9, PALETTE.iceDeep, 0.9) + `<path d="${spl([P(-52, -84), P(-30, -92), P(-12, -86), P(-30, -82)], true)}" fill="#e9fbfb" opacity="0.8"/>`;
      // embroidered closed-eye lashes
      for (const m of [-1, 1]) {
        mi += ink([P(m * 50, -74), P(m * 36, -66), P(m * 20, -72)], [0.6, 2.6, 0.6], PALETTE.navy);
        for (const t of [0.25, 0.5, 0.75]) mi += ink([P(m * lerp(48, 22, t), -69 + Math.sin(t * Math.PI) * 2), P(m * lerp(50, 22, t), -61 + Math.sin(t * Math.PI) * 3)], [1.8, 0.5], PALETTE.navy);
      }
      s += ink([P(-70, -68), P(-88, -60)], [5, 6], pipe) + ink([P(70, -68), P(86, -58)], [5, 6], pipe);
      s += shape(mk, { fill: PALETTE.ice, sw: LINE.inner + 1.2, inner: mi });
      s += line(spl([P(-66, -68), P(-50, -88), P(-22, -94), P(0, -86), P(22, -94), P(50, -88), P(66, -68)]), 1.6, pipe, 'stroke-dasharray="4 3"');
      void rand;
      return s;
    },
    garment: (Bd) => {
      const { sy, nb, nw, cp } = Bd;
      const S = PALETTE.skin[1];
      let s = bg(cream) + stripes();
      s += `<path d="${spl([[70, sy - 90], [56, sy + 100], [70, cp + 40], [50, 400], [600, 400], [600, sy - 90]], true)}" fill="${pipe}" opacity="0.2"/>`;
      // open V with collarbones
      const vy = sy + 112;
      s += `<path d="${poly([[-nw - 40, nb - 40], [nw + 40, nb - 40], [nw + 26, nb + 20], [4, vy], [-nw - 26, nb + 20]])}" fill="${S[0]}"/>`;
      s += `<path d="${poly([[8, nb - 40], [nw + 40, nb - 40], [nw + 26, nb + 20], [4, vy], [14, nb + 40]])}" fill="${S[1]}"/>`;
      s += ink([[-nw - 14, nb + 26], [-26, nb + 34], [-8, nb + 44]], [0.4, 2, 0.4], darken(S[2], 0.15)) + ink([[nw + 14, nb + 26], [26, nb + 34], [10, nb + 44]], [0.4, 2, 0.4], darken(S[2], 0.15));
      // notched pyjama collar with piping
      for (const m of [1, -1]) {
        const col = [[m * (nw + 2), nb - 34], [m * (nw + 50), sy - 46], [m * 100, sy + 20, 'c'], [m * 72, sy + 44, 'c'], [m * 80, sy + 62, 'c'], [4 + m * 3, vy + 8, 'c'], [m * 30, sy + 30], [m * (nw + 10), nb + 6]];
        const d = spl(col, true);
        s += shape(d, { fill: cream, sw: LINE.inner + 1.2, inner: crescent(d, m * 8, -5, creamS) });
        s += line(spl(col.slice(1, 6).map(([x, y]) => [x - m * 6, y + (y > sy + 30 ? -3 : 2)])), 2.6, pipe);
      }
      // placket, buttons, pocket
      s += line(`M4 ${vy + 6}L8 400`, LINE.inner) + line(`M-18 ${vy + 30}L-14 400`, LINE.inner * 0.7);
      for (let i = 0; i < 3; i++) s += button(-5, vy + 40 + i * 84, 7.5, pipe, PALETTE.iceDeep);
      const pk = poly([[52, sy + 120], [112, sy + 114], [114, sy + 186], [84, sy + 200], [54, sy + 190]]);
      s += `<path d="${pk}" fill="${cream}" opacity="0.5"/>` + line(pk, LINE.inner) + line(`M52 ${sy + 132}L112 ${sy + 126}`, 2.6, pipe);
      s += fold([[-120, sy + 60], [-96, sy + 140], [-70, cp + 10]], 2.4) + fold([[-60, cp + 20], [-74, cp + 110]], 2.4) + fold([[104, cp - 20], [92, cp + 80]], 2.4);
      return s;
    },
    neck: { dip: 24, shadeY: 30 },
    arm: { upLen: 214, foreLen: 192, ew: 58, ww: 39, fill: cream, shadeC: creamS, sleeve: 'rolled', rollAt: 26, rollFill: cream, tex: stripes,
      wrist: ({ W, wr }) => `<path d="M${W[0] - wr - 2} ${W[1] - 16}L${W[0] + wr + 2} ${W[1] - 13}" stroke="${INK}" stroke-width="7"/><path d="M${W[0] - wr - 2} ${W[1] - 16}L${W[0] + wr + 2} ${W[1] - 13}" stroke="${PALETTE.ember}" stroke-width="3.6" stroke-dasharray="6 3"/>` },
    hand: { len: 128, spread: 0.85, curl: 0.28, nails: PALETTE.ember },
    restPose: { upperArm_L: -8, forearm_L: -158, hand_L: -12 },
    upPose: { upperArm_L: 150, forearm_L: 25, upperArm_R: -160, forearm_R: 10 },
  });
}

// ================================================================== crowd04
// Back row: the off-duty conductor, 50s. Cap, wire glasses, silver moustache, loosened tie, grinning.
function crowd04() {
  const hc = -520;
  const B = { hc, sy: hc + 190, sh: 184, r: 43, nb: hc + 142, nw: 39, cw: 174, ww: 168, hw: 176, cp: hc + 410, trap: 14 };
  const navy = PALETTE.navy, navyD = PALETTE.navyDark, silver = '#cfcbc4', silverS = '#8f8b86';
  const rand = rng(404);
  return assemble({
    id: 'crowd04', scale: 0.88, root: [196, 828], layer: 'crowdBack', skin: 1, B, hx: 2, tilt: -4, baseFill: navy,
    F: {
      turn: 0.17, shape: { w: 80, jw: 64, jy: 64, cw: 26, cy: 104 },
      eyes: { dx: 33, y: 3, w: 26, h: 7.4, tilt: -0.5, lash: 0.1, gaze: 3, iris: '#33424a' },
      brows: { y: -17, thick: 9, arch: 3.5, tilt: -1, color: silverS, droop: 2 },
      nose: { w: 17, len: 51, y: 49 },
      mouth: { y: 77, w: 52, upper: 3, lower: 8, smile: 0.9, mode: 'grin', grinH: 12 },
      blush: 0.14, lipTone: 0.24,
      foreheadShade: [[-90, -120], [90, -120], [90, -48], [0, -52], [-90, -48]],
      pre: (G, S) => {
        // sideburns
        const P = (x, y) => [G.xs(x, y), y];
        let s = `<path d="${poly([P(-90, -60), P(-66, -60), P(-64, -10), P(-70, 22), P(-90, 20)])}" fill="${silver}"/>` + `<path d="${poly([P(90, -60), P(70, -60), P(69, -14), P(74, 8), P(90, 8)])}" fill="${silverS}"/>`;
        s += marks(14, (r) => P(-78 + r() * 10, -40 + r() * 54), rand, silverS, 3, 1.3);
        return s;
      },
      post: (G, S, expr) => {
        const { px } = G;
        const k = darken(S[2], 0.2);
        let s = '';
        // laugh lines, crow's feet, forehead line, eye bags
        for (const m of [-1, 1]) {
          s += ink([[px(m * 21, 10), 44], [px(m * 34, 6), 62], [px(m * 37, 4), 82]], [0.4, 2, 0.4], k);
          s += ink([[px(m * 52, -2), -1], [px(m * 62, -4), -5]], [1.4, 0.4], k) + ink([[px(m * 52, -2), 5], [px(m * 62, -4), 8]], [1.4, 0.4], k);
          s += ink([[px(m * 22, 2), 15], [px(m * 34, 2), 19], [px(m * 46, 0), 15]], [0.3, 1.5, 0.3], k);
        }
        // big silver moustache over the mouth
        const mx = px(0, 12), my = 66 + (expr === 'shout' ? -1 : 0);
        const md = spl([[mx - 4, my - 9], [mx - 28, my - 6], [mx - 50, my + 6], [mx - 60, my + 2, 'c'], [mx - 50, my + 16], [mx - 26, my + 13], [mx - 5, my + 7], [mx + 5, my + 7], [mx + 26, my + 13], [mx + 50, my + 16], [mx + 60, my + 2, 'c'], [mx + 50, my + 6], [mx + 28, my - 6], [mx + 4, my - 9]], true);
        let mi = crescent(md, 0, -6, silverS);
        for (let i = -4; i <= 4; i++) if (i) mi += ink([[mx + i * 6, my - 5], [mx + i * 10, my + 4], [mx + i * 13, my + 11]], [0.4, 1.4, 0.4], silverS);
        s += shape(md, { fill: silver, sw: LINE.inner + 0.8, inner: mi });
        return s;
      },
    },
    faceOver: (G) => {
      // round wire glasses
      const { px, ws } = G;
      let s = '';
      for (const m of [-1, 1]) {
        const cx = px(m * 33, 3), rx = 22 * ws(m * 33);
        s += `<ellipse cx="${cx}" cy="5" rx="${rx}" ry="21" fill="${PALETTE.ice}" opacity="0.13"/><path d="M${cx - rx * 0.6} -6L${cx - rx * 0.1} -13" stroke="#fff" stroke-width="3" opacity="0.6" stroke-linecap="round"/>`;
        s += `<ellipse cx="${cx}" cy="5" rx="${rx}" ry="21" fill="none" stroke="${INK}" stroke-width="5"/><ellipse cx="${cx}" cy="5" rx="${rx}" ry="21" fill="none" stroke="${BRASS}" stroke-width="2.2"/>`;
      }
      const b0 = px(-33, 3) + 22 * ws(-33), b1 = px(33, 3) - 22 * ws(33);
      s += line(`M${b0} 2Q${(b0 + b1) / 2} -5 ${b1} 2`, 4.6, INK) + line(`M${b0} 2Q${(b0 + b1) / 2} -5 ${b1} 2`, 2, BRASS);
      s += line(`M${px(-33, 3) - 22 * ws(-33)} 2L${px(-84, -8)} -4`, 4.6, INK) + line(`M${px(-33, 3) - 22 * ws(-33)} 2L${px(-84, -8)} -4`, 2, BRASS);
      return s;
    },
    hairFront: (G) => {
      // conductor's cap: soft crown, band with brass piping and a plain star, glossy visor
      const P = (x, y) => [G.xs(x, y), y];
      let s = '';
      const crown = spl([P(-84, -66), P(-112, -104), P(-102, -146), P(-40, -168), P(30, -170), P(96, -150), P(110, -108), P(86, -66)], true);
      s += shape(crown, { fill: navy, sw: LINE.outer, inner: crescent(crown, -12, -10, navyD) + ink([P(-60, -150), P(-10, -160), P(40, -158)], [0.4, 3, 0.4], mix(navy, '#ffffff', 0.25)) + fold([P(-88, -112), P(-70, -100), P(-40, -96)], 2.4) + fold([P(84, -118), P(70, -102)], 2.4), rimL: 6, rimR: 3 });
      const band = spl([P(-86, -62), P(-88, -96), P(-40, -104), P(8, -106), P(56, -102), P(90, -94), P(88, -62), P(40, -72), P(0, -74), P(-40, -72)], true);
      s += shape(band, { fill: '#0f1630', sw: LINE.inner + 1.4, inner: line(spl([P(-88, -90), P(-40, -98), P(8, -100), P(56, -96), P(90, -88)]), 3, BRASS) + line(spl([P(-86, -68), P(-40, -77), P(0, -79), P(40, -77), P(88, -68)]), 2.2, BRASS), rimL: 5 });
      // star badge
      const cx = G.xs(6, -90) + 4, cy = -89;
      const star = [];
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 5 : 12; star.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
      s += `<path d="${poly(star)}" fill="${BRASS}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`;
      // visor
      const vis = spl([P(-80, -64), P(-40, -74), P(0, -76), P(42, -74), P(84, -64), P(92, -44), P(50, -40), P(6, -44), P(-40, -42), P(-88, -46)], true);
      s += shape(vis, { fill: '#15161d', sw: LINE.inner + 1.6, inner: ink([P(-60, -60), P(-10, -66), P(50, -62)], [0.5, 4.5, 0.5], '#5a6076') + crescent(vis, 0, -7, '#07080c'), rimL: 5 });
      return s;
    },
    garment: (Bd) => {
      const { sy, nb, nw, cp } = Bd;
      let s = bg(navy);
      s += `<path d="${spl([[84, sy - 90], [66, sy + 90], [86, cp + 30], [60, 400], [600, 400], [600, sy - 90]], true)}" fill="${navyD}"/>`;
      // shirt + loosened tie in the V
      const vy = sy + 150;
      s += `<path d="${poly([[-nw - 40, nb - 50], [nw + 40, nb - 50], [70, sy + 30], [6, vy + 6], [-64, sy + 30]])}" fill="${PALETTE.tee}"/>`;
      s += `<path d="${poly([[10, nb - 50], [nw + 40, nb - 50], [70, sy + 30], [6, vy + 6], [20, sy + 20]])}" fill="${PALETTE.teeShade}"/>`;
      const knot = poly([[-13, nb + 44], [15, nb + 40], [11, nb + 70], [-8, nb + 72]]);
      const tie = poly([[-8, nb + 70], [11, nb + 68], [24, vy + 60], [2, vy + 86], [-18, vy + 60]]);
      s += `<path d="${tie}" fill="${PALETTE.ember}" stroke="${INK}" stroke-width="${LINE.inner}" stroke-linejoin="round"/>` + clip(tie, `<path d="${poly([[4, nb + 60], [40, nb + 60], [40, vy + 100], [2, vy + 100]])}" fill="#a83a1c"/>` + line(`M-20 ${nb + 110}L30 ${nb + 96}M-20 ${nb + 140}L30 ${nb + 126}`, 3, BRASS));
      s += `<path d="${knot}" fill="${PALETTE.ember}" stroke="${INK}" stroke-width="${LINE.inner}" stroke-linejoin="round"/>`;
      // open shirt collar points
      for (const m of [1, -1]) {
        const cd = poly([[m * (nw + 2), nb - 30], [m * (nw + 22), nb + 2], [m * 44, nb + 66], [m * 12, nb + 40], [m * (nw - 8), nb + 6]]);
        s += `<path d="${cd}" fill="${m > 0 ? PALETTE.teeShade : PALETTE.tee}" stroke="${INK}" stroke-width="${LINE.inner}" stroke-linejoin="round"/>`;
      }
      // peak lapels with brass piping
      for (const m of [1, -1]) {
        const lap = [[m * (nw + 6), nb - 40], [m * (nw + 56), sy - 56], [m * 126, sy - 6, 'c'], [m * 100, sy + 22, 'c'], [m * 122, sy + 30, 'c'], [6 + m * 4, vy + 26, 'c'], [m * 44, sy + 70], [m * 50, sy - 4]];
        const d = spl(lap, true);
        s += shape(d, { fill: mix(navy, '#ffffff', 0.06), sw: LINE.inner + 1.2, inner: crescent(d, m * 9, -5, navyD) });
        s += line(spl(lap.slice(1, 6).map(([x, y]) => [x - m * 6, y + 3])), 2.2, BRASS);
      }
      // double row of brass buttons, front edge, pocket + whistle chain
      s += line(`M10 ${vy + 24}Q30 ${cp + 60} 22 400`, LINE.inner + 0.6);
      for (let i = 0; i < 3; i++) for (const x of [-46, 54]) s += button(x, vy + 70 + i * 86, 11, BRASS, '#fff3c4');
      s += line(`M-136 ${sy + 136}L-74 ${sy + 130}`, LINE.inner + 0.4) + line(`M-136 ${sy + 144}L-74 ${sy + 138}`, 2, BRASS);
      const chn = spl([[-104, sy + 136], [-80, sy + 190], [-56, vy + 60], [-46, vy + 70]]);
      s += line(chn, 5, INK) + line(chn, 2.4, BRASS, 'stroke-dasharray="5 2.4"');
      s += fold([[-152, sy + 70], [-124, sy + 150], [-100, cp]], 2.6) + fold([[150, sy + 80], [130, sy + 150]], 2.6);
      // shoulder piping
      for (const m of [-1, 1]) s += line(`M${m * (nw + 70)} ${sy - 58}L${m * (Bd.sh + 26)} ${sy - 30}`, 3, BRASS);
      return s;
    },
    neck: { dip: 22, adam: true, shadeY: 34 },
    arm: {
      upLen: 232, foreLen: 208, ew: 78, ww: 49, fill: navy, shadeC: navyD, sleeve: 'long', flare: 5, cuffBack: 10,
      cuff: ({ E, endY, wEnd }) => `<path d="M${E[0] - wEnd - 4} ${endY - 16}L${E[0] + wEnd + 4} ${endY - 16}M${E[0] - wEnd - 4} ${endY - 28}L${E[0] + wEnd + 4} ${endY - 28}" stroke="${BRASS}" stroke-width="3.4"/>`,
    },
    hand: { len: 154, spread: 0.95, curl: 0.4 },
    upPose: { upperArm_L: 138, forearm_L: 40, upperArm_R: -152, forearm_R: -18 },
  });
}

// ================================================================== crowd05
// Back row: bleached buzz cut, freckles, ember track top and a travel neck pillow. Wide open grin.
function crowd05() {
  const hc = -555;
  const B = { hc, sy: hc + 186, sh: 176, r: 41, nb: hc + 141, nw: 37, cw: 166, ww: 150, hw: 160, cp: hc + 412, trap: 12 };
  const top = PALETTE.ember, topS = '#a93a1c', cream = PALETTE.tee;
  const buzz = '#d8c285', buzzS = '#9c8550';
  const rand = rng(505);
  return assemble({
    id: 'crowd05', scale: 0.9, root: [440, 806], layer: 'crowdBack', skin: 0, B, hx: -2, tilt: 5, baseFill: top,
    F: {
      turn: -0.1, lipTone: 0.24, shape: { w: 76, jw: 65, jy: 63, cw: 27, cy: 104 },
      eyes: { dx: 32, y: 2, w: 29, h: 9.4, tilt: 1, lash: 0.25, gaze: 2.5, iris: '#4d6f80' },
      brows: { y: -19, thick: 9, arch: 2, tilt: 0.5, color: '#4f3b22' },
      nose: { w: 13.5, len: 46, y: 46 },
      mouth: { y: 72, w: 48, upper: 5, lower: 8, smile: 0.9, mode: 'grin', grinH: 15 },
      blush: 0.22,
      pre: (G, S) => {
        const P = (x, y) => [G.xs(x, y), y];
        // buzzed scalp tone + stubble shadow on the jaw
        let s = freckles(G, rng(55), '#c07a55', 34);
        s += marks(90, (r) => { const x = (r() - 0.5) * 120, y = 58 + r() * 44; return P(x * (1 - (y - 58) / 110), y); }, rng(56), mix(S[2], '#7a6a4a', 0.5), 1.1, 1.1);
        s += `<path d="${spl([P(-24, 64), P(0, 61), P(24, 64), P(20, 86), P(0, 90), P(-20, 86)], true)}" fill="${S[0]}"/>`;
        return s;
      },
      post: (G, S) => {
        const { px } = G; const k = darken(S[2], 0.15);
        let s = '';
        for (const m of [-1, 1]) s += ink([[px(m * 27, 9), 54], [px(m * 37, 6), 64], [px(m * 39, 4), 74]], [0.3, 1.3, 0.3], S[1]);
        // brow slit on the screen-right brow
        s += `<path d="M${px(46, 0) - 2} -30L${px(46, 0) + 3} -14" stroke="${S[0]}" stroke-width="3.2"/>`;
        return s;
      },
    },
    faceOver: (G) => hoop(-G.sp.w - 8 + G.chinShift * 0.25, 22, 9, 2.6),
    hairFront: (G) => {
      const P = (x, y, c) => (c ? [G.xs(x, y), y, c] : [G.xs(x, y), y]);
      const topArc = G.skull(6, 6, 6);
      const hl = [P(72, 4), P(66, -20), P(69, -40), P(56, -54, 'c'), P(46, -70), P(20, -75), P(0, -72), P(-20, -75), P(-46, -70), P(-56, -54, 'c'), P(-69, -40), P(-66, -20), P(-72, 4)];
      const d = spl([...topArc.filter((_, i) => i % 3 === 0), ...hl], true, 1 / 7);
      const at = (r) => { const p = topArc[Math.floor(r() * topArc.length)]; const t = 0.04 + r() * 0.3; return [p[0] * (1 - t), p[1] * (1 - t) - 15 * t]; };
      let inner = crescent(d, -9, -3, buzzS, 0.9);
      inner += marks(230, at, rand, buzzS, 1.6, 1.3) + marks(90, at, rand, '#fff6d8', 1.5, 1.2);
      return shape(d, { fill: buzz, sw: LINE.inner + 1.6, inner, rimL: 5.5, rimR: 3 });
    },
    garment: (Bd) => {
      const { sy, nb, nw, cp } = Bd;
      let s = bg(top);
      s += `<path d="${spl([[84, sy - 90], [66, sy + 90], [86, cp + 30], [60, 400], [600, 400], [600, sy - 90]], true)}" fill="${topS}"/>`;
      // chest band
      const band = poly([[-400, sy + 96], [400, sy + 96], [400, sy + 164], [-400, sy + 164]]);
      s += `<path d="${band}" fill="${cream}"/>` + clip(band, `<path d="${poly([[70, sy + 90], [400, sy + 90], [400, sy + 170], [78, sy + 170]])}" fill="${PALETTE.teeShade}"/>`);
      s += line(`M-400 ${sy + 96}L400 ${sy + 96}M-400 ${sy + 164}L400 ${sy + 164}`, LINE.inner) + line(`M-400 ${sy + 118}L400 ${sy + 118}M-400 ${sy + 142}L400 ${sy + 142}`, 6, PALETTE.navy);
      // stand collar + zip
      for (const m of [1, -1]) {
        const cd = poly([[m * (nw + 6), nb - 44], [m * (nw + 40), nb - 20], [m * 34, nb + 54], [4 + m * 2, nb + 76], [4 + m * 2, nb + 30], [m * (nw - 6), nb - 8]]);
        s += `<path d="${cd}" fill="${m > 0 ? '#c9c6d6' : cream}" stroke="${INK}" stroke-width="${LINE.inner}" stroke-linejoin="round"/>`;
      }
      s += line(`M4 ${nb + 30}L4 400`, 6.5, INK) + line(`M4 ${nb + 30}L4 400`, 2.6, PALETTE.gearMetal, 'stroke-dasharray="3 3"');
      s += `<rect x="-3" y="${nb + 74}" width="14" height="24" rx="4" fill="${PALETTE.gearMetal}" stroke="${INK}" stroke-width="2"/>`;
      s += fold([[-150, sy + 60], [-126, sy + 90]], 2.6) + fold([[-110, sy + 180], [-90, cp + 20]], 2.6) + fold([[110, sy + 190], [96, cp + 30]], 2.6) + fold([[-40, cp + 40], [-52, cp + 130]], 2.4);
      return s;
    },
    neck: {
      dip: 22, adam: true,
      over: (Bd) => {
        // travel pillow hugging the neck, open at the front
        const { nb, nw } = Bd;
        const fill = PALETTE.ice, sh = PALETTE.iceDeep;
        let s = '';
        for (const m of [1, -1]) {
          const d = spl([[m * (nw - 6), nb - 50], [m * (nw + 40), nb - 58], [m * (nw + 66), nb - 20], [m * (nw + 52), nb + 30], [m * 36, nb + 58], [m * 9, nb + 54], [m * 5, nb + 24], [m * 22, nb + 2], [m * (nw - 2), nb - 18]], true);
          let inner = crescent(d, m * 8, -10, sh, 0.9);
          inner += ink([[m * (nw + 22), nb - 50], [m * (nw + 46), nb - 14], [m * (nw + 30), nb + 28], [m * 22, nb + 46]], [0.5, 2.4, 2.4, 0.5], PALETTE.navy);
          for (const [x, y] of [[nw + 30, -34], [nw + 44, 6], [nw + 14, 34], [22, 28], [nw + 6, -8]]) inner += `<circle cx="${m * x}" cy="${nb + y}" r="3" fill="${PALETTE.navy}" opacity="0.8"/>`;
          s += shape(d, { fill, sw: LINE.inner + 1.4, inner, rimL: m < 0 ? 5 : 0 });
        }
        return s;
      },
    },
    arm: {
      upLen: 236, foreLen: 212, ew: 72, ww: 46, fill: top, shadeC: topS, sleeve: 'long', flare: 4, cuffBack: 8,
      cuff: ({ E, endY, wEnd }) => `<path d="${poly([[E[0] - wEnd - 4, endY - 26], [E[0] + wEnd + 4, endY - 26], [E[0] + wEnd + 4, endY], [E[0] - wEnd - 4, endY]])}" fill="${PALETTE.navy}"/><path d="M${E[0] - wEnd - 4} ${endY - 26}L${E[0] + wEnd + 4} ${endY - 26}" stroke="${INK}" stroke-width="${LINE.inner}"/>`,
    },
    hand: { len: 150, spread: 1.1, curl: 0.25 },
    upPose: { upperArm_L: 164, forearm_L: -14, upperArm_R: -148, forearm_R: -30 },
  });
}

// ================================================================== crowd06
// Back row, leaning out past the DJ: big coily afro with a satin headband, lilac knit, filming on her phone.
function crowd06() {
  const hc = -535;
  const B = { hc, sy: hc + 182, sh: 152, r: 36, nb: hc + 140, nw: 31, cw: 138, ww: 122, hw: 142, cp: hc + 405, trap: 6 };
  const knit = '#8f73c9', knitS = '#6249a0', knitHi = '#b39ce0';
  const hairC = '#1c1513', hairHi = '#4d3528';
  const S = PALETTE.skin[3];
  const cloud = (rand, grow, n) => scallop([[-36, -202 - grow], [-120 - grow, -162 - grow * 0.6], [-158 - grow, -84], [-146 - grow, 0], [-112 - grow, 60 + grow * 0.5], [-66, 78], [0, 30], [62, 74], [104 + grow, 56 + grow * 0.5], [136 + grow, -4], [134 + grow, -90], [74 + grow, -166 - grow * 0.6]], n, 5.2, rand, 1 / 6);
  const curls = (rand, n, col, inside) => marks(n, (r) => { for (;;) { const x = (r() - 0.5) * 300, y = -210 + r() * 300; if (inside(x, y)) return [x, y]; } }, rand, col, 7, 2);
  return assemble({
    id: 'crowd06', scale: 0.88, root: [658, 858], layer: 'crowdBack', skin: 3, B, hx: -8, tilt: -9, baseFill: knit,
    F: {
      turn: 0.2, shape: { w: 74, jw: 55, jy: 61, cw: 20, cy: 103 },
      eyes: { dx: 33, y: 2, w: 31, h: 12, tilt: 2.5, lash: 0.9, gaze: 3, iris: '#2b1a10' },
      brows: { y: -23, thick: 6.5, arch: 5.5, color: '#120c0a' },
      nose: { w: 15, len: 45, y: 45 },
      mouth: { y: 71, w: 50, upper: 7, lower: 10.5, smile: 1, mode: 'grin', grinH: 17 },
      lips: ['#b0343f', '#6e1524', '#e0808a'],
      blush: 0.14,
      foreheadShade: [[-90, -120], [90, -120], [90, -58], [0, -62], [-90, -58]],
      post: (G, Sk) => { const { px } = G; const k = darken(Sk[2], 0.2); return ink([[px(-22, 10), 44], [px(-35, 6), 58], [px(-38, 4), 74]], [0.4, 1.7, 0.4], k) + ink([[px(22, 10), 44], [px(35, 6), 58], [px(38, 4), 74]], [0.4, 1.7, 0.4], k); },
    },
    faceOver: (G) => hoop(-G.sp.w - 5 + G.chinShift * 0.25, 28, 17),
    hairBack: () => {
      const rand = rng(606);
      const d = cloud(rand, 6, 46);
      const inside = (x, y) => Math.hypot(x / 150, (y + 70) / 140) < 0.95;
      return shape(d, { fill: hairC, sw: LINE.outer, inner: curls(rand, 150, hairHi, inside) + crescent(d, -14, -6, '#0a0706', 0.9), rimL: 7, rimR: 3.5 });
    },
    hairFront: (G) => {
      const P = (x, y) => [G.xs(x, y), y];
      const rand = rng(607);
      let s = '';
      // front mass above the headband
      const pts = [[-34, -198], [-112, -158], [-146, -90], [-128, -30], [-86, -52], [-60, -70], [0, -78], [60, -70], [84, -52], [124, -30], [130, -92], [84, -164]];
      const d = scallop(pts, 34, 5, rand);
      const inside = (x, y) => y < -70 && Math.hypot(x / 125, (y + 100) / 92) < 0.95;
      s += shape(d, { fill: hairC, sw: LINE.inner + 1.4, inner: curls(rand, 120, hairHi, inside) + curls(rand, 26, '#7a5540', inside) + crescent(d, -12, -6, '#0a0706', 0.9), rimL: 6 });
      // satin headband
      const hb = spl([P(-82, -44), P(-74, -70), P(-40, -90), P(0, -96), P(40, -90), P(74, -70), P(82, -44), P(66, -50), P(36, -66), P(0, -72), P(-36, -66), P(-66, -50)], true);
      let hi = crescent(hb, 0, -9, '#b6451f', 0.95);
      for (let i = -3; i <= 3; i++) hi += `<circle cx="${G.xs(i * 22, -80)}" cy="${-82 + Math.abs(i) * 4.2}" r="3.6" fill="${BRASS}"/>`;
      s += shape(hb, { fill: PALETTE.ember, sw: LINE.inner + 1.2, inner: hi, rimL: 4 });
      return s;
    },
    garment: (Bd) => {
      const { sy, nb, nw, cp } = Bd;
      let s = bg(knit);
      s += `<path d="${spl([[70, sy - 90], [56, sy + 100], [70, cp + 40], [50, 400], [600, 400], [600, sy - 90]], true)}" fill="${knitS}"/>`;
      // wide neckline: skin, collarbones, rib band
      const nl = [[-nw - 46, nb - 30], [-nw - 20, nb + 26], [0, nb + 44], [nw + 20, nb + 26], [nw + 46, nb - 30]];
      s += `<path d="${spl(nl)}L0 ${nb - 80}Z" fill="${S[0]}"/>`;
      s += clip(`${spl(nl)}L0 ${nb - 80}Z`, `<path d="${poly([[12, nb - 60], [200, nb - 60], [200, nb + 60], [16, nb + 60]])}" fill="${S[1]}"/>`);
      s += ink([[-nw - 22, nb + 6], [-28, nb + 18], [-8, nb + 28]], [0.4, 2, 0.4], darken(S[2], 0.15)) + ink([[nw + 22, nb + 6], [28, nb + 18], [10, nb + 28]], [0.4, 2, 0.4], darken(S[2], 0.15));
      const ribD = spl(nl.map(([x, y]) => [x * 1.06, y + 9]));
      s += line(ribD, 23, INK) + line(ribD, 17.5, knitHi);
      const rs = sample(nl.map(([x, y]) => [x * 1.06, y + 9]), false, 9);
      for (let i = 1; i < rs.length - 1; i++) { const a = rs[i - 1], b = rs[i + 1]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy); dx /= l; dy /= l; s += `<path d="M${rs[i][0] - dy * 8} ${rs[i][1] + dx * 8}L${rs[i][0] + dy * 8} ${rs[i][1] - dx * 8}" stroke="${knitS}" stroke-width="2"/>`; }
      // knit texture + folds
      const rand = rng(66);
      for (let i = 0; i < 70; i++) { const x = (rand() - 0.5) * 330, y = sy + 60 + rand() * 380; s += `<path d="M${x - 5} ${y - 4}L${x} ${y + 3}L${x + 5} ${y - 4}" fill="none" stroke="${x > 60 ? '#4d3888' : knitS}" stroke-width="2" stroke-linecap="round"/>`; }
      s += fold([[-124, sy + 50], [-104, sy + 140], [-84, cp]], 2.6) + fold([[118, sy + 70], [104, sy + 150]], 2.6) + fold([[-30, cp + 30], [-44, cp + 120]], 2.4);
      return s;
    },
    neck: {
      dip: 22, shadeY: 30,
      over: (Bd) => {
        const { nb, nw } = Bd;
        const ch = spl([[-nw - 2, nb - 8], [-14, nb + 16], [0, nb + 21], [14, nb + 16], [nw + 2, nb - 8]]);
        return line(ch, 4.4, INK) + line(ch, 2, BRASS) + `<path d="M-6 ${nb + 22}a8 8 0 1 0 12 0a6 6 0 1 1 -12 0Z" fill="${BRASS}" stroke="${INK}" stroke-width="1.8"/>`;
      },
    },
    arm: { upLen: 220, foreLen: 198, ew: 60, ww: 40, fill: knit, shadeC: knitS, sleeve: 'long', flare: 9, cuffBack: 2,
      cuff: ({ E, endY, wEnd }) => { let c = `<path d="${poly([[E[0] - wEnd - 4, endY - 24], [E[0] + wEnd + 4, endY - 24], [E[0] + wEnd + 4, endY], [E[0] - wEnd - 4, endY]])}" fill="${knitHi}"/><path d="M${E[0] - wEnd - 4} ${endY - 24}L${E[0] + wEnd + 4} ${endY - 24}" stroke="${INK}" stroke-width="${LINE.inner}"/>`; for (let x = -wEnd; x <= wEnd; x += 8) c += `<path d="M${E[0] + x} ${endY - 22}L${E[0] + x} ${endY}" stroke="${knitS}" stroke-width="2"/>`; return c; } },
    hand: { len: 138, spread: 1.1, curl: 0.22, nails: BRASS },
    extraHands: { hand_L_phone: phoneHand },
    restPose: { upperArm_L: 180, forearm_L: 9, hand_L: -4, hand_L_swap: 'hand_L_phone' },
    upPose: { upperArm_L: 180, forearm_L: 9, hand_L: -4, hand_L_swap: 'hand_L_phone', upperArm_R: -150, forearm_R: -30 },
  });
}

// back row first, then the front row, then the booth-corner character
export const CHARACTERS = [crowd04, crowd05, crowd06, crowd02, crowd03, crowd01];
void taper; void arc; void g; void rad; void splTo;
