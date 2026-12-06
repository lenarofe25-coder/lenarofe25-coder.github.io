import { describe, expect, it } from "vitest";
import { DIRS, HOUSE_BATTLE, MAZE, SNITCH_TOTAL_HOOPS, decodeWalls, makeRecipe, seededRandom } from "@wg/shared";
import {
  HouseBattleSim,
  MazeSim,
  PotionSim,
  SnitchSim,
  housesPilot,
  mazePilot,
  potionPilot,
  snitchPilot,
  type ArenaFx,
} from "../src/index.ts";

function ids(n: number): string[] {
  return Array.from({ length: n }, (_, i) => `p${i}`);
}

describe("Course du Vif d'or", () => {
  it("un pilote qui vise les anneaux finit ses trois tours et est classé premier", () => {
    const sim = new SnitchSim(ids(3), 0, 7);
    const fx: ArenaFx[] = [];
    let t = 0;
    while (!sim.riders.get("p0")!.finishedAt && t < 200_000) {
      const r = sim.riders.get("p0")!;
      const d = snitchPilot(r);
      sim.setInput("p0", d.x, d.y);
      t += 50;
      fx.push(...sim.step(t));
    }
    const p0 = sim.riders.get("p0")!;
    expect(p0.finishedAt).toBeGreaterThan(0);
    expect(p0.hoops).toBe(SNITCH_TOTAL_HOOPS);
    expect(fx.filter((f) => f.k === "hoop" && f.id === "p0").length).toBe(SNITCH_TOTAL_HOOPS);
    const rank = sim.ranking();
    expect(rank[0]!.id).toBe("p0");
    expect(rank[0]!.place).toBe(1);
    // Les deux immobiles sont à égalité parfaite ou départagés par la distance, jamais devant.
    expect(rank.slice(1).every((r) => r.place >= 2)).toBe(true);
  });

  it("refuse une action en recharge et décale les délais pendant une pause", () => {
    const sim = new SnitchSim(ids(2), 0);
    expect(sim.action("p0", "boost", 0).ok).toBe(true);
    expect(sim.action("p0", "boost", 100).ok).toBe(false);
    sim.shift(10_000);
    expect(sim.action("p0", "boost", 10_500).ok).toBe(false);
    expect(sim.action("p0", "fly", 20_000).ok).toBe(false);
  });
});

describe("Cours de potions", () => {
  it("les recettes générées sont valides (ingrédients distincts, une chauffe, zone dans 0–1)", () => {
    const rand = seededRandom(3);
    for (let i = 0; i < 200; i++) {
      const r = makeRecipe(rand, i % 4);
      const adds = r.steps.filter((s) => s.k === "add");
      expect(adds.length).toBeGreaterThanOrEqual(2);
      expect(new Set(adds.map((s) => (s.k === "add" ? s.ing : ""))).size).toBe(adds.length);
      const heats = r.steps.filter((s) => s.k === "heat");
      expect(heats.length).toBe(1);
      const h = heats[0]!;
      if (h.k === "heat") expect(h.min > 0 && h.max < 1 && h.min < h.max).toBe(true);
    }
  });

  it("un élève appliqué réussit plusieurs potions, un maladroit fait exploser son chaudron", () => {
    const sim = new PotionSim(["good", "bad"], 0, 11);
    const fx: ArenaFx[] = [];
    for (let t = 50; t <= 60_000; t += 50) {
      fx.push(...sim.step(t));
      const b = sim.brewers.get("good")!;
      if (t >= b.restUntil) {
        const a = potionPilot(b.recipe, b);
        if (a) expect(sim.action("good", a, t)).toEqual({ ok: true });
      }
    }
    const bad = sim.brewers.get("bad")!;
    const wrong = bad.recipe.steps[0]!.k === "stir" ? "heat" : "stir";
    sim.action("bad", wrong, 60_000);
    const good = sim.brewers.get("good")!;
    expect(good.potions).toBeGreaterThanOrEqual(4);
    expect(good.fails).toBe(0);
    expect(bad.fails).toBe(1);
    expect(fx.some((f) => f.k === "brew" && f.id === "good")).toBe(true);
    expect(fx.some((f) => f.k === "event")).toBe(true);
    const rank = sim.ranking();
    expect(rank[0]!.id).toBe("good");
    expect(rank[0]!.points).toBeGreaterThan(rank[1]!.points);
  });

  it("une chauffe trop longue fait déborder le chaudron", () => {
    const sim = new PotionSim(["a"], 0, 5);
    const b = sim.brewers.get("a")!;
    let t = 0;
    while (b.recipe.steps[b.step]!.k !== "heat") {
      t += 100;
      sim.action("a", potionPilot(b.recipe, b)!, t);
    }
    sim.action("a", "heat", t + 100);
    sim.step(t + 100 + 2500);
    expect(b.fails).toBe(1);
    expect(b.status).toBe("fail");
    // Puis une nouvelle recette arrive.
    const seq = b.recipeSeq;
    sim.step(t + 100 + 5000);
    expect(b.recipeSeq).toBe(seq + 1);
    expect(b.step).toBe(0);
  });
});

