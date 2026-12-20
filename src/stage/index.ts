/**
 * PHASE 0 STUB — owned by the World, Lights & Camera agent (src/stage/).
 * Replace freely; keep the exported signatures from contracts/modules.ts.
 */
import { Graphics } from 'pixi.js';
import type { CameraModule, Layers, SceneModule } from '../../contracts/modules';
import type { FrameContext } from '../../contracts/types';
import { SHOTS, type CameraState } from '../../contracts/rig-spec';

export function createWorld(): SceneModule {
  let windows: Graphics[] = [];
  return {
    init(layers: Layers) {
      layers.sky.addChild(new Graphics().rect(-400, -400, 2720, 1880).fill('#070b1f'));
      layers.train.addChild(new Graphics().rect(-200, 820, 2320, 300).fill('#2b3a67').stroke({ width: 6, color: '#111' }));
      windows = Array.from({ length: 8 }, (_, i) => {
        const g = new Graphics().roundRect(0, 0, 150, 70, 10).fill('#f2c14e').stroke({ width: 5, color: '#111' });
        g.position.set(40 + i * 240, 900);
        layers.train.addChild(g);
        return g;
      });
    },
    update(ctx: FrameContext) {
      windows.forEach((w, i) => (w.alpha = i % 4 === ctx.beatInBar ? 1 : 0.35));
    },
    reset() {},
  };
}

export function createCamera(): CameraModule {
  let cam: CameraState = { ...SHOTS.wide };
  return {
    init() {},
    update(ctx: FrameContext) {
      cam = { ...SHOTS.wide, zoom: 1 + 0.01 * ctx.kick };
    },
    reset() { cam = { ...SHOTS.wide }; },
    camera: () => cam,
  };
}
