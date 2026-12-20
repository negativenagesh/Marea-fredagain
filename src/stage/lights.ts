/**
 * Lighting desk. Turns choreo.lights (layers, one per kind) plus the beatmap into the values the
 * world draws: tube levels, the 32-window sequencer, planet colour, star streak amount, booth
 * wash, hatch flicker and blackout. Every kind falls back to a section-driven automatic
 * programme when the choreography has no cue of that kind.
 *
 * Cue semantics (docs/shotlist.md, tools/choreo/build.mjs):
 *  - windowsChase  params.rate = steps per beat, params.source = band that clocks the brightness
 *  - windowsAll    params.color, params.intensity; overrides the chase for its duration
 *  - windowsOff    overrides the chase for its duration
 *  - blackout      overrides everything for its duration
 *  - starStreak    params.amount reached after `duration`, then held
 *  - planetShift   params.color reached after `duration`, then held
 *  - boothLeds     params.level, params.mode (steady | pulse | strobe), params.color
 */
import type { Band, Beatmap, Choreo, FrameContext, LightCue, LightCueKind, Section } from '../../contracts/types';
import { clamp, hash01, lerp, smoothstep } from '../core/rng';
import { lastAtOrBefore, mixRGB, parseColor, TAU, vnoise, type Grid, type RGB } from './util';

export const N_TUBES = 6;
export const N_WINDOWS = 32;

export const PALETTE: Record<string, RGB> = {
  brass: parseColor('#f2c14e', [1, 1, 1]),
  ember: parseColor('#e4572e', [1, 1, 1]),
  ice: parseColor('#a8dadc', [1, 1, 1]),
  violet: parseColor('#7b5cff', [1, 1, 1]),
};
const WHITE: RGB = [1, 1, 1];

export interface LightState {
  /** 0..1 per tube, already smoothed like a lamp */
  tubes: number[];
  /** fast pulse 0..1 used for the glow scale */
  pulse: number;
  /** 0..1 per far-train window */
  windows: number[];
  windowTint: RGB;
  planet: RGB;
  /** multiplier on the planet glow alpha */
  planetGain: number;
  streak: number;
  hatch: number;
  tail: number;
  booth: number;
  boothColor: RGB;
  /** 0..1, everything emissive off and the frame dimmed */
  blackout: number;
  /** 0..1 impact of an all-on hit (drives the lens chroma kick) */
  hit: number;
}

/** 16-step pattern shown on the windows; it travels one window per sequencer step. */
const PATTERN = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0];

function sectionColor(s: Section): RGB {
  switch (s.kind) {
    case 'drop': return s.energy >= 0.97 ? PALETTE.ember : PALETTE.brass;
    case 'breakdown': return PALETTE.violet;
    default: return PALETTE.ice;
  }
}

