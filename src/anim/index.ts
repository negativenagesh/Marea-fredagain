/**
 * PHASE 0 STUB — owned by the DJ & Booth agent (src/rig/, src/anim/).
 * Replace freely; keep the exported signature from contracts/modules.ts.
 */
import { Graphics } from 'pixi.js';
import type { Layers, SceneModule } from '../../contracts/modules';
import type { FrameContext } from '../../contracts/types';

export function createPerformer(): SceneModule {
  let body: Graphics;
  return {
    init(layers: Layers) {
      body = new Graphics().roundRect(-90, -260, 180, 260, 60).fill('#1d2d5c').stroke({ width: 6, color: '#111' })
        .circle(0, -320, 60).fill('#f1c7a3').stroke({ width: 6, color: '#111' });
      body.position.set(960, 780);
      layers.dj.addChild(body);
      layers.booth.addChild(new Graphics().rect(360, 760, 1200, 320).fill('#1b1b22').stroke({ width: 6, color: '#111' }));
    },
    update(ctx: FrameContext) {
      body.y = 780 + 10 * Math.sin(ctx.beatPhase * Math.PI);
    },
    reset() {},
  };
}
