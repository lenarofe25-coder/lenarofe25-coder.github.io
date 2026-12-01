"""Bruitages et musique PROVISOIRES synthétisés localement (aucun fichier externe).

Ils servent à caler le rythme de l'animatic. Pour la version finale, déposer des sons libres de droits
dans assets/sfx/<id>.wav et assets/music/<mode>.wav : ils remplacent automatiquement ceux-ci.
"""
from __future__ import annotations

import numpy as np

from .audio import SR, read_wav
from .project import ROOT

rng = np.random.default_rng(7)


def _t(d):
    return np.arange(int(d * SR)) / SR


def _env(n, a=0.005, r=None):
    e = np.ones(n)
    na = max(1, int(a * SR))
    e[:na] = np.linspace(0, 1, na)
    if r:
        e *= np.exp(-np.arange(n) / (r * SR))
    return e


def _noise(d):
    return rng.standard_normal(int(d * SR))


def _lp(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):  # filtre passe-bas simple (sons courts uniquement)
        acc = (1 - a) * v + a * acc
        y[i] = acc
    return y


def _lp_fast(x, cutoff):
    # Passe-bas par FFT, pour les longs signaux.
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / (1 + (f / cutoff) ** 4)
    return np.fft.irfft(X, len(x))


def _bp(x, lo, hi):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= (f > lo) & (f < hi)
    return np.fft.irfft(X, len(x))


def sfx(name: str) -> np.ndarray:
    custom = ROOT / "assets" / "sfx" / f"{name}.wav"
    if custom.exists():
        return read_wav(custom)
    if name == "dun":
        t = _t(2.2)
        f = 55 * (1 + 0.6 * np.exp(-t * 8))
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.6)
        x += 0.5 * np.sin(2 * np.pi * 110 * t) * np.exp(-t * 3)
        x += 0.35 * _lp_fast(_noise(2.2), 300) * np.exp(-t * 6)
        return 0.9 * x / np.abs(x).max()
    if name == "whoosh":
        d = 0.55; t = _t(d)
        x = _noise(d)
        lo = _bp(x, 300, 1200) * np.sin(np.pi * t / d) ** 2
        hi = _bp(x, 1200, 5000) * np.sin(np.pi * np.clip(t / d * 1.3 - 0.3, 0, 1)) ** 2
        return 0.5 * (lo + hi) / np.abs(lo + hi).max()
    if name == "pop":
        t = _t(0.12)
        f = 900 - 600 * t / 0.12
        return 0.5 * np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(len(t), 0.001, 0.03)
    if name == "stamp":
        t = _t(0.35)
        x = np.sin(2 * np.pi * 70 * t) * np.exp(-t * 18) + 0.6 * _lp(_noise(0.35), 2500) * np.exp(-t * 30)
        return 0.9 * x / np.abs(x).max()
    if name == "flash":
        t = _t(0.6)
        whine = 0.15 * np.sin(2 * np.pi * (3000 + 2000 * t) * t) * np.exp(-t * 4)
        click = np.zeros_like(t); click[:400] = _noise(400 / SR) * np.exp(-np.arange(400) / 60)
        return whine + 0.7 * click
    if name in ("ding",):
        t = _t(1.2)
        x = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, k in ((1318.5, 3), (2637, 5), (1975.5, 4)))
        return 0.35 * x / 3
    if name == "crowd":
        d = 3.0
        x = _bp(_noise(d), 250, 1800)
        am = 0.6 + 0.4 * _lp_fast(rng.standard_normal(int(d * SR)), 4) * 8
        t = _t(d)
        e = np.minimum(1, t / 0.4) * np.minimum(1, (d - t) / 0.8)
        y = x * am * e
        return 0.25 * y / np.abs(y).max()
    if name == "scratch":
        t = _t(0.45)
        f = 600 * (1 + 2 * np.sin(2 * np.pi * 3 * t))
        x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.3 + 0.4 * _bp(_noise(0.45), 1000, 6000)
        return 0.5 * x * _env(len(t), 0.002, 0.25)
    if name == "heartbeat":
        out = np.zeros(int(3.2 * SR))
        for k in range(4):
            for off, amp in ((0, 1), (0.22, 0.7)):
                t = _t(0.2)
                b = amp * np.sin(2 * np.pi * 48 * t) * np.exp(-t * 22)
                i = int((k * 0.8 + off) * SR)
                out[i:i + len(b)] += b
        return 0.9 * out
    if name == "footsteps":
        out = np.zeros(int(2.4 * SR))
        for k in range(4):
            t = _t(0.18)
            b = np.sin(2 * np.pi * 90 * t) * np.exp(-t * 35) + 0.3 * _bp(_noise(0.18), 1500, 5000) * np.exp(-t * 60)
            i = int(k * 0.55 * SR)
            out[i:i + len(b)] += b
        return 0.6 * out / np.abs(out).max()
    if name == "phone":
        t = _t(1.0)
        ring = (np.sin(2 * np.pi * 440 * t) + np.sin(2 * np.pi * 480 * t)) * (np.sin(2 * np.pi * 20 * t) > 0)
        return 0.15 * ring * (t < 0.8)
    if name == "tick":
        out = np.zeros(int(3.0 * SR))
        for k in range(6):
            t = _t(0.03)
            b = _bp(_noise(0.03), 2500, 7000) * np.exp(-t * 200)
            i = int(k * 0.5 * SR)
            out[i:i + len(b)] += b
        return 0.4 * out / np.abs(out).max()
    if name == "ooh":
        # « Ooooh » de foule approximé par un chœur de voyelles synthétiques.
        d = 1.4; t = _t(d)
        y = np.zeros_like(t)
        for f0 in (180, 210, 240, 150, 260):
            f = f0 * (1 + 0.15 * t / d) * (1 + 0.004 * np.sin(2 * np.pi * 5 * t))
            ph = 2 * np.pi * np.cumsum(f) / SR
            src = sum(np.sin(k * ph) / k for k in range(1, 12))
            y += src
        y = _bp(y, 250, 1100) * np.sin(np.pi * t / d)
        return 0.35 * y / np.abs(y).max()
    if name == "glasses":
        t = _t(0.25)
        return 0.3 * _bp(_noise(0.25), 3000, 8000) * np.exp(-t * 25)
    raise KeyError(name)


