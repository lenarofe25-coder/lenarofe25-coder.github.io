"""Synthèse de toutes les répliques d'un épisode (avec cache par réplique)."""
from __future__ import annotations

import json

import re

import yaml

from .audio import condition, read_wav, SR
from .project import BIBLE, CACHE, Bible, Episode, digest


def spoken(text: str) -> str:
    """Texte réellement prononcé : orthographe d'origine corrigée par bible/lexicon.yaml."""
    lex = yaml.safe_load((BIBLE / "lexicon.yaml").read_text(encoding="utf-8")) or {}
    for word, say in lex.items():
        text = re.sub(rf"(?<!\w){re.escape(word)}(?!\w)", say, text)
    return text
from .providers import tts_provider


def synthesize_episode(ep: Episode, bible: Bible) -> dict:
    cache = CACHE / "tts"
    cache.mkdir(parents=True, exist_ok=True)
    providers = {}
    result = {}
    for shot in ep.shots:
        for i, line in enumerate(shot.lines):
            cfg = bible.voices[line.who]
            say = spoken(line.text)
            key = digest(say, cfg, line.fx, "v2")
            final = cache / f"{key}.wav"
            if not final.exists():
                prov = providers.setdefault(cfg["provider"], tts_provider(cfg["provider"]))
                raw = cache / f"{key}.raw.wav"
                prov.synthesize(say, cfg, raw)
                condition(raw, final, cfg.get("pitch", 0), line.fx)
                raw.unlink()
                print(f"  ✓ {shot.id} [{line.who}] {line.text[:60]}")
            dur = len(read_wav(final)) / SR
            result[f"{shot.id}:{i}"] = {"file": str(final), "duration": round(dur, 3)}
    (ep.build / "voice.json").write_text(json.dumps(result, indent=1, ensure_ascii=False))
    return result
