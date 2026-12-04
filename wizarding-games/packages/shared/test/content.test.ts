import { describe, expect, it } from "vitest";
import {
  CHARACTERS,
  missingStep,
  HOUSE_IDS,
  MAX_PLAYERS,
  encodeLook,
  encodeWand,
  formatWandLength,
  isCharacterId,
  isLobbySpell,
  isMagicColor,
  parseLook,
  parseWand,
  startBlocker,
} from "../src/index.ts";

describe("personnages", () => {
  it("assez de personnages pour 12 joueurs, identifiants uniques, chaque maison représentée", () => {
    expect(CHARACTERS.length).toBeGreaterThanOrEqual(MAX_PLAYERS);
    expect(new Set(CHARACTERS.map((c) => c.id)).size).toBe(CHARACTERS.length);
    for (const h of HOUSE_IDS) expect(CHARACTERS.filter((c) => c.house === h).length).toBeGreaterThanOrEqual(3);
  });
  it("les personnages principaux sont présents", () => {
    for (const id of ["harry", "hermione", "ron", "draco", "luna", "neville", "ginny", "cedric", "cho"]) expect(isCharacterId(id)).toBe(true);
    expect(isCharacterId("custom")).toBe(true);
    expect(isCharacterId("voldemort")).toBe(false);
  });
  it("chaque apparence et chaque baguette est valide et se ré-encode à l'identique", () => {
    for (const c of CHARACTERS) {
      expect(parseLook(encodeLook(c.look))).toEqual(c.look);
      expect(parseWand(encodeWand(c.wand))).toEqual(c.wand);
    }
  });
});

describe("apparence personnalisée", () => {
  it("refuse les valeurs inconnues et les accessoires réservés", () => {
    expect(parseLook("messy.black.s2.green.oval.glasses", { customOnly: true })).not.toBeNull();
    expect(parseLook("messy.black.s2.green.oval.scar", { customOnly: true })).toBeNull();
    expect(parseLook("mohawk.black.s2.green.oval.")).toBeNull();
    expect(parseLook("messy.black.s2.green.oval.glasses+glasses")).toBeNull();
    expect(parseLook("messy.black.s2.green")).toBeNull();
    expect(parseLook(42)).toBeNull();
    expect(parseLook("__proto__.black.s2.green.oval.")).toBeNull();
  });
});

describe("baguettes", () => {
  it("valide bois, cœur, longueur et manche", () => {
    expect(parseWand("houx.phenix.275.classique")).toEqual({ wood: "houx", core: "phenix", length: 275, handle: "classique" });
    expect(parseWand("houx.phenix.276.classique")).toBeNull();
    expect(parseWand("houx.phenix.500.classique")).toBeNull();
    expect(parseWand("plastique.phenix.275.classique")).toBeNull();
    expect(parseWand("houx.basilic.275.classique")).toBeNull();
    expect(formatWandLength(275)).toBe("27,5 cm");
    expect(formatWandLength(330)).toBe("33 cm");
  });
});

describe("divers", () => {
  it("couleurs et sorts", () => {
    expect(isMagicColor("emeraude")).toBe(true);
    expect(isMagicColor("toString")).toBe(false);
    expect(isLobbySpell("lumos")).toBe(true);
    expect(isLobbySpell("avada")).toBe(false);
  });
  it("conditions de lancement", () => {
    const ok = { ready: true, connected: true, house: "gryffindor", character: "harry" };
    expect(startBlocker([ok])).toMatch(/au moins/);
    expect(startBlocker([ok, { ...ok, ready: false }])).toMatch(/pas encore prêt/);
    expect(startBlocker([ok, { ...ok, connected: false }])).toMatch(/déconnecté/);
    expect(startBlocker([ok, ok])).toBeNull();
  });
});

describe("missingStep", () => {
  const full = { character: "harry", look: "", house: "gryffindor", wand: "houx.phenix.275.classique", color: "or" };
  it("guide le joueur étape par étape", () => {
    expect(missingStep({ ...full, character: "" })?.step).toBe("character");
    expect(missingStep({ ...full, character: "custom" })?.step).toBe("look");
    expect(missingStep({ ...full, character: "custom", look: "neat.brown.s2.brown.oval.scar" })?.step).toBe("look");
    expect(missingStep({ ...full, character: "custom", look: "neat.brown.s2.brown.oval.glasses" })).toBeNull();
    expect(missingStep({ ...full, house: "" })?.step).toBe("house");
    expect(missingStep({ ...full, wand: "" })?.step).toBe("wand");
    expect(missingStep({ ...full, color: "" })?.step).toBe("color");
    expect(missingStep(full)).toBeNull();
  });
});
