import { describe, expect, it } from '@jest/globals';
import { CATALOG_CONTENT, catalogContent } from '@/domain/catalog/content';
import { SUBJECTS } from '@/domain/catalog/subjects';

describe('contenu du catalogue', () => {
  it('chaque notion du catalogue a un contenu, et aucune clé orpheline', () => {
    for (const subject of SUBJECTS) {
      const content = CATALOG_CONTENT[subject.key];
      expect(content).toBeDefined();
      const keys = subject.notions.map((n) => n.key).sort();
      expect(Object.keys(content).sort()).toEqual(keys);
    }
    expect(Object.keys(CATALOG_CONTENT).sort()).toEqual(SUBJECTS.map((s) => s.key).sort());
  });

  it('chaque notion est complète et ses QCM sont bien formés', () => {
    for (const subject of SUBJECTS) {
      for (const notion of subject.notions) {
        const c = catalogContent(subject.key, notion.key)!;
        const where = `${subject.key}/${notion.key}`;
        expect([where, (c.fiche?.definition.length ?? 0) > 20]).toEqual([where, true]);
        expect([where, c.fiche!.keyPoints.length >= 3]).toEqual([where, true]);
        expect([where, c.cards.length >= 3]).toEqual([where, true]);
        expect([where, c.quiz.length >= 3]).toEqual([where, true]);
        expect([where, c.exercises.length >= 1]).toEqual([where, true]);
        for (const q of c.quiz) {
          expect(q.explanation.length).toBeGreaterThan(5);
          if (q.kind === 'mcq') {
            expect([where, q.choices.length]).toEqual([where, 4]);
            expect([where, new Set(q.choices).size]).toEqual([where, 4]);
          }
        }
      }
    }
  });
});
