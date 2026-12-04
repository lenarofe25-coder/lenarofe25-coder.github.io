import { CloseCode, Room, ServerError, type Client, type Deferred } from "@colyseus/core";
import { ActionLedger } from "@wg/game-logic";
import {
  ClientMessage,
  CloseReason,
  JoinError,
  MAX_PLAYERS,
  RECONNECT_GRACE_SECONDS,
  ServerMessage,
  checkNickname,
  isActionId,
  isRoomCode,
  isWellFormedSecret,
  nicknameKey,
  type ClientRole,
  type KickMessage,
  type PingMessage,
  type PongMessage,
  type RejectedMessage,
  type RoomStatusResponse,
  type SetNicknameMessage,
  type WelcomeMessage,
} from "@wg/shared";
import { PlayerRegistry, newPlayerId, secretMatches } from "./identity.ts";
import { PlayerState, TournamentState } from "./schema.ts";

/** Options internes passées par la route HTTP de création (jamais par un navigateur). */
export interface TournamentCreateOptions {
  roomCode: string;
  hostKeyHash: string;
}

interface ClientData {
  role: ClientRole;
  /** Joueur piloté par cette connexion (rôle « player » uniquement). */
  playerId?: string;
  /** Seau de jetons anti-flood. */
  tokens: number;
  lastRefill: number;
}

type AuthResult =
  | { role: "host" | "display" }
  | { role: "player"; playerKey: string; existingPlayerId?: string; nickname?: string };

/** Connexions hôte / écran simultanées acceptées. */
const MAX_STAFF = 6;
/**
 * Plafond technique de Colyseus (au-delà, il verrouille la salle). Volontairement large : pendant un
 * rechargement, l'ancienne connexion d'un téléphone peut encore exister quelques instants à côté de
 * la nouvelle. Les vraies limites (12 joueurs, MAX_STAFF écrans) sont appliquées par onAuth.
 */
const TRANSPORT_CAP = 64;
/** Fermeture automatique : salle sans aucune connexion depuis ce délai. */
const IDLE_CLOSE_MS = 30 * 60_000;
/** Fermeture automatique : durée de vie maximale d'une salle. */
const MAX_LIFETIME_MS = 12 * 60 * 60_000;
/** Débit maximal de messages par connexion (les manettes enverront des entrées en continu). */
const RATE_PER_SECOND = 40;
const RATE_BURST = 80;

export class TournamentRoom extends Room<{ state: TournamentState; client: Client<{ userData: ClientData }> }> {
  maxClients = TRANSPORT_CAP;

  private hostKeyHash = "";
  private readonly registry = new PlayerRegistry();
  private readonly ledger = new ActionLedger();
  /** Empreintes des jetons exclus par l'hôte : ils ne peuvent plus revenir dans cette salle. */
  private readonly kickedKeys = new Set<string>();
  /** Fenêtres de reconnexion ouvertes, par joueur. */
  private readonly pendingReconnections = new Map<string, Deferred<Client>>();
  /** Connexions hôte / écran actuellement en ligne. */
  private readonly staffOnline = new Set<string>();
  private nextOrder = 0;
  private lastActivity = Date.now();
  private readonly createdAt = Date.now();

