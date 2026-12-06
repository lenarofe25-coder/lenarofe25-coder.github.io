import {
  AIM_ASSIST_RAD,
  ARENA,
  DUEL_HP,
  DUEL_SPELLS,
  SHIELD_SPEED,
  WINDUP_SPEED,
  type DuelProjectileSpell,
  type DuelSpell,
} from "@wg/shared";

/**
 * Simulation autoritaire du Duel de sorciers, sans dépendance réseau : le serveur la fait avancer,
 * les tests la pilotent directement. Toutes les heures sont celles du serveur (ms).
 */

export interface Duelist {
  id: string;
  x: number;
  y: number;
  hp: number;
  alive: boolean;
  /** -1 regarde à gauche, 1 à droite. */
  facing: number;
  /** Direction de visée (radians) : dernière direction du joystick. */
  aim: number;
  inputX: number;
  inputY: number;
  shieldUntil: number;
  stunUntil: number;
  /** Sort en préparation (baguette illuminée) et heure de départ. */
  cast: DuelSpell | "";
  castUntil: number;
  readyAt: Record<DuelSpell, number>;
  damageDealt: number;
  kos: number;
  eliminatedAt: number;
  eliminatedBy: string;
  /** Change à chaque coup reçu (déclenche l'animation et la vibration). */
  hitSeq: number;
}

export interface Projectile {
  id: number;
  spell: DuelProjectileSpell;
  owner: string;
  /** Point et heure de départ, vitesse : la trajectoire est rectiligne, les écrans la recalculent. */
  x0: number;
  y0: number;
  t0: number;
  vx: number;
  vy: number;
  x: number;
  y: number;
  travelled: number;
}

export type DuelEvent =
  | { type: "fire"; projectile: Projectile }
  | { type: "gone"; id: number }
  | { type: "hit"; target: string; by: string; spell: DuelProjectileSpell; damage: number; x: number; y: number }
  | { type: "block"; target: string; by: string; spell: DuelProjectileSpell; x: number; y: number }
  | { type: "clash"; x: number; y: number; spells: [DuelProjectileSpell, DuelProjectileSpell] }
  | { type: "wall"; x: number; y: number; spell: DuelProjectileSpell }
  | { type: "boom"; x: number; y: number; by: string }
  | { type: "stun"; target: string; until: number }
  | { type: "shield"; id: string; until: number }
  | { type: "ko"; target: string; by: string };

export type CastResult = { ok: true } | { ok: false; reason: string };

export interface RankEntry {
  id: string;
  place: number;
  hp: number;
  kos: number;
  damage: number;
  alive: boolean;
}

const STEP_MS = 16;
const R = ARENA.wizardRadius;

export class DuelSim {
  readonly duelists = new Map<string, Duelist>();
  readonly projectiles = new Map<number, Projectile>();
  /** Heure jusqu'à laquelle la simulation a avancé. */
  time: number;
  private nextProjectile = 1;

  constructor(players: { id: string; x: number; y: number; aim: number }[], now: number) {
    this.time = now;
    for (const p of players) {
      this.duelists.set(p.id, {
        id: p.id,
        x: p.x,
        y: p.y,
        hp: DUEL_HP,
        alive: true,
        facing: Math.cos(p.aim) < 0 ? -1 : 1,
        aim: p.aim,
        inputX: 0,
        inputY: 0,
        shieldUntil: 0,
        stunUntil: 0,
        cast: "",
        castUntil: 0,
        readyAt: { expelliarmus: 0, stupefix: 0, protego: 0, confringo: 0 },
        damageDealt: 0,
        kos: 0,
        eliminatedAt: 0,
        eliminatedBy: "",
        hitSeq: 0,
      });
    }
  }

  get alive(): Duelist[] {
    return [...this.duelists.values()].filter((d) => d.alive);
  }

  /** Le duel est joué : un seul survivant (ou aucun, en cas d'élimination simultanée). */
  get decided(): boolean {
    return this.duelists.size >= 2 && this.alive.length <= 1;
  }

  /** Direction du joystick (déjà normalisée). Elle sert aussi de visée. */
  setInput(id: string, x: number, y: number): void {
    const d = this.duelists.get(id);
    if (!d) return;
    d.inputX = x;
    d.inputY = y;
    if (Math.hypot(x, y) > 0.2) d.aim = Math.atan2(y, x);
  }

