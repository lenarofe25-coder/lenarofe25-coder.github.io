import { TOURNAMENT_GAMES, type TournamentGame } from "./content/tournament.ts";
import type { PotionRecipe } from "./content/minigames.ts";
/**
 * Contrat réseau entre le serveur Colyseus et les clients (écran, hôte, manettes).
 * Les manettes n'envoient que des intentions ; le serveur décide de tout.
 */

/** Nom de la salle Colyseus. */
export const ROOM_NAME = "tournament";

export const MAX_PLAYERS = 12;
/** Minimum technique pour lancer (tests). Le tournoi complet est conseillé à partir de 4. */
export const MIN_PLAYERS = 2;
export const RECOMMENDED_MIN_PLAYERS = 4;

/** Durée pendant laquelle une manette coupée garde sa place sans rien faire (reconnexion automatique du SDK). */
export const RECONNECT_GRACE_SECONDS = 60;

/** Rôle d'un client dans la salle. */
export type ClientRole = "host" | "display" | "viewer" | "player";

/** Options envoyées par l'écran principal ou le panneau hôte. */
export interface StaffJoinOptions {
  role: "host" | "display";
  hostKey: string;
}

/** Options envoyées par une manette. */
export interface PlayerJoinOptions {
  role: "player";
  /** Jeton secret conservé par le téléphone ; permet de retrouver son personnage après un rechargement. */
  playerKey: string;
  /** Pseudo souhaité (ignoré si le jeton correspond à un joueur existant). */
  nickname?: string;
}

/** Options d'un écran spectateur : un autre écran, ailleurs, qui affiche la même partie sans la piloter. */
export interface ViewerJoinOptions {
  role: "viewer";
}

export type JoinOptions = StaffJoinOptions | ViewerJoinOptions | PlayerJoinOptions;

/** Réponse de `POST /api/rooms`. */
export interface CreateRoomResponse {
  roomCode: string;
  hostKey: string;
}

/** Réponse de `GET /api/rooms/:code`. */
export interface RoomStatusResponse {
  roomCode: string;
  exists: boolean;
  phase?: string;
  players?: number;
  maxPlayers?: number;
  /** Vrai si un nouveau joueur peut encore entrer. */
  acceptingNewPlayers?: boolean;
}

/** Réponse de `GET /api/network` : adresses locales pour le QR code. */
/** Adresse IPv4 de l'ordinateur sur le réseau local. */
export interface LanAddress {
  /** Nom de l'interface (Wi-Fi, Ethernet, docker0…). */
  name: string;
  address: string;
  /** Faux pour une interface virtuelle (Docker, VPN, machine virtuelle), injoignable depuis un téléphone. */
  likely: boolean;
}

export interface NetworkInfoResponse {
  /** Adresses, de la plus probable à la moins probable. */
  lanAddresses: string[];
  interfaces: LanAddress[];
  serverPort: number;
}

/** Codes d'erreur métier renvoyés au moment de rejoindre (champ `code` de l'erreur Colyseus). */
export const JoinError = {
  ROOM_FULL: 4101,
  NICKNAME_INVALID: 4102,
  NICKNAME_TAKEN: 4103,
  GAME_STARTED: 4104,
  BAD_HOST_KEY: 4105,
  BAD_OPTIONS: 4106,
  KICKED: 4107,
} as const;
export type JoinErrorCode = (typeof JoinError)[keyof typeof JoinError];

/** Codes de fermeture envoyés par le serveur quand il déconnecte volontairement un client. */
export const CloseReason = {
  KICKED: 4201,
  REPLACED: 4202,
  ROOM_CLOSED: 4203,
} as const;

/** Messages client → serveur. */
export const ClientMessage = {
  /** Synchronisation d'horloge : `{ t: number }` (horloge locale du client). */
  PING: "ping",
  /** Hôte : exclure un joueur avant le début. `{ aid, playerId }` */
  KICK: "host:kick",
  /** Joueur : changer de pseudo dans le salon. `{ aid, nickname }` */
  SET_NICKNAME: "player:nickname",
  /** Joueur : modifier son profil (champs facultatifs). `{ aid, character?, house?, look?, wand?, color? }` ; house "hat" = Choixpeau. */
  PROFILE: "player:profile",
  /** Joueur : se déclarer prêt ou non. `{ aid, ready }` */
  READY: "player:ready",
  /** Joueur : direction du joystick, en continu. `{ seq, x, y }` (x, y dans [-1, 1]) */
  MOVE: "player:move",
  /** Joueur : lancer un sort. `{ aid, spell }` */
  SPELL: "player:spell",
  /** Hôte : lancer le tournoi. `{ aid }` */
  START: "host:start",
  /** Hôte : mettre en pause ou reprendre. `{ aid, paused }` */
  PAUSE: "host:pause",
  /** Hôte : arrêter le tournoi et revenir au salon. `{ aid }` */
  END: "host:end",
  /** Hôte : écourter une étape de présentation (cérémonie, présentation du duel, résultats). `{ aid }` */
  SKIP: "host:skip",
  /** Hôte, depuis la Grande Salle entre deux épreuves : lancer l'épreuve suivante sans attendre. `{ aid, game? }` */
  PLAY: "host:play",
  /** Joueur : action d'épreuve (boost, ingrédient, Révélio, Stupéfix…). `{ aid, action }` */
  ACTION: "game:action",
} as const;

