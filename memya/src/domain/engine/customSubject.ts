import type { NotionSpec } from '../types';

/** Transforme « un chapitre par ligne » en notions ; les doublons et lignes vides sont ignorés. */
export function parseCustomNotions(text: string): NotionSpec[] {
  const seen = new Set<string>();
  const out: NotionSpec[] = [];
  for (const raw of text.split('\n')) {
    const title = raw.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim();
    if (!title || seen.has(title.toLowerCase())) continue;
    seen.add(title.toLowerCase());
    out.push({ key: `c${out.length + 1}`, title: title.slice(0, 90), summary: '', difficulty: 2, minutes: 30, prereqs: [] });
  }
  return out;
}
