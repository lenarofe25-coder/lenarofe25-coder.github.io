import {
  POTION_EVENTS,
  POTION_RULES,
  isIngredient,
  makeRecipe,
  placementPoints,
  seededRandom,
  type PotionEvent,
  type PotionRecipe,
} from "@wg/shared";
import { assignPlaces, type ActionResult, type ArenaFx, type ArenaSim, type GameRank } from "./arena.ts";

/**
 * Cours de potions : chaque sorcier suit sa propre recette secrète, étape par étape (ingrédients
 * dans l'ordre, remuer, chauffer puis s'arrêter dans la bonne zone). Une erreur fait exploser le
 * chaudron ; une réussite rapporte une potion, puis une nouvelle recette arrive.
 */

export interface Brewer {
  id: string;
  recipe: PotionRecipe;
  /** Incrémenté à chaque nouvelle recette (le serveur la renvoie alors au joueur). */
  recipeSeq: number;
  step: number;
  stirs: number;
  heating: boolean;
  heat: number;
  potions: number;
  fails: number;
  lastSuccessAt: number;
  restUntil: number;
  status: "brewing" | "done" | "fail";
  /** Change à chaque potion réussie ou ratée (animation). */
  resultSeq: number;
}

const STEP_MS = 50;

export class PotionSim implements ArenaSim {
  readonly brewers = new Map<string, Brewer>();
  time: number;
  event: PotionEvent | "" = "";
  eventUntil = 0;
  /** Graine de l'ordre des ingrédients sur les manettes (0 = ordre normal). */
  shelfSeed = 0;
  private nextEventAt: number;
  private readonly rand: () => number;

  constructor(ids: string[], now: number, seed = 1) {
    this.time = now;
    this.rand = seededRandom(seed);
    this.nextEventAt = now + POTION_RULES.eventEveryMs;
    for (const id of ids) {
      this.brewers.set(id, {
        id,
        recipe: makeRecipe(this.rand, 0),
        recipeSeq: 1,
        step: 0,
        stirs: 0,
        heating: false,
        heat: 0,
        potions: 0,
        fails: 0,
        lastSuccessAt: 0,
        restUntil: 0,
        status: "brewing",
        resultSeq: 0,
      });
    }
  }

  get finished(): boolean {
    return false;
  }

  setInput(): void {
    // Pas de déplacement pendant le cours.
  }

  action(id: string, action: string, now: number): ActionResult {
    const b = this.brewers.get(id);
    if (!b) return { ok: false, reason: "Tu n'as pas de chaudron." };
    this.step(now);
    if (now < b.restUntil) return { ok: false, reason: "Ton chaudron se vide, recette suivante dans un instant…" };
    const step = b.recipe.steps[b.step];
    if (!step) return { ok: false, reason: "Recette terminée." };
    const fx: ArenaFx[] = [];

    if (action === "stop") {
      if (!b.heating) return { ok: false, reason: "Le chaudron ne chauffe pas." };
      b.heating = false;
      if (step.k === "heat" && b.heat >= step.min && b.heat <= step.max) this.advance(b, now, fx);
      else this.fail(b, now, fx);
      return { ok: true };
    }
    if (b.heating) {
      // Toucher à autre chose pendant la chauffe gâche la potion.
      this.fail(b, now, fx);
      return { ok: true };
    }
    if (action === "heat") {
      if (step.k !== "heat") this.fail(b, now, fx);
      else {
        b.heating = true;
        b.heat = 0;
      }
      return { ok: true };
    }
    if (action === "stir") {
      if (step.k !== "stir") this.fail(b, now, fx);
      else {
        b.stirs++;
        if (b.stirs >= step.n) this.advance(b, now, fx);
      }
      return { ok: true };
    }
    if (action.startsWith("add:")) {
      const ing = action.slice(4);
      if (!isIngredient(ing)) return { ok: false, reason: "Ingrédient inconnu." };
      if (step.k === "add" && step.ing === ing) this.advance(b, now, fx);
      else this.fail(b, now, fx);
      return { ok: true };
    }
    return { ok: false, reason: "Action inconnue." };
  }

