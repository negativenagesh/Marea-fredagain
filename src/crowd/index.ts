/**
 * Crowd module: twelve passengers dancing around the DJ.
 *
 * Determinism: every pose is a closed-form function of ctx.t / beat position
 * and the choreo cue list (cue changes are cross-faded analytically), so the
 * module keeps no simulation state and reset() has nothing to restore.
 */
import { Container, Sprite } from 'pixi.js';
import type { Layers, SceneData, SceneModule } from '../../contracts/modules';
import type { CrowdCue, CrowdState, FrameContext } from '../../contracts/types';
import { LAYOUT } from '../../contracts/rig-spec';
import { buildRig, type AssetLib, type Rig } from '../core/assets';
import { hash01 } from '../core/rng';
import { apply as applyM, worldOf } from '../rig/ik';
import { PERSONAS, type Persona, type Side } from './personas';
import {
  arm, basePose, blendPose, bounce, chat, climb, handsUp, jump, still, sway,
  type Arm, type Kit, type MoveIn, type Pose,
} from './moves';

// ------------------------------------------------------------------ art extras
interface ExtraDef { file: string; pivot: [number, number]; offset?: [number, number]; replaces?: string }
interface CrowdDef {
  scale?: number;
  rootPosition: [number, number];
  layer?: 'crowdBack' | 'crowdFront';
  z?: number;
  parts: Record<string, { file: string; pivot: [number, number]; offset?: [number, number] }>;
  extras?: Record<string, ExtraDef>;
  hints?: { restPose?: Record<string, number | string>; handsUp?: Record<string, number | string> };
  pose?: { angles?: Record<string, number>; swap?: Record<string, string> };
}

/** draw order inside each layer, back -> front (left manifest order, right `z`) */
const DRAW_ORDER = ['crowd04', 'crowd05', 'crowd06', 'crowd02', 'crowd03', 'crowd07', 'crowd12', 'crowd10', 'crowd08', 'crowd09', 'crowd01', 'crowd11'];

const RAD = Math.PI / 180;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const sstep = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const frac = (x: number) => x - Math.floor(x);
const easeOutBack = (x: number) => { const c = 1.4; x -= 1; return 1 + (c + 1) * x * x * x + c * x * x; };

type Face = 'base' | 'closed' | 'shout' | 'open';

interface Person {
  p: Persona;
  rig: Rig;
  def: CrowdDef;
  kit: Kit;
  depth: number;
  lift: number;
  home: [number, number];
  faces: Partial<Record<Face, Sprite>>;
  /** where this person climbs in (beat), or -Infinity if present from the start */
  arriveB: number;
  /** phone sprites held in a hand (kept below the top of the wide frame) */
  phones: Partial<Record<Side, Sprite>>;
  /** edge extra standing outside the frame on this side */
  edge?: Side;
}

// close-up framing: hands of people beside the DJ stay out of this stage-space box,
// and filmed phones stay below the top of the wide frame.
const KEEP = { x0: 700, x1: 1220, y0: 120, y1: 780, margin: 22 };
const PHONE_TOP = 64;

/** Newton steps on one bone angle (radians) to bring `pen()` (>0 = violation) down to 0. */
function relax(bone: Container, pen: () => number, maxDeg: number, iters = 3) {
  const base = bone.rotation;
  for (let it = 0; it < iters; it++) {
    const p0 = pen();
    if (p0 <= 0) return;
    const r0 = bone.rotation;
    bone.rotation = r0 + 2 * RAD;
    const g = (pen() - p0) / 2;
    bone.rotation = r0;
    if (Math.abs(g) < 0.05) return;
    const d = clamp(-p0 / g, -20, 20);
    bone.rotation = base + clamp((r0 - base) / RAD + d, -maxDeg, maxDeg) * RAD;
  }
}

