import { DIRS, MAZE, WALL, encodeWalls, placementPoints, seededRandom, shuffled, type MazeLayout } from "@wg/shared";
import { assignPlaces, type ActionResult, type ArenaFx, type ArenaSim, type GameRank } from "./arena.ts";

/**
 * Labyrinthe interdit : grille partagée générée au hasard. Les sorciers se déplacent de case en case,
 * ramassent des reliques (trois ouvrent la porte de sortie), évitent les acromantules (retour au
 * départ, une relique perdue), empruntent des portails, et Révélio ouvre les passages secrets proches.
 * Des murs mobiles s'ouvrent et se ferment régulièrement.
 */

export interface Explorer {
  id: string;
  /** Position en cases (centre de case = entier). */
  x: number;
  y: number;
  /** Case visée pendant un déplacement (-1 = immobile). */
  tx: number;
  ty: number;
  wantX: number;
  wantY: number;
  start: number;
  relics: number;
  /** Reliques ramassées en tout (même perdues ensuite). */
  found: number;
  visited: Set<number>;
  escapedAt: number;
  frozenUntil: number;
  guardUntil: number;
  boostUntil: number;
  revelioAt: number;
  portalAt: number;
  caught: number;
}

export interface Creature {
  id: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  dx: number;
  dy: number;
  frozenUntil: number;
}

export interface MazeItem {
  id: number;
  cell: number;
  kind: "relic" | "boost";
}

const STEP_MS = 20;
const BOOST_COUNT = 3;
const BOOST_RESPAWN_MS = 8000;

export class MazeSim implements ArenaSim {
  readonly cols = MAZE.cols;
  readonly rows = MAZE.rows;
  /** Murs actuels (secrets fermés et murs mobiles inclus). */
  readonly walls: number[];
  readonly secrets: { c: number; bit: number; open: boolean }[] = [];
  readonly movers: { c: number; bit: number; closed: boolean }[] = [];
  readonly portals: [number, number][] = [];
  readonly exit: number;
  readonly starts: number[];
  readonly explorers = new Map<string, Explorer>();
  readonly creatures: Creature[] = [];
  readonly items = new Map<number, MazeItem>();
  /** Change dès que le plan publié change (secret révélé, mur déplacé). */
  layoutSeq = 1;
  time: number;
  private readonly rand: () => number;
  private nextId = 1;
  private nextWallsAt: number;
  private respawns: { at: number; kind: MazeItem["kind"] }[] = [];
  private readonly deadEnds: number[] = [];
  private readonly relicTarget: number;

  constructor(ids: string[], now: number, seed = 1) {
    this.time = now;
    this.rand = seededRandom(seed);
    const n = this.cols * this.rows;
    this.walls = new Array<number>(n).fill(WALL.N | WALL.E | WALL.S | WALL.W);
    this.carve();
    this.exit = this.idx(Math.floor(this.cols / 2), Math.floor(this.rows / 2));
    const corners = [this.idx(0, 0), this.idx(this.cols - 1, this.rows - 1), this.idx(this.cols - 1, 0), this.idx(0, this.rows - 1)];
    this.starts = corners;
    for (let c = 0; c < n; c++) if (this.openCount(c) === 1 && c !== this.exit && !corners.includes(c)) this.deadEnds.push(c);
    this.addLoopsAndMovers();
    this.addSecrets();
    this.addPortals();
    this.nextWallsAt = now + MAZE.moveWallsEveryMs;

    ids.forEach((id, i) => {
      const start = corners[i % 4]!;
      const { x, y } = this.xy(start);
      this.explorers.set(id, {
        id,
        x,
        y,
        tx: -1,
        ty: -1,
        wantX: 0,
        wantY: 0,
        start,
        relics: 0,
        found: 0,
        visited: new Set([start]),
        escapedAt: 0,
        frozenUntil: 0,
        guardUntil: 0,
        boostUntil: 0,
        revelioAt: now,
        portalAt: 0,
        caught: 0,
      });
    });

    const creatureCount = Math.min(5, 2 + Math.floor(ids.length / 4));
    const spots = shuffled(
      Array.from({ length: n }, (_, c) => c).filter((c) => this.farFromStarts(c, 6) && c !== this.exit),
      this.rand,
    );
    for (let i = 0; i < creatureCount && i < spots.length; i++) {
      const { x, y } = this.xy(spots[i]!);
      this.creatures.push({ id: this.nextId++, x, y, tx: -1, ty: -1, dx: 0, dy: 0, frozenUntil: 0 });
    }
    this.relicTarget = Math.min(MAZE.relicTarget, 5 + ids.length);
    for (let i = 0; i < this.relicTarget; i++) this.spawnItem("relic");
    for (let i = 0; i < BOOST_COUNT; i++) this.spawnItem("boost");
  }

