"""Mixage : voix + bruitages + musique (atténuée automatiquement sous la voix)."""
from __future__ import annotations

from pathlib import Path

import numpy as np

from . import sound
from .audio import SR, read_wav, write_wav

MUSIC_LEVEL = {"playful": 0.10, "suspense": 0.16, "thriller": 0.12, "party": 0.14, "silence": 0}
SFX_LEVEL = 0.55


def _place(track, x, at):
    i = int(at * SR)
    if i >= len(track):
        return
    n = min(len(x), len(track) - i)
    track[i:i + n] += x[:n]


def _norm_peak(x, peak=0.9):
    m = np.abs(x).max()
    return x * (peak / m) if m > 0 else x


def mix(tl: dict, out: Path) -> None:
    n = int((tl["duration"] + 0.5) * SR)
    voice, fx, mus = np.zeros(n), np.zeros(n), np.zeros(n)
    for s in tl["shots"]:
        for ln in s["lines"]:
            _place(voice, read_wav(Path(ln["file"])), s["start"] + ln["start"])
        for e in s["sfx"]:
            _place(fx, _norm_peak(sound.sfx(e["id"])) * SFX_LEVEL, s["start"] + e["at"])

    # Musique : segments contigus de même mode, fondus de 0,25 s.
    segs = []
    for s in tl["shots"]:
        if segs and segs[-1][0] == s["music"]:
            segs[-1][2] = s["start"] + s["duration"]
        else:
            segs.append([s["music"], s["start"], s["start"] + s["duration"]])
    fade = int(0.25 * SR)
    for mode, a, b in segs:
        if mode == "silence":
            continue
        x = sound.music(mode, b - a + 0.25)
        rms = np.sqrt(np.mean(x ** 2)) or 1
        x = x / rms * MUSIC_LEVEL[mode] * 0.5
        x[:fade] *= np.linspace(0, 1, fade)
        x[-fade:] *= np.linspace(1, 0, fade)
        _place(mus, x, a)

    # Ducking : la musique baisse de ~8 dB quand quelqu'un parle.
    env = np.abs(voice)
    k = int(0.15 * SR)
    env = np.convolve(env, np.ones(k) / k, mode="same")
    duck = 1 - 0.6 * np.clip(env / 0.05, 0, 1)
    master = voice + fx + mus * duck
    master = master / max(1.0, np.abs(master).max() / 0.95)
    write_wav(out, master)
