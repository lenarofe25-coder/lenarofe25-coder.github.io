// Génère les icônes PWA et les écrans de lancement iOS avec Chromium (Playwright).
// Usage : node scripts/generate-icons.mjs
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// Playwright installé globalement ou dans le projet (npm i -D playwright)
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const font = (f) => readFileSync(join(root, "node_modules", f)).toString("base64");
const serif = font("@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-italic.woff2");
const serifUp = font("@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff2");
const sans = font("@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2");
const css = `
@font-face{font-family:S;src:url(data:font/woff2;base64,${serif}) format("woff2");font-style:italic}
@font-face{font-family:SU;src:url(data:font/woff2;base64,${serifUp}) format("woff2")}
@font-face{font-family:J;src:url(data:font/woff2;base64,${sans}) format("woff2");font-weight:200 800}
*{margin:0;box-sizing:border-box}html,body{width:100%;height:100%}`;

// Icône : papier poudré, « 27 » à l'italique, couronne de points (un par mois).
const icon = (size, maskable) => {
  const pad = maskable ? 0.14 : 0;
  const dots = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const r = 0.355;
    const colors = ["#B97389", "#C7B7D8", "#A9B9A1", "#E2C9A4"];
    return `<circle cx="${0.5 + Math.cos(a) * r}" cy="${0.5 + Math.sin(a) * r}" r="${i === 0 ? 0.022 : 0.016}" fill="${colors[i % 4]}"/>`;
  }).join("");
  return `<!doctype html><html><head><style>${css}
body{background:linear-gradient(155deg,#FBEFF1 0%,#F3D9E0 55%,#E9C3CE 100%);display:grid;place-items:center}
.w{position:relative;width:${100 - pad * 200}%;height:${100 - pad * 200}%}
svg{position:absolute;inset:0;width:100%;height:100%}
.t{position:absolute;inset:0;display:grid;place-items:center;font-family:S;color:#5E4A3B;font-size:${size * (1 - pad * 2) * 0.47}px;letter-spacing:-0.04em;padding-bottom:${size * 0.03}px}
.e{position:absolute;left:0;right:0;top:27%;text-align:center;font-family:J;font-weight:700;color:#8F6F5E;font-size:${size * (1 - pad * 2) * 0.052}px;letter-spacing:.3em}
</style></head><body><div class="w"><svg viewBox="0 0 1 1">${dots}</svg><div class="e">MY YEAR</div><div class="t">27</div></div></body></html>`;
};

const splash = (w, h) => {
  const s = Math.min(w, h);
  return `<!doctype html><html><head><style>${css}
body{background:radial-gradient(90% 55% at 85% 0%,#F8E9EB 0%,transparent 70%),radial-gradient(80% 50% at 0% 100%,#EFE9F5 0%,transparent 70%),#FAF7F2;display:flex;flex-direction:column;align-items:center;justify-content:center}
.e{font-family:J;font-weight:700;letter-spacing:.35em;color:#8F7D6E;font-size:${s * 0.034}px}
.t{font-family:S;color:#3F3229;font-size:${s * 0.3}px;line-height:1;margin-top:${s * 0.02}px}
.d{display:flex;gap:${s * 0.018}px;margin-top:${s * 0.07}px}.d i{width:${s * 0.022}px;height:${s * 0.022}px;border-radius:50%;display:block}
.s{font-family:SU;font-style:normal;color:#8F7D6E;font-size:${s * 0.045}px;margin-top:${s * 0.05}px}
</style></head><body><div class="e">MY YEAR</div><div class="t">2027</div>
<div class="d"><i style="background:#DCAEBB"></i><i style="background:#C7B7D8"></i><i style="background:#A9B9A1"></i><i style="background:#E2C9A4"></i></div>
<div class="s">journal · planner · progression</div></body></html>`;
};

const SPLASH = [[375, 667, 2], [414, 736, 3], [375, 812, 3], [414, 896, 2], [414, 896, 3], [390, 844, 3], [428, 926, 3], [393, 852, 3], [430, 932, 3], [402, 874, 3], [440, 956, 3], [320, 568, 2], [768, 1024, 2], [834, 1194, 2], [1024, 1366, 2]];

const browser = await chromium.launch();
const page = await browser.newPage();
const shot = async (html, w, h, out) => {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(root, "public", out) });
};
mkdirSync(join(root, "public/icons"), { recursive: true });
mkdirSync(join(root, "public/splash"), { recursive: true });
for (const s of [192, 512]) {
  await shot(icon(s, false), s, s, `icons/icon-${s}.png`);
  await shot(icon(s, true), s, s, `icons/icon-maskable-${s}.png`);
}
await shot(icon(180, false), 180, 180, "icons/apple-touch-icon.png");
await shot(icon(64, false), 64, 64, "icons/favicon-64.png");
for (const [w, h, r] of SPLASH) await shot(splash(w * r, h * r), w * r, h * r, `splash/splash-${w * r}x${h * r}.png`);
await browser.close();

writeFileSync(join(root, "public/icons/icon.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FBEFF1"/><stop offset="1" stop-color="#E9C3CE"/></linearGradient></defs><rect width="64" height="64" rx="14" fill="url(#g)"/><text x="32" y="43" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="30" fill="#5E4A3B">27</text></svg>`);
console.log("Icônes et écrans de lancement générés.");
