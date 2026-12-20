// crowd10 — back row, tall. Off-duty night porter: pillbox cap, white shirt with rolled sleeves,
// navy waistcoat with brass buttons. Looks up and away with a wide grin.
import { PALETTE, INK, mix, shd, lit, spline, scallop, shape, line, taper, fillp, clipTo, circle, ellipse, neck, upperArm, forearm, hand, bodyGeom, hipsPath, sideShade, capPath, rng } from './kit.mjs';
import { assemble, openFront, chestSkin } from './common.mjs';

const skin = PALETTE.skin[3];
const HAIR = '#19161c', SHIRT = PALETTE.tee, VEST = PALETTE.navy, CAP = '#243a78', BRASS = PALETTE.brass;

const HL = [[-62, -122], [-58, -150], [-44, -166], [-20, -172], [0, -172], [22, -172], [46, -165], [58, -148], [60, -128], [60, -112]];
const capHair = (g) => shape(capPath(g, HL, 4, { bumps: 9, seed: 2 }), HAIR, { sw: 3.6, inside: fillp([g.S(-70, -150), g.S(-60, -124), g.S(-74, -116)], mix(HAIR, skin[1], 0.45)) + fillp([g.S(56, -150), g.S(60, -112), g.S(80, -110), g.S(80, -150)], mix(HAIR, skin[1], 0.35)), rim: [5, 3] });

function hat(g) {
  // pillbox cap sitting a little back and cocked; drawn in head space
  const cx = g.sx * 0.6 + g.dir * 4, y0 = -170;
  const bandL = [cx - 74, y0 + 6], bandR = [cx + 76, y0 - 4];
  const d = spline([[bandL[0], bandL[1], 1], [cx - 40, y0 + 17], [cx + 6, y0 + 19], [cx + 46, y0 + 11], [bandR[0], bandR[1], 1], [cx + 72, y0 - 44], [cx + 62, y0 - 62], [cx + 4, y0 - 72], [cx - 56, y0 - 60], [cx - 71, y0 - 40]], true);
  let ins = fillp([[cx + 34, -300], [cx + 44, y0 - 20], [cx + 40, y0 + 30], [cx + 120, y0 + 30], [cx + 120, -300]], shd(CAP, 0.4));
  // top ellipse
  ins += fillp(spline([[cx - 64, y0 - 46], [cx - 20, y0 - 38], [cx + 30, y0 - 40], [cx + 68, y0 - 52], [cx + 62, y0 - 70], [cx, y0 - 80], [cx - 58, y0 - 68]], true), lit(CAP, 0.22));
  ins += line([[cx - 68, y0 - 44], [cx - 20, y0 - 35], [cx + 30, y0 - 37], [cx + 71, y0 - 50]], 2.4);
  // brass band + ember piping
  ins += `<path d="${spline([[bandL[0] - 4, bandL[1] - 14], [cx - 40, y0 - 2], [cx + 6, y0], [cx + 46, y0 - 8], [bandR[0] + 4, bandR[1] - 22]])}" fill="none" stroke="${BRASS}" stroke-width="9"/>`;
  ins += line([[bandL[0] - 4, bandL[1] - 21], [cx - 40, y0 - 9], [cx + 6, y0 - 7], [cx + 46, y0 - 15], [bandR[0] + 4, bandR[1] - 29]], 2, INK) + line([[bandL[0] - 4, bandL[1] - 7], [cx - 40, y0 + 5], [cx + 6, y0 + 7], [cx + 46, y0 - 1], [bandR[0] + 4, bandR[1] - 15]], 2, INK);
  ins += line([[bandL[0] - 4, bandL[1] - 27], [cx - 40, y0 - 15], [cx + 6, y0 - 13], [cx + 46, y0 - 21], [bandR[0] + 4, bandR[1] - 35]], 2.6, PALETTE.ember);
  let s = shape(d, CAP, { sw: 4.6, inside: ins, rim: [6, 4] });
  // small star badge (no text)
  const b = g.S(0, y0 - 22, 10); const star = []; for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? 4 : 9.5; star.push([b[0] + 8 + Math.cos(a) * r, y0 - 24 + Math.sin(a) * r, 1]); }
  s += `<path d="${spline(star, true)}" fill="${BRASS}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`;
  // short glossy peak toward the face direction
  const px = g.S(0, y0, 0)[0];
  const dp = spline([[px - 44, y0 + 13], [px - 4, y0 + 19], [px + 44, y0 + 12], [px + 54, y0 + 24], [px + 6, y0 + 37], [px - 46, y0 + 27]], true);
  s += shape(dp, '#14161f', { sw: 3.6, inside: line([[px - 34, y0 + 22], [px + 2, y0 + 27], [px + 38, y0 + 20]], 3, '#4d5878') });
  return { svg: s, pivot: [cx, y0 + 4] };
}

const headOpts = {
  skin, yaw: 0.44, pitch: 0.55, jaw: 1.03, chin: 1, earK: 1.05,
  face: { eye: { h: 5.6, cant: 1, color: '#2c1a10' }, brow: { th: 7.5, arch: 4.5, in: 1, out: 3, color: '#17141a' }, nose: { proj: 19, w: 13.5, up: 1 }, lips: { w: 19, top: 4.6, bot: 7.2, color: mix(skin[1], '#8e3f3c', 0.5) } },
  cap: capHair,
  over: (g) => circle([g.S(-73, -84, -0.8)[0] + 1, -80], 3.3, BRASS, `stroke="${INK}" stroke-width="1.6"`),
};

