/**
 * Validates data/choreo.json against the contracts, the measured beatmap and the performance rules.
 * Exits 1 with one line per problem; prints a per-section summary table when it passes.
 *
 *   node tools/choreo/validate.mjs [--quiet]
 */
import { readFileSync } from 'node:fs';
import {
  beatmap, rig, at, locate, sectionBars, DURATION, SPB, CHOREO_PATH,
  unitOf, sideOf, bothCanReach, travelBeats, initialControls, minMoveSeconds,
  ACTION_KINDS, VALUE_ACTIONS, BODY_ACTIONS, HOLD_ACTIONS, MIN_HOLD_BEATS,
} from './lib.mjs';

const choreo = JSON.parse(readFileSync(CHOREO_PATH, 'utf8'));
const errors = [];
const fail = (msg) => errors.push(msg);
const EPS = 1e-3;
const GRID_TOL = 0.005;
const where = (e) => `bar ${e.bar ?? locate(e.t).bar} beat ${e.beat ?? locate(e.t).beat} (t=${e.t})`;
const BAR = 4 * SPB;

// ---------------------------------------------------------------- shape, order, range
for (const key of ['dj', 'nod', 'crowd', 'lights', 'camera']) {
  const arr = choreo[key];
  if (!Array.isArray(arr) || !arr.length) { fail(`${key}: missing or empty`); continue; }
  arr.forEach((e, i) => {
    if (typeof e.t !== 'number' || Number.isNaN(e.t)) fail(`${key}[${i}]: t is not a number`);
    if (i && e.t < arr[i - 1].t) fail(`${key}[${i}]: unsorted, t=${e.t} comes after t=${arr[i - 1].t}`);
    if (e.t < 0 || e.t > DURATION) fail(`${key}[${i}]: t=${e.t} is outside 0..${DURATION}`);
    if ('duration' in e && (e.duration < 0 || e.t + e.duration > DURATION + EPS)) fail(`${key}[${i}]: t+duration=${(e.t + e.duration).toFixed(3)} runs outside 0..${DURATION}`);
  });
}
if (choreo.version !== 1) fail('version must be 1');
if (errors.length) done();

// ---------------------------------------------------------------- dj: contract, grid, targets
const TARGETS = new Set(rig.TARGETS);
choreo.dj.forEach((e, i) => {
  const id = `dj[${i}] ${e.action}${e.target ? ' ' + e.target : ''} at ${where(e)}`;
  if (e.actor !== 'dj') fail(`${id}: actor must be "dj"`);
  if (!['L', 'R', 'both'].includes(e.hand)) fail(`${id}: bad hand ${e.hand}`);
  if (!(e.action in ACTION_KINDS)) { fail(`${id}: unknown action`); return; }
  if (!Number.isInteger(e.bar) || !(e.beat >= 0 && e.beat < 4)) fail(`${id}: bar must be an integer and beat within 0..<4`);
  else if (Math.abs(at(e.bar, e.beat) - e.t) > GRID_TOL) fail(`${id}: bar/beat is ${at(e.bar, e.beat).toFixed(4)} s on the beatmap, t says ${e.t} (> 5 ms apart)`);

  const kinds = ACTION_KINDS[e.action];
  if (e.target === undefined) {
    if (kinds === null || kinds.length) fail(`${id}: ${e.action} needs a target`);
  } else {
    if (!TARGETS.has(e.target)) { fail(`${id}: target is not in TARGETS`); return; }
    const kind = rig.TARGET_KIND(e.target);
    if (kinds !== null && !kinds.includes(kind)) fail(`${id}: ${e.action} does not fit a ${kind}`);
    // reach side
    if (e.hand === 'both') { if (!bothCanReach(e.target)) fail(`${id}: both hands cannot meet on ${e.target}`); }
    else if (sideOf(e.target) !== 'any' && sideOf(e.target) !== e.hand) fail(`${id}: hand ${e.hand} cannot reach ${e.target} (belongs to the ${sideOf(e.target)} shoulder)`);
  }
  if (VALUE_ACTIONS.has(e.action) && typeof e.value !== 'number') fail(`${id}: ${e.action} must carry a value`);
  if ('value' in e) {
    if (!(e.value >= 0 && e.value <= 1)) fail(`${id}: value ${e.value} outside 0..1`);
    if (!VALUE_ACTIONS.has(e.action)) fail(`${id}: ${e.action} must not carry a value`);
  }
});

