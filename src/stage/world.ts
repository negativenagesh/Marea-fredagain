/**
 * World: places every manifest layer, then drives parallax, travel (stars, viaduct, planet drift),
 * the tube lights, the far train's window sequencer, star streaks and steam from the shared rig.
 */
import { Container, Sprite, type Texture } from 'pixi.js';
import type { Layers, SceneData } from '../../contracts/modules';
import type { FrameContext } from '../../contracts/types';
import type { CameraState, LayerName } from '../../contracts/rig-spec';
import { clamp, hash01 } from '../core/rng';
import { N_TUBES, N_WINDOWS, type LightState } from './lights';
import { createSteam } from './steam';
import { toHex, mixRGB, parseColor, TAU, type Grid, type RGB } from './util';

export interface WorldPart {
  file: string; layer: string; position: [number, number]; pivot: [number, number]; scale: number; size: [number, number];
  parallax?: number; tile?: boolean; blend?: string; z?: number; visible?: boolean; sprite?: boolean; screenSpace?: boolean;
  group?: string; step?: number; tube?: number; kind?: string; frame?: number; frames?: number; tint?: string; alpha?: number;
}

/** A placed object whose position follows the camera by (1 - parallax). */
interface Placed { o: Container; bx: number; by: number; p: number; dx: number; dy: number }

const STAR_TILE = 2600;
const N_STREAKS = 34;
const N_FRONT_STREAKS = 5;

