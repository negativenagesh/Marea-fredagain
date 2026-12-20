/**
 * PHASE 0 STUB — owned by the Crowd agent (src/crowd/).
 * Replace freely; keep the exported signature from contracts/modules.ts.
 */
import { Graphics } from 'pixi.js';
import type { Layers, SceneModule } from '../../contracts/modules';
import type { FrameContext } from '../../contracts/types';

export function createCrowd(): SceneModule {
  const people: Graphics[] = [];
  return {
    init(layers: Layers) {
      for (let i = 0; i < 8; i++) {
        const g = new Graphics().circle(0, -200, 45).fill('#c98e6b').stroke({ width: 5, color: '#111' })
          .roundRect(-60, -150, 120, 200, 40).fill(['#e4572e', '#a8dadc', '#f2c14e'][i % 3]).stroke({ width: 5, color: '#111' });
        g.position.set(160 + i * 230, 760);
        layers.crowdBack.addChild(g);
        people.push(g);
      }
    },
    update(ctx: FrameContext) {
      people.forEach((p, i) => (p.y = 760 + 12 * Math.sin((ctx.beatPhase + i * 0.13) * Math.PI * 2)));
    },
    reset() {},
  };
}
