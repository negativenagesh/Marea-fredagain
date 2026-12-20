/**
 * MODULE CONTRACT — how feature folders plug into src/scene/scene.ts.
 *
 * Simulation model (determinism):
 *  - The scene advances in fixed steps of SIM_DT (1/60 s). Each step calls
 *    module.update(ctx) with ctx.t = k * SIM_DT and ctx.dt = SIM_DT.
 *  - renderAt(t) steps from the last simulated time up to floor(t / SIM_DT).
 *    If t goes backwards, every module's reset() is called and the sim replays from 0.
 *  - Modules may keep state (springs, particles) but it must depend only on the
 *    sequence of ctx values. Use src/core/rng.ts (seeded) — never Math.random,
 *    Date.now, performance.now or requestAnimationFrame timing.
 *  - Video export renders at 30 fps (t = n / 30), i.e. every 2nd sim step.
 */
import type { Container } from 'pixi.js';
import type { Beatmap, Choreo, FrameContext } from './types';
import type { CameraState, LayerName } from './rig-spec';
import type { AssetLib } from '../src/core/assets';

export const SIM_DT = 1 / 60;

export type Layers = Record<LayerName, Container>;

export interface SceneData {
  beatmap: Beatmap;
  choreo: Choreo;
  assets: AssetLib;
}

export interface SceneModule {
  /** Build display objects into the given layers. Called once. */
  init(layers: Layers, data: SceneData): Promise<void> | void;
  /** One fixed simulation step; also update display objects to match. */
  update(ctx: FrameContext): void;
  /** Return to the state before the first update (t = 0). */
  reset(): void;
}

export interface CameraModule extends SceneModule {
  /** Camera for the latest updated step. Scene applies it to the world. */
  camera(): CameraState;
}

/**
 * Exports each feature folder must provide (stubs exist from Phase 0):
 *   src/stage/index.ts  -> createWorld(): SceneModule      layers: sky, starsFar, planets, starsNear, steam, viaduct, train, fx
 *                          createCamera(): CameraModule    (camera + shake + fisheye/post on the world container)
 *   src/anim/index.ts   -> createPerformer(): SceneModule  layers: dj, booth   (DJ rig + gear moving parts)
 *   src/crowd/index.ts  -> createCrowd(): SceneModule      layers: crowdBack, crowdFront
 */
