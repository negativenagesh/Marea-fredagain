// The booth: table, five units, cables. Each builder pushes static art into the
// scene's base layers and registers moving parts / lit overlays.
import {
  Unit, scene, C, P, INK, A, Pth, Ell, Cir, Ln, Grp, f1, lerp, mix, rng, bowY, unlit,
  knob, fader, jog, pad, button, keys, screen, vu, led, ledDot, ledBtn, screw, vents, pips, cable, plug, socket, addProp,
} from './lib.mjs';

export const units = {};

// ------------------------------------------------------------------ table
export function buildTable() {
  const far = [], n = 48;
  for (let i = 0; i <= n; i++) { const x = lerp(-240, 2160, i / n); far.push([x, 780 + bowY(x)]); }
  const curve = (dy) => far.map(([x, y]) => [x, y + dy]);
  let g = Pth([...far, [2160, 1215], [-240, 1215]], { f: C.table });
  // far lip catching the tube lights, then the ink edge
  g += Pth([...curve(0), ...curve(9).reverse()], { f: C.tableHi });
  g += Pth(curve(9), { s: C.tableLo, w: 2 }, false);
  g += Pth(curve(1.5), { s: INK, w: 3.6 }, false);
  // flight-case top: seams following the bow and a few boards fanning to the vanishing point
  for (const [dy, o] of [[72, 0.55], [178, 0.5], [262, 0.45]]) g += Pth(curve(dy), { s: C.tableLo, w: 2, o }, false) + Pth(curve(dy + 2), { s: C.tableHi, w: 1, o: 0.35 }, false);
  for (const x of [-120, 250, 640, 1010, 1380, 1750, 2090]) {
    const a = [lerp(960, x, 0.62), 790 + bowY(lerp(960, x, 0.62))], b = [lerp(960, x, 1.02), 1215];
    g += Ln(a, b, { s: C.tableLo, w: 2, o: 0.5 });
  }
  // gaffer tape crosses + a plain sticker, so bare table still has detail
  const tape = (x, y, w, h, deg, f = '#2f2b33') => Grp(`<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" ${A({ f, s: INK, w: 1.6 })}/>` + Ln([-w / 2 + 3, -h / 2 + 2.5], [w / 2 - 3, -h / 2 + 2.5], { s: '#ffffff', w: 1, o: 0.18 }), `transform="translate(${x} ${y}) rotate(${deg})"`);
  g += tape(742, 1012, 58, 15, -32) + tape(1318, 1002, 64, 15, 24, '#b9b3a2') + tape(520, 1040, 70, 16, 8, '#b9b3a2') + tape(1500, 1046, 52, 15, -12);
  // power strip on the right, rocker switch glowing faintly
  let ps = `<rect x="-92" y="-17" width="184" height="34" rx="5" ${A({ f: '#d8d2c0', s: INK, w: 3 })}/><rect x="-92" y="7" width="184" height="10" rx="4" ${A({ f: '#a9a391' })}/><rect x="-92" y="-17" width="184" height="34" rx="5" ${A({ s: INK, w: 3 })}/>`;
  for (let i = 0; i < 4; i++) ps += `<rect x="${-78 + i * 34}" y="-10" width="24" height="17" rx="3" ${A({ f: '#2a2b33', s: INK, w: 1.6 })}/>` + Cir(-71 + i * 34, -1.5, 1.8, { f: '#d8d2c0' }) + Cir(-61 + i * 34, -1.5, 1.8, { f: '#d8d2c0' });
  ps += `<rect x="62" y="-10" width="20" height="17" rx="2" ${A({ f: P.ember, s: INK, w: 1.6 })}/>` + Ln([66, -6], [78, -6], { s: '#ffffff', w: 1.4, o: 0.6 });
  g += cable('M1640 1012C1700 1000 1760 1040 1840 1022S2000 1060 2130 1040', C.cableC, 6);
  g += Grp(ps, 'transform="translate(1552 1024) rotate(-5)"');
  g += cable('M1500 1016C1492 996 1470 990 1462 972', C.cableC, 5) + cable('M1534 1013C1540 990 1580 996 1590 975', C.cableB, 4.5);
  // two memory sticks and a coiled spare lead on the left
  const stick = (x, y, deg, col) => Grp(`<rect x="-16" y="-6" width="24" height="12" rx="2" ${A({ f: col, s: INK, w: 1.8 })}/><rect x="8" y="-4.5" width="10" height="9" ${A({ f: C.metal, s: INK, w: 1.5 })}/>` + Ln([-12, -3], [4, -3], { s: '#ffffff', w: 1, o: 0.5 }), `transform="translate(${x} ${y}) rotate(${deg})"`);
  g += stick(232, 1000, -24, P.ember) + stick(268, 1016, 18, P.ice);
  g += cable('M40 1010C40 984 150 984 150 1010S40 1040 46 1014C52 992 140 992 140 1012S70 1034 64 1016', C.cableB, 4.5);
  scene.table.push(g);
}

