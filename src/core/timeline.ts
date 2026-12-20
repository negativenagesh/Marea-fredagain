import type { Beatmap, Choreo, CrowdCue, FrameContext, NodLevel, Section } from '../../contracts/types';
import { clamp, lerp } from './rng';

/** Index of the last element with value <= t in an ascending array (-1 if none). */
export function lastIndexAtOrBefore(arr: number[], t: number): number {
  let lo = 0, hi = arr.length - 1, ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return ans;
}

/** Last cue (by .t) at or before t, or the first cue / fallback. */
export function activeCue<T extends { t: number }>(cues: T[], t: number, fallback: T): T {
  if (!cues.length) return fallback;
  const i = lastIndexAtOrBefore(cues.map((c) => c.t), t);
  return i < 0 ? cues[0] : cues[i];
}

const FALLBACK_SECTION: Section = { name: 'all', start: 0, end: 1e9, energy: 0.5, kind: 'verse' };
const FALLBACK_CROWD: CrowdCue = { t: 0, state: 'sway', energy: 0.5 };

/** Pre-indexes the beatmap/choreo once, then answers ctx(t) quickly. */
export function createTimeline(bm: Beatmap, ch: Choreo) {
  const onsetTimes = {
    kick: bm.onsets.kick.map((o) => o.t),
    snare: bm.onsets.snare.map((o) => o.t),
    hats: bm.onsets.hats.map((o) => o.t),
  };
  const crowdTimes = ch.crowd.map((c) => c.t);
  const nodTimes = ch.nod.map((n) => n.t);
  const barStarts = bm.bars.map((b) => b.start);

  const env = (arr: number[], t: number) => {
    if (!arr.length) return 0;
    const x = t * bm.envelopeRate;
    const i = Math.floor(x);
    const a = arr[clamp(i, 0, arr.length - 1)], b = arr[clamp(i + 1, 0, arr.length - 1)];
    return lerp(a, b, x - i);
  };
  const pulse = (band: keyof typeof onsetTimes, t: number, decay = 0.15) => {
    const i = lastIndexAtOrBefore(onsetTimes[band], t);
    if (i < 0) return 0;
    const age = t - onsetTimes[band][i];
    return Math.exp(-age / (decay / 3)) * (bm.onsets[band][i].strength ?? 1);
  };

  return function ctxAt(t: number, dt: number): FrameContext {
    const bi = lastIndexAtOrBefore(bm.beats, t);
    const b0 = bi < 0 ? 0 : bm.beats[bi];
    const b1 = bm.beats[bi + 1] ?? b0 + 60 / bm.bpm;
    const beatPhase = bi < 0 ? 0 : clamp((t - b0) / (b1 - b0), 0, 0.9999);

    const bari = lastIndexAtOrBefore(barStarts, t);
    const bar = bm.bars[Math.max(0, bari)];
    const barPhase = bar ? clamp((t - bar.start) / (bar.end - bar.start), 0, 0.9999) : 0;

    const section = bm.sections.find((s) => t >= s.start && t < s.end) ?? bm.sections[bm.sections.length - 1] ?? FALLBACK_SECTION;
    const sectionPhase = clamp((t - section.start) / Math.max(1e-6, section.end - section.start));

    const e = { low: env(bm.envelopes.low, t), mid: env(bm.envelopes.mid, t), high: env(bm.envelopes.high, t), overall: env(bm.envelopes.overall, t) };
    const ci = lastIndexAtOrBefore(crowdTimes, t);
    const crowd = ch.crowd[Math.max(0, ci)] ?? FALLBACK_CROWD;
    const ni = lastIndexAtOrBefore(nodTimes, t);
    const nod: NodLevel = (ch.nod[Math.max(0, ni)]?.level ?? 1) as NodLevel;

    return {
      t, dt,
      beatIndex: bi, beatPhase,
      barIndex: Math.max(0, bari), barPhase,
      beatInBar: Math.min(3, Math.floor(barPhase * 4)),
      section, sectionPhase,
      energy: clamp(0.6 * section.energy + 0.4 * e.overall),
      env: e,
      kick: pulse('kick', t), snare: pulse('snare', t), hats: pulse('hats', t, 0.08),
      crowd, nod,
      wind: clamp(0.55 + 0.45 * section.energy),
    };
  };
}
