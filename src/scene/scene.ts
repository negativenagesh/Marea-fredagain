import { Application, Container } from 'pixi.js';
import { LAYERS, type LayerName } from '../../contracts/rig-spec';
import { SIM_DT, type Layers, type SceneData, type SceneModule } from '../../contracts/modules';
import { createTimeline } from '../core/timeline';
import { createWorld, createCamera } from '../stage';
import { createPerformer } from '../anim';
import { createCrowd } from '../crowd';

/**
 * Composes all modules. Owns the fixed-step simulation clock.
 * The world container holds every layer; the camera transforms it around the
 * stage centre. Anything that must ignore the camera (fx overlays) can live in
 * `screen` (a sibling above the world).
 */
export async function createScene(app: Application, data: SceneData) {
  const world = new Container();
  world.label = 'world';
  const screen = new Container();
  screen.label = 'screen';
  app.stage.addChild(world, screen);

  const layers = {} as Layers;
  for (const name of LAYERS) {
    const c = new Container();
    c.label = name;
    layers[name as LayerName] = c;
    world.addChild(c);
  }

  const camera = createCamera();
  const modules: SceneModule[] = [createWorld(), createCrowd(), createPerformer(), camera];
  for (const m of modules) await m.init(layers, data);

  const ctxAt = createTimeline(data.beatmap, data.choreo);
  let step = -1; // last simulated step index

  const applyCamera = () => {
    const c = camera.camera();
    world.pivot.set(c.x, c.y);
    world.position.set(960, 540);
    world.scale.set(c.zoom);
    world.rotation = c.rot;
  };

  function advanceTo(t: number) {
    const target = Math.max(0, Math.floor(t / SIM_DT + 1e-6));
    if (target < step) {
      for (const m of modules) m.reset();
      step = -1;
    }
    while (step < target) {
      step++;
      const ctx = ctxAt(step * SIM_DT, SIM_DT);
      for (const m of modules) m.update(ctx);
    }
    applyCamera();
  }

  return { world, screen, layers, advanceTo };
}
