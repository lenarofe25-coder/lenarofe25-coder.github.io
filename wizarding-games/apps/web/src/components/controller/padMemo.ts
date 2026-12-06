import type { PlayerView } from "@wg/shared";

/** Champs d'un joueur qui changent en permanence quand il marche (sans intérêt pour la manette). */
const MOTION = new Set<keyof PlayerView>(["x", "y", "facing", "aim", "levitateUntil"]);

/** Même profil, mêmes sorts, même statut : seule la position diffère (ou rien). */
export function sameExceptMotion(a: PlayerView, b: PlayerView): boolean {
  for (const k of Object.keys(a) as (keyof PlayerView)[]) if (!MOTION.has(k) && a[k] !== b[k]) return false;
  return true;
}

export function samePlayersExceptMotion(a: PlayerView[], b: PlayerView[]): boolean {
  return a.length === b.length && a.every((p, i) => sameExceptMotion(p, b[i]!));
}
