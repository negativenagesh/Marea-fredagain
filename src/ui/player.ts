import type { Beatmap } from '../../contracts/types';

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** What the player needs from a media source: an <audio> element or the YouTube wrapper. */
export interface MediaLike extends EventTarget {
  currentTime: number; readonly paused: boolean; volume: number; muted: boolean;
  play(): Promise<void>; pause(): void;
}

/** Bottom transport bar. The media source stays the only clock; this just drives it. */
export function initPlayer(audio: MediaLike, bm: Beatmap) {
  const root = $('player'), bar = $('pl-bar'), knob = $('pl-knob');
  const cur = $('pl-cur'), dur = $('pl-dur'), sec = $('pl-section'), vol = $('pl-vol');
  const D = bm.duration;
  dur.textContent = fmt(D);
  $('pl-bpm').textContent = String(Math.round(bm.bpm));
  bar.setAttribute('aria-valuemax', String(Math.round(D)));
  const viz = createVisualizer(audio, bm, $<HTMLCanvasElement>('pl-wave'), $<HTMLCanvasElement>('pl-spec'));

  // first-visit hint on the play key; if the track is not on the server, play asks for a local copy
  const hint = $('pl-hint'), playBtn = $('pl-play'), file = $<HTMLInputElement>('pl-file');
  playBtn.classList.add('attn');
  let noTrack = false;
  const setHint = (txt: string | null) => { if (txt) { hint.textContent = txt; hint.classList.remove('hide'); } else hint.classList.add('hide'); };
  const el = audio instanceof HTMLMediaElement ? audio : null;
  el?.addEventListener('error', () => { if (!el.src.startsWith('blob:')) { noTrack = true; setHint('Press play and pick your copy of the track'); } });
  audio.addEventListener('play', () => { setHint(null); playBtn.classList.remove('attn'); });
  file.onchange = () => {
    const f = file.files?.[0]; if (!f) return;
    if (!el) return;
    const t = el.currentTime;
    el.src = URL.createObjectURL(f); noTrack = false;
    el.addEventListener('loadedmetadata', () => { el.currentTime = t; el.play().catch(() => {}); }, { once: true });
  };
  const toggle = () => {
    if (noTrack) { file.click(); return; }
    if (audio.paused) audio.play().catch((e) => {
      if (e?.name === 'NotSupportedError' && el) { noTrack = true; file.click(); }
      else if (e?.name === 'NotAllowedError' && !el) setHint('Press play again to start');
    }); else audio.pause();
  };
  const seek = (t: number) => { audio.currentTime = Math.min(D - 0.05, Math.max(0, t)); paint(); };
  const sectionAt = (t: number) => bm.sections.findIndex((s) => t >= s.start && t < s.end);
  const jump = (dir: number) => {
    const i = Math.max(0, sectionAt(audio.currentTime));
    const back = dir < 0 && audio.currentTime - bm.sections[i].start > 2 ? i : i + dir;
    seek(bm.sections[Math.min(bm.sections.length - 1, Math.max(0, back))].start);
  };
  function paint() {
    const t = audio.currentTime, k = t / D;
    // the fader slot is inset 6 px each side
    knob.style.left = `calc(6px + (100% - 12px) * ${k})`;
    viz.draw(k); cur.textContent = fmt(t);
    bar.setAttribute('aria-valuenow', String(Math.round(t)));
    sec.textContent = (bm.sections[sectionAt(t)]?.name ?? '').replace(/(\d+)$/, ' $1') || 'ready';
    root.classList.toggle('playing', !audio.paused);
    document.body.classList.toggle('playing', !audio.paused);
    requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);

  $('pl-play').onclick = toggle;
  // the cover tile links to YouTube; stop here so the song does not play twice
  document.getElementById('yt-link')?.addEventListener('click', () => { if (!audio.paused) audio.pause(); });
  $('pl-prev').onclick = () => jump(-1);
  $('pl-next').onclick = () => jump(1);
  $('pl-mute').onclick = () => { audio.muted = !audio.muted; if (!audio.muted && audio.volume === 0) setVol(0.6); root.classList.toggle('muted', audio.muted); };
  $('pl-full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}));
  const volIn = vol as HTMLInputElement;
  const setVol = (v: number) => {
    v = Math.min(1, Math.max(0, v));
    audio.volume = v; audio.muted = v === 0; root.classList.toggle('muted', audio.muted);
    volIn.value = String(v); volIn.style.setProperty('--v', `${v * 100}%`);
  };
  setVol(0.9);
  volIn.oninput = () => setVol(Number(volIn.value));

  const at = (e: PointerEvent) => { const r = bar.getBoundingClientRect(); return ((e.clientX - r.left - 6) / (r.width - 12)) * D; };
  bar.onpointerdown = (e) => { bar.setPointerCapture(e.pointerId); root.classList.add('seeking'); seek(at(e)); };
  bar.onpointermove = (e) => { if (bar.hasPointerCapture(e.pointerId)) seek(at(e)); };
  bar.onpointerup = bar.onpointercancel = (e) => { bar.releasePointerCapture(e.pointerId); root.classList.remove('seeking'); };

  window.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    if (e.code === 'Space') { e.preventDefault(); toggle(); }
    else if (e.code === 'ArrowRight') seek(audio.currentTime + (e.shiftKey ? 30 : 5));
    else if (e.code === 'ArrowLeft') seek(audio.currentTime - (e.shiftKey ? 30 : 5));
    else if (e.key === 'm') $('pl-mute').click();
    else if (e.key === 'f') $('pl-full').click();
  });
}

const KIND_COLOR: Record<string, string> = { drop: '#e4572e', build: '#f2c14e', breakdown: '#7b5cff', intro: '#a8dadc', verse: '#a8dadc', outro: '#a8dadc' };

