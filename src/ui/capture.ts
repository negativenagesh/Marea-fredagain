/**
 * Capture mode (?capture): a silent media stand-in whose clock is set from outside, so a
 * screen recording of the full page (player bar included) can be stepped frame by frame.
 * window.__capture.set(t) moves the clock; the real play key still toggles play/pause.
 */
export class CaptureMedia extends EventTarget {
  currentTime = 0;
  volume = 0.9;
  muted = false;
  private on = false;
  get paused() { return !this.on; }
  async play() { this.on = true; this.dispatchEvent(new Event('play')); }
  pause() { this.on = false; this.dispatchEvent(new Event('pause')); }
}

declare global {
  interface Window { __capture?: { media: CaptureMedia; set(t: number): Promise<void> } }
}

export function exposeCapture(media: CaptureMedia) {
  const raf = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
  window.__capture = {
    media,
    async set(t: number) { media.currentTime = t; await raf(); await raf(); },
  };
}
