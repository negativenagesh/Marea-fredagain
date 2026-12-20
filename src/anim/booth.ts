/**
 * Booth: base, lit overlays, moving parts (layer `booth`) and front props (layer `boothFront`).
 * Driven by the control-state model and the audio envelopes.
 */
import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { KNOB_SWEEP, TARGET_KIND } from '../../contracts/rig-spec';
import type { Layers, SceneData } from '../../contracts/modules';
import type { FrameContext, LightCue } from '../../contracts/types';
import { gearParts, gearProps, type GearPart, type GearProp, type V2 } from '../rig/defs';
import { hash01 } from '../core/rng';
import type { ControlModel } from './controls';
import { clamp, lastIndexAtOrBefore } from './util';

interface PartView { name: string; def: GearPart; kind: string; holder: Container; sprite: Sprite; lit?: Sprite; variants?: Sprite[]; variantIdx?: number[] }

export interface Booth {
  update(ctx: FrameContext): void;
  reset(): void;
  /** stage point where a hand's contact tip goes for `target` at time t */
  contact(target: string, t: number, side: 'L' | 'R'): V2;
  part(target: string): GearPart | undefined;
  controls: ControlModel;
}

const hexToNum = (h: string) => parseInt(h.replace('#', ''), 16);

export function buildBooth(layers: Layers, data: SceneData, controls: ControlModel, spb: number): Booth {
  const lib = data.assets;
  const parts = gearParts(lib);
  const props = gearProps(lib);
  const S = 0.5;
  const mk = (file: string, pivot: V2, scale = S) => {
    const s = new Sprite(lib.tex(file));
    s.pivot.set(pivot[0], pivot[1]);
    s.scale.set(scale);
    return s;
  };

  // 1. base
  const baseDef = props.booth_base;
  if (baseDef) {
    const b = mk(baseDef.file, baseDef.pivot, baseDef.scale ?? S);
    b.position.set(baseDef.position[0], baseDef.position[1]);
    layers.booth.addChild(b);
  } else if (lib.manifest.booth?.base) {
    const b = new Sprite(lib.tex(lib.manifest.booth.base));
    b.scale.set(S); b.position.set(-200, 730);
    layers.booth.addChild(b);
  }

  // 2. lit overlays
  interface Lit { name: string; def: GearProp; s: Sprite; mask?: Graphics; h: number }
  const lits: Lit[] = [];
  for (const [name, def] of Object.entries(props)) {
    if (name === 'booth_base' || def.layer !== 'booth') continue;
    const s = mk(def.file, def.pivot, def.scale ?? S);
    s.position.set(def.position[0], def.position[1]);
    s.blendMode = 'add';
    s.alpha = 0;
    layers.booth.addChild(s);
    const l: Lit = { name, def, s, h: hash01(lits.length, 77) };
    if (def.axis) {
      l.mask = new Graphics();
      layers.booth.addChild(l.mask);
      s.mask = l.mask;
    }
    lits.push(l);
  }

  // 3. moving parts in manifest order
  const views: PartView[] = [];
  const byName: Record<string, PartView> = {};
  for (const [name, def] of Object.entries(parts)) {
    const kind = TARGET_KIND(name);
    const holder = new Container();
    holder.position.set(def.position[0], def.position[1]);
    const sprite = mk(def.file, def.pivot, def.scale ?? S);
    holder.addChild(sprite);
    const v: PartView = { name, def, kind, holder, sprite };
    if (kind === 'jog') holder.scale.y = def.squashY ?? 0.5;
    if (kind === 'jog') { sprite.scale.set(S); }
    if (def.on) {
      v.lit = mk(def.on, def.pivot, def.scale ?? S);
      v.lit.alpha = 0;
      holder.addChild(v.lit);
    }
    if (def.variants) {
      v.variants = []; v.variantIdx = [];
      for (const [vn, file] of Object.entries(def.variants)) {
        const vs = mk(file, def.pivot, def.scale ?? S);
        vs.visible = false;
        holder.addChild(vs);
        v.variants.push(vs);
        v.variantIdx.push(Number(vn.replace('down', '')) - 1);
      }
    }
    layers.booth.addChild(holder);
    views.push(v);
    byName[name] = v;
  }

  // 4. front props
  for (const [, def] of Object.entries(props)) {
    if (def.layer !== 'boothFront') continue;
    const s = mk(def.file, def.pivot, def.scale ?? S);
    s.position.set(def.position[0], def.position[1]);
    layers.boothFront.addChild(s);
  }

  // light cues
  const ledCues = data.choreo.lights.filter((c) => c.kind === 'boothLeds');
  const ledT = ledCues.map((c) => c.t);
  const black = data.choreo.lights.filter((c) => c.kind === 'blackout');
  const blackT = black.map((c) => c.t);
  const cueAt = (arr: LightCue[], ts: number[], t: number) => { const i = lastIndexAtOrBefore(ts, t); return i < 0 ? null : arr[i]; };

  const OMEGA = (33.333 / 60) * 2 * Math.PI; // rad/s at pitch centre
  const jogAngle = { deckL: 0, deckR: 0 };

  const faderPos = (def: GearPart, v: number): V2 => {
    const d = def.travelDir ?? [0, 1], tr = def.travel ?? 0;
    return [def.position[0] + d[0] * tr * v, def.position[1] + d[1] * tr * v];
  };

  function contact(target: string, t: number, side: 'L' | 'R'): V2 {
    const def = parts[target];
    if (!def) return [960, 840];
    const kind = TARGET_KIND(target);
    if (kind === 'fader' || kind === 'xfader') {
      const p = faderPos(def, controls.value(target, t));
      return [p[0], p[1] + 3];
    }
    if (kind === 'jog') {
      const r = def.radius ?? 60, sq = def.squashY ?? 0.5;
      // touch the rim on the DJ's side, toward his body; nudges slide the hand along the rim
      const deck = target.startsWith('deckL') ? 'deckL' : 'deckR';
      const base = deck === 'deckL' ? -0.9 : Math.PI + 0.9;
      const a = base + 0.35 * Math.sin(controls.nudge(deck, t));
      return [def.position[0] + Math.cos(a) * r * 0.82, def.position[1] + Math.sin(a) * r * 0.82 * sq];
    }
    if (kind === 'keys') {
      const k = controls.lastKey(t + 1e-3);
      const kp = def.keyPositions;
      if (kp && kp.length) return kp[k >= 0 ? k : 5];
      return def.position;
    }
    void side;
    return [def.position[0], def.position[1]];
  }

  return {
    controls,
    part: (t) => parts[t],
    contact,
    reset() { jogAngle.deckL = 0; jogAngle.deckR = 0; },
    update(ctx) {
      const t = ctx.t;
      // ---- moving parts
      for (const v of views) {
        const { kind, def, name } = v;
        if (kind === 'knob') v.sprite.rotation = (controls.value(name, t) - 0.5) * 2 * KNOB_SWEEP;
        else if (kind === 'fader' || kind === 'xfader') { const p = faderPos(def, controls.value(name, t)); v.holder.position.set(p[0], p[1]); }
        else if (kind === 'button' || kind === 'pad') {
          let a = controls.lit(name, t);
          if (name.endsWith('.play')) {
            const deck = name.startsWith('deckL') ? 'deckL' : 'deckR';
            if (t >= controls.playStart(deck)) a = Math.max(a, 0.75 + 0.25 * ctx.kick);
          }
          if (v.lit) v.lit.alpha = a;
          const press = a > 0.9 ? 1 : 0;
          v.holder.position.set(def.position[0], def.position[1] + press * 1.5);
        } else if (kind === 'keys' && v.variants) {
          const k = controls.key(t);
          v.sprite.visible = true;
          v.variants.forEach((s, i) => (s.visible = v.variantIdx![i] === k));
          if (k >= 0) v.sprite.visible = false;
        } else if (kind === 'jog') {
          const deck = name.startsWith('deckL') ? 'deckL' : 'deckR';
          if (t >= controls.playStart(deck)) {
            const pitch = controls.value(`${deck}.pitch`, t);
            jogAngle[deck] += OMEGA * (1 + (0.5 - pitch) * 0.16) * ctx.dt;
          }
          v.sprite.rotation = jogAngle[deck] + controls.nudge(deck, t);
        }
      }
      // ---- lights
      const led = cueAt(ledCues, ledT, t);
      const bo = cueAt(black, blackT, t);
      const dark = bo && t < bo.t + bo.duration ? 0.12 : 1;
      const lvl = Number(led?.params?.level ?? 0.4);
      const mode = String(led?.params?.mode ?? 'steady');
      const cue = led?.params?.color ? hexToNum(String(led.params.color)) : 0xffffff;
      const bp = ctx.beatPhase;
      const strobe = mode === 'strobe' ? (Math.floor(bp * 4) % 2 === 0 ? 1 : 0.15) : 1;
      const pulse = mode === 'pulse' ? 0.55 + 0.45 * Math.max(ctx.kick, 1 - bp) : 1;
      const e = ctx.env;
      const ch = [
        e.low * controls.value('mixer.ch1.fader', t),
        e.mid * controls.value('mixer.ch2.fader', t) * (t >= controls.playStart('deckR') ? 1 : 0.1),
        e.high * controls.value('mixer.ch3.fader', t),
        e.mid * 0.5 * controls.value('mixer.ch4.fader', t),
        e.overall * controls.value('mixer.master', t) * 1.1,
      ];
      for (const l of lits) {
        const n = l.name;
        let a: number;
        if (n.startsWith('vu_')) {
          const idx = n === 'vu_master' ? 4 : Number(n.slice(5)) - 1;
          const level = clamp(ch[idx] * 1.25 + 0.15 * ctx.kick);
          const segs = l.def.segments ?? 10;
          const q = Math.ceil(level * segs) / segs;
          const [z, p] = l.def.axis!;
          const ex = z[0] + (p[0] - z[0]) * q, ey = z[1] + (p[1] - z[1]) * q;
          const dx = p[0] - z[0], dy = p[1] - z[1], len = Math.hypot(dx, dy) || 1;
          const nx = (-dy / len) * 14, ny = (dx / len) * 14;
          // extend past the zero end a little so the first segment is not clipped
          const bx = z[0] - (dx / len) * 6, by = z[1] - (dy / len) * 6;
          l.mask!.clear().poly([bx + nx, by + ny, ex + nx, ey + ny, ex - nx, ey - ny, bx - nx, by - ny]).fill(0xffffff);
          a = q > 0 ? 1 : 0;
          a *= dark < 1 ? 0.4 : 1;
        } else if (n.startsWith('ring_')) {
          const deck = n.endsWith('deckL') ? 'deckL' : 'deckR';
          a = t >= controls.playStart(deck) ? 0.35 + 0.5 * (deck === 'deckL' ? ch[0] : ch[1]) + 0.25 * ctx.kick : 0.15;
          a *= dark;
        } else if (n.startsWith('screen_')) {
          a = (0.55 + 0.35 * e.overall + 0.1 * Math.sin(t * 3 + l.h * 6)) * (dark < 1 ? 0.5 : 1);
        } else {
          // LEDs: cue level, per-LED variation, kick/hats sparkle
          const flick = hash01(Math.floor(t * 8) + l.h * 1e4, 3);
          const groupLevel = n.startsWith('led_mixer') ? 0.5 + 0.5 * e.mid : n.startsWith('led_fx') ? controls.value('mixer.fx.level', t) * 1.4 : 0.6 + 0.4 * e.high;
          a = clamp(lvl * 1.4 * pulse * strobe * groupLevel * (0.6 + 0.4 * (flick > 0.35 ? 1 : 0.3)) + 0.2 * ctx.hats * l.h);
          a *= dark;
          l.s.tint = mode === 'steady' && lvl < 0.3 ? cue : 0xffffff;
        }
        l.s.alpha = a;
      }
    },
  };
}

export const EMPTY = Texture.EMPTY;
