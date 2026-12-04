import { describe, expect, it } from "vitest";
import {
  ClockSync,
  HOUSE_IDS,
  HOUSES,
  checkNickname,
  generateRoomCode,
  isActionId,
  isHouseId,
  isRoomCode,
  isWellFormedSecret,
  nicknameKey,
  normalizeRoomCode,
} from "../src/index.ts";

describe("codes de salle", () => {
  it("génère des codes valides de 4 caractères sans caractères ambigus", () => {
    for (let i = 0; i < 500; i++) {
      const code = generateRoomCode();
      expect(isRoomCode(code)).toBe(true);
      expect(code).not.toMatch(/[01OIL]/);
    }
  });
  it("normalise la saisie", () => {
    expect(normalizeRoomCode(" ab-cd ")).toBe("ABCD");
    expect(isRoomCode("ab2d")).toBe(false);
    expect(isRoomCode("AB0D")).toBe(false);
    expect(isRoomCode("ABCDE")).toBe(false);
  });
});

describe("pseudos", () => {
  it("nettoie et borne la longueur", () => {
    expect(checkNickname("  Harry   P  ")).toEqual({ ok: true, value: "Harry P" });
    expect(checkNickname("a").ok).toBe(false);
    expect(checkNickname("x".repeat(17)).ok).toBe(false);
    expect(checkNickname(42).ok).toBe(false);
    expect(checkNickname("<b>Luna</b>")).toEqual({ ok: true, value: "bLuna/b" });
    expect(checkNickname("Lu​na")).toEqual({ ok: true, value: "Luna" });
  });
  it("compte les caractères, pas les octets", () => {
    expect(checkNickname("🦁🦁🦁🦁🦁🦁🦁🦁🦁🦁🦁🦁🦁🦁🦁🦁").ok).toBe(true);
  });
  it("considère identiques deux pseudos qui ne diffèrent que par la casse ou les accents", () => {
    expect(nicknameKey("Hermione")).toBe(nicknameKey("HERMIÔNE"));
    expect(nicknameKey("Léna")).toBe(nicknameKey("lena"));
  });
});

describe("maisons", () => {
  it("expose exactement les quatre maisons de Poudlard", () => {
    expect(HOUSE_IDS).toEqual(["gryffindor", "slytherin", "ravenclaw", "hufflepuff"]);
    expect(Object.values(HOUSES).map((h) => h.name)).toEqual(["Gryffondor", "Serpentard", "Serdaigle", "Poufsouffle"]);
    expect(isHouseId("ravenclaw")).toBe(true);
    expect(isHouseId("durmstrang")).toBe(false);
  });
});

describe("secrets et identifiants d'action", () => {
  it("valide la forme", () => {
    expect(isWellFormedSecret("abcdefghijklmnop")).toBe(true);
    expect(isWellFormedSecret("short")).toBe(false);
    expect(isWellFormedSecret("abc def ghi jkl mno")).toBe(false);
    expect(isActionId("a1b2")).toBe(true);
    expect(isActionId("")).toBe(false);
    expect(isActionId({})).toBe(false);
  });
});

describe("synchronisation d'horloge", () => {
  it("estime le décalage serveur à partir des allers-retours", () => {
    const sync = new ClockSync();
    // Serveur en avance de 5 s, RTT de 100 ms.
    sync.addSample(1000, 6050, 1100);
    sync.addSample(2000, 7050, 2100);
    expect(sync.offset).toBeCloseTo(5000, 0);
    expect(sync.rtt).toBe(100);
    expect(sync.serverNow(3000)).toBe(8000);
  });
  it("privilégie les échantillons au plus faible RTT", () => {
    const sync = new ClockSync();
    sync.addSample(0, 5010, 20); // RTT 20 → offset 5000
    sync.addSample(0, 9000, 2000); // RTT 2000, mesure aberrante → offset 8000
    sync.addSample(0, 5010, 20);
    expect(sync.offset).toBeCloseTo(5000, 0);
  });
  it("l'aller-retour récent suit une dégradation du réseau, le meilleur reste pour l'horloge", () => {
    const sync = new ClockSync();
    for (const rtt of [20, 25, 22, 300, 320]) sync.addSample(0, 1000, rtt);
    expect(sync.rtt).toBe(20);
    expect(sync.recentRtt).toBe(300);
  });
  it("calcule le temps restant avant une échéance serveur", () => {
    const sync = new ClockSync();
    sync.addSample(0, 1000, 0); // décalage +1000
    expect(sync.remaining(11_000, 5000)).toBe(5000);
    expect(sync.remaining(0, 5000)).toBe(0);
    expect(sync.remaining(100, 5000)).toBe(0);
  });
});
