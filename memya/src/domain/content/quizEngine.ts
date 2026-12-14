import type { Rating } from '../types';
import { shuffle, type Rng } from './random';
import type { QuizQuestion } from './types';

export type QuizOption = { label: string; correct: boolean };

export type PreparedQuestion = {
  prompt: string;
  options: QuizOption[];
  explanation: string;
  /** Notion d'origine (examen blanc multi-notions). */
  notionId: number;
  kind: QuizQuestion['kind'];
};

/** Met une question en forme pour l'affichage : propositions mélangées, Vrai / Faux dans cet ordre. */
export function prepareQuestion(q: QuizQuestion, notionId: number, rng: Rng): PreparedQuestion {
  if (q.kind === 'truefalse') {
    return {
      prompt: q.prompt,
      options: [
        { label: 'Vrai', correct: q.answer },
        { label: 'Faux', correct: !q.answer },
      ],
      explanation: q.explanation,
      notionId,
      kind: q.kind,
    };
  }
  return {
    prompt: q.prompt,
    options: shuffle(
      q.choices.map((label, i) => ({ label, correct: i === 0 })),
      rng,
    ),
    explanation: q.explanation,
    notionId,
    kind: q.kind,
  };
}

/**
 * Convertit un résultat de quiz en note de mémorisation, pour une notation objective :
 * ≥ 90 % « Facile », ≥ 70 % « Bien », ≥ 50 % « Difficile », sinon « À revoir ».
 */
export function scoreToRating(correct: number, total: number): Rating {
  if (total <= 0) return 'good';
  const ratio = correct / total;
  if (ratio >= 0.9) return 'easy';
  if (ratio >= 0.7) return 'good';
  if (ratio >= 0.5) return 'hard';
  return 'again';
}

/** Questions d'une séance pour une notion : au plus `count`, dans un ordre mélangé. */
export function sessionQuestions(questions: QuizQuestion[], notionId: number, count: number, rng: Rng): PreparedQuestion[] {
  return shuffle(questions, rng)
    .slice(0, count)
    .map((q) => prepareQuestion(q, notionId, rng));
}

export type ExamPool = { notionId: number; questions: QuizQuestion[] };

/**
 * Compose un examen blanc : les questions sont tirées à tour de rôle dans chaque notion,
 * pour couvrir le plus de notions possible avant d'en approfondir une.
 */
export function composeExam(pools: ExamPool[], count: number, rng: Rng): PreparedQuestion[] {
  const queues = shuffle(
    pools.filter((p) => p.questions.length > 0).map((p) => ({ notionId: p.notionId, left: shuffle(p.questions, rng) })),
    rng,
  );
  const picked: PreparedQuestion[] = [];
  while (picked.length < count && queues.some((q) => q.left.length)) {
    for (const q of queues) {
      if (picked.length >= count) break;
      const next = q.left.shift();
      if (next) picked.push(prepareQuestion(next, q.notionId, rng));
    }
  }
  return shuffle(picked, rng);
}

export type AnsweredQuestion = { question: PreparedQuestion; chosen: number | null };

export const isCorrect = (a: AnsweredQuestion) => a.chosen !== null && a.question.options[a.chosen]?.correct === true;

/** Résultat par notion d'un examen : sert à mettre à jour chaque notion et à afficher le bilan. */
export function breakdownByNotion(answers: AnsweredQuestion[]): Map<number, { correct: number; total: number; rating: Rating }> {
  const out = new Map<number, { correct: number; total: number; rating: Rating }>();
  for (const a of answers) {
    const cur = out.get(a.question.notionId) ?? { correct: 0, total: 0, rating: 'good' as Rating };
    cur.total += 1;
    if (isCorrect(a)) cur.correct += 1;
    out.set(a.question.notionId, cur);
  }
  for (const v of out.values()) v.rating = scoreToRating(v.correct, v.total);
  return out;
}

/** Note sur 20, arrondie au demi-point, comme sur une copie. */
export const toTwenty = (correct: number, total: number) => (total ? Math.round((correct / total) * 40) / 2 : 0);
