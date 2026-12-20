// Headless Chromium for frame capture: GPU detection, page setup, capture methods.
import puppeteer from 'puppeteer';

export const WIDTH = 1920;
export const HEIGHT = 1080;

const BASE_ARGS = ['--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];

const GL_PATHS = {
  // Hardware GPU. On macOS ANGLE-on-Metal is Chrome's default; force it explicitly.
  gpu: process.platform === 'darwin'
    ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
    : ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=default'],
  swiftshader: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
};

async function probeGL(browser) {
  const page = await browser.newPage();
  try {
    return await page.evaluate(() => {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return null;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return {
        version: gl.getParameter(gl.VERSION),
        renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
        vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
      };
    });
  } finally {
    await page.close();
  }
}

/**
 * Launches Chromium. Tries the hardware GPU path first (unless `gl` forces one) and falls
 * back to SwiftShader if WebGL is unavailable. Returns { browser, glPath, gl }.
 */
export async function launchBrowser({ gl: forced } = {}) {
  const order = forced ? [forced] : ['gpu', 'swiftshader'];
  let lastErr;
  for (const name of order) {
    const browser = await puppeteer.launch({
      headless: true,
      args: [...BASE_ARGS, ...GL_PATHS[name]],
      defaultViewport: { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 },
      protocolTimeout: 600_000,
    });
    try {
      const info = await probeGL(browser);
      const software = !info || /swiftshader|llvmpipe|software/i.test(`${info.renderer} ${info.vendor}`);
      if (info && (name !== 'gpu' || !software)) return { browser, glPath: software ? 'swiftshader' : name, gl: info };
      lastErr = new Error(`WebGL path "${name}" unavailable (${info ? info.renderer : 'no context'})`);
      if (forced) return { browser, glPath: software ? 'swiftshader' : name, gl: info };
    } catch (e) {
      lastErr = e;
    }
    await browser.close();
  }
  throw lastErr ?? new Error('No WebGL path available');
}

/** Opens a render page in its own browser context (separate renderer process). */
export async function openScenePage(browser, baseUrl) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${baseUrl}/?render=1`, { waitUntil: 'load', timeout: 120_000 });
  await page.waitForFunction(() => !!window.__scene, { timeout: 120_000 });
  const meta = await page.evaluate(async () => {
    await window.__scene.ready;
    const c = document.getElementById('stage');
    return { duration: window.__scene.duration, width: c?.width, height: c?.height };
  });
  if (meta.width !== WIDTH || meta.height !== HEIGHT) {
    throw new Error(`Canvas is ${meta.width}x${meta.height}, expected ${WIDTH}x${HEIGHT}. Errors: ${errors.join(' | ')}`);
  }
  const cdp = await page.createCDPSession();
  return { page, cdp, meta, errors, close: () => ctx.close() };
}

// Installed once per page: renderAt(t) then read back pixels.
const PAGE_HELPERS = () => {
  const canvas = document.getElementById('stage');
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
  const buf = new Uint8Array(1920 * 1080 * 4);
  const off = new OffscreenCanvas(1920, 1080);
  const ctx2d = off.getContext('2d', { willReadFrequently: true });
  window.__render = {
    // RGBA, bottom-up rows (GL order). Encoder flips vertically.
    async rawGL(t) {
      await window.__scene.renderAt(t);
      gl.readPixels(0, 0, 1920, 1080, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      return buf.toBase64();
    },
    // RGBA, top-down rows, via a CPU 2D canvas.
    async raw2d(t) {
      await window.__scene.renderAt(t);
      ctx2d.drawImage(canvas, 0, 0);
      return new Uint8Array(ctx2d.getImageData(0, 0, 1920, 1080).data.buffer).toBase64();
    },
    async png(t) {
      await window.__scene.renderAt(t);
      return canvas.toDataURL('image/png').slice('data:image/png;base64,'.length);
    },
    async draw(t) { await window.__scene.renderAt(t); },
  };
  return !!gl;
};

/**
 * Capture methods. Each returns { data: Buffer, kind: 'rgba' | 'rgba-flipped' | 'png' }.
 */
export async function makeCapturer(sp, method) {
  const { page, cdp } = sp;
  const hasGL = await page.evaluate(PAGE_HELPERS);
  if (method === 'raw') method = hasGL ? 'raw-gl' : 'raw-2d';
  switch (method) {
    case 'raw-gl':
      return { method, kind: 'rgba-flipped', capture: async (t) => Buffer.from(await page.evaluate((t) => window.__render.rawGL(t), t), 'base64') };
    case 'raw-2d':
      return { method, kind: 'rgba', capture: async (t) => Buffer.from(await page.evaluate((t) => window.__render.raw2d(t), t), 'base64') };
    case 'png':
      return { method, kind: 'png', capture: async (t) => Buffer.from(await page.evaluate((t) => window.__render.png(t), t), 'base64') };
    case 'cdp': {
      return {
        method, kind: 'png',
        capture: async (t) => {
          await page.evaluate((t) => window.__render.draw(t), t);
          const { data } = await cdp.send('Page.captureScreenshot', {
            format: 'png', optimizeForSpeed: true, captureBeyondViewport: false,
            clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 },
          });
          return Buffer.from(data, 'base64');
        },
      };
    }
    default:
      throw new Error(`Unknown capture method ${method}`);
  }
}
