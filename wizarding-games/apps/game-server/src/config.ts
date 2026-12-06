/** Configuration lue dans l'environnement. Aucun secret n'est nécessaire en Phase 1. */
export interface ServerConfig {
  port: number;
  host: string;
  /** Origines autorisées pour l'API HTTP. Vide = toutes (usage en réseau local). */
  allowedOrigins: string[];
  /** Nombre maximal de salles créées par adresse IP sur 10 minutes. */
  roomCreationsPer10Min: number;
  /** Multiplie les durées des séquences chronométrées (1 = normal). Utile pour les tests et les répétitions. */
  timeScale: number;
  /** Durée maximale d'un combat du Duel, en millisecondes (non affectée par timeScale). */
  duelFightMs: number;
  /** Facteur sur la durée de jeu des épreuves 2 à 5 (1 = normal ; plus court pour les tests). */
  playScale: number;
  /**
   * Proxys de confiance pour connaître l'adresse IP réelle des clients (limite de créations de salles).
   * « loopback » en local ; derrière un hébergeur (Render…), un nombre de relais ou « true ».
   */
  trustProxy: boolean | number | string;
}

function readTrustProxy(value: string | undefined): boolean | number | string {
  const v = (value ?? "").trim();
  if (!v) return "loopback";
  if (v === "true") return true;
  if (v === "false") return false;
  return /^\d+$/.test(v) ? Number(v) : v;
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const port = Number(env.PORT ?? 2567);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) throw new Error(`PORT invalide : ${env.PORT}`);
  return {
    port,
    host: env.HOST || "0.0.0.0",
    allowedOrigins: (env.ALLOWED_ORIGINS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    roomCreationsPer10Min: Number(env.ROOM_CREATIONS_PER_10_MIN ?? 30) || 30,
    timeScale: Math.min(10, Math.max(0.01, Number(env.TIME_SCALE ?? 1) || 1)),
    trustProxy: readTrustProxy(env.TRUST_PROXY),
    playScale: Math.min(4, Math.max(0.02, Number(env.PLAY_TIME_SCALE ?? 1) || 1)),
    duelFightMs: Math.round(Math.min(600, Math.max(5, Number(env.DUEL_FIGHT_SECONDS ?? 150) || 150)) * 1000),
  };
}
