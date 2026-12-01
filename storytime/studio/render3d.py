"""Rendu 3D (Blender, style de la série) : un processus Blender par plan, avec cache par plan."""
from __future__ import annotations

import json
import math
import subprocess
import sys
import time
from pathlib import Path

from .audio import ffmpeg
from .project import ROOT, Bible, Episode, digest

FPS_OUT = 30
FPS_ANIM = 15      # images réellement calculées par seconde (chaque image est affichée deux fois)
RES = (576, 1024)  # définition de calcul, agrandie en 1080x1920 au montage
SAMPLES = 8


def _code_key() -> str:
    return "".join(p.read_text() for p in sorted((ROOT / "blender").glob("*.py")))


def _job(ep: Episode, bible: Bible, shot, tls, out: Path, n15: int, still: int | None = None) -> Path:
    job = {
        "shot": shot.raw, "timeline": tls, "fps": FPS_ANIM, "frames": n15,
        "characters": bible.characters, "res": list(RES), "samples": SAMPLES,
        "out": str(out), "still": still,
    }
    p = out / "job.json"
    p.write_text(json.dumps(job, ensure_ascii=False))
    return p


def _run_blender(job: Path, log: Path) -> None:
    with open(log, "w") as lf:
        r = subprocess.run([sys.executable, "-m", "blender.shot", str(job)], cwd=ROOT, stdout=lf, stderr=subprocess.STDOUT)
    if r.returncode != 0:
        raise RuntimeError(f"Blender a échoué, voir {log}")


def render_stills(ep: Episode, bible: Bible, tl: dict, only: set | None = None) -> Path:
    """Une image par plan (au milieu du plan) pour valider la mise en scène avant le long rendu."""
    out = ep.build / "stills"
    out.mkdir(parents=True, exist_ok=True)
    for shot, s in zip(ep.shots, tl["shots"]):
        if only and s["id"] not in only:
            continue
        n15 = math.ceil(s["duration"] * FPS_ANIM)
        d = out / s["id"]
        d.mkdir(exist_ok=True)
        t = time.time()
        _run_blender(_job(ep, bible, shot, s, d, n15, still=max(1, n15 // 2)), d / "blender.log")
        (d / f"still_{s['id']}.png").replace(out / f"{s['id']}.png")
        print(f"  ✓ {s['id']} ({time.time() - t:.0f} s)")
    return out


def render_shots(ep: Episode, bible: Bible, tl: dict, only: set | None = None, limit: int | None = None) -> list[Path]:
    root = ep.build / "shots3d"
    root.mkdir(exist_ok=True)
    code = _code_key()
    clips, todo = [], []
    for shot, s in zip(ep.shots, tl["shots"]):
        n30 = round((s["start"] + s["duration"]) * FPS_OUT) - round(s["start"] * FPS_OUT)
        n15 = math.ceil(n30 / 2)
        clip = root / f"{s['id']}.mp4"
        clips.append(clip)
        key = digest(shot.raw, {k: v for k, v in s.items() if k != "start"}, n30, bible.characters, RES, SAMPLES, code)
        stamp = clip.with_suffix(".key")
        fresh = clip.exists() and stamp.exists() and stamp.read_text() == key
        if (only and s["id"] in only) or (not only and not fresh):
            todo.append((shot, s, n30, n15, clip, stamp, key))
    print(f"  {len(todo)} plan(s) à calculer, {len(clips) - len(todo)} déjà prêts")
    for shot, s, n30, n15, clip, stamp, key in todo[:limit]:
        d = root / s["id"]
        d.mkdir(exist_ok=True)
        for old in d.glob("*.png"):
            old.unlink()
        t = time.time()
        _run_blender(_job(ep, bible, shot, s, d, n15), d / "blender.log")
        ffmpeg("-framerate", str(FPS_ANIM), "-i", str(d / "%04d.png"),
               "-vf", f"fps={FPS_OUT},scale=1080:1920:flags=lanczos", "-frames:v", str(n30),
               "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", str(clip))
        stamp.write_text(key)
        for png in d.glob("*.png"):
            png.unlink()
        print(f"  ✓ {s['id']} : {n15} images en {time.time() - t:.0f} s")
    return clips


def missing(clips: list[Path]) -> list[Path]:
    return [c for c in clips if not (c.exists() and c.with_suffix(".key").exists())]


def concat(ep: Episode, clips: list[Path]) -> Path:
    lst = ep.build / "shots3d.txt"
    lst.write_text("".join(f"file '{c}'\n" for c in clips))
    video = ep.build / "video3d_silent.mp4"
    ffmpeg("-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", str(video))
    return video
