import { HOUSE_BATTLE, HOUSE_IDS, seededRandom, type HouseAction, type HouseId } from "@wg/shared";
import { assignPlaces, clamp, stick, type ActionResult, type ArenaFx, type ArenaSim, type GameRank } from "./arena.ts";

/**
 * Bataille des quatre maisons : les reliques apparaissent au centre, chaque sorcier les rapporte dans
 * le camp de sa maison. Stupéfix fait lâcher sa relique à l'adversaire le plus proche, Protego
 * protège un instant, Capturer vole une relique dans un camp adverse (en y restant un moment).
 * Les maisons sont classées à la moyenne de reliques par membre : une maison de un sorcier lutte à
 * armes égales avec une maison de cinq.
 */

export interface Warrior {
  id: string;
  house: HouseId;
  x: number;
  y: number;
  inputX: number;
  inputY: number;
  carrying: boolean;
  stunUntil: number;
  shieldUntil: number;
  readyAt: Record<HouseAction, number>;
  /** Capture en cours : camp visé et heure de fin (0 = aucune). */
  captureHouse: HouseId | "";
  captureEndsAt: number;
  deposits: number;
  steals: number;
  stuns: number;
  score: number;
}

export interface BattleRelic {
  id: number;
  x: number;
  y: number;
}

const STEP_MS = 20;

export class HouseBattleSim implements ArenaSim {
  readonly warriors = new Map<string, Warrior>();
  readonly relics = new Map<number, BattleRelic>();
  /** Reliques déposées dans chaque camp. */
  readonly bank: Record<HouseId, number> = { gryffindor: 0, slytherin: 0, ravenclaw: 0, hufflepuff: 0 };
  time: number;
  private readonly rand: () => number;
  private nextId = 1;
  private respawnAt: number[] = [];

  constructor(players: { id: string; house: HouseId }[], now: number, seed = 1) {
    this.time = now;
    this.rand = seededRandom(seed);
    const perHouse: Record<string, number> = {};
    for (const p of players) {
      const k = perHouse[p.house] ?? 0;
      perHouse[p.house] = k + 1;
      const base = HOUSE_BATTLE.bases[p.house];
      const a = (k / 5) * Math.PI * 2;
      this.warriors.set(p.id, {
        id: p.id,
        house: p.house,
        x: base.x + Math.cos(a) * 45 * Math.min(1, k),
        y: base.y + Math.sin(a) * 45 * Math.min(1, k),
        inputX: 0,
        inputY: 0,
        carrying: false,
        stunUntil: 0,
        shieldUntil: 0,
        readyAt: { attack: now, defend: now, capture: now },
        captureHouse: "",
        captureEndsAt: 0,
        deposits: 0,
        steals: 0,
        stuns: 0,
        score: 0,
      });
    }
    for (let i = 0; i < HOUSE_BATTLE.relicMax; i++) this.spawnRelic();
  }

  get finished(): boolean {
    return false;
  }

  /** Maisons qui ont au moins un sorcier dans la bataille. */
  activeHouses(): HouseId[] {
    const set = new Set([...this.warriors.values()].map((w) => w.house));
    return HOUSE_IDS.filter((h) => set.has(h));
  }

  members(house: HouseId): number {
    let n = 0;
    for (const w of this.warriors.values()) if (w.house === house) n++;
    return n;
  }

  /** Score de maison : reliques du camp, par membre. */
  houseAverage(house: HouseId): number {
    const n = this.members(house);
    return n ? this.bank[house] / n : 0;
  }

  setInput(id: string, x: number, y: number): void {
    const w = this.warriors.get(id);
    if (!w) return;
    const s = stick(x, y);
    w.inputX = s.x;
    w.inputY = s.y;
  }

