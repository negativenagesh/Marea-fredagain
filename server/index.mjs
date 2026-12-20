// Starline Sleeper backend: serves the track (HTTP range), beat data and choreography.
import Fastify from 'fastify';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { trackPath } from '../tools/paths.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.API_PORT) || 8787;
const app = Fastify({ logger: { level: 'warn' } });
const json = (f) => JSON.parse(readFileSync(path.join(root, 'data', f), 'utf8'));

app.get('/api/health', async () => ({ ok: true, track: existsSync(trackPath(root)) }));
app.post('/api/visit', async () => ({ ok: true, dev: true })); // logging runs on Vercel only
app.get('/api/beatmap', async () => json('beatmap.json'));
app.get('/api/choreo', async () => json('choreo.json'));
app.get('/api/track', async (req, reply) => {
  const file = trackPath(root);
  if (!existsSync(file)) return reply.code(404).send({ error: 'Put the song at media/track.mp3' });
  const bm = json('beatmap.json');
  return { url: '/media/track.mp3', bytes: statSync(file).size, duration: bm.duration, bpm: bm.bpm, sections: bm.sections };
});
app.get('/media/track.mp3', (req, reply) => {
  const file = trackPath(root);
  if (!existsSync(file)) return reply.code(404).send({ error: 'Put the song at media/track.mp3' });
  const size = statSync(file).size;
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
  reply.header('Accept-Ranges', 'bytes').type('audio/mpeg');
  if (!m) return reply.header('Content-Length', size).send(createReadStream(file));
  const start = m[1] ? Number(m[1]) : 0;
  const end = Math.min(m[2] ? Number(m[2]) : size - 1, size - 1);
  if (start > end) return reply.code(416).header('Content-Range', `bytes */${size}`).send();
  return reply.code(206).header('Content-Range', `bytes ${start}-${end}/${size}`).header('Content-Length', end - start + 1).send(createReadStream(file, { start, end }));
});

app.listen({ port: PORT, host: '127.0.0.1' }).then(() => console.log(`backend ready on http://localhost:${PORT}`));
