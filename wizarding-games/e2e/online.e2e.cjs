/**
 * Parcours « tout en ligne » : un seul lien pour tout le monde.
 * L'ordinateur choisit « Écran principal » sur l'accueil (la salle est créée, il devient l'écran et
 * l'hôte), les téléphones choisissent « Manette » ou suivent le lien du QR code, puis la partie est
 * lancée et pilotée depuis l'écran principal, sans page hôte.
 *
 *   node e2e/online.e2e.cjs
 *
 * À lancer contre un site et un serveur de jeu d'adresses différentes, comme en ligne (Netlify + Render) :
 *   NEXT_PUBLIC_GAME_SERVER_URL=http://127.0.0.1:2567 npm run build --workspace @wg/web
 *   PORT=2567 ALLOWED_ORIGINS=http://localhost:3000 TIME_SCALE=0.4 npm run start --workspace @wg/game-server
 *   npm run start --workspace @wg/web
 */
const { chromium, devices } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");

const BASE = process.env.E2E_BASE ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SHOTS ?? "";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const browser = await chromium.launch();
  const errors = [];
  const watch = (page, who) => {
    page.on("pageerror", (e) => errors.push(`${who}: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error" && !/WebSocket|net::ERR|Failed to load resource/.test(m.text())) errors.push(`${who} console: ${m.text()}`);
    });
  };
  let failed = false;
  const check = async (label, fn) => {
    try {
      const detail = await fn();
      console.log(`  ✔ ${label}${detail ? ` — ${detail}` : ""}`);
    } catch (e) {
      failed = true;
      console.log(`  ✘ ${label} — ${e.message.split("\n")[0]}`);
      throw e;
    }
  };
  const shot = async (page, name) => {
    if (!SHOTS) return;
    fs.mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({ path: path.join(SHOTS, `en-ligne-${name}.png`) });
  };

  try {
    const screenCtx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
    const screen = await screenCtx.newPage();
    watch(screen, "écran");
    let code = "";
    let joinUrl = "";

    await check("accueil : deux choix, « Écran principal » et « Manette »", async () => {
      await screen.goto(BASE);
      await screen.locator('[data-choice="screen"]').waitFor();
      await screen.locator('[data-choice="pad"]').waitFor();
      await shot(screen, "1-accueil");
      return "";
    });

    await check("« Écran principal » crée la salle et ouvre directement l'écran du jeu, avec ses commandes", async () => {
      await screen.locator('[data-choice="screen"]').click();
      await screen.waitForURL(/\/display\/[A-Z0-9]{4}$/, { timeout: 15000 });
      code = screen.url().split("/").pop();
      await screen.getByText("Rejoins le tournoi").waitFor();
      await screen.locator("[data-screen-host]").getByRole("button", { name: "Lancer le tournoi" }).waitFor();
      return `salle ${code}`;
    });

    await check("le lien des manettes (QR code) pointe vers ce même site", async () => {
      const text = await screen.locator("body").innerText();
      const m = text.match(/https?:\/\/\S+\/join\/[A-Z0-9]{4}/);
      if (!m) throw new Error("lien d'invitation introuvable sur l'écran");
      const shown = m[0];
      if (!shown.endsWith(`/join/${code}`)) throw new Error(`lien inattendu : ${shown}`);
      // En ligne, le lien est l'adresse du site ; ouvert sur « localhost », il passe par l'adresse Wi-Fi
      // de l'ordinateur (inaccessible depuis ce bac à sable) : les téléphones de test suivent le même chemin ici.
      const local = /\/\/(localhost|127\.0\.0\.1)/.test(BASE);
      if (!local && !shown.startsWith(BASE)) throw new Error(`le lien ne pointe pas vers le site : ${shown}`);
      joinUrl = `${BASE}/join/${code}`;
      return shown;
    });

    // Jeu à distance : un autre écran, dans une autre maison, affiche la même partie.
    const remoteCtx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const remote = await remoteCtx.newPage();
    watch(remote, "autre écran");
    let remoteJoinUrl = "";
    await check("« Autre écran » : un code faux est refusé, le bon affiche la même salle avec son QR code, sans commandes", async () => {
      await remote.goto(BASE);
      await remote.locator('[data-choice="other-screen"]').click();
      await remote.locator("#code").fill(code === "ZZZZ" ? "YYYY" : "ZZZZ");
      await remote.getByRole("button", { name: "Afficher" }).click();
      await remote.getByText("Aucune salle ouverte avec ce code.").waitFor({ timeout: 8000 });
      await remote.locator("#code").fill(code);
      await remote.getByRole("button", { name: "Afficher" }).click();
      await remote.waitForURL(new RegExp(`/display/${code}$`), { timeout: 8000 });
      await remote.getByText("Rejoins le tournoi").waitFor();
      await remote.locator('[role="img"][aria-label^="QR code"] svg').waitFor();
      await remote.locator("[data-viewer-screen]").waitFor();
      if ((await remote.locator("[data-screen-host]").count()) > 0) throw new Error("l'autre écran a les commandes de l'hôte");
      const m = (await remote.locator("body").innerText()).match(/https?:\/\/\S+\/join\/[A-Z0-9]{4}/);
      if (!m || !m[0].endsWith(`/join/${code}`)) throw new Error("lien d'invitation absent de l'autre écran");
      remoteJoinUrl = `${BASE}/join/${code}`;
      await shot(remote, "autre-ecran-salon");
      return `salle ${code} affichée, QR code ${m[0]}`;
    });

    const phones = [];
    const NAMES = ["Léa", "Tom", "Inès"];
    const CHARACTERS = ["Harry Potter", "Hermione Granger", "Drago Malefoy"];
    await check("3 téléphones rejoignent : par « Manette » + code, ou directement par le lien", async () => {
      for (let i = 0; i < 3; i++) {
        const ctx = await browser.newContext({ ...devices[i === 1 ? "Pixel 7" : "iPhone 13"] });
        const page = await ctx.newPage();
        watch(page, NAMES[i]);
        if (i === 0) {
          await page.goto(BASE);
          await page.locator('[data-choice="pad"]').click();
          await page.locator("#code").fill(code);
          await page.getByRole("button", { name: "Entrer" }).click();
          await page.waitForURL(/\/join\//);
        } else {
          // Le 3e joueur est chez lui : il suit le lien de l'autre écran.
          await page.goto(i === 2 ? remoteJoinUrl : joinUrl);
        }
        await page.getByRole("button", { name: "Ouvrir ta lettre de Poudlard" }).click();
        await page.locator("#nickname").fill(NAMES[i]);
        await page.getByRole("button", { name: "Entrer à Poudlard" }).click();
        await page.waitForURL(/\/controller\//);
        await page.getByRole("button", { name: CHARACTERS[i], exact: true }).click();
        await page.getByRole("button", { name: "Continuer" }).first().click();
        await page.getByRole("heading", { name: "Ta maison" }).waitFor();
        await page.getByRole("button", { name: new RegExp(`^${["Gryffondor", "Serpentard", "Serdaigle"][i]},`) }).click();
        await page.getByRole("button", { name: "Continuer" }).click();
        await page.getByRole("heading", { name: "Ta baguette" }).waitFor();
        if ((await page.getByRole("button", { name: "Choisir cette baguette" }).count()) > 0) await page.getByRole("button", { name: "Choisir cette baguette" }).click();
        await page.getByRole("button", { name: "Continuer" }).first().click();
        await page.getByRole("heading", { name: "Ta magie" }).waitFor();
        await page.getByRole("button", { name: ["Rubis", "Émeraude", "Saphir"][i] }).click();
        await page.getByRole("button", { name: "Continuer" }).click();
        await page.getByRole("button", { name: /Je suis\s*prêt/ }).click();
        await page.getByRole("application").waitFor();
        phones.push(page);
      }
      for (const n of NAMES) await screen.getByText(n).first().waitFor();
      for (const n of NAMES) await remote.getByText(n).first().waitFor();
      return "3 sorciers prêts (dont un venu de l'autre écran), visibles sur les deux écrans";
    });

    await check("l'écran principal lance le tournoi et écourte la cérémonie lui-même", async () => {
      const bar = screen.locator("[data-screen-host]");
      await shot(screen, "2-salon");
      await bar.getByRole("button", { name: "Lancer le tournoi" }).click();
      for (let k = 0; k < 10 && (await screen.locator('[data-duel-stage="arena"]').count()) === 0; k++) {
        const skip = bar.getByRole("button", { name: "Passer" });
        if (await skip.isEnabled().catch(() => false)) await skip.click().catch(() => undefined);
        await sleep(400);
      }
      await screen.locator('[data-duel-stage="arena"]').waitFor({ timeout: 8000 });
      await Promise.all(phones.map((p) => p.locator("[data-duel-pad]").waitFor({ timeout: 5000 })));
      await remote.locator("[data-duel-stage]").waitFor({ timeout: 5000 });
      return "arène affichée sur les deux écrans, manettes en mode duel";
    });

    await check("pause et reprise depuis l'écran principal, puis combat", async () => {
      const bar = screen.locator("[data-screen-host]");
      await screen.locator('[data-duel-stage="fight"]').waitFor({ timeout: 15000 });
      await bar.getByRole("button", { name: "Pause" }).click();
      await phones[0].getByText("Le maître du jeu a figé le duel.").waitFor({ timeout: 3000 });
      await bar.getByRole("button", { name: "Reprendre" }).click();
      await phones[0].getByText("Le maître du jeu a figé le duel.").waitFor({ state: "detached", timeout: 3000 });
      await phones[0].locator('[data-spell="expelliarmus"]').dispatchEvent("pointerdown");
      await screen.locator('canvas[data-projectiles="1"], canvas[data-fx]:not([data-fx="0"])').first().waitFor({ timeout: 3000 });
      await phones[2].locator('[data-spell="expelliarmus"]').dispatchEvent("pointerdown");
      await remote.locator('canvas[data-projectiles="1"], canvas[data-fx]:not([data-fx="0"])').first().waitFor({ timeout: 3000 });
      await shot(screen, "3-duel");
      await shot(remote, "autre-ecran-duel");
      return "sorts lancés et visibles sur les deux écrans";
    });

    await check("arrêt depuis l'écran principal : retour dans la Grande Salle, puis fin du tournoi", async () => {
      const bar = screen.locator("[data-screen-host]");
      screen.once("dialog", (d) => d.accept());
      await bar.getByRole("button", { name: "Arrêter le tournoi" }).click();
      await screen.locator("[data-duel-stage]").waitFor({ state: "detached", timeout: 5000 });
      if ((await screen.locator("[data-house-cup]").count()) > 0) {
        screen.once("dialog", (d) => d.accept());
        await bar.getByRole("button", { name: "Terminer le tournoi" }).click();
      }
      await bar.getByRole("button", { name: "Lancer le tournoi" }).waitFor({ timeout: 5000 });
      await remote.getByText("Rejoins le tournoi").waitFor({ timeout: 5000 });
      return "salon rouvert, sur l'autre écran aussi";
    });

    await check("aucune erreur dans les consoles", async () => {
      if (errors.length) throw new Error(errors.slice(0, 3).join(" | "));
      return "";
    });
  } finally {
    await browser.close();
  }
  console.log(failed ? "\nÉCHEC" : "\nTOUT EST PASSÉ");
  process.exit(failed ? 1 : 0);
}

main().catch(() => process.exit(1));
