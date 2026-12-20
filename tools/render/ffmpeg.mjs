// ffmpeg / ffprobe helpers: encoder processes and output verification.
import { spawn, execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { WIDTH, HEIGHT } from './browser.mjs';

function findBin(name) {
  const env = process.env[name.toUpperCase()];
  if (env) return env;
  for (const dir of ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin']) {
    if (existsSync(`${dir}/${name}`)) return `${dir}/${name}`;
  }
  return name; // rely on PATH
}
export const FFMPEG = findBin('ffmpeg');
export const FFPROBE = findBin('ffprobe');

export function probe(file) {
  const out = execFileSync(FFPROBE, ['-v', 'error', '-count_packets', '-show_entries',
    'format=duration:stream=index,codec_type,codec_name,profile,width,height,pix_fmt,r_frame_rate,avg_frame_rate,nb_read_packets,duration,sample_rate,bit_rate',
    '-of', 'json', file]).toString();
  return JSON.parse(out);
}

export function audioDuration(file) {
  const out = execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim();
  const d = Number(out);
  if (!Number.isFinite(d) || d <= 0) throw new Error(`Could not read duration of ${file}`);
  return d;
}

function videoOutArgs({ fps, crf, preset }) {
  return ['-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', String(crf), '-preset', preset,
    '-r', String(fps), '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709'];
}

function audioArgs({ audio, from, to }) {
  // Input-side seek on the audio only; -t trims to exactly the clip length.
  return ['-ss', from.toFixed(6), '-t', (to - from).toFixed(6), '-i', audio];
}

const muxArgs = (out) => ['-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000',
  '-movflags', '+faststart', out];

/**
 * Encoder fed through stdin. kind: 'png' | 'rgba' | 'rgba-flipped'.
 * Returns { write(buf): Promise<void>, end(): Promise<void>, kill() }.
 */
export function startPipeEncoder({ kind, fps, from, to, audio, out, crf, preset }) {
  const input = kind === 'png'
    ? ['-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-']
    : ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${WIDTH}x${HEIGHT}`, '-framerate', String(fps), '-i', '-'];
  const vf = kind === 'rgba-flipped' ? ['-vf', 'vflip'] : [];
  const args = ['-y', '-hide_banner', '-loglevel', 'error', ...input, ...audioArgs({ audio, from, to }),
    ...vf, ...videoOutArgs({ fps, crf, preset }), ...muxArgs(out)];
  return spawnEncoder(args);
}

/** Encoder reading a numbered PNG sequence from disk. */
export function encodeSequence({ pattern, startNumber, frames, fps, from, to, audio, out, crf, preset }) {
  const args = ['-y', '-hide_banner', '-loglevel', 'error', '-framerate', String(fps), '-start_number', String(startNumber),
    '-i', pattern, ...audioArgs({ audio, from, to }), '-frames:v', String(frames),
    ...videoOutArgs({ fps, crf, preset }), ...muxArgs(out)];
  const enc = spawnEncoder(args);
  enc.proc.stdin.end();
  return enc.done;
}

function spawnEncoder(args) {
  const proc = spawn(FFMPEG, args, { stdio: ['pipe', 'inherit', 'pipe'] });
  let stderr = '';
  proc.stderr.on('data', (d) => { stderr += d; });
  const done = new Promise((resolve, reject) => {
    proc.on('error', reject);
    proc.on('close', (code) => code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}\n${stderr}`)));
  });
  let failed = null;
  done.catch((e) => { failed = e; });
  return {
    proc, done, args,
    write(buf) {
      if (failed) return Promise.reject(failed);
      return new Promise((resolve, reject) => {
        const ok = proc.stdin.write(buf, (err) => { if (err) reject(failed ?? err); });
        if (ok) resolve(); else proc.stdin.once('drain', resolve);
      });
    },
    async end() { proc.stdin.end(); await done; },
    kill() { try { proc.kill('SIGKILL'); } catch {} },
  };
}

/**
 * Verifies the output: video frame count == expected and |video − audio| < 1 frame.
 * Returns { pass, lines } for printing.
 */
export function verifyOutput(file, { fps, expectedFrames, expectedAudio }) {
  const p = probe(file);
  const v = p.streams.find((s) => s.codec_type === 'video');
  const a = p.streams.find((s) => s.codec_type === 'audio');
  const frameDur = 1 / fps;
  const checks = [];
  const add = (name, ok, detail) => checks.push({ name, ok, detail });
  add('video stream', !!v, v ? `${v.codec_name} ${v.profile} ${v.width}x${v.height} ${v.pix_fmt} @ ${v.r_frame_rate}` : 'missing');
  add('audio stream', !!a, a ? `${a.codec_name} ${a.sample_rate} Hz ${Math.round(a.bit_rate / 1000)} kb/s` : 'missing');
  if (v) {
    const frames = Number(v.nb_read_packets);
    const vd = Number(v.duration);
    add('h264 high yuv420p 1920x1080', v.codec_name === 'h264' && /high/i.test(v.profile) && v.pix_fmt === 'yuv420p' && v.width === WIDTH && v.height === HEIGHT, '');
    add('frame rate', v.r_frame_rate === `${fps}/1`, v.r_frame_rate);
    add('frame count', frames === expectedFrames, `${frames} (expected ${expectedFrames})`);
    if (a) {
      const ad = Number(a.duration);
      const diff = Math.abs(vd - ad);
      add('A/V length match', diff < frameDur, `video ${vd.toFixed(4)} s, audio ${ad.toFixed(4)} s, |Δ| ${(diff * 1000).toFixed(1)} ms (< ${(frameDur * 1000).toFixed(1)} ms)`);
      const srcDiff = Math.abs(ad - expectedAudio);
      add('audio covers source range', srcDiff < frameDur, `audio ${ad.toFixed(4)} s vs source range ${expectedAudio.toFixed(4)} s`);
    }
  }
  const pass = checks.every((c) => c.ok);
  const lines = checks.map((c) => `  ${c.ok ? 'ok  ' : 'FAIL'} ${c.name}${c.detail ? ` — ${c.detail}` : ''}`);
  return { pass, lines, probe: p };
}
