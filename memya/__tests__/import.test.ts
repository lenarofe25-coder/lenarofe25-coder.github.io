import { describe, expect, it } from '@jest/globals';
import { strToU8, zipSync } from 'fflate';

import { extractDefinitions, generateCourse, blankOut } from '@/domain/import/generate';
import { docxXmlToText, extractDocx, extractPptx, headingLevelFromStyle, kindFromName } from '@/domain/import/office';
import { layoutPdf, type PdfItem } from '@/domain/import/pdfLayout';
import { buildOutline, cleanTitle, detectHeading } from '@/domain/import/structure';
import { normalizeText, splitSentences, tokenize } from '@/domain/import/text';
import { composeExam, scoreToRating, sessionQuestions, breakdownByNotion, toTwenty } from '@/domain/content/quizEngine';
import { seededRng } from '@/domain/content/random';

import { COURS_CELLULE as COURSE } from './fixtures/coursCellule';

describe('texte', () => {
  it('nettoie les césures et les puces', () => {
    expect(normalizeText('la connais-\nsance\n- point un')).toBe('la connaissance\n• point un');
  });
  it('découpe les phrases sans couper les abréviations ni les décimales', () => {
    expect(splitSentences('Il mesure 3.5 cm, p.ex. une fourmi. Ensuite, M. Durand arrive ! Fin')).toEqual([
      'Il mesure 3.5 cm, p.ex. une fourmi.',
      'Ensuite, M. Durand arrive !',
      'Fin',
    ]);
  });
  it('retire les élisions', () => {
    expect(tokenize("l'énergie d’un système")).toEqual(['énergie', 'un', 'système']);
  });
});

describe('plan du cours', () => {
  it('reconnaît les titres', () => {
    expect(detectHeading('CHAPITRE 1 : LA CELLULE')?.rank).toBe(0);
    expect(detectHeading('2. Les constituants de la cellule')?.rank).toBe(2);
    expect(detectHeading('1.2 Les organites')?.rank).toBe(3);
    expect(detectHeading('## Titre')?.rank).toBe(1);
    expect(detectHeading('La cellule est une unité.')).toBeNull();
    expect(detectHeading('2. 3 pommes')).toBeNull();
    expect(cleanTitle('2. Les constituants')).toBe('Les constituants');
    expect(cleanTitle('Chapitre 3 : Les forces')).toBe('Les forces');
  });

  it('retrouve les notions et les chapitres', () => {
    const outline = buildOutline(COURSE, 'cours-cellule');
    expect(outline.structured).toBe(true);
    const titles = outline.sections.map((s) => s.title);
    expect(titles).toEqual([
      'La théorie cellulaire',
      'Les constituants de la cellule',
      'Cellules animales et végétales',
      'La mitose',
      'La méiose',
    ]);
    expect(outline.sections[3].chapter).toBe('La division cellulaire');
  });

  it('découpe par longueur un texte sans titres', () => {
    const plain = Array.from({ length: 12 }, (_, i) => `Paragraphe ${i} sur la photosynthèse et la lumière. `.repeat(8)).join('\n\n');
    const outline = buildOutline(plain);
    expect(outline.structured).toBe(false);
    expect(outline.sections.length).toBeGreaterThan(1);
    expect(outline.sections[0].title).toMatch(/^Partie 1 · /);
  });
});