  // ------------------------------------------------------------- génération

  idx(x: number, y: number): number {
    return y * this.cols + x;
  }
  xy(c: number): { x: number; y: number } {
    return { x: c % this.cols, y: Math.floor(c / this.cols) };
  }
  private inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.cols && y < this.rows;
  }
  private openCount(c: number): number {
    return DIRS.filter((d) => !(this.walls[c]! & d.bit)).length;
  }
  private setWall(c: number, bit: number, closed: boolean): void {
    const d = DIRS.find((e) => e.bit === bit)!;
    const { x, y } = this.xy(c);
    const o = this.idx(x + d.dx, y + d.dy);
    if (closed) {
      this.walls[c]! |= bit;
      this.walls[o]! |= d.opposite;
    } else {
      this.walls[c]! &= ~bit;
      this.walls[o]! &= ~d.opposite;
    }
  }

  /** Labyrinthe parfait (chaque case reliée), par exploration en profondeur. */
  private carve(): void {
    const seen = new Uint8Array(this.cols * this.rows);
    const stack = [this.idx(0, 0)];
    seen[stack[0]!] = 1;
    while (stack.length) {
      const c = stack[stack.length - 1]!;
      const { x, y } = this.xy(c);
      const options = DIRS.filter((d) => this.inside(x + d.dx, y + d.dy) && !seen[this.idx(x + d.dx, y + d.dy)]);
      if (!options.length) {
        stack.pop();
        continue;
      }
      const d = options[Math.floor(this.rand() * options.length)]!;
      const o = this.idx(x + d.dx, y + d.dy);
      this.setWall(c, d.bit, false);
      seen[o] = 1;
      stack.push(o);
    }
  }

  /** Murs intérieurs fermés, avec leur voisin. */
  private closedInnerWalls(): { c: number; bit: number }[] {
    const out: { c: number; bit: number }[] = [];
    for (let c = 0; c < this.walls.length; c++) {
      const { x, y } = this.xy(c);
      for (const d of [DIRS[1], DIRS[2]]) {
        if (this.inside(x + d.dx, y + d.dy) && this.walls[c]! & d.bit) out.push({ c, bit: d.bit });
      }
    }
    return out;
  }

  /** Quelques boucles (plusieurs chemins), dont certaines deviennent des murs mobiles. */
  private addLoopsAndMovers(): void {
    const candidates = shuffled(this.closedInnerWalls(), this.rand);
    const loops = Math.round(this.walls.length * 0.07);
    let movers = 0;
    for (const w of candidates.slice(0, loops)) {
      this.setWall(w.c, w.bit, false);
      // Un passage sur trois bouge : la grille reste connexe car ce mur ne fait que fermer une boucle.
      if (movers < 8 && this.rand() < 0.4) {
        const closed = this.rand() < 0.5;
        this.movers.push({ c: w.c, bit: w.bit, closed });
        if (closed) this.setWall(w.c, w.bit, true);
        movers++;
      }
    }
  }

  /** Passages secrets : depuis un cul-de-sac (pièce cachée), un mur que Révélio peut ouvrir. */
  private addSecrets(): void {
    const used = new Set<number>();
    for (const c of shuffled(this.deadEnds, this.rand)) {
      if (this.secrets.length >= 9) break;
      if (used.has(c)) continue;
      const { x, y } = this.xy(c);
      const d = shuffled(DIRS, this.rand).find((e) => this.inside(x + e.dx, y + e.dy) && this.walls[c]! & e.bit && !this.isMover(c, e.bit));
      if (!d) continue;
      this.secrets.push({ c, bit: d.bit, open: false });
      used.add(c);
      used.add(this.idx(x + d.dx, y + d.dy));
    }
  }

  private isMover(c: number, bit: number): boolean {
    const d = DIRS.find((e) => e.bit === bit)!;
    const { x, y } = this.xy(c);
    const o = this.idx(x + d.dx, y + d.dy);
    return this.movers.some((m) => (m.c === c && m.bit === bit) || (m.c === o && m.bit === d.opposite));
  }

  private addPortals(): void {
    const far = (a: number, b: number) => {
      const p = this.xy(a);
      const q = this.xy(b);
      return Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
    };
    const cells = shuffled(
      Array.from({ length: this.walls.length }, (_, c) => c).filter((c) => c !== this.exit && this.farFromStarts(c, 3)),
      this.rand,
    );
    const taken: number[] = [];
    for (let p = 0; p < 2; p++) {
      const a = cells.find((c) => !taken.includes(c) && taken.every((t) => far(t, c) > 4));
      if (a === undefined) break;
      taken.push(a);
      const b = cells.find((c) => !taken.includes(c) && far(a, c) >= 14 && taken.every((t) => far(t, c) > 4));
      if (b === undefined) break;
      taken.push(b);
      this.portals.push([a, b]);
    }
  }

  private farFromStarts(c: number, dist: number): boolean {
    const p = this.xy(c);
    return this.starts.every((s) => {
      const q = this.xy(s);
      return Math.abs(p.x - q.x) + Math.abs(p.y - q.y) >= dist;
    });
  }

  layout(): MazeLayout {
    return {
      walls: encodeWalls(this.walls),
      secrets: this.secrets.map((s) => ({ ...s })),
      movers: this.movers.map((m) => ({ ...m })),
      portals: this.portals.map((p) => [p[0], p[1]] as [number, number]),
      exit: this.exit,
      starts: [...this.starts],
    };
  }

  // ---------------------------------------------------------------- jeu

  get finished(): boolean {
    return [...this.explorers.values()].every((e) => e.escapedAt > 0);
  }

  /** Flèches ou joystick : on garde l'axe dominant. */
  setInput(id: string, x: number, y: number): void {
    const e = this.explorers.get(id);
    if (!e) return;
    const ax = Number.isFinite(x) ? x : 0;
    const ay = Number.isFinite(y) ? y : 0;
    if (Math.max(Math.abs(ax), Math.abs(ay)) < 0.3) {
      e.wantX = 0;
      e.wantY = 0;
    } else if (Math.abs(ax) >= Math.abs(ay)) {
      e.wantX = Math.sign(ax);
      e.wantY = 0;
    } else {
      e.wantX = 0;
      e.wantY = Math.sign(ay);
    }
  }

  action(id: string, action: string, now: number): ActionResult {
    const e = this.explorers.get(id);
    if (!e) return { ok: false, reason: "Tu n'es pas dans le labyrinthe." };
    if (action !== "revelio") return { ok: false, reason: "Action inconnue." };
    this.step(now);
    if (e.escapedAt) return { ok: false, reason: "Tu es déjà sorti !" };
    if (now < e.frozenUntil) return { ok: false, reason: "Tu es pétrifié…" };
    if (now < e.revelioAt) return { ok: false, reason: "Révélio se recharge." };
    e.revelioAt = now + MAZE.revelioCooldownMs;
    const r = MAZE.revelioRadius;
    let revealed = 0;
    for (const s of this.secrets) {
      if (s.open) continue;
      const p = this.xy(s.c);
      if (Math.abs(p.x - e.x) + Math.abs(p.y - e.y) <= r + 0.5) {
        s.open = true;
        this.setWall(s.c, s.bit, false);
        revealed++;
      }
    }
    for (const c of this.creatures) {
      if (Math.hypot(c.x - e.x, c.y - e.y) <= r) c.frozenUntil = now + MAZE.frozenMs * 2;
    }
    if (revealed) this.layoutSeq++;
    const at = this.scene(e);
    this.pending.push({ k: "revelio", id, x: at.x, y: at.y, v: revealed });
    return { ok: true };
  }

  private pending: ArenaFx[] = [];

  scene(p: { x: number; y: number }): { x: number; y: number } {
    return {
      x: MAZE.originX + (p.x + 0.5) * MAZE.cell,
      y: MAZE.originY + (p.y + 0.5) * MAZE.cell,
    };
  }

  step(now: number): ArenaFx[] {
    while (this.time < now) {
      const t = Math.min(now, this.time + STEP_MS);
      const dt = (t - this.time) / 1000;
      this.time = t;
      if (t >= this.nextWallsAt) this.moveWalls(t);
      for (const e of this.explorers.values()) this.moveExplorer(e, dt, t);
      for (const c of this.creatures) this.moveCreature(c, dt, t);
      this.catchExplorers(t);
      this.respawnItems(t);
    }
    const out = this.pending;
    this.pending = [];
    return out;
  }

  private canPass(cx: number, cy: number, dx: number, dy: number): boolean {
    const d = DIRS.find((e) => e.dx === dx && e.dy === dy);
    if (!d || !this.inside(cx + dx, cy + dy)) return false;
    return !(this.walls[this.idx(cx, cy)]! & d.bit);
  }

  private moveExplorer(e: Explorer, dt: number, t: number): void {
    if (e.escapedAt || t < e.frozenUntil) return;
    let budget = MAZE.speed * (t < e.boostUntil ? MAZE.boostFactor : 1) * dt;
    while (budget > 1e-9) {
      if (e.tx < 0) {
        // À l'arrêt au centre d'une case : on part dans la direction voulue si le passage est libre.
        if (!(e.wantX || e.wantY) || !this.canPass(e.x, e.y, e.wantX, e.wantY)) return;
        e.tx = e.x + e.wantX;
        e.ty = e.y + e.wantY;
      }
      // Demi-tour immédiat permis en plein couloir.
      const dirX = Math.sign(e.tx - e.x);
      const dirY = Math.sign(e.ty - e.y);
      if ((e.wantX && e.wantX === -dirX) || (e.wantY && e.wantY === -dirY)) {
        // Retour vers la case de départ du déplacement.
        e.tx -= dirX;
        e.ty -= dirY;
      }
      const dist = Math.abs(e.tx - e.x) + Math.abs(e.ty - e.y);
      if (budget < dist) {
        e.x += Math.sign(e.tx - e.x) * budget;
        e.y += Math.sign(e.ty - e.y) * budget;
        return;
      }
      budget -= dist;
      e.x = e.tx;
      e.y = e.ty;
      e.tx = -1;
      e.ty = -1;
      this.arrive(e, t);
      if (e.escapedAt || t < e.frozenUntil) return;
    }
  }

  /** Arrivée au centre d'une case : reliques, bonus, portails, sortie. */
  private arrive(e: Explorer, t: number): void {
    let c = this.idx(e.x, e.y);
    e.visited.add(c);
    for (const item of this.items.values()) {
      if (item.cell !== c) continue;
      this.items.delete(item.id);
      this.respawns.push({ at: t + (item.kind === "relic" ? MAZE.relicRespawnMs : BOOST_RESPAWN_MS), kind: item.kind });
      const at = this.scene(e);
      if (item.kind === "relic") {
        e.relics++;
        e.found++;
        this.pending.push({ k: "relic", id: e.id, x: at.x, y: at.y, v: e.relics });
      } else {
        e.boostUntil = t + MAZE.boostMs;
        this.pending.push({ k: "boost", id: e.id, x: at.x, y: at.y });
      }
    }
    const portal = this.portals.find((p) => p[0] === c || p[1] === c);
    if (portal && t >= e.portalAt) {
      const to = portal[0] === c ? portal[1] : portal[0];
      const from = this.scene(e);
      const p = this.xy(to);
      e.x = p.x;
      e.y = p.y;
      e.portalAt = t + MAZE.portalCooldownMs;
      c = to;
      e.visited.add(c);
      const at = this.scene(e);
      this.pending.push({ k: "portal", id: e.id, x: from.x, y: from.y }, { k: "portal", id: e.id, x: at.x, y: at.y });
    }
    if (c === this.exit && e.relics >= MAZE.relicsToExit) {
      e.escapedAt = t;
      const at = this.scene(e);
      this.pending.push({ k: "escape", id: e.id, x: at.x, y: at.y });
    }
  }

  private moveCreature(c: Creature, dt: number, t: number): void {
    if (t < c.frozenUntil) return;
    let budget = MAZE.creatureSpeed * dt;
    while (budget > 1e-9) {
      if (c.tx < 0) {
        const options = DIRS.filter((d) => this.canPass(c.x, c.y, d.dx, d.dy) && this.idx(c.x + d.dx, c.y + d.dy) !== this.exit);
        if (!options.length) return;
        // Poursuit le sorcier le plus proche s'il est à portée, sinon erre sans faire demi-tour.
        const prey = this.nearestExplorer(c.x, c.y, 5, t);
        let pick = options.filter((d) => !(d.dx === -c.dx && d.dy === -c.dy));
        if (!pick.length) pick = options;
        let d = pick[Math.floor(this.rand() * pick.length)]!;
        if (prey && this.rand() < 0.7) {
          d = [...options].sort(
            (a, b) =>
              Math.hypot(c.x + a.dx - prey.x, c.y + a.dy - prey.y) - Math.hypot(c.x + b.dx - prey.x, c.y + b.dy - prey.y),
          )[0]!;
        }
        c.dx = d.dx;
        c.dy = d.dy;
        c.tx = c.x + d.dx;
        c.ty = c.y + d.dy;
      }
      const dist = Math.abs(c.tx - c.x) + Math.abs(c.ty - c.y);
      if (budget < dist) {
        c.x += Math.sign(c.tx - c.x) * budget;
        c.y += Math.sign(c.ty - c.y) * budget;
        return;
      }
      budget -= dist;
      c.x = c.tx;
      c.y = c.ty;
      c.tx = -1;
      c.ty = -1;
    }
  }

  private nearestExplorer(x: number, y: number, range: number, t: number): Explorer | null {
    let best: Explorer | null = null;
    let bestD = range;
    for (const e of this.explorers.values()) {
      if (e.escapedAt || t < e.guardUntil) continue;
      const d = Math.abs(e.x - x) + Math.abs(e.y - y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private catchExplorers(t: number): void {
    for (const e of this.explorers.values()) {
      if (e.escapedAt || t < e.guardUntil) continue;
      const hit = this.creatures.find((c) => t >= c.frozenUntil && Math.hypot(c.x - e.x, c.y - e.y) < MAZE.creatureCatchDist);
      if (!hit) continue;
      const from = this.scene(e);
      if (e.relics > 0) {
        e.relics--;
        // La relique perdue retombe dans le labyrinthe.
        this.respawns.push({ at: t + 600, kind: "relic" });
      }
      const s = this.xy(e.start);
      e.x = s.x;
      e.y = s.y;
      e.tx = -1;
      e.ty = -1;
      e.caught++;
      e.frozenUntil = t + MAZE.frozenMs;
      e.guardUntil = t + MAZE.frozenMs + MAZE.guardMs;
      hit.frozenUntil = t + 900;
      this.pending.push({ k: "caught", id: e.id, x: from.x, y: from.y, v: e.relics });
    }
  }

  private moveWalls(t: number): void {
    this.nextWallsAt = t + MAZE.moveWallsEveryMs;
    if (!this.movers.length) return;
    for (const m of this.movers) {
      const closing = !m.closed;
      // Un mur ne se referme pas sur quelqu'un qui le traverse.
      if (closing && this.someoneCrossing(m.c, m.bit)) continue;
      m.closed = closing;
      this.setWall(m.c, m.bit, closing);
    }
    this.layoutSeq++;
    this.pending.push({ k: "walls" });
  }

  private someoneCrossing(c: number, bit: number): boolean {
    const d = DIRS.find((e) => e.bit === bit)!;
    const a = this.xy(c);
    const b = { x: a.x + d.dx, y: a.y + d.dy };
    const between = (p: { x: number; y: number }) =>
      p.x >= Math.min(a.x, b.x) && p.x <= Math.max(a.x, b.x) && p.y >= Math.min(a.y, b.y) && p.y <= Math.max(a.y, b.y) &&
      !(Number.isInteger(p.x) && Number.isInteger(p.y));
    return [...this.explorers.values(), ...this.creatures].some((p) => between(p));
  }

  private respawnItems(t: number): void {
    if (!this.respawns.length) return;
    const due = this.respawns.filter((r) => t >= r.at);
    if (!due.length) return;
    this.respawns = this.respawns.filter((r) => t < r.at);
    for (const r of due) this.spawnItem(r.kind);
  }

  private spawnItem(kind: MazeItem["kind"]): void {
    const busy = new Set([...this.items.values()].map((i) => i.cell));
    const occupied = new Set([...this.explorers.values()].map((e) => this.idx(Math.round(e.x), Math.round(e.y))));
    const ok = (c: number) => !busy.has(c) && !occupied.has(c) && c !== this.exit && !this.starts.includes(c) && !this.isPortal(c);
    // Les reliques se cachent de préférence au fond des culs-de-sac (dont les pièces secrètes).
    const pool = kind === "relic" && this.rand() < 0.6 ? this.deadEnds.filter(ok) : [];
    const cells = pool.length ? pool : Array.from({ length: this.walls.length }, (_, c) => c).filter(ok);
    if (!cells.length) return;
    const cell = cells[Math.floor(this.rand() * cells.length)]!;
    const id = this.nextId++;
    this.items.set(id, { id, cell, kind });
  }

  private isPortal(c: number): boolean {
    return this.portals.some((p) => p[0] === c || p[1] === c);
  }

  shift(ms: number): void {
    this.time += ms;
    this.nextWallsAt += ms;
    for (const r of this.respawns) r.at += ms;
    for (const e of this.explorers.values()) {
      for (const k of ["frozenUntil", "guardUntil", "boostUntil", "revelioAt", "portalAt", "escapedAt"] as const) if (e[k]) e[k] += ms;
    }
    for (const c of this.creatures) if (c.frozenUntil) c.frozenUntil += ms;
  }

  forfeit(id: string): void {
    this.explorers.delete(id);
  }

  ranking(): GameRank[] {
    const n = this.explorers.size;
    const list = [...this.explorers.values()].sort(
      (a, b) =>
        (a.escapedAt || Infinity) - (b.escapedAt || Infinity) || b.relics - a.relics || b.visited.size - a.visited.size,
    );
    const places = assignPlaces(
      list,
      (a, b) => a.escapedAt === b.escapedAt && a.relics === b.relics && a.visited.size === b.visited.size,
    );
    return list.map((e, i) => {
      const explore = Math.floor(e.visited.size / 12) * 2;
      const points = placementPoints(places[i]!, n) + e.relics * MAZE.relicPoints + (e.escapedAt ? MAZE.exitBonus : 0) + explore;
      const parts = [e.escapedAt ? "Sorti !" : "Pas sorti", `${e.relics} relique${e.relics > 1 ? "s" : ""}`, `${e.visited.size} cases`];
      return { id: e.id, place: places[i]!, points, summary: parts.join(" · ") };
    });
  }
}

