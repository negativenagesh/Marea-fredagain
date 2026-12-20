/**
 * Performer: the DJ rig and the booth gear (layers dj, booth, boothFront).
 * Dev flags: ?debug=ik draws wanted contact points (green) and hand tips (red);
 * ?debug=contacts records tip-to-control distance at every gear contact (window.__djContacts).
 */
import { Graphics } from 'pixi.js';
import type { Layers, SceneData, SceneModule } from '../../contracts/modules';
import type { DJEvent, FrameContext } from '../../contracts/types';
import { buildControls } from './controls';
import { buildBooth, type Booth } from './booth';
import { buildPerformer } from './performer';
import { lastIndexAtOrBefore } from './util';

interface ContactRec { t: number; action: string; target: string; hand: string; dist: number }
declare global {
  interface Window { __djContacts?: { list: ContactRec[]; summary(): Record<string, number> } }
}

export function createPerformer(): SceneModule {
  let booth: Booth;
  let perf: ReturnType<typeof buildPerformer>;
  let dbgG: Graphics | null = null;
  const flags = typeof location !== 'undefined' ? new URLSearchParams(location.search).getAll('debug').join(',') : '';
  const debugIk = flags.includes('ik');
  const debugContacts = flags.includes('contacts');
  let contactEvents: DJEvent[] = [];
  let contactT: number[] = [];
  let lastT = -1;
  const rec: ContactRec[] = [];

  return {
    init(layers: Layers, data: SceneData) {
      const spb = 60 / data.beatmap.bpm;
      const controls = buildControls(data.choreo.dj, spb);
      booth = buildBooth(layers, data, controls, spb);
      perf = buildPerformer(layers, data, booth);
      if (debugIk) { dbgG = new Graphics(); layers.boothFront.addChild(dbgG); }
      if (debugContacts) {
        contactEvents = data.choreo.dj.filter((e) => e.target && (e.hand === 'L' || e.hand === 'R'));
        contactT = contactEvents.map((e) => e.t);
        window.__djContacts = {
          list: rec,
          summary() {
            const d = rec.map((r) => r.dist).sort((a, b) => a - b);
            const n = d.length || 1;
            return {
              n: d.length,
              mean: d.reduce((a, b) => a + b, 0) / n,
              max: d[d.length - 1] ?? 0,
              p95: d[Math.floor(0.95 * (d.length - 1))] ?? 0,
              under6: d.filter((x) => x < 6).length / n,
            };
          },
        };
      }
    },
    update(ctx: FrameContext) {
      booth.update(ctx);
      perf.update(ctx);
      if (debugContacts) {
        // events whose contact time fell in (lastT, t]
        let i = lastIndexAtOrBefore(contactT, ctx.t);
        while (i >= 0 && contactT[i] > lastT) {
          const e = contactEvents[i];
          const side = e.hand as 'L' | 'R';
          const want = e.target === 'headphones' ? perf.dbg.wanted[side] : booth.contact(e.target!, ctx.t, side);
          const tip = perf.dbg.tips[side];
          if (want) rec.push({ t: e.t, action: e.action, target: e.target!, hand: e.hand, dist: Math.hypot(tip[0] - want[0], tip[1] - want[1]) });
          i--;
        }
        lastT = ctx.t;
      }
      if (dbgG) {
        dbgG.clear();
        for (const side of ['L', 'R'] as const) {
          const w = perf.dbg.wanted[side];
          if (w) dbgG.moveTo(w[0] - 10, w[1]).lineTo(w[0] + 10, w[1]).moveTo(w[0], w[1] - 10).lineTo(w[0], w[1] + 10).stroke({ width: 2, color: 0x3ddc84 });
          const p = perf.dbg.tips[side];
          dbgG.circle(p[0], p[1], 4).fill(0xff3b30);
          const e = perf.dbg.elbows[side];
          dbgG.circle(e[0], e[1], 4).fill(0x3aa0ff);
        }
        dbgG.moveTo(0, 785).lineTo(1920, 785).stroke({ width: 1, color: 0xf2c14e, alpha: 0.5 });
      }
    },
    reset() {
      booth.reset();
      perf.reset();
      lastT = -1;
      rec.length = 0;
    },
  };
}
