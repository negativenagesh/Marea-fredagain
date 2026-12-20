import type { Beatmap, Band } from '../../contracts/types';
import { clamp, hash01 } from '../core/rng';

export const TAU = Math.PI * 2;

/** Index of the last element <= t in an ascending array (-1 if none). */
export function lastAtOrBefore(arr: number[], t: number): number {
  let lo = 0, hi = arr.length - 1, ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return ans;
}

export const smoother = (k: number) => { k = clamp(k); return k * k * k * (k * (k * 6 - 15) + 10); };

/** Smooth value noise in -1..1, stateless in x (safe for random access by time). */
export function vnoise(x: number, seed: number): number {
  const i = Math.floor(x), f = x - i;
  const a = hash01(i, seed), b = hash01(i + 1, seed);
  const k = f * f * (3 - 2 * f);
  return (a + (b - a) * k) * 2 - 1;
}

export type RGB = [number, number, number];
export function parseColor(c: unknown, fallback: RGB): RGB {
  if (typeof c === 'number' && Number.isFinite(c)) return [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
  if (typeof c === 'string') {
    const m = /^#?([0-9a-f]{6})$/i.exec(c.trim());
    if (m) { const n = parseInt(m[1], 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
  }
  return fallback;
}
export const mixRGB = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export const toHex = (c: RGB) =>
  (Math.round(clamp(c[0]) * 255) << 16) | (Math.round(clamp(c[1]) * 255) << 8) | Math.round(clamp(c[2]) * 255);

/** Beat grid helpers built once from the beatmap. */
export function createGrid(bm: Beatmap) {
  const spb = 60 / (bm.bpm || 120);
  const onsetT: Record<Band, number[]> = {
    kick: bm.onsets.kick.map((o) => o.t),
    snare: bm.onsets.snare.map((o) => o.t),
    hats: bm.onsets.hats.map((o) => o.t),
  };
  return {
    spb,
    /** Continuous beat position (beat index + phase) for any time. */
    beatPos(t: number): number {
      const b = bm.beats;
      if (!b.length) return t / spb;
      const i = lastAtOrBefore(b, t);
      if (i < 0) return (t - b[0]) / spb;
      const next = b[i + 1] ?? b[i] + spb;
      return i + Math.min(1, (t - b[i]) / (next - b[i]));
    },
    /** Onset pulse of a band: strength at the onset, decaying with time constant tau (s). */
    pulse(band: Band, t: number, tau: number): number {
      const i = lastAtOrBefore(onsetT[band], t);
      if (i < 0) return 0;
      return Math.exp(-(t - onsetT[band][i]) / tau) * clamp(0.35 + 0.65 * (bm.onsets[band][i].strength ?? 1));
    },
  };
}
export type Grid = ReturnType<typeof createGrid>;
