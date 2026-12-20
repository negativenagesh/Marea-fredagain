/**
 * Starline Sleeper — performance score -> data/choreo.json
 *
 *   node tools/choreo/build.mjs && node tools/choreo/validate.mjs
 *
 * The score below is written in BARS and BEATS (beat 0..3, fractions allowed) and turned into
 * seconds with at(bar, beat), which reads the measured beat grid in data/beatmap.json. Vocal-sample
 * pad hits take their time from beatmap.vocal (vox(bar)). No time is typed in seconds. Deterministic.
 *
 * Conventions for the animators
 *  - dj[].t is the CONTACT / accent (pose hit for gestures); schedule the reach or rise backwards.
 *    dj[].duration is how long the action lasts after contact (a sweep's travel time, a hold's length).
 *    `value` is the control's END value; it moves there from wherever the previous event left it.
 *  - hand L / R = SCREEN left / right. L: deckL, sampler, mixer ch1-2. R: mixer ch3-4, xfader, master,
 *    fx, deckR. Either may hold the headphone cup. 'both' only on mixer targets, headphones, gestures.
 *  - leanIn / stepBack are body-layer overlays (torso/root): they never take a hand off its control.
 *  - Channels: ch1 = deckL (the track), ch2 = deckR (loop layer + cue-button stabs),
 *    ch3 = sampler (pads 1-4 vocal chops, 5 stab, 6 riser, 7 impact), ch4 = keys.
 *  - lights[] are layers, one per kind. windowsChase params.rate = steps per beat, .source = band that
 *    clocks it; windowsAll/windowsOff/blackout override the chase for their duration (blackout wins).
 *    starStreak params.amount is reached after `duration` and held until the next starStreak cue.
 *    planetShift params.color is reached after `duration`. boothLeds params: level 0..1, mode, color.
 *  - camera[]: last cue at or before t is the shot; ease = seconds to arrive; push = zoom multiplier
 *    reached at the end of the shot; shake decays over about a bar.
 */
import { writeFileSync } from 'node:fs';
import { at, locate, vocalStartIn, DURATION, CHOREO_PATH, initialControls, rig } from './lib.mjs';

const r4 = (x) => Math.round(x * 1e4) / 1e4;
const BRASS = '#f2c14e', EMBER = '#e4572e', ICE = '#a8dadc', VIOLET = '#7b5cff';

// ================================================================ DJ
const dj = [];
const controls = initialControls();

/** One DJ event at (bar, beat). dur is in beats. */
function ev(bar, beat, hand, action, target, value, dur = 0.25) {
  const t = at(bar, beat);
  push(t, { bar, beat }, hand, action, target, value, at(bar, beat + dur) - t);
}
/** One DJ event at a free time taken from the beatmap (vocal onsets). */
function evAt(t, hand, action, target, value, durSeconds) {
  push(t, locate(t), hand, action, target, value, durSeconds);
}
function push(t, pos, hand, action, target, value, duration) {
  const e = { t: r4(t), bar: pos.bar, beat: pos.beat, actor: 'dj', action, hand };
  if (target) e.target = target;
  if (value !== undefined && value !== null) {
    if (!(target in controls)) throw new Error(`${target} has no value to set`);
    e.value = Math.round(value * 1000) / 1000;
    controls[target] = e.value;
  }
  e.duration = r4(Math.max(0, Math.min(duration, DURATION - t)));
  dj.push(e);
}
const L = (bar, beat, ...rest) => ev(bar, beat, 'L', ...rest);
const R = (bar, beat, ...rest) => ev(bar, beat, 'R', ...rest);
const BOTH = (bar, beat, ...rest) => ev(bar, beat, 'both', ...rest);
/** body-layer overlay */
const body = (bar, beat, action, dur) => ev(bar, beat, 'both', action, undefined, undefined, dur);

const ch = (n, c) => `mixer.ch${n}.${c}`;
const pad = (n) => `sampler.pad${n}`;

/** A shaped ride: one step per bar from the control's current value to `to`. */
function steps(hand, action, target, bars, to, { beat = 0, dur = 1 } = {}) {
  const from = controls[target];
  bars.forEach((bar, i) => ev(bar, beat, hand, action, target, from + ((to - from) * (i + 1)) / bars.length, dur));
}
/** Small EQ bite on a chord change: up on the downbeat, back on beat 2. */
function bite(bar, target = ch(1, 'mid'), amount = 0.58) {
  L(bar, 0, 'twistKnob', target, amount, 0.5);
  L(bar, 1, 'twistKnob', target, 0.5, 0.5);
}
/** Pull the channel fader in the last beat of the bar before, push it home on the downbeat. */
function faderPump(bar, target = ch(1, 'fader')) {
  L(bar - 1, 3, 'faderRide', target, 0.85, 0.75);
  L(bar, 0, 'faderRide', target, 1, 0.1);
}
/** Pad hit on the n-th vocal-sample phrase that starts in `bar` (time from beatmap.vocal). */
function vox(bar, padNo, n = 0) {
  const v = vocalStartIn(bar, n);
  evAt(v.start, 'L', 'padHit', pad(padNo), undefined, Math.min(0.5 * (at(1, 1) - at(1, 0)), v.end - v.start));
}
/** Beat-matching on deckR with the cup on the L ear: cue taps and jog nudges. */
function cueDeckR(bar, bars = 2) {
  L(bar, 0, 'headphoneToEar', 'headphones', undefined, bars * 4 - 1.5);
  R(bar, 1, 'cueTap', 'deckR.cue', undefined, 0.25);
  R(bar, 3, 'jogNudge', 'deckR.jog', undefined, 0.5);
  R(bar + 1, 1, 'jogNudge', 'deckR.jog', undefined, 0.5);
}

