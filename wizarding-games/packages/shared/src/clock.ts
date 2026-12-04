/**
 * Estimation du décalage entre l'horloge locale et celle du serveur.
 * Les chronos affichés sont toujours calculés à partir d'échéances serveur (`phaseEndsAt`),
 * jamais d'un minuteur local lancé au hasard.
 *
 * Méthode NTP simplifiée : pour chaque aller-retour, offset = serverTime - (t0 + rtt/2).
 * On garde les échantillons au plus faible RTT, les plus fiables.
 */
export interface ClockSample {
  offset: number;
  rtt: number;
}

export class ClockSync {
  private samples: ClockSample[] = [];

  constructor(private readonly maxSamples = 10) {}

  /** `sentAt` et `receivedAt` sont en horloge locale ; `serverTime` en horloge serveur. */
  addSample(sentAt: number, serverTime: number, receivedAt: number): ClockSample {
    const rtt = Math.max(0, receivedAt - sentAt);
    const sample = { offset: serverTime - (sentAt + rtt / 2), rtt };
    this.samples.push(sample);
    if (this.samples.length > this.maxSamples) this.samples.shift();
    return sample;
  }

  get sampleCount(): number {
    return this.samples.length;
  }

  /** Décalage à ajouter à `Date.now()` pour obtenir l'heure serveur. */
  get offset(): number {
    if (this.samples.length === 0) return 0;
    const best = [...this.samples].sort((a, b) => a.rtt - b.rtt);
    const kept = best.slice(0, Math.max(1, Math.ceil(best.length / 2)));
    return kept.reduce((sum, s) => sum + s.offset, 0) / kept.length;
  }

  get rtt(): number {
    if (this.samples.length === 0) return 0;
    return Math.min(...this.samples.map((s) => s.rtt));
  }

  /** Aller-retour récent (médiane des 3 derniers échantillons) : reflète une dégradation du réseau. */
  get recentRtt(): number {
    const last = this.samples.slice(-3).map((s) => s.rtt).sort((a, b) => a - b);
    return last.length === 0 ? 0 : last[Math.floor(last.length / 2)]!;
  }

  serverNow(localNow: number = Date.now()): number {
    return localNow + this.offset;
  }

  /** Millisecondes restantes avant une échéance serveur (0 si dépassée ou absente). */
  remaining(serverDeadline: number, localNow: number = Date.now()): number {
    if (!serverDeadline) return 0;
    return Math.max(0, serverDeadline - this.serverNow(localNow));
  }
}
