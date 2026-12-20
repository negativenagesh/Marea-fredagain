/**
 * Crowd move library. Every move is a closed-form function of (time, beat,
 * person) returning a Pose; the module blends poses across cue changes.
 *
 * Arm angles are side-normalised, in degrees: u = upper arm, f = forearm
 * relative to upper, h = hand relative to forearm. Positive u raises the arm
 * OUTWARD (away from the body midline); the module flips the sign for the
 * screen-right arm. 0 = hanging straight down as authored.
 */
import { hash01 } from '../core/rng';
import type { Persona, Side } from './personas';

export interface Arm { u: number; f: number; h: number }
export interface Pose {
  x: number;        // root offset, stage px
  y: number;        // root offset, stage px (+ = down)
  torso: number;    // deg, + = top leans screen-right
  chest: number;
  neck: number;
  head: number;
  headX: number;    // head offset, texture px
  headY: number;
  breathe: number;  // chest scale-y offset
  L: Arm;
  R: Arm;
  hair: number;
  /** face weights 0..1 */
  closed: number;
  shout: number;
  /** 1 = prop arm holds the phone/bottle up in its "use" pose */
  film: number;
}

export interface Kit {
  rest: Record<Side, Arm>;
  up: Record<Side, Arm>;
  /** pose of the prop arm while using the prop (phone up / bottle held) */
  prop?: Arm;
  /** a signature accent arm pose (from the art notes), or undefined */
  sig?: { side: Side; arm: Arm };
}

export interface MoveIn {
  t: number;
  /** personal beat position (global beat, minus personal phase) */
  b: number;
  /** beats since this person's cue switch */
  local: number;
  energy: number;
  kick: number;
  snare: number;
  build: number;    // 0..1 build progress (0 outside builds)
  riser: boolean;   // last two bars of a build
  p: Persona;
  k: Kit;
  depth: number;    // ~0.9..1.05 depth scale
  lift: number;     // max upward root travel allowed, stage px
}

export const arm = (u: number, f: number, h = 0): Arm => ({ u, f, h });
const TAU = Math.PI * 2;
const frac = (x: number) => x - Math.floor(x);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const sstep = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerpArm = (a: Arm, b: Arm, k: number): Arm => ({ u: lerp(a.u, b.u, k), f: lerp(a.f, b.f, k), h: lerp(a.h, b.h, k) });

/** smooth on-beat dip: peaks just after the beat, recovers through the beat */
export const dip = (p: number) => Math.pow(0.5 + 0.5 * Math.cos(TAU * (frac(p) - 0.07)), 1.6);

export function basePose(k: Kit): Pose {
  return {
    x: 0, y: 0, torso: 0, chest: 0, neck: 0, head: 0, headX: 0, headY: 0, breathe: 0,
    L: { ...k.rest.L }, R: { ...k.rest.R }, hair: 0, closed: 0, shout: 0, film: 0,
  };
}

export function blendPose(a: Pose, b: Pose, k: number): Pose {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const o = { ...a, L: lerpArm(a.L, b.L, k), R: lerpArm(a.R, b.R, k) } as Pose;
  for (const key of ['x', 'y', 'torso', 'chest', 'neck', 'head', 'headX', 'headY', 'breathe', 'hair', 'closed', 'shout', 'film'] as const) {
    o[key] = lerp(a[key], b[key], k);
  }
  return o;
}

const other = (s: Side): Side => (s === 'L' ? 'R' : 'L');
const n = (m: MoveIn, k: number) => hash01(k, m.p.seed);

/** chest-height pump pose for a side; v (0..1) = how high in the pump */
function pump(m: MoveIn, s: Side, v: number): Arm {
  const varU = 14 + n(m, s === 'L' ? 21 : 22) * 14;
  const varF = -95 - n(m, s === 'L' ? 23 : 24) * 25;
  return arm(varU + 10 * v, varF - 20 * v, 10 * v);
}

/** prop arm keeps its working pose with a little drift */
function applyProp(m: MoveIn, o: Pose, strength = 1) {
  const p = m.p;
  if (!p.prop || !p.propArm || !m.k.prop) return;
  const s = p.propArm;
  const base = m.k.prop;
  const drift = Math.sin(m.t * 0.9 + p.seed) * 2;
  const a = arm(base.u + drift, base.f - drift * 0.5, base.h);
  o[s] = lerpArm(o[s], a, strength);
  if (p.prop === 'phone') o.film = strength;
}

// --------------------------------------------------------------------- still
export function still(m: MoveIn): Pose {
  const o = basePose(m.k);
  const p = m.p;
  const br = Math.sin(TAU * (m.t / 4 + n(m, 30)));
  o.breathe = 0.006 * br;
  o.y = 0.6 * br;
  const ws = Math.sin(TAU * (m.t / (6 + n(m, 31) * 4) + n(m, 32)));
  o.x = 3 * ws * p.amp;
  o.torso = 0.8 * ws;
  o.neck = -0.4 * ws;
  o.head = 0.6 * Math.sin(TAU * (m.t / 5 + n(m, 33)));
  o.L.u += 1.5 * ws; o.R.u -= 1.5 * ws;
  applyProp(m, o, 1);
  return o;
}

