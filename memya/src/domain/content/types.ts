/** Contenu pédagogique d'une notion : même format pour le catalogue, les cours importés et l'utilisateur. */

export type Fiche = {
  definition: string;
  keyPoints: string[];
  example?: string;
  pitfall?: string;
};

export type FlashcardSpec = { front: string; back: string };

export type QuizQuestion =
  | {
      kind: 'mcq';
      prompt: string;
      /** La bonne réponse est toujours la première : l'interface mélange l'ordre d'affichage. */
      choices: string[];
      explanation: string;
    }
  | { kind: 'truefalse'; prompt: string; answer: boolean; explanation: string };

export type Exercise = {
  statement: string;
  steps: string[]; // correction détaillée, dévoilée étape par étape
  answer: string;
};

export type NotionContent = {
  fiche: Fiche | null;
  cards: FlashcardSpec[];
  quiz: QuizQuestion[];
  exercises: Exercise[];
  source: 'catalog' | 'import' | 'none';
  /** Chapitre du cours importé auquel appartient la notion (sert au découpage du film). */
  chapter?: string | null;
};

export const EMPTY_CONTENT: NotionContent = { fiche: null, cards: [], quiz: [], exercises: [], source: 'none' };

/* ---------- Aides d'écriture du catalogue (format compact) ---------- */

export type CompactNotion = {
  def: string;
  points: string[];
  ex?: string;
  trap?: string;
  cards: [string, string][];
  quiz: QuizQuestion[];
  exo?: { q: string; steps: string[]; a: string };
};

/** QCM : la première proposition est la bonne. */
export const mcq = (prompt: string, choices: string[], explanation: string): QuizQuestion => ({
  kind: 'mcq',
  prompt,
  choices,
  explanation,
});

export const tf = (prompt: string, answer: boolean, explanation: string): QuizQuestion => ({
  kind: 'truefalse',
  prompt,
  answer,
  explanation,
});

export function expand(c: CompactNotion): NotionContent {
  return {
    fiche: { definition: c.def, keyPoints: c.points, example: c.ex, pitfall: c.trap },
    cards: c.cards.map(([front, back]) => ({ front, back })),
    quiz: c.quiz,
    exercises: c.exo ? [{ statement: c.exo.q, steps: c.exo.steps, answer: c.exo.a }] : [],
    source: 'catalog',
  };
}
