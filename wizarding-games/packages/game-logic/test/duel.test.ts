import { describe, expect, it } from "vitest";
import { ARENA, DUEL_HP, DUEL_SPELLS, duelPoints, duelSpawn, housePointsFrom, placementPoints } from "@wg/shared";
import { DuelSim, segmentCircle, type DuelEvent } from "../src/index.ts";

/** Deux duellistes face à face sur une ligne dégagée (y = 680, entre les piliers). */
function faceToFace(gap = 600) {
  const y = 680;
  return new DuelSim(
    [
      { id: "a", x: 800 - gap / 2, y, aim: 0 },
      { id: "b", x: 800 + gap / 2, y, aim: Math.PI },
    ],
    0,
  );
}

/** Fait avancer la simulation par pas de 50 ms (comme le serveur) et collecte les événements. */
function run(sim: DuelSim, until: number): DuelEvent[] {
  const events: DuelEvent[] = [];
  for (let t = sim.time + 50; t <= until; t += 50) events.push(...sim.step(t));
  return events;
}

describe("Duel : sorts et collisions", () => {
  it("Expelliarmus part après l'illumination de la baguette, traverse l'arène et touche", () => {
    const sim = faceToFace();
    expect(sim.cast("a", "expelliarmus", 0)).toEqual({ ok: true });
    expect(sim.duelists.get("a")!.cast).toBe("expelliarmus");
    const early = sim.step(100);
    expect(early.some((e) => e.type === "fire")).toBe(false); // baguette encore en charge
    const events = run(sim, 1200);
    const fire = events.find((e) => e.type === "fire");
    expect(fire).toBeDefined();
    const hit = events.find((e) => e.type === "hit");
    expect(hit).toMatchObject({ target: "b", by: "a", spell: "expelliarmus", damage: DUEL_SPELLS.expelliarmus.damage });
    expect(sim.duelists.get("b")!.hp).toBe(DUEL_HP - DUEL_SPELLS.expelliarmus.damage);
    expect(sim.duelists.get("b")!.hitSeq).toBe(1);
    expect(sim.projectiles.size).toBe(0);
  });

  it("la trajectoire est rectiligne et recalculable par les écrans (x0 + v·(t − t0))", () => {
    const sim = faceToFace(900);
    sim.cast("a", "stupefix", 0);
    run(sim, 400);
    const p = [...sim.projectiles.values()][0]!;
    const dt = (sim.time - p.t0) / 1000;
    expect(p.x).toBeCloseTo(p.x0 + p.vx * dt, 3);
    expect(p.y).toBeCloseTo(p.y0 + p.vy * dt, 3);
  });

  it("temps de recharge : un second Expelliarmus immédiat est refusé", () => {
    const sim = faceToFace();
    sim.cast("a", "expelliarmus", 0);
    run(sim, 300);
    expect(sim.cast("a", "expelliarmus", 300)).toMatchObject({ ok: false });
    run(sim, DUEL_SPELLS.expelliarmus.cooldownMs);
    expect(sim.cast("a", "expelliarmus", DUEL_SPELLS.expelliarmus.cooldownMs)).toEqual({ ok: true });
  });

  it("Protego bloque réellement le sort (aucun dégât) puis retombe", () => {
    const sim = faceToFace();
    sim.cast("a", "expelliarmus", 0);
    sim.cast("b", "protego", 0);
    const events = run(sim, 900);
    expect(events.some((e) => e.type === "block" && e.target === "b")).toBe(true);
    expect(events.some((e) => e.type === "hit")).toBe(false);
    expect(sim.duelists.get("b")!.hp).toBe(DUEL_HP);
    // Le bouclier ne dure pas : un sort plus tard passe.
    sim.cast("a", "expelliarmus", 1500);
    run(sim, 2600);
    expect(sim.duelists.get("b")!.hp).toBe(DUEL_HP - DUEL_SPELLS.expelliarmus.damage);
  });

  it("esquive : un sorcier qui se déplace hors de la trajectoire n'est pas touché", () => {
    const sim = faceToFace(1000);
    sim.cast("a", "expelliarmus", 0);
    sim.setInput("b", 0, -1); // b remonte vers le fond de la salle
    sim.setInput("b", 0, -1);
    const events = run(sim, 1400);
    expect(events.some((e) => e.type === "hit")).toBe(false);
    expect(sim.duelists.get("b")!.hp).toBe(DUEL_HP);
  });

  it("Stupefix immobilise : ni déplacement ni sort pendant la durée", () => {
    const sim = faceToFace();
    sim.cast("a", "stupefix", 0);
    const events = run(sim, 900);
    const stun = events.find((e) => e.type === "stun");
    expect(stun).toBeDefined();
    const b = sim.duelists.get("b")!;
    expect(b.hp).toBe(DUEL_HP - DUEL_SPELLS.stupefix.damage);
    const x = b.x;
    sim.setInput("b", -1, 0);
    run(sim, 1200);
    expect(b.x).toBe(x);
    expect(sim.cast("b", "expelliarmus", 1200)).toEqual({ ok: false, reason: "Tu es stupéfixé !" });
    run(sim, 900 + DUEL_SPELLS.stupefix.stunMs);
    expect(b.x).toBeLessThan(x); // il repart
    expect(sim.cast("b", "expelliarmus", sim.time).ok).toBe(true);
  });

  it("Confringo explose et touche aussi les sorciers proches de l'impact", () => {
    const sim = new DuelSim(
      [
        { id: "a", x: 300, y: 680, aim: 0 },
        { id: "b", x: 900, y: 680, aim: Math.PI },
        { id: "c", x: 960, y: 740, aim: Math.PI },
        { id: "far", x: 1400, y: 450, aim: Math.PI },
      ],
      0,
    );
    sim.cast("a", "confringo", 0);
    const events = run(sim, 2000);
    expect(events.some((e) => e.type === "boom")).toBe(true);
    const hits = events.filter((e) => e.type === "hit");
    expect(hits.map((h) => (h as { target: string }).target).sort()).toEqual(["b", "c"]);
    expect(sim.duelists.get("b")!.hp).toBe(DUEL_HP - DUEL_SPELLS.confringo.damage);
    expect(sim.duelists.get("c")!.hp).toBeGreaterThan(sim.duelists.get("b")!.hp);
    expect(sim.duelists.get("far")!.hp).toBe(DUEL_HP);
  });

  it("les piliers arrêtent les sorts", () => {
    const [pillar] = ARENA.pillars;
    const sim = new DuelSim(
      [
        { id: "a", x: pillar.x - 250, y: pillar.y, aim: 0 },
        { id: "b", x: pillar.x + 250, y: pillar.y, aim: Math.PI },
      ],
      0,
    );
    sim.cast("a", "expelliarmus", 0);
    const events = run(sim, 1000);
    expect(events.some((e) => e.type === "wall")).toBe(true);
    expect(sim.duelists.get("b")!.hp).toBe(DUEL_HP);
  });

  it("deux sorts adverses qui se croisent s'annulent", () => {
    const sim = faceToFace(900);
    sim.cast("a", "expelliarmus", 0);
    sim.cast("b", "expelliarmus", 0);
    const events = run(sim, 1200);
    expect(events.some((e) => e.type === "clash")).toBe(true);
    expect(sim.duelists.get("a")!.hp).toBe(DUEL_HP);
    expect(sim.duelists.get("b")!.hp).toBe(DUEL_HP);
  });

  it("la visée assistée corrige un léger écart vers l'adversaire", () => {
    const sim = faceToFace(800);
    sim.setInput("a", Math.cos(0.3), Math.sin(0.3)); // 17° au-dessous de b
    sim.setInput("a", 0, 0);
    sim.cast("a", "expelliarmus", 0);
    run(sim, 1200);
    expect(sim.duelists.get("b")!.hp).toBeLessThan(DUEL_HP);
  });

  it("le sorcier reste sur le sol de l'arène et ne traverse pas les piliers", () => {
    const sim = faceToFace();
    sim.setInput("a", -1, 0);
    sim.setInput("b", 0, 1);
    run(sim, 6000);
    expect(sim.duelists.get("a")!.x).toBe(ARENA.floor.minX);
    expect(sim.duelists.get("b")!.y).toBe(ARENA.floor.maxY);
    const p = ARENA.pillars[0];
    const s2 = new DuelSim([{ id: "x", x: p.x - 120, y: p.y, aim: 0 }, { id: "y", x: 1400, y: 450, aim: 0 }], 0);
    s2.setInput("x", 1, 0);
    run(s2, 1000);
    const d = s2.duelists.get("x")!;
    expect(Math.hypot(d.x - p.x, d.y - p.y)).toBeGreaterThanOrEqual(p.r + ARENA.wizardRadius * 0.8 - 0.01);
  });

  it("la pause décale toutes les échéances", () => {
    const sim = faceToFace(1000);
    sim.cast("a", "stupefix", 0);
    run(sim, 300);
    const p = [...sim.projectiles.values()][0]!;
    const t0 = p.t0;
    sim.shift(5000);
    expect(p.t0).toBe(t0 + 5000);
    expect(sim.time).toBe(5300);
    expect(sim.duelists.get("a")!.readyAt.stupefix).toBe(DUEL_SPELLS.stupefix.cooldownMs + 5000);
  });
});

