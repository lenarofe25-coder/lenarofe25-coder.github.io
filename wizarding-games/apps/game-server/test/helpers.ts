import { randomBytes } from "node:crypto";
import { Client, type Room } from "@colyseus/sdk";
import { ServerMessage, type CreateRoomResponse, type PlayerView, type WelcomeMessage } from "@wg/shared";
import { startGameServer, type RunningGameServer } from "../src/index.ts";

export async function startTestServer(overrides: Partial<import("../src/config.ts").ServerConfig> = {}): Promise<RunningGameServer & { url: string }> {
  const running = await startGameServer({ port: 0, host: "127.0.0.1", allowedOrigins: [], roomCreationsPer10Min: 10_000, timeScale: 0.05, duelFightMs: 20_000, playScale: 0.1, trustProxy: "loopback", ...overrides });
  return { ...running, url: `http://127.0.0.1:${running.port}` };
}

export async function createRoom(url: string): Promise<CreateRoomResponse> {
  const res = await fetch(`${url}/api/rooms`, { method: "POST" });
  if (res.status !== 201) throw new Error(`POST /api/rooms → ${res.status}`);
  return (await res.json()) as CreateRoomResponse;
}

export function newKey(): string {
  return randomBytes(18).toString("base64url");
}

export async function waitFor(check: () => boolean, timeoutMs = 5000, label = "condition"): Promise<void> {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeoutMs) throw new Error(`Délai dépassé : ${label}`);
    await new Promise((r) => setTimeout(r, 15));
  }
}

export interface TestPlayer {
  room: Room;
  playerId: string;
  playerKey: string;
}

/** Une « manette » de test : vraie connexion WebSocket, mêmes messages qu'un téléphone. */
export async function joinAsPlayer(url: string, roomCode: string, nickname: string, playerKey = newKey()): Promise<TestPlayer> {
  const client = new Client(url);
  const room = await client.joinById(roomCode, { role: "player", playerKey, nickname });
  const welcome = await new Promise<WelcomeMessage>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("welcome non reçu")), 5000);
    room.onMessage(ServerMessage.WELCOME, (msg: WelcomeMessage) => {
      clearTimeout(timer);
      resolve(msg);
    });
  });
  return { room, playerId: welcome.playerId, playerKey };
}

export async function joinAsHost(url: string, roomCode: string, hostKey: string, role: "host" | "display" = "host"): Promise<Room> {
  const client = new Client(url);
  return client.joinById(roomCode, { role, hostKey });
}

export function playersOf(room: Room): PlayerView[] {
  const players = (room.state as { players?: Map<string, PlayerView> }).players;
  return players ? [...players.values()] : [];
}

export async function expectJoinError(promise: Promise<unknown>): Promise<number> {
  try {
    await promise;
  } catch (error) {
    return (error as { code?: number }).code ?? -1;
  }
  throw new Error("La connexion aurait dû être refusée.");
}

/** Envoie un profil complet et attend qu'il soit appliqué. */
export async function completeProfile(
  player: TestPlayer,
  host: Room,
  profile: { character: string; house: string; wand?: string; color?: string; look?: string },
): Promise<void> {
  player.room.send("player:profile", { aid: newKey().slice(0, 12), wand: "houx.phenix.275.classique", color: "or", ...profile });
  await waitFor(() => playersOf(host).some((p) => p.id === player.playerId && p.character === profile.character && p.wand !== ""), 3000, "profil appliqué");
}

/** Attend le prochain refus envoyé par le serveur à ce client. */
export function nextRejection(room: Room): Promise<string> {
  return new Promise((resolve) => {
    const off = room.onMessage("rejected", (m: { reason: string }) => {
      off();
      resolve(m.reason);
    });
  });
}
