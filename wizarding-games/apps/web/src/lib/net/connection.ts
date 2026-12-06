import { Client, type Room } from "@colyseus/sdk";
import {
  ClientMessage,
  ClockSync,
  ServerMessage,
  type EntityView,
  type FxMessage,
  type JoinOptions,
  type SecretMessage,
  type ProjectileView,
  type Phase,
  type PlayerView,
  type PongMessage,
  type RejectedMessage,
  type WelcomeMessage,
} from "@wg/shared";
import { newActionId } from "./credentials.ts";
import { gameServerUrl } from "./endpoints.ts";
import { describeClose, describeJoinError, isFinalClose } from "./errors.ts";

export type ConnectionStatus = "connecting" | "connected" | "reconnecting" | "closed" | "error";

/** Copie immuable de l'état serveur, pratique pour React. */
export interface TournamentSnapshot {
  roomCode: string;
  phase: Phase;
  stage: string;
  phaseEndsAt: number;
  stageMs: number;
  paused: boolean;
  pausedRemainingMs: number;
  houseCheers: Record<string, number>;
  hostConnected: boolean;
  maxPlayers: number;
  /** Triés par ordre d'arrivée. */
  players: PlayerView[];
  game: string;
  round: number;
  winnerId: string;
  pausedAt: number;
  housePoints: Record<string, number>;
  projectiles: ProjectileView[];
  entities: EntityView[];
  layout: string;
  event: string;
  eventUntil: number;
  shelf: number;
  bank: Record<string, number>;
  nextGame: string;
  gameWinners: Record<string, string>;
}

export interface ConnectionView {
  status: ConnectionStatus;
  /** Message lisible en cas d'erreur ou de fermeture. */
  message: string | null;
  /** Code d'erreur (JoinError) ou de fermeture (CloseReason). */
  code: number;
  snapshot: TournamentSnapshot | null;
  /** Joueur contrôlé par cette manette (rôle player). */
  playerId: string | null;
  lastRejection: RejectedMessage | null;
  /** Dernière information privée reçue (recette de potion) : jamais visible des autres. */
  secret: SecretMessage | null;
}

interface RawState {
  roomCode: string;
  phase: Phase;
  stage: string;
  phaseEndsAt: number;
  stageMs: number;
  paused: boolean;
  pausedRemainingMs: number;
  houseCheers: Map<string, number>;
  hostConnected: boolean;
  maxPlayers: number;
  players: Map<string, PlayerView>;
  game: string;
  round: number;
  winnerId: string;
  pausedAt: number;
  housePoints: Map<string, number>;
  projectiles: Map<string, ProjectileView>;
  entities: Map<string, EntityView>;
  layout: string;
  event: string;
  eventUntil: number;
  shelf: number;
  bank: Map<string, number>;
  nextGame: string;
  gameWinners: Map<string, string>;
}

const mapToRecord = <T,>(m: Map<string, T> | undefined): Record<string, T> => {
  const out: Record<string, T> = {};
  m?.forEach((v, k) => (out[k] = v));
  return out;
};