// ---------------------------------------------------------------- 1. intro, bars 0-8
// Pickup: one cup on the ear, a palm on the platter; let it go on the first kick.
R(0, 2, 'headphoneToEar', 'headphones', undefined, 6);
L(0, 3, 'jogNudge', 'deckL.jog', undefined, 0.5);
L(1, 0, 'grab', ch(1, 'fader'), undefined, 2);               // checks the fader is home as the kick lands
R(2, 2, 'twistKnob', 'mixer.master', 0.85, 1);               // room trim
L(3, 0, 'twistKnob', ch(1, 'hi'), 0.55, 2);                  // hats come forward over bars 3-4
L(4, 0, 'twistKnob', ch(1, 'hi'), 0.6, 2);
// Bars 5-6: cue the second deck in the cans (hands shot sees the gain trim, then the bass cut).
L(5, 0, 'twistKnob', ch(2, 'gain'), 0.55, 1);
L(5, 2, 'headphoneToEar', 'headphones', undefined, 5);
R(5, 0, 'cueTap', 'deckR.cue', undefined, 0.25);
R(5, 2, 'jogNudge', 'deckR.jog', undefined, 0.5);
R(6, 0, 'faderRide', 'deckR.pitch', 0.52, 1);
R(6, 2, 'jogNudge', 'deckR.jog', undefined, 0.5);
R(7, 0, 'cueTap', 'deckR.cue', undefined, 0.25);             // parked on the cue point
L(7, 0, 'twistKnob', ch(2, 'low'), 0.3, 1);                  // incoming channel: bass pre-cut
L(7, 2, 'grab', ch(1, 'low'), undefined, 2);
R(7, 2, 'twistKnob', 'mixer.fx.select', 0.5, 0.5);           // reverb
// Bar 8: perform the track's own kick-out with a low-EQ sweep and a reverb throw.
body(8, 0, 'leanIn', 4);
L(8, 0, 'twistKnob', ch(1, 'low'), 0.1, 3.5);
R(8, 2, 'twistKnob', 'mixer.fx.level', 0.4, 1.5);

// ---------------------------------------------------------------- 2. breakdown 1, bars 9-16
body(9, 0, 'stepBack', 2);
R(9, 2, 'twistKnob', 'mixer.fx.level', 0, 2);                // reverb tail down
vox(9, 1);
vox(10, 2);
L(11, 1, 'twistKnob', ch(1, 'hi'), 0.5, 1);                  // undo the intro boost
R(11, 0, 'headphoneToEar', 'headphones', undefined, 6);      // just listening
vox(12, 3);
L(13, 0, 'twistKnob', ch(1, 'low'), 0.5, 1.5);               // silent housekeeping: the sub is already gone
R(13, 2, 'twistKnob', 'mixer.fx.select', 0.25, 0.5);         // back to echo
vox(14, 1);
// Bars 15-16: cue deckR for the build.
cueDeckR(15);
R(16, 3, 'grab', 'deckR.play', undefined, 1);

// ---------------------------------------------------------------- 3. build 1, bars 17-24
R(17, 0, 'cueTap', 'deckR.play', undefined, 0.25);
// The 8-bar high-pass sweep, a notch on every downbeat.
steps('L', 'twistKnob', ch(1, 'filter'), [17, 18, 19, 20, 21, 22, 23, 24], 0.85);
L(17, 1.5, 'faderRide', ch(2, 'fader'), 0.4, 2);             // loop layer in over two bars
L(18, 1.5, 'faderRide', ch(2, 'fader'), 0.8, 2);
R(17, 2, 'faderRide', 'deckR.pitch', 0.5, 1);
R(18, 2, 'jogNudge', 'deckR.jog', undefined, 0.5);
R(19, 0, 'headphoneToEar', 'headphones', undefined, 4);
body(21, 0, 'leanIn', 8);
L(21, 1.5, 'twistKnob', ch(2, 'low'), 0, 1);                 // the sub falls away: kill what is left of it
R(21, 0, 'twistKnob', 'mixer.fx.level', 0.2, 3);             // echo wets up through the back half
R(22, 0, 'twistKnob', 'mixer.fx.level', 0.4, 3);
R(23, 0, 'twistKnob', 'mixer.fx.level', 0.55, 1.5);
L(23, 2, 'padHit', pad(6), undefined, 0.25);                 // riser
// Bar 24: anticipation.
R(24, 1, 'handsUp', undefined, undefined, 1.5);
L(24, 2, 'faderRide', ch(2, 'fader'), 0, 0.5);               // bar empties out: layer gone
L(24, 3, 'padHit', pad(5), undefined, 0.25);                 // the pickup stab
body(24, 3, 'leanIn', 0.5);                                  // sharp head dip with the stab

