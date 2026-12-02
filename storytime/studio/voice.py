"""Synthèse de toutes les répliques d'un épisode (cache par réplique, contrôle automatique).

Pour les voix neuronales (génération aléatoire), chaque réplique est retranscrite par Whisper : si la
machine comprend mal, la réplique est régénérée avec une autre graine (jusqu'à MAX_TRIES essais) et on
garde la meilleure prise.
"""
from __future__ import annotations

import difflib
import json
import re
from pathlib import Path

import numpy as np
import yaml

from .audio import SR, condition, ffmpeg, read_wav
from .project import BIBLE, CACHE, Bible, Episode, digest
from .providers import tts_provider

MAX_TRIES = 3
GOOD = 0.85


def spoken(text: str) -> str:
    """Texte réellement prononcé : orthographe d'origine corrigée par bible/lexicon.yaml."""
    lex = yaml.safe_load((BIBLE / "lexicon.yaml").read_text(encoding="utf-8")) or {}
    for word, say in lex.items():
        text = re.sub(rf"(?<!\w){re.escape(word)}(?!\w)", say, text)
    return text


_whisper = None


def _score(path: Path, text: str) -> float:
    global _whisper
    from .qa import _norm
    if _whisper is None:
        from faster_whisper import WhisperModel
        _whisper = WhisperModel("small", device="cpu", compute_type="int8")
    x = read_wav(path)
    x16 = np.interp(np.arange(0, len(x), SR / 16000), np.arange(len(x)), x).astype(np.float32)
    segs, _ = _whisper.transcribe(x16, language="fr", beam_size=5)
    heard = " ".join(s.text for s in segs)
    return difflib.SequenceMatcher(None, _norm(text), _norm(heard)).ratio()


def synthesize_episode(ep: Episode, bible: Bible) -> dict:
    cache = CACHE / "tts"
    cache.mkdir(parents=True, exist_ok=True)
    providers = {}
    todo = []  # (id, ligne, texte dit, cfg, fichier final)
    result = {}
    for shot in ep.shots:
        for i, line in enumerate(shot.lines):
            cfg = bible.voices[line.who]
            say = spoken(line.text)
            final = cache / f"{digest(say, cfg, line.fx, 'v3')}.wav"
            result[f"{shot.id}:{i}"] = final
            if not final.exists() and not ".x" in final.stem:
                todo.append((f"{shot.id}:{i}", line, say, cfg, final))

    by_prov = {}
    for item in todo:
        by_prov.setdefault(item[3]["provider"], []).append(item)
    for name, items in by_prov.items():
        prov = providers.setdefault(name, tts_provider(name))
        if not getattr(prov, "batch", False):
            for lid, line, say, cfg, final in items:
                raw = final.with_suffix(".raw.wav")
                prov.synthesize(say, cfg, raw)
                condition(raw, final, cfg.get("pitch", 0), line.fx, cfg.get("tempo", 1.0))
                raw.unlink()
                print(f"  ✓ {lid} [{line.who}] {line.text[:60]}")
            continue
        best = {}  # lid -> (score, fichier)
        pending = items
        for attempt in range(MAX_TRIES):
            if not pending:
                break
            print(f"  génération ({name}), essai {attempt + 1} : {len(pending)} réplique(s)…")
            batch = [(say, cfg, final.with_suffix(f".try{attempt}.raw.wav"), 1000 * attempt + k)
                     for k, (lid, line, say, cfg, final) in enumerate(pending)]
            prov.synthesize_batch(batch)
            nxt = []
            for (lid, line, say, cfg, final), (_, _, raw, _) in zip(pending, batch):
                take = final.with_suffix(f".try{attempt}.wav")
                condition(raw, take, cfg.get("pitch", 0), line.fx, cfg.get("tempo", 1.0))
                raw.unlink()
                sc = _score(take, line.text)
                if lid not in best or sc > best[lid][0]:
                    best[lid] = (sc, take)
                flag = "✓" if sc >= GOOD else "↻"
                print(f"    {flag} {lid} [{line.who}] {sc:.0%} {line.text[:50]}")
                if sc < GOOD:
                    nxt.append((lid, line, say, cfg, final))
            pending = nxt
        for lid, line, say, cfg, final in items:
            sc, take = best[lid]
            take.replace(final)
            for other in final.parent.glob(final.stem + ".try*.wav"):
                other.unlink()
            if sc < GOOD:
                print(f"    ! {lid} gardée à {sc:.0%} (meilleure prise sur {MAX_TRIES})")

    # Débit global de l'épisode (bible/style.yaml : voice_speed), appliqué après coup sans régénérer les voix.
    speed = float(bible.style.get("voice_speed", 1.0))
    if speed != 1.0:
        for lid, f in list(result.items()):
            sped = f.with_name(f"{f.stem}.x{speed:.2f}.wav")
            if not sped.exists():
                ffmpeg("-i", str(f), "-af", f"rubberband=tempo={speed:.3f}:formant=preserved", "-ar", str(SR), "-ac", "1", str(sped))
            result[lid] = sped
    out = {lid: {"file": str(f), "duration": round(len(read_wav(f)) / SR, 3)} for lid, f in result.items()}
    (ep.build / "voice.json").write_text(json.dumps(out, indent=1, ensure_ascii=False))
    return out
