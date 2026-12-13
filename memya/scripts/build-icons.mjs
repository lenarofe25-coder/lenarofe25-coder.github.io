// Régénère toutes les icônes de l'app à partir du signe MEMYA (assets/brand/memya-mark.svg).
// Usage : node scripts/build-icons.mjs   (nécessite Playwright + Chromium)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = resolve(import.meta.dirname, '..');
const PAPER = '#F4F1EA';
const NIGHT = '#0F0F12';
const light = readFileSync(`${root}/assets/brand/memya-mark.svg`, 'utf8');
const dark = readFileSync(`${root}/assets/brand/memya-mark-dark.svg`, 'utf8');
const mono = light.replace('#16161C', '#000000').replace('#F0532A', '#000000');
const fontUrl = `file://${root}/node_modules/@expo-google-fonts/instrument-serif/400Regular/InstrumentSerif_400Regular.ttf`;

// [fichier, taille, fond, svg, part du canevas occupée par le signe]
const ICONS = [
  ['icon.png', 1024, PAPER, light, 0.68], // iOS : carré plein, iOS arrondit lui-même
  ['splash-icon.png', 1024, 'transparent', light, 0.9],
  ['splash-icon-dark.png', 1024, 'transparent', dark, 0.9],
  ['android-icon-foreground.png', 512, 'transparent', light, 0.5], // zone sûre des icônes adaptatives
  ['android-icon-background.png', 512, PAPER, '', 0],
  ['android-icon-monochrome.png', 432, 'transparent', mono, 0.5],
  ['favicon.png', 48, PAPER, light, 0.8],
];

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const [file, size, bg, svg, share] of ICONS) {
  await page.setViewportSize({ width: size, height: size });
  const inner = svg.replace('<svg ', `<svg width="${size * share}" height="${size * share}" `);
  await page.setContent(
    `<html><body style="margin:0;width:${size}px;height:${size}px;display:grid;place-items:center;background:${bg}">${share ? inner : ''}</body></html>`,
  );
  await page.screenshot({ path: `${root}/assets/${file}`, omitBackground: bg === 'transparent' });
  console.log('✓', file, `${size}×${size}`);
}

// Logo complet (signe + nom) pour les supports de communication.
for (const [file, bg, ink, svg] of [
  ['brand/memya-logo.png', PAPER, '#16161C', light],
  ['brand/memya-logo-dark.png', NIGHT, '#F2EFE8', dark],
]) {
  await page.setViewportSize({ width: 1200, height: 400 });
  await page.setContent(`<html><head><style>@font-face{font-family:IS;src:url(${fontUrl})}</style></head>
    <body style="margin:0;width:1200px;height:400px;display:flex;align-items:center;justify-content:center;gap:40px;background:${bg}">
    ${svg.replace('<svg ', '<svg width="200" height="200" ')}
    <span style="font-family:IS;font-size:190px;letter-spacing:-3px;line-height:1;color:${ink};margin-top:-20px">memya</span></body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${root}/assets/${file}` });
  console.log('✓', file);
}
await browser.close();