/**
 * Whole-song waveform (from the beatmap's 60 Hz envelopes, coloured by section) drawn in the
 * position fader, played part lit and pulsing with the live level near the playhead; plus a
 * small live spectrum. The live analyser starts on first play (browsers need a user gesture).
 */
function createVisualizer(audio: MediaLike, bm: Beatmap, wave: HTMLCanvasElement, spec: HTMLCanvasElement) {
  const D = bm.duration, env = bm.envelopes.overall, low = bm.envelopes.low;
  let an: AnalyserNode | null = null, bins: Uint8Array<ArrayBuffer> | null = null;
  audio.addEventListener('play', () => {
    if (!(audio instanceof HTMLMediaElement)) return; // YouTube audio is cross-origin: use the beatmap envelopes
    if (an) { (an.context as AudioContext).resume(); return; }
    try {
      const ctx = new AudioContext();
      an = ctx.createAnalyser(); an.fftSize = 256; an.smoothingTimeConstant = 0.75;
      ctx.createMediaElementSource(audio).connect(an); an.connect(ctx.destination);
      bins = new Uint8Array(an.frequencyBinCount);
    } catch { an = null; }
  });

  const fit = (c: HTMLCanvasElement) => {
    const r = window.devicePixelRatio || 1, w = Math.round(c.clientWidth * r), h = Math.round(c.clientHeight * r);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return [w, h, r] as const;
  };
  // peak envelope per column, cached per width
  let cols: { v: number; color: string }[] = [], colsW = 0;
  const build = (n: number) => {
    cols = Array.from({ length: n }, (_, i) => {
      const a = Math.floor((i / n) * env.length), b = Math.max(a + 1, Math.floor(((i + 1) / n) * env.length));
      let v = 0; for (let j = a; j < b; j++) v = Math.max(v, 0.7 * env[j] + 0.3 * (low[j] ?? 0));
      const t = ((i + 0.5) / n) * D;
      const sec = bm.sections.find((s) => t >= s.start && t < s.end);
      return { v, color: KIND_COLOR[sec?.kind ?? 'verse'] };
    });
    // stretch contrast: quietest column -> 0.1, loudest -> 1, with a curve so drops tower over breakdowns
    const lo = Math.min(...cols.map((c) => c.v)), hi = Math.max(...cols.map((c) => c.v)) || 1;
    cols.forEach((c) => (c.v = 0.1 + 0.9 * Math.pow((c.v - lo) / Math.max(1e-6, hi - lo), 2.2)));

    colsW = n;
  };

  let level = 0;
  return {
    draw(k: number) {
      // live level + spectrum
      let live = 0;
      const envAt = (arr: number[]) => arr[Math.min(arr.length - 1, Math.max(0, Math.round(audio.currentTime * 60)))] ?? 0;
      if (an && bins && !audio.paused) { an.getByteFrequencyData(bins); for (let i = 0; i < 24; i++) live += bins[i]; live /= 24 * 255; }
      else if (!audio.paused) live = envAt(bm.envelopes.low);
      level += (live - level) * 0.35;

      const [w, h, r] = fit(wave), g = wave.getContext('2d')!;
      const step = Math.max(3, Math.round(3 * r)), bw = Math.max(1, Math.round(step * 0.55)), n = Math.floor(w / step);
      if (n !== colsW) build(n);
      g.clearRect(0, 0, w, h);
      const mid = h / 2, head = k * n;
      for (let i = 0; i < n; i++) {
        const c = cols[i], played = i <= head;
        const near = Math.max(0, 1 - Math.abs(i - head) / 10);
        const amp = Math.max(0.08, c.v) * (1 + (played ? near * level * 0.9 : 0));
        const bh = Math.min(h, amp * h * 0.92);
        g.globalAlpha = played ? 1 : 0.28;
        g.fillStyle = c.color;
        g.fillRect(i * step, mid - bh / 2, bw, bh);
      }
      g.globalAlpha = 1;

      const [sw, sh] = fit(spec), sg = spec.getContext('2d')!;
      sg.clearRect(0, 0, sw, sh);
      const N = 18, gap = Math.max(1, Math.round(sw / N / 4)), sbw = sw / N - gap;
      for (let i = 0; i < N; i++) {
        let v = 0;
        if (!an && !audio.paused) {
          // no analyser (YouTube): shape a spectrum from the measured low/mid/high envelopes
          const x = i / (N - 1), e = bm.envelopes;
          const lo = envAt(e.low), mi = envAt(e.mid), hi = envAt(e.high);
          const band = x < 0.33 ? lo + (mi - lo) * (x / 0.33) : x < 0.66 ? mi + (hi - mi) * ((x - 0.33) / 0.33) : hi * (1 - (x - 0.66) * 0.8);
          v = Math.min(1, band * (0.75 + 0.25 * Math.sin(audio.currentTime * 9 + i * 1.7) ** 2));
        }
        if (an && bins && !audio.paused) {
          const a = Math.floor(Math.pow(i / N, 1.6) * bins.length * 0.8), b = Math.max(a + 1, Math.floor(Math.pow((i + 1) / N, 1.6) * bins.length * 0.8));
          for (let j = a; j < b; j++) v = Math.max(v, bins[j] / 255);
        }
        const segs = 5, lit = Math.round(v * segs), seg = sh / segs;
        for (let sIdx = 0; sIdx < segs; sIdx++) {
          sg.fillStyle = sIdx < lit ? (sIdx >= 4 ? '#e4572e' : sIdx >= 3 ? '#f2c14e' : '#3ddc84') : '#1a2236';
          sg.fillRect(i * (sbw + gap), sh - (sIdx + 1) * seg + 1, sbw, seg - 1);
        }
      }
    },
  };
}
