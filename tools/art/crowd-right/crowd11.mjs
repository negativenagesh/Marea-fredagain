// crowd11 — booth corner, largest, cropped by the frame edge (crowdFront). Fifties, silver bob blowing
// left, round brass glasses, plum wool overcoat, chunky cream scarf. Laughing at the DJ.
import { PALETTE, INK, mix, shd, lit, spline, scallop, shape, line, taper, fillp, clipTo, circle, ellipse, neck, upperArm, forearm, hand, bodyGeom, hipsPath, sideShade, lock, stripes } from './kit.mjs';
import { assemble, openFront } from './common.mjs';

const skin = PALETTE.skin[0];
const HAIR = '#c3c7d4', HAIR_D = '#868ba4', HAIR_L = '#eceef4', COAT = '#5d2c55', COAT_L = '#7a4270', SCARF = PALETTE.tee, PJ = PALETTE.ice;

function hair(g) {
  const outer = [[-90, -44], [-101, -84], [-97, -130], [-88, -172], [-62, -208], [-14, -226], [34, -219], [68, -192], [84, -146], [86, -98], [80, -58], [66, -34]];
  const inner = [[50, -42], [45, -70], [47, -100], [44, -128], [35, -152], [12, -166], [-22, -159], [-52, -147], [-77, -130], [-84, -104], [-85, -70]];
  const d = spline([...outer, ...inner], true);
  let ins = fillp([[40, -240], [60, -170], [54, -100], [56, -20], [120, -20], [120, -240]], HAIR_D);
  ins += fillp([[-120, -150], [-80, -140], [-84, -100], [-84, -30], [-120, -30]], HAIR_D);
  ins += fillp([[-78, -134], [-50, -150], [-20, -162], [14, -170], [36, -156], [20, -150], [-20, -148], [-50, -138]], HAIR_D, 'opacity="0.75"');
  ins += fillp([[-80, -184], [-44, -210], [-4, -216], [-30, -200], [-66, -172]], HAIR_L);
  const st = (p, w = 2) => taper(p, w, { color: mix(HAIR_D, INK, 0.5), from: 0.4, to: 0.5 });
  ins += st([[30, -196], [0, -200], [-46, -184], [-80, -150]]) + st([[32, -186], [6, -180], [-30, -166], [-64, -148]]) + st([[36, -196], [64, -160], [70, -100], [64, -44]], 2.2) + st([[50, -150], [56, -100], [54, -50]]) + st([[18, -222], [-30, -218], [-70, -194], [-90, -150]]) + st([[-92, -120], [-96, -80], [-90, -50]]);
  let s = lock([[-92, -56], [-110, -50], [-118, -36], [-130, -34]], 11, HAIR, { sw: 3 }) + lock([[-96, -96], [-112, -94], [-120, -82]], 8, HAIR, { sw: 3 }) + lock([[-40, -222], [-62, -232], [-76, -226]], 7, HAIR, { sw: 2.6 });
  s += shape(d, HAIR, { sw: 5, inside: ins, rim: [7, 4] });
  // separate locks so the bob reads as hair: tips at the jaw, swept fringe
  const lk = (p, w, c = HAIR) => lock(p, w, c, { sw: 2.8, from: 0.2, to: 0.5 });
  s += lk([[60, -176], [68, -120], [62, -70], [50, -30]], 26);
  s += lk([[30, -198], [0, -188], [-40, -170], [-84, -126]], 22) + lk([[32, -186], [8, -177], [-22, -165], [-52, -146]], 15, HAIR_L);
  s += taper([[30, -188], [33, -204], [28, -220]], 2.2); // parting
  return { svg: s, pivot: [-6, -186] };
}

