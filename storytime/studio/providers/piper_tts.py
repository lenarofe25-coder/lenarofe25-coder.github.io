"""Voix locale Piper (modèles français de rhasspy/piper-voices sur HuggingFace)."""
from __future__ import annotations

import json
import urllib.request
import wave
from pathlib import Path

from ..project import CACHE

HF = "https://huggingface.co/rhasspy/piper-voices/resolve/main/fr/fr_FR/{name}/{quality}/fr_FR-{name}-{quality}.{ext}"


class PiperTTS:
    def __init__(self):
        self.dir = CACHE / "voices"
        self.dir.mkdir(parents=True, exist_ok=True)
        self._loaded = {}

    def _model_path(self, model: str) -> Path:
        path = self.dir / f"{model}.onnx"
        if not path.exists():
            _, name, quality = model.split("-")
            for ext in ("onnx", "onnx.json"):
                url = HF.format(name=name, quality=quality, ext=ext)
                print(f"  téléchargement de la voix {model}.{ext}…")
                urllib.request.urlretrieve(url, self.dir / f"{model}.{ext}")
        return path

    def _voice(self, model: str):
        if model not in self._loaded:
            from piper import PiperVoice
            self._loaded[model] = PiperVoice.load(str(self._model_path(model)))
        return self._loaded[model]

    def synthesize(self, text: str, cfg: dict, out: Path) -> None:
        from piper import SynthesisConfig
        voice = self._voice(cfg["model"])
        speaker = cfg.get("speaker")
        sid = None
        if speaker is not None:
            meta = json.loads((self.dir / f"{cfg['model']}.onnx.json").read_text())
            sid = meta["speaker_id_map"][str(speaker)]
        conf = SynthesisConfig(speaker_id=sid, length_scale=cfg.get("length_scale", 1.0))
        with wave.open(str(out), "wb") as w:
            voice.synthesize_wav(text, w, syn_config=conf)
