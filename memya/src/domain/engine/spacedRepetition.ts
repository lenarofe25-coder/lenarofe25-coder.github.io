import { addDays, diffDays, type DayString } from '../dates';
import type { Rating, ReviewState, SelfLevel, Stage } from '../types';

/**
 * Répétition espacée : variante de l'algorithme SM-2 (Wozniak, 1987), adaptée aux révisions
 * scolaires : premiers intervalles plus courts (1 puis 3 jours) et intervalle plafonné.
 */

export const MIN_EASE = 1.3;
export const MAX_INTERVAL = 180;

export function initialState(selfLevel: SelfLevel): ReviewState {
  return {
    reps: 0,
    lapses: 0,
    failStreak: 0,
    ease: selfLevel === 'known' ? 2.6 : selfLevel === 'fragile' ? 2.3 : 2.5,
    intervalDays: 0,
    dueDate: null,
    lastReviewedAt: null,
    selfLevel,
  };
}

export function review(state: ReviewState, rating: Rating, day: DayString, nowIso: string): ReviewState {
  let { reps, lapses, failStreak, ease, intervalDays } = state;
  const firstTime = state.lastReviewedAt === null;

  switch (rating) {
    case 'again':
      lapses += 1;
      failStreak += 1;
      reps = 0;
      ease = Math.max(MIN_EASE, ease - 0.2);
      intervalDays = 1;
      break;
    case 'hard':
      failStreak = 0;
      ease = Math.max(MIN_EASE, ease - 0.15);
      intervalDays = reps === 0 ? 1 : Math.max(intervalDays + 1, Math.round(intervalDays * 1.2));
      reps += 1;
      break;
    case 'good':
      failStreak = 0;
      if (reps === 0) intervalDays = firstTime && state.selfLevel === 'known' ? 3 : 1;
      else if (reps === 1) intervalDays = Math.max(3, intervalDays + 2);
      else intervalDays = Math.round(intervalDays * ease);
      reps += 1;
      break;
    case 'easy':
      failStreak = 0;
      ease = ease + 0.15;
      if (reps === 0) intervalDays = firstTime && state.selfLevel === 'known' ? 6 : 3;
      else if (reps === 1) intervalDays = Math.max(6, intervalDays + 4);
      else intervalDays = Math.round(intervalDays * ease * 1.3);
      reps += 1;
      break;
  }

  intervalDays = Math.min(MAX_INTERVAL, Math.max(1, intervalDays));
  return {
    ...state,
    reps,
    lapses,
    failStreak,
    ease: Math.round(ease * 100) / 100,
    intervalDays,
    dueDate: addDays(day, intervalDays),
    lastReviewedAt: nowIso,
  };
}

/** Intervalle qui serait obtenu pour chaque note : affiché sous les boutons de notation. */
export function previewIntervals(state: ReviewState, day: DayString): Record<Rating, number> {
  const iso = new Date().toISOString();
  return {
    again: review(state, 'again', day, iso).intervalDays,
    hard: review(state, 'hard', day, iso).intervalDays,
    good: review(state, 'good', day, iso).intervalDays,
    easy: review(state, 'easy', day, iso).intervalDays,
  };
}

export function stageOf(state: ReviewState): Stage {
  if (state.lastReviewedAt === null) return 'new';
  if (state.failStreak > 0 || state.intervalDays < 7) return 'learning';
  if (state.intervalDays < 21) return 'consolidating';
  return 'mastered';
}

/**
 * Maîtrise estimée entre 0 et 1.
 * - avant toute révision : uniquement l'auto-évaluation ;
 * - ensuite : stabilité de la mémoire (intervalle atteint), pénalisée par les échecs récents
 *   et par le retard de révision (l'oubli progresse quand l'échéance est dépassée).
 */
export function masteryOf(state: ReviewState, day: DayString): number {
  if (state.lastReviewedAt === null) {
    return state.selfLevel === 'known' ? 0.45 : state.selfLevel === 'fragile' ? 0.15 : 0;
  }
  let m = 1 - Math.exp(-state.intervalDays / 12);
  m -= state.failStreak * 0.15;
  if (state.dueDate) {
    const overdue = diffDays(state.dueDate, day);
    if (overdue > 0) m *= Math.exp(-overdue / (state.intervalDays * 2 + 2));
  }
  return Math.min(1, Math.max(0, Math.round(m * 100) / 100));
}

export const STAGE_LABEL: Record<Stage, string> = {
  new: 'Nouvelle',
  learning: 'En cours',
  consolidating: 'À consolider',
  mastered: 'Maîtrisée',
};

export const RATING_LABEL: Record<Rating, string> = {
  again: 'À revoir',
  hard: 'Difficile',
  good: 'Bien',
  easy: 'Facile',
};
