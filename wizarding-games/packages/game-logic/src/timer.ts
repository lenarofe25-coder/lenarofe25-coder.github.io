/**
 * Chrono qui peut être mis en pause. Toutes les heures sont en millisecondes serveur :
 * les clients reçoivent l'échéance (`deadline`) et calculent eux-mêmes le temps restant.
 */
export class PausableTimer {
  private deadlineAt = 0;
  private remainingAtPause = 0;
  private pausedFlag = false;

  start(durationMs: number, now: number): void {
    this.deadlineAt = now + durationMs;
    this.pausedFlag = false;
    this.remainingAtPause = 0;
  }

  stop(): void {
    this.deadlineAt = 0;
    this.pausedFlag = false;
    this.remainingAtPause = 0;
  }

  pause(now: number): void {
    if (this.pausedFlag || !this.deadlineAt) return;
    this.remainingAtPause = Math.max(0, this.deadlineAt - now);
    this.pausedFlag = true;
  }

  resume(now: number): void {
    if (!this.pausedFlag) return;
    this.deadlineAt = now + this.remainingAtPause;
    this.pausedFlag = false;
    this.remainingAtPause = 0;
  }

  get running(): boolean {
    return this.deadlineAt > 0;
  }

  get paused(): boolean {
    return this.pausedFlag;
  }

  /** Échéance à publier (0 si arrêté ou en pause). */
  get deadline(): number {
    return this.pausedFlag ? 0 : this.deadlineAt;
  }

  remaining(now: number): number {
    if (!this.deadlineAt) return 0;
    return this.pausedFlag ? this.remainingAtPause : Math.max(0, this.deadlineAt - now);
  }

  /** Vrai une fois l'échéance passée (jamais pendant une pause). */
  expired(now: number): boolean {
    return this.deadlineAt > 0 && !this.pausedFlag && now >= this.deadlineAt;
  }
}
