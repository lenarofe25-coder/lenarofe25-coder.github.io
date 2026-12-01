"""Contrôles automatiques des règles de la série (bible/writing-rules.md)."""
from __future__ import annotations

import re

from .project import BEATS, Bible, Episode

BANNED_OPENERS = [
    r"^bonjour", r"^salut", r"^coucou", r"^hello", r"aujourd'?hui,? je (vais|vous)",
    r"^dans cette vidéo", r"vous n'allez pas me croire", r"abonnez-vous", r"plot twist",
]
EXPRESSIONS = {"neutral", "happy", "grin", "shocked", "suspicious", "panic", "confused", "smug",
               "stern", "sheepish", "deadpan", "eager", "angry", "sad"}
SFX = {"dun", "whoosh", "pop", "stamp", "flash", "ding", "crowd", "scratch", "heartbeat",
       "footsteps", "phone", "tick", "ooh", "glasses"}
MUSIC = {"playful", "suspense", "thriller", "silence", "party"}
# Fenêtres cibles de fin de chaque temps fort (secondes) et tolérance.
BEAT_END = {"hook": 3, "setup": 25, "escalation": 85, "revelation": 110, "chute": 120}
TOLERANCE = 6
HOOK_MAX = 4.0


def check_script(ep: Episode, bible: Bible) -> tuple[list[str], list[str]]:
    errors, warnings = [], []
    shots = ep.shots
    ids = [s.id for s in shots]
    if len(set(ids)) != len(ids):
        errors.append("Identifiants de plans en double.")

    # Ordre des temps forts
    order = [BEATS.index(s.beat) if s.beat in BEATS else -1 for s in shots]
    if -1 in order:
        errors.append(f"Temps fort inconnu (attendus : {BEATS}).")
    elif order != sorted(order):
        errors.append("Les temps forts ne sont pas dans l'ordre hook → setup → escalation → revelation → chute.")
    for b in BEATS:
        if b not in [s.beat for s in shots]:
            errors.append(f"Temps fort manquant : {b}.")

    # Accroche
    first = shots[0].lines[0].text if shots and shots[0].lines else ""
    for pat in BANNED_OPENERS:
        for s in shots:
            for ln in s.lines:
                if re.search(pat, ln.text.lower()):
                    errors.append(f"{s.id} : formule interdite ({pat}) dans « {ln.text[:50]} ».")
    if not first:
        errors.append("Le premier plan n'a pas de phrase d'accroche.")

    # Dernière phrase
    spoken = [ln.text for s in shots for ln in s.lines]
    if ep.data.get("last_line") and (not spoken or spoken[-1] != ep.data["last_line"]):
        errors.append("La dernière réplique parlée n'est pas `last_line`.")

    # Une information nouvelle par plan
    seen = {}
    for s in shots:
        info = (s.get("info") or "").strip().lower()
        if not info:
            errors.append(f"{s.id} : champ `info` manquant (chaque plan doit apporter une information).")
        elif info in seen:
            errors.append(f"{s.id} : même information que {seen[info]}.")
        seen[info] = s.id

    # Références à la bible
    for s in shots:
        if s.location not in bible.locations:
            errors.append(f"{s.id} : décor inconnu « {s.location} ».")
        if s.get("mood") not in bible.style["moods"]:
            errors.append(f"{s.id} : ambiance inconnue « {s.get('mood')} ».")
        if s.get("framing") not in bible.style["framings"]:
            errors.append(f"{s.id} : cadrage inconnu « {s.get('framing')} ».")
        if s.get("camera", "static") not in bible.style["camera_moves"]:
            errors.append(f"{s.id} : mouvement de caméra inconnu « {s.get('camera')} ».")
        if s.get("music", "playful") not in MUSIC:
            errors.append(f"{s.id} : musique inconnue « {s.get('music')} ».")
        for c in s.get("characters") or []:
            if c["id"] not in bible.characters:
                errors.append(f"{s.id} : personnage inconnu « {c['id']} ».")
            if c.get("expr", "neutral") not in EXPRESSIONS:
                errors.append(f"{s.id} : expression inconnue « {c.get('expr')} ».")
        for x in s.get("sfx") or []:
            if x["id"] not in SFX:
                errors.append(f"{s.id} : effet sonore inconnu « {x['id']} ».")
        for ln in s.lines:
            if ln.who not in bible.voices:
                errors.append(f"{s.id} : aucune voix pour « {ln.who} ».")
            if len(ln.text.split()) > 25:
                warnings.append(f"{s.id} : réplique de {len(ln.text.split())} mots, à découper ?")

    # Variété des cadrages
    for i in range(2, len(shots)):
        f = {shots[j].get("framing") for j in (i - 2, i - 1, i)}
        if len(f) == 1:
            warnings.append(f"{shots[i].id} : trois plans d'affilée en « {f.pop()} ».")
    return errors, warnings


def check_timing(tl: dict) -> tuple[list[str], list[str], list[tuple]]:
    errors, warnings, table = [], [], []
    ends = {}
    for s in tl["shots"]:
        ends[s["beat"]] = s["start"] + s["duration"]
        if s["duration"] > 8.5:
            warnings.append(f"{s['id']} : plan de {s['duration']:.1f} s, à couper en deux ?")
    for b in BEATS:
        end = ends.get(b)
        if end is None:
            continue
        ok = abs(end - BEAT_END[b]) <= TOLERANCE
        if b == "hook":
            ok = end <= HOOK_MAX
        table.append((b, BEAT_END[b], round(end, 1), ok))
        if not ok:
            errors.append(f"Temps fort « {b} » finit à {end:.1f} s (cible {BEAT_END[b]} s).")
    if not 105 <= tl["duration"] <= 130:
        errors.append(f"Durée totale {tl['duration']:.1f} s hors de [105, 130].")
    return errors, warnings, table
