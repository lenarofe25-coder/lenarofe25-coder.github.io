import { isContentWord, tokenize } from '../import/text';
import type { Scene } from './script';

/**
 * Réécriture du dialogue par un modèle de langage (celui d'Apple, sur l'appareil).
 *
 * Le modèle ne change que le texte des répliques, jamais la mise en scène. Chaque réplique
 * proposée est contrôlée : une réplique qui porte du contenu de cours doit garder ses termes
 * et ses nombres, sinon l'original est conservé. Les questions du quiz ne sont jamais réécrites.
 */

export const REWRITE_SYSTEM = [
  'Tu es scénariste de courtes vidéos pédagogiques en français.',
  'Tu réécris le dialogue entre Nora, une mentore chaleureuse et claire, et Sami, un étudiant curieux et un peu drôle.',
  'Règles absolues :',
  '- garde exactement le sens et toutes les informations du cours, sans rien inventer ni ajouter ;',
  '- garde les termes techniques, les noms propres, les formules et les nombres tels quels ;',
  '- phrases courtes et naturelles, faites pour être dites à voix haute, avec le tutoiement ;',
  '- une réplique réécrite par réplique d’origine, dans le même ordre, sans changer qui parle ;',
  '- pas de didascalies, pas de nom de personnage au début des répliques.',
].join('\n');

export const REWRITE_SCHEMA = {
  type: 'object',
  properties: {
    lines: {
      type: 'array',
      items: {
        type: 'object',
        properties: { i: { type: 'integer' }, text: { type: 'string' } },
        required: ['i', 'text'],
      },
    },
  },
  required: ['lines'],
} as const;

/** Répliques confiées au modèle : tout sauf la question au spectateur et sa correction. */
export function rewritableShots(scene: Pick<Scene, 'shots'>): number[] {
  return scene.shots.map((s, i) => (s.interactive || s.variants ? -1 : i)).filter((i) => i >= 0);
}

export function rewritePrompt(scene: Scene): string {
  const lines = rewritableShots(scene).map((i) => ({ i, qui: scene.shots[i].speaker === 'nora' ? 'Nora' : 'Sami', texte: scene.shots[i].text }));
  return `Notion : « ${scene.title} ».\nRéécris chaque réplique ci-dessous en respectant les règles. Réponds avec la liste « lines » : pour chaque réplique, son numéro i et le nouveau texte.\n\n${JSON.stringify(lines)}`;
}

const contentWords = (s: string) => new Set(tokenize(s).filter((w) => w.length >= 4 && isContentWord(w)));
const numbers = (s: string): string[] => s.match(/\d+(?:[.,]\d+)?/g) ?? [];

/** Vrai si la réplique proposée peut remplacer l'originale sans perdre d'information. */
export function acceptLine(original: string, proposed: string, template: boolean): boolean {
  const p = proposed.replace(/\s+/g, ' ').trim();
  if (p.length < 4 || /\n/.test(proposed) || /^(nora|sami)\s*:/i.test(p)) return false;
  if (p.length > Math.max(240, original.length * 1.7)) return false;
  if (template) return true;
  // Réplique de cours : mêmes nombres, et l'essentiel des mots porteurs de sens.
  const nums = numbers(p);
  if (!numbers(original).every((n) => nums.includes(n))) return false;
  const before = contentWords(original);
  if (!before.size) return true;
  const after = contentWords(p);
  let kept = 0;
  for (const w of before) if (after.has(w)) kept += 1;
  return kept / before.size >= 0.7;
}

/** Applique la réponse du modèle ; renvoie la scène et le nombre de répliques remplacées. */
export function applyRewrite(scene: Scene, lines: { i: number; text: string }[]): { scene: Scene; replaced: number } {
  const allowed = new Set(rewritableShots(scene));
  const shots = scene.shots.map((s) => ({ ...s }));
  let replaced = 0;
  for (const l of lines) {
    if (!allowed.has(l.i) || typeof l.text !== 'string') continue;
    const shot = shots[l.i];
    if (acceptLine(shot.text, l.text, shot.template)) {
      shot.text = l.text.replace(/\s+/g, ' ').trim();
      replaced += 1;
    }
  }
  return { scene: { ...scene, shots }, replaced };
}
