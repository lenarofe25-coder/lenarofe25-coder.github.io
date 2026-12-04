/** Couleur de la magie du joueur : lueur de sa baguette, de ses sorts et de son aura. */
export const MAGIC_COLORS = {
  or: { label: "Or", hex: "#f6c945" },
  rubis: { label: "Rubis", hex: "#ff3d5a" },
  emeraude: { label: "Émeraude", hex: "#2ee07f" },
  saphir: { label: "Saphir", hex: "#4a8bff" },
  argent: { label: "Argent", hex: "#dfe7f0" },
  ambre: { label: "Ambre", hex: "#ff9330" },
  amethyste: { label: "Améthyste", hex: "#b26bff" },
  opale: { label: "Opale", hex: "#5ff0ea" },
} as const;
export type MagicColor = keyof typeof MAGIC_COLORS;

export function isMagicColor(value: unknown): value is MagicColor {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(MAGIC_COLORS, value);
}

/** Sorts utilisables dans la Grande Salle et pendant la cérémonie (sans effet sur les scores). */
export const LOBBY_SPELLS = {
  lumos: {
    incantation: "Lumos",
    effect: "Allume ou éteint la pointe de ta baguette",
    cooldownMs: 600,
    inCeremony: true,
  },
  leviosa: {
    incantation: "Wingardium Leviosa",
    effect: "Tu t'élèves dans les airs",
    cooldownMs: 2500,
    inCeremony: false,
  },
  avis: {
    incantation: "Avis",
    effect: "Une nuée d'oiseaux jaillit de ta baguette",
    cooldownMs: 3000,
    inCeremony: false,
  },
  cheer: {
    incantation: "Acclamation",
    effect: "Fais vibrer la Grande Salle pour ta maison",
    cooldownMs: 700,
    inCeremony: true,
  },
} as const;
export type LobbySpell = keyof typeof LOBBY_SPELLS;

export function isLobbySpell(value: unknown): value is LobbySpell {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(LOBBY_SPELLS, value);
}

/** Durée de la lévitation. */
export const LEVITATE_MS = 1800;

/**
 * Grande Salle : coordonnées monde partagées par le serveur (simulation) et l'écran (rendu).
 * Repère 1600 × 900 (16:9) ; les sorciers marchent sur le sol, entre les tables.
 */
export const HALL = {
  width: 1600,
  height: 900,
  floor: { minX: 80, maxX: 1520, minY: 470, maxY: 850 },
  /** Vitesse de marche, unités par seconde. */
  speed: 330,
} as const;
