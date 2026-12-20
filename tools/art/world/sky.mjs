// Sky gradient + nebula wash, tileable star strips, star streak, vignette and grain.
import { PALETTE } from '../style.mjs';
import { emit, WORLD, rng, r1 } from './lib.mjs';

const { x0, y0, w: W, h: H } = WORLD;

export async function buildSky() {
  // Nebula clouds: fractal noise thresholded to a soft-edged alpha, in two tones, so it reads as
  // layered flat washes (graphic-novel sky) instead of a photographic blur.
  const neb = (id, seed, freq, gain, bias, blur) => `
    <filter id="${id}" filterUnits="userSpaceOnUse" x="${x0}" y="${y0}" width="${W}" height="${H}" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="5" seed="${seed}" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${gain} 0 0 0 ${bias}" result="a"/>
      <feGaussianBlur in="a" stdDeviation="${blur}" result="ab"/>
      <feComposite in="SourceGraphic" in2="ab" operator="in"/>
    </filter>`;
  const defs = `
    <linearGradient id="base" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#03040f"/>
      <stop offset="0.3" stop-color="${PALETTE.space}"/>
      <stop offset="0.55" stop-color="#0b1030"/>
      <stop offset="0.72" stop-color="#121238"/>
      <stop offset="1" stop-color="#090b22"/>
    </linearGradient>
    <radialGradient id="wash1" gradientUnits="userSpaceOnUse" cx="560" cy="250" r="1150" gradientTransform="translate(560 250) rotate(-16) scale(1 0.5) translate(-560 -250)">
      <stop offset="0" stop-color="#3a2a86" stop-opacity="0.85"/>
      <stop offset="0.55" stop-color="${PALETTE.nebula}" stop-opacity="0.6"/>
      <stop offset="1" stop-color="${PALETTE.nebula}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="wash2" gradientUnits="userSpaceOnUse" cx="1250" cy="430" r="1000" gradientTransform="translate(1250 430) rotate(-10) scale(1 0.42) translate(-1250 -430)">
      <stop offset="0" stop-color="#4a2f8f" stop-opacity="0.8"/>
      <stop offset="0.6" stop-color="#2b2470" stop-opacity="0.5"/>
      <stop offset="1" stop-color="#2b2470" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="wash3" gradientUnits="userSpaceOnUse" cx="250" cy="120" r="700">
      <stop offset="0" stop-color="#1f5a78" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#1f5a78" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="ember" gradientUnits="userSpaceOnUse" cx="1830" cy="560" r="820" gradientTransform="translate(1830 560) scale(1 0.55) translate(-1830 -560)">
      <stop offset="0" stop-color="${PALETTE.ember}" stop-opacity="0.3"/>
      <stop offset="0.4" stop-color="#8a3358" stop-opacity="0.2"/>
      <stop offset="1" stop-color="#5a2a6a" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="emberCore" gradientUnits="userSpaceOnUse" cx="1880" cy="560" r="620" gradientTransform="translate(1880 560) scale(1 0.42) translate(-1900 -575)">
      <stop offset="0" stop-color="#ff8a5a" stop-opacity="0.42"/>
      <stop offset="1" stop-color="${PALETTE.ember}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowSoft" gradientUnits="userSpaceOnUse" cx="900" cy="380" r="1300" gradientTransform="translate(900 380) scale(1 0.5) translate(-900 -380)">
      <stop offset="0" stop-color="#2a2a78" stop-opacity="0.3"/>
      <stop offset="1" stop-color="#2a2a78" stop-opacity="0"/>
    </radialGradient>
    ${neb('n1', 11, '0.0016 0.0030', 5.2, -2.55, 5)}
    ${neb('n2', 11, '0.0016 0.0030', 7.5, -4.2, 3)}
    ${neb('n3', 29, '0.0022 0.0042', 6.0, -3.2, 4)}
    ${neb('n4', 53, '0.0030 0.0050', 7.0, -3.85, 3)}`;
  const full = `x="${x0}" y="${y0}" width="${W}" height="${H}"`;
  const body = `
    <rect ${full} fill="url(#base)"/>
    <rect ${full} fill="url(#glowSoft)"/>
    <rect ${full} fill="url(#wash1)" filter="url(#n1)" opacity="0.75"/>
    <rect ${full} fill="url(#wash2)" filter="url(#n3)" opacity="0.7"/>
    <rect ${full} fill="url(#wash1)" filter="url(#n2)" opacity="0.6"/>
    <rect ${full} fill="url(#wash3)" filter="url(#n4)" opacity="0.6"/>
    <rect ${full} fill="url(#ember)"/>
    <rect ${full} fill="url(#emberCore)" filter="url(#n3)" opacity="0.8"/>
`;
  await emit('sky', { body, defs, box: [x0, y0, W, H], layer: 'sky', z: 0, scale: 1, parallax: 0, trim: false });
}

const STAR_COLS = ['#ffffff', '#ffffff', '#dfeaff', '#cfd8ff', '#bfe6ee', '#ffe6c8', '#e6d4ff'];

