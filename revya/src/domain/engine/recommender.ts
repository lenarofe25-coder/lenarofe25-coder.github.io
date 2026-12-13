import { diffDays, type DayString } from '../dates';
import type { Program, ProgramNotion } from '../types';
import { masteryOf, stageOf } from './spacedRepetition';

export type PlanItemKind = 'review' | 'prereq' | 'new';

export type PlanItem = {
  notion: ProgramNotion;
  program: Program;
  kind: PlanItemKind;
  reason: string;
  minutes: number;
};

export type DailyPlan = {
  items: PlanItem[];
  totalMinutes: number;
  /** Révisions échues qui ne tiennent pas dans le temps du jour (reportées). */
  deferredReviews: number;
};

export type ProgramWithNotions = { program: Program; notions: ProgramNotion[] };

export function reviewMinutes(n: ProgramNotion): number {
  return Math.max(5, Math.round(n.minutes * 0.3));
}

export function studyMinutes(n: ProgramNotion): number {
  const factor = n.state.selfLevel === 'known' ? 0.35 : n.state.selfLevel === 'fragile' ? 0.75 : 1;
  return Math.max(5, Math.round(n.minutes * factor));
}

/** Une notion est débloquée quand chacun de ses prérequis a été travaillé ou est déclaré connu. */
export function isUnlocked(n: ProgramNotion, all: ProgramNotion[]): boolean {
  return n.prereqs.every((key) => {
    const p = all.find((x) => x.key === key);
    return !p || p.state.lastReviewedAt !== null || p.state.selfLevel === 'known';
  });
}

/** Lacunes : notions en échec répété, avec leurs prérequis non maîtrisés à revoir d'abord. */
export function findGaps(notions: ProgramNotion[], day: DayString) {
  return notions
    .filter((n) => n.state.failStreak >= 2)
    .map((n) => ({
      notion: n,
      prereqsToReview: notions.filter((p) => n.prereqs.includes(p.key) && masteryOf(p.state, day) < 0.6),
    }));
}

export function buildDailyPlan(programs: ProgramWithNotions[], day: DayString, budgetMinutes: number): DailyPlan {
  const items: PlanItem[] = [];
  const taken = new Set<number>();
  let total = 0;
  const fits = (m: number) => items.length === 0 || total + m <= budgetMinutes;
  const push = (item: PlanItem) => {
    items.push(item);
    taken.add(item.notion.id);
    total += item.minutes;
  };

  const active = programs.filter((p) => !p.program.archived);

  // 1. Révisions échues : les plus en retard puis les moins maîtrisées d'abord.
  const due = active
    .flatMap(({ program, notions }) =>
      notions.filter((n) => n.state.dueDate !== null && n.state.dueDate <= day).map((notion) => ({ program, notion })),
    )
    .sort(
      (a, b) =>
        diffDays(b.notion.state.dueDate!, day) - diffDays(a.notion.state.dueDate!, day) ||
        masteryOf(a.notion.state, day) - masteryOf(b.notion.state, day),
    );
  let deferredReviews = 0;
  for (const { program, notion } of due) {
    const minutes = reviewMinutes(notion);
    if (!fits(minutes)) {
      deferredReviews++;
      continue;
    }
    const late = diffDays(notion.state.dueDate!, day);
    push({
      notion,
      program,
      kind: 'review',
      minutes,
      reason: late > 0 ? `Révision en retard de ${late} j` : 'Révision prévue aujourd’hui',
    });
  }

  // 2. Remédiation : prérequis d'une notion ratée deux fois de suite.
  for (const { program, notions } of active) {
    for (const gap of findGaps(notions, day)) {
      for (const p of gap.prereqsToReview) {
        if (taken.has(p.id)) continue;
        const minutes = reviewMinutes(p);
        if (!fits(minutes)) break;
        push({ notion: p, program, kind: 'prereq', minutes, reason: `Prérequis de « ${gap.notion.title} »` });
      }
    }
  }

  // 3. Nouvelles notions débloquées, programme par programme à tour de rôle.
  const queues = active.map(({ program, notions }) => ({
    program,
    queue: notions
      .filter((n) => n.state.lastReviewedAt === null && !taken.has(n.id) && isUnlocked(n, notions))
      .sort((a, b) => a.position - b.position),
  }));
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (const q of queues) {
      const next = q.queue.shift();
      if (!next) continue;
      const minutes = studyMinutes(next);
      if (!fits(minutes)) continue;
      const late = next.plannedDate ? diffDays(next.plannedDate, day) : 0;
      push({
        notion: next,
        program: q.program,
        kind: 'new',
        minutes,
        reason:
          next.state.selfLevel === 'known'
            ? 'Vérification rapide d’une notion connue'
            : late > 0
              ? `Prévue il y a ${late} j`
              : late < 0
                ? 'En avance sur le programme'
                : 'Prévue aujourd’hui',
      });
      progressed = true;
    }
  }

  return { items, totalMinutes: total, deferredReviews };
}

/** Prochaine notion à travailler dans un programme (pour le bouton « Continuer »). */
export function nextInProgram(notions: ProgramNotion[], day: DayString): ProgramNotion | null {
  const due = notions
    .filter((n) => n.state.dueDate !== null && n.state.dueDate <= day)
    .sort((a, b) => (a.state.dueDate! < b.state.dueDate! ? -1 : 1));
  if (due.length) return due[0];
  return (
    notions
      .filter((n) => n.state.lastReviewedAt === null && isUnlocked(n, notions))
      .sort((a, b) => a.position - b.position)[0] ?? null
  );
}

export { stageOf };
