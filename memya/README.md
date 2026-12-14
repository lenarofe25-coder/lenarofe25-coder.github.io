# MEMYA

Application de révision personnalisée pour collégiens, lycéens et étudiants : on indique son niveau, ses
objectifs et son rythme, MEMYA construit un programme ordonné par prérequis et planifie les révisions
par répétition espacée. **Tout fonctionne sur l'appareil, sans serveur, sans compte et sans API payante.**

Architecture, contraintes, limites et feuille de route : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Ce qui fonctionne (v0.2)

- Onboarding en 7 étapes (prénom, niveau, formation, objectifs, difficultés, rythme, récapitulatif modifiable).
- **Matières et cours** : chaque matière est un dossier (« Physique », « Droit »…) qui contient autant de cours
  que voulu. À l'import de plusieurs fichiers : **un seul cours** avec tous les fichiers, ou **un cours par
  fichier**, chacun nommé. Un cours se renomme et se déplace d'une matière à l'autre.
- Création d'un cours : 7 programmes du catalogue (84 notions avec prérequis **et contenu rédigé** : fiche,
  flashcards, QCM, vrai/faux, exercice corrigé), matière personnelle, ou **import d'un cours**.
- **Import de cours** sur l'appareil : PDF texte (pdf.js), Word (.docx), PowerPoint (.pptx), OpenDocument (.odt),
  texte/Markdown ou texte collé. Découpage en chapitres et notions d'après les titres, puis fiches, flashcards,
  QCM et exercices **générés par des règles** (définitions, mots-clés TF-IDF, phrases à trous) — pas par une IA.
  Aperçu modifiable avant création. **Plusieurs fichiers par cours** : choisis ensemble ou ajoutés ensuite
  (y compris à un cours existant), remis dans l'ordre d'après « Chapitre 3 », « Partie II »… ou le nom du
  fichier, ordre corrigeable à la main. Les sommaires sont ignorés.
- **Fiches** (essentiel, à retenir, exemple, piège à éviter) dans chaque notion et dans la séance.
- **Flashcards** à retournement 3D, répétition espacée par carte, cartes du jour sur l'accueil, cartes
  personnelles (ajout, modification, masquage).
- **Quiz** corrigés et expliqués ; la séance du jour note désormais la notion **par un mini-quiz** (score →
  note SM-2), l'auto-évaluation ne reste que pour les matières personnelles sans contenu.
- **Examens blancs** chronométrés (10/20/30 questions, toutes notions ou notions étudiées), note sur 20,
  bilan par notion et corrections complètes.
- **Exercices corrigés** pas à pas.
- **Vidéos animées** : deux personnages originaux, Nora et Sami, dans trois décors (salle de classe, bureau,
  labo) avec caméra (plans larges, gros plans, zoom tableau) et transitions. Le tableau s'écrit en direct
  (définition, points clés, étapes, comparaison, piège, récap). Expressions, regards, gestes, synchronisation
  labiale approximative sur la voix (syllabes), sous-titres karaoké. Scénario pédagogique : accroche,
  définition, reformulation par Sami, points clés, questions, exemple, piège, entraînement, question
  interactive (l'élève répond, Nora réagit), récap. « Film du cours » : toutes les notions enchaînées,
  par chapitre (l'ordre des fichiers importés est respecté).
- **Réécriture optionnelle du dialogue par Apple Intelligence** (Foundation Models, sur l'appareil, gratuit),
  uniquement dans un development build ou une version App Store sur un iPhone compatible. Sinon, dialogue
  par modèles. Chaque réplique réécrite est contrôlée (sens, termes, nombres) ; sinon l'originale est gardée.
- Séance du jour, détail matière/cours/notion, progrès, profil, thème clair/sombre, haptique, accessibilité.

## Identité

Le signe MEMYA est un « m » tracé d'un seul trait dont les arches montent de plus en plus haut, comme une
notion revue au bon moment qui se fixe un peu plus à chaque révision ; le point vermillon est le sommet
suivant, la connaissance acquise. Nom en Instrument Serif, interface en Geist, palette papier et encre.

- Sources vectorielles : `assets/brand/memya-mark.svg` (clair) et `memya-mark-dark.svg` (sombre).
- Logo complet : `assets/brand/memya-logo.png` et `memya-logo-dark.png`.
- Toutes les icônes (iOS, Android adaptatives et monochrome, splash clair/sombre, favicon) sont générées
  depuis le SVG : `node scripts/build-icons.mjs`. L'icône iOS est sans transparence, comme l'exige l'App Store.

## Lancer

```bash
npm install
npm test               # 54 tests (moteur, contenu du catalogue, import et génération)
npm run typecheck
npx expo start         # QR code à scanner avec l'app Expo Go sur iPhone (même réseau Wi-Fi)
```

Si l'iPhone n'est pas sur le même réseau : `npx expo start --tunnel`.

## Tester le parcours complet dans un navigateur

```bash
npm run build:web      # export statique dans dist/
npm run serve:web      # http://127.0.0.1:8081 (en-têtes requis par SQLite en WebAssembly)
npm run e2e            # dans un autre terminal : parcours complet sur iPhone émulé, captures dans e2e-shots/
```

`npm run e2e` utilise Playwright (`npm i -D playwright && npx playwright install chromium` s'il n'est pas installé).

## Publier sur l'App Store

1. Adhésion Apple Developer (99 $/an), seul coût du projet.
2. `npx eas-cli@latest build -p ios --profile production` (offre gratuite d'EAS, avec file d'attente),
   ou compilation locale sur un Mac : `npx expo prebuild -p ios` puis Xcode.
3. `npx eas-cli@latest submit -p ios`, ou envoi depuis Xcode / Transporter.
