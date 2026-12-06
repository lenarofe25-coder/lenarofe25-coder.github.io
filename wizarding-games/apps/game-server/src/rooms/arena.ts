import {
  HouseBattleSim,
  MazeSim,
  PausableTimer,
  PotionSim,
  SnitchSim,
  type ArenaFx,
  type ArenaSim,
} from "@wg/game-logic";
import {
  GAME_TIMING,
  HOUSE_IDS,
  PLAY_MS,
  addHistory,
  housePointsFrom,
  isHouseId,
  type ArenaGame,
  type FxMessage,
  type GameStage,
  type HouseId,
  type SecretMessage,
} from "@wg/shared";
import { EntityState, type PlayerState, type TournamentState } from "./schema.ts";

/**
 * Déroulé commun des épreuves 2 à 5 : présentation, compte à rebours, jeu (simulation autoritaire),
 * résultats. Recopie la simulation dans l'état synchronisé (rien de secret) et envoie à chaque
 * joueur, et à lui seul, ses informations privées (recette de potion).
 */
export class ArenaGameRunner {
  readonly timer = new PausableTimer();
  stage: GameStage | "done" = "intro";
  private readonly sim: ArenaSim;
  private pausedSince = 0;
  private lastLayoutSeq = -1;
  private readonly sentRecipe = new Map<string, number>();

  constructor(
    readonly game: ArenaGame,
    private readonly state: TournamentState,
    private readonly timeScale: number,
    private readonly playMs: number,
    private readonly emitFx: (fx: FxMessage[]) => void,
    private readonly sendSecret: (playerId: string, secret: SecretMessage) => void,
    now: number,
    seed = Math.floor(Math.random() * 2 ** 31),
  ) {
    const players = [...state.players.values()].sort((a, b) => a.order - b.order);
    const ids = players.map((p) => p.id);
    switch (game) {
      case "snitch":
        this.sim = new SnitchSim(ids, now, seed);
        break;
      case "potions":
        this.sim = new PotionSim(ids, now, seed);
        break;
      case "maze":
        this.sim = new MazeSim(ids, now, seed);
        break;
      case "houses":
        this.sim = new HouseBattleSim(
          players.map((p) => ({ id: p.id, house: (isHouseId(p.house) ? p.house : "gryffindor") as HouseId })),
          now,
          seed,
        );
        break;
    }
    for (const p of players) resetArenaFields(p);
    state.entities.clear();
    state.projectiles.clear();
    state.layout = "";
    state.event = "";
    state.eventUntil = 0;
    state.shelf = 0;
    state.bank.clear();
    if (game === "houses") for (const h of (this.sim as HouseBattleSim).activeHouses()) state.bank.set(h, 0);
    state.winnerId = "";
    state.game = game;
    state.nextGame = "";
    this.sync([]);
    this.enter("intro", now);
  }

  get running(): boolean {
    return this.stage !== "done";
  }

  /** Retourne vrai quand l'épreuve est entièrement terminée (résultats compris). */
  tick(now: number): boolean {
    if (this.timer.paused) return false;
    if (this.stage === "play") {
      this.sync(this.sim.step(now));
      if (this.sim.finished || this.timer.expired(now)) this.finish(now);
      return false;
    }
    if (this.timer.expired(now)) this.advance(now);
    return this.stage === "done";
  }

  setInput(playerId: string, x: number, y: number): void {
    this.sim.setInput(playerId, x, y);
  }

  /** Action d'un joueur ; retourne la raison d'un refus, ou null. */
  action(playerId: string, action: string, now: number): string | null {
    if (this.timer.paused) return "Le tournoi est en pause.";
    if (this.stage !== "play") return this.stage === "countdown" ? "Attends le signal !" : this.stage === "results" ? "L'épreuve est terminée." : "L'épreuve n'a pas encore commencé.";
    const result = this.sim.action(playerId, action, now);
    if (!result.ok) return result.reason;
    this.sync(this.sim.step(now));
    return null;
  }