/** Toutes les cases sont reliées, murs mobiles fermés et passages secrets cachés compris. */
function connected(walls: number[], cols: number): boolean {
  const seen = new Set([0]);
  const queue = [0];
  while (queue.length) {
    const c = queue.pop()!;
    const x = c % cols;
    const y = Math.floor(c / cols);
    for (const d of DIRS) {
      if (walls[c]! & d.bit) continue;
      const n = (y + d.dy) * cols + x + d.dx;
      if (!seen.has(n)) {
        seen.add(n);
        queue.push(n);
      }
    }
  }
  return seen.size === walls.length;
}

describe("Labyrinthe interdit", () => {
  it("génère un labyrinthe cohérent et toujours connexe, quelle que soit la graine", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const sim = new MazeSim(ids(12), 0, seed);
      const walls = sim.walls;
      // Murs symétriques entre voisins et bord fermé.
      for (let c = 0; c < walls.length; c++) {
        const x = c % MAZE.cols;
        const y = Math.floor(c / MAZE.cols);
        for (const d of DIRS) {
          const nx = x + d.dx;
          const ny = y + d.dy;
          if (nx < 0 || ny < 0 || nx >= MAZE.cols || ny >= MAZE.rows) expect(walls[c]! & d.bit).toBeTruthy();
          else expect(Boolean(walls[c]! & d.bit)).toBe(Boolean(walls[ny * MAZE.cols + nx]! & d.opposite));
        }
      }
      // Tout reste atteignable même avec les murs mobiles fermés.
      const allClosed = [...walls];
      for (const m of sim.movers) {
        const d = DIRS.find((e) => e.bit === m.bit)!;
        allClosed[m.c]! |= m.bit;
        allClosed[m.c + d.dx + d.dy * MAZE.cols]! |= d.opposite;
      }
      expect(connected(allClosed, MAZE.cols)).toBe(true);
      expect(sim.secrets.length).toBeGreaterThan(0);
      expect(sim.portals.length).toBe(2);
      expect(decodeWalls(sim.layout().walls)).toEqual(walls);
    }
  });

  it("un explorateur guidé ramasse trois reliques et sort ; Révélio ouvre les passages proches", () => {
    const sim = new MazeSim(ids(2), 0, 4);
    sim.creatures.length = 0; // Pas d'acromantule pour ce parcours.
    const fx: ArenaFx[] = [];
    let t = 0;
    const me = sim.explorers.get("p0")!;
    while (!me.escapedAt && t < 200_000) {
      const goals =
        me.relics >= MAZE.relicsToExit
          ? new Set([sim.exit])
          : new Set([...sim.items.values()].filter((i) => i.kind === "relic").map((i) => i.cell));
      const moving = me.tx >= 0;
      const d = mazePilot({ x: me.x, y: me.y, dx: moving ? me.tx - me.x : 0, dy: moving ? me.ty - me.y : 0 }, sim.walls, MAZE.cols, goals);
      sim.setInput("p0", d.x, d.y);
      t += 50;
      fx.push(...sim.step(t));
    }
    expect(me.escapedAt).toBeGreaterThan(0);
    expect(me.relics).toBeGreaterThanOrEqual(3);
    expect(fx.filter((f) => f.k === "relic" && f.id === "p0").length).toBeGreaterThanOrEqual(3);
    expect(sim.ranking()[0]).toMatchObject({ id: "p0", place: 1 });
    expect(fx.some((f) => f.k === "walls")).toBe(t > MAZE.moveWallsEveryMs);

    // Révélio au pied d'un passage secret.
    const sim2 = new MazeSim(ids(1), 0, 9);
    const s = sim2.secrets[0]!;
    const e = sim2.explorers.get("p0")!;
    e.x = s.c % MAZE.cols;
    e.y = Math.floor(s.c / MAZE.cols);
    const seq = sim2.layoutSeq;
    expect(sim2.action("p0", "revelio", 10)).toEqual({ ok: true });
    expect(s.open).toBe(true);
    expect(sim2.walls[s.c]! & s.bit).toBe(0);
    expect(sim2.layoutSeq).toBeGreaterThan(seq);
    expect(sim2.action("p0", "revelio", 20).ok).toBe(false);
  });

  it("une acromantule renvoie au départ et fait perdre une relique", () => {
    const sim = new MazeSim(ids(1), 0, 2);
    const e = sim.explorers.get("p0")!;
    e.relics = 2;
    const c = sim.creatures[0]!;
    e.x = c.x;
    e.y = c.y;
    sim.step(20);
    expect(e.relics).toBe(1);
    expect(e.caught).toBe(1);
    expect(sim.idx(e.x, e.y)).toBe(e.start);
    expect(e.frozenUntil).toBeGreaterThan(20);
  });
});

