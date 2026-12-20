/**
 * Engine steam: a fixed-step particle trail entering from off-screen right and streaming left
 * behind the canopy. Seeded; reset() rebuilds the exact t = 0 state (including a pre-rolled trail
 * so the first frame already has steam in it).
 */
import { Container, Sprite, type Texture } from 'pixi.js';
import { SIM_DT } from '../../contracts/modules';
import { rng } from '../core/rng';

interface Puff {
  s: Sprite; live: boolean;
  x: number; y: number; vx: number; vy: number; age: number; life: number;
  size: number; grow: number; rot: number; vr: number; alpha: number;
}

const POOL = 150;
const SPAWN_X = 2520;
const KILL_X = -720;
const PREROLL_STEPS = 600;

export interface SteamParams { energy: number; gust: number; dim: number }

export function createSteam(layer: Container, puffs: { tex: Texture; pivot: [number, number]; scale: number }[], wisps: typeof puffs) {
  const root = new Container();
  root.label = 'steam';
  layer.addChild(root);
  const pool: Puff[] = Array.from({ length: POOL }, () => {
    const s = new Sprite();
    s.visible = false;
    root.addChild(s);
    return { s, live: false, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 1, size: 1, grow: 0, rot: 0, vr: 0, alpha: 0 };
  });
  let rand = rng(0x57ea3);
  let acc = 0;
  let cursor = 0;

  function spawn(gust: number) {
    let p: Puff | null = null;
    for (let k = 0; k < POOL; k++) {
      const q = pool[(cursor + k) % POOL];
      if (!q.live) { p = q; cursor = (cursor + k + 1) % POOL; break; }
    }
    // draw the random numbers even when the pool is full so the sequence never depends on it
    const r = [rand(), rand(), rand(), rand(), rand(), rand(), rand(), rand()];
    if (!p || !puffs.length) return;
    const wisp = wisps.length > 0 && r[0] < 0.28;
    const set = wisp ? wisps : puffs;
    const def = set[Math.floor(r[1] * set.length) % set.length];
    p.live = true;
    p.s.texture = def.tex;
    p.s.pivot.set(def.pivot[0], def.pivot[1]);
    p.x = SPAWN_X + r[2] * 160;
    p.y = 320 + (r[3] - 0.5) * 100 + (wisp ? 50 * (r[4] - 0.5) : 0);
    p.vx = -(300 + 170 * r[4]) * (wisp ? 1.15 : 1);
    p.vy = -(6 + 16 * r[5]);
    p.age = 0;
    p.life = 7.5 + 3 * r[6];
    p.size = def.scale * (wisp ? 0.85 : 0.6 + 0.4 * r[6]) * (1 + 0.35 * gust);
    p.grow = 0.07 + 0.07 * r[7];
    p.rot = (r[5] - 0.5) * 0.5;
    p.vr = (r[7] - 0.5) * 0.12;
    p.alpha = (wisp ? 0.36 : 0.42) * (0.75 + 0.25 * r[3]);
  }

  function step(q: SteamParams) {
    const dt = SIM_DT;
    const speed = (0.7 + 0.75 * q.energy) * (1 + 0.6 * q.gust);
    acc += (2.6 + 4.4 * q.energy) * (1 + 1.1 * q.gust) * dt;
    while (acc >= 1) { acc -= 1; spawn(q.gust); }
    for (const p of pool) {
      if (!p.live) continue;
      p.age += dt;
      p.x += p.vx * speed * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.x < KILL_X || p.age >= p.life) { p.live = false; p.s.visible = false; continue; }
      const k = p.age / p.life;
      const fade = Math.min(1, p.age / 0.5) * (1 - k) ** 2.2;
      const sc = p.size * (1 + p.grow * p.age);
      p.s.visible = true;
      p.s.position.set(p.x, p.y);
      p.s.scale.set(sc);
      p.s.rotation = p.rot;
      p.s.alpha = p.alpha * fade * q.dim;
    }
  }

  function reset() {
    rand = rng(0x57ea3);
    acc = 0; cursor = 0;
    for (const p of pool) { p.live = false; p.s.visible = false; }
    const pre: SteamParams = { energy: 0.5, gust: 0, dim: 1 };
    for (let i = 0; i < PREROLL_STEPS; i++) step(pre);
  }
  reset();
  return { root, step, reset };
}