// ---------------------------------------------------------------- 4. drop 1, bars 25-56
L(25, 0, 'twistKnob', ch(1, 'filter'), 0.5, 0.125);          // SLAM: full range back on the downbeat
R(25, 0, 'twistKnob', 'mixer.fx.level', 0, 0.25);           // echo killed dry
body(25, 1, 'stepBack', 2);
R(25, 2, 'handsUp', undefined, undefined, 2);                // the free arm punches up
L(26, 0, 'twistKnob', ch(2, 'low'), 0.5, 1);                 // reset the closed channel
R(26, 2, 'cueTap', 'deckR.cue', undefined, 0.25);            // stop and re-cue deckR
bite(27);                                                    // chord changes
bite(29);
vox(29, 2);
R(31, 2, 'twistKnob', 'mixer.fx.select', 0.75, 0.5);
R(32, 0, 'twistKnob', 'mixer.fx.level', 0.6, 3);             // fill bar: echo throw
faderPump(33);
R(33, 0, 'twistKnob', 'mixer.fx.level', 0, 0.25);
R(33, 2, 'point', undefined, undefined, 2);                  // phrase 2: point at the crowd
faderPump(35);
R(35, 2, 'twistKnob', ch(3, 'hi'), 0.6, 1);                  // brighten the vocal chops
vox(36, 2);
faderPump(37);
R(37, 2, 'twistKnob', ch(3, 'hi'), 0.5, 1);
faderPump(39);
L(40, 0, 'twistKnob', ch(1, 'low'), 0.25, 1);                // bar 40: ride the low-end dip...
R(40, 2, 'twistKnob', 'mixer.fx.select', 0.25, 0.5);
L(41, 0, 'twistKnob', ch(1, 'low'), 0.5, 0.125);             // ...and slam it back
R(41, 1, 'handsUp', undefined, undefined, 2);
vox(42, 1);
bite(43);
vox(44, 3);
// Bars 45-48: set up the second loop layer in the cans.
cueDeckR(45, 3);
R(46, 3, 'faderRide', 'deckR.pitch', 0.51, 1);
R(47, 1, 'jogNudge', 'deckR.jog', undefined, 0.5);
R(47, 3, 'cueTap', 'deckR.cue', undefined, 0.25);
L(47, 3, 'twistKnob', ch(2, 'low'), 0.2, 1);                 // never double the bass
L(48, 2, 'grab', ch(2, 'fader'), undefined, 2);
R(48, 2, 'grab', 'deckR.play', undefined, 2);
R(49, 0, 'cueTap', 'deckR.play', undefined, 0.25);
// Bars 49-52: double the loop, fader up a quarter per bar.
L(49, 0, 'faderRide', ch(2, 'fader'), 0.15, 3);
vox(49, 2);
L(50, 1, 'faderRide', ch(2, 'fader'), 0.3, 2.5);
L(51, 0, 'faderRide', ch(2, 'fader'), 0.45, 3);
L(52, 0, 'faderRide', ch(2, 'fader'), 0.6, 3);
R(49, 2, 'jogNudge', 'deckR.jog', undefined, 0.5);
R(50, 2, 'jogNudge', 'deckR.jog', undefined, 0.5);
bite(53);
R(53, 2, 'point', undefined, undefined, 2);
// Bars 55-56: handover into the groove.
L(55, 0, 'faderRide', ch(2, 'fader'), 0, 3);
L(55, 3.5, 'twistKnob', ch(1, 'hi'), 0.3, 2);                // highs down so the hat cut on 57 is his
L(56, 2, 'twistKnob', ch(1, 'hi'), 0.1, 2);
R(56, 0, 'cueTap', 'deckR.cue', undefined, 0.25);
R(56, 2, 'twistKnob', 'mixer.fx.level', 0.5, 1.5);           // echo out the vocal tail

// ---------------------------------------------------------------- 5. groove 1, bars 57-72
R(57, 0, 'twistKnob', 'mixer.fx.level', 0, 0.25);
L(57, 2, 'twistKnob', ch(2, 'low'), 0.5, 1);
L(59, 3, 'grab', ch(1, 'hi'), undefined, 1);
L(60, 0, 'twistKnob', ch(1, 'hi'), 0.5, 0.125);              // hats slam back
R(60, 2, 'faderRide', ch(4, 'fader'), 0.7, 1.5);             // keys channel up
// Bars 61-63: off-beat key stabs, R rides the keys fader.
for (const bar of [61, 62, 63]) {
  L(bar, 0.5, 'keysPlay', 'sampler.keys', undefined, 1);
  L(bar, 2.5, 'keysPlay', 'sampler.keys', undefined, 1);
}
R(61, 0, 'faderRide', ch(4, 'fader'), 0.8, 2);
R(62, 0, 'faderRide', ch(4, 'fader'), 0.7, 2);
R(63, 0, 'faderRide', ch(4, 'fader'), 0.85, 2);
R(64, 0, 'faderRide', ch(4, 'fader'), 0, 1);
L(64, 0, 'twistKnob', ch(1, 'hi'), 0.15, 1.5);               // hats dip in 64-65
L(65, 3, 'grab', ch(1, 'hi'), undefined, 1);
L(66, 0, 'twistKnob', ch(1, 'hi'), 0.5, 0.125);              // and slam back on 66
R(66, 2, 'handsUp', undefined, undefined, 2);
// Bars 66-68: let it ride, filter wobbles on 2 and 4.
for (const bar of [66, 67]) {
  L(bar, 1, 'twistKnob', ch(1, 'filter'), 0.55, 0.5);
  L(bar, 3, 'twistKnob', ch(1, 'filter'), 0.45, 0.5);
}
L(68, 1, 'twistKnob', ch(1, 'filter'), 0.55, 0.5);
L(68, 3, 'twistKnob', ch(1, 'filter'), 0.5, 0.5);
// Bars 69-70: cue deckR again; 71-72: prepare the breakdown.
cueDeckR(69);
R(70, 3, 'faderRide', 'deckR.pitch', 0.5, 0.5);
L(71, 0, 'twistKnob', ch(2, 'low'), 0.2, 1);
R(71, 2, 'twistKnob', 'mixer.fx.select', 0.5, 0.5);
body(72, 0, 'leanIn', 4);
L(72, 0, 'grab', ch(1, 'low'), undefined, 1);
L(72, 1, 'twistKnob', ch(1, 'low'), 0.1, 3);                 // beats 2-4: bass out, the kick-out is performed
R(72, 2, 'twistKnob', 'mixer.fx.level', 0.45, 1.75);

