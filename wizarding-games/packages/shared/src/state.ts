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
  /** Vrai si la maison a été tirée par le Choixpeau. */
  sortedByHat: boolean;
  /** Identifiant de personnage (characters.ts) ou "custom" ; vide tant que non choisi. */
  character: string;
  /** Apparence encodée (looks.ts), seulement pour un sorcier personnalisé. */
  look: string;
  /** Baguette encodée (wands.ts). */
  wand: string;
  /** Couleur magique (magic.ts). */
  color: string;
  ready: boolean;
  connected: boolean;
  score: number;
  /** Ordre d'arrivée dans la salle (affichage stable). */
  order: number;
  /** Position dans la Grande Salle (repère HALL). */
  x: number;
  y: number;
  /** -1 regarde à gauche, 1 à droite. */
  facing: number;
  lumos: boolean;
  /** Fin de la lévitation en cours, heure serveur (ms). */
  levitateUntil: number;
  /** Dernier sort lancé et compteur qui change à chaque lancer (pour déclencher l'animation). */
  spell: string;
  spellSeq: number;
}

export interface TournamentView {
  roomCode: string;
  phase: Phase;
  /** Étape de la cérémonie d'ouverture (CeremonyStage). */
  stage: string;
  /** Fin de l'étape en cours, en millisecondes epoch côté serveur (0 = pas de chrono ou en pause). */
  phaseEndsAt: number;
  paused: boolean;
  /** Temps restant figé pendant une pause. */
  pausedRemainingMs: number;
  hostConnected: boolean;
  maxPlayers: number;
  players: Map<string, PlayerView>;
  /** Acclamations reçues par maison pendant la cérémonie. */
  houseCheers: Map<string, number>;
}
