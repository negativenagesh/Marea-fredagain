#!/usr/bin/env python3
"""Beat / bar / section / onset / envelope / vocal analysis for Starline Sleeper.

Usage:
    analyze.py [--track PATH] [--out data/beatmap.json] [--report]

Writes a JSON file matching the `Beatmap` interface in contracts/types.ts.

Pipeline
  1. Load mono audio at native rate, HPSS split (harmonic / percussive).
  2. Onset functions: percussive full-band flux (sharp, used for timing) and
     percussive kick-band flux (30-150 Hz, used to decide *which* beats carry a kick).
  3. Tempo: coarse estimate from librosa, then a fine grid search over period and
     phase that maximises onset energy on the grid, then least squares on matched
     strong onsets. Windowed fits check tempo stability (house is ~constant; if the
     drift exceeds a threshold we fall back to a locally-fitted grid).
  4. Beats: grid beats refined to the nearest strong kick-band onset within +-40 ms,
     then the residuals are median/mean smoothed so beat spacing stays musical.
  5. Downbeat phase: each of the 4 candidate phases is scored by harmonic change
     (chord changes land on bar lines), low-end regime changes (kick/bass in/out)
     and the first kick of the song. Bars are numbered so that a pickup before the
     first downbeat is bar 0 (its start may be negative), and bar 1 is the first
     full bar.
  6. Sections: bar-level novelty (low/mid/high/vocal/kick features + self-similarity
     checkerboard) proposes boundaries; a curated arrangement plan (SECTION_PLAN)
     names them. Each curated boundary is checked against the detected novelty and a
     warning is printed if it is not supported by the audio.
  7. Onsets per band, 60 Hz envelopes, vocal ranges.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import subprocess
import sys
from pathlib import Path

import numpy as np
import scipy.ndimage as nd
import scipy.signal as ss

import librosa

ROOT = Path(__file__).resolve().parent.parent
SHARED_TRACK = Path('/Users/subramanyadattatrayag/Downloads/Marea-fredagain/media/track.mp3')

ENV_RATE = 60
HOP_FINE = 64  # ~1.45 ms at 44.1 kHz


# ----------------------------------------------------------------------------- paths
def media_dir() -> Path:
    """Same resolution order as tools/paths.mjs: $MEDIA_DIR, ./media, main checkout media/."""
    if os.environ.get('MEDIA_DIR'):
        return Path(os.environ['MEDIA_DIR']).resolve()
    local = Path.cwd() / 'media'
    if (local / 'track.mp3').exists():
        return local
    try:
        common = subprocess.check_output(
            ['git', 'rev-parse', '--path-format=absolute', '--git-common-dir'],
            cwd=ROOT, stderr=subprocess.DEVNULL).decode().strip()
        shared = Path(common).parent / 'media'
        if (shared / 'track.mp3').exists():
            return shared
    except Exception:
        pass
    if SHARED_TRACK.exists():
        return SHARED_TRACK.parent
    return local


def default_track() -> Path:
    return media_dir() / 'track.mp3'


# ----------------------------------------------------------------------------- helpers
def band_flux(sig: np.ndarray, sr: int, lo: float, hi: float, n_fft: int, hop: int) -> np.ndarray:
    """Half-wave rectified log-magnitude spectral flux restricted to [lo, hi) Hz."""
    S = np.abs(librosa.stft(sig, n_fft=n_fft, hop_length=hop))
    f = librosa.fft_frequencies(sr=sr, n_fft=n_fft)
    L = np.log1p(100.0 * S[(f >= lo) & (f < hi)])
    d = np.maximum(0.0, np.diff(L, axis=1, prepend=L[:, :1])).sum(0)
    return d


def local_median(x: np.ndarray, win: int) -> np.ndarray:
    # median filter on a decimated copy for speed, then interpolate back
    step = max(1, win // 64)
    xs = x[::step]
    m = nd.median_filter(xs, size=max(3, win // step) | 1, mode='nearest')
    return np.interp(np.arange(len(x)), np.arange(len(xs)) * step, m)


def peaks_with_strength(d: np.ndarray, fr: float, min_dist: float, rel: float, floor_pct: float):
    """Peaks that stand `rel` times above the local (1 s) median and above a global floor."""
    base = local_median(d, int(fr * 1.0)) + 1e-9
    floor = np.percentile(d, floor_pct)
    idx, _ = ss.find_peaks(d, distance=max(1, int(min_dist * fr)))
    keep = idx[(d[idx] > rel * base[idx]) & (d[idx] > floor)]
    return keep


def nearest(arr: np.ndarray, x: float) -> int:
    i = int(np.searchsorted(arr, x))
    if i <= 0:
        return 0
    if i >= len(arr):
        return len(arr) - 1
    return i if abs(arr[i] - x) < abs(arr[i - 1] - x) else i - 1


def r4(x: float) -> float:
    return float(round(float(x), 4))


# ----------------------------------------------------------------------------- tempo + beats
def fit_grid(onset: np.ndarray, fr: float, duration: float, bpm0: float):
    """Fine search of period/phase maximising onset energy at grid points."""
    # tolerance: take the max of the onset function within +-4 ms of each grid point
    tol = max(1, int(0.004 * fr))
    dmax = nd.maximum_filter1d(onset, size=2 * tol + 1)
    best = (-1.0, 0.0, 0.0)
    P0 = 60.0 / bpm0
    for P in np.linspace(P0 * 0.985, P0 * 1.015, 301):
        n = int(duration / P) + 1
        for ph in np.arange(0.0, P, 0.002):
            idx = ((ph + np.arange(n) * P) * fr).astype(int)
            idx = idx[idx < len(dmax)]
            s = dmax[idx].sum()
            if s > best[0]:
                best = (s, P, ph)
    # local refine around best
    _, P, ph = best
    for P2 in np.linspace(P - 0.0002, P + 0.0002, 81):
        n = int(duration / P2) + 1
        for ph2 in np.arange(ph - 0.004, ph + 0.004, 0.0002):
            idx = ((ph2 + np.arange(n) * P2) * fr).astype(int)
            idx = idx[(idx >= 0) & (idx < len(dmax))]
            s = dmax[idx].sum()
            if s > best[0]:
                best = (s, P2, ph2)
    return best[1], best[2]


def ls_refine(peak_t: np.ndarray, P: float, ph: float, win: float = 0.04):
    k = np.round((peak_t - ph) / P)
    res = peak_t - (ph + k * P)
    m = np.abs(res) < win
    A = np.vstack([k[m], np.ones(m.sum())]).T
    sol, *_ = np.linalg.lstsq(A, peak_t[m], rcond=None)
    return float(sol[0]), float(sol[1]), int(m.sum())


def tempo_stability(peak_t: np.ndarray, P: float, ph: float, win_beats: int = 64):
    """Local BPM from least-squares fits over sliding windows of matched onsets."""
    k = np.round((peak_t - ph) / P)
    res = peak_t - (ph + k * P)
    m = np.abs(res) < 0.04
    k, pt = k[m], peak_t[m]
    out = []
    for k0 in range(int(k.min()), int(k.max()) - win_beats + 1, win_beats // 2):
        mm = (k >= k0) & (k < k0 + win_beats)
        if mm.sum() < win_beats // 3:
            continue
        A = np.vstack([k[mm], np.ones(mm.sum())]).T
        sol, *_ = np.linalg.lstsq(A, pt[mm], rcond=None)
        out.append((float(ph + k0 * P), 60.0 / sol[0], float(np.median(res[m][mm]))))
    return out


# ----------------------------------------------------------------------------- main analysis
def analyze(track: Path, report: bool = True) -> dict:
    log = (lambda *a: print(*a, file=sys.stderr)) if report else (lambda *a: None)
    y, sr = librosa.load(str(track), sr=None, mono=True)
    duration = len(y) / sr
    log(f'loaded {track} sr={sr} duration={duration:.3f}s')

    yh, yp = librosa.effects.hpss(y, margin=2.0)
    fr = sr / HOP_FINE

    # onset functions (frame i is centred at i*hop/sr)
    perc_full = band_flux(yp, sr, 30, 16000, 512, HOP_FINE)
    kick_fn = band_flux(yp, sr, 30, 150, 2048, HOP_FINE)
    n = min(len(perc_full), len(kick_fn))
    perc_full, kick_fn = perc_full[:n], kick_fn[:n]
    tt = np.arange(n) / fr

    strong_idx = peaks_with_strength(perc_full, fr, 0.06, 3.0, 60)
    strong_t = tt[strong_idx]

    # ---- tempo
    oenv = librosa.onset.onset_strength(y=y, sr=sr, hop_length=512)
    bpm0 = float(np.atleast_1d(librosa.feature.tempo(onset_envelope=oenv, sr=sr, hop_length=512, start_bpm=122))[0])
    if bpm0 < 90:
        bpm0 *= 2
    if bpm0 > 180:
        bpm0 /= 2
    # Period/phase from the sharp full-band function. In house that function is often
    # dominated by off-beat open hats, so the quarter-beat offset is then chosen by the
    # kick-band function (the kick defines the beat).
    P, ph = fit_grid(perc_full, fr, duration, bpm0)
    kick_norm = np.clip(kick_fn / (local_median(kick_fn, int(fr * 2.0)) + np.percentile(kick_fn, 20) + 1e-9), 0, 20)
    kmax = nd.maximum_filter1d(kick_norm, size=2 * int(0.01 * fr) + 1)
    def grid_score(off):
        g = ph + off + np.arange(int(duration / P) + 1) * P
        g = g[(g >= 0) & (g < duration)]
        return float(kmax[(g * fr).astype(int)].mean())
    offs = [0.0, P / 4, P / 2, 3 * P / 4]
    sc = [grid_score(o) for o in offs]
    ph = (ph + offs[int(np.argmax(sc))]) % P
    log(f'grid quarter-offset kick scores {np.round(sc, 2).tolist()}')
    kick_pk_t = tt[peaks_with_strength(kick_fn, fr, 0.2, 2.5, 50)]
    on_kick = np.array([np.min(np.abs(kick_pk_t - t)) < 0.03 for t in strong_t]) if len(kick_pk_t) else np.zeros(len(strong_t), bool)
    strong_t = strong_t[on_kick]
    P, ph, nmatch = ls_refine(strong_t, P, ph)
    bpm = 60.0 / P
    stab = tempo_stability(strong_t, P, ph)
    local_bpms = np.array([s[1] for s in stab])
    drift = float(np.max(np.abs(local_bpms - bpm))) if len(local_bpms) else 0.0
    log(f'tempo: coarse {bpm0:.2f}  fitted {bpm:.4f} BPM  phase {ph:.4f}s  matched {nmatch}  '
        f'window bpm std {local_bpms.std() if len(local_bpms) else 0:.4f}  max drift {drift:.4f}')
    constant_tempo = drift < 0.3

    # ---- beat grid (constant), covering the file
    k0 = int(math.ceil((0.0 - ph) / P - 1e-6))
    k1 = int(math.floor((duration - ph) / P))
    grid = ph + np.arange(k0, k1 + 1) * P
    if not constant_tempo:
        # tempo is not constant: let librosa's DP tracker follow it, then refine below
        log('WARNING: tempo drift detected, using dynamic beat tracker')
        _, bt = librosa.beat.beat_track(onset_envelope=oenv, sr=sr, hop_length=512, bpm=bpm, tightness=300, units='time')
        grid = np.asarray(bt)

    # ---- refine each beat to the nearest strong kick-band onset within +-40 ms
    kick_base = local_median(kick_fn, int(fr * 2.0)) + 1e-9
    kick_floor = np.percentile(kick_fn, 75)
    W = int(0.040 * fr)
    T15 = int(0.015 * fr)
    resid = np.full(len(grid), np.nan)
    for i, b in enumerate(grid):
        c = int(round(b * fr))
        a, z = max(0, c - W), min(n, c + W + 1)
        if z - a < 3:
            continue
        j = a + int(np.argmax(kick_fn[a:z]))
        if kick_fn[j] < 2.5 * kick_base[j] or kick_fn[j] < kick_floor:
            continue  # no strong low-band onset near this beat
        # sharpen timing with the full-band percussive flux around the kick peak
        a2, z2 = max(0, j - T15), min(n, j + T15 + 1)
        j2 = a2 + int(np.argmax(perc_full[a2:z2]))
        resid[i] = tt[j2] - b
    have = np.isfinite(resid)
    glob = float(np.nanmedian(resid)) if have.any() else 0.0
    # robust local smoothing: median of available residuals within +-8 beats, then mean over 5
    sm = np.empty(len(grid))
    for i in range(len(grid)):
        w = resid[max(0, i - 8): i + 9]
        w = w[np.isfinite(w)]
        sm[i] = np.median(w) if len(w) >= 3 else glob
    sm = nd.uniform_filter1d(sm, 5, mode='nearest')
    if constant_tempo:
        # house: keep spacing ~constant; allow only slow drift of the phase (+-6 ms around global)
        sm = np.clip(sm, glob - 0.006, glob + 0.006)
    beats = grid + sm
    beats = beats[(beats >= 0) & (beats <= duration)]
    log(f'beats: {len(beats)}  refined {have.sum()}/{len(grid)}  global offset {glob * 1000:.2f} ms')

    # ---- per-beat features for downbeat phase
    hop_b = 512
    S = np.abs(librosa.stft(y, n_fft=2048, hop_length=hop_b))
    f = librosa.fft_frequencies(sr=sr, n_fft=2048)
    tS = librosa.frames_to_time(np.arange(S.shape[1]), sr=sr, hop_length=hop_b)

    def band_db(M, lo, hi):
        return 20 * np.log10(np.sqrt((M[(f >= lo) & (f < hi)] ** 2).sum(0)) + 1e-6)

    low_db = band_db(S, 20, 150)
    chroma = librosa.feature.chroma_cqt(y=yh, sr=sr, hop_length=hop_b, bins_per_octave=36)
    nb = len(beats)
    edges = np.append(beats, beats[-1] + P)
    beat_low = np.array([low_db[(tS >= edges[i]) & (tS < edges[i + 1])].mean() for i in range(nb)])
    beat_chr = np.stack([chroma[:, (tS >= edges[i]) & (tS < edges[i + 1])].mean(1) for i in range(nb)], 1)
    cn = beat_chr / (np.linalg.norm(beat_chr, axis=0, keepdims=True) + 1e-9)
    chord_nov = np.r_[0, 1 - (cn[:, 1:] * cn[:, :-1]).sum(0)]

    # low-end regime changes: 8-beat medians before/after
    regime = []
    for i in range(8, nb - 8):
        before, after = np.median(beat_low[i - 8:i]), np.median(beat_low[i:i + 8])
        if abs(after - before) > 15:
            regime.append((i, after - before, before, after))
    events = []
    # collapse runs; locate the first beat that sits in the new regime
    used = set()
    for i, dlt, before, after in sorted(regime, key=lambda r: -abs(r[1])):
        if any(abs(i - u) <= 6 for u in used):
            continue
        used.add(i)
        cand = range(max(0, i - 3), min(nb, i + 4))
        if dlt > 0:
            first = next((c for c in cand if beat_low[c] >= after - 3), i)
        else:
            first = next((c for c in cand if beat_low[c] <= before - 20), i)
        events.append(first)
    events.sort()
    kick_beats = np.where(np.isfinite(resid[:nb]))[0] if len(resid) >= nb else np.array([], int)
    first_kick = int(kick_beats[0]) if len(kick_beats) else 0

    scores = []
    for p in range(4):
        sel = (np.arange(nb) % 4) == p
        s_chord = chord_nov[sel].sum() / (chord_nov.sum() + 1e-9)
        s_reg = sum(1 for e in events if e % 4 == p) / max(1, len(events))
        s_first = 1.0 if first_kick % 4 == p else 0.0
        scores.append(0.5 * s_chord + 0.35 * s_reg + 0.15 * s_first)
    phase = int(np.argmax(scores))
    log(f'downbeat phase scores {np.round(scores, 3).tolist()} -> phase {phase}; '
        f'low-end regime changes at beats {events}; first kick beat {first_kick}')

    downbeat_idx = np.arange(phase, nb, 4)
    downbeats = beats[downbeat_idx]

    # bars: optional pickup bar 0 (may start before t=0), then bar 1.. at each downbeat
    bars = []
    if phase > 0:
        start = downbeats[0] - 4 * P
        bars.append({'index': 0, 'start': r4(start), 'end': r4(downbeats[0])})
    for j, di in enumerate(downbeat_idx):
        st = beats[di]
        en = beats[di + 4] if di + 4 < nb else st + 4 * P
        bars.append({'index': len(bars), 'start': r4(st), 'end': r4(en)})
    # make sure the bars cover the whole file
    while bars[-1]['end'] < duration:
        st = bars[-1]['end']
        bars.append({'index': len(bars), 'start': r4(st), 'end': r4(st + 4 * P)})
    bar_starts = np.array([b['start'] for b in bars])

    def bar_time(b: int) -> float:
        if b < len(bars):
            return max(0.0, bars[b]['start'])
        return duration

    # ---- sections
    sections, sec_report = segment(y, yh, sr, S, f, tS, bars, bar_starts, duration, kick_fn, kick_base, fr, log)

    # ---- onsets
    onsets = detect_onsets(yp, sr, beats, P, kick_fn, kick_base, fr, tt, log)

    # ---- envelopes
    envelopes = compute_envelopes(y, sr, duration)

    # ---- vocal
    vocal = detect_vocal(yh, sr, duration, log)

    out = {
        'version': 1,
        'duration': r4(duration),
        'sampleRate': int(sr),
        'bpm': float(round(bpm, 3)),
        'beats': [r4(b) for b in beats],
        'downbeats': [r4(b) for b in downbeats],
        'bars': bars,
        'sections': sections,
        'onsets': onsets,
        'envelopeRate': ENV_RATE,
        'envelopes': envelopes,
        'vocal': vocal,
    }
    if report:
        for line in sec_report:
            log(line)
    return out


# ----------------------------------------------------------------------------- sections
# Curated arrangement plan, in 1-based bar numbers (bar 1 = first full bar, bar 0 = pickup).
# Boundaries were chosen by ear-equivalent analysis of the bar table printed with --report
# (kick in/out, hats cut, bass filtered, vocal in/out, chord loop) and are cross-checked
# against the automatic novelty curve below. Energy is blended with measured loudness.
SECTION_PLAN = [
    # name,        kind,        first bar, arrangement energy
    ('intro',       'intro',      0, 0.45),  # pickup + 8 bars: kick, bass, chord stabs
    ('breakdown1',  'breakdown',  9, 0.20),  # kick and sub out, vocal monologue over pads
    ('build1',      'build',     17, 0.40),  # vocal layers thicken, sub drops away, riser + stop
    ('drop1',       'drop',      25, 0.85),  # full kick + bass, 8-bar chord loop E-F#-G#-B
    ('groove1',     'verse',     57, 0.62),  # hats cut, vocal out, static chord, kick+bass groove
    ('breakdown2',  'breakdown', 73, 0.25),  # kick out again, vocal returns
    ('build2',      'build',     81, 0.48),  # vocal stacking, riser, sub cut, stop
    ('drop2',       'drop',      89, 0.90),  # full drop, fills at bars 104 and 112
    ('lift',        'build',    121, 0.72),  # bass filtered, hats/top open up: pre-peak lift
    ('drop3',       'drop',     129, 1.00),  # peak: everything in, brightest mids/highs
    ('outro',       'outro',    137, 0.55),  # vocal out, kick+bass loop, final hit, tail
]


def segment(y, yh, sr, S, f, tS, bars, bar_starts, duration, kick_fn, kick_base, fr, log):
    nbars = len(bars)

    def bar_mask(b):
        st = max(0.0, bars[b]['start'])
        return (tS >= st) & (tS < bars[b]['end'])

    def bdb(lo, hi):
        e = np.sqrt((S[(f >= lo) & (f < hi)] ** 2).sum(0))
        return np.array([20 * np.log10(e[bar_mask(b)].mean() + 1e-6) if bar_mask(b).any() else -60 for b in range(nbars)])

    low, mid, high = bdb(20, 150), bdb(150, 4000), bdb(6000, 16000)
    rms = librosa.feature.rms(y=y, frame_length=2048, hop_length=512)[0]
    tr = librosa.frames_to_time(np.arange(len(rms)), sr=sr, hop_length=512)
    loud = np.array([20 * np.log10(rms[(tr >= max(0, bars[b]['start'])) & (tr < bars[b]['end'])].mean() + 1e-6)
                     if ((tr >= max(0, bars[b]['start'])) & (tr < bars[b]['end'])).any() else -60 for b in range(nbars)])
    # kick presence per bar
    kp = np.zeros(nbars)
    for b in range(nbars):
        a = int(max(0, bars[b]['start']) * fr)
        z = int(bars[b]['end'] * fr)
        seg = kick_fn[a:z] / kick_base[a:z] if z > a else np.zeros(1)
        kp[b] = np.mean(seg > 2.5) * 100 if len(seg) else 0

    # self-similarity novelty on bar-synchronous MFCC + chroma (Foote checkerboard, 4-bar kernel)
    mf = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=20, hop_length=512)
    ch = librosa.feature.chroma_cqt(y=yh, sr=sr, hop_length=512)
    tm = librosa.frames_to_time(np.arange(mf.shape[1]), sr=sr, hop_length=512)
    feats = []
    for b in range(nbars):
        m = (tm >= max(0, bars[b]['start'])) & (tm < bars[b]['end'])
        if not m.any():
            feats.append(np.zeros(32))
            continue
        feats.append(np.r_[mf[:, m].mean(1) / 50.0, ch[:, m].mean(1)])
    F = np.array(feats)
    F = (F - F.mean(0)) / (F.std(0) + 1e-9)
    Fn = F / (np.linalg.norm(F, axis=1, keepdims=True) + 1e-9)
    SSM = Fn @ Fn.T
    K = 4
    g = np.outer(np.r_[-np.ones(K), np.ones(K)], np.r_[-np.ones(K), np.ones(K)]) * -1
    foote = np.zeros(nbars)
    for b in range(K, nbars - K):
        foote[b] = (SSM[b - K:b + K, b - K:b + K] * g).sum()
    foote = np.maximum(0, foote)
    foote /= foote.max() + 1e-9

    def step(x, b, w=4):
        return abs(np.median(x[b:b + w]) - np.median(x[max(0, b - w):b])) if b >= 1 else 0

    feat_nov = np.array([
        (step(low, b) / 20 + step(high, b) / 15 + step(mid, b) / 4 + step(kp, b) / 20) if 1 <= b < nbars else 0
        for b in range(nbars)])
    feat_nov = np.clip(feat_nov / (np.percentile(feat_nov, 97) + 1e-9), 0, 1)
    nov = 0.6 * feat_nov + 0.4 * foote
    peaks, _ = ss.find_peaks(nov, height=0.25, distance=4)
    log(f'auto boundary candidates (bar numbers): {peaks.tolist()}')

    report = ['bar   start   loud   low   mid  high  kick%  nov']
    for b in range(nbars):
        report.append(f'{b:3d} {max(0, bars[b]["start"]):7.2f} {loud[b]:6.1f} {low[b]:5.1f} {mid[b]:5.1f} {high[b]:5.1f} {kp[b]:5.1f} {nov[b]:5.2f}')

    # measured energy per section from loudness/low/high, blended with arrangement energy
    plan = [p for p in SECTION_PLAN if p[2] < nbars]
    sections = []
    meas = []
    for i, (name, kind, b0, arr_e) in enumerate(plan):
        b1 = plan[i + 1][2] if i + 1 < len(plan) else nbars
        sel = slice(b0, b1)
        meas.append(0.5 * np.mean(loud[sel]) + 0.3 * np.mean(low[sel]) + 0.2 * np.mean(high[sel]))
        if b0 > 0 and not any(abs(b0 - p) <= 1 for p in peaks):
            log(f'note: curated boundary at bar {b0} ({name}) has weak novelty support ({nov[b0]:.2f})')
    meas = np.array(meas)
    meas = (meas - meas.min()) / (meas.max() - meas.min() + 1e-9)
    for i, (name, kind, b0, arr_e) in enumerate(plan):
        b1 = plan[i + 1][2] if i + 1 < len(plan) else nbars
        st = 0.0 if i == 0 else bars[b0]['start']
        en = duration if i == len(plan) - 1 else bars[b1]['start']
        e = float(np.clip(0.6 * arr_e + 0.4 * meas[i], 0, 1))
        sections.append({'name': name, 'start': r4(st), 'end': r4(en), 'energy': float(round(e, 3)), 'kind': kind})
        report.append(f'section {name:11s} bars {b0:3d}-{b1 - 1:3d}  {st:7.2f}-{en:7.2f}  measured {meas[i]:.2f}  energy {e:.2f}')
    return sections, report


# ----------------------------------------------------------------------------- onsets
def detect_onsets(yp, sr, beats, P, kick_fn, kick_base, fr, tt, log):
    out = {}
    beats = np.asarray(beats)
    eighths = np.sort(np.r_[beats, beats + P / 2])

    def strengths(vals, times, local_win=16.0):
        g = np.percentile(vals, 99) + 1e-9
        s_glob = np.clip(vals / g, 0, 1)
        # local robust max so quieter sections still pulse visibly
        s_loc = np.empty_like(vals)
        for i, t in enumerate(times):
            m = np.abs(times - t) < local_win / 2
            s_loc[i] = vals[i] / (np.percentile(vals[m], 95) + 1e-9)
        return np.clip(0.5 * s_glob + 0.5 * np.clip(s_loc, 0, 1), 0, 1)

    # kick: evaluated per beat (house kicks sit on the grid). A beat carries a kick when the
    # kick-band percussive flux peaks near it AND the 30-150 Hz level right after it is
    # present in absolute terms (this rejects clap/bass bleed in the kick-less breakdowns).
    S = np.abs(librosa.stft(yp, n_fft=2048, hop_length=HOP_FINE))
    f = librosa.fft_frequencies(sr=sr, n_fft=2048)
    low_db = 20 * np.log10(np.sqrt((S[(f >= 30) & (f < 150)] ** 2).sum(0)) + 1e-6)[:len(kick_fn)]
    gate = np.percentile(low_db, 90) - 18
    ratio = kick_fn / kick_base
    W35, W60 = int(0.035 * fr), int(0.06 * fr)
    kt, kv = [], []
    for bt in beats:
        c = int(round(bt * fr))
        a0, z0 = max(0, c - W35), min(len(ratio), c + W35 + 1)
        if z0 - a0 < 3:
            continue
        pk = float(ratio[a0:z0].max())
        lvl = float(low_db[c:min(len(low_db), c + W60)].max()) if c < len(low_db) else -99
        if pk > 1.5 and lvl > gate:
            kt.append(float(bt))
            kv.append(float(kick_fn[a0:z0].max()))
    # strong off-grid kicks (rare in this genre; e.g. pushed hits before a drop)
    idx = peaks_with_strength(kick_fn, fr, 0.2, 4.0, 80)
    for i in idx:
        t = tt[i]
        if np.min(np.abs(beats - t)) > 0.06 and low_db[min(i + W35, len(low_db) - 1)] > gate + 6:
            kt.append(float(t))
            kv.append(float(kick_fn[i]))
    order = np.argsort(kt)
    kt, kv = np.array(kt)[order], np.array(kv)[order]
    s_k = strengths(kv, kt) if len(kt) else np.array([])
    on_grid = np.array([np.min(np.abs(beats - t)) < 1e-6 for t in kt]) if len(kt) else np.array([], bool)
    # off-grid low-end hits (syncopated kick / bass stabs) are kept but scaled down so a
    # four-on-the-floor pulse still dominates visually
    s_k = np.where(on_grid, s_k, 0.75 * s_k)
    kicks = [(t, s) for t, s, g in zip(kt, s_k, on_grid) if s >= (0.15 if g else 0.4)]
    kicks = dedupe(kicks, 0.1)
    out['kick'] = [{'t': r4(t), 'strength': float(round(s, 3))} for t, s in kicks]

    # snare/clap: percussive 800-3500 Hz flux peaks that (a) open ~100 ms of 1-5 kHz energy
    # well above the local median (a clap/snare body) and (b) are mid-heavy relative to the
    # >7 kHz flux (rejects off-beat open hats, which also bleed into the mids).
    m = band_flux(yp, sr, 800, 3500, 1024, HOP_FINE)
    h = band_flux(yp, sr, 7000, 16000, 1024, HOP_FINE)[:len(m)]
    Sm = np.abs(librosa.stft(yp, n_fft=1024, hop_length=HOP_FINE))
    fm = librosa.fft_frequencies(sr=sr, n_fft=1024)
    e = (Sm[(fm >= 1000) & (fm < 5000)] ** 2).sum(0)[:len(m)]
    w = int(0.1 * fr)
    fwd = np.convolve(e, np.ones(w) / w, 'full')[w - 1:w - 1 + len(e)]
    L = 10 * np.log10(fwd + 1e-10)
    excess = L - local_median(L, int(4 * fr))
    idx = peaks_with_strength(m, fr, 0.15, 2.0, 50)
    W10 = int(0.01 * fr)
    keep = [i for i in idx if excess[i] > 4 and m[i] / (h[max(0, i - W10):i + W10].max() + 1e-9) > 0.26]
    t_s = np.array(keep) / fr
    s_s = strengths(np.array([excess[i] for i in keep]), t_s) if keep else np.array([])
    snares = []
    for t, s in zip(t_s, s_s):
        if s < 0.2:
            continue
        j = nearest(eighths, t)
        tq = float(eighths[j]) if abs(eighths[j] - t) < 0.025 else float(t)
        snares.append((tq, float(s)))
    out['snare'] = [{'t': r4(t), 'strength': float(round(s, 3))} for t, s in dedupe(snares, 0.1)]

    # hats: percussive > 6 kHz flux
    d = band_flux(yp, sr, 6000, 16000, 512, HOP_FINE)
    idx = peaks_with_strength(d, fr, 0.09, 2.0, 60)
    t_h = idx / fr
    s_h = strengths(d[idx], t_h)
    sixteenths = np.sort(np.r_[beats, beats + P / 4, beats + P / 2, beats + 3 * P / 4])
    hats = []
    for t, s in zip(t_h, s_h):
        if s < 0.2:
            continue
        j = nearest(sixteenths, t)
        tq = float(sixteenths[j]) if abs(sixteenths[j] - t) < 0.02 else float(t)
        hats.append((tq, float(s)))
    out['hats'] = [{'t': r4(t), 'strength': float(round(s, 3))} for t, s in dedupe(hats, 0.06)]
    log(f"onsets: kick {len(out['kick'])} snare {len(out['snare'])} hats {len(out['hats'])}")
    return out


def dedupe(evts, min_gap):
    evts = sorted(evts)
    res = []
    for t, s in evts:
        if res and t - res[-1][0] < min_gap:
            if s > res[-1][1]:
                res[-1] = (t, s)
            continue
        res.append((t, s))
    return res


# ----------------------------------------------------------------------------- envelopes
def compute_envelopes(y, sr, duration):
    n_out = int(math.ceil(duration * ENV_RATE)) + 1
    hop = sr / ENV_RATE
    # exact 60 Hz sampling: resample-free by using an integer hop when possible
    hop_i = int(round(hop))
    n_fft = 2048
    S = np.abs(librosa.stft(y, n_fft=n_fft, hop_length=hop_i, center=True))
    f = librosa.fft_frequencies(sr=sr, n_fft=n_fft)
    tf = np.arange(S.shape[1]) * hop_i / sr
    t_out = np.arange(n_out) / ENV_RATE

    def band(lo, hi):
        return np.sqrt((S[(f >= lo) & (f < hi)] ** 2).sum(0))

    raw = {
        'low': band(20, 150),
        'mid': band(150, 4000),
        'high': band(4000, 16000),
        'overall': librosa.feature.rms(y=y, frame_length=n_fft, hop_length=hop_i, center=True)[0],
    }
    out = {}
    k = np.array([0.25, 0.5, 0.25])
    for name, v in raw.items():
        v = np.interp(t_out, tf[:len(v)], v[:len(tf)])
        v = v / (np.percentile(v, 99) + 1e-12)
        v = np.clip(v, 0, 1)
        v = np.convolve(v, k, mode='same')
        v[0], v[-1] = v[1], v[-2]
        out[name] = [float(round(x, 3)) for x in np.clip(v, 0, 1)]
    return out


# ----------------------------------------------------------------------------- vocal
def detect_vocal(yh, sr, duration, log):
    """Vocal activity from the harmonic component.

    Two cues, both computed in the 250-4000 Hz speech band:
      * spectral-envelope motion: frame-to-frame MFCC change (formant movement of speech
        and sung syllables; sustained synth chords barely move between chord changes),
      * harmonic band energy relative to the track median.
    The product is smoothed (~0.25 s), thresholded with hysteresis, gaps < 0.5 s merged
    and blips < 0.3 s dropped.
    """
    hop = 441  # 10 ms
    M = librosa.feature.melspectrogram(y=yh, sr=sr, n_fft=2048, hop_length=hop, n_mels=40, fmin=250, fmax=4000)
    L = librosa.power_to_db(M)
    mf = librosa.feature.mfcc(S=L, n_mfcc=13)
    motion = np.sqrt((np.diff(mf[1:], axis=1, prepend=mf[1:, :1]) ** 2).sum(0))
    E = L.max(0)
    motion[E < np.percentile(E, 20)] = 0
    motion = nd.uniform_filter1d(motion, 25)
    energy = 10 * np.log10(M.sum(0) + 1e-10)
    energy = nd.uniform_filter1d(energy, 25)
    t = np.arange(len(motion)) * hop / sr

    mz = (motion - np.median(motion)) / (np.percentile(motion, 90) - np.median(motion) + 1e-9)
    ez = (energy - np.median(energy)) / (np.percentile(energy, 90) - np.median(energy) + 1e-9)
    score = nd.uniform_filter1d(0.75 * mz + 0.25 * ez, 25)
    hi_th, lo_th = 0.55, 0.25
    active = np.zeros(len(score), bool)
    on = False
    for i, v in enumerate(score):
        if not on and v > hi_th:
            on = True
        elif on and v < lo_th:
            on = False
        active[i] = on
    segs = []
    i = 0
    while i < len(active):
        if active[i]:
            j = i
            while j < len(active) and active[j]:
                j += 1
            segs.append([t[i], t[min(j, len(t) - 1)]])
            i = j
        else:
            i += 1
    merged = []
    for s in segs:
        if merged and s[0] - merged[-1][1] < 0.5:
            merged[-1][1] = s[1]
        else:
            merged.append(s)
    merged = [s for s in merged if s[1] - s[0] >= 0.3]
    total = sum(s[1] - s[0] for s in merged)
    log(f'vocal: {len(merged)} ranges, {total:.1f}s ({100 * total / duration:.0f}% of track)')
    return [{'start': r4(a), 'end': r4(min(b, duration))} for a, b in merged]


# ----------------------------------------------------------------------------- cli
def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--track', type=Path, default=None)
    ap.add_argument('--out', type=Path, default=ROOT / 'data' / 'beatmap.json')
    ap.add_argument('--quiet', action='store_true')
    args = ap.parse_args(argv)
    track = args.track or default_track()
    if not track.exists():
        sys.exit(f'track not found: {track} (place the MP3 at media/track.mp3 or pass --track)')
    bm = analyze(track, report=not args.quiet)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    with open(args.out, 'w') as fh:
        json.dump(bm, fh, separators=(',', ':'))
        fh.write('\n')
    print(f'wrote {args.out} ({args.out.stat().st_size / 1024:.0f} KiB): bpm {bm["bpm"]}, '
          f'{len(bm["beats"])} beats, {len(bm["bars"])} bars, {len(bm["sections"])} sections')


if __name__ == '__main__':
    main()
