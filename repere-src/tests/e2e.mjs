// Tests de bout en bout dans Chromium avec un faux fournisseur d'images (tests/fake-provider.js) à la place de Mapillary.
// Lancement : npm run test:e2e   (option : --shots <dossier> pour enregistrer des captures)
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

// Playwright n'est pas une dépendance du projet : on prend celui installé sur la machine (ou en CI).
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fakeProvider = fs.readFileSync(path.join(root, 'tests/fake-provider.js'), 'utf8');
const shotsArg = process.argv.indexOf('--shots');
const shotsDir = shotsArg > 0 ? path.resolve(process.argv[shotsArg + 1]) : null;
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });

const server = await createServer({ root, logLevel: 'error', server: { port: 5199, strictPort: true } });
await server.listen();
const base = 'http://localhost:5199/';
const browser = await chromium.launch();

const results = [];
async function test(name, fn, contextOptions = {}) {
  const { noFake, ...options } = contextOptions;
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options });
  if (!noFake) await context.addInitScript(fakeProvider);
  // Pas de réseau pendant les tests : fond de carte remplacé par des tuiles vides.
  await context.route(/basemaps\.cartocdn\.com|graph\.mapillary\.com/, (r) => r.fulfill({ status: 204, body: '' }));
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await fn(page);
    assert.deepEqual(errors, [], 'erreurs JavaScript dans la page');
    results.push({ name, ok: true });
    console.log(`✔ ${name}`);
  } catch (e) {
    results.push({ name, ok: false });
    console.log(`✘ ${name}\n  ${e.message.split('\n').join('\n  ')}`);
    if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `ECHEC-${name.replace(/\W+/g, '-')}.png`) });
  } finally {
    await context.close();
  }
}
const shot = async (page, name) => shotsDir && page.screenshot({ path: path.join(shotsDir, `${name}.png`) });

// ---------- Aides pour lire l'état du faux Street View ----------
const state = (page) =>
  page.evaluate(() => {
    const v = window.__fake.view;
    const [, g, x, y] = /^g(\d+)_(-?\d+)_(-?\d+)$/.exec(v.getImageId());
    return { pano: v.getImageId(), grid: +g, x: +x, y: +y, heading: v.getPov().heading, steps: window.__fake.moveCalls.length };
  });
const waitReady = (page) => page.waitForFunction(() => window.__fake?.view?.getImageId());
const angleDiff = (a, b) => {
  const d = Math.abs((((a - b) % 360) + 360) % 360);
  return d > 180 ? 360 - d : d;
};
const hold = async (page, key, ms) => {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
  await page.waitForTimeout(150); // laisse finir le pas en cours
};
const teleport = (page, pano, heading) =>
  page.evaluate(
    ([pano, heading]) =>
      new Promise((r) => {
        const v = window.__fake.view;
        v.moveTo(pano).then(() => {
          v.setPov({ heading, pitch: 0 });
          setTimeout(r, 50);
        });
      }),
    [pano, heading],
  );

// =====================================================================
// 1. Module de déplacement
// =====================================================================

await test('clavier : Z/W avance dans le sens du regard et garde le cap', async (page) => {
  await page.goto(base + '#essai');
  await waitReady(page);
  const s0 = await state(page);
  assert.equal(s0.pano, 'g0_0_0');
  assert.ok(angleDiff(s0.heading, 300) < 0.5, `cap initial ${s0.heading}`);
  await hold(page, 'KeyW', 1500);
  const s1 = await state(page);
  // Regard à 300° : le lien ouest (270°, écart 30°) l'emporte sur le lien nord (0°, écart 60°).
  assert.equal(s1.y, 0, 'reste sur la même rue');
  assert.ok(s1.x <= -2, `au moins 2 pas vers l'ouest (x=${s1.x})`);
  // Le faux Street View tourne la caméra vers le lien à chaque pas : le contrôleur doit la remettre.
  assert.ok(angleDiff(s1.heading, 300) < 0.5, `cap conservé (${s1.heading})`);
  await shot(page, '01-essai-clavier');
});

await test('clavier : S recule et D se déplace latéralement, sans tourner la caméra', async (page) => {
  await page.goto(base + '#essai');
  await waitReady(page);
  await teleport(page, 'g0_0_0', 0);
  await hold(page, 'KeyS', 400);
  let s = await state(page);
  assert.ok(s.y < 0 && s.x === 0, `recul vers le sud (${s.pano})`);
  assert.ok(angleDiff(s.heading, 0) < 0.5, `regard toujours au nord (${s.heading})`);
  await teleport(page, 'g0_0_1', 0);
  await hold(page, 'KeyD', 400);
  s = await state(page);
  assert.ok(s.x > 0 && s.y === 1, `pas de côté vers l'est (${s.pano})`);
  assert.ok(angleDiff(s.heading, 0) < 0.5, `regard toujours au nord (${s.heading})`);
});

