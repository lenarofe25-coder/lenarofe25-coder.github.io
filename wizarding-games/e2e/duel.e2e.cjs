/**
 * Duel de sorciers joué de bout en bout dans de vrais navigateurs : un panneau hôte, un écran télé
 * et N téléphones (iPhone 13) qui jouent avec leurs vraies commandes tactiles (multi-touch : joystick
 * tenu par un doigt, sorts touchés par un autre).
 *
 *   node e2e/duel.e2e.cjs 2 4 8 12
 *
 * Serveurs déjà lancés : TIME_SCALE=0.4 DUEL_FIGHT_SECONDS=90 npm run dev:server, et npm run dev:web
 * (ou start:all). Variables : E2E_BASE, E2E_SHOTS (captures), E2E_REPORT (rapport JSON).
 *
 * Vérifie pour chaque nombre de joueurs : lancement par l'hôte, cérémonie écourtée, présentation de
 * l'arène et des duellistes, compte à rebours identique sur la télé et les téléphones, sorts bloqués
 * avant le signal, Expelliarmus visible en vol, Protego qui bloque réellement, dégâts identiques sur la
 * télé et le téléphone touché, Stupefix qui immobilise, pause et reprise, rechargement d'une manette en
 * plein duel, éliminations (le téléphone éliminé ne peut plus attaquer), vainqueur, classement et points
 * identiques partout, retour dans la Grande Salle, entrées toujours fermées, son activable sur la télé.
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
/** Téléphones variés : petits et grands écrans, et un tenu à l'horizontale. */
const DEVICES = ["iPhone 13", "Pixel 7", "iPhone SE", "Galaxy S9+", "iPhone 14 Pro Max", "iPhone 13 landscape"];
const NAMES = ["Léa", "Tom", "Inès", "Max", "Zoé", "Hugo", "Chloé", "Bruno", "Emma", "Louis", "Kenza", "Farid"];
const KO_BONUS = 15;
const placementPoints = (place, n) => (n <= 1 ? 100 : Math.round((10 + (90 * (n - place)) / (n - 1)) / 5) * 5);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (xs) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] : NaN);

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
      const where = (e.stack ?? "").split("\n").find((l) => l.includes("duel.e2e.cjs"))?.trim() ?? "";
      results.push({ label, ok: false, ms: Date.now() - t0, detail: `${e.message.split("\n")[0]} ${where}` });
      console.log(`  ✘ ${label} — ${e.message.split("\n")[0]} ${where}`);
      throw e;
    }
  };
  const shot = async (page, name) => {
    if (!SHOTS) return;
    fs.mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({ path: path.join(SHOTS, `duel-${n}j-${name}.png`) });
  };

  console.log(`\n━━ Duel à ${n} joueurs ━━`);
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
  const duelist = (name) => tv.locator(`[data-duelist="${name}"]`);
  const tvHp = async (name) => Number(await duelist(name).getAttribute("data-hp"));

  await check("son de la télé : le bouton « Activer le son » démarre l'ambiance", async () => {
    // Le son démarre seul après un geste sur l'écran ; sinon le bouton l'active.
    const auto = (await tv.locator('[data-sound="on"]').count()) > 0;
    if (!auto) await tv.getByRole("button", { name: /Activer le son/ }).click();
    await tv.locator('[data-sound="on"]').waitFor({ timeout: 3000 });
    await tv.getByRole("button", { name: "Couper le son" }).click();
    await tv.locator('[data-sound="muted"]').waitFor();
    await tv.getByRole("button", { name: "Remettre le son" }).click();
    await tv.locator('[data-sound="on"]').waitFor();
    return `${auto ? "déjà actif" : "activé"}, coupé, remis`;
  });

  // ----------------------------------------------------------------- joueurs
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
      phones.push({ nickname, ctx, page, device });
    }
    await host.getByText("Tout le monde est prêt.").waitFor({ timeout: 5000 });
    return `${n} sorciers prêts`;
  });

  // ---------------------------------------------------------------- lancement
  await check("l'hôte lance : cérémonie (écourtée avec « Passer ») puis présentation de l'arène", async () => {
    await host.getByRole("button", { name: "Lancer le tournoi" }).click();
    await tv.locator("[data-duel-stage]").waitFor({ state: "detached", timeout: 100 }).catch(() => undefined);
    // L'hôte écourte la cérémonie maison par maison.
    for (let k = 0; k < 8 && (await tv.locator('[data-duel-stage="arena"]').count()) === 0; k++) {
      const skip = host.getByRole("button", { name: "Passer" });
      if (await skip.isEnabled().catch(() => false)) await skip.click().catch(() => undefined);
      await sleep(350);
    }
    await tv.locator('[data-duel-stage="arena"]').waitFor({ timeout: 8000 });
    await tv.getByRole("heading", { name: "Le Duel de sorciers" }).waitFor();
    await host.locator('[data-host-stage="arena"]').waitFor();
    const count = await tv.locator("[data-duelist]").count();
    if (count !== n) throw new Error(`${count} duellistes dans l'arène`);
    for (const p of phones) {
      if ((await tvHp(p.nickname)) !== 100) throw new Error(`${p.nickname} ne commence pas à 100 PV`);
      await p.page.locator('[data-duel-pad="arena"], [data-duel-pad="roster"]').waitFor({ timeout: 3000 });
    }
    if (SHOTS) await sleep(900); // fin du fondu d'entrée avant la capture
    await shot(tv, "1-arene");
    return `${n} duellistes à 100 PV, manettes en mode duel`;
  });

  await check("manette du duel : joystick, quatre sorts et bandeau visibles en entier, sans chevauchement, sur chaque modèle", async () => {
    const seen = new Set();
    // Mesures en parallèle : la présentation de l'arène ne dure que quelques secondes.
    await Promise.all(phones.map(async (phone) => {
      await phone.page.locator('[data-spell="expelliarmus"]').waitFor();
      const boxes = await phone.page.evaluate(() => {
        const rect = (el) => {
          const r = el.getBoundingClientRect();
          return { x: r.left, y: r.top, w: r.width, h: r.height };
        };
        const pad = document.querySelector("[data-duel-pad]");
        return {
          vw: innerWidth,
          vh: innerHeight,
          banner: rect(pad.querySelector(".parchment")),
          joystick: rect(document.querySelector('[role="application"]')),
          spells: [...document.querySelectorAll("[data-spell]")].map((el) => ({ id: el.dataset.spell, ...rect(el) })),
        };
      });
      const all = [{ id: "bandeau", ...boxes.banner }, { id: "joystick", ...boxes.joystick }, ...boxes.spells];
      for (const b of all) {
        if (b.x < -1 || b.y < -1 || b.x + b.w > boxes.vw + 1 || b.y + b.h > boxes.vh + 1) throw new Error(`${phone.device} : ${b.id} déborde de l'écran`);
      }
      for (let i = 0; i < all.length; i++)
        for (let j = i + 1; j < all.length; j++) {
          const a = all[i];
          const b = all[j];
          const overlap = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 2 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 2;
          if (overlap) throw new Error(`${phone.device} : ${a.id} chevauche ${b.id}`);
        }
      if (boxes.joystick.h < 110) throw new Error(`${phone.device} : joystick trop petit (${Math.round(boxes.joystick.h)} px)`);
      if (Math.min(...boxes.spells.map((s) => s.w)) < 64) throw new Error(`${phone.device} : bouton de sort trop petit`);
      seen.add(phone.device);
    }));
    return [...seen].join(", ");
  });

  await check("présentation des duellistes, puis compte à rebours identique sur la télé et les téléphones", async () => {
    if ((await tv.locator('[data-duel-stage="arena"]').count()) > 0) await host.getByRole("button", { name: "Passer" }).click();
    await tv.locator('[data-duel-stage="roster"]').waitFor({ timeout: 3000 });
    await tv.locator("[data-roster]").nth(n - 1).waitFor({ timeout: 4000 });
    await shot(tv, "2-duellistes");
    await tv.locator('[data-duel-stage="countdown"]').waitFor({ timeout: 8000 });
    // Pendant le compte à rebours, les sorts sont inactifs sur les manettes.
    const disabled = await phones[0].page.locator('[data-spell="expelliarmus"]').isDisabled();
    if (!disabled) throw new Error("Expelliarmus utilisable avant le signal");
    // Lus au même instant (le compte à rebours ne dure qu'une seconde à vitesse de test).
    const [tvN, padN] = await Promise.all([
      tv.locator("[data-countdown]").getAttribute("data-countdown", { timeout: 1500 }),
      phones[0].page.locator("[data-pad-countdown]").getAttribute("data-pad-countdown", { timeout: 1500 }),
    ]);
    if (Math.abs(Number(tvN) - Number(padN)) > 1) throw new Error(`compte à rebours désynchronisé : télé ${tvN}, téléphone ${padN}`);
    await tv.locator('[data-duel-stage="fight"]').waitFor({ timeout: 6000 });
    await Promise.all(phones.map((p) => p.page.locator('[data-duel-pad="fight"]').waitFor({ timeout: 2000 })));
    return `télé ${tvN} / téléphone ${padN} ; « Duel ! » partout`;
  });

  // Duellistes face à face : le n°0 vise le centre, le n°n/2 est juste en face.
  const A = phones[0];
  const B = phones[Math.floor(n / 2)];
  const tap = async (p, spell) => {
    const t = Date.now();
    await p.page.locator(`[data-spell="${spell}"]`).dispatchEvent("pointerdown");
    return t;
  };
  const latency = { projectile: [], damage: [] };
  const spectators = [];

  await check("Expelliarmus traverse l'arène, Protego le bloque réellement (aucun dégât)", async () => {
    await tv.evaluate(() => {
      window.__fx = 0;
      window.__proj = [];
      const c = document.querySelector("canvas[data-projectiles]");
      new MutationObserver(() => window.__proj.push({ n: Number(c.dataset.projectiles), t: Date.now() })).observe(c, { attributes: true, attributeFilter: ["data-projectiles"] });
    });
    // À 2 joueurs, les duellistes sont loin : le sort part d'abord. Sinon le bouclier d'abord (vol très court).
    if (n >= 4) {
      await tap(B, "protego");
      await duelist(B.nickname).and(tv.locator('[data-shield="1"]')).waitFor({ state: "attached", timeout: 2000 });
    }
    const t = await tap(A, "expelliarmus");
    await tv.waitForFunction((since) => window.__proj.some((e) => e.n > 0 && e.t >= since), t, { timeout: 3000 });
    latency.projectile.push((await tv.evaluate((since) => window.__proj.find((e) => e.n > 0 && e.t >= since).t, t)) - t);
    if (n < 4) {
      await tap(B, "protego");
      await duelist(B.nickname).and(tv.locator('[data-shield="1"]')).waitFor({ state: "attached", timeout: 2000 });
    }
    await B.page.locator('[data-status="shield"]').waitFor({ timeout: 2000 });
    await tv.waitForFunction(() => window.__proj.at(-1)?.n === 0, null, { timeout: 3000 });
    await sleep(200);
    if ((await tvHp(B.nickname)) !== 100) throw new Error(`le bouclier n'a pas protégé (${await tvHp(B.nickname)} PV)`);
    return `sort visible sur la télé ${latency.projectile[0]} ms après l'appui (dont 140 ms de baguette qui s'illumine)`;
  });

  await check("sans bouclier, Expelliarmus touche : mêmes PV sur la télé, le bandeau et le téléphone touché", async () => {
    await duelist(B.nickname).and(tv.locator('[data-shield="0"]')).waitFor({ state: "attached", timeout: 3000 });
    await tv.evaluate(() => {
      window.__hp = [];
      new MutationObserver((ms) => {
        for (const m of ms) if (m.target.dataset.duelist) window.__hp.push({ who: m.target.dataset.duelist, v: m.target.getAttribute("data-hp"), t: Date.now() });
      }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["data-hp"] });
    });
    const t = await tap(A, "expelliarmus");
    await duelist(B.nickname).and(tv.locator('[data-hp="85"]')).waitFor({ state: "attached", timeout: 3000 });
    latency.damage.push((await tv.evaluate(([who]) => window.__hp.find((e) => e.who === who && e.v === "85").t, [B.nickname])) - t);
    await B.page.locator('[data-my-hp="85"]').waitFor({ timeout: 2000 });
    await tv.locator(`[data-hud="${B.nickname}"][data-hp="85"]`).waitFor({ timeout: 2000 });
    const fx = Number(await tv.locator("canvas[data-fx]").getAttribute("data-fx"));
    if (fx < 2) throw new Error("aucun effet d'impact reçu par la télé");
    // Le lanceur voit son sort confirmé (anneau de recharge) et aucun message de refus.
    if (Number(await A.page.locator('[data-spell="expelliarmus"]').getAttribute("data-confirmed")) < 1) throw new Error("sort du lanceur non confirmé sur sa manette");
    const toast = A.page.locator('[role="alert"].parchment');
    if ((await toast.count()) > 0) throw new Error(`refus affiché au lanceur : ${await toast.first().textContent()}`);
    return `85 PV partout ; dégâts affichés ${latency.damage[0]} ms après l'appui (vol du sort compris)`;
  });

  await check("Stupefix immobilise : la victime ne peut plus bouger ni lancer de sort", async () => {
    await sleep(800);
    await tap(A, "stupefix");
    await duelist(B.nickname).and(tv.locator('[data-stunned="1"]')).waitFor({ state: "attached", timeout: 3000 });
    await B.page.getByText("Stupéfixé !", { exact: false }).first().waitFor({ timeout: 2000 });
    await B.page.locator('[data-status="stunned"]').waitFor({ timeout: 2000 });
    if (!(await B.page.locator('[data-spell="expelliarmus"]').isDisabled())) throw new Error("sorts encore actifs pendant l'étourdissement");
    await duelist(B.nickname).and(tv.locator('[data-stunned="0"]')).waitFor({ state: "attached", timeout: 4000 });
    await B.page.locator('[data-spell="expelliarmus"]:not([disabled])').waitFor({ timeout: 1000 }).catch(() => {
      throw new Error("sorts toujours inactifs après l'étourdissement");
    });
    return "étourdi puis libéré, visible sur la télé et le téléphone";
  });

  await check("pause de l'hôte : télé et téléphones figés, puis reprise", async () => {
    await host.getByRole("button", { name: "Pause" }).click();
    await tv.getByText("Les sorts restent suspendus dans les airs…").waitFor({ timeout: 2000 });
    await Promise.all(phones.map((p) => p.page.getByText("Le maître du jeu a figé le duel.", { exact: false }).waitFor({ timeout: 2000 })));
    const clock = await tv.locator("[data-fight-clock]").textContent();
    await sleep(1300);
    if ((await tv.locator("[data-fight-clock]").textContent()) !== clock) throw new Error("le chrono a continué pendant la pause");
    await host.getByRole("button", { name: "Reprendre" }).click();
    await tv.getByText("Les sorts restent suspendus dans les airs…").waitFor({ state: "detached", timeout: 2000 });
    return `chrono figé à ${clock}`;
  });

  if (n >= 4) {
    await check("manette rechargée en plein duel : même sorcier, mêmes PV, commandes actives", async () => {
      const p = phones[n - 1];
      const hp = await tvHp(p.nickname);
      await p.page.reload();
      await p.page.locator('[data-duel-pad="fight"]').waitFor({ timeout: 8000 });
      await p.page.locator(`[data-my-hp="${hp}"]`).waitFor({ timeout: 3000 });
      await tap(p, "protego");
      await duelist(p.nickname).and(tv.locator('[data-shield="1"]')).waitFor({ state: "attached", timeout: 3000 });
      return `${p.nickname} retrouve ${hp} PV et lance Protego`;
    });
  }

  // ------------------------------------------------------------- le combat
  await check("combat : chaque téléphone joue au toucher (joystick + sorts en multi-touch) jusqu'au vainqueur", async () => {
    // Position de chaque duelliste lue sur la télé (pieds du sorcier).
    const positions = () =>
      tv.evaluate(() =>
        Object.fromEntries(
          [...document.querySelectorAll("[data-duelist]")].map((el) => {
            const m = new DOMMatrix(getComputedStyle(el).transform);
            return [el.dataset.duelist, { x: m.m41 + (m.a * el.offsetWidth) / 2, y: m.m42 + m.d * el.offsetHeight, out: el.dataset.out === "1" }];
          }),
        ),
      );
    for (const p of phones) {
      p.cdp = await p.ctx.newCDPSession(p.page);
      const zone = await p.page.getByRole("application").boundingBox();
      const spells = {};
      for (const s of ["expelliarmus", "stupefix", "protego", "confringo"]) {
        const b = await p.page.locator(`[data-spell="${s}"]`).boundingBox();
        spells[s] = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      }
      p.zone = { x: zone.x + zone.width / 2, y: zone.y + zone.height / 2 };
      p.spells = spells;
      p.held = false;
    }
    const outSeen = new Set();
    // Téléphones éliminés vérifiés en direct : message spectateur et sorts inactifs.
    spectators.length = 0;
    const movedOnce = new Set();
    let round = 0;
    const t0 = Date.now();
    while ((await tv.locator('[data-duel-stage="fight"]').count()) > 0 && Date.now() - t0 < 120_000) {
      round++;
      const pos = await positions();
      for (const p of phones) {
        const me = pos[p.nickname];
        if (me?.out && !p.spectatorChecked) {
          p.spectatorChecked = true;
          try {
            await p.page.getByText("Tu es éliminé").waitFor({ timeout: 1200 });
            if (!(await p.page.locator('[data-spell="expelliarmus"]').isDisabled())) throw new Error(`${p.nickname} peut encore attaquer`);
            spectators.push(p.nickname);
          } catch (e) {
            if (/peut encore/.test(e.message)) throw e;
          }
        }
        if (!me || me.out) {
          if (me?.out && p.held) {
            await p.cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [p.thumb] }).catch(() => undefined);
            p.held = false;
          }
          continue;
        }
        const foes = Object.entries(pos).filter(([k, v]) => k !== p.nickname && !v.out);
        if (!foes.length) continue;
        foes.sort((a, b) => Math.hypot(a[1].x - me.x, a[1].y - me.y) - Math.hypot(b[1].x - me.x, b[1].y - me.y));
        const [, f] = foes[0];
        const dx = f.x - me.x;
        const dy = f.y - me.y;
        const len = Math.hypot(dx, dy) || 1;
        // Le pouce gauche pousse le joystick vers l'adversaire (un pas de côté de temps en temps pour esquiver).
        const side = round % 4 === 0 ? 0.7 : 0;
        const jx = p.zone.x + (dx / len - (dy / len) * side) * 50;
        const jy = p.zone.y + (dy / len + (dx / len) * side) * 50;
        const thumb = { x: jx, y: jy, id: 1 };
        if (!p.held) {
          await p.cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...p.zone, id: 1 }] });
          p.held = true;
        }
        await p.cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [thumb] });
        // Le pouce droit touche un sort pendant que le gauche tient le joystick.
        const spell = round % 9 === 4 ? "stupefix" : round % 11 === 7 ? "confringo" : round % 7 === 3 ? "protego" : "expelliarmus";
        const b = { ...p.spells[spell], id: 2 };
        await p.cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [thumb, b] });
        // touchEnd liste le doigt qui se lève (ici celui du sort ; le pouce reste sur le joystick).
        await p.cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [b] });
        p.thumb = thumb;
        if (Math.hypot(me.x - (p.lastX ?? me.x), me.y - (p.lastY ?? me.y)) > 3) movedOnce.add(p.nickname);
        p.lastX = me.x;
        p.lastY = me.y;
      }
      for (const [k, v] of Object.entries(pos)) if (v.out) outSeen.add(k);
      if (round === 6) await shot(tv, "3-combat");
      if (round === 7) {
        // Une capture par modèle de téléphone, en plein combat.
        const models = new Set();
        for (const p of phones) {
          if (models.has(p.device)) continue;
          models.add(p.device);
          await shot(p.page, `manette-${p.device.replace(/\s+/g, "-")}`);
        }
      }
      await sleep(120);
    }
    for (const p of phones) if (p.held) await p.cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [p.thumb] }).catch(() => undefined);
    await tv.locator('[data-duel-stage="victory"]').waitFor({ timeout: 5000 });
    if (movedOnce.size < Math.min(n, 2)) throw new Error(`seulement ${movedOnce.size} sorciers ont bougé`);
    if (outSeen.size < 1) throw new Error("aucune élimination");
    return `${((Date.now() - t0) / 1000).toFixed(0)} s, ${round} tours, ${movedOnce.size}/${n} sorciers déplacés au joystick, ${outSeen.size} éliminés`;
  });

  await check("éliminés : téléphone en mode spectateur, plus aucune attaque possible", async () => {
    if (spectators.length === 0) throw new Error("aucun téléphone éliminé vu en mode spectateur");
    const outs = [];
    for (const p of phones) if ((await duelist(p.nickname).getAttribute("data-out")) === "1") outs.push(p);
    // Le téléphone a pu passer aux résultats entre-temps : on vérifie l'état final cohérent.
    for (const p of outs) {
      const hp = await tvHp(p.nickname);
      if (hp !== 0) throw new Error(`${p.nickname} éliminé avec ${hp} PV`);
    }
    return `${outs.length} éliminé(s) à 0 PV ; ${spectators.length} téléphone(s) vérifié(s) en direct : « Tu es éliminé », sorts inactifs`;
  });

  let winnerName = "";
  await check("vainqueur annoncé, classement et points identiques sur la télé, les téléphones et l'hôte", async () => {
    winnerName = await tv.locator("[data-winner]").getAttribute("data-winner");
    if (SHOTS) await sleep(900);
    await shot(tv, "4-vainqueur");
    await tv.locator('[data-duel-stage="scores"]').waitFor({ timeout: 10000 });
    await tv.locator("[data-results] li").nth(n - 1).waitFor();
    await sleep(1500);
    await shot(tv, "5-points");
    const rows = await tv.locator("[data-results] li").evaluateAll((lis) =>
      lis.map((li) => ({ name: li.dataset.name, place: Number(li.dataset.place), points: Number(li.dataset.points), kos: Number(li.textContent.match(/(\d+) élim/)?.[1] ?? 0) })),
    );
    if (rows.length !== n) throw new Error(`${rows.length} lignes de résultats`);
    if (rows[0].name !== winnerName || rows[0].place !== 1) throw new Error(`le 1er du classement (${rows[0].name}) n'est pas le vainqueur annoncé (${winnerName})`);
    const totalKos = rows.reduce((s, r) => s + r.kos, 0);
    for (const r of rows) {
      const expected = placementPoints(r.place, n) + KO_BONUS * r.kos;
      if (r.points !== expected) throw new Error(`${r.name} : ${r.points} points au lieu de ${expected}`);
    }
    for (const p of phones) {
      const row = rows.find((r) => r.name === p.nickname);
      await p.page.locator(`[data-duel-result="${row.place}"]`).waitFor({ timeout: 3000 });
      await p.page.getByText(`+${row.points} points`).waitFor({ timeout: 2000 });
    }
    const housePoints = await tv.locator("[data-house-points]").count();
    if (housePoints < 1) throw new Error("points de maison absents");
    return `vainqueur ${winnerName}, ${totalKos} éliminations créditées, places ${rows.map((r) => r.place).join(",")}`;
  });

  await check("retour dans la Grande Salle : scores conservés, entrées fermées, l'hôte peut relancer", async () => {
    await tv.locator("[data-house-cup]").waitFor({ timeout: 15000 });
    await host.locator('[data-host-phase="hall"]').waitFor();
    // Le tournoi s'enchaîne : la halte annonce l'épreuve suivante, que l'hôte peut lancer tout de suite.
    await tv.locator('[data-next-game="snitch"]').waitFor();
    await host.getByRole("button", { name: /Lancer la Course du Vif d'or maintenant/ }).waitFor();
    for (const p of phones) await p.page.locator("[data-my-score]").waitFor({ timeout: 3000 });
    await shot(tv, "6-grande-salle");
    const late = await browser.newContext({ ...devices["iPhone 13"] });
    const lp = await late.newPage();
    await lp.goto(`${BASE}/join/${code}`);
    await lp.getByText("Le tournoi a déjà commencé.").first().waitFor({ timeout: 5000 });
    await late.close();
    return "Coupe des Quatre Maisons et épreuve suivante annoncées, nouveau joueur refusé";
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
  return { n, results, latency: { projectile: median(latency.projectile), damage: median(latency.damage) } };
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
      reports.push({ n, error: e.message });
    }
  }
  await browser.close();
  if (process.env.E2E_REPORT) fs.writeFileSync(process.env.E2E_REPORT, JSON.stringify(reports, null, 2));
  failed = failed || reports.some((r) => r.results?.some((x) => !x.ok));
  console.log(failed ? "\nÉCHEC" : "\nTOUT EST PASSÉ");
  process.exit(failed ? 1 : 0);
})();
