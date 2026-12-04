/**
 * Les quatre maisons de Poudlard. Les identifiants sont stables (ils circulent sur le réseau
 * et seront stockés en base) ; les libellés sont en français, langue de l'interface.
 */
export const HOUSE_IDS = ["gryffindor", "slytherin", "ravenclaw", "hufflepuff"] as const;
export type HouseId = (typeof HOUSE_IDS)[number];

export interface HouseInfo {
  id: HouseId;
  /** Nom français affiché. */
  name: string;
  /** Nom anglais, utile pour les textes d'ambiance. */
  englishName: string;
  founder: string;
  animal: string;
  element: string;
  /** Couleur principale (fond de bannière). */
  primary: string;
  /** Couleur secondaire (ornements). */
  secondary: string;
  /** Couleur de texte lisible sur `primary`. */
  onPrimary: string;
  virtues: string;
}

export const HOUSES: Record<HouseId, HouseInfo> = {
  gryffindor: {
    id: "gryffindor",
    name: "Gryffondor",
    englishName: "Gryffindor",
    founder: "Godric Gryffondor",
    animal: "Lion",
    element: "Feu",
    primary: "#7f0909",
    secondary: "#d4a53c",
    onPrimary: "#fbe9b7",
    virtues: "Courage, audace, chevalerie",
  },
  slytherin: {
    id: "slytherin",
    name: "Serpentard",
    englishName: "Slytherin",
    founder: "Salazar Serpentard",
    animal: "Serpent",
    element: "Eau",
    primary: "#1a472a",
    secondary: "#aaaaaa",
    onPrimary: "#e4ece6",
    virtues: "Ambition, ruse, détermination",
  },
  ravenclaw: {
    id: "ravenclaw",
    name: "Serdaigle",
    englishName: "Ravenclaw",
    founder: "Rowena Serdaigle",
    animal: "Aigle",
    element: "Air",
    primary: "#0e1a40",
    secondary: "#946b2d",
    onPrimary: "#e6dcc4",
    virtues: "Intelligence, sagesse, créativité",
  },
  hufflepuff: {
    id: "hufflepuff",
    name: "Poufsouffle",
    englishName: "Hufflepuff",
    founder: "Helga Poufsouffle",
    animal: "Blaireau",
    element: "Terre",
    primary: "#ecb939",
    secondary: "#1c1c1c",
    onPrimary: "#1c1c1c",
    virtues: "Loyauté, patience, travail",
  },
};

export function isHouseId(value: unknown): value is HouseId {
  return typeof value === "string" && (HOUSE_IDS as readonly string[]).includes(value);
}
