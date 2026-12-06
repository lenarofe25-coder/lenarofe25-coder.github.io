// Construit l'export statique puis le copie dans ../year2027 (servi par GitHub Pages).
// Usage : npm run deploy
import { execSync } from "node:child_process";
import { cpSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "out");
const target = join(root, "..", "year2027");

execSync("npx next build", { cwd: root, stdio: "inherit" });

// Liste de pré-cache pour le fonctionnement hors ligne (sans les écrans de lancement, lourds et propres à iOS).
const files = [];
const walk = (dir) => {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else files.push(relative(out, p).split("\\").join("/"));
  }
};
walk(out);
const precache = ["", ...files.filter((f) => !f.startsWith("splash/") && f !== "sw.js" && !f.endsWith(".map")).map((f) => f.replace(/index\.html$/, ""))];
const version = Date.now().toString(36);
const swPath = join(out, "sw.js");
writeFileSync(swPath, readFileSync(swPath, "utf8").replace('const VERSION = "dev";', `const VERSION = "${version}";`).replace("const PRECACHE = [];", `const PRECACHE = ${JSON.stringify([...new Set(precache)])};`));

if (existsSync(target)) rmSync(target, { recursive: true, force: true });
cpSync(out, target, { recursive: true });
console.log(`\n✓ ${files.length} fichiers copiés dans year2027/ (version ${version}, ${precache.length} en pré-cache).`);
