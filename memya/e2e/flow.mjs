// Parcours complet dans Chromium (iPhone émulé) contre l'export web servi par scripts/serve-web.mjs.
// Usage : node e2e/flow.mjs <dossier-captures> [url] [échelle]
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

// Playwright préinstallé (ou installé dans le projet) : require le trouve dans les deux cas.
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const out = process.argv[2] ?? 'e2e-shots';
const url = process.argv[3] ?? 'http://127.0.0.1:8081';
const scale = Number(process.argv[4] ?? 1);
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ ...devices['iPhone 14'], deviceScaleFactor: scale, colorScheme: process.env.SCHEME === 'dark' ? 'dark' : 'light' });
const page = await context.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));

const PASTED_COURSE = `Chapitre 1 : La cellule

La cellule est l'unité de base de tout être vivant. Elle est délimitée par une membrane plasmique qui contrôle les échanges avec le milieu extérieur.

On appelle organites les structures spécialisées présentes dans le cytoplasme. Les mitochondries sont les organites qui produisent l'énergie de la cellule grâce à la respiration cellulaire.

Le noyau contient l'ADN, qui porte l'information génétique. Par exemple, chez l'humain, chaque cellule contient 46 chromosomes.

Chapitre 2 : La division cellulaire

La mitose est le mécanisme de division qui produit deux cellules filles identiques à la cellule mère. Elle comprend quatre phases : la prophase, la métaphase, l'anaphase et la télophase.

La méiose est une division qui produit quatre cellules à n chromosomes. Attention à ne pas confondre la mitose et la méiose : seule la méiose produit des gamètes.`;

const PASTED_COURSE_2 = `Chapitre 3 : La photosynthèse

La photosynthèse est la transformation de l'énergie lumineuse en énergie chimique par les végétaux chlorophylliens. Elle se déroule dans les chloroplastes des cellules des feuilles.

Elle produit du glucose et du dioxygène à partir d'eau et de dioxyde de carbone. Par exemple, une plante aquatique éclairée dégage des bulles de dioxygène.`;

const OPTIQUE_2 = `Chapitre 2 : La réfraction

La réfraction est le changement de direction de la lumière quand elle traverse la surface entre deux milieux transparents. L'indice de réfraction d'un milieu est le rapport entre la vitesse de la lumière dans le vide et sa vitesse dans ce milieu. Par exemple, l'indice de l'eau vaut environ 1,33.`;

const OPTIQUE_3 = `Chapitre 3 : Les lentilles

Une lentille convergente est une lentille qui fait converger les rayons parallèles en un point appelé foyer image. La distance focale est la distance entre le centre optique et le foyer image. Attention à ne pas confondre le foyer objet et le foyer image.`;