  skip(now: number): boolean {
    if (this.stage === "intro" || this.stage === "results") {
      this.advance(now);
      return true;
    }
    return false;
  }

  pause(now: number): void {
    if (this.stage === "play") this.sync(this.sim.step(now));
    this.timer.pause(now);
    this.pausedSince = now;
  }

  resume(now: number): void {
    const pausedFor = now - this.pausedSince;
    this.timer.resume(now);
    if (this.stage === "play" && pausedFor > 0) {
      this.sim.shift(pausedFor);
      if (this.state.eventUntil) this.state.eventUntil += pausedFor;
      this.sync([]);
    }
  }

  forfeit(playerId: string): void {
    this.sim.forfeit(playerId);
    this.state.entities.delete(`p:${playerId}`);
  }

  /** Renvoie au joueur ses informations privées (après une reconnexion). */
  resendSecret(playerId: string): void {
    this.sentRecipe.delete(playerId);
    this.syncSecrets();
  }

  // ---------------------------------------------------------------- interne

  private enter(stage: GameStage | "done", now: number): void {
    this.stage = stage;
    this.state.stage = stage === "done" ? "" : stage;
    const ms: Record<GameStage, number> = {
      intro: GAME_TIMING.introMs * this.timeScale,
      countdown: GAME_TIMING.countdownMs * this.timeScale,
      play: this.playMs,
      results: GAME_TIMING.resultsMs * this.timeScale,
    };
    if (stage === "done") this.timer.stop();
    else this.timer.start(Math.round(ms[stage]), now);
    this.state.stageMs = stage === "done" ? 0 : Math.round(ms[stage]);
    this.state.phaseEndsAt = this.timer.deadline;
  }

  private advance(now: number): void {
    switch (this.stage) {
      case "intro":
        return this.enter("countdown", now);
      case "countdown": {
        // La simulation a été créée à l'ouverture : ses horloges repartent maintenant.
        const sim = this.sim as ArenaSim & { time: number };
        this.sim.shift(now - sim.time);
        this.enter("play", now);
        this.sync([]);
        return;
      }
      case "play":
        return this.finish(now);
      case "results":
        return this.enter("done", now);
    }
  }

  private finish(now: number): void {
    this.sync(this.sim.step(now));
    const ranking = this.sim.ranking();
    const byHouse = new Map<string, number[]>();
    for (const r of ranking) {
      const p = this.state.players.get(r.id);
      if (!p) continue;
      p.place = r.place;
      p.gamePoints = r.points;
      p.score += r.points;
      p.summary = r.summary;
      p.history = addHistory(p.history, this.game, r.points);
      p.vx = 0;
      p.vy = 0;
      if (isHouseId(p.house)) byHouse.set(p.house, [...(byHouse.get(p.house) ?? []), r.points]);
    }
    // Points de maison : moyenne des membres, pour qu'une petite maison lutte à armes égales.
    for (const [house, points] of byHouse) {
      this.state.housePoints.set(house, (this.state.housePoints.get(house) ?? 0) + housePointsFrom(points));
    }
    const winner = ranking.find((r) => r.place === 1);
    this.state.winnerId = winner?.id ?? "";
    if (winner) this.state.gameWinners.set(this.game, winner.id);
    this.state.round = (this.state.round + 1) % 256;
    this.state.event = "";
    this.state.eventUntil = 0;
    this.state.shelf = 0;
    this.enter("results", now);
  }

  /** Recopie la simulation dans l'état synchronisé et diffuse les effets aux écrans. */
  private sync(fx: ArenaFx[]): void {
    switch (this.game) {
      case "snitch":
        this.syncSnitch(this.sim as SnitchSim);
        break;
      case "potions":
        this.syncPotions(this.sim as PotionSim);
        break;
      case "maze":
        this.syncMaze(this.sim as MazeSim);
        break;
      case "houses":
        this.syncHouses(this.sim as HouseBattleSim);
        break;
    }
    if (fx.length) {
      const t = (this.sim as ArenaSim & { time: number }).time;
      this.emitFx(fx.map((f) => ({ k: "arena", t, e: f.k, x: f.x, y: f.y, id: f.id, by: f.by, v: f.v })));
    }
  }

