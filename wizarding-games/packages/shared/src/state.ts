import type { HouseId } from "./houses.ts";

/**
 * Forme de l'état synchronisé tel que les clients le lisent.
 * Le serveur le définit avec des classes Schema (apps/game-server/src/rooms/schema.ts) ;
 * ces interfaces doivent rester alignées avec elles.
 *
 * Rien de secret ne figure ici : tous les clients de la salle reçoivent cet état.
 * Les informations privées (recette d'un joueur, etc.) passent par des messages individuels.
 */

export const PHASES = ["lobby", "intro", "playing", "results", "ceremony", "ended"] as const;
export type Phase = (typeof PHASES)[number];

export interface PlayerView {
  id: string;
  nickname: string;
  /** Vide tant que le joueur n'a pas choisi. */
  house: HouseId | "";
  character: string;
  wand: string;
  color: string;
  connected: boolean;
  score: number;
  /** Ordre d'arrivée dans la salle (affichage stable). */
  order: number;
}

export interface TournamentView {
  roomCode: string;
  phase: Phase;
  /** Fin de la phase en cours, en millisecondes epoch côté serveur (0 = pas de chrono). */
  phaseEndsAt: number;
  paused: boolean;
  hostConnected: boolean;
  maxPlayers: number;
  players: Map<string, PlayerView>;
}
