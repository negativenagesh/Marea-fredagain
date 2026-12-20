// Assembles the DJ rig from src/assets/dj/manifest.json with the same pivot /
// offset / zIndex maths as src/core/assets.ts buildRig and renders the review
// sheet docs/art/dj-sheet.png.   node tools/art/dj/preview.mjs [--panels <dir>]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer';
import { ROOT } from './lib.mjs';

const spec = readFileSync(path.join(ROOT, 'contracts/rig-spec.ts'), 'utf8');
const BONES = new Function('return ' + spec.match(/export const BONES[^=]*=\s*(\{[\s\S]*?\n\});/)[1])();
const PART_ORDER = new Function('return ' + spec.match(/export const PART_ORDER\s*=\s*(\[[\s\S]*?\n\]);/)[1])();
const def = JSON.parse(readFileSync(path.join(ROOT, 'src/assets/dj/manifest.json'), 'utf8')).characters.dj;
const files = {};
for (const p of [...Object.values(def.parts), ...Object.values(def.extras)]) files[p.file] = 'data:image/png;base64,' + readFileSync(path.join(ROOT, 'src/assets', p.file)).toString('base64');
const panelsDir = process.argv.includes('--panels') ? process.argv[process.argv.indexOf('--panels') + 1] : null;

const browser = await puppeteer.launch({ headless: true, args: ['--force-color-profile=srgb'] });
const page = await browser.newPage();
await page.setContent('<!doctype html><html><body style="margin:0"></body></html>');
const result = await page.evaluate(async (def, files, BONES, PART_ORDER) => {
  const img = {};
  await Promise.all(Object.entries(files).map(async ([k, u]) => { const i = new Image(); i.src = u; await i.decode(); img[k] = i; }));
  const D = Math.PI / 180, S = def.scale;
  // ---- rig exactly like buildRig: bones present in the def (+root), nested under the nearest existing ancestor
  const names = Object.keys(BONES).filter((b) => b === 'root' || def.parts[b]);
  const parentOf = (b) => { let p = BONES[b]; while (p && !names.includes(p)) p = BONES[p]; return p ?? 'root'; };
  const children = Object.fromEntries(names.map((b) => [b, []]));
  for (const b of names) if (b !== 'root') children[parentOf(b)].push(b);
  const z = (b) => Math.max(0, PART_ORDER.indexOf(b));
  for (const b of names) children[b].sort((a, c) => z(a) - z(c)); // stable, sprite (z 0) is drawn first
  const off = (b) => def.parts[b]?.offset ?? [0, 0];
  /** pose = { rot: {bone: radians}, swap: {bone: extraName}, rootOffset: [x,y] } */
  function draw(g, pose) {
    const rec = (b) => {
      g.save();
      g.translate(off(b)[0], off(b)[1]);
      g.rotate(pose.rot?.[b] ?? 0);
      const p = pose.swap?.[b] ? def.extras[pose.swap[b]] : def.parts[b];
      if (p) g.drawImage(img[p.file], -p.pivot[0], -p.pivot[1]);
      for (const c of children[b]) rec(c);
      g.restore();
    };
    g.save();
    g.translate(def.rootPosition[0] + (pose.rootOffset?.[0] ?? 0), def.rootPosition[1] + (pose.rootOffset?.[1] ?? 0));
    g.scale(S, S);
    rec('root');
    g.restore();
  }
  /** stage-space pivot + accumulated rotation of a bone under a pose */
  function world(b, pose) {
    const chain = []; for (let c = b; c; c = c === 'root' ? null : parentOf(c)) chain.unshift(c);
    let x = def.rootPosition[0] + (pose.rootOffset?.[0] ?? 0), y = def.rootPosition[1] + (pose.rootOffset?.[1] ?? 0), r = 0;
    for (const c of chain) {
      const o = off(c);
      x += (Math.cos(r) * o[0] - Math.sin(r) * o[1]) * S; y += (Math.sin(r) * o[0] + Math.cos(r) * o[1]) * S;
      r += pose.rot?.[c] ?? 0;
    }
    return { x, y, r };
  }
  /** two-bone IK: put the wrist of arm `side` at stage point (tx,ty); bend = +1/-1 picks the elbow side; hand points along handDeg (stage degrees, 90 = down) */
  function reach(pose, side, tx, ty, bend, handDeg) {
    const ua = `upperArm_${side}`, fa = `forearm_${side}`, ha = `hand_${side}`;
    pose.rot ??= {};
    pose.rot[ua] = 0; pose.rot[fa] = 0; pose.rot[ha] = 0;
    const sh = world(ua, pose), l1 = def.parts[ua].length * S, l2 = def.parts[fa].length * S;
    const dx = tx - sh.x, dy = ty - sh.y, dist = Math.min(Math.hypot(dx, dy), l1 + l2 - 1);
    const base = Math.atan2(dy, dx), a = Math.acos((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist));
    const a1 = base + bend * a;
    const ex = sh.x + Math.cos(a1) * l1, ey = sh.y + Math.sin(a1) * l1;
    const a2 = Math.atan2(sh.y + Math.sin(base) * dist - ey, sh.x + Math.cos(base) * dist - ex);
    // art rest axis of every arm bone is +y (90deg)
    // each arm bone's art points along its manifest restAngle (stage degrees) at rotation 0
    const rU = def.parts[ua].restAngle * D, rF = def.parts[fa].restAngle * D, rH = def.parts[ha].restAngle * D;
    pose.rot[ua] = a1 - rU - sh.r;
    pose.rot[fa] = (a2 - rF) - (a1 - rU);
    pose.rot[ha] = ((handDeg ?? (a2 / D)) * D - rH) - (a2 - rF);
    return pose;
  }
  const P = {};
  P.rest = { rot: {} };
  P.gear = { rot: { chest: 2 * D, neck: 2 * D, head: 4 * D, scarf_1: -6 * D, scarf_2: 10 * D, scarf_3: -12 * D, scarf_4: 8 * D, scarf_5: 14 * D } };
  reach(P.gear, 'L', 800, 852, 1, 78); reach(P.gear, 'R', 1108, 846, -1, 104);
  P.handUp = { rot: { chest: -3 * D, neck: -4 * D, head: -8 * D, hair: 3 * D, scarf_1: 8 * D, scarf_2: -10 * D, scarf_3: 12 * D, scarf_4: -6 * D, scarf_5: -12 * D }, swap: { head: 'head_shout', hand_R: 'hand_R_open', hand_L: 'hand_L_flat' } };
  reach(P.handUp, 'R', 1372, 120, 1, -82); reach(P.handUp, 'L', 790, 850, 1, 80);
  P.phones = { rot: { chest: 3 * D, neck: 8 * D, head: 12 * D, scarf_1: -4 * D, scarf_2: -8 * D, scarf_3: 10 * D, scarf_4: 10 * D }, swap: { head: 'head_eyesClosed', hand_L: 'hand_L_pinch', hand_R: 'hand_R_flat' } };
  reach(P.phones, 'R', 1266, 268, 1, 180); reach(P.phones, 'L', 846, 858, 1, 82);
  P.leanKnob = { rot: { torso: -5 * D, chest: -8 * D, neck: -6 * D, head: -9 * D, scarf_1: 12 * D, scarf_2: 10 * D, scarf_3: -8 * D, scarf_4: -14 * D, scarf_5: -10 * D }, swap: { head: 'head_eyesUp', hand_L: 'hand_L_pinch', hand_R: 'hand_R_point' } };
  reach(P.leanKnob, 'L', 596, 848, 1, 96); reach(P.leanKnob, 'R', 1010, 850, -1, 112);

  const BG = '#070b1f';
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = BG; g.fillRect(0, 0, w, h); return [c, g]; };
  const label = (g, t, x, y, s = 22) => { g.fillStyle = '#a8dadc'; g.font = `${s}px Helvetica, Arial, sans-serif`; g.fillText(t, x, y); };
  const booth = (g) => { g.strokeStyle = 'rgba(242,193,78,.35)'; g.setLineDash([10, 8]); g.lineWidth = 2; g.beginPath(); g.moveTo(0, 785); g.lineTo(1920, 785); g.stroke(); g.setLineDash([]); };
  // LAYOUT guide points from contracts/rig-spec.ts (head centre + height, shoulder joints, root)
  const guides = (g) => {
    g.strokeStyle = '#3ddc84'; g.fillStyle = '#3ddc84'; g.lineWidth = 2;
    const cross = (x, y) => { g.beginPath(); g.moveTo(x - 12, y); g.lineTo(x + 12, y); g.moveTo(x, y - 12); g.lineTo(x, y + 12); g.stroke(); };
    cross(960, 215); cross(700, 410); cross(1220, 410); cross(960, 800);
    g.beginPath(); g.moveTo(1110, 90); g.lineTo(1130, 90); g.moveTo(1120, 90); g.lineTo(1120, 340); g.moveTo(1110, 340); g.lineTo(1130, 340); g.stroke();
    g.font = '16px Helvetica, Arial, sans-serif';
    g.fillText('head 250', 1136, 220); g.fillText('shoulder (700,410)', 520, 396); g.fillText('shoulder (1220,410)', 1240, 396); g.fillText('root (960,800)', 976, 820);
  };
  const panels = {};
  // stage panels
  const stage = (pose, scale, guide) => { const [c, g] = mk(1920 * scale, 1080 * scale); g.scale(scale, scale); booth(g); draw(g, pose); if (guide) guides(g); return c; };
  panels.rest = stage(P.rest, 1, true);
  for (const k of ['gear', 'handUp', 'phones', 'leanKnob']) panels[k] = stage(P[k], 1, false);
  // face close-ups (2x)
  const face = (swap) => { const [c, g] = mk(960, 760); g.translate(480, 330); g.scale(2, 2); g.translate(-960, -215); draw(g, { rot: {}, swap: swap ? { head: swap } : {} }); return c; };
  panels.face_down = face(null); panels.face_eyesUp = face('head_eyesUp'); panels.face_eyesClosed = face('head_eyesClosed'); panels.face_shout = face('head_shout');
  // hand close-ups (2x): the forearm is shown for context, wrists at rest positions
  const hand = (side, variant) => {
    const [c, g] = mk(384, 520); const b = `hand_${side}`; const w = world(b, P.rest);
    const k = variant === 'open' ? 1.5 : 2; g.translate(192 + (side === 'L' ? -40 : 40), variant === 'open' ? 120 : 150); g.scale(k, k); g.translate(-w.x, -w.y);
    const keep = new Set([`forearm_${side}`]);
    // draw only forearm + hand: temporarily pose everything else off-canvas is fiddly, so draw the two sprites directly
    const fa = def.parts[`forearm_${side}`], fw = world(`forearm_${side}`, P.rest);
    g.save(); g.translate(fw.x, fw.y); g.scale(S, S); g.drawImage(img[fa.file], -fa.pivot[0], -fa.pivot[1]); g.restore();
    const p = variant ? def.extras[`${b}_${variant}`] : def.parts[b];
    g.save(); g.translate(w.x, w.y); g.scale(S, S); g.drawImage(img[p.file], -p.pivot[0], -p.pivot[1]);
    if (p.tip) { g.fillStyle = 'rgba(58,160,255,.9)'; g.beginPath(); g.arc(p.tip[0] - p.pivot[0], p.tip[1] - p.pivot[1], 5, 0, 7); g.fill(); }
    g.restore();
    return c;
  };
  const variants = [null, 'flat', 'pinch', 'point', 'open'];
  for (const s of ['L', 'R']) for (const v of variants) panels[`hand_${s}_${v ?? 'rest'}`] = hand(s, v);

  // ---- sheet
  const W = 3840, H = 1520 + 540 + 60 + 520 + 40;
  const [sheet, g] = mk(W, H);
  g.drawImage(panels.rest, 0, 220); label(g, 'DJ - rest pose (stage size 1920x1080, dashed = booth far edge y 785)', 24, 40, 30);
  const faces = ['face_down', 'face_eyesUp', 'face_eyesClosed', 'face_shout'];
  faces.forEach((k, i) => { const x = 1920 + (i % 2) * 960, y = Math.floor(i / 2) * 760; g.drawImage(panels[k], x, y); label(g, ['head (eyes down)', 'head_eyesUp', 'head_eyesClosed', 'head_shout'][i] + '  2x', x + 20, y + 34); });
  ['gear', 'handUp', 'phones', 'leanKnob'].forEach((k, i) => { g.drawImage(panels[k], i * 960, 1520, 960, 540); label(g, ['both hands on gear', 'hand up, open palm', 'headphone to ear', 'lean left, turning a knob'][i], i * 960 + 20, 1520 + 34); });
  let i = 0;
  for (const s of ['L', 'R']) for (const v of variants) { g.drawImage(panels[`hand_${s}_${v ?? 'rest'}`], i * 384, 1520 + 540 + 60); label(g, `hand_${s}${v ? '_' + v : ''}  ${v === 'open' ? '1.5x' : '2x'}`, i * 384 + 14, 1520 + 540 + 60 + 510, 20); i++; }
  const out = { sheet: sheet.toDataURL('image/png') };
  for (const [k, c] of Object.entries(panels)) out[k] = c.toDataURL('image/png');
  return out;
}, def, files, BONES, PART_ORDER);
await browser.close();
const save = (file, url) => { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); };
save(path.join(ROOT, 'docs/art/dj-sheet.png'), result.sheet);
if (panelsDir) for (const [k, u] of Object.entries(result)) if (k !== 'sheet') save(path.join(panelsDir, `${k}.png`), u);
console.log('wrote docs/art/dj-sheet.png' + (panelsDir ? ` and panels to ${panelsDir}` : ''));