// ------------------------------------------------------------------ mixer (hero)
export function buildMixer() {
  const M = (units.mixer = new Unit({ key: 'mixer', at: [1010, 799], W: 560, D: 430, h: 50, rot: -1.5, vx: 1004 }));
  M.add(M.body({ top: '#2c2f3d', front: '#3b3e4d' }));
  const L0 = -267, SW = 112, ZE = 282; // control deck ends / info deck starts
  M.add(M.rr(-272, 3, 272, ZE - 2, 7, { f: '#262936', s: INK, w: 1.6 }));
  M.add(M.rr(-272, ZE + 4, 272, 424, 7, { f: '#22242f', s: INK, w: 1.6 }));
  M.add(M.sheen(0.1, 0.045));
  for (const [u, w] of [[-263, 11], [263, 11], [-263, ZE - 9], [263, ZE - 9], [-263, ZE + 12], [263, ZE + 12], [-263, 417], [263, 417]]) M.add(screw(M, u, w, 3.6));

  // crossfader along the DJ edge
  M.add(M.rr(-150, 3.5, 40, 29, 4, { f: '#1f212b', s: INK, w: 1.2 }));
  fader(M, [-124, 16], [14, 16], { name: 'mixer.xfader', capW: 21, capL: 17, hc: 12, color: 'brass', plateW: 9.5, marks: 9 });
  ledDot(M, -140, 16, 3.2, P.ledBlue); ledDot(M, 30, 16, 3.2, P.ledRed);
  // curve toggles + signal lights on the rest of that edge
  for (const u of [70, 104, 138]) {
    M.add(M.rr(u - 11, 9, u + 11, 24, 3, { f: C.panelLo, s: INK, w: 1.2 }));
    const k = u === 104 ? 5 : -5, a = M.p(u, 16.5), b = M.p(u + k, 16.5, 9);
    M.add(M.ci(u, 16.5, 5, { f: C.metalLo, s: INK, w: 1.1 }, 0, 12) + Ln(a, b, { s: INK, w: 5.5 }) + Ln(a, b, { s: C.metalHi, w: 2.8 }));
  }
  M.add(M.rr(-262, 9, -172, 24, 3, { f: C.panelLo, s: INK, w: 1.2 }));
  for (let i = 0; i < 4; i++) ledDot(M, -250 + i * 22, 16.5, 3, [P.ledGreen, P.ledGreen, P.ledAmber, P.ledRed][i]);

  const ROWS = { filter: 60, low: 124, mid: 188, hi: 252 };
  for (let i = 0; i < 4; i++) {
    const left = L0 + SW * i, lA = left + 29, lB = left + 81, ch = i + 1;
    M.add(M.rr(left + 2, 33, left + SW - 2, ZE - 4, 5, { f: i % 2 ? '#2a2d3a' : '#2f3241', s: C.seam, w: 1.4 }));
    M.add(M.ln(left + 55, 40, left + 55, ZE - 10, { s: C.seam, w: 1.2, o: 0.8 }));
    M.add(pips(M, lA, 38.5, ch, 5.5));
    M.add(M.poly([[lB - 21, 96], [lB - 26, 96], [lB - 26, ZE - 8], [lB - 21, ZE - 8]], { s: C.tick, w: 1, o: 0.7 }, 0, false));
    M.add(M.poly([[lA - 5, 199], [lA + 5, 199], [lA, 205]], { f: C.tick }));
    fader(M, [lA, 56], [lA, 184], { name: `mixer.ch${ch}.fader`, capW: 31, capL: 15, hc: 12, color: 'pale', plateW: 20, marks: 13 });
    knob(M, lA, 230, { name: `mixer.ch${ch}.gain`, rb: 13, rc: 10.5, hk: 12, cap: 'ice', ticks: 9 });
    ledBtn(M, lA - 18, 258, lA + 8, 274, P.ledAmber);
    ledDot(M, lA + 20, 258, 2.8, P.ledGreen); ledDot(M, lA + 20, 270, 2.8, P.ledRed);
    knob(M, lB, ROWS.filter, { name: `mixer.ch${ch}.filter`, rb: 17, rc: 13.5, hk: 15, cap: 'brass', ticks: 13 });
    for (const band of ['low', 'mid', 'hi']) knob(M, lB, ROWS[band], { name: `mixer.ch${ch}.${band}`, rb: 14.5, rc: 11.5, hk: 13, cap: 'pale' });
    // band icons printed beside the EQ: bar stacks of 1/2/3
    ['low', 'mid', 'hi'].forEach((bnd, k) => { for (let j = 0; j <= k; j++) M.add(M.ln(lB + 23, ROWS[bnd] - 4 + j * 4, lB + 28, ROWS[bnd] - 4 + j * 4, { s: C.tick, w: 1.2 })); });
  }
  // master column
  const mu = 224;
  M.add(M.rr(183, 33, 268, ZE - 4, 5, { f: '#232530', s: C.seam, w: 1.4 }));
  knob(M, mu, 70, { name: 'mixer.master', rb: 21, rc: 16.5, hk: 17, cap: 'ember', ticks: 13 });
  knob(M, mu, 142, { name: 'mixer.fx.level', rb: 15.5, rc: 12.5, hk: 14, cap: 'ice' });
  knob(M, mu, 208, { name: 'mixer.fx.select', rb: 15.5, rc: 12.5, hk: 14, cap: 'dark', ticks: 8, dots: true });
  knob(M, 204, 260, { rb: 10, rc: 8, hk: 10, cap: 'metal', ticks: 7, rot: -50 });
  ledDot(M, 246, 260, 3.4, P.ledGreen);
  M.add(M.ci(246, 260, 7, { s: C.metalLo, w: 1.2 }));

  // info deck (camera side): screen, meters, FX buttons
  const I = ZE + 4;
  screen(M, -250, I + 16, -42, I + 124, { name: 'screen_mixer', seed: 7, bars: 46 });
  M.add(M.rr(-30, I + 9, 110, I + 132, 5, { f: '#1c1e27', s: INK, w: 1.3 }));
  [-14, 8, 30, 52].forEach((u, i) => { vu(M, u, I + 18, I + 117, { name: `vu_ch${i + 1}`, width: 10 }); M.add(pips(M, u, I + 125, i + 1, 3.4)); });
  vu(M, 88, I + 18, I + 117, { name: 'vu_master', width: 20 });
  M.add(M.ln(85, I + 125, 91, I + 125, { s: C.tick, w: 1.4 }));
  const fxc = [P.ledBlue, P.ledBlue, P.ledAmber, P.ledAmber, P.ledGreen, P.ledRed, P.ice, P.ember];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) ledBtn(M, 124 + c * 35, I + 16 + r * 30, 150 + c * 35, I + 36 + r * 30, fxc[r * 4 + c]);
  knob(M, 142, I + 108, { rb: 11, rc: 8.8, hk: 11, cap: 'pale', ticks: 7, rot: 40 });
  knob(M, 186, I + 108, { rb: 11, rc: 8.8, hk: 11, cap: 'pale', ticks: 7, rot: -70 });
  M.add(vents(M, 214, I + 90, 258, I + 126, 7));

  // rear face toward the camera: sockets
  M.add(M.facePoly([[-255, 9], [255, 9], [255, 41], [-255, 41]], { f: '#2b2d39', s: INK, w: 1.4 }));
  const sk = [-232, -196, -160, -124, -60, -16, 150, 186, 222];
  for (const u of sk) { const [x, y] = M.face(u, 25); M.add(socket(x, y, Math.abs(u) < 80 ? 11.5 : 8.5)); }
  M.add(M.facePoly([[30, 17], [112, 17], [112, 34], [30, 34]], { f: '#0c0d12', s: INK, w: 1.4 }));
  for (let i = 0; i < 8; i++) { const [x, y] = M.face(37 + i * 9.6, 25.5); M.add(`<rect x="${f1(x - 2)}" y="${f1(y - 3)}" width="4" height="6" ${A({ f: P.brassDark })}/>`); }
  scene.units.push({ key: 'mixer', z: 5, svg: () => M.out.join('') });
  return M;
}

