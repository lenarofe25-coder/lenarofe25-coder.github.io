import type { NotionContent, QuizQuestion } from '../content/types';
import { capitalize, clip } from '../import/text';

/**
 * Scénario d'une vidéo pédagogique, construit à partir du contenu d'une notion.
 *
 * Deux personnages récurrents créés pour Memya : Nora, la mentore, et Sami, l'étudiant.
 * La trame suit une progression pédagogique : accroche (avec la question à laquelle on saura
 * répondre), définition et reformulation, points clés, questions de Sami (tirées des flashcards),
 * exemple, piège, entraînement guidé, question au spectateur, récapitulatif.
 *
 * Chaque plan précise aussi la mise en scène : décor, cadrage, expressions, schéma au tableau.
 * Les répliques de liaison viennent de modèles écrits à l'avance et le fond vient du cours :
 * ce n'est pas un texte écrit par une IA. Une réécriture par le modèle d'Apple sur l'appareil
 * peut ensuite rendre le dialogue plus naturel (voir features/ai), sans changer ce plan.
 */

export type Speaker = 'nora' | 'sami';
export type Pose = 'talk' | 'point' | 'think' | 'cheer' | 'listen' | 'explain' | 'wave';
export type Expression = 'neutral' | 'happy' | 'surprised' | 'thinking' | 'concerned';
/** Décors : salle de classe (tableau noir), bureau d'étude (tableau blanc), labo (écran). */
export type SetName = 'class' | 'study' | 'lab';
/** Cadrages : plan large, gros plan sur le tableau, sur un personnage, ou sur les deux. */
export type Camera = 'wide' | 'board' | 'nora' | 'sami' | 'duo';
export type Segment = 'intro' | 'definition' | 'points' | 'qa' | 'example' | 'pitfall' | 'practice' | 'quiz' | 'recap';

export type Graphic =
  | { type: 'title'; title: string; kicker: string }
  | { type: 'definition'; term: string; text: string }
  | { type: 'bullets'; items: string[]; active: number }
  | { type: 'steps'; items: string[]; active: number }
  | { type: 'qa'; question: string; answer: string | null }
  | { type: 'example'; text: string }
  | { type: 'compare'; left: string; right: string; note: string }
  | { type: 'warning'; text: string }
  | { type: 'question'; prompt: string; choices: string[]; answer: number; reveal: boolean }
  | { type: 'recap'; items: string[] };

export type Shot = {
  speaker: Speaker;
  text: string;
  pose: Pose;
  /** Pose de l'autre personnage pendant la réplique. */
  otherPose: Pose;
  expression: Expression;
  otherExpression: Expression;
  set: SetName;
  camera: Camera;
  segment: Segment;
  /** Ce qu'affiche la surface du décor (tableau, écran) pendant ce plan. */
  graphic: Graphic;
  /** Nora se place au tableau pour ce plan. */
  atBoard: boolean;
  /** Mots-clés qui apparaissent à l'écran pendant la réplique. */
  stickers: string[];
  /** Le lecteur attend la réponse du spectateur après ce plan. */
  interactive?: boolean;
  /** Réplique qui dépend de la réponse du spectateur au plan interactif précédent. */
  variants?: { right: string; wrong: string };
  /** Vrai pour une réplique de liaison (modèle) : une réécriture peut la changer librement. */
  template: boolean;
};

export type Scene = { key: string; title: string; chapter: string | null; shots: Shot[] };

export type ScriptOptions = {
  key?: string;
  chapter?: string | null;
  /** Vidéo enchaînée dans un « film » de plusieurs notions. */
  film?: { index: number; total: number; nextTitle: string | null };
};

const pick = <T,>(items: T[], seed: number) => items[Math.abs(seed) % items.length];