  action(id: string, action: string, now: number): ActionResult {
    const w = this.warriors.get(id);
    if (!w) return { ok: false, reason: "Tu n'es pas dans la bataille." };
    if (action !== "attack" && action !== "defend" && action !== "capture") return { ok: false, reason: "Action inconnue." };
    this.step(now);
    if (now < w.stunUntil) return { ok: false, reason: "Tu es stupéfixé !" };
    if (now < w.readyAt[action]) return { ok: false, reason: "Pas encore rechargé." };

    if (action === "defend") {
      w.shieldUntil = now + HOUSE_BATTLE.shieldMs;
      w.readyAt.defend = now + HOUSE_BATTLE.shieldCooldownMs;
      this.pending.push({ k: "shield", id, x: w.x, y: w.y });
      return { ok: true };
    }

    if (action === "attack") {
      w.readyAt.attack = now + HOUSE_BATTLE.attackCooldownMs;
      let target: Warrior | null = null;
      let best: number = HOUSE_BATTLE.stunRange;
      for (const o of this.warriors.values()) {
        if (o.house === w.house || now < o.stunUntil) continue;
        const d = Math.hypot(o.x - w.x, o.y - w.y);
        if (d <= best) {
          best = d;
          target = o;
        }
      }
      if (!target) {
        this.pending.push({ k: "miss", id, x: w.x, y: w.y });
        return { ok: true };
      }
      if (now < target.shieldUntil) {
        this.pending.push({ k: "blocked", id: target.id, by: id, x: target.x, y: target.y });
        return { ok: true };
      }
      target.stunUntil = now + HOUSE_BATTLE.stunMs;
      target.captureHouse = "";
      target.captureEndsAt = 0;
      if (target.carrying) {
        target.carrying = false;
        this.dropRelic(target.x, target.y);
      }
      w.stuns++;
      w.score += HOUSE_BATTLE.stunPoints;
      this.pending.push({ k: "stun", id: target.id, by: id, x: target.x, y: target.y });
      return { ok: true };
    }

    // Capture : debout dans un camp adverse qui a des reliques, les mains libres.
    if (w.carrying) return { ok: false, reason: "Tu portes déjà une relique : rapporte-la !" };
    const enemy = HOUSE_IDS.find((h) => h !== w.house && this.inBase(w, h));
    if (!enemy) return { ok: false, reason: "Approche-toi d'un camp adverse pour capturer." };
    if (this.bank[enemy] <= 0) return { ok: false, reason: "Ce camp n'a aucune relique." };
    w.readyAt.capture = now + HOUSE_BATTLE.captureCooldownMs;
    w.captureHouse = enemy;
    w.captureEndsAt = now + HOUSE_BATTLE.captureMs;
    this.pending.push({ k: "capture", id, x: w.x, y: w.y });
    return { ok: true };
  }

  private pending: ArenaFx[] = [];

  private inBase(p: { x: number; y: number }, house: HouseId): boolean {
    const b = HOUSE_BATTLE.bases[house];
    return Math.hypot(p.x - b.x, p.y - b.y) <= HOUSE_BATTLE.baseRadius;
  }

  step(now: number): ArenaFx[] {
    const f = HOUSE_BATTLE.floor;
    while (this.time < now) {
      const t = Math.min(now, this.time + STEP_MS);
      const dt = (t - this.time) / 1000;
      this.time = t;
      for (const w of this.warriors.values()) {
        if (t >= w.stunUntil) {
          const speed = HOUSE_BATTLE.speed * (w.carrying ? HOUSE_BATTLE.carrySpeed : 1);
          w.x = clamp(w.x + w.inputX * speed * dt, f.minX, f.maxX);
          w.y = clamp(w.y + w.inputY * speed * dt, f.minY, f.maxY);
        }
        if (w.captureEndsAt) {
          const house = w.captureHouse as HouseId;
          if (!this.inBase(w, house) || t < w.stunUntil) {
            w.captureHouse = "";
            w.captureEndsAt = 0;
          } else if (t >= w.captureEndsAt) {
            w.captureHouse = "";
            w.captureEndsAt = 0;
            if (this.bank[house] > 0 && !w.carrying) {
              this.bank[house]--;
              w.carrying = true;
              w.steals++;
              w.score += HOUSE_BATTLE.stealPoints;
              this.pending.push({ k: "steal", id: w.id, x: w.x, y: w.y });
            }
          }
        }
        if (t < w.stunUntil) continue;
        if (!w.carrying) {
          for (const r of this.relics.values()) {
            if (Math.hypot(r.x - w.x, r.y - w.y) <= HOUSE_BATTLE.relicRadius + HOUSE_BATTLE.wizardRadius) {
              this.relics.delete(r.id);
              w.carrying = true;
              this.respawnAt.push(t + HOUSE_BATTLE.relicRespawnMs);
              this.pending.push({ k: "pick", id: w.id, x: r.x, y: r.y });
              break;
            }
          }
        } else if (this.inBase(w, w.house)) {
          w.carrying = false;
          this.bank[w.house]++;
          w.deposits++;
          w.score += HOUSE_BATTLE.depositPoints;
          this.pending.push({ k: "deposit", id: w.id, x: w.x, y: w.y });
        }
      }
      if (this.respawnAt.length) {
        const due = this.respawnAt.filter((at) => t >= at).length;
        this.respawnAt = this.respawnAt.filter((at) => t < at);
        for (let i = 0; i < due; i++) this.spawnRelic();
      }
    }
    const out = this.pending;
    this.pending = [];
    return out;
  }