// ------------------------------------------------------------------ sampler
export function buildSampler() {
  const S = (units.sampler = new Unit({ key: 'sampler', at: [602, 801], W: 264, D: 282, h: 30, rot: 2, vx: 700 }));
  S.add(S.body({ top: '#383842', front: '#45454f', bevel: '#55566a' }));
  S.add(S.rr(-129, 4, 129, 100, 6, { f: '#2c2c35', s: INK, w: 1.5 }));
  keys(S, -122, 122, 13, 92, 11, { name: 'sampler.keys' });
  // step lights
  S.add(S.rr(-127, 103, 127, 117, 3, { f: '#17181f', s: INK, w: 1.2 }));
  for (let i = 0; i < 8; i++) ledDot(S, -108 + i * 31, 110, 3.6, i % 4 === 0 ? P.ledAmber : P.ledRed);
  const pc = [P.ember, P.ledAmber, P.ice, P.ledBlue, P.ledGreen, P.ember, P.brass, P.ice];
  S.add(S.rr(-127, 121, 127, 239, 6, { f: '#22232b', s: INK, w: 1.5 }));
  S.add(S.sheen(0.2, 0.05));
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) pad(S, -90 + c * 60, 151 + r * 58, 48, { name: `sampler.pad${r * 4 + c + 1}`, color: pc[r * 4 + c] });
  screen(S, -120, 249, -34, 275, { name: 'screen_sampler', seed: 21, bars: 20, accent: P.ledGreen });
  [0, 40, 80].forEach((u, i) => knob(S, u, 262, { rb: 10, rc: 8, hk: 9, cap: ['ember', 'pale', 'pale'][i], ticks: 7, rot: [-40, 60, 10][i] }));
  ledDot(S, 112, 255, 3.2, P.ledGreen); ledDot(S, 112, 270, 3.2, P.ledBlue);
  for (const [u, w] of [[-127, 244], [127, 244]]) S.add(screw(S, u, w, 3));
  // camera-side face: sockets
  S.add(S.facePoly([[-120, 6], [120, 6], [120, 25], [-120, 25]], { f: '#30303a', s: INK, w: 1.3 }));
  for (const u of [-110, -78, -46, 20, 52, 106]) { const [x, y] = S.face(u, 15.5); S.add(socket(x, y, 7)); }
  scene.units.push({ key: 'sampler', z: 4, svg: () => S.out.join('') });
  return S;
}

