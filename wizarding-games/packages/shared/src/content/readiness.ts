import { CUSTOM_CHARACTER_ID } from "./characters.ts";
import { parseLook } from "./looks.ts";

/** Étapes de création d'un sorcier, dans l'ordre. */
export type ProfileStep = "character" | "look" | "house" | "wand" | "color";

/**
 * Première étape incomplète d'un profil (null = profil complet, le joueur peut se déclarer prêt).
 * Partagé par le serveur (qui décide) et la manette (qui guide le joueur).
 */
export function missingStep(p: { character: string; look: string; house: string; wand: string; color: string }): { step: ProfileStep; reason: string } | null {
  if (!p.character) return { step: "character", reason: "Choisis ton personnage." };
  if (p.character === CUSTOM_CHARACTER_ID && !parseLook(p.look, { customOnly: true })) return { step: "look", reason: "Termine l'apparence de ton sorcier." };
  if (!p.house) return { step: "house", reason: "Choisis ta maison." };
  if (!p.wand) return { step: "wand", reason: "Choisis ta baguette." };
  if (!p.color) return { step: "color", reason: "Choisis la couleur de ta magie." };
  return null;
}
