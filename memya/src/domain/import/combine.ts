import { buildOutline, type Section } from './structure';

/** Nombre maximal de notions pour un import, tous documents confondus. */
export const MAX_IMPORT_SECTIONS = 80;

export type ImportSource = { name: string; text: string };

export type CombinedCourse = {
  /** Titre proposé : celui du document s'il est seul, sinon un titre commun. */
  title: string;
  sections: Section[];
  /** Vrai si au moins un document a été découpé d'après ses titres. */
  structured: boolean;
  /** Notions retenues par document (même ordre que les sources). */
  perSource: { name: string; title: string; sections: number; structured: boolean }[];
  /** Vrai si des sections ont été écartées pour respecter la limite. */
  truncated: boolean;
};

const ROMAN: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100 };
function romanToInt(r: string): number {
  let n = 0;
  const u = r.toUpperCase();
  for (let i = 0; i < u.length; i++) {
    const v = ROMAN[u[i]] ?? 0;
    n += v < (ROMAN[u[i + 1]] ?? 0) ? -v : v;
  }
  return n;
}
const toNumber = (raw: string) => (/^\d+$/.test(raw) ? Number(raw) : romanToInt(raw));

const ORDER_WORDS = 'chapitre|chap|partie|part|leçon|lecon|séquence|sequence|séance|seance|thème|theme|module|unité|unite|cours|chapter|lesson|unit|section|td|tp|cm|ch';
const TEXT_ORDER = new RegExp(`^(?:#+\\s*)?(?:${ORDER_WORDS})\\.?\\s*(?:n°\\s*)?(\\d{1,3}|[IVXLC]{1,6})\\b`, 'i');
const NAME_ORDER = new RegExp(`(?:^|[^a-z0-9])(?:${ORDER_WORDS})?[\\s._-]*(\\d{1,3})(?=[^0-9]|$)`, 'i');

/**
 * Numéro d'ordre d'un document : d'abord « Chapitre 3 », « Partie II », « Séance 2 »… dans ses
 * premières lignes, sinon un numéro dans le nom du fichier (« bio_chap2.pdf », « 03 - Optique »).
 */
export function orderKey(source: ImportSource): number | null {
  const head = source.text.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 25);
  for (const line of head) {
    if (/(\.{3,}|…{2,})\s*\d+\s*$/.test(line)) continue; // ligne de sommaire
    const m = TEXT_ORDER.exec(line);
    if (m) return toNumber(m[1]);
  }
  const m = NAME_ORDER.exec(baseName(source.name));
  return m ? Number(m[1]) : null;
}

/**
 * Remet les documents dans l'ordre du cours, quel que soit l'ordre de sélection.
 * Les documents sans numéro gardent leur place relative, après les documents numérotés.
 */
export function orderSources<T extends ImportSource>(sources: T[]): { sources: T[]; reordered: boolean } {
  const keyed = sources.map((s, i) => ({ s, i, k: orderKey(s) }));
  if (keyed.filter((x) => x.k !== null).length < 2) return { sources, reordered: false };
  const sorted = [...keyed].sort((a, b) => {
    if (a.k === null && b.k === null) return a.i - b.i;
    if (a.k === null) return 1;
    if (b.k === null) return -1;
    return a.k - b.k || a.i - b.i;
  });
  return { sources: sorted.map((x) => x.s), reordered: sorted.some((x, i) => x.i !== i) };
}

export const baseName = (name: string) => name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();

/** Début commun de plusieurs titres, coupé sur un mot entier (« Bio cellule 1 », « Bio cellule 2 » → « Bio cellule »). */
export function commonPrefix(titles: string[]): string {
  if (!titles.length) return '';
  const first = titles[0];
  let len = first.length;
  for (const t of titles.slice(1)) {
    let i = 0;
    while (i < len && i < t.length && first[i].toLowerCase() === t[i].toLowerCase()) i++;
    len = i;
  }
  let p = first.slice(0, len);
  // Mot coupé au milieu : on revient au dernier mot complet.
  const wordCut = titles.some((t) => /[\p{L}\p{N}]/u.test(t[len] ?? '') && /[\p{L}\p{N}]/u.test(t[len - 1] ?? ''));
  if (wordCut) p = p.replace(/\S*$/, '');
  return p.replace(/[\s\d.:·,()–-]+$/, '').trim();
}

/**
 * Réunit plusieurs documents d'un même cours, dans l'ordre donné.
 * Chaque document garde son découpage ; quand il y en a plusieurs, une section sans chapitre
 * est rangée sous le titre de son document, et les titres en double sont numérotés.
 */
export function combineSources(sources: ImportSource[]): CombinedCourse {
  const outlines = sources.map((s) => ({ source: s, outline: buildOutline(s.text, baseName(s.name)) }));
  const multi = outlines.length > 1;
  const seen = new Map<string, number>();
  const sections: Section[] = [];
  const perSource: CombinedCourse['perSource'] = [];
  let truncated = false;

  for (const { source, outline } of outlines) {
    const docTitle = outline.title === 'Cours importé' ? baseName(source.name) || outline.title : outline.title;
    let count = 0;
    for (const s of outline.sections) {
      if (sections.length >= MAX_IMPORT_SECTIONS) {
        truncated = true;
        break;
      }
      const key = s.title.toLowerCase();
      const n = (seen.get(key) ?? 0) + 1;
      seen.set(key, n);
      sections.push({
        title: n > 1 ? `${s.title} (${n})` : s.title,
        chapter: multi ? (s.chapter ?? docTitle) : s.chapter,
        paragraphs: s.paragraphs,
      });
      count++;
    }
    perSource.push({ name: source.name, title: docTitle, sections: count, structured: outline.structured });
  }

  const titles = perSource.map((p) => p.title);
  const prefix = multi ? commonPrefix(titles) : '';
  const title = !multi ? (titles[0] ?? 'Cours importé') : prefix.length >= 4 ? prefix : titles[0] ?? 'Cours importé';

  return { title, sections, structured: outlines.some((o) => o.outline.structured), perSource, truncated };
}
