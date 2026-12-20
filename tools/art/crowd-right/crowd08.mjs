// crowd08 — front row. Long copper curls blowing left, eyes closed, singing; satin dressing gown
// over a camisole, sleep mask pushed up into her hair, bottle held low.
import { PALETTE, INK, LINE, mix, shd, lit, spline, scallop, shape, line, taper, fillp, clipTo, group, circle, ellipse, neck, upperArm, forearm, hand, gripFingers, bodyGeom, hipsPath, sideShade, lock } from './kit.mjs';
import { assemble, strand } from './common.mjs';

const skin = PALETTE.skin[2];
const HAIR = '#7d3a1f', HAIR_D = '#48200f', HAIR_H = '#c0713c';
const GOWN = '#2f7f8f', GOWN_L = '#7cc3c7', CAMI = PALETTE.tee, MASK = PALETTE.ember;

function hair(g) {
  const outer = [[-112, 108], [-150, 94], [-172, 56], [-178, 10], [-158, -40], [-134, -100], [-118, -166], [-84, -216], [-36, -242], [18, -244], [60, -226], [88, -184], [97, -124], [92, -62], [96, 6], [92, 68], [62, 116]];
  const inner = [[50, 70], [41, 24], [37, -20], [41, -54], [37, -88], [33, -120], [24, -152], [2, -172], [-24, -181], [-44, -176], [-64, -163], [-79, -140], [-83, -92], [-88, -22], [-98, 58]];
  const d = scallop([...outer, ...inner], { step: 27, amp: 0.62, seed: 8 });
  const S = (pts, o = {}) => strand(pts, { dark: HAIR_D, hi: HAIR_H, ...o });
  let ins = fillp([[40, -250], [64, -160], [56, -60], [60, 40], [40, 130], [140, 130], [140, -250]], shd(HAIR, 0.3));
  ins += fillp([[-100, 70], [-90, 10], [-84, -60], [-110, -20], [-130, 50], [-120, 110]], shd(HAIR, 0.3));
  ins += S([[-30, -190], [-72, -202], [-106, -160], [-134, -100], [-164, -40]], { phase: 1 });
  ins += S([[-34, -180], [-80, -176], [-106, -120], [-130, -60], [-162, 10]], { phase: 2.2, amp: 8 });
  ins += S([[-60, -162], [-92, -120], [-108, -60], [-130, 0], [-150, 62]], { phase: 0.4, amp: 8 });
  ins += S([[-82, -110], [-101, -50], [-111, 10], [-126, 70], [-120, 102]], { phase: 3, amp: 7 });
  ins += S([[-86, -40], [-97, 20], [-101, 70], [-105, 104]], { phase: 1.6, amp: 6 });
  ins += S([[-20, -196], [0, -233], [40, -236], [82, -200]], { phase: 0.8, amp: 6 });
  ins += S([[-10, -186], [30, -206], [64, -190], [84, -140], [88, -80]], { phase: 2.6 });
  ins += S([[2, -176], [40, -170], [66, -130], [74, -70], [82, -10], [86, 52]], { phase: 0.2, amp: 8 });
  ins += S([[30, -142], [55, -100], [62, -40], [70, 20], [72, 92]], { phase: 1.2, amp: 7 });
  ins += S([[40, -60], [48, 0], [52, 60], [56, 112]], { phase: 2.9, amp: 6 });
  ins += S([[-50, -212], [-94, -190], [-122, -130], [-150, -70]], { phase: 2, amp: 6 });
  let s = shape(d, HAIR, { inside: ins, rim: [7, 4], sw: 5 });
  // loose flying curls on the windward-left edge
  s = lock([[-166, 20], [-190, 26], [-198, 48], [-214, 52]], 13, HAIR) + lock([[-150, 84], [-172, 96], [-176, 116], [-192, 122]], 12, HAIR) + s;
  // sleep mask pushed up on the hairline
  const M = (u, y, dz = 8) => g.S(u, y, dz);
  const dm = spline([M(-50, -170), M(-40, -187), M(-18, -191), M(0, -183), M(18, -191), M(42, -188), M(54, -172), M(44, -160), M(20, -157), M(0, -164), M(-20, -157), M(-42, -159)], true);
  s += line([M(54, -172), [g.S(58, -170)[0] + 22, -168], [g.S(58, -170)[0] + 40, -160]], 6, INK) + line([M(54, -172), [g.S(58, -170)[0] + 22, -168], [g.S(58, -170)[0] + 40, -160]], 2.6, MASK);
  s += shape(dm, MASK, { sw: 3.4, inside: fillp([M(-60, -168), M(0, -172), M(60, -168), M(60, -150), M(-60, -150)], shd(MASK, 0.3)) + line([M(-44, -181), M(-20, -186), M(-4, -180)], 2, lit(MASK, 0.5)) });
  s += line([M(-22, -172), M(-14, -168), M(-8, -172)], 1.8) + line([M(12, -172), M(20, -168), M(27, -172)], 1.8); // stitched sleepy eyes
  return { svg: s, pivot: [-10, -180] };
}

