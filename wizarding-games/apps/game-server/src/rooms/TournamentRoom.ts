import { CloseCode, Room, ServerError, type Client, type Deferred } from "@colyseus/core";
import { ActionLedger, PausableTimer, sanitizeDirection, spawnPoint, stepMover } from "@wg/game-logic";
import {
  ClientMessage,
  CloseReason,
  LEVITATE_MS,
  LOBBY_SPELLS,
  FINAL_TIMING,
  INTERLUDE_MS,
  isDuelSpell,
  isTournamentGame,
  nextGame,
  type ActionMessage,
  type FinalStage,
  type SecretMessage,
  type TournamentGame,
  isSkippableStage,
  type FxMessage,
  type PlayMessage,
  isHouseId,
  isLobbySpell,
  startBlocker,
  type HouseId,
  type MoveMessage,
  type PauseMessage,
  type ProfileMessage,
  type ReadyMessage,
  type SpellMessage,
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
import { CeremonyDirector } from "./ceremony.ts";
import { ArenaGameRunner, clearArenaState, playMsFor, resetArenaFields } from "./arena.ts";
import { DuelGame, clearDuelState, resetDuelFields } from "./duel.ts";
import { PlayerRegistry, newPlayerId, secretMatches } from "./identity.ts";
import { missingForReady, validateProfile } from "./profile.ts";
import { PlayerState, TournamentState } from "./schema.ts";

/** Options internes passées par la route HTTP de création (jamais par un navigateur). */
export interface TournamentCreateOptions {
  roomCode: string;
  hostKeyHash: string;
  timeScale?: number;
  /** Durée maximale d'un combat du Duel (ms). */
  duelFightMs?: number;
  /** Facteur appliqué à la durée de jeu des épreuves 2 à 5 (tests). */
  playScale?: number;
}

interface ClientData {
  role: ClientRole;
  /** Joueur piloté par cette connexion (rôle « player » uniquement). */
  playerId?: string;
  /** Seau de jetons anti-flood. */
  tokens: number;
  lastRefill: number;
}

/** Données de simulation propres au serveur (jamais synchronisées). */
interface PlayerRuntime {
  inputX: number;
  inputY: number;
  /** Dernier numéro d'entrée joystick accepté pour la connexion actuelle. */
  lastMoveSeq: number;
  /** Prochain lancer autorisé, par sort (heure serveur). */
  cooldowns: Map<string, number>;
}

type AuthResult =
  | { role: "host" | "display" | "viewer" }
  | { role: "player"; playerKey: string; existingPlayerId?: string; nickname?: string };

/** Connexions hôte / écran simultanées acceptées. */
const MAX_STAFF = 6;
/** Écrans spectateurs (sans clé d'hôte) acceptés : d'autres télés, ailleurs, qui suivent la même partie. */
const MAX_VIEWERS = 8;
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
/** Cadence de diffusion de l'état aux écrans et manettes. */
const PATCH_MS = 33;
/** Pas de la simulation (déplacements, chronos). */
const TICK_MS = 50;
/** Débit maximal de messages par connexion (les manettes enverront des entrées en continu). */
const RATE_PER_SECOND = 40;
const RATE_BURST = 80;

export class TournamentRoom extends Room<{ state: TournamentState; client: Client<{ userData: ClientData }> }> {
  maxClients = TRANSPORT_CAP;

  private hostKeyHash = "";
  private readonly viewersOnline = new Set<string>();
  private readonly registry = new PlayerRegistry();
  private readonly ledger = new ActionLedger();
  /** Empreintes des jetons exclus par l'hôte : ils ne peuvent plus revenir dans cette salle. */
  private readonly kickedKeys = new Set<string>();
  /** Fenêtres de reconnexion ouvertes, par joueur. */
  private readonly pendingReconnections = new Map<string, Deferred<Client>>();
  /** Connexions hôte / écran actuellement en ligne. */
  private readonly staffOnline = new Set<string>();
  private readonly runtime = new Map<string, PlayerRuntime>();
  private readonly ceremony = new CeremonyDirector();
  private timeScale = 1;
  private duelFightMs = 150_000;
  private playScale = 1;
  /** Épreuve en cours (phase « playing ») : le duel, ou l'une des épreuves 2 à 5. */
  private duel: DuelGame | null = null;
  private arena: ArenaGameRunner | null = null;
  /** Chrono de la halte dans la Grande Salle et des étapes de la cérémonie finale. */
  private readonly stageTimer = new PausableTimer();
  private nextOrder = 0;
  private lastActivity = Date.now();
  private readonly createdAt = Date.now();

  onCreate(options: TournamentCreateOptions) {
    if (!isRoomCode(options?.roomCode) || typeof options.hostKeyHash !== "string") {
      throw new Error("Salle créée sans code ou sans clé d'hôte : passer par POST /api/rooms.");
    }
    this.roomId = options.roomCode;
    this.hostKeyHash = options.hostKeyHash;
    this.timeScale = options.timeScale ?? 1;
    this.duelFightMs = options.duelFightMs ?? 150_000;
    this.playScale = options.playScale ?? 1;
    // La salle survit à un écran rechargé ou à des téléphones en veille : on gère nous-mêmes sa fermeture.
    this.autoDispose = false;

    this.state = new TournamentState();
    this.state.roomCode = options.roomCode;

    this.clock.setInterval(() => this.closeIfAbandoned(), 30_000);
    this.setSimulationInterval((dt) => this.tick(dt), TICK_MS);
    // État diffusé ~30 fois par seconde (20 par défaut) : un sort ou un choix apparaît plus vite sur la télé.
    this.setPatchRate(PATCH_MS);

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

    this.onMessage(ClientMessage.PROFILE, (client, message: ProfileMessage) => {
      if (!this.accept(client, message, "player")) return;
      const player = this.playerFor(client);
      if (!player) return;
      if (this.state.phase !== "lobby") return this.reject(client, message.aid, "Le profil est figé pendant le tournoi.");
      const others = [...this.state.players.values()].filter((p) => p.id !== player.id);
      const result = validateProfile(player, message, others);
      if (!result.ok) return this.reject(client, message.aid, result.reason);
      Object.assign(player, result.changes);
      // Toute modification demande une nouvelle confirmation.
      player.ready = false;
    });

    this.onMessage(ClientMessage.READY, (client, message: ReadyMessage) => {
      if (!this.accept(client, message, "player")) return;
      const player = this.playerFor(client);
      if (!player) return;
      if (this.state.phase !== "lobby") return this.reject(client, message.aid, "Le tournoi a déjà commencé.");
      if (message.ready === true) {
        const missing = missingForReady(player);
        if (missing) return this.reject(client, message.aid, missing);
      }
      player.ready = message.ready === true;
    });

    this.onMessage(ClientMessage.MOVE, (client, message: MoveMessage) => {
      if (!this.allow(client) || client.userData?.role !== "player") return;
      const player = this.playerFor(client);
      if (!player) return;
      const phase = this.state.phase;
      if (phase !== "lobby" && phase !== "hall" && phase !== "playing") return;
      const rt = this.runtimeOf(player.id);
      // Entrées continues : pas d'identifiant d'action, mais un numéro croissant ; une entrée en retard est ignorée.
      if (typeof message?.seq !== "number" || !Number.isInteger(message.seq) || message.seq <= rt.lastMoveSeq) return;
      const dir = sanitizeDirection(message.x, message.y);
      if (!dir) return;
      rt.lastMoveSeq = message.seq;
      rt.inputX = dir.x;
      rt.inputY = dir.y;
      if (phase === "playing") {
        this.duel?.setInput(player.id, dir.x, dir.y);
        this.arena?.setInput(player.id, dir.x, dir.y);
      }
    });

    this.onMessage(ClientMessage.SPELL, (client, message: SpellMessage) => {
      if (!this.accept(client, message, "player")) return;
      const player = this.playerFor(client);
      if (!player) return;
      this.castSpell(client, player, message);
    });

    this.onMessage(ClientMessage.ACTION, (client, message: ActionMessage) => {
      if (!this.accept(client, message, "player")) return;
      const player = this.playerFor(client);
      if (!player) return;
      if (typeof message.action !== "string" || message.action.length > 32) return this.reject(client, message.aid, "Action invalide.");
      if (this.state.phase !== "playing" || !this.arena) return this.reject(client, message.aid, "Aucune épreuve en cours.");
      const refusal = this.arena.action(player.id, message.action, Date.now());
      if (refusal) this.reject(client, message.aid, refusal);
    });

    this.onMessage(ClientMessage.START, (client, message: { aid?: string }) => {
      if (!this.accept(client, message, "host")) return;
      if (this.state.phase === "final") {
        // Nouveau tournoi avec les mêmes sorciers, directement après la remise du trophée.
        if (this.state.players.size < 2) return this.reject(client, message.aid, "Il faut au moins deux sorciers.");
        return this.startCeremony();
      }
      if (this.state.phase !== "lobby") return this.reject(client, message.aid, "Le tournoi est déjà lancé.");
      const blocker = startBlocker([...this.state.players.values()]);
      if (blocker) return this.reject(client, message.aid, blocker);
      this.startCeremony();
    });

    this.onMessage(ClientMessage.PAUSE, (client, message: PauseMessage) => {
      if (!this.accept(client, message, "host")) return;
      if (!this.activeTimer()) return this.reject(client, message.aid, "Rien à mettre en pause pour le moment.");
      this.setPaused(message.paused === true);
    });

    this.onMessage(ClientMessage.SKIP, (client, message: { aid?: string }) => {
      if (!this.accept(client, message, "host")) return;
      if (this.state.paused) return this.reject(client, message.aid, "Reprends d'abord le tournoi.");
      if (!isSkippableStage(this.state.stage)) return this.reject(client, message.aid, "Cette étape ne peut pas être écourtée.");
      const now = Date.now();
      if (this.state.phase === "intro") this.ceremony.skip(now);
      else if (this.state.phase === "playing") {
        this.duel?.skip(now);
        this.arena?.skip(now);
      } else if (this.state.phase === "hall" || this.state.phase === "final") this.stageTimer.start(0, now);
      this.tick(0);
    });

    this.onMessage(ClientMessage.PLAY, (client, message: PlayMessage) => {
      if (!this.accept(client, message, "host")) return;
      if (this.state.phase !== "hall") return this.reject(client, message.aid, "Une épreuve se lance depuis la Grande Salle, entre deux épreuves.");
      const game = message.game === undefined ? this.state.nextGame : message.game;
      if (!isTournamentGame(game)) return this.reject(client, message.aid, "Épreuve inconnue.");
      if (this.state.players.size < 2) return this.reject(client, message.aid, "Il faut au moins deux sorciers.");
      this.startGame(game, Date.now());
    });

    this.onMessage(ClientMessage.END, (client, message: { aid?: string }) => {
      if (!this.accept(client, message, "host")) return;
      if (this.state.phase === "lobby") return this.reject(client, message.aid, "Le tournoi n'est pas lancé.");
      this.backToLobby();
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

    // Autre écran : il affiche la partie (état public et effets) mais ne pilote rien.
    if (o.role === "viewer") {
      if (this.viewersOnline.size >= MAX_VIEWERS) {
        throw new ServerError(JoinError.ROOM_FULL, `Trop d'écrans connectés (${MAX_VIEWERS} écrans spectateurs au maximum).`);
      }
      return { role: "viewer" };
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
      const spawn = spawnPoint(player.order);
      player.x = spawn.x;
      player.y = spawn.y;
      this.state.players.set(player.id, player);
      this.registry.register(player.id, auth.playerKey);
      this.registry.bind(player.id, client.sessionId);
    }

    player.connected = true;
    this.resetInput(player.id);
    client.userData = { role: "player", playerId: player.id, ...base };
    const welcome: WelcomeMessage = { playerId: player.id, reconnected };
    client.send(ServerMessage.WELCOME, welcome);
    if (reconnected) this.arena?.resendSecret(player.id);
  }

  // ------------------------------------------------------------ connexion

  onDrop(client: Client<{ userData: ClientData }>) {
    const data = client.userData;
    if (!data) return;
    const playerId = data.role === "player" ? this.registry.playerOf(client.sessionId) : undefined;
    if (playerId) {
      const player = this.state.players.get(playerId);
      if (player) player.connected = false;
      this.resetInput(playerId);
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
      this.resetInput(playerId);
      const welcome: WelcomeMessage = { playerId, reconnected: true };
      client.send(ServerMessage.WELCOME, welcome);
      this.arena?.resendSecret(playerId);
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
        this.resetInput(playerId);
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

  // ------------------------------------------------------- simulation

  private tick(dtMs: number): void {
    const now = Date.now();
    if (this.state.phase === "lobby" || this.state.phase === "hall") {
      for (const player of this.state.players.values()) {
        const rt = this.runtime.get(player.id);
        if (!rt || (rt.inputX === 0 && rt.inputY === 0)) continue;
        const mover = { x: player.x, y: player.y, inputX: rt.inputX, inputY: rt.inputY, facing: player.facing };
        stepMover(mover, dtMs);
        player.x = mover.x;
        player.y = mover.y;
        player.facing = mover.facing;
      }
      // Halte entre deux épreuves : la suivante démarre seule à la fin du chrono.
      if (this.state.phase === "hall" && this.state.stage === "interlude" && this.stageTimer.expired(now)) {
        const game = this.state.nextGame;
        if (isTournamentGame(game)) this.startGame(game, now);
      }
    } else if (this.state.phase === "intro" && this.ceremony.advanceIfDue(now)) {
      // Fin de la cérémonie : la première épreuve commence aussitôt.
      if (this.ceremony.current === "done") this.startGame("duel", now);
      else {
        this.state.stage = this.ceremony.current;
        this.state.phaseEndsAt = this.ceremony.timer.deadline;
      }
    } else if (this.state.phase === "playing") {
      if (this.duel?.tick(now) || this.arena?.tick(now)) this.afterGame(now);
    } else if (this.state.phase === "final" && this.stageTimer.expired(now)) {
      this.advanceFinal(now);
    }
  }

  private startGame(game: TournamentGame, now: number): void {
    this.ceremony.reset();
    this.stageTimer.stop();
    for (const p of this.state.players.values()) this.resetInput(p.id);
    this.state.phase = "playing";
    this.state.paused = false;
    this.state.pausedAt = 0;
    this.state.pausedRemainingMs = 0;
    this.state.nextGame = "";
    this.duel = null;
    this.arena = null;
    clearDuelState(this.state);
    clearArenaState(this.state);
    if (game === "duel") {
      this.duel = new DuelGame(this.state, this.timeScale, this.duelFightMs, (fx) => this.sendFx(fx));
      this.duel.start(now);
    } else {
      this.arena = new ArenaGameRunner(
        game,
        this.state,
        this.timeScale,
        playMsFor(game, this.playScale),
        (fx) => this.sendFx(fx),
        (playerId, secret) => this.sendSecret(playerId, secret),
        now,
      );
    }
  }

  /** Fin d'une épreuve : halte dans la Grande Salle avant la suivante, ou cérémonie finale après la dernière. */
  private afterGame(now: number): void {
    const next = nextGame(this.state.game);
    this.enterHall();
    if (!next) return this.enterFinal(now);
    this.state.nextGame = next;
    this.state.stage = "interlude";
    const ms = Math.round(INTERLUDE_MS * this.timeScale);
    this.stageTimer.start(ms, now);
    this.state.stageMs = ms;
    this.state.phaseEndsAt = this.stageTimer.deadline;
  }

  /** Retour dans la Grande Salle entre deux épreuves (entrées toujours fermées). */
  private enterHall(): void {
    this.duel = null;
    this.arena = null;
    this.state.phase = "hall";
    this.state.stage = "";
    this.state.phaseEndsAt = 0;
    this.state.stageMs = 0;
    clearDuelState(this.state);
    clearArenaState(this.state);
    this.placeInHall(false);
  }

  /** Cérémonie finale : maisons révélées une à une, trophée, champions, puis l'écran reste sur le palmarès. */
  private enterFinal(now: number): void {
    this.state.phase = "final";
    this.state.nextGame = "";
    this.enterFinalStage("houses", now);
  }

  private enterFinalStage(stage: FinalStage, now: number): void {
    const ms: Record<FinalStage, number> = {
      houses: FINAL_TIMING.housesMs,
      trophy: FINAL_TIMING.trophyMs,
      champions: FINAL_TIMING.championsMs,
      end: 0,
    };
    this.state.stage = stage;
    const duration = Math.round(ms[stage] * this.timeScale);
    if (stage === "end") this.stageTimer.stop();
    else this.stageTimer.start(duration, now);
    this.state.stageMs = duration;
    this.state.phaseEndsAt = this.stageTimer.deadline;
  }

  private advanceFinal(now: number): void {
    const order: FinalStage[] = ["houses", "trophy", "champions", "end"];
    const i = order.indexOf(this.state.stage as FinalStage);
    this.enterFinalStage(order[Math.min(order.length - 1, i + 1)]!, now);
  }

  /** Chrono que la pause doit figer dans la phase actuelle (null = rien à figer). */
  private activeTimer(): PausableTimer | null {
    switch (this.state.phase) {
      case "intro":
        return this.ceremony.timer;
      case "playing":
        return this.duel?.timer ?? this.arena?.timer ?? null;
      case "hall":
        return this.state.stage === "interlude" ? this.stageTimer : null;
      case "final":
        return this.state.stage === "end" ? null : this.stageTimer;
      default:
        return null;
    }
  }

  /** Information privée : au seul téléphone du joueur concerné. */
  private sendSecret(playerId: string, secret: SecretMessage): void {
    const sessionId = this.registry.sessionOf(playerId);
    const client = sessionId ? this.clients.getById(sessionId) : undefined;
    client?.send(ServerMessage.SECRET, secret);
  }

  /** Replace chaque sorcier à son point d'arrivée dans la Grande Salle. */
  private placeInHall(resetResults: boolean): void {
    for (const p of this.state.players.values()) {
      const place = p.place;
      const gamePoints = p.gamePoints;
      resetDuelFields(p);
      if (resetResults) resetArenaFields(p);
      if (!resetResults) {
        p.place = place;
        p.gamePoints = gamePoints;
      }
      const spawn = spawnPoint(p.order);
      p.x = spawn.x;
      p.y = spawn.y;
      p.facing = 1;
      this.resetInput(p.id);
    }
  }

  /** Effets ponctuels : seulement aux écrans (les manettes n'en ont pas besoin). */
  private sendFx(fx: FxMessage[]): void {
    for (const c of this.clients) {
      const role = (c.userData as ClientData | undefined)?.role;
      if (role === "display" || role === "viewer") c.send(ServerMessage.FX, fx);
    }
  }

  private runtimeOf(playerId: string): PlayerRuntime {
    let rt = this.runtime.get(playerId);
    if (!rt) {
      rt = { inputX: 0, inputY: 0, lastMoveSeq: -1, cooldowns: new Map() };
      this.runtime.set(playerId, rt);
    }
    return rt;
  }

  /** Nouvelle connexion ou coupure : le sorcier s'arrête et la numérotation du joystick repart de zéro. */
  private resetInput(playerId: string): void {
    const rt = this.runtimeOf(playerId);
    rt.inputX = 0;
    rt.inputY = 0;
    rt.lastMoveSeq = -1;
  }

  private castSpell(client: Client, player: PlayerState, message: SpellMessage): void {
    if (this.state.phase === "playing" && this.duel) {
      if (!isDuelSpell(message.spell)) return this.reject(client, message.aid, "Ce sort n'a pas sa place dans un duel.");
      const refusal = this.duel ? this.duel.cast(player, message.spell, Date.now()) : "Aucun duel en cours.";
      if (refusal) return this.reject(client, message.aid, refusal);
      player.spell = message.spell;
      player.spellSeq = (player.spellSeq + 1) % 65536;
      return;
    }
    if (this.state.phase === "playing") return this.reject(client, message.aid, "Utilise les boutons de l'épreuve.");
    if (!isLobbySpell(message.spell)) return this.reject(client, message.aid, "Sort inconnu.");
    const spell = LOBBY_SPELLS[message.spell];
    const phase = this.state.phase;
    if (phase !== "lobby" && phase !== "hall" && phase !== "final" && !(phase === "intro" && spell.inCeremony)) {
      return this.reject(client, message.aid, `${spell.incantation} n'est pas utilisable maintenant.`);
    }
    if (this.state.paused) return this.reject(client, message.aid, "Le tournoi est en pause.");
    const now = Date.now();
    const rt = this.runtimeOf(player.id);
    if ((rt.cooldowns.get(message.spell) ?? 0) > now) return this.reject(client, message.aid, "Ta baguette se recharge…");
    rt.cooldowns.set(message.spell, now + spell.cooldownMs);

    switch (message.spell) {
      case "lumos":
        player.lumos = !player.lumos;
        break;
      case "leviosa":
        player.levitateUntil = now + LEVITATE_MS;
        break;
      case "cheer":
        if ((phase === "intro" || phase === "final") && isHouseId(player.house)) {
          this.state.houseCheers.set(player.house, (this.state.houseCheers.get(player.house) ?? 0) + 1);
        }
        break;
    }
    player.spell = message.spell;
    player.spellSeq = (player.spellSeq + 1) % 65536;
  }

  // ------------------------------------------------------- déroulé

  private startCeremony(): void {
    const now = Date.now();
    const houses = new Set<HouseId>();
    for (const p of this.state.players.values()) {
      if (isHouseId(p.house)) houses.add(p.house);
      this.resetInput(p.id);
    }
    this.state.houseCheers.clear();
    for (const h of houses) this.state.houseCheers.set(h, 0);
    // Nouveau tournoi : scores remis à zéro.
    this.state.housePoints.clear();
    for (const h of houses) this.state.housePoints.set(h, 0);
    this.state.round = 0;
    this.state.gameWinners.clear();
    this.state.nextGame = "";
    this.state.winnerId = "";
    this.state.game = "";
    this.duel = null;
    this.arena = null;
    this.stageTimer.stop();
    clearDuelState(this.state);
    clearArenaState(this.state);
    for (const p of this.state.players.values()) {
      p.score = 0;
      p.history = "";
      resetDuelFields(p);
      resetArenaFields(p);
      const spawn = spawnPoint(p.order);
      p.x = spawn.x;
      p.y = spawn.y;
    }
    this.state.phase = "intro";
    this.state.paused = false;
    this.state.pausedRemainingMs = 0;
    this.state.stage = this.ceremony.start(houses, now, this.timeScale);
    this.state.phaseEndsAt = this.ceremony.timer.deadline;
  }

  private setPaused(paused: boolean): void {
    if (this.state.paused === paused) return;
    const now = Date.now();
    const timer = this.activeTimer();
    if (!timer) return;
    const duel = this.state.phase === "playing" ? this.duel : null;
    const arena = this.state.phase === "playing" ? this.arena : null;
    if (duel) {
      // Fige la simulation à l'instant exact de la pause avant de l'arrêter.
      if (!paused) duel.resume(now);
      else {
        duel.tick(now);
        duel.pause(now);
      }
    } else if (arena) {
      if (paused) arena.pause(now);
      else arena.resume(now);
    } else if (paused) timer.pause(now);
    else timer.resume(now);
    this.state.paused = paused;
    this.state.pausedAt = paused ? now : 0;
    this.state.pausedRemainingMs = paused ? Math.round(timer.remaining(now)) : 0;
    this.state.phaseEndsAt = timer.deadline;
  }

  /** L'hôte arrête le tournoi : retour au salon, profils conservés, nouvelles arrivées de nouveau possibles. */
  private backToLobby(): void {
    this.ceremony.reset();
    this.duel = null;
    this.arena = null;
    this.stageTimer.stop();
    clearDuelState(this.state);
    clearArenaState(this.state);
    this.state.nextGame = "";
    this.state.phase = "lobby";
    this.state.stage = "";
    this.state.game = "";
    this.state.phaseEndsAt = 0;
    this.state.stageMs = 0;
    this.state.paused = false;
    this.state.pausedAt = 0;
    this.state.pausedRemainingMs = 0;
    this.state.houseCheers.clear();
    this.placeInHall(true);
  }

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
    this.duel?.forfeit(playerId);
    this.arena?.forfeit(playerId);
    this.pendingReconnections.delete(playerId);
    this.registry.remove(playerId);
    this.ledger.forget(playerId);
    this.runtime.delete(playerId);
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
    // L'écran principal détient la clé d'hôte : il peut piloter le tournoi (commandes intégrées à l'écran).
    const allowed = data.role === role || (role === "host" && data.role === "display");
    if (!allowed) {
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
    if (client.userData.role === "viewer") {
      if (online) this.viewersOnline.add(client.sessionId);
      else this.viewersOnline.delete(client.sessionId);
      return;
    }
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
