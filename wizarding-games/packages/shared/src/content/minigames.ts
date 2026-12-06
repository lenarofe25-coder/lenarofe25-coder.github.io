/**
 * Règles et constantes des épreuves 2 à 5, partagées par le serveur (qui simule) et les écrans (qui
 * affichent). Repère de scène 1600 × 900, heures serveur en millisecondes.
 */

// ------------------------------------------------------------------ outils

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mélange reproductible. */
export function shuffled<T>(items: readonly T[], rand: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

// ------------------------------------------------------- Course du Vif d'or

export const SNITCH = {
  /** Zone de vol (sous le bandeau du haut). */
  field: { minX: 70, maxX: 1530, minY: 150, maxY: 870 },
  /** Anneaux dorés, à franchir dans l'ordre, `laps` fois. */
  hoops: [
    { x: 330, y: 300 },
    { x: 800, y: 230 },
    { x: 1270, y: 300 },
    { x: 1420, y: 620 },
    { x: 1020, y: 790 },
    { x: 580, y: 790 },
    { x: 180, y: 620 },
  ],
  hoopRadius: 62,
  laps: 3,
  start: { x: 800, y: 520 },
  riderRadius: 26,
  accel: 950,
  maxSpeed: 380,
  boostSpeed: 660,
  drag: 1.6,
  boostMs: 1300,
  boostCooldownMs: 5000,
  brakeCooldownMs: 1200,
  rollMs: 420,
  rollSpeed: 720,
  rollCooldownMs: 3800,
  /** Invulnérabilité aux Cognards pendant et juste après le tonneau. */
  rollGuardMs: 650,
  bludgerSpeed: 300,
  bludgerRadius: 24,
  bludgerStunMs: 950,
  orbRadius: 20,
  orbMax: 4,
  orbRespawnMs: 5000,
  orbBurstMs: 900,
  snitchAppearMs: 15_000,
  snitchSpeed: 300,
  snitchRadius: 14,
  snitchBonus: 30,
  orbBonus: 5,
} as const;

export const SNITCH_ACTIONS = ["boost", "brake", "roll"] as const;
export type SnitchAction = (typeof SNITCH_ACTIONS)[number];

/** Anneau n°k (en comptant les tours). */
export function hoopAt(k: number): { x: number; y: number } {
  return SNITCH.hoops[k % SNITCH.hoops.length]!;
}
export const SNITCH_TOTAL_HOOPS = SNITCH.hoops.length * SNITCH.laps;

// ---------------------------------------------------------- Cours de potions

export const INGREDIENTS = [
  { id: "bicorne", name: "Corne de bicorne", color: "#d9c7a2" },
  { id: "chrysope", name: "Chrysopes", color: "#7fcf6a" },
  { id: "asphodele", name: "Racine d'asphodèle", color: "#e6d5f2" },
  { id: "armoise", name: "Armoise", color: "#9fb07a" },
  { id: "mandragore", name: "Feuille de mandragore", color: "#4f8f4a" },
  { id: "dragon", name: "Écailles de dragon", color: "#d2553a" },
  { id: "sangsue", name: "Sangsues", color: "#5b3b4a" },
  { id: "bezoard", name: "Bézoard", color: "#8a7760" },
] as const;
export type IngredientId = (typeof INGREDIENTS)[number]["id"];
export function isIngredient(value: unknown): value is IngredientId {
  return INGREDIENTS.some((i) => i.id === value);
}

export const POTIONS = [
  { name: "Polynectar", color: "#7c8a3a" },
  { name: "Felix Felicis", color: "#f2c94c" },
  { name: "Amortentia", color: "#f2a7c6" },
  { name: "Philtre de Paix", color: "#9fd6f2" },
  { name: "Potion de Ratatinage", color: "#8cc152" },
  { name: "Pimentine", color: "#e8603c" },
  { name: "Veritaserum", color: "#e9f4ff" },
  { name: "Goutte du Mort vivant", color: "#b9a6e0" },
  { name: "Potion Wiggenweld", color: "#5fc9a8" },
  { name: "Potion d'Aiguise-Méninges", color: "#6a8fe0" },
] as const;

export type PotionStep = { k: "add"; ing: IngredientId } | { k: "stir"; n: number } | { k: "heat"; min: number; max: number };
/** Recette envoyée au seul joueur concerné (jamais dans l'état public). */
export interface PotionRecipe {
  potion: number;
  steps: PotionStep[];
}

export const POTION_RULES = {
  /** Montée de la chaleur, par seconde (0 → 1). */
  heatRate: 0.42,
  /** Facteur pendant l'événement « Feu ardent ». */
  fireRate: 1.75,
  /** Pause après une potion réussie ou ratée, avant la recette suivante. */
  restMs: 1300,
  eventEveryMs: 20_000,
  eventMs: 8000,
  bonusPerPotion: 10,
} as const;

/** Événements du cours, visibles par tous : « fire » feu ardent, « peeves » étagères en désordre, « snape » inspection (potions réussies comptées double). */
export const POTION_EVENTS = ["fire", "peeves", "snape"] as const;
export type PotionEvent = (typeof POTION_EVENTS)[number];
export const POTION_EVENT_TEXT: Record<PotionEvent, string> = {
  fire: "Feu ardent ! Les chaudrons chauffent bien plus vite.",
  peeves: "Peeves a renversé les étagères : les ingrédients ont changé de place !",
  snape: "Le professeur inspecte : chaque potion réussie maintenant compte double !",
};

/** Recette aléatoire : 2 à 4 ingrédients, un ou deux « remuer », une chauffe, dans un ordre varié. */
export function makeRecipe(rand: () => number, difficulty = 0): PotionRecipe {
  const adds = 2 + Math.min(2, Math.floor(rand() * 2 + difficulty * 0.5));
  const ings = shuffled(INGREDIENTS.map((i) => i.id), rand).slice(0, adds);
  const steps: PotionStep[] = ings.map((ing) => ({ k: "add", ing }));
  const stirs = rand() < 0.45 ? 2 : 1;
  for (let s = 0; s < stirs; s++) steps.splice(1 + Math.floor(rand() * steps.length), 0, { k: "stir", n: 1 + Math.floor(rand() * 3) });
  const center = 0.45 + rand() * 0.35;
  const heat: PotionStep = { k: "heat", min: round2(center - 0.1), max: round2(center + 0.1) };
  // La chauffe tombe souvent à la fin, parfois au milieu.
  if (rand() < 0.65) steps.push(heat);
  else steps.splice(1 + Math.floor(rand() * (steps.length - 1)), 0, heat);
  return { potion: Math.floor(rand() * POTIONS.length), steps };
}
const round2 = (v: number) => Math.round(v * 100) / 100;

/** Ordre des ingrédients sur les manettes (mélangé pendant l'événement « peeves »). */
export function ingredientOrder(seed: number): IngredientId[] {
  const ids = INGREDIENTS.map((i) => i.id);
  return seed ? shuffled(ids, seededRandom(seed)) : ids;
}

/** Libellé d'une étape (affiché sur le téléphone de son seul propriétaire). */
export function describeStep(step: PotionStep): string {
  if (step.k === "add") return INGREDIENTS.find((i) => i.id === step.ing)!.name;
  if (step.k === "stir") return step.n === 1 ? "Remuer une fois" : `Remuer ${step.n} fois`;
  return `Chauffer jusqu'à ${Math.round(step.min * 100)}–${Math.round(step.max * 100)} %`;
}

export type PotionAction = "stir" | "heat" | "stop" | `add:${IngredientId}`;

/** Postes de travail : 12 chaudrons en deux rangées (repère de scène). */
export function cauldronSpot(index: number, count: number): { x: number; y: number } {
  const perRow = count <= 6 ? count : Math.ceil(count / 2);
  const row = count <= 6 ? 0 : Math.floor(index / perRow);
  const col = count <= 6 ? index : index % perRow;
  const rows = count <= 6 ? 1 : 2;
  const gap = Math.min(220, 1360 / Math.max(1, perRow));
  const x = 800 + (col - (perRow - 1) / 2) * gap;
  const y = rows === 1 ? 600 : 470 + row * 250;
  return { x, y };
}

// --------------------------------------------------------- Labyrinthe interdit

export const MAZE = {
  cols: 23,
  rows: 13,
  cell: 60,
  /** Coin haut-gauche de la grille dans la scène. */
  originX: 110,
  originY: 112,
  /** Cases par seconde. */
  speed: 4.3,
  boostFactor: 1.6,
  boostMs: 4000,
  relicsToExit: 3,
  relicTarget: 12,
  relicRespawnMs: 3500,
  creatureSpeed: 2.5,
  creatureCatchDist: 0.55,
  frozenMs: 1300,
  guardMs: 2200,
  revelioRadius: 3,
  revelioCooldownMs: 9000,
  moveWallsEveryMs: 10_000,
  portalCooldownMs: 1800,
  relicPoints: 8,
  exitBonus: 15,
} as const;

/** Bits des murs d'une case. */
export const WALL = { N: 1, E: 2, S: 4, W: 8 } as const;
export const DIRS = [
  { bit: WALL.N, dx: 0, dy: -1, opposite: WALL.S },
  { bit: WALL.E, dx: 1, dy: 0, opposite: WALL.W },
  { bit: WALL.S, dx: 0, dy: 1, opposite: WALL.N },
  { bit: WALL.W, dx: -1, dy: 0, opposite: WALL.E },
] as const;

/** Murs encodés : un chiffre hexadécimal par case, ligne par ligne. */
export function encodeWalls(walls: number[]): string {
  return walls.map((w) => w.toString(16)).join("");
}
export function decodeWalls(text: string): number[] {
  return [...text].map((c) => parseInt(c, 16) || 0);
}
export function mazeCellCenter(cx: number, cy: number): { x: number; y: number } {
  return { x: MAZE.originX + (cx + 0.5) * MAZE.cell, y: MAZE.originY + (cy + 0.5) * MAZE.cell };
}

/**
 * Plan du labyrinthe publié à tous : murs, passages secrets (encore cachés ou révélés), murs mobiles,
 * portails, sortie. Format JSON compact dans `state.layout`.
 */
export interface MazeLayout {
  walls: string;
  /** Passages secrets : case, direction (bit), révélé ou non. */
  secrets: { c: number; bit: number; open: boolean }[];
  /** Murs mobiles : case, direction, fermé en ce moment. */
  movers: { c: number; bit: number; closed: boolean }[];
  portals: [number, number][];
  exit: number;
  starts: number[];
}

// -------------------------------------------------- Bataille des quatre maisons

export const HOUSE_BATTLE = {
  floor: { minX: 90, maxX: 1510, minY: 190, maxY: 860 },
  /** Camp de chaque maison (coins de l'arène). */
  bases: {
    gryffindor: { x: 230, y: 300 },
    slytherin: { x: 1370, y: 300 },
    ravenclaw: { x: 230, y: 760 },
    hufflepuff: { x: 1370, y: 760 },
  },
  baseRadius: 120,
  center: { x: 800, y: 530 },
  relicZone: 260,
  relicMax: 6,
  relicRespawnMs: 2200,
  relicRadius: 22,
  wizardRadius: 30,
  speed: 320,
  carrySpeed: 0.8,
  stunRange: 130,
  stunMs: 1500,
  attackCooldownMs: 2400,
  shieldMs: 1500,
  shieldCooldownMs: 5000,
  captureMs: 1200,
  captureCooldownMs: 1500,
  depositPoints: 12,
  stealPoints: 8,
  stunPoints: 3,
  /** Points de base selon le rang de la maison (1re, 2e, 3e, 4e). */
  housePlacePoints: [60, 40, 25, 15],
} as const;

export const HOUSE_ACTIONS = ["attack", "defend", "capture"] as const;
export type HouseAction = (typeof HOUSE_ACTIONS)[number];
