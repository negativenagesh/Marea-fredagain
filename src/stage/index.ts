/**
 * Stage: world, lights, steam, camera and lens for Starline Sleeper.
 *
 * createWorld() and createCamera() share one rig per scene (keyed by the SceneData object) so the
 * world can read the camera of the same step for parallax, and the lens can read the lighting.
 * The scene updates the world before the camera; whichever runs first advances the rig.
 */
import type { CameraModule, Layers, SceneData, SceneModule } from '../../contracts/modules';
import type { FrameContext } from '../../contracts/types';
import { SHOTS, type CameraState } from '../../contracts/rig-spec';
import { clamp } from '../core/rng';
import { createCameraRig, LENS_K, type CameraOut } from './camera';
import { createLights, type LightState } from './lights';
import { createLens } from './lens';
import { createWorldView, type WorldPart } from './world';
import { createGrid, parseColor } from './util';

interface Rig {
  /** Advance lights + camera to ctx (idempotent within a step). */
  step(ctx: FrameContext): void;
  reset(): void;
  cam: CameraOut;
  lights: LightState;
  grid: ReturnType<typeof createGrid>;
}

const rigs = new WeakMap<SceneData, Rig>();

function rigFor(data: SceneData): Rig {
  let rig = rigs.get(data);
  if (rig) return rig;
  const grid = createGrid(data.beatmap);
  const parts = (data.assets.manifest.world ?? {}) as unknown as Record<string, WorldPart>;
  const lights = createLights(data.beatmap, data.choreo, grid, parseColor(parts.planet_glow?.tint, [0.35, 0.42, 1]));
  const camera = createCameraRig(data.beatmap, data.choreo, grid);
  let last = -1;
  const r: Rig = {
    grid,
    cam: { cam: { ...SHOTS.wide }, shake: 0 },
    lights: null as unknown as LightState,
    step(ctx) {
      if (ctx.t === last) return;
      last = ctx.t;
      r.lights = lights.step(ctx);
      r.cam = camera(ctx);
    },
    reset() {
      if (last === -1) return;
      last = -1;
      lights.reset();
      r.cam = { cam: { ...SHOTS.wide }, shake: 0 };
    },
  };
  rigs.set(data, r);
  rig = r;
  return rig;
}

export function createWorld(): SceneModule {
  let rig: Rig | null = null;
  let view: ReturnType<typeof createWorldView> | null = null;
  return {
    init(layers: Layers, data: SceneData) {
      rig = rigFor(data);
      view = createWorldView(layers, data, rig.grid);
    },
    update(ctx: FrameContext) {
      if (!rig || !view) return;
      rig.step(ctx);
      view.update(ctx, rig.cam.cam, rig.lights);
    },
    reset() { rig?.reset(); view?.reset(); },
  };
}

export function createCamera(): CameraModule {
  let rig: Rig | null = null;
  let lens: ReturnType<typeof createLens> | null = null;
  let cam: CameraState = { ...SHOTS.wide };
  return {
    init(layers: Layers, data: SceneData) {
      rig = rigFor(data);
      const parts = (data.assets.manifest.world ?? {}) as unknown as Record<string, WorldPart>;
      const world = layers.sky.parent;
      if (world) {
        lens = createLens(
          world, LENS_K,
          parts.vignette ? data.assets.tex(parts.vignette.file) : null,
          parts.grain ? data.assets.tex(parts.grain.file) : null,
        );
      }
    },
    update(ctx: FrameContext) {
      if (!rig) return;
      rig.step(ctx);
      cam = rig.cam.cam;
      const L = rig.lights;
      // chromatic kick on hits and while the frame shakes; blackout dims the whole picture
      lens?.update(ctx.t, clamp(0.011 * L.hit + 0.008 * rig.cam.shake, 0, 0.02), 1 - 0.62 * L.blackout);
    },
    reset() { rig?.reset(); cam = { ...SHOTS.wide }; },
    camera: () => cam,
  };
}
