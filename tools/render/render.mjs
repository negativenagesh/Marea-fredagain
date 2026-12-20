#!/usr/bin/env node
// Deterministic offline renderer: drives window.__scene.renderAt(n / fps) in headless
// Chromium, captures every frame, encodes H.264 + AAC with the matching audio range, then
// verifies the output with ffprobe. See README "Rendering".
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { trackPath } from '../paths.mjs';
import { startServer } from './server.mjs';
import { launchBrowser, makeCapturer, openScenePage } from './browser.mjs';
import { audioDuration, encodeSequence, startPipeEncoder, verifyOutput } from './ffmpeg.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const HELP = `Usage: npm run render -- [options]

  --from <s>             start time in seconds (default 0)
  --to <s>               end time in seconds (default: end of the audio)
  --fps <n>              frames per second (default 30)
  --out <file>           output (default out/starline-sleeper.mp4, clips out/clip-<from>-<to>.mp4)
  --crf <n>              x264 CRF (default 18)
  --preset <p>           x264 preset (default medium)
  --workers <n>          parallel browser pages (default 3)
  --capture <m>          png | cdp | raw (default png)
  --gl <path>            gpu | swiftshader (default: gpu, fall back to swiftshader)
  --png                  write PNG frames to --frames-dir and encode from disk (resumable)
  --frames-dir <dir>     PNG frame cache root (default frames/)
  --keep-frames          keep PNG frames after encoding (implies --png)
  --check-determinism    render --at twice (forward run, then after a backwards jump) and compare
  --at <s>               time for --check-determinism (default 42.5)
  -h, --help