// ---------------------------------------------------------------- 6. breakdown 2, bars 73-80
body(73, 0, 'stepBack', 2);
R(73, 2, 'twistKnob', 'mixer.fx.level', 0, 2);
vox(74, 3);
BOTH(74, 3, 'clap', undefined, undefined, 0.25);             // the clap is on beat 4 only here
R(75, 0, 'headphoneToEar', 'headphones', undefined, 6);
vox(75, 1);
BOTH(76, 3, 'clap', undefined, undefined, 0.25);
L(77, 0, 'twistKnob', ch(1, 'low'), 0.5, 1.5);               // housekeeping
L(77, 2, 'twistKnob', ch(1, 'filter'), 0.43, 2);             // dreamy low-pass
L(78, 0, 'twistKnob', ch(1, 'filter'), 0.35, 3);
vox(79, 4, 0);
vox(79, 2, 1);
R(79, 1, 'jogNudge', 'deckR.jog', undefined, 0.5);
R(80, 0, 'grab', 'deckR.play', undefined, 4);

// ---------------------------------------------------------------- 7. build 2, bars 81-88
R(81, 0, 'cueTap', 'deckR.play', undefined, 0.25);
steps('L', 'twistKnob', ch(1, 'filter'), [81, 82, 83, 84, 85, 86, 87], 0.85); // low-pass -> centre -> high-pass
L(81, 1.5, 'faderRide', ch(2, 'fader'), 0.35, 2);
L(82, 1.5, 'faderRide', ch(2, 'fader'), 0.7, 2);
R(82, 2, 'jogNudge', 'deckR.jog', undefined, 0.5);
R(83, 0, 'headphoneToEar', 'headphones', undefined, 3);
body(85, 0, 'leanIn', 8);
L(85, 1.5, 'twistKnob', ch(1, 'low'), 0.1, 1);               // sub disappears in 85-86: cut the low
L(85, 3, 'padHit', pad(6), undefined, 0.25);                 // riser
R(85, 2, 'twistKnob', ch(3, 'filter'), 0.6, 2);              // sweep the riser channel with it
R(86, 0, 'twistKnob', ch(3, 'filter'), 0.7, 3);
R(87, 0, 'twistKnob', ch(3, 'filter'), 0.8, 1);
// Bar 88: both hands up, then the stab from deckR's cue button, the filter reset in the gap.
BOTH(88, 0, 'handsUp', undefined, undefined, 1.5);
R(88, 3, 'cueTap', 'deckR.cue', undefined, 0.25);            // pickup stab
body(88, 3, 'leanIn', 0.5);
L(88, 3.5, 'twistKnob', ch(1, 'filter'), 0.5, 0.25);         // in the half-beat of silence

