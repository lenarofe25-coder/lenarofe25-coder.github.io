"""Rendu de l'animatic : un clip par plan (en parallèle), puis assemblage, mixage et sous-titres."""
from __future__ import annotations

import math
import subprocess
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from . import draw as D
from .audio import SR, ffmpeg, read_wav
from .project import Bible, Episode, digest

FPS = 30


def _ease(p):
    return p * p * (3 - 2 * p)


def camera(move: str, p: float, t: float, seed: int):
    """Retourne (zoom, dx, dy, zoom_fond) pour la progression p ∈ [0, 1]."""
    e = _ease(p)
    if move == "push_in":
        return 1 + 0.12 * e, 0, 0, None
    if move == "pull_out":
        return 1.12 - 0.12 * e, 0, 0, None
    if move == "pan_left":
        return 1.02, 70 - 140 * e, 0, None
    if move == "pan_right":
        return 1.02, -70 + 140 * e, 0, None
    if move == "tilt_up":
        return 1.04, 0, 90 - 150 * e, None
    if move == "snap_zoom":
        k = min(1, t / 0.2)
        k = 1 - (1 - k) ** 3
        return 1 + 0.28 * k, 0, -60 * k, None
    if move == "shake":
        a = 16 * math.exp(-t * 1.5)
        return 1.05, a * math.sin(t * 53 + seed), a * math.cos(t * 41 + seed), None
    if move == "dolly_zoom":
        return 1 + 0.06 * e, 0, 0, 1 + 0.30 * e
    return 1.0, 0, 0, None


def _crop(img: Image.Image, z: float, dx: float, dy: float) -> Image.Image:
    w, h = D.W / z, D.H / z
    cx, cy = D.CW / 2 + dx, D.CH / 2 + dy
    box = (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2)
    return img.resize((D.W, D.H), Image.BILINEAR, box=box)


def _ui(shot: dict, bible: Bible, clean: bool) -> Image.Image:
    ui = Image.new("RGBA", (D.W, D.H), (0, 0, 0, 0))
    g = ImageDraw.Draw(ui)
    g.rounded_rectangle([D.W - 250, 44, D.W - 40, 104], radius=14, fill=(220, 40, 60, 230))
    g.text((D.W - 145, 74), "ANIMATIC", font=D.font("Black", 34), fill=(255, 255, 255), anchor="mm")
    if shot.get("props") and not shot.get("insert"):
        D.prop_chips(ui, shot["props"])
    if clean:
        return ui
    loc = bible.locations[shot["location"]]["name"]
    head = f"{shot['id'].upper()} · {shot['framing'].upper()} · {shot.get('camera', 'static').upper()}"
    g.text((44, 56), head, font=D.font("mono", 30), fill=(255, 255, 255), stroke_width=4, stroke_fill=(0, 0, 0))
    g.text((44, 100), loc, font=D.font("SemiBold", 30), fill=(255, 255, 255), stroke_width=4, stroke_fill=(0, 0, 0))
    # Note de mise en scène (repliée sur 4 lignes max)
    f = D.font("Regular", 30)
    words, lines, cur = " ".join(shot["action"].split()).split(" "), [], ""
    for w in words:
        if g.textlength(cur + " " + w, font=f) > D.W - 120:
            lines.append(cur)
            cur = w
        else:
            cur = (cur + " " + w).strip()
    lines.append(cur)
    lines = lines[:4]
    y = 1560
    g.rounded_rectangle([36, y - 16, D.W - 36, y + 44 * len(lines) + 8], radius=18, fill=(0, 0, 0, 150))
    for i, ln in enumerate(lines):
        g.text((60, y + i * 44), ln, font=f, fill=(235, 235, 235))
    g.text((D.W / 2, 1880), "IMAGES PROVISOIRES — pas le rendu 3D final", font=D.font("SemiBold", 26),
           fill=(255, 255, 255, 170), anchor="mm")
    return ui


def _mouth_tracks(tl_shot: dict, n_frames: int) -> dict[str, np.ndarray]:
    """Ouverture de la bouche image par image pour chaque personnage qui parle à l'écran."""
    tracks = {}
    for ln in tl_shot["lines"]:
        if ln["who"] == "narrateur":
            continue
        x = read_wav(Path(ln["file"]))
        tr = tracks.setdefault(ln["who"], np.zeros(n_frames))
        hop = SR // FPS
        for f in range(n_frames):
            t = f / FPS
            if ln["start"] <= t < ln["end"]:
                i = int((t - ln["start"]) * SR)
                seg = x[i:i + hop]
                if len(seg):
                    tr[f] = min(1.0, float(np.sqrt(np.mean(seg ** 2))) * 6)
    return tracks


