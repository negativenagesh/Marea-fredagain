/**
 * Plays the official upload through the YouTube IFrame API and exposes a small
 * HTMLMediaElement-like surface (currentTime, paused, play/pause, volume, muted,
 * 'play'/'pause' events) so the player and the scene can use it as their clock.
 * The embed is shown as a small cover tile (the iframe is 200x200, scaled down with CSS).
 */
export const YT_VIDEO_ID = 'l4UkYBr1NnA'; // Fred again.. feat. The Blessed Madonna - Marea (Official Audio)

declare global {
  interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void }
}

function loadApi(): Promise<void> {
  return new Promise((res) => {
    if (window.YT?.Player) return res();
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); res(); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(s);
  });
}

export class YouTubeMedia extends EventTarget {
  private p: any = null;
  private ready: Promise<void>;
  private base = 0; private baseAt = 0; private playing = false;
  private vol = 0.9; private mute = false;
  readonly isYouTube = true;

  constructor(host: HTMLElement) {
    super();
    this.ready = loadApi().then(() => new Promise<void>((res) => {
      this.p = new window.YT.Player(host, {
        width: 200, height: 200, videoId: YT_VIDEO_ID,
        playerVars: { playsinline: 1, controls: 0, disablekb: 1, modestbranding: 1, rel: 0, iv_load_policy: 3, fs: 0 },
        events: {
          onReady: () => { this.p.setVolume(this.vol * 100); res(); },
          onStateChange: (e: { data: number }) => {
            const PLAYING = 1;
            const was = this.playing;
            this.playing = e.data === PLAYING;
            this.sync();
            if (this.playing && !was) this.dispatchEvent(new Event('play'));
            if (!this.playing && was) this.dispatchEvent(new Event('pause'));
          },
        },
      });
    }));
    // keep our interpolated clock within ~60 ms of YouTube's
    setInterval(() => { if (this.p && this.playing && Math.abs(this.p.getCurrentTime() - this.currentTime) > 0.06) this.sync(); }, 250);
  }

  private sync() { if (this.p) { this.base = this.p.getCurrentTime(); this.baseAt = performance.now(); } }

  get currentTime() { return this.playing ? this.base + (performance.now() - this.baseAt) / 1000 : this.base; }
  set currentTime(t: number) { this.base = t; this.baseAt = performance.now(); this.ready.then(() => this.p.seekTo(t, true)); }
  get paused() { return !this.playing; }
  get volume() { return this.vol; }
  set volume(v: number) { this.vol = v; this.p?.setVolume(Math.round(v * 100)); }
  get muted() { return this.mute; }
  set muted(m: boolean) { this.mute = m; if (this.p) (m ? this.p.mute() : this.p.unMute()); }

  async play() {
    await this.ready;
    this.p.playVideo();
    // some mobile browsers only start an embed from a tap on the embed itself
    await new Promise<void>((res, rej) => {
      if (this.playing) return res();
      const on = () => { clearTimeout(to); res(); };
      const to = setTimeout(() => { this.removeEventListener('play', on); const e = new Error('blocked'); e.name = 'NotAllowedError'; rej(e); }, 2500);
      this.addEventListener('play', on, { once: true });
    });
  }
  pause() { this.p?.pauseVideo(); }
}

/** True when the local dev/backend server has the track file. */
export async function hasLocalTrack() {
  try { const r = await fetch('/media/track.mp3', { method: 'HEAD' }); return r.ok && (r.headers.get('content-type') ?? '').includes('audio'); }
  catch { return false; }
}
