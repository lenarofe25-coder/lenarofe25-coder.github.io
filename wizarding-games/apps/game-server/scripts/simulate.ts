/**
 * Simulation locale : crée une salle sur un serveur en marche et y connecte N manettes de test
 * (vraies connexions WebSocket), puis mesure la synchronisation et la latence.
 *
 *   npm run simulate -- --url http://localhost:2567 --players 12 --churn
 *
 * --churn : coupe et rétablit la connexion de la moitié des joueurs pour vérifier la reconnexion.
 */
import { randomBytes } from "node:crypto";
import { Client, type Room } from "@colyseus/sdk";
import { ClientMessage, ServerMessage, type CreateRoomResponse, type PlayerView, type PongMessage, type WelcomeMessage } from "@wg/shared";

const args = process.argv.slice(2);
const arg = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1]! : fallback;
};
const url = arg("url", "http://localhost:2567");
const count = Number(arg("players", "12"));
const churn = args.includes("--churn");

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

const created = (await (await fetch(`${url}/api/rooms`, { method: "POST" })).json()) as CreateRoomResponse;
console.log(`Salle ${created.roomCode} créée sur ${url}`);
const host = await new Client(url).joinById(created.roomCode, { role: "display", hostKey: created.hostKey });

const t0 = Date.now();
const phones = await Promise.all(
  Array.from({ length: count }, async (_, i) => {
    const playerKey = key();
    const room = await new Client(url).joinById(created.roomCode, { role: "player", playerKey, nickname: `${NAMES[i % NAMES.length]} ${i + 1}` });
    room.reconnection.minUptime = 0;
    const id = await new Promise<string>((res) => room.onMessage(ServerMessage.WELCOME, (m: WelcomeMessage) => res(m.playerId)));
    return { room, id, playerKey };
  }),
);
const syncMs = await until(() => players(host).length === count && phones.every((p) => players(p.room).length === count), 10_000, "synchronisation");
console.log(`✔ ${count} manettes connectées en ${Date.now() - t0} ms ; état identique partout ${syncMs} ms après`);

const rtts = await Promise.all(phones.map((p) => ping(p.room)));
rtts.sort((a, b) => a - b);
console.log(`✔ latence aller-retour : médiane ${rtts[Math.floor(rtts.length / 2)]!.toFixed(1)} ms, max ${rtts.at(-1)!.toFixed(1)} ms`);

if (churn) {
  const half = phones.slice(0, Math.ceil(count / 2));
  // Rechargement de page : nouvelle connexion avec le même jeton.
  const reloaded = await Promise.all(
    half.map(async (p) => {
      const room = await new Client(url).joinById(created.roomCode, { role: "player", playerKey: p.playerKey });
      const id = await new Promise<string>((res) => room.onMessage(ServerMessage.WELCOME, (m: WelcomeMessage) => res(m.playerId)));
      if (id !== p.id) throw new Error(`Identité perdue pour ${p.id}`);
      return room;
    }),
  );
  await until(() => players(host).length === count && players(host).every((p) => p.connected), 10_000, "reconnexion");
  console.log(`✔ ${half.length} manettes rechargées : mêmes personnages, toujours ${count} joueurs`);
  await Promise.all(reloaded.map((r) => r.leave()));
}

await Promise.all(phones.map((p) => p.room.leave().catch(() => undefined)));
await host.leave();
console.log("Simulation terminée.");
process.exit(0);
