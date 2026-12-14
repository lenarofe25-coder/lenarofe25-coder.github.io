import { strFromU8, unzipSync } from 'fflate';

/**
 * Extraction locale du texte des documents bureautiques (.docx, .pptx, .odt) : ce sont des
 * archives ZIP contenant du XML. Les titres (styles « Titre 1 », « Heading 2 », titres de
 * diapositives…) sont convertis en titres Markdown pour que le découpage retrouve le plan.
 */

export function decodeXmlEntities(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');
}

function unzip(bytes: Uint8Array, filter: (name: string) => boolean): Record<string, string> {
  const files = unzipSync(bytes, { filter: (f) => filter(f.name) });
  const out: Record<string, string> = {};
  for (const [name, data] of Object.entries(files)) out[name] = strFromU8(data);
  return out;
}

/** Niveau de titre d'un style Word : « Heading1 », « Titre2 », « Title »… (0 = pas un titre). */
export function headingLevelFromStyle(style: string): number {
  const s = style.toLowerCase().replace(/\s+/g, '');
  if (s === 'title' || s === 'titre') return 1;
  const m = /^(?:heading|titre|berschrift|título|titolo|kop)(\d)$/.exec(s);
  return m ? Math.min(3, Number(m[1])) : 0;
}

export function docxXmlToText(xml: string): string {
  const body = xml.replace(/<w:tab\/>/g, ' ').replace(/<w:br[^>]*\/>/g, '\n');
  const paragraphs = body.match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? [];
  const lines: string[] = [];
  for (const p of paragraphs) {
    const text = decodeXmlEntities((p.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>/g) ?? []).map((t) => t.replace(/<[^>]+>/g, '')).join('')).trim();
    if (!text) {
      lines.push('');
      continue;
    }
    const style = /<w:pStyle w:val="([^"]+)"/.exec(p)?.[1] ?? '';
    const level = headingLevelFromStyle(style);
    const outline = /<w:outlineLvl w:val="(\d)"/.exec(p)?.[1];
    const isList = /<w:numPr>/.test(p);
    if (level) lines.push(`${'#'.repeat(level)} ${text}`);
    else if (outline !== undefined && Number(outline) < 3 && text.length < 110) lines.push(`${'#'.repeat(Number(outline) + 1)} ${text}`);
    else if (isList) lines.push(`• ${text}`);
    else lines.push(text, '');
  }
  return lines.join('\n');
}

export function extractDocx(bytes: Uint8Array): string {
  const files = unzip(bytes, (n) => n === 'word/document.xml');
  const xml = files['word/document.xml'];
  if (!xml) throw new Error('Ce fichier Word ne contient pas de texte lisible.');
  return docxXmlToText(xml);
}

export function pptxSlideToText(xml: string): string {
  const shapes = xml.match(/<p:sp>[\s\S]*?<\/p:sp>/g) ?? [];
  const lines: string[] = [];
  for (const sp of shapes) {
    const isTitle = /<p:ph[^>]*type="(?:title|ctrTitle)"/.test(sp);
    const paras = sp.match(/<a:p>[\s\S]*?<\/a:p>/g) ?? [];
    for (const para of paras) {
      const text = decodeXmlEntities((para.match(/<a:t>[^<]*<\/a:t>/g) ?? []).map((t) => t.replace(/<[^>]+>/g, '')).join('')).trim();
      if (!text) continue;
      lines.push(isTitle ? `## ${text}` : /<a:buNone\/>/.test(para) ? text : `• ${text}`);
    }
  }
  return lines.join('\n');
}

export function extractPptx(bytes: Uint8Array): string {
  const files = unzip(bytes, (n) => /^ppt\/slides\/slide\d+\.xml$/.test(n));
  const names = Object.keys(files).sort((a, b) => Number(/(\d+)\.xml$/.exec(a)?.[1]) - Number(/(\d+)\.xml$/.exec(b)?.[1]));
  if (!names.length) throw new Error('Cette présentation ne contient pas de diapositive lisible.');
  return names.map((n) => pptxSlideToText(files[n])).join('\n\n');
}

export function odtXmlToText(xml: string): string {
  const body = xml.replace(/<text:tab\/>/g, ' ').replace(/<text:line-break\/>/g, '\n').replace(/<text:s(?: text:c="(\d+)")?\/>/g, ' ');
  const blocks = body.match(/<text:(h|p)\b[^>]*>[\s\S]*?<\/text:\1>|<text:(h|p)\b[^>]*\/>/g) ?? [];
  const lines: string[] = [];
  for (const b of blocks) {
    const text = decodeXmlEntities(b.replace(/<[^>]+>/g, '')).trim();
    if (!text) continue;
    const h = /^<text:h\b[^>]*text:outline-level="(\d)"/.exec(b);
    lines.push(h ? `${'#'.repeat(Math.min(3, Number(h[1])))} ${text}` : text, h ? '' : '');
  }
  return lines.join('\n');
}

export function extractOdt(bytes: Uint8Array): string {
  const files = unzip(bytes, (n) => n === 'content.xml');
  if (!files['content.xml']) throw new Error('Ce document OpenDocument ne contient pas de texte lisible.');
  return odtXmlToText(files['content.xml']);
}

export type ImportKind = 'pdf' | 'docx' | 'pptx' | 'odt' | 'text' | 'paste';

export function kindFromName(name: string, mime?: string | null): ImportKind | null {
  const ext = name.toLowerCase().split('.').pop() ?? '';
  if (ext === 'pdf' || mime === 'application/pdf') return 'pdf';
  if (ext === 'docx') return 'docx';
  if (ext === 'pptx') return 'pptx';
  if (ext === 'odt') return 'odt';
  if (['txt', 'md', 'markdown', 'text'].includes(ext) || mime?.startsWith('text/')) return 'text';
  return null;
}

export const KIND_LABEL: Record<ImportKind, string> = {
  pdf: 'PDF',
  docx: 'Word',
  pptx: 'PowerPoint',
  odt: 'OpenDocument',
  text: 'Texte',
  paste: 'Texte collé',
};
