// Parcours complet dans Chromium (iPhone émulé) contre l'export web servi par scripts/serve-web.mjs.
// Usage : node e2e/flow.mjs <dossier-captures> [url] [échelle]
import { mkdirSync } from 'node:fs';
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
    await tid('program-next').click();
    await page.getByText('Programme créé.', { exact: false }).waitFor();
    await shot('programme-cree');
  });

  await step('séance sur une notion', async () => {
    await tid('program-continue').click();
    await tid('session-reveal').click();
    await shot('seance-notation');
    await tid('rate-good').click();
    await tid('session-finish').waitFor();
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
    await tid('program-next').click();
    await page.getByText('Programme créé.', { exact: false }).waitFor();
  });

  await step('séance du jour depuis l’accueil', async () => {
    await page.goto(url);
    await tid('home-start-session').waitFor({ timeout: 15000 });
    await shot('accueil');
    await tid('home-start-session').click();
    await tid('session-reveal').click();
    await tid('rate-again').click(); // la notion ratée doit revenir en fin de séance
    for (let i = 0; i < 12; i++) {
      await tid('session-finish').or(tid('session-reveal')).first().waitFor();
      if (await tid('session-finish').isVisible()) break;
      await tid('session-reveal').click();
      await tid('rate-good').click();
    }
    await shot('seance-du-jour-terminee');
    await tid('session-finish').waitFor();
    await tid('session-finish').click();
    await tid('home-start-session').or(page.getByText('À jour')).first().waitFor();
  });

  await step('onglets Programmes, Progrès, Profil', async () => {
    await page.goto(`${url}/programs`);
    await tid('programs-new').waitFor();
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
    await page.getByText('Réseaux informatiques').first().click();
    await tid('notion-row-1').click();
    await tid('notion-review').waitFor();
    await shot('notion');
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