export function createLights(bm: Beatmap, choreo: Choreo, grid: Grid, planetBase: RGB) {
  const all = [...(choreo.lights ?? [])].sort((a, b) => a.t - b.t);
  const by = (k: LightCueKind) => all.filter((c) => c.kind === k);
  const idx = (cues: LightCue[]) => ({ cues, times: cues.map((c) => c.t) });
  const chase = idx(by('windowsChase')), wAll = idx(by('windowsAll')), wOff = idx(by('windowsOff'));
  const planet = idx(by('planetShift')), streak = idx(by('starStreak')), booth = idx(by('boothLeds')), black = idx(by('blackout'));
  const hasWindows = chase.cues.length + wAll.cues.length + wOff.cues.length > 0;
  const sectionStarts = bm.sections.map((s) => s.start);

  /** Latest cue of a layer that is still running at t. */
  const active = (l: { cues: LightCue[]; times: number[] }, t: number): LightCue | null => {
    const i = lastAtOrBefore(l.times, t);
    if (i < 0) return null;
    const c = l.cues[i];
    return t < c.t + Math.max(c.duration, 1e-4) ? c : null;
  };
  const num = (c: LightCue, key: string, d: number) => {
    const v = c.params?.[key];
    return typeof v === 'number' && Number.isFinite(v) ? v : d;
  };

  // ---- smoothed state (lamp inertia); reset() restores t = 0
  const tubes = new Array<number>(N_TUBES).fill(0);
  const windows = new Array<number>(N_WINDOWS).fill(0);
  let blackout = 0;
  const out: LightState = {
    tubes, pulse: 0, windows, windowTint: WHITE, planet: planetBase, planetGain: 1, streak: 0,
    hatch: 0.7, tail: 1, booth: 0, boothColor: PALETTE.ice, blackout: 0, hit: 0,
  };
  const follow = (cur: number, target: number, dt: number, up: number, down: number) =>
    cur + (target - cur) * (1 - Math.exp(-dt / (target > cur ? up : down)));

  function tubeTargets(ctx: FrameContext, hit: number, target: number[]) {
    const s = ctx.section, sp = ctx.sectionPhase, pos = grid.beatPos(ctx.t);
    const beat = Math.max(0, Math.floor(pos + 1e-4));
    // four-on-the-floor pulse that follows the real low end, so bass-out bars go dim
    const low = clamp(ctx.env.low * 1.6);
    const kick = Math.max(grid.pulse('kick', ctx.t, 0.13), 0.6 * Math.exp(-ctx.beatPhase * 4) * low);
    for (let i = 0; i < N_TUBES; i++) {
      let v: number;
      switch (s.kind) {
        case 'intro':
          v = 0.28 + 0.2 * sp + 0.08 * Math.sin(TAU * (pos / 8 + i / 6)) + 0.3 * kick + (beat % N_TUBES === i ? 0.25 : 0);
          break;
        case 'breakdown':
          v = 0.3 + 0.14 * Math.sin(TAU * (pos / 8 - i * 0.17)) + 0.16 * grid.pulse('snare', ctx.t, 0.3) * hash01(i, beat);
          break;
        case 'build': {
          const rate = sp < 0.5 ? 1 : sp < 0.75 ? 2 : 4;
          const head = Math.floor(pos * rate + 1e-4) % N_TUBES;
          v = 0.2 + 0.4 * sp + (head === i ? 0.6 : 0) + 0.25 * kick * sp;
          break;
        }
        case 'drop': {
          const bar4 = ctx.barIndex % 4;
          const down = ctx.beatInBar === 0 ? (1 - ctx.beatPhase) ** 2 : 0;
          if (bar4 < 2) v = 0.42 + 0.58 * kick;                                         // everything pumps
          else if (bar4 === 2) {                                                        // ping-pong on 8ths
            const k = Math.floor(pos * 2 + 1e-4) % (2 * N_TUBES - 2);
            const head = k < N_TUBES ? k : 2 * N_TUBES - 2 - k;
            v = 0.26 + (head === i ? 0.74 : 0) + 0.25 * kick;
          } else v = 0.2 + ((i + beat) % 2 === 0 ? 0.8 * (0.35 + 0.65 * Math.exp(-ctx.beatPhase * 2.2)) : 0.1 * kick); // odd / even
          v += 0.35 * down;
          break;
        }
        case 'outro':
          v = (0.3 + (beat % N_TUBES === i ? 0.5 : 0) + 0.25 * kick) * (1 - 0.7 * sp) + 0.22 * sp + 0.08 * Math.sin(TAU * (pos / 8 + i / 6));
          break;
        default: {                                                                      // groove: chase on beats
          const k = beat % (2 * N_TUBES - 2);
          const head = k < N_TUBES ? k : 2 * N_TUBES - 2 - k;
          v = 0.28 + (head === i ? 0.62 : 0) + 0.26 * kick;
        }
      }
      v *= 0.72 + 0.28 * ctx.energy;
      target[i] = clamp(v + hit);
    }
    return kick;
  }

  const tubeTarget = new Array<number>(N_TUBES).fill(0);

  function step(ctx: FrameContext): LightState {
    const t = ctx.t, dt = ctx.dt;
    const pos = grid.beatPos(t);

    // ---- blackout (cue, or the last half beat of a build before a drop)
    let blackTarget = active(black, t) ? 1 : 0;
    let autoSilence = false;
    if (!black.cues.length) {
      const si = lastAtOrBefore(sectionStarts, t);
      const next = bm.sections[si + 1];
      if (ctx.section.kind === 'build' && next?.kind === 'drop' && ctx.section.end - t < grid.spb * 0.5) { blackTarget = 1; autoSilence = true; }
    }
    blackout = blackTarget > blackout ? blackTarget : follow(blackout, blackTarget, dt, 0.01, 0.05);

    // ---- windows
    const cAll = active(wAll, t), cOff = active(wOff, t), cChase = active(chase, t);
    let hit = 0;
    let tint: RGB = WHITE;
    let mode: 'off' | 'all' | 'chase' = 'off';
    let allLevel = 0, rate = 1, source: Band = 'kick', origin = 0;
    if (hasWindows) {
      // the later-started of all / off wins; both beat the chase
      if (cAll && (!cOff || cAll.t >= cOff.t)) {
        mode = 'all';
        const ph = (t - cAll.t) / Math.max(1e-3, cAll.duration);
        const inten = num(cAll, 'intensity', 1);
        allLevel = inten * (1 - 0.4 * ph);
        tint = mixRGB(WHITE, parseColor(cAll.params?.color, WHITE), 0.55);
        hit = inten * Math.exp(-(t - cAll.t) / 0.22);
      } else if (cOff) mode = 'off';
      else if (cChase) {
        mode = 'chase';
        rate = Math.max(0.0625, num(cChase, 'rate', 1));
        const src = cChase.params?.source;
        source = src === 'snare' || src === 'hats' ? src : 'kick';
        origin = grid.beatPos(cChase.t);
      }
      // the flash of a hit outlives its (short) cue
      const li = lastAtOrBefore(wAll.times, t);
      if (li >= 0) hit = Math.max(hit, num(wAll.cues[li], 'intensity', 1) * Math.exp(-(t - wAll.cues[li].t) / 0.22));
    } else {
      // automatic programme from the section
      const s = ctx.section;
      const sinceStart = t - s.start;
      if (autoSilence || (s.kind === 'outro' && ctx.sectionPhase > 0.8)) mode = 'off';
      else if (s.kind === 'drop' && sinceStart < grid.spb) {
        mode = 'all'; allLevel = 1 - 0.4 * (sinceStart / grid.spb); tint = mixRGB(WHITE, sectionColor(s), 0.55);
        hit = Math.exp(-sinceStart / 0.22);
      } else {
        mode = 'chase';
        rate = s.kind === 'drop' ? 4 : s.kind === 'verse' ? 2 : s.kind === 'breakdown' ? 0.5 : s.kind === 'build' && ctx.sectionPhase > 0.75 ? 2 : 1;
        source = s.kind === 'breakdown' ? 'snare' : 'kick';
      }
    }
    const stepIdx = Math.floor((pos - origin) * rate + 1e-4);
    const stepPos = (pos - origin) * rate;
    const clock = mode === 'chase' ? Math.max(grid.pulse(source, t, 0.16), 0.5 * Math.exp(-(stepPos - Math.floor(stepPos)) * 3)) : 0;
    for (let i = 0; i < N_WINDOWS; i++) {
      let target = 0;
      if (mode === 'all') target = allLevel;
      else if (mode === 'chase') target = PATTERN[(((i + stepIdx) % 16) + 16) % 16] ? 0.55 + 0.45 * clock : 0.03;
      target *= 1 - blackout;
      windows[i] = follow(windows[i], target, dt, 0.012, mode === 'off' ? 0.05 : 0.09);
    }

    // ---- tubes
    const kick = tubeTargets(ctx, 0.9 * hit, tubeTarget);
    for (let i = 0; i < N_TUBES; i++) tubes[i] = follow(tubes[i], tubeTarget[i] * (1 - blackout), dt, 0.012, 0.1);

    // ---- planet colour: chain of eased transitions
    let col = planetBase;
    if (planet.cues.length) {
      for (let i = 0; i < planet.cues.length && planet.cues[i].t <= t; i++) {
        const c = planet.cues[i];
        const until = Math.min(t, planet.cues[i + 1]?.t ?? Infinity);
        col = mixRGB(col, parseColor(c.params?.color, col), c.duration > 0 ? smoothstep((until - c.t) / c.duration) : 1);
      }
    } else {
      const si = Math.max(0, lastAtOrBefore(sectionStarts, t));
      const cur = bm.sections[si] ?? ctx.section;
      const prev = si > 0 ? sectionColor(bm.sections[si - 1]) : planetBase;
      col = mixRGB(prev, sectionColor(cur), smoothstep((t - cur.start) / (cur.kind === 'drop' ? 0.05 : 3)));
    }
    const down = ctx.beatInBar === 0 && ctx.beatIndex >= 0 ? (1 - ctx.beatPhase) ** 2 : 0;

    // ---- star streak amount: reached after duration, then held
    let amount = 0;
    if (streak.cues.length) {
      for (let i = 0; i < streak.cues.length && streak.cues[i].t <= t; i++) {
        const c = streak.cues[i];
        const until = Math.min(t, streak.cues[i + 1]?.t ?? Infinity);
        amount = lerp(amount, clamp(num(c, 'amount', 0)), c.duration > 0 ? smoothstep((until - c.t) / c.duration) : 1);
      }
    } else {
      const s = ctx.section, bar = 4 * grid.spb;
      amount = s.kind === 'drop' ? lerp(1, 0.45, smoothstep((t - s.start) / (4 * bar)))
        : s.kind === 'build' ? 0.1 + 0.6 * ctx.sectionPhase ** 2
        : s.kind === 'breakdown' ? 0.04 : s.kind === 'outro' ? 0.12 * (1 - ctx.sectionPhase) : 0.12;
      if (autoSilence) amount = 0;
    }

    // ---- booth wash
    let boothLevel = 0, boothColor = out.boothColor;
    const cb = active(booth, t);
    if (cb) {
      const level = clamp(num(cb, 'level', 0.5));
      const m = cb.params?.mode;
      boothColor = parseColor(cb.params?.color, PALETTE.ice);
      boothLevel = m === 'strobe' ? level * ((pos * 4) % 1 < 0.5 ? 1 : 0.12)
        : m === 'pulse' ? level * (0.45 + 0.55 * kick)
        : level * 0.8;
    } else if (!booth.cues.length) {
      boothColor = sectionColor(ctx.section);
      boothLevel = ctx.energy * (0.35 + 0.5 * kick);
    }

    out.pulse = kick;
    out.windowTint = tint;
    out.planet = col;
    out.planetGain = (0.85 + 0.4 * down * (0.3 + 0.7 * ctx.energy) + 0.35 * hit) * (1 - 0.7 * blackout);
    out.streak = amount * (1 - blackout);
    // warm, slightly unstable lamp below deck: slow breathing with the bass plus a fast flicker
    out.hatch = clamp(0.62 + 0.2 * ctx.env.low + 0.1 * vnoise(t * 9, 5) + 0.06 * vnoise(t * 23, 6)) * (1 - 0.85 * blackout);
    out.tail = (0.35 + 0.65 * Math.exp(-ctx.beatPhase * 3)) * (1 - blackout);
    out.booth = boothLevel * (1 - blackout);
    out.boothColor = boothColor;
    out.blackout = blackout;
    out.hit = hit * (1 - blackout);
    return out;
  }

  function reset() {
    tubes.fill(0); windows.fill(0); blackout = 0;
    out.boothColor = PALETTE.ice; out.windowTint = WHITE; out.planet = planetBase;
  }
  return { step, reset };
}