  private entity(key: string, kind: string): EntityState {
    let e = this.state.entities.get(key);
    if (!e) {
      e = new EntityState();
      e.id = key;
      e.kind = kind;
      this.state.entities.set(key, e);
    }
    return e;
  }

  /** Retire les objets disparus de la scène. */
  private prune(keep: Set<string>): void {
    for (const key of [...this.state.entities.keys()]) if (!keep.has(key)) this.state.entities.delete(key);
  }

  private syncSnitch(sim: SnitchSim): void {
    const t = sim.time;
    for (const r of sim.riders.values()) {
      const p = this.state.players.get(r.id);
      if (!p) continue;
      p.x = r.x;
      p.y = r.y;
      p.vx = r.vx;
      p.vy = r.vy;
      if (Math.abs(r.vx) > 20) p.facing = r.vx < 0 ? -1 : 1;
      p.progress = r.hoops;
      p.stat = r.orbs;
      p.status = r.snitch ? "snitch" : "";
      p.finishedAt = r.finishedAt;
      p.boostUntil = Math.max(r.boostUntil, r.burstUntil);
      p.stunUntil = r.stunUntil;
      p.shieldUntil = r.guardUntil;
      p.actionAt = r.rollUntil;
      p.readyA = r.readyAt.boost;
      p.readyB = r.readyAt.brake;
      p.readyC = r.readyAt.roll;
      p.hitSeq = r.hitSeq;
    }
    const keep = new Set<string>();
    for (const b of sim.bludgers) {
      const e = this.entity(`b${b.id}`, "bludger");
      e.x = b.x;
      e.y = b.y;
      e.vx = b.vx;
      e.vy = b.vy;
      e.t0 = t;
      keep.add(e.id);
    }
    for (const o of sim.orbs) {
      const e = this.entity(`o${o.id}`, "orb");
      e.x = o.x;
      e.y = o.y;
      keep.add(e.id);
    }
    const s = sim.snitch;
    const e = this.entity("snitch", "snitch");
    e.x = s.x;
    e.y = s.y;
    e.vx = s.vx;
    e.vy = s.vy;
    e.t0 = t;
    e.active = s.active;
    e.owner = s.caughtBy;
    keep.add("snitch");
    this.prune(keep);
  }

  private syncPotions(sim: PotionSim): void {
    for (const b of sim.brewers.values()) {
      const p = this.state.players.get(b.id);
      if (!p) continue;
      p.progress = b.potions;
      p.stat = b.fails;
      p.stat2 = b.step;
      p.goal = b.recipe.steps.length;
      p.meter = b.heat;
      p.carry = b.heating;
      p.status = b.status;
      p.hitSeq = b.resultSeq;
      p.actionAt = b.restUntil;
      // Couleur de la potion en cours : visible dans le chaudron, sans révéler la recette.
      p.stat2 = b.step;
      p.readyA = b.recipe.potion;
    }
    this.state.event = sim.event;
    this.state.eventUntil = sim.event ? sim.eventUntil : 0;
    this.state.shelf = sim.shelfSeed;
    this.syncSecrets();
  }

  private syncSecrets(): void {
    if (this.game !== "potions") return;
    const sim = this.sim as PotionSim;
    for (const b of sim.brewers.values()) {
      if (this.sentRecipe.get(b.id) === b.recipeSeq) continue;
      this.sentRecipe.set(b.id, b.recipeSeq);
      this.sendSecret(b.id, { game: "potions", seq: b.recipeSeq, recipe: b.recipe });
    }
  }

