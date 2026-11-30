// Tests de bout en bout des modes (balade, quiz, fiches, progression), lancés par tests/e2e.mjs.
import fs from 'node:fs';
import path from 'node:path';

const MOBILE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };

export async function run({ test, waitReady, hold, shot, base, assert, root }) {
  const countries = JSON.parse(fs.readFileSync(path.join(root, 'src/data/countries.json'), 'utf8'));
  const inBox = (c, p) => p.lat >= c.bbox.south && p.lat <= c.bbox.north && p.lng >= c.bbox.west && p.lng <= c.bbox.east;
  /** Pays du dernier tirage de lieu (requête getPanorama de rayon 1 km). */
  const lastDrawCountry = async (page) => {
    const reqs = await page.evaluate(() => window.__fake.requests.filter((r) => r.radius === 1000));
    const loc = reqs[reqs.length - 1].location;
    const matches = countries.filter((c) => inBox(c, loc));
    assert.ok(matches.length >= 1, `lieu tiré hors des pays : ${JSON.stringify(loc)}`);
    return matches[0];
  };
  const progress = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('repere.progress.v1') || 'null'));

  await test('accueil : les quatre modes', async (page) => {
    await page.goto(base);
    for (const t of ['Balade libre', 'Quiz', 'Fiches pays', 'Progression']) await page.getByText(t, { exact: true }).waitFor();
    await shot(page, '10-accueil-mobile');
  }, MOBILE);

  await test('balade libre : pays → lieu au hasard vérifié dans le pays, indices et mini-carte', async (page) => {
    await page.goto(base);
    await page.getByTestId('mode-balade').click();
    await page.getByRole('button', { name: /France/ }).click();
    await page.getByTestId('go-country').click();
    await waitReady(page);
    const draws = await page.evaluate(() => window.__fake.requests.filter((r) => r.radius === 1000));
    assert.ok(draws.length >= 1, 'getPanorama de rayon 1000 m');
    const fr = countries.find((c) => c.id === 'FR');
    for (const d of draws) assert.ok(inBox(fr, d.location), `tirage dans la bounding box de la France ${JSON.stringify(d.location)}`);
    assert.equal(draws[0].preference, 'nearest');
    // Contrôles natifs coupés.
    const opts = await page.evaluate(() => window.__fake.panorama.opts);
    for (const k of ['linksControl', 'clickToGo', 'panControl', 'addressControl', 'zoomControl', 'fullscreenControl']) {
      assert.equal(opts[k], false, `${k} désactivé`);
    }
    // Panneau d'indices replié sur mobile, puis ouvert.
    await page.getByLabel('Afficher les indices').click();
    await page.getByText('Côté de conduite').waitFor();
    await page.getByText('Bornes à tête colorée').waitFor();
    // Mini-carte.
    await page.getByLabel('Afficher la carte').click();
    await page.getByTestId('minimap').waitFor();
    const before = (await page.evaluate(() => window.__fake.setPanoCalls.length));
    await hold(page, 'KeyW', 400);
    const after = await page.evaluate(() => window.__fake.setPanoCalls.length);
    assert.ok(after > before, 'on peut marcher');
    const marker = await page.evaluate(() => !!window.__fake.map);
    assert.ok(marker, 'carte créée');
    await shot(page, '11-balade-mobile');
    // Nouveau lieu.
    await page.getByLabel('Nouveau lieu au hasard').click();
    await page.waitForFunction(() => window.__fake.requests.filter((r) => r.radius === 1000).length >= 2);
  }, MOBILE);

  await test('balade libre : autour d’une ville (Kyoto)', async (page) => {
    await page.goto(base + '#go/JP/Kyoto');
    await waitReady(page);
    const d = await page.evaluate(() => window.__fake.requests.find((r) => r.radius === 1000).location);
    const km = Math.hypot((d.lat - 35.0116) * 111, (d.lng - 135.7681) * 111 * Math.cos((35 * Math.PI) / 180));
    assert.ok(km < 7, `tirage à ${km.toFixed(1)} km de Kyoto`);
    await page.getByText('Kyoto').first().waitFor();
    await shot(page, '12-balade-kyoto-ordinateur');
  });

  await test('quiz : bonne réponse, puis mauvaise réponse (score, série, indices)', async (page) => {
    await page.goto(base);
    await page.getByTestId('mode-quiz').click();
    await waitReady(page);
    const answer = await lastDrawCountry(page);
    // Le panneau d'indices ne donne pas la réponse pendant la recherche.
    await page.getByLabel('Afficher les indices').click();
    await page.getByText('Que regarder ?').waitFor();
    assert.equal(await page.getByText(answer.clues[0].description).count(), 0, 'indices du pays cachés');
    await page.getByLabel('Replier les indices').click();
    await page.getByTestId('guess-open').click();
    const sheet = page.getByTestId('guess-sheet');
    assert.equal(await sheet.locator('.choice').count(), 4, '4 propositions');
    await shot(page, '13-quiz-propositions');
    await sheet.getByRole('button', { name: new RegExp(answer.name) }).click();
    const result = page.getByTestId('result-sheet');
    await result.getByText('Bravo').waitFor();
    await result.getByText(answer.clues[0].title).first().waitFor();
    let p = await progress(page);
    assert.equal(p.score, 100);
    assert.equal(p.streak, 1);
    assert.deepEqual(p.countries[answer.id], { attempts: 1, correct: 1 });
    await shot(page, '14-quiz-resultat');

    await page.getByTestId('next-round').click();
    await page.getByTestId('guess-open').waitFor();
    const answer2 = await lastDrawCountry(page);
    assert.notEqual(answer2.id, answer.id, 'pas deux fois de suite le même pays');
    await page.getByTestId('guess-open').click();
    const wrong = page.getByTestId('guess-sheet').locator('.choice').filter({ hasNotText: answer2.name }).first();
    await wrong.click();
    await page.getByTestId('result-sheet').getByText('Raté').waitFor();
    p = await progress(page);
    assert.equal(p.streak, 0);
    assert.equal(p.bestStreak, 1);
    assert.equal(p.countries[answer2.id].correct, 0);
  }, MOBILE);

  await test('quiz : réponse en touchant le pays sur la carte', async (page) => {
    await page.goto(base + '#quiz');
    await waitReady(page);
    const answer = await lastDrawCountry(page);
    await page.getByTestId('guess-open').click();
    await page.getByTestId('map-guess').click();
    await page.getByText('Touche le pays où tu penses être.').waitFor();
    // Clic dans l'océan : hors quiz.
    await page.evaluate(() => window.__fake.map.__click(0, -30));
    await page.getByText('Ce pays ne fait pas partie du quiz').waitFor();
    // Clic sur le bon pays (couche de données).
    await page.evaluate((id) => {
      const d = window.__fake.map.data;
      const feature = d.features.find((f) => f.getProperty('countryId') === id);
      d.__emit('click', { feature });
    }, answer.id);
    await page.getByTestId('map-confirm').click();
    await page.getByTestId('result-sheet').getByText('Bravo').waitFor();
  });

  await test('progression : carte du monde colorée et tableau', async (page) => {
    await page.goto(base);
    await page.evaluate(() =>
      localStorage.setItem(
        'repere.progress.v1',
        JSON.stringify({ score: 420, streak: 2, bestStreak: 3, countries: { FR: { attempts: 4, correct: 4 }, JP: { attempts: 4, correct: 1 }, BR: { attempts: 2, correct: 1 } } }),
      ),
    );
    await page.goto(base + '#progression');
    await page.reload();
    await page.getByText('420').first().waitFor();
    const fills = await page.evaluate(() =>
      Object.fromEntries([...document.querySelectorAll('[data-country]')].map((p) => [p.dataset.country, p.getAttribute('fill')])),
    );
    assert.equal(Object.keys(fills).length, 10, '10 pays sur la carte');
    assert.match(fills.FR, /hsl\(125 /, 'France en vert');
    assert.match(fills.JP, /hsl\(31 /, 'Japon orangé');
    assert.equal(fills.PL, '#3b4a5e', 'Pologne pas jouée');
    await shot(page, '15-progression-mobile');
    await page.getByText('Remettre à zéro').click();
    await page.getByText('Confirmer l’effacement').click();
    assert.equal((await progress(page)).score, 0);
  }, MOBILE);

  await test('fiches pays : 10 indices par pays, bouton balade', async (page) => {
    await page.goto(base + '#fiches');
    await page.getByRole('button', { name: /Pologne/ }).click();
    await page.getByText('Triangles jaunes').waitFor();
    assert.equal(await page.locator('.clue').count(), 10);
    await shot(page, '16-fiche-pologne');
    await page.getByRole('button', { name: 'Se balader en Pologne' }).click();
    await waitReady(page);
  }, MOBILE);

  await test('sans clé API : écran d’aide', async (page) => {
    await page.goto(base + '#quiz');
    await page.getByText('Aucune clé API trouvée').waitFor();
  }, { noFake: true });
}
