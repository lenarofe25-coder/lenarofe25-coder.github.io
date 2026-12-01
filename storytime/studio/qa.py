"""Contrôle d'intelligibilité : chaque réplique synthétisée est retranscrite par Whisper (local, CPU)
et comparée au texte du script. Une réplique mal comprise par la machine le sera aussi par le public."""
from __future__ import annotations

import difflib
import json
import re
import unicodedata

from pathlib import Path

import numpy as np

from .audio import SR, read_wav
from .project import Episode


_U = "zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize".split()
_T = {20: "vingt", 30: "trente", 40: "quarante", 50: "cinquante", 60: "soixante"}


def num2words(n: int, lang: str = "fr") -> str:
    """Nombres français de 0 à 99 (suffisant pour comparer une retranscription au script)."""
    if n < 17:
        return _U[n]
    if n < 20:
        return "dix " + _U[n - 10]
    if n < 70:
        t, u = divmod(n, 10)
        return _T[t * 10] + ("" if u == 0 else " et un" if u == 1 else " " + _U[u])
    if n < 80:
        return "soixante " + ("et onze" if n == 71 else num2words(n - 60))
    if n < 100:
        return "quatre vingt" + ("" if n == 80 else " " + num2words(n - 80))
    return str(n)


def _norm(s: str) -> list[str]:
    s = re.sub(r"(\d+)\s*h\s*(\d*)", lambda m: m.group(1) + " heures " + m.group(2), s)
    s = re.sub(r"\d+", lambda m: " " + num2words(int(m.group()), lang="fr") + " ", s)
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = s.replace("'", " ").replace("’", " ").replace("-", " ")
    return re.sub(r"[^a-z0-9 ]", " ", s).split()


def check_voices(ep: Episode, model: str = "small", threshold: float = 0.8) -> list[dict]:
    from faster_whisper import WhisperModel
    tl = json.loads((ep.build / "timeline.json").read_text())
    wm = WhisperModel(model, device="cpu", compute_type="int8")
    rows = []
    for s in tl["shots"]:
        for ln in s["lines"]:
            x = read_wav(Path(ln["file"]))
            x16 = np.interp(np.arange(0, len(x), SR / 16000), np.arange(len(x)), x).astype(np.float32)
            segs, _ = wm.transcribe(x16, language="fr", beam_size=5)
            heard = " ".join(x.text for x in segs).strip()
            ratio = difflib.SequenceMatcher(None, _norm(ln["text"]), _norm(heard)).ratio()
            rows.append({"shot": s["id"], "who": ln["who"], "text": ln["text"], "heard": heard, "score": round(ratio, 2)})
            flag = "✓" if ratio >= threshold else "✗"
            print(f"  {flag} {s['id']} [{ln['who']}] {ratio:.0%}" + ("" if ratio >= threshold else f"\n      script : {ln['text']}\n      entendu : {heard}"))
    (ep.build / "voice_qa.json").write_text(json.dumps(rows, indent=1, ensure_ascii=False))
    return rows