export function seedOf(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

/** Coupe sur un mot, sans ponctuation finale : pour le tableau et les étiquettes. */
export const short = (s: string, n: number) => clip(s.replace(/\s+/g, ' ').trim(), n).replace(/[.;:,]\s*$/, '');

const lowerFirst = (s: string) => (/^[A-ZÀ-Ý][a-zà-ÿ]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const stripCourseQuote = (s: string) =>
  s
    .replace(/^D’après votre cours\s*:\s*/i, '')
    .replace(/^«\s*|\s*»$/g, '')
    .trim();

/** Texte prononcé : sans trous ni symboles que la synthèse vocale lirait mal. */
export function spokenText(text: string): string {
  return text
    .replace(/_{3,}/g, ' blanc ')
    .replace(/[«»"“”]/g, '')
    .replace(/\s*→\s*/g, ' donne ')
    .replace(/\s*⇔\s*/g, ' équivaut à ')
    .replace(/\s*≤\s*/g, ' inférieur ou égal à ')
    .replace(/\s*≥\s*/g, ' supérieur ou égal à ')
    .replace(/\s*≠\s*/g, ' différent de ')
    .replace(/\s*≈\s*/g, ' environ ')
    .replace(/\s*×\s*/g, ' fois ')
    .replace(/\s*÷\s*/g, ' divisé par ')
    .replace(/√\s*/g, ' racine de ')
    .replace(/²/g, ' au carré')
    .replace(/³/g, ' au cube')
    .replace(/(\d)\s*%/g, '$1 pour cent')
    .replace(/\be\.g\./gi, 'par exemple')
    // Indices et exposants : uₙ → u n, 2⁴ → 2 puissance 4.
    .replace(/[₀₁₂₃₄₅₆₇₈₉ₙₐₑₓ]+/g, (m) => ` ${[...m].map((c) => '0123456789naex'['₀₁₂₃₄₅₆₇₈₉ₙₐₑₓ'.indexOf(c)]).join('')}`)
    .replace(/[⁰¹⁴⁵⁶⁷⁸⁹ⁿ⁺⁻]+/g, (m) => ` puissance ${[...m].map((c) => '01456789n+-'['⁰¹⁴⁵⁶⁷⁸⁹ⁿ⁺⁻'.indexOf(c)]).join('').replace('+', ' plus ').replace('-', ' moins ')}`)
    .replace(/\s=\s/g, ' égale ')
    .replace(/\bcf\./gi, 'voir')
    .replace(/\s+/g, ' ')
    .trim();
}

/** « Terme : définition » → terme et texte ; sinon le titre de la notion sert de terme. */
export function splitDefinition(definition: string, title: string): { term: string; text: string } {
  const m = /^(.{2,60}?)\s*:\s+(.{8,})$/.exec(definition.trim());
  if (m) return { term: m[1].trim(), text: m[2].trim() };
  return { term: title, text: definition.trim() };
}

/** « Ne pas confondre X et Y » → les deux termes à comparer. */
export function comparePair(pitfall: string): { left: string; right: string } | null {
  const m = /confond\w*\s+(?:pas\s+)?(.{2,40}?)\s+(?:et|avec)\s+(.{2,40}?)(?=\s*(?:[.:;,!?(]|$|\s(?:qui|car|:|—|–)))/i.exec(pitfall);
  if (!m) return null;
  const clean = (s: string) => capitalize(s.replace(/^(?:les?|la|l['’]|un|une|des)\s*/i, '').trim());
  const left = clean(m[1]);
  const right = clean(m[2]);
  if (!left || !right || left.toLowerCase() === right.toLowerCase()) return null;
  return { left, right };
}

/** Des points qui décrivent une suite d'étapes s'affichent en schéma fléché plutôt qu'en liste. */
export function looksLikeSteps(points: string[]): boolean {
  if (points.length < 2) return false;
  const marks = points.filter((p) => /^(\d+[.)]|étape|d['’]abord|ensuite|puis|enfin|premièrement|deuxièmement|first|then|finally)\b/i.test(p.trim()));
  return marks.length >= Math.ceil(points.length / 2);
}

function teaserQuestion(quiz: QuizQuestion[]) {
  const q = quiz.find((x) => x.kind === 'mcq' && x.prompt.length <= 150 && x.choices.every((c) => c.length <= 70));
  return q && q.kind === 'mcq' ? q : null;
}

export function buildScript(title: string, content: NotionContent, opts: ScriptOptions = {}): Scene {
  const f = content.fiche;
  const seed = seedOf(title);
  const chapter = opts.chapter ?? null;
  const scene: Scene = { key: opts.key ?? title, title, chapter, shots: [] };
  if (!f) return scene;

  const film = opts.film;
  const filmFirst = !film || film.index === 0;
  const filmLast = !film || film.index === film.total - 1;

  // Mise en scène courante : chaque plan reprend la précédente sauf ce qu'il change.
  let set: SetName = 'class';
  let graphic: Graphic = { type: 'title', title, kicker: chapter ?? (film ? `Notion ${film.index + 1} sur ${film.total}` : 'Notion') };
  let segment: Segment = 'intro';
  const shots = scene.shots;
  const add = (s: Partial<Shot> & Pick<Shot, 'speaker' | 'text'>) => {
    if (s.set) set = s.set;
    if (s.graphic) graphic = s.graphic;
    if (s.segment) segment = s.segment;
    shots.push({
      pose: 'talk',
      otherPose: 'listen',
      expression: 'neutral',
      otherExpression: 'neutral',
      camera: 'wide',
      atBoard: false,
      stickers: [],
      template: false,
      ...s,
      set,
      graphic,
      segment,
    });
  };

  const { term, text: defText } = splitDefinition(f.definition, title);
  const teaser = teaserQuestion(content.quiz);

  /* ---- Accroche ---- */
  if (filmFirst) {
    add({
      speaker: 'sami',
      pose: 'wave',
      expression: 'happy',
      camera: 'wide',
      template: true,
      text: pick(
        [
          `Nora ! Tu as deux minutes pour m’expliquer « ${title} » ?`,
          `J’ai du mal avec « ${title} ». On le reprend ensemble ?`,
          `« ${title} »… je l’ai lu trois fois et je ne suis toujours pas sûr d’avoir compris.`,
        ],
        seed,
      ),
    });
  } else {
    add({ speaker: 'sami', pose: 'cheer', expression: 'happy', camera: 'duo', template: true, text: `Suivante ! On passe à « ${title} ».` });
  }
  add({
    speaker: 'nora',
    pose: 'cheer',
    expression: 'happy',
    otherExpression: 'happy',
    camera: 'nora',
    template: true,
    text: teaser
      ? `${pick(['Promis.', 'Avec plaisir.', 'Allons-y.'], seed + 1)} Et à la fin, tu sauras répondre à cette question : ${teaser.prompt}`
      : pick(['Promis : en quelques minutes, tu auras l’essentiel.', 'Allons-y. On part de l’essentiel, et tu vas voir que tout s’enchaîne.'], seed + 1),
    otherPose: 'think',
  });

  /* ---- Définition ---- */
  add({
    speaker: 'nora',
    pose: 'point',
    atBoard: true,
    camera: 'board',
    segment: 'definition',
    graphic: { type: 'definition', term: short(term, 40), text: short(defText, 160) },
    stickers: [short(term, 28)],
    text: `${pick(['On commence par la définition.', 'D’abord, la définition.'], seed + 2)} ${f.definition}`,
  });
  if (defText.length <= 170) {
    add({
      speaker: 'sami',
      pose: 'think',
      expression: 'thinking',
      camera: 'sami',
      template: true,
      text: `Attends, je reformule : ${term === title ? `« ${title} »` : lowerFirst(term)}, c’est ${lowerFirst(defText.replace(/[.;]\s*$/, ''))}. C’est ça ?`,
    });
    add({
      speaker: 'nora',
      pose: 'cheer',
      expression: 'happy',
      otherExpression: 'happy',
      camera: 'duo',
      template: true,
      text: pick(['Exactement. Tu tiens le cœur de la notion.', 'C’est ça. Garde cette phrase en tête, tout le reste en découle.'], seed + 3),
    });
  }

  /* ---- Points clés ---- */
  const points = f.keyPoints.slice(0, 4);
  if (points.length) {
    const steps = looksLikeSteps(points);
    const items = points.map((p) => short(p.replace(/^(\d+[.)]\s*)/, ''), 64));
    const transitions = ['Premier point à retenir.', 'Deuxième point.', 'Ensuite.', 'Et enfin.'];
    points.forEach((p, i) => {
      add({
        speaker: 'nora',
        pose: i % 2 ? 'explain' : 'point',
        atBoard: i % 2 === 0,
        camera: i % 2 ? 'duo' : 'board',
        segment: 'points',
        graphic: steps ? { type: 'steps', items, active: i } : { type: 'bullets', items, active: i },
        text: `${steps ? '' : `${transitions[i]} `}${p}`.trim(),
      });
      if (i === 0 && points.length > 2) {
        add({
          speaker: 'sami',
          pose: 'talk',
          expression: 'neutral',
          camera: 'sami',
          template: true,
          text: pick(['D’accord, je note. Et ensuite ?', 'Ok, ça devient plus clair. Il y a autre chose à savoir ?', 'Je vois. Qu’est-ce qu’il faut retenir d’autre ?'], seed + i),
        });
      }
    });
  }

  /* ---- Questions de Sami (flashcards du cours) ---- */
  const defNorm = defText.toLowerCase().slice(0, 40);
  const qa = content.cards
    .filter((c) => /\?\s*$/.test(c.front) && !/^complétez/i.test(c.front) && c.front.length <= 120 && c.back.length <= 220)
    .filter((c) => !c.back.toLowerCase().includes(defNorm))
    .slice(0, 2);
  const INTERROGATIVE = /^(qu|quel|quelle|quels|quelles|comment|pourquoi|combien|où|quand|est-ce|qui|que|à quoi|de quoi|what|how|why|which|who|when|where|is|are|do|does|can)\b/i;
  qa.forEach((c, i) => {
    // Une carte au recto télégraphique (« Couche 3 de l’OSI ? ») devient une question que Sami se pose.
    const question = INTERROGATIVE.test(c.front.trim())
      ? (() => {
          const prefix = pick(['Question : ', 'Et du coup, ', 'Petite question : ', 'J’ai une question : '], seed + 5 + i);
          return `${prefix}${prefix.endsWith(', ') ? lowerFirst(c.front) : c.front}`;
        })()
      : `${pick(['Je me teste : ', 'Je vérifie que j’ai suivi : ', 'Attends, je me teste : '], seed + 5 + i)}${lowerFirst(c.front)}`;
    const back = c.back.trim();
    const reply =
      back.length < 40
        ? `${pick(['C’est ', 'Réponse : '], seed + 6 + i)}${pick([0, 1], seed + 6 + i) === 0 ? lowerFirst(back) : back}${/[.!?]$/.test(back) ? '' : '.'}`
        : back;
    add({
      speaker: 'sami',
      pose: 'think',
      expression: 'thinking',
      camera: 'sami',
      segment: 'qa',
      graphic: { type: 'qa', question: short(c.front, 110), answer: null },
      template: false,
      text: question,
    });
    add({
      speaker: 'nora',
      pose: 'explain',
      camera: 'duo',
      expression: 'happy',
      graphic: { type: 'qa', question: short(c.front, 110), answer: short(c.back, 150) },
      text: reply,
    });
  });

  /* ---- Exemple ---- */
  if (f.example) {
    add({
      speaker: 'sami',
      pose: 'think',
      expression: 'thinking',
      set: 'study',
      camera: 'wide',
      segment: 'example',
      graphic: { type: 'example', text: '' },
      template: true,
      text: pick(['Tu aurais un exemple concret ?', 'Ça donne quoi sur un vrai exemple ?', 'Montre-moi sur un exemple.'], seed + 7),
    });
    add({
      speaker: 'nora',
      pose: 'point',
      atBoard: true,
      camera: 'board',
      graphic: { type: 'example', text: short(f.example.replace(/^(par exemple|exemple)\s*[:,]\s*/i, ''), 170) },
      stickers: ['Exemple'],
      text: f.example,
    });
  }

  /* ---- Piège ---- */
  if (f.pitfall) {
    const pair = comparePair(f.pitfall);
    add({
      speaker: 'nora',
      pose: 'point',
      expression: 'concerned',
      otherExpression: 'surprised',
      otherPose: 'think',
      atBoard: true,
      camera: 'board',
      segment: 'pitfall',
      graphic: pair ? { type: 'compare', left: short(pair.left, 26), right: short(pair.right, 26), note: short(f.pitfall, 110) } : { type: 'warning', text: short(f.pitfall, 150) },
      stickers: ['Piège'],
      text: `Attention au piège : ${lowerFirst(f.pitfall.replace(/^attention\s*[:!,]?\s*/i, ''))}`,
    });
    add({
      speaker: 'sami',
      pose: 'cheer',
      expression: 'surprised',
      camera: 'sami',
      template: true,
      text: pick(['Ah ! C’est exactement là que je me trompais.', 'Ah, voilà pourquoi je perdais des points !', 'Bien vu, je n’y avais jamais fait attention.'], seed + 8),
    });
  }

  /* ---- Entraînement guidé (exercices rédigés du catalogue) ---- */
  const exo = content.source === 'catalog' ? content.exercises.find((e) => e.statement.length <= 220 && e.steps.length >= 2 && e.steps.length <= 4 && e.steps.every((s) => s.length <= 170)) : undefined;
  if (exo) {
    const items = exo.steps.map((s) => short(s, 60));
    add({
      speaker: 'nora',
      pose: 'explain',
      set: 'lab',
      camera: 'wide',
      segment: 'practice',
      graphic: { type: 'steps', items, active: -1 },
      template: false,
      text: `On s’entraîne. ${exo.statement}`,
    });
    exo.steps.forEach((s, i) => {
      const solver: Speaker = i % 2 === 0 ? 'sami' : 'nora';
      add({
        speaker: solver,
        pose: solver === 'sami' ? 'think' : 'point',
        expression: solver === 'sami' ? 'thinking' : 'neutral',
        atBoard: solver === 'nora',
        camera: solver === 'sami' ? 'sami' : 'board',
        graphic: { type: 'steps', items, active: i },
        text: `${solver === 'sami' ? pick(['Je me lance : ', 'Alors… ', 'Je dirais : '], seed + i) : i === exo.steps.length - 1 ? 'Et pour finir : ' : 'Oui, et ensuite : '}${lowerFirst(s)}`,
      });
    });
    add({
      speaker: 'nora',
      pose: 'cheer',
      expression: 'happy',
      otherExpression: 'happy',
      otherPose: 'cheer',
      camera: 'duo',
      text: `Bravo. ${exo.answer}`,
    });
  }

  /* ---- Question au spectateur ---- */
  if (teaser) {
    const choices = teaser.choices.slice(0, 3);
    const offset = Math.abs(seed) % choices.length;
    const shown = choices.map((_, i) => choices[(i + offset) % choices.length]);
    const answer = shown.indexOf(teaser.choices[0]);
    const why = clip(stripCourseQuote(teaser.explanation), 200);
    add({
      speaker: 'nora',
      pose: 'point',
      atBoard: true,
      set: 'class',
      camera: 'board',
      segment: 'quiz',
      otherPose: 'think',
      otherExpression: 'thinking',
      graphic: { type: 'question', prompt: short(teaser.prompt, 120), choices: shown.map((c) => short(c, 60)), answer, reveal: false },
      template: false,
      interactive: true,
      text: `À toi de jouer ! ${teaser.prompt}`,
    });
    const right = teaser.choices[0];
    add({
      speaker: 'nora',
      pose: 'cheer',
      expression: 'happy',
      otherPose: 'cheer',
      otherExpression: 'happy',
      camera: 'board',
      graphic: { type: 'question', prompt: short(teaser.prompt, 120), choices: shown.map((c) => short(c, 60)), answer, reveal: true },
      text: `La bonne réponse : ${right}. ${why}`,
      variants: {
        right: `Bravo, c’est bien ça : ${right}. ${why}`,
        wrong: `Pas tout à fait : la bonne réponse était ${right}. ${why}`,
      },
    });
  }

  /* ---- Récapitulatif ---- */
  const recap = [short(`${term} : ${defText}`, 64), ...points.slice(0, 2).map((p) => short(p, 56))];
  if (f.pitfall) recap.push(short(`Piège : ${f.pitfall.replace(/^attention\s*[:!,]?\s*/i, '')}`, 56));
  add({
    speaker: 'nora',
    pose: 'explain',
    set: 'class',
    camera: 'board',
    atBoard: true,
    segment: 'recap',
    graphic: { type: 'recap', items: recap.slice(0, 4) },
    template: true,
    text: pick(['On récapitule. Voilà les points à garder en tête.', 'Pour résumer, retiens ces points.'], seed + 9),
  });
  add({
    speaker: 'sami',
    pose: 'cheer',
    expression: 'happy',
    otherExpression: 'happy',
    camera: 'duo',
    template: true,
    text: pick(['Merci Nora, je crois que je tiens le principe.', 'Super, c’est beaucoup plus clair maintenant.', 'Ça y est, j’ai compris !'], seed + 10),
  });
  add({
    speaker: 'nora',
    pose: filmLast ? 'wave' : 'talk',
    expression: 'happy',
    otherPose: 'wave',
    camera: 'wide',
    template: true,
    text:
      film && !filmLast && film.nextTitle
        ? `Prochaine notion : « ${film.nextTitle} ». On continue !`
        : content.cards.length
          ? 'Pour l’ancrer pour de bon, enchaîne avec les flashcards : quelques minutes suffisent.'
          : 'Pour l’ancrer pour de bon, refais le quiz demain : c’est la répétition espacée qui fait retenir.',
  });
  return scene;
}

/** Durée estimée d'un plan, en secondes : environ 2,6 mots par seconde, plus une respiration. */
export function shotDuration(shot: Pick<Shot, 'text'>): number {
  const words = spokenText(shot.text).split(/\s+/).filter(Boolean).length;
  return Math.max(2.2, words / 2.6 + 0.9);
}

export function estimateDuration(scene: Pick<Scene, 'shots'>): number {
  return scene.shots.reduce((t, s) => t + shotDuration(s), 0);
}

export const SEGMENT_LABEL: Record<Segment, string> = {
  intro: 'Accroche',
  definition: 'Définition',
  points: 'À retenir',
  qa: 'Questions',
  example: 'Exemple',
  pitfall: 'Piège',
  practice: 'Entraînement',
  quiz: 'À toi',
  recap: 'Récap',
};
