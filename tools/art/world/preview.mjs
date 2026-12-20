// Renders docs/art/world-sheet.png: (a) wide shot with grey foreground silhouettes, everything lit;
// (b) the establish pull-back without silhouettes; (c) wide shot with tubes and windows off.
//   node tools/art/world/preview.mjs [debugDir]   (debugDir also gets each panel at full size)
import puppeteer from 'puppeteer';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, OUT_DIR, MANIFEST, LAYER_ORDER, rng } from './lib.mjs';

const world = JSON.parse(readFileSync(MANIFEST, 'utf8')).world;
const ASSETS = path.join(ROOT, 'src/assets');
const WIDE = { x: 960, y: 540, zoom: 1 }, ESTABLISH = { x: 960, y: 430, zoom: 0.8 }, OUTRO = { x: 960, y: 360, zoom: 0.75 };

function silhouettes() {
  const R = rng(4242);
  const person = (x, y, s, col) => {
    // head centre (x, y); near-realistic proportions like the DJ (head 250 tall at s = 1)
    const hw = 96 * s, hh = 125 * s, sh = 262 * s, sy = y + 195 * s;
    return `<path d="M${x - sh},${sy + 20 * s} Q${x - sh * 0.95},${sy - 40 * s} ${x - 60 * s},${sy - 62 * s} L${x - 52 * s},${y + 80 * s} L${x + 52 * s},${y + 80 * s} L${x + 60 * s},${sy - 62 * s} Q${x + sh * 0.95},${sy - 40 * s} ${x + sh},${sy + 20 * s} L${x + sh * 1.04},1100 L${x - sh * 1.04},1100Z" fill="${col}"/>
      <ellipse cx="${x}" cy="${y}" rx="${hw}" ry="${hh}" fill="${col}"/>`;
  };
  const o = [];
  const rows = [[250, 0.74, '#4b4e5b', 150], [330, 0.82, '#565966', 175], [430, 0.92, '#62656f', 215]];
  for (const [hy, s, col, step] of rows) {
    for (let x = -80 + R() * 80; x < 2000; x += step * R.range(0.85, 1.2)) {
      if (x > 660 && x < 1260) continue;
      o.push(person(x, hy + R.range(-28, 40), s * R.range(0.92, 1.08), col));
    }
  }
  o.push(person(960, 215, 1, '#7d808c'));
  o.push(`<path d="M-20,800 Q960,770 1940,800 L1940,1100 L-20,1100Z" fill="#3a3c46"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" style="position:absolute;left:0;top:0">${o.join('')}</svg>`;
}

function stage({ cam, hide = () => false, fg = false, label }) {
  const layers = [];
  for (const layer of LAYER_ORDER) {
    const parts = Object.entries(world).filter(([, e]) => e.layer === layer);
    if (layer === 'crowdBack' && fg) layers.push(silhouettes());
    for (const [name, e] of parts) {
      if (e.visible === false || e.sprite || hide(name, e)) continue;
      const s = e.scale, w = e.size[0] * s, h = e.size[1] * s;
      const src = pathToFileURL(path.join(ASSETS, e.file)).href;
      const blend = e.blend === 'add' ? 'mix-blend-mode:plus-lighter;' : '';
      const alpha = e.alpha != null ? `opacity:${e.alpha};` : '';
      if (e.screenSpace) {
        layers.push(e.tile
          ? `<div style="position:absolute;left:0;top:0;width:1920px;height:1080px;background:url('${src}');background-size:${w}px ${h}px;${blend}"></div>`
          : `<img src="${src}" style="position:absolute;left:0;top:0;width:1920px;height:1080px;${blend}">`);
        continue;
      }
      // camera: parts with parallax p follow p of the camera translation away from the wide shot
      const p = e.parallax ?? 1;
      const cx = WIDE.x + (cam.x - WIDE.x) * p, cy = WIDE.y + (cam.y - WIDE.y) * p;
      const tf = `transform-origin:0 0;transform:translate(960px,540px) scale(${cam.zoom}) translate(${-cx}px,${-cy}px);`;
      const left = e.position[0] - e.pivot[0] * s, top = e.position[1] - e.pivot[1] * s;
      let inner;
      if (e.tile) inner = `<div style="position:absolute;left:${left - w}px;top:${top}px;width:${w * 3}px;height:${h}px;background:url('${src}') repeat-x;background-size:${w}px ${h}px;"></div>`;
      else if (e.tint) inner = `<div style="position:absolute;left:${left}px;top:${top}px;width:${w}px;height:${h}px;background:${e.tint};-webkit-mask:url('${src}') 0 0/100% 100%;mask:url('${src}') 0 0/100% 100%;"></div>`;
      else inner = `<img src="${src}" style="position:absolute;left:${left}px;top:${top}px;width:${w}px;height:${h}px;">`;
      layers.push(`<div style="position:absolute;left:0;top:0;width:0;height:0;${tf}${blend}${alpha}">${inner}</div>`);
    }
  }
  return `<div class="stage">${layers.join('')}<div class="lab">${label}</div></div>`;
}

const tubesOff = (n) => /^tube_\d_(core|glow)$/.test(n) || /^win_/.test(n) || n === 'hatch_glow';
const altWins = (n, e) => /^win_/.test(n) && e.step % 2 === 1;
const panels = {
  a: stage({ cam: WIDE, hide: altWins, fg: true, label: 'a  wide, tubes lit, alternate windows, grey foreground silhouettes' }),
  b: stage({ cam: ESTABLISH, hide: altWins, label: 'b  establish (zoom 0.8), no silhouettes' }),
  c: stage({ cam: WIDE, hide: tubesOff, fg: true, label: 'c  wide, tubes off, windows off' }),
  d: stage({ cam: OUTRO, hide: () => false, label: 'd  outro (zoom 0.75), all windows' }),
  e: stage({ cam: WIDE, hide: altWins, label: 'e  wide, no silhouettes' }),
};
const css = `body{margin:0;background:#111;font:600 22px/1 system-ui;color:#fff}.stage{position:relative;width:1920px;height:1080px;overflow:hidden;background:#000}
.lab{position:absolute;left:14px;bottom:12px;background:#000a;padding:6px 10px;border-radius:4px}
.half{width:960px;height:540px;overflow:hidden;display:inline-block}.half>.stage{transform:scale(.5);transform-origin:0 0}.half .lab{font-size:36px}`;
const sheet = `<!doctype html><style>${css}</style><body>${panels.a}<div style="display:flex">${['b', 'c'].map((k) => `<div class="half">${panels[k]}</div>`).join('')}</div><div style="display:flex">${['d', 'e'].map((k) => `<div class="half">${panels[k]}</div>`).join('')}</div></body>`;

const dbg = process.argv[2];
const tmp = path.join(OUT_DIR, '.preview.html');
const browser = await puppeteer.launch({ headless: true, args: ['--force-color-profile=srgb', '--allow-file-access-from-files'] });
const page = await browser.newPage();
const shot = async (html, w, h, out) => {
  writeFileSync(tmp, html);
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
  mkdirSync(path.dirname(out), { recursive: true });
  await page.screenshot({ path: out, clip: { x: 0, y: 0, width: w, height: h } });
};
await shot(sheet, 1920, 2160, path.join(ROOT, 'docs/art/world-sheet.png'));
if (dbg) for (const k of Object.keys(panels)) await shot(`<!doctype html><style>${css}</style><body>${panels[k]}</body>`, 1920, 1080, path.join(dbg, `panel_${k}.png`));
await browser.close();
(await import('node:fs')).rmSync(tmp);
console.log('docs/art/world-sheet.png');