// ---------------------------------------------------------------------- chat
export function chat(m: MoveIn): Pose {
  const o = still(m);
  const p = m.p;
  const dir = p.neighbour;
  const per = 1.5 + n(m, 40) * 1.5;           // free nod period, seconds
  const ph = m.t / per + n(m, 41);
  o.torso += dir * (3 + 1.5 * Math.sin(TAU * ph * 0.25));
  o.chest += -dir * 0.8;
  o.head += dir * (6 + 2 * Math.sin(TAU * ph * 0.5));
  o.headX += dir * 10;
  // nod: short dips at irregular moments
  const nod = Math.max(0, Math.sin(TAU * ph)) ** 6;
  o.headY += 8 * nod;
  o.head += -dir * 2 * nod;
  // talking hand: the arm toward the neighbour gestures at chest height
  const g: Side = p.prop && p.propArm ? other(p.propArm) : dir > 0 ? 'R' : 'L';
  const talk = 0.5 + 0.5 * Math.sin(TAU * m.t / (0.9 + n(m, 42) * 0.6));
  const gw = sstep(0.5 + 0.5 * Math.sin(TAU * m.t / 7 + n(m, 43) * 6));
  o[g] = lerpArm(o[g], arm(20 + 6 * talk, -88 - 14 * talk, 12 * talk - 6), gw * 0.9);
  // drinker sips now and then
  if (p.prop === 'bottle' && p.propArm) {
    const cyc = frac(m.t / 8 + n(m, 44));
    const sip = sstep(cyc / 0.08) * (1 - sstep((cyc - 0.2) / 0.08));
    o[p.propArm] = lerpArm(o[p.propArm], arm(12, -142, 6), sip);
    o.head += (p.propArm === 'R' ? -1 : 1) * -4 * sip;
    o.headY -= 4 * sip;
  }
  if (p.prop === 'phone') applyProp(m, o, 1);
  return o;
}

// ---------------------------------------------------------------------- sway
export function sway(m: MoveIn): Pose {
  const o = still(m);
  const p = m.p;
  const A = p.amp * (0.5 + m.energy);
  const per = p.swayBeats;
  const s = Math.sin(TAU * (m.b / per));
  const sLag = Math.sin(TAU * ((m.b - 0.25) / per));
  o.x += 7 * A * s;
  o.torso += 3.2 * A * s;
  o.chest += -1.2 * A * s;
  o.head += 2.2 * A * Math.sin(TAU * ((m.b - 0.15) / per));
  o.headY += 4 * A * dip(m.b) * 0.6;            // head bob per beat
  // loose arms lag the torso
  o.L.u += 4 + 5 * A * sLag; o.L.f += -8 - 6 * A * Math.max(0, sLag);
  o.R.u += 4 - 5 * A * sLag; o.R.f += -8 - 6 * A * Math.max(0, -sLag);
  // blissful swayers hold a lazy hand up on long phrases
  const bar = Math.floor(m.b / 4);
  if (p.bliss > 0.5 && hash01(bar >> 1, p.seed + 5) < p.bliss * 0.6 && !p.prop) {
    const sd: Side = p.lead === 'both' ? (hash01(bar, p.seed) < 0.5 ? 'L' : 'R') : p.lead;
    const w = sstep(frac(m.b / 8) / 0.2) * (1 - sstep((frac(m.b / 8) - 0.8) / 0.2));
    o[sd] = lerpArm(o[sd], arm(lerp(m.k.up[sd].u, 120, 0.3) + 6 * s, 18, 8 * sLag), w * 0.85);
  }
  applyProp(m, o, p.prop === 'phone' ? 1 : 1);
  return o;
}

// -------------------------------------------------------------------- bounce
function bounceCore(m: MoveIn, scale: number): { o: Pose; v: number } {
  const o = still(m);
  const p = m.p;
  let rate: number = p.rate;
  if (rate === 2 && m.energy < 0.8) rate = 1;
  if (m.riser && rate === 1) rate = 2;
  const pb = m.b * rate - (rate === 1 ? 0 : 0);
  const amp = p.amp * scale * (0.4 + 0.6 * m.energy) * (m.build > 0 ? lerp(0.6, 1.2, m.build) : 1);
  const d = dip(pb);
  const v = 1 - d;
  o.y += (3 + 9 * amp) * d * m.depth + m.kick * 2.5 * amp;
  o.headY += 5 * amp * dip(pb - 0.12);         // head lags the body
  o.torso += 1.2 * amp * Math.sin(TAU * (m.b / 2));
  o.chest += -0.6 * amp * Math.sin(TAU * (m.b / 2));
  o.head += 2 * amp * Math.sin(TAU * ((m.b - 0.3) / 2)) + m.snare * 1.5;
  o.headY += m.snare * 3;
  return { o, v };
}

