/**
 * Jetons conservés par le navigateur. Le jeton joueur est la clé qui permet à un téléphone
 * de retrouver son personnage après un rechargement ou une mise en veille.
 * Ils ne quittent jamais l'appareil autrement que vers le serveur de jeu.
 */

const PLAYER_PREFIX = "wg:player:";
const HOST_PREFIX = "wg:host:";

function randomToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Navigation privée stricte : le jeton ne survivra pas au rechargement, le jeu reste jouable.
  }
}

export function getPlayerKey(roomCode: string): string | null {
  return safeGet(PLAYER_PREFIX + roomCode);
}

/** Nouveau jeton joueur, enregistré seulement une fois l'entrée dans la salle acceptée. */
export function newPlayerKey(): string {
  return randomToken();
}

export function savePlayerKey(roomCode: string, playerKey: string): void {
  safeSet(PLAYER_PREFIX + roomCode, playerKey);
}

export function forgetPlayerKey(roomCode: string): void {
  safeSet(PLAYER_PREFIX + roomCode, null);
}

export function getHostKey(roomCode: string): string | null {
  return safeGet(HOST_PREFIX + roomCode);
}

export function saveHostKey(roomCode: string, hostKey: string): void {
  safeSet(HOST_PREFIX + roomCode, hostKey);
}

/** Identifiant unique d'action (anti-doublon côté serveur). */
export function newActionId(): string {
  return randomToken().slice(0, 16);
}
