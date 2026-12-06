import { SNITCH, SNITCH_TOTAL_HOOPS, hoopAt, placementPoints, seededRandom, type SnitchAction } from "@wg/shared";
import { assignPlaces, clamp, stick, type ActionResult, type ArenaFx, type ArenaSim, type GameRank } from "./arena.ts";

/**
 * Course du Vif d'or : chaque sorcier pilote son balai (inertie, accélération, freinage, tonneau),
 * franchit les anneaux dans l'ordre pendant trois tours, évite les Cognards et peut attraper le Vif d'or.
 */

export interface Rider {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  inputX: number;
  inputY: number;
  /** Anneaux franchis (tous tours confondus). */
  hoops: number;
  finishedAt: number;
  boostUntil: number;
  burstUntil: number;
  stunUntil: number;
  rollUntil: number;
  rollX: number;
  rollY: number;
  guardUntil: number;
  readyAt: Record<SnitchAction, number>;
  orbs: number;
  snitch: boolean;
  hitSeq: number;
  immune: Map<number, number>;
}

export interface Bludger {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}
export interface Orb {
  id: number;
  x: number;
  y: number;
}
export interface Snitch {
  x: number;
  y: number;
  vx: number;
  vy: number;
  active: boolean;
  caughtBy: string;
  tx: number;
  ty: number;
  retargetAt: number;
}

const STEP_MS = 16;

export class SnitchSim implements ArenaSim {
  readonly riders = new Map<string, Rider>();
  readonly bludgers: Bludger[] = [];
  readonly orbs: Orb[] = [];
  readonly snitch: Snitch;
  time: number;
  readonly startAt: number;
  private readonly rand: () => number;
  private nextId = 1;
  /** Heures de réapparition des fioles. */
  private orbTimers: number[] = [];

  constructor(ids: string[], now: number, seed = 1) {
    this.time = now;
    this.startAt = now;
    this.rand = seededRandom(seed);
    ids.forEach((id, i) => {
      const spot = riderSpawn(i, ids.length);
      this.riders.set(id, {
        id,
        x: spot.x,
        y: spot.y,
        vx: 0,
        vy: 0,
        inputX: 0,
        inputY: 0,
        hoops: 0,
        finishedAt: 0,
        boostUntil: 0,
        burstUntil: 0,
        stunUntil: 0,
        rollUntil: 0,
        rollX: 0,
        rollY: 0,
        guardUntil: 0,
        readyAt: { boost: now, brake: now, roll: now },
        orbs: 0,
        snitch: false,
        hitSeq: 0,
        immune: new Map(),
      });
    });
    const count = Math.min(5, 2 + Math.floor(ids.length / 4));
    for (let i = 0; i < count; i++) {
      const a = this.rand() * Math.PI * 2;
      const corner = i % 4;
      this.bludgers.push({
        id: this.nextId++,
        x: corner % 2 ? 1350 : 250,
        y: corner < 2 ? 460 : 720,
        vx: Math.cos(a) * SNITCH.bludgerSpeed,
        vy: Math.sin(a) * SNITCH.bludgerSpeed,
      });
    }
    for (let i = 0; i < SNITCH.orbMax; i++) this.spawnOrb();
    this.snitch = { x: 800, y: 300, vx: 0, vy: 0, active: false, caughtBy: "", tx: 800, ty: 400, retargetAt: 0 };
  }

  get finished(): boolean {
    return [...this.riders.values()].every((r) => r.finishedAt > 0);
  }

  setInput(id: string, x: number, y: number): void {
    const r = this.riders.get(id);
    if (!r) return;
    const s = stick(x, y);
    r.inputX = s.x;
    r.inputY = s.y;
  }

