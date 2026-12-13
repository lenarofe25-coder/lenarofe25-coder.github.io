# MEMYA — Architecture et contraintes

Document de référence du projet. Il dit ce qui est construit, comment, et surtout **ce qui est réellement
possible sans aucun service payant**. Il est mis à jour à chaque étape.

## 1. Contraintes et conséquences

| Contrainte | Conséquence technique |
|---|---|
| Aucun serveur, aucune base cloud | Tout est stocké **sur l'appareil** (SQLite). Pas de compte utilisateur, pas de synchronisation entre appareils. Les sauvegardes passent par la sauvegarde iCloud/Google de l'appareil et, plus tard, par un export de fichier. |
| Aucune API d'IA payante | Le « moteur pédagogique » est **algorithmique** : graphe de notions avec prérequis, tri topologique, répétition espacée, modèle de maîtrise. Ce n'est pas de l'IA générative et l'app ne le présente jamais comme tel. |
| Seul coût : Apple Developer (99 $/an) | Achats intégrés via StoreKit directement (bibliothèque open source), vérification **sur l'appareil**, aucun serveur de reçus. Apple prélève une commission sur les ventes (15 % avec le Small Business Program) : c'est un pourcentage des revenus, pas un abonnement à payer. |
| Pas d'abonnement à un SaaS | Polices embarquées (licence OFL), icônes et illustrations dessinées en SVG dans le code, aucune télémétrie tierce. |

## 2. Pile technique (versions vérifiées le 13/12/2026)

