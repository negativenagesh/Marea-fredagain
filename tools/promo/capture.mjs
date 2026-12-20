// 20 s promo clip of the website for social posts: the full page at 1920x1080 (player bar,
// FREDAGAIN link), a cursor that clicks play, then the scene running into the first drop.
// Frames are stepped deterministically (?capture mode); the song is muxed separately from
// the source file, delayed to the click, at full quality.
//
//   node tools/promo/capture.mjs [--start 35] [--click 1.0] [--dur 20] [--fps 60] [--out out/promo/...mp4]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../render/server.mjs';
import { launchBrowser } from '../render/browser.mjs';
import { FFMPEG } from '../render/ffmpeg.mjs';
import { trackPath } from '../paths.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const START = Number(arg('start', 35));     // song time when play is clicked (drop1 lands 12.8 s later)
const CLICK = Number(arg('click', 1.0));    // video time of the click
const DUR = Number(arg('dur', 20));
const FPS = Number(arg('fps', 60));
const OUT = path.resolve(root, arg('out', 'out/promo/mareafredagain-x-20s.mp4'));
const TMP_V = OUT.replace(/\.mp4$/, '.video.mp4');
mkdirSync(path.dirname(OUT), { recursive: true });

const run = (args) => new Promise((res, rej) => {
  const p = spawn(FFMPEG, args, { stdio: ['ignore', 'inherit', 'inherit'] });
  p.on('exit', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}`))));
});
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

const server = await startServer(root);
const { browser, glPath } = await launchBrowser();
console.log(`server ${server.url}  gl ${glPath}`);
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  await page.goto(`${server.url}/?capture&t=${START}`, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => !!window.__capture, { timeout: 60_000 });
  await page.evaluate(async (t) => { await window.__scene.ready; await window.__capture.set(t); }, START);

  // a drawn cursor (headless screenshots have none) that glides to the play key and clicks
  const play = await page.$eval('#pl-play', (b) => { const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.addStyleTag({ content: `#promo-cursor{position:fixed;left:0;top:0;width:26px;height:34px;z-index:99;pointer-events:none;transform-origin:3px 3px;filter:drop-shadow(0 2px 3px #000a)}` });
  await page.evaluate(() => {
    const d = document.createElement('div'); d.id = 'promo-cursor';
    d.innerHTML = '<svg viewBox="0 0 26 34" width="26" height="34"><path d="M3 3 L3 27 L9.5 21 L14 31 L18 29.2 L13.6 19.5 L22 19.5 Z" fill="#fff" stroke="#111" stroke-width="2" stroke-linejoin="round"/></svg>';
    document.body.appendChild(d);
  });
  const from = { x: 1180, y: 610 };
  const cursorAt = (vt) => {
    const k = ease((vt - 0.15) / (CLICK - 0.35));
    const x = from.x + (play.x - from.x) * k, y = from.y + (play.y - from.y) * k;
    const press = vt >= CLICK && vt < CLICK + 0.14 ? 0.82 : 1;
    const alpha = vt < CLICK + 1.0 ? 1 : Math.max(0, 1 - (vt - CLICK - 1.0) / 0.6);
    return { x, y, press, alpha };
  };

  const enc = spawn(FFMPEG, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', 'pipe:0',
    '-c:v', 'libx264', '-preset', 'slow', '-tune', 'animation', '-crf', '14',
    '-maxrate', '24M', '-bufsize', '48M', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
    '-r', String(FPS), '-movflags', '+faststart', TMP_V,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const encDone = new Promise((res, rej) => enc.on('exit', (c) => (c === 0 ? res() : rej(new Error(`encoder exited ${c}`)))));

  const frames = Math.round(DUR * FPS);
  let clicked = false;
  const t0 = Date.now();
  for (let f = 0; f < frames; f++) {
    const vt = f / FPS;
    if (!clicked && vt >= CLICK) { await page.mouse.click(play.x, play.y); clicked = true; }
    const songT = vt < CLICK ? START : START + (vt - CLICK);
    const c = cursorAt(vt);
    await page.evaluate((c) => {
      const el = document.getElementById('promo-cursor');
      el.style.transform = `translate(${c.x - 3}px, ${c.y - 3}px) scale(${c.press})`;
      el.style.opacity = String(c.alpha);
    }, c);
    await page.evaluate((t) => window.__capture.set(t), songT);
    const png = await page.screenshot({ type: 'png', captureBeyondViewport: false });
    if (!enc.stdin.write(png)) await new Promise((r) => enc.stdin.once('drain', r));
    if (f % 60 === 0) process.stdout.write(`\r  frame ${f}/${frames}  ${(f / ((Date.now() - t0) / 1000 || 1)).toFixed(1)} fps   `);
  }
  enc.stdin.end();
  await encDone;
  console.log(`\nvideo done: ${TMP_V}`);
} finally {
  await browser.close();
  await server.close();
}

// song from the source file: silence until the click, a 120 ms fade-in, 1.2 s fade-out at the end
const len = DUR - CLICK;
await run([
  '-y', '-hide_banner', '-loglevel', 'error',
  '-i', TMP_V,
  '-ss', String(START), '-t', String(len), '-i', trackPath(root),
  '-filter_complex', `[1:a]aresample=48000,volume=-1dB,afade=t=in:st=0:d=0.12,afade=t=out:st=${(len - 1.2).toFixed(2)}:d=1.2,adelay=${Math.round(CLICK * 1000)}|${Math.round(CLICK * 1000)},apad[a]`,
  '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-ac', '2',
  '-t', String(DUR), '-movflags', '+faststart', OUT,
]);
console.log(`done: ${OUT}`);