/** Messages serveur → client. */
export const ServerMessage = {
  /** `{ t, serverTime }` : réponse au ping. */
  PONG: "pong",
  /** Message adressé uniquement au joueur concerné : `{ playerId }`. */
  WELCOME: "welcome",
  /** Refus d'une action : `{ aid?, reason }`. */
  REJECTED: "rejected",
  /** Effets visuels et sonores ponctuels, envoyés aux écrans : `FxMessage[]`. */
  FX: "fx",
  /** Information privée, au seul joueur concerné (recette de potion) : `SecretMessage`. */
  SECRET: "secret",
} as const;

/** Toute action de jeu porte un identifiant unique pour éviter les doublons (réseau instable, double tap). */
export interface ActionEnvelope {
  aid: string;
}

export interface PingMessage {
  t: number;
}
export interface PongMessage {
  t: number;
  serverTime: number;
}
export interface WelcomeMessage {
  playerId: string;
  reconnected: boolean;
}
export interface RejectedMessage {
  aid?: string;
  reason: string;
}
export interface KickMessage extends ActionEnvelope {
  playerId: string;
}
export interface SetNicknameMessage extends ActionEnvelope {
  nickname: string;
}
/** Valeur spéciale de `house` : laisser le Choixpeau décider. */
export const SORTING_HAT = "hat";
export interface ProfileMessage extends ActionEnvelope {
  character?: string;
  house?: string;
  look?: string;
  wand?: string;
  color?: string;
}
export interface ReadyMessage extends ActionEnvelope {
  ready: boolean;
}
export interface MoveMessage {
  seq: number;
  x: number;
  y: number;
}
export interface SpellMessage extends ActionEnvelope {
  spell: string;
}
export interface PauseMessage extends ActionEnvelope {
  paused: boolean;
}
export interface PlayMessage extends ActionEnvelope {
  game?: string;
}
export interface ActionMessage extends ActionEnvelope {
  action: string;
}
/** Recette secrète d'un joueur ; `seq` change à chaque nouvelle recette. */
export interface SecretMessage {
  game: "potions";
  seq: number;
  recipe: PotionRecipe;
}
/** Mini-jeux disponibles, dans l'ordre du tournoi. */
export const GAMES = TOURNAMENT_GAMES;
export type GameId = TournamentGame;

/** Événement d'effet (impact, bouclier, étincelles, explosion, élimination) ; heure serveur `t`. */
export type FxMessage =
  | { k: "hit"; t: number; x: number; y: number; target: string; by: string; spell: string; damage: number }
  | { k: "block"; t: number; x: number; y: number; target: string; by: string; spell: string }
  | { k: "clash"; t: number; x: number; y: number; spells: string[] }
  | { k: "wall"; t: number; x: number; y: number; spell: string }
  | { k: "boom"; t: number; x: number; y: number; by: string }
  | { k: "stun"; t: number; target: string }
  | { k: "ko"; t: number; target: string; by: string }
  /** Effet d'une épreuve 2 à 5 (`e` : hoop, orb, bludger, brew, boom, relic, caught, stun, deposit…). */
  | { k: "arena"; t: number; e: string; x?: number; y?: number; id?: string; by?: string; v?: number };

/** Raison pour laquelle l'hôte ne peut pas encore lancer (null = possible). */
export function startBlocker(players: { ready: boolean; connected: boolean; house: string; character: string }[]): string | null {
  if (players.length < MIN_PLAYERS) return `Il faut au moins ${MIN_PLAYERS} sorciers.`;
  const notReady = players.filter((p) => !p.ready || !p.house || !p.character).length;
  if (notReady > 0) return notReady === 1 ? "Un sorcier n'est pas encore prêt." : `${notReady} sorciers ne sont pas encore prêts.`;
  if (players.some((p) => !p.connected)) return "Un sorcier est déconnecté.";
  return null;
}
