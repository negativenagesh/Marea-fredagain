/**
 * DJ pose solver. Each fixed step, from the rest pose:
 *   groove (nod / sway / bounce) -> body overlays (leanIn, stepBack, reach lean, gesture tilt)
 *   -> hands (segments, two-bone IK landing the hand tip on the control) -> springs (scarf, hair)
 *   -> face art.
 * Everything except the springs and the nod-level smoother is a pure function of time.
 */
import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { Layers, SceneData } from '../../contracts/modules';
import type { DJEvent, FrameContext, NodLevel } from '../../contracts/types';
import { LAYOUT } from '../../contracts/rig-spec';
import { buildRig, resetPose, type Rig } from '../core/assets';
import { hash01 } from '../core/rng';
import { djDef, type DJDef, type V2 } from '../rig/defs';
import { D, apply, armRotations, axisScale, lerpAngle, rot, rotOf, scaleOf, solveArmN, worldOf, wrapPi, wristForTip, type ArmInfo, type ArmOpts } from '../rig/ik';
import type { Booth } from './booth';
import { ANCHOR, FLOAT, UP_WRIST, POINT_WRIST, CLAP_TIP, buildSegments, gestureAmount, type Art, type Segment, type Side } from './hands';
import { bump, clamp, easeInCubic, easeInOutCubic, easeOutCubic, envelope, lastIndexAtOrBefore, smooth } from './util';

const NOD = [
  { deg: 0, y: 0, roll: 0, sh: 0, sway: 1, swayBeats: 8, root: 0 },
  { deg: 4, y: 6, roll: 2, sh: 3, sway: 2.5, swayBeats: 4, root: 2 },
  { deg: 7, y: 14, roll: 5, sh: 7, sway: 4, swayBeats: 4, root: 5 },
  { deg: 11, y: 26, roll: 8, sh: 12, sway: 6, swayBeats: 4, root: 10 },
];
type Face = 'down' | 'up' | 'closed' | 'shout';

interface ArtTex { tex: Texture; pivot: V2; tip: V2 }
interface Endpoint { mode: 'tip' | 'wrist'; p: V2; art: Art; deg?: number }
interface Resolved { wrist: V2; deg: number; art: Art }

export interface PerformerDebug {
  tips: Record<Side, V2>;
  wanted: Record<Side, V2 | null>;
  elbows: Record<Side, V2>;
}

