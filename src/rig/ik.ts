/**
 * Forward kinematics over Pixi containers (stage space, independent of the camera)
 * and a two-bone IK that lands a hand's contact `tip` on a stage point.
 */
import type { Container } from 'pixi.js';
import type { V2 } from './defs';

export const D = Math.PI / 180;

/** 2x3 affine matrix [a, b, c, d, tx, ty] (x' = a x + c y + tx, y' = b x + d y + ty). */
export type M = [number, number, number, number, number, number];

const mul = (p: M, q: M): M => [
  p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1],
  p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3],
  p[0] * q[4] + p[2] * q[5] + p[4], p[1] * q[4] + p[3] * q[5] + p[5],
];
const local = (c: Container): M => {
  const cs = Math.cos(c.rotation), sn = Math.sin(c.rotation);
  const sx = c.scale.x, sy = c.scale.y;
  // Pixi: translate(position) * rotate * scale * translate(-pivot)
  const a = cs * sx, b = sn * sx, cc = -sn * sy, d = cs * sy;
  const px = c.pivot.x, py = c.pivot.y;
  return [a, b, cc, d, c.position.x - (a * px + cc * py), c.position.y - (b * px + d * py)];
};

/** Stage-space transform of container `c`, walking parents up to and including `top`. */
export function worldOf(c: Container, top: Container): M {
  let m = local(c);
  let p: Container | null = c;
  while (p && p !== top) {
    p = p.parent as Container | null;
    if (!p) break;
    m = mul(local(p), m);
  }
  return m;
}
export const apply = (m: M, x: number, y: number): V2 => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
export const rotOf = (m: M) => Math.atan2(m[1], m[0]);
export const scaleOf = (m: M) => Math.hypot(m[0], m[1]);

export const wrapPi = (a: number) => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
export const lerpAngle = (a: number, b: number, k: number) => a + wrapPi(b - a) * k;
export const rot = (v: V2, a: number): V2 => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];

export interface ArmInfo {
  /** shoulder joint, stage px */
  sh: V2;
  /** world rotation of the shoulder's parent (chest) */
  parentRot: number;
  /** stage px per texture px */
  s: number;
  l1: number; l2: number;            // texture px
  rU: number; rF: number; rH: number; // rest angles, radians
  /** elbow pole: preferred direction for the elbow (screen) */
  pole: V2;
}

export interface ArmSolve { a1: number; a2: number; elbow: V2; wrist: V2; reached: boolean }

/** Two-bone IK in stage space. Elbow side picked by the pole vector. */
export function solveArm(arm: ArmInfo, wx: number, wy: number): ArmSolve {
  return solveLen(arm, arm.l1 * arm.s, arm.l2 * arm.s, wx, wy);
}

/**
 * Anatomical arm options (all world radians / ratios).
 * - `gear` 0..1: weight of the on-gear constraint. The upper arm is kept inside
 *   [lo, hi] (elbow below the shoulder, slightly outward) and the forearm is
 *   foreshortened (it comes toward the camera onto the gear) instead of the
 *   elbow swinging out sideways. Preferred forearm ratio `fPref`, never below `fMin`.
 * - `u`: uniform projected length of both bones (raised arms reaching forward-up).
 */
export interface ArmOpts { gear: number; lo: number; hi: number; fPref: number; fMin: number; u: number }
export interface ArmSolveN extends ArmSolve { u: number; f: number }