// ---------------------------------------------------------------- dj: hands never double-booked
for (const hand of ['L', 'R']) {
  const mine = choreo.dj.filter((e) => !BODY_ACTIONS.has(e.action) && (e.hand === hand || e.hand === 'both'));
  for (let i = 1; i < mine.length; i++) {
    const a = mine[i - 1], b = mine[i];
    const need = travelBeats(a, b) * SPB;
    const free = a.t + a.duration;
    if (b.t >= free + need - EPS) continue;
    const id = `hand ${hand}: ${b.action} ${b.target ?? ''} at ${where(b)}`;
    if (!HOLD_ACTIONS.has(a.action)) {
      fail(`${id} double-books the hand: ${a.action} ${a.target ?? ''} from ${where(a)} is busy until ${free.toFixed(3)} and the move needs ${(need / SPB).toFixed(2)} beat of travel`);
    } else if (b.t < a.t + MIN_HOLD_BEATS * SPB + need - EPS) {
      fail(`${id} interrupts the ${a.action} hold from ${where(a)} too soon (needs ${MIN_HOLD_BEATS} beat of hold + ${(need / SPB).toFixed(2)} beat of travel)`);
    }
  }
}

// ---------------------------------------------------------------- dj: control values stay continuous
const controls = initialControls();
const lastMove = {};
const history = {}; // target -> [{t, end, value}]
for (const e of choreo.dj) {
  if (!('value' in e) || !(e.target in controls)) { if ('value' in e) fail(`${e.target} at ${where(e)} is not a valued control`); continue; }
  const prev = lastMove[e.target];
  const id = `${e.target} at ${where(e)}`;
  if (prev && e.t < prev.t + prev.duration - EPS) fail(`${id}: moved again while the previous move (from ${where(prev)}) is still running, so its value is undefined`);
  const delta = e.value - controls[e.target];
  const need = minMoveSeconds(rig.TARGET_KIND(e.target), delta);
  if (e.duration < need - EPS) fail(`${id}: value jumps ${controls[e.target]} -> ${e.value} in ${e.duration}s (a ${rig.TARGET_KIND(e.target)} needs at least ${need.toFixed(3)}s for that)`);
  controls[e.target] = e.value;
  lastMove[e.target] = e;
  (history[e.target] ??= []).push({ t: e.t, end: e.t + e.duration, value: e.value });
}
const init = initialControls();
const valueAt = (target, t) => { let v = init[target]; for (const h of history[target] ?? []) if (h.end <= t + EPS) v = h.value; return v; };
// drops land with the track's channel fully open one beat after the downbeat
for (const s of sectionBars.filter((x) => x.kind === 'drop')) {
  const slam = choreo.dj.some((e) => Math.abs(e.t - s.start) <= GRID_TOL && VALUE_ACTIONS.has(e.action));
  if (!slam) fail(`${s.name}: no control is slammed on the drop downbeat (${s.start})`);
  for (const c of ['low', 'mid', 'hi', 'filter']) {
    const v = valueAt(`mixer.ch1.${c}`, s.start + SPB);
    if (Math.abs(v - 0.5) > 0.01) fail(`${s.name}: mixer.ch1.${c} is ${v} one beat after the drop, expected 0.5`);
  }
  if (valueAt('mixer.fx.level', s.start + SPB) > 0.01) fail(`${s.name}: mixer.fx.level is still up one beat after the drop`);
}
// everything is put back at the end
for (const [target, v] of Object.entries(controls)) {
  const kind = rig.TARGET_KIND(target);
  const isEq = /\.(hi|mid|low|filter)$/.test(target);
  if (isEq && Math.abs(v - 0.5) > 0.01) fail(`${target} is left at ${v} at the end of the set (expected 0.5)`);
  if (target === 'mixer.fx.level' && v > 0.01) fail(`mixer.fx.level is left at ${v}`);
  if (target === 'mixer.xfader' && Math.abs(v - 0.5) > 0.01) fail(`mixer.xfader is left at ${v}`);
  if (kind === 'knob' && target.endsWith('.gain') && Math.abs(v - 0.5) > 0.1) fail(`${target} is left at ${v}`);
}