def render_shot(args) -> str:
    shot, tl_shot, n_frames, bible, out, clean, (stamp, key) = args
    seed = sum(map(ord, shot["id"]))
    bg = D.background(shot["location"], bible.locations[shot["location"]], shot["mood"], seed).convert("RGBA")
    if shot.get("extras"):
        D.extras(bg, shot["extras"], seed, bible.characters["eleve"]["draw"])
    mood = D.mood_layer(shot["mood"])
    ui = _ui(shot, bible, clean)
    scale = bible.style["framings"][shot["framing"]]["scale"]
    chars = shot.get("characters") or []
    mouths = _mouth_tracks(tl_shot, n_frames)
    insert = shot.get("insert")

    proc = subprocess.Popen(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
         "-s", f"{D.W}x{D.H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "veryfast",
         "-crf", "18", "-pix_fmt", "yuv420p", str(out)],
        stdin=subprocess.PIPE)
    for f in range(n_frames):
        t = f / FPS
        p = f / max(1, n_frames - 1)
        z, dx, dy, zbg = camera(shot.get("camera", "static"), p, t, seed)
        lay = Image.new("RGBA", (D.CW, D.CH), (0, 0, 0, 0))
        if insert:
            n = len(insert["lines"])
            reveal = sum(1 for k in range(n) if t >= 0.5 + k * (n_frames / FPS - 1.0) / max(1, n))
            D.notebook(lay, insert.get("title", ""), insert["lines"], reveal)
        for i, c in enumerate(chars):
            cdef = bible.characters[c["id"]]["draw"]
            cx = D.CW / 2 + c.get("x", 0) * D.CW * 0.36
            blink = ((t + i * 1.37) % 3.3) < 0.12
            D.draw_character(lay, cdef, c.get("expr", "neutral"), cx, scale * c.get("scale", 1.0),
                             mouth_open=mouths.get(c["id"], np.zeros(n_frames))[f], blink=blink)
        frame_bg = _crop(bg, zbg or z, dx, dy)
        frame = Image.alpha_composite(frame_bg, _crop(lay, z, dx, dy))
        frame = Image.alpha_composite(frame, _crop(mood, z, dx, dy))
        frame = Image.alpha_composite(frame, ui)
        proc.stdin.write(frame.convert("RGB").tobytes())
    proc.stdin.close()
    if proc.wait() == 0:
        stamp.write_text(key)
    return shot["id"]


def render_video(ep: Episode, bible: Bible, tl: dict, clean: bool = False, only: set | None = None) -> Path:
    shots_dir = ep.build / "shots"
    shots_dir.mkdir(exist_ok=True)
    jobs, files = [], []
    for shot, s in zip(ep.shots, tl["shots"]):
        a = round(s["start"] * FPS)
        b = round((s["start"] + s["duration"]) * FPS)
        out = shots_dir / f"{s['id']}.mp4"
        files.append(out)
        # Cache : un plan n'est re-rendu que si sa description, son minutage, la bible ou le code changent.
        code = "".join((Path(__file__).parent / f).read_text() for f in ("draw.py", "render.py"))
        key = digest(shot.raw, {k: v for k, v in s.items() if k != "start"}, b - a, bible.characters, bible.locations, bible.style, clean, code)
        stamp = out.with_suffix(".key")
        fresh = out.exists() and stamp.exists() and stamp.read_text() == key
        if (only and s["id"] in only) or not fresh:
            jobs.append((shot.raw, s, b - a, bible, out, clean))
            stamp.unlink(missing_ok=True)
            stamp_after = (stamp, key)
            jobs[-1] = jobs[-1] + (stamp_after,)
    print(f"  {len(jobs)} plan(s) à rendre, {len(files) - len(jobs)} en cache")
    with Pool() as pool:
        for sid in pool.imap_unordered(render_shot, jobs):
            print(f"  ✓ plan {sid}")
    lst = ep.build / "shots.txt"
    lst.write_text("".join(f"file '{f}'\n" for f in files))
    video = ep.build / "video_silent.mp4"
    ffmpeg("-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", str(video))
    return video


def mux(video: Path, audio: Path, subs: Path, out: Path) -> None:
    ffmpeg("-i", str(video), "-i", str(audio),
           "-vf", f"ass={subs}", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
           "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-ac", "2", "-c:a", "aac", "-b:a", "192k",
           "-movflags", "+faststart", "-shortest", str(out))
