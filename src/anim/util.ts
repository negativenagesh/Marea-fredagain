import { lastIndexAtOrBefore } from '../core/timeline';
import { clamp } from '../core/rng';

export { clamp, lastIndexAtOrBefore };
export const easeInOutCubic = (k: number) => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
export const easeOutCubic = (k: number) => { k = clamp(k); return 1 - Math.pow(1 - k, 3); };
export const easeInCubic = (k: number) => { k = clamp(k); return k * k * k; };
export const easeInOutSine = (k: number) => { k = clamp(k); return 0.5 - 0.5 * Math.cos(Math.PI * k); };
export const smooth = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); };
/** 0 -> 1 -> 0 bump on 0..1 */
export const bump = (k: number) => (k <= 0 || k >= 1 ? 0 : Math.sin(Math.PI * k));
/** trapezoid envelope: ramps in over `inDur` ending at a, holds to b, ramps out over `outDur` */
export const envelope = (t: number, a: number, b: number, inDur: number, outDur: number) => {
  if (t < a - inDur || t > b + outDur) return 0;
  if (t < a) return smooth((t - (a - inDur)) / Math.max(1e-6, inDur));
  if (t <= b) return 1;
  return 1 - smooth((t - b) / Math.max(1e-6, outDur));
};
