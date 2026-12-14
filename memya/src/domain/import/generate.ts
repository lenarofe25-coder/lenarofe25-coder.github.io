import type { FlashcardSpec, NotionContent, QuizQuestion } from '../content/types';
import { hashString, seededRng, shuffle, type Rng } from '../content/random';
import type { Section } from './structure';
import { capitalize, clip, isContentWord, looksPlural, nounCandidates, splitSentences, stripArticle, tfidf, tokenize } from './text';

/**
 * Génération de fiches, cartes et quiz à partir d'un cours importé.
 *
 * Ce n'est PAS une IA générative : le texte n'est ni reformulé ni compris. Des règles repèrent
 * les définitions (« X est… », « On appelle… », « X : … »), les phrases les plus caractéristiques
 * (TF-IDF), les exemples et les mises en garde, puis en tirent des questions à trous, des QCM
 * dont les distracteurs sont d'autres termes du même cours, et des vrai / faux par substitution.
 * Chaque explication cite la phrase du cours d'où vient la question.
 */

export type Definition = { term: string; definition: string; sentence: string };

const DEF_PATTERNS: { re: RegExp; term: number; def: number }[] = [
  { re: /^on (?:appelle|nomme|désigne par|definit|définit)\s+(.{2,60}?)\s+(?:un|une|le|la|les|l’|l'|ce|tout|toute)\s*(.{12,})$/i, term: 1, def: 2 },
  { re: /^(.{2,60}?)\s*(?:\(.*?\))?\s+(?:désigne|correspond à|se définit comme|signifie|représente|consiste à|consiste en|refers to|means)\s+(.{12,})$/i, term: 1, def: 2 },
  { re: /^(.{2,60}?)\s+(?:est|sont|is|are)\s+((?:(?:un|une|des|le|la|les|ce qui|ce que|celui|celle|an?|the)\s|l['’]).{12,})$/i, term: 1, def: 2 },
  { re: /^([^:]{2,50}?)\s*:\s+(.{15,})$/, term: 1, def: 2 },
];

const EXAMPLE_RE = /\b(par exemple|exemple|ex\s*:|for example|for instance|e\.g\.|illustr|comme dans|prenons)\b/i;
const PITFALL_RE = /\b(attention|erreur|piège|à éviter|ne pas confondre|ne confond|ne doit pas|il ne faut pas|à ne pas|remarque|be careful|common mistake|do not confuse|contrairement)\b/i;

/** Étiquettes de mise en page qui précèdent un contenu sans être un terme défini. */
const LEADING_LABEL = /^(définition|def\.|déf\.|propriété|théorème|rappel|notion|vocabulaire|definition|à retenir|a retenir)\s*\d*\s*[:.\-–]\s*/i;
const LABEL_TERMS = new Set([
  'exemple', 'exemples', 'attention', 'remarque', 'remarques', 'note', 'conseil', 'astuce', 'important', 'méthode',
  'conclusion', 'introduction', 'objectif', 'objectifs', 'source', 'sources', 'auteur', 'date', 'question', 'réponse',
  'exercice', 'correction', 'solution', 'résumé', 'bilan', 'example', 'warning', 'answer', 'nb', 'n.b', 'ps', 'rappel',
  'définition', 'propriété', 'théorème', 'à retenir', 'conséquence', 'démonstration', 'preuve', 'cas',
]);

const PRONOUN_START = /^(il|elle|ils|elles|cela|ceci|ce|cette|celui|celle|on|nous|vous|je|it|this|they|these)\b/i;

/** Repère les définitions explicites d'une liste de phrases. */
export function extractDefinitions(sentences: string[]): Definition[] {
  const out: Definition[] = [];
  for (const sentence of sentences) {
    const s = sentence.replace(/^•\s*/, '').replace(LEADING_LABEL, '').trim();
    if (s.length > 320) continue;
    for (const p of DEF_PATTERNS) {
      const m = p.re.exec(s);
      if (!m) continue;
      const term = stripArticle(m[p.term].replace(/[«»"“”]/g, '').trim());
      const definition = m[p.def].replace(/[.;]\s*$/, '').trim();
      const words = term.split(/\s+/);
      if (LABEL_TERMS.has(term.toLowerCase())) continue;
      if (words.length > 6 || term.length < 2 || PRONOUN_START.test(term) || /\d{3,}/.test(term)) continue;
      if (!/[A-Za-zÀ-ÿ]/.test(term) || words.every((w) => !isContentWord(w.toLowerCase()) && w.length < 3)) continue;
      out.push({ term: capitalize(term), definition, sentence: s });
      break;
    }
  }
  // Un même terme défini deux fois : on garde la première définition.
  const seen = new Set<string>();
  return out.filter((d) => {
    const k = d.term.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

type Scored = { sentence: string; index: number; score: number };

function scoreSentences(sentences: string[], weights: Map<string, number>): Scored[] {
  return sentences.map((sentence, index) => {
    const words = tokenize(sentence).filter(isContentWord);
    const sum = words.reduce((acc, w) => acc + (weights.get(w) ?? 0), 0);
    const len = sentence.length;
    // Favorise les phrases de longueur moyenne et le début de section (souvent l'idée principale).
    const lengthFactor = len < 40 ? 0.4 : len > 300 ? 0.6 : 1;
    const positionBonus = index === 0 ? 1.25 : index < 3 ? 1.1 : 1;
    return { sentence, index, score: (sum / Math.sqrt(Math.max(words.length, 1))) * lengthFactor * positionBonus };
  });
}

/** Noms caractéristiques d'une section, du plus au moins caractéristique. */
function keyTerms(weights: Map<string, number>, nouns: Set<string>, limit: number): string[] {
  return [...weights.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([w]) => w)
    .filter((w) => w.length >= 4 && nouns.has(w))
    .slice(0, limit);
}

/** Remplace la première occurrence (mot entier, sans tenir compte de la casse) par un trou. */
export function blankOut(sentence: string, term: string): string | null {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(^|[^A-Za-zÀ-ÿ0-9])(${escaped})(?=$|[^A-Za-zÀ-ÿ0-9])`, 'i');
  const m = re.exec(sentence);
  if (!m) return null;
  const start = m.index + m[1].length;
  return `${sentence.slice(0, start)}_____${sentence.slice(start + m[2].length)}`;
}

function replaceTerm(sentence: string, term: string, by: string): string | null {
  const blanked = blankOut(sentence, term);
  return blanked ? blanked.replace('_____', by) : null;
}

function pickDistractors(answer: string, pool: string[], count: number, rng: Rng, sameNumber = false): string[] {
  const a = answer.toLowerCase();
  const stem = (w: string) => w.toLowerCase().replace(/[sxz]$/, '');
  const candidates = pool.filter((t) => {
    const l = t.toLowerCase();
    if (l === a || l.includes(a) || a.includes(l) || stem(l) === stem(a)) return false;
    return !sameNumber || looksPlural(l) === looksPlural(a);
  });
  const unique = [...new Map(candidates.map((c) => [c.toLowerCase(), c])).values()];
  return shuffle(unique, rng).slice(0, count);
}

const quote = (s: string) => `D’après votre cours : « ${clip(s, 220)} »`;

export type DocumentTerms = {
  /** Termes définis dans tout le cours : distracteurs naturels pour les QCM. */
  definedTerms: string[];
  /** Noms-clés de tout le cours, en complément. */
  keywords: string[];
  /** Mots employés comme noms dans le cours. */
  nouns: Set<string>;
};

export function generateNotionContent(section: Section, weights: Map<string, number>, doc: DocumentTerms, seed: number): NotionContent {
  const rng = seededRng(seed);
  const sentences = section.paragraphs.flatMap(splitSentences).filter((s) => s.length >= 25);
  const definitions = extractDefinitions(sentences);
  const scored = scoreSentences(sentences, weights);
  const ranked = [...scored].sort((a, b) => b.score - a.score);
  const terms = keyTerms(weights, doc.nouns, 10);
  const usedAnswers = new Set<string>();
  const firstFreshTerm = (sentence: string) => terms.find((t) => !usedAnswers.has(t) && blankOut(sentence, t));

  const mainDef = definitions[0];
  const definitionText = mainDef ? `${mainDef.term} : ${mainDef.definition}.` : ranked[0]?.sentence ?? section.paragraphs[0] ?? '';

  const example = sentences.find((s) => EXAMPLE_RE.test(s) && s !== mainDef?.sentence);
  const pitfall = sentences.find((s) => PITFALL_RE.test(s) && s !== mainDef?.sentence && s !== example);

  const used = new Set([mainDef?.sentence, example, pitfall, mainDef ? undefined : ranked[0]?.sentence]);
  const keyPoints = ranked
    .filter((s) => !used.has(s.sentence) && s.sentence.length <= 280)
    .slice(0, 4)
    .sort((a, b) => a.index - b.index)
    .map((s) => s.sentence);

  /* ---- Cartes ---- */
  const cards: FlashcardSpec[] = [];
  for (const d of definitions.slice(0, 4)) {
    cards.push({ front: `Que désigne « ${d.term} » ?`, back: capitalize(clip(d.definition, 260)) });
  }
  const clozeSources = ranked.filter((s) => !definitions.some((d) => d.sentence === s.sentence)).slice(0, 6);
  for (const s of clozeSources) {
    if (cards.length >= 6) break;
    const term = firstFreshTerm(s.sentence);
    const blanked = term ? blankOut(s.sentence, term) : null;
    if (term && blanked && s.sentence.length <= 260) {
      usedAnswers.add(term);
      cards.push({ front: `Complétez : ${blanked}`, back: term });
    }
  }

  /* ---- Quiz ---- */
  const quiz: QuizQuestion[] = [];
  const termPool = [...doc.definedTerms, ...doc.keywords.map(capitalize)];

  for (const d of definitions.slice(0, 3)) {
    const distractors = pickDistractors(d.term, termPool, 3, rng);
    if (distractors.length < 3) continue;
    quiz.push({
      kind: 'mcq',
      prompt: `Quel terme correspond à cette définition : « ${clip(d.definition, 200)} » ?`,
      choices: [d.term, ...distractors],
      explanation: quote(d.sentence),
    });
  }

  usedAnswers.clear();
  for (const s of ranked.slice(0, 8)) {
    if (quiz.length >= 5) break;
    if (definitions.some((d) => d.sentence === s.sentence) || s.sentence.length > 260) continue;
    const term = firstFreshTerm(s.sentence);
    if (!term) continue;
    const distractors = pickDistractors(term, [...terms, ...doc.keywords], 3, rng, true);
    usedAnswers.add(term);
    if (distractors.length < 3) continue;
    quiz.push({
      kind: 'mcq',
      prompt: `Quel mot complète la phrase ? ${blankOut(s.sentence, term)}`,
      choices: [term, ...distractors],
      explanation: quote(s.sentence),
    });
  }

  // Vrai / faux : une phrase du cours telle quelle, ou avec un terme remplacé par un autre terme du cours.
  const tfSources = shuffle(ranked.slice(0, 6), rng);
  for (const s of tfSources) {
    if (quiz.filter((q) => q.kind === 'truefalse').length >= 2) break;
    if (s.sentence.length > 240) continue;
    const makeFalse = rng() < 0.5;
    if (!makeFalse) {
      quiz.push({ kind: 'truefalse', prompt: s.sentence, answer: true, explanation: `C’est exactement ce que dit votre cours.` });
      continue;
    }
    const term = terms.find((t) => blankOut(s.sentence, t));
    const other = term ? pickDistractors(term, [...terms, ...doc.keywords], 1, rng, true)[0] : undefined;
    const altered = term && other ? replaceTerm(s.sentence, term, other) : null;
    if (altered && term) {
      quiz.push({ kind: 'truefalse', prompt: altered, answer: false, explanation: `${quote(s.sentence)} — le mot « ${term} » a été remplacé.` });
    }
  }

  /* ---- Exercice de restitution ---- */
  const exercises =
    keyPoints.length >= 2
      ? [
          {
            statement: `Sans regarder la fiche, expliquez avec vos mots « ${section.title} » : définition, idées principales, et un exemple si possible.`,
            steps: [definitionText, ...keyPoints.slice(0, 3)],
            answer: 'Comparez votre réponse aux points ci-dessus : chaque idée oubliée est à revoir.',
          },
        ]
      : [];

  return {
    fiche: definitionText ? { definition: definitionText, keyPoints, example, pitfall } : null,
    cards,
    quiz,
    exercises,
    source: 'import',
  };
}

export type GeneratedNotion = {
  key: string;
  title: string;
  summary: string;
  chapter: string | null;
  content: NotionContent;
  /** Durée d'étude estimée d'après la longueur du texte. */
  minutes: number;
};

/** Génère le contenu de chaque section d'un cours. */
export function generateCourse(sections: Section[], seedText = ''): GeneratedNotion[] {
  const texts = sections.map((s) => `${s.title}. ${s.paragraphs.join(' ')}`);
  const weights = tfidf(texts);
  const allDefinitions = sections.flatMap((s) => extractDefinitions(s.paragraphs.flatMap(splitSentences)));
  const keywordScores = new Map<string, number>();
  for (const w of weights) for (const [k, v] of w) keywordScores.set(k, Math.max(keywordScores.get(k) ?? 0, v));
  const nouns = nounCandidates(texts.join(' \n '));
  const doc: DocumentTerms = {
    definedTerms: allDefinitions.map((d) => d.term),
    keywords: [...keywordScores.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([k]) => k)
      .filter((k) => k.length >= 4 && nouns.has(k))
      .slice(0, 60),
    nouns,
  };
  const baseSeed = hashString(seedText || texts.join('|').slice(0, 2000));

  return sections.map((section, i) => {
    const content = generateNotionContent(section, weights[i], doc, baseSeed + i);
    const chars = section.paragraphs.reduce((n, p) => n + p.length, 0);
    // Environ 1 000 caractères à étudier pour 5 minutes, borné entre 10 et 60 minutes.
    const minutes = Math.min(60, Math.max(10, Math.round(chars / 1000) * 5 + 10));
    const summary = clip(content.fiche?.definition ?? section.paragraphs[0] ?? '', 160);
    return { key: `imp${i + 1}`, title: section.title, summary, chapter: section.chapter, content, minutes };
  });
}