`;

const { values: opt } = parseArgs({
  options: {
    from: { type: 'string' }, to: { type: 'string' }, fps: { type: 'string', default: '30' },
    out: { type: 'string' }, crf: { type: 'string', default: '18' }, preset: { type: 'string', default: 'medium' },
    workers: { type: 'string', default: '3' }, capture: { type: 'string', default: 'png' }, gl: { type: 'string' },
    png: { type: 'boolean', default: false }, 'frames-dir': { type: 'string', default: 'frames' },
    'keep-frames': { type: 'boolean', default: false },
    'check-determinism': { type: 'boolean', default: false }, at: { type: 'string', default: '42.5' },
    help: { type: 'boolean', short: 'h', default: false },
  },
  strict: true,
});
if (opt.help) { process.stdout.write(HELP); process.exit(0); }

const num = (v, name) => { const n = Number(v); if (!Number.isFinite(n)) throw new Error(`--${name} must be a number`); return n; };
const fmtTime = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// ---- shared setup --------------------------------------------------------------------------
const cleanups = [];
async function cleanup() { while (cleanups.length) { try { await cleanups.pop()(); } catch {} } }
let interrupted = false;
process.on('SIGINT', async () => {
  if (interrupted) process.exit(130);
  interrupted = true;
  process.stderr.write('\nInterrupted — shutting down (PNG frames on disk are kept for resume).\n');
  await cleanup();
  process.exit(130);
});

async function setup(workers) {
  const t0 = Date.now();
  const server = await startServer(ROOT);
  cleanups.push(() => server.close());
  const { browser, glPath, gl } = await launchBrowser({ gl: opt.gl });
  cleanups.push(() => browser.close());
  console.log(`WebGL: ${glPath} — ${gl.renderer} (${gl.version})`);
  if (glPath === 'swiftshader') console.log('  note: software rendering (SwiftShader); visually equivalent but much slower.');
  const pages = await Promise.all(Array.from({ length: workers }, () => openScenePage(browser, server.url)));
  for (const p of pages) {
    const real = p.errors.filter((e) => !/favicon|status of 404/.test(e));
    if (real.length) console.warn(`  page errors: ${real.join(' | ')}`);
  }
  console.log(`Scene ready in ${((Date.now() - t0) / 1000).toFixed(1)} s (${workers} page${workers > 1 ? 's' : ''}, scene duration ${pages[0].meta.duration} s)`);
  return { server, browser, pages };
}

// ---- determinism check ---------------------------------------------------------------------
async function checkDeterminism() {
  const fps = num(opt.fps, 'fps');
  const at = num(opt.at, 'at');
  const { pages } = await setup(2);
  const hash = (b) => createHash('sha256').update(b).digest('hex');
  const [a, b] = await Promise.all(pages.map((p) => makeCapturer(p, 'raw-2d')));

  // 1) forward run from 0 at fps up to `at`, capture at `at`
  const n = Math.round(at * fps);
  process.stdout.write(`Forward run 0 → ${at} s (${n} frames)… `);
  for (let i = 0; i < n; i++) await pages[0].page.evaluate((t) => window.__scene.renderAt(t), i / fps);
  const h1 = hash(await a.capture(at));
  console.log('done');
  // 2) jump forward past `at`, then backwards (forces reset + replay), capture at `at`
  await pages[0].page.evaluate((t) => window.__scene.renderAt(t), at + 7.3);
  await pages[0].page.evaluate((t) => window.__scene.renderAt(t), Math.max(0, at - 12.1));
  const h2 = hash(await a.capture(at));
  // 3) fresh page jumping straight to `at` (what a parallel worker does)
  const h3 = hash(await b.capture(at));
  // 4) a different t must give a different frame (guards against a frozen scene)
  const h4 = hash(await b.capture(at + 0.5));

  console.log(`  forward run      ${h1.slice(0, 16)}`);
  console.log(`  backwards jump   ${h2.slice(0, 16)}`);
  console.log(`  fresh page jump  ${h3.slice(0, 16)}`);
  console.log(`  t + 0.5 s        ${h4.slice(0, 16)} (must differ)`);
  const pass = h1 === h2 && h1 === h3 && h4 !== h1;
  console.log(`Determinism at t=${at}: ${pass ? 'PASS' : 'FAIL'}`);
  return pass;
}

// ---- render --------------------------------------------------------------------------------
function sceneHash() {
  // Frames cached on disk are keyed by the scene sources so stale frames are never reused.
  const h = createHash('sha1');
  const walk = (p) => {
    if (!existsSync(p)) return;
    const st = statSync(p);
    if (st.isDirectory()) { for (const f of readdirSync(p).sort()) walk(path.join(p, f)); return; }
    h.update(path.relative(ROOT, p)); h.update(readFileSync(p));
  };
  for (const d of ['src', 'contracts', 'data', 'index.html', 'package-lock.json']) walk(path.join(ROOT, d));
  return h.digest('hex').slice(0, 10);
}

async function render() {
  const fps = num(opt.fps, 'fps');
  const crf = num(opt.crf, 'crf');
  const workers = Math.max(1, Math.floor(num(opt.workers, 'workers')));
  const audio = trackPath(ROOT);
  if (!existsSync(audio)) throw new Error(`Audio not found at ${audio} — place the track at media/track.mp3`);
  const songDur = audioDuration(audio);
  const isClip = opt.from !== undefined || opt.to !== undefined;
  const from = opt.from !== undefined ? num(opt.from, 'from') : 0;
  const to = Math.min(opt.to !== undefined ? num(opt.to, 'to') : songDur, songDur);
  if (!(to > from) || from < 0) throw new Error(`Bad range: --from ${from} --to ${to} (audio is ${songDur.toFixed(3)} s)`);
  const first = Math.round(from * fps);
  const last = Math.round(to * fps); // exclusive
  const total = last - first;
  const out = path.resolve(ROOT, opt.out ?? (isClip ? `out/clip-${opt.from ?? 0}-${opt.to ?? 'end'}.mp4` : 'out/starline-sleeper.mp4'));
  mkdirSync(path.dirname(out), { recursive: true });
  const usePng = opt.png || opt['keep-frames'];
  const capture = opt.capture;
  if (usePng && capture === 'raw') throw new Error('--capture raw cannot write PNG frames; use png or cdp');

  console.log(`Audio ${audio} — ${songDur.toFixed(6)} s`);
  console.log(`Range ${from.toFixed(3)}–${to.toFixed(3)} s → frames [${first}, ${last}) = ${total} @ ${fps} fps`);
  console.log(`Output ${path.relative(ROOT, out)} (${usePng ? 'PNG frames on disk' : 'streamed to ffmpeg'}, capture=${capture}, workers=${workers})`);

  // Frame bookkeeping for PNG mode (resume = skip frames already on disk).
  let framesDir = null;
  const todo = [];
  if (usePng) {
    framesDir = path.resolve(ROOT, opt['frames-dir'], `${fps}fps-${sceneHash()}`);
    mkdirSync(framesDir, { recursive: true });
    for (let n = first; n < last; n++) if (!existsSync(framePath(framesDir, n))) todo.push(n);
    if (todo.length < total) console.log(`Resuming: ${total - todo.length} frames already in ${path.relative(ROOT, framesDir)}`);
  } else {
    for (let n = first; n < last; n++) todo.push(n);
  }

  const t0 = Date.now();
  if (todo.length) {
    const { pages } = await setup(Math.min(workers, todo.length));
    const capturers = await Promise.all(pages.map((p) => makeCapturer(p, capture)));
    const kind = capturers[0].kind;

    let encoder = null;
    if (!usePng) {
      encoder = startPipeEncoder({ kind, fps, from, to, audio, out, crf, preset: opt.preset });
      cleanups.push(async () => encoder.kill());
    }

    // Chunked work queue; each page walks forward through its chunks so the fixed-step
    // sim never rewinds. A reorder buffer feeds the encoder strictly in frame order.
    const CHUNK = 15;
    const chunks = [];
    for (let i = 0; i < todo.length; i += CHUNK) chunks.push(todo.slice(i, i + CHUNK));
    let nextChunk = 0;
    const pending = new Map();
    let writeIdx = 0; // index into todo of next frame to send to the encoder
    const ahead = workers * CHUNK * 2;
    let waiters = [];
    const wake = () => { const w = waiters; waiters = []; w.forEach((f) => f()); };
    let done = 0;
    let writing = Promise.resolve();
    const progress = () => {
      const el = (Date.now() - t0) / 1000;
      const rate = done / Math.max(el, 1e-3);
      const eta = (todo.length - done) / Math.max(rate, 1e-3);
      const line = `  ${done}/${todo.length} frames  ${(100 * done / todo.length).toFixed(1)}%  ${rate.toFixed(1)} fps  elapsed ${fmtTime(el)}  ETA ${fmtTime(eta)}`;
      if (process.stdout.isTTY) process.stdout.write(`\r${line}   `);
      else if (Date.now() - lastLog > 5000 || done === todo.length) { lastLog = Date.now(); console.log(line); }
    };
    let lastLog = 0;

    const flush = () => {
      writing = writing.then(async () => {
        while (pending.has(writeIdx)) {
          const buf = pending.get(writeIdx);
          pending.delete(writeIdx);
          writeIdx++;
          await encoder.write(buf);
          wake();
        }
      });
      return writing;
    };

    async function worker(cap) {
      while (nextChunk < chunks.length && !interrupted) {
        const chunkIdx = nextChunk++;
        const chunk = chunks[chunkIdx];
        for (let j = 0; j < chunk.length; j++) {
          const idx = chunkIdx * CHUNK + j;
          const n = chunk[j];
          if (encoder) while (idx - writeIdx > ahead) await new Promise((r) => waiters.push(r));
          const buf = await cap.capture(n / fps);
          if (encoder) { pending.set(idx, buf); flush(); } else {
            const f = framePath(framesDir, n);
            writeFileSync(`${f}.tmp`, buf);
            renameSync(`${f}.tmp`, f);
          }
          done++;
          if (done % 5 === 0 || done === todo.length) progress();
        }
      }
    }
    await Promise.all(capturers.map(worker));
    if (encoder) { await flush(); }
    if (process.stdout.isTTY) console.log();
    const el = (Date.now() - t0) / 1000;
    console.log(`Captured ${todo.length} frames in ${el.toFixed(1)} s — ${(todo.length / el).toFixed(2)} frames/s`);
    if (encoder) await encoder.end();
    await cleanup();
  }

  if (usePng) {
    process.stdout.write('Encoding PNG sequence… ');
    await encodeSequence({ pattern: path.join(framesDir, 'f%06d.png'), startNumber: first, frames: total, fps, from, to, audio, out, crf, preset: opt.preset });
    console.log('done');
  }
  const el = (Date.now() - t0) / 1000;
  console.log(`Total ${el.toFixed(1)} s — ${(total / el).toFixed(2)} frames/s end-to-end (${(total / fps / el).toFixed(3)}× realtime)`);

  // Verification
  const { pass, lines } = verifyOutput(out, { fps, expectedFrames: total, expectedAudio: to - from });
  console.log(`Verify ${path.relative(ROOT, out)}`);
  lines.forEach((l) => console.log(l));
  console.log(`Verification: ${pass ? 'PASS' : 'FAIL'}`);
  if (pass && usePng && !opt['keep-frames']) {
    for (let n = first; n < last; n++) rmSync(framePath(framesDir, n), { force: true });
    try { if (!readdirSync(framesDir).length) rmSync(framesDir, { recursive: true }); } catch {}
  }
  return pass;
}

function framePath(dir, n) { return path.join(dir, `f${String(n).padStart(6, '0')}.png`); }

try {
  const ok = opt['check-determinism'] ? await checkDeterminism() : await render();
  await cleanup();
  process.exit(ok ? 0 : 1);
} catch (e) {
  console.error(`\n${e.stack ?? e}`);
  await cleanup();
  process.exit(1);
}
