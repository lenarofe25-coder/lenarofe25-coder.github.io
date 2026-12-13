import { expand, type CompactNotion, type NotionContent } from '../../content/types';
import { ANGLAIS } from './anglais';
import { MATHS_COLLEGE } from './maths-college';
import { MATHS_LYCEE } from './maths-lycee';
import { PHILOSOPHIE } from './philosophie';
import { PHYSIQUE_LYCEE } from './physique-lycee';
import { PYTHON } from './python';
import { RESEAUX } from './reseaux';

/** Contenu rédigé à la main pour chaque notion du catalogue, indexé par matière puis par notion. */
export const CATALOG_CONTENT: Record<string, Record<string, CompactNotion>> = {
  'maths-college': MATHS_COLLEGE,
  'maths-lycee': MATHS_LYCEE,
  'physique-lycee': PHYSIQUE_LYCEE,
  philosophie: PHILOSOPHIE,
  anglais: ANGLAIS,
  reseaux: RESEAUX,
  python: PYTHON,
};

export function catalogContent(subjectKey: string, notionKey: string): NotionContent | null {
  const compact = CATALOG_CONTENT[subjectKey]?.[notionKey];
  return compact ? expand(compact) : null;
}