export function buildPerformer(layers: Layers, data: SceneData, booth: Booth) {
  const lib = data.assets;
  const def = djDef(lib) as DJDef;
  const rig = buildRig(lib, 'dj') as Rig;
  layers.dj.addChild(rig.root);
  const bm = data.beatmap;
  const spb = 60 / bm.bpm;
  const S0 = def.scale ?? 0.5;
  const B = rig.bones;
  const spriteOf = (b: string) => B[b]?.children[0] as Sprite | undefined;

  // ---------------------------------------------------------------- art tables
  const handArt: Record<Side, Record<Art, ArtTex>> = { L: {} as Record<Art, ArtTex>, R: {} as Record<Art, ArtTex> };
  for (const side of ['L', 'R'] as Side[]) {
    const p = def.parts[`hand_${side}`];
    handArt[side].rest = { tex: lib.tex(p.file), pivot: p.pivot, tip: p.tip ?? p.pivot };
    for (const v of ['flat', 'pinch', 'point', 'open'] as Art[]) {
      const x = def.extras?.[`hand_${side}_${v}`];
      handArt[side][v] = x ? { tex: lib.tex(x.file), pivot: x.pivot, tip: x.tip ?? x.pivot } : handArt[side].rest;
    }
  }
  const headTex: Record<Face, Texture> = {
    down: lib.tex(def.parts.head.file),
    up: lib.tex(def.extras?.head_eyesUp?.file ?? def.parts.head.file),
    closed: lib.tex(def.extras?.head_eyesClosed?.file ?? def.parts.head.file),
    shout: lib.tex(def.extras?.head_shout?.file ?? def.parts.head.file),
  };
  const tipVec = (side: Side, art: Art): V2 => { const a = handArt[side][art]; return [a.tip[0] - a.pivot[0], a.tip[1] - a.pivot[1]]; };

  const arms: Record<Side, ArmInfo> = {} as Record<Side, ArmInfo>;
  for (const side of ['L', 'R'] as Side[]) {
    arms[side] = {
      sh: [0, 0], parentRot: 0, s: S0,
      l1: def.parts[`upperArm_${side}`].length ?? 480, l2: def.parts[`forearm_${side}`].length ?? 460,
      rU: (def.parts[`upperArm_${side}`].restAngle ?? 90) * D,
      rF: (def.parts[`forearm_${side}`].restAngle ?? 90) * D,
      rH: (def.parts[`hand_${side}`].restAngle ?? 90) * D,
      pole: side === 'L' ? [-1, 0.4] : [1, 0.4],
    };
  }

  // anatomical arm constraint: on-gear upper-arm range (world angles, elbow below the
  // shoulder and a little outward), forearm foreshortening toward the camera instead of
  // a sideways chicken-wing; raised arms reach forward-up (uniform foreshortening).
  const LIM: Record<Side, { lo: number; hi: number }> = { L: { lo: 84 * D, hi: 114 * D }, R: { lo: 66 * D, hi: 96 * D } };
  const exclW: Record<Side, number> = { L: 0, R: 0 };
  const sstep = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };
  const optsFor = (side: Side, wx: number, wy: number): ArmOpts => {
    const arm = arms[side];
    const L = (arm.l1 + arm.l2) * arm.s;
    const raw = Math.hypot(wx - arm.sh[0], wy - arm.sh[1]);
    const free = 1 - exclW[side];
    const up = sstep((arm.sh[1] + 40 - wy) / 180) * free;
    const g = clamp(raw / (0.96 * L), 0.5, 1);
    const gear = sstep((wy - arm.sh[1] - 90) / 170) * free;
    return { gear, lo: LIM[side].lo, hi: LIM[side].hi, fPref: 0.76, fMin: 0.4, u: 1 + (g - 1) * up };
  };
  const solveN = (side: Side, wx: number, wy: number) => solveArmN(arms[side], wx, wy, optsFor(side, wx, wy));

  // ---------------------------------------------------------------- schedule
  const events: DJEvent[] = data.choreo.dj;
  const segs = buildSegments(events, bm, (t) => booth.part(t)?.position ?? [960, 850]);
  const rsArr: Record<Side, number[]> = { L: segs.L.map((s) => s.rs), R: segs.R.map((s) => s.rs) };
  const segAt = (side: Side, t: number) => { const i = lastIndexAtOrBefore(rsArr[side], t); return { i, seg: i < 0 ? undefined : segs[side][i] }; };

  const overlays = events.filter((e) => e.action === 'leanIn' || e.action === 'stepBack');
  const ovT = overlays.map((e) => e.t);
  const overlayAmt = (action: string, t: number) => {
    let a = 0;
    const i = lastIndexAtOrBefore(ovT, t + 0.5);
    for (let j = Math.max(0, i - 3); j <= i; j++) {
      const e = overlays[j];
      if (e.action !== action) continue;
      a = Math.max(a, envelope(t, e.t, e.t + Math.max(e.duration, 0.1), 0.3 * spb, 0.6 * spb));
    }
    return a;
  };
  const sectionAt = (t: number) => bm.sections.find((s) => t >= s.start && t < s.end) ?? bm.sections[bm.sections.length - 1];

  // faces, decided once per beat (switch only on beat boundaries)
  const faces: Face[] = bm.beats.map((tb, bi) => {
    const sec = sectionAt(tb);
    const bar = Math.max(0, lastIndexAtOrBefore(bm.downbeats, tb));
    const inSeg = (side: Side) => segAt(side, tb + 0.05).seg;
    for (const side of ['L', 'R'] as Side[]) {
      const s = inSeg(side);
      if (s?.gesture === 'headphoneToEar' && tb >= s.tc - 0.2 && tb <= s.te && s.te - s.tc >= spb) return 'closed';
    }
    const drop = sec?.kind === 'drop';
    if (drop && tb - sec.start < 2 * spb - 0.01 && tb >= sec.start - 0.01) return 'shout';
    for (const side of ['L', 'R'] as Side[]) {
      const s = inSeg(side);
      const up = gestureAmount(s, tb + 0.1, ['handsUp', 'point']);
      if (up > 0.5) return drop && s?.ev.hand === 'both' ? 'shout' : drop && hash01(bi, 5) < 0.4 ? 'shout' : 'up';
    }
    if (sec && tb - sec.start < 4 * spb && tb >= sec.start - 0.01) return 'up';
    if (sec?.kind === 'breakdown' && hash01(bar, 11) < 0.45) return 'closed';
    const look = sec?.kind === 'drop' ? 0.3 : sec?.kind === 'build' ? 0.1 : 0.2;
    return hash01(bar, 23) < look ? 'up' : 'down';
  });

  // ---------------------------------------------------------------- state (springs, smoothers)
  const SCARF = ['scarf_1', 'scarf_2', 'scarf_3', 'scarf_4', 'scarf_5'].filter((b) => B[b]);
  // scarf tail, simulated as WORLD angles (stage deg, 90 = down, 180 = screen-left).
  // DRAPE: the calm shape lying over the chest / left shoulder (also the gravity floor);
  // the tip stays above the booth edge and every angle stays far from the face direction.
  const DRAPE = [114, 128, 141, 152, 160].slice(0, SCARF.length);
  const MAXA = [158, 176, 194, 204, 210];
  const drapeRad = () => DRAPE.map((a) => a * D);
  const st = {
    nod: { deg: 4, y: 6, roll: 2, sh: 3, sway: 2.5, root: 2 },
    ang: drapeRad(), vel: SCARF.map(() => 0),
    hair: 0, hairV: 0, prevNeck: null as V2 | null, prevNeckV: [0, 0] as V2, prevKick: 0, face: 'down' as Face,
  };
  function resetState() {
    Object.assign(st.nod, NOD[1]);
    st.ang = drapeRad(); st.vel = SCARF.map(() => 0);
    st.hair = 0; st.hairV = 0; st.prevNeck = null; st.prevNeckV = [0, 0]; st.prevKick = 0; st.face = 'down';
  }
  resetState();

  // ---------------------------------------------------------------- helpers
  const autoDeg = (side: Side, a2: number) => {
    const fore = a2 / D;
    const want = side === 'L' ? 84 : 96;
    const d = fore + 0.55 * (((want - fore + 540) % 360) - 180);
    return clamp(d, fore - 36, fore + 36);
  };
  /** wrist limit: +/-40 deg, wider when the forearm is foreshortened (it points at the camera,
   *  so a hand bent down toward the gear projects to a larger 2D angle) */
  const clampToFore = (deg: number, a2: number, f = 1) => {
    const fore = a2 / D;
    const rel = ((deg - fore + 540) % 360) - 180;
    const lim = 40 + 32 * sstep((0.95 - f) / 0.3);
    return fore + clamp(rel, -lim, lim);
  };

  function resolve(side: Side, ep: Endpoint): Resolved {
    const arm = arms[side];
    if (ep.mode === 'wrist') {
      const sol = solveN(side, ep.p[0], ep.p[1]);
      return { wrist: ep.p, deg: clampToFore(ep.deg ?? autoDeg(side, sol.a2), sol.a2, sol.f), art: ep.art };
    }
    const v = tipVec(side, ep.art);
    let deg = ep.deg ?? (side === 'L' ? 84 : 96);
    let w: V2 = ep.p;
    for (let i = 0; i < 3; i++) {
      w = wristForTip(arm, ep.p, v, deg * D);
      const sol = solveN(side, w[0], w[1]);
      deg = ep.deg !== undefined ? clampToFore(ep.deg, sol.a2, sol.f) : autoDeg(side, sol.a2);
    }
    w = wristForTip(arm, ep.p, v, deg * D);
    return { wrist: w, deg, art: ep.art };
  }

  /** cup of the headphones on this side (stage px), from the current head transform */
  const cupLocal: Record<Side, V2> = { L: [-232, -184], R: [220, -184] };
  let headM = worldOf(B.head, rig.root);
  const cup = (side: Side): V2 => apply(headM, cupLocal[side][0], cupLocal[side][1]);

  /** contact endpoint of a segment at time t (hold motion included) */
  function contactEp(seg: Segment, t: number, beatPhase: number): Endpoint {
    const side = seg.side;
    const g = seg.gesture;
    if (g === 'handsUp') {
      const p = UP_WRIST[side];
      const pulse = t >= seg.tc ? 10 * Math.pow(1 - beatPhase, 2) : 0;
      return { mode: 'wrist', p: [p[0], p[1] + pulse], art: 'open', deg: side === 'R' ? -78 : -102 };
    }
    if (g === 'point') {
      const p = POINT_WRIST[side];
      const pulse = t >= seg.tc ? 6 * Math.pow(1 - beatPhase, 2) : 0;
      return { mode: 'wrist', p: [p[0], p[1] + pulse], art: 'point', deg: side === 'R' ? -20 : -160 };
    }
    if (g === 'clap') return { mode: 'tip', p: CLAP_TIP[side], art: 'flat', deg: side === 'L' ? 20 : 160 };
    if (g === 'headphoneToEar') {
      const c = cup(side);
      return { mode: 'tip', p: [c[0] + (side === 'R' ? 10 : -10), c[1] + 8], art: 'flat', deg: side === 'R' ? 165 : 15 };
    }
    const target = seg.target!;
    let p = booth.contact(target, Math.max(t, seg.tc), side);
    const a = seg.ev.action;
    let deg: number | undefined;
    if ((a === 'padHit' || a === 'cueTap' || a === 'keysPlay') && t > seg.tc) {
      p = [p[0], p[1] - 9 * bump((t - seg.tc) / 0.22)];
    }
    return { mode: 'tip', p, art: seg.art, deg };
  }

  /** knob wrist twist (degrees) while turning: rotate with the knob, re-grip between bites */
  function twist(seg: Segment, t: number) {
    if (seg.ev.action !== 'twistKnob' || !seg.target || t < seg.tc) return 0;
    const m = controls.move(seg.target, t);
    if (!m.active || m.dir === 0) return 0;
    const x = m.k * m.bites, f = x - Math.floor(Math.min(x, m.bites - 1e-6));
    const w = f < 0.7 ? smooth(f / 0.7) : 1 - smooth((f - 0.7) / 0.3);
    return m.dir * 26 * (m.bites > 1 ? w : smooth(m.k) * (1 - smooth((m.k - 0.8) / 0.2)));
  }

  function restEp(seg: Segment | undefined, side: Side, t: number, nodY: number): Endpoint {
    if (!seg || seg.restKind === 'anchor') { const a = ANCHOR[side]; return { mode: 'tip', p: [a[0], a[1] - 6 - nodY * 0.4], art: 'rest' }; }
    if (seg.restKind === 'float') { const f = FLOAT[side]; return { mode: 'wrist', p: [f[0], f[1] + nodY], art: 'rest', deg: side === 'R' ? 104 : 76 }; }
    const c = seg.target ? booth.contact(seg.target, seg.te, side) : ANCHOR[side];
    return { mode: 'tip', p: [c[0] + (side === 'L' ? -6 : 6), c[1] - 16 - nodY * 0.3], art: 'rest' };
  }

  /** swing around the shoulder (raised-arm moves): angle and radius interpolate separately,
   *  passing the outward side with a near-straight arm so the elbow never flips visibly */
  const swing = (side: Side, a: Resolved, b: Resolved, k: number): Resolved => {
    const e = easeInOutCubic(k);
    const sh = arms[side].sh;
    const maxD = (arms[side].l1 + arms[side].l2) * arms[side].s;
    const norm = (x: number) => (side === 'R' ? Math.atan2(Math.sin(x), Math.cos(x)) : ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));
    const a0 = norm(Math.atan2(a.wrist[1] - sh[1], a.wrist[0] - sh[0])), a1 = norm(Math.atan2(b.wrist[1] - sh[1], b.wrist[0] - sh[0]));
    const r0 = Math.hypot(a.wrist[0] - sh[0], a.wrist[1] - sh[1]), r1 = Math.hypot(b.wrist[0] - sh[0], b.wrist[1] - sh[1]);
    const ang = a0 + (a1 - a0) * e;
    const base = r0 + (r1 - r0) * e;
    const r = base + (0.86 * maxD - base) * Math.max(0, 1 - Math.pow(2 * e - 1, 2)) * 0.8;
    return {
      wrist: [sh[0] + Math.cos(ang) * r, sh[1] + Math.sin(ang) * r],
      deg: lerpAngle(a.deg * D, b.deg * D, e) / D,
      art: k < 0.5 ? a.art : b.art,
    };
  };

  const blend = (a: Resolved, b: Resolved, k: number, lift: number, antic: number): Resolved => {
    const e = easeInOutCubic(k);
    const dx = b.wrist[0] - a.wrist[0], dy = b.wrist[1] - a.wrist[1];
    const len = Math.hypot(dx, dy) || 1;
    // arc: lift perpendicular to the path, on the upper side
    let nx = -dy / len, ny = dx / len;
    if (ny > 0) { nx = -nx; ny = -ny; }
    const arc = lift * 4 * k * (1 - k);
    const an = antic * bump(Math.min(1, k / 0.2));
    return {
      wrist: [a.wrist[0] + dx * e + nx * arc - (dx / len) * an, a.wrist[1] + dy * e + ny * arc - (dy / len) * an],
      deg: lerpAngle(a.deg * D, b.deg * D, e) / D,
      art: k < 0.5 ? a.art : b.art,
    };
  };

  /** pose of a hand after (or during the hold of) segment `seg` at time t */
  function afterSeg(seg: Segment | undefined, side: Side, t: number, bp: number, nodY: number): Resolved {
    if (!seg) return resolve(side, restEp(undefined, side, t, nodY));
    if (t <= seg.te) {
      const ep = contactEp(seg, t, bp);
      const r = resolve(side, ep);
      const tw = twist(seg, t);
      if (tw && ep.mode === 'tip') {
        r.deg += tw;
        r.wrist = wristForTip(arms[side], ep.p, tipVec(side, ep.art), r.deg * D);
      }
      return r;
    }
    const k = clamp((t - seg.te) / seg.rel);
    const from = resolve(side, contactEp(seg, seg.te, bp));
    const to = resolve(side, restEp(seg, side, t, nodY));
    if (k >= 1) return to;
    if (seg.gesture === 'handsUp' || seg.gesture === 'point') return swing(side, from, to, k);
    const dist = Math.hypot(to.wrist[0] - from.wrist[0], to.wrist[1] - from.wrist[1]);
    return blend(from, to, k, Math.min(30, 0.12 * dist), 0);
  }

  function handPose(side: Side, t: number, bp: number, nodY: number): { r: Resolved; wantTip: V2 | null; seg?: Segment } {
    const { i, seg } = segAt(side, t);
    if (!seg) return { r: afterSeg(undefined, side, t, bp, nodY), wantTip: null };
    if (t < seg.tc) {
      const prev = i > 0 ? segs[side][i - 1] : undefined;
      const from = afterSeg(prev, side, seg.rs, bp, nodY);
      const toEp = contactEp(seg, seg.tc, bp);
      const to = resolve(side, toEp);
      const k = (t - seg.rs) / Math.max(1e-6, seg.tc - seg.rs);
      const dist = Math.hypot(to.wrist[0] - from.wrist[0], to.wrist[1] - from.wrist[1]);
      const strike = seg.ev.action === 'padHit' || seg.ev.action === 'cueTap' || seg.ev.action === 'keysPlay';
      const raised = (g?: string) => g === 'handsUp' || g === 'point';
      if (raised(seg.gesture) || raised(prev?.gesture)) return { r: swing(side, from, to, k), wantTip: null, seg };
      const lift = Math.min(60, 0.1 * dist + (strike ? 16 : 5));
      return { r: blend(from, to, k, lift, Math.min(10, dist * 0.05)), wantTip: null, seg };
    }
    const r = afterSeg(seg, side, t, bp, nodY);
    const holding = t <= seg.te && (!!seg.target || seg.gesture === 'headphoneToEar');
    return { r, wantTip: holding ? contactEp(seg, t, bp).p : null, seg };
  }

  const controls = booth.controls;

  // ---------------------------------------------------------------- nod curve
  const nodCurve = (bp: number, beatIndex: number, level: number) => {
    if (level <= 1.5) bp = ((((beatIndex % 2) + 2) % 2) + bp) / 2;
    const down = level >= 2.5 ? 0.35 : 0.45;
    return bp < 1 - down ? 1 - easeOutCubic(bp / (1 - down)) : easeInCubic((bp - (1 - down)) / down);
  };

  const dbg: PerformerDebug = { tips: { L: [0, 0], R: [0, 0] }, wanted: { L: null, R: null }, elbows: { L: [0, 0], R: [0, 0] } };

  // ---------------------------------------------------------------- update
  function update(ctx: FrameContext) {
    const t = ctx.t, dt = ctx.dt;
    resetPose(rig);
    for (const b of Object.keys(rig.rest)) { const s = spriteOf(b); if (s) s.scale.set(1); }

    // groove params, smoothed toward the nod level
    const lvl = ctx.nod as NodLevel;
    const tgt = NOD[lvl] ?? NOD[1];
    const kS = lvl === 0 ? 0.35 : 0.12;
    for (const k of ['deg', 'y', 'roll', 'sh', 'sway', 'root'] as const) st.nod[k] += (tgt[k] - st.nod[k]) * kS;
    const levelF = st.nod.deg / 11 * 3;
    const bi = Math.max(0, ctx.beatIndex), bp = ctx.beatPhase;
    const nc = nodCurve(bp, bi, levelF);
    const ncChest = nodCurve((bp - 0.06 + 1) % 1, bp < 0.06 ? bi - 1 : bi, levelF);
    const swayBeats = lvl === 0 ? 8 : 4;
    const beatsF = bi + bp;
    const swayDeg = st.nod.sway * Math.sin((2 * Math.PI * beatsF) / swayBeats);

    // overlays
    const lean = overlayAmt('leanIn', t);
    const back = overlayAmt('stepBack', t);
    const sec = ctx.section;
    const dropSquash = sec.kind === 'drop' && t - sec.start >= 0 && t - sec.start < spb ? 1 - (t - sec.start) / spb : 0;

    // reach lean + gesture tilt from the schedule
    let leanX = 0, leanY = 0, chestLean = 0, raiseL = 0, raiseR = 0, phonesL = 0, phonesR = 0;
    for (const side of ['L', 'R'] as Side[]) {
      const { seg } = segAt(side, t);
      if (seg && seg.lean > 0) {
        const env = envelope(t, seg.tc, seg.te, Math.max(0.1, seg.tc - seg.rs), seg.rel);
        leanX += seg.leanDir * seg.lean * env * 26;
        leanY += seg.lean * env * 4;
        chestLean += seg.leanDir * seg.lean * env * 4;
      }
      const up = gestureAmount(seg, t, ['handsUp', 'point']);
      const ph = gestureAmount(seg, t, ['headphoneToEar']);
      if (side === 'L') { raiseL = up; phonesL = ph; } else { raiseR = up; phonesR = ph; }
    }
    const raise = Math.max(raiseL, raiseR);

    // root
    const sw = 1 - 0.6 * lean;
    const rootX = (18 / 6) * swayDeg * sw + leanX;
    let rootY = Math.min(10, st.nod.root * nc) + 3 * lean + leanY + 8 * dropSquash - 8 * back;
    rootY = clamp(rootY, -12, 11);
    rig.root.position.set(def.rootPosition[0] + rootX, def.rootPosition[1] + rootY);
    rig.root.scale.set(S0 * (1 - 0.03 * back));

    // chest: sway rotation, nod drop (chest leads), hunch, counter tilt away from a raised arm
    const chest = B.chest;
    chest.rotation = clamp((swayDeg * sw + chestLean - 5 * raiseR + 5 * raiseL) * D, -8 * D, 8 * D);
    chest.position.y += (st.nod.sh * ncChest + 10 * lean + 4 * dropSquash) * 2;
    const cs = spriteOf('chest'); if (cs) cs.scale.y = 1 - 0.04 * dropSquash;

    // neck + head
    const lookAmt = (() => {
      const f0 = faces[Math.max(0, bi - 1)] ?? 'down', f1 = faces[bi] ?? 'down';
      const v = (f: Face) => (f === 'up' || f === 'shout' ? 1 : 0);
      return v(f0) + (v(f1) - v(f0)) * smooth(bp / 0.3);
    })();
    const headDrop = st.nod.y * nc * (0.7 + 0.3 * ctx.energy) + 2 * ctx.kick * (lvl > 0 ? 1 : 0);
    const roll = st.nod.roll * Math.sin(Math.PI * beatsF);
    B.neck.rotation = clamp((-swayDeg * 0.5 * sw + 3 * (phonesR - phonesL)) * D, -20 * D, 20 * D);
    B.head.rotation = clamp((roll + 8 * (phonesR - phonesL) - chest.rotation / D * 0.4) * D, -25 * D, 25 * D);
    B.head.position.y += (headDrop + 10 * lean - 7 * lookAmt - 6 * raise - 8 * Math.max(phonesL, phonesR) + 3 * dropSquash) * 2;

    // shoulders after the body is posed
    const chestM = worldOf(chest, rig.root);
    for (const side of ['L', 'R'] as Side[]) {
      const ua = B[`upperArm_${side}`];
      arms[side].sh = apply(chestM, ua.position.x, ua.position.y);
      arms[side].parentRot = rotOf(chestM);
      arms[side].s = scaleOf(chestM);
    }
    headM = worldOf(B.head, rig.root);

    // hands
    const nodY = 5 * nc;
    for (const side of ['L', 'R'] as Side[]) {
      const { seg: cur } = segAt(side, t);
      exclW[side] = gestureAmount(cur, t, ['headphoneToEar']);
      const { r, wantTip } = handPose(side, t, bp, nodY);
      const arm = arms[side];
      // shoulder raise / shrug toward far targets and on raised arms
      const L = (arm.l1 + arm.l2) * arm.s;
      const raw = Math.hypot(r.wrist[0] - arm.sh[0], r.wrist[1] - arm.sh[1]);
      const far = sstep((raw / L - 0.8) / 0.16);
      const upW = sstep((arm.sh[1] + 40 - r.wrist[1]) / 180) * (1 - exclW[side]);
      const sd: V2 = [Math.sign(r.wrist[0] - arm.sh[0]) * 6 * far, -(8 * far + 14 * upW)];
      const ua = B[`upperArm_${side}`];
      const ld = rot(sd, -arm.parentRot);
      ua.position.set(ua.position.x + ld[0] / arm.s, ua.position.y + ld[1] / arm.s);
      arm.sh = [arm.sh[0] + sd[0], arm.sh[1] + sd[1]];
      const sol = solveN(side, r.wrist[0], r.wrist[1]);
      const deg = clampToFore(r.deg, sol.a2, sol.f);
      const rots = armRotations(arm, sol, deg * D);
      ua.rotation = rots.upper;
      const fb = B[`forearm_${side}`];
      fb.rotation = rots.fore;
      const hb = B[`hand_${side}`];
      hb.rotation = rots.hand;
      // projected (foreshortened) bone lengths: scale the art along the bone, move the child joint
      const fr = rig.rest[`forearm_${side}`], hr = rig.rest[`hand_${side}`];
      fb.position.set(fr.x * sol.u, fr.y * sol.u);
      hb.position.set(hr.x * sol.u * sol.f, hr.y * sol.u * sol.f);
      const us = spriteOf(`upperArm_${side}`), fs = spriteOf(`forearm_${side}`);
      if (us) axisScale(us, arm.rU, sol.u);
      if (fs) axisScale(fs, arm.rF, sol.u * sol.f);
      const hs = spriteOf(`hand_${side}`);
      const at = handArt[side][r.art];
      if (hs && hs.texture !== at.tex) { hs.texture = at.tex; hs.pivot.set(at.pivot[0], at.pivot[1]); }
      dbg.wanted[side] = wantTip;
      dbg.elbows[side] = sol.elbow;
      const hm = worldOf(hb, rig.root);
      dbg.tips[side] = apply(hm, at.tip[0] - at.pivot[0], at.tip[1] - at.pivot[1]);
    }

    // face
    const face = faces[bi] ?? 'down';
    const hsp = spriteOf('head');
    if (hsp && hsp.texture !== headTex[face]) hsp.texture = headTex[face];

    // ---- secondary: scarf chain + hair
    const neckP = apply(worldOf(B.neck, rig.root), 0, 0);
    let acc: V2 = [0, 0];
    if (st.prevNeck) {
      const v: V2 = [(neckP[0] - st.prevNeck[0]) / dt, (neckP[1] - st.prevNeck[1]) / dt];
      acc = [(v[0] - st.prevNeckV[0]) / dt, (v[1] - st.prevNeckV[1]) / dt];
      st.prevNeckV = v;
    }
    st.prevNeck = neckP;
    const kickEdge = ctx.kick > 0.6 && st.prevKick <= 0.6 ? ctx.kick : 0;
    st.prevKick = ctx.kick;
    const gust = sec.kind === 'drop' && t - sec.start < 4 * spb && t >= sec.start ? 1.6 : 1;
    const wind = ctx.wind * gust;
    const energy = ctx.energy;
    const lift = clamp(wind, 0, 1.6);
    const fq = 1.3 + 1.4 * energy;
    let W = B.scarf_0 ? rotOf(worldOf(B.scarf_0, rig.root)) : 0; // world rotation of the parent
    for (let i = 0; i < SCARF.length; i++) {
      const rest = (def.parts[SCARF[i]].restAngle ?? 150) * D;
      // wind lifts the tail toward screen-left (more toward the tip); travelling flutter wave
      const amp = (2 + 3.4 * i) * (0.45 + 0.8 * energy) * (0.4 + 0.6 * lift) * gust;
      const wave = Math.sin(2 * Math.PI * fq * t - 0.85 * i) + 0.35 * Math.sin(2 * Math.PI * 2.3 * fq * t - 1.7 * i + 0.6);
      const target = (DRAPE[i] + lift * (4 + 4 * i)) * D + amp * D * wave;
      const K = 40 - 5 * i, C = 7 - 0.7 * i;
      const th = st.ang[i];
      // neck acceleration swings the chain (the tail resists horizontal moves); lag via lower stiffness down the chain
      const torque = (-acc[0] * Math.sin(th) + acc[1] * Math.cos(th)) * 0.0024 * (1 + i * 0.35);
      st.vel[i] += (K * wrapPi(target - th) - C * st.vel[i] + torque) * dt;
      if (kickEdge) st.vel[i] += kickEdge * (0.9 + 0.45 * i) * (gust > 1 ? 1.6 : 1);
      let a = th + st.vel[i] * dt;
      const lo = DRAPE[i] * D - 4 * D, hi = MAXA[i] * D;
      if (a < lo) { a = lo; if (st.vel[i] < 0) st.vel[i] *= -0.3; }
      if (a > hi) { a = hi; if (st.vel[i] > 0) st.vel[i] *= -0.3; }
      // joint limit of the art (+/-30 deg per joint)
      let r = wrapPi(a - rest - W);
      r = clamp(r, -30 * D, 30 * D);
      W += r;
      st.ang[i] = W + rest;
      B[SCARF[i]].rotation = r;
    }
    // hair lags the head roll
    const hairT = -B.head.rotation * 0.35 + 0.02 * wind * Math.sin(t * 9);
    st.hairV += (-120 * (st.hair - hairT) - 14 * st.hairV) * dt;
    st.hair += st.hairV * dt;
    if (B.hair) B.hair.rotation = clamp(st.hair, -4 * D, 4 * D);
  }

  return { update, reset: resetState, dbg, segs, root: rig.root };
}

export const BOOTH_EDGE = LAYOUT.BOOTH_FAR_Y;
export { Container, Graphics };
