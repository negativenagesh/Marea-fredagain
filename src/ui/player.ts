import type { Beatmap } from '../../contracts/types';

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Bottom transport bar. The audio element stays the only clock; this just drives it. */
export function initPlayer(audio: HTMLAudioElement, bm: Beatmap) {
  const root = $('player'), bar = $('pl-bar'), fill = $('pl-fill'), knob = $('pl-knob');
  const cur = $('pl-cur'), dur = $('pl-dur'), sec = $('pl-section'), vol = $('pl-vol');
  const D = bm.duration;
  dur.textContent = fmt(D);
  $('pl-bpm').textContent = String(Math.round(bm.bpm));
  bar.setAttribute('aria-valuemax', String(Math.round(D)));
  $('pl-sections').innerHTML = bm.sections.map((s) => `<i class="${s.kind}" style="width:${((s.end - s.start) / D) * 100}%" title="${s.name}"></i>`).join('');

  const toggle = () => (audio.paused ? audio.play().catch(() => {}) : audio.pause());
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
    fill.style.width = `calc((100% - 12px) * ${k})`; knob.style.left = `calc(6px + (100% - 12px) * ${k})`; cur.textContent = fmt(t);
    bar.setAttribute('aria-valuenow', String(Math.round(t)));
    sec.textContent = (bm.sections[sectionAt(t)]?.name ?? '').replace(/(\d+)$/, ' $1') || 'ready';
    root.classList.toggle('playing', !audio.paused);
    requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);

  $('pl-play').onclick = toggle;
  $('pl-prev').onclick = () => jump(-1);
  $('pl-next').onclick = () => jump(1);
  $('pl-mute').onclick = () => { audio.muted = !audio.muted; root.classList.toggle('muted', audio.muted); };
  $('pl-full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}));
  // rotary volume: drag up/down, wheel, or arrow keys; pointer sweeps -135..+135 degrees
  const setVol = (v: number) => {
    v = Math.min(1, Math.max(0, v));
    audio.volume = v; audio.muted = false; root.classList.remove('muted');
    (vol.firstElementChild as HTMLElement).style.transform = `rotate(${-135 + 270 * v}deg)`;
    vol.setAttribute('aria-valuenow', String(Math.round(v * 100)));
  };
  setVol(0.9);
  let dragY = 0, dragV = 0;
  vol.onpointerdown = (e) => { vol.setPointerCapture(e.pointerId); dragY = e.clientY; dragV = audio.volume; };
  vol.onpointermove = (e) => { if (vol.hasPointerCapture(e.pointerId)) setVol(dragV + (dragY - e.clientY) / 120); };
  vol.onpointerup = vol.onpointercancel = (e) => vol.releasePointerCapture(e.pointerId);
  vol.onwheel = (e) => { e.preventDefault(); setVol(audio.volume - Math.sign(e.deltaY) * 0.05); };
  vol.onkeydown = (e) => {
    if (e.code === 'ArrowUp' || e.code === 'ArrowRight') { e.stopPropagation(); setVol(audio.volume + 0.05); }
    if (e.code === 'ArrowDown' || e.code === 'ArrowLeft') { e.stopPropagation(); setVol(audio.volume - 0.05); }
  };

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
