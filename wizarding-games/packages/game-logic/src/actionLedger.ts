/**
 * Mémoire bornée des identifiants d'action déjà traités, par joueur.
 * Une action renvoyée deux fois (double tap, renvoi après reconnexion) n'est appliquée qu'une fois.
 */
export class ActionLedger {
  private readonly seen = new Map<string, { order: string[]; set: Set<string> }>();

  constructor(private readonly capacityPerActor = 256) {}

  /** Retourne `true` si l'action est nouvelle (et la mémorise), `false` si c'est un doublon. */
  accept(actorId: string, actionId: string): boolean {
    let entry = this.seen.get(actorId);
    if (!entry) {
      entry = { order: [], set: new Set() };
      this.seen.set(actorId, entry);
    }
    if (entry.set.has(actionId)) return false;
    entry.set.add(actionId);
    entry.order.push(actionId);
    if (entry.order.length > this.capacityPerActor) {
      const oldest = entry.order.shift()!;
      entry.set.delete(oldest);
    }
    return true;
  }

  forget(actorId: string): void {
    this.seen.delete(actorId);
  }
}