describe("Duel : éliminations et classement", () => {
  it("un sorcier à 0 PV est éliminé, ne peut plus attaquer, le dernier en vie gagne", () => {
    const sim = faceToFace();
    let t = 0;
    while (sim.duelists.get("b")!.alive && t < 30_000) {
      sim.cast("a", "expelliarmus", t);
      t += 750;
      run(sim, t);
      // b recule à chaque coup : on le ramène face à a.
      const b = sim.duelists.get("b")!;
      b.x = 1100;
      b.y = 680;
    }
    const b = sim.duelists.get("b")!;
    expect(b.alive).toBe(false);
    expect(b.hp).toBe(0);
    expect(b.eliminatedBy).toBe("a");
    expect(sim.duelists.get("a")!.kos).toBe(1);
    expect(sim.decided).toBe(true);
    expect(sim.cast("b", "expelliarmus", t)).toEqual({ ok: false, reason: "Tu es éliminé : regarde la fin du duel." });
    const rank = sim.ranking();
    expect(rank.map((r) => [r.id, r.place])).toEqual([
      ["a", 1],
      ["b", 2],
    ]);
  });

  it("classement : survivants par PV, puis éliminés du dernier au premier", () => {
    const sim = new DuelSim(
      ["w", "x", "y", "z"].map((id, i) => ({ id, ...duelSpawn(i, 4) })),
      0,
    );
    const d = (id: string) => sim.duelists.get(id)!;
    d("y").hp = 0;
    d("y").alive = false;
    d("y").eliminatedAt = 100;
    d("z").alive = false;
    d("z").hp = 0;
    d("z").eliminatedAt = 50;
    d("w").hp = 40;
    d("x").hp = 70;
    expect(sim.ranking().map((r) => r.id)).toEqual(["x", "w", "y", "z"]);
  });

  it("égalité parfaite (éliminés au même instant) : même place", () => {
    const sim = new DuelSim([0, 1, 2].map((i) => ({ id: `p${i}`, ...duelSpawn(i, 3) })), 0);
    for (const id of ["p1", "p2"]) {
      const d = sim.duelists.get(id)!;
      d.alive = false;
      d.hp = 0;
      d.eliminatedAt = 500;
    }
    const r = sim.ranking();
    expect(r.map((e) => e.place)).toEqual([1, 2, 2]);
  });

  it("forfait d'un joueur exclu", () => {
    const sim = faceToFace();
    expect(sim.forfeit("b")[0]).toMatchObject({ type: "ko", target: "b" });
    expect(sim.decided).toBe(true);
  });

  it("points : place, bonus d'élimination, moyenne par maison", () => {
    expect(placementPoints(1, 12)).toBe(100);
    expect(placementPoints(12, 12)).toBe(10);
    expect(placementPoints(2, 2)).toBe(10);
    expect(duelPoints(1, 4, 3)).toBe(145);
    expect(housePointsFrom([100, 40])).toBe(70);
    expect(housePointsFrom([])).toBe(0);
  });

  it("départs : 12 places distinctes, sur le sol, tournées vers le centre", () => {
    const spots = Array.from({ length: 12 }, (_, i) => duelSpawn(i, 12));
    for (const s of spots) {
      expect(s.x).toBeGreaterThanOrEqual(ARENA.floor.minX);
      expect(s.x).toBeLessThanOrEqual(ARENA.floor.maxX);
      expect(s.y).toBeGreaterThanOrEqual(ARENA.floor.minY);
      expect(s.y).toBeLessThanOrEqual(ARENA.floor.maxY);
    }
    for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) expect(Math.hypot(spots[i]!.x - spots[j]!.x, spots[i]!.y - spots[j]!.y)).toBeGreaterThan(80);
  });

  it("collision segment / cercle", () => {
    expect(segmentCircle(0, 0, 10, 0, 20, 0, 5)).toBeNull();
    expect(segmentCircle(0, 0, 20, 0, 20, 0, 5)).toBeCloseTo(0.75);
    expect(segmentCircle(0, 0, 20, 0, 0, 0, 5)).toBe(0);
  });
});