const headOpts = {
  skin, yaw: -0.42, pitch: 0.25, jaw: 0.93, chin: 1, cheek: 1,
  face: { eye: { h: 5.8, lash: true, cant: 2.2, color: '#5b3a1e' }, brow: { th: 5.2, arch: 5, in: 1, out: 2, color: '#3a1a0c' }, nose: { proj: 16, w: 9.5, up: 1.5 }, lips: { w: 17, top: 5.2, bot: 8, color: '#b24a4a' } },
  cap: (g) => fillp(spline([g.C[13], g.C[14], g.C[15], g.C[16], g.C[17], g.C[0], g.C[1], g.C[2], g.C[3], g.S(-52, -150), g.S(-30, -168), g.S(0, -172), g.S(34, -160), g.S(52, -130), g.S(58, -100), g.S(60, -70)], true), HAIR_D),
  over: (g) => circle([g.S(60, -74)[0] - 2, -66], 3.2, PALETTE.brass, `stroke="${INK}" stroke-width="1.6"`),
};

function chest(B) {
  const { d, open, nw, neckY } = B;
  const V = [[-nw - 20, neckY - 22], [nw + 20, neckY - 22], [22, -64], [5, -12], [-8, -12], [-24, -64]];
  let ins = sideShade(64, shd(GOWN));
  // skin + camisole in the V of the gown
  const dV = spline(V.map((p) => [...p, 1]), true);
  ins += fillp(dV, skin[0]);
  ins += clipTo(dV, fillp([[-90, neckY + 64], [-46, neckY + 58], [0, neckY + 74], [46, neckY + 58], [90, neckY + 64], [90, 0], [-90, 0]], CAMI) + fillp([[16, neckY - 30], [26, neckY + 60], [20, 0], [90, 0], [90, neckY - 30]], skin[1], 'opacity="0.55"') + fillp([[18, neckY + 62], [24, -40], [60, -40], [60, neckY + 56]], PALETTE.teeShade) +
    line([[-46, neckY + 58], [0, neckY + 74], [46, neckY + 58]], 2.6) + line([[-44, neckY + 64], [0, neckY + 80], [44, neckY + 64]], 1.4, PALETTE.teeShade) +
    taper([[-nw - 26, neckY + 20], [-nw + 2, neckY + 25], [-7, neckY + 31]], 2, { color: mix(skin[2], INK, 0.3) }) + taper([[nw + 26, neckY + 20], [nw - 2, neckY + 25], [7, neckY + 31]], 2, { color: mix(skin[2], INK, 0.3) }) +
    line([[-30, neckY + 30], [-33, neckY + 59]], 2.2, INK) + line([[30, neckY + 30], [33, neckY + 59]], 2.2, INK));
  // shawl lapels
  const lap = (q) => { const p = [[q * (nw + 9), neckY - 24], [q * (nw + 40), neckY - 4], [q * 52, -92], [q * 24, -22], [q * -2, -8], [q * 6, -30], [q * 23, -70]]; return shape(spline(p, true), GOWN_L, { sw: 2.8, inside: q > 0 ? fillp([[20, neckY], [40, -60], [10, 0], [90, 0], [90, neckY]], shd(GOWN_L, 0.25)) : '' }); };
  ins += lap(-1) + lap(1);
  // belt
  ins += fillp([[-140, -14], [0, -8], [140, -14], [140, 14], [0, 20], [-140, 14]], shd(GOWN, 0.18)) + line([[-140, -14], [0, -8], [140, -14]], 2.4) + line([[-140, 14], [0, 20], [140, 14]], 2.4);
  ins += shape(spline([[-12, -14], [10, -15], [14, 6], [-2, 22], [-15, 8]], true), GOWN_L, { sw: 2.6 }) + lock([[-6, 14], [-22, 40], [-18, 70]], 12, GOWN_L) + lock([[4, 14], [16, 44], [26, 60]], 11, GOWN_L);
  // folds
  ins += taper([[-84, -110], [-66, -92], [-56, -62]], 2.4) + taper([[86, -112], [72, -90], [62, -60]], 2.4) + taper([[-98, -52], [-80, -40], [-60, -38]], 2.2) + taper([[-120, -150], [-104, -128], [-100, -100]], 2.2) + taper([[120, -150], [106, -128], [102, -100]], 2.2);
  return shape(d, GOWN, { inside: ins, open, rim: [6, 3] });
}

function torso(ww) {
  const d = hipsPath({ ww, hw: ww + 16, bottom: 135, top: -150 });
  let ins = sideShade(60, shd(GOWN)) + fillp([[-10, -50], [2, 20], [-14, 140], [30, 140], [14, 20], [6, -50]], shd(GOWN, 0.5));
  ins += taper([[-70, 10], [-50, 60], [-56, 130]], 2.4) + taper([[60, 14], [48, 70], [58, 130]], 2.4) + line([[-4, -40], [6, 30], [-8, 135]], 2.6);
  return shape(d, GOWN, { inside: ins });
}