  cast(id: string, spell: DuelSpell, now: number): CastResult {
    const d = this.duelists.get(id);
    if (!d) return { ok: false, reason: "Tu ne participes pas à ce duel." };
    if (!d.alive) return { ok: false, reason: "Tu es éliminé : regarde la fin du duel." };
    if (d.stunUntil > now) return { ok: false, reason: "Tu es stupéfixé !" };
    if (d.cast && d.castUntil > now) return { ok: false, reason: "Un sort est déjà en préparation." };
    if (d.readyAt[spell] > now) return { ok: false, reason: "Ta baguette se recharge…" };
    const info = DUEL_SPELLS[spell];
    d.readyAt[spell] = now + info.cooldownMs;
    if (spell === "protego") {
      d.shieldUntil = now + DUEL_SPELLS.protego.durationMs;
      return { ok: true };
    }
    // Attaquer baisse le bouclier.
    d.shieldUntil = Math.min(d.shieldUntil, now);
    d.cast = spell;
    d.castUntil = now + info.windupMs;
    return { ok: true };
  }

  /** Avance la simulation jusqu'à `now`, par petits pas (collisions fiables même pour les sorts rapides). */
  step(now: number): DuelEvent[] {
    const events: DuelEvent[] = [];
    let guard = 0;
    while (this.time < now && guard++ < 200) {
      const dt = Math.min(STEP_MS, now - this.time);
      this.time += dt;
      this.substep(dt, events);
    }
    if (this.time < now) this.time = now;
    return events;
  }

  /** Pause : toutes les échéances glissent de la durée de la pause. */
  shift(ms: number): void {
    this.time += ms;
    for (const d of this.duelists.values()) {
      if (d.shieldUntil) d.shieldUntil += ms;
      if (d.stunUntil) d.stunUntil += ms;
      if (d.castUntil) d.castUntil += ms;
      for (const k of Object.keys(d.readyAt) as DuelSpell[]) if (d.readyAt[k]) d.readyAt[k] += ms;
    }
    for (const p of this.projectiles.values()) p.t0 += ms;
  }

  /** Abandon (joueur exclu) : il est retiré du combat comme éliminé. */
  forfeit(id: string): DuelEvent[] {
    const d = this.duelists.get(id);
    if (!d || !d.alive) return [];
    d.hp = 0;
    return this.eliminate(d, "");
  }

  /**
   * Classement final. Les survivants d'abord (plus de points de vie, puis plus de dégâts infligés),
   * puis les éliminés du dernier au premier. Égalité parfaite (même instant, mêmes dégâts) : même place.
   */
  ranking(): RankEntry[] {
    const all = [...this.duelists.values()];
    const key = (d: Duelist) => [d.alive ? 1 : 0, d.alive ? d.hp : d.eliminatedAt, d.damageDealt, d.kos];
    all.sort((a, b) => {
      const ka = key(a);
      const kb = key(b);
      for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return kb[i]! - ka[i]!;
      return 0;
    });
    const out: RankEntry[] = [];
    all.forEach((d, i) => {
      const prev = out[i - 1];
      const tie = prev && i > 0 && key(all[i - 1]!).every((v, j) => v === key(d)[j]);
      out.push({ id: d.id, place: tie ? prev.place : i + 1, hp: d.hp, kos: d.kos, damage: d.damageDealt, alive: d.alive });
    });
    return out;
  }

  // ------------------------------------------------------------------ interne

