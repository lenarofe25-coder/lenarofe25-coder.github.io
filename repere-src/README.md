# Repère : apprendre la géographie avec des images à 360°

Application web (React + Vite + TypeScript) pour apprendre à reconnaître un pays ou une ville grâce à
ses détails visuels : côté de conduite, plaques, bornes, marquage au sol, poteaux, panneaux, langue,
végétation…

Les images viennent de [Mapillary](https://www.mapillary.com), l'équivalent collaboratif de Street View :
gratuit, sans carte bancaire, avec un simple jeton. (Google Street View exige un compte de facturation
avec carte bancaire, même pour rester dans la partie gratuite.)

En ligne (une fois le jeton configuré, voir plus bas) : `https://lenarofe25-coder.github.io/repere/`

## Démarrage

```bash
cd repere-src
npm install
cp .env.example .env      # puis colle ton jeton dans VITE_MAPILLARY_TOKEN
npm run dev               # http://localhost:5173
```

Sans jeton, l'appli s'ouvre mais affiche un écran qui explique quoi faire.

## Créer le jeton Mapillary (gratuit, sans carte bancaire)

1. **Crée un compte** sur [mapillary.com/signup](https://www.mapillary.com/signup) (adresse e-mail et mot
   de passe, ou connexion avec un compte Facebook), puis confirme l'adresse e-mail.
2. Ouvre la page développeurs :
   [mapillary.com/dashboard/developers](https://www.mapillary.com/dashboard/developers)
   (ou menu de ton profil → **Developers**).
3. Clique sur **Register application** et remplis le formulaire :
   - **Name** : `Repere` ;
   - **Description** : par exemple « Appli d'apprentissage de la géographie » ;
   - **Company website** : `https://lenarofe25-coder.github.io/repere/` ;
   - **Callback URL** : la même adresse (l'appli ne s'en sert pas, mais le champ est obligatoire) ;
   - **Allow this application to** : coche seulement **Read** (lecture). L'appli n'envoie ni ne modifie rien.
4. Valide avec **Register**. L'application apparaît dans la liste : copie la valeur **Client Token**,
   qui commence par `MLY|`. Ne prends pas le « Client Secret ».
5. Colle-le dans `.env` :

   ```
   VITE_MAPILLARY_TOKEN=MLY|1234567890|abcdef…
   ```

   puis relance `npm run dev`. Le fichier `.env` est ignoré par git : ne committe jamais ton jeton.

Le formulaire de Mapillary peut changer un peu de présentation ; l'essentiel est d'obtenir le
**Client Token** d'une application en lecture seule. Ce jeton est forcément visible dans le navigateur
(comme toute clé d'appli web) : il ne donne qu'un accès en lecture aux images publiques.

### Publier sur GitHub Pages

Le workflow [`.github/workflows/repere.yml`](../.github/workflows/repere.yml) teste l'appli puis, à chaque
push sur `main`, construit la version web dans [`repere/`](../repere/) et la committe. Il lui faut le jeton :
dans GitHub, **Settings → Secrets and variables → Actions → New repository secret**, nom
`MAPILLARY_TOKEN`, valeur = ton jeton `MLY|…`. Sans ce secret, les tests tournent mais rien n'est publié.

## Ce que fait l'appli

- **Balade libre** : on choisit un pays (lieu au hasard dans tout le pays) ou une de ses villes
  (lieu au hasard dans un rayon de 6 km). Indices du pays dans un panneau repliable, mini-carte avec
  position et direction du regard, bouton 🎲 pour un nouveau lieu.
- **Quiz** : téléportation dans un des 10 pays ; on se balade, puis « Je devine » : 4 propositions, ou
  on touche le pays sur la carte. Ensuite : bonne réponse, lieu exact sur la carte, et tous les indices
  qui permettaient de le reconnaître (on peut continuer à se balader pour les repérer). Les pays les
  moins maîtrisés reviennent plus souvent. Pendant la recherche, le panneau d'indices ne montre que
  *quoi* regarder.
- **Fiches pays** : les indices de chaque pays, ses villes, un bouton pour aller s'y balader.
- **Progression** : score, série en cours, meilleure série, taux de réussite par pays, et carte du
  monde où chaque pays se colore selon sa maîtrise (rouge → vert). Tout est dans le `localStorage`
  (clé `repere.progress.v1`), donc propre à chaque navigateur.

Les adresses se partagent : `#go/JP/Kyoto`, `#go/FR`, `#quiz`, `#fiches/PL`, `#progression`.
`#essai` ouvre une page d'essai des commandes sur les Champs-Élysées.

## Déplacement façon jeu vidéo

Toutes les commandes natives de la visionneuse MapillaryJS sont coupées (flèches de direction, clavier,
lecture de séquence, zoom). Seuls restent le glisser pour regarder autour et la mention de l'auteur des
photos. À la place :

| | Marcher | Regarder |
| --- | --- | --- |
| Tactile | joystick en bas à gauche (nipplejs) | joystick en bas à droite, ou glisser sur l'image |
| Ordinateur | <kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> / <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> (<kbd>Maj</kbd> = plus vite), <kbd>↑</kbd> <kbd>↓</kbd> | glisser à la souris, <kbd>←</kbd> <kbd>→</kbd> |
| Manette | stick gauche | stick droit |

Haut = avancer dans la direction du regard, bas = reculer, gauche/droite = pas de côté. Le clavier lit
`event.code` (position physique des touches) : ZQSD en AZERTY et WASD en QWERTY sont les mêmes touches.

Algorithme ([`src/movement/MovementController.ts`](src/movement/MovementController.ts)) :

1. Cap voulu = cap de la caméra + angle du joystick.
2. Parmi les liens de l'image (arêtes de navigation calculées par MapillaryJS : pas en avant, en
   arrière, de côté, image à 360° voisine), celui dont le cap est le plus proche du cap voulu, à ±60°
   près → on y va.
3. Sinon, un point à 15 m dans ce cap et une recherche d'images à 360° dans un rayon de 30 m (API Graph
   de Mapillary). Une image qui ferait reculer ou partir de travers (> 75° du cap voulu) est refusée :
   « Pas de route par ici ».
4. Le cap et l'inclinaison de la caméra sont remis à l'identique après chaque pas (pas de saut de vue),
   rotations faites pendant le chargement comprises.
5. Tant qu'une commande est maintenue, les pas s'enchaînent : de 700 ms (joystick à peine poussé)
   à 250 ms (poussé à fond) entre deux pas, avec un léger fondu au noir à chaque pas.

Plusieurs commandes peuvent être actives : la plus forte décide de la marche, les rotations s'additionnent.

Le module ne dépend pas de Mapillary : il parle à une interface commune
([`src/streetview/types.ts`](src/streetview/types.ts)), implémentée par
[`src/streetview/mapillary.ts`](src/streetview/mapillary.ts). Seules les images à 360° sont utilisées,
pour que la caméra puisse tourner librement.

## Données

[`src/data/countries.json`](src/data/countries.json) : 10 pays (France, Espagne, Italie, Royaume-Uni,
Japon, Brésil, États-Unis, Thaïlande, Afrique du Sud, Pologne). Pour chacun : nom, drapeau, code ISO
numérique, bounding box (`west`, `south`, `east`, `north`), villes principales avec coordonnées, et un
indice par catégorie (titre + description courte).

Ajouter un pays : une entrée de plus dans ce fichier (le code `iso` sert à trouver son contour dans
world-atlas). Les indices sont des points de départ à vérifier et enrichir au fil des balades. La catégorie
« Voiture Google » reste utile pour GeoGuessr, même si les images de Repère viennent de Mapillary.

Lieu au hasard dans un pays : coordonnées tirées dans la bounding box, gardées seulement si elles
tombent dans le contour du pays (Natural Earth 1:110 M, pour ne pas viser la mer ou le pays voisin),
puis recherche d'images à 360° à moins d'1 km ; si rien n'est trouvé, on retente (3 essais en parallèle,
12 tours). Après 6 tours sans succès (campagne peu couverte), les tirages se font à moins de 40 km d'une
grande ville.

