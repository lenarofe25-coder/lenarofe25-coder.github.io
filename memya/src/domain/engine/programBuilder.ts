import { addDays, diffDays, today as todayFn, weekdayIndex, type DayString } from '../dates';
import type { NotionSpec, SelfLevel } from '../types';

/**
 * Construction d'un programme :
 * 1. tri topologique (un prérequis passe toujours avant la notion qui en dépend) ;
 * 2. à contraintes égales : lacunes déclarées d'abord, puis notions inconnues, puis vérifications rapides ;
 * 3. répartition sur les jours d'étude selon le temps disponible.
 */

export type BuildInput = {
  notions: NotionSpec[];
  selfLevels: Record<string, SelfLevel>;
  dailyMinutes: number;
  daysPerWeek: number;
  startDate?: DayString;
  examDate?: DayString | null;
};

export type PlannedNotion = {
  notion: NotionSpec;
  selfLevel: SelfLevel;
  position: number;
  plannedDate: DayString;
  plannedMinutes: number;
};

export type BuildResult = {
  items: PlannedNotion[];
  startDate: DayString;
  endDate: DayString;
  totalMinutes: number;
  studyDaysCount: number;
  exam: null | {
    date: DayString;
    fits: boolean;
    marginDays: number; // jours libres entre la fin du programme et l'examen
    suggestedDailyMinutes: number | null; // si ça ne tient pas : temps quotidien conseillé
  };
};

/** Part du temps quotidien consacrée aux nouvelles notions ; le reste va aux révisions. */
export const NEW_MATERIAL_SHARE = 0.7;
/** Jours gardés libres avant l'examen pour une révision générale. */
export const EXAM_BUFFER_DAYS = 3;

const LEVEL_PRIORITY: Record<SelfLevel, number> = { fragile: 0, unknown: 1, known: 2 };
const LEVEL_TIME_FACTOR: Record<SelfLevel, number> = { unknown: 1, fragile: 0.75, known: 0.35 };

/** Jours de la semaine travaillés (0 = lundi), répartis pour éviter d'enchaîner les pauses. */
export const WEEK_PATTERNS: Record<number, number[]> = {
  1: [2],
  2: [1, 4],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 3, 4],
  6: [0, 1, 2, 3, 4, 5],
  7: [0, 1, 2, 3, 4, 5, 6],
};

export function isStudyDay(day: DayString, daysPerWeek: number): boolean {
  const pattern = WEEK_PATTERNS[clampDays(daysPerWeek)];
  return pattern.includes(weekdayIndex(day));
}

export function nextStudyDay(from: DayString, daysPerWeek: number): DayString {
  let d = from;
  for (let i = 0; i < 8; i++) {
    if (isStudyDay(d, daysPerWeek)) return d;
    d = addDays(d, 1);
  }
  return from;
}

function clampDays(n: number): number {
  return Math.min(7, Math.max(1, Math.round(n)));
}

export function plannedMinutesFor(notion: NotionSpec, level: SelfLevel): number {
  return Math.max(5, Math.round(notion.minutes * LEVEL_TIME_FACTOR[level]));
}

/** Ordre logique des notions. Les prérequis absents de la sélection sont ignorés ; un cycle éventuel est rompu. */
export function orderNotions(notions: NotionSpec[], selfLevels: Record<string, SelfLevel>): NotionSpec[] {
  const keys = new Set(notions.map((x) => x.key));
  const index = new Map(notions.map((x, i) => [x.key, i]));
  const pending = new Map(notions.map((x) => [x.key, x.prereqs.filter((p) => keys.has(p) && p !== x.key)]));
  const placed = new Set<string>();
  const result: NotionSpec[] = [];

  const priority = (x: NotionSpec) => [LEVEL_PRIORITY[selfLevels[x.key] ?? 'unknown'], index.get(x.key)!];
  const compare = (a: NotionSpec, b: NotionSpec) => {
    const [pa, ia] = priority(a);
    const [pb, ib] = priority(b);
    return pa - pb || ia - ib;
  };

  while (result.length < notions.length) {
    const remaining = notions.filter((x) => !placed.has(x.key));
    const available = remaining.filter((x) => pending.get(x.key)!.every((p) => placed.has(p)));
    // Cycle dans les prérequis : on débloque la première notion restante dans l'ordre d'origine.
    const pick = (available.length ? available.sort(compare) : remaining)[0];
    placed.add(pick.key);
    result.push(pick);
  }
  return result;
}

