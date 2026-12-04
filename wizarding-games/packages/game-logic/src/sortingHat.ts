import { HOUSE_IDS, type HouseId } from "@wg/shared";

/**
 * Le Choixpeau : tire une maison au hasard, en favorisant les maisons qui ont le moins d'élèves
 * (poids 1 / (1 + effectif)). Aucune maison n'est exclue : le hasard garde le dernier mot.
 */
export function sortingHat(counts: Partial<Record<HouseId, number>>, random: () => number = Math.random): HouseId {
  const weights = HOUSE_IDS.map((h) => 1 / (1 + (counts[h] ?? 0)));
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = random() * total;
  for (let i = 0; i < HOUSE_IDS.length; i++) {
    roll -= weights[i]!;
    if (roll < 0) return HOUSE_IDS[i]!;
  }
  return HOUSE_IDS[HOUSE_IDS.length - 1]!;
}
