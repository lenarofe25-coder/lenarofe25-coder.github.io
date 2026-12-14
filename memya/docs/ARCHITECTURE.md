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
│   ├── (tabs)/              Accueil · Matières · Progrès · Profil
│   ├── subject/[id].tsx     Une matière (dossier) : ses cours, ajout, renommage
│   ├── program/new.tsx      Assistant de création d'un cours (catalogue ou chapitres)
│   ├── program/[id].tsx     Détail d'un cours (parcours ordonné), renommer / déplacer
│   ├── notion/[id].tsx      Détail d'une notion (fiche + outils)
│   ├── session.tsx          Séance de révision (fiche, mini-quiz noté, ou auto-évaluation)
│   ├── flashcards.tsx       Cartes du jour / d'une notion / d'un programme ; cards/[notion].tsx : gestion
│   ├── quiz.tsx, exam.tsx   Quiz d'une notion, examen blanc d'un programme
│   ├── exercise.tsx         Exercice corrigé pas à pas
│   ├── video.tsx            Lecteur de scène animée
│   └── import.tsx           Import de cours (fichier ou texte collé) et aperçu
├── src/domain/              Logique pure, sans React, testée unitairement
│   ├── catalog/             Niveaux, objectifs, matières, graphes de notions et contenu rédigé (content/)
│   ├── content/             Types de contenu, moteur de quiz/examen, aléatoire déterministe
│   ├── import/              Texte, structure (titres → notions), génération par règles, Office, mise en page PDF
│   ├── video/               Scénario (plans, décors, caméra, graphiques), lip-sync, garde-fous de réécriture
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

7. **Notation objective** : dans la séance, une notion avec du contenu est notée par un mini-quiz de 3 questions
   (≥ 90 % Facile, ≥ 70 % Bien, ≥ 50 % Difficile, sinon À revoir). Un examen blanc met aussi à jour les notions
   ayant au moins 2 questions. L'auto-évaluation reste pour les notions sans contenu (matières personnelles).
8. **Flashcards** : chaque carte a son propre état SM-2 (table `card`), indépendant de celui de la notion.

## 5. Fonctionnalités de contenu : ce qui est fait et limites honnêtes

| Fonctionnalité | État | Limites |
|---|---|---|
| Contenu du catalogue | 84 notions rédigées à la main (fiche, cartes, QCM, exercice) | Couvre les 7 matières du catalogue uniquement. |
| Import PDF | Fait : pdf.js (`pdfjs-dist`, Apache 2.0) dans un composant DOM Expo ; titres détectés par la taille de police, en-têtes/pieds répétés retirés | PDF texte uniquement. Testé dans le navigateur ; **pas encore testé sur iPhone**. 300 pages max. |
| Import Word / PowerPoint / OpenDocument / texte | Fait : lecture du ZIP (fflate) et du XML sur l'appareil | Tableaux et images ignorés. Ancien format .doc/.ppt non pris en charge. |
| Images / scans | Non : pas d'OCR | Astuce affichée : Texte en direct (iOS) puis « Coller ». Un OCR natif demanderait un development build. |
| Découpage en notions | Fait : titres Markdown, numérotations, mots-clés, MAJUSCULES, styles Word, taille de police PDF ; découpage par taille à défaut | Heuristique : l'aperçu permet de retirer des notions et de renommer le cours. |
| Fiches, cartes, quiz depuis un cours | Fait, **par règles** : définitions (« X est… », « on appelle… »), TF-IDF, phrases à trous, distracteurs du même cours et de même nombre, vrai/faux par substitution | Ce n'est pas une IA : les questions réutilisent les phrases du cours et peuvent être maladroites. |
| Vidéos | Fait : scène SVG animée en direct, 3 décors, caméra, tableau écrit en direct, expressions, lip-sync par syllabes piloté par `onBoundary` d'expo-speech (repli sur un minutage estimé), sous-titres karaoké, question interactive, film du cours par chapitre | Pas d'export MP4. Lip-sync approximatif (pas d'analyse audio). Voix selon l'appareil (installer les voix françaises « améliorées »). |
| IA générative optionnelle | Fait, optionnel : réécriture du dialogue par Apple Foundation Models via `@react-native-ai/apple` (`src/features/ai/`), contrôlée par `src/domain/video/rewrite.ts` | Development build + iPhone compatible Apple Intelligence requis ; indisponible dans Expo Go, sur Android et sur le web. Non testé sur un appareil réel depuis cet environnement. |
| Premium | Non branché | StoreKit via `expo-iap` prévu ; aucun faux bouton d'achat. |

## 6. Offres

- **Gratuit** : jusqu'à 3 matières, **avec autant de cours que voulu dans chacune**, et **toutes** les fonctions de révision :
  import, fiches, flashcards, quiz, examens blancs, exercices, vidéos, répétition espacée.
- **Premium** : matières illimitées, statistiques détaillées, personnalisation avancée.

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