// ------------------------------------------------------------------ decks
export function buildDeckR() {
  const R = (units.deckR = new Unit({ key: 'deckR', at: [1532, 799], W: 500, D: 300, h: 40, rot: 4, vx: 1450 }));
  R.add(R.body({ top: '#272a37', front: '#363949' }));
  R.add(R.rr(-244, 5, -122, 295, 6, { f: '#20222c', s: INK, w: 1.4 }));
  R.add(R.sheen(0.3, 0.045));
  jog(R, 8, 142, 110, { name: 'deckR.jog', ringName: 'ring_deckR', ringColor: P.ledBlue, label: [P.ember, P.ice] });
  button(R, -207, 46, { name: 'deckR.play', r: 19, color: P.ledGreen, icon: 'play' });
  button(R, -147, 46, { name: 'deckR.cue', r: 19, color: P.ledAmber, icon: 'cue' });
  fader(R, [-207, 104], [-207, 226], { name: 'deckR.pitch', capW: 30, capL: 15, color: 'dark', plateW: 19 });
  ledDot(R, -207, 252, 3.2, P.ledGreen);
  const hc = [P.ember, P.ledAmber, P.ice, P.ledGreen];
  for (let i = 0; i < 4; i++) ledBtn(R, -168, 96 + i * 36, -134, 120 + i * 36, hc[i]);
  ledBtn(R, -168, 246, -134, 262, P.ledBlue);
  // right column: screen, browse knob, loop buttons
  screen(R, 150, 22, 240, 104, { name: 'screen_deckR', seed: 3, bars: 14 });
  knob(R, 200, 150, { rb: 16, rc: 12.5, hk: 12, cap: 'metal', ticks: 0, rot: 25 });
  ledBtn(R, 174, 188, 201, 206, P.ledAmber); ledBtn(R, 209, 188, 236, 206, P.ledAmber);
  ledBtn(R, 174, 218, 201, 236, P.ledRed); ledBtn(R, 209, 218, 236, 236, P.ledBlue);
  R.add(vents(R, 176, 254, 236, 284, 8));
  for (const [u, w] of [[-240, 9], [242, 9], [-98, 288], [242, 290]]) R.add(screw(R, u, w, 3.6));
  // printed arc under the jog (near side) + pips
  for (let i = 0; i < 9; i++) { const a = (-40 + i * 10) * Math.PI / 180; R.add(R.ci(8 + 139 * Math.sin(a), 142 + 139 * Math.cos(a), 1.5, { f: C.tick }, 0, 8)); }
  R.add(R.facePoly([[-230, 8], [230, 8], [230, 32], [-230, 32]], { f: '#292b38', s: INK, w: 1.3 }));
  for (const u of [-200, -166, 120, 154]) { const [x, y] = R.face(u, 20); R.add(socket(x, y, 8)); }
  R.add(R.facePoly([[-90, 14], [10, 14], [10, 27], [-90, 27]], { f: '#0c0d12', s: INK, w: 1.3 }));
  scene.units.push({ key: 'deckR', z: 3, svg: () => R.out.join('') });
  return R;
}