  onCreate(options: TournamentCreateOptions) {
    if (!isRoomCode(options?.roomCode) || typeof options.hostKeyHash !== "string") {
      throw new Error("Salle créée sans code ou sans clé d'hôte : passer par POST /api/rooms.");
    }
    this.roomId = options.roomCode;
    this.hostKeyHash = options.hostKeyHash;
    // La salle survit à un écran rechargé ou à des téléphones en veille : on gère nous-mêmes sa fermeture.
    this.autoDispose = false;

    this.state = new TournamentState();
    this.state.roomCode = options.roomCode;

    this.clock.setInterval(() => this.closeIfAbandoned(), 30_000);

    this.onMessage(ClientMessage.PING, (client, message: PingMessage) => {
      if (!this.allow(client)) return;
      if (typeof message?.t !== "number" || !Number.isFinite(message.t)) return;
      const pong: PongMessage = { t: message.t, serverTime: Date.now() };
      client.send(ServerMessage.PONG, pong);
    });

    this.onMessage(ClientMessage.KICK, (client, message: KickMessage) => {
      if (!this.accept(client, message, "host")) return;
      if (this.state.phase !== "lobby") return this.reject(client, message.aid, "Partie déjà commencée.");
      this.kickPlayer(message.playerId);
    });

    this.onMessage(ClientMessage.SET_NICKNAME, (client, message: SetNicknameMessage) => {
      if (!this.accept(client, message, "player")) return;
      const player = this.playerFor(client);
      if (!player) return;
      if (this.state.phase !== "lobby") return this.reject(client, message.aid, "Partie déjà commencée.");
      const check = checkNickname(message.nickname);
      if (!check.ok) return this.reject(client, message.aid, check.reason);
      if (this.nicknameTaken(check.value, player.id)) return this.reject(client, message.aid, "Pseudo déjà pris.");
      player.nickname = check.value;
    });

    this.onMessage("*", (client, type) => {
      this.reject(client, undefined, `Message inconnu : ${String(type)}`);
    });
  }

  // ---------------------------------------------------------------- arrivée

  onAuth(_client: Client, options: unknown): AuthResult {
    const o = (options ?? {}) as Record<string, unknown>;

    if (o.role === "host" || o.role === "display") {
      if (!isWellFormedSecret(o.hostKey) || !secretMatches(o.hostKey, this.hostKeyHash)) {
        throw new ServerError(JoinError.BAD_HOST_KEY, "Clé d'hôte invalide.");
      }
      if (this.staffOnline.size >= MAX_STAFF) {
        throw new ServerError(JoinError.ROOM_FULL, `Trop d'écrans connectés (${MAX_STAFF} au maximum).`);
      }
      return { role: o.role };
    }

    if (o.role !== "player" || !isWellFormedSecret(o.playerKey)) {
      throw new ServerError(JoinError.BAD_OPTIONS, "Options de connexion invalides.");
    }
    const playerKey = o.playerKey;
    const existingPlayerId = this.registry.findByKey(playerKey);
    if (existingPlayerId && this.state.players.has(existingPlayerId)) {
      // Un joueur connu retrouve toujours sa place, même partie commencée.
      return { role: "player", playerKey, existingPlayerId };
    }
    this.assertCanAdmit(playerKey, o.nickname);
    return { role: "player", playerKey, nickname: checkNickname(o.nickname).ok ? (o.nickname as string) : "" };
  }

  onJoin(client: Client<{ userData: ClientData }>, _options: unknown, auth: AuthResult) {
    this.lastActivity = Date.now();
    const base = { tokens: RATE_BURST, lastRefill: Date.now() };

    if (auth.role !== "player") {
      client.userData = { role: auth.role, ...base };
      this.setStaffOnline(client, true);
      return;
    }

    let player: PlayerState | undefined;
    let reconnected = false;

    if (auth.existingPlayerId) {
      player = this.state.players.get(auth.existingPlayerId);
    }

    if (player) {
      reconnected = true;
      // Le même téléphone revient avec une nouvelle connexion (rechargement, autre onglet) :
      // l'ancienne connexion perd le contrôle du personnage.
      this.pendingReconnections.get(player.id)?.reject(new Error("replaced"));
      this.pendingReconnections.delete(player.id);
      const previousSession = this.registry.bind(player.id, client.sessionId);
      if (previousSession) {
        const previousClient = this.clients.getById(previousSession);
        if (previousClient) {
          previousClient.userData = { ...(previousClient.userData as ClientData), playerId: undefined };
          previousClient.leave(CloseReason.REPLACED);
        }
      }
    } else {
      // Revérification ici : deux arrivées simultanées ont pu passer onAuth ensemble.
      this.assertCanAdmit(auth.playerKey, auth.nickname);
      const nickname = (checkNickname(auth.nickname) as { ok: true; value: string }).value;
      player = new PlayerState();
      player.id = newPlayerId();
      player.nickname = nickname;
      player.order = this.nextOrder++;
      this.state.players.set(player.id, player);
      this.registry.register(player.id, auth.playerKey);
      this.registry.bind(player.id, client.sessionId);
    }

    player.connected = true;
    client.userData = { role: "player", playerId: player.id, ...base };
    const welcome: WelcomeMessage = { playerId: player.id, reconnected };
    client.send(ServerMessage.WELCOME, welcome);
  }

