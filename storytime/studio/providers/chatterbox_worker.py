"""Exécuté par l'environnement Python qui contient Chatterbox (torch) : génère une liste de répliques.

    <python du venv> chatterbox_worker.py jobs.json
"""
import json
import sys

import torch
import torchaudio as ta
from chatterbox.mtl_tts import ChatterboxMultilingualTTS

torch.set_num_threads(4)
jobs = json.load(open(sys.argv[1]))
model = ChatterboxMultilingualTTS.from_pretrained(device="cpu")
for j in jobs:
    torch.manual_seed(j.get("seed", 0))
    wav = model.generate(j["text"], language_id="fr", audio_prompt_path=j["ref"],
                         exaggeration=j.get("exaggeration", 0.55), cfg_weight=j.get("cfg", 0.4),
                         temperature=j.get("temperature", 0.8))
    ta.save(j["out"], wav, model.sr)
    print("ok", j["out"], flush=True)
