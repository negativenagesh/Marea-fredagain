// crowd09 — front row, shorter, seen from behind at three-quarter, head turned in profile toward her
// friend (crowd10). Coily hair in a high puff with a brass headwrap, ember satin bomber with an
// embroidered moon, small suitcase strap across the back.
import { PALETTE, INK, mix, shd, lit, spline, scallop, shape, line, taper, fillp, clipTo, circle, ellipse, neck, upperArm, forearm, hand, bodyGeom, hipsPath, sideShade, profileHead, rng, stripes } from './kit.mjs';
import { assemble } from './common.mjs';

const skin = PALETTE.skin[4];
const HAIR = '#1c1512', HAIR_H = '#5c3d2a', JKT = PALETTE.ember, RIB = PALETTE.navyDark, WRAP = PALETTE.brass, STRAP = '#6b4226';

const coils = (cx, cy, rx, ry, n, seed) => { const R = rng(seed); let s = ''; for (let i = 0; i < n; i++) { const a = R() * 6.283, r = Math.sqrt(R()); const x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r, k = 3.2 + R() * 2, f = R() * 6.283; s += line([[x + Math.cos(f) * k, y + Math.sin(f) * k], [x + Math.cos(f + 1.6) * k, y + Math.sin(f + 1.6) * k], [x + Math.cos(f + 3.2) * k, y + Math.sin(f + 3.2) * k], [x + Math.cos(f + 4.4) * k * 0.5, y + Math.sin(f + 4.4) * k * 0.5]], 1.7, R() > 0.5 ? HAIR_H : '#000'); } return s; };

function capArt(H) {
  const P = H.P;
  const pts = [P(-57, -176), P(-30, -205), P(18, -212), P(64, -197), P(91, -150), P(89, -104), P(66, -62), P(46, -60), P(29, -84), P(27, -110), P(10, -131), P(-8, -118), P(-12, -102), P(-20, -126), P(-34, -150), P(-48, -166)];
  const d = scallop(pts, { step: 11, amp: 0.5, seed: 3, sweep: 0 });
  return shape(d, HAIR, { sw: 3.6, inside: fillp([P(60, -230), P(40, -150), P(50, -40), P(120, -40), P(120, -230)], '#000', 'opacity="0.0"') + coils(-20, -140, 62, 70, 70, 5), rim: [6, 3] });
}
function band(H) {
  const P = H.P;
  const d = spline([P(-47, -199), P(-26, -178), P(-7, -152), P(1, -131), P(25, -128), P(16, -160), P(-4, -191), P(-21, -212)], true);
  let ins = fillp([P(-30, -220), P(-6, -186), P(12, -150), P(22, -120), P(-10, -120), P(-20, -150), P(-40, -190)], shd(WRAP, 0.25), 'opacity="0.0"');
  for (let i = 0; i < 7; i++) ins += circle(P(-30 + i * 8.5, -190 + i * 11), 3.6, PALETTE.ember);
  return shape(d, WRAP, { sw: 3.4, inside: ins + line([P(-34, -206), P(-12, -176), P(6, -146), P(13, -128)], 2, shd(WRAP, 0.35)) });
}
function hair(H) {
  const P = H.P, c = P(54, -226), pts = [];
  for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283 - 1.4; pts.push([c[0] + Math.cos(a) * 66 - (Math.cos(a) < 0 ? 8 : 0), c[1] + Math.sin(a) * 58]); }
  const d = scallop(pts, { step: 17, amp: 0.62, seed: 12 });
  const puff = shape(d, HAIR, { sw: 4.6, inside: fillp([[c[0] + 10, c[1] - 80], [c[0] + 24, c[1]], [c[0] + 6, c[1] + 80], [c[0] + 100, c[1] + 80], [c[0] + 100, c[1] - 80]], '#0c0909') + coils(c[0] - 4, c[1], 58, 50, 90, 7), rim: [7, 4] });
  const pv = P(-2, -196);
  return { svg: puff + band(H), pivot: pv };
}

function mkHead(expr) {
  const H = profileHead({ skin, expr, browTh: 6.5, eye: { color: '#2a1810' }, lipColor: '#8a3440' });
  const e = H.ear;
  const hoop = ellipse([e[0] - 1, e[1] + 36], 11, 15, 'none', `stroke="${INK}" stroke-width="6"`) + ellipse([e[0] - 1, e[1] + 36], 11, 15, 'none', `stroke="${PALETTE.brass}" stroke-width="3"`);
  return { g: H, svg: H.svg + capArt(H) + band(H) + hoop };
}