export function buildDeckL() {
  const L = (units.deckL = new Unit({ key: 'deckL', at: [170, 802], W: 600, D: 292, h: 40, rot: -3, vx: 400 }));
  L.add(L.body({ top: '#272a37', front: '#363949' }));
  L.add(L.sheen(0.25, 0.045));
  const [ju, jw] = L.inv(352, 853);
  jog(L, ju, jw, 64, { name: 'deckL.jog', ringName: 'ring_deckL', ringColor: P.ledBlue, label: [P.ice, P.brass], hj: 12 });
  const su = ju + 64 + 40;
  L.add(L.rr(su - 23, 5, su + 23, 286, 6, { f: '#20222c', s: INK, w: 1.4 }));
  button(L, su, 34, { name: 'deckL.play', r: 16, color: P.ledGreen, icon: 'play' });
  button(L, su, 82, { name: 'deckL.cue', r: 16, color: P.ledAmber, icon: 'cue' });
  fader(L, [su, 128], [su, 208], { name: 'deckL.pitch', capW: 26, capL: 14, color: 'dark', plateW: 16, marks: 9 });
  ledDot(L, su, 240, 3.2, P.ledGreen);
  ledBtn(L, su - 16, 256, su + 16, 272, P.ledBlue);
  // left of the jog: big screen, hot-cue grid, browse knob
  const sx1 = ju - 64 - 40;
  screen(L, -286, 24, sx1 - 60, 150, { name: 'screen_deckL', seed: 11, bars: 40 });
  knob(L, sx1 - 22, 52, { rb: 16, rc: 12.5, hk: 12, cap: 'metal', ticks: 0, rot: -30 });
  ledBtn(L, sx1 - 38, 96, sx1 - 6, 114, P.ledAmber); ledBtn(L, sx1 - 38, 124, sx1 - 6, 142, P.ledRed);
  const hc = [P.ember, P.ledAmber, P.ice, P.ledGreen, P.ledBlue, P.ember, P.brass, P.ice];
  L.add(L.rr(-290, 170, sx1 - 56, 276, 5, { f: '#20222c', s: INK, w: 1.3 }));
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { const u = -152 + c * 44; ledBtn(L, u, 180 + r * 32, u + 34, 202 + r * 32, hc[r * 4 + c]); }
  knob(L, -190, 196, { rb: 12, rc: 9.5, hk: 11, cap: 'pale', ticks: 7, rot: 30 });
  knob(L, -236, 196, { rb: 12, rc: 9.5, hk: 11, cap: 'pale', ticks: 7, rot: -60 });
  fader(L, [-274, 250], [-176, 250], { capW: 18, capL: 16, color: 'ice', plateW: 9, marks: 9, val: 0.6 });
  L.add(vents(L, sx1 - 40, 200, sx1 - 4, 270, 6));
  for (let i = 0; i < 9; i++) { const a = (-40 + i * 10) * Math.PI / 180; L.add(L.ci(ju + 90 * Math.sin(a), jw + 90 * Math.cos(a), 1.4, { f: C.tick }, 0, 8)); }
  for (const [u, w] of [[-292, 9], [292, 9], [-292, 284], [sx1 - 22, 284]]) L.add(screw(L, u, w, 3.6));
  L.add(L.facePoly([[-280, 8], [280, 8], [280, 32], [-280, 32]], { f: '#292b38', s: INK, w: 1.3 }));
  for (const u of [150, 184, 240]) { const [x, y] = L.face(u, 20); L.add(socket(x, y, 8)); }
  scene.units.push({ key: 'deckL', z: 1, svg: () => L.out.join('') });
  return L;
}

// ------------------------------------------------------------------ fx unit (static, cropped by the frame)
export function buildFx() {
  const X = (units.fx = new Unit({ key: 'fx', at: [1888, 822], W: 360, D: 272, h: 34, rot: 9, vx: 1640 }));
  X.add(X.body({ top: '#313040', front: '#403f52', bevel: '#55566a' }));
  X.add(X.rr(-172, 6, 118, 194, 6, { f: '#282836', s: INK, w: 1.4 }));
  X.add(X.sheen(0.2, 0.045));
  const caps = ['ember', 'pale', 'ice', 'pale', 'brass'], R = rng(5);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++)
    knob(X, -142 + c * 56, 42 + r * 60, { rb: 13.5, rc: 10.5, hk: 13, cap: caps[(c + r * 2) % 5], ticks: 9, rot: Math.round(R() * 240 - 120) });
  fader(X, [148, 40], [148, 170], { capW: 28, capL: 14, color: 'ice', plateW: 18, val: 0.35 });
  const sc = [P.ledRed, P.ledRed, P.ledRed, P.ledRed, P.ledAmber, P.ledAmber, P.ledAmber, P.ledAmber];
  for (let i = 0; i < 8; i++) ledBtn(X, -168 + i * 37, 204, -140 + i * 37, 224, sc[i]);
  // patch bay along the camera edge
  X.add(X.rr(-172, 234, 172, 266, 4, { f: '#1c1c26', s: INK, w: 1.3 }));
  X.patch = [];
  for (let i = 0; i < 9; i++) { const u = -152 + i * 38, [x, y] = X.p(u, 250); X.add(socket(x, y, 7.5 * X.s(u, 250), X.q(u, 250) * 1.15)); X.patch.push([x, y]); }
  scene.units.push({ key: 'fx', z: 2, svg: () => X.out.join('') });
  return X;
}