// ---------------------------------------------------------------- 8. drop 2, bars 89-120
L(89, 0, 'twistKnob', ch(1, 'low'), 0.5, 0.125);             // SLAM: bass back on the downbeat
R(89, 0, 'crossfade', 'mixer.xfader', 0, 0.125);             // crossfader snap cuts the layer clean
body(89, 1, 'stepBack', 2);
R(89, 2, 'handsUp', undefined, undefined, 2);
L(90, 0, 'faderRide', ch(2, 'fader'), 0, 1);
L(90, 2, 'twistKnob', ch(2, 'low'), 0.5, 1);
R(90, 2, 'cueTap', 'deckR.cue', undefined, 0.25);
R(90, 3, 'crossfade', 'mixer.xfader', 0.5, 0.5);
for (const [bar, beat] of [[91, 1], [91, 3], [92, 1], [92, 3]]) BOTH(bar, beat, 'clap', undefined, undefined, 0.25);
bite(93);
R(93, 2, 'twistKnob', ch(3, 'filter'), 0.5, 1.5);
bite(95);
R(96, 0, 'twistKnob', 'mixer.fx.level', 0.55, 3);            // phrase-end echo throw
R(97, 0, 'twistKnob', 'mixer.fx.level', 0, 0.25);
R(97, 2, 'point', undefined, undefined, 2);
vox(98, 2);
bite(99);
vox(100, 3);
// Bars 101-104: hands shot — chord bite, fader pump, echo, then the bass kill.
bite(101);
R(102, 0, 'twistKnob', 'mixer.fx.select', 0.75, 0.5);
faderPump(103);
R(103, 0, 'twistKnob', 'mixer.fx.level', 0.5, 2.5);
R(103, 3, 'twistKnob', 'mixer.fx.level', 0, 0.5);
L(103, 3, 'grab', ch(1, 'low'), undefined, 1);
L(104, 0, 'twistKnob', ch(1, 'low'), 0, 0.25);               // bass out for the bar
L(104, 1, 'grab', ch(1, 'low'), undefined, 3);               // hand stays on the knob...
R(104, 1, 'handsUp', undefined, undefined, 2.5);             // ...the other one is in the air
L(105, 0, 'twistKnob', ch(1, 'low'), 0.5, 0.125);            // SLAM
R(105, 0, 'cueTap', 'deckR.play', undefined, 0.25);
// Bars 105-110: loop layer in and out, mid bites on the chord changes.
L(105, 0.5, 'twistKnob', ch(2, 'low'), 0.2, 0.5);
L(105, 1.5, 'faderRide', ch(2, 'fader'), 0.3, 2);
L(106, 0, 'faderRide', ch(2, 'fader'), 0.55, 2);
R(106, 2, 'jogNudge', 'deckR.jog', undefined, 0.5);
bite(107);
R(107, 2, 'jogNudge', 'deckR.jog', undefined, 0.5);
vox(108, 2);
bite(109);
L(109, 2, 'faderRide', ch(2, 'fader'), 0.25, 2);
L(110, 0, 'faderRide', ch(2, 'fader'), 0, 2);
L(110, 2.5, 'twistKnob', ch(2, 'low'), 0.5, 1);
R(110, 3, 'cueTap', 'deckR.cue', undefined, 0.25);
R(110, 1, 'twistKnob', 'mixer.fx.select', 0.25, 0.5);
// Bar 111 beat 4 -> 112: the big break.
L(111, 3, 'twistKnob', ch(1, 'low'), 0, 0.25);
L(112, 0, 'padHit', pad(7), undefined, 0.25);                // impact
BOTH(112, 1.5, 'handsUp', undefined, undefined, 1.5);
L(113, 0, 'twistKnob', ch(1, 'low'), 0.5, 0.125);            // the biggest bass-back inside a drop
body(113, 1, 'stepBack', 2);
R(113, 2, 'point', undefined, undefined, 2);
// Bars 113-120: no vocal, pure groove. Palm nudges on the platter, then cue the lift.
for (const bar of [114, 116, 118]) L(bar, 3, 'jogNudge', 'deckL.jog', undefined, 0.5);
R(116, 1, 'twistKnob', 'mixer.master', 0.8, 1);
R(119, 0, 'headphoneToEar', 'headphones', undefined, 6);
R(120, 3, 'twistKnob', 'mixer.fx.select', 0.5, 0.5);         // reverb for the lift
L(120, 2, 'grab', ch(1, 'low'), undefined, 2);

// ---------------------------------------------------------------- 9. lift, bars 121-128
L(121, 0, 'twistKnob', ch(1, 'low'), 0.3, 1);                // bass pulled back
steps('L', 'twistKnob', ch(1, 'hi'), [121, 122, 123, 124, 125, 126, 127], 0.8, { beat: 2 });
steps('R', 'twistKnob', 'mixer.fx.level', [121, 122, 123, 124, 125, 126, 127], 0.6, { dur: 2 });
body(125, 0, 'leanIn', 8);
L(125, 0, 'padHit', pad(6), undefined, 0.25);                // riser
BOTH(128, 0, 'handsUp', undefined, undefined, 1.5);          // brightest bar of the song
L(128, 3, 'grab', ch(1, 'low'), undefined, 1);
R(128, 3, 'grab', 'mixer.fx.level', undefined, 1);

// ---------------------------------------------------------------- 10. drop 3 (peak), bars 129-136
L(129, 0, 'twistKnob', ch(1, 'low'), 0.5, 0.125);            // PEAK: bass, highs and fx all home
R(129, 0, 'twistKnob', 'mixer.fx.level', 0, 0.25);
L(129, 0.5, 'twistKnob', ch(1, 'hi'), 0.5, 0.25);
BOTH(129, 2, 'handsUp', undefined, undefined, 5.5);          // both arms up for two bars
bite(131);
R(132, 0, 'twistKnob', 'mixer.fx.select', 0.25, 0.5);
faderPump(133);
R(133, 0, 'point', undefined, undefined, 2);                 // loop restart
R(134, 2, 'handsUp', undefined, undefined, 2);
L(135, 0, 'twistKnob', ch(1, 'mid'), 0.7, 2);
R(136, 0, 'twistKnob', 'mixer.fx.level', 0.5, 2.5);          // fill bar: last echo throw
L(136, 3, 'twistKnob', ch(1, 'mid'), 0.5, 0.5);

// ---------------------------------------------------------------- 11. outro, bars 137-146
R(137, 0, 'twistKnob', 'mixer.fx.level', 0, 0.25);
L(138, 0, 'twistKnob', ch(2, 'gain'), 0.5, 1);               // tidy the trims
L(139, 0, 'twistKnob', ch(1, 'gain'), 0.45, 1);
R(139, 2, 'twistKnob', ch(3, 'gain'), 0.45, 1);
// Mini-break: the beatmap's low envelope is out from bar 140 beat 3 to bar 141 beat 1.
L(140, 1, 'grab', ch(1, 'low'), undefined, 1);
L(140, 2, 'twistKnob', ch(1, 'low'), 0, 0.25);
body(140, 3, 'stepBack', 1);                                 // playful shrug
L(141, 1, 'twistKnob', ch(1, 'low'), 0.5, 0.125);
// Bars 141-144: slow fade, the other hand waves.
L(141, 2, 'faderRide', ch(1, 'fader'), 0.9, 2);
L(142, 0, 'faderRide', ch(1, 'fader'), 0.8, 3);
L(143, 0, 'faderRide', ch(1, 'fader'), 0.7, 3);
L(144, 0, 'faderRide', ch(1, 'fader'), 0.6, 2);
R(142, 0, 'handsUp', undefined, undefined, 4);
R(143, 2, 'point', undefined, undefined, 2);
L(144, 3, 'padHit', pad(7), undefined, 0.25);                // last kick
body(144, 3, 'leanIn', 0.5);
L(145, 0, 'faderRide', ch(1, 'fader'), 0, 0.25);             // music stops: fader shut in one move
BOTH(145, 2, 'handsUp', undefined, undefined, 2);            // arms up through the tail
body(146, 0.5, 'leanIn', 1);                                 // bow
R(146, 2, 'headphoneToEar', 'headphones', undefined, 1);     // cans off, around the neck

