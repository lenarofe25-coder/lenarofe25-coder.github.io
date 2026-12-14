import { describe, expect, it } from '@jest/globals';

import { CATALOG_CONTENT, catalogContent } from '../src/domain/catalog/content';
import { visemes, wordsWithIndex } from '../src/domain/video/lipsync';
import { acceptLine, applyRewrite, rewritableShots } from '../src/domain/video/rewrite';
import { buildScript, comparePair, estimateDuration, looksLikeSteps, splitDefinition, spokenText } from '../src/domain/video/script';

const content = catalogContent('reseaux', 'osi')!;

describe('scénario des vidéos', () => {
  it('suit la trame pédagogique complète', () => {
    const s = buildScript('Modèles OSI et TCP/IP', content);
    const segments = [...new Set(s.shots.map((x) => x.segment))];
    expect(segments[0]).toBe('intro');
    expect(segments).toContain('definition');
    expect(segments).toContain('points');
    expect(segments.at(-1)).toBe('recap');
    // L'accroche annonce la question posée à la fin, et elle est bien posée.
    const quiz = s.shots.find((x) => x.interactive);
    expect(quiz?.graphic.type).toBe('question');
    expect(s.shots[1].text).toContain(quiz!.graphic.type === 'question' ? content.quiz.find((q) => q.kind === 'mcq')!.prompt : '');
    const reveal = s.shots[s.shots.indexOf(quiz!) + 1];
    expect(reveal.variants?.right).toMatch(/^Bravo/);
  });

  it('donne une mise en scène à chaque plan (décor, cadrage, schéma)', () => {
    for (const [subject, notions] of Object.entries(CATALOG_CONTENT)) {
      for (const [key] of Object.entries(notions)) {
        const s = buildScript(key, catalogContent(subject, key)!);
        expect(s.shots.length).toBeGreaterThan(6);
        for (const shot of s.shots) {
          expect(['class', 'study', 'lab']).toContain(shot.set);
          expect(shot.text.length).toBeGreaterThan(8);
          expect(shot.graphic).toBeTruthy();
        }
        const d = estimateDuration(s);
        expect(d).toBeGreaterThan(40);
        expect(d).toBeLessThan(420);
      }
    }
  });

  it('film : intro courte et annonce de la notion suivante', () => {
    const s = buildScript('B', content, { film: { index: 1, total: 3, nextTitle: 'C' } });
    expect(s.shots[0].text).toMatch(/Suivante/);
    expect(s.shots.at(-1)!.text).toContain('« C »');
  });

  it('outils de mise en scène', () => {
    expect(splitDefinition('Mitose : division qui produit deux cellules', 'X')).toEqual({ term: 'Mitose', text: 'division qui produit deux cellules' });
    expect(comparePair('Attention à ne pas confondre la mitose et la méiose.')).toEqual({ left: 'Mitose', right: 'Méiose' });
    expect(comparePair('Il ne faut pas confondre vitesse avec accélération, car…')).toEqual({ left: 'Vitesse', right: 'Accélération' });
    expect(comparePair('Une erreur fréquente est d’oublier les unités.')).toBeNull();
    expect(looksLikeSteps(['D’abord on isole x.', 'Ensuite on divise.', 'Enfin on vérifie.'])).toBe(true);
    expect(looksLikeSteps(['La cellule est vivante.', 'Elle a un noyau.'])).toBe(false);
    expect(spokenText('x² ≈ 25 %')).toBe('x au carré environ 25 pour cent');
    expect(spokenText('uₙ = u₀ + nr')).toBe('u n égale u 0 + nr');
    expect(spokenText('2⁴ − 2 = 14')).toBe('2 puissance 4 − 2 égale 14');
  });
});

describe('synchronisation labiale', () => {
  it('une forme de bouche par syllabe, bouche fermée sur m/b/p', () => {
    const k = visemes('maman', 400);
    expect(k[0].open).toBeLessThan(0.1); // m
    expect(Math.max(...k.map((x) => x.open))).toBeGreaterThan(0.9); // a
    expect(visemes('ou', 200).some((x) => x.round > 0.9)).toBe(true);
    expect(visemes('lit', 200).some((x) => x.round < -0.9)).toBe(true);
    const total = visemes('photosynthèse', 600).reduce((t, x) => t + x.ms, 0);
    expect(total).toBeGreaterThan(400);
    expect(total).toBeLessThanOrEqual(600.5);
  });
  it('retrouve les mots et leur position', () => {
    expect(wordsWithIndex('L’ADN est là.').map((w) => w.index)).toEqual([0, 6, 10]);
  });
});

describe('réécriture par IA : garde-fous', () => {
  const s = buildScript('Modèles OSI et TCP/IP', content);
  it('ne confie jamais la question ni sa correction', () => {
    const ids = rewritableShots(s);
    for (const i of ids) {
      expect(s.shots[i].interactive).toBeFalsy();
      expect(s.shots[i].variants).toBeFalsy();
    }
  });
  it('refuse une réplique de cours qui perd des informations ou des nombres', () => {
    const original = 'Le modèle OSI découpe la communication réseau en 7 couches, chacune rendant un service à la couche supérieure.';
    expect(acceptLine(original, 'Le modèle OSI découpe la communication réseau en 7 couches : chaque couche rend un service à la couche supérieure.', false)).toBe(true);
    expect(acceptLine(original, 'Le modèle OSI découpe la communication réseau en 5 couches, chacune rendant un service à la couche supérieure.', false)).toBe(false);
    expect(acceptLine(original, 'C’est un modèle très connu en informatique.', false)).toBe(false);
    expect(acceptLine('Ok, et ensuite ?', 'Nora: et après ?', true)).toBe(false);
    expect(acceptLine('Ok, et ensuite ?', 'D’accord ! Et après ?', true)).toBe(true);
  });
  it('applique seulement les répliques acceptées', () => {
    const first = rewritableShots(s)[0];
    const { scene, replaced } = applyRewrite(s, [
      { i: first, text: 'Salut Nora ! Tu peux m’expliquer le modèle OSI en deux minutes ?' },
      { i: 9999, text: 'hors limites' },
    ]);
    expect(replaced).toBe(1);
    expect(scene.shots[first].text).toMatch(/^Salut Nora/);
    expect(s.shots[first].text).not.toMatch(/^Salut Nora/); // la scène d'origine est intacte
  });
});
