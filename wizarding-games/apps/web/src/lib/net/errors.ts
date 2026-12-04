import { CloseReason, JoinError } from "@wg/shared";

/** Message lisible pour une erreur de connexion (codes définis par le serveur). */
export function describeJoinError(error: unknown): { code: number; message: string } {
  const code = typeof (error as { code?: unknown })?.code === "number" ? (error as { code: number }).code : 0;
  const raw = error instanceof Error ? error.message : String(error ?? "");
  switch (code) {
    case JoinError.ROOM_FULL:
    case JoinError.NICKNAME_INVALID:
    case JoinError.NICKNAME_TAKEN:
    case JoinError.GAME_STARTED:
    case JoinError.KICKED:
      return { code, message: raw };
    case JoinError.BAD_HOST_KEY:
      return { code, message: "Cet appareil n'a pas la clé de cette salle. Ouvre l'écran depuis la page hôte." };
  }
  if (/not found|introuvable|no rooms found/i.test(raw)) {
    return { code, message: "Salle introuvable. Vérifie le code affiché sur l'écran." };
  }
  if (/fetch|network|ECONNREFUSED|Failed/i.test(raw)) {
    return { code, message: "Serveur de jeu injoignable. Vérifie que l'ordinateur hôte est allumé et sur le même Wi-Fi." };
  }
  return { code, message: raw || "Connexion impossible." };
}

/** Fermetures décidées par le serveur : inutile de tenter une reconnexion. */
export function isFinalClose(code: number): boolean {
  return code === CloseReason.KICKED || code === CloseReason.REPLACED || code === CloseReason.ROOM_CLOSED || code === 4000;
}

export function describeClose(code: number): string {
  switch (code) {
    case CloseReason.KICKED:
      return "L'hôte t'a retiré de la salle.";
    case CloseReason.REPLACED:
      return "Ce personnage est maintenant contrôlé depuis un autre onglet ou appareil.";
    case CloseReason.ROOM_CLOSED:
      return "La salle a été fermée.";
    default:
      return "Connexion perdue.";
  }
}
