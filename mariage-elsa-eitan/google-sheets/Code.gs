/**
 * Mariage Elsa & Eitan · réponses des invités dans Google Sheets
 *
 * - doPost : reçoit chaque réponse du site et l'écrit dans l'onglet « Réponses ».
 *   Si la même personne répond deux fois (même nom), sa ligne est mise à jour au lieu d'être dupliquée.
 * - doGet  : renvoie la liste au format JSON pour la page liste.html, seulement avec le bon mot de passe.
 * - installer : à lancer une fois, crée les onglets « Réponses » et « Résumé » (totaux automatiques).
 *
 * Le mot de passe n'est pas écrit ici : il se règle dans Paramètres du projet → Propriétés du script,
 * propriété CLE (voir README.md).
 */

const ONGLET = "Réponses";
const ENTETES = ["Date", "Nom", "Présence", "Personnes", "Téléphone", "Message"];

function installer() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = feuilleReponses_();

  // Couleurs : vert pour les présents, rouge pour les absents.
  const plage = sh.getRange("C2:C1000");
  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenTextStartsWith("Oui").setBackground("#e3f2e1").setFontColor("#2e6b2a").setRanges([plage]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextStartsWith("Non").setBackground("#f8e1e1").setFontColor("#8e1b22").setRanges([plage]).build(),
  ]);

  let res = ss.getSheetByName("Résumé");
  if (!res) res = ss.insertSheet("Résumé", 0);
  res.clear();
  const R = "'" + ONGLET + "'!";
  res.getRange("A1:B1").setValues([["Mariage Elsa & Eitan · 12 juillet 2027", ""]]).setFontWeight("bold").setFontSize(14);
  res.getRange("A3:B7").setValues([
    ["Réponses reçues", "=COUNTA(" + R + "B2:B)"],
    ["Foyers présents", "=COUNTIF(" + R + "C2:C;\"Oui*\")"],
    ["Personnes attendues", "=SUMIF(" + R + "C2:C;\"Oui*\";" + R + "D2:D)"],
    ["Foyers absents", "=COUNTIF(" + R + "C2:C;\"Non*\")"],
    ["Dernière réponse", "=IFERROR(MAX(" + R + "A2:A);\"\")"],
  ]);
  res.getRange("B7").setNumberFormat("dd/MM/yyyy HH:mm");
  res.getRange("A3:A7").setFontWeight("bold");
  res.getRange("B5").setFontWeight("bold").setFontColor("#2e6b2a").setFontSize(13);
  res.setColumnWidth(1, 220);
  res.setColumnWidth(2, 160);
}

function doPost(e) {
  const verrou = LockService.getScriptLock();
  verrou.waitLock(20000);
  try {
    const p = (e && e.parameter) || {};
    if (p["site-web"]) return json_({ ok: true }); // piège à robots
    const nom = String(p.nom || "").trim().slice(0, 120);
    if (!nom) return json_({ ok: false, erreur: "nom manquant" });
    const presence = String(p.presence || "").slice(0, 40);
    const personnes = presence.indexOf("Non") === 0 ? 0 : Math.max(0, Math.min(20, parseInt(p.personnes, 10) || 1));
    const ligne = [new Date(), texte_(nom), texte_(presence), personnes, texte_(String(p.telephone || "").slice(0, 40)), texte_(String(p.message || "").slice(0, 1000))];

    const sh = feuilleReponses_();
    const noms = sh.getLastRow() > 1 ? sh.getRange(2, 2, sh.getLastRow() - 1, 1).getValues() : [];
    const cleNom = normaliser_(nom);
    const i = noms.findIndex((r) => normaliser_(r[0]) === cleNom);
    if (i >= 0) sh.getRange(i + 2, 1, 1, ligne.length).setValues([ligne]);
    else sh.appendRow(ligne);
    return json_({ ok: true });
  } finally {
    verrou.releaseLock();
  }
}

function doGet(e) {
  const cle = PropertiesService.getScriptProperties().getProperty("CLE");
  if (!cle || !e || e.parameter.cle !== cle) return json_({ ok: false, erreur: "mot de passe" });
  const sh = feuilleReponses_();
  const n = sh.getLastRow() - 1;
  const lignes = n > 0 ? sh.getRange(2, 1, n, ENTETES.length).getValues() : [];
  return json_({
    ok: true,
    reponses: lignes.map((r) => ({
      date: r[0] instanceof Date ? r[0].toISOString() : String(r[0]),
      nom: r[1], presence: r[2], personnes: Number(r[3]) || 0, telephone: String(r[4]), message: r[5],
    })),
  });
}

function feuilleReponses_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(ONGLET);
  if (!sh) sh = ss.insertSheet(ONGLET);
  if (sh.getLastRow() === 0) {
    sh.appendRow(ENTETES);
    sh.getRange(1, 1, 1, ENTETES.length).setFontWeight("bold").setBackground("#f3e7cf");
    sh.setFrozenRows(1);
    sh.getRange("A:A").setNumberFormat("dd/MM/yyyy HH:mm");
    sh.setColumnWidth(2, 200); sh.setColumnWidth(6, 320);
  }
  return sh;
}

// Force le texte brut : garde le 0 des numéros de téléphone et empêche les formules (=, +, -, @).
function texte_(v) {
  return v === "" ? "" : "'" + v;
}

function normaliser_(s) {
  return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
