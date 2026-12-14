import { capitalize, clip, normalizeText, termFrequencies, toParagraphs } from './text';

/**
 * Reconstitue le plan d'un cours à partir de son texte : titres Markdown (posés par les
 * extracteurs PDF / Word d'après la taille de police ou le style), numérotation, mots
 * « Chapitre », « Partie »… ou lignes en capitales. Sans titre exploitable, le texte est
 * découpé en parties de taille régulière.
 */

export type Section = {
  title: string;
  /** Titre du chapitre parent, s'il existe. */
  chapter: string | null;
  paragraphs: string[];
};

export type CourseOutline = {
  title: string;
  sections: Section[];
  /** Vrai si le découpage provient de titres détectés, faux s'il s'agit d'un découpage par longueur. */
  structured: boolean;
  charCount: number;
};

const MIN_SECTION_CHARS = 120;
const MAX_SECTION_CHARS = 5000;
const TARGET_CHUNK_CHARS = 1600;
export const MAX_SECTIONS = 40;

/**
 * Rang typographique d'un titre : 0 = chapitre (« Chapitre », capitales, « # »), 1 = partie
 * (« I. », « ## »), 2 = « 1. », 3 = « 1.1 », « A) », « ### ». Les niveaux réels sont ensuite
 * déduits des rangs présents dans le document.
 */
/** style : forme du titre (« Chapitre », « I. », « 1. », « ## »…), pour reconnaître les titres de même niveau. */
type Heading = { rank: number; text: string; style?: string };

const KEYWORD_HEADING = /^(chapitre|chap\.|partie|leçon|lecon|séquence|sequence|thème|theme|module|unité|unite|section|séance|seance|cours|chapter|part|lesson|unit)\b\s*[\dIVXLC]*\s*[:.\-–—]?\s*(.*)$/i;
const NUMBERED_HEADING = /^((?:\d{1,2}\.){1,3}\d{0,2}|\d{1,2}[)°]|[IVX]{1,5}[.)\-–]|[A-H][.)])\s+(.{2,})$/;

export function detectHeading(line: string): Heading | null {
  const l = line.trim();
  if (!l || l.length > 110) return null;

  const md = /^(#{1,4})\s+(.+)$/.exec(l);
  if (md) {
    const inner = detectHeading(md[2]);
    return { rank: md[1].length === 1 ? 0 : md[1].length === 2 ? 1 : 3, text: md[2].trim(), style: `md${md[1].length}-${inner?.style ?? 'plain'}` };
  }

  if (/[.,;]$/.test(l) && !/^(chapitre|partie|chapter|part)\b/i.test(l)) return null;

  const kw = KEYWORD_HEADING.exec(l);
  if (kw && l.split(/\s+/).length <= 14) {
    const isChapter = /^(chapitre|chap\.|partie|séquence|sequence|module|unité|unite|chapter|part|unit|thème|theme)/i.test(l);
    return { rank: isChapter ? 0 : 1, text: l, style: isChapter ? 'kw-chapter' : 'kw-section' };
  }

  const num = NUMBERED_HEADING.exec(l);
  if (num && l.split(/\s+/).length <= 14 && /[A-Za-zÀ-ÿ]/.test(num[2]) && !/^\d/.test(num[2])) {
    const marker = num[1];
    if (/^[IVX]+[.)\-–]$/.test(marker)) return { rank: 1, text: l, style: 'roman' };
    if (/^[A-H][.)]$/.test(marker)) return { rank: 3, text: l, style: 'letter' };
    if (/^\d+\.\d/.test(marker)) return { rank: 3, text: l, style: 'num2' };
    return { rank: 2, text: l, style: 'num' };
  }

  const letters = l.replace(/[^A-Za-zÀ-ÿ]/g, '');
  if (letters.length >= 4 && letters === letters.toUpperCase() && l.split(/\s+/).length <= 10) {
    return { rank: 0, text: titleCase(l), style: 'caps' };
  }
  return null;
}

function titleCase(s: string): string {
  const lower = s.toLowerCase();
  return capitalize(lower);
}

