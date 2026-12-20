// Ringed planet (cel-shaded, lit from screen-left), its glow disc, and two small moons.
import { INK } from '../style.mjs';
import { emit, rng, r1 } from './lib.mjs';

const C = [1500, 190], R = 210, TILT = -17, INCL = 0.2;
const LW = 3.6;
const BANDS = ['#3f4688', '#5a63ad', '#343a7a', '#7079bd', '#454d94', '#8d93d0', '#4f57a0', '#2f3472', '#6f9bbd', '#414890', '#626ab2', '#373d7e'];
const SHADOW = '#0b0e2a';

function planetBody() {
  const [cx, cy] = C;
  const rnd = rng(77);
  // latitude bands: each fills everything below its boundary curve, painter's order top to bottom
  let lat = 78;
  const bands = [`<rect x="${cx - R - 10}" y="${cy - R - 10}" width="${2 * R + 20}" height="${2 * R + 20}" fill="${BANDS[0]}"/>`];
  let i = 1;
  const lines = [];
  while (lat > -80) {
    const phi = (lat * Math.PI) / 180;
    const rx = R * Math.cos(phi) * 1.004, ry = rx * INCL, yb = cy - R * Math.sin(phi) * Math.sqrt(1 - INCL * INCL);
    const d = `M${r1(cx - rx)},${r1(yb)} A${r1(rx)},${r1(ry)} 0 0 0 ${r1(cx + rx)},${r1(yb)} L${cx + R + 10},${r1(yb)} L${cx + R + 10},${cy + R + 10} L${cx - R - 10},${cy + R + 10} L${cx - R - 10},${r1(yb)}Z`;
    bands.push(`<path d="${d}" fill="${BANDS[i % BANDS.length]}"/>`);
    if (rnd() < 0.5) lines.push(`<path d="M${r1(cx - rx * 0.86)},${r1(yb + ry * 0.5 + 3)} A${r1(rx)},${r1(ry)} 0 0 0 ${r1(cx + rx * rnd.range(-0.2, 0.5))},${r1(yb + ry + 3)}" fill="none" stroke="#a9b0e6" stroke-opacity="0.35" stroke-width="2" stroke-linecap="round"/>`);
    lat -= rnd.range(9, 21);
    i++;
  }
  // storms: flat ovals riding the bands
  const storms = [
    [cx - 70, cy + 52, 34, 11, '#8e93d2'], [cx + 40, cy - 78, 22, 7, '#353a78'], [cx - 120, cy - 20, 16, 5, '#9aa3dc'],
  ].map(([x, y, a, b, col]) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${col}" stroke="${INK}" stroke-opacity="0.5" stroke-width="1.6"/>`).join('');
  const unrot = `rotate(${-TILT} ${cx} ${cy})`;
  return `
    <clipPath id="pc"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath>
    <g transform="rotate(${TILT} ${cx} ${cy})">
      <g clip-path="url(#pc)">
        ${bands.join('')}${lines.join('')}${storms}
        <!-- ring shadow across the globe -->
        <path d="M${cx - R * 1.3},${cy + 4} A${R * 1.3},${R * 1.3 * INCL} 0 0 0 ${cx + R * 1.3},${cy + 4}" fill="none" stroke="${SHADOW}" stroke-opacity="0.3" stroke-width="9" transform="translate(0 -26)"/>
        <g transform="${unrot}">
          <!-- terminator: two flat shadow tones, light from screen-left -->
          <path fill-rule="evenodd" fill="${SHADOW}" fill-opacity="0.42" d="M${cx - R - 20},${cy - R - 20}h${2 * R + 40}v${2 * R + 40}h${-2 * R - 40}Z M${cx - 70 + R * 1.03},${cy - 22}a${R * 1.03},${R * 1.03} 0 1 0 ${-2.06 * R},0a${R * 1.03},${R * 1.03} 0 1 0 ${2.06 * R},0Z"/>
          <path fill-rule="evenodd" fill="${SHADOW}" fill-opacity="0.55" d="M${cx - R - 20},${cy - R - 20}h${2 * R + 40}v${2 * R + 40}h${-2 * R - 40}Z M${cx - 190 + R * 1.06},${cy - 44}a${R * 1.06},${R * 1.06} 0 1 0 ${-2.12 * R},0a${R * 1.06},${R * 1.06} 0 1 0 ${2.12 * R},0Z"/>
          <!-- lit limb -->
          <path fill-rule="evenodd" fill="#cdd6ff" fill-opacity="0.3" d="M${cx - R - 20},${cy - R - 20}h${2 * R + 40}v${2 * R + 40}h${-2 * R - 40}Z M${cx + 13 + R},${cy + 4}a${R},${R} 0 1 0 ${-2 * R},0a${R},${R} 0 1 0 ${2 * R},0Z"/>
        </g>
      </g>
      <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${INK}" stroke-width="${LW}"/>
    </g>`;
}

/** Ring annuli in the tilted frame. half = 'back' (far side, above the equator line) or 'front'. */
function ring(half) {
  const [cx, cy] = C;
  const ann = (a, b) => {
    const e = (r) => `M${r1(cx - r)},${cy}a${r1(r)},${r1(r * INCL)} 0 1 0 ${r1(2 * r)},0a${r1(r)},${r1(r * INCL)} 0 1 0 ${r1(-2 * r)},0Z`;
    return e(R * b) + e(R * a);
  };
  const rings = [
    [1.26, 1.36, '#3f5f86', 0.55], [1.39, 1.56, '#8fb4c9', 0.85], [1.56, 1.69, '#6f97b3', 0.85],
    [1.745, 1.93, '#7ea6bf', 0.8], [1.93, 2.03, '#55789a', 0.7], [2.07, 2.1, '#4c6c8e', 0.5],
  ];
  const clipY = half === 'back' ? cy - 200 : cy;
  const edge = (r) => `<ellipse cx="${cx}" cy="${cy}" rx="${r1(R * r)}" ry="${r1(R * r * INCL)}" fill="none" stroke="${INK}" stroke-width="2.2" stroke-opacity="0.8"/>`;
  // the globe's shadow falls on the far-right part of the ring
  const shadow = half === 'back'
    ? `<path d="M${cx + R * 0.55},${cy - 200} L${cx + R * 2.3},${cy - 200} L${cx + R * 2.3},${cy} L${cx + R * 0.86},${cy} Q${cx + R * 1.2},${cy - 40} ${cx + R * 1.75},${cy - 200}Z" fill="${SHADOW}" fill-opacity="0.62" clip-path="url(#ra)"/>`
    : '';
  return `
    <clipPath id="rh"><rect x="${cx - 500}" y="${clipY}" width="1000" height="200"/></clipPath>
    <clipPath id="ra"><path clip-rule="evenodd" d="${ann(1.26, 2.1)}"/></clipPath>
    <g transform="rotate(${TILT} ${cx} ${cy})"><g clip-path="url(#rh)">
      ${rings.map(([a, b, col, op]) => `<path fill-rule="evenodd" d="${ann(a, b)}" fill="${col}" fill-opacity="${op}"/>`).join('')}
      ${shadow}
      ${edge(1.26)}${edge(1.39)}${edge(1.69)}${edge(1.745)}${edge(2.03)}
      <ellipse cx="${cx}" cy="${cy}" rx="${R * 1.47}" ry="${R * 1.47 * INCL}" fill="none" stroke="#d5ecf2" stroke-opacity="0.45" stroke-width="2"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${R * 1.84}" ry="${R * 1.84 * INCL}" fill="none" stroke="#d5ecf2" stroke-opacity="0.3" stroke-width="1.6"/>
    </g></g>`;
}

function moon(cx, cy, r, base, shade, seed) {
  const rnd = rng(seed);
  const craters = [];
  for (let i = 0; i < Math.round(r / 5); i++) {
    const a = rnd() * 6.28, d = rnd() * r * 0.7, cr = rnd.range(r * 0.08, r * 0.2);
    craters.push(`<ellipse cx="${r1(cx + Math.cos(a) * d)}" cy="${r1(cy + Math.sin(a) * d)}" rx="${r1(cr)}" ry="${r1(cr * 0.8)}" fill="${shade}" opacity="0.8"/>`);
  }
  return `<clipPath id="m${seed}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>
    <g clip-path="url(#m${seed})"><circle cx="${cx}" cy="${cy}" r="${r}" fill="${base}"/>${craters.join('')}
    <path fill-rule="evenodd" fill="${SHADOW}" fill-opacity="0.62" d="M${cx - r - 5},${cy - r - 5}h${2 * r + 10}v${2 * r + 10}h${-2 * r - 10}Z M${r1(cx - r * 0.42 + r * 1.04)},${r1(cy - r * 0.1)}a${r1(r * 1.04)},${r1(r * 1.04)} 0 1 0 ${r1(-2.08 * r)},0a${r1(r * 1.04)},${r1(r * 1.04)} 0 1 0 ${r1(2.08 * r)},0Z"/></g>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${INK}" stroke-width="${r > 20 ? 3 : 2.2}"/>`;
}

export async function buildPlanets() {
  const [cx, cy] = C;
  const P = 0.08;
  await emit('planet_glow', {
    defs: `<radialGradient id="g"><stop offset="0" stop-color="#fff" stop-opacity="0.55"/><stop offset="0.42" stop-color="#fff" stop-opacity="0.3"/><stop offset="0.7" stop-color="#fff" stop-opacity="0.1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`,
    body: `<circle cx="${cx}" cy="${cy}" r="520" fill="url(#g)"/>`,
    box: [cx - 520, cy - 520, 1040, 1040], layer: 'planets', z: 0, scale: 0.5, parallax: P, blend: 'add', trim: false, pivot: C,
    extra: { tint: '#5a6cff', alpha: 0.55 },
  });
  const box = [cx - 470, cy - 260, 940, 520];
  await emit('ring_back', { body: ring('back'), box, layer: 'planets', z: 1, parallax: P, pivot: C });
  await emit('planet', { body: planetBody(), box, layer: 'planets', z: 2, parallax: P, pivot: C });
  await emit('ring_front', { body: ring('front'), box, layer: 'planets', z: 3, parallax: P, pivot: C });
  await emit('moon_a', { body: moon(120, 140, 31, '#8d8fb8', '#6a6c98', 5), box: [80, 100, 80, 80], layer: 'planets', z: 4, parallax: 0.05, pivot: [120, 140] });
  await emit('moon_b', { body: moon(640, 236, 14, '#a9cfd6', '#7fa6b4', 9), box: [618, 214, 44, 44], layer: 'planets', z: 5, parallax: 0.04, pivot: [640, 236] });
}
