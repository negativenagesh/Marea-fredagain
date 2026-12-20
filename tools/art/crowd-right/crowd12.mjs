// crowd12 — back row, partly hidden, filming with a phone held up. Twenties, black high ponytail
// streaming left, curtain fringe, lilac striped pyjama shirt with dark piping.
import { PALETTE, INK, mix, shd, lit, spline, shape, line, taper, fillp, clipTo, circle, ellipse, group, neck, upperArm, forearm, hand, gripFingers, bodyGeom, hipsPath, sideShade, capPath, lock, stripes } from './kit.mjs';
import { assemble, openFront, chestSkin } from './common.mjs';

const skin = PALETTE.skin[1];
const HAIR = '#1b1a24', HAIR_H = '#454a78', PJ = '#b79ad2', PJ_L = '#d3bfe6', PIPE = PALETTE.navyDark, TIE = PALETTE.ember;

const HL = [[-64, -116], [-61, -150], [-44, -171], [-18, -179], [0, -176], [18, -179], [44, -171], [61, -150], [64, -116]];
const sleek = (g, grow) => shape(capPath(g, HL, grow), HAIR, { sw: 4.2, rim: [6, 3], inside: fillp([g.S(30, -240), g.S(52, -170), g.S(70, -110), [g.S(70, -110)[0] + 60, -110], [g.S(70, -110)[0] + 60, -240]], mix(HAIR, INK, 0.5)) + line([g.S(-44, -196), g.S(-16, -206), g.S(8, -205)], 4, HAIR_H) + line([g.S(-52, -180), g.S(-40, -190)], 3, HAIR_H) + taper([g.S(0, -176), g.S(1, -196), g.S(0, -212)], 2, { color: '#6f6f86' }) });

function hair(g) {
  const base = g.S(4, -204);
  let s = '';
  // ponytail streaming to screen-left
  const tail = [[base[0] + 8, base[1] - 2], [base[0] - 34, base[1] - 34], [base[0] - 90, base[1] - 30], [base[0] - 138, base[1] - 2], [base[0] - 178, base[1] - 12], [base[0] - 214, base[1] + 16]];
  s += lock(tail.map((p) => [p[0] + 6, p[1] + 16]), 26, HAIR, { sw: 3.6, to: 0.5 });
  s += lock(tail, 44, HAIR, { sw: 4.4, to: 0.45 });
  s += taper(tail.slice(1).map((p) => [p[0], p[1] - 6]), 3.5, { color: HAIR_H, from: 0.3, to: 0.5 }) + taper(tail.slice(1, 5).map((p) => [p[0] + 4, p[1] + 8]), 2, { color: '#000', from: 0.3, to: 0.5 });
  s += sleek(g, 7);
  // scrunchie
  s += shape(spline([[base[0] - 10, base[1] - 22], [base[0] + 12, base[1] - 20], [base[0] + 18, base[1] - 4], [base[0] + 6, base[1] + 8], [base[0] - 14, base[1] + 2]], true), TIE, { sw: 3.2, inside: fillp([[base[0] + 4, base[1] - 30], [base[0] + 30, base[1] - 30], [base[0] + 30, base[1] + 20], [base[0] + 2, base[1] + 20]], shd(TIE, 0.3)) });
  // curtain fringe
  const p0 = g.S(0, -178, 3);
  s += lock([p0, g.S(-24, -172, 4), g.S(-54, -146, 2), g.S(-70, -108, 0), g.S(-68, -80, 0)], 28, HAIR, { sw: 3, from: 0.12, to: 0.5 });
  s += lock([p0, g.S(24, -172, 4), g.S(54, -148, 2), g.S(71, -110, 0), g.S(72, -78, 0)], 28, HAIR, { sw: 3, from: 0.12, to: 0.5 });
  s += lock([g.S(-60, -110), [g.S(-70, -90)[0] - 14, -84], [g.S(-70, -90)[0] - 26, -64]], 7, HAIR, { sw: 2 });
  return { svg: s, pivot: [base[0], base[1] + 24] };
}

const headOpts = {
  skin, yaw: 0.13, pitch: 0.2, jaw: 0.95, chin: 0, cheek: 2,
  face: { eye: { h: 6.3, lash: true, cant: 3, color: '#2e1d12', iris: 1.05 }, brow: { th: 5, arch: 3.5, in: 2, out: 1, color: '#1b1a24' }, nose: { proj: 14, w: 9 }, lips: { w: 15.5, top: 4.6, bot: 6.8, color: '#c0565c' } },
  cap: (g) => sleek(g, 5),
};

