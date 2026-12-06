import { PausableTimer } from "@wg/game-logic";
import { CEREMONY, type CeremonyStage, type HouseId } from "@wg/shared";

/** Déroulé de la cérémonie d'ouverture : une suite d'étapes chronométrées, pausable. */
export class CeremonyDirector {
  private stages: { stage: CeremonyStage; ms: number }[] = [];
  private index = -1;
  readonly timer = new PausableTimer();

  start(housesWithPlayers: Set<HouseId>, now: number, timeScale = 1): CeremonyStage {
    const stages: { stage: CeremonyStage; ms: number }[] = [
      { stage: "opening", ms: CEREMONY.openingMs },
      ...CEREMONY.houseOrder.filter((h) => housesWithPlayers.has(h)).map((h) => ({ stage: `house:${h}` as CeremonyStage, ms: CEREMONY.houseMs })),
      { stage: "finale", ms: CEREMONY.finaleMs },
    ];
    this.stages = stages.map((s) => ({ ...s, ms: Math.round(s.ms * timeScale) }));
    this.index = 0;
    this.timer.start(this.stages[0]!.ms, now);
    return this.current;
  }

  get current(): CeremonyStage {
    if (this.index < 0) return "";
    return this.stages[this.index]?.stage ?? "done";
  }

  /** Passe à l'étape suivante si la précédente est écoulée. Retourne vrai si l'étape a changé. */
  advanceIfDue(now: number): boolean {
    if (!this.timer.expired(now)) return false;
    this.index++;
    const next = this.stages[this.index];
    if (next) this.timer.start(next.ms, now);
    else this.timer.stop();
    return true;
  }

  /** L'hôte écourte l'étape en cours. */
  skip(now: number): boolean {
    if (this.index < 0 || this.timer.paused) return false;
    this.timer.start(0, now);
    return true;
  }

  reset(): void {
    this.stages = [];
    this.index = -1;
    this.timer.stop();
  }
}
