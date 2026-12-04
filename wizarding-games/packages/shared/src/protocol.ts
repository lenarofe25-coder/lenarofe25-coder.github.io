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
export type ClientRole = "host" | "display" | "player";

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

export type JoinOptions = StaffJoinOptions | PlayerJoinOptions;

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
export interface NetworkInfoResponse {
  lanAddresses: string[];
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
} as const;

/** Messages serveur → client. */
export const ServerMessage = {
  /** `{ t, serverTime }` : réponse au ping. */
  PONG: "pong",
  /** Message adressé uniquement au joueur concerné : `{ playerId }`. */
  WELCOME: "welcome",
  /** Refus d'une action : `{ aid?, reason }`. */
  REJECTED: "rejected",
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