dj.sort((a, b) => a.t - b.t);

// ================================================================ NOD
const nod = [
  [0, 2, 1], [5, 0, 2], [9, 0, 1], [21, 0, 2],
  [24, 3.5, 0], [25, 0, 3],                 // freeze in the gap, release on the drop
  [45, 0, 2], [49, 0, 3], [57, 0, 2], [66, 0, 3], [69, 0, 2], [73, 0, 1], [81, 0, 2],
  [88, 3.5, 0], [89, 0, 3],
  [104, 0, 2], [105, 0, 3], [112, 0, 2], [113, 0, 3], [121, 0, 2], [125, 0, 3],
  [137, 0, 2], [145, 0, 1], [146, 0.5, 0],  // the bow
].map(([bar, beat, level]) => ({ t: r4(at(bar, beat)), level }));

// ================================================================ CROWD
const crowd = [
  [0, 2, 'still', 0.2], [1, 0, 'climbIn', 0.4], [3, 0, 'sway', 0.45], [5, 0, 'climbIn', 0.55], [7, 0, 'bounce', 0.6],
  [9, 0, 'still', 0.15], [11, 0, 'chat', 0.15], [13, 0, 'sway', 0.2],
  [17, 0, 'sway', 0.3], [19, 0, 'bounce', 0.35], [21, 0, 'bounce', 0.5], [23, 0, 'handsUp', 0.65], [24, 3, 'still', 0.7],
  [25, 0, 'jump', 0.95], [29, 0, 'handsUp', 0.9], [33, 0, 'jump', 0.9], [35, 0, 'handsUp', 0.88],
  [41, 0, 'jump', 0.92], [43, 0, 'handsUp', 0.88], [49, 0, 'handsUp', 0.9], [53, 0, 'bounce', 0.85],
  [57, 0, 'bounce', 0.7], [61, 0, 'bounce', 0.68], [66, 0, 'handsUp', 0.75], [69, 0, 'bounce', 0.7],
  [73, 0, 'sway', 0.25], [75, 0, 'chat', 0.2], [77, 0, 'sway', 0.25], [79, 0, 'sway', 0.3],
  [81, 0, 'bounce', 0.4], [85, 0, 'handsUp', 0.55], [87, 0, 'handsUp', 0.7], [88, 3, 'still', 0.75],
  [89, 0, 'jump', 0.97], [93, 0, 'handsUp', 0.92], [97, 0, 'jump', 0.93], [99, 0, 'handsUp', 0.9],
  [104, 0, 'handsUp', 0.8], [105, 0, 'jump', 0.95], [107, 0, 'handsUp', 0.9], [112, 0, 'handsUp', 0.85],
  [113, 0, 'jump', 0.96], [115, 0, 'handsUp', 0.9],
  [121, 0, 'bounce', 0.75], [125, 0, 'handsUp', 0.85], [127, 0, 'handsUp', 0.95],
  [129, 0, 'jump', 1], [135, 0, 'handsUp', 0.95],
  [137, 0, 'bounce', 0.55], [141, 0, 'sway', 0.45], [143, 0, 'handsUp', 0.5], [146, 0, 'sway', 0.3],
].map(([bar, beat, state, energy]) => ({ t: r4(at(bar, beat)), state, energy }));

// ================================================================ LIGHTS
const lights = [];
function light(bar, beat, kind, dur, params) {
  const t = at(bar, beat);
  const cue = { t: r4(t), kind, duration: r4(Math.min(at(bar, beat + dur) - t, DURATION - t)) };
  if (params) cue.params = params;
  lights.push(cue);
}
/** Window chase from bar a (inclusive) to bar b (exclusive), one cue per 8-bar phrase at most. */
function chase(a, b, rate, source = 'kick', endBeat = 0) {
  for (let bar = a; bar < b; bar += 8) {
    const to = Math.min(bar + 8, b);
    light(bar, 0, 'windowsChase', (to - bar) * 4 + (to === b ? endBeat : 0), { rate, source });
  }
}
/** Fill bar: flashes that tighten into the next downbeat. */
function fill(bar, color = BRASS) {
  light(bar, 0, 'windowsAll', 0.5, { color, intensity: 0.7 });
  for (const beat of [2, 2.5, 3, 3.5]) light(bar, beat, 'windowsAll', 0.25, { color, intensity: 0.85 });
}
/** Drop downbeat: everything on. */
function hit(bar, color, intensity = 1, streak = 1) {
  light(bar, 0, 'windowsAll', 1, { color, intensity });
  light(bar, 0, 'starStreak', 0, { amount: streak });
  light(bar, 0, 'boothLeds', 4, { level: 1, mode: 'strobe', color });
}
const planet = (bar, color, durBeats) => light(bar, 0, 'planetShift', durBeats, { color });
const streak = (bar, amount, durBeats, beat = 0) => light(bar, beat, 'starStreak', durBeats, { amount });
const leds = (bar, level, mode, color, durBeats) => light(bar, 0, 'boothLeds', durBeats, { level, mode, color });

