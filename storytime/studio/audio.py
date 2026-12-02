"""Outils audio communs : lecture et écriture WAV mono 44,1 kHz en float32."""
from __future__ import annotations

import subprocess
import wave
from pathlib import Path

import numpy as np

SR = 44100


def read_wav(path: Path) -> np.ndarray:
    with wave.open(str(path)) as w:
        assert w.getframerate() == SR and w.getnchannels() == 1, path
        return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768


def write_wav(path: Path, x: np.ndarray, channels: int = 1) -> None:
    x = np.clip(x, -1, 1)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(channels)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


def ffmpeg(*args: str) -> None:
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args], check=True)


def condition(src: Path, dst: Path, pitch: float = 0, fx: str | None = None, tempo: float = 1.0) -> None:
    """Rééchantillonne en 44,1 kHz mono, décale la hauteur, coupe les silences de bord, applique un effet."""
    filters = []
    if pitch or tempo != 1.0:
        filters.append(f"rubberband=pitch={2 ** (pitch / 12):.4f}:tempo={tempo:.3f}:formant=preserved")
    filters.append("silenceremove=start_periods=1:start_threshold=-45dB")
    filters.append("areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse")
    if fx == "phone":
        filters.append("highpass=f=400,lowpass=f=3200")
    elif fx == "radio":
        filters.append("highpass=f=600,lowpass=f=2800,acrusher=bits=10:mix=0.3")
    elif fx == "echo":
        filters.append("aecho=0.8:0.6:120:0.35")
    filters.append("loudnorm=I=-18:TP=-2:LRA=7")
    ffmpeg("-i", str(src), "-af", ",".join(filters), "-ar", str(SR), "-ac", "1", str(dst))