// ---------------------------------------------------------------- dj: strikes land on the music
const nearest = (times, t) => times.reduce((m, x) => (Math.abs(x - t) < Math.abs(m - t) ? x : m), Infinity);
const vocalStarts = beatmap.vocal.map((v) => v.start);
const snares = beatmap.onsets.snare.map((o) => o.t);
for (const e of choreo.dj) {
  if (e.action === 'padHit') {
    const n = Number(e.target.replace('sampler.pad', ''));
    if (n <= 4) { if (Math.abs(nearest(vocalStarts, e.t) - e.t) > 0.06) fail(`vocal pad ${e.target} at ${where(e)} is not on a vocal-sample onset (nearest ${nearest(vocalStarts, e.t)})`); }
    else if (Math.abs(nearest(beatmap.beats, e.t) - e.t) > GRID_TOL) fail(`${e.target} at ${where(e)} is not on a beat`);
  }
  if (e.action === 'clap' && Math.abs(nearest(snares, e.t) - e.t) > 0.04) fail(`clap at ${where(e)} is not on a clap/snare onset (nearest ${nearest(snares, e.t)})`);
}

// ---------------------------------------------------------------- dj: no dead air longer than 8 bars
{
  const ts = [0, ...choreo.dj.map((e) => e.t), DURATION];
  for (let i = 1; i < ts.length; i++) {
    if (ts[i] - ts[i - 1] > 8 * BAR + EPS) fail(`no dj event for ${((ts[i] - ts[i - 1]) / BAR).toFixed(1)} bars from t=${ts[i - 1]} (bar ${locate(ts[i - 1]).bar})`);
  }
}

