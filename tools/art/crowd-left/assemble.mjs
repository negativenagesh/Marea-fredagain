// Turns a character spec into rig parts (SVG markup per bone, pivots in character-local px).
import {
  INK, LINE, PALETTE, HEAD_PIVOT_Y, makeFace, makeHand, makeArm, makeNeck, bodyShapes, shape, line, g, rad,
} from './kit.mjs';

export const rot = ([x, y], deg, [cx, cy]) => {
  const a = rad(deg), c = Math.cos(a), s = Math.sin(a);
  return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
};
export const bg = (color) => `<rect x="-900" y="-1300" width="1800" height="2000" fill="${color}"/>`;

/**
 * spec: { id, scale, root, layer, skin, B (body), hx, tilt, F (face), defaultExpr,
 *         hairBack(G, expr), hairFront(G), garment(B) -> markup, baseFill, neck {dip, over(B), adam, shadeY},
 *         arm { upLen, foreLen, ew, ww, fill, shadeC, sleeve, ... }, hand { len, ... },
 *         extraHands { name: (ctx) => markup }, restPose, altPose }
 */
export function assemble(spec) {
  const { B, F, hx = 0, tilt = 0, skin } = spec;
  const hc = B.hc;
  const hp = [hx, hc + HEAD_PIVOT_Y];
  const wrap = (inner) => `<g transform="rotate(${tilt} ${hp[0]} ${hp[1]}) translate(${hx} ${hc})">${inner}</g>`;
  const headFor = (expr) => {
    const { svg, G } = makeFace({ ...F, skin }, expr);
    return { svg: wrap((spec.hairBack ? spec.hairBack(G, expr) : '') + svg + (spec.faceOver ? spec.faceOver(G, expr) : '')), G };
  };
  const def = headFor(spec.defaultExpr ?? 'default');
  const parts = {}, pivots = {}, extras = {};

  // body
  const sil = bodyShapes(B);
  const cloth = spec.garment(B);
  parts.torso = shape(sil.torsoD, { fill: spec.baseFill, inner: cloth, stroke: false }) + sil.torsoStroke.map((d) => line(d, LINE.outer)).join('');
  parts.chest = shape(sil.chestD, { fill: spec.baseFill, inner: cloth + (spec.chestOver ? spec.chestOver(B) : ''), strokeD: sil.chestStroke, rimL: 5, rimR: 3 });
  pivots.torso = [0, 0];
  pivots.chest = [0, B.cp];
  // neck
  const nk = spec.neck ?? {};
  parts.neck = makeNeck({ skin, top: hp[1] - 14, nb: B.nb, nw: B.nw, dip: nk.dip ?? 26, shadeY: nk.shadeY ?? 30, lean: hx * 0.8, adam: nk.adam, over: nk.over ? nk.over(B) : '' });
  pivots.neck = [0, B.nb];
  // head + hair
  parts.head = def.svg;
  pivots.head = hp;
  parts.hair = wrap(spec.hairFront(def.G));
  pivots.hair = rot([hx, hc - 96], tilt, hp);
  extras.head_closed = { svg: headFor('closed').svg, bone: 'head' };
  extras.head_shout = { svg: headFor('shout').svg, bone: 'head' };
  if (spec.defaultExpr && spec.defaultExpr !== 'default') extras.head_open = { svg: headFor('default').svg, bone: 'head' };
  // arms + hands
  for (const [sfx, side] of [['L', -1], ['R', 1]]) {
    const Sh = [side * B.sh, B.sy];
    const A = makeArm(Sh, { r: B.r, skin, side, ...spec.arm, ...(spec[`arm${sfx}`] ?? {}) });
    parts[`upperArm_${sfx}`] = A.upper;
    parts[`forearm_${sfx}`] = A.fore;
    pivots[`upperArm_${sfx}`] = Sh;
    pivots[`forearm_${sfx}`] = A.E;
    pivots[`hand_${sfx}`] = A.W;
    const ho = { skin, side, wristW: spec.arm.ww, ...spec.hand, ...(spec[`hand${sfx}`] ?? {}) };
    parts[`hand_${sfx}`] = g(makeHand(ho), `translate(${A.W[0]} ${A.W[1]})`);
    for (const [name, fn] of Object.entries(spec.extraHands ?? {})) {
      if (name.startsWith(`hand_${sfx}`)) extras[name] = { svg: g(fn({ skin, side, wristW: spec.arm.ww, S: PALETTE.skin[skin] }), `translate(${A.W[0]} ${A.W[1]})`), bone: `hand_${sfx}` };
    }
  }
  return { id: spec.id, scale: spec.scale, root: spec.root, layer: spec.layer, parts, pivots, extras, restPose: spec.restPose ?? {}, upPose: spec.upPose ?? {}, lengths: { upper: spec.arm.upLen, fore: spec.arm.foreLen } };
}
void INK;