// ------------------------------------------------------------------ cables (stage space, on top of the units)
export function buildCables() {
  const { sampler: S, mixer: M, fx: X, deckL: L, deckR: R } = units;
  let under = '', g = '';
  // sampler: two pale leads out of the camera-side face, looping off toward screen-left
  const s1 = S.face(-110, 15.5), s2 = S.face(-46, 15.5), s3 = S.face(52, 15.5);
  g += cable(`M${f1(s1[0])} ${f1(s1[1] + 16)}C${f1(s1[0] - 10)} ${f1(s1[1] + 90)} ${f1(s1[0] - 190)} ${f1(s1[1] + 20)} ${f1(s1[0] - 260)} ${f1(s1[1] + 90)}S${f1(s1[0] - 420)} 1190 ${f1(s1[0] - 520)} 1230`, C.cableA, 5.5);
  g += plug(s1[0], s1[1] - 1, -90, { len: 20, w: 9.5 });
  g += cable(`M${f1(s2[0])} ${f1(s2[1] + 16)}C${f1(s2[0] + 6)} ${f1(s2[1] + 70)} ${f1(s2[0] - 120)} ${f1(s2[1] + 96)} ${f1(s2[0] - 70)} ${f1(s2[1] + 150)}S${f1(s2[0] + 40)} 1180 ${f1(s2[0] - 30)} 1240`, C.cableA, 5.5);
  g += plug(s2[0], s2[1] - 1, -90, { len: 20, w: 9.5 });
  g += cable(`M${f1(s3[0])} ${f1(s3[1] + 16)}C${f1(s3[0] + 4)} ${f1(s3[1] + 60)} ${f1(s3[0] + 60)} ${f1(s3[1] + 50)} ${f1(s3[0] + 70)} ${f1(s3[1] + 120)}S${f1(s3[0] + 20)} 1200 ${f1(s3[0] + 50)} 1240`, C.cableB, 5);
  g += plug(s3[0], s3[1] - 1, -90, { len: 18, w: 9, color: '#c9cad6' });
  // deck L: a grey lead wandering along the table toward the left corner
  const l1 = L.face(184, 20);
  g += cable(`M${f1(l1[0])} ${f1(l1[1] + 15)}C${f1(l1[0] + 10)} ${f1(l1[1] + 80)} ${f1(l1[0] - 160)} ${f1(l1[1] + 30)} ${f1(l1[0] - 220)} ${f1(l1[1] + 110)}S${f1(l1[0] - 300)} 1200 ${f1(l1[0] - 420)} 1235`, C.cableC, 5);
  g += plug(l1[0], l1[1] - 1, -90, { len: 18, w: 9, color: '#3b3d4a' });
  // deck R
  const r1 = R.face(-166, 20), r2 = R.face(154, 20);
  g += cable(`M${f1(r1[0])} ${f1(r1[1] + 15)}C${f1(r1[0])} ${f1(r1[1] + 90)} ${f1(r1[0] + 90)} ${f1(r1[1] + 60)} ${f1(r1[0] + 60)} ${f1(r1[1] + 150)}S${f1(r1[0] + 20)} 1210 ${f1(r1[0] + 70)} 1240`, C.cableB, 5);
  g += plug(r1[0], r1[1] - 1, -90, { len: 18, w: 9, color: '#c9cad6' });
  g += cable(`M${f1(r2[0])} ${f1(r2[1] + 15)}C${f1(r2[0] - 10)} ${f1(r2[1] + 70)} ${f1(r2[0] + 130)} ${f1(r2[1] + 30)} ${f1(r2[0] + 150)} ${f1(r2[1] + 110)}S${f1(r2[0] + 80)} 1200 ${f1(r2[0] + 190)} 1240`, C.cableA, 5.5);
  g += plug(r2[0], r2[1] - 1, -90, { len: 20, w: 9.5 });
  // fx patch leads: short pale loops between sockets, one running off the right
  const pj = X.patch, loop = (a, b, lift, col) => {
    const p = pj[a], q = pj[b];
    return cable(`M${f1(p[0])} ${f1(p[1] - 18)}C${f1(p[0] - 6)} ${f1(p[1] - lift)} ${f1(q[0] + 6)} ${f1(q[1] - lift)} ${f1(q[0])} ${f1(q[1] - 18)}`, col, 4.6) + plug(p[0], p[1] - 2, 90, { len: 17, w: 8.5, color: col === C.cableA ? C.jack : '#d9d2c2' }) + plug(q[0], q[1] - 2, 90, { len: 17, w: 8.5, color: col === C.cableA ? C.jack : '#d9d2c2' });
  };
  g += loop(0, 3, 96, C.cableA) + loop(1, 5, 128, C.cableD) + loop(4, 6, 84, C.cableA);
  const p8 = pj[8];
  g += cable(`M${f1(p8[0])} ${f1(p8[1] - 18)}C${f1(p8[0] + 10)} ${f1(p8[1] - 110)} ${f1(p8[0] + 110)} ${f1(p8[1] - 60)} ${f1(p8[0] + 130)} ${f1(p8[1] + 40)}S${f1(p8[0] + 150)} 1180 ${f1(p8[0] + 240)} 1230`, C.cableA, 5) + plug(p8[0], p8[1] - 2, 90, { len: 17, w: 8.5 });
  // mixer rear leads drop straight off the camera edge
  for (const [u, col] of [[-196, C.cableC], [-124, C.cableA], [186, C.cableB]]) {
    const [x, y] = M.face(u, 25);
    g += cable(`M${f1(x)} ${f1(y + 4)}C${f1(x + 4)} ${f1(y + 50)} ${f1(x - 30)} ${f1(y + 70)} ${f1(x - 20)} 1240`, col, 5.5);
    g += Cir(x, y, 9.5, { f: col === C.cableA ? C.jack : col === C.cableB ? '#c9cad6' : '#3b3d4a', s: INK, w: 1.8 }) + Cir(x, y, 5, { f: mix(col, INK, 0.35), s: INK, w: 1.2 });
  }
  scene.table.push(under);
  scene.top.push(g);
}