// intro
light(0, 2, 'planetShift', 0, { color: ICE });
light(0, 2, 'starStreak', 0, { amount: 0.1 });
light(0, 2, 'boothLeds', 2, { level: 0.3, mode: 'steady', color: ICE });
chase(1, 9, 1);
leds(1, 0.5, 'pulse', ICE, 32);
streak(5, 0.2, 16);
// breakdown 1
light(9, 0, 'windowsOff', 2);
planet(9, VIOLET, 8);
streak(9, 0.05, 4);
leds(9, 0.25, 'steady', VIOLET, 32);
light(9, 2, 'windowsChase', 30, { rate: 0.5, source: 'snare' });
// build 1
chase(17, 23, 1);
light(23, 0, 'windowsChase', 7, { rate: 2, source: 'hats' });
leds(17, 0.5, 'pulse', VIOLET, 16);
planet(21, ICE, 16);
[[17, 0.15], [19, 0.3], [21, 0.5], [23, 0.75]].forEach(([bar, amount]) => streak(bar, amount, 8));
leds(21, 0.8, 'pulse', ICE, 12);
light(24, 3, 'windowsAll', 0.25, { color: ICE, intensity: 1 });   // the stab
light(24, 3.25, 'windowsOff', 0.75);
light(24, 3.5, 'blackout', 0.5);
light(24, 3.5, 'starStreak', 0, { amount: 0 });
// drop 1
hit(25, BRASS);
planet(25, BRASS, 0);
chase(25, 32, 1);
streak(29, 0.8, 8);
leds(26, 0.9, 'pulse', BRASS, 24);
chase(32, 33, 2, 'hats'); fill(32);
hit(33, BRASS, 0.8, 0.9);
chase(33, 40, 1);
light(40, 0, 'windowsChase', 4, { rate: 0.5, source: 'snare' });  // low-end dip bar
hit(41, BRASS, 0.9, 1);
chase(41, 48, 1);
streak(43, 0.8, 8);
chase(48, 49, 2, 'hats'); fill(48);
hit(49, BRASS, 0.8, 0.9);
chase(49, 55, 1);
streak(53, 0.7, 8);
chase(55, 57, 1);
leds(55, 0.6, 'pulse', BRASS, 8);
// groove 1
planet(57, ICE, 16);
streak(57, 0.4, 8);
light(57, 0, 'windowsChase', 12, { rate: 0.5, source: 'kick' });  // hats are cut: half-time windows
leds(57, 0.5, 'pulse', ICE, 12);
light(60, 0, 'windowsAll', 0.5, { color: ICE, intensity: 0.7 });  // hats back
chase(60, 64, 1);
light(64, 0, 'windowsChase', 8, { rate: 0.5, source: 'kick' });   // hats dip again
light(66, 0, 'windowsAll', 0.5, { color: BRASS, intensity: 0.8 });
chase(66, 72, 1);
streak(66, 0.55, 8);
leds(66, 0.7, 'pulse', BRASS, 24);
chase(72, 73, 2, 'hats'); fill(72, ICE);
// breakdown 2
light(73, 0, 'windowsOff', 2);
planet(73, VIOLET, 8);
streak(73, 0.05, 4);
leds(73, 0.25, 'steady', VIOLET, 32);
light(73, 2, 'windowsChase', 30, { rate: 0.5, source: 'snare' });
// build 2
chase(81, 87, 1);
light(87, 0, 'windowsChase', 7, { rate: 2, source: 'hats' });
leds(81, 0.5, 'pulse', VIOLET, 16);
planet(85, ICE, 16);
[[81, 0.2], [83, 0.35], [85, 0.55], [87, 0.8]].forEach(([bar, amount]) => streak(bar, amount, 8));
leds(85, 0.85, 'pulse', ICE, 12);
light(88, 3, 'windowsAll', 0.25, { color: ICE, intensity: 1 });
light(88, 3.25, 'windowsOff', 0.75);
light(88, 3.5, 'blackout', 0.5);
light(88, 3.5, 'starStreak', 0, { amount: 0 });
// drop 2
hit(89, BRASS);
planet(89, BRASS, 0);
chase(89, 96, 1);
streak(93, 0.85, 8);
leds(90, 0.9, 'pulse', BRASS, 24);
chase(96, 97, 2, 'hats'); fill(96);
hit(97, BRASS, 0.8, 0.9);
chase(97, 104, 1);
light(104, 0, 'windowsOff', 4);                                   // bass out for the bar
streak(104, 0.3, 2);
leds(104, 0.2, 'steady', ICE, 4);
hit(105, BRASS, 0.9, 1);
chase(105, 112, 1);
streak(107, 0.85, 8);
light(112, 0, 'windowsAll', 0.5, { color: ICE, intensity: 1 });   // impact pad
light(112, 0.5, 'windowsOff', 3.5);                               // the big break
light(112, 0.5, 'starStreak', 2, { amount: 0.15 });
leds(112, 0.15, 'steady', ICE, 4);
hit(113, EMBER, 1, 1);
planet(113, EMBER, 4);
chase(113, 120, 1);
streak(117, 0.8, 8);
leds(114, 0.9, 'pulse', EMBER, 24);
chase(120, 121, 2, 'hats'); fill(120, EMBER);
// lift
planet(121, BRASS, 16);
planet(125, EMBER, 16);
chase(121, 127, 1);
chase(127, 129, 2, 'hats');
[[121, 0.6], [123, 0.7], [125, 0.8], [127, 0.95]].forEach(([bar, amount]) => streak(bar, amount, 8));
leds(121, 0.7, 'pulse', BRASS, 16);
leds(125, 0.95, 'pulse', EMBER, 16);
fill(128, EMBER);
// drop 3
hit(129, EMBER);
planet(129, EMBER, 0);
chase(129, 133, 2, 'kick');
light(133, 0, 'windowsAll', 1, { color: BRASS, intensity: 0.9 });
chase(133, 136, 2, 'kick');
leds(130, 1, 'pulse', EMBER, 24);
chase(136, 137, 2, 'hats'); fill(136, EMBER);
// outro
planet(137, ICE, 16);
streak(137, 0.3, 8);
chase(137, 140, 1);
light(140, 0, 'windowsChase', 2, { rate: 1, source: 'kick' });
light(140, 2, 'windowsOff', 3);                                   // mini-break
light(141, 1, 'windowsAll', 0.5, { color: ICE, intensity: 0.7 });
light(141, 1, 'windowsChase', 15, { rate: 1, source: 'kick' });
leds(137, 0.5, 'pulse', ICE, 32);
light(144, 3, 'windowsAll', 1, { color: BRASS, intensity: 0.8 }); // last kick
planet(145, VIOLET, 6);
light(145, 0, 'windowsOff', 7);
streak(145, 0, 6);
leds(145, 0.15, 'steady', VIOLET, 7);