function glasses(g) {
  let s = '';
  const ring = (uc) => { const a = g.S(uc - 18, g.eyeY), b = g.S(uc + 18, g.eyeY); return { c: [(a[0] + b[0]) / 2, g.eyeY + 2], rx: Math.abs(b[0] - a[0]) / 2, a, b }; };
  const L = ring(-28.5), R = ring(28.5);
  for (const r of [L, R]) {
    s += ellipse(r.c, r.rx, 17, PALETTE.ice, 'opacity="0.16"');
    s += clipTo(`M${r.c[0] - r.rx} ${r.c[1] - 17}h${r.rx * 2}v34h${-r.rx * 2}Z`, line([[r.c[0] - r.rx * 0.5, r.c[1] + 16], [r.c[0] + r.rx * 0.1, r.c[1] - 16]], 3.4, '#ffffff', 'opacity="0.35"'));
    s += ellipse(r.c, r.rx, 17, 'none', `stroke="${INK}" stroke-width="5.2"`) + ellipse(r.c, r.rx, 17, 'none', `stroke="${PALETTE.brass}" stroke-width="2.4"`);
  }
  const b0 = [L.c[0] + L.rx, L.c[1] - 4], b1 = [R.c[0] - R.rx, R.c[1] - 4];
  s += line([b0, [(b0[0] + b1[0]) / 2, b0[1] - 4], b1], 4.4) + line([b0, [(b0[0] + b1[0]) / 2, b0[1] - 4], b1], 1.8, PALETTE.brass);
  const e = g.S(73, -108, -0.8);
  s += line([[R.c[0] + R.rx, R.c[1] - 5], [e[0] - 2, e[1] - 2]], 4.4) + line([[R.c[0] + R.rx, R.c[1] - 5], [e[0] - 2, e[1] - 2]], 1.8, PALETTE.brass);
  return s;
}

const headOpts = {
  skin, yaw: -0.5, pitch: 0.1, jaw: 1.04, chin: 0, cheek: 3,
  face: { lines: true, eye: { h: 5.2, lash: true, cant: 1, color: '#55748f' }, brow: { th: 4.6, arch: 6, in: 1, out: 2, gap: 23, color: '#7d7f90' }, nose: { proj: 19, w: 10.5 }, lips: { w: 18, top: 3.8, bot: 6.2, color: '#b3322f' } },
  cap: (g) => fillp(spline([g.C[13], g.C[14], g.C[15], g.C[16], g.C[17], g.C[0], g.C[1], g.C[2], g.S(-56, -158), g.S(-20, -166), g.S(20, -164), g.S(50, -140), g.S(58, -100), g.S(62, -60)], true), HAIR_D),
  under: (g) => { const c = mix(skin[2], INK, 0.2); return taper([g.S(-40, g.eyeY + 13), g.S(-28, g.eyeY + 16), g.S(-16, g.eyeY + 13)], 1.4, { color: c }) + taper([g.S(40, g.eyeY + 13), g.S(28, g.eyeY + 16), g.S(16, g.eyeY + 13)], 1.4, { color: c }) + taper([g.S(-26, -152), g.S(0, -155), g.S(26, -152)], 1.4, { color: c }); },
  mid: glasses,
  over: (g) => circle([g.S(73, -76, -0.8)[0], -72], 4.6, '#f4f1ea', `stroke="${INK}" stroke-width="1.8"`),
};

function scarfNeck(nw) {
  const d = scallop([[-nw - 26, -44], [-4, -36], [nw + 22, -48], [nw + 36, -8], [nw + 24, 30], [0, 42], [-nw - 22, 34], [-nw - 38, -2]], { step: 17, amp: 0.45, seed: 6 });
  let ins = fillp([[nw * 0.3, -70], [nw * 0.7, -10], [nw * 0.2, 60], [140, 60], [140, -70]], PALETTE.teeShade);
  for (let i = -5; i < 7; i++) ins += taper([[i * 15 - 8, -50], [i * 15, 0], [i * 15 - 10, 48]], 1.8, { color: '#a9a6ba' });
  const fold = taper([[-nw - 30, -10], [-10, 2], [nw + 30, -14]], 3) + taper([[-nw - 20, 16], [0, 24], [nw + 20, 12]], 2.4);
  const dT = scallop([[-nw - 6, 20], [-nw + 30, 24], [-nw + 34, 84], [-nw + 20, 132], [-nw - 22, 128], [-nw - 16, 80]], { step: 17, amp: 0.45, seed: 9 });
  let insT = ''; for (let i = 0; i < 6; i++) insT += taper([[-nw - 24 + i * 12, 20], [-nw - 20 + i * 12, 136]], 1.8, { color: '#a9a6ba' });
  return shape(dT, SCARF, { sw: 3.8, inside: insT, rim: [6, 0] }) + shape(d, SCARF, { sw: 4.2, inside: ins, rim: [6, 3] }) + fold;
}

