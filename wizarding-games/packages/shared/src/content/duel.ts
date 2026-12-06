/**
 * Premier mini-jeu : le Duel de sorciers. Règles partagées par le serveur (qui simule tout)
 * et par les clients (qui affichent). Toutes les durées sont en millisecondes, les distances
 * dans le repère de la scène (1600 × 900), comme la Grande Salle.
 */

/** Salle de duel : sol praticable, piliers qui arrêtent les sorts et les sorciers. */
export const ARENA = {
  width: 1600,
  height: 900,
  floor: { minX: 150, maxX: 1450, minY: 420, maxY: 850 },
  center: { x: 800, y: 640 },
  /** Piliers de pierre (centre, rayon) : couverture contre les sorts. */
  pillars: [
    { x: 470, y: 560, r: 34 },
    { x: 1130, y: 560, r: 34 },
    { x: 560, y: 775, r: 30 },
    { x: 1040, y: 775, r: 30 },
  ],
  /** Rayon de la « silhouette » d'un sorcier pour les collisions (au niveau des pieds). */
  wizardRadius: 34,
  /** Vitesse de marche (unités par seconde) ; la profondeur se parcourt un peu moins vite. */
  speed: 330,
  depthSpeed: 0.75,
  /** Distance entre les pieds et la pointe de la baguette quand le sort part. */
  wandReach: 44,
} as const;

export const DUEL_HP = 100;

/** Les quatre sorts du duel. `windupMs` : la baguette s'illumine avant le départ du sort. */
export const DUEL_SPELLS = {
  expelliarmus: {
    incantation: "Expelliarmus",
    effect: "Rayon rouge rapide : dégâts et recul",
    cooldownMs: 700,
    windupMs: 140,
    speed: 980,
    radius: 14,
    damage: 15,
    knockback: 60,
    range: 1250,
    color: "#ff4a3a",
  },
  stupefix: {
    incantation: "Stupefix",
    effect: "Éclair qui immobilise l'adversaire",
    cooldownMs: 3800,
    windupMs: 220,
    speed: 820,
    radius: 16,
    damage: 6,
    stunMs: 1600,
    range: 1250,
    color: "#5aa8ff",
  },
  protego: {
    incantation: "Protego",
    effect: "Bouclier qui arrête tous les sorts",
    cooldownMs: 3200,
    windupMs: 0,
    durationMs: 1300,
    color: "#cfe8ff",
  },
  confringo: {
    incantation: "Confringo",
    effect: "Sort spécial : boule de feu qui explose",
    cooldownMs: 11000,
    windupMs: 420,
    speed: 620,
    radius: 22,
    /** Dégâts au point d'impact ; ils diminuent jusqu'à la moitié au bord de l'explosion. */
    damage: 26,
    blastRadius: 130,
    range: 1000,
    color: "#ff9a2e",
  },
} as const;
export type DuelSpell = keyof typeof DUEL_SPELLS;
export const DUEL_SPELL_IDS = Object.keys(DUEL_SPELLS) as DuelSpell[];
export type DuelProjectileSpell = Exclude<DuelSpell, "protego">;

export function isDuelSpell(value: unknown): value is DuelSpell {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(DUEL_SPELLS, value);
}

/** Vitesse relative pendant que l'on tient Protego ou que la baguette se charge. */
export const SHIELD_SPEED = 0.55;
export const WINDUP_SPEED = 0.6;
/** Aide à la visée : un sort part vers l'adversaire le plus proche dans ce cône autour de la direction du joystick. */
export const AIM_ASSIST_RAD = (32 * Math.PI) / 180;

/** Déroulé du duel, cadencé par le serveur. */
export const DUEL_STAGES = ["arena", "roster", "countdown", "fight", "victory", "scores"] as const;
export type DuelStage = (typeof DUEL_STAGES)[number];
export const DUEL_TIMING = {
  arenaMs: 6000,
  rosterMs: 7000,
  countdownMs: 3000,
  /** Durée maximale d'un duel ; à l'échéance, le classement se fait aux points de vie restants. */
  fightMs: 150_000,
  victoryMs: 6500,
  scoresMs: 12000,
} as const;

/** Chiffre du compte à rebours (3, 2, 1) : même calcul sur la télé et les téléphones. */
export function countdownDigit(remainingMs: number, stageMs: number): number {
  if (stageMs <= 0) return 3;
  return Math.min(3, Math.max(1, Math.ceil((remainingMs / stageMs) * 3)));
}

/** Étapes que l'hôte peut écourter (jamais un compte à rebours ni une épreuve en cours). */
const SKIPPABLE = new Set(["arena", "roster", "victory", "scores", "opening", "finale", "intro", "results", "interlude", "houses", "trophy", "champions"]);
export function isSkippableStage(stage: string): boolean {
  return SKIPPABLE.has(stage) || stage.startsWith("house:");
}

/** Points individuels : selon la place (100 pour le vainqueur, 10 pour le dernier), plus un bonus par sorcier éliminé. */
export const KO_BONUS = 15;
export function placementPoints(place: number, players: number): number {
  if (players <= 1) return 100;
  const p = Math.min(Math.max(place, 1), players);
  return Math.round((10 + (90 * (players - p)) / (players - 1)) / 5) * 5;
}
export function duelPoints(place: number, players: number, kos: number): number {
  return placementPoints(place, players) + KO_BONUS * kos;
}

/**
 * Points de maison : moyenne des points gagnés par ses membres, pour qu'une maison de un sorcier
 * lutte à armes égales avec une maison de cinq.
 */
export function housePointsFrom(members: number[]): number {
  if (!members.length) return 0;
  return Math.round(members.reduce((a, b) => a + b, 0) / members.length);
}

/** Position de départ du n-ième duelliste sur n : en cercle (vu en perspective) autour du centre. */
export function duelSpawn(index: number, count: number): { x: number; y: number; aim: number } {
  const angle = -Math.PI / 2 + (index / Math.max(1, count)) * Math.PI * 2 + (count === 2 ? Math.PI / 2 : 0);
  const x = ARENA.center.x + Math.cos(angle) * 540;
  const y = ARENA.center.y + Math.sin(angle) * 175;
  return { x, y, aim: Math.atan2(ARENA.center.y - y, ARENA.center.x - x) };
}