  /** Effets des actions, relevés au pas suivant. */
  private pending: ArenaFx[] = [];

  step(now: number): ArenaFx[] {
    while (this.time < now) {
      const t = Math.min(now, this.time + STEP_MS);
      const dt = (t - this.time) / 1000;
      const rate = POTION_RULES.heatRate * (this.event === "fire" && t < this.eventUntil ? POTION_RULES.fireRate : 1);
      for (const b of this.brewers.values()) {
        if (b.heating) {
          b.heat += rate * dt;
          if (b.heat >= 1) {
            b.heat = 1;
            b.heating = false;
            this.fail(b, t, this.pending);
          }
        }
        if (b.restUntil && t >= b.restUntil) {
          b.restUntil = 0;
          b.status = "brewing";
          b.recipe = makeRecipe(this.rand, b.potions);
          b.recipeSeq++;
          b.step = 0;
          b.stirs = 0;
          b.heat = 0;
        }
      }
      if (this.event && t >= this.eventUntil) {
        this.event = "";
        this.shelfSeed = 0;
      }
      if (t >= this.nextEventAt) {
        this.event = POTION_EVENTS[Math.floor(this.rand() * POTION_EVENTS.length)]!;
        this.eventUntil = t + POTION_RULES.eventMs;
        this.nextEventAt = t + POTION_RULES.eventEveryMs;
        this.shelfSeed = this.event === "peeves" ? 1 + Math.floor(this.rand() * 1e9) : 0;
        this.pending.push({ k: "event", id: this.event });
      }
      this.time = t;
    }
    const out = this.pending;
    this.pending = [];
    return out;
  }

  shift(ms: number): void {
    this.time += ms;
    this.nextEventAt += ms;
    if (this.eventUntil) this.eventUntil += ms;
    for (const b of this.brewers.values()) {
      if (b.restUntil) b.restUntil += ms;
      if (b.lastSuccessAt) b.lastSuccessAt += ms;
    }
  }

  forfeit(id: string): void {
    this.brewers.delete(id);
  }

  ranking(): GameRank[] {
    const n = this.brewers.size;
    const list = [...this.brewers.values()].sort(
      (a, b) => b.potions - a.potions || a.fails - b.fails || (a.lastSuccessAt || Infinity) - (b.lastSuccessAt || Infinity),
    );
    const places = assignPlaces(list, (a, b) => a.potions === b.potions && a.fails === b.fails && a.lastSuccessAt === b.lastSuccessAt);
    return list.map((b, i) => ({
      id: b.id,
      place: places[i]!,
      points: placementPoints(places[i]!, n) + b.potions * POTION_RULES.bonusPerPotion,
      summary: `${b.potions} potion${b.potions > 1 ? "s" : ""} réussie${b.potions > 1 ? "s" : ""} · ${b.fails} raté${b.fails > 1 ? "es" : "e"}`,
    }));
  }

  private advance(b: Brewer, now: number, fx: ArenaFx[]): void {
    b.step++;
    b.stirs = 0;
    b.heat = b.recipe.steps[b.step - 1]?.k === "heat" ? b.heat : 0;
    if (b.step >= b.recipe.steps.length) {
      const double = this.event === "snape" && now < this.eventUntil;
      b.potions += double ? 2 : 1;
      b.lastSuccessAt = now;
      b.status = "done";
      b.resultSeq++;
      b.restUntil = now + POTION_RULES.restMs;
      fx.push({ k: "brew", id: b.id, v: double ? 2 : 1 });
    }
    if (fx !== this.pending) this.pending.push(...fx.splice(0));
  }

  private fail(b: Brewer, now: number, fx: ArenaFx[]): void {
    b.fails++;
    b.heating = false;
    b.status = "fail";
    b.resultSeq++;
    b.restUntil = now + POTION_RULES.restMs;
    fx.push({ k: "boom", id: b.id });
    if (fx !== this.pending) this.pending.push(...fx.splice(0));
  }
}