describe("Bataille des quatre maisons", () => {
  const players = [
    { id: "g1", house: "gryffindor" as const },
    { id: "s1", house: "slytherin" as const },
    { id: "s2", house: "slytherin" as const },
    { id: "s3", house: "slytherin" as const },
  ];

  it("rapporter des reliques fait gagner sa maison ; le classement se fait à la moyenne par membre", () => {
    const sim = new HouseBattleSim(players, 0, 3);
    for (let t = 50; t <= 40_000; t += 50) {
      const g = sim.warriors.get("g1")!;
      const d = housesPilot(g, [...sim.relics.values()], HOUSE_BATTLE.bases.gryffindor);
      sim.setInput("g1", d.x, d.y);
      sim.step(t);
    }
    const g = sim.warriors.get("g1")!;
    expect(g.deposits).toBeGreaterThanOrEqual(3);
    expect(sim.bank.gryffindor).toBe(g.deposits);
    // Serpentard (trois sorciers) a autant de reliques au total qu'un seul Gryffondor : sa moyenne est 3 fois moindre.
    sim.bank.slytherin = sim.bank.gryffindor;
    const houses = sim.houseRanking();
    expect(houses[0]!.house).toBe("gryffindor");
    expect(houses.map((h) => h.house)).toEqual(["gryffindor", "slytherin"]);
    const rank = sim.ranking();
    expect(rank[0]!.id).toBe("g1");
    expect(rank[0]!.points).toBe(HOUSE_BATTLE.housePlacePoints[0] + g.score);
  });

  it("Stupéfix fait lâcher la relique, Protego le bloque, Capturer vole dans un camp adverse", () => {
    const sim = new HouseBattleSim(players, 0, 1);
    const g = sim.warriors.get("g1")!;
    const s = sim.warriors.get("s1")!;
    s.x = 700;
    s.y = 230;
    s.carrying = true;
    g.x = 760;
    g.y = 230;
    sim.step(10);
    const before = sim.relics.size;
    expect(sim.action("g1", "attack", 10)).toEqual({ ok: true });
    expect(s.carrying).toBe(false);
    expect(s.stunUntil).toBeGreaterThan(10);
    expect(sim.relics.size).toBe(before + 1);
    expect(sim.action("g1", "attack", 20).ok).toBe(false);

    const s2 = sim.warriors.get("s2")!;
    s2.x = 780;
    s2.y = 250;
    sim.step(2950);
    expect(sim.action("s2", "defend", 2950)).toEqual({ ok: true });
    // s1 n'est plus stupéfixé ; seul s2 est à portée et protégé.
    s.x = 1400;
    expect(sim.action("g1", "attack", 3000)).toEqual({ ok: true });
    expect(s2.stunUntil).toBe(0);

    // Vol : Gryffondor entre dans le camp de Serpentard qui a deux reliques.
    sim.bank.slytherin = 2;
    g.x = HOUSE_BATTLE.bases.slytherin.x;
    g.y = HOUSE_BATTLE.bases.slytherin.y;
    s.x = 200;
    s.y = 800;
    s2.x = 200;
    s2.y = 800;
    sim.warriors.get("s3")!.x = 200;
    sim.warriors.get("s3")!.y = 800;
    expect(sim.action("g1", "capture", 3100)).toEqual({ ok: true });
    sim.step(3100 + HOUSE_BATTLE.captureMs + 50);
    expect(g.carrying).toBe(true);
    expect(g.steals).toBe(1);
    expect(sim.bank.slytherin).toBe(1);
    expect(sim.action("g1", "capture", 6000).ok).toBe(false);
  });
});
