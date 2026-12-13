# REVYA

Application de révision personnalisée pour collégiens, lycéens et étudiants : on indique son niveau, ses
objectifs et son rythme, REVYA construit un programme ordonné par prérequis et planifie les révisions
par répétition espacée. **Tout fonctionne sur l'appareil, sans serveur, sans compte et sans API payante.**

Architecture, contraintes, limites et feuille de route : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Ce qui fonctionne (v0.1)

- Onboarding en 7 étapes (prénom, niveau, formation, objectifs, difficultés, rythme, récapitulatif modifiable).
- Création de programme : 7 matières du catalogue (graphes de notions avec prérequis) ou matière personnelle
  (un chapitre par ligne), auto-évaluation par notion, date d'examen, aperçu calculé avec alerte si le
  programme ne tient pas avant l'examen et correction proposée en un appui.
- Séance du jour : révisions échues, prérequis d'une notion ratée deux fois, nouvelles notions débloquées,
  dans la limite du temps quotidien. Rappel actif, chronomètre, notation en 4 niveaux (SM-2), une notion
  ratée revient en fin de séance.
- Détail d'un programme (parcours, avance/retard, replanification, archivage, suppression) et d'une notion.
- Progrès : maîtrise globale, série de jours, activité sur 14 jours, répartition par stade, par programme.
- Profil : modification, offres Gratuit/Premium (limites centralisées, achat non encore branché), effacement.
- Thème clair et sombre, retours haptiques, animations Reanimated, lecteur d'écran (libellés et rôles).

## Lancer

```bash
npm install
npm test               # 18 tests du moteur pédagogique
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