  action(id: string, action: string, now: number): ActionResult {
    const r = this.riders.get(id);
    if (!r) return { ok: false, reason: "Tu ne participes pas à cette course." };
    if (action !== "boost" && action !== "brake" && action !== "roll") return { ok: false, reason: "Action inconnue." };
    if (now < r.stunUntil) return { ok: false, reason: "Ton balai cale après le Cognard !" };
    if (now < r.readyAt[action]) return { ok: false, reason: "Encore un instant…" };
    if (action === "boost") {
      r.boostUntil = now + SNITCH.boostMs;
      r.readyAt.boost = now + SNITCH.boostCooldownMs;
    } else if (action === "brake") {
      r.vx *= 0.2;
      r.vy *= 0.2;
      r.boostUntil = 0;
      r.readyAt.brake = now + SNITCH.brakeCooldownMs;
    } else {
      // Tonneau : brève esquive dans la direction visée (ou de vol), insensible aux Cognards.
      let dx = r.inputX;
      let dy = r.inputY;
      if (Math.hypot(dx, dy) < 0.2) {
        dx = r.vx;
        dy = r.vy;
      }
      const len = Math.hypot(dx, dy) || 1;
      r.rollX = dx / len;
      r.rollY = dy / len;
      r.rollUntil = now + SNITCH.rollMs;
      r.guardUntil = now + SNITCH.rollMs + SNITCH.rollGuardMs;
      r.readyAt.roll = now + SNITCH.rollCooldownMs;
    }
    return { ok: true };
  }

  step(now: number): ArenaFx[] {
    const fx: ArenaFx[] = [];
    while (this.time < now) {
      const t = Math.min(now, this.time + STEP_MS);
      this.substep(t, (t - this.time) / 1000, fx);
      this.time = t;
    }
    return fx;
  }

  shift(ms: number): void {
    (this as { startAt: number }).startAt += ms;
    this.time += ms;
    for (const r of this.riders.values()) {
      if (r.finishedAt) r.finishedAt += ms;
      r.boostUntil += ms;
      r.burstUntil += ms;
      r.stunUntil += ms;
      r.rollUntil += ms;
      r.guardUntil += ms;
      for (const k of Object.keys(r.readyAt) as SnitchAction[]) r.readyAt[k] += ms;
      for (const [b, until] of r.immune) r.immune.set(b, until + ms);
    }
    this.orbTimers = this.orbTimers.map((t) => t + ms);
    this.snitch.retargetAt += ms;
  }

  forfeit(id: string): void {
    this.riders.delete(id);
  }

  ranking(): GameRank[] {
    const n = this.riders.size;
    const entries = [...this.riders.values()].map((r) => ({ r, dist: r.finishedAt ? 0 : distToNextHoop(r) }));
    entries.sort((a, b) => {
      if (a.r.finishedAt && b.r.finishedAt) return a.r.finishedAt - b.r.finishedAt;
      if (a.r.finishedAt || b.r.finishedAt) return a.r.finishedAt ? -1 : 1;
      return b.r.hoops - a.r.hoops || a.dist - b.dist;
    });
    const places = assignPlaces(entries, (a, b) =>
      a.r.finishedAt || b.r.finishedAt ? a.r.finishedAt === b.r.finishedAt : a.r.hoops === b.r.hoops && Math.abs(a.dist - b.dist) < 1,
    );
    return entries.map(({ r }, i) => {
      const place = places[i]!;
      const points = placementPoints(place, n) + r.orbs * SNITCH.orbBonus + (r.snitch ? SNITCH.snitchBonus : 0);
      const parts = [r.finishedAt ? `arrivé en ${((r.finishedAt - this.startAt) / 1000).toFixed(1)} s` : `${r.hoops}/${SNITCH_TOTAL_HOOPS} anneaux`];
      if (r.orbs) parts.push(`${r.orbs} fiole${r.orbs > 1 ? "s" : ""}`);
      if (r.snitch) parts.push("Vif d'or");
      return { id: r.id, place, points, summary: parts.join(" · ") };
    });
  }

  // ---------------------------------------------------------------- interne

