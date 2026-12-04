/** Configuration lue dans l'environnement. Aucun secret n'est nécessaire en Phase 1. */
export interface ServerConfig {
  port: number;
  host: string;
  /** Origines autorisées pour l'API HTTP. Vide = toutes (usage en réseau local). */
  allowedOrigins: string[];
  /** Nombre maximal de salles créées par adresse IP sur 10 minutes. */
  roomCreationsPer10Min: number;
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
  };
}