await test('sans lien dans la bonne direction : repli sur une image à 15 m (rayon 30 m)', async (page) => {
  await page.goto(base + '#essai');
  await waitReady(page);
  await teleport(page, 'g0_0_0', 90); // le centre n'a pas de lien vers l'est
  const before = await page.evaluate(() => window.__fake.requests.length);
  await hold(page, 'KeyW', 120);
  const s = await state(page);
  const reqs = await page.evaluate(() => window.__fake.requests);
  const fallback = reqs.slice(before).find((r) => r.halfSize === 30);
  assert.ok(fallback, 'une recherche d’images dans un rayon de 30 m');
  const s0 = await page.evaluate(() => window.__fake.nodes.get('g0_0_0'));
  const dist = Math.hypot((fallback.center.lat - s0.lat) * 111195, (fallback.center.lng - s0.lng) * 111195 * Math.cos((s0.lat * Math.PI) / 180));
  assert.ok(Math.abs(dist - 15) < 0.5, `point visé à 15 m (${dist.toFixed(1)} m)`);
  assert.ok(s.x > 0 && s.y === 0, `arrivé à l'est (${s.pano})`);
  assert.ok(angleDiff(s.heading, 90) < 0.5, `cap conservé (${s.heading})`);
});

await test('bord du quartier : message « Pas de route par ici »', async (page) => {
  await page.goto(base + '#essai');
  await waitReady(page);
  await teleport(page, 'g0_-4_0', 270);
  await page.keyboard.down('KeyW');
  await page.getByText('Pas de route par ici').waitFor({ timeout: 2000 });
  await page.keyboard.up('KeyW');
  const s = await state(page);
  assert.equal(s.pano, 'g0_-4_0');
});

await test('flèches gauche/droite : rotation continue de la caméra', async (page) => {
  await page.goto(base + '#essai');
  await waitReady(page);
  await teleport(page, 'g0_0_0', 0);
  await hold(page, 'ArrowRight', 600);
  let s = await state(page);
  assert.ok(s.heading > 20 && s.heading < 90, `a tourné à droite (${s.heading})`);
  assert.equal(s.pano, 'g0_0_0', 'sans avancer');
  await hold(page, 'ArrowLeft', 1200);
  s = await state(page);
  assert.ok(s.heading > 270, `a tourné à gauche (${s.heading})`);
});

await test('joystick : poussé à fond, on va plus vite qu’à moitié', async (page) => {
  await page.goto(base + '#essai');
  await waitReady(page);
  const box = await page.getByTestId('joystick-left').boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;

  const push = async (dy, ms) => {
    await teleport(page, 'g0_0_-4', 0);
    const before = (await state(page)).y;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx, cy - dy, { steps: 4 });
    await page.waitForTimeout(ms);
    await page.mouse.up();
    await page.waitForTimeout(200);
    const s = await state(page);
    assert.ok(angleDiff(s.heading, 0) < 0.5, `cap conservé (${s.heading})`);
    assert.equal(s.x, 0, 'tout droit vers le nord');
    return s.y - before;
  };
  const full = await push(70, 1600);
  const half = await push(28, 1600);
  console.log(`    pas en 1,6 s : à fond ${full}, à moitié ${half}`);
  assert.ok(full >= 5, `à fond : au moins 5 pas (${full})`);
  assert.ok(half >= 1 && half < full, `à moitié : moins de pas (${half})`);
  await shot(page, '02-essai-joystick');
});

await test('manette : stick gauche pour marcher, stick droit pour tourner', async (page) => {
  await page.addInitScript(() => {
    window.__pad = { axes: [0, 0, 0, 0] };
    navigator.getGamepads = () => [{ connected: true, id: 'Fausse manette', index: 0, axes: window.__pad.axes, buttons: [] }];
  });
  await page.goto(base + '#essai');
  await waitReady(page);
  await page.getByText('Manette connectée').waitFor();
  await teleport(page, 'g0_0_-3', 0);
  await page.evaluate(() => (window.__pad.axes = [0, -1, 0, 0]));
  await page.waitForTimeout(900);
  await page.evaluate(() => (window.__pad.axes = [0, 0, 0, 0]));
  await page.waitForTimeout(200);
  let s = await state(page);
  assert.ok(s.y >= -1, `a avancé vers le nord (${s.pano})`);
  await page.evaluate(() => (window.__pad.axes = [0, 0, 1, 0]));
  await page.waitForTimeout(500);
  await page.evaluate(() => (window.__pad.axes = [0, 0, 0, 0]));
  const s2 = await state(page);
  assert.equal(s2.pano, (await state(page)).pano);
  assert.ok(s2.heading > 20 && s2.heading < 120, `stick droit : rotation (${s2.heading})`);
});

await test('mobile : deux joysticks tactiles (marche + caméra)', async (page) => {
  await page.goto(base + '#essai');
  await waitReady(page);
  await page.getByTestId('joystick-left').waitFor();
  await page.getByTestId('joystick-right').waitFor();
  await teleport(page, 'g0_0_0', 0);
  const box = await page.getByTestId('joystick-right').boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  // Glisser le joystick de caméra vers la droite (touch émulé par la souris).
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 60, cy, { steps: 4 });
  await page.waitForTimeout(500);
  await page.mouse.up();
  const s = await state(page);
  assert.ok(s.heading > 20 && s.heading < 120, `rotation par le joystick droit (${s.heading})`);
  assert.equal(s.pano, 'g0_0_0');
  await shot(page, '03-essai-mobile');
}, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });

// =====================================================================

const extra = path.join(root, 'tests/e2e-modes.mjs');
if (fs.existsSync(extra)) {
  const mod = await import(extra);
  await mod.run({ test, state, waitReady, teleport, hold, shot, base, assert, angleDiff, root });
}

await browser.close();
await server.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} tests réussis`);
process.exit(failed.length ? 1 : 0);