# ───────────────────────── Musique provisoire ─────────────────────────

def _pluck(f, d, bright=0.5):
    t = _t(d)
    x = sum((bright ** (k - 1)) * np.sin(2 * np.pi * f * k * t) for k in range(1, 6))
    return x * _env(len(t), 0.003, 0.18)


def _pad(f, d):
    t = _t(d)
    x = sum(np.sin(2 * np.pi * f * (1 + det) * t) for det in (-0.004, 0, 0.005))
    return x / 3


def _seq(total, bpm, step_fn):
    out = np.zeros(int(total * SR) + SR)
    step = 60 / bpm / 2
    n = int(total / step) + 1
    for i in range(n):
        for sound in step_fn(i):
            j = int(i * step * SR)
            out[j:j + len(sound)] += sound[: len(out) - j]
    return out[: int(total * SR)]


def music(mode: str, dur: float) -> np.ndarray:
    custom = ROOT / "assets" / "music" / f"{mode}.wav"
    if custom.exists():
        x = read_wav(custom)
        reps = int(np.ceil(dur * SR / len(x)))
        return np.tile(x, reps)[: int(dur * SR)]
    n = int(dur * SR)
    if mode == "silence":
        return np.zeros(n)
    if mode == "playful":
        # Pizzicato sautillant en do majeur, 132 bpm.
        prog = [(261.6, 329.6, 392.0), (220.0, 261.6, 329.6), (174.6, 220.0, 261.6), (196.0, 246.9, 293.7)]
        def steps(i):
            ch = prog[(i // 8) % 4]
            notes = [ch[0] / 2] if i % 4 == 0 else []
            if i % 2 == 0:
                notes.append(ch[(i // 2) % 3] * 2)
            elif i % 8 == 7:
                notes.append(ch[2] * 2 * 1.122)
            return [_pluck(f, 0.3, 0.45) * (0.6 if f < 200 else 0.35) for f in notes]
        return _seq(dur, 132, steps)
    if mode == "suspense":
        t = _t(dur)
        drone = _pad(55, dur) * 0.5 + _pad(82.4, dur) * 0.25 + _pad(116.5, dur) * 0.12
        drone *= 0.7 + 0.3 * np.sin(2 * np.pi * 0.25 * t)
        return 0.6 * drone * np.minimum(1, t / 0.6)
    if mode == "thriller":
        # Ostinato de basse en ré mineur, cordes tenues, 112 bpm.
        bass = [73.4, 73.4, 87.3, 73.4, 77.8, 73.4, 65.4, 69.3]
        def steps(i):
            s = [_pluck(bass[i % 8], 0.25, 0.7) * 0.8]
            if i % 4 == 2:
                t = _t(0.06)
                s.append(_bp(_noise(0.06), 3000, 9000) * np.exp(-t * 80) * 0.12)
            return s
        x = _seq(dur, 112, steps)
        t = _t(dur)
        x[: len(t)] += 0.18 * (_pad(293.7, dur) + _pad(349.2, dur) + _pad(440, dur)) * np.minimum(1, t / 2)
        return x
    if mode == "party":
        prog = [(392.0, 493.9, 587.3), (523.3, 659.3, 784.0)]
        def steps(i):
            ch = prog[(i // 4) % 2]
            s = [_pluck(f, 0.25, 0.5) * 0.25 for f in ch] if i % 2 == 0 else []
            if i % 2 == 0:
                t = _t(0.15)
                s.append(np.sin(2 * np.pi * 60 * t) * np.exp(-t * 25) * 0.8)
            return s
        return _seq(dur, 128, steps)
    raise KeyError(mode)
