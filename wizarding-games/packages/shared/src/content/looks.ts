/**
 * Apparence d'un sorcier : décrit un avatar illustré. Les personnages de la saga sont des apparences
 * prédéfinies (voir characters.ts) ; le « sorcier personnalisé » choisit la sienne.
 * Format réseau compact : "coiffure.couleur.peau.yeux.visage.acc1+acc2" (validé par le serveur).
 */

export const HAIR_STYLES = {
  messy: "En bataille",
  bushy: "Touffus",
  tousled: "Ébouriffés",
  long: "Longs et lisses",
  wavy: "Longs ondulés",
  slick: "Plaqués en arrière",
  neat: "Courts et sages",
  swept: "Mèche sur le côté",
  crop: "Très courts",
  curly: "Bouclés courts",
  bob: "Carré",
  pigtails: "Couettes",
  bun: "Chignon",
  braid: "Tresse",
} as const;
export type HairStyle = keyof typeof HAIR_STYLES;

export const HAIR_COLORS = {
  black: { label: "Noirs", hex: "#1c1512" },
  darkbrown: { label: "Châtain foncé", hex: "#3d2618" },
  brown: { label: "Châtains", hex: "#6e4528" },
  auburn: { label: "Auburn", hex: "#8a3a1e" },
  ginger: { label: "Roux Weasley", hex: "#c4541d" },
  sandy: { label: "Blond vénitien", hex: "#b08a55" },
  blonde: { label: "Blonds", hex: "#dcb860" },
  dirtyblonde: { label: "Blond cendré", hex: "#c8b07a" },
  platinum: { label: "Blond platine", hex: "#ece5cf" },
} as const;
export type HairColor = keyof typeof HAIR_COLORS;

export const SKIN_TONES = {
  s1: "#f7dcc6",
  s2: "#ecc2a0",
  s3: "#d8a07a",
  s4: "#b97c56",
  s5: "#8e5739",
  s6: "#5f3b27",
} as const;
export type SkinTone = keyof typeof SKIN_TONES;

export const EYE_COLORS = {
  green: { label: "Verts", hex: "#3c8f50" },
  brown: { label: "Marron", hex: "#5b3a22" },
  dark: { label: "Noirs", hex: "#2a1c13" },
  blue: { label: "Bleus", hex: "#3b6fa8" },
  grey: { label: "Gris", hex: "#7f8c95" },
  hazel: { label: "Noisette", hex: "#7c6a2f" },
  pale: { label: "Bleu pâle", hex: "#9dbbd0" },
} as const;
export type EyeColor = keyof typeof EYE_COLORS;

export const FACE_SHAPES = { oval: "Ovale", round: "Rond", long: "Allongé" } as const;
export type FaceShape = keyof typeof FACE_SHAPES;

/** Accessoires. `custom` : proposés au sorcier personnalisé ; les autres sont réservés aux personnages. */
export const ACCESSORIES = {
  glasses: { label: "Lunettes rondes", custom: true },
  freckles: { label: "Taches de rousseur", custom: true },
  earrings: { label: "Boucles d'oreilles", custom: true },
  headband: { label: "Serre-tête", custom: true },
  blush: { label: "Joues roses", custom: true },
  scar: { label: "Cicatrice en éclair", custom: false },
  radish: { label: "Boucles d'oreilles radis", custom: false },
  specs: { label: "Lorgnospectres", custom: false },
  letterF: { label: "Pull « F »", custom: false },
  letterG: { label: "Pull « G »", custom: false },
} as const;
export type Accessory = keyof typeof ACCESSORIES;

export interface Look {
  hair: HairStyle;
  hairColor: HairColor;
  skin: SkinTone;
  eyes: EyeColor;
  face: FaceShape;
  accessories: Accessory[];
}

export const DEFAULT_LOOK: Look = {
  hair: "neat",
  hairColor: "brown",
  skin: "s2",
  eyes: "brown",
  face: "oval",
  accessories: [],
};

const has = <T extends object>(obj: T, key: string): key is Extract<keyof T, string> => Object.prototype.hasOwnProperty.call(obj, key);

export function encodeLook(look: Look): string {
  return [look.hair, look.hairColor, look.skin, look.eyes, look.face, look.accessories.join("+")].join(".");
}

/** Décode et valide une apparence. `customOnly` : refuse les accessoires réservés aux personnages. */
export function parseLook(input: unknown, { customOnly = false } = {}): Look | null {
  if (typeof input !== "string" || input.length > 120) return null;
  const parts = input.split(".");
  if (parts.length !== 6) return null;
  const [hair, hairColor, skin, eyes, face, acc] = parts as [string, string, string, string, string, string];
  if (!has(HAIR_STYLES, hair) || !has(HAIR_COLORS, hairColor) || !has(SKIN_TONES, skin) || !has(EYE_COLORS, eyes) || !has(FACE_SHAPES, face)) {
    return null;
  }
  const accessories: Accessory[] = [];
  if (acc) {
    for (const a of acc.split("+")) {
      if (!has(ACCESSORIES, a) || accessories.includes(a)) return null;
      if (customOnly && !ACCESSORIES[a].custom) return null;
      accessories.push(a);
    }
  }
  if (accessories.length > 4) return null;
  return { hair, hairColor, skin, eyes, face, accessories };
}
