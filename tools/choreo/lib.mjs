/**
 * Shared grid + rig helpers for the choreography generator and its validator.
 * Everything here is derived from data/beatmap.json and contracts/rig-spec.ts;
 * nothing in tools/choreo types a time in seconds by hand.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import ts from 'typescript';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const CHOREO_PATH = path.join(ROOT, 'data/choreo.json');

export const beatmap = JSON.parse(readFileSync(path.join(ROOT, 'data/beatmap.json'), 'utf8'));
if (beatmap.placeholder || beatmap.sections.length < 2) {
  throw new Error('data/beatmap.json is the placeholder; the choreography needs the measured beatmap');
}

/** contracts/rig-spec.ts, transpiled on the fly so TARGETS / TARGET_KIND / SHOTS stay the single source. */
export const rig = await (async () => {
  const src = readFileSync(path.join(ROOT, 'contracts/rig-spec.ts'), 'utf8');
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
})();

export const DURATION = beatmap.duration;
/** nominal seconds per beat, for tolerances only; positions always come from the measured beats */
export const SPB = 60 / beatmap.bpm;
/** beats[] opens with two pickup beats (bar 0, beats 2 and 3); bar 1 beat 0 is beats[2]. */
const PICKUP = 2;
const round = (x, d = 4) => Math.round(x * 10 ** d) / 10 ** d;

/** Time of (bar, beat). beat is 0..<4 and may be fractional; reads the measured beat grid. */
export function at(bar, beat = 0) {
  const i = 4 * bar + beat - PICKUP;
  if (i < -1e-9) throw new Error(`at(${bar}, ${beat}) is before the start of the file`);
  const n = beatmap.beats.length;
  const f = Math.min(Math.max(0, Math.floor(i + 1e-9)), n - 2);
  const a = beatmap.beats[f], b = beatmap.beats[f + 1];
  return a + (b - a) * (i - f); // extrapolates past the last beat with the last interval
}

/** Inverse of at(): bar and fractional beat (3 decimals) for a time. */
export function locate(t) {
  const n = beatmap.beats.length;
  let f = 0;
  while (f < n - 2 && beatmap.beats[f + 1] <= t + 1e-9) f++;
  const a = beatmap.beats[f], b = beatmap.beats[f + 1];
  let i = f + (t - a) / (b - a) + PICKUP;
  i = Math.round(i * 1000) / 1000;
  const bar = Math.floor(i / 4 + 1e-9);
  return { bar, beat: round(i - 4 * bar, 3) };
}

export const sectionAt = (t) => beatmap.sections.find((s) => t >= s.start && t < s.end) ?? beatmap.sections.at(-1);
/** Musical bar number of a time (bar 0 = pickup). */
export const barOf = (t) => locate(t).bar;
/** First/last musical bar of each section, from the beatmap. */
export const sectionBars = beatmap.sections.map((s) => ({ ...s, firstBar: s.start <= 0 ? 0 : locate(s.start + 0.01).bar, lastBar: locate(Math.min(s.end, DURATION) - 0.01).bar }));

/** n-th (0-based) vocal-sample range that starts inside a bar. */
export function vocalStartIn(bar, n = 0) {
  const a = at(bar, 0), b = at(bar + 1, 0);
  const hits = beatmap.vocal.filter((v) => v.start >= a && v.start < b);
  if (!hits[n]) throw new Error(`no vocal phrase #${n} starts in bar ${bar}`);
  return hits[n];
}

// ---------------------------------------------------------------- rig rules
/** Which unit a target (or a free gesture) lives on; used for travel times. */
export function unitOf(ev) {
  if (!ev.target) return 'air';
  if (ev.target === 'headphones') return 'head';
  return ev.target.split('.')[0]; // deckL | deckR | mixer | sampler
}

/** SCREEN-side reach rule: which single hand may touch a target. */
export function sideOf(target) {
  if (target === 'headphones') return 'any';
  if (target.startsWith('deckL.') || target.startsWith('sampler.')) return 'L';
  if (target.startsWith('mixer.ch1.') || target.startsWith('mixer.ch2.')) return 'L';
  return 'R'; // mixer ch3-4, xfader, master, fx, deckR
}
/** Targets both hands can meet on (mixer centre, headphone cups). */
export const bothCanReach = (target) => target === 'headphones' || target.startsWith('mixer.');

/** action -> allowed TARGET_KINDs ([] = must have no target, null = any target). */
export const ACTION_KINDS = {
  idle: [], handsUp: [], point: [], leanIn: [], stepBack: [], clap: [],
  reach: null, grab: null,
  twistKnob: ['knob'], faderRide: ['fader'], crossfade: ['xfader'],
  cueTap: ['button'], jogNudge: ['jog'], padHit: ['pad'], keysPlay: ['keys'],
  headphoneToEar: ['body'],
};
/** Actions that move a control and therefore must carry `value`. */
export const VALUE_ACTIONS = new Set(['twistKnob', 'faderRide', 'crossfade']);
/** Body-layer actions: torso/root overlays that do not occupy a hand. `hand` is nominal ('both'). */
export const BODY_ACTIONS = new Set(['leanIn', 'stepBack']);
/** Sustained holds: a later event on the same hand may cut them short. */
export const HOLD_ACTIONS = new Set(['idle', 'reach', 'grab', 'headphoneToEar', 'handsUp', 'point']);
/** Big arm gestures need a real rise before the accent. */
export const GESTURE_ACTIONS = new Set(['handsUp', 'point']);

/** Minimum beats between the end of event a and the contact of event b on one hand. */
export function travelBeats(a, b) {
  if (GESTURE_ACTIONS.has(b.action)) return 1;            // elbow-led rise (motion study: ~2, never < 1)
  const ka = a.target ?? `air:${a.action}`, kb = b.target ?? `air:${b.action}`;
  if (ka === kb) return 0;
  return unitOf(a) === unitOf(b) ? 0.25 : 0.5;            // adjacent control vs. another unit
}
export const MIN_HOLD_BEATS = 0.25;

/** Mixer state when the track starts. Shared by build (to track values) and validate (to check them). */
export function initialControls() {
  const c = {};
  for (const t of rig.TARGETS) {
    const k = rig.TARGET_KIND(t);
    if (k === 'knob') c[t] = 0.5;
    else if (k === 'fader') c[t] = t.endsWith('.pitch') ? 0.5 : 0;
    else if (k === 'xfader') c[t] = 0.5;
  }
  c['mixer.ch1.fader'] = 1;      // deckL, the playing track
  c['mixer.ch3.fader'] = 0.8;    // sampler
  c['mixer.master'] = 0.8;
  c['mixer.fx.level'] = 0;
  c['mixer.fx.select'] = 0.25;   // 0.25 echo, 0.5 reverb, 0.75 delay-roll
  return c;
}
/** Fastest a control may travel: seconds needed for a change of `delta`. */
export function minMoveSeconds(kind, delta) {
  if (kind === 'knob') return Math.abs(delta) * 0.25 * SPB; // a full 270 deg flick is never under a 16th
  return 0;                                                 // fader and crossfader cuts may be instant
}
