/**
 * SHARED CONTRACTS — Starline Sleeper.
 * Every agent codes against these types. Changing them needs an orchestrator PR.
 * All times are seconds from the start of media/track.mp3.
 */

// ---------------------------------------------------------------- beatmap
export type Band = 'kick' | 'snare' | 'hats';

export interface Section {
  /** e.g. intro, build1, drop1, breakdown1, build2, drop2, outro */
  name: string;
  start: number;
  end: number;
  /** 0..1 perceived energy of the section */
  energy: number;
  kind: 'intro' | 'verse' | 'build' | 'drop' | 'breakdown' | 'outro';
}

export interface Beatmap {
  version: 1;
  duration: number;
  sampleRate: number;
  bpm: number;
  /** beat times, ascending */
  beats: number[];
  /** subset of beats that start a bar */
  downbeats: number[];
  /** bar i spans bars[i].start .. bars[i].end, with 4 beats */
  bars: { index: number; start: number; end: number }[];
  sections: Section[];
  onsets: Record<Band, { t: number; strength: number }[]>;
  /** envelopes sampled at envelopeRate Hz, values 0..1 normalised over the track */
  envelopeRate: 60;
  envelopes: { low: number[]; mid: number[]; high: number[]; overall: number[] };
  /** time ranges where the spoken/vocal sample is audible */
  vocal: { start: number; end: number }[];
}

// ---------------------------------------------------------------- choreo
export type Hand = 'L' | 'R' | 'both';

export type DJAction =
  | 'idle'
  | 'reach'
  | 'grab'
  | 'twistKnob'
  | 'faderRide'
  | 'crossfade'
  | 'cueTap'
  | 'jogNudge'
  | 'padHit'
  | 'keysPlay'
  | 'headphoneToEar'
  | 'handsUp'
  | 'point'
  | 'leanIn'
  | 'stepBack'
  | 'clap';

export interface DJEvent {
  t: number;
  bar: number;
  /** 0..3 beat in bar */
  beat: number;
  actor: 'dj';
  action: DJAction;
  hand: Hand;
  /** a TargetName from contracts/rig-spec.ts, when the action touches gear */
  target?: string;
  /** normalised end value for the control, 0..1 (knob 0.5 = centre) */
  value?: number;
  duration: number;
}

export type NodLevel = 0 | 1 | 2 | 3;
export interface NodEvent { t: number; level: NodLevel }

export type CrowdState = 'still' | 'sway' | 'bounce' | 'handsUp' | 'jump' | 'chat' | 'climbIn';
export interface CrowdCue { t: number; state: CrowdState; energy: number }

export type LightCueKind =
  | 'windowsChase'   // carriage windows step like a sequencer on each beat
  | 'windowsAll'     // all windows flash
  | 'windowsOff'
  | 'planetShift'    // planet glow colour change, params.color
  | 'starStreak'     // stars stretch into streaks (drops), params.amount 0..1
  | 'boothLeds'
  | 'blackout';
export interface LightCue { t: number; kind: LightCueKind; duration: number; params?: Record<string, number | string> }

export type ShotName = 'establish' | 'wide' | 'booth' | 'hands' | 'crowd' | 'outro';
export interface CameraCue {
  t: number;
  shot: ShotName;
  /** seconds to ease into this shot; 0 = hard cut */
  ease: number;
  /** optional slow push during the shot: zoom multiplier reached at end of shot */
  push?: number;
  /** 0..1 shake amount for drops */
  shake?: number;
}

export interface Choreo {
  version: 1;
  dj: DJEvent[];
  nod: NodEvent[];
  crowd: CrowdCue[];
  lights: LightCue[];
  camera: CameraCue[];
}

// ---------------------------------------------------------------- frame context
/** Everything an animator may read for a given moment. Built by src/core/timeline.ts. */
export interface FrameContext {
  t: number;
  dt: number;          // fixed step of the caller (1/30 for render, real delta live)
  beatIndex: number;   // index into beatmap.beats of the last beat <= t (-1 before first)
  beatPhase: number;   // 0..1 progress through the current beat
  barIndex: number;
  barPhase: number;    // 0..1 progress through the current bar
  beatInBar: number;   // 0..3
  section: Section;
  sectionPhase: number;
  energy: number;      // smoothed overall energy 0..1 (section energy blended with envelope)
  env: { low: number; mid: number; high: number; overall: number };
  kick: number;        // 1 at a kick onset decaying to 0 over ~150 ms
  snare: number;
  hats: number;
  crowd: CrowdCue;     // active crowd cue
  nod: NodLevel;
  /** wind from the front of the train (scene right -> left), 0..1 */
  wind: number;
}

/** The render pipeline drives the page only through this object. */
export interface SceneHandle {
  ready: Promise<void>;
  duration: number;
  width: 1920;
  height: 1080;
  /** Draw the exact frame for time t. Must be deterministic for a given t. */
  renderAt(t: number): Promise<void> | void;
}

declare global {
  interface Window { __scene?: SceneHandle }
}
