/**
 * Synchronisation labiale approchée, sans analyse audio : chaque mot est découpé en groupes
 * de voyelles, et chaque groupe donne une forme de bouche (ouverte, étirée, arrondie, fermée).
 * Le lecteur rejoue la forme du mot au moment où la synthèse vocale annonce ce mot.
 */

/** open : ouverture verticale (0 à 1) · round : arrondi (−1 étirée, 0 neutre, 1 arrondie). */
export type MouthKey = { open: number; round: number; ms: number };

const SHAPES = {
  closed: { open: 0.04, round: 0 },
  a: { open: 1, round: 0 },
  e: { open: 0.5, round: -0.6 },
  i: { open: 0.32, round: -1 },
  o: { open: 0.75, round: 0.8 },
  u: { open: 0.4, round: 1 },
} as const;

function shapeOf(group: string): keyof typeof SHAPES {
  if (/ou|u|û|ù|ü|w/.test(group)) return 'u';
  if (/o|ô|au|eau|on|om/.test(group)) return 'o';
  if (/a|â|à|an|am/.test(group)) return 'a';
  if (/i|î|ï|y|é|ai|ei/.test(group)) return 'i';
  return 'e';
}

/** Formes de bouche d'un mot, réparties sur sa durée (en millisecondes). */
export function visemes(word: string, durationMs: number): MouthKey[] {
  const w = word.toLowerCase().replace(/[^a-zàâäéèêëîïôöùûüçœæ]/g, '');
  if (!w) return [{ ...SHAPES.closed, ms: Math.max(60, durationMs) }];
  // Groupes « consonnes + voyelles » : une syllabe approximative chacun.
  const groups = w.match(/[^aeiouyàâäéèêëîïôöùûüœæ]*[aeiouyàâäéèêëîïôöùûüœæ]+(?:[nm](?![aeiouyàâäéèêëîïôöùûü]))?/g) ?? [w];
  const keys: MouthKey[] = [];
  const per = durationMs / groups.length;
  for (const g of groups) {
    // Une bilabiale (m, b, p) ferme brièvement la bouche avant la voyelle.
    if (/^[mbp]/.test(g)) keys.push({ ...SHAPES.closed, ms: Math.min(70, per * 0.3) });
    const s = SHAPES[shapeOf(g.replace(/^[^aeiouyàâäéèêëîïôöùûüœæ]+/, ''))];
    keys.push({ ...s, ms: per * (/^[mbp]/.test(g) ? 0.5 : 0.75) });
    keys.push({ open: s.open * 0.35, round: s.round * 0.5, ms: per * 0.2 });
  }
  return keys;
}

/** Durée d'un mot, pour le mode sans évènements de la voix (web, Android). */
export function wordDuration(word: string, rate = 1): number {
  const letters = word.replace(/[^\p{L}\p{N}]/gu, '').length;
  return Math.max(140, (90 + letters * 55) / rate);
}

/** Mots d'un texte avec leur position, pour retrouver le mot annoncé par la voix. */
export function wordsWithIndex(text: string): { word: string; index: number }[] {
  const out: { word: string; index: number }[] = [];
  const re = /[\p{L}\p{N}'’-]+/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push({ word: m[0], index: m.index });
  return out;
}
