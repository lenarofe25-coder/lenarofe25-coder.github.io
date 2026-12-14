/**
 * Outils de traitement du texte d'un cours importé : nettoyage, découpage en phrases, mots-clés.
 * Tout est déterministe et local : aucune donnée ne quitte l'appareil.
 */

/** Nettoie un texte brut extrait d'un fichier : césures de fin de ligne, espaces, apostrophes, puces. */
export function normalizeText(raw: string): string {
  return (
    raw
      .replace(/\r\n?/g, '\n')
      .replace(/­/g, '') // césure conditionnelle
      .replace(/[‘’ʼ]/g, '’')
      .replace(/[   ]/g, ' ')
      .replace(/\t/g, ' ')
      // « connais-\nsance » → « connaissance » (minuscule de part et d'autre).
      .replace(/([a-zàâäéèêëîïôöùûüç])-\n([a-zàâäéèêëîïôöùûüç])/g, '$1$2')
      .replace(/[ ]{2,}/g, ' ')
      .replace(/^[ ]+|[ ]+$/gm, '')
      .replace(/^[•▪◦●■□➢➤►\-–—*·]\s+/gm, '• ')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  );
}

/** Regroupe les lignes en paragraphes : une ligne vide ou une puce sépare deux paragraphes. */
export function toParagraphs(lines: string[]): string[] {
  const out: string[] = [];
  let cur = '';
  const flush = () => {
    if (cur.trim()) out.push(cur.trim());
    cur = '';
  };
  for (const line of lines) {
    const l = line.trim();
    if (!l) {
      flush();
      continue;
    }
    if (l.startsWith('• ')) {
      flush();
      cur = l;
      continue;
    }
    // Une ligne qui se termine par une ponctuation forte clôt souvent le paragraphe dans un PDF.
    cur = cur ? `${cur} ${l}` : l;
    if (/[.!?:;]$/.test(l) && l.length < 60) flush();
  }
  flush();
  return out;
}

const ABBREVIATIONS = ['p.ex', 'ex', 'cf', 'etc', 'env', 'M', 'Mme', 'Dr', 'fig', 'n°', 'vol', 'chap', 'i.e', 'e.g', 'vs', 'av', 'J.-C', 'St'];

/** Découpe un paragraphe en phrases, sans couper après une abréviation ni dans un nombre décimal. */
export function splitSentences(paragraph: string): string[] {
  const text = paragraph.replace(/^•\s*/, '');
  const out: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch !== '.' && ch !== '!' && ch !== '?' && ch !== '…') continue;
    const next = text[i + 1];
    if (next !== undefined && next !== ' ' && next !== '\n' && next !== '»' && next !== '"' && next !== ')') continue;
    if (ch === '.') {
      const before = text.slice(start, i);
      const lastWord = before.split(/\s+/).pop() ?? '';
      if (ABBREVIATIONS.some((a) => lastWord.toLowerCase() === a.toLowerCase())) continue;
      if (/^[A-ZÀ-Ý]$/.test(lastWord)) continue; // initiale : « J. Dupont »
      // Une phrase ne commence pas par une minuscule : « 3. ensuite » reste dans la même phrase.
      const after = text.slice(i + 1).trimStart();
      if (after && /^[a-zàâäéèêëîïôöùûüç]/.test(after)) continue;
    }
    let end = i + 1;
    while (end < text.length && /[»")]/.test(text[end])) end += 1;
    const s = text.slice(start, end).trim();
    if (s) out.push(s);
    start = end;
  }
  const tail = text.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}

const STOPWORDS_FR =
  'a ai aie aient aies ait alors as au aucun aucune aussi autre autres aux avaient avais avait avant avec avez aviez avoir avons ayant bon car ce ceci cela celle celles celui cependant certain certaines certains ces cet cette ceux chaque chez ci comme comment dans de des donc dont du elle elles en encore entre es est et était étaient étant été être eu eux fait faire fois font hors ici il ils je jusqu la le les leur leurs lors lui ma mais me même mêmes mes moi moins mon ne ni nos notre nous on ont ou où par parce pas peu peut peuvent plus plusieurs pour pourquoi qu quand que quel quelle quelles quels qui sa sans se selon ses si sien soit son sont sous souvent sur ta tandis te tel telle tels tes toi ton tous tout toute toutes très tu un une vers voici voilà vos votre vous ainsi après avant aussi bien cas chose deux donc dès doit doivent également exemple faut leurs non nombre partie peut-être puis quelque quelques sera seront ses soit tant toujours trois afin cours chapitre partie section page figure tableau voir seul seule seuls seules grand grande grands grandes petit petite petits petites premier première premiers premières dernier dernière nouveau nouvelle nouveaux nouvelles certain autre autres même mêmes plupart ensemble manière façon permet';