export function crowd10() {
  const dims = { hip: 200, neckY: -214, upper: 228, fore: 208 };
  const B = bodyGeom({ sw: 150, ar: 39, nw: 35, ww: 112, neckY: dims.neckY, drop: [3, -3] });
  const { nw, neckY } = B;
  const collar = (q) => shape(spline([[q * (nw + 2), neckY - 26, 1], [q * (nw + 34), neckY - 6, 1], [q * (nw + 20), neckY + 44, 1], [q * (nw - 16), neckY + 14, 1]], true), SHIRT, { sw: 2.8, inside: q > 0 ? fillp([[q * nw, neckY - 30], [q * (nw + 40), neckY - 30], [q * (nw + 40), neckY + 50], [q * (nw + 8), neckY + 50]], PALETTE.teeShade) : '' });
  const chest = openFront(B, {
    color: VEST, lapel: null, vb: -70, vw: nw + 50, innerFill: SHIRT,
    inner: () => fillp([[14, -300], [26, -120], [10, -40], [140, -40], [140, -300]], PALETTE.teeShade) +
      clipTo(spline([[-nw - 8, neckY - 30, 1], [nw + 8, neckY - 30, 1], [3, neckY + 76, 1], [-3, neckY + 76, 1]], true), chestSkin(B, skin)) +
      line([[-nw - 8, neckY - 30], [0, neckY + 78], [nw + 8, neckY - 30]], 2.6) + line([[0, neckY + 78], [0, -40]], 2.4) + circle([-7, neckY + 104], 3, PALETTE.teeShade, `stroke="${INK}" stroke-width="1.5"`) + collar(-1) + collar(1),
    buttons: BRASS, buttonGap: 30,
    extra: line([[-nw - 50, neckY - 22], [-5, -70]], 2.6, PALETTE.ember) + line([[nw + 50, neckY - 22], [5, -70]], 2.6, PALETTE.ember) +
      shape(spline([[46, -66, 1], [86, -70, 1], [84, -58, 1], [46, -54, 1]], true), shd(VEST, 0.25), { sw: 2.2 }) + line([[58, -62], [64, -44], [72, -40]], 1.8, BRASS),
  });
  const torso = shape(hipsPath({ ww: 112, hw: 116, bottom: 130, top: -dims.hip - 24 }), VEST, { inside: sideShade(70, shd(VEST)) + fillp([[-200, 40], [-40, 46], [0, 70], [40, 46], [200, 40], [200, 200], [-200, 200]], '#23252f') + line([[-130, 40], [-40, 46], [0, 70], [40, 46], [130, 40]], 2.6) + line([[0, -60], [0, 66]], 2.6) + circle([-9, -20], 4.6, BRASS, `stroke="${INK}" stroke-width="1.8"`) + circle([-9, 12], 4.6, BRASS, `stroke="${INK}" stroke-width="1.8"`) });
  const roll = (len, r) => clipTo(`M${-r * 1.4} ${len - 34}L${r * 1.4} ${len - 34}L${r * 1.4} ${len + r + 4}L${-r * 1.4} ${len + r + 4}Z`, '') + line([[-r * 1.12, len - 30], [0, len - 24], [r * 1.12, len - 31]], 2.4) + line([[-r * 1.1, len - 12], [0, len - 6], [r * 1.1, len - 13]], 2.2);
  const slv = { fill: SHIRT, skin, r0: 39, r1: 33 }, fa = { skin, r0: 33, r1: 23 };
  return assemble({
    id: 'crowd10', scale: 0.9, at: [1690, 262], layer: 'crowdBack', z: 30, dims, tilt: 7,
    head: headOpts,
    exprs: { default: { eyes: 'open', mouth: 'grin', gaze: [2.5, -1.8], brow: 3 }, closed: { eyes: 'closed', mouth: 'smile', brow: 1 }, shout: { eyes: 'joy', mouth: 'shout', brow: 5 } },
    hair: hat,
    neck: neck({ skin, nw: 35, lean: 5, adam: true }),
    chest, torso, shoulders: B.shoulders,
    arms: {
      upperArm_L: upperArm({ ...slv, len: dims.upper, side: -1 }) + roll(dims.upper, 33), forearm_L: forearm({ ...fa, len: dims.fore, side: -1 }), hand_L: hand({ skin, side: -1, k: 1.08, rw: 23 }),
      upperArm_R: upperArm({ ...slv, len: dims.upper, side: 1 }) + roll(dims.upper, 33), forearm_R: forearm({ ...fa, len: dims.fore, side: 1 }), hand_R: hand({ skin, side: 1, k: 1.08, rw: 23 }),
    },
    pose: { angles: { upperArm_L: -18, forearm_L: -22, upperArm_R: -150, forearm_R: 38, head: 3 }, swap: {} },
    note: 'tall night porter: pillbox cap, white shirt rolled sleeves, navy waistcoat; default = looking up and away, grin',
  });
}
