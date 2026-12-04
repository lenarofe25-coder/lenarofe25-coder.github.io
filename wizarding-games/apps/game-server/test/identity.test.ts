import { describe, expect, it } from "vitest";
import { PlayerRegistry, hashSecret, newSecret, secretMatches } from "../src/rooms/identity.ts";

describe("secrets", () => {
  it("compare un secret à son empreinte", () => {
    const secret = newSecret();
    expect(secretMatches(secret, hashSecret(secret))).toBe(true);
    expect(secretMatches(newSecret(), hashSecret(secret))).toBe(false);
  });
});

describe("PlayerRegistry", () => {
  it("relie un jeton à un joueur et une session au joueur", () => {
    const r = new PlayerRegistry();
    r.register("p1", "key-of-player-one");
    r.bind("p1", "s1");
    expect(r.findByKey("key-of-player-one")).toBe("p1");
    expect(r.findByKey("someone-else-key")).toBeUndefined();
    expect(r.playerOf("s1")).toBe("p1");
    expect(r.sessionOf("p1")).toBe("s1");
  });

  it("une nouvelle session remplace l'ancienne, qui perd le contrôle", () => {
    const r = new PlayerRegistry();
    r.register("p1", "key-of-player-one");
    r.bind("p1", "s1");
    expect(r.bind("p1", "s2")).toBe("s1");
    expect(r.playerOf("s1")).toBeUndefined();
    expect(r.playerOf("s2")).toBe("p1");
    // Le départ tardif de l'ancienne session ne délie pas la nouvelle.
    expect(r.unbindSession("s1")).toBeUndefined();
    expect(r.sessionOf("p1")).toBe("s2");
  });

  it("retire complètement un joueur", () => {
    const r = new PlayerRegistry();
    r.register("p1", "key-of-player-one");
    r.bind("p1", "s1");
    r.remove("p1");
    expect(r.findByKey("key-of-player-one")).toBeUndefined();
    expect(r.playerOf("s1")).toBeUndefined();
  });
});
