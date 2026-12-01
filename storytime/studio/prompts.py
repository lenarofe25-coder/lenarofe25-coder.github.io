"""Prompts prêts pour la phase 2 (génération d'images clés puis de clips vidéo), un par plan.

Les descriptions de personnages et de décors sont copiées telles quelles depuis la bible : c'est ce qui
garantit la cohérence visuelle d'un plan à l'autre et d'un épisode à l'autre.
"""
from __future__ import annotations

import json

from .project import Bible, Episode

EXPR_EN = {
    "neutral": "neutral expression", "happy": "happy smile", "grin": "huge toothy grin",
    "shocked": "jaw-dropped shocked face, tiny pupils", "suspicious": "narrowed suspicious eyes",
    "panic": "panicked face, sweating, trembling pupils", "confused": "confused face, one eyebrow raised",
    "smug": "smug half-smile, half-closed eyes", "stern": "stern frowning face",
    "sheepish": "embarrassed sheepish smile, blushing", "deadpan": "completely deadpan expressionless stare",
    "eager": "eager sparkling eyes, open smile", "angry": "angry shouting face", "sad": "sad face",
}


def build_prompts(ep: Episode, bible: Bible, tl: dict) -> list[dict]:
    st = bible.style
    out = []
    for shot, t in zip(ep.shots, tl["shots"]):
        chars = []
        for c in shot.get("characters") or []:
            ch = bible.characters[c["id"]]
            pos = "left" if c.get("x", 0) < -0.2 else "right" if c.get("x", 0) > 0.2 else "center"
            chars.append(f"[{ch['name']}, {pos}: {ch['look'].strip()}, {EXPR_EN[c.get('expr', 'neutral')]}]")
        loc = bible.locations[shot.location]["look"].strip()
        image = ", ".join(filter(None, [
            st["prompt_base"].strip(),
            st["framings"][shot.framing]["prompt"],
            st["moods"][shot.mood]["prompt"],
            f"setting: {loc}",
            " ".join(chars),
            f"background crowd of {shot.get('extras')} students" if shot.get("extras") else "",
            f"scene (French): {' '.join(shot.action.split())}",
        ]))
        video = (f"{st['camera_moves'][shot.get('camera', 'static')]}; {' '.join(shot.action.split())}; "
                 f"subtle lip movement for speaking characters; duration {t['duration']:.1f}s; keep character "
                 f"designs identical to the reference image")
        out.append({
            "shot": shot.id, "beat": shot.beat, "start": t["start"], "duration": t["duration"],
            "characters_refs": [c["id"] for c in shot.get("characters") or []],
            "location_ref": shot.location,
            "image_prompt": image, "negative_prompt": st["negative_prompt"].strip(),
            "video_prompt": video,
            "lines": [f"{ln['who']}: {ln['text']}" for ln in t["lines"]],
        })
    (ep.build / "prompts.json").write_text(json.dumps(out, indent=1, ensure_ascii=False))
    md = [f"# Prompts de génération — {ep.data['short_title']}\n",
          "Pour chaque plan : générer l'image clé avec les images de référence des personnages listés, "
          "puis animer cette image avec le prompt vidéo, à la durée indiquée.\n"]
    for p in out:
        md += [f"## {p['shot']} · {p['beat']} · {p['start']:.1f} s → {p['start'] + p['duration']:.1f} s\n",
               f"Références : {', '.join(p['characters_refs']) or '—'} / décor `{p['location_ref']}`\n",
               "**Image**\n", f"```\n{p['image_prompt']}\n```\n",
               "**Vidéo**\n", f"```\n{p['video_prompt']}\n```\n"]
    (ep.build / "prompts.md").write_text("\n".join(md), encoding="utf-8")

    # Fiches de référence des personnages (à générer une seule fois pour toute la série).
    sheets = ["# Fiches de référence des personnages\n"]
    for cid, ch in bible.characters.items():
        sheets.append(f"## {ch['name']} (`{cid}`)\n\n```\n{st['prompt_base'].strip()}, character turnaround "
                      f"sheet, front view, three-quarter view, side view and three facial expressions, plain light "
                      f"grey background, {ch['look'].strip()}\n```\n")
    (ep.build / "character_sheets.md").write_text("\n".join(sheets), encoding="utf-8")
    return out