function keepClear(per: Person) {
  const { rig } = per;
  const b = rig.bones;
  for (const s of ['L', 'R'] as Side[]) {
    const ua = b[`upperArm_${s}`], fa = b[`forearm_${s}`], hb = b[`hand_${s}`];
    if (!ua || !fa || !hb) continue;
    const phone = per.phones[s];
    if (phone) {
      const tex = phone.texture, pv = phone.pivot;
      const top = () => {
        const m = worldOf(hb, rig.root);
        let y = 1e9;
        for (const [x, yy] of [[0, 0], [tex.width, 0], [0, tex.height], [tex.width, tex.height]]) y = Math.min(y, applyM(m, x - pv.x, yy - pv.y)[1]);
        return y;
      };
      const pen = () => PHONE_TOP - top();
      relax(ua, pen, 40);
      relax(fa, pen, 40);
    }
    if (per.edge) {
      const out = per.edge === 'L' ? -1 : 1;
      const pen = () => {
        const w = applyM(worldOf(hb, rig.root), 0, 0);
        const e = applyM(worldOf(fa, rig.root), 0, 0);
        const tip = [w[0] + (w[0] - e[0]) * 0.6, w[1]];
        return Math.max(-out * (w[0] - (out < 0 ? -12 : 1932)), -out * (tip[0] - (out < 0 ? -12 : 1932)));
      };
      relax(ua, pen, 60);
      relax(fa, pen, 60);
      continue;
    }
    // only people standing beside the DJ (shoulder outside the box) are pushed out of it
    const sh = applyM(worldOf(ua, rig.root), 0, 0);
    if (sh[0] > KEEP.x0 && sh[0] < KEEP.x1) continue;
    const pen = () => {
      const w = applyM(worldOf(hb, rig.root), 0, 0);
      const e = applyM(worldOf(fa, rig.root), 0, 0);
      let p = -1e9;
      for (const q of [w, [w[0] + (w[0] - e[0]) * 0.4, w[1] + (w[1] - e[1]) * 0.4]]) {
        p = Math.max(p, Math.min(q[0] - KEEP.x0, KEEP.x1 - q[0], q[1] - KEEP.y0, KEEP.y1 - q[1]));
      }
      return p + KEEP.margin;
    };
    relax(ua, pen, 45);
    relax(fa, pen, 50);
  }
}

/** Arm from manifest hint angles (Pixi degrees), side-normalised. */
function hintArm(src: Record<string, number | string> | undefined, s: Side): Arm | undefined {
  if (!src) return undefined;
  const u = src[`upperArm_${s}`], f = src[`forearm_${s}`], h = src[`hand_${s}`];
  if (typeof u !== 'number') return undefined;
  const sg = s === 'L' ? 1 : -1;
  return arm(sg * u, sg * (typeof f === 'number' ? f : 0), sg * (typeof h === 'number' ? h : 0));
}

function makeKit(def: CrowdDef, p: Persona): Kit {
  const h = (k: number) => hash01(k, p.seed + 3);
  const restOf = (s: Side, k: number) => arm(4 + h(k) * 5, -6 - h(k + 1) * 10, 0);
  const rest: Record<Side, Arm> = { L: restOf('L', 1), R: restOf('R', 3) };
  const up: Record<Side, Arm> = {
    L: hintArm(def.hints?.handsUp, 'L') ?? arm(158 + h(5) * 12, 4 + h(6) * 14),
    R: hintArm(def.hints?.handsUp, 'R') ?? arm(158 + h(7) * 12, 4 + h(8) * 14),
  };
  const sigSrc = (def.pose?.angles ?? undefined) as Record<string, number> | undefined;
  let prop: Arm | undefined;
  let sig: Kit['sig'];
  if (p.prop && p.propArm) {
    prop = hintArm(def.hints?.restPose, p.propArm) ?? hintArm(sigSrc, p.propArm);
    if (p.prop === 'phone' && prop) up[p.propArm] = prop;
  }
  // crowd03's signature rest: hand by her face, singing
  const restHint = (['L', 'R'] as Side[]).filter((s) => s !== p.propArm);
  for (const s of restHint) {
    const a = hintArm(def.hints?.restPose, s);
    if (a && Math.abs(a.f) > 60) rest[s] = a;
  }
  if (sigSrc) {
    for (const s of ['R', 'L'] as Side[]) {
      if (s === p.propArm) continue;
      const a = hintArm(sigSrc, s);
      if (a && Math.abs(a.u + a.f) > 90) { sig = { side: s, arm: a }; break; }
    }
  }
  // keep raised arms close to vertical so they neither cross the own head nor bury a neighbour's face
  for (const s of ['L', 'R'] as Side[]) {
    if (s === p.propArm) continue;
    const a = up[s];
    if (a.u + a.f > 182) a.f = 182 - a.u;
    if (a.u < 150) { a.f += (150 - a.u) * 0.5; a.u = 150; }
  }
  return { rest, up, prop, sig };
}

