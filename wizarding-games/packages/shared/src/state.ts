import type { HouseId } from "./houses.ts";

/**
 * Forme de l'état synchronisé tel que les clients le lisent.
 * Le serveur le définit avec des classes Schema (apps/game-server/src/rooms/schema.ts) ;
 * ces interfaces doivent rester alignées avec elles.
 *
 * Rien de secret ne figure ici : tous les clients de la salle reçoivent cet état.
 * Les informations privées (recette d'un joueur, etc.) passent par des messages individuels.
 */

/**
 * lobby : salon ouvert · intro : cérémonie d'ouverture · playing : une épreuve · hall : Grande Salle entre
 * deux épreuves (entrées fermées) · final : cérémonie finale du trophée.
 */
export const PHASES = ["lobby", "intro", "playing", "hall", "final"] as const;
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

  // --- Duel (remis à zéro à chaque partie) ---
  hp: number;
  /** Éliminé du duel en cours. */
  out: boolean;
  /** Place obtenue au dernier duel (0 tant que non classé). */
  place: number;
  /** Points gagnés au dernier mini-jeu. */
  gamePoints: number;
  /** Échéances en heure serveur. */
  shieldUntil: number;
  stunUntil: number;
  castUntil: number;
  /** Sort en préparation (baguette illuminée). */
  cast: string;
  /** Direction de visée, radians. */
  aim: number;
  /** Change à chaque coup reçu. */
  hitSeq: number;
  kos: number;
  damage: number;
  eliminatedBy: string;

  // --- Épreuves 2 à 5 (sens selon l'épreuve, voir docs dans schema.ts) ---
  /** Direction de déplacement ou vitesse. */
  vx: number;
  vy: number;
  /** Progression principale : anneaux, potions, reliques, reliques rapportées. */
  progress: number;
  stat: number;
  stat2: number;
  /** Étapes de la recette en cours (le contenu reste secret). */
  goal: number;
  /** Jauge (chaleur du chaudron). */
  meter: number;
  finishedAt: number;
  boostUntil: number;
  /** Fin de l'action en cours (capture). */
  actionAt: number;
  /** Recharges des trois boutons d'action (heure serveur). */
  readyA: number;
  readyB: number;
  readyC: number;
  status: string;
  carry: boolean;
  /** Résumé du dernier résultat (« 3 potions · 1 ratée »). */
  summary: string;
  /** Points par épreuve, « duel:130;snitch:85 ». */
  history: string;
}

/** Objet de la scène d'une épreuve : Cognard, fiole, Vif d'or, relique, acromantule… */
export interface EntityView {
  id: string;
  kind: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Heure serveur de la position (x, y). */
  t0: number;
  owner: string;
  active: boolean;
}

/** Sort en vol : trajectoire rectiligne, position = (x0, y0) + (vx, vy) · (t − t0). */
export interface ProjectileView {
  id: number;
  spell: string;
  owner: string;
  x0: number;
  y0: number;
  vx: number;
  vy: number;
  t0: number;
}

export interface TournamentView {
  roomCode: string;
  phase: Phase;
  /** Étape de la cérémonie d'ouverture (CeremonyStage). */
  stage: string;
  /** Fin de l'étape en cours, en millisecondes epoch côté serveur (0 = pas de chrono ou en pause). */
  phaseEndsAt: number;
  /** Durée totale de l'étape en cours (ms). */
  stageMs: number;
  paused: boolean;
  /** Temps restant figé pendant une pause. */
  pausedRemainingMs: number;
  hostConnected: boolean;
  maxPlayers: number;
  players: Map<string, PlayerView>;
  /** Acclamations reçues par maison pendant la cérémonie. */
  houseCheers: Map<string, number>;
  /** Mini-jeu en cours ou dernier joué ("duel"). */
  game: string;
  /** Nombre de mini-jeux terminés depuis le lancement du tournoi. */
  round: number;
  winnerId: string;
  /** Heure serveur de la mise en pause (0 hors pause) : les écrans y figent les sorts en vol. */
  pausedAt: number;
  /** Points cumulés des maisons sur le tournoi. */
  housePoints: Map<string, number>;
  projectiles: Map<string, ProjectileView>;
  /** Objets de l'épreuve en cours. */
  entities: Map<string, EntityView>;
  /** Plan du labyrinthe (JSON MazeLayout), vide ailleurs. */
  layout: string;
  /** Événement en cours (cours de potions) et sa fin. */
  event: string;
  eventUntil: number;
  /** Graine de l'ordre des ingrédients (0 = ordre normal). */
  shelf: number;
  /** Reliques déposées dans chaque camp (Bataille des maisons). */
  bank: Map<string, number>;
  /** Épreuve qui suivra la halte dans la Grande Salle. */
  nextGame: string;
  /** Vainqueur de chaque épreuve terminée. */
  gameWinners: Map<string, string>;
}