/** Nettoie un titre : retire la numérotation et les symboles de tête. */
export function cleanTitle(s: string): string {
  const cleaned = capitalize(
    s
      .replace(/^#+\s*/, '')
      .replace(/^((?:\d{1,2}\.){1,3}\d{0,2}|\d{1,2}[)°]|[IVX]{1,5}[.)\-–]|[A-H][.)])\s+/, '')
      .replace(/^(chapitre|chap\.|partie|leçon|lecon|séquence|thème|module|unité|section|chapter|part|lesson|unit)\s*[\dIVXLC]*\s*[:.\-–—]\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim(),
  );
  const letters = cleaned.replace(/[^A-Za-zÀ-ÿ]/g, '');
  return letters.length >= 4 && letters === letters.toUpperCase() ? titleCase(cleaned) : cleaned;
}

const charsOf = (paragraphs: string[]) => paragraphs.reduce((n, p) => n + p.length, 0);

/** Titre de repli pour une partie sans titre : ses deux mots les plus fréquents. */
function fallbackTitle(paragraphs: string[], index: number): string {
  const tf = [...termFrequencies(paragraphs.join(' ')).entries()].sort((a, b) => b[1] - a[1]);
  const words = tf.slice(0, 2).map(([w]) => w);
  return words.length ? `Partie ${index + 1} · ${capitalize(words.join(', '))}` : `Partie ${index + 1}`;
}

