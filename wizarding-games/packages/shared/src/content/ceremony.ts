import type { HouseId } from "../houses.ts";

/**
 * Cérémonie d'ouverture : séquence identique sur tous les écrans, cadencée par le serveur.
 * Les maisons sont présentées dans l'ordre traditionnel ; une maison sans joueur est sautée.
 */
export const CEREMONY = {
  openingMs: 7000,
  houseMs: 6500,
  finaleMs: 8000,
  houseOrder: ["gryffindor", "hufflepuff", "ravenclaw", "slytherin"] as HouseId[],
} as const;

export type CeremonyStage = "" | "opening" | `house:${HouseId}` | "finale" | "done";

export function stageHouse(stage: string): HouseId | null {
  return stage.startsWith("house:") ? (stage.slice(6) as HouseId) : null;
}
