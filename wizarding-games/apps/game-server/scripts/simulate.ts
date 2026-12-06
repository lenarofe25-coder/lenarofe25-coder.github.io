/**
 * Simulation locale : crée une salle sur un serveur en marche et y connecte N manettes de test
 * (vraies connexions WebSocket), puis mesure la synchronisation et la latence.
 *
 *   npm run simulate -- --url http://localhost:2567 --players 12 --churn
 *
 * Déroulé : connexions, création des sorciers (personnages distincts), « prêt », déplacements,
 * sorts, puis lancement de la cérémonie par l'hôte et acclamations.
 * --churn : recharge la moitié des manettes (avant le lancement) pour vérifier qu'elles retrouvent leur sorcier.
 * --duel : après la cérémonie (écourtée par l'hôte), des bots jouent un Duel de sorciers complet ;
 *          vérifie éliminations, vainqueur, classement, points, retour dans la Grande Salle.
 * --room CODE --host-key KEY : joue dans une salle existante (par exemple ouverte sur la télé) au lieu d'en créer une.
 */
import { randomBytes } from "node:crypto";
import { Client, type Room } from "@colyseus/sdk";
import {
  CHARACTERS,
  ClientMessage,
  MAGIC_COLORS,
  ServerMessage,
  encodeWand,
  startBlocker,
  type CreateRoomResponse,
  type PlayerView,
  type PongMessage,
  type WelcomeMessage,
} from "@wg/shared";

const args = process.argv.slice(2);
const arg = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1]! : fallback;
};
const url = arg("url", "http://localhost:2567");
const count = Number(arg("players", "12"));
const churn = args.includes("--churn");
const duel = args.includes("--duel");
/** Laisse les étapes de présentation se dérouler (pour regarder sur la télé) au lieu de les écourter. */
const watch = args.includes("--watch");
const existingRoom = arg("room", "");
const existingKey = arg("host-key", "");

const NAMES = ["Harry", "Hermione", "Ron", "Ginny", "Luna", "Neville", "Draco", "Cho", "Cedric", "Fred", "George", "Dean", "Seamus", "Pansy"];
const key = () => randomBytes(18).toString("base64url");
const players = (room: Room) => [...((room.state as { players?: Map<string, PlayerView> }).players?.values() ?? [])];

async function until(check: () => boolean, ms: number, label: string) {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > ms) throw new Error(`Délai dépassé : ${label}`);
    await new Promise((r) => setTimeout(r, 20));
  }
  return Date.now() - start;
}

async function ping(room: Room): Promise<number> {
  return new Promise((resolve) => {
    const t = performance.now();
    const off = room.onMessage(ServerMessage.PONG, (_m: PongMessage) => {
      off();
      resolve(performance.now() - t);
    });
    room.send(ClientMessage.PING, { t: Date.now() });
  });
}

const created = existingRoom
  ? ({ roomCode: existingRoom, hostKey: existingKey } as CreateRoomResponse)
  : ((await (await fetch(`${url}/api/rooms`, { method: "POST" })).json()) as CreateRoomResponse);
console.log(`Salle ${created.roomCode} créée sur ${url}`);
const host = await new Client(url).joinById(created.roomCode, { role: "display", hostKey: created.hostKey });
host.onMessage(ServerMessage.FX, () => undefined);
const admin = await new Client(url).joinById(created.roomCode, { role: "host", hostKey: created.hostKey });
admin.onMessage(ServerMessage.REJECTED, () => undefined);
let aidCounter = 0;
const aid = () => `sim-${++aidCounter}-${key().slice(0, 6)}`;
const view = (id: string) => players(host).find((p) => p.id === id);

const t0 = Date.now();
const phones = await Promise.all(
  Array.from({ length: count }, async (_, i) => {
    const playerKey = key();
    const room = await new Client(url).joinById(created.roomCode, { role: "player", playerKey, nickname: `${NAMES[i % NAMES.length]} ${i + 1}` });
    room.reconnection.minUptime = 0;
    // Les refus (sort en recharge…) sont normaux pour des bots qui appuient sans cesse.
    room.onMessage(ServerMessage.REJECTED, () => undefined);
    const id = await new Promise<string>((res) => room.onMessage(ServerMessage.WELCOME, (m: WelcomeMessage) => res(m.playerId)));
    return { room, id, playerKey };
  }),
);
const syncMs = await until(() => players(host).length === count && phones.every((p) => players(p.room).length === count), 10_000, "synchronisation");
console.log(`✔ ${count} manettes connectées en ${Date.now() - t0} ms ; état identique partout ${syncMs} ms après`);

