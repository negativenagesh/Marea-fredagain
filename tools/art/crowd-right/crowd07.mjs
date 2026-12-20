// crowd07 — back row, peeking past the DJ's screen-right shoulder. Forties, salt-and-pepper crop,
// trimmed beard, olive overcoat with the collar up and a striped knit scarf.
import { PALETTE, INK, mix, shd, lit, spline, scallop, shape, line, taper, fillp, clipTo, circle, neck, upperArm, forearm, hand, bodyGeom, hipsPath, sideShade, capPath, stripes, lock, rng } from './kit.mjs';
import { assemble, openFront } from './common.mjs';

const skin = PALETTE.skin[1];
const HAIR = '#3d3c46', GREY = '#9c9dab', COAT = '#56633f', COAT_L = '#6f7d52', KNIT = '#22242e', SC_A = PALETTE.ember, SC_B = PALETTE.tee;

const HL = [[-61, -124], [-56, -150], [-41, -167], [-19, -171], [0, -164], [22, -172], [44, -165], [57, -147], [61, -126], [60, -106]];
function capArt(g, grow, withTexture = true) {
  const d = capPath(g, HL, grow, { bumps: 13, seed: 5 });
  const R = rng(11);
  let ins = fillp([g.S(30, -240), g.S(50, -170), g.S(64, -100), [g.S(64, -100)[0] + 60, -90], [g.S(64, -100)[0] + 60, -240]], shd(HAIR, 0.35));
  // grey temples
  ins += fillp([g.S(44, -166), g.S(56, -150), g.S(58, -112), g.S(66, -116), g.S(66, -150), g.S(54, -172)], GREY, 'opacity="0.7"');
  ins += fillp([g.S(-44, -170), g.S(-58, -150), g.S(-62, -122), g.S(-74, -130), g.S(-66, -170)], GREY, 'opacity="0.6"');
  if (withTexture) for (let i = 0; i < 46; i++) { const u = -66 + R() * 150, y = -214 + R() * 70; const p = g.S(u * 0.9, y); const yy = Math.min(p[1], -150 - R() * 10); ins += taper([[p[0], yy], [p[0] - 5 - R() * 4, yy - 6 - R() * 5]], 2, { color: R() > 0.55 ? GREY : mix(HAIR, INK, 0.5), from: 0.1, to: 0.6 }); }
  return shape(d, HAIR, { sw: 4.2, inside: ins, rim: [6, 3] });
}

const headOpts = {
  skin, yaw: -0.36, pitch: -0.25, jaw: 1.08, chin: 2, cheek: 1, earK: 1.05,
  face: { lines: true, eye: { h: 5, cant: 0.5, color: '#4a3524' }, brow: { th: 8, arch: 3, in: 1, out: 4, color: '#26252c' }, nose: { proj: 21, w: 12.5, bump: 2 }, lips: { w: 18, top: 3.2, bot: 5.6, color: mix(skin[1], '#9a4a45', 0.4) } },
  beard: (g) => {
    const S = g.S, B = '#45434d';
    let s = fillp([S(-76, -96), S(-52, -80), S(-34, -62), S(-16, -58), S(0, g.noseY + 4, 4), S(16, -58), S(34, -62), S(52, -80), S(76, -96), [200, -60], [200, 60], [-200, 60], [-200, -60]], B, 'opacity="0.92"');
    s += fillp([S(30, -64), S(52, -80), S(76, -96), [200, -60], [200, 60], S(20, 40)], shd(B, 0.4), 'opacity="0.9"');
    s += fillp([S(-10, 10 + g.drop), S(0, -28 + g.drop), S(12, 10 + g.drop)], GREY, 'opacity="0.55"');
    const R = rng(4);
    for (let i = 0; i < 40; i++) { const u = -60 + R() * 120, y = -70 + R() * 62 + g.drop * 0.6; if (Math.abs(u) < 22 && y < -32 + g.drop) continue; const p = S(u, y); s += taper([p, [p[0] - 1 + R() * 2, p[1] + 5 + R() * 3]], 1.7, { color: R() > 0.6 ? GREY : mix(B, INK, 0.5), from: 0.2, to: 0.6 }); }
    return s;
  },
  cap: (g) => capArt(g, 6),
};

