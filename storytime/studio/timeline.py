"""Calcul du minutage : la voix d'abord, chaque plan dure le temps de ses répliques."""
from __future__ import annotations

import json
import re

from .project import Episode

FIRST_LINE_OFFSET = 0.12
GAP_SAME = 0.18
GAP_SWITCH = 0.28
MIN_SHOT = 1.5


def _word_times(text: str, start: float, dur: float) -> list[dict]:
    """Répartit les mots dans la durée de la réplique, au prorata de leur longueur et des pauses."""
    words = text.split()
    weights = []
    for w in words:
        wt = len(re.sub(r"[^\wÀ-ÿ]", "", w)) + 2
        if re.search(r"[.!?…]$", w):
            wt += 7
        elif re.search(r"[,;:]$", w):
            wt += 4
        weights.append(wt)
    total = sum(weights)
    out, t = [], start
    for w, wt in zip(words, weights):
        d = dur * wt / total
        out.append({"w": w, "start": round(t, 3), "end": round(t + d, 3)})
        t += d
    return out


def build_timeline(ep: Episode, voice: dict) -> dict:
    t0 = 0.0
    shots = []
    for shot in ep.shots:
        cursor = 0.0 if shot.beat == "hook" else FIRST_LINE_OFFSET
        lines, prev = [], None
        for i, line in enumerate(shot.lines):
            if prev is not None:
                cursor += GAP_SAME if prev == line.who else GAP_SWITCH
            v = voice[f"{shot.id}:{i}"]
            lines.append({
                "who": line.who, "text": line.text, "file": v["file"],
                "start": round(cursor, 3), "end": round(cursor + v["duration"], 3),
                "words": _word_times(line.text, cursor, v["duration"]),
            })
            cursor += v["duration"]
            prev = line.who
        dur = max(cursor + shot.get("hold", 0.25), shot.get("min", 0), MIN_SHOT)
        sfx = []
        for s in shot.get("sfx") or []:
            at = s["at"]
            at = (lines[-1]["end"] if lines else dur - 0.4) if at == "end" else float(at)
            sfx.append({"id": s["id"], "at": round(at, 3)})
        shots.append({
            "id": shot.id, "beat": shot.beat, "start": round(t0, 3), "duration": round(dur, 3),
            "lines": lines, "sfx": sfx, "music": shot.get("music", "playful"),
        })
        t0 += dur
    tl = {"episode": ep.id, "duration": round(t0, 3), "shots": shots}
    (ep.build / "timeline.json").write_text(json.dumps(tl, indent=1, ensure_ascii=False))
    return tl
