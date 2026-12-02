"""Fournisseurs interchangeables (voix, images, vidéo).

Chaque fournisseur expose une interface minimale. Phase 1 : seule la voix Piper (locale) est implémentée.
Les fournisseurs d'images et de vidéo IA sont déclarés mais refusent explicitement de fonctionner tant
qu'ils ne sont pas configurés : aucune image ou vidéo n'est jamais simulée en silence.
"""
from __future__ import annotations


class NotConfigured(RuntimeError):
    pass


def tts_provider(name: str):
    if name == "piper":
        from .piper_tts import PiperTTS
        return PiperTTS()
    if name == "chatterbox":
        from .chatterbox_tts import ChatterboxTTS
        return ChatterboxTTS()
    raise NotConfigured(f"Fournisseur de voix « {name} » non disponible dans cette installation.")


def image_provider(name: str):
    raise NotConfigured(
        f"Génération d'images « {name} » non configurée : il faut une clé API et l'accès réseau "
        "au service (phase 2). Utilise `studio prompts` pour obtenir les prompts prêts à l'emploi."
    )


def video_provider(name: str):
    raise NotConfigured(
        f"Génération vidéo « {name} » non configurée : il faut une clé API et l'accès réseau "
        "au service (phase 2)."
    )
