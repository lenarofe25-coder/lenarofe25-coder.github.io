import { Client, type Room } from "@colyseus/sdk";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CHARACTERS, ClientMessage, HOUSE_IDS, ServerMessage, type FxMessage } from "@wg/shared";
import { completeProfile, createRoom, expectJoinError, joinAsHost, joinAsPlayer, playersOf, startTestServer, waitFor, type TestPlayer } from "./helpers.ts";

/**
 * Écran spectateur : un autre écran (une autre télé, ailleurs) suit la même partie sans clé d'hôte.
 * Il reçoit l'état public et les effets, mais ne peut rien piloter.
 */

let server: Awaited<ReturnType<typeof startTestServer>>;
let n = 0;
const aid = () => `view-${++n}`;

beforeAll(async () => {
  server = await startTestServer({ duelFightMs: 8000 });
});
afterAll(async () => {
  await server.stop();
});

const joinAsViewer = (roomCode: string): Promise<Room> => new Client(server.url).joinById(roomCode, { role: "viewer" });

describe("Écran spectateur", () => {
  it("suit la partie (état et effets) sans pouvoir la piloter", async () => {
    const { roomCode, hostKey } = await createRoom(server.url);
    const host = await joinAsHost(server.url, roomCode, hostKey, "display");
    const viewer = await joinAsViewer(roomCode);
    const rejections: string[] = [];
    viewer.onMessage(ServerMessage.REJECTED, (m: { reason: string }) => rejections.push(m.reason));
    const fx: FxMessage[] = [];
    viewer.onMessage(ServerMessage.FX, (list: FxMessage[]) => fx.push(...list));
    const secrets: unknown[] = [];
    viewer.onMessage(ServerMessage.SECRET, (m: unknown) => secrets.push(m));

    const players: TestPlayer[] = [];
    for (let i = 0; i < 2; i++) {
      const p = await joinAsPlayer(server.url, roomCode, `Loin ${i + 1}`);
      await completeProfile(p, host, { character: CHARACTERS[i]!.id, house: HOUSE_IDS[i]! });
      p.room.send(ClientMessage.READY, { aid: aid(), ready: true });
      players.push(p);
    }
    // L'écran spectateur voit arriver les joueurs comme l'écran principal.
    await waitFor(() => playersOf(viewer).filter((p) => p.ready).length === 2, 3000, "joueurs vus par le spectateur");

    // Il ne peut ni lancer, ni passer, ni arrêter, ni jouer.
    const s = viewer.state as { phase: string; stage: string };
    viewer.send(ClientMessage.START, { aid: aid() });
    viewer.send(ClientMessage.SPELL, { aid: aid(), spell: "lumos" });
    await waitFor(() => rejections.length >= 2, 3000, "refus");
    expect(rejections.every((r) => /non autorisée/.test(r))).toBe(true);
    expect(s.phase).toBe("lobby");
    // Il ne compte pas comme hôte présent : sans écran principal, l'hôte est signalé absent.
    expect((host.state as { hostConnected: boolean }).hostConnected).toBe(true);

    // L'hôte lance : le spectateur suit le duel et reçoit les effets des sorts.
    host.send(ClientMessage.START, { aid: aid() });
    await waitFor(() => s.phase === "playing", 8000, "duel commencé chez le spectateur");
    const t0 = Date.now();
    while (s.stage !== "fight" && Date.now() - t0 < 10_000) {
      host.send(ClientMessage.SKIP, { aid: aid() });
      await new Promise((r) => setTimeout(r, 100));
    }
    expect(s.stage).toBe("fight");
    for (let k = 0; k < 10 && fx.length === 0; k++) {
      for (const p of players) p.room.send(ClientMessage.SPELL, { aid: aid(), spell: "expelliarmus" });
      await new Promise((r) => setTimeout(r, 900));
    }
    expect(fx.length).toBeGreaterThan(0);
    expect(secrets).toHaveLength(0);
    for (const p of players) await p.room.leave();
    await viewer.leave();
    await host.leave();
  });

  it("n'a besoin d'aucune clé, mais leur nombre est limité", async () => {
    const { roomCode } = await createRoom(server.url);
    const viewers: Room[] = [];
    for (let i = 0; i < 8; i++) viewers.push(await joinAsViewer(roomCode));
    expect(await expectJoinError(joinAsViewer(roomCode))).toBeGreaterThan(0);
    // Un spectateur parti libère sa place.
    await viewers.pop()!.leave();
    await new Promise((r) => setTimeout(r, 150));
    viewers.push(await joinAsViewer(roomCode));
    for (const v of viewers) await v.leave();
  });
});