function starStrip(seed, count, { rMin, rMax, aMin, aMax, glints = 0, h }) {
  const R = rng(seed);
  const out = [];
  const put = (fn, x, pad) => {
    out.push(fn(x));
    if (x - x0 < pad) out.push(fn(x + W));
    if (x0 + W - x < pad) out.push(fn(x - W));
  };
  for (let i = 0; i < count; i++) {
    const x = x0 + R() * W, y = y0 + R() ** 1.15 * h;
    const big = R() ** 3;
    const r = rMin + (rMax - rMin) * big, a = aMin + (aMax - aMin) * R(), col = R.pick(STAR_COLS);
    put((xx) => `<circle cx="${r1(xx)}" cy="${r1(y)}" r="${r1(r)}" fill="${col}" opacity="${r1(a)}"/>`, x, 6);
  }
  for (let i = 0; i < glints; i++) {
    let x = x0 + R() * W, y = y0 + 40 + R() * (h - 240);
    // keep big glints off the DJ's head and shoulders
    while (x > 640 && x < 1280 && y > 20 && y < 460) { x = x0 + R() * W; y = y0 + 40 + R() * (h - 240); }
    const L = R.range(8, 17), t = L * 0.11, col = R.pick(['#ffffff', '#dff3ff', '#fff0dc']);
    const rot = R.range(-8, 8);
    put((xx) => `<g transform="translate(${r1(xx)} ${r1(y)}) rotate(${r1(rot)})">
        <circle r="${r1(L * 0.9)}" fill="url(#halo)" opacity="0.5"/>
        <path d="M0,${-L} Q${t},${-t} ${L * 0.72},0 Q${t},${t} 0,${L} Q${-t},${t} ${-L * 0.72},0 Q${-t},${-t} 0,${-L}Z" fill="${col}"/>
        <circle r="${r1(L * 0.16)}" fill="#ffffff"/></g>`, x, 40);
  }
  return out.join('');
}

export async function buildStars() {
  const h = 1340; // stars cover y -420 .. 920; below that the roof and booth hide the sky
  const halo = `<radialGradient id="halo"><stop offset="0" stop-color="#cfe6ff" stop-opacity="0.9"/><stop offset="1" stop-color="#cfe6ff" stop-opacity="0"/></radialGradient>`;
  await emit('stars_far', {
    body: starStrip(101, 1500, { rMin: 0.45, rMax: 1.35, aMin: 0.25, aMax: 0.85, h }),
    box: [x0, y0, W, h], layer: 'starsFar', scale: 1.5, parallax: 0.02, tile: true, trim: false,
  });
  await emit('stars_near', {
    body: starStrip(202, 150, { rMin: 1.2, rMax: 2.8, aMin: 0.55, aMax: 1, glints: 13, h }),
    defs: halo,
    box: [x0, y0, W, h], layer: 'starsNear', scale: 1.5, parallax: 0.06, tile: true, trim: false,
  });
  // Single soft horizontal streak for drops (white, tint/stretch in code).
  await emit('star_streak', {
    defs: `<radialGradient id="s"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset="0.25" stop-color="#fff" stop-opacity="0.55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
           <radialGradient id="s2"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`,
    body: `<ellipse cx="300" cy="12" rx="298" ry="5" fill="url(#s)"/><ellipse cx="300" cy="12" rx="200" ry="1.6" fill="#fff" opacity="0.8"/><ellipse cx="470" cy="12" rx="26" ry="10" fill="url(#s2)" opacity="0.8"/>`,
    box: [0, 0, 600, 24], layer: 'fx', z: 0, scale: 1, parallax: 0, blend: 'add', trim: false, pivot: [470, 12],
    extra: { visible: false },
  });
}

export async function buildFx() {
  await emit('vignette', {
    defs: `<radialGradient id="v" gradientUnits="userSpaceOnUse" cx="960" cy="500" r="1180" gradientTransform="translate(960 500) scale(1 0.62) translate(-960 -500)">
      <stop offset="0.5" stop-color="#03040d" stop-opacity="0"/><stop offset="0.8" stop-color="#03040d" stop-opacity="0.28"/><stop offset="1" stop-color="#03040d" stop-opacity="0.66"/></radialGradient>`,
    body: `<rect width="1920" height="1080" fill="url(#v)"/>`,
    box: [0, 0, 1920, 1080], layer: 'fx', z: 10, scale: 0.5, parallax: 1, trim: false,
    extra: { screenSpace: true },
  });
  await emit('grain', {
    defs: `<filter id="g" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="8" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 0.85  0 0 0 0 0.88  0 0 0 0 1  0 0 0 0.2 -0.085"/></filter>`,
    body: `<rect width="256" height="256" filter="url(#g)"/>`,
    box: [0, 0, 256, 256], layer: 'fx', z: 11, scale: 1, parallax: 1, tile: true, trim: false,
    extra: { screenSpace: true },
  });
}
