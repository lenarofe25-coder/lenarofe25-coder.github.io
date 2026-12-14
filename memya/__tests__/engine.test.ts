import { describe, expect, it } from "@jest/globals";
import { addDays, diffDays, formatDay, isValidDay, weekdayIndex } from '@/domain/dates';
import { SUBJECTS, getSubject } from '@/domain/catalog/subjects';
import { buildProgram, countStudyDays, isStudyDay, orderNotions } from '@/domain/engine/programBuilder';
import { buildDailyPlan, findGaps, isUnlocked, nextInProgram } from '@/domain/engine/recommender';
import { initialState, masteryOf, review, stageOf } from '@/domain/engine/spacedRepetition';
import { activityByDay, programProgress, streak } from '@/domain/engine/stats';
import type { NotionSpec, Program, ProgramNotion, SelfLevel } from '@/domain/types';

const MONDAY = '2026-12-14';
const ISO = '2026-12-14T10:00:00.000Z';

const spec = (key: string, prereqs: string[] = [], minutes = 20): NotionSpec => ({
  key,
  title: key.toUpperCase(),
  summary: '',
  difficulty: 2,
  minutes,
  prereqs,
});

function toProgramNotions(specs: NotionSpec[], levels: Record<string, SelfLevel> = {}): ProgramNotion[] {
  return specs.map((s, i) => ({
    ...s,
    id: i + 1,
    programId: 1,
    position: i,
    plannedDate: addDays(MONDAY, i),
    state: initialState(levels[s.key] ?? 'unknown'),
  }));
}

const PROGRAM: Program = {
  id: 1,
  title: 'Test',
  subjectId: null,
  subjectKey: null,
  levelLabel: '',
  examDate: null,
  dailyMinutes: 30,
  daysPerWeek: 5,
  createdAt: ISO,
  archived: false,
  source: 'catalog',
};

describe('dates', () => {
  it('calcule les écarts et jours de semaine', () => {
    expect(weekdayIndex(MONDAY)).toBe(0);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(diffDays('2026-03-28', '2026-03-30')).toBe(2); // passage à l'heure d'été
    expect(formatDay(MONDAY, MONDAY)).toBe("aujourd'hui");
    expect(isValidDay('2026-02-30')).toBe(false);
    expect(isValidDay('2027-06-15')).toBe(true);
  });
});

describe('catalogue', () => {
  it('a des clés uniques et des prérequis valides, sans cycle', () => {
    for (const subject of SUBJECTS) {
      const keys = subject.notions.map((n) => n.key);
      expect(new Set(keys).size).toBe(keys.length);
      for (const n of subject.notions) for (const p of n.prereqs) expect(keys).toContain(p);
      const ordered = orderNotions(subject.notions, {});
      const pos = new Map(ordered.map((n, i) => [n.key, i]));
      for (const n of subject.notions) for (const p of n.prereqs) expect(pos.get(p)!).toBeLessThan(pos.get(n.key)!);
    }
  });
});

describe('ordre du programme', () => {
  it('respecte les prérequis et place les lacunes avant les notions déjà connues', () => {
    const notions = [spec('a'), spec('b'), spec('c', ['a']), spec('d')];
    const order = orderNotions(notions, { a: 'known', b: 'unknown', d: 'fragile' }).map((n) => n.key);
    expect(order).toEqual(['d', 'b', 'a', 'c']);
  });

  it('rompt un cycle de prérequis sans boucler', () => {
    const order = orderNotions([spec('a', ['b']), spec('b', ['a'])], {});
    expect(order.map((n) => n.key).sort()).toEqual(['a', 'b']);
  });
});

