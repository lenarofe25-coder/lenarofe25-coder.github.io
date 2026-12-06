/**
 * Enchaînement du tournoi : cinq épreuves l'une après l'autre, une courte halte dans la Grande Salle
 * entre chacune (Coupe des Quatre Maisons), puis la cérémonie finale du trophée.
 */

export const TOURNAMENT_GAMES = ["duel", "snitch", "potions", "maze", "houses"] as const;
export type TournamentGame = (typeof TOURNAMENT_GAMES)[number];
/** Épreuves 2 à 5, qui partagent le même déroulé (présentation, compte à rebours, jeu, résultats). */
export type ArenaGame = Exclude<TournamentGame, "duel">;

export function isTournamentGame(value: unknown): value is TournamentGame {
  return typeof value === "string" && (TOURNAMENT_GAMES as readonly string[]).includes(value);
}

/** Épreuve suivante, ou null après la dernière. */
export function nextGame(game: string): TournamentGame | null {
  const i = (TOURNAMENT_GAMES as readonly string[]).indexOf(game);
  return i >= 0 && i < TOURNAMENT_GAMES.length - 1 ? TOURNAMENT_GAMES[i + 1]! : null;
}

export interface GameInfo {
  number: number;
  title: string;
  /** Lieu de l'épreuve. */
  place: string;
  tagline: string;
  /** Règles affichées sur la télé pendant la présentation. */
  rules: string[];
  /** Commandes, affichées sur les téléphones pendant la présentation. */
  controls: string;
}

export const GAME_INFO: Record<TournamentGame, GameInfo> = {
  duel: {
    number: 1,
    title: "Le Duel de sorciers",
    place: "Salle de duel",
    tagline: "Le dernier sorcier debout l'emporte.",
    rules: ["Tout le monde contre tout le monde", "Protego arrête tous les sorts", "100 points de vie chacun"],
    controls: "Joystick : se déplacer et viser · quatre sorts",
  },
  snitch: {
    number: 2,
    title: "La Course du Vif d'or",
    place: "Terrain de Quidditch",
    tagline: "Trois tours de terrain à balai, puis le Vif d'or.",
    rules: [
      "Passe dans les anneaux dorés dans l'ordre, trois tours",
      "Évite les Cognards : un coup et ton balai cale",
      "Fioles bleues : un bonus et une accélération",
      "Le Vif d'or rapporte 30 points à qui l'attrape",
    ],
    controls: "Joystick : diriger le balai · Accélérer · Freiner · Tonneau (esquive)",
  },
  potions: {
    number: 3,
    title: "Le Cours de potions",
    place: "Cachots du château",
    tagline: "Chacun sa recette secrète, sur son téléphone.",
    rules: [
      "Suis ta recette dans l'ordre exact",
      "Remue le nombre de fois demandé",
      "Chauffe, et arrête-toi dans la zone verte",
      "Une erreur : le chaudron explose, recette suivante",
    ],
    controls: "Ingrédients · Remuer · Chauffer puis Arrêter",
  },
  maze: {
    number: 4,
    title: "Le Labyrinthe interdit",
    place: "Forêt interdite",
    tagline: "Trois reliques ouvrent la porte de sortie.",
    rules: [
      "Ramasse des reliques : trois ouvrent la sortie",
      "Fuis les acromantules, elles te renvoient au départ",
      "Portails, murs qui bougent, passages secrets",
      "Révélio dévoile les passages cachés autour de toi",
    ],
    controls: "Flèches : se déplacer · Révélio",
  },
  houses: {
    number: 5,
    title: "La Bataille des quatre maisons",
    place: "Grande arène",
    tagline: "Rapporte les reliques dans le camp de ta maison.",
    rules: [
      "Ramasse les reliques au centre, rapporte-les chez toi",
      "Stupéfix fait lâcher sa relique à un adversaire",
      "Capture : vole une relique dans un camp adverse",
      "Classement des maisons à la moyenne par sorcier",
    ],
    controls: "Joystick · Stupéfix · Protego · Capturer",
  },
};

/** Déroulé commun aux épreuves 2 à 5. */
export const GAME_STAGES = ["intro", "countdown", "play", "results"] as const;
export type GameStage = (typeof GAME_STAGES)[number];
export const GAME_TIMING = {
  introMs: 10_000,
  countdownMs: 3000,
  resultsMs: 13_000,
} as const;

/** Durée de jeu de chaque épreuve (ms), avant tout facteur de test. */
export const PLAY_MS: Record<ArenaGame, number> = {
  snitch: 100_000,
  potions: 90_000,
  maze: 130_000,
  houses: 110_000,
};

/** Halte dans la Grande Salle entre deux épreuves, avant que la suivante ne démarre seule. */
export const INTERLUDE_MS = 15_000;

/** Cérémonie finale : maisons révélées une à une, trophée, champions. */
export const FINAL_STAGES = ["houses", "trophy", "champions", "end"] as const;
export type FinalStage = (typeof FINAL_STAGES)[number];
export const FINAL_TIMING = {
  housesMs: 16_000,
  trophyMs: 10_000,
  championsMs: 15_000,
} as const;

/** Historique des points d'un joueur, encodé « duel:130;snitch:85 » (public, synchronisé). */
export function parseHistory(history: string): Partial<Record<TournamentGame, number>> {
  const out: Partial<Record<TournamentGame, number>> = {};
  for (const part of history.split(";")) {
    const [g, v] = part.split(":");
    if (isTournamentGame(g) && v !== undefined && Number.isFinite(Number(v))) out[g] = Number(v);
  }
  return out;
}
export function addHistory(history: string, game: TournamentGame, points: number): string {
  const h = parseHistory(history);
  h[game] = points;
  return TOURNAMENT_GAMES.filter((g) => h[g] !== undefined)
    .map((g) => `${g}:${h[g]}`)
    .join(";");
}