describe('génération', () => {
  it('repère les définitions explicites', () => {
    const defs = extractDefinitions([
      'La mitose est une division cellulaire qui produit deux cellules identiques.',
      'On appelle chloroplaste un organite propre aux cellules végétales.',
      'La méiose désigne la division qui produit les gamètes.',
      'Remarque : ceci n’est pas une définition de terme.',
      'Il est important de réviser chaque jour.',
    ]);
    expect(defs.map((d) => d.term)).toEqual(['Mitose', 'Chloroplaste', 'Méiose']);
  });

  it('crée un trou sur un mot entier seulement', () => {
    expect(blankOut('La mitose et la méiose', 'mitose')).toBe('La _____ et la méiose');
    expect(blankOut('Les chromosomes', 'chrome')).toBeNull();
  });

  it('produit fiche, cartes et quiz cohérents pour chaque notion', () => {
    const outline = buildOutline(COURSE);
    const notions = generateCourse(outline.sections, 'seed');
    expect(notions).toHaveLength(5);
    for (const n of notions) {
      expect(n.content.source).toBe('import');
      expect(n.content.fiche?.definition.length).toBeGreaterThan(20);
      expect(n.content.cards.length).toBeGreaterThanOrEqual(2);
      expect(n.content.quiz.length).toBeGreaterThanOrEqual(2);
      for (const q of n.content.quiz) {
        if (q.kind === 'mcq') {
          expect(new Set(q.choices.map((c) => c.toLowerCase())).size).toBe(q.choices.length);
          expect(q.choices).toHaveLength(4);
        }
        expect(q.explanation.length).toBeGreaterThan(10);
      }
    }
    const mitose = notions[3].content;
    expect(mitose.fiche?.definition).toMatch(/^Mitose : une division cellulaire/);
    expect(mitose.fiche?.example).toMatch(/peau/);
    const meiose = notions[4].content;
    expect(meiose.fiche?.pitfall).toMatch(/confondre mitose et méiose/);
    // Un QCM de définition propose la bonne réponse parmi d'autres termes du même cours.
    const defQ = meiose.quiz.find((q) => q.kind === 'mcq' && q.prompt.startsWith('Quel terme'));
    expect(defQ && defQ.kind === 'mcq' && defQ.choices[0]).toBe('Méiose');
  });

  it('est déterministe', () => {
    const outline = buildOutline(COURSE);
    expect(generateCourse(outline.sections, 'x')).toEqual(generateCourse(outline.sections, 'x'));
  });
});