describe('planification', () => {
  it('ne planifie que sur les jours d’étude', () => {
    expect(isStudyDay('2026-12-19', 5)).toBe(false); // samedi
    expect(countStudyDays(MONDAY, addDays(MONDAY, 6), 3)).toBe(3);
    const subject = getSubject('maths-college')!;
    const result = buildProgram({
      notions: subject.notions,
      selfLevels: {},
      dailyMinutes: 30,
      daysPerWeek: 3,
      startDate: MONDAY,
    });
    for (const item of result.items) expect(isStudyDay(item.plannedDate, 3)).toBe(true);
    expect(result.items.map((i) => i.position)).toEqual(subject.notions.map((_, i) => i));
    // dates croissantes
    for (let i = 1; i < result.items.length; i++)
      expect(result.items[i].plannedDate >= result.items[i - 1].plannedDate).toBe(true);
  });

  it('signale un examen trop proche et propose un temps quotidien suffisant', () => {
    const subject = getSubject('reseaux')!;
    const examDate = addDays(MONDAY, 10);
    const tight = buildProgram({ notions: subject.notions, selfLevels: {}, dailyMinutes: 10, daysPerWeek: 5, startDate: MONDAY, examDate });
    expect(tight.exam?.fits).toBe(false);
    expect(tight.exam?.suggestedDailyMinutes).toBeGreaterThan(10);
    const enough = buildProgram({
      notions: subject.notions,
      selfLevels: {},
      dailyMinutes: tight.exam!.suggestedDailyMinutes!,
      daysPerWeek: 5,
      startDate: MONDAY,
      examDate,
    });
    expect(enough.exam?.fits).toBe(true);
  });

  it('raccourcit le temps prévu pour les notions déjà connues', () => {
    const notions = [spec('a', [], 40), spec('b', [], 40)];
    const r = buildProgram({ notions, selfLevels: { a: 'known' }, dailyMinutes: 60, daysPerWeek: 7, startDate: MONDAY });
    const a = r.items.find((i) => i.notion.key === 'a')!;
    const b = r.items.find((i) => i.notion.key === 'b')!;
    expect(a.plannedMinutes).toBeLessThan(b.plannedMinutes);
  });
});

describe('répétition espacée', () => {
  it('allonge les intervalles quand on réussit et revient à 1 jour en cas d’échec', () => {
    let s = initialState('unknown');
    s = review(s, 'good', MONDAY, ISO);
    expect(s.intervalDays).toBe(1);
    s = review(s, 'good', addDays(MONDAY, 1), ISO);
    expect(s.intervalDays).toBe(3);
    s = review(s, 'good', addDays(MONDAY, 4), ISO);
    expect(s.intervalDays).toBeGreaterThanOrEqual(7);
    const failed = review(s, 'again', addDays(MONDAY, 12), ISO);
    expect(failed.intervalDays).toBe(1);
    expect(failed.failStreak).toBe(1);
    expect(failed.ease).toBeLessThan(s.ease);
    expect(stageOf(failed)).toBe('learning');
  });

  it('valorise une notion déclarée connue et réussie facilement', () => {
    const s = review(initialState('known'), 'easy', MONDAY, ISO);
    expect(s.intervalDays).toBe(6);
    expect(s.dueDate).toBe(addDays(MONDAY, 6));
  });

  it('estime une maîtrise qui monte avec la stabilité et baisse avec le retard', () => {
    let s = initialState('unknown');
    expect(masteryOf(s, MONDAY)).toBe(0);
    s = { ...s, reps: 4, intervalDays: 30, dueDate: addDays(MONDAY, 30), lastReviewedAt: ISO };
    const fresh = masteryOf(s, MONDAY);
    expect(fresh).toBeGreaterThan(0.85);
    expect(stageOf(s)).toBe('mastered');
    expect(masteryOf(s, addDays(MONDAY, 90))).toBeLessThan(fresh);
  });
});