const KIND_ORDER = ['blackout', 'windowsOff', 'windowsAll', 'windowsChase', 'planetShift', 'starStreak', 'boothLeds'];
lights.sort((a, b) => a.t - b.t || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));

// ================================================================ CAMERA
// [bar, beat, shot, ease in beats, push, shake]
const camera = [
  [0, 2, 'establish', 0],                    // the train in space
  [1, 0, 'wide', 8],                         // starts travelling in as the first kick lands
  [5, 0, 'hands', 0, 1.04],                  // gain trim, then the bar-8 bass cut
  [9, 0, 'wide', 0, 1.1],                    // kick out: one long, calm shot
  [17, 0, 'hands', 0, 1.06],                 // loop layer in, filter notches
  [21, 0, 'booth', 0, 1.18],                 // push through the riser to the stab
  [25, 0, 'wide', 0, undefined, 0.8],        // DROP 1
  [29, 0, 'crowd', 0],
  [33, 0, 'booth', 0, undefined, 0.25],
  [37, 0, 'hands', 0],                       // fader pumps, bar-40 low dip
  [41, 0, 'wide', 0, 1.08, 0.4],
  [49, 0, 'hands', 0, 1.04],                 // ch2 fader up over four bars
  [53, 0, 'crowd', 0],
  [57, 0, 'wide', 2],
  [61, 0, 'hands', 0],                       // keys + keys fader, hat kill on 64
  [65, 0, 'crowd', 0],
  [69, 0, 'booth', 0, 1.08],
  [73, 0, 'wide', 0, 1.08],                  // kick out
  [77, 0, 'booth', 3, 1.05],
  [81, 0, 'hands', 0, 1.08],                 // loop layer in, filter sweep
  [85, 0, 'booth', 0, 1.2],
  [89, 0, 'wide', 0, undefined, 1],          // DROP 2
  [93, 0, 'crowd', 0],
  [97, 0, 'booth', 0, undefined, 0.25],
  [101, 0, 'hands', 0, 1.05],                // bite, pump, echo, bass kill
  [105, 0, 'wide', 0, 1.06, 0.5],
  [111, 0, 'booth', 0, 1.12],                // the big break, both hands up
  [113, 0, 'wide', 0, 1.1, 0.8],
  [121, 0, 'hands', 0, 1.06],                // lift: highs and fx climbing
  [125, 0, 'booth', 0, 1.2],
  [129, 0, 'wide', 0, undefined, 1],         // PEAK
  [131, 0, 'crowd', 0, undefined, 0.3],
  [133, 0, 'booth', 0, 1.05, 0.3],
  [137, 0, 'hands', 1],                      // trims and the mini-break
  [141, 0, 'wide', 4],
  [145, 0, 'outro', 7, 0.9],                 // pull back as the train recedes
].map(([bar, beat, shot, easeBeats, push, shake]) => {
  const t = at(bar, beat);
  const cue = { t: r4(t), shot, ease: r4(at(bar, beat + easeBeats) - t) };
  if (push !== undefined) cue.push = push;
  if (shake !== undefined) cue.shake = shake;
  return cue;
});
for (const c of camera) if (!(c.shot in rig.SHOTS)) throw new Error(`unknown shot ${c.shot}`);

// ================================================================ write
const choreo = { version: 1, dj, nod, crowd, lights, camera };
const fmt = (arr) => '[\n' + arr.map((x) => '    ' + JSON.stringify(x)).join(',\n') + '\n  ]';
writeFileSync(
  CHOREO_PATH,
  `{\n  "version": 1,\n  "dj": ${fmt(dj)},\n  "nod": ${fmt(nod)},\n  "crowd": ${fmt(crowd)},\n  "lights": ${fmt(lights)},\n  "camera": ${fmt(camera)}\n}\n`,
);
JSON.parse(JSON.stringify(choreo));
console.log(`wrote data/choreo.json: ${dj.length} dj, ${nod.length} nod, ${crowd.length} crowd, ${lights.length} light, ${camera.length} camera cues`);
