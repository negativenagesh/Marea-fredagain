// Stylised steam: puffy ink-outlined clouds (pale ice, one shadow tone) and small wisps.
import { INK, PALETTE } from '../style.mjs';
import { emit, rng, r1, mix } from './lib.mjs';

const LIGHT = '#dff2f3', MID = PALETTE.ice, SHADE = mix(PALETTE.ice, PALETTE.iceDeep, 0.75);

function puff(seed, w, h, n, { wisp = false } = {}) {
  const R = rng(seed);
  const cs = [];
  if (wisp) {
    // a comma of shrinking lobes, curling as it trails off to screen-right
    let x = -w * 0.42;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), r = h * 0.52 * (1 - 0.72 * u) * R.range(0.9, 1.1);
      cs.push([x, Math.sin(u * 2.6 + seed) * h * 0.32 - u * h * 0.2, r]);
      x += r * 1.25;
    }
  } else for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0.5 : i / (n - 1);
    // bigger lobes in the middle, the trailing (screen-right) end breaks into small lobes
    const env = Math.sin(Math.PI * (0.12 + 0.8 * u)) ** 0.8;
    const r = h * (wisp ? 0.3 : 0.36) * (0.55 + 0.6 * env) * R.range(0.8, 1.12);
    cs.push([(-0.5 + u) * (w - h * 0.6) + R.range(-8, 8), R.range(-0.16, 0.16) * h * (1 - env * 0.5) + (wisp ? Math.sin(u * 3) * h * 0.2 : 0), r]);
  }
  if (!wisp) for (let i = 0; i < Math.ceil(n / 2); i++) cs.push([R.range(-0.3, 0.3) * w, -h * R.range(0.12, 0.26), h * R.range(0.2, 0.3)]);
  const id = `p${seed}`;
  const circ = (c, extra = '', dx = 0, dy = 0, k = 1) => `<circle cx="${r1(c[0] + dx)}" cy="${r1(c[1] + dy)}" r="${r1(c[2] * k)}" ${extra}/>`;
  const lw = wisp ? 3 : 4;
  const arcs = cs.filter((_, i) => i % 2 === 0).map((c) => {
    const rr = c[2] * 0.62, a0 = R.range(2.6, 3.6), a1 = a0 + R.range(0.9, 1.5);
    return `<path d="M${r1(c[0] + Math.cos(a0) * rr)},${r1(c[1] + Math.sin(a0) * rr)} A${r1(rr)},${r1(rr)} 0 0 1 ${r1(c[0] + Math.cos(a1) * rr)},${r1(c[1] + Math.sin(a1) * rr)}" fill="none" stroke="${INK}" stroke-opacity="0.55" stroke-width="${wisp ? 1.4 : 1.8}" stroke-linecap="round"/>`;
  }).join('');
  const body = `<clipPath id="${id}">${cs.map((c) => circ(c)).join('')}</clipPath>
    <g opacity="${wisp ? 0.86 : 0.94}">
      <g fill="${INK}" stroke="${INK}" stroke-width="${lw * 2}">${cs.map((c) => circ(c)).join('')}</g>
      <g clip-path="url(#${id})">
        <rect x="${-w}" y="${-h}" width="${2 * w}" height="${2 * h}" fill="${SHADE}"/>
        <g fill="${MID}">${cs.map((c) => circ(c, '', -c[2] * 0.1, -c[2] * 0.16, 0.92)).join('')}</g>
        <g fill="${LIGHT}">${cs.map((c) => circ(c, '', -c[2] * 0.2, -c[2] * 0.3, 0.7)).join('')}</g>
        ${arcs}
      </g>
    </g>`;
  return body;
}

export async function buildSteam() {
  const specs = [[310, 150, 7], [250, 140, 6], [360, 170, 9], [200, 120, 5], [280, 170, 6], [230, 110, 6]];
  for (let i = 0; i < specs.length; i++) {
    const [w, h, n] = specs[i];
    await emit(`steam_${i}`, { body: puff(40 + i * 7, w, h, n), box: [-w, -h, 2 * w, 2 * h], layer: 'steam', z: i, scale: 2, parallax: 0.5, pivot: [0, 0], extra: { group: 'steam', sprite: true } });
  }
  const wisps = [[130, 50, 6], [100, 42, 5], [160, 56, 7]];
  for (let i = 0; i < wisps.length; i++) {
    const [w, h, n] = wisps[i];
    await emit(`steam_wisp_${i}`, { body: puff(90 + i * 5, w, h, n, { wisp: true }), box: [-w, -h * 2, 2 * w, 4 * h], layer: 'steam', z: 10 + i, scale: 2, parallax: 0.5, pivot: [0, 0], extra: { group: 'steam', sprite: true } });
  }
}
