import { Application } from 'pixi.js';
import type { Beatmap, Choreo, SceneHandle } from '../contracts/types';
import { loadAssets } from './core/assets';
import { createScene } from './scene/scene';
import { initPlayer } from './ui/player';
import { logVisit } from './ui/visit';
import { YouTubeMedia, hasLocalTrack } from './ui/youtube';
import { CaptureMedia, exposeCapture } from './ui/capture';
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
let logVisitDisabled = false;

async function boot(): Promise<SceneHandle> {
  const app = new Application();
  await app.init({
    width: 1920, height: 1080, background: '#070b1f', antialias: true,
    autoStart: false, preserveDrawingBuffer: RENDER,
    resolution: RENDER ? 1 : Math.min(window.devicePixelRatio || 1, 2), autoDensity: !RENDER,
  });
  const canvas = app.canvas as HTMLCanvasElement;
  canvas.id = 'stage';
  document.getElementById('app')!.appendChild(canvas);

  const assets = await loadAssets();
  const scene = await createScene(app, { beatmap: beatmap as Beatmap, choreo: choreo as Choreo, assets });
  const draw = (t: number) => { scene.advanceTo(t); app.render(); };

  if (!RENDER) {
    // Fill the whole window: the 16:9 frame is fitted inside (never cropped) and centred; the
    // extra space shows more of the painted world, which extends well past the frame.
    const host = document.getElementById('app')!;
    const fitStage = () => {
      const W = host.clientWidth, H = host.clientHeight, A = W / H;
      // Choose the visible stage rectangle (stage px). The frame is 1920x1080; painted art reaches
      // about 200 px past each side (with edge crowd) and 420 px above the top. Never leave empty bands:
      //  - wide screens: show the full width and trim at most 120 px of sky/gear lip (more from the bottom)
      //  - tall screens / phones: extend upward into the sky, then narrow around the DJ (min 700 px wide)
      let vw: number, vh: number, x0: number, y0: number;
      if (A >= 1920 / 1080) {
        vh = Math.max(960, Math.min(1080, 1920 / A));
        vw = A * vh;
        x0 = 960 - vw / 2;
        y0 = (1080 - vh) * 0.35;
      } else {
        vh = Math.min(1500, 1920 / A);
        vw = Math.max(700, A * vh);
        vh = vw / A;
        x0 = 960 - vw / 2;
        y0 = 1080 - vh;          // keep the gear at the bottom edge, extra room goes to the sky
      }
      const k = W / vw;
      app.renderer.resize(W, H);
      app.stage.scale.set(k);
      app.stage.position.set(-x0 * k, -y0 * k);
      // screen-space overlays (vignette, grain) cover exactly the visible rectangle
      for (const o of scene.screen.children) {
        o.position.set(x0, y0);
        o.scale.set(vw / 1920, vh / 1080);
      }
      document.body.classList.toggle('portrait', A < 1);
    };
    new ResizeObserver(fitStage).observe(host);
    fitStage();
    // local dev with the track file uses <audio>; everywhere else the official YouTube upload
    const el = document.getElementById('audio') as HTMLAudioElement;
    // ?capture: silent stand-in clock stepped by tools/promo/capture.mjs (no YouTube, no audio)
    const capture = params.has('capture') ? new CaptureMedia() : null;
    const useLocal = !capture && !params.has('yt') && await hasLocalTrack();
    if (!useLocal) { el.removeAttribute('src'); el.load(); if (!capture) document.body.classList.add('yt'); }
    const audio = capture ?? (useLocal ? el : new YouTubeMedia(document.getElementById('yt-player')!));
    if (capture) { exposeCapture(capture); logVisitDisabled = true; }
    initPlayer(audio, beatmap as Beatmap);
    if (!logVisitDisabled) logVisit();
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