describe('fichiers bureautiques', () => {
  const docXml = (body: string) =>
    `<?xml version="1.0"?><w:document xmlns:w="w"><w:body>${body}</w:body></w:document>`;
  const para = (text: string, style?: string) =>
    `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}<w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;

  it('lit un .docx avec ses titres', () => {
    const xml = docXml(para('Les forces', 'Heading1') + para('Le poids est une force &amp; une action.') + para('Le poids', 'Titre2'));
    const bytes = zipSync({ 'word/document.xml': strToU8(xml), '[Content_Types].xml': strToU8('<Types/>') });
    expect(extractDocx(bytes)).toBe('# Les forces\nLe poids est une force & une action.\n\n## Le poids');
    expect(headingLevelFromStyle('Titre 1')).toBe(1);
    expect(docxXmlToText(docXml(para('a') + para('b')))).toContain('a\n\nb');
  });

  it('lit un .pptx diapositive par diapositive', () => {
    const slide = (title: string, bullet: string) =>
      `<p:sld><p:sp><p:nvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>${title}</a:t></a:r></a:p></p:txBody></p:sp><p:sp><p:txBody><a:p><a:r><a:t>${bullet}</a:t></a:r></a:p></p:txBody></p:sp></p:sld>`;
    const bytes = zipSync({ 'ppt/slides/slide2.xml': strToU8(slide('B', 'deux')), 'ppt/slides/slide10.xml': strToU8(slide('C', 'trois')), 'ppt/slides/slide1.xml': strToU8(slide('A', 'un')) });
    expect(extractPptx(bytes)).toBe('## A\n• un\n\n## B\n• deux\n\n## C\n• trois');
  });

  it('reconnaît le type de fichier', () => {
    expect(kindFromName('Cours.PDF')).toBe('pdf');
    expect(kindFromName('notes.md')).toBe('text');
    expect(kindFromName('photo.jpg')).toBeNull();
  });
});

describe('mise en page PDF', () => {
  const item = (str: string, x: number, y: number, size = 10): PdfItem => ({ str, x, y, size, width: str.length * size * 0.5 });
  it('reconstitue lignes et titres, retire en-têtes et numéros de page', () => {
    const page = (n: number): PdfItem[] => [
      item('Lycée Exemple — Biologie', 50, 800, 8),
      item('La mitose', 50, 750, 16),
      item('La mitose est une', 50, 720),
      item('division cellulaire.', 140, 720),
      item(`Elle produit deux cellules (page ${n}).`, 50, 706),
      item(String(n), 300, 30, 8),
    ];
    const text = layoutPdf([page(1), page(2), page(3)]);
    expect(text).not.toMatch(/Lycée Exemple/);
    expect(text).not.toMatch(/^\d$/m);
    expect(text).toMatch(/^# La mitose$/m);
    expect(text).toMatch(/La mitose est une division cellulaire\./);
  });
});

describe('quiz', () => {
  it('convertit un score en note', () => {
    expect(scoreToRating(3, 3)).toBe('easy');
    expect(scoreToRating(2, 3)).toBe('hard');
    expect(scoreToRating(7, 10)).toBe('good');
    expect(scoreToRating(1, 3)).toBe('again');
    expect(toTwenty(13, 20)).toBe(13);
    expect(toTwenty(2, 3)).toBe(13.5);
  });

  it('mélange les propositions en gardant une seule bonne réponse', () => {
    const qs = sessionQuestions(
      [{ kind: 'mcq', prompt: 'p', choices: ['bon', 'a', 'b', 'c'], explanation: 'e' }, { kind: 'truefalse', prompt: 't', answer: false, explanation: 'e' }],
      7,
      5,
      seededRng(1),
    );
    expect(qs).toHaveLength(2);
    for (const q of qs) expect(q.options.filter((o) => o.correct)).toHaveLength(1);
    const tf = qs.find((q) => q.kind === 'truefalse')!;
    expect(tf.options.find((o) => o.correct)?.label).toBe('Faux');
  });

  it('répartit un examen sur toutes les notions avant d’en approfondir une', () => {
    const q = (p: string) => ({ kind: 'truefalse' as const, prompt: p, answer: true, explanation: 'e' });
    const exam = composeExam(
      [
        { notionId: 1, questions: [q('a1'), q('a2'), q('a3')] },
        { notionId: 2, questions: [q('b1')] },
        { notionId: 3, questions: [q('c1'), q('c2')] },
        { notionId: 4, questions: [] },
      ],
      4,
      seededRng(3),
    );
    expect(exam).toHaveLength(4);
    expect(new Set(exam.map((e) => e.notionId))).toEqual(new Set([1, 2, 3]));
    const breakdown = breakdownByNotion(exam.map((question) => ({ question, chosen: question.options.findIndex((o) => o.correct) })));
    for (const v of breakdown.values()) expect(v.rating).toBe('easy');
  });
});

import { combineSources, commonPrefix } from '../src/domain/import/combine';

describe('import de plusieurs documents', () => {
  const docA = `# Chapitre 1 : La cellule\n\n## La membrane\n\n${'La membrane plasmique est la limite de la cellule qui contrôle les échanges avec le milieu. '.repeat(4)}\n\n## Le noyau\n\n${'Le noyau est l’organite qui contient l’ADN de la cellule eucaryote. '.repeat(4)}`;
  const docB = `${'La mitose est une division cellulaire qui produit deux cellules filles identiques. '.repeat(5)}`;

  it('garde l’ordre des documents et range chaque notion sous son document', () => {
    const c = combineSources([
      { name: 'bio-cellule-1.md', text: docA },
      { name: 'bio-cellule-2.txt', text: docB },
    ]);
    expect(c.perSource.map((p) => p.sections)).toEqual([2, 1]);
    expect(c.sections.map((s) => s.title).slice(0, 2)).toEqual(['La membrane', 'Le noyau']);
    expect(c.sections[0].chapter).toBe('La cellule');
    expect(c.sections[2].chapter).toBe('bio cellule 2');
    expect(c.title).toBe('La cellule');
    const d = combineSources([
      { name: 'bio-cellule-1.txt', text: docB },
      { name: 'bio-cellule-2.txt', text: docB },
    ]);
    expect(d.title).toBe('bio cellule');
  });

  it('numérote les titres en double entre documents', () => {
    const c = combineSources([
      { name: 'a.md', text: docA },
      { name: 'b.md', text: docA },
    ]);
    expect(c.sections.map((s) => s.title)).toEqual(['La membrane', 'Le noyau', 'La membrane (2)', 'Le noyau (2)']);
  });

  it('un seul document : même résultat qu’avant', () => {
    const c = combineSources([{ name: 'cours.md', text: docA }]);
    expect(c.title).toBe('La cellule');
    expect(c.sections.map((s) => s.chapter)).toEqual([null, null]);
  });

  it('préfixe commun coupé sur un mot entier', () => {
    expect(commonPrefix(['Physique ondes', 'Physique optique'])).toBe('Physique');
    expect(commonPrefix(['Cours 1', 'Cours 2'])).toBe('Cours');
    expect(commonPrefix(['Maths', 'Histoire'])).toBe('');
  });
});

