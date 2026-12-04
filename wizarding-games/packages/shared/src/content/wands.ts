/**
 * Baguettes : bois, cœur, longueur et manche, comme chez Ollivander.
 * Format réseau : "bois.coeur.longueur.manche", longueur en millimètres (230 à 370, pas de 5).
 */

export const WAND_WOODS = {
  houx: { label: "Houx", color: "#e4d5b1", grain: "#bfa877" },
  vigne: { label: "Vigne", color: "#7b4a2a", grain: "#5a321a" },
  saule: { label: "Saule", color: "#cdb68a", grain: "#a28a5c" },
  aubepine: { label: "Aubépine", color: "#8b4a33", grain: "#6a3322" },
  if: { label: "If", color: "#6c2e22", grain: "#4b1d15" },
  sureau: { label: "Sureau", color: "#d2c9b3", grain: "#a89f88" },
  frene: { label: "Frêne", color: "#d9c39a", grain: "#b29a6d" },
  cerisier: { label: "Cerisier", color: "#9c3e2c", grain: "#73281b" },
  chene: { label: "Chêne", color: "#7b5631", grain: "#5a3c1f" },
  ebene: { label: "Ébène", color: "#25201c", grain: "#4a4038" },
  noyer: { label: "Noyer", color: "#4b301f", grain: "#2f1d11" },
  acajou: { label: "Acajou", color: "#6f2b1d", grain: "#4f1b10" },
  erable: { label: "Érable", color: "#dbbb8b", grain: "#b8955f" },
} as const;
export type WandWood = keyof typeof WAND_WOODS;

export const WAND_CORES = {
  phenix: { label: "Plume de phénix", hint: "Rare et capricieuse, capable des plus grands prodiges." },
  dragon: { label: "Ventricule de dragon", hint: "Puissante, apprend vite, s'attache fort à son sorcier." },
  licorne: { label: "Crin de licorne", hint: "Fidèle et constante, la plus difficile à corrompre." },
} as const;
export type WandCore = keyof typeof WAND_CORES;

export const WAND_HANDLES = {
  classique: "Classique",
  torsade: "Torsadé",
  noueux: "Noueux",
  anneaux: "À anneaux",
  sculpte: "Sculpté",
} as const;
export type WandHandle = keyof typeof WAND_HANDLES;

export const WAND_LENGTH_MIN = 230;
export const WAND_LENGTH_MAX = 370;
export const WAND_LENGTH_STEP = 5;

export interface Wand {
  wood: WandWood;
  core: WandCore;
  /** Longueur en millimètres. */
  length: number;
  handle: WandHandle;
}

export const DEFAULT_WAND: Wand = { wood: "chene", core: "licorne", length: 290, handle: "classique" };

const has = <T extends object>(obj: T, key: string): key is Extract<keyof T, string> => Object.prototype.hasOwnProperty.call(obj, key);

export function encodeWand(w: Wand): string {
  return `${w.wood}.${w.core}.${w.length}.${w.handle}`;
}

export function parseWand(input: unknown): Wand | null {
  if (typeof input !== "string" || input.length > 60) return null;
  const parts = input.split(".");
  if (parts.length !== 4) return null;
  const [wood, core, len, handle] = parts as [string, string, string, string];
  if (!has(WAND_WOODS, wood) || !has(WAND_CORES, core) || !has(WAND_HANDLES, handle)) return null;
  if (!/^\d{3}$/.test(len)) return null;
  const length = Number(len);
  if (length < WAND_LENGTH_MIN || length > WAND_LENGTH_MAX || length % WAND_LENGTH_STEP !== 0) return null;
  return { wood, core, length, handle };
}

/** « 27,5 cm » */
export function formatWandLength(mm: number): string {
  return `${(mm / 10).toLocaleString("fr-FR", { minimumFractionDigits: mm % 10 ? 1 : 0 })} cm`;
}

export function describeWand(w: Wand): string {
  return `${WAND_WOODS[w.wood].label}, ${WAND_CORES[w.core].label.toLowerCase()}, ${formatWandLength(w.length)}`;
}
