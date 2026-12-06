# MY YEAR 2027

Application personnelle (PWA) pour suivre toute l’année 2027 : planner quotidien, habit tracker,
journal, chronomètre, lecture, anglais, tricot, révisions BTS SIO SISR, calendrier, statistiques et bilans.

- **En ligne** : https://lenarofe25-coder.github.io/year2027/ (une fois la branche fusionnée dans `main`)
- **Sources** : ce dossier (`my-year-2027/`). **Version publiée** : `../year2027/` (export statique généré).

## Installer sur iPhone

1. Ouvrir l’adresse dans **Safari**.
2. Bouton **Partager** → **Sur l’écran d’accueil**.
3. L’application s’ouvre en plein écran, avec son icône et son écran de lancement, et fonctionne **hors ligne**.

## Lancer en local

Prérequis : Node.js 20 ou plus.

```sh
cd my-year-2027
npm install
npm run dev          # http://localhost:3000/year2027/
```

Autres commandes :

| Commande | Rôle |
|---|---|
| `npm run typecheck` | vérifie TypeScript |
| `npm run build` | export statique dans `out/` |
| `npm run deploy` | build + pré-cache hors ligne + copie dans `../year2027/` (à committer) |
| `npm run icons` | régénère icônes et écrans de lancement iOS (nécessite Playwright/Chromium) |

Pour héberger à la racine d’un domaine : `BASE_PATH= npm run build`.

## Fonctionnement

### Données
- Tout est stocké **sur l’appareil**, dans IndexedDB (via Dexie) : rien n’est envoyé sur Internet, aucun service payant.
- Les photos sont compressées (1400 px max) et stockées en Blob ; les enregistrements audio aussi.
- **Profil → Sauvegarde** : export JSON complet (photos comprises, ou sans), import avec validation, protection du stockage,
  nettoyage des photos orphelines, réinitialisation avec confirmation écrite.
- Chaque enregistrement a un identifiant UUID et des dates `createdAt`/`updatedAt` : une synchronisation entre appareils
  pourra être ajoutée plus tard (fusion par `updatedAt`) sans changer le modèle.

### Temps
- Le chronomètre (START / PAUSE / REPRENDRE / TERMINER) est enregistré avec des horodatages : fermer l’application
  ne perd rien, le temps continue de s’écouler.
- **Terminer** lit et supprime le minuteur dans une seule transaction : une séance ne peut pas être comptée deux fois.
- Les journaux (lecture, tricot, révisions, écoute, oral, écrit) qui portent une durée sont **liés à une seule séance** :
  si la séance vient du chronomètre, elle est réutilisée ; sinon une séance est créée. Toutes les statistiques de temps
  viennent de la table des séances.
- Séances passées : ajout, modification, suppression manuelles (Activities → Suivi du temps).

### Planning
- Semaine type préconfigurée : lun/mer/ven anglais + lecture, mar/jeu révisions BTS + tricot, sam/dim repos.
- Les tâches d’un jour sont créées à partir du planning la première fois que ce jour est affiché.
- Modifier le planning (Profil → Planning) régénère les jours à venir sans toucher aux tâches faites ou modifiées.
- Chaque tâche peut être cochée, chronométrée, modifiée, déplacée (changer sa date), reportée ou supprimée ;
  on peut créer des tâches exceptionnelles.
- Les jours de repos ne comptent jamais comme ratés (habitudes, séries, taux).

### Révisions espacées
- Mots anglais et chapitres BTS utilisent des boîtes de Leitner (1, 3, 7, 14, 30, 60 jours).
- Rappels : à heure fixe pour un chapitre, et pour les habitudes avec une heure. Ils s’affichent quand l’application
  est ouverte (notification système si autorisée dans Profil). Sur iPhone, les notifications web nécessitent
  l’application installée sur l’écran d’accueil ; il n’y a pas de serveur de notifications push.

### Statistiques et bilans
- Toutes les statistiques sont calculées à partir des données saisies ; sans données, un état vide est affiché.
- Le niveau CECRL ne change jamais automatiquement : il vient uniquement des bilans de compétences.

## Architecture

```
src/
  app/            pages (export statique, paramètres dans l’URL : ?id=, ?d=, ?p=…)
  components/     interface (ui/ = composants de base, forms/ = formulaires, charts, timer, shell)
  lib/
    types.ts      modèle de données
    db.ts         base IndexedDB (Dexie)
    seed.ts       activités, planning, habitudes et matières par défaut
    planner.ts    tâches du jour, report, planning
    timer.ts      chronomètre persistant et séances
    logs.ts       journaux liés aux séances (sans double comptage)
    habits.ts     fréquences, séries, taux
    srs.ts        répétition espacée
    stats.ts      statistiques et bilans rédigés
    backup.ts     export / import / réinitialisation
    media.ts      photos et audio
public/           manifest, service worker, icônes, écrans de lancement
scripts/          génération des icônes, déploiement
```

Pile : Next.js 16 (export statique), React 19, TypeScript, Tailwind CSS 4, Motion (animations), Recharts,
Lucide, Dexie, date-fns, Zod. Les composants de base sont écrits sur mesure (style shadcn/ui, sans dépendance au CLI).
Polices : Cormorant Garamond et Plus Jakarta Sans (licence SIL OFL), embarquées.
