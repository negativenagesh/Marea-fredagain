/**
 * Hand scheduling: every dj event that uses a hand becomes a Segment
 * (reach start -> contact at e.t -> hold -> release). A hand's pose is a pure
 * function of time: find the segment by binary search, blend two endpoints.
 */
import type { DJEvent, Beatmap } from '../../contracts/types';
import { TARGET_KIND } from '../../contracts/rig-spec';
import type { V2 } from '../rig/defs';
import { lastIndexAtOrBefore } from './util';

export type Side = 'L' | 'R';
export type Art = 'rest' | 'flat' | 'pinch' | 'point' | 'open';
export type GestureKind = 'handsUp' | 'point' | 'clap' | 'headphoneToEar';

export interface Segment {
  side: Side;
  ev: DJEvent;
  gesture?: GestureKind;
  target?: string;
  art: Art;
  rs: number;   // reach start
  tc: number;   // contact
  te: number;   // hold end (release starts)
  rel: number;  // release duration
  /** where the hand goes after the release */
  restKind: 'hover' | 'anchor' | 'float';
  /** 0..1 how much the body must lean for this target */
  lean: number;
  leanDir: number;
  /** static stage estimate of the contact point */
  est: V2;
}

export const SHOULDER: Record<Side, V2> = { L: [700, 410], R: [1220, 410] };
export const ANCHOR: Record<Side, V2> = { L: [806, 834], R: [1116, 836] };
/** chest-height hover: WRIST positions (forearm toward the camera, relaxed hand hanging down) */
export const FLOAT: Record<Side, V2> = { L: [734, 640], R: [1186, 640] };
export const CUP_EST: Record<Side, V2> = { L: [800, 240], R: [1120, 240] };
export const UP_WRIST: Record<Side, V2> = { L: [505, 150], R: [1415, 150] };
export const POINT_WRIST: Record<Side, V2> = { L: [470, 300], R: [1450, 300] };
export const CLAP_TIP: Record<Side, V2> = { L: [948, 600], R: [972, 600] };

const GESTURES = new Set(['handsUp', 'point', 'clap', 'headphoneToEar']);

export function artFor(e: DJEvent): Art {
  if (e.action === 'handsUp') return 'open';
  if (e.action === 'point') return 'point';
  if (e.action === 'clap' || e.action === 'headphoneToEar') return 'flat';
  if (!e.target) return 'rest';
  const k = TARGET_KIND(e.target);
  if (k === 'knob') return 'pinch';
  if (k === 'fader' || k === 'xfader' || k === 'jog' || k === 'body') return 'flat';
  return 'point';
}

export function buildSegments(events: DJEvent[], bm: Beatmap, pos: (target: string) => V2): Record<Side, Segment[]> {
  const spb = 60 / bm.bpm;
  const out: Record<Side, Segment[]> = { L: [], R: [] };
  const energyAt = (t: number) => (bm.sections.find((s) => t >= s.start && t < s.end) ?? bm.sections[bm.sections.length - 1])?.energy ?? 0.5;

  for (const side of ['L', 'R'] as Side[]) {
    const list = events.filter((e) => {
      if (e.action === 'leanIn' || e.action === 'stepBack' || e.action === 'idle') return false;
      if (e.hand === side) return !!e.target || GESTURES.has(e.action);
      return e.hand === 'both' && GESTURES.has(e.action);
    });
    const segs: Segment[] = [];
    let prevPos: V2 = ANCHOR[side];
    for (const e of list) {
      const gesture = GESTURES.has(e.action) ? (e.action as GestureKind) : undefined;
      const target = e.target && e.target !== 'headphones' ? e.target : undefined;
      const est: V2 = target ? pos(target)
        : e.action === 'headphoneToEar' ? CUP_EST[side]
        : e.action === 'handsUp' ? UP_WRIST[side]
        : e.action === 'point' ? POINT_WRIST[side]
        : CLAP_TIP[side];
      const dist = Math.hypot(est[0] - prevPos[0], est[1] - prevPos[1]);
      let beats = dist < 110 ? 0.25 : dist < 260 ? 0.5 : 0.75;
      if (e.action === 'handsUp') beats = 2;
      if (e.action === 'headphoneToEar') beats = Math.max(beats, 0.75);
      if (e.action === 'point') beats = 1;
      const reach = beats * spb;
      const tc = e.t;
      let rs = tc - reach;
      const prev = segs[segs.length - 1];
      if (prev) {
        const same = (prev.target && prev.target === target) || (!prev.target && !target && prev.gesture === gesture && prev.gesture !== 'clap');
        const minReach = same ? 0 : Math.min(reach, 0.25 * spb);
        // stay on the same control through short gaps
        if (same && tc - prev.te < spb) prev.te = tc;
        if (prev.te > tc - minReach) prev.te = Math.max(prev.tc, tc - minReach);
        rs = Math.max(prev.te, rs);
      }
      rs = Math.min(rs, tc);
      const dur = Math.max(0, e.duration);
      let te = tc + (gesture === 'clap' ? Math.max(dur, 0.12) : dur);
      if (e.action === 'cueTap' || e.action === 'padHit') te = tc + Math.max(dur, 0.18);
      let rel = 0.45 * spb;
      if (gesture === 'handsUp' || gesture === 'point') {
        // come down in <= 1 beat, landing on the next downbeat when it is close
        const di = lastIndexAtOrBefore(bm.downbeats, te) + 1;
        const nd = bm.downbeats[di];
        rel = nd !== undefined && nd - te >= 0.5 * spb && nd - te <= 1.2 * spb ? nd - te : spb;
      }
      if (gesture === 'headphoneToEar') rel = 0.9 * spb;
      // lean demand: far targets (from the rest shoulder)
      const sh = SHOULDER[side];
      const d = Math.hypot(est[0] - sh[0], est[1] - sh[1]);
      const lean = target ? Math.max(0, Math.min(1, (d - 480) / 80)) : 0;
      segs.push({ side, ev: e, gesture, target, art: artFor(e), rs, tc, te, rel, restKind: 'hover', lean, leanDir: Math.sign(est[0] - sh[0]), est });
      prevPos = gesture === 'handsUp' || gesture === 'point' || gesture === 'clap' ? ANCHOR[side] : est;
    }
    // decide where each hand rests after a segment
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i], n = segs[i + 1];
      const gap = (n ? n.rs : 1e9) - (s.te + s.rel);
      if (s.gesture && s.gesture !== 'headphoneToEar') s.restKind = 'anchor';
      else if (s.gesture === 'headphoneToEar') s.restKind = 'anchor';
      if (gap > 4 * spb && energyAt(s.te) >= 0.6 && side === 'R') s.restKind = 'float';
    }
    out[side] = segs;
  }
  return out;
}

/** raise amount (0..1) of a gesture arm at t, from the schedule only */
export function gestureAmount(seg: Segment | undefined, t: number, kinds: GestureKind[]): number {
  if (!seg || !seg.gesture || !kinds.includes(seg.gesture)) return 0;
  if (t < seg.rs) return 0;
  if (t < seg.tc) { const k = (t - seg.rs) / Math.max(1e-6, seg.tc - seg.rs); return k * k * (3 - 2 * k); }
  if (t <= seg.te) return 1;
  const k = Math.min(1, (t - seg.te) / Math.max(1e-6, seg.rel));
  return 1 - k * k * (3 - 2 * k);
}
