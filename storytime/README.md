# Storytime Studio

Système de production de vidéos STORYTIME verticales (1080x1920, ~2 min) avec des personnages,
une direction artistique et une qualité constants d'un épisode à l'autre.

## Où en est le projet

| Étape | État |
|---|---|
| Bible de la série (style, personnages, décors, voix, règles d'écriture) | ✅ |
| Script structuré + validateur (structure 0-3/3-25/25-85/85-110/110-120 s, règles) | ✅ |
| Voix off et dialogues (Piper, local, gratuit) + contrôle d'intelligibilité (Whisper) | ✅ |
| Sous-titres synchronisés mot à mot, incrustations « polar » | ✅ |
| Bruitages et musique **provisoires** synthétisés | ✅ |
| Animatic complet (images-marionnettes provisoires, caméra, bouches animées) | ✅ |
| Prompts d'images et de vidéo par plan, fiches de référence personnages | ✅ |
| **Animation 3D cartoon finale** | ❌ phase 2 : nécessite un service de génération (clé API + accès réseau) |

L'animatic n'est **pas** la vidéo finale : chaque image porte la mention « ANIMATIC — images provisoires ».
La commande `final` refuse de produire une vidéo tant que les vrais clips animés n'existent pas.

## Utilisation

```bash
pip install -r requirements.txt
python -m studio validate ep001          # vérifie le script
python -m studio voice ep001             # voix + minutage réel par temps fort
python -m studio qa ep001                # retranscrit chaque réplique pour repérer les mots mal prononcés
python -m studio animatic ep001          # vidéo complète → build/<épisode>/ep001_animatic.mp4
python -m studio animatic ep001 --clean  # sans les notes de mise en scène à l'écran
```

Tout est mis en cache : modifier une réplique ne resynthétise que cette réplique, et seuls les plans
modifiés sont re-rendus.

## Organisation

```
bible/style.yaml         direction artistique : prompt de base, ambiances, cadrages, caméra, sous-titres
bible/characters.yaml    personnages : description figée (copiée dans chaque prompt), couleurs, voix
bible/locations.yaml     décors récurrents
bible/voices.yaml        distribution des voix (fournisseur interchangeable)
bible/lexicon.yaml       corrections de prononciation (texte parlé uniquement)
bible/writing-rules.md   règles d'écriture de la série
episodes/<id>/episode.yaml   un épisode = une liste de plans
studio/                  le pipeline (Python)
assets/sfx, assets/music sons libres de droits : `assets/sfx/dun.wav` remplace le son synthétisé `dun`
```

## Écrire un nouvel épisode

1. Copier `episodes/ep001-trafic-de-bonbons/` vers `episodes/ep002-<titre>/` et changer `id`.
2. Écrire les plans. Chaque plan a un temps fort (`beat`), un décor, une ambiance, un cadrage, un mouvement
   de caméra, une information nouvelle (`info`), les personnages et leur expression, les répliques, les sons.
3. `validate`, puis `voice` : ajuster le texte jusqu'à ce que chaque temps fort tombe dans sa fenêtre.
4. `qa`, puis `animatic` pour juger le rythme et l'humour avant toute génération payante.

## Phase 2 : animation 3D

`build/<épisode>/prompts.md` contient, pour chaque plan, le prompt d'image clé et le prompt vidéo à la durée
exacte, construits depuis la bible. `character_sheets.md` contient les prompts des fiches de référence
(à générer et valider **une seule fois** par personnage, puis à fournir comme référence à chaque génération).
Les adaptateurs de génération d'images et de vidéo se branchent dans `studio/providers/`.
