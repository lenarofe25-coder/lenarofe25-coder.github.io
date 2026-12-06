import { DuelSim, PausableTimer, type DuelEvent } from "@wg/game-logic";
import {
  DUEL_HP,
  addHistory,
  DUEL_TIMING,
  duelPoints,
  duelSpawn,
  housePointsFrom,
  isHouseId,
  type DuelSpell,
  type DuelStage,
  type FxMessage,
} from "@wg/shared";
import { ProjectileState, type PlayerState, type TournamentState } from "./schema.ts";

/** Délai entre la dernière élimination et l'annonce du vainqueur (le temps de voir le sorcier tomber). */
const FINISH_DELAY_MS = 1400;

/**
 * Déroulé d'un Duel de sorciers : présentation de l'arène, des duellistes, compte à rebours,
 * combat (simulation autoritaire), vainqueur, points. Écrit le résultat dans l'état synchronisé.
 */
export class DuelGame {
  readonly timer = new PausableTimer();
  stage: DuelStage | "done" = "arena";
  private sim: DuelSim | null = null;
  private decidedAt = 0;
  /** Dernière direction de chaque joystick (reçue aussi pendant le compte à rebours). */
  private readonly inputs = new Map<string, { x: number; y: number }>();
  private pausedSince = 0;

  constructor(
    private readonly state: TournamentState,
    private readonly timeScale: number,
    private readonly fightMs: number,
    private readonly emitFx: (fx: FxMessage[]) => void,
  ) {}

  /** Place les duellistes et ouvre la présentation de l'arène. */
  start(now: number): void {
    const players = this.duellists();
    players.forEach((p, i) => {
      const spot = duelSpawn(i, players.length);
      p.x = spot.x;
      p.y = spot.y;
      p.aim = spot.aim;
      p.facing = Math.cos(spot.aim) < 0 ? -1 : 1;
      resetDuelFields(p);
    });
    this.state.projectiles.clear();
    this.state.winnerId = "";
    this.state.game = "duel";
    this.enter("arena", now);
  }

  get running(): boolean {
    return this.stage !== "done";
  }

  /** Appelé à chaque pas de simulation du serveur. Retourne vrai quand le duel est entièrement terminé. */
  tick(now: number): boolean {
    if (this.timer.paused) return false;
    if (this.stage === "fight" && this.sim) {
      if (!this.decidedAt) {
        this.syncFromSim(this.sim.step(now));
        if (this.sim.decided) {
          // Le duel est joué : le combat se fige (les sorts encore en vol s'évanouissent) le temps de voir tomber
          // le dernier adversaire. Personne ne peut plus être touché, en particulier le vainqueur.
          this.decidedAt = now;
          this.sim.projectiles.clear();
          this.state.projectiles.clear();
        }
      }
      if ((this.decidedAt && now - this.decidedAt >= FINISH_DELAY_MS) || this.timer.expired(now)) this.finishFight(now);
      return false;
    }
    if (this.timer.expired(now)) this.advance(now);
    return this.stage === "done";
  }

  /** Joystick : la direction est mémorisée pendant la présentation, appliquée pendant le combat. */
  setInput(playerId: string, x: number, y: number): void {
    this.inputs.set(playerId, { x, y });
    this.sim?.setInput(playerId, x, y);
  }

  cast(player: PlayerState, spell: DuelSpell, now: number): string | null {
    if (this.timer.paused) return "Le tournoi est en pause.";
    if (this.stage !== "fight" || !this.sim) return this.stage === "countdown" ? "Attends le signal du duel !" : "Le duel n'a pas encore commencé.";
    if (this.decidedAt) return "Le duel est terminé !";
    const result = this.sim.cast(player.id, spell, now);
    if (!result.ok) return result.reason;
    const d = this.sim.duelists.get(player.id)!;
    player.shieldUntil = d.shieldUntil;
    player.castUntil = d.cast ? d.castUntil : 0;
    player.cast = d.cast;
    return null;
  }

  /** L'hôte écourte une étape de présentation. */
  skip(now: number): boolean {
    if (this.stage === "arena" || this.stage === "roster" || this.stage === "victory" || this.stage === "scores") {
      this.advance(now);
      return true;
    }
    return false;
  }

  pause(now: number): void {
    this.timer.pause(now);
    this.pausedSince = now;
  }

  resume(now: number): void {
    const pausedFor = now - this.pausedSince;
    this.timer.resume(now);
    if (this.sim && pausedFor > 0) {
      this.sim.shift(pausedFor);
      if (this.decidedAt) this.decidedAt += pausedFor;
      for (const proj of this.state.projectiles.values()) proj.t0 += pausedFor;
      this.syncFromSim([]);
    }
  }

  /** Joueur retiré pendant le duel : il est éliminé. */
  forfeit(playerId: string): void {
    if (this.sim && this.stage === "fight") this.syncFromSim(this.sim.forfeit(playerId));
  }

  // ---------------------------------------------------------------- interne

  private duellists(): PlayerState[] {
    return [...this.state.players.values()].sort((a, b) => a.order - b.order);
  }

  private enter(stage: DuelStage | "done", now: number): void {
    this.stage = stage;
    this.state.stage = stage === "done" ? "" : stage;
    const ms: Record<DuelStage, number> = {
      arena: DUEL_TIMING.arenaMs * this.timeScale,
      roster: DUEL_TIMING.rosterMs * this.timeScale,
      countdown: DUEL_TIMING.countdownMs * this.timeScale,
      fight: this.fightMs,
      victory: DUEL_TIMING.victoryMs * this.timeScale,
      scores: DUEL_TIMING.scoresMs * this.timeScale,
    };
    if (stage === "done") this.timer.stop();
    else this.timer.start(Math.round(ms[stage]), now);
    this.state.stageMs = stage === "done" ? 0 : Math.round(ms[stage]);
    this.state.phaseEndsAt = this.timer.deadline;
  }