// ---------------------------------------------------------------- nod, crowd, lights
const CROWD = ['still', 'sway', 'bounce', 'handsUp', 'jump', 'chat', 'climbIn'];
const LIGHTS = ['windowsChase', 'windowsAll', 'windowsOff', 'planetShift', 'starStreak', 'boothLeds', 'blackout'];
const lastKick = beatmap.onsets.kick.at(-1).t;
choreo.nod.forEach((n, i) => {
  if (![0, 1, 2, 3].includes(n.level)) fail(`nod[${i}]: bad level ${n.level}`);
  const next = choreo.nod[i + 1]?.t ?? DURATION;
  if (n.level === 0 && n.t < lastKick && next - n.t > BAR) fail(`nod[${i}]: frozen for ${(next - n.t).toFixed(2)}s at t=${n.t}; level 0 is only for a short deliberate freeze`);
});
choreo.crowd.forEach((c, i) => {
  if (!CROWD.includes(c.state)) fail(`crowd[${i}]: bad state ${c.state}`);
  if (!(c.energy >= 0 && c.energy <= 1)) fail(`crowd[${i}]: energy ${c.energy} outside 0..1`);
});
choreo.lights.forEach((l, i) => {
  if (!LIGHTS.includes(l.kind)) fail(`lights[${i}]: bad kind ${l.kind}`);
  if (l.kind === 'planetShift' && !/^#[0-9a-f]{6}$/i.test(l.params?.color ?? '')) fail(`lights[${i}]: planetShift needs params.color`);
  if (l.kind === 'starStreak' && !(l.params?.amount >= 0 && l.params?.amount <= 1)) fail(`lights[${i}]: starStreak needs params.amount 0..1`);
});
for (const s of sectionBars.filter((x) => x.kind === 'drop')) {
  if (!choreo.lights.some((l) => l.kind === 'windowsAll' && Math.abs(l.t - s.start) <= GRID_TOL)) fail(`${s.name}: no windowsAll flash on the drop downbeat`);
  if (!choreo.crowd.some((c) => c.state === 'jump' && Math.abs(c.t - s.start) <= GRID_TOL)) fail(`${s.name}: crowd does not jump on the drop downbeat`);
}

// ---------------------------------------------------------------- camera
const dropStarts = sectionBars.filter((s) => s.kind === 'drop').map((s) => s.start);
const shots = choreo.camera.map((c, i) => ({ ...c, end: choreo.camera[i + 1]?.t ?? DURATION }));
shots.forEach((c, i) => {
  if (!(c.shot in rig.SHOTS)) fail(`camera[${i}]: unknown shot ${c.shot}`);
  if (c.ease < 0) fail(`camera[${i}]: negative ease`);
  const len = (c.end - c.t) / BAR;
  const dropAccent = dropStarts.some((d) => Math.abs(d - c.t) <= GRID_TOL || Math.abs(d - c.end) <= GRID_TOL) && len < 2;
  const opening = i === 0;                 // the pickup before bar 1
  const closing = i === shots.length - 1;  // cut short by the end of the file
  if (len < 2 - 0.01 && !dropAccent && !opening && !closing) fail(`camera[${i}] ${c.shot} at bar ${locate(c.t).bar}: ${len.toFixed(2)} bars, shorter than 2 bars and not a drop accent`);
  if (c.shot === 'hands') {
    const seen = choreo.dj.filter((e) => e.t >= c.t - EPS && e.t < c.end && e.target && ['mixer', 'sampler'].includes(unitOf(e)));
    if (seen.length < 2) fail(`camera[${i}] hands shot at bar ${locate(c.t).bar}: only ${seen.length} mixer/sampler action(s) to look at`);
  }
});
for (const d of dropStarts) {
  const c = choreo.camera.find((x) => Math.abs(x.t - d) <= GRID_TOL);
  if (!c || c.ease !== 0 || !(c.shake > 0)) fail(`camera: drop at ${d} needs a hard cut (ease 0) with shake`);
}
if (choreo.camera[0].shot !== 'establish') fail('camera: must open on establish');
if (choreo.camera.at(-1).shot !== 'outro') fail('camera: must end on outro');
const asl = DURATION / BAR / shots.length;
if (asl < 4 || asl > 8) fail(`camera: average shot length ${asl.toFixed(2)} bars is outside 4..8`);

// ---------------------------------------------------------------- every section is covered
for (const s of sectionBars) {
  for (const key of ['camera', 'crowd', 'lights']) {
    if (!choreo[key].some((c) => c.t >= s.start - GRID_TOL && c.t < s.end)) fail(`section ${s.name}: no ${key} cue`);
  }
}

done();

// ---------------------------------------------------------------- report
function done() {
  if (errors.length) {
    console.error(`choreo INVALID: ${errors.length} problem(s)`);
    for (const e of errors) console.error('  - ' + e);
    process.exit(1);
  }
  if (!process.argv.includes('--quiet')) summary();
  console.log(`choreo OK: ${choreo.dj.length} dj events, ${choreo.nod.length} nod, ${choreo.crowd.length} crowd, ${choreo.lights.length} light, ${choreo.camera.length} camera cues over ${DURATION.toFixed(2)} s`);
  process.exit(0);
}

function summary() {
  const SHORT = { twistKnob: 'knob', faderRide: 'fader', crossfade: 'xfade', cueTap: 'cue', jogNudge: 'jog', padHit: 'pad', keysPlay: 'keys', headphoneToEar: 'cans', handsUp: 'up', point: 'point', clap: 'clap', leanIn: 'lean', stepBack: 'back', grab: 'grab' };
  const cols = Object.keys(SHORT).filter((a) => choreo.dj.some((e) => e.action === a));
  const head = ['section', 'bars', 'dj', ...cols.map((a) => SHORT[a]), 'crowd', 'light', 'shots', 'avg bars'];
  const rows = [];
  const inSec = (arr, s) => arr.filter((e) => e.t >= s.start - GRID_TOL && e.t < s.end - GRID_TOL);
  for (const s of sectionBars) {
    const dj = inSec(choreo.dj, s);
    const cam = shots.filter((c) => c.t < s.end - GRID_TOL && c.end > s.start + GRID_TOL);
    const lens = cam.map((c) => (c.end - c.t) / BAR);
    rows.push([
      s.name, `${s.firstBar}-${s.lastBar}`, dj.length, ...cols.map((a) => dj.filter((e) => e.action === a).length || '.'),
      inSec(choreo.crowd, s).length, inSec(choreo.lights, s).length,
      cam.map((c) => c.shot).join('>'), (lens.reduce((a, b) => a + b, 0) / lens.length).toFixed(1),
    ]);
  }
  rows.push(['TOTAL', `0-${sectionBars.at(-1).lastBar}`, choreo.dj.length, ...cols.map((a) => choreo.dj.filter((e) => e.action === a).length), choreo.crowd.length, choreo.lights.length, `${shots.length} shots`, asl.toFixed(1)]);
  const table = [head, ...rows].map((r) => r.map(String));
  const w = head.map((_, i) => Math.max(...table.map((r) => r[i].length)));
  const line = (r) => '| ' + r.map((c, i) => c.padEnd(w[i])).join(' | ') + ' |';
  console.log(line(table[0]));
  console.log('|' + w.map((n) => '-'.repeat(n + 2)).join('|') + '|');
  for (const r of table.slice(1)) console.log(line(r));
  console.log('');
}
