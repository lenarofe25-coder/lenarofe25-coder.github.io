/**
 * Parcours complet du salon dans de vrais navigateurs : un panneau hôte, un écran télé et N téléphones.
 *
 *   node e2e/lobby.e2e.cjs 2 4 8 12        (serveur de jeu et site déjà lancés : npm run dev ou npm run start:all)
 *
 * Variables : E2E_BASE (défaut http://localhost:3000), E2E_SHOTS (dossier des captures, facultatif).
 * Le serveur de jeu peut être lancé avec TIME_SCALE=0.4 pour raccourcir la cérémonie.
 *
 * Vérifie pour chaque nombre de joueurs :
 *  - le QR code de la télé (décodé) mène à /join/<CODE> sur l'adresse réseau de l'ordinateur ;
 *  - l'entrée de chaque téléphone (QR ou code saisi au menu) et son arrivée en direct sur la télé et l'hôte ;
 *  - personnages (portraits, unicité), maisons au choix libre (et Choixpeau), baguettes, couleurs ;
 *  - changements de personnage et de maison, répercutés partout ;
 *  - reconnexions : page rechargée, réseau coupé puis rétabli, onglet fermé puis rouvert ;
 *  - multi-touch : joystick et bouton en même temps ;
 *  - latence téléphone → serveur → télé ;
 *  - lancement réservé à l'hôte, refus des nouveaux joueurs une fois lancé, décomptes identiques sur les téléphones ;
 *  - arrêt du tournoi, retour au salon, exclusion d'un joueur.
 */
const { chromium, devices } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const jsQR = require("jsqr");
const { PNG } = require("pngjs");

const BASE = process.env.E2E_BASE ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SHOTS ?? "";
const COUNTS = process.argv.slice(2).map(Number).filter((n) => n >= 2 && n <= 12);
if (COUNTS.length === 0) COUNTS.push(2, 4, 8, 12);

const HOUSES = [
  { id: "gryffindor", name: "Gryffondor" },
  { id: "slytherin", name: "Serpentard" },
  { id: "ravenclaw", name: "Serdaigle" },
  { id: "hufflepuff", name: "Poufsouffle" },
];
const CHARACTERS = [
  ["harry", "Harry Potter"], ["hermione", "Hermione Granger"], ["draco", "Drago Malefoy"], ["luna", "Luna Lovegood"],
  ["cedric", "Cedric Diggory"], ["ron", "Ron Weasley"], ["cho", "Cho Chang"], ["pansy", "Pansy Parkinson"],
  ["neville", "Neville Londubat"], ["hannah", "Hannah Abbot"], ["ginny", "Ginny Weasley"], ["blaise", "Blaise Zabini"],
  ["padma", "Padma Patil"], ["susan", "Susan Bones"],
];
const COLORS = ["Rubis", "Émeraude", "Saphir", "Ambre", "Or", "Argent", "Améthyste", "Opale"];
const NAMES = ["Léa", "Tom", "Inès", "Max", "Zoé", "Hugo", "Chloé", "Bruno", "Emma", "Louis", "Kenza", "Farid"];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

/** Plan de chaque joueur : maisons choisies librement (pas forcément celle d'origine du personnage). */
function planFor(n) {
  return Array.from({ length: n }, (_, i) => {
    const custom = i === 1;
    const [characterId, characterName] = custom ? ["custom", "Sorcier personnalisé"] : CHARACTERS[i];
    return {
      i,
      nickname: NAMES[i],
      characterId,
      characterName,
      // Le joueur 3 laisse le Choixpeau décider ; les autres choisissent librement, souvent hors de la maison d'origine.
      house: i === 2 ? "hat" : HOUSES[(i * 3 + 1) % 4],
      customWand: i === 0,
      color: COLORS[i % COLORS.length],
      viaMenu: i === n - 1,
    };
  });
}

