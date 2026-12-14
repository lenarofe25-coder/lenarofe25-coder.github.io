import type { NotionContent } from '../content/types';
import { clip } from '../import/text';

/**
 * Scénario d'une vidéo pédagogique, construit à partir de la fiche d'une notion.
 *
 * Deux personnages récurrents, créés pour Memya : Nora, la mentore, et Sami, l'étudiant.
 * Le dialogue suit une trame fixe (question de Sami, définition, points clés, exemple, piège,
 * question d'entraînement, récapitulatif). Les répliques de liaison viennent de modèles écrits
 * à l'avance ; le fond pédagogique vient de la fiche. Ce n'est pas un texte généré par une IA.
 */

export type Speaker = 'nora' | 'sami';
export type Pose = 'talk' | 'point' | 'think' | 'cheer' | 'listen';

export type Shot = {
  speaker: Speaker;
  text: string;
  pose: Pose;
  /** Pose de l'autre personnage pendant la réplique. */
  otherPose?: Pose;
  /** Titre affiché au tableau à partir de ce plan. */
  boardTitle?: string;
  /** Ligne ajoutée au tableau pendant ce plan. */
  boardLine?: string;
  /** Plan de question : le tableau affiche les propositions. */
  boardChoices?: string[];
  /** Index de la bonne proposition à surligner. */
  boardAnswer?: number;
};

export type Scene = { title: string; shots: Shot[] };

const pick = <T,>(items: T[], seed: number) => items[Math.abs(seed) % items.length];

function seedOf(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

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
    .replace(/\s+/g, ' ')
    .trim();
}

/** Ligne de tableau : courte, sans ponctuation finale. */
const boardLine = (s: string) => clip(s.replace(/[.;]\s*$/, ''), 90);

export function buildScript(title: string, content: NotionContent): Scene {
  const f = content.fiche;
  const seed = seedOf(title);
  const shots: Shot[] = [];
  if (!f) return { title, shots };

  shots.push({
    speaker: 'sami',
    pose: 'think',
    otherPose: 'listen',
    text: pick(
      [`Nora, je bloque sur « ${title} ». Tu peux m’expliquer simplement ?`, `J’ai du mal avec « ${title} ». On le reprend ensemble ?`, `« ${title} »… je l’ai lu trois fois et je ne suis pas sûr d’avoir compris.`],
      seed,
    ),
    boardTitle: title,
  });
  shots.push({
    speaker: 'nora',
    pose: 'cheer',
    otherPose: 'listen',
    text: pick(['Bien sûr. On part de l’essentiel, et tu vas voir que tout s’enchaîne.', 'Avec plaisir. Commençons par la définition, le reste en découle.'], seed + 1),
  });
  shots.push({ speaker: 'nora', pose: 'point', otherPose: 'listen', text: f.definition, boardLine: boardLine(f.definition) });

  const transitions = ['Retiens aussi ceci.', 'Deuxième point important.', 'Et enfin.'];
  f.keyPoints.slice(0, 3).forEach((p, i) => {
    if (i === 1) {
      shots.push({
        speaker: 'sami',
        pose: 'talk',
        otherPose: 'listen',
        text: pick(['D’accord, je note. Et ensuite ?', 'Ok, ça devient plus clair. Il y a autre chose à savoir ?', 'Je vois. Qu’est-ce qu’il faut retenir d’autre ?'], seed + i),
      });
    }
    shots.push({ speaker: 'nora', pose: i % 2 ? 'talk' : 'point', otherPose: 'listen', text: `${transitions[i] ?? ''} ${p}`.trim(), boardLine: boardLine(p) });
  });

  if (f.example) {
    shots.push({ speaker: 'sami', pose: 'think', otherPose: 'listen', text: 'Tu aurais un exemple concret ?' });
    shots.push({ speaker: 'nora', pose: 'talk', otherPose: 'listen', text: f.example });
  }
  if (f.pitfall) {
    shots.push({ speaker: 'nora', pose: 'point', otherPose: 'think', text: `Attention au piège : ${f.pitfall.replace(/^attention\s*:\s*/i, '')}` });
    shots.push({
      speaker: 'sami',
      pose: 'cheer',
      otherPose: 'listen',
      text: pick(['Bien vu, c’est exactement là que je me trompais.', 'Ah, voilà pourquoi je perdais des points !'], seed + 2),
    });
  }

  const mcq = content.quiz.find((q) => q.kind === 'mcq' && q.prompt.length < 160);
  if (mcq && mcq.kind === 'mcq') {
    const choices = mcq.choices.slice(0, 3);
    // Ordre d'affichage stable mais pas toujours avec la bonne réponse en premier.
    const offset = Math.abs(seed) % choices.length;
    const shown = choices.map((_, i) => choices[(i + offset) % choices.length]);
    const answer = shown.indexOf(mcq.choices[0]);
    shots.push({ speaker: 'nora', pose: 'point', otherPose: 'think', text: `À toi de jouer. ${mcq.prompt}`, boardChoices: shown });
    shots.push({ speaker: 'sami', pose: 'think', otherPose: 'listen', text: 'Hmm… laisse-moi réfléchir une seconde.', boardChoices: shown });
    shots.push({
      speaker: 'nora',
      pose: 'cheer',
      otherPose: 'cheer',
      text: `La bonne réponse est : ${mcq.choices[0]}. ${mcq.explanation.replace(/^D’après votre cours : /, '')}`,
      boardChoices: shown,
      boardAnswer: answer,
    });
  }

  shots.push({
    speaker: 'sami',
    pose: 'cheer',
    otherPose: 'listen',
    text: pick(['Merci Nora, je crois que je tiens le principe.', 'Super, c’est beaucoup plus clair maintenant.'], seed + 3),
  });
  shots.push({
    speaker: 'nora',
    pose: 'talk',
    otherPose: 'cheer',
    text: content.cards.length
      ? 'Pour l’ancrer pour de bon, enchaîne avec les flashcards : quelques minutes suffisent.'
      : 'Pour l’ancrer pour de bon, refais le quiz demain : c’est la répétition espacée qui fait retenir.',
  });
  return { title, shots };
}

/** Durée estimée d'un plan, en secondes : environ 2,6 mots par seconde, plus une respiration. */
export function shotDuration(shot: Shot): number {
  const words = spokenText(shot.text).split(/\s+/).filter(Boolean).length;
  return Math.max(2.2, words / 2.6 + 0.9);
}

export function estimateDuration(scene: Scene): number {
  return scene.shots.reduce((t, s) => t + shotDuration(s), 0);
}
