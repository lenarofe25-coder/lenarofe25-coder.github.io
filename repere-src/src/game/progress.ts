import { useCallback, useEffect, useRef, useState } from 'react';

export interface CountryStats {
  attempts: number;
  correct: number;
}

export interface Progress {
  score: number;
  streak: number;
  bestStreak: number;
  countries: Record<string, CountryStats>;
}

const KEY = 'repere.progress.v1';
const EMPTY: Progress = { score: 0, streak: 0, bestStreak: 0, countries: {} };

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(EMPTY);
    const p = JSON.parse(raw) as Partial<Progress>;
    return {
      score: Number(p.score) || 0,
      streak: Number(p.streak) || 0,
      bestStreak: Number(p.bestStreak) || 0,
      countries: p.countries && typeof p.countries === 'object' ? p.countries : {},
    };
  } catch {
    return structuredClone(EMPTY);
  }
}

function save(p: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Navigation privée ou stockage plein : la partie continue, sans sauvegarde.
  }
}

/** Points d'une bonne réponse : 100, plus un bonus de série (10 par bonne réponse d'affilée, max 100). */
export function pointsFor(streakBefore: number): number {
  return 100 + Math.min(streakBefore, 10) * 10;
}

/** Enregistre une réponse au quiz et renvoie la progression à jour et les points gagnés. */
export function recordAnswer(p: Progress, countryId: string, correct: boolean): { progress: Progress; points: number } {
  const stats = p.countries[countryId] ?? { attempts: 0, correct: 0 };
  const points = correct ? pointsFor(p.streak) : 0;
  const streak = correct ? p.streak + 1 : 0;
  return {
    points,
    progress: {
      score: p.score + points,
      streak,
      bestStreak: Math.max(p.bestStreak, streak),
      countries: {
        ...p.countries,
        [countryId]: { attempts: stats.attempts + 1, correct: stats.correct + (correct ? 1 : 0) },
      },
    },
  };
}

/** Taux de réussite d'un pays (0 à 1), ou null s'il n'a jamais été joué. */
export function successRate(stats: CountryStats | undefined): number | null {
  return stats && stats.attempts > 0 ? stats.correct / stats.attempts : null;
}

/** Couleur de maîtrise : rouge (0 %) → orange → vert (100 %). Gris si jamais joué. */
export function masteryColor(rate: number | null): string {
  if (rate == null) return '#3b4a5e';
  const hue = Math.round(rate * 125); // 0 = rouge, 125 = vert
  return `hsl(${hue} 65% 45%)`;
}

export function useProgress() {
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const current = useRef(progress);
  current.current = progress;
  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === KEY && setProgress(loadProgress());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  /** Enregistre la réponse et renvoie les points gagnés. */
  const answer = useCallback((countryId: string, correct: boolean) => {
    const { progress: next, points } = recordAnswer(current.current, countryId, correct);
    current.current = next;
    save(next);
    setProgress(next);
    return points;
  }, []);
  const reset = useCallback(() => {
    save(EMPTY);
    setProgress(structuredClone(EMPTY));
  }, []);
  return { progress, answer, reset };
}
