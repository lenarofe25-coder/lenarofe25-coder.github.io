import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** Empreinte d'un secret client : le serveur ne garde jamais le jeton lui-même. */
export function hashSecret(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

export function secretMatches(secret: string, expectedHash: string): boolean {
  const a = Buffer.from(hashSecret(secret), "hex");
  const b = Buffer.from(expectedHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function newSecret(bytes = 24): string {
  return randomBytes(bytes).toString("base64url");
}

export function newPlayerId(): string {
  return "p_" + randomBytes(6).toString("base64url");
}

/**
 * Lien entre l'identité durable d'un joueur (jeton secret du téléphone → playerId)
 * et sa connexion du moment (sessionId Colyseus, qui change à chaque rechargement).
 *
 * C'est la seule source qui dit « cette connexion pilote ce personnage » :
 * une manette ne peut agir que sur le joueur auquel sa session est liée.
 */
export class PlayerRegistry {
  private readonly keyToPlayer = new Map<string, string>();
  private readonly playerToKey = new Map<string, string>();
  private readonly playerToSession = new Map<string, string>();
  private readonly sessionToPlayer = new Map<string, string>();

  register(playerId: string, playerKey: string): void {
    const keyHash = hashSecret(playerKey);
    this.keyToPlayer.set(keyHash, playerId);
    this.playerToKey.set(playerId, keyHash);
  }

  findByKey(playerKey: string): string | undefined {
    return this.keyToPlayer.get(hashSecret(playerKey));
  }

  keyHashOf(playerId: string): string | undefined {
    return this.playerToKey.get(playerId);
  }

  /** Lie une session à un joueur. Retourne l'ancienne session si le joueur en avait une autre. */
  bind(playerId: string, sessionId: string): string | undefined {
    const previous = this.playerToSession.get(playerId);
    if (previous && previous !== sessionId) this.sessionToPlayer.delete(previous);
    this.playerToSession.set(playerId, sessionId);
    this.sessionToPlayer.set(sessionId, playerId);
    return previous !== sessionId ? previous : undefined;
  }

  /** Délie une session, seulement si elle est encore celle du joueur. Retourne le joueur délié. */
  unbindSession(sessionId: string): string | undefined {
    const playerId = this.sessionToPlayer.get(sessionId);
    if (!playerId) return undefined;
    this.sessionToPlayer.delete(sessionId);
    if (this.playerToSession.get(playerId) === sessionId) this.playerToSession.delete(playerId);
    return playerId;
  }

  playerOf(sessionId: string): string | undefined {
    return this.sessionToPlayer.get(sessionId);
  }

  sessionOf(playerId: string): string | undefined {
    return this.playerToSession.get(playerId);
  }

  remove(playerId: string): void {
    const keyHash = this.playerToKey.get(playerId);
    if (keyHash) this.keyToPlayer.delete(keyHash);
    this.playerToKey.delete(playerId);
    const session = this.playerToSession.get(playerId);
    if (session) this.sessionToPlayer.delete(session);
    this.playerToSession.delete(playerId);
  }
}