function chest(B) {
  const { d, open, nw, neckY, sw: SW, sy, ar } = B;
  let ins = sideShade(64, shd(JKT, 0.32));
  // raglan seams + centre back
  ins += line([[-nw - 6, neckY - 4], [-SW + 20, sy + ar * 1.5]], 2.4) + line([[nw + 6, neckY - 4], [SW - 20, sy + ar * 1.5]], 2.4) + line([[0, neckY + 10], [0, 60]], 1.6, shd(JKT, 0.4));
  // embroidered crescent moon and stars (no text)
  const mc = [14, -104];
  ins += `<path d="M${mc[0] - 4} ${mc[1] - 32}A32 32 0 1 0 ${mc[0] + 30} ${mc[1] + 10}A25 25 0 1 1 ${mc[0] - 4} ${mc[1] - 32}Z" fill="${PALETTE.brass}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`;
  const star = (c, R) => { const p = []; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? R * 0.36 : R; p.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, 1]); } return `<path d="${spline(p, true)}" fill="${PALETTE.tee}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`; };
  ins += star([34, -122], 9) + star([52, -92], 5.5) + star([-34, -70], 6.5);
  // satin folds + highlight
  ins += taper([[-80, -130], [-60, -100], [-56, -60]], 2.4) + taper([[84, -110], [66, -84], [60, -50]], 2.4) + taper([[-96, -40], [-60, -26], [-20, -30]], 2.2) + fillp([[-104, -150], [-92, -150], [-84, -60], [-94, -30]], lit(JKT, 0.4), 'opacity="0.8"');
  // suitcase strap: screen-left shoulder to screen-right hip
  const sA = [-nw - 40, neckY + 4], sB = [B.ww + 20, 30];
  ins += line([sA, [0, -96], sB], 25, INK) + line([sA, [0, -96], sB], 19.5, STRAP) + line([sA, [0, -96], sB], 1.6, '#d9b98a', 'stroke-dasharray="6 5" transform="translate(5 -5)"');
  ins += `<g transform="translate(46 -52) rotate(38)"><rect x="-13" y="-16" width="26" height="32" rx="4" fill="${PALETTE.brass}" stroke="${INK}" stroke-width="2.4"/><rect x="-6" y="-9" width="12" height="18" rx="2" fill="${STRAP}" stroke="${INK}" stroke-width="1.8"/></g>`;
  return shape(d, JKT, { inside: ins, open, rim: [6, 3] });
}

function collar(nw) {
  const d = spline([[-nw - 12, -12], [0, -19], [nw + 12, -12], [nw + 19, 8], [nw + 8, 20], [0, 24], [-nw - 8, 20], [-nw - 19, 8]], true);
  let ins = fillp([[nw * 0.4, -40], [nw * 0.5, 30], [80, 30], [80, -40]], '#070a1c');
  for (let x = -nw - 16; x < nw + 20; x += 7) ins += line([[x, -40], [x - 1, 26]], 1.4, '#34406e');
  return shape(d, RIB, { sw: 3.6, inside: ins + line([[-nw - 20, 0], [0, -7], [nw + 20, 0]], 2.6, PALETTE.brass) });
}

export function crowd09() {
  const dims = { hip: 100, neckY: -186, upper: 190, fore: 176 };
  const B = bodyGeom({ sw: 120, ar: 34, nw: 26, ww: 98, neckY: dims.neckY, drop: [-3, 4] });
  const torso = shape(hipsPath({ ww: 98, hw: 112, bottom: 130, top: -dims.hip - 24 }), JKT, { inside: sideShade(64, shd(JKT, 0.32)) + fillp([[-200, 8], [0, 16], [200, 8], [200, 46], [0, 54], [-200, 46]], RIB) + stripes({ x0: -200, x1: 200, y0: 8, y1: 54, gap: 8, w: 1.4, color: '#34406e' }) + fillp([[-200, 50], [200, 50], [200, 200], [-200, 200]], '#20222c') + line([[-200, 8], [0, 16], [200, 8]], 2.6) + line([[-200, 46], [0, 54], [200, 46]], 2.6) });
  const slv = { fill: JKT, skin, r0: 34, r1: 30 }, fa = { fill: JKT, skin, r0: 30, r1: 19.5, cuff: RIB, cuffAt: 18 };
  return assemble({
    id: 'crowd09', scale: 0.9, at: [1580, 475], layer: 'crowdBack', z: 50, dims, tilt: -9,
    mkHead,
    exprs: { default: { eyes: 'open', mouth: 'grin', brow: 2 }, closed: { eyes: 'closed', mouth: 'smile', brow: 0 }, shout: { eyes: 'joy', mouth: 'shout', brow: 4 } },
    hair,
    neck: neck({ skin, nw: 26, lean: 3, over: collar(26) }),
    chest: chest(B), torso, shoulders: B.shoulders,
    arms: {
      upperArm_L: upperArm({ ...slv, len: dims.upper, side: -1 }), forearm_L: forearm({ ...fa, len: dims.fore, side: -1 }), hand_L: hand({ skin, side: -1, k: 0.88, rw: 20, nails: PALETTE.brass }),
      upperArm_R: upperArm({ ...slv, len: dims.upper, side: 1 }), forearm_R: forearm({ ...fa, len: dims.fore, side: 1 }), hand_R: hand({ skin, side: 1, k: 0.88, rw: 20, nails: PALETTE.brass }),
    },
    pose: { angles: { upperArm_R: -48, forearm_R: -96, upperArm_L: 14, forearm_L: 44, head: 2 }, swap: {} },
    note: 'thirties, seen from behind three-quarter with her head in profile toward crowd10; coily puff + brass headwrap, ember satin bomber, suitcase strap',
  });
}