export function bounce(m: MoveIn): Pose {
  const { o, v } = bounceCore(m, 1);
  const p = m.p;
  // arms pumping at chest height, sides alternate for half the people
  const alt = n(m, 50) < 0.5 ? 0.5 : 0;
  const vL = v, vR = alt ? 1 - v : v;
  o.L = pump(m, 'L', vL);
  o.R = pump(m, 'R', vR);
  // signature accent on the last beat of each other bar
  if (m.k.sig && frac(m.b / 8) > 0.75) {
    const w = sstep((frac(m.b / 8) - 0.75) / 0.06) * (1 - sstep((frac(m.b / 8) - 0.94) / 0.06));
    o[m.k.sig.side] = lerpArm(o[m.k.sig.side], m.k.sig.arm, w);
  }
  applyProp(m, o, p.prop === 'phone' ? 1 : 0.8);
  return o;
}

// ------------------------------------------------------------------- handsUp
function raised(m: MoveIn, s: Side, beat: number): Arm {
  const p = m.p;
  const up = m.k.up[s];
  const wv = p.wave * Math.sin(TAU * (beat / 2 + (s === 'L' ? 0 : 0.25)));
  const pulse = dip(beat);
  return arm(up.u - 6 * pulse + 6 * wv, up.f + 8 * pulse + 10 * wv, 14 * wv);
}

export function handsUp(m: MoveIn, rise = 1): Pose {
  const { o, v } = bounceCore(m, 0.7);
  const p = m.p;
  const both = p.lead === 'both' || (p.twoHands && m.energy > p.handsUpAt + 0.15);
  const lead: Side = p.lead === 'both' ? 'L' : p.lead;
  const sides: Side[] = both ? ['L', 'R'] : [lead];
  o.L = pump(m, 'L', v);
  o.R = pump(m, 'R', v);
  for (const s of sides) {
    if (p.prop && p.propArm === s && p.prop === 'phone') continue;
    // elbow-led rise: upper arm leads, forearm unfolds later
    const late = s === lead ? 0 : 0.35;
    const r = clamp((rise - late) / (1 - late), 0, 1);
    const target = raised(m, s, m.b);
    const cur = o[s];
    o[s] = arm(lerp(cur.u, target.u, sstep(r * 1.6)), lerp(cur.f, target.f, sstep((r - 0.3) / 0.7)), lerp(cur.h, target.h, r));
  }
  // a little lean away from a single raised arm, and face up
  if (!both) o.torso += (lead === 'L' ? 1 : -1) * 2.5 * rise;
  o.headY -= 4 * rise;
  applyProp(m, o, 1);
  return o;
}

// ---------------------------------------------------------------------- jump
/** sink pose used before drops and jumps */
export function sink(m: MoveIn, base: Pose): Pose {
  const o = { ...base, L: pump(m, 'L', 0), R: pump(m, 'R', 0) };
  o.y = 14 * m.depth * m.p.amp + 4;
  o.headY = 12;
  o.torso = base.torso * 0.3;
  o.head = base.head * 0.3;
  o.L.u -= 4; o.R.u -= 4; o.L.f -= 15; o.R.f -= 15;
  applyProp(m, o, 1);
  return o;
}

/**
 * Jump pose at personal beat x since the jump cue (x may be in -1..0: the
 * anticipation sink, takeoff at -0.5, landing exactly on the beat).
 */
export function jump(m: MoveIn, x: number): Pose {
  const p = m.p;
  const base = still(m);
  if (x < -0.5) return sink(m, base);
  const every = p.jumpEvery;
  const lx = x / every;                 // jump cycles
  const ph = frac(lx);                  // 0 = landing
  const H = Math.min(m.lift, (26 + 18 * p.amp) * m.depth * (0.6 + 0.4 * m.energy));
  const airFrom = 1 - 0.5 / every;      // airborne for the last half beat of the cycle
  const o = handsUp({ ...m, energy: Math.max(m.energy, 0.9) }, 1);
  o.film = base.film;
  if (ph >= airFrom) {
    const a = (ph - airFrom) / (1 - airFrom);
    o.y = -H * Math.sin(Math.PI * a);
    o.headY += 6 * Math.sin(Math.PI * a) - 4;
    // arms thrown up hard at takeoff
    for (const s of ['L', 'R'] as Side[]) {
      if ((p.prop && p.propArm === s) || (!p.twoHands && s !== p.lead)) continue;
      const up = m.k.up[s];
      o[s] = arm(up.u + 6 - 10 * a, up.f - 6, 0);
    }
  } else {
    // landing squash then recover; between jumps (every 2) a small bounce
    const sq = Math.max(0, 1 - ph * every * 3.2);
    o.y = 12 * m.depth * sq * sq + (every === 2 ? 4 * dip(ph * 2) : 0);
    o.headY += 8 * sq;
    o.L.u -= 8 * sq; o.R.u -= 8 * sq;
  }
  if (x < 0) {
    // first takeoff comes out of the sink
    const k = sstep((x + 0.5) / 0.15);
    const s = sink(m, base);
    return blendPose(s, o, k);
  }
  return o;
}

// -------------------------------------------------------------------- climbIn
export function climb(m: MoveIn): Pose {
  return sway({ ...m, energy: m.energy * 0.8 });
}
