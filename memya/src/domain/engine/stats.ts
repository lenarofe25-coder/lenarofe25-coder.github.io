import { addDays, diffDays, type DayString } from '../dates';
import type { ProgramNotion, Stage } from '../types';
import { masteryOf, stageOf } from './spacedRepetition';

export type ProgramProgress = {
  total: number;
  byStage: Record<Stage, number>;
  started: number;
  mastery: number; // moyenne 0..1
  behind: number; // notions prévues avant aujourd'hui et jamais travaillées
  dueToday: number;
};

export function programProgress(notions: ProgramNotion[], day: DayString): ProgramProgress {
  const byStage: Record<Stage, number> = { new: 0, learning: 0, consolidating: 0, mastered: 0 };
  let masterySum = 0;
  let behind = 0;
  let dueToday = 0;
  for (const n of notions) {
    byStage[stageOf(n.state)]++;
    masterySum += masteryOf(n.state, day);
    if (n.state.lastReviewedAt === null && n.plannedDate && n.plannedDate < day) behind++;
    if (n.state.dueDate && n.state.dueDate <= day) dueToday++;
  }
  return {
    total: notions.length,
    byStage,
    started: notions.length - byStage.new,
    mastery: notions.length ? Math.round((masterySum / notions.length) * 100) / 100 : 0,
    behind,
    dueToday,
  };
}

/** Série de jours consécutifs avec au moins une révision ; elle tient encore si la dernière date d'hier. */
export function streak(reviewDays: DayString[], day: DayString): number {
  const set = new Set(reviewDays);
  let cursor = set.has(day) ? day : addDays(day, -1);
  let count = 0;
  while (set.has(cursor)) {
    count++;
    cursor = addDays(cursor, -1);
  }
  return count;
}

/** Nombre de révisions par jour sur les `n` derniers jours (le plus ancien en premier). */
export function activityByDay(reviewDays: DayString[], day: DayString, n = 7): { day: DayString; count: number }[] {
  const counts = new Map<DayString, number>();
  for (const d of reviewDays) counts.set(d, (counts.get(d) ?? 0) + 1);
  return Array.from({ length: n }, (_, i) => {
    const d = addDays(day, i - (n - 1));
    return { day: d, count: counts.get(d) ?? 0 };
  });
}

/** Avance (+) ou retard (−) en jours sur le planning prévu. */
export function scheduleDelta(notions: ProgramNotion[], day: DayString): number {
  const late = notions
    .filter((n) => n.state.lastReviewedAt === null && n.plannedDate && n.plannedDate < day)
    .map((n) => diffDays(n.plannedDate!, day));
  if (late.length) return -Math.max(...late);
  const ahead = notions
    .filter((n) => n.state.lastReviewedAt !== null && n.plannedDate && n.plannedDate > day)
    .map((n) => diffDays(day, n.plannedDate!));
  return ahead.length ? Math.max(...ahead) : 0;
}