let n = 0;
const shot = async (name) => {
  await page.waitForTimeout(900); // laisser finir les animations d'entrée
  await page.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name}.png` });
};
const tid = (id) => page.getByTestId(id);
const step = async (label, fn) => {
  try {
    await fn();
    console.log('✓', label);
  } catch (e) {
    console.log('✗', label, '\n ', String(e).split('\n')[0]);
    await page.screenshot({ path: `${out}/ERREUR-${label.replace(/\W+/g, '-')}.png` });
    throw e;
  }
};

// Une notion de la séance : mini-quiz si la notion a du contenu, sinon auto-évaluation.
const answerSessionItem = async (selfRating = 'good', shotName) => {
  await tid('session-reveal').click();
  await tid('quiz-option-0').or(tid(`rate-${selfRating}`)).first().waitFor();
  if (await tid('quiz-option-0').isVisible()) {
    for (let i = 0; i < 6; i++) {
      await tid('quiz-option-0').click();
      await tid('quiz-validate').click();
      if (shotName && i === 0) await shot(shotName);
      await tid('quiz-next').click();
      await tid('session-quiz-continue').or(tid('quiz-option-0')).first().waitFor();
      if (await tid('session-quiz-continue').isVisible()) break;
    }
    if (shotName) await shot(`${shotName}-resultat`);
    await tid('session-quiz-continue').click();
  } else {
    if (shotName) await shot(shotName);
    await tid(`rate-${selfRating}`).click();
  }
};

try {
  await step('accueil de marque', async () => {
    await page.goto(url);
    await tid('welcome-start').waitFor({ timeout: 20000 });
    await shot('bienvenue');
  });

  await step('onboarding complet', async () => {
    await tid('welcome-start').click();
    await tid('field-name').fill('Léna');
    await shot('prenom');
    await tid('setup-next').click();
    await tid('stage-superieur').click();
    await tid('grade-Bac+2').click();
    await shot('niveau');
    await tid('setup-next').click();
    await page.getByPlaceholder('Ex. BTS SIO option SISR').fill('BTS SIO option SISR');
    await tid('setup-next').click();
    await tid('goal-exam').click();
    await tid('goal-gaps').click();
    await shot('objectifs');
    await tid('setup-next').click();
    await page.getByText('Retenir dans la durée').click();
    await tid('setup-next').click();
    await tid('minutes-45').click();
    await tid('days-5').click();
    await shot('rythme');
    await tid('setup-next').click();
    await page.getByText('Enchanté, Léna.').waitFor();
    await shot('recapitulatif');
    await tid('setup-next').click();
  });

  await step('création d’un programme du catalogue', async () => {
    await tid('subject-reseaux').waitFor();
    await shot('choix-matiere');
    await tid('subject-reseaux').click();
    await tid('program-next').click();
    await page.getByText('Tout est fragile').click();
    await shot('auto-evaluation');
    await tid('program-next').click();
    await tid('exam-14').click();
    await page.getByText('15 min', { exact: true }).waitFor({ state: 'detached' }).catch(() => {});
    await page.getByText('10 min', { exact: true }).click();
    await tid('program-next').click();
    await tid('exam-warning').waitFor();
    await shot('apercu-examen-trop-proche');
    await page.getByText(/^Passer à \d+ min par jour$/).click();
    await tid('exam-warning').waitFor({ state: 'detached' });
    await shot('apercu-corrige');
    await tid('program-folder').waitFor();
    await tid('program-next').click();
    await page.getByText('Cours créé', { exact: false }).waitFor();
    await tid('program-subject').waitFor();
    await shot('programme-cree');
  });

  await step('séance sur une notion', async () => {
    await tid('program-continue').click();
    await tid('session-reveal').waitFor();
    await shot('seance-fiche');
    await answerSessionItem('good', 'seance-quiz');
    for (let i = 0; i < 4; i++) {
      await tid('session-finish').or(tid('session-reveal')).first().waitFor();
      if (await tid('session-finish').isVisible()) break;
      await answerSessionItem('good');
    }
    await shot('seance-terminee');
    await tid('session-finish').click();
    await tid('program-continue').waitFor(); // retour effectif sur le programme
  });

  await step('matière personnelle', async () => {
    await page.goto(`${url}/program/new`);
    await tid('subject-custom').click();
    await tid('program-next').click();
    await tid('custom-title').fill('Droit des contrats');
    await tid('custom-notions').fill('1. Formation du contrat\n2. Conditions de validité\n3. Effets du contrat\n4. Inexécution');
    await shot('matiere-perso');
    await tid('program-next').click();
    await tid('program-next').click();
    await tid('program-next').click();
    // Une nouvelle matière doit être nommée avant de créer le cours.
    if (await tid('program-next').isEnabled()) throw new Error('création possible sans matière');
    await tid('subject-new-name').fill('Droit');
    await tid('program-next').click();
    await page.getByText('Cours créé dans « Droit »', { exact: false }).waitFor();
  });

  await step('séance du jour depuis l’accueil', async () => {
    await page.goto(url);
    await tid('home-start-session').waitFor({ timeout: 15000 });
    await shot('accueil');
    await tid('home-start-session').click();
    await answerSessionItem('again');
    for (let i = 0; i < 16; i++) {
      await tid('session-finish').or(tid('session-reveal')).first().waitFor();
      if (await tid('session-finish').isVisible()) break;
      await answerSessionItem('good');
    }
    await shot('seance-du-jour-terminee');
    await tid('session-finish').waitFor();
    await tid('session-finish').click();
    await tid('home-start-session').or(page.getByText('À jour')).first().waitFor();
  });

  await step('onglets Matières, Progrès, Profil', async () => {
    await page.goto(`${url}/programs`);
    await tid('subjects-new').waitFor();
    await page.locator('[data-testid^="subject-card-"]').filter({ hasText: 'Droit' }).waitFor();
    await shot('programmes');
    await page.goto(`${url}/progress`);
    await page.getByText('Activité · 14 derniers jours').waitFor();
    await shot('progres');
    await page.goto(`${url}/profile`);
    await tid('profile-edit').waitFor();
    await shot('profil');
  });

  await step('détail d’une notion', async () => {
    await page.goto(`${url}/programs`);
    await page.locator('[data-testid^="subject-card-"]').filter({ hasText: 'Réseaux' }).click();
    await tid('subject-add-import').waitFor();
    await shot('matiere');
    await page.locator('[data-testid^="program-card-"]').filter({ visible: true }).first().click();
    await tid('notion-row-1').click();
    await tid('notion-review').waitFor();
    await shot('notion');
    await page.mouse.wheel(0, 900);
    await shot('notion-fiche');
  });

  await step('flashcards d’une notion', async () => {
    await tid('tool-cards').click();
    await tid('card-flip').click();
    await shot('flashcard-verso');
    for (let i = 0; i < 20; i++) {
      await tid('cards-finish').or(tid('card-flip')).or(tid('card-rate-good')).first().waitFor();
      if (await tid('cards-finish').isVisible()) break;
      if (await tid('card-flip').isVisible()) await tid('card-flip').click();
      await tid('card-rate-good').waitFor();
      await tid('card-rate-good').click();
      await tid('card-rate-good').waitFor({ state: 'detached' });
    }
    await shot('flashcards-fin');
    await tid('cards-finish').click();
    await tid('notion-review').waitFor();
  });

  await step('quiz d’une notion', async () => {
    await tid('tool-quiz').click();
    for (let i = 0; i < 12; i++) {
      await tid('quiz-option-1').click();
      await tid('quiz-validate').click();
      if (i === 0) await shot('quiz-correction');
      await tid('quiz-next').click();
      await tid('quiz-finish').or(tid('quiz-option-1')).first().waitFor();
      if (await tid('quiz-finish').isVisible()) break;
    }
    await tid('quiz-score').waitFor();
    await shot('quiz-resultat');
    await tid('quiz-finish').click();
    await tid('notion-review').waitFor();
  });

  await step('exercice corrigé', async () => {
    await tid('tool-exercise').click();
    await tid('exercise-step').click();
    await shot('exercice');
    for (let i = 0; i < 8 && (await tid('exercise-step').isVisible()); i++) await tid('exercise-step').click();
    await tid('exercise-rate-good').click();
    await tid('exercise-finish').click();
    await tid('notion-review').waitFor();
  });

  await step('vidéo animée', async () => {
    await tid('tool-video').click();
    await tid('video-stage').waitFor();
    await shot('video-debut');
    await page.getByLabel('Couper la voix').click(); // pas de voix dans le navigateur de test : lecture minutée
    await tid('video-play').click();
    await page.waitForTimeout(1500);
    await shot('video-lecture');
    // Un plan par rubrique : définition, points, questions, exemple, piège, entraînement, quiz, récap.
    const plans = await page.getByLabel(/^Aller au plan \d+ : /).all();
    const seen = new Set();
    for (const p of plans) {
      const label = (await p.getAttribute('aria-label')) ?? '';
      const seg = label.split(' : ')[1];
      if (seen.has(seg)) continue;
      seen.add(seg);
      await p.click();
      await page.waitForTimeout(seg === 'Exemple' || seg === 'Entraînement' ? 2200 : 1600);
      await shot(`video-${seg.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase()}`);
    }
    if (seen.size < 6) throw new Error(`rubriques vues : ${[...seen].join(', ')}`);
    await tid('video-choice-0').waitFor({ timeout: 2000 }).catch(() => {});
    await page.getByLabel('Plan suivant').click();
    await page.getByLabel('Masquer les sous-titres').click();
    await page.getByLabel('Afficher les sous-titres').waitFor();
    await page.goBack();
  });

  await step('film du cours', async () => {
    await page.goto(`${url}/programs`);
    await page.locator('[data-testid^="subject-card-"]').filter({ hasText: 'Réseaux' }).click();
    await page.locator('[data-testid^="program-card-"]').filter({ visible: true }).first().click();
    await tid('program-video').filter({ visible: true }).first().click();
    await tid('video-playlist-1').waitFor();
    await shot('film-du-cours');
    await tid('video-playlist-1').click();
    await page.getByText('· notion 2 sur', { exact: false }).waitFor();
  });

  await step('examen blanc', async () => {
    await page.goto(`${url}/programs`);
    await page.locator('[data-testid^="subject-card-"]').filter({ hasText: 'Réseaux' }).click();
    await page.locator('[data-testid^="program-card-"]').filter({ visible: true }).first().click();
    await tid('program-exam').click();
    await tid('exam-scope-all').click();
    await tid('exam-count-10').click();
    await shot('examen-reglages');
    await tid('exam-start').click();
    for (let i = 0; i < 10; i++) {
      await tid('quiz-option-0').click();
      if (i === 0) await shot('examen-question');
      if (i < 9) await tid('exam-next').click();
    }
    await tid('exam-submit').click();
    await tid('exam-grade').waitFor();
    await shot('examen-note');
    await page.mouse.wheel(0, 1200);
    await shot('examen-corrections');
    await tid('exam-finish').click();
    await tid('program-exam').waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="program-exam"]')].some((e) => /Dernier\s*:\s*\d/.test(e.textContent ?? '')));
  });

  await step('nouvelle matière et import de cours collé', async () => {
    await page.goto(`${url}/programs`);
    await tid('subjects-new').click();
    await tid('subject-name').fill('Biologie');
    await tid('subject-create').click();
    await tid('subject-created').waitFor();
    await tid('subject-add-import').filter({ visible: true }).click();
    await tid('import-source-paste').click();
    await tid('import-paste').fill(PASTED_COURSE);
    await tid('import-paste-continue').click();
    await tid('import-create').waitFor({ timeout: 20000 });
    await shot('import-apercu');
    await tid('import-title').fill('Biologie · la cellule');
    await tid('import-create').click();
    await page.getByText('Cours créé dans « Biologie »', { exact: false }).waitFor({ timeout: 15000 });
    await shot('import-programme');
    await tid('notion-row-0').click();
    await tid('notion-review').waitFor();
    await page.mouse.wheel(0, 900);
    await shot('import-notion-fiche');
  });

  await step('import de plusieurs fichiers dans le désordre', async () => {
    await page.goto(`${url}/programs`);
    await tid('programs-import').click();
    const chooser = page.waitForEvent('filechooser');
    await tid('import-source-file').click();
    const txt = (name, body) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(body, 'utf-8') });
    await (await chooser).setFiles([
      txt('optique-chap3.txt', OPTIQUE_3),
      { name: 'cours-ondes.pdf', mimeType: 'application/pdf', buffer: readFileSync(new URL('./cours-ondes.pdf', import.meta.url)) },
      txt('optique-chap2.txt', OPTIQUE_2),
    ]);
    await tid('import-create').or(tid('import-error')).first().waitFor({ timeout: 60000 });
    if (await tid('import-error').isVisible()) throw new Error(await tid('import-error').innerText());
    await tid('import-auto-ordered').waitFor();
    const names = await page.locator('[data-testid^="import-doc-"]').allInnerTexts();
    if (!/chap2/.test(names[0]) || !/chap3/.test(names[1])) throw new Error(`ordre inattendu : ${names.join(' / ')}`);
    await page.getByText('Ondes mécaniques').first().waitFor();
    await shot('import-plusieurs-fichiers');
    // Limite gratuite : 3 matières (Réseaux, Droit, Biologie) ; on range dans une matière existante.
    await tid('subject-pick-new').click();
    await page.getByText('L’offre gratuite contient 3 matières', { exact: false }).waitFor();
    await page.locator('[data-testid^="subject-pick-"]').filter({ hasText: 'Biologie' }).click();
    await tid('import-mode-perfile').click();
    await tid('import-course-title-2').waitFor();
    await tid('import-course-title-0').fill('Optique · chapitre 2');
    await shot('import-un-cours-par-fichier');
    await tid('import-create').click();
    await tid('subject-created').waitFor({ timeout: 15000 });
    await page.getByText('3 cours créés', { exact: false }).waitFor();
    await page.getByText('Optique · chapitre 2').filter({ visible: true }).first().waitFor();
    await shot('matiere-plusieurs-cours');
  });

  await step('ajout d’un document à un cours existant', async () => {
    await page.goto(`${url}/programs`);
    await page.locator('[data-testid^="subject-card-"]').filter({ hasText: 'Biologie' }).click();
    await page.locator('[data-testid^="program-card-"]').filter({ visible: true, hasText: 'la cellule' }).click();
    await tid('program-add-document').filter({ visible: true }).first().click();
    await tid('import-source-paste').click();
    await tid('import-paste').fill(PASTED_COURSE_2);
    await tid('import-paste-continue').click();
    await tid('import-create').click();
    await page.getByText('Texte collé · 369 caractères').filter({ visible: true }).first().waitFor();
    await shot('cours-complete');
    await tid('program-video').filter({ visible: true }).first().click();
    await tid('video-stage').waitFor();
    await page.goBack();
  });

  await step('renommer et déplacer un cours', async () => {
    await tid('program-edit-open').filter({ visible: true }).first().click();
    await tid('program-title').fill('Cellule et membrane');
    await page.locator('[data-testid^="subject-pick-"]').filter({ visible: true, hasText: 'Droit' }).click();
    await tid('program-edit-save').click();
    await tid('program-subject').filter({ visible: true, hasText: 'Droit' }).waitFor();
    await page.goto(`${url}/programs`);
    await page.locator('[data-testid^="subject-card-"]').filter({ hasText: 'Droit' }).filter({ hasText: 'Cellule et membrane' }).waitFor();
    await shot('matieres-apres-deplacement');
  });

  await step('persistance après rechargement', async () => {
    await page.goto(url);
    await page.getByText('Bonsoir, Léna').or(page.getByText('Bonjour, Léna')).waitFor({ timeout: 15000 });
  });

  await step('effacement des données (confirmation en deux temps)', async () => {
    await page.goto(`${url}/profile`);
    await tid('profile-erase').click();
    await page.getByText('Confirmer l’effacement définitif').click();
    await tid('welcome-start').waitFor({ timeout: 15000 });
  });
} finally {
  console.log(errors.length ? `Erreurs console (${errors.length}) :\n- ${[...new Set(errors)].join('\n- ')}` : 'Aucune erreur console.');
  await browser.close();
}
