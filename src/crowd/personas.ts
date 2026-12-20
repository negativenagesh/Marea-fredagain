/**
 * Per-passenger personality. Hand-tuned on top of seeded variation so the
 * twelve read as individuals: nobody shares phase, tempo, amplitude or habits
 * with the person next to them.
 */
import { hash01 } from '../core/rng';

export type Side = 'L' | 'R';

export interface Persona {
  id: string;
  /** personal phase offset in beats (0..0.25, or ~0.5 for offbeat bouncers) */
  phase: number;
  /** tempo multiplier for bounce: 0.5 half-time pump, 1, or 2 (hyper, only at high energy) */
  rate: 0.5 | 1 | 2;
  /** movement amplitude multiplier 0.6..1.3 */
  amp: number;
  /** cue energy above which this person throws hands up */
  handsUpAt: number;
  /** arm(s) that go up first / most */
  lead: Side | 'both';
  /** drop ripple: beats after the cue before this person reacts (front of booth first) */
  delay: number;
  /** sway period in beats */
  swayBeats: 2 | 4;
  /** 0..1 how likely to chat instead of dancing in quiet cues */
  chatty: number;
  /** direction of the chat partner on screen (-1 left, +1 right) */
  neighbour: -1 | 1;
  /** fraction of bars spent looking at the DJ / at a neighbour */
  lookDJ: number;
  lookNb: number;
  /** fraction of calm bars with eyes closed, and of peak bars shouting */
  bliss: number;
  shout: number;
  /** allowed to raise both arms (false for people whose far arm would bury a neighbour's face) */
  twoHands: boolean;
  /** 0..1 waving in hands-up */
  wave: number;
  /** jump every beat or every other beat */
  jumpEvery: 1 | 2;
  prop?: 'bottle' | 'phone';
  propArm?: Side;
  /** 0 = present at start, 1 = first climb-in cue, 2 = second */
  group: 0 | 1 | 2;
  /** order inside the climb group */
  climbOrder: number;
  /** generic seed */
  seed: number;
}

type Tune = Partial<Persona> & Pick<Persona, 'id' | 'lead' | 'delay' | 'group' | 'neighbour'>;

const TUNES: Tune[] = [
  // screen-left half
  { id: 'crowd01', lead: 'L', delay: 0.0, group: 0, neighbour: 1, prop: 'bottle', propArm: 'R', amp: 1.15, handsUpAt: 0.6, chatty: 0.8, lookDJ: 0.45, shout: 0.6, rate: 1 },
  { id: 'crowd02', lead: 'both', delay: 0.15, group: 0, neighbour: 1, amp: 1.0, handsUpAt: 0.5, swayBeats: 4, lookDJ: 0.3, wave: 0.8, bliss: 0.35 },
  { id: 'crowd03', lead: 'both', delay: 0.08, group: 2, neighbour: -1, amp: 1.25, handsUpAt: 0.45, bliss: 0.7, shout: 0.5, swayBeats: 2, wave: 0.3 },
  { id: 'crowd04', lead: 'R', delay: 0.45, group: 1, neighbour: 1, amp: 0.7, handsUpAt: 0.85, rate: 0.5, chatty: 0.9, lookDJ: 0.2, lookNb: 0.4, jumpEvery: 2, bliss: 0.1 },
  { id: 'crowd05', lead: 'both', delay: 0.35, group: 1, neighbour: -1, amp: 1.3, handsUpAt: 0.55, rate: 2, wave: 0.9, shout: 0.8, lookDJ: 0.5 },
  { id: 'crowd06', lead: 'R', delay: 0.25, group: 2, neighbour: -1, prop: 'phone', propArm: 'L', amp: 0.75, handsUpAt: 0.7, lookDJ: 0.8, chatty: 0.2, jumpEvery: 2 },
  // screen-right half
  { id: 'crowd07', lead: 'R', delay: 0.3, group: 1, neighbour: 1, amp: 0.9, handsUpAt: 0.75, phase: 0.5, lookDJ: 0.55, chatty: 0.5 },
  { id: 'crowd08', lead: 'L', delay: 0.2, group: 0, neighbour: 1, prop: 'bottle', propArm: 'R', amp: 1.0, handsUpAt: 0.6, rate: 0.5, bliss: 0.75, swayBeats: 4, wave: 0.6 },
  { id: 'crowd09', twoHands: false, lead: 'R', delay: 0.12, group: 2, neighbour: 1, amp: 1.1, handsUpAt: 0.5, chatty: 0.95, lookNb: 0.6, lookDJ: 0.1, swayBeats: 2 },
  { id: 'crowd10', lead: 'R', delay: 0.4, group: 1, neighbour: -1, amp: 0.85, handsUpAt: 0.65, rate: 0.5, shout: 0.75, chatty: 0.6, lookNb: 0.4, wave: 0.5 },
  { id: 'crowd11', lead: 'L', delay: 0.0, group: 0, neighbour: -1, amp: 1.05, handsUpAt: 0.7, phase: 0.5, lookDJ: 0.5, bliss: 0.3, jumpEvery: 2 },
  { id: 'crowd12', lead: 'R', delay: 0.35, group: 2, neighbour: -1, prop: 'phone', propArm: 'L', amp: 0.8, handsUpAt: 0.6, lookDJ: 0.7, chatty: 0.4 },
];

export const PERSONAS: Persona[] = TUNES.map((u, i) => {
  const seed = 101 + i * 7919;
  const h = (k: number) => hash01(k, seed);
  const order = TUNES.filter((v, j) => j < i && v.group === u.group).length;
  return {
    phase: h(1) * 0.22,
    rate: 1,
    amp: 0.6 + h(2) * 0.7,
    handsUpAt: 0.45 + h(3) * 0.4,
    swayBeats: h(4) < 0.5 ? 2 : 4,
    chatty: 0.3 + h(5) * 0.5,
    lookDJ: 0.2 + h(6) * 0.3,
    lookNb: 0.15 + h(7) * 0.25,
    bliss: 0.15 + h(8) * 0.35,
    shout: 0.25 + h(9) * 0.4,
    wave: h(10),
    jumpEvery: 1,
    twoHands: true,
    climbOrder: order,
    seed,
    ...u,
  } as Persona;
});
