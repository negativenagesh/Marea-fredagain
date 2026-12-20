/**
 * Camera: executes choreo.camera (or an automatic edit derived from the beatmap sections),
 * then adds handheld drift, a kick zoom pulse and drop shake, and finally clamps the view so
 * the painted world always covers the frame. Stateless: a pure function of the frame context.
 */
import type { Beatmap, CameraCue, Choreo, FrameContext, ShotName } from '../../contracts/types';
import { SHOTS, type CameraState } from '../../contracts/rig-spec';
import { clamp, lerp } from '../core/rng';
import { lastAtOrBefore, smoother, vnoise, type Grid } from './util';

/** Painted extents of the foreground (parallax 1) art, stage px. See docs/art/world-notes.md. */
export const ART = { x0: -340, x1: 2260, y0: -420, y1: 1290 };
const MARGIN = 4;
/** The lens magnifies the centre by 1 + LENS_K; the camera gives part of that back. */
export const LENS_K = 0.1;
const LENS_COMP = 1 / (1 + LENS_K * 0.55);

export interface CameraOut { cam: CameraState; shake: number }

/** Automatic edit used when the choreography has no camera cues. */
export function autoCameraCues(bm: Beatmap): CameraCue[] {
  const cues: CameraCue[] = [];
  const bar = (4 * 60) / (bm.bpm || 120);
  const downs = bm.downbeats;
  const snap = (t: number) => {
    if (!downs.length) return t;
    const i = lastAtOrBefore(downs, t + bar / 2);
    return i < 0 ? t : downs[i];
  };
  const dropCycle: ShotName[] = ['wide', 'crowd', 'booth', 'hands'];
  const calmCycle: ShotName[] = ['wide', 'booth', 'crowd'];
  bm.sections.forEach((s, si) => {
    const len = s.end - s.start;
    switch (s.kind) {
      case 'intro':
        cues.push({ t: s.start, shot: 'establish', ease: 0, push: 1.04 });
        cues.push({ t: snap(s.start + Math.min(2, len * 0.15)), shot: 'wide', ease: Math.min(4, len * 0.3) });
        if (len > 12) cues.push({ t: snap(s.start + len * 0.55), shot: 'hands', ease: 0, push: 1.04 });
        break;
      case 'breakdown':
        cues.push({ t: s.start, shot: 'wide', ease: 0, push: 1.08 });
        if (len > 12) cues.push({ t: snap(s.start + len * 0.5), shot: 'booth', ease: 1.5, push: 1.05 });
        break;
      case 'build':
        cues.push({ t: s.start, shot: 'hands', ease: 0, push: 1.06 });
        cues.push({ t: snap(s.start + len * 0.5), shot: 'booth', ease: 0, push: 1.18 });
        break;
      case 'drop': {
        const n = Math.max(1, Math.round(len / (4 * bar)));
        for (let k = 0; k < n; k++) {
          const t = k === 0 ? s.start : snap(s.start + (k * len) / n);
          cues.push({ t, shot: dropCycle[k % 4], ease: 0, shake: k === 0 ? clamp(0.4 + 0.6 * s.energy) : k % 4 === 0 ? 0.4 : 0, push: k % 4 === 0 ? 1.06 : undefined });
        }
        break;
      }
      case 'outro':
        cues.push({ t: s.start, shot: 'wide', ease: 1.5 });
        cues.push({ t: snap(s.start + len * 0.6), shot: 'outro', ease: Math.min(4, len * 0.3) });
        break;
      default: {
        const n = Math.max(1, Math.round(len / (4 * bar)));
        for (let k = 0; k < n; k++) cues.push({ t: k === 0 ? s.start : snap(s.start + (k * len) / n), shot: calmCycle[(k + si) % 3], ease: k === 0 ? 1 : 0 });
      }
    }
  });
  return cues.sort((a, b) => a.t - b.t);
}