export function solveArmN(arm: ArmInfo, wx: number, wy: number, o: ArmOpts): ArmSolveN {
  const l1 = arm.l1 * arm.s * o.u, l2 = arm.l2 * arm.s * o.u;
  if (o.gear <= 1e-3) return { ...solveLen(arm, l1, l2, wx, wy), u: o.u, f: 1 };
  const raw = Math.hypot(wx - arm.sh[0], wy - arm.sh[1]);
  const fNeed = (raw - 0.97 * l1) / l2;
  const fT = Math.min(1, Math.max(o.fMin, Math.max(o.fPref, fNeed)));
  const s = solveLen(arm, l1, fT * l2, wx, wy);
  const mid = (o.lo + o.hi) / 2, half = (o.hi - o.lo) / 2;
  const rel = wrapPi(s.a1 - mid);
  const relC = Math.max(-half, Math.min(half, rel));
  const a1 = mid + rel + (relC - rel) * o.gear;
  const ex = arm.sh[0] + Math.cos(a1) * l1, ey = arm.sh[1] + Math.sin(a1) * l1;
  const F = Math.hypot(wx - ex, wy - ey);
  if (F > l2) return { ...solveLen(arm, l1, l2, wx, wy), u: o.u, f: 1 };
  if (F < o.fMin * l2) return { ...solveLen(arm, l1, o.fMin * l2, wx, wy), u: o.u, f: o.fMin };
  return { a1, a2: Math.atan2(wy - ey, wx - ex), elbow: [ex, ey], wrist: [wx, wy], reached: true, u: o.u, f: F / l2 };
}

function solveLen(arm: ArmInfo, l1: number, l2: number, wx: number, wy: number): ArmSolve {
  const dx = wx - arm.sh[0], dy = wy - arm.sh[1];
  const raw = Math.hypot(dx, dy);
  const maxD = l1 + l2 - 0.5, minD = Math.abs(l1 - l2) + 0.3 * (l1 + l2); // elbow flexion stays below ~145 deg
  const dist = Math.min(maxD, Math.max(minD, raw));
  const base = Math.atan2(dy, dx);
  const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
  const a = Math.acos(Math.max(-1, Math.min(1, cosA)));
  // n+ = d rotated +90deg; choose the bend that puts the elbow on the pole side
  const nx = -Math.sin(base), ny = Math.cos(base);
  const bend = nx * arm.pole[0] + ny * arm.pole[1] >= 0 ? 1 : -1;
  const a1 = base + bend * a;
  const ex = arm.sh[0] + Math.cos(a1) * l1, ey = arm.sh[1] + Math.sin(a1) * l1;
  const tx = arm.sh[0] + Math.cos(base) * dist, ty = arm.sh[1] + Math.sin(base) * dist;
  const a2 = Math.atan2(ty - ey, tx - ex);
  return { a1, a2, elbow: [ex, ey], wrist: [tx, ty], reached: raw <= maxD + 0.5 && raw >= minD - 0.5 };
}

/**
 * Scale a sprite by `f` along the direction `theta` (its local space) about its pivot,
 * via scale + skew (rotation stays 0). f = 1 restores identity.
 */
export function axisScale(sp: { scale: { set(x: number, y: number): void }; skew: { set(x: number, y: number): void }; rotation: number }, theta: number, f: number) {
  const c = Math.cos(theta), s = Math.sin(theta);
  const a = f * c * c + s * s, b = (f - 1) * c * s, d = f * s * s + c * c;
  sp.rotation = 0;
  sp.scale.set(Math.hypot(a, b), Math.hypot(b, d));
  sp.skew.set(Math.atan2(b, d), Math.atan2(b, a));
}

/** Bone rotations for a solve and a wanted hand world angle (radians). */
export function armRotations(arm: ArmInfo, sol: ArmSolve, handWorld: number) {
  return {
    upper: sol.a1 - arm.rU - arm.parentRot,
    fore: (sol.a2 - arm.rF) - (sol.a1 - arm.rU),
    hand: (handWorld - arm.rH) - (sol.a2 - arm.rF),
  };
}

/** Wrist position that puts the hand tip (texture px vector from pivot) on `tip` when the hand points along handWorld. */
export function wristForTip(arm: ArmInfo, tip: V2, tipVec: V2, handWorld: number): V2 {
  const v = rot([tipVec[0] * arm.s, tipVec[1] * arm.s], handWorld - arm.rH);
  return [tip[0] - v[0], tip[1] - v[1]];
}