async function run(n, browser, report) {
  const errors = [];
  const results = [];
  const watch = (page, who) => {
    page.on("pageerror", (e) => errors.push(`${who}: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() !== "error") return;
      const text = m.text();
      // Bruit attendu : coupures provoquées volontairement par le test.
      if (/ERR_INTERNET_DISCONNECTED|WebSocket|net::ERR|Failed to load resource/.test(text)) return;
      errors.push(`${who} console: ${text}`);
    });
  };
  const check = async (label, fn) => {
    const t0 = Date.now();
    try {
      const detail = await fn();
      results.push({ label, ok: true, ms: Date.now() - t0, detail });
      console.log(`  ✔ ${label}${detail ? ` — ${detail}` : ""}`);
    } catch (e) {
      const where = (e.stack ?? "").split("\n").find((l) => l.includes("lobby.e2e.cjs"))?.trim() ?? "";
      results.push({ label, ok: false, ms: Date.now() - t0, detail: `${e.message.split("\n")[0]} ${where}` });
      console.log(`  ✘ ${label} — ${e.message.split("\n")[0]} ${where}`);
      throw e;
    }
  };
  const shot = async (page, name) => {
    if (!SHOTS) return;
    fs.mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({ path: path.join(SHOTS, `${n}j-${name}.png`) });
  };

  console.log(`\n━━ ${n} joueurs ━━`);
  const staff = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  const host = await staff.newPage();
  watch(host, "hôte");
  await host.goto(`${BASE}/host`);
  await host.getByRole("button", { name: "Créer la salle" }).click();
  await host.waitForURL(/\/host\?room=/);
  const code = new URL(host.url()).searchParams.get("room");
  await host.getByText("Connecté").first().waitFor();
  const display = await staff.newPage();
  watch(display, "télé");
  await display.goto(`${BASE}/display/${code}`);
  await display.getByText("Rejoins le tournoi").waitFor();
  const wizards = () => display.locator("[data-wizard]");
  const wizard = (name) => display.locator(`[data-wizard="${name}"]`);

  let joinPath = `/join/${code}`;
  await check("QR code de la télé : lien d'invitation vers la bonne salle", async () => {
    await display.waitForTimeout(800);
    const panel = display.locator(".parchment").filter({ hasText: "Rejoins le tournoi" });
    const png = PNG.sync.read(await panel.screenshot());
    const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data;
    if (!decoded) throw new Error("QR code illisible");
    const url = new URL(decoded);
    if (url.pathname !== `/join/${code}`) throw new Error(`chemin inattendu ${url.pathname}`);
    if (["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("le QR pointe vers localhost, inutilisable par un téléphone");
    joinPath = url.pathname;
    return decoded;
  });

  // ------------------------------------------------------------- arrivées
  const plan = planFor(n);
  const phones = [];
  await check(`${n} téléphones entrent (QR ou code au menu) et apparaissent en direct`, async () => {
    for (const p of plan) {
      const ctx = await browser.newContext({ ...devices["iPhone 13"] });
      const page = await ctx.newPage();
      watch(page, p.nickname);
      if (p.viaMenu) {
        await page.goto(`${BASE}/`);
        await page.getByRole("button", { name: /Manette/ }).click();
        await page.getByRole("textbox").fill(code.toLowerCase());
        await page.getByRole("button", { name: "Entrer" }).click();
        await page.waitForURL(/\/join\//);
      } else {
        // Même chemin que le QR décodé (le test tourne sur la machine elle-même).
        await page.goto(`${BASE}${joinPath}`);
      }
      await page.getByRole("button", { name: "Ouvrir ta lettre de Poudlard" }).click();
      await page.locator("#nickname").fill(p.nickname);
      await page.getByRole("button", { name: "Entrer à Poudlard" }).click();
      await page.waitForURL(/\/controller\//);
      await page.getByRole("heading", { name: "Qui es-tu ?" }).waitFor();
      await wizard(p.nickname).waitFor({ state: "attached", timeout: 3000 });
      await host.locator("ol li").filter({ hasText: p.nickname }).first().waitFor({ timeout: 3000 });
      phones.push({ ...p, ctx, page });
    }
    const count = await wizards().count();
    if (count !== n) throw new Error(`${count} sorciers sur la télé`);
    await host.getByText(`${n} sur 12 places`).waitFor();
    return `${count} sorciers sur la télé, registre de l'hôte à jour`;
  });

  // ------------------------------------------------------------- création
  await check("création des sorciers : personnage, maison libre ou Choixpeau, baguette, couleur", async () => {
    for (const p of phones) {
      const page = p.page;
      if (p.characterId === "custom") {
        await page.getByRole("button", { name: /Sorcier personnalisé/ }).click();
        await page.getByRole("button", { name: "Continuer" }).first().click();
        await page.getByRole("heading", { name: "Ton apparence" }).waitFor();
        await page.getByRole("button", { name: "Bouclés courts" }).click();
        await page.getByRole("button", { name: "Roux Weasley" }).click();
        await page.getByRole("button", { name: "Valider" }).click();
        await page.getByRole("button", { name: "Continuer" }).first().waitFor();
        await page.getByRole("button", { name: "Continuer" }).first().click();
      } else {
        await page.getByRole("button", { name: p.characterName, exact: true }).click();
        await page.getByText("TOI", { exact: true }).waitFor();
        await page.getByRole("button", { name: "Continuer" }).first().click();
      }
      await page.getByRole("heading", { name: "Ta maison" }).waitFor();
      if (p.house === "hat") {
        await page.getByRole("button", { name: /Le Choixpeau/ }).click();
        await page.getByRole("dialog").getByRole("button", { name: "Continuer" }).click({ timeout: 8000 });
      } else {
        await page.getByRole("button", { name: new RegExp(`^${p.house.name},`) }).click();
        await wizard(p.nickname).and(display.locator(`[data-house="${p.house.id}"]`)).waitFor({ state: "attached", timeout: 3000 });
        await page.getByRole("button", { name: "Continuer" }).click();
      }
      await page.getByRole("heading", { name: "Ta baguette" }).waitFor();
      if (p.customWand) {
        await page.getByRole("button", { name: "Ébène" }).click();
        await page.getByRole("button", { name: /Plume de phénix/ }).click();
        await page.getByRole("slider").fill("340");
        await page.getByRole("button", { name: "Torsadé" }).click();
        await page.getByRole("button", { name: "Choisir cette baguette" }).click();
      } else if ((await page.getByRole("button", { name: "Choisir cette baguette" }).count()) > 0) {
        await page.getByRole("button", { name: "Choisir cette baguette" }).click();
      }
      await page.getByRole("button", { name: "Continuer" }).first().click();
      await page.getByRole("heading", { name: "Ta magie" }).waitFor();
      await page.getByRole("button", { name: p.color }).click();
      await page.getByRole("button", { name: "Continuer" }).click();
      await page.getByRole("heading", { name: /Prêt pour le tournoi/ }).waitFor();
    }
    // La télé montre chaque sorcier avec son personnage et sa maison.
    for (const p of phones) {
      const w = wizard(p.nickname);
      const character = await w.getAttribute("data-character");
      const house = await w.getAttribute("data-house");
      if (character !== p.characterId) throw new Error(`${p.nickname} : personnage ${character} sur la télé`);
      if (p.house !== "hat" && house !== p.house.id) throw new Error(`${p.nickname} : maison ${house} sur la télé`);
      if (p.house === "hat" && !HOUSES.some((h) => h.id === house)) throw new Error(`${p.nickname} : le Choixpeau n'a pas attribué de maison`);
    }
    return "profils identiques sur la télé";
  });

  if (n >= 2) {
    await check("personnage déjà incarné : carte grisée, puis libérée quand son titulaire change", async () => {
      const [a, b] = [phones[0], phones[1]];
      const freeName = CHARACTERS[13][1];
      await b.page.getByRole("button", { name: /^Étape Élève/ }).click();
      await b.page.getByRole("button", { name: `${a.characterName}, déjà incarné par ${a.nickname}` }).waitFor();
      // A change de personnage : la carte se libère aussitôt chez B.
      await a.page.getByRole("button", { name: /^Étape Élève/ }).click();
      await a.page.getByRole("button", { name: freeName, exact: true }).click();
      await b.page.getByRole("button", { name: a.characterName, exact: true }).waitFor({ timeout: 3000 });
      await wizard(a.nickname).and(display.locator(`[data-character="${CHARACTERS[13][0]}"]`)).waitFor({ state: "attached", timeout: 3000 });
      // Retour au personnage d'origine pour la suite.
      await a.page.getByRole("button", { name: a.characterName, exact: true }).click();
      await wizard(a.nickname).and(display.locator(`[data-character="${a.characterId}"]`)).waitFor({ state: "attached", timeout: 3000 });
      await b.page.getByRole("button", { name: /^Étape Prêt/ }).click();
      await a.page.getByRole("button", { name: /^Étape Prêt/ }).click();
      return `${a.characterName} rendu disponible puis repris`;
    });
  }

  const latencies = { profile: [], spell: [] };
  await check("changement de maison répercuté sur la télé et l'hôte (latence mesurée)", async () => {
    const p = phones[phones.length - 1];
    await display.evaluate(() => {
      window.__log = [];
      new MutationObserver((ms) => {
        for (const m of ms) window.__log.push({ who: m.target.dataset.wizard, attr: m.attributeName, v: m.target.getAttribute(m.attributeName), t: Date.now() });
      }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["data-house", "data-lumos"] });
    });
    await p.page.evaluate(() => document.addEventListener("click", () => (window.__tap = Date.now()), true));
    await p.page.getByRole("button", { name: /^Étape Maison/ }).click();
    const startId = await wizard(p.nickname).getAttribute("data-house");
    const original = HOUSES.find((h) => h.id === startId);
    const others = HOUSES.filter((h) => h.id !== startId);
    for (const target of [others[0], others[1], original]) {
      await p.page.getByRole("button", { name: new RegExp(`^${target.name},`) }).click();
      const tap = await p.page.evaluate(() => window.__tap);
      await display.waitForFunction(
        ([who, id, since]) => window.__log.some((e) => e.who === who && e.attr === "data-house" && e.v === id && e.t >= since),
        [p.nickname, target.id, tap],
        { timeout: 3000 },
      );
      const seen = await display.evaluate(([who, id]) => window.__log.filter((e) => e.who === who && e.v === id).at(-1).t, [p.nickname, target.id]);
      latencies.profile.push(seen - tap);
      await host.getByText(new RegExp(`${target.name}`)).first().waitFor();
    }
    await p.page.getByRole("button", { name: /^Étape Prêt/ }).click();
    return `télé à jour en ${latencies.profile.join(" / ")} ms après le toucher`;
  });

  // ------------------------------------------------------------- prêts et lancement
  await check("« Lancer » bloqué tant qu'un sorcier n'est pas prêt, puis tout le monde prêt", async () => {
    for (const [k, p] of phones.entries()) {
      if (k === phones.length - 1 && !(await host.getByRole("button", { name: "Lancer le tournoi" }).isDisabled())) {
        throw new Error("le bouton Lancer est actif alors qu'un joueur n'est pas prêt");
      }
      await p.page.getByRole("button", { name: /Je suis\s*prêt/ }).click();
      await p.page.getByText("Tu es dans la Grande Salle !").waitFor();
    }
    await display.locator('[data-wizard][data-ready="0"]').first().waitFor({ state: "detached", timeout: 3000 }).catch(() => undefined);
    if ((await display.locator('[data-wizard][data-ready="1"]').count()) !== n) throw new Error("tous les sorciers ne sont pas prêts sur la télé");
    await host.getByRole("button", { name: "Lancer le tournoi" }).and(host.locator(":enabled")).waitFor({ timeout: 3000 });
    return "bouton actif seulement quand les " + n + " sont prêts";
  });

  await check("Lumos : latence téléphone → serveur → télé", async () => {
    const sample = phones.slice(0, Math.min(3, n));
    for (const p of sample) {
      await p.page.evaluate(() => document.addEventListener("pointerdown", () => (window.__tap = Date.now()), true));
      for (let k = 0; k < 4; k++) {
        const before = await wizard(p.nickname).getAttribute("data-lumos");
        await p.page.getByRole("button", { name: /^Lumos/ }).dispatchEvent("pointerdown", { pointerId: 1, isPrimary: true, bubbles: true });
        const tap = await p.page.evaluate(() => window.__tap);
        const want = before === "1" ? "0" : "1";
        await display.waitForFunction(
          ([who, v, since]) => window.__log.some((e) => e.who === who && e.attr === "data-lumos" && e.v === v && e.t >= since),
          [p.nickname, want, tap],
          { timeout: 3000 },
        );
        const seen = await display.evaluate(([who, v]) => window.__log.filter((e) => e.who === who && e.attr === "data-lumos" && e.v === v).at(-1).t, [p.nickname, want]);
        latencies.spell.push(seen - tap);
        await sleep(700); // temps de recharge de Lumos
      }
    }
    return `médiane ${median(latencies.spell)} ms, max ${Math.max(...latencies.spell)} ms sur ${latencies.spell.length} sorts`;
  });

  await check("multi-touch : le joystick et un sort en même temps", async () => {
    const p = phones[0];
    const page = p.page;
    const zone = await page.getByRole("application").boundingBox();
    const leviosa = await page.getByRole("button", { name: /^Wingardium/ }).boundingBox();
    const xBefore = await wizard(p.nickname).evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
    const cdp = await page.context().newCDPSession(page);
    const j = { x: zone.x + zone.width / 2, y: zone.y + zone.height / 2, id: 1 };
    const b = { x: leviosa.x + leviosa.width / 2, y: leviosa.y + leviosa.height / 2, id: 2 };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [j] });
    for (let k = 1; k <= 5; k++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...j, x: j.x + k * 14 }] });
    // Deuxième doigt sur Wingardium Leviosa, pendant que le premier tient le joystick.
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...j, x: j.x + 70 }, b] });
    // touchEnd liste le doigt qui se lève : celui du sort ; le pouce reste sur le joystick.
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [b] });
    await sleep(900);
    const xDuring = await wizard(p.nickname).evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [{ ...j, x: j.x + 70 }] });
    await display.getByText("Wingardium Leviosa !").first().waitFor({ timeout: 2000 }).catch(async () => {
      throw new Error("le sort lancé avec le second doigt n'est pas arrivé");
    });
    if (!(xDuring > xBefore + 10)) throw new Error(`le sorcier n'a pas avancé (${Math.round(xBefore)} → ${Math.round(xDuring)})`);
    await sleep(400);
    const xAfter = await wizard(p.nickname).evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
    await sleep(500);
    const xStill = await wizard(p.nickname).evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
    if (Math.abs(xStill - xAfter) > 2) throw new Error("le sorcier continue d'avancer après le relâchement");
    return `déplacement de ${Math.round(xDuring - xBefore)} px pendant le sort, arrêt au relâchement`;
  });

  // ------------------------------------------------------------- reconnexions
  await check("reconnexion : page rechargée", async () => {
    const p = phones[Math.min(1, n - 1)];
    await p.page.reload();
    await p.page.getByText("Tu es dans la Grande Salle !").waitFor({ timeout: 8000 });
    if ((await wizards().count()) !== n) throw new Error("nombre de sorciers changé");
    await wizard(p.nickname).and(display.locator('[data-connected="1"]')).waitFor({ state: "attached" });
    return "même sorcier, profil intact";
  });

  await check("reconnexion : réseau coupé puis rétabli", async () => {
    const p = phones[n - 1];
    await p.ctx.setOffline(true);
    await p.page.evaluate(() => window.dispatchEvent(new Event("offline")));
    const dropped = await wizard(p.nickname)
      .and(display.locator('[data-connected="0"]'))
      .waitFor({ state: "attached", timeout: 12000 })
      .then(() => true)
      .catch(() => false);
    await p.ctx.setOffline(false);
    await wizard(p.nickname).and(display.locator('[data-connected="1"]')).waitFor({ state: "attached", timeout: 20000 });
    await p.page.getByText("Connecté").first().waitFor({ timeout: 10000 });
    if ((await wizards().count()) !== n) throw new Error("nombre de sorciers changé");
    return dropped ? "coupure vue par la télé, retour automatique" : "retour automatique (coupure trop brève pour être signalée)";
  });

  await check("reconnexion : onglet fermé puis rouvert", async () => {
    const p = phones[0];
    await p.page.close();
    await sleep(1500);
    p.page = await p.ctx.newPage();
    watch(p.page, p.nickname);
    await p.page.goto(`${BASE}/controller/${code}`);
    await p.page.getByText("Tu es dans la Grande Salle !").waitFor({ timeout: 8000 });
    await wizard(p.nickname).and(display.locator('[data-connected="1"][data-ready="1"]')).waitFor({ state: "attached", timeout: 5000 });
    if ((await wizards().count()) !== n) throw new Error("nombre de sorciers changé");
    return "le joueur retrouve sa place et son sorcier";
  });

  await shot(display, "tele-salon");
  await shot(host, "hote");
  await shot(phones[0].page, "manette-portrait");
  await phones[0].page.setViewportSize({ width: 844, height: 390 });
  await sleep(300);
  await shot(phones[0].page, "manette-paysage");
  await phones[0].page.setViewportSize({ width: 390, height: 664 });

  // ------------------------------------------------------------- lancement
  await check("seul l'hôte lance ; aucun bouton de lancement sur les téléphones", async () => {
    for (const p of phones) {
      if ((await p.page.getByRole("button", { name: /Lancer/ }).count()) > 0) throw new Error(`${p.nickname} voit un bouton Lancer`);
    }
    await host.getByRole("button", { name: "Lancer le tournoi" }).click();
    await display.getByText("Bienvenue à Poudlard").waitFor({ timeout: 5000 });
    await Promise.all(phones.map((p) => p.page.getByText(/La cérémonie commence|Place à|C'est ta maison/).first().waitFor({ timeout: 5000 })));
    return `cérémonie visible sur la télé et les ${n} téléphones`;
  });

  await check("tournoi lancé : un nouveau joueur ne peut plus entrer", async () => {
    const ctx = await browser.newContext({ ...devices["iPhone 13"] });
    const page = await ctx.newPage();
    await page.goto(`${BASE}${joinPath}`);
    await page.getByText("Le tournoi a déjà commencé.").waitFor({ timeout: 5000 });
    await ctx.close();
    return "« Le tournoi a déjà commencé. »";
  });

  await check("décompte identique sur tous les téléphones (horloge serveur)", async () => {
    await phones[0].page.getByText(/Étape suivante dans/).waitFor({ timeout: 10000 });
    const values = await Promise.all(
      phones.map((p) =>
        p.page
          .getByText(/Étape suivante dans \d+ s/)
          .textContent({ timeout: 3000 })
          .then((t) => Number(/(\d+) s/.exec(t)[1]))
          .catch(() => null),
      ),
    );
    const read = values.filter((v) => v !== null);
    if (read.length < n) throw new Error(`décompte absent sur ${n - read.length} téléphone(s)`);
    const spread = Math.max(...read) - Math.min(...read);
    if (spread > 1) throw new Error(`écart de ${spread} s entre téléphones : ${read.join(", ")}`);
    return `valeurs lues : ${[...new Set(read)].join(" / ")} s`;
  });

  await check("téléphone rechargé pendant la cérémonie : retour direct dans la cérémonie", async () => {
    const p = phones[0];
    await p.page.reload();
    await p.page.getByText(/La cérémonie commence|Place à|C'est ta maison|Que le tournoi|Les épreuves/).first().waitFor({ timeout: 8000 });
    return "ok";
  });

  await shot(display, "tele-ceremonie");

  await check("arrêt par l'hôte : retour au salon, entrées rouvertes, exclusion", async () => {
    host.once("dialog", (d) => d.accept());
    await host.getByRole("button", { name: "Arrêter le tournoi" }).click();
    await display.getByText("Rejoins le tournoi").waitFor({ timeout: 5000 });
    await Promise.all(phones.map((p) => p.page.getByText("Tu es dans la Grande Salle !").waitFor({ timeout: 5000 })));
    const victim = phones[n - 1];
    host.once("dialog", (d) => d.accept());
    await host.getByRole("button", { name: `Retirer ${victim.nickname}` }).click();
    await wizard(victim.nickname).waitFor({ state: "detached", timeout: 3000 });
    await victim.page.getByText(/retiré/).first().waitFor({ timeout: 5000 });
    if ((await wizards().count()) !== n - 1) throw new Error("le joueur exclu est encore affiché");
    return `${victim.nickname} exclu, ${n - 1} sorciers restants`;
  });

  if (errors.length) {
    results.push({ label: "aucune erreur dans les consoles", ok: false, detail: errors.slice(0, 5).join(" | ") });
    console.log(`  ✘ erreurs de console : ${errors.slice(0, 5).join(" | ")}`);
  } else {
    results.push({ label: "aucune erreur dans les consoles", ok: true });
    console.log("  ✔ aucune erreur dans les consoles");
  }
  report.push({ players: n, latencies, results });
  await Promise.all([staff.close(), ...phones.map((p) => p.ctx.close())]);
}

(async () => {
  const browser = await chromium.launch();
  const report = [];
  let failed = false;
  for (const n of COUNTS) {
    try {
      await run(n, browser, report);
    } catch {
      failed = true;
    }
  }
  await browser.close();
  if (process.env.E2E_REPORT) fs.writeFileSync(process.env.E2E_REPORT, JSON.stringify(report, null, 2));
  failed ||= report.some((r) => r.results.some((x) => !x.ok));
  console.log(failed ? "\nÉCHEC" : "\nTOUT EST PASSÉ");
  process.exit(failed ? 1 : 0);
})();
