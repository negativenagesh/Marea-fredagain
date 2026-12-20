import { defineConfig } from 'vite';
import { createReadStream, statSync } from 'node:fs';
import { mediaDir } from './tools/paths.mjs';
import path from 'node:path';

/** Serves /media/* from the shared media folder with HTTP range support. */
function mediaPlugin() {
  return {
    name: 'shared-media',
    configureServer(server) {
      server.middlewares.use('/media', (req, res, next) => {
        const file = path.join(mediaDir(), decodeURIComponent(req.url.split('?')[0]));
        let size;
        try { size = statSync(file).size; } catch { return next(); }
        const type = file.endsWith('.mp3') ? 'audio/mpeg' : 'application/octet-stream';
        const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
        if (m) {
          const start = m[1] ? Number(m[1]) : 0;
          const end = m[2] ? Number(m[2]) : size - 1;
          res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
          createReadStream(file, { start, end }).pipe(res);
        } else {
          res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': size });
          createReadStream(file).pipe(res);
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [mediaPlugin()],
  server: {
    port: Number(process.env.PORT) || 5173, strictPort: false,
    // backend (npm run server) answers /api; /media falls back to the plugin above when it is not running
    proxy: { '/api': { target: `http://localhost:${Number(process.env.API_PORT) || 8787}`, changeOrigin: true } },
  },
  build: { target: 'es2022' },
});