  // ------------------------------------------------------------ connexion

  onDrop(client: Client<{ userData: ClientData }>) {
    const data = client.userData;
    if (!data) return;
    const playerId = data.role === "player" ? this.registry.playerOf(client.sessionId) : undefined;
    if (playerId) {
      const player = this.state.players.get(playerId);
      if (player) player.connected = false;
    }
    const deferred = this.allowReconnection(client, RECONNECT_GRACE_SECONDS);
    if (playerId) this.pendingReconnections.set(playerId, deferred);
    // Une fenêtre rejetée (joueur revenu par un autre chemin) ne doit pas lever d'erreur non gérée.
    deferred.catch(() => undefined);
    this.setStaffOnline(client, false);
  }

  onReconnect(client: Client<{ userData: ClientData }>) {
    this.lastActivity = Date.now();
    const playerId = this.registry.playerOf(client.sessionId);
    if (playerId) {
      this.pendingReconnections.delete(playerId);
      const player = this.state.players.get(playerId);
      if (player) player.connected = true;
      const welcome: WelcomeMessage = { playerId, reconnected: true };
      client.send(ServerMessage.WELCOME, welcome);
    }
    this.setStaffOnline(client, true);
  }

  onLeave(client: Client<{ userData: ClientData }>, code?: number) {
    this.lastActivity = Date.now();
    const playerId = this.registry.unbindSession(client.sessionId);
    if (playerId) {
      this.pendingReconnections.delete(playerId);
      const player = this.state.players.get(playerId);
      // Dans le salon, un joueur qui part (ou ne revient pas à temps) libère sa place.
      // Une fois la partie lancée, il reste inscrit et peut revenir avec son jeton.
      if (player && this.state.phase === "lobby" && code !== CloseReason.REPLACED) {
        this.removePlayer(playerId);
      } else if (player) {
        player.connected = false;
      }
    }
    this.setStaffOnline(client, false);
  }

  /** Résumé public de la salle (route GET /api/rooms/:code) : aucun secret. */
  publicStatus(): RoomStatusResponse {
    return {
      roomCode: this.state.roomCode,
      exists: true,
      phase: this.state.phase,
      players: this.state.players.size,
      maxPlayers: MAX_PLAYERS,
      acceptingNewPlayers: this.state.phase === "lobby" && this.state.players.size < MAX_PLAYERS,
    };
  }

  onDispose() {
    this.pendingReconnections.clear();
  }

  // -------------------------------------------------------------- outils

  /** Vérifie qu'un nouveau joueur peut entrer ; lève une ServerError explicite sinon. */
  private assertCanAdmit(playerKey: string, nickname: unknown): void {
    const keyHashMatchesKicked = [...this.kickedKeys].some((h) => secretMatches(playerKey, h));
    if (keyHashMatchesKicked) throw new ServerError(JoinError.KICKED, "Tu as été retiré de cette salle par l'hôte.");
    if (this.state.phase !== "lobby") {
      throw new ServerError(JoinError.GAME_STARTED, "Le tournoi a déjà commencé.");
    }
    if (this.state.players.size >= MAX_PLAYERS) {
      throw new ServerError(JoinError.ROOM_FULL, `Salle complète (${MAX_PLAYERS} joueurs).`);
    }
    const check = checkNickname(nickname);
    if (!check.ok) throw new ServerError(JoinError.NICKNAME_INVALID, check.reason);
    if (this.nicknameTaken(check.value)) throw new ServerError(JoinError.NICKNAME_TAKEN, "Ce pseudo est déjà pris.");
  }