  private substep(now: number, dt: number, fx: ArenaFx[]): void {
    const f = SNITCH.field;
    for (const r of this.riders.values()) {
      if (now < r.rollUntil) {
        r.vx = r.rollX * SNITCH.rollSpeed;
        r.vy = r.rollY * SNITCH.rollSpeed;
      } else if (now < r.stunUntil) {
        r.vx *= 1 - Math.min(1, 3 * dt);
        r.vy *= 1 - Math.min(1, 3 * dt);
      } else {
        const max = now < r.boostUntil ? SNITCH.boostSpeed : now < r.burstUntil ? SNITCH.boostSpeed * 0.85 : SNITCH.maxSpeed;
        if (r.inputX || r.inputY) {
          const k = Math.min(1, (SNITCH.accel / SNITCH.maxSpeed) * dt);
          r.vx += (r.inputX * max - r.vx) * k;
          r.vy += (r.inputY * max - r.vy) * k;
        } else {
          r.vx *= 1 - Math.min(1, SNITCH.drag * dt);
          r.vy *= 1 - Math.min(1, SNITCH.drag * dt);
        }
      }
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      if (r.x < f.minX || r.x > f.maxX) {
        r.x = clamp(r.x, f.minX, f.maxX);
        r.vx = -r.vx * 0.4;
      }
      if (r.y < f.minY || r.y > f.maxY) {
        r.y = clamp(r.y, f.minY, f.maxY);
        r.vy = -r.vy * 0.4;
      }

      // Anneau suivant.
      if (!r.finishedAt) {
        const h = hoopAt(r.hoops);
        if (Math.hypot(r.x - h.x, r.y - h.y) < SNITCH.hoopRadius) {
          r.hoops++;
          fx.push({ k: "hoop", x: h.x, y: h.y, id: r.id, v: r.hoops });
          if (r.hoops >= SNITCH_TOTAL_HOOPS) {
            r.finishedAt = now;
            fx.push({ k: "finish", id: r.id, x: r.x, y: r.y });
          }
        }
      }

      // Fioles.
      for (let i = this.orbs.length - 1; i >= 0; i--) {
        const o = this.orbs[i]!;
        if (Math.hypot(r.x - o.x, r.y - o.y) < SNITCH.riderRadius + SNITCH.orbRadius) {
          this.orbs.splice(i, 1);
          r.orbs++;
          r.burstUntil = now + SNITCH.orbBurstMs;
          this.orbTimers.push(now + SNITCH.orbRespawnMs);
          fx.push({ k: "orb", x: o.x, y: o.y, id: r.id });
        }
      }

      // Vif d'or.
      const s = this.snitch;
      if (s.active && Math.hypot(r.x - s.x, r.y - s.y) < SNITCH.riderRadius + SNITCH.snitchRadius) {
        s.active = false;
        s.caughtBy = r.id;
        r.snitch = true;
        fx.push({ k: "snitch", x: s.x, y: s.y, id: r.id });
      }
    }

    // Cognards : rebonds sur les bords, légère poursuite du balai le plus proche.
    for (const b of this.bludgers) {
      let near: Rider | null = null;
      let best = Infinity;
      for (const r of this.riders.values()) {
        const d = Math.hypot(r.x - b.x, r.y - b.y);
        if (d < best) {
          best = d;
          near = r;
        }
      }
      if (near && best < 500) {
        const want = Math.atan2(near.y - b.y, near.x - b.x);
        const cur = Math.atan2(b.vy, b.vx);
        let diff = want - cur;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turn = clamp(diff, -0.7 * dt, 0.7 * dt);
        b.vx = Math.cos(cur + turn) * SNITCH.bludgerSpeed;
        b.vy = Math.sin(cur + turn) * SNITCH.bludgerSpeed;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < f.minX || b.x > f.maxX) {
        b.x = clamp(b.x, f.minX, f.maxX);
        b.vx = -b.vx;
      }
      if (b.y < f.minY || b.y > f.maxY) {
        b.y = clamp(b.y, f.minY, f.maxY);
        b.vy = -b.vy;
      }
      for (const r of this.riders.values()) {
        if (now < r.guardUntil || (r.immune.get(b.id) ?? 0) > now) continue;
        const d = Math.hypot(r.x - b.x, r.y - b.y);
        if (d < SNITCH.riderRadius + SNITCH.bludgerRadius) {
          r.stunUntil = now + SNITCH.bludgerStunMs;
          r.boostUntil = 0;
          const ux = (r.x - b.x) / (d || 1);
          const uy = (r.y - b.y) / (d || 1);
          r.vx = ux * 260;
          r.vy = uy * 260;
          r.hitSeq++;
          r.immune.set(b.id, now + 1300);
          b.vx = -ux * SNITCH.bludgerSpeed;
          b.vy = -uy * SNITCH.bludgerSpeed;
          fx.push({ k: "bludger", x: r.x, y: r.y, id: r.id });
        }
      }
    }

    // Réapparition des fioles.
    const due = this.orbTimers.filter((t) => t <= now);
    if (due.length) {
      this.orbTimers = this.orbTimers.filter((t) => t > now);
      for (let i = 0; i < due.length; i++) this.spawnOrb();
    }

    // Le Vif d'or entre en jeu, file vers des points au hasard et fuit les balais trop proches.
    const s = this.snitch;
    if (!s.active && !s.caughtBy && now - this.startAt >= SNITCH.snitchAppearMs) {
      s.active = true;
      s.x = 800;
      s.y = 200;
      s.retargetAt = 0;
      fx.push({ k: "snitch-in", x: s.x, y: s.y });
    }
    if (s.active) {
      if (now >= s.retargetAt) {
        s.tx = f.minX + 60 + this.rand() * (f.maxX - f.minX - 120);
        s.ty = f.minY + 40 + this.rand() * (f.maxY - f.minY - 80);
        s.retargetAt = now + 1100 + this.rand() * 900;
      }
      let dx = s.tx - s.x;
      let dy = s.ty - s.y;
      for (const r of this.riders.values()) {
        const d = Math.hypot(r.x - s.x, r.y - s.y);
        if (d < 230 && d > 0) {
          dx += ((s.x - r.x) / d) * 400;
          dy += ((s.y - r.y) / d) * 400;
        }
      }
      const len = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, 4 * dt);
      s.vx += ((dx / len) * SNITCH.snitchSpeed - s.vx) * k;
      s.vy += ((dy / len) * SNITCH.snitchSpeed - s.vy) * k;
      s.x = clamp(s.x + s.vx * dt, f.minX, f.maxX);
      s.y = clamp(s.y + s.vy * dt, f.minY, f.maxY);
    }
  }

  private spawnOrb(): void {
    const f = SNITCH.field;
    for (let tries = 0; tries < 20; tries++) {
      const x = f.minX + 80 + this.rand() * (f.maxX - f.minX - 160);
      const y = f.minY + 60 + this.rand() * (f.maxY - f.minY - 120);
      const nearRider = [...this.riders.values()].some((r) => Math.hypot(r.x - x, r.y - y) < 150);
      const nearHoop = SNITCH.hoops.some((h) => Math.hypot(h.x - x, h.y - y) < 90);
      if (!nearRider && !nearHoop) {
        this.orbs.push({ id: this.nextId++, x, y });
        return;
      }
    }
  }
}

function distToNextHoop(r: Rider): number {
  const h = hoopAt(r.hoops);
  return Math.hypot(r.x - h.x, r.y - h.y);
}

/** Ligne de départ, au centre du terrain. */
export function riderSpawn(index: number, count: number): { x: number; y: number } {
  const perRow = Math.min(6, count);
  const row = Math.floor(index / perRow);
  const col = index % perRow;
  const rowCount = Math.min(perRow, count - row * perRow);
  return { x: SNITCH.start.x + (col - (rowCount - 1) / 2) * 90, y: SNITCH.start.y + row * 80 };
}
