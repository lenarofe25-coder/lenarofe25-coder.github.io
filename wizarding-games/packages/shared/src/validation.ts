/** Règles de validation partagées : appliquées par le serveur, reprises par les formulaires pour un retour immédiat. */

/** Alphabet des codes de salle : pas de 0/O, 1/I/L, pour se lire facilement sur une télé. */
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LENGTH = 4;

export function generateRoomCode(random: () => number = Math.random): string {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[Math.floor(random() * ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function isRoomCode(input: unknown): input is string {
  if (typeof input !== "string" || input.length !== ROOM_CODE_LENGTH) return false;
  for (const ch of input) if (!ROOM_CODE_ALPHABET.includes(ch)) return false;
  return true;
}

export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 16;

export type NicknameCheck = { ok: true; value: string } | { ok: false; reason: string };

/** Nettoie un pseudo : espaces compactés, caractères de contrôle et balises retirés. */
export function cleanNickname(input: string): string {
  return input
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f<>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function checkNickname(input: unknown): NicknameCheck {
  if (typeof input !== "string") return { ok: false, reason: "Pseudo manquant." };
  const value = cleanNickname(input);
  const length = [...value].length;
  if (length < NICKNAME_MIN) return { ok: false, reason: `Au moins ${NICKNAME_MIN} caractères.` };
  if (length > NICKNAME_MAX) return { ok: false, reason: `Au plus ${NICKNAME_MAX} caractères.` };
  return { ok: true, value };
}

/** Clé de comparaison : deux pseudos qui ne diffèrent que par la casse ou les accents sont identiques. */
export function nicknameKey(nickname: string): string {
  return cleanNickname(nickname)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/** Jeton client (joueur ou hôte) : chaîne aléatoire assez longue, sans caractères exotiques. */
export function isWellFormedSecret(input: unknown): input is string {
  return typeof input === "string" && /^[A-Za-z0-9_-]{16,128}$/.test(input);
}

/** Identifiant d'action : court, sans caractères exotiques. */
export function isActionId(input: unknown): input is string {
  return typeof input === "string" && /^[A-Za-z0-9_-]{4,64}$/.test(input);
}
