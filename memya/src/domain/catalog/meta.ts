import type { DifficultyKey, GoalKey, SchoolStage } from '../types';

export const STAGES: { key: SchoolStage; title: string; hint: string; grades: string[] }[] = [
  { key: 'college', title: 'Collège', hint: 'De la 6e à la 3e', grades: ['6e', '5e', '4e', '3e'] },
  { key: 'lycee', title: 'Lycée', hint: 'Seconde, Première, Terminale', grades: ['Seconde', 'Première', 'Terminale'] },
  {
    key: 'superieur',
    title: 'Études supérieures',
    hint: 'BTS, BUT, licence, prépa, master…',
    grades: ['Bac+1', 'Bac+2', 'Bac+3', 'Bac+4', 'Bac+5', 'Au-delà'],
  },
  {
    key: 'pro',
    title: 'Formation professionnelle',
    hint: 'Alternance, reconversion, certification',
    grades: ['Alternance', 'Reconversion', 'Certification', 'Formation continue'],
  },
  { key: 'autre', title: 'Autre parcours', hint: 'Autodidacte, remise à niveau…', grades: ['Autodidacte', 'Remise à niveau'] },
];

export const GOALS: { key: GoalKey; title: string; hint: string }[] = [
  { key: 'exam', title: 'Réussir un examen', hint: 'Brevet, bac, partiels, BTS…' },
  { key: 'gaps', title: 'Combler mes lacunes', hint: 'Reprendre les bases solidement' },
  { key: 'ahead', title: "Prendre de l'avance", hint: 'Découvrir le programme avant la classe' },
  { key: 'contest', title: 'Préparer un concours', hint: 'Sélection, classement, oraux' },
  { key: 'curiosity', title: 'Apprendre par plaisir', hint: 'Sans pression de date' },
];

export const DIFFICULTIES: { key: DifficultyKey; title: string; tip: string }[] = [
  {
    key: 'memory',
    title: 'Retenir dans la durée',
    tip: 'Revenez sur une notion juste avant de l’oublier : les révisions espacées sont faites pour ça.',
  },
  {
    key: 'focus',
    title: 'Rester concentré',
    tip: 'Une seule notion à la fois, téléphone en mode concentration, et une pause après chaque séance.',
  },
  {
    key: 'organisation',
    title: "M'organiser",
    tip: 'Le programme décide pour vous de l’ordre et du jour : il suffit d’ouvrir la séance du jour.',
  },
  {
    key: 'understanding',
    title: 'Comprendre le cours',
    tip: 'Si une notion bloque deux fois, MEMYA vous propose d’abord de revoir ses prérequis.',
  },
  {
    key: 'stress',
    title: 'Gérer le stress',
    tip: 'Des séances courtes et régulières valent mieux qu’une longue nuit de révision avant l’examen.',
  },
  {
    key: 'method',
    title: 'Trouver une méthode',
    tip: 'Avant de noter une révision, essayez d’expliquer la notion de mémoire, sans regarder le cours.',
  },
];

export const DAILY_MINUTES = [10, 20, 30, 45, 60, 90];

export function stageTitle(key: SchoolStage): string {
  return STAGES.find((s) => s.key === key)?.title ?? 'Autre parcours';
}