## Limites de Mapillary par rapport à Street View

- Les photos sont prises par des particuliers : qualité, date et densité varient beaucoup.
- Couverture à 360° très bonne dans les grandes villes et en Europe, plus clairsemée dans les campagnes
  de certains pays (Thaïlande, Brésil, Afrique du Sud…) : le tirage se rabat alors sur les villes.
- Là où les photos sont espacées, la marche avance par plus grands bonds.

## Images et cartes

L'appli ne télécharge ni ne stocke aucune image : tout est affiché par la visionneuse officielle
MapillaryJS, avec le nom de l'auteur de chaque photo (images sous licence CC BY-SA). La mini-carte utilise
Leaflet et le fond sombre de CARTO (données © OpenStreetMap). La progression stockée ne contient que des
compteurs.

## Tests

```bash
npm test            # tests unitaires (Vitest) : angles, choix du lien, repli, conversions Mapillary, progression, données
npm run test:e2e    # Chromium + faux fournisseur d'images (tests/fake-provider.js)
```

Les tests de bout en bout tournent sans jeton ni réseau : un faux fournisseur simule un quartier en grille
d'images espacées de 10 m, avec un carrefour sans lien vers l'est (pour tester le repli sur la recherche
d'images) et une caméra qui se tourne toute seule à chaque pas (pour vérifier que le cap est conservé).
Ils vérifient le clavier, le joystick (plus rapide poussé à fond), la manette, le second joystick sur mobile,
la balade, le quiz (4 propositions et carte), la progression et les fiches.
`node tests/e2e.mjs --shots captures/` enregistre des captures d'écran. Playwright n'est pas une
dépendance du projet : installe-le à part (`npm install --no-save playwright`) s'il n'est pas déjà sur la machine.

## Structure

```
src/
  movement/       déplacement : MovementController, calculs (geo.ts), clavier et manette (inputs.ts)
  streetview/     interface commune des images à 360° et son implémentation Mapillary
  components/     StreetWalker (vue + commandes), Joystick, MiniMap (Leaflet), CluesPanel, WorldMap
  screens/        Accueil, Balade libre, Quiz, Fiches pays, Progression, Essai des commandes
  game/           tirage de lieux, contours des pays, progression (localStorage)
  data/           countries.json
tests/            tests de bout en bout et faux fournisseur d'images
```
