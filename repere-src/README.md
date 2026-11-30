# Repère : apprendre la géographie avec Street View

Application web (React + Vite + TypeScript) pour apprendre à reconnaître un pays ou une ville grâce à
ses détails visuels : côté de conduite, plaques, bornes, marquage au sol, poteaux, panneaux, langue,
végétation…

En ligne (une fois la clé configurée, voir plus bas) : `https://lenarofe25-coder.github.io/repere/`

## Démarrage

```bash
cd repere-src
npm install
cp .env.example .env      # puis colle ta clé dans VITE_GOOGLE_MAPS_API_KEY
npm run dev               # http://localhost:5173
```

Sans clé, l'appli s'ouvre mais affiche un écran qui explique quoi faire.

## Créer la clé API Google Cloud

1. Va sur [console.cloud.google.com](https://console.cloud.google.com/) et crée un projet
   (menu des projets en haut → **Nouveau projet**, par exemple « Repère »).
2. **Active la facturation** du projet (menu ☰ → **Facturation**). Google l'exige pour Maps, même si
   l'usage personnel reste dans la tranche gratuite mensuelle. Conseillé : crée une **alerte de budget**
   (Facturation → Budgets et alertes) et, si tu veux une limite stricte, baisse les quotas journaliers
   dans **API et services → Maps JavaScript API → Quotas**.
3. Active l'API : menu ☰ → **API et services → Bibliothèque** → cherche **Maps JavaScript API** →
   **Activer**.
   - **Street View** : le panorama interactif (`StreetViewPanorama`) et la recherche de panoramas
     (`StreetViewService`) font partie de la Maps JavaScript API, il n'y a rien d'autre à activer.
     La « Street View Static API » (images fixes) n'est **pas** utilisée par l'appli.
4. Crée la clé : **API et services → Identifiants → Créer des identifiants → Clé API**.
5. **Limite la clé** (bouton **Modifier la clé**) :
   - **Restrictions relatives aux applications** → **Sites Web**, puis ajoute :
     - `http://localhost:5173/*` et `http://127.0.0.1:5173/*` (développement) ;
     - `http://localhost:4173/*` (si tu utilises `npm run preview`) ;
     - `https://lenarofe25-coder.github.io/*` (ton domaine ; remplace-le si tu publies ailleurs).
   - **Restrictions relatives aux API** → **Restreindre la clé** → coche seulement **Maps JavaScript API**.
   - Enregistre. La prise en compte peut prendre quelques minutes.
6. Colle la clé dans `.env` (`VITE_GOOGLE_MAPS_API_KEY=...`). Le fichier `.env` est ignoré par git :
   ne committe jamais ta clé.

Une clé Maps JavaScript est forcément visible dans le navigateur : c'est normal. Ce sont les
restrictions de domaine et d'API (étape 5) qui empêchent quelqu'un d'autre de l'utiliser.

### Publier sur GitHub Pages

Le workflow [`.github/workflows/repere.yml`](../.github/workflows/repere.yml) teste l'appli puis, à chaque
push sur `main`, construit la version web dans [`repere/`](../repere/) et la committe. Il lui faut la clé :
dans GitHub, **Settings → Secrets and variables → Actions → New repository secret**, nom
`GOOGLE_MAPS_API_KEY`, valeur = ta clé (restreinte à ton domaine comme ci-dessus). Sans ce secret, les
tests tournent mais rien n'est publié.

## Ce que fait l'appli

- **Balade libre** : on choisit un pays (lieu au hasard dans tout le pays) ou une de ses villes
  (lieu au hasard dans un rayon de 6 km). Indices du pays dans un panneau repliable, mini-carte avec
  position et direction du regard, bouton 🎲 pour un nouveau lieu.
- **Quiz** : téléportation dans un des 10 pays ; on se balade, puis « Je devine » : 4 propositions, ou
  on touche le pays sur la carte. Ensuite : bonne réponse, lieu exact sur la carte, et tous les indices
  qui permettaient de le reconnaître (on peut continuer à se balader pour les repérer). Les pays les
  moins maîtrisés reviennent plus souvent. Pendant la recherche, le panneau d'indices ne montre que
  *quoi* regarder, et les noms de rue peints au sol sont masqués.
- **Fiches pays** : les indices de chaque pays, ses villes, un bouton pour aller s'y balader.
- **Progression** : score, série en cours, meilleure série, taux de réussite par pays, et carte du
  monde où chaque pays se colore selon sa maîtrise (rouge → vert). Tout est dans le `localStorage`
  (clé `repere.progress.v1`), donc propre à chaque navigateur.

Les adresses se partagent : `#go/JP/Kyoto`, `#go/FR`, `#quiz`, `#fiches/PL`, `#progression`.
`#essai` ouvre une page d'essai des commandes sur les Champs-Élysées.

## Déplacement façon jeu vidéo

Tous les contrôles natifs de Street View sont coupés (`linksControl`, `clickToGo`, `panControl`,
`addressControl`, zoom, plein écran ; les touches de déplacement de Street View sont interceptées). À la place :

| | Marcher | Regarder |
| --- | --- | --- |
| Tactile | joystick en bas à gauche (nipplejs) | joystick en bas à droite, ou glisser sur l'image |
| Ordinateur | <kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> / <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> (<kbd>Maj</kbd> = plus vite), <kbd>↑</kbd> <kbd>↓</kbd> | glisser à la souris, <kbd>←</kbd> <kbd>→</kbd> |
| Manette | stick gauche | stick droit |

Haut = avancer dans la direction du regard, bas = reculer, gauche/droite = pas de côté. Le clavier lit
`event.code` (position physique des touches) : ZQSD en AZERTY et WASD en QWERTY sont les mêmes touches.

Algorithme ([`src/movement/MovementController.ts`](src/movement/MovementController.ts)) :

1. Cap voulu = cap de la caméra + angle du joystick.
2. Parmi `panorama.getLinks()`, le lien dont le cap est le plus proche du cap voulu, à ±60° près →
   `setPano()`.
3. Sinon, un point à 15 m dans ce cap (`geometry.spherical.computeOffset`) et
   `StreetViewService.getPanorama({ location, radius: 30, preference: NEAREST })`. Un panorama qui
   ferait reculer ou partir de travers (> 75° du cap voulu) est refusé : « Pas de route par ici ».
4. Le cap et l'inclinaison de la caméra sont remis à l'identique après chaque pas (pas de saut de vue),
   rotations faites pendant le chargement comprises.
5. Tant qu'une commande est maintenue, les pas s'enchaînent : de 700 ms (joystick à peine poussé)
   à 250 ms (poussé à fond) entre deux pas, avec un léger fondu au noir à chaque pas.

Plusieurs commandes peuvent être actives : la plus forte décide de la marche, les rotations s'additionnent.

## Données

[`src/data/countries.json`](src/data/countries.json) : 10 pays (France, Espagne, Italie, Royaume-Uni,
Japon, Brésil, États-Unis, Thaïlande, Afrique du Sud, Pologne). Pour chacun : nom, drapeau, code ISO
numérique, bounding box (`west`, `south`, `east`, `north`), villes principales avec coordonnées, et un
indice par catégorie (titre + description courte).

Ajouter un pays : une entrée de plus dans ce fichier (le code `iso` sert à trouver son contour dans
world-atlas). Les indices sont des points de départ à vérifier et enrichir au fil des balades.

Lieu au hasard dans un pays : coordonnées tirées dans la bounding box, gardées seulement si elles
tombent dans le contour du pays (Natural Earth 1:110 M, pour ne pas viser la mer ou le pays voisin),
puis `getPanorama` avec un rayon de 1000 m ; si rien n'est trouvé, on retente (3 essais en parallèle,
10 tours). Après 5 tours sans succès (pays peu couvert), les tirages se font à moins de 40 km d'une
grande ville. Seules les images Google sont retenues, pas les photos sphériques de particuliers.