function toSnapshot(state: RawState): TournamentSnapshot {
  const players: PlayerView[] = [];
  state.players?.forEach((p) =>
    players.push({
      id: p.id,
      nickname: p.nickname,
      house: p.house,
      sortedByHat: p.sortedByHat,
      character: p.character,
      look: p.look,
      wand: p.wand,
      color: p.color,
      ready: p.ready,
      connected: p.connected,
      score: p.score,
      order: p.order,
      x: p.x,
      y: p.y,
      facing: p.facing,
      lumos: p.lumos,
      levitateUntil: p.levitateUntil,
      spell: p.spell,
      spellSeq: p.spellSeq,
      hp: p.hp,
      out: p.out,
      place: p.place,
      gamePoints: p.gamePoints,
      shieldUntil: p.shieldUntil,
      stunUntil: p.stunUntil,
      castUntil: p.castUntil,
      cast: p.cast,
      aim: p.aim,
      hitSeq: p.hitSeq,
      kos: p.kos,
      damage: p.damage,
      eliminatedBy: p.eliminatedBy,
      vx: p.vx ?? 0,
      vy: p.vy ?? 0,
      progress: p.progress ?? 0,
      stat: p.stat ?? 0,
      stat2: p.stat2 ?? 0,
      goal: p.goal ?? 0,
      meter: p.meter ?? 0,
      finishedAt: p.finishedAt ?? 0,
      boostUntil: p.boostUntil ?? 0,
      actionAt: p.actionAt ?? 0,
      readyA: p.readyA ?? 0,
      readyB: p.readyB ?? 0,
      readyC: p.readyC ?? 0,
      status: p.status ?? "",
      carry: p.carry ?? false,
      summary: p.summary ?? "",
      history: p.history ?? "",
    }),
  );
  const housePoints: Record<string, number> = {};
  state.housePoints?.forEach((v, k) => (housePoints[k] = v));
  const projectiles: ProjectileView[] = [];
  state.projectiles?.forEach((p) => projectiles.push({ id: p.id, spell: p.spell, owner: p.owner, x0: p.x0, y0: p.y0, vx: p.vx, vy: p.vy, t0: p.t0 }));
  const houseCheers: Record<string, number> = {};
  state.houseCheers?.forEach((v, k) => (houseCheers[k] = v));
  players.sort((a, b) => a.order - b.order);
  const entities: EntityView[] = [];
  state.entities?.forEach((e) => entities.push({ id: e.id, kind: e.kind, x: e.x, y: e.y, vx: e.vx, vy: e.vy, t0: e.t0, owner: e.owner, active: e.active }));
  return {
    roomCode: state.roomCode,
    phase: state.phase,
    stage: state.stage,
    phaseEndsAt: state.phaseEndsAt,
    stageMs: state.stageMs ?? 0,
    paused: state.paused,
    pausedRemainingMs: state.pausedRemainingMs,
    houseCheers,
    hostConnected: state.hostConnected,
    maxPlayers: state.maxPlayers,
    players,
    game: state.game ?? "",
    round: state.round ?? 0,
    winnerId: state.winnerId ?? "",
    pausedAt: state.pausedAt ?? 0,
    housePoints,
    projectiles,
    entities,
    layout: state.layout ?? "",
    event: state.event ?? "",
    eventUntil: state.eventUntil ?? 0,
    shelf: state.shelf ?? 0,
    bank: mapToRecord(state.bank),
    nextGame: state.nextGame ?? "",
    gameWinners: mapToRecord(state.gameWinners),
  };
}

/**
 * Une connexion à une salle. Gère :
 * - la reconnexion automatique du SDK (coupure courte) ;
 * - au-delà, de nouvelles tentatives avec le jeton (téléphone sorti de veille, Wi-Fi retrouvé) ;
 * - la synchronisation d'horloge avec le serveur.
 */
export class TournamentConnection {
  readonly clock = new ClockSync();
  private room: Room | null = null;
  private view: ConnectionView = {
    status: "connecting",
    message: null,
    code: 0,
    snapshot: null,
    playerId: null,
    lastRejection: null,
    secret: null,
  };
  private readonly listeners = new Set<() => void>();
  private readonly fxListeners = new Set<(fx: FxMessage[]) => void>();

  /** Effets ponctuels envoyés par le serveur aux écrans (impacts, boucliers, explosions…). */
  onFx = (listener: (fx: FxMessage[]) => void): (() => void) => {
    this.fxListeners.add(listener);
    return () => this.fxListeners.delete(listener);
  };
  private pingTimer: ReturnType<typeof setTimeout> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retryCount = 0;
  private disposed = false;

  constructor(
    private readonly roomCode: string,
    private readonly options: () => JoinOptions,
    /** Retenter indéfiniment après une coupure longue (manettes) ou s'arrêter (écrans : bouton « Réessayer »). */
    private readonly persistent: boolean,
  ) {
    void this.open();
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", this.onVisible);
  }

  getView = (): ConnectionView => this.view;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Envoie une action avec un identifiant unique ; retourne cet identifiant. */
  send(type: string, payload: Record<string, unknown> = {}): string {
    const aid = newActionId();
    this.room?.send(type, { ...payload, aid });
    return aid;
  }

  private moveSeq = 0;

  /** Direction du joystick (entrée continue, numérotée ; pas d'identifiant d'action). */
  sendMove(x: number, y: number): void {
    if (!this.room || this.view.status !== "connected") return;
    this.room.send(ClientMessage.MOVE, { seq: ++this.moveSeq, x, y });
  }

  retryNow(): void {
    if (this.disposed || this.view.status === "connected" || this.view.status === "connecting") return;
    this.clearRetry();
    void this.open();
  }

  dispose(): void {
    this.disposed = true;
    this.clearRetry();
    if (this.pingTimer) clearTimeout(this.pingTimer);
    if (typeof document !== "undefined") document.removeEventListener("visibilitychange", this.onVisible);
    const room = this.room;
    this.room = null;
    void room?.leave(true).catch(() => undefined);
  }

  // ----------------------------------------------------------------- interne

  private update(patch: Partial<ConnectionView>): void {
    this.view = { ...this.view, ...patch };
    for (const l of this.listeners) l();
  }

  private onVisible = (): void => {
    if (document.visibilityState === "visible" && (this.view.status === "reconnecting" || this.view.status === "error")) {
      this.retryNow();
    }
  };