export function createWorldView(layers: Layers, data: SceneData, grid: Grid) {
  const lib = data.assets;
  const parts = (lib.manifest.world ?? {}) as unknown as Record<string, WorldPart>;
  const placed: Placed[] = [];
  const byName: Record<string, Placed> = {};
  const tex = (name: string): Texture | null => (parts[name] ? lib.tex(parts[name].file) : null);

  const place = (name: string, e: WorldPart, parent: Container): Placed => {
    const s = new Sprite(lib.tex(e.file));
    s.label = name;
    s.pivot.set(e.pivot[0], e.pivot[1]);
    s.scale.set(e.scale);
    s.position.set(e.position[0], e.position[1]);
    if (e.blend === 'add') s.blendMode = 'add';
    if (e.alpha != null) s.alpha = e.alpha;
    if (e.tint) s.tint = e.tint;
    if (e.visible === false) s.visible = false;
    parent.addChild(s);
    const pl = { o: s, bx: e.position[0], by: e.position[1], p: e.parallax ?? 1, dx: 0, dy: 0 };
    placed.push(pl);
    byName[name] = pl;
    return pl;
  };

  // ---- build everything in manifest order (already sorted by layer, then z)
  interface Strip { root: Container; a: Sprite; b: Sprite; pl: Placed; tileW: number; baseScale: number; scroll: number }
  const strips: Record<string, Strip> = {};
  const steamDefs: { tex: Texture; pivot: [number, number]; scale: number }[] = [];
  const wispDefs: typeof steamDefs = [];
  const viaduct: Sprite[] = [];
  const windows: Sprite[] = new Array(N_WINDOWS);
  const tubeBody: Placed[] = [], tubeCore: Placed[] = [], tubeGlow: Placed[] = [];
  const farTrain: Placed[] = [];

  for (const [name, e] of Object.entries(parts)) {
    if (e.screenSpace) continue;                                   // vignette, grain: lens.ts
    const layer = layers[e.layer as LayerName];
    if (!layer) continue;
    if (e.sprite) {                                                // steam particle sprites
      (name.includes('wisp') ? wispDefs : steamDefs).push({ tex: lib.tex(e.file), pivot: e.pivot, scale: e.scale });
      continue;
    }
    if (name === 'star_streak') continue;                          // spawned below
    if (e.tile) {
      // two copies side by side; positions are set every step (scroll + streak stretch)
      const root = new Container();
      root.label = name;
      layer.addChild(root);
      const mk = () => { const s = new Sprite(lib.tex(e.file)); s.scale.set(e.scale); root.addChild(s); return s; };
      const pl: Placed = { o: root, bx: 0, by: e.position[1], p: e.parallax ?? 0, dx: 0, dy: 0 };
      placed.push(pl);
      strips[name] = { root, a: mk(), b: mk(), pl, tileW: e.size[0] * e.scale, baseScale: e.scale, scroll: 0 };
      continue;
    }
    const pl = place(name, e, layer);
    if (e.group === 'viaduct') viaduct[e.frame ?? 0] = pl.o as Sprite;
    else if (e.group === 'win') { windows[e.step ?? 0] = pl.o as Sprite; farTrain.push(pl); }
    else if (name === 'train_far' || name === 'tail_lamp') farTrain.push(pl);
    else if (e.group === 'tube') {
      const i = e.tube ?? 0;
      (name.endsWith('body') ? tubeBody : name.endsWith('core') ? tubeCore : tubeGlow)[i] = pl;
    }
  }
  const planetParts = ['planet_glow', 'ring_back', 'planet', 'ring_front'].map((n) => byName[n]).filter(Boolean);
  const moons = ['moon_a', 'moon_b'].map((n) => byName[n]).filter(Boolean);
  const planetGlow = byName.planet_glow?.o as Sprite | undefined;
  const planetAlpha = parts.planet_glow?.alpha ?? 0.55;
  const hatchGlow = byName.hatch_glow?.o as Sprite | undefined;
  const tailLamp = byName.tail_lamp?.o as Sprite | undefined;
  const glowScale = tubeGlow.map((g) => (g ? g.o.scale.x : 2));

  // ---- steam (behind viaduct and train)
  const steam = createSteam(layers.steam, steamDefs, wispDefs);
  const steamPl: Placed = { o: steam.root, bx: 0, by: 0, p: parts.steam_0?.parallax ?? 0.5, dx: 0, dy: 0 };
  placed.push(steamPl);

  // ---- star streaks: additive sprites, positions are a pure function of time
  const streakTex = tex('star_streak');
  const streakPivot = parts.star_streak?.pivot ?? [470, 12];
  interface Streak { s: Sprite; y: number; speed: number; phase: number; len: number; thr: number; a: number }
  const mkStreaks = (n: number, parent: Container, seed: number, y0: number, y1: number): Streak[] =>
    streakTex ? Array.from({ length: n }, (_, i) => {
      const s = new Sprite(streakTex);
      s.pivot.set(streakPivot[0], streakPivot[1]);
      s.blendMode = 'add';
      s.visible = false;
      parent.addChild(s);
      return {
        s, y: y0 + (y1 - y0) * hash01(i, seed), speed: 1300 + 2100 * hash01(i, seed + 1), phase: hash01(i, seed + 2),
        len: 0.45 + 1.1 * hash01(i, seed + 3), thr: (i / n) * 0.85, a: 0.45 + 0.5 * hash01(i, seed + 4),
      };
    }) : [];
  const streakRoot = new Container();
  streakRoot.label = 'streaks';
  layers.starsNear.addChild(streakRoot);
  const streakPl: Placed = { o: streakRoot, bx: 0, by: 0, p: 0.1, dx: 0, dy: 0 };
  placed.push(streakPl);
  const streaks = mkStreaks(N_STREAKS, streakRoot, 301, -400, 620);

  // ---- fx: light spilling from the tubes onto the people, a booth wash, a few near streaks
  const washes: Sprite[] = [];
  for (let i = 0; i < N_TUBES; i++) {
    const g = parts[`tube_${i}_glow`];
    if (!g) continue;
    const s = new Sprite(lib.tex(g.file));
    s.label = `wash_${i}`;
    s.pivot.set(g.pivot[0], g.pivot[1]);
    s.position.set(g.position[0], 470);
    s.scale.set(g.scale * 2.5, g.scale * 1.7);
    s.blendMode = 'add';
    s.alpha = 0;
    layers.fx.addChild(s);
    washes[i] = s;
  }
  const softTex = tex('planet_glow');
  let boothWash: Sprite | null = null;
  if (softTex) {
    boothWash = new Sprite(softTex);
    boothWash.label = 'booth_wash';
    boothWash.anchor.set(0.5);
    boothWash.position.set(960, 1010);
    boothWash.scale.set(5.6, 1.5);
    boothWash.blendMode = 'add';
    boothWash.alpha = 0;
    layers.fx.addChild(boothWash);
  }
  const frontStreaks = mkStreaks(N_FRONT_STREAKS, layers.fx, 977, -60, 250);

  // ---- travel state (accumulated in fixed steps; reset() restores t = 0)
  let scrollFar = 0, scrollNear = 0;

  function layoutStrip(st: Strip, scroll: number, stretch: number) {
    // content coordinate u (period tileW) maps to x = 960 + (u - scroll - tileW / 2) * stretch
    const m = ((scroll % st.tileW) + st.tileW) % st.tileW;
    const x0 = 960 - (m + st.tileW / 2) * stretch;
    st.a.scale.x = st.b.scale.x = st.baseScale * stretch;
    st.a.x = x0;
    st.b.x = x0 + st.tileW * stretch;
  }

  function moveStreaks(list: Streak[], t: number, amount: number, alphaMul: number, minAmount: number) {
    const span = 3600;
    for (const k of list) {
      const a = clamp((amount - Math.max(k.thr, minAmount)) * 4) * k.a * alphaMul;
      if (a <= 0.004) { k.s.visible = false; continue; }
      const d = (t * k.speed + k.phase * span) % span;
      k.s.visible = true;
      k.s.alpha = a;
      // texture has its bright head on the right; flip so the tail trails to the right of a left-moving head
      k.s.scale.set(-k.len * (0.5 + 1.1 * amount), 1 + 0.6 * amount);
      k.s.position.set(2700 - d, k.y);
    }
  }

  function update(ctx: FrameContext, cam: CameraState, L: LightState) {
    const t = ctx.t, dt = ctx.dt;
    const pos = grid.beatPos(t);
    const dim = 1 - L.blackout;

    // ---- stars: far slow, near faster, both much faster and stretched while streaking
    scrollFar += (5 + 70 * L.streak) * dt;
    scrollNear += (14 + 520 * L.streak) * dt;
    if (strips.stars_far) layoutStrip(strips.stars_far, scrollFar, 1 + 0.5 * L.streak);
    if (strips.stars_near) {
      layoutStrip(strips.stars_near, scrollNear, 1 + 2.6 * L.streak);
      strips.stars_near.root.alpha = 1 - 0.25 * L.streak;
    }
    moveStreaks(streaks, t, L.streak, 0.85, 0);
    moveStreaks(frontStreaks, t, L.streak, 0.3, 0.6);

    // ---- planet and moons: very slow drift to screen-left, tiny float
    for (const p of planetParts) { p.dx = -0.22 * t; p.dy = 2.5 * Math.sin(t * 0.11); }
    moons.forEach((m, i) => { m.dx = -(0.3 + 0.12 * i) * t; m.dy = 2 * Math.sin(t * 0.09 + 1.3 * i); });
    if (planetGlow) {
      planetGlow.tint = toHex(L.planet);
      planetGlow.alpha = clamp(planetAlpha * L.planetGain);
      planetGlow.scale.set((parts.planet_glow?.scale ?? 2) * (1 + 0.04 * (L.planetGain - 0.85)));
    }

    // ---- viaduct flipbook: one pier spacing every two beats, neighbouring frames cross-faded
    const n = viaduct.length;
    if (n) {
      const ph = (((pos / 2) % 1) + 1) % 1 * n;
      const a = Math.floor(ph) % n, b = (a + 1) % n, f = ph - Math.floor(ph);
      for (let i = 0; i < n; i++) viaduct[i].visible = false;
      // the sprite lower in the stack is opaque, the upper one carries the blend weight
      const lo = Math.min(a, b), hi = Math.max(a, b);
      viaduct[lo].visible = true; viaduct[lo].alpha = 1;
      viaduct[hi].visible = true; viaduct[hi].alpha = hi === b ? f : 1 - f;
    }

    // ---- far train: rail-joint bob on the beat, windows, tail lamp
    const bob = 1.1 * Math.sin(pos * TAU) * (0.5 + 0.5 * ctx.energy) + 0.7 * Math.sin(pos * TAU * 0.5 + 1);
    for (const p of farTrain) p.dy = bob;
    const tint = toHex(L.windowTint);
    for (let i = 0; i < N_WINDOWS; i++) {
      const w = windows[i];
      if (!w) continue;
      const v = L.windows[i];
      w.visible = v > 0.004;
      w.alpha = clamp(v);
      w.tint = tint;
    }
    if (tailLamp) tailLamp.alpha = clamp(L.tail);

    // ---- tubes: hang from the canopy, lean a little with the wind, core / glow follow the desk
    for (let i = 0; i < N_TUBES; i++) {
      const lvl = L.tubes[i] ?? 0;
      const sway = 0.008 * ctx.wind + 0.0045 * Math.sin(t * 1.3 + i * 1.9) + 0.002 * Math.sin(t * 3.7 + i);
      const body = tubeBody[i], core = tubeCore[i], glow = tubeGlow[i];
      if (body) body.o.rotation = sway;
      if (core) { core.o.rotation = sway; core.o.alpha = clamp(Math.pow(lvl, 0.75)); core.o.visible = lvl > 0.004; }
      if (glow && body) {
        const d = glow.by - body.by;                                // glow centre below the tube top
        glow.dx = -Math.sin(sway) * d;
        glow.dy = Math.cos(sway) * d - d;
        glow.o.rotation = sway;
        glow.o.alpha = clamp(lvl);
        glow.o.visible = lvl > 0.004;
        glow.o.scale.set(glowScale[i] * (0.9 + 0.25 * lvl + 0.1 * L.pulse * lvl));
      }
      if (washes[i]) { washes[i].alpha = 0.1 * lvl; washes[i].visible = lvl > 0.01; }
    }

    // ---- hatch and booth wash
    if (hatchGlow) { hatchGlow.alpha = L.hatch; hatchGlow.scale.set((parts.hatch_glow?.scale ?? 2) * (0.96 + 0.08 * L.hatch)); }
    if (boothWash) {
      boothWash.visible = L.booth > 0.01;
      boothWash.alpha = 0.2 * L.booth;
      boothWash.tint = toHex(L.boothColor);
    }

    // ---- steam: density and speed by energy, a gust for two bars after every drop lands
    const sinceDrop = ctx.section.kind === 'drop' ? t - ctx.section.start : 1e9;
    const gust = clamp(1 - sinceDrop / (8 * grid.spb)) ** 0.7;
    steam.step({ energy: ctx.energy, gust, dim: 0.35 + 0.65 * dim });
    steam.root.tint = toHex(mixRGB([1, 1, 1] as RGB, WARM, 0.25 * (L.tubes[2] + L.tubes[3]) * 0.5));

    // ---- parallax: a part with parallax p follows p of the camera move away from the wide shot
    const cx = cam.x - 960, cy = cam.y - 540;
    for (const p of placed) p.o.position.set(p.bx + p.dx + (1 - p.p) * cx, p.by + p.dy + (1 - p.p) * cy);
  }

  function reset() {
    scrollFar = 0; scrollNear = 0;
    steam.reset();
  }

  return { update, reset };
}

const WARM = parseColor('#ffb48a', [1, 0.7, 0.55]);