export function createCameraRig(bm: Beatmap, choreo: Choreo, grid: Grid) {
  const cues = (choreo.camera?.length ? [...choreo.camera] : autoCameraCues(bm)).sort((a, b) => a.t - b.t);
  const times = cues.map((c) => c.t);
  const barLen = 4 * grid.spb;
  const shakeCues = cues.filter((c) => (c.shake ?? 0) > 0);
  const shakeTimes = shakeCues.map((c) => c.t);

  const shot = (name: string): CameraState => SHOTS[name] ?? SHOTS.wide;

  /** Framing of cue i at time t (its own push applied), without transitions. */
  function held(i: number, t: number): CameraState {
    const c = cues[i], s = shot(c.shot);
    const end = cues[i + 1]?.t ?? bm.duration;
    const prog = clamp((t - c.t) / Math.max(1e-3, end - c.t));
    // an explicit push, or a barely visible creep so no shot is ever frozen
    const push = c.push ?? (c.shot === 'outro' || c.shot === 'establish' ? 1 : 1.02);
    return { x: s.x, y: s.y, zoom: s.zoom * Math.pow(push, prog), rot: s.rot };
  }
  function framed(i: number, t: number, depth: number): CameraState {
    const c = cues[i], cur = held(i, t);
    if (i === 0 || c.ease <= 0 || t >= c.t + c.ease || depth > 3) return cur;
    const prev = framed(i - 1, t, depth + 1);
    const k = smoother((t - c.t) / c.ease);
    return {
      x: lerp(prev.x, cur.x, k), y: lerp(prev.y, cur.y, k),
      zoom: Math.exp(lerp(Math.log(prev.zoom), Math.log(cur.zoom), k)),
      rot: lerp(prev.rot, cur.rot, k),
    };
  }

  return function evaluate(ctx: FrameContext): CameraOut {
    const t = ctx.t;
    const i = cues.length ? Math.max(0, lastAtOrBefore(times, t)) : -1;
    const base = i < 0 ? { ...SHOTS.wide } : framed(i, t, 0);
    let { x, y, zoom, rot } = base;
    zoom *= LENS_COMP;

    // handheld: slow sums of sines, constant on screen (so divided by zoom)
    const hh = 0.55 + 0.45 * ctx.energy;
    x += (hh * (5 * Math.sin(t * 0.37 + 1.0) + 3 * Math.sin(t * 0.83 + 2.1))) / zoom;
    y += (hh * (4 * Math.sin(t * 0.29 + 0.3) + 2.5 * Math.sin(t * 0.71 + 4.0))) / zoom;
    rot += hh * (0.0022 * Math.sin(t * 0.23 + 0.5) + 0.001 * Math.sin(t * 0.61 + 1.7));
    zoom *= 1 + 0.004 * Math.sin(t * 0.19 + 2.0);

    // kick breathing
    const kick = grid.pulse('kick', t, 0.11);
    zoom *= 1 + 0.013 * kick * (0.25 + 0.75 * ctx.energy);

    // drop shake: decays over about a bar, re-excited on every beat, seeded noise
    let shake = 0;
    const si = lastAtOrBefore(shakeTimes, t);
    if (si >= 0) {
      const age = t - shakeTimes[si];
      const life = barLen * 1.25;
      if (age < life) {
        const env = (1 - age / life) ** 2;
        const beatHit = Math.exp(-ctx.beatPhase * 4.5);
        shake = (shakeCues[si].shake ?? 0) * env * (0.45 + 0.55 * beatHit);
      }
    }
    if (shake > 0) {
      const f = t * 21;
      x += (shake * 26 * vnoise(f, 11)) / zoom;
      y += (shake * 19 * vnoise(f, 23)) / zoom;
      rot += shake * 0.007 * vnoise(f * 0.8, 37);
      zoom *= 1 + shake * 0.012 * vnoise(f * 0.7, 41);
    }

    return { cam: clampToArt({ x, y, zoom, rot }), shake };
  };
}

/** Keep the (rotated) view rectangle inside the painted extents. */
export function clampToArt(c: CameraState): CameraState {
  const cs = Math.abs(Math.cos(c.rot)), sn = Math.abs(Math.sin(c.rot));
  const ex = 960 * cs + 540 * sn, ey = 960 * sn + 540 * cs;
  const zoom = Math.max(c.zoom, (2 * ex) / (ART.x1 - ART.x0 - 2 * MARGIN), (2 * ey) / (ART.y1 - ART.y0 - 2 * MARGIN));
  const hw = ex / zoom, hh = ey / zoom;
  return {
    x: clamp(c.x, ART.x0 + MARGIN + hw, ART.x1 - MARGIN - hw),
    y: clamp(c.y, ART.y0 + MARGIN + hh, ART.y1 - MARGIN - hh),
    zoom, rot: c.rot,
  };
}