  private advance(now: number): void {
    switch (this.stage) {
      case "arena":
        return this.enter("roster", now);
      case "roster":
        return this.enter("countdown", now);
      case "countdown":
        this.sim = new DuelSim(
          this.duellists().map((p) => ({ id: p.id, x: p.x, y: p.y, aim: p.aim })),
          now,
        );
        for (const [id, dir] of this.inputs) this.sim.setInput(id, dir.x, dir.y);
        this.decidedAt = 0;
        return this.enter("fight", now);
      case "fight":
        return this.finishFight(now);
      case "victory":
        return this.enter("scores", now);
      case "scores":
        return this.enter("done", now);
    }
  }

  /** Fin du combat : classement, points individuels et points de maison. */
  private finishFight(now: number): void {
    if (!this.sim) return;
    if (!this.decidedAt) this.syncFromSim(this.sim.step(now));
    this.state.projectiles.clear();
    const ranking = this.sim.ranking();
    const n = ranking.length;
    const byHouse = new Map<string, number[]>();
    for (const r of ranking) {
      const p = this.state.players.get(r.id);
      if (!p) continue;
      p.place = r.place;
      p.gamePoints = duelPoints(r.place, n, r.kos);
      p.score += p.gamePoints;
      p.history = addHistory(p.history, "duel", p.gamePoints);
      p.summary = r.kos ? `${r.kos} sorcier${r.kos > 1 ? "s" : ""} mis hors combat` : r.place === 1 ? "Dernier debout" : "";
      p.cast = "";
      p.castUntil = 0;
      p.shieldUntil = 0;
      p.stunUntil = 0;
      if (isHouseId(p.house)) byHouse.set(p.house, [...(byHouse.get(p.house) ?? []), p.gamePoints]);
    }
    for (const [house, points] of byHouse) {
      this.state.housePoints.set(house, (this.state.housePoints.get(house) ?? 0) + housePointsFrom(points));
    }
    this.state.winnerId = ranking[0]?.id ?? "";
    if (ranking[0]) this.state.gameWinners.set("duel", ranking[0].id);
    this.state.round = (this.state.round + 1) % 256;
    this.sim = null;
    this.enter("victory", now);
  }

  /** Recopie la simulation dans l'état synchronisé et diffuse les effets ponctuels aux écrans. */
  private syncFromSim(events: DuelEvent[]): void {
    const sim = this.sim;
    if (!sim) return;
    for (const d of sim.duelists.values()) {
      const p = this.state.players.get(d.id);
      if (!p) continue;
      p.x = d.x;
      p.y = d.y;
      p.facing = d.facing;
      p.aim = d.aim;
      p.hp = d.hp;
      p.out = !d.alive;
      p.shieldUntil = d.shieldUntil;
      p.stunUntil = d.stunUntil;
      p.cast = d.cast;
      p.castUntil = d.cast ? d.castUntil : 0;
      p.hitSeq = d.hitSeq;
      p.kos = d.kos;
      p.damage = d.damageDealt;
      p.eliminatedBy = d.eliminatedBy;
    }
    const fx: FxMessage[] = [];
    const t = sim.time;
    for (const e of events) {
      switch (e.type) {
        case "fire": {
          const proj = new ProjectileState();
          proj.id = e.projectile.id;
          proj.spell = e.projectile.spell;
          proj.owner = e.projectile.owner;
          proj.x0 = e.projectile.x0;
          proj.y0 = e.projectile.y0;
          proj.vx = e.projectile.vx;
          proj.vy = e.projectile.vy;
          proj.t0 = e.projectile.t0;
          this.state.projectiles.set(String(proj.id), proj);
          break;
        }
        case "gone":
          this.state.projectiles.delete(String(e.id));
          break;
        case "hit":
          fx.push({ k: "hit", t, x: e.x, y: e.y, target: e.target, by: e.by, spell: e.spell, damage: e.damage });
          break;
        case "block":
          fx.push({ k: "block", t, x: e.x, y: e.y, target: e.target, by: e.by, spell: e.spell });
          break;
        case "clash":
          fx.push({ k: "clash", t, x: e.x, y: e.y, spells: e.spells });
          break;
        case "wall":
          fx.push({ k: "wall", t, x: e.x, y: e.y, spell: e.spell });
          break;
        case "boom":
          fx.push({ k: "boom", t, x: e.x, y: e.y, by: e.by });
          break;
        case "stun":
          fx.push({ k: "stun", t, target: e.target });
          break;
        case "ko":
          fx.push({ k: "ko", t, target: e.target, by: e.by });
          break;
      }
    }
    if (fx.length) this.emitFx(fx);
  }
}

/** Remet un sorcier à neuf pour un nouveau duel. */
export function resetDuelFields(p: PlayerState): void {
  p.hp = DUEL_HP;
  p.out = false;
  p.place = 0;
  p.gamePoints = 0;
  p.shieldUntil = 0;
  p.stunUntil = 0;
  p.castUntil = 0;
  p.cast = "";
  p.hitSeq = 0;
  p.kos = 0;
  p.damage = 0;
  p.eliminatedBy = "";
  p.lumos = false;
  p.levitateUntil = 0;
}

/** Vide l'état propre au duel (retour au salon ou nouveau tournoi). */
export function clearDuelState(state: TournamentState): void {
  state.projectiles.clear();
  state.winnerId = "";
}
