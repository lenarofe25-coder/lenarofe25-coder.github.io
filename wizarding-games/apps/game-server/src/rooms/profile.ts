import { sortingHat } from "@wg/game-logic";
import {
  CHARACTERS_BY_ID,
  CUSTOM_CHARACTER_ID,
  SORTING_HAT,
  isCharacterId,
  isHouseId,
  isMagicColor,
  missingStep,
  parseLook,
  parseWand,
  type HouseId,
  type ProfileMessage,
} from "@wg/shared";
import type { PlayerState } from "./schema.ts";

export type ProfileResult = { ok: true; changes: Partial<Pick<PlayerState, "character" | "look" | "house" | "sortedByHat" | "wand" | "color">> } | { ok: false; reason: string };

/**
 * Valide une modification de profil dans son ensemble avant de l'appliquer (tout ou rien).
 * `others` : les autres joueurs de la salle (unicité des personnages, effectifs pour le Choixpeau).
 */
export function validateProfile(
  player: Pick<PlayerState, "character" | "look">,
  message: ProfileMessage,
  others: Iterable<Pick<PlayerState, "character" | "house" | "nickname">>,
  random: () => number = Math.random,
): ProfileResult {
  const changes: Extract<ProfileResult, { ok: true }>["changes"] = {};
  const othersList = [...others];

  if (message.character !== undefined) {
    if (!isCharacterId(message.character)) return { ok: false, reason: "Personnage inconnu." };
    if (message.character !== CUSTOM_CHARACTER_ID) {
      const holder = othersList.find((o) => o.character === message.character);
      if (holder) {
        const name = CHARACTERS_BY_ID.get(message.character)!.name;
        return { ok: false, reason: `${name} est déjà incarné par ${holder.nickname}.` };
      }
    }
    changes.character = message.character;
  }

  const character = changes.character ?? player.character;
  if (message.look !== undefined) {
    if (character !== CUSTOM_CHARACTER_ID) return { ok: false, reason: "L'apparence ne se règle que pour un sorcier personnalisé." };
    if (!parseLook(message.look, { customOnly: true })) return { ok: false, reason: "Apparence invalide." };
    changes.look = message.look;
  } else if (changes.character !== undefined && changes.character !== CUSTOM_CHARACTER_ID) {
    changes.look = "";
  }

  if (message.house !== undefined) {
    if (message.house === SORTING_HAT) {
      const counts: Partial<Record<HouseId, number>> = {};
      for (const o of othersList) if (isHouseId(o.house)) counts[o.house] = (counts[o.house] ?? 0) + 1;
      changes.house = sortingHat(counts, random);
      changes.sortedByHat = true;
    } else if (isHouseId(message.house)) {
      changes.house = message.house;
      changes.sortedByHat = false;
    } else {
      return { ok: false, reason: "Maison inconnue." };
    }
  }

  if (message.wand !== undefined) {
    if (!parseWand(message.wand)) return { ok: false, reason: "Baguette invalide." };
    changes.wand = message.wand;
  }

  if (message.color !== undefined) {
    if (!isMagicColor(message.color)) return { ok: false, reason: "Couleur inconnue." };
    changes.color = message.color;
  }

  return { ok: true, changes };
}

/** Ce qui manque encore pour être prêt (null = profil complet). */
export function missingForReady(p: Pick<PlayerState, "character" | "look" | "house" | "wand" | "color">): string | null {
  return missingStep(p)?.reason ?? null;
}