export function createCrowd(): SceneModule {
  const people: Person[] = [];
  let cues: CrowdCue[] = [];
  let cueB: number[] = [];
  let beats: number[] = [];
  let beatLen = 60 / 123;

  /** continuous beat position at time t */
  function beatPos(t: number): number {
    const n = beats.length;
    if (!n) return t / beatLen;
    if (t < beats[0]) return (t - beats[0]) / beatLen;
    if (t >= beats[n - 1]) return n - 1 + (t - beats[n - 1]) / beatLen;
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (beats[mid] <= t) lo = mid; else hi = mid; }
    return lo + (t - beats[lo]) / (beats[lo + 1] - beats[lo]);
  }

  function cueIndexAt(b: number): number {
    let i = -1;
    for (let k = 0; k < cueB.length; k++) { if (cueB[k] <= b) i = k; else break; }
    return Math.max(0, i);
  }

  /** personal state for a cue (individual interpretation of the cue) */
  function personalState(per: Person, ci: number): CrowdState {
    const c = cues[ci];
    const p = per.p;
    const r = hash01(ci, p.seed + 11);
    switch (c.state) {
      case 'chat': return r < p.chatty ? 'chat' : r < p.chatty + 0.3 ? 'sway' : 'still';
      case 'sway': return c.energy < 0.35 && r < p.chatty * 0.45 ? 'chat' : 'sway';
      case 'still': return c.energy < 0.3 && r < p.chatty * 0.35 ? 'chat' : 'still';
      case 'handsUp': return c.energy >= p.handsUpAt ? 'handsUp' : 'bounce';
      case 'bounce': return c.energy >= p.handsUpAt + 0.25 && r < 0.5 ? 'handsUp' : 'bounce';
      default: return c.state;
    }
  }

  function poseFor(per: Person, state: CrowdState, m: MoveIn, prevState: CrowdState | null): Pose {
    switch (state) {
      case 'still': return still(m);
      case 'chat': return chat(m);
      case 'sway': return sway(m);
      case 'bounce': return bounce(m);
      case 'handsUp': {
        const already = prevState === 'handsUp' || prevState === 'jump';
        return handsUp(m, already ? 1 : clamp(m.local / 2, 0, 1));
      }
      case 'jump': return jump(m, m.local);
      case 'climbIn': return climb(m);
      default: return basePose(per.kit);
    }
  }

  function personPose(per: Person, ctx: FrameContext, B: number): { pose: Pose; state: CrowdState } {
    const p = per.p;
    const Bp = B - p.delay;                     // drop ripple / cue lag
    const ci = cueIndexAt(Bp);
    const st = personalState(per, ci);
    const prevSt = ci > 0 ? personalState(per, ci - 1) : null;
    const local = Bp - cueB[ci];
    const sec = ctx.section;
    const build = sec.kind === 'build' ? ctx.sectionPhase : 0;
    const riser = sec.kind === 'build' && sec.end - ctx.t < 8 * beatLen;
    const mk = (cue: CrowdCue, loc: number): MoveIn => ({
      t: ctx.t, b: B - p.phase, local: loc,
      energy: clamp(0.6 * cue.energy + 0.4 * ctx.energy, 0, 1),
      kick: ctx.kick, snare: ctx.snare, build, riser, p, k: per.kit, depth: per.depth, lift: per.lift,
    });
    let pose = poseFor(per, st, mk(cues[ci], local), prevSt);
    // cross-fade from the previous cue
    if (ci > 0 && prevSt !== st) {
      const fade = st === 'jump' ? 0 : prevSt === 'jump' ? 1.5 : st === 'handsUp' ? 0.75 : 1.25;
      if (fade > 0 && local < fade) {
        const prevPose = poseFor(per, prevSt!, mk(cues[ci - 1], Bp - cueB[ci - 1]), ci > 1 ? personalState(per, ci - 2) : null);
        pose = blendPose(prevPose, pose, sstep(local / fade));
      }
    }
    // anticipation: sink + takeoff into an upcoming jump
    const nx = ci + 1;
    if (nx < cues.length && cues[nx].state === 'jump') {
      const x = Bp - cueB[nx];
      if (x >= -1) pose = blendPose(pose, jump(mk(cues[nx], x), x), sstep((x + 1) / 0.35));
    }
    return { pose, state: st };
  }

  function apply(per: Person, ctx: FrameContext, B: number) {
    const { rig, p } = per;
    let { pose, state } = personPose(per, ctx, B);

    // ---- climb in from the hatch
    let hide = 0;
    if (per.arriveB > -Infinity) {
      const a = (B - per.arriveB) / 2.5;
      if (a <= 0) { rig.root.visible = false; return; }
      rig.root.visible = true;
      if (a < 1) {
        hide = (1 - easeOutBack(a)) * 560 * per.depth;
        const reach = 1 - sstep(a / 0.85);
        const lead: Side = hash01(3, p.seed) < 0.5 ? 'L' : 'R';
        pose = { ...pose, L: { ...pose.L }, R: { ...pose.R } };
        pose[lead] = { u: pose[lead].u + (125 - pose[lead].u) * reach, f: pose[lead].f + (25 - pose[lead].f) * reach, h: pose[lead].h };
        pose.headY -= 8 * reach;
        pose.head += (p.neighbour * 4) * reach;
      }
    } else rig.root.visible = true;

    // ---- gaze (per bar, cross-faded at bar starts)
    const gaze = (bar: number) => {
      const r = hash01(bar, p.seed + 77);
      const djDir = per.home[0] < LAYOUT.DJ_ROOT[0] ? 1 : -1;
      if (state === 'chat') return { h: 0, x: 0 };
      if (r < p.lookDJ) return { h: djDir * 4.5, x: djDir * 9 };
      if (r < p.lookDJ + p.lookNb) return { h: p.neighbour * 5, x: p.neighbour * 10 };
      return { h: (hash01(bar, p.seed + 78) - 0.5) * 5, x: 0 };
    };
    const g1 = gaze(ctx.barIndex), g0 = gaze(ctx.barIndex - 1);
    const gk = sstep(ctx.barPhase / 0.18);
    pose.head += g0.h + (g1.h - g0.h) * gk;
    pose.headX += g0.x + (g1.x - g0.x) * gk;

    // ---- wind gust travelling right -> left
    const gx = per.home[0];
    const gust = ctx.wind * Math.pow(0.5 + 0.5 * Math.sin(ctx.t * 0.55 + gx / 380), 3);
    const hair = -0.8 * pose.torso + 3 * gust + 1.2 * Math.sin(ctx.t * 2.3 + p.seed);
    pose.head -= 1.4 * gust;

    // ---- faces
    const bar = ctx.barIndex;
    const sk = ctx.section.kind;
    const e = ctx.crowd.energy;
    let face: Face = p.id === 'crowd03' ? 'open' : 'base';
    const calm = sk === 'breakdown' || sk === 'intro' || sk === 'outro' || state === 'still' || state === 'sway' || state === 'chat';
    if (calm && hash01(bar >> 1, p.seed + 4) < p.bliss) face = p.id === 'crowd03' ? 'base' : 'closed';
    const peak = (state === 'handsUp' || state === 'jump') && e >= 0.8;
    if (peak && hash01(bar, p.seed + 5) < p.shout) face = 'shout';
    if (state === 'jump' && hash01(bar, p.seed + 6) < 0.5 + p.shout * 0.5) face = 'shout';
    if (pose.y < -10) face = 'shout';
    if (face !== 'closed' && face !== 'shout') {
      const slot = ctx.t / (3.1 + hash01(9, p.seed) * 2.2) + hash01(10, p.seed);
      if (frac(slot) < 0.045) face = 'closed';
    }
    for (const [k, s] of Object.entries(per.faces) as [Face, Sprite][]) s.visible = k === face || (!per.faces[face] && k === 'base');

    // ---- write bones
    const b = rig.bones;
    const lift = Math.max(pose.y, -per.lift);
    rig.root.position.set(per.home[0] + pose.x, per.home[1] + lift + hide);
    const set = (name: string, deg: number) => { if (b[name]) b[name].rotation = deg * RAD; };
    set('torso', pose.torso);
    set('chest', pose.chest);
    if (b.chest) b.chest.scale.y = 1 + pose.breathe;
    set('neck', pose.neck);
    set('head', pose.head);
    if (b.head) b.head.position.set(rig.rest.head.x + pose.headX, rig.rest.head.y + pose.headY * 1.6);
    set('hair', hair);
    for (const s of ['L', 'R'] as Side[]) {
      const a = pose[s];
      const sg = s === 'L' ? 1 : -1;
      const u = clamp(a.u, -40, 185);
      const f = clamp(a.f, -165, 120);
      set(`upperArm_${s}`, sg * u);
      set(`forearm_${s}`, sg * f);
      set(`hand_${s}`, sg * clamp(a.h, -45, 45));
    }
    keepClear(per);
  }

  return {
    init(layers: Layers, data: SceneData) {
      const lib: AssetLib = data.assets;
      beats = data.beatmap.beats;
      beatLen = 60 / (data.beatmap.bpm || 123);
      cues = [...data.choreo.crowd].sort((a, b) => a.t - b.t);
      if (!cues.length) cues = [{ t: 0, state: 'sway', energy: 0.5 }];
      cueB = cues.map((c) => beatPos(c.t));
      const climbs = cues.map((c, i) => (c.state === 'climbIn' ? i : -1)).filter((i) => i >= 0);

      const ordered = DRAW_ORDER.map((id) => PERSONAS.find((q) => q.id === id)!).filter(Boolean);
      // edge extras: mirrored re-uses of prop-free rigs, standing just outside the 1920 frame
      // (only seen when the live view is wider/taller than 16:9). Fresh seeds/phases so they
      // never move in sync with their source.
      const edgeOf = (id: string, k: number, x: number, y: number, side: Side) => {
        const base = PERSONAS.find((q) => q.id === id)!;
        const seed = 9001 + k * 4271;
        const h = (n: number) => hash01(n, seed);
        const p: Persona = { ...base, seed, phase: h(1) * 0.3 + (k % 2) * 0.5, delay: 0.1 + h(2) * 0.4, amp: 0.8 + h(3) * 0.4,
          group: 0, climbOrder: 0, prop: undefined, propArm: undefined, neighbour: side === 'L' ? 1 : -1, twoHands: false };
        return { p, edge: { x, y, side } };
      };
      const specs: { p: Persona; edge?: { x: number; y: number; side: Side } }[] = [
        ...ordered.map((p) => ({ p })),
        edgeOf('crowd10', 0, -150, 830, 'L'), edgeOf('crowd07', 1, -40, 860, 'L'),
        edgeOf('crowd04', 2, 1960, 860, 'R'), edgeOf('crowd02', 3, 2070, 830, 'R'),
      ];
      for (const { p, edge } of specs) {
        const rig = buildRig(lib, p.id);
        if (!rig) continue;
        const def = lib.manifest.characters[p.id] as unknown as CrowdDef;
        const scale = def.scale ?? 0.5;
        // faces & props: extra sprites inside the bone they replace
        const faces: Person['faces'] = {};
        const phones: Person['phones'] = {};
        const headSprite = rig.bones.head?.children[0] as Sprite | undefined;
        if (headSprite) faces.base = headSprite;
        for (const [name, ex] of Object.entries(def.extras ?? {})) {
          const bone = ex.replaces ?? name.replace(/_(closed|shout|open|bottle|phone)$/, '');
          const c = rig.bones[bone] as Container | undefined;
          if (!c) continue;
          const s = new Sprite(lib.tex(ex.file));
          s.pivot.set(ex.pivot[0], ex.pivot[1]);
          c.addChild(s);
          if (bone === 'head') {
            const key = name.replace('head_', '') as Face;
            faces[key] = s;
            s.visible = false;
          } else {
            // props stay in hand all the time
            if (/phone/.test(name) && /^hand_[LR]$/.test(bone)) phones[bone.slice(-1) as Side] = s;
            const base = c.children[0];
            if (base && base !== s) base.visible = false;
          }
        }
        // how far the root may rise before the cut-off torso shows above the gear
        const torso = def.parts.torso;
        const tt = torso ? lib.tex(torso.file) : null;
        const below = tt && tt.height > 1 ? (tt.height - torso.pivot[1]) * scale : 120;
        const occl = def.layer === 'crowdFront' ? 1080 : LAYOUT.BOOTH_FAR_Y + 10;
        const lift = clamp(def.rootPosition[1] + below - occl, 0, 46);
        let arriveB = -Infinity;
        if (p.group > 0 && climbs[p.group - 1] !== undefined) arriveB = cueB[climbs[p.group - 1]] + 0.5 + p.climbOrder * 1.6;
        const per: Person = {
          p, rig, def, kit: makeKit(def, p), depth: scale * 2, lift,
          home: [def.rootPosition[0], def.rootPosition[1]], faces, arriveB, phones,
        };
        if (edge) {
          const k = scale * 1.05;
          rig.root.scale.set(-k, k);
          // keep the whole body (rest pose + sway margin) outside the frame
          const lb = rig.root.getLocalBounds();
          const minX = -k * lb.maxX, maxX = -k * lb.minX;
          const x = edge.side === 'L' ? Math.min(edge.x, -28 - maxX) : Math.max(edge.x, 1948 - minX);
          per.home = [x, edge.y];
          per.lift = 0;
          per.edge = edge.side;
          people.push(per);
          layers.crowdBack.addChildAt(rig.root, 0);
          continue;
        }
        people.push(per);
        (def.layer === 'crowdFront' ? layers.crowdFront : layers.crowdBack).addChild(rig.root);
      }
    },
    update(ctx: FrameContext) {
      const B = beatPos(ctx.t);
      for (const per of people) apply(per, ctx, B);
    },
    reset() {
      // stateless: every frame is recomputed from ctx
    },
  };
}