function bottleHand() {
  // grip space: bottle upright, forearm arriving from the upper right (rotate(-60) puts the forearm on +y)
  const G = '#7a4a1e', GD = '#4a2a10', GH = '#c98f45';
  const bx = -24;
  const dB = spline([[bx - 8, -104, 1], [bx + 8, -104, 1], [bx + 8.5, -62], [bx + 12, -42], [bx + 23, -20], [bx + 24, 20], [bx + 24, 88], [bx + 18, 98], [bx - 18, 98], [bx - 24, 88], [bx - 24, 20], [bx - 23, -20], [bx - 12, -42], [bx - 8.5, -62]], true);
  let s = shape(dB, G, { sw: 3.6, inside: fillp([[bx + 6, -110], [bx + 10, -30], [bx + 8, 100], [bx + 40, 100], [bx + 40, -110]], GD) + line([[bx - 15, -12], [bx - 16, 84]], 4.5, GH) + line([[bx - 3, -98], [bx - 4, -52]], 3, GH) + fillp([[bx - 30, 34], [bx + 30, 34], [bx + 30, 78], [bx - 30, 78]], PALETTE.tee) + fillp([[bx - 30, 50], [bx + 30, 50], [bx + 30, 58], [bx - 30, 58]], PALETTE.ember) + fillp([[bx + 8, 34], [bx + 30, 34], [bx + 30, 78], [bx + 9, 78]], PALETTE.teeShade, 'opacity="0.8"') });
  s += shape(spline([[bx - 10, -112, 1], [bx + 10, -112, 1], [bx + 10, -100, 1], [bx - 10, -100, 1]], true), PALETTE.brass, { sw: 3 });
  // back of the hand
  const dH = spline([[-13, -19], [9, -27], [25, -6], [25, 20], [14, 44], [-4, 50], [-8, 20]], true);
  s += shape(dH, skin[0], { sw: 0, inside: fillp([[8, -30], [16, 10], [4, 52], [40, 52], [40, -30]], skin[1]) }) + line([[9, -27], [25, -6], [25, 20], [14, 44], [-4, 50]], 3.3);
  s += gripFingers({ skin, x0: 4, x1: -50, y0: -8, h: 14, n: 4, slant: -0.05 });
  // thumb lying up along the bottle
  const dT = spline([[4, -20], [-8, -34], [-17, -52], [-24, -56], [-28, -48], [-22, -30], [-12, -12], [0, -4]], true);
  s += shape(dT, skin[0], { sw: 0 }) + line([[4, -20], [-8, -34], [-17, -52], [-24, -56], [-28, -48], [-22, -30], [-12, -12]], 3.2) + line([[-21, -51], [-25, -45]], 1.2, mix(skin[2], INK, 0.3));
  for (let i = 0; i < 4; i++) s += line([[1, -6 + i * 13.5], [5, -1 + i * 13.5], [2, 5 + i * 13.5]], 1.4, mix(skin[2], INK, 0.3));
  return circle([0, 0], 21, skin[0]) + group(s, 'rotate(-60)');
}

export function crowd08() {
  const dims = { hip: 118, neckY: -196, upper: 198, fore: 184 };
  const B = bodyGeom({ sw: 124, ar: 33, nw: 27, ww: 92, neckY: dims.neckY, drop: [3, -2] });
  const slv = { fill: GOWN, skin, r0: 33, r1: 29 };
  const fa = { fill: GOWN, skin, r0: 29, r1: 20.5, cuff: GOWN_L, cuffAt: 22 };
  return assemble({
    id: 'crowd08', scale: 0.95, at: [1440, 335], layer: 'crowdBack', z: 40, dims, tilt: -7,
    head: headOpts,
    exprs: { default: { eyes: 'closed', mouth: 'sing', brow: 3 }, closed: { eyes: 'closed', mouth: 'smile', brow: 1 }, shout: { eyes: 'joy', mouth: 'shout', brow: 5 } },
    hair,
    neck: neck({ skin, nw: 27, lean: -5 }),
    chest: chest(B), torso: torso(92), shoulders: B.shoulders,
    arms: {
      upperArm_L: upperArm({ ...slv, len: dims.upper, side: -1 }), forearm_L: forearm({ ...fa, len: dims.fore, side: -1 }), hand_L: hand({ skin, side: -1, k: 0.92, rw: 21, nails: PALETTE.ember }),
      upperArm_R: upperArm({ ...slv, len: dims.upper, side: 1 }), forearm_R: forearm({ ...fa, len: dims.fore, side: 1 }), hand_R: hand({ skin, side: 1, k: 0.92, rw: 21, nails: PALETTE.ember }),
    },
    extras: { hand_R_bottle: { svg: bottleHand(), replaces: 'hand_R' } },
    pose: { angles: { upperArm_R: 12, forearm_R: 52, upperArm_L: 18, forearm_L: -70, head: 0 }, swap: { hand_R: 'hand_R_bottle' } },
    note: 'long copper curls, satin dressing gown, sleep mask pushed up; default = eyes closed singing',
  });
}
