/**
 * Contrat commun des épreuves 2 à 5 : une simulation pure, pilotée par le serveur (et par les tests),
 * qui reçoit les entrées des joueurs, avance avec l'heure serveur et produit un classement.
 */

export type ActionResult = { ok: true } | { ok: false; reason: string };

export interface GameRank {
  id: string;
  /** Place (1 = premier) ; les égalités parfaites partagent la même place. */
  place: number;
  /** Points individuels gagnés dans l'épreuve. */
  points: number;
  /** Résumé lisible du résultat (« 3 tours · Vif d'or »). */
  summary: string;
}

/** Effet ponctuel pour les écrans (étincelles, explosion…). Coordonnées dans la scène. */
export interface ArenaFx {
  k: string;
  x?: number;
  y?: number;
  id?: string;
  by?: string;
  v?: number;
}

export interface ArenaSim {
  setInput(id: string, x: number, y: number): void;
  action(id: string, action: string, now: number): ActionResult;
  /** Avance jusqu'à `now`. Retourne les effets survenus. */
  step(now: number): ArenaFx[];
  /** Pause : décale toutes les échéances. */
  shift(ms: number): void;
  /** Joueur retiré en cours de partie. */
  forfeit(id: string): void;
  /** Vrai quand l'épreuve peut se terminer avant la fin du temps. */
  readonly finished: boolean;
  ranking(): GameRank[];
}

/**
 * Attribue les places d'une liste déjà triée : les entrées jugées identiques par `same` partagent
 * la place de la première.
 */
export function assignPlaces<T>(sorted: T[], same: (a: T, b: T) => boolean): number[] {
  const places: number[] = [];
  sorted.forEach((e, i) => {
    places.push(i > 0 && same(sorted[i - 1]!, e) ? places[i - 1]! : i + 1);
  });
  return places;
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Normalise une direction de joystick (longueur ≤ 1). */
export function stick(x: number, y: number): { x: number; y: number } {
  const len = Math.hypot(x, y);
  if (!Number.isFinite(len) || len < 0.12) return { x: 0, y: 0 };
  return len > 1 ? { x: x / len, y: y / len } : { x, y };
}
