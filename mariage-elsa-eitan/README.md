# Invitation de mariage · Elsa & Eitan

Site d'invitation : lundi 12 juillet 2027, InterContinental Paris Le Grand, 2 rue Scribe, 75009 Paris.

Version retenue : la salle reste en fond et se dessine au rythme du défilement
(séquence d'images `assets/salle/`, agrandie par IA, environ 10 Mo chargés progressivement).
L'ancienne version « classique » reste disponible dans l'historique Git.

Parcours : enveloppe à cacheter qui s'ouvre (démarre la musique), animation de la salle tirée du save the date,
invitation (prénoms en français et en hébreu), compte à rebours, programme, lieu (itinéraires, calendrier) et
formulaire de réponse.

## Suivi des réponses (présents / absents)
- Les réponses vont dans un Google Sheet (ouvrable dans Excel) : mise en place unique dans `google-sheets/README.md`.
- `liste.html` : page réservée aux mariés (mot de passe) avec totaux, filtres Présents / Absents, recherche
  et bouton « Télécharger en Excel ». Tant que le Google Sheet n'est pas relié, elle montre des données d'exemple.
- Netlify Forms reçoit aussi chaque réponse, en copie de secours.

## Modifier
- Date, heure, adresse : objet `EVENT` en haut de `assets/app.js` (heure provisoire 19h).
- Horaires du programme : section `#programme` de `index.html` (« Horaire à venir »).
- Musique : remplacer `assets/musique.mp3` (même nom) ou changer l'attribut `src` de `<audio id="music">`.

## Mettre en ligne sur Netlify
1. Sur app.netlify.com : « Add new project » → « Import an existing project » → GitHub → ce dépôt,
   branche de travail, « Base directory » = `mariage-elsa-eitan`, commande de build vide, « Publish directory » = `mariage-elsa-eitan`.
   (Depuis un ordinateur, on peut aussi glisser le dossier sur app.netlify.com/drop.)
2. Site configuration → Forms → activer la détection des formulaires, puis redéployer : les réponses
   arrivent dans l'onglet Forms (notifications e-mail possibles).
3. Remplacer `assets/partage.jpg` dans la balise `og:image` par l'adresse complète du site pour l'aperçu WhatsApp.

Tester en local : `python3 -m http.server` dans ce dossier, puis http://localhost:8000.