function hair(g) {
  return { svg: capArt(g, 7), pivot: [0, -170] };
}

function scarfNeck(nw) {
  const d = spline([[-nw - 16, -36], [-6, -27], [nw + 15, -40], [nw + 24, -6], [nw + 14, 24], [0, 32], [-nw - 12, 26], [-nw - 24, -4]], true);
  const ins = stripes({ x0: -120, x1: 160, y0: -60, y1: 60, gap: 22, w: 10, color: SC_B, angle: -24 }) + fillp([[nw * 0.4, -60], [nw * 0.7, 0], [nw * 0.2, 50], [120, 50], [120, -60]], shd(SC_A, 0.35), 'opacity="0.7"');
  const dT = spline([[-nw - 4, 18], [-nw + 22, 20], [-nw + 30, 70], [-nw + 26, 118], [-nw - 6, 120], [-nw - 10, 70]], true);
  const tail = shape(dT, SC_A, { sw: 3.6, inside: stripes({ x0: -200, x1: 100, y0: -10, y1: 130, gap: 22, w: 10, color: SC_B, angle: 70 }) });
  let fr = ''; for (let i = 0; i < 5; i++) fr += line([[-nw - 4 + i * 7, 119], [-nw - 5 + i * 7, 130]], 2.4);
  return tail + fr + shape(d, SC_A, { sw: 4, inside: ins }) + taper([[-nw - 10, -14], [0, -6], [nw + 12, -18]], 2.4);
}

export function crowd07() {
  const dims = { hip: 136, neckY: -200, upper: 215, fore: 198, neckX: 6 };
  const B = bodyGeom({ sw: 150, ar: 41, nw: 36, ww: 120, neckY: dims.neckY, drop: [0, 4] });
  const chest = openFront(B, {
    color: COAT, lapel: COAT_L, lapelW: 1.25, vb: -20, innerFill: KNIT,
    inner: () => fillp([[10, -260], [22, -100], [10, 0], [120, 0], [120, -260]], shd(KNIT, 0.4)) + taper([[-30, -150], [-20, -100], [-12, -40]], 2, { color: '#3a3d4b' }) + taper([[26, -150], [18, -100], [10, -40]], 2, { color: '#3a3d4b' }),
    buttons: PALETTE.brassDark, buttonGap: 30,
  });
  const torso = shape(hipsPath({ ww: 120, hw: 132, bottom: 130, top: -dims.hip - 24 }), COAT, { inside: sideShade(74, shd(COAT)) + line([[0, -50], [2, 130]], 2.6) + taper([[-90, 10], [-70, 60], [-78, 120]], 2.4) });
  const slv = { fill: COAT, skin, r0: 41, r1: 35 }, fa = { fill: COAT, skin, r0: 35, r1: 24, cuffAt: 14 };
  return assemble({
    id: 'crowd07', scale: 0.88, at: [1296, 345], layer: 'crowdBack', z: 10, dims, tilt: 8,
    head: headOpts,
    exprs: { default: { eyes: 'open', mouth: 'smile', gaze: [-3, 1.2], brows: [4, 0] }, closed: { eyes: 'closed', mouth: 'smile', brow: 1 }, shout: { eyes: 'joy', mouth: 'laugh', brow: 3 } },
    hair,
    neck: neck({ skin, nw: 36, lean: 4, adam: true, over: scarfNeck(36) }),
    chest, torso, shoulders: B.shoulders,
    arms: {
      upperArm_L: upperArm({ ...slv, len: dims.upper, side: -1 }), forearm_L: forearm({ ...fa, len: dims.fore, side: -1 }), hand_L: hand({ skin, side: -1, k: 1.05, rw: 24 }),
      upperArm_R: upperArm({ ...slv, len: dims.upper, side: 1 }), forearm_R: forearm({ ...fa, len: dims.fore, side: 1 }), hand_R: hand({ skin, side: 1, k: 1.05, rw: 24 }),
    },
    pose: { angles: { upperArm_R: -34, forearm_R: -118, upperArm_L: 6, forearm_L: 10, head: -2 }, swap: {} },
    note: 'forties, salt-and-pepper crop + beard, olive overcoat, striped scarf; peeks past the DJ',
  });
}
