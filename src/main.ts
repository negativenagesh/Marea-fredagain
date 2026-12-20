import { Application } from 'pixi.js';
import type { Beatmap, Choreo, SceneHandle } from '../contracts/types';
import { loadAssets } from './core/assets';
import { createScene } from './scene/scene';
import { initPlayer } from './ui/player';
import beatmap from '../data/beatmap.json';
import choreo from '../data/choreo.json';

/**
 * Two modes:
 *  - live preview (default): plays /media/track.mp3 and draws renderAt(audio.currentTime)
 *  - render (?render=1): no audio, no RAF loop; the render tool calls window.__scene.renderAt(t)
 *  - ?t=SECONDS draws one still at that time (handy for screenshots)
 */
const params = new URLSearchParams(location.search);
const RENDER = params.has('render');

async function boot(): Promise<SceneHandle> {
  const app = new Application();
  await app.init({
    width: 1920, height: 1080, background: '#070b1f', antialias: true,
    autoStart: false, preserveDrawingBuffer: RENDER, resolution: 1,
  });
  const canvas = app.canvas as HTMLCanvasElement;
  canvas.id = 'stage';
  document.getElementById('app')!.appendChild(canvas);

  const assets = await loadAssets();
  const scene = await createScene(app, { beatmap: beatmap as Beatmap, choreo: choreo as Choreo, assets });
  const draw = (t: number) => { scene.advanceTo(t); app.render(); };

  if (!RENDER) {
    const audio = document.getElementById('audio') as HTMLAudioElement;
    initPlayer(audio, beatmap as Beatmap);
    const loop = () => { draw(audio.currentTime); requestAnimationFrame(loop); };
    const t0 = params.get('t');
    if (t0 !== null) audio.currentTime = Number(t0);
    requestAnimationFrame(loop);
  } else {
    document.body.classList.add('render');
  }

  return { ready: Promise.resolve(), duration: (beatmap as Beatmap).duration, width: 1920, height: 1080, renderAt: draw };
}

const ready = boot();
window.__scene = {
  ready: ready.then(() => undefined),
  duration: (beatmap as Beatmap).duration,
  width: 1920, height: 1080,
  renderAt: async (t: number) => (await ready).renderAt(t),
};