const STOPWORDS_EN =
  'the a an and or but if then of to in on at by for with from as is are was were be been being this that these those it its into than which who whom whose what when where why how not no can could should would may might must will shall do does did have has had there their they them we you he she his her our your also such each other more most some any all';

export const STOPWORDS = new Set([...STOPWORDS_FR.split(' '), ...STOPWORDS_EN.split(' ')]);

/** Mots d'une phrase, en minuscules, sans ponctuation (apostrophes élidées retirées : « l’énergie » → « énergie »). */
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/\b(?:l|d|j|m|n|s|t|c|qu|jusqu|lorsqu|puisqu)['’]/g, ' ')
    .split(/[^a-z0-9àâäéèêëîïôöùûüçœæ-]+/)
    .map((w) => w.replace(/^-+|-+$/g, ''))
    .filter(Boolean);
}

export const isContentWord = (w: string) => w.length >= 4 && !STOPWORDS.has(w) && !/^\d+$/.test(w);

/** Fréquence de chaque mot porteur de sens dans un texte. */
export function termFrequencies(text: string): Map<string, number> {
  const tf = new Map<string, number>();
  for (const w of tokenize(text)) if (isContentWord(w)) tf.set(w, (tf.get(w) ?? 0) + 1);
  return tf;
}

/**
 * Mots-clés de chaque section par TF-IDF : un mot fréquent dans une section mais rare ailleurs
 * la caractérise. Renvoie, pour chaque section, ses mots classés et leur poids.
 */
export function tfidf(sections: string[]): Map<string, number>[] {
  const tfs = sections.map(termFrequencies);
  const df = new Map<string, number>();
  for (const tf of tfs) for (const w of tf.keys()) df.set(w, (df.get(w) ?? 0) + 1);
  const n = sections.length;
  return tfs.map((tf) => {
    const scores = new Map<string, number>();
    for (const [w, f] of tf) scores.set(w, (1 + Math.log(f)) * Math.log(1 + n / (df.get(w) ?? 1)));
    return scores;
  });
}

/** Met une majuscule au début, coupe proprement une chaîne trop longue. */
export function capitalize(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

export function clip(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return `${cut.slice(0, space > max * 0.6 ? space : max).trim()}…`;
}

/** Retire l'article de tête d'un groupe nominal : « Les vecteurs » → « vecteurs ». */
export function stripArticle(s: string): string {
  return s.replace(/^(?:(?:les|le|la|une|un|des|du|de la|the|an|a)\s+|(?:l|de l)['’]\s*)/i, '').trim();
}

/**
 * Mots employés comme noms dans un texte : ceux qui suivent au moins une fois un déterminant
 * (« la cellule », « des organites »). Sert à ne poser des questions que sur des notions,
 * pas sur des verbes ou des adjectifs.
 */
export function nounCandidates(text: string): Set<string> {
  const out = new Set<string>();
  const re = /(?:^|[^A-Za-zÀ-ÿ])(?:le|la|les|un|une|des|du|ce|cet|cette|ces|son|sa|ses|leur|leurs|chaque|the|a|an)\s+([A-Za-zÀ-ÿœæ-]{4,})|(?:^|[^A-Za-zÀ-ÿ])[ld]['’]([A-Za-zÀ-ÿœæ-]{4,})/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.add((m[1] ?? m[2]).toLowerCase());
  return out;
}

/** Pluriel probable (terminaison en -s, -x ou -z) : pour substituer un mot par un mot de même nombre. */
export const looksPlural = (w: string) => /[sxz]$/i.test(w.trim().split(/\s+/)[0] ?? '');
