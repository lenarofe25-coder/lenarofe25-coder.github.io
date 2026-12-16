/* Réglages partagés par l'invitation (index.html) et la liste des invités (liste.html).
   SHEET_URL : adresse « Application Web » du script Google Sheets (voir google-sheets/README.md).
   Tant qu'elle est vide, les réponses passent par Netlify Forms et la liste affiche des données d'exemple. */
window.INVITATION_CONFIG = {
  SHEET_URL: "",
  // Lien vers le Google Sheet lui-même (facultatif), affiché sur la page liste.html.
  SHEET_LINK: "",
};