  private spawnRelic(): void {
    if (this.relics.size >= HOUSE_BATTLE.relicMax) return;
    const a = this.rand() * Math.PI * 2;
    const r = Math.sqrt(this.rand()) * HOUSE_BATTLE.relicZone;
    const id = this.nextId++;
    this.relics.set(id, { id, x: HOUSE_BATTLE.center.x + Math.cos(a) * r * 1.4, y: HOUSE_BATTLE.center.y + Math.sin(a) * r * 0.75 });
  }

  /** Relique lâchée : elle reste au sol, ramassable par tous. */
  private dropRelic(x: number, y: number): void {
    const id = this.nextId++;
    const f = HOUSE_BATTLE.floor;
    this.relics.set(id, { id, x: clamp(x, f.minX, f.maxX), y: clamp(y, f.minY, f.maxY) });
    // Le nombre total au sol peut dépasser le plafond : on retire une réapparition prévue.
    if (this.respawnAt.length) this.respawnAt.shift();
  }

  shift(ms: number): void {
    this.time += ms;
    this.respawnAt = this.respawnAt.map((at) => at + ms);
    for (const w of this.warriors.values()) {
      if (w.stunUntil) w.stunUntil += ms;
      if (w.shieldUntil) w.shieldUntil += ms;
      if (w.captureEndsAt) w.captureEndsAt += ms;
      for (const k of ["attack", "defend", "capture"] as const) w.readyAt[k] += ms;
    }
  }

  forfeit(id: string): void {
    const w = this.warriors.get(id);
    if (w?.carrying) this.dropRelic(w.x, w.y);
    this.warriors.delete(id);
  }

  /** Classement des maisons présentes (moyenne par membre), égalités partagées. */
  houseRanking(): { house: HouseId; place: number; average: number; bank: number }[] {
    const list = this.activeHouses()
      .map((house) => ({ house, average: this.houseAverage(house), bank: this.bank[house] }))
      .sort((a, b) => b.average - a.average);
    const places = assignPlaces(list, (a, b) => Math.abs(a.average - b.average) < 1e-9);
    return list.map((h, i) => ({ ...h, place: places[i]! }));
  }

  ranking(): GameRank[] {
    const houses = new Map(this.houseRanking().map((h) => [h.house, h]));
    const rows = [...this.warriors.values()].map((w) => {
      const h = houses.get(w.house)!;
      const points = HOUSE_BATTLE.housePlacePoints[Math.min(3, h.place - 1)]! + w.score;
      const summary = `${w.deposits} relique${w.deposits > 1 ? "s" : ""} rapportée${w.deposits > 1 ? "s" : ""} · ${w.steals} vol${w.steals > 1 ? "s" : ""} · ${w.stuns} Stupéfix`;
      return { w, points, summary };
    });
    rows.sort((a, b) => b.points - a.points);
    const places = assignPlaces(rows, (a, b) => a.points === b.points);
    return rows.map((r, i) => ({ id: r.w.id, place: places[i]!, points: r.points, summary: r.summary }));
  }
}