function phoneHand() {
  // authored upright as it appears when the arm is raised (rotate(180) puts the forearm on +y)
  const BODY = '#16171f';
  const dP = 'M-38 -176h64a10 10 0 0 1 10 10v124a10 10 0 0 1 -10 10h-64a10 10 0 0 1 -10 -10v-124a10 10 0 0 1 10 -10Z';
  let s = shape(dP, BODY, { sw: 4, inside: fillp([[10, -180], [40, -180], [40, -30], [16, -30]], '#0c0d12') + line([[-42, -168], [-42, -50]], 3, '#3d4152'), rim: [5, 3] });
  s += shape('M-40 -170h30a7 7 0 0 1 7 7v28a7 7 0 0 1 -7 7h-30a7 7 0 0 1 -7 -7v-28a7 7 0 0 1 7 -7Z', '#23252f', { sw: 2.2 });
  s += circle([-34, -157], 7.5, '#0b0c10', `stroke="#4a4e60" stroke-width="2"`) + circle([-16, -141], 7.5, '#0b0c10', `stroke="#4a4e60" stroke-width="2"`) + circle([-36, -159], 2, PALETTE.iceDeep) + circle([-18, -143], 2, PALETTE.iceDeep) + circle([-15, -160], 3.2, PALETTE.ledAmber) + circle([-35, -138], 2.4, PALETTE.ledRed);
  // back of the hand over the lower half of the phone
  const dH = spline([[-21, 4], [-27, -30], [-32, -70], [-18, -98], [8, -100], [16, -70], [22, -30], [21, 4]], true);
  s += shape(dH, skin[0], { sw: 0, inside: fillp([[4, -110], [10, -50], [6, 10], [40, 10], [40, -110]], skin[1]) }) + line([[-21, 2], [-27, -30], [-32, -70], [-22, -94]], 3.3) + line([[21, 2], [22, -30], [18, -52]], 3.3);
  s += gripFingers({ skin, x0: -2, x1: 38, y0: -104, h: 14, n: 4, slant: 0.06 });
  for (let i = 0; i < 4; i++) s += line([[-6, -98 + i * 13.5], [-1, -92 + i * 13.5], [-5, -87 + i * 13.5]], 1.4, mix(skin[2], INK, 0.3));
  // thumb pressing the left edge
  const tp = [[-22, -34], [-36, -52], [-46, -80], [-47, -98], [-40, -104], [-33, -96], [-30, -78], [-20, -60]];
  s += shape(spline(tp, true), skin[0], { sw: 0 }) + line(tp.slice(0, 7), 3.2) + line([[-44, -97], [-38, -99]], 1.2, mix(skin[2], INK, 0.3));
  return circle([0, 0], 20, skin[0]) + group(s, 'rotate(180)');
}

export function crowd12() {
  const dims = { hip: 205, neckY: -196, upper: 200, fore: 186 };
  const B = bodyGeom({ sw: 124, ar: 33, nw: 27, ww: 96, neckY: dims.neckY, drop: [-6, 3] });
  const chest = openFront(B, {
    color: PJ, lapel: PJ_L, lapelW: 0.8, piping: PIPE, vb: -84, vw: B.nw + 16, innerFill: skin[0],
    inner: () => chestSkin(B, skin),
    pattern: stripes({ x0: -220, x1: 220, y0: -330, y1: 80, gap: 18, w: 4, color: PJ_L }),
    buttons: PJ_L, buttonGap: 34,
    extra: shape(spline([[40, -110, 1], [82, -112, 1], [80, -64, 1], [60, -56], [42, -64, 1]], true), PJ, { sw: 2.4 }) + line([[40, -100], [82, -102]], 2.2, PIPE),
  });
  const torso = shape(hipsPath({ ww: 96, hw: 108, bottom: 130, top: -dims.hip - 24 }), PJ, { inside: stripes({ x0: -220, x1: 220, y0: -260, y1: 140, gap: 18, w: 4, color: PJ_L }) + sideShade(60, shd(PJ)).replace('<path', '<path opacity="0.55"') + line([[0, -60], [1, 130]], 2.6) });
  const st = (len) => stripes({ x0: -60, x1: 60, y0: -50, y1: len + 50, gap: 18, w: 4, color: PJ_L });
  const slv = { fill: PJ, skin, r0: 33, r1: 29 }, fa = { fill: PJ, skin, r0: 29, r1: 20, cuff: PJ_L, cuffAt: 18 };
  return assemble({
    id: 'crowd12', scale: 0.88, at: [1545, 285], layer: 'crowdBack', z: 20, dims, tilt: -6,
    head: headOpts,
    exprs: { default: { eyes: 'open', mouth: 'smile', gaze: [-2, -2.2], brows: [1, 4] }, closed: { eyes: 'closed', mouth: 'smile', brow: 1 }, shout: { eyes: 'wide', mouth: 'shout', gaze: [-1, -1], brow: 6 } },
    hair,
    neck: neck({ skin, nw: 27, lean: -2 }),
    chest, torso, shoulders: B.shoulders,
    arms: {
      upperArm_L: upperArm({ ...slv, len: dims.upper, side: -1, inside: st(dims.upper) }), forearm_L: forearm({ ...fa, len: dims.fore, side: -1, inside: st(dims.fore) }), hand_L: hand({ skin, side: -1, k: 0.9, rw: 20 }),
      upperArm_R: upperArm({ ...slv, len: dims.upper, side: 1, inside: st(dims.upper) }), forearm_R: forearm({ ...fa, len: dims.fore, side: 1, inside: st(dims.fore) }), hand_R: hand({ skin, side: 1, k: 0.9, rw: 20 }),
    },
    extras: { hand_L_phone: { svg: phoneHand(), replaces: 'hand_L' } },
    pose: { angles: { upperArm_L: 150, forearm_L: 62, hand_L: -32, upperArm_R: -8, forearm_R: -12, head: 0 }, swap: { hand_L: 'hand_L_phone' } },
    note: 'twenties, black high ponytail, lilac striped pyjama shirt; films with a phone held up (phone back with lens cluster faces the camera, no screen UI)',
  });
}