export function buildProgram(input: BuildInput): BuildResult {
  const daysPerWeek = clampDays(input.daysPerWeek);
  const capacity = Math.max(8, Math.round(input.dailyMinutes * NEW_MATERIAL_SHARE));
  const startDate = nextStudyDay(input.startDate ?? todayFn(), daysPerWeek);

  const ordered = orderNotions(input.notions, input.selfLevels);

  let day = startDate;
  let left = capacity;
  let studyDaysCount = 1;
  let totalMinutes = 0;
  const advance = () => {
    day = nextStudyDay(addDays(day, 1), daysPerWeek);
    left = capacity;
    studyDaysCount += 1;
  };

  const items: PlannedNotion[] = ordered.map((notion, position) => {
    const selfLevel = input.selfLevels[notion.key] ?? 'unknown';
    const plannedMinutes = plannedMinutesFor(notion, selfLevel);
    totalMinutes += plannedMinutes;
    // Inutile de commencer une notion avec moins de 5 minutes devant soi.
    if (left < 5) advance();
    const plannedDate = day;
    let need = plannedMinutes;
    while (need > 0) {
      const used = Math.min(left, need);
      need -= used;
      left -= used;
      if (need > 0) advance();
    }
    return { notion, selfLevel, position, plannedDate, plannedMinutes };
  });

  const endDate = items.length ? items[items.length - 1].plannedDate : startDate;

  let exam: BuildResult['exam'] = null;
  if (input.examDate) {
    const marginDays = diffDays(endDate, input.examDate);
    const fits = marginDays >= EXAM_BUFFER_DAYS;
    let suggestedDailyMinutes: number | null = null;
    if (!fits) {
      const available = countStudyDays(startDate, addDays(input.examDate, -EXAM_BUFFER_DAYS), daysPerWeek);
      suggestedDailyMinutes =
        available > 0 ? Math.ceil(totalMinutes / available / NEW_MATERIAL_SHARE / 5) * 5 : null;
    }
    exam = { date: input.examDate, fits, marginDays, suggestedDailyMinutes };
  }

  return { items, startDate, endDate, totalMinutes, studyDaysCount, exam };
}

/** Nombre de jours d'étude entre deux dates incluses. */
export function countStudyDays(from: DayString, to: DayString, daysPerWeek: number): number {
  const span = diffDays(from, to);
  if (span < 0) return 0;
  let count = 0;
  for (let i = 0; i <= span; i++) if (isStudyDay(addDays(from, i), daysPerWeek)) count++;
  return count;
}

/**
 * Replanification : les notions pas encore commencées sont redistribuées à partir d'aujourd'hui,
 * dans leur ordre actuel. Les notions déjà travaillées gardent leurs dates.
 */
export type ReplanNotion = NotionSpec & {
  id: number;
  position: number;
  state: { lastReviewedAt: string | null; selfLevel: SelfLevel };
};

export function replanRemaining(
  notions: ReplanNotion[],
  dailyMinutes: number,
  daysPerWeek: number,
  startDate: DayString,
): { id: number; plannedDate: DayString }[] {
  const remaining = notions.filter((n) => n.state.lastReviewedAt === null).sort((a, b) => a.position - b.position);
  if (!remaining.length) return [];
  const result = buildProgram({
    // Les prérequis déjà travaillés sont hors sélection : ils sont ignorés par le tri.
    notions: remaining.map(({ key, title, summary, difficulty, minutes, prereqs }) => ({ key, title, summary, difficulty, minutes, prereqs })),
    selfLevels: Object.fromEntries(remaining.map((n) => [n.key, n.state.selfLevel])),
    dailyMinutes,
    daysPerWeek,
    startDate,
  });
  const byKey = new Map(remaining.map((n) => [n.key, n.id]));
  return result.items.map((i) => ({ id: byKey.get(i.notion.key)!, plannedDate: i.plannedDate }));
}