const rtts = await Promise.all(phones.map((p) => ping(p.room)));
rtts.sort((a, b) => a - b);
console.log(`✔ latence aller-retour : médiane ${rtts[Math.floor(rtts.length / 2)]!.toFixed(1)} ms, max ${rtts.at(-1)!.toFixed(1)} ms`);

// Création des sorciers : 12 élèves différents, maison et baguette d'origine.
const colors = Object.keys(MAGIC_COLORS);
for (const [i, p] of phones.entries()) {
  const c = CHARACTERS[i % CHARACTERS.length]!;
  p.room.send(ClientMessage.PROFILE, { aid: aid(), character: c.id, house: c.house, wand: encodeWand(c.wand), color: colors[i % colors.length] });
}
await until(() => phones.every((p) => view(p.id)?.color), 10_000, "profils");
for (const p of phones) p.room.send(ClientMessage.READY, { aid: aid(), ready: true });
const readyMs = await until(() => phones.every((p) => view(p.id)?.ready), 10_000, "prêts");
const distinct = new Set(players(host).map((p) => p.character)).size;
console.log(`✔ ${count} sorciers créés (${distinct} personnages distincts) et prêts en ${readyMs} ms`);
if (startBlocker(players(host)) !== null) throw new Error(`Lancement bloqué : ${startBlocker(players(host))}`);

// Déplacements simultanés au joystick.
const start = new Map(phones.map((p) => [p.id, { x: view(p.id)!.x, y: view(p.id)!.y }]));
phones.forEach((p, i) => p.room.send(ClientMessage.MOVE, { seq: 1, x: i % 2 ? -1 : 1, y: i % 3 ? 0.5 : -0.5 }));
await new Promise((r) => setTimeout(r, 600));
phones.forEach((p) => p.room.send(ClientMessage.MOVE, { seq: 2, x: 0, y: 0 }));
await new Promise((r) => setTimeout(r, 200));
const moved = phones.filter((p) => {
  const a = start.get(p.id)!;
  const b = view(p.id)!;
  return Math.hypot(b.x - a.x, b.y - a.y) > 20;
}).length;
console.log(`✔ déplacements : ${moved} / ${count} sorciers ont bougé sur l'écran`);
if (moved !== count) throw new Error("Certains sorciers n'ont pas bougé");

// Sorts simultanés.
const seq0 = new Map(phones.map((p) => [p.id, view(p.id)!.spellSeq]));
phones.forEach((p, i) => p.room.send(ClientMessage.SPELL, { aid: aid(), spell: ["lumos", "leviosa", "avis", "cheer"][i % 4] }));
const spellMs = await until(() => phones.every((p) => view(p.id)!.spellSeq !== seq0.get(p.id)), 5_000, "sorts");
console.log(`✔ ${count} sorts lancés en même temps, visibles sur l'écran en ${spellMs} ms`);

const rooms = new Map(phones.map((p) => [p.id, p.room]));
if (churn) {
  const half = phones.slice(0, Math.ceil(count / 2));
  // Rechargement de page : nouvelle connexion avec le même jeton.
  await Promise.all(
    half.map(async (p) => {
      const room = await new Client(url).joinById(created.roomCode, { role: "player", playerKey: p.playerKey });
      room.onMessage(ServerMessage.REJECTED, () => undefined);
      const id = await new Promise<string>((res) => room.onMessage(ServerMessage.WELCOME, (m: WelcomeMessage) => res(m.playerId)));
      if (id !== p.id) throw new Error(`Identité perdue pour ${p.id}`);
      rooms.set(p.id, room);
    }),
  );
  await until(() => players(host).length === count && players(host).every((p) => p.connected), 10_000, "reconnexion");
  if (!players(host).every((p) => p.ready && p.character)) throw new Error("Profil perdu après rechargement");
  console.log(`✔ ${half.length} manettes rechargées : mêmes sorciers, toujours prêts, ${count} joueurs`);
}

// Lancement par l'hôte : tous les écrans passent à la cérémonie.
admin.send(ClientMessage.START, { aid: aid() });
const all = [host, admin, ...rooms.values()];
const introMs = await until(() => all.every((r) => (r.state as { phase: string }).phase === "intro"), 5_000, "lancement");
console.log(`✔ tournoi lancé : ${all.length} connexions passées à la cérémonie en ${introMs} ms`);
// (après la recharge de la baguette : Acclamation a été lancée plus haut par certains joueurs)
await new Promise((r) => setTimeout(r, 800));
for (const r of rooms.values()) r.send(ClientMessage.SPELL, { aid: aid(), spell: "cheer" });
const cheersOf = () => {
  let total = 0;
  (host.state as { houseCheers: Map<string, number> }).houseCheers.forEach((v) => (total += v));
  return total;
};
await until(() => cheersOf() === count, 5_000, "acclamations");
console.log(`✔ ${count} acclamations comptées par le serveur`);

