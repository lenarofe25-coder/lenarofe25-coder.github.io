"""Ligne de commande.

    python -m studio validate ep001     # contrôle le script (avant toute génération)
    python -m studio voice ep001        # synthèse des voix + minutage + contrôle du rythme réel
    python -m studio qa ep001           # retranscrit chaque voix (Whisper) pour repérer les mots mal prononcés
    python -m studio prompts ep001      # prompts d'images et de vidéo pour la phase 2
    python -m studio animatic ep001     # vidéo animatic complète (voix, sons, sous-titres, images provisoires)
        --clean                         #   sans les notes de mise en scène à l'écran
        --only s07,s08                  #   ne re-rendre que ces plans
    python -m studio stills ep001       # 3D : une image par plan, pour valider la mise en scène (~10 min)
    python -m studio video ep001        # 3D : rendu complet de l'épisode (plusieurs heures sans carte graphique)
        --limit 5                       #   ne calculer que 5 plans de plus (le rendu reprend où il s'est arrêté)
    python -m studio final ep001        # rendu final : refuse tant que les vrais clips n'existent pas
"""
from __future__ import annotations

import argparse
import sys

from .project import load_bible, load_episode
from . import validate as V


def _report(title, errors, warnings):
    print(f"\n{title}")
    for e in errors:
        print(f"  ✗ {e}")
    for w in warnings:
        print(f"  ! {w}")
    if not errors and not warnings:
        print("  ✓ rien à signaler")


def main(argv=None):
    ap = argparse.ArgumentParser(prog="studio")
    ap.add_argument("command", choices=["validate", "voice", "qa", "prompts", "animatic", "stills", "video", "final"])
    ap.add_argument("episode")
    ap.add_argument("--clean", action="store_true")
    ap.add_argument("--only")
    ap.add_argument("--limit", type=int)
    a = ap.parse_args(argv)

    bible = load_bible()
    ep = load_episode(a.episode)
    errors, warnings = V.check_script(ep, bible)
    _report(f"Script « {ep.data['short_title']} » : {len(ep.shots)} plans", errors, warnings)
    if errors:
        sys.exit(1)
    if a.command == "validate":
        return

    if a.command == "final":
        clips = ep.dir / "clips"
        missing = [s.id for s in ep.shots if not (clips / f"{s.id}.mp4").exists()]
        if missing:
            sys.exit(f"\nRendu final impossible : {len(missing)} clips animés manquent dans {clips} "
                     f"({', '.join(missing[:6])}…). Aucune vidéo finale n'a été produite.")
        sys.exit("Assemblage final à brancher en phase 2.")

    from .voice import synthesize_episode
    from .timeline import build_timeline
    print("\nVoix")
    voice = synthesize_episode(ep, bible)
    tl = build_timeline(ep, voice)
    terr, twarn, table = V.check_timing(tl)
    print(f"\nRythme réel ({tl['duration']:.1f} s)")
    for beat, target, end, ok in table:
        print(f"  {'✓' if ok else '✗'} {beat:<11} finit à {end:6.1f} s  (cible {target} s)")
    _report("Contrôles de minutage", terr, twarn)

    if a.command == "qa":
        from .qa import check_voices
        print("\nIntelligibilité des voix (Whisper)")
        rows = check_voices(ep)
        bad = [r for r in rows if r["score"] < 0.8]
        print(f"\n{len(rows) - len(bad)}/{len(rows)} répliques comprises correctement.")
        return

    from .prompts import build_prompts
    build_prompts(ep, bible, tl)
    if a.command in ("voice", "prompts"):
        print(f"\nFichiers : {ep.build}")
        return

    only = set(a.only.split(",")) if a.only else None
    if a.command == "stills":
        from .render3d import render_stills
        print("\nImages de contrôle (Blender)")
        out = render_stills(ep, bible, tl, only)
        print(f"\n✓ Images : {out}")
        return

    from .mix import mix
    from .subtitles import build_ass
    from .render import mux, render_video
    if a.command == "video":
        from .render3d import concat, missing, render_shots
        print("\nRendu 3D des plans (Blender)")
        clips = render_shots(ep, bible, tl, only, a.limit)
        left = missing(clips)
        if left:
            print(f"\n{len(left)} plan(s) restent à calculer : relancer la même commande pour continuer.")
            return
        print("\nMixage audio")
        mix(tl, ep.build / "mix.wav")
        build_ass(ep, bible, tl, ep.build / "subtitles.ass")
        out = ep.build / f"{ep.id}.mp4"
        print("Assemblage, sous-titres et normalisation du volume")
        mux(concat(ep, clips), ep.build / "mix.wav", ep.build / "subtitles.ass", out)
        print(f"\n✓ Épisode : {out}")
        return
    print("\nMixage audio")
    mix(tl, ep.build / "mix.wav")
    build_ass(ep, bible, tl, ep.build / "subtitles.ass")
    print("Rendu des plans")
    video = render_video(ep, bible, tl, clean=a.clean, only=only)
    out = ep.build / f"{ep.id}_animatic.mp4"
    print("Assemblage, sous-titres et normalisation du volume")
    mux(video, ep.build / "mix.wav", ep.build / "subtitles.ass", out)
    print(f"\n✓ Animatic : {out}")


if __name__ == "__main__":
    main()