  private syncMaze(sim: MazeSim): void {
    if (sim.layoutSeq !== this.lastLayoutSeq) {
      this.lastLayoutSeq = sim.layoutSeq;
      this.state.layout = JSON.stringify(sim.layout());
    }
    for (const e of sim.explorers.values()) {
      const p = this.state.players.get(e.id);
      if (!p) continue;
      p.x = e.x;
      p.y = e.y;
      p.vx = e.tx >= 0 ? e.tx - e.x : 0;
      p.vy = e.tx >= 0 ? e.ty - e.y : 0;
      if (p.vx) p.facing = p.vx < 0 ? -1 : 1;
      p.progress = e.relics;
      p.stat = e.visited.size;
      p.stat2 = e.caught;
      p.finishedAt = e.escapedAt;
      p.stunUntil = e.frozenUntil;
      p.shieldUntil = e.guardUntil;
      p.boostUntil = e.boostUntil;
      p.readyA = e.revelioAt;
    }
    const keep = new Set<string>();
    for (const item of sim.items.values()) {
      const e = this.entity(`i${item.id}`, item.kind);
      const c = sim.xy(item.cell);
      e.x = c.x;
      e.y = c.y;
      keep.add(e.id);
    }
    for (const c of sim.creatures) {
      const e = this.entity(`c${c.id}`, "creature");
      e.x = c.x;
      e.y = c.y;
      e.vx = c.tx >= 0 ? c.tx - c.x : 0;
      e.vy = c.tx >= 0 ? c.ty - c.y : 0;
      e.t0 = sim.time;
      e.active = sim.time >= c.frozenUntil;
      keep.add(e.id);
    }
    this.prune(keep);
  }

  private syncHouses(sim: HouseBattleSim): void {
    for (const w of sim.warriors.values()) {
      const p = this.state.players.get(w.id);
      if (!p) continue;
      p.x = w.x;
      p.y = w.y;
      p.vx = w.inputX;
      p.vy = w.inputY;
      if (Math.abs(w.inputX) > 0.1) p.facing = w.inputX < 0 ? -1 : 1;
      p.carry = w.carrying;
      p.stunUntil = w.stunUntil;
      p.shieldUntil = w.shieldUntil;
      p.status = w.captureHouse;
      p.actionAt = w.captureEndsAt;
      p.readyA = w.readyAt.attack;
      p.readyB = w.readyAt.defend;
      p.readyC = w.readyAt.capture;
      p.progress = w.deposits;
      p.stat = w.steals;
      p.stat2 = w.stuns;
    }
    for (const h of HOUSE_IDS) if (this.state.bank.has(h) && this.state.bank.get(h) !== sim.bank[h]) this.state.bank.set(h, sim.bank[h]);
    const keep = new Set<string>();
    for (const r of sim.relics.values()) {
      const e = this.entity(`r${r.id}`, "relic");
      e.x = r.x;
      e.y = r.y;
      keep.add(e.id);
    }
    this.prune(keep);
  }
}

/** Remet à zéro les champs d'épreuve d'un sorcier (avant une épreuve). */
export function resetArenaFields(p: PlayerState): void {
  p.vx = 0;
  p.vy = 0;
  p.progress = 0;
  p.stat = 0;
  p.stat2 = 0;
  p.goal = 0;
  p.meter = 0;
  p.finishedAt = 0;
  p.boostUntil = 0;
  p.actionAt = 0;
  p.readyA = 0;
  p.readyB = 0;
  p.readyC = 0;
  p.status = "";
  p.carry = false;
  p.place = 0;
  p.gamePoints = 0;
  p.summary = "";
  p.stunUntil = 0;
  p.shieldUntil = 0;
  p.hitSeq = 0;
}

/** Vide l'état propre aux épreuves 2 à 5. */
export function clearArenaState(state: TournamentState): void {
  state.entities.clear();
  state.layout = "";
  state.event = "";
  state.eventUntil = 0;
  state.shelf = 0;
  state.bank.clear();
}

/** Durée de jeu d'une épreuve. */
export function playMsFor(game: ArenaGame, playScale: number): number {
  return Math.round(PLAY_MS[game] * playScale);
}
