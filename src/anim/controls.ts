/**
 * Control-state model: every gear control has a value as a pure function of time,
 * computed from the dj events (pre-indexed per target, O(log n) lookup).
 */
import { TARGETS, TARGET_KIND } from '../../contracts/rig-spec';
import type { DJEvent } from '../../contracts/types';
import { clamp, easeInOutSine, easeOutCubic, lastIndexAtOrBefore, smooth } from './util';

export function initialValues(): Record<string, number> {
  const c: Record<string, number> = {};
  for (const t of TARGETS) {
    const k = TARGET_KIND(t);
    if (k === 'knob') c[t] = 0.5;
    else if (k === 'fader') c[t] = t.endsWith('.pitch') ? 0.5 : 0;
    else if (k === 'xfader') c[t] = 0.5;
  }
  c['mixer.ch1.fader'] = 1;
  c['mixer.ch3.fader'] = 0.8;
  c['mixer.master'] = 0.8;
  c['mixer.fx.level'] = 0;
  c['mixer.fx.select'] = 0.25;
  return c;
}

interface Move { t: number; dur: number; from: number; to: number; bites: number }
interface Hit { t: number; dur: number; idx: number }

export interface ControlModel {
  value(target: string, t: number): number;
  /** 0..1 pressed/lit amount for buttons and pads */
  lit(target: string, t: number): number;
  /** move progress info for the active move on a target (for wrist twist) */
  move(target: string, t: number): { k: number; bites: number; dir: number; active: boolean };
  /** key index pressed at t, or -1 */
  key(t: number): number;
  /** key index of the latest key event (even after release), or -1 */
  lastKey(t: number): number;
  /** jog nudge angle offset (radians) for a deck */
  nudge(deck: 'deckL' | 'deckR', t: number): number;
  /** first time a play button was pressed (deck running from then) */
  playStart(deck: 'deckL' | 'deckR'): number;
}

export function buildControls(events: DJEvent[], spb: number): ControlModel {
  const init = initialValues();
  const moves: Record<string, Move[]> = {};
  const hits: Record<string, Hit[]> = {};
  const cur = { ...init };
  let n = 0;
  for (const e of events) {
    if (!e.target) continue;
    const kind = TARGET_KIND(e.target);
    if (e.value !== undefined && e.target in cur) {
      const from = cur[e.target];
      const deg = Math.abs(e.value - from) * 270;
      // knob rides of half a beat or longer turn in 35 deg bites, one per 0.25 beat at most
      const slots = Math.max(1, Math.floor(e.duration / (0.25 * spb) + 1e-6));
      const bites = kind === 'knob' && !e.target.endsWith('.filter') && e.duration >= 0.45 * spb ? Math.max(1, Math.min(slots, Math.round(deg / 35))) : 1;
      (moves[e.target] ??= []).push({ t: e.t, dur: Math.max(e.duration, 1 / 120), from, to: e.value, bites });
      cur[e.target] = e.value;
    }
    if (kind === 'pad' || kind === 'button' || kind === 'keys' || (kind === 'jog' && e.action === 'jogNudge')) {
      (hits[e.target] ??= []).push({ t: e.t, dur: e.duration, idx: n++ });
    }
  }
  const moveT: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(moves)) moveT[k] = v.map((m) => m.t);
  const hitT: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(hits)) hitT[k] = v.map((m) => m.t);
  const nudgeAmp = (h: Hit) => (h.idx % 2 ? -0.5 : 0.6);
  const nudgeCum: Record<string, number[]> = {};
  for (const d of ['deckL.jog', 'deckR.jog']) {
    let s = 0;
    nudgeCum[d] = (hits[d] ?? []).map((h) => { const c = s; s += nudgeAmp(h); return c; });
  }
  const KEY_IDX =[0, 3, 5, 8]; // white keys that have a pressed variant (down1/4/6/9)

  const progress = (m: Move, t: number) => {
    const k = clamp((t - m.t) / m.dur);
    if (m.bites <= 1) return m.dur < 0.2 * spb ? easeOutCubic(k) : easeInOutSine(k);
    const x = k * m.bites, i = Math.min(m.bites - 1, Math.floor(x));
    return (i + smooth(Math.min(1, (x - i) / 0.7))) / m.bites;
  };

  return {
    value(target, t) {
      const arr = moves[target];
      const v0 = init[target] ?? 0;
      if (!arr) return v0;
      const i = lastIndexAtOrBefore(moveT[target], t);
      if (i < 0) return v0;
      const m = arr[i];
      return m.from + (m.to - m.from) * progress(m, t);
    },
    move(target, t) {
      const arr = moves[target];
      if (!arr) return { k: 0, bites: 1, dir: 0, active: false };
      const i = lastIndexAtOrBefore(moveT[target], t);
      if (i < 0) return { k: 0, bites: 1, dir: 0, active: false };
      const m = arr[i];
      const k = clamp((t - m.t) / m.dur);
      return { k, bites: m.bites, dir: Math.sign(m.to - m.from), active: t <= m.t + m.dur };
    },
    lit(target, t) {
      const arr = hits[target];
      if (!arr) return 0;
      const i = lastIndexAtOrBefore(hitT[target], t);
      if (i < 0) return 0;
      const h = arr[i];
      const age = t - h.t;
      const hold = Math.max(0.1, h.dur);
      if (age <= hold) return 1;
      return Math.max(0, 1 - (age - hold) / 0.25);
    },
    key(t) {
      const arr = hits['sampler.keys'];
      if (!arr) return -1;
      const i = lastIndexAtOrBefore(hitT['sampler.keys'], t);
      if (i < 0) return -1;
      const h = arr[i];
      const age = t - h.t;
      if (age > Math.max(0.12, h.dur)) return -1;
      return KEY_IDX[h.idx % KEY_IDX.length];
    },
    lastKey(t) {
      const arr = hits['sampler.keys'];
      if (!arr) return -1;
      const i = lastIndexAtOrBefore(hitT['sampler.keys'], t);
      return i < 0 ? -1 : KEY_IDX[arr[i].idx % KEY_IDX.length];
    },
    nudge(deck, t) {
      const target = `${deck}.jog`;
      const arr = hits[target];
      if (!arr) return 0;
      const i = lastIndexAtOrBefore(hitT[target], t);
      if (i < 0) return 0;
      // each nudge adds a permanent offset (alternating sign), eased over its duration
      const h = arr[i];
      const k = clamp((t - h.t) / Math.max(0.1, h.dur));
      return nudgeCum[target][i] + nudgeAmp(h) * easeInOutSine(k);
    },
    playStart(deck) {
      if (deck === 'deckL') return 0.97;
      const p = hits['deckR.play']?.[0]?.t;
      return p ?? 32.19; // deckR starts with build1
    },
  };
}
