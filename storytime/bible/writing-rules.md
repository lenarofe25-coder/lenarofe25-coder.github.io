# Règles d'écriture de la série

Ces règles servent à écrire chaque épisode. Le validateur (`python -m studio validate`) contrôle
automatiquement celles qui sont marquées ✔.

## Structure (≈ 120 s)

| Temps fort | Fenêtre | Rôle |
|---|---|---|
| `hook` | 0 → 3 s | Une phrase qui pose un enjeu absurde. Pas de contexte. ✔ (≤ 4 s) |
| `setup` | 3 → 25 s | Qui, où, le déclencheur banal. ✔ |
| `escalation` | 25 → 85 s | Chaque plan aggrave la situation d'un cran. ✔ |
| `revelation` | 85 → 110 s | L'élément qui retourne tout. ✔ |
| `chute` | 110 → 120 s | La dernière phrase, puis un gag visuel muet facultatif. ✔ |

Tolérance du validateur : ±6 s par frontière, durée totale entre 105 et 130 s.

## Interdits

- ✔ Commencer par « Bonjour », « Salut », « Aujourd'hui je vais vous raconter », « Dans cette vidéo »…
- ✔ Deux plans qui apportent la même information : chaque plan a un champ `info` unique.
- Expliquer la blague après la chute.
- Les clichés déjà vus : « et là, plot twist », « vous n'allez pas me croire », « abonnez-vous ».

## Le ton

- La narratrice raconte à ses amis : phrases courtes, rythme parlé, pas de passé simple.
- Contraste comique : la mise en scène traite le sujet ridicule avec un sérieux total (polar, thriller…).
- Un dialogue n'apparaît que s'il est plus drôle que la narration.
- ✔ Une réplique dépasse rarement 25 mots, sinon elle est découpée.

## La chute

- La révélation doit être **logique a posteriori** : tous les indices sont présents avant (la liste,
  le carnet, l'anniversaire…).
- La dernière phrase est fixée dans `last_line` et doit être la dernière réplique parlée. ✔
- Un gag visuel muet de 2 à 3 s peut suivre : c'est souvent lui qui fait rejouer la vidéo en boucle.

## Mise en scène

- Varier les cadrages : jamais trois plans d'affilée avec le même cadrage.
- Un plan dure entre 1,5 et 8 s. Au-delà, on coupe.
- Les incrustations (heure, « pièce à conviction ») renforcent le pastiche, maximum une par plan.