## Images Street View

L'appli ne télécharge ni ne stocke aucune image : tout est affiché par l'API Google Maps JavaScript,
avec le logo et les mentions de Google. La progression stockée ne contient que des compteurs.

## Tests

```bash
npm test            # tests unitaires (Vitest) : angles, choix du lien, cadence, progression, données
npm run test:e2e    # Chromium + fausse API Google (tests/fake-google-maps.js)
```

Les tests de bout en bout tournent sans clé ni réseau Google : une fausse API simule un quartier en grille
de panoramas espacés de 10 m, avec un carrefour sans lien vers l'est (pour tester le repli sur
`getPanorama`) et une caméra qui se tourne toute seule à chaque pas (pour vérifier que le cap est conservé).
Ils vérifient le clavier, le joystick (plus rapide poussé à fond), la manette, le second joystick sur mobile,
la balade, le quiz (4 propositions et carte), la progression et les fiches.
`node tests/e2e.mjs --shots captures/` enregistre des captures d'écran. Playwright n'est pas une
dépendance du projet : installe-le à part (`npm install --no-save playwright`) s'il n'est pas déjà sur la machine.

## Structure

```
src/
  movement/       déplacement : MovementController, calculs (geo.ts), clavier et manette (inputs.ts)
  components/     StreetViewWalker (panorama + commandes), Joystick, MiniMap, CluesPanel, WorldMap
  screens/        Accueil, Balade libre, Quiz, Fiches pays, Progression, Essai des commandes
  game/           tirage de lieux, contours des pays, progression (localStorage)
  data/           countries.json
  maps/           chargement de l'API Google Maps
tests/            tests de bout en bout et fausse API Google
```