function chunk(paragraphs: string[]): string[][] {
  const out: string[][] = [];
  let cur: string[] = [];
  let size = 0;
  for (const p of paragraphs) {
    if (size > 0 && size + p.length > TARGET_CHUNK_CHARS) {
      out.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(p);
    size += p.length;
  }
  if (cur.length) out.push(cur);
  return out;
}

const TOC_TITLE = /^(sommaire|table des mati[eè]res|plan( du cours| du chapitre)?|contents|table of contents|au sommaire)\s*:?$/i;
/** Ligne de sommaire : titre suivi de points de conduite et d'un numéro de page. */
const TOC_LEADER = /(\.{3,}|…{2,}|(\s\.){3,}|_{3,})\s*\d{1,4}\s*$/;
const ENDS_WITH_PAGE = /\S\s+\d{1,4}\s*$/;

/**
 * Retire les sommaires : un titre « Sommaire » ou « Table des matières » et les lignes courtes
 * qui le suivent, ainsi que toute ligne à points de conduite (« Chapitre 2 ........ 14 »).
 * Sinon leurs titres seraient pris pour de vrais chapitres et alimenteraient les questions.
 */
export function stripTableOfContents(lines: string[]): string[] {
  const out: string[] = [];
  let inToc = false;
  const key = (l: string) => cleanTitle(l.replace(TOC_LEADER, '').replace(/\s+\d{1,4}\s*$/, '')).toLowerCase();
  // Combien de fois chaque titre apparaît plus loin : une entrée de sommaire est répétée dans le corps.
  const remaining = new Map<string, number>();
  for (const line of lines) if (detectHeading(line.trim())) remaining.set(key(line.trim()), (remaining.get(key(line.trim())) ?? 0) + 1);
  for (const line of lines) {
    const l = line.trim();
    const h = l ? detectHeading(l) : null;
    if (h) remaining.set(key(l), (remaining.get(key(l)) ?? 1) - 1);
    if (TOC_TITLE.test(l)) {
      inToc = true;
      continue;
    }
    if (inToc) {
      const repeatedLater = h !== null && (remaining.get(key(l)) ?? 0) > 0;
      const looksLikeEntry = l === '' || TOC_LEADER.test(l) || (ENDS_WITH_PAGE.test(l) && l.length <= 110) || repeatedLater;
      if (looksLikeEntry) continue;
      inToc = false;
    }
    if (TOC_LEADER.test(l)) continue;
    out.push(line);
  }
  return out;
}

export function buildOutline(raw: string, fileTitle = 'Cours importé'): CourseOutline {
  const text = normalizeText(raw);
  const lines = stripTableOfContents(text.split('\n'));

  type Raw = { title: string; chapter: string | null; lines: string[]; style: string };
  const detected = lines.map((line) => detectHeading(line));
  const ranks = detected.filter((h): h is Heading => h !== null).map((h) => h.rank);
  const headingCount = ranks.length;
  const distinct = [...new Set(ranks)].sort((a, b) => a - b);

  // Titre du document : un titre unique de rang le plus haut, placé en tête.
  let docTitle: string | null = null;
  const firstIdx = detected.findIndex((h) => h !== null);
  if (firstIdx >= 0 && distinct.length > 1) {
    const first = detected[firstIdx]!;
    const sameRank = ranks.filter((r) => r === first.rank).length;
    const before = lines.slice(0, firstIdx).join('').trim();
    if (first.rank === distinct[0] && sameRank === 1 && !before) {
      docTitle = cleanTitle(first.text);
      detected[firstIdx] = null;
      lines[firstIdx] = '';
      distinct.shift();
    }
  }
  // Le rang le plus haut devient « chapitre » s'il existe des titres plus fins et qu'il est moins fréquent qu'eux.
  const top = distinct[0];
  const chapterRank =
    distinct.length > 1 && ranks.filter((r) => r === top).length <= ranks.filter((r) => r !== top).length ? top : null;

  const raws: Raw[] = [];
  let chapter: string | null = null;
  let current: Raw = { title: '', chapter: null, lines: [], style: '' };
  // Rang des titres reconnus comme chapitres parce qu'ils chapeautent directement un sous-titre.
  let implicitChapterStyle: string | null = null;

  lines.forEach((line, i) => {
    const h = detected[i];
    if (!h) {
      current.lines.push(line);
      return;
    }
    const title = cleanTitle(h.text);
    if (!title) return;
    // Un titre immédiatement suivi d'un autre titre, sans texte, chapeaute ce qui suit.
    const emptyBefore = current.title !== '' && current.lines.every((x) => !x.trim());
    if (emptyBefore && chapterRank === null) {
      chapter = current.title;
      implicitChapterStyle = current.style;
    } else if (implicitChapterStyle !== null && (h.style ?? '') === implicitChapterStyle) {
      chapter = null; // nouveau chapitre (avec du texte directement dessous) : il ne dépend pas du précédent
    }
    raws.push(current);
    if (h.rank === chapterRank) {
      chapter = title;
      current = { title, chapter: null, lines: [], style: h.style ?? '' };
    } else {
      current = { title, chapter, lines: [], style: h.style ?? '' };
    }
  });
  raws.push(current);

  let sections: Section[] = raws
    .map((r) => ({ title: r.title, chapter: r.chapter, paragraphs: toParagraphs(r.lines) }))
    .filter((s) => s.paragraphs.length > 0);

  const structured = headingCount >= 2 && sections.filter((s) => s.title).length >= 2;

  if (!structured) {
    const all = sections.flatMap((s) => s.paragraphs);
    sections = chunk(all).map((paragraphs, i) => ({ title: fallbackTitle(paragraphs, i), chapter: null, paragraphs }));
  } else {
    // Fusionne les sections trop courtes dans la précédente, découpe les trop longues.
    const merged: Section[] = [];
    for (const s of sections) {
      const prev = merged[merged.length - 1];
      if (!s.title && prev) {
        prev.paragraphs.push(...s.paragraphs);
      } else if (prev && prev.chapter === s.chapter && charsOf(s.paragraphs) < MIN_SECTION_CHARS && charsOf(prev.paragraphs) < MAX_SECTION_CHARS) {
        // Sans recopier le titre dans le texte : « Titre : … » serait pris pour une définition.
        prev.paragraphs.push(...s.paragraphs);
      } else {
        merged.push({ ...s, title: s.title || 'Introduction' });
      }
    }
    sections = merged.flatMap((s) => {
      if (charsOf(s.paragraphs) <= MAX_SECTION_CHARS) return [s];
      return chunk(s.paragraphs).map((paragraphs, i) => ({ ...s, title: `${s.title} (${i + 1})`, paragraphs }));
    });
  }

  // Titres uniques et lisibles.
  const seen = new Map<string, number>();
  for (const s of sections) {
    s.title = clip(s.title, 80);
    const k = s.title.toLowerCase();
    const n = seen.get(k) ?? 0;
    seen.set(k, n + 1);
    if (n > 0) s.title = `${s.title} (${n + 1})`;
  }

  return {
    title: docTitle ?? fileTitle,
    sections: sections.slice(0, MAX_SECTIONS),
    structured,
    charCount: text.length,
  };
}