| Rôle | Choix | Version |
|---|---|---|
| Framework | Expo SDK 58 (React Native 0.88, React 19.3) | `expo ~58.1.3` |
| Langage | TypeScript strict | `~6.0` |
| Navigation | Expo Router (fichiers dans `src/app/`) | `~58.1.0` |
| Données | expo-sqlite (`SQLiteProvider`, migrations par `PRAGMA user_version`) | `~58.0.19` |
| Animations | react-native-reanimated 4 + react-native-worklets | `4.7.1` / `0.13.0` |
| Graphismes | react-native-svg | `15.16.0` |
| Retour haptique | expo-haptics | `~58.0.8` |
| Polices | Instrument Serif (titres) + Geist (interface), via `@expo-google-fonts`, embarquées | `0.4.x` |
| Voix (vidéos) | expo-speech : synthèse vocale du système, gratuite, hors ligne sur iOS | `~58.0.4` |
| Import | expo-document-picker + expo-file-system | `~58.0.x` |
| Tests | jest-expo (moteur pédagogique), Playwright sur la version web (parcours d'écrans) | `~58.0.16` |

Toutes les versions natives viennent de la table officielle du SDK (`expo/bundledNativeModules.json`, via `expo install`),
ce qui garantit leur compatibilité entre elles.

## 3. Organisation du code

```
memya/
├── src/app/                 Écrans (Expo Router : un fichier = un écran)
│   ├── _layout.tsx          Polices, base SQLite, thème, pile de navigation
│   ├── index.tsx            Aiguillage : onboarding ou accueil
│   ├── onboarding/          Accueil de marque + configuration du profil
│   ├── (tabs)/              Accueil · Programmes · Progrès · Profil
│   ├── program/new.tsx      Assistant de création de programme
│   ├── program/[id].tsx     Détail d'un programme (parcours ordonné)
│   ├── notion/[id].tsx      Détail d'une notion
│   └── session.tsx          Séance de révision (file du jour ou une notion)
├── src/domain/              Logique pure, sans React, testée unitairement
│   ├── catalog/             Niveaux, objectifs, matières et graphes de notions
│   └── engine/              Construction du programme, répétition espacée, recommandations, statistiques
├── src/db/                  Schéma, migrations, dépôts (requêtes SQL typées)
├── src/features/            Droits Premium (limites de l'offre gratuite)
├── src/theme/               Jetons de design (couleurs, typo, espacements, rayons, ombres)
├── src/components/          Composants d'interface réutilisables
└── __tests__/               Tests du moteur
```

Règle : `src/domain` ne dépend ni de React ni de SQLite. Le moteur est donc testable et réutilisable tel quel
(par exemple pour générer quiz et fiches à partir des cours importés).

## 4. Moteur pédagogique (étape actuelle)

1. **Catalogue local** : matières par niveau, chaque notion a un résumé, une difficulté (1 à 3), une durée estimée
   et ses prérequis. L'étudiant peut aussi créer **sa propre matière** en saisissant ses chapitres.
2. **Construction du programme** : tri topologique des notions (un prérequis passe toujours avant la notion
   qui en dépend), puis, à contraintes égales, les notions où l'étudiant se dit le plus fragile passent en premier.
   Les notions sont réparties sur les jours d'étude selon le temps quotidien et les jours par semaine choisis ;
   si une date d'examen est fixée, le programme vérifie qu'il tient avant cette date et le signale sinon.
3. **Répétition espacée** : variante de SM-2 (facteur de facilité, intervalle, échéance) par notion. Chaque
   révision est notée « À revoir / Difficile / Bien / Facile ».
4. **Maîtrise** : score de 0 à 100 % combinant l'auto-évaluation initiale, la stabilité de la mémorisation
   (intervalle atteint) et les échecs récents. Stades : nouvelle, en cours, à consolider, maîtrisée.
5. **Lacunes et adaptation** : une notion ratée deux fois de suite fait remonter ses prérequis dans les
   recommandations ; une notion réussie facilement voit ses intervalles s'allonger plus vite.
6. **Recommandations du jour** : révisions échues d'abord (les plus en retard en tête), puis nouvelles notions
   débloquées dans l'ordre du programme, dans la limite du temps quotidien.

Limite assumée : tant que les fiches et quiz ne sont pas branchés (étapes suivantes), la note d'une révision est
une **auto-évaluation**. Les quiz alimenteront ensuite le même modèle avec des résultats objectifs.

## 5. Fonctionnalités à venir et solutions locales retenues

| Fonctionnalité | Solution gratuite et locale | Limites honnêtes |
|---|---|---|
| Import PDF | pdf.js (`pdfjs-dist`, licence Apache 2.0) exécuté dans un composant DOM Expo, sur l'appareil | Fonctionne sur les PDF contenant du texte. Un PDF scanné n'a pas de texte : il faut l'OCR. |
| Import d'images / scans | OCR natif sur l'appareil (Vision sur iOS, ML Kit sur Android) via un module natif | Nécessite un « development build » (pas Expo Go). Qualité dépendante de la photo, écriture manuscrite mal reconnue. |
| Découpage en chapitres et notions | Analyse des titres, numérotations, mises en forme et densité de termes (règles + TF-IDF) | Heuristique : l'étudiant peut corriger le découpage proposé. |
| Fiches, flashcards, quiz depuis un cours | Extraction de définitions (« X est… », « on appelle… »), termes clés, phrases à trous, QCM avec distracteurs pris dans le même cours | Ce n'est pas une IA qui « comprend » le cours : les questions sont fabriquées à partir de phrases du cours. Toujours modifiables. |
| IA générative optionnelle | Framework Foundation Models d'Apple (modèle sur l'appareil, gratuit) via un module natif | Uniquement sur les appareils compatibles Apple Intelligence ; l'app doit fonctionner pleinement sans. |
| Vidéos pédagogiques | Scènes décrites en JSON (personnages SVG articulés, décors, dialogues, poses), jouées en temps réel avec Reanimated ; sous-titres synchronisés ; voix via la synthèse vocale du système | Lecture dans l'app, pas d'export MP4. La qualité des voix dépend des voix installées sur l'appareil. |
| Premium | StoreKit via une bibliothèque open source (`expo-iap`), droits mis en cache dans SQLite | Pas de partage des droits entre iOS et Android sans serveur. |
| Langues | Textes regroupés par langue ; français d'abord | Le catalogue suit les programmes français ; d'autres systèmes scolaires sont à ajouter. |

## 6. Offres

- **Gratuit** : profil, jusqu'à 3 programmes actifs, matières du catalogue et matières personnelles, répétition
  espacée, recommandations, statistiques essentielles ; plus tard fiches, quiz, flashcards et import limité.
- **Premium** : programmes illimités, statistiques détaillées, personnalisation avancée, imports étendus, vidéos.

Les limites sont centralisées dans `src/features/entitlements.ts`. L'achat n'est pas encore branché :
l'écran Premium l'indique clairement et ne propose aucun faux bouton d'achat.

## 7. Lancer le projet

```bash
cd memya
npm install
npm test            # tests du moteur
npx tsc --noEmit    # vérification des types
npx expo start      # puis scanner le QR code avec Expo Go (iPhone) ou appuyer sur « w » pour le web
```

Version web (tests) : `npx expo export --platform web`, puis servir `dist/` avec les en-têtes
`Cross-Origin-Opener-Policy: same-origin` et `Cross-Origin-Embedder-Policy: require-corp`
(requis par SQLite en WebAssembly) — voir `scripts/serve-web.mjs`.

Publication iOS : `npx eas-cli@latest build -p ios` puis `eas submit` (le service EAS a une offre gratuite
avec file d'attente ; alternative sans aucun service : compiler sur un Mac avec Xcode).
