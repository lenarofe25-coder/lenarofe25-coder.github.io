# Relier les réponses à un Google Sheet (10 minutes, une seule fois)

Chaque réponse envoyée depuis l'invitation s'ajoute en direct dans un tableau Google Sheets
(ouvrable dans Excel). La page `liste.html` du site affiche les présents, les absents et les totaux.

1. Créer un Google Sheet vide, par exemple « Mariage Elsa & Eitan · réponses ».
2. Menu **Extensions → Apps Script**. Effacer le contenu de l'éditeur et coller tout le fichier `Code.gs`. Enregistrer.
3. Dans la liste des fonctions en haut, choisir **installer**, puis **Exécuter**. Accepter les autorisations
   (Google affiche « application non validée » : cliquer « Paramètres avancés » puis « Accéder au projet »).
   Les onglets **Résumé** et **Réponses** sont créés.
4. **Paramètres du projet** (roue dentée) → **Propriétés du script** → ajouter la propriété `CLE` avec
   un mot de passe de votre choix. Ce sera le mot de passe de la page `liste.html`.
5. **Déployer → Nouveau déploiement** → type **Application Web** :
   - Exécuter en tant que : **Moi**
   - Qui a accès : **Tout le monde**
   Copier l'URL qui se termine par `/exec`.
6. Dans `assets/config.js`, coller cette URL dans `SHEET_URL` (et le lien du Google Sheet dans `SHEET_LINK`), puis redéployer le site.

Tester : envoyer une réponse depuis l'invitation, elle apparaît en quelques secondes dans l'onglet Réponses.

Notes
- Si quelqu'un répond deux fois avec le même nom, sa ligne est remplacée (pas de doublon).
- Après une modification de `Code.gs`, faire **Déployer → Gérer les déploiements → Modifier → Nouvelle version** pour que l'URL garde la même adresse.
- Export Excel : bouton « Télécharger en Excel » sur `liste.html`, ou dans Google Sheets **Fichier → Télécharger → Microsoft Excel**.