import { orderKey, orderSources } from '../src/domain/import/combine';
import { stripTableOfContents } from '../src/domain/import/structure';
import { generateCourse as generate2 } from '../src/domain/import/generate';

describe('ordre des documents et sommaires', () => {
  const doc = (name: string, text: string) => ({ name, text });
  it('lit le numéro dans le texte, puis dans le nom de fichier', () => {
    expect(orderKey(doc('x.pdf', 'Lycée Victor Hugo\nChapitre 3 : Les ondes\nTexte'))).toBe(3);
    expect(orderKey(doc('x.pdf', '# PARTIE IV - Optique\nTexte'))).toBe(4);
    expect(orderKey(doc('bio_chap2.pdf', 'Texte sans titre'))).toBe(2);
    expect(orderKey(doc('03 - Optique.docx', 'Texte'))).toBe(3);
    expect(orderKey(doc('Physique 2024.pdf', 'Texte'))).toBeNull();
    expect(orderKey(doc('notes.txt', 'Texte'))).toBeNull();
  });
  it('remet les fichiers dans l’ordre, les fichiers sans numéro à la fin', () => {
    const r = orderSources([doc('annexe.pdf', 'a'), doc('c3.pdf', 'Chapitre 3\n'), doc('c1.pdf', 'Chapitre 1\n'), doc('c2.pdf', 'Chapitre 2\n')]);
    expect(r.sources.map((s) => s.name)).toEqual(['c1.pdf', 'c2.pdf', 'c3.pdf', 'annexe.pdf']);
    expect(r.reordered).toBe(true);
    expect(orderSources([doc('a', 'x'), doc('b', 'y')]).reordered).toBe(false);
  });
  it('retire le sommaire sans perdre les vrais titres', () => {
    const lines = ['Sommaire', 'Chapitre 1 : La cellule ...... 2', 'Chapitre 2 : Les organites', 'Chapitre 2 : Les organites', 'Le texte commence ici.'];
    expect(stripTableOfContents(lines)).toEqual(['Chapitre 2 : Les organites', 'Le texte commence ici.']);
  });

  const COURS = `# Biologie cellulaire

Sommaire
Chapitre 1 : La cellule ........ 2
Chapitre 2 : Les organites ........ 4
Chapitre 3 : La division cellulaire ........ 6

## Chapitre 1 : La cellule
I. Définition de la cellule
La cellule est l'unité de base de tout être vivant. Elle est délimitée par une membrane plasmique qui contrôle les échanges avec le milieu extérieur. Certains organismes sont formés d'une seule cellule.
II. Les types de cellules
Les cellules procaryotes n'ont pas de noyau. Les cellules eucaryotes possèdent un noyau qui contient l'ADN. Les cellules animales sont eucaryotes.
## Chapitre 2 : Les organites
I. Les mitochondries
Les mitochondries sont les organites qui produisent l'énergie de la cellule grâce à la respiration cellulaire. Elles consomment du dioxygène.
II. Les chloroplastes
Les chloroplastes sont présents uniquement dans les cellules végétales. Ils réalisent la photosynthèse grâce à la chlorophylle.
## Chapitre 3 : La division cellulaire
La mitose est le mécanisme de division qui produit deux cellules filles identiques à la cellule mère. La méiose produit quatre cellules à n chromosomes. Attention à ne pas confondre la mitose et la méiose.`;

  it('cours avec sommaire et sous-titres : bons chapitres, aucune question sur les titres', () => {
    const c = combineSources([doc('bio.pdf', COURS)]);
    expect(c.sections.map((s) => [s.chapter, s.title])).toEqual([
      ['La cellule', 'Définition de la cellule'],
      ['La cellule', 'Les types de cellules'],
      ['Les organites', 'Les mitochondries'],
      ['Les organites', 'Les chloroplastes'],
      [null, 'La division cellulaire'],
    ]);
    const titles = c.sections.flatMap((s) => [s.title, s.chapter ?? '']).filter(Boolean).map((t) => t.toLowerCase());
    for (const n of generate2(c.sections, 'x')) {
      for (const q of n.content.quiz) {
        expect(titles.some((t) => q.prompt.toLowerCase().includes(`${t} :`))).toBe(false);
        if (q.kind === 'mcq') expect(q.choices.some((ch) => titles.includes(ch.toLowerCase()) && ch.includes(':'))).toBe(false);
      }
    }
  });
});
