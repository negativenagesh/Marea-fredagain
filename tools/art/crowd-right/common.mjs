// Character assembler + shared hair helpers for the screen-right crowd.
import { head, rot, group, spline, sample, resample, line, taper, mix, INK, r1 } from './kit.mjs';

/** Wavy polyline along a spline (curl strand). */
export function wavy(pts, amp, wl, phase = 0, grow = 0.4) {
  const s = resample(pts, false, 3.5), n = s.length, out = [];
  let L = 0;
  for (let i = 0; i < n; i++) {
    const a = s[Math.max(0, i - 1)], b = s[Math.min(n - 1, i + 1)];
    if (i) L += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const t = i / (n - 1), env = Math.min(1, grow + t * 1.4) * Math.min(1, (1 - t) * 6 + 0.3);
    const o = amp * env * Math.sin((2 * Math.PI * L) / wl + phase);
    out.push([s[i][0] - dy * o, s[i][1] + dx * o]);
  }
  return out;
}
export const poly = (p) => 'M' + p.map((q) => `${r1(q[0])} ${r1(q[1])}`).join('L');
/** A textured curl strand: dark gap, ink line, highlight. */
export function strand(pts, { amp = 7, wl = 34, phase = 0, dark, hi, w = 7, ink = 1.9, hiW = 3.2 }) {
  const a = wavy(pts, amp, wl, phase), b = wavy(pts.map((p) => [p[0] - 5, p[1] - 3]), amp, wl, phase + 0.5);
  let s = '';
  if (dark) s += `<path d="${poly(a)}" fill="none" stroke="${dark}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (hi) s += `<path d="${poly(b)}" fill="none" stroke="${hi}" stroke-width="${hiW}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${r1(wl * 0.55)} ${r1(wl * 0.45)}"/>`;
  s += `<path d="${poly(a)}" fill="none" stroke="${INK}" stroke-width="${ink}" stroke-linecap="round" stroke-linejoin="round"/>`;
  return s;
}

const HEAD_C = [0, -105];
/**
 * c: { id, scale, at:[x,y] (stage head centre), layer, z, dims, tilt, head (opts for kit.head) | mkHead(expr),
 *      exprs:{default,closed,shout}, hair(g)->{svg,pivot}, neck, chest, torso, arms:{upperArm_L,...,hand_R}, shoulders, extras, pose }
 */
export function assemble(c) {
  const D = { hip: 120, neckY: -200, headOff: [0, -38], upper: 205, fore: 190, chestX: 0, neckX: 0, ...c.dims };
  const tilt = c.tilt ?? 0, HS = c.headScale ?? 1.08;
  const mk = (expr) => { const h = c.mkHead ? c.mkHead(expr) : head({ ...c.head, expr }); return { g: h.g, svg: group(h.svg, `rotate(${tilt}) scale(${HS})`) }; };
  const hd = mk(c.exprs.default);
  const hair = c.hair(hd.g);
  const hp = rot([hair.pivot[0] * HS, hair.pivot[1] * HS], tilt);
  const parts = {
    torso: { svg: c.torso, offset: [0, 0] },
    chest: { svg: c.chest, offset: [D.chestX, -D.hip] },
    neck: { svg: c.neck, offset: [D.neckX, D.neckY] },
    head: { svg: hd.svg, offset: D.headOff },
    hair: { svg: group(hair.svg, `translate(${r1(-hp[0])} ${r1(-hp[1])}) rotate(${tilt}) scale(${HS})`), offset: hp },
    upperArm_L: { svg: c.arms.upperArm_L, offset: c.shoulders[0], length: D.upperL ?? D.upper },
    forearm_L: { svg: c.arms.forearm_L, offset: [0, D.upperL ?? D.upper], length: D.foreL ?? D.fore },
    hand_L: { svg: c.arms.hand_L, offset: [0, D.foreL ?? D.fore] },
    upperArm_R: { svg: c.arms.upperArm_R, offset: c.shoulders[1], length: D.upperR ?? D.upper },
    forearm_R: { svg: c.arms.forearm_R, offset: [0, D.upperR ?? D.upper], length: D.foreR ?? D.fore },
    hand_R: { svg: c.arms.hand_R, offset: [0, D.foreR ?? D.fore] },
  };
  const extras = {
    head_closed: { svg: mk(c.exprs.closed).svg, offset: D.headOff, replaces: 'head' },
    head_shout: { svg: mk(c.exprs.shout).svg, offset: D.headOff, replaces: 'head' },
  };
  for (const [k, v] of Object.entries(c.extras ?? {})) extras[k] = { svg: v.svg, offset: parts[v.replaces].offset, replaces: v.replaces };
  const hc = rot([(HEAD_C[0] + (hd.g?.sx ?? 0) * 0.5) * HS, HEAD_C[1] * HS], tilt);
  const local = [D.chestX + D.neckX + D.headOff[0] + hc[0], -D.hip + D.neckY + D.headOff[1] + hc[1]];
  const rootPosition = [c.at[0] - c.scale * local[0], c.at[1] - c.scale * local[1]];
  return { id: c.id, scale: c.scale, rootPosition, layer: c.layer, z: c.z, parts, extras, pose: c.pose, note: c.note };
}

// ------------------------------------------------------------ garments
import { shape, fillp, clipTo, shd, lit, sideShade, circle, LINE } from './kit.mjs';
/**
 * Open-front garment (coat, pyjama shirt, waistcoat) on a bodyGeom. o: { color, lapel (colour|null), lapelW, vb (y of the V bottom),
 * inner(dV) -> markup shown inside the V, buttons (colour|null), piping (colour|null), extra (clipped markup), folds }
 */
export function openFront(B, o) {
  const { d, open, nw, neckY } = B, vb = o.vb ?? -30, vw = o.vw ?? nw + 18;
  const dV = spline([[-vw, neckY - 22, 1], [vw, neckY - 22, 1], [5, vb, 1], [-5, vb, 1]], true);
  let ins = (o.pattern ?? '') + sideShade(o.shadeX ?? B.ww * 0.62, shd(o.color), -320, 320, 10).replace('<path', '<path opacity="' + (o.pattern ? 0.55 : 1) + '"');
  ins += fillp(dV, o.innerFill ?? '#222') + clipTo(dV, o.inner ? o.inner(dV) : '');
  if (o.lapel) {
    const k = o.lapelW ?? 1;
    for (const q of [-1, 1]) {
      const p = [[q * (nw + 5), neckY - 24], [q * (nw + 26 + 18 * k), neckY - 2], [q * (nw + 30 + 24 * k), neckY + 44, 1], [q * (nw + 12 + 20 * k), neckY + 50, 1], [q * (40 + 26 * k), neckY + 82, 1], [q * 5, vb + 2, 1], [q * (vw * 0.42), lerpN(neckY, vb, 0.5)], [q * (vw - 6), neckY + 6]];
      ins += shape(spline(p, true), o.lapel, { sw: 2.8, inside: q > 0 ? fillp([[q * 20, neckY - 30], [q * 40, vb], [200, vb], [200, neckY - 30]], shd(o.lapel, 0.28)) : '' });
      if (o.piping) ins += line(p.slice(1, 6), 2, o.piping);
    }
  }
  ins += line([[0, vb], [1, B.bottom + 10]], 2.6);
  if (o.buttons) for (let y = vb + 22; y < B.bottom; y += o.buttonGap ?? 34) ins += circle([-9, y], 4.6, o.buttons, `stroke="${INK}" stroke-width="1.8"`);
  if (o.folds !== false) ins += taper([[-B.ww * 0.92, -110], [-B.ww * 0.7, -86], [-B.ww * 0.62, -56]], 2.4) + taper([[B.ww * 0.92, -112], [B.ww * 0.76, -88], [B.ww * 0.66, -58]], 2.4) + taper([[-B.ww, -40], [-B.ww * 0.7, -28], [-B.ww * 0.4, -30]], 2.2) + taper([[-B.sw + 8, B.sy + B.ar * 1.5], [-B.sw + 22, B.sy + B.ar * 2.3], [-B.sw + 20, B.sy + B.ar * 3]], 2.2) + taper([[B.sw - 8, B.sy + B.ar * 1.5], [B.sw - 22, B.sy + B.ar * 2.3], [B.sw - 20, B.sy + B.ar * 3]], 2.2);
  ins += o.extra ?? '';
  return shape(d, o.color, { inside: ins, open, rim: [6, 3] }) + (o.over ?? '');
}
const lerpN = (a, b, t) => a + (b - a) * t;
/** bare skin at the base of the neck with collarbones, for use inside a V / scoop */
export function chestSkin(B, skin, { shirtY = null, shirt = null, shirtLine = true } = {}) {
  const { nw, neckY } = B, cr = mix(skin[2], INK, 0.3);
  let s = fillp([[-200, neckY - 40], [200, neckY - 40], [200, 60], [-200, 60]], skin[0]) + fillp([[nw * 0.6, neckY - 40], [nw * 0.9, neckY + 40], [nw * 0.5, 60], [200, 60], [200, neckY - 40]], skin[1], 'opacity="0.6"');
  s += taper([[-nw - 30, neckY + 19], [-nw + 2, neckY + 24], [-7, neckY + 30]], 2, { color: cr }) + taper([[nw + 30, neckY + 19], [nw - 2, neckY + 24], [7, neckY + 30]], 2, { color: cr });
  if (shirt) { const y = shirtY ?? neckY + 46; s += fillp([[-200, y - 8], [-nw - 12, y - 6], [0, y + 12], [nw + 12, y - 6], [200, y - 8], [200, 80], [-200, 80]], shirt) + fillp([[nw * 0.7, y - 6], [nw * 0.8, 80], [200, 80], [200, y - 8]], shd(shirt, 0.2)); if (shirtLine) s += line([[-nw - 40, y - 12], [-nw - 12, y - 6], [0, y + 12], [nw + 12, y - 6], [nw + 40, y - 12]], 2.6) + line([[-nw - 12, y], [0, y + 18], [nw + 12, y]], 1.4, shd(shirt, 0.25)); }
  return s;
}
