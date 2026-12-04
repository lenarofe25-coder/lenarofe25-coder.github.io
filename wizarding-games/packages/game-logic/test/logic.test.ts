import { describe, expect, it } from "vitest";
import { HALL } from "@wg/shared";
import { PausableTimer, sanitizeDirection, sortingHat, spawnPoint, stepMover } from "../src/index.ts";

describe("PausableTimer", () => {
  it("expire à l'échéance", () => {
    const t = new PausableTimer();
    t.start(1000, 0);
    expect(t.deadline).toBe(1000);
    expect(t.expired(999)).toBe(false);
    expect(t.expired(1000)).toBe(true);
  });
  it("la pause fige le temps restant", () => {
    const t = new PausableTimer();
    t.start(1000, 0);
    t.pause(400);
    expect(t.deadline).toBe(0);
    expect(t.remaining(5000)).toBe(600);
    expect(t.expired(5000)).toBe(false);
    t.resume(5000);
    expect(t.deadline).toBe(5600);
    expect(t.expired(5599)).toBe(false);
    expect(t.expired(5600)).toBe(true);
  });
});

describe("Choixpeau", () => {
  it("tire toujours une maison valide et favorise les maisons peu nombreuses", () => {
    const counts = { gryffindor: 5, slytherin: 5, ravenclaw: 5, hufflepuff: 0 };
    let huff = 0;
    let seed = 1;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2000; i++) if (sortingHat(counts, rnd) === "hufflepuff") huff++;
    expect(huff / 2000).toBeGreaterThan(0.5); // poids 1 contre 3 × 1/6
    expect(sortingHat({}, () => 0.999999)).toBe("hufflepuff");
    expect(sortingHat({}, () => 0)).toBe("gryffindor");
  });
});

describe("déplacements", () => {
  it("normalise le joystick et applique une zone morte", () => {
    const d = sanitizeDirection(3, 4)!;
    expect(d.x).toBeCloseTo(0.6);
    expect(d.y).toBeCloseTo(0.8);
    expect(sanitizeDirection(0.01, 0.02)).toEqual({ x: 0, y: 0 });
    expect(sanitizeDirection("a", 0)).toBeNull();
    expect(sanitizeDirection(Number.NaN, 0)).toBeNull();
  });
  it("avance, oriente et reste sur le sol de la salle", () => {
    const m = { x: 800, y: 600, inputX: 1, inputY: 0, facing: -1 };
    stepMover(m, 100);
    expect(m.x).toBeCloseTo(800 + HALL.speed * 0.1);
    expect(m.facing).toBe(1);
    for (let i = 0; i < 100; i++) stepMover(m, 100);
    expect(m.x).toBe(HALL.floor.maxX);
    m.inputX = 0;
    m.inputY = -1;
    for (let i = 0; i < 100; i++) stepMover(m, 100);
    expect(m.y).toBe(HALL.floor.minY);
  });
  it("les points d'arrivée sont sur le sol", () => {
    for (let i = 0; i < 12; i++) {
      const p = spawnPoint(i);
      expect(p.x).toBeGreaterThanOrEqual(HALL.floor.minX);
      expect(p.x).toBeLessThanOrEqual(HALL.floor.maxX);
      expect(p.y).toBeGreaterThanOrEqual(HALL.floor.minY);
      expect(p.y).toBeLessThanOrEqual(HALL.floor.maxY);
    }
  });
});