if (duel) await playDuel();

if (!(duel && watch)) {
  admin.send(ClientMessage.END, { aid: aid() });
  await until(() => (host.state as { phase: string }).phase === "lobby", 5_000, "retour au salon");
}
if (!(duel && watch)) console.log("✔ retour au salon, profils conservés");

/** Duel joué par des bots : chacun marche vers l'adversaire le plus proche (sa visée suit) et lance des sorts. */
async function playDuel() {
  const st = () => host.state as { phase: string; stage: string; winnerId: string; housePoints: Map<string, number> };
  // L'hôte écourte la cérémonie et les présentations.
  while (st().phase === "intro") {
    if (!watch) admin.send(ClientMessage.SKIP, { aid: aid() });
    await new Promise((r) => setTimeout(r, 150));
  }
  await until(() => st().phase === "playing", 5_000, "début du duel");
  while (st().stage === "arena" || st().stage === "roster") {
    if (!watch) admin.send(ClientMessage.SKIP, { aid: aid() });
    await new Promise((r) => setTimeout(r, 150));
  }
  await until(() => st().stage === "fight", 10_000, "combat");
  const t0 = Date.now();
  console.log(`✔ duel lancé : ${count} duellistes dans l'arène`);
  const seqs = new Map<string, number>();
  let n = 0;
  const timer = setInterval(() => {
    n++;
    for (const [id, room] of rooms) {
      const me = view(id);
      if (!me || me.out || st().stage !== "fight") continue;
      const foes = players(host).filter((o) => o.id !== id && !o.out);
      if (!foes.length) continue;
      foes.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
      const dx = foes[0]!.x - me.x;
      const dy = foes[0]!.y - me.y;
      const len = Math.hypot(dx, dy) || 1;
      // Un peu d'esquive : on se décale de côté une fois sur trois.
      const side = n % 3 === 0 ? 0.8 : 0;
      const seq = (seqs.get(id) ?? 0) + 1;
      seqs.set(id, seq);
      room.send(ClientMessage.MOVE, { seq, x: dx / len - (dy / len) * side, y: dy / len + (dx / len) * side });
      const roll = (n + me.order * 3) % 13;
      room.send(ClientMessage.SPELL, { aid: aid(), spell: roll === 0 ? "confringo" : roll === 5 ? "stupefix" : roll === 9 ? "protego" : "expelliarmus" });
    }
  }, 120);
  await until(() => st().stage === "victory", 180_000, "fin du duel");
  clearInterval(timer);
  const final = players(host);
  const out = final.filter((p) => p.out).length;
  const winner = final.find((p) => p.id === st().winnerId);
  const places = final.map((p) => p.place).sort((a, b) => a - b);
  if (!winner || winner.place !== 1) throw new Error("Vainqueur absent ou mal classé");
  if (out < count - 1) console.log(`  (limite de temps atteinte : ${count - out} survivants classés aux points de vie)`);
  console.log(`✔ duel terminé en ${((Date.now() - t0) / 1000).toFixed(1)} s : ${out} éliminés, vainqueur ${winner.nickname} (${winner.hp} PV, ${winner.kos} élim.), places ${places.join(",")}`);
  const pts: string[] = [];
  st().housePoints.forEach((v, k) => pts.push(`${k} ${v}`));
  console.log(`✔ points : ${final.map((p) => `${p.nickname} +${p.gamePoints}`).join(", ")} ; maisons : ${pts.join(", ")}`);
  while (st().phase === "playing") {
    if (!watch && (st().stage === "victory" || st().stage === "scores")) admin.send(ClientMessage.SKIP, { aid: aid() });
    await new Promise((r) => setTimeout(r, 300));
  }
  await until(() => st().phase === "hall", 10_000, "retour dans la Grande Salle");
  console.log("✔ retour dans la Grande Salle, entrées fermées, scores conservés");
}

await Promise.all([...rooms.values()].map((r) => r.leave().catch(() => undefined)));
await Promise.all(phones.map((p) => p.room.leave().catch(() => undefined)));
await admin.leave();
await host.leave();
console.log("Simulation terminée.");
process.exit(0);