  private async open(): Promise<void> {
    if (this.disposed) return;
    this.update({ status: this.view.snapshot ? "reconnecting" : "connecting" });
    let room: Room;
    try {
      room = await new Client(gameServerUrl()).joinById(this.roomCode, this.options());
    } catch (error) {
      const { code, message } = describeJoinError(error);
      // Les refus métier (salle pleine, pseudo pris…) sont définitifs ; une panne réseau ne l'est pas.
      const transient = code === 0 && /injoignable/.test(message);
      if (this.persistent && transient) {
        this.update({ status: "reconnecting", message, code });
        this.scheduleRetry();
      } else {
        this.update({ status: "error", message, code });
      }
      return;
    }
    if (this.disposed) {
      void room.leave(true);
      return;
    }
    this.attach(room);
  }

  private attach(room: Room): void {
    this.room = room;
    this.moveSeq = 0;
    this.retryCount = 0;
    // Le SDK ne tente de se reconnecter qu'après 5 s de connexion par défaut : trop long pour une manette.
    room.reconnection.minUptime = 500;

    room.onMessage(ServerMessage.WELCOME, (m: WelcomeMessage) => this.update({ playerId: m.playerId }));
    room.onMessage(ServerMessage.REJECTED, (m: RejectedMessage) => this.update({ lastRejection: m }));
    room.onMessage(ServerMessage.SECRET, (m: SecretMessage) => this.update({ secret: m }));
    room.onMessage(ServerMessage.FX, (fx: FxMessage[]) => {
      for (const l of this.fxListeners) l(fx);
    });
    room.onMessage(ServerMessage.PONG, (m: PongMessage) => {
      this.clock.addSample(m.t, m.serverTime, Date.now());
    });
    room.onStateChange((state: RawState) => this.update({ snapshot: toSnapshot(state) }));
    room.onDrop(() => this.update({ status: "reconnecting", message: "Connexion perdue, reconnexion…" }));
    room.onReconnect(() => {
      this.moveSeq = 0;
      this.update({ status: "connected", message: null, code: 0 });
      this.ping();
    });
    room.onLeave((code: number) => {
      if (this.room !== room) return;
      this.room = null;
      if (this.disposed) return;
      if (isFinalClose(code) || !this.persistent) {
        this.update({ status: "closed", code, message: describeClose(code) });
      } else {
        this.update({ status: "reconnecting", code, message: "Connexion perdue, reconnexion…" });
        this.scheduleRetry();
      }
    });
    room.onError((code: number, message?: string) => console.warn("Erreur de salle", code, message));

    this.update({ status: "connected", message: null, code: 0 });
    this.ping();
  }

  private ping = (): void => {
    if (this.pingTimer) clearTimeout(this.pingTimer);
    if (!this.room || this.disposed) return;
    this.room.send(ClientMessage.PING, { t: Date.now() });
    // Rafale au début pour converger vite, puis entretien.
    const delay = this.clock.sampleCount < 5 ? 400 : 5_000;
    this.pingTimer = setTimeout(this.ping, delay);
  };

  private scheduleRetry(): void {
    this.clearRetry();
    const delay = Math.min(10_000, 500 * 2 ** this.retryCount++);
    this.retryTimer = setTimeout(() => void this.open(), delay);
  }

  private clearRetry(): void {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
  }
}

/**
 * Cache des connexions partagé entre les pages : passer de /join à /controller réutilise
 * la même connexion, et le double montage de React en développement n'en ouvre pas deux.
 */
const cache = new Map<string, { connection: TournamentConnection; refs: number; releaseTimer: ReturnType<typeof setTimeout> | null }>();

export function acquireConnection(key: string, create: () => TournamentConnection): TournamentConnection {
  let entry = cache.get(key);
  if (!entry) {
    entry = { connection: create(), refs: 0, releaseTimer: null };
    cache.set(key, entry);
  }
  if (entry.releaseTimer) clearTimeout(entry.releaseTimer);
  entry.releaseTimer = null;
  entry.refs++;
  return entry.connection;
}

export function releaseConnection(key: string): void {
  const entry = cache.get(key);
  if (!entry) return;
  entry.refs--;
  if (entry.refs > 0) return;
  entry.releaseTimer = setTimeout(() => {
    if (entry.refs > 0) return;
    cache.delete(key);
    entry.connection.dispose();
  }, 1500);
}

/** Abandonne une connexion en échec pour pouvoir en ouvrir une nouvelle (autre pseudo, par exemple). */
export function discardConnection(key: string): void {
  const entry = cache.get(key);
  if (!entry) return;
  if (entry.releaseTimer) clearTimeout(entry.releaseTimer);
  cache.delete(key);
  entry.connection.dispose();
}
