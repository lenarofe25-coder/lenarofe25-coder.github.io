/**
 * Reconstitue le texte d'un PDF à partir des fragments positionnés renvoyés par pdf.js :
 * regroupement en lignes, détection des titres par la taille de police, suppression des
 * en-têtes / pieds de page répétés et des numéros de page. Fonction pure, testée sans PDF.
 */

export type PdfItem = { str: string; x: number; y: number; size: number; width: number };

type Line = { text: string; y: number; size: number };

function groupLines(items: PdfItem[]): Line[] {
  const sorted = items.filter((i) => i.str.trim() !== '' || i.str === ' ').sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: { items: PdfItem[]; y: number; size: number }[] = [];
  for (const it of sorted) {
    const line = lines.find((l) => Math.abs(l.y - it.y) <= Math.max(2, it.size * 0.45));
    if (line) {
      line.items.push(it);
      line.size = Math.max(line.size, it.size);
    } else lines.push({ items: [it], y: it.y, size: it.size });
  }
  return lines
    .sort((a, b) => b.y - a.y)
    .map((l) => {
      const parts = l.items.sort((a, b) => a.x - b.x);
      let text = '';
      let prevEnd: number | null = null;
      for (const p of parts) {
        const gap = prevEnd === null ? 0 : p.x - prevEnd;
        if (text && gap > p.size * 0.18 && !text.endsWith(' ') && !p.str.startsWith(' ')) text += ' ';
        text += p.str;
        prevEnd = p.x + p.width;
      }
      return { text: text.replace(/\s+/g, ' ').trim(), y: l.y, size: Math.round(l.size * 10) / 10 };
    })
    .filter((l) => l.text);
}

/** Taille de police du corps du texte : la plus fréquente, pondérée par le nombre de caractères. */
export function bodyFontSize(lines: Line[]): number {
  const weight = new Map<number, number>();
  for (const l of lines) weight.set(l.size, (weight.get(l.size) ?? 0) + l.text.length);
  let best = 0;
  let bestW = -1;
  for (const [size, w] of weight) if (w > bestW) [best, bestW] = [size, w];
  return best || 10;
}

const normalizeRepeat = (s: string) => s.toLowerCase().replace(/\d+/g, '#').trim();

export function layoutPdf(pages: PdfItem[][]): string {
  const pageLines = pages.map(groupLines);
  const all = pageLines.flat();
  const body = bodyFontSize(all);

  // Lignes répétées en haut ou en bas de plus de la moitié des pages : en-têtes et pieds de page.
  const repeated = new Set<string>();
  if (pages.length >= 3) {
    const counts = new Map<string, number>();
    for (const lines of pageLines) {
      const edge = new Set([...lines.slice(0, 2), ...lines.slice(-2)].filter((l) => l.size <= body * 1.05).map((l) => normalizeRepeat(l.text)));
      for (const k of edge) counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    for (const [k, c] of counts) if (c >= Math.max(2, pages.length * 0.5)) repeated.add(k);
  }

  const out: string[] = [];
  for (const lines of pageLines) {
    let prev: Line | null = null;
    for (const l of lines) {
      if (repeated.has(normalizeRepeat(l.text))) continue;
      if (/^(page\s*)?\d{1,4}(\s*\/\s*\d{1,4})?$/i.test(l.text)) continue;
      const ratio = l.size / body;
      const isHeading = ratio >= 1.18 && l.text.length <= 110 && !/[.,;]$/.test(l.text) && /[A-Za-zÀ-ÿ]/.test(l.text);
      if (prev && prev.y - l.y > prev.size * 1.9) out.push('');
      if (isHeading) {
        // Un titre sur deux lignes : on le recolle au précédent.
        const last = out[out.length - 1];
        const level = ratio >= 1.5 ? '#' : '##';
        if (last?.startsWith(`${level} `) && prev && Math.abs(prev.size - l.size) < 0.5 && prev.y - l.y < l.size * 1.8) out[out.length - 1] = `${last} ${l.text}`;
        else out.push('', `${level} ${l.text}`, '');
      } else out.push(l.text);
      prev = l;
    }
    out.push('');
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
