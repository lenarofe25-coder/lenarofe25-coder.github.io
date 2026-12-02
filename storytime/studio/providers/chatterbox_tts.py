"""Voix neuronale Chatterbox Multilingual (Resemble AI, licence MIT), locale, sur CPU.

Le timbre de chaque personnage vient d'un court enregistrement de référence en français tiré du corpus
CML-TTS (licence CC-BY 4.0, enregistrements LibriVox), via le dépôt HuggingFace kyutai/tts-voices.
Chatterbox s'exécute dans un environnement Python séparé (torch) : variable STORYTIME_TTS_PYTHON,
par défaut /root/ttsenv/bin/python.
"""
from __future__ import annotations

import json
import os
import subprocess
import urllib.request
from pathlib import Path

from ..project import CACHE

REF_URL = "https://huggingface.co/kyutai/tts-voices/resolve/main/cml-tts/fr/{ref}_enhanced.wav"
WORKER = Path(__file__).with_name("chatterbox_worker.py")


class ChatterboxTTS:
    batch = True

    def __init__(self):
        self.refs = CACHE / "refvoices"
        self.refs.mkdir(parents=True, exist_ok=True)
        self.python = os.environ.get("STORYTIME_TTS_PYTHON", "/root/ttsenv/bin/python")

    def ref_path(self, ref: str) -> Path:
        p = self.refs / f"{ref}.wav"
        if not p.exists():
            print(f"  téléchargement de la voix de référence {ref}…")
            urllib.request.urlretrieve(REF_URL.format(ref=ref), p)
        return p

    def synthesize_batch(self, items: list[tuple[str, dict, Path, int]]) -> None:
        """items : (texte, configuration de voix, fichier de sortie, graine)."""
        jobs = [{"text": t, "ref": str(self.ref_path(c["ref"])), "out": str(o), "seed": seed,
                 "exaggeration": c.get("exaggeration", 0.55), "cfg": c.get("cfg", 0.4),
                 "temperature": c.get("temperature", 0.8)} for t, c, o, seed in items]
        jf = CACHE / "tts" / "chatterbox_jobs.json"
        jf.write_text(json.dumps(jobs, ensure_ascii=False))
        r = subprocess.run([self.python, str(WORKER), str(jf)], capture_output=True, text=True)
        if r.returncode != 0:
            raise RuntimeError("Chatterbox a échoué :\n" + r.stderr[-2000:])

    def synthesize(self, text: str, cfg: dict, out: Path) -> None:
        self.synthesize_batch([(text, cfg, out, 0)])
