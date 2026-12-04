import { describe, expect, it } from "vitest";
import { ActionLedger } from "../src/index.ts";

describe("ActionLedger", () => {
  it("n'accepte chaque action qu'une fois par joueur", () => {
    const ledger = new ActionLedger();
    expect(ledger.accept("p1", "a1")).toBe(true);
    expect(ledger.accept("p1", "a1")).toBe(false);
    expect(ledger.accept("p2", "a1")).toBe(true);
  });
  it("reste borné en mémoire", () => {
    const ledger = new ActionLedger(3);
    for (const id of ["a", "b", "c", "d"]) expect(ledger.accept("p", id)).toBe(true);
    expect(ledger.accept("p", "d")).toBe(false);
    expect(ledger.accept("p", "a")).toBe(true); // oublié, le plus ancien
  });
  it("oublie un joueur retiré", () => {
    const ledger = new ActionLedger();
    ledger.accept("p", "x");
    ledger.forget("p");
    expect(ledger.accept("p", "x")).toBe(true);
  });
});
