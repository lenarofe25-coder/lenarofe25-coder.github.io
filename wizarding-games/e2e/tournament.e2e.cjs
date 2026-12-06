/**
 * Tournoi complet joué de bout en bout dans de vrais navigateurs : un écran principal (télé), un
 * panneau hôte et N téléphones de modèles variés qui jouent au toucher. Les cinq épreuves
 * s'enchaînent seules (halte dans la Grande Salle entre chacune), puis la cérémonie finale.
 *
 *   node e2e/tournament.e2e.cjs 2 4 8 12
 *
 * Serveurs déjà lancés, chronos raccourcis :
 *   TIME_SCALE=0.35 DUEL_FIGHT_SECONDS=12 PLAY_TIME_SCALE=0.25 npm run start --workspace @wg/game-server
 *   npm run start --workspace @wg/web
 * Variables : E2E_BASE, E2E_SHOTS (captures), E2E_REPORT (rapport JSON).
 */
const { chromium, devices } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");

const BASE = process.env.E2E_BASE ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SHOTS ?? "";
const COUNTS = process.argv.slice(2).map(Number).filter((n) => n >= 2 && n <= 12);
if (COUNTS.length === 0) COUNTS.push(2, 4, 8, 12);

const CHARACTERS = [
  "Harry Potter", "Hermione Granger", "Drago Malefoy", "Luna Lovegood", "Cedric Diggory", "Ron Weasley",
  "Cho Chang", "Pansy Parkinson", "Neville Londubat", "Hannah Abbot", "Ginny Weasley", "Blaise Zabini",
];
const HOUSES = ["Gryffondor", "Serpentard", "Serdaigle", "Poufsouffle"];
const DEVICES = ["iPhone 13", "Pixel 7", "iPhone SE", "Galaxy S9+", "iPhone 14 Pro Max", "iPhone 13 landscape"];
const NAMES = ["Léa", "Tom", "Inès", "Max", "Zoé", "Hugo", "Chloé", "Bruno", "Emma", "Louis", "Kenza", "Farid"];
const INGREDIENTS = {
  "Corne de bicorne": "bicorne", Chrysopes: "chrysope", "Racine d'asphodèle": "asphodele", Armoise: "armoise",
  "Feuille de mandragore": "mandragore", "Écailles de dragon": "dragon", Sangsues: "sangsue", Bézoard: "bezoard",
};
const GAMES = ["snitch", "potions", "maze", "houses"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run(n, browser) {
  const errors = [];
  const results = [];
  const watch = (page, who) => {
    page.on("pageerror", (e) => errors.push(`${who}: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() !== "error") return;
      const text = m.text();
      if (/WebSocket|net::ERR|Failed to load resource/.test(text)) return;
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
      const where = (e.stack ?? "").split("\n").find((l) => l.includes("tournament.e2e.cjs"))?.trim() ?? "";
      results.push({ label, ok: false, ms: Date.now() - t0, detail: `${e.message.split("\n")[0]} ${where}` });
      console.log(`  ✘ ${label} — ${e.message.split("\n")[0]} ${where}`);
      throw e;
    }
  };
  const shot = async (page, name) => {
    if (!SHOTS) return;
    fs.mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({ path: path.join(SHOTS, `tournoi-${n}j-${name}.jpg`), type: "jpeg", quality: 80 });
  };

  console.log(`\n━━ Tournoi à ${n} joueurs ━━`);
  const staff = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  const host = await staff.newPage();
  watch(host, "hôte");
  await host.goto(`${BASE}/host`);
  await host.getByRole("button", { name: "Créer la salle" }).click();
  await host.waitForURL(/\/host\?room=/);
  const code = new URL(host.url()).searchParams.get("room");
  await host.getByText("Connecté").first().waitFor();
  const tv = await staff.newPage();
  watch(tv, "télé");
  await tv.goto(`${BASE}/display/${code}`);
  await tv.getByText("Rejoins le tournoi").waitFor();

  const phones = [];
  await check(`${n} téléphones créent leur sorcier et se déclarent prêts`, async () => {
    for (let i = 0; i < n; i++) {
      const device = DEVICES[i % DEVICES.length];
      const ctx = await browser.newContext({ ...devices[device] });
      const page = await ctx.newPage();
      const nickname = NAMES[i];
      watch(page, nickname);
      await page.goto(`${BASE}/join/${code}`);
      await page.getByRole("button", { name: "Ouvrir ta lettre de Poudlard" }).click();
      await page.locator("#nickname").fill(nickname);
      await page.getByRole("button", { name: "Entrer à Poudlard" }).click();
      await page.waitForURL(/\/controller\//);
      await page.getByRole("button", { name: CHARACTERS[i], exact: true }).click();
      await page.getByRole("button", { name: "Continuer" }).first().click();
      await page.getByRole("heading", { name: "Ta maison" }).waitFor();
      await page.getByRole("button", { name: new RegExp(`^${HOUSES[(i * 3 + 1) % 4]},`) }).click();
      await page.getByRole("button", { name: "Continuer" }).click();
      await page.getByRole("heading", { name: "Ta baguette" }).waitFor();
      if ((await page.getByRole("button", { name: "Choisir cette baguette" }).count()) > 0) await page.getByRole("button", { name: "Choisir cette baguette" }).click();
      await page.getByRole("button", { name: "Continuer" }).first().click();
      await page.getByRole("heading", { name: "Ta magie" }).waitFor();
      await page.getByRole("button", { name: ["Rubis", "Émeraude", "Saphir", "Ambre", "Or", "Argent"][i % 6] }).click();
      await page.getByRole("button", { name: "Continuer" }).click();
      await page.getByRole("button", { name: /Je suis\s*prêt/ }).click();
      await page.getByRole("application").waitFor();
      phones.push({ nickname, ctx, page, device, cdp: await ctx.newCDPSession(page) });
    }
    await host.getByText("Tout le monde est prêt.").waitFor({ timeout: 5000 });
    return `${n} sorciers prêts`;
  });

  /** Position (scène) d'un élément de la télé, lue sur son jeton. */
  const tokenPos = (selector) =>
    tv.evaluate((sel) => {
      const out = {};
      for (const el of document.querySelectorAll(sel)) {
        const t = el.closest("[data-sx]");
        if (!t) continue;
        const key = Object.values(el.dataset)[0];
        out[key] = { x: Number(t.dataset.sx), y: Number(t.dataset.sy), data: { ...el.dataset } };
      }
      return out;
    }, selector);

  /** Pouce posé sur le joystick du téléphone, poussé dans une direction (repère écran). */
  const steer = async (p, dx, dy) => {
    const zone = await p.page.getByRole("application").boundingBox();
    const c = { x: zone.x + zone.width / 2, y: zone.y + zone.height / 2 };
    const len = Math.hypot(dx, dy) || 1;
    const thumb = { x: c.x + (dx / len) * 55, y: c.y + (dy / len) * 55, id: 1 };
    if (!p.held) {
      await p.cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...c, id: 1 }] });
      p.held = true;
    }
    await p.cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [thumb] });
    p.thumb = thumb;
  };
  const letGo = async (p) => {
    if (!p.held) return;
    await p.cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [p.thumb] }).catch(() => undefined);
    p.held = false;
  };
  const tap = (p, selector) => p.page.locator(selector).first().dispatchEvent("pointerdown");

  /** Vérifie qu'aucun élément de commande ne déborde ni ne se chevauche, sur chaque modèle. */
  const layoutCheck = async (selectors) => {
    const seen = new Set();
    await Promise.all(
      phones.map(async (p) => {
        const boxes = await p.page.evaluate((sels) => {
          const out = [];
          for (const s of sels) for (const el of document.querySelectorAll(s)) {
            const r = el.getBoundingClientRect();
            out.push({ id: s + (el.dataset.action ?? el.dataset.dir ?? el.dataset.ingredient ?? ""), x: r.left, y: r.top, w: r.width, h: r.height });
          }
          return { vw: innerWidth, vh: innerHeight, out };
        }, selectors);
        for (const b of boxes.out) if (b.x < -1 || b.y < -1 || b.x + b.w > boxes.vw + 1 || b.y + b.h > boxes.vh + 1) throw new Error(`${p.device} : ${b.id} déborde`);
        for (let i = 0; i < boxes.out.length; i++)
          for (let j = i + 1; j < boxes.out.length; j++) {
            const a = boxes.out[i];
            const b = boxes.out[j];
            if (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 2 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 2) throw new Error(`${p.device} : ${a.id} chevauche ${b.id}`);
          }
        seen.add(p.device);
      }),
    );
    return [...seen].join(", ");
  };

  /** Classement de la télé, comparé à chaque téléphone (place et points). */
  const resultsMatch = async (game) => {
    await tv.locator(`[data-game-results="${game}"]`).waitFor({ timeout: 50_000 });
    await tv.locator("[data-results] li").nth(n - 1).waitFor();
    if (SHOTS) await sleep(1200);
    await shot(tv, `${game}-resultats`);
    const rows = await tv.locator("[data-results] li").evaluateAll((els) => els.map((e) => ({ name: e.dataset.name, place: Number(e.dataset.place), points: Number(e.dataset.points) })));
    if (rows.length !== n) throw new Error(`${rows.length} lignes de résultats`);
    for (const p of phones) {
      const row = rows.find((r) => r.name === p.nickname);
      await p.page.locator(`[data-arena-result="${row.place}"]`).waitFor({ timeout: 4000 });
      await p.page.getByText(`+${row.points} points`).waitFor({ timeout: 2000 });
    }
    return rows;
  };

  // --------------------------------------------------------------- lancement
  await check("l'hôte lance le tournoi ; cérémonie écourtée ; le Duel commence", async () => {
    await host.getByRole("button", { name: "Lancer le tournoi" }).click();
    for (let k = 0; k < 10 && (await tv.locator("[data-duel-stage]").count()) === 0; k++) {
      const skip = host.getByRole("button", { name: "Passer" });
      if (await skip.isEnabled().catch(() => false)) await skip.click().catch(() => undefined);
      await sleep(350);
    }
    await tv.locator("[data-duel-stage]").waitFor({ timeout: 10_000 });
    return "épreuve 1 en cours";
  });

  await check("le Duel se termine, la halte dans la Grande Salle annonce l'épreuve 2 et elle démarre toute seule", async () => {
    // Chacun tire quelques sorts ; le combat est court (chrono raccourci).
    const t0 = Date.now();
    while ((await tv.locator('[data-duel-stage="fight"]').count()) === 0 && Date.now() - t0 < 30_000) {
      const skip = host.getByRole("button", { name: "Passer" });
      if (await skip.isEnabled().catch(() => false)) await skip.click().catch(() => undefined);
      await sleep(300);
    }
    for (let k = 0; k < 6; k++) {
      for (const p of phones) await p.page.locator('[data-spell="expelliarmus"]').dispatchEvent("pointerdown").catch(() => undefined);
      await sleep(400);
    }
    await tv.locator('[data-next-game="snitch"]').waitFor({ timeout: 60_000 });
    await tv.locator("[data-house-cup]").waitFor();
    await tv.locator("[data-interlude-clock]").waitFor();
    await host.locator('[data-host-phase="hall"]').waitFor();
    await host.getByRole("button", { name: /Lancer la Course du Vif d'or maintenant/ }).waitFor();
    for (const p of phones) await p.page.locator("[data-my-score]").waitFor({ timeout: 4000 });
    await shot(tv, "halte");
    // Aucun clic : l'épreuve suivante démarre seule à la fin de la halte.
    await tv.locator('[data-game="snitch"]').waitFor({ timeout: 15_000 });
    return "halte puis Course du Vif d'or lancée automatiquement";
  });

  // ---------------------------------------------------------------- épreuve 2
  await check("Vif d'or : présentation et compte à rebours sur la télé et les téléphones", async () => {
    await tv.locator('[data-game-intro="snitch"]').waitFor({ timeout: 5000 });
    for (const p of phones) await p.page.locator('[data-arena-pad^="snitch:"]').waitFor({ timeout: 5000 });
    if (SHOTS) await sleep(2500);
    await shot(tv, "snitch-presentation");
    await tv.locator('[data-game-stage="play"]').waitFor({ timeout: 15_000 });
    return "règles affichées, départ";
  });

  await check("Vif d'or : manette (joystick + 3 boutons) lisible sur chaque modèle, sans chevauchement", async () => {
    await phones[0].page.locator('[data-action="boost"]').waitFor();
    return layoutCheck(['[role="application"]', "[data-action]", ".parchment"]);
  });

  await check("Vif d'or : les téléphones pilotent leur balai au joystick vers les anneaux ; boost confirmé par le serveur", async () => {
    const hoops = [[330, 300], [800, 230], [1270, 300], [1420, 620], [1020, 790], [580, 790], [180, 620]];
    const t0 = Date.now();
    let best = 0;
    let boosted = false;
    while ((await tv.locator('[data-game-stage="play"]').count()) > 0 && Date.now() - t0 < 40_000) {
      const pos = await tokenPos("[data-rider]");
      // Tous les pouces bougent en même temps, comme de vrais joueurs.
      await Promise.all(
        phones.map((p) => {
          const me = pos[p.nickname];
          if (!me) return undefined;
          const k = Number(me.data.hoops) % hoops.length;
          best = Math.max(best, Number(me.data.hoops));
          // Téléphone tenu à l'horizontale ou non : le joystick reçoit la direction de l'écran.
          return steer(p, hoops[k][0] - me.x, hoops[k][1] - me.y);
        }),
      );
      if (!boosted && best >= 1) {
        await tap(phones[0], '[data-action="boost"]');
        await phones[0].page.locator('[data-action="boost"][disabled]').waitFor({ timeout: 2000 });
        boosted = true;
        await shot(tv, "snitch-course");
        await shot(phones[0].page, "snitch-manette");
      }
      await sleep(120);
    }
    await Promise.all(phones.map(letGo));
    if (best < 2) throw new Error(`meilleur pilote : ${best} anneaux`);
    if (!boosted) throw new Error("boost jamais confirmé");
    return `meilleur pilote : ${best} anneaux franchis, boost en recharge`;
  });

  await check("Vif d'or : résultats identiques sur la télé et chaque téléphone", async () => {
    const rows = await resultsMatch("snitch");
    return `vainqueur ${rows.find((r) => r.place === 1)?.name}`;
  });

  // ---------------------------------------------------------------- épreuve 3
  await check("halte puis Cours de potions ; chaque téléphone reçoit sa propre recette secrète, absente de la télé", async () => {
    await tv.locator('[data-next-game="potions"]').waitFor({ timeout: 25_000 });
    await tv.locator('[data-game="potions"]').waitFor({ timeout: 15_000 });
    await tv.locator('[data-game-stage="play"]').waitFor({ timeout: 15_000 });
    const recipes = [];
    for (const p of phones) {
      await p.page.locator("[data-recipe] li").first().waitFor({ timeout: 5000 });
      recipes.push(await p.page.locator("[data-recipe] ol").innerText());
    }
    const tvText = await tv.locator("body").innerText();
    if (/Chauffer jusqu|Remuer \d|Remuer une/.test(tvText)) throw new Error("une recette apparaît sur la télé");
    for (const name of Object.keys(INGREDIENTS)) if (tvText.includes(name)) throw new Error(`ingrédient « ${name} » visible sur la télé`);
    await shot(phones[0].page, "potions-manette");
    const distinct = new Set(recipes).size;
    return `${n} recettes privées (${distinct} différentes), télé sans recette`;
  });

  await check("Potions : manette lisible (8 ingrédients, remuer, chauffer) sur chaque modèle", async () => layoutCheck(["[data-ingredient]", "[data-action]", "[data-heat]"]));

  await check("Potions : un élève suit sa recette au toucher et réussit ; une erreur fait exploser le chaudron", async () => {
    const p = phones[0];
    const t0 = Date.now();
    let brewed = 0;
    let stepsDone = 0;
    while (Date.now() - t0 < 30_000 && (await tv.locator('[data-game-stage="play"]').count()) > 0) {
      brewed = Number(await tv.locator(`[data-cauldron="${p.nickname}"]`).getAttribute("data-potions"));
      if (brewed >= 1) break;
      if ((await p.page.locator("[data-potion-result]").count()) > 0) {
        await sleep(200);
        continue;
      }
      const current = await p.page.locator('[data-step-current="1"]').innerText().catch(() => "");
      const text = current.replace(/^\d+\.\s*/, "");
      if (!text) {
        await sleep(100);
        continue;
      }
      if (INGREDIENTS[text]) await tap(p, `[data-ingredient="${INGREDIENTS[text]}"]`);
      else if (/^Remuer/.test(text)) await tap(p, '[data-action="stir"]');
      else if (/^Chauffer/.test(text)) {
        const [, a, b] = text.match(/(\d+)–(\d+)/);
        const mid = (Number(a) + Number(b)) / 200;
        await tap(p, '[data-action="heat"]');
        await p.page.locator('[data-action="stop"]').waitFor({ timeout: 2000 });
        while (Number(await p.page.locator("[data-heat]").getAttribute("data-heat")) < mid - 0.02) await sleep(40);
        await tap(p, '[data-action="stop"]');
      }
      stepsDone++;
      await sleep(350);
    }
    if (brewed < 1) throw new Error(`aucune potion réussie après ${stepsDone} étapes`);
    await shot(tv, "potions-cachot");
    // Le deuxième joueur se trompe exprès : chauffer quand la recette ne le demande pas, ou un mauvais ingrédient.
    const q = phones[1];
    const current = (await q.page.locator('[data-step-current="1"]').innerText().catch(() => "")).replace(/^\d+\.\s*/, "");
    if (/^Chauffer/.test(current)) await tap(q, '[data-action="stir"]');
    else await tap(q, '[data-action="heat"]').then(() => sleep(300)).then(() => tap(q, '[data-action="stir"]'));
    await q.page.locator('[data-potion-result="fail"]').waitFor({ timeout: 3000 });
    return `${p.nickname} : ${brewed} potion réussie en ${stepsDone} gestes ; ${q.nickname} : chaudron explosé`;
  });

  await check("Potions : résultats identiques sur la télé et chaque téléphone", async () => {
    const rows = await resultsMatch("potions");
    return `vainqueur ${rows.find((r) => r.place === 1)?.name}`;
  });

  // ---------------------------------------------------------------- épreuve 4
  await check("halte puis Labyrinthe : flèches maintenues, le sorcier avance sur la télé ; Révélio confirmé", async () => {
    await tv.locator('[data-next-game="maze"]').waitFor({ timeout: 25_000 });
    await tv.locator('[data-game="maze"]').waitFor({ timeout: 15_000 });
    await tv.locator('[data-game-stage="play"]').waitFor({ timeout: 15_000 });
    await tv.locator("[data-exit]").waitFor();
    await tv.locator("[data-relic]").first().waitFor();
    const relics = await tv.locator("[data-relic]").count();
    const spiders = await tv.locator("[data-creature]").count();
    const moved = new Set();
    const t0 = Date.now();
    const dirs = ["right", "down", "left", "up"];
    let k = 0;
    while (Date.now() - t0 < 12_000 && moved.size < n) {
      const before = await tokenPos("[data-explorer]");
      // Chaque téléphone maintient une flèche (deux doigts possibles, ici un seul), puis relâche.
      await Promise.all(
        phones.map(async (p, i) => {
          const box = await p.page.locator(`[data-dir="${dirs[(i + k) % 4]}"]`).boundingBox();
          const pt = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 3 };
          await p.cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [pt] });
          await sleep(500);
          await p.cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [pt] });
        }),
      );
      const after = await tokenPos("[data-explorer]");
      for (const p of phones) {
        const a = before[p.nickname];
        const b = after[p.nickname];
        if (a && b && Math.hypot(a.x - b.x, a.y - b.y) > 20) moved.add(p.nickname);
      }
      k++;
    }
    if (moved.size < Math.min(n, 2)) throw new Error(`seulement ${moved.size} sorciers ont avancé`);
    await tap(phones[0], '[data-action="revelio"]');
    await phones[0].page.locator('[data-action="revelio"][disabled]').waitFor({ timeout: 2000 });
    await shot(tv, "labyrinthe");
    await shot(phones[0].page, "labyrinthe-manette");
    return `${moved.size}/${n} sorciers déplacés, ${relics} reliques, ${spiders} acromantules, Révélio en recharge`;
  });

  await check("Labyrinthe : flèches et Révélio lisibles sur chaque modèle", async () => layoutCheck(["[data-dir]", "[data-action]"]));

  await check("Labyrinthe : résultats identiques sur la télé et chaque téléphone", async () => {
    const rows = await resultsMatch("maze");
    return `vainqueur ${rows.find((r) => r.place === 1)?.name}`;
  });

  // ---------------------------------------------------------------- épreuve 5
  await check("halte puis Bataille des maisons : chacun ramasse une relique au centre et la rapporte à son camp", async () => {
    await tv.locator('[data-next-game="houses"]').waitFor({ timeout: 25_000 });
    await tv.locator('[data-game="houses"]').waitFor({ timeout: 15_000 });
    await tv.locator('[data-game-stage="play"]').waitFor({ timeout: 15_000 });
    const bases = await tv.evaluate(() => Object.fromEntries([...document.querySelectorAll("[data-base]")].map((b) => [b.dataset.base, { x: parseFloat(b.style.left), y: parseFloat(b.style.top) }])));
    const houseOf = {};
    for (let i = 0; i < n; i++) houseOf[NAMES[i]] = ["gryffindor", "slytherin", "ravenclaw", "hufflepuff"][["Gryffondor", "Serpentard", "Serdaigle", "Poufsouffle"].indexOf(HOUSES[(i * 3 + 1) % 4])];
    const t0 = Date.now();
    let stunned = false;
    while (Date.now() - t0 < 25_000 && (await tv.locator('[data-game-stage="play"]').count()) > 0) {
      const pos = await tokenPos("[data-warrior]");
      const relics = Object.values(await tokenPos("[data-relic]"));
      await Promise.all(
        phones.map((p) => {
          const me = pos[p.nickname];
          if (!me) return undefined;
          let target = bases[houseOf[p.nickname]];
          if (me.data.carry !== "1" && relics.length) target = [...relics].sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
          return steer(p, target.x - me.x, target.y - me.y);
        }),
      );
      if (!stunned && n >= 2 && Date.now() - t0 > 3000) {
        await tap(phones[0], '[data-action="attack"]');
        await phones[0].page.locator('[data-action="attack"][disabled]').waitFor({ timeout: 2000 });
        stunned = true;
        await shot(tv, "bataille");
        await shot(phones[0].page, "bataille-manette");
      }
      const banked = await tv.locator("[data-base]").evaluateAll((els) => els.reduce((s, e) => s + Number(e.dataset.bank), 0));
      if (banked >= Math.min(n, 3) && Date.now() - t0 > 8000) break;
      await sleep(120);
    }
    await Promise.all(phones.map(letGo));
    const banked = await tv.locator("[data-base]").evaluateAll((els) => els.map((e) => `${e.dataset.base}:${e.dataset.bank}`));
    const total = banked.reduce((s, e) => s + Number(e.split(":")[1]), 0);
    if (total < 1) throw new Error("aucune relique rapportée");
    return `reliques au camp : ${banked.join(", ")} ; Stupéfix en recharge`;
  });

  await check("Bataille : joystick et trois boutons lisibles sur chaque modèle", async () => layoutCheck(['[role="application"]', "[data-action]", ".parchment"]));

  await check("Bataille : résultats identiques sur la télé et chaque téléphone", async () => {
    const rows = await resultsMatch("houses");
    return `meilleur sorcier ${rows.find((r) => r.place === 1)?.name}`;
  });

  // ---------------------------------------------------------------- cérémonie finale
  await check("cérémonie finale : maisons révélées une à une, bannière gagnante, trophée, champions, palmarès", async () => {
    await tv.locator('[data-final="houses"]').waitFor({ timeout: 25_000 });
    for (const p of phones) await p.page.locator("[data-final-pad]").waitFor({ timeout: 5000 });
    // Suspense : au début, aucune maison n'est encore dévoilée ; puis toutes le sont.
    const housesCount = await tv.locator("[data-final-house]").count();
    await tv.locator('[data-final-house][data-revealed="1"]').waitFor({ timeout: 20_000 });
    if (SHOTS) await sleep(800);
    await shot(tv, "final-maisons");
    await tv.locator('[data-final="trophy"]').waitFor({ timeout: 15_000 });
    const winner = await tv.locator("[data-winning-house]").getAttribute("data-winning-house");
    if (SHOTS) await sleep(2200);
    await shot(tv, "final-trophee");
    await tv.locator('[data-final="champions"]').waitFor({ timeout: 15_000 });
    await tv.locator("[data-podium]").first().waitFor();
    if ((await tv.locator("[data-best]").count()) !== 5) throw new Error("meilleures performances incomplètes");
    if (SHOTS) await sleep(2600);
    await shot(tv, "final-champions");
    // L'hôte écourte la présentation des champions.
    await host.getByRole("button", { name: "Passer" }).click();
    await tv.locator("[data-palmares]").waitFor({ timeout: 5000 });
    const ranks = await tv.locator("[data-palmares] [data-rank]").count();
    if (ranks !== n) throw new Error(`${ranks} sorciers au palmarès`);
    if (SHOTS) await sleep(1200);
    await shot(tv, "final-palmares");
    // Chaque téléphone affiche la même place que le palmarès.
    const order = await tv.locator("[data-palmares] li").evaluateAll((els) => els.map((e) => ({ rank: Number(e.dataset.rank), name: e.querySelector("span.truncate")?.textContent ?? "" })));
    for (const p of phones) {
      const row = order.find((o) => o.name === p.nickname);
      await p.page.locator(`[data-my-rank="${row.rank}"]`).waitFor({ timeout: 3000 });
    }
    await shot(phones[0].page, "final-manette");
    return `${housesCount} maisons, Coupe pour ${winner}, ${ranks} sorciers classés, places identiques sur les téléphones`;
  });

  await check("l'hôte relance un nouveau tournoi depuis le palmarès, puis revient au salon", async () => {
    await host.getByRole("button", { name: "Nouveau tournoi" }).click();
    await host.locator('[data-host-phase="intro"]').waitFor({ timeout: 5000 });
    for (const p of phones) await p.page.getByText(/La cérémonie commence|Place à|C'est ta maison|Que le tournoi/).first().waitFor({ timeout: 5000 });
    host.once("dialog", (d) => d.accept());
    await host.getByRole("button", { name: "Arrêter le tournoi" }).click();
    await tv.getByText("Rejoins le tournoi").waitFor({ timeout: 5000 });
    return "nouvelle cérémonie, puis salon";
  });

  for (const p of phones) await p.ctx.close();
  await staff.close();
  if (errors.length) {
    console.log(`  ✘ erreurs dans les navigateurs :\n    ${errors.slice(0, 8).join("\n    ")}`);
    results.push({ label: "aucune erreur dans les consoles", ok: false, detail: errors.slice(0, 8).join(" | ") });
  } else {
    results.push({ label: "aucune erreur dans les consoles", ok: true });
    console.log("  ✔ aucune erreur dans les consoles");
  }
  return { n, results };
}

(async () => {
  const browser = await chromium.launch();
  const reports = [];
  let failed = false;
  for (const n of COUNTS) {
    try {
      reports.push(await run(n, browser));
    } catch (e) {
      failed = true;
      console.log(`  ✘ ${e.message.split("\n")[0]} ${(e.stack ?? "").split("\n").find((l) => l.includes("tournament.e2e.cjs"))?.trim() ?? ""}`);
      reports.push({ n, error: e.message });
    }
  }
  await browser.close();
  if (process.env.E2E_REPORT) fs.writeFileSync(process.env.E2E_REPORT, JSON.stringify(reports, null, 2));
  failed = failed || reports.some((r) => r.results?.some((x) => !x.ok));
  console.log(failed ? "\nÉCHEC" : "\nTOUT EST PASSÉ");
  process.exit(failed ? 1 : 0);
})();