describe('recommandations du jour', () => {
  it('donne d’abord les révisions échues puis les nouvelles notions débloquées', () => {
    const notions = toProgramNotions([spec('a'), spec('b', ['a']), spec('c')]);
    notions[0].state = { ...review(notions[0].state, 'good', addDays(MONDAY, -3), ISO) }; // échue depuis 2 jours
    const plan = buildDailyPlan([{ program: PROGRAM, notions }], MONDAY, 60);
    expect(plan.items[0].notion.key).toBe('a');
    expect(plan.items[0].kind).toBe('review');
    expect(plan.items.map((i) => i.notion.key)).toEqual(['a', 'b', 'c']);
  });

  it('respecte le budget de temps mais propose toujours au moins une activité', () => {
    const notions = toProgramNotions([spec('a', [], 90), spec('b', [], 90)]);
    const plan = buildDailyPlan([{ program: PROGRAM, notions }], MONDAY, 10);
    expect(plan.items).toHaveLength(1);
  });

  it('bloque une notion tant que ses prérequis ne sont pas travaillés', () => {
    const notions = toProgramNotions([spec('a'), spec('b', ['a'])]);
    expect(isUnlocked(notions[1], notions)).toBe(false);
    expect(nextInProgram(notions, MONDAY)?.key).toBe('a');
  });

  it('fait remonter les prérequis d’une notion ratée deux fois', () => {
    const notions = toProgramNotions([spec('a'), spec('b', ['a'])]);
    notions[0].state = review(notions[0].state, 'hard', MONDAY, ISO);
    notions[0].state = { ...notions[0].state, dueDate: addDays(MONDAY, 5) };
    let b = review(notions[1].state, 'again', MONDAY, ISO);
    b = review(b, 'again', MONDAY, ISO);
    notions[1].state = { ...b, dueDate: addDays(MONDAY, 3) };
    expect(findGaps(notions, MONDAY)[0].prereqsToReview.map((p) => p.key)).toEqual(['a']);
    const plan = buildDailyPlan([{ program: PROGRAM, notions }], MONDAY, 60);
    expect(plan.items.find((i) => i.kind === 'prereq')?.notion.key).toBe('a');
  });
});

describe('statistiques', () => {
  it('compte une série qui tient jusqu’à hier', () => {
    const days = [addDays(MONDAY, -3), addDays(MONDAY, -2), addDays(MONDAY, -1)];
    expect(streak(days, MONDAY)).toBe(3);
    expect(streak(days, addDays(MONDAY, 1))).toBe(0);
    expect(activityByDay([...days, addDays(MONDAY, -1)], MONDAY).map((d) => d.count)).toEqual([0, 0, 0, 1, 1, 2, 0]);
  });

  it('résume la progression d’un programme', () => {
    const notions = toProgramNotions([spec('a'), spec('b'), spec('c')]);
    notions[0].state = review(notions[0].state, 'good', MONDAY, ISO);
    const p = programProgress(notions, addDays(MONDAY, 2));
    expect(p.total).toBe(3);
    expect(p.started).toBe(1);
    expect(p.byStage.learning).toBe(1);
    expect(p.behind).toBe(1); // « b » était prévue la veille
    expect(p.dueToday).toBe(1);
  });
});

describe('matière personnelle et replanification', () => {
  it('lit un chapitre par ligne en ignorant puces, numéros, doublons et lignes vides', () => {
    const { parseCustomNotions } = require('@/domain/engine/customSubject');
    const notions = parseCustomNotions('1. Formation du contrat\n\n- Effets\n• effets\n2) Nullité  ');
    expect(notions.map((n: NotionSpec) => n.title)).toEqual(['Formation du contrat', 'Effets', 'Nullité']);
  });

  it('replanifie seulement les notions non commencées, à partir de la date donnée', () => {
    const { replanRemaining } = require('@/domain/engine/programBuilder');
    const notions = toProgramNotions([spec('a'), spec('b'), spec('c')]);
    notions[0].state = review(notions[0].state, 'good', MONDAY, ISO);
    const start = addDays(MONDAY, 14);
    const updates = replanRemaining(notions, 30, 7, start);
    expect(updates.map((u: { id: number }) => u.id)).toEqual([2, 3]);
    expect(updates[0].plannedDate).toBe(start);
  });
});