export function crowd11() {
  const dims = { hip: 128, neckY: -198, upper: 206, fore: 190 };
  const B = bodyGeom({ sw: 138, ar: 41, nw: 29, ww: 116, neckY: dims.neckY, drop: [2, 0] });
  const star = (c, R) => { const p = []; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? R * 0.38 : R; p.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, 1]); } return `<path d="${spline(p, true)}" fill="${PALETTE.brass}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`; };
  const chest = openFront(B, {
    color: COAT, lapel: COAT_L, lapelW: 1.5, vb: -34, innerFill: PJ,
    inner: () => stripes({ x0: -120, x1: 120, y0: -260, y1: 0, gap: 13, w: 3, color: '#ffffff' }) + fillp([[8, -260], [16, -100], [6, 0], [120, 0], [120, -260]], shd(PJ, 0.3), 'opacity="0.7"'),
    buttons: '#2a1326', buttonGap: 36,
    extra: star([-78, -118], 12),
  });
  const torso = shape(hipsPath({ ww: 116, hw: 136, bottom: 250, top: -dims.hip - 24 }), COAT, { inside: sideShade(74, shd(COAT), -100, 300) + line([[0, -50], [3, 250]], 2.6) + taper([[-96, 10], [-72, 90], [-86, 220]], 2.6) + taper([[84, 20], [70, 110], [80, 230]], 2.4) + circle([-9, 6], 4.6, '#2a1326', `stroke="${INK}" stroke-width="1.8"`) + circle([-9, 42], 4.6, '#2a1326', `stroke="${INK}" stroke-width="1.8"`) + shape(spline([[-92, 80, 1], [-40, 86, 1], [-42, 98, 1], [-93, 92, 1]], true), COAT_L, { sw: 2.4 }) });
  const slv = { fill: COAT, skin, r0: 41, r1: 35 }, fa = { fill: COAT, skin, r0: 35, r1: 21, cuff: COAT_L, cuffAt: 20 };
  return assemble({
    id: 'crowd11', scale: 1.05, at: [1862, 365], layer: 'crowdFront', z: 100, dims, tilt: 5,
    head: headOpts,
    exprs: { default: { eyes: 'open', mouth: 'grin', gaze: [-3.2, 0.4], brow: 2 }, closed: { eyes: 'closed', mouth: 'smile', brow: 1 }, shout: { eyes: 'joy', mouth: 'laugh', brow: 4 } },
    hair,
    neck: neck({ skin, nw: 29, lean: -5, over: scarfNeck(29) }),
    chest, torso, shoulders: B.shoulders,
    arms: {
      upperArm_L: upperArm({ ...slv, len: dims.upper, side: -1 }), forearm_L: forearm({ ...fa, len: dims.fore, side: -1 }), hand_L: hand({ skin, side: -1, k: 0.95, rw: 21, nails: '#8c2f52' }),
      upperArm_R: upperArm({ ...slv, len: dims.upper, side: 1 }), forearm_R: forearm({ ...fa, len: dims.fore, side: 1 }), hand_R: hand({ skin, side: 1, k: 0.95, rw: 21, nails: '#8c2f52' }),
    },
    pose: { angles: { upperArm_L: 30, forearm_L: 118, upperArm_R: 4, forearm_R: 8, head: -3 }, swap: {} },
    note: 'fifties, silver bob, round brass glasses, plum overcoat, chunky cream scarf; largest, cropped by the right frame edge',
  });
}
