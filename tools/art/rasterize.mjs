// Shared art rasteriser: turns SVG markup (any SVG feature: gradients, filters,
// clip paths, masks, patterns) into trimmed PNGs with alpha, via headless Chromium.
//
//   import { rasterize, closeRasterizer } from '../rasterize.mjs';
//   const info = await rasterize({ svg, out: 'src/assets/dj/head.png', scale: 2, trim: true });
//   // info = { width, height, trimX, trimY }  (px of the written PNG; trim offset in PNG px)
//
// `svg` must be a full <svg> string with width/height (or viewBox) in px.
// `scale` multiplies resolution (author at stage px, export at 2 for close-ups).
// `trim` crops transparent borders and reports the offset so pivots can be corrected.
import puppeteer from 'puppeteer';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

let browserP;
const browser = () => (browserP ??= puppeteer.launch({ headless: true, args: ['--force-color-profile=srgb'] }));

export async function rasterize({ svg, out, scale = 2, trim = false, background = null }) {
  const b = await browser();
  const page = await b.newPage();
  try {
    await page.setViewport({ width: 16, height: 16, deviceScaleFactor: 1 });
    await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent"><canvas id="c"></canvas></body></html>`);
    const res = await page.evaluate(async (svg, scale, trim, background) => {
      const img = new Image();
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      img.src = URL.createObjectURL(blob);
      await img.decode();
      const w = Math.ceil(img.naturalWidth * scale), h = Math.ceil(img.naturalHeight * scale);
      const c = document.getElementById('c');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      if (background) { g.fillStyle = background; g.fillRect(0, 0, w, h); }
      g.drawImage(img, 0, 0, w, h);
      let x0 = 0, y0 = 0, x1 = w, y1 = h;
      if (trim) {
        const d = g.getImageData(0, 0, w, h).data;
        x0 = w; y0 = h; x1 = 0; y1 = 0;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 2) {
          if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; if (y >= y1) y1 = y + 1;
        }
        if (x1 <= x0) { x0 = 0; y0 = 0; x1 = 1; y1 = 1; }
        const t = document.createElement('canvas');
        t.width = x1 - x0; t.height = y1 - y0;
        t.getContext('2d').drawImage(c, -x0, -y0);
        return { url: t.toDataURL('image/png'), width: t.width, height: t.height, trimX: x0, trimY: y0 };
      }
      return { url: c.toDataURL('image/png'), width: w, height: h, trimX: 0, trimY: 0 };
    }, svg, scale, trim, background);
    mkdirSync(path.dirname(out), { recursive: true });
    writeFileSync(out, Buffer.from(res.url.split(',')[1], 'base64'));
    return { width: res.width, height: res.height, trimX: res.trimX, trimY: res.trimY };
  } finally {
    await page.close();
  }
}

export async function closeRasterizer() {
  if (browserP) { await (await browserP).close(); browserP = undefined; }
}