  private substep(dtMs: number, events: DuelEvent[]): void {
    const now = this.time;
    const dt = dtMs / 1000;
    const list = [...this.duelists.values()];

    // Sorts dont la préparation est terminée : le projectile part.
    for (const d of list) {
      if (!d.cast || d.castUntil > now) continue;
      const spell = d.cast as DuelProjectileSpell;
      d.cast = "";
      if (!d.alive || d.stunUntil > now) continue;
      this.fire(d, spell, now, events);
    }

    // Déplacements.
    for (const d of list) {
      if (!d.alive || d.stunUntil > now) continue;
      let k = 1;
      if (d.shieldUntil > now) k = SHIELD_SPEED;
      else if (d.cast) k = WINDUP_SPEED;
      d.x += d.inputX * ARENA.speed * k * dt;
      d.y += d.inputY * ARENA.speed * ARENA.depthSpeed * k * dt;
      if (d.inputX > 0.15) d.facing = 1;
      else if (d.inputX < -0.15) d.facing = -1;
      this.confine(d);
    }
    // Deux sorciers ne se superposent pas.
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]!;
        const b = list[j]!;
        if (!a.alive || !b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const min = R * 1.6;
        if (dist >= min) continue;
        const push = (min - dist) / 2;
        const ux = dist > 0.01 ? dx / dist : 1;
        const uy = dist > 0.01 ? dy / dist : 0;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
        this.confine(a);
        this.confine(b);
      }
    }

    // Projectiles.
    const flying = [...this.projectiles.values()];
    const removed = new Set<number>();
    for (const p of flying) {
      // Un sort qui vient de partir commence sa course au pas suivant (trajectoire x0 + v·(t − t0) exacte).
      if (p.t0 === now) continue;
      const info = DUEL_SPELLS[p.spell];
      const sx = p.x;
      const sy = p.y;
      const ex = sx + p.vx * dt;
      const ey = sy + p.vy * dt;
      const stepLen = Math.hypot(ex - sx, ey - sy);

      // Premier obstacle touché sur le segment parcouru.
      let bestT = Infinity;
      let target: Duelist | null = null;
      let pillar = false;
      for (const d of list) {
        if (!d.alive || d.id === p.owner) continue;
        const t = segmentCircle(sx, sy, ex, ey, d.x, d.y, R + info.radius);
        if (t !== null && t < bestT) {
          bestT = t;
          target = d;
          pillar = false;
        }
      }
      for (const c of ARENA.pillars) {
        const t = segmentCircle(sx, sy, ex, ey, c.x, c.y, c.r + info.radius);
        if (t !== null && t < bestT) {
          bestT = t;
          target = null;
          pillar = true;
        }
      }
      if (bestT !== Infinity) {
        const hx = sx + (ex - sx) * bestT;
        const hy = sy + (ey - sy) * bestT;
        removed.add(p.id);
        if (target) this.impact(p, target, hx, hy, events);
        else if (pillar) this.endOnObstacle(p, hx, hy, events);
        continue;
      }
      p.x = ex;
      p.y = ey;
      p.travelled += stepLen;
      const f = ARENA.floor;
      const out = p.x < f.minX - 60 || p.x > f.maxX + 60 || p.y < f.minY - 120 || p.y > f.maxY + 40;
      if (out || p.travelled >= info.range) {
        removed.add(p.id);
        this.endOnObstacle(p, p.x, p.y, events);
      }
    }
    // Deux sorts adverses qui se croisent s'annulent dans une gerbe d'étincelles.
    const live = flying.filter((p) => !removed.has(p.id));
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i]!;
        const b = live[j]!;
        if (removed.has(a.id) || removed.has(b.id) || a.owner === b.owner) continue;
        const ra = DUEL_SPELLS[a.spell].radius;
        const rb = DUEL_SPELLS[b.spell].radius;
        if (Math.hypot(a.x - b.x, a.y - b.y) > ra + rb) continue;
        removed.add(a.id);
        removed.add(b.id);
        const x = (a.x + b.x) / 2;
        const y = (a.y + b.y) / 2;
        events.push({ type: "clash", x, y, spells: [a.spell, b.spell] });
        if (a.spell === "confringo") this.explode(a, x, y, null, events);
        if (b.spell === "confringo") this.explode(b, x, y, null, events);
      }
    }
    for (const id of removed) {
      if (this.projectiles.delete(id)) events.push({ type: "gone", id });
    }
  }

  private fire(d: Duelist, spell: DuelProjectileSpell, now: number, events: DuelEvent[]): void {
    const info = DUEL_SPELLS[spell];
    const aim = this.assistedAim(d);
    const ux = Math.cos(aim);
    const uy = Math.sin(aim);
    d.aim = aim;
    if (Math.abs(ux) > 0.15) d.facing = ux > 0 ? 1 : -1;
    const p: Projectile = {
      id: this.nextProjectile++,
      spell,
      owner: d.id,
      x0: d.x + ux * ARENA.wandReach,
      y0: d.y + uy * ARENA.wandReach,
      t0: now,
      vx: ux * info.speed,
      vy: uy * info.speed,
      x: 0,
      y: 0,
      travelled: 0,
    };
    p.x = p.x0;
    p.y = p.y0;
    this.projectiles.set(p.id, p);
    events.push({ type: "fire", projectile: p });
  }

  /** Visée assistée : l'adversaire vivant le plus proche dans le cône de visée, sinon tout droit. */
  private assistedAim(d: Duelist): number {
    let best = d.aim;
    let bestScore = Infinity;
    for (const o of this.duelists.values()) {
      if (!o.alive || o.id === d.id) continue;
      const a = Math.atan2(o.y - d.y, o.x - d.x);
      const diff = Math.abs(angleDiff(a, d.aim));
      if (diff > AIM_ASSIST_RAD) continue;
      const score = Math.hypot(o.x - d.x, o.y - d.y) * (1 + diff * 2);
      if (score < bestScore) {
        bestScore = score;
        best = a;
      }
    }
    return best;
  }

  private impact(p: Projectile, target: Duelist, x: number, y: number, events: DuelEvent[]): void {
    const shielded = target.shieldUntil > this.time;
    if (p.spell === "confringo") {
      if (shielded) events.push({ type: "block", target: target.id, by: p.owner, spell: p.spell, x, y });
      this.explode(p, x, y, target, events);
      return;
    }
    if (shielded) {
      events.push({ type: "block", target: target.id, by: p.owner, spell: p.spell, x, y });
      return;
    }
    const info = DUEL_SPELLS[p.spell];
    this.damage(target, p.owner, info.damage, p.spell, x, y, events);
    if (!target.alive) return;
    if (p.spell === "expelliarmus") {
      const len = Math.hypot(p.vx, p.vy) || 1;
      target.x += (p.vx / len) * DUEL_SPELLS.expelliarmus.knockback;
      target.y += (p.vy / len) * DUEL_SPELLS.expelliarmus.knockback * ARENA.depthSpeed;
      this.confine(target);
    } else if (p.spell === "stupefix") {
      target.stunUntil = this.time + DUEL_SPELLS.stupefix.stunMs;
      target.cast = "";
      target.shieldUntil = 0;
      events.push({ type: "stun", target: target.id, until: target.stunUntil });
    }
  }

  private endOnObstacle(p: Projectile, x: number, y: number, events: DuelEvent[]): void {
    if (p.spell === "confringo") this.explode(p, x, y, null, events);
    else events.push({ type: "wall", x, y, spell: p.spell });
  }

  /** Explosion de Confringo : dégâts dégressifs autour du point d'impact ; Protego en protège. */
  private explode(p: Projectile, x: number, y: number, direct: Duelist | null, events: DuelEvent[]): void {
    const info = DUEL_SPELLS.confringo;
    events.push({ type: "boom", x, y, by: p.owner });
    for (const d of this.duelists.values()) {
      if (!d.alive || d.id === p.owner) continue;
      const dist = d === direct ? 0 : Math.max(0, Math.hypot(d.x - x, d.y - y) - R);
      if (dist > info.blastRadius) continue;
      if (d.shieldUntil > this.time) {
        if (d !== direct) events.push({ type: "block", target: d.id, by: p.owner, spell: "confringo", x: d.x, y: d.y });
        continue;
      }
      const amount = Math.round(info.damage * (1 - 0.5 * (dist / info.blastRadius)));
      this.damage(d, p.owner, amount, "confringo", d.x, d.y, events);
    }
  }

  private damage(target: Duelist, by: string, amount: number, spell: DuelProjectileSpell, x: number, y: number, events: DuelEvent[]): void {
    const dealt = Math.min(target.hp, amount);
    target.hp -= dealt;
    target.hitSeq = (target.hitSeq + 1) % 65536;
    const attacker = this.duelists.get(by);
    if (attacker) attacker.damageDealt += dealt;
    events.push({ type: "hit", target: target.id, by, spell, damage: dealt, x, y });
    if (target.hp <= 0) events.push(...this.eliminate(target, by));
  }

  private eliminate(d: Duelist, by: string): DuelEvent[] {
    d.alive = false;
    d.hp = 0;
    d.eliminatedAt = this.time;
    d.eliminatedBy = by;
    d.cast = "";
    d.shieldUntil = 0;
    d.stunUntil = 0;
    d.inputX = 0;
    d.inputY = 0;
    const attacker = this.duelists.get(by);
    if (attacker && attacker !== d) attacker.kos++;
    return [{ type: "ko", target: d.id, by }];
  }

  /** Garde un sorcier sur le sol et hors des piliers. */
  private confine(d: Duelist): void {
    const f = ARENA.floor;
    for (const c of ARENA.pillars) {
      const dx = d.x - c.x;
      const dy = d.y - c.y;
      const dist = Math.hypot(dx, dy);
      const min = c.r + R * 0.8;
      if (dist < min) {
        const ux = dist > 0.01 ? dx / dist : 0;
        const uy = dist > 0.01 ? dy / dist : 1;
        d.x = c.x + ux * min;
        d.y = c.y + uy * min;
      }
    }
    d.x = Math.min(f.maxX, Math.max(f.minX, d.x));
    d.y = Math.min(f.maxY, Math.max(f.minY, d.y));
  }
}

/** Plus petite fraction t ∈ [0, 1] du segment (sx,sy)→(ex,ey) à laquelle il entre dans le cercle ; null sinon. */
export function segmentCircle(sx: number, sy: number, ex: number, ey: number, cx: number, cy: number, r: number): number | null {
  const dx = ex - sx;
  const dy = ey - sy;
  const fx = sx - cx;
  const fy = sy - cy;
  const c = fx * fx + fy * fy - r * r;
  if (c <= 0) return 0; // déjà à l'intérieur
  const a = dx * dx + dy * dy;
  if (a === 0) return null;
  const b = 2 * (fx * dx + fy * dy);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : null;
}

export function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
