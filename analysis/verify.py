#!/usr/bin/env python3
"""Verify data/beatmap.json against the audio and the Beatmap contract.

Usage:
    verify.py [--track PATH] [--beatmap data/beatmap.json] [--no-wav]

Prints
  * contract validation (shape, ordering, lengths, ranges),
  * beat accuracy: mean / median / 95th-percentile absolute error between each beat and
    the nearest strong onset peak (kick attacks, and a generic librosa onset set),
  * tempo stability (inter-beat-interval spread, windowed BPM),
  * counts of beats / bars / sections / onsets / vocal ranges,
and writes media/click-check.wav: the track with clicks on every beat (accented on
downbeats, a high tick on section starts) for listening.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

import librosa

sys.path.insert(0, str(Path(__file__).resolve().parent))
from analyze import (HOP_FINE, ROOT, band_flux, default_track, media_dir,  # noqa: E402
                     peaks_with_strength)

KINDS = {'intro', 'verse', 'build', 'drop', 'breakdown', 'outro'}


# ----------------------------------------------------------------------------- contract
def validate(bm: dict) -> list[str]:
    errs: list[str] = []

    def need(cond, msg):
        if not cond:
            errs.append(msg)

    keys = {'version', 'duration', 'sampleRate', 'bpm', 'beats', 'downbeats', 'bars', 'sections',
            'onsets', 'envelopeRate', 'envelopes', 'vocal'}
    need(set(bm) == keys, f'top-level keys differ: extra {set(bm) - keys}, missing {keys - set(bm)}')
    if keys - set(bm):
        return errs
    need(bm['version'] == 1, 'version must be 1')
    need(isinstance(bm['duration'], (int, float)) and bm['duration'] > 0, 'duration')
    need(isinstance(bm['sampleRate'], int), 'sampleRate must be an integer')
    need(isinstance(bm['bpm'], (int, float)) and 60 < bm['bpm'] < 200, 'bpm out of range')
    dur = bm['duration']

    beats = np.asarray(bm['beats'], float)
    need(len(beats) > 0 and np.all(np.diff(beats) > 0), 'beats must be strictly ascending')
    need(beats.min() >= 0 and beats.max() <= dur, 'beats outside [0, duration]')
    bset = set(bm['beats'])
    need(all(d in bset for d in bm['downbeats']), 'downbeats must be a subset of beats')
    need(np.all(np.diff(bm['downbeats']) > 0), 'downbeats ascending')

    bars = bm['bars']
    need(all(set(b) == {'index', 'start', 'end'} for b in bars), 'bar shape {index,start,end}')
    need([b['index'] for b in bars] == list(range(len(bars))), 'bar indexes must be 0..n-1')
    need(all(b['end'] > b['start'] for b in bars), 'bar end > start')
    need(all(abs(bars[i + 1]['start'] - bars[i]['end']) < 1e-3 for i in range(len(bars) - 1)), 'bars must be contiguous')
    need(bars[0]['start'] <= 0 + 1e-6 and bars[-1]['end'] >= dur - 1e-6, 'bars must cover [0, duration]')
    dbset = set(bm['downbeats'])
    for b in bars:
        if b['start'] >= 0 and b['end'] <= dur:
            nb = int(np.sum((beats >= b['start'] - 1e-6) & (beats < b['end'] - 1e-6)))
            need(nb == 4, f'bar {b["index"]} has {nb} beats')
            need(b['start'] in dbset, f'bar {b["index"]} start is not a downbeat')

    secs = bm['sections']
    need(len(secs) > 0, 'sections empty')
    for s in secs:
        need(set(s) == {'name', 'start', 'end', 'energy', 'kind'}, f'section shape {s}')
        need(s['kind'] in KINDS, f'section kind {s["kind"]}')
        need(0 <= s['energy'] <= 1, f'section energy {s["energy"]}')
        need(s['end'] > s['start'], f'section {s["name"]} empty')
    need(abs(secs[0]['start']) < 1e-6 and abs(secs[-1]['end'] - dur) < 1e-3, 'sections must cover [0, duration]')
    need(all(abs(secs[i + 1]['start'] - secs[i]['end']) < 1e-6 for i in range(len(secs) - 1)), 'sections contiguous')
    bar_starts = {b['start'] for b in bars}
    need(all(s['start'] in bar_starts for s in secs[1:]), 'section boundaries must be bar starts')
    need(len({s['name'] for s in secs}) == len(secs), 'section names unique')

    need(set(bm['onsets']) == {'kick', 'snare', 'hats'}, 'onset bands')
    for band, lst in bm['onsets'].items():
        ts = [o['t'] for o in lst]
        need(all(set(o) == {'t', 'strength'} for o in lst), f'{band} onset shape')
        need(np.all(np.diff(ts) > 0), f'{band} onsets ascending')
        need(all(0 <= o['strength'] <= 1 for o in lst), f'{band} strength in 0..1')
        need(all(0 <= t <= dur for t in ts), f'{band} onsets in range')

    need(bm['envelopeRate'] == 60, 'envelopeRate must be 60')
    n_env = math.ceil(dur * 60) + 1
    need(set(bm['envelopes']) == {'low', 'mid', 'high', 'overall'}, 'envelope bands')
    for k, v in bm['envelopes'].items():
        need(len(v) == n_env, f'envelope {k} length {len(v)} != {n_env}')
        need(min(v) >= 0 and max(v) <= 1, f'envelope {k} range')

    voc = bm['vocal']
    need(all(set(v) == {'start', 'end'} and v['end'] > v['start'] for v in voc), 'vocal shape')
    need(all(voc[i + 1]['start'] - voc[i]['end'] >= 0.5 - 1e-6 for i in range(len(voc) - 1)), 'vocal gaps >= 0.5 s merged')
    return errs


# ----------------------------------------------------------------------------- accuracy
def beat_errors(beats: np.ndarray, peaks: np.ndarray, max_dist: float):
    if len(peaks) == 0:
        return np.array([]), 0
    idx = np.clip(np.searchsorted(peaks, beats), 1, len(peaks) - 1)
    d = np.minimum(np.abs(peaks[idx] - beats), np.abs(peaks[idx - 1] - beats))
    m = d <= max_dist
    return d[m], int((~m).sum())


def stats(name: str, e: np.ndarray, unmatched: int, total: int):
    if len(e) == 0:
        print(f'  {name}: no matches')
        return
    print(f'  {name}: n={len(e)}/{total} (no strong onset within window: {unmatched})  '
          f'mean {e.mean() * 1000:.2f} ms  median {np.median(e) * 1000:.2f} ms  '
          f'p95 {np.percentile(e, 95) * 1000:.2f} ms  max {e.max() * 1000:.2f} ms')


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--track', type=Path, default=None)
    ap.add_argument('--beatmap', type=Path, default=ROOT / 'data' / 'beatmap.json')
    ap.add_argument('--no-wav', action='store_true')
    args = ap.parse_args(argv)

    bm = json.loads(args.beatmap.read_text())
    print(f'== contract ({args.beatmap})')
    errs = validate(bm)
    if errs:
        for e in errs:
            print('  FAIL', e)
    else:
        print('  OK: matches the Beatmap interface')

    track = args.track or default_track()
    y, sr = librosa.load(str(track), sr=None, mono=True)
    dur = len(y) / sr
    beats = np.asarray(bm['beats'])
    P = 60.0 / bm['bpm']
    print(f'== audio {track.name}: {dur:.3f}s (beatmap says {bm["duration"]})  sr {sr}')

    # strong onset peaks
    _, yp = librosa.effects.hpss(y, margin=2.0)
    fr = sr / HOP_FINE
    full = band_flux(yp, sr, 30, 16000, 512, HOP_FINE)
    kick = band_flux(yp, sr, 30, 150, 2048, HOP_FINE)
    full_pk = np.arange(len(full))[peaks_with_strength(full, fr, 0.06, 3.0, 60)] / fr
    kick_pk = np.arange(len(kick))[peaks_with_strength(kick, fr, 0.2, 2.0, 50)] / fr
    # "strong kick attacks": sharp full-band percussive peaks that sit on a strong low-band peak
    kick_att = np.array([t for t in full_pk if len(kick_pk) and np.min(np.abs(kick_pk - t)) < 0.03])
    generic = librosa.onset.onset_detect(y=y, sr=sr, hop_length=128, units='time', backtrack=False)

    print('== beat accuracy (|beat - nearest strong onset peak|, window +-60 ms)')
    e1, u1 = beat_errors(beats, kick_att, 0.06)
    stats('kick attacks (percussive full-band peak on a low-band peak)', e1, u1, len(beats))
    e2, u2 = beat_errors(beats, kick_pk, 0.06)
    stats('low-band (30-150 Hz) percussive flux peaks           ', e2, u2, len(beats))
    e4, u4 = beat_errors(beats, full_pk, 0.06)
    stats('percussive full-band strong peaks (any instrument)  ', e4, u4, len(beats))
    e3, u3 = beat_errors(beats, np.asarray(generic), 0.06)
    stats('librosa generic onsets                               ', e3, u3, len(beats))
    target = 'PASS' if len(e1) and e1.mean() < 0.015 else 'FAIL'
    print(f'  target mean < 15 ms on kick attacks: {target}')

    print('== tempo stability')
    ibi = np.diff(beats)
    print(f'  bpm {bm["bpm"]}  IBI mean {ibi.mean() * 1000:.3f} ms  std {ibi.std() * 1000:.3f} ms  '
          f'min {ibi.min() * 1000:.2f}  max {ibi.max() * 1000:.2f}')
    win = []
    for i in range(0, len(beats) - 64, 32):
        A = np.vstack([np.arange(64), np.ones(64)]).T
        sol, *_ = np.linalg.lstsq(A, beats[i:i + 64], rcond=None)
        win.append(60 / sol[0])
    win = np.array(win)
    print(f'  64-beat windowed BPM: min {win.min():.3f} max {win.max():.3f} std {win.std():.4f} -> '
          f'{"constant tempo" if win.max() - win.min() < 0.3 else "VARIABLE tempo"}')
    lin = np.polyfit(np.arange(len(beats)), beats, 1)
    dev = beats - np.polyval(lin, np.arange(len(beats)))
    print(f'  deviation from one straight grid: max {np.abs(dev).max() * 1000:.2f} ms')

    print('== counts')
    print(f'  beats {len(beats)}  downbeats {len(bm["downbeats"])}  bars {len(bm["bars"])}  sections {len(bm["sections"])}  '
          f'vocal ranges {len(bm["vocal"])} ({sum(v["end"] - v["start"] for v in bm["vocal"]):.1f}s)')
    print(f'  onsets: kick {len(bm["onsets"]["kick"])}  snare {len(bm["onsets"]["snare"])}  hats {len(bm["onsets"]["hats"])}')
    print(f'  envelopes: {len(bm["envelopes"]["overall"])} samples @ {bm["envelopeRate"]} Hz')
    bar_of = {round(b['start'], 4): b['index'] for b in bm['bars']}
    for s in bm['sections']:
        b0 = bar_of.get(round(s['start'], 4), 0)
        print(f'  {s["name"]:11s} {s["kind"]:9s} bar {b0:3d}  {s["start"]:8.3f}-{s["end"]:8.3f}  energy {s["energy"]:.2f}')

    if not args.no_wav:
        out = media_dir() / 'click-check.wav'
        ys, sr2 = librosa.load(str(track), sr=sr, mono=False)
        if ys.ndim == 1:
            ys = np.vstack([ys, ys])
        mix = 0.7 * ys.T.copy()

        def click(t, freq, amp, ms=25):
            i = int(t * sr)
            n = int(ms / 1000 * sr)
            if i < 0 or i >= len(mix):
                return
            n = min(n, len(mix) - i)
            tt = np.arange(n) / sr
            c = amp * np.sin(2 * np.pi * freq * tt) * np.exp(-tt / (ms / 4000))
            mix[i:i + n] += c[:, None]
        dset = set(bm['downbeats'])
        for b in bm['beats']:
            if b in dset:
                click(b, 1760, 0.6, 35)
            else:
                click(b, 880, 0.35, 20)
        for s in bm['sections'][1:]:
            click(s['start'] + 0.0, 3520, 0.5, 60)
        mix = np.clip(mix, -1, 1)
        sf.write(str(out), mix, sr, subtype='PCM_16')
        print(f'== wrote {out}')

    sys.exit(1 if errs else 0)


if __name__ == '__main__':
    main()