  private nicknameTaken(nickname: string, exceptPlayerId?: string): boolean {
    const key = nicknameKey(nickname);
    for (const p of this.state.players.values()) {
      if (p.id !== exceptPlayerId && nicknameKey(p.nickname) === key) return true;
    }
    return false;
  }

  private kickPlayer(playerId: unknown): void {
    if (typeof playerId !== "string" || !this.state.players.has(playerId)) return;
    const keyHash = this.registry.keyHashOf(playerId);
    if (keyHash) this.kickedKeys.add(keyHash);
    const sessionId = this.registry.sessionOf(playerId);
    this.pendingReconnections.get(playerId)?.reject(new Error("kicked"));
    this.removePlayer(playerId);
    if (sessionId) this.clients.getById(sessionId)?.leave(CloseReason.KICKED);
  }

  private removePlayer(playerId: string): void {
    this.pendingReconnections.delete(playerId);
    this.registry.remove(playerId);
    this.ledger.forget(playerId);
    this.state.players.delete(playerId);
  }

  private playerFor(client: Client<{ userData: ClientData }>): PlayerState | undefined {
    const playerId = this.registry.playerOf(client.sessionId);
    return playerId ? this.state.players.get(playerId) : undefined;
  }

  /** Anti-flood par connexion. */
  private allow(client: Client<{ userData: ClientData }>): boolean {
    const data = client.userData;
    if (!data) return false;
    const now = Date.now();
    data.tokens = Math.min(RATE_BURST, data.tokens + ((now - data.lastRefill) / 1000) * RATE_PER_SECOND);
    data.lastRefill = now;
    if (data.tokens < 1) return false;
    data.tokens -= 1;
    this.lastActivity = now;
    return true;
  }

  /**
   * Contrôle commun à toute action : débit, rôle, identifiant d'action valide et jamais vu.
   * Retourne `false` si l'action doit être ignorée.
   */
  private accept(
    client: Client<{ userData: ClientData }>,
    message: { aid?: unknown } | undefined,
    role: ClientRole,
  ): boolean {
    if (!this.allow(client)) return false;
    const data = client.userData!;
    if (data.role !== role) {
      this.reject(client, undefined, "Action non autorisée pour ce rôle.");
      return false;
    }
    if (!message || !isActionId(message.aid)) {
      this.reject(client, undefined, "Identifiant d'action manquant.");
      return false;
    }
    const actor = role === "player" ? (this.registry.playerOf(client.sessionId) ?? client.sessionId) : "host";
    return this.ledger.accept(actor, message.aid);
  }

  private reject(client: Client, aid: string | undefined, reason: string): void {
    const payload: RejectedMessage = { aid, reason };
    client.send(ServerMessage.REJECTED, payload);
  }

  /** L'hôte est « présent » si au moins un panneau hôte ou un écran est connecté. */
  private setStaffOnline(client: Client<{ userData: ClientData }>, online: boolean): void {
    if (!client.userData || client.userData.role === "player") return;
    if (online) this.staffOnline.add(client.sessionId);
    else this.staffOnline.delete(client.sessionId);
    this.state.hostConnected = this.staffOnline.size > 0;
  }

  private closeIfAbandoned(): void {
    const now = Date.now();
    const anyoneConnected = this.clients.length > 0;
    if (anyoneConnected) this.lastActivity = Math.max(this.lastActivity, now - 1);
    if ((!anyoneConnected && now - this.lastActivity > IDLE_CLOSE_MS) || now - this.createdAt > MAX_LIFETIME_MS) {
      for (const c of this.clients) c.leave(CloseReason.ROOM_CLOSED);
      void this.disconnect(CloseCode.NORMAL_CLOSURE);
    }
  }
}