// ------------------------------------------------------------------ booth front (layer boothFront)
export function buildFront() {
  const top = [], n = 48, y0 = 1060;
  for (let i = 0; i <= n; i++) { const x = lerp(-240, 2160, i / n); top.push([x, y0 + bowY(x) * 0.8]); }
  const curve = (dy) => top.map(([x, y]) => [x, y + dy]);
  let g = Pth([...top, [2160, 1230], [-240, 1230]], { f: '#a8966e', s: INK, w: 4 });
  g += Pth([...curve(2), ...curve(11).reverse()], { f: '#d6c8a0' });
  g += Pth(curve(11), { s: INK, w: 2 }, false);
  g += Pth([...curve(30), ...curve(40).reverse()], { f: '#6f4630' }) + Pth(curve(30), { s: INK, w: 1.6 }, false) + Pth(curve(40), { s: INK, w: 1.6 }, false);
  g += Pth([...curve(52), ...curve(57).reverse()], { f: '#6f4630' });
  g += Pth([...curve(64), [2160, 1230], [-240, 1230]], { f: '#7d6c4c', o: 0.6 });
  for (const x of [-60, 330, 720, 1110, 1500, 1890]) g += Ln([x, y0 + bowY(x) * 0.8 + 11], [x - 4, 1230], { s: INK, w: 2 }) + Cir(x + 16, y0 + bowY(x) * 0.8 + 21, 3.2, { f: C.metal, s: INK, w: 1.2 }) + Cir(x - 22, y0 + bowY(x) * 0.8 + 21, 3.2, { f: C.metal, s: INK, w: 1.2 });
  // gaffer tape bits
  const tape = (x, y, w, h, deg, f) => Grp(`<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" ${A({ f, s: INK, w: 1.8 })}/>` + Ln([-w / 2 + 3, -h / 2 + 3], [w / 2 - 3, -h / 2 + 3], { s: '#ffffff', w: 1.1, o: 0.25 }), `transform="translate(${x} ${y}) rotate(${deg})"`);
  const R = rng(9);
  for (let i = 0; i < 26; i++) { const x = -180 + i * 88 + R() * 40, y = y0 + bowY(x) * 0.8 + 70 + R() * 70, l = 40 + R() * 90; g += Ln([x, y], [x + l, y + (R() - 0.5) * 4], { s: '#7b6a4a', w: 1.4, o: 0.7 }); }
  // corner braces + plain stickers (shapes only)
  for (const x of [310, 1090, 1870]) g += `<path d="M${x - 30} ${y0 + bowY(x) * 0.8 + 11}h60v22l-12 10h-36l-12 -10Z" ${A({ f: C.metal, s: INK, w: 2 })}/>` + Cir(x - 18, y0 + bowY(x) * 0.8 + 21, 2.6, { f: INK }) + Cir(x + 18, y0 + bowY(x) * 0.8 + 21, 2.6, { f: INK });
  g += Grp(`<rect x="-34" y="-16" width="68" height="32" rx="4" ${A({ f: P.ice, s: INK, w: 2.4 })}/>` + [-20, -6, 8, 22].map((x) => Ln([x - 7, 12], [x + 7, -12], { s: P.navy, w: 5, cap: 'butt' })).join('') + `<rect x="-34" y="-16" width="68" height="32" rx="4" ${A({ s: INK, w: 2.4 })}/>`, 'transform="translate(1262 1132) rotate(-6)"');
  g += Grp(Cir(0, 0, 20, { f: P.ember, s: INK, w: 2.4 }) + `<path d="M-20 0A20 20 0 0 0 20 0Z" ${A({ f: P.brass, s: INK, w: 1.6 })}/>`, 'transform="translate(842 1126) rotate(-20)"');
  g += Grp(`<rect x="-22" y="-22" width="44" height="44" rx="5" ${A({ f: C.white, s: INK, w: 2.4 })}/><rect x="-12" y="-12" width="24" height="24" ${A({ f: P.navy, s: INK, w: 1.6 })}/>`, 'transform="translate(618 1130) rotate(9)"');
  g += tape(432, 1073, 74, 20, -7, '#23222a') + tape(1212, 1071, 60, 19, 5, '#23222a') + tape(1660, 1078, 66, 20, -10, '#c9c4b4') + tape(236, 1082, 50, 18, 12, '#c9c4b4');
  addProp('booth_front', { svg: g, bbox: [-200, 1040, 2120, 1206], origin: [0, 1040], position: [0, 1040], layer: 'boothFront', trim: true });

  // cables hanging over the lip
  let c = '';
  c += cable('M318 1030C330 1052 352 1056 350 1082S318 1150 330 1230', C.cableA, 6);
  c += cable('M372 1034C372 1056 394 1058 398 1086S420 1160 404 1230', C.cableA, 6);
  c += cable('M905 1052C900 1066 880 1068 884 1096S910 1170 896 1230', C.cableC, 6);
  c += cable('M1392 1040C1400 1058 1426 1058 1424 1086S1398 1160 1412 1230', C.cableB, 5.5);
  c += cable('M1742 1036C1744 1056 1770 1060 1766 1088S1736 1160 1752 1230', C.cableA, 6);
  addProp('cables_front', { svg: c, bbox: [280, 1020, 1800, 1206], origin: [280, 1020], position: [280, 1020], layer: 'boothFront', trim: true });

  // bottles + cup, plain (no labels)
  const bottle = (x, yb, hgt, w, glass, glassLo, capc) => {
    const yn = yb - hgt * 0.62, yt = yb - hgt, nw = w * 0.36;
    const body = `M${x - w / 2} ${yb}L${x - w / 2} ${yn + 16}C${x - w / 2} ${yn - 8} ${x - nw / 2} ${yn - 10} ${x - nw / 2} ${yn - 40}L${x - nw / 2} ${yt + 8}L${x + nw / 2} ${yt + 8}L${x + nw / 2} ${yn - 40}C${x + nw / 2} ${yn - 10} ${x + w / 2} ${yn - 8} ${x + w / 2} ${yn + 16}L${x + w / 2} ${yb}Z`;
    let b = `<path d="${body}" ${A({ f: glass, s: INK, w: 4.2 })}/>`;
    b += `<path d="M${x + w * 0.12} ${yb}L${x + w * 0.12} ${yn + 14}C${x + w * 0.14} ${yn - 6} ${x + nw * 0.1} ${yn - 12} ${x + nw * 0.1} ${yn - 40}L${x + nw * 0.1} ${yt + 8}L${x + nw / 2} ${yt + 8}L${x + nw / 2} ${yn - 40}C${x + nw / 2} ${yn - 10} ${x + w / 2} ${yn - 8} ${x + w / 2} ${yn + 16}L${x + w / 2} ${yb}Z" ${A({ f: glassLo })}/>`;
    b += Ln([x - w / 2 + 2, yb - hgt * 0.3], [x + w / 2 - 2, yb - hgt * 0.3], { s: mix(glass, '#ffffff', 0.25), w: 2, o: 0.7 }); // liquid line
    b += Ln([x - w * 0.3, yb - 14], [x - w * 0.3, yn + 22], { s: '#ffffff', w: 3.2, o: 0.55 }) + Ln([x - nw * 0.2, yn - 44], [x - nw * 0.2, yt + 18], { s: '#ffffff', w: 2.2, o: 0.5 });
    b += `<path d="${body}" ${A({ s: INK, w: 4.2 })}/>`;
    b += `<rect x="${x - nw / 2 - 3}" y="${yt - 6}" width="${nw + 6}" height="16" rx="3" ${A({ f: capc, s: INK, w: 3 })}/>`;
    return b;
  };
  addProp('bottle_L', { svg: bottle(58, 1150, 262, 62, '#7a4a25', '#55301a', P.brass), bbox: [10, 870, 110, 1160], origin: [58, 1080], position: [58, 1080], layer: 'boothFront', trim: true });
  addProp('bottle_R', { svg: bottle(1872, 1150, 238, 68, '#7fb9c4', '#4f8794', C.white), bbox: [1820, 890, 1924, 1160], origin: [1872, 1080], position: [1872, 1080], layer: 'boothFront', trim: true });
  // paper cup with straw
  const cx = 1772, cy = 1140, ct = 1002;
  let cup = Ln([cx + 10, ct + 6], [cx + 34, ct - 52], { s: INK, w: 8 }) + Ln([cx + 10, ct + 6], [cx + 34, ct - 52], { s: P.ice, w: 4 });
  cup += `<path d="M${cx - 34} ${ct}L${cx - 24} ${cy}L${cx + 24} ${cy}L${cx + 34} ${ct}Z" ${A({ f: P.ember, s: INK, w: 4 })}/>`;
  cup += `<path d="M${cx + 8} ${ct}L${cx + 6} ${cy}L${cx + 24} ${cy}L${cx + 34} ${ct}Z" ${A({ f: '#a8391c' })}/>`;
  cup += Ln([cx - 20, ct + 14], [cx - 14, cy - 40], { s: '#ffffff', w: 3, o: 0.45 });
  cup += `<path d="M${cx - 34} ${ct}L${cx - 24} ${cy}L${cx + 24} ${cy}L${cx + 34} ${ct}Z" ${A({ s: INK, w: 4 })}/>`;
  cup += Ell(cx, ct, 37, 8, { f: C.white, s: INK, w: 3.4 }) + Ell(cx, ct, 29, 5, { f: '#3a1d12', s: INK, w: 1.6 });
  addProp('cup_R', { svg: cup, bbox: [1720, 940, 1830, 1150], origin: [cx, 1080], position: [cx, 1080], layer: 'boothFront', trim: true });
}

export function buildAll() {
  buildTable();
  buildDeckL(); buildFx(); buildDeckR(); buildSampler(); buildMixer();
  buildCables(); buildFront();
}
