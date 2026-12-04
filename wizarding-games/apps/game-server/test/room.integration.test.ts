import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { matchMaker } from "@colyseus/core";
import { Client } from "@colyseus/sdk";
import { ClientMessage, CloseReason, JoinError, MAX_PLAYERS, ServerMessage, type PongMessage, type RejectedMessage } from "@wg/shared";
import {
  createRoom,
  expectJoinError,
  joinAsHost,
  joinAsPlayer,
  newKey,
  playersOf,
  startTestServer,
  waitFor,
  type TestPlayer,
} from "./helpers.ts";

let server: Awaited<ReturnType<typeof startTestServer>>;

beforeAll(async () => {
  server = await startTestServer();
});
afterAll(async () => {
  await server.stop();
});

describe("création de salle", () => {
  it("POST /api/rooms renvoie un code lisible et une clé d'hôte", async () => {
    const { roomCode, hostKey } = await createRoom(server.url);
    expect(roomCode).toMatch(/^[A-HJ-KM-NP-Z2-9]{4}$/);
    expect(hostKey.length).toBeGreaterThanOrEqual(16);

    const status = await (await fetch(`${server.url}/api/rooms/${roomCode.toLowerCase()}`)).json();
    expect(status).toMatchObject({ roomCode, exists: true, phase: "lobby", players: 0, maxPlayers: 12, acceptingNewPlayers: true });
  });

  it("GET /api/rooms/:code répond 404 pour une salle inconnue", async () => {
    const res = await fetch(`${server.url}/api/rooms/ZZZZ`);
    expect(res.status).toBe(404);
  });

  it("chaque salle a un code différent", async () => {
    const codes = await Promise.all(Array.from({ length: 10 }, () => createRoom(server.url).then((r) => r.roomCode)));
    expect(new Set(codes).size).toBe(10);
  });

  it("la clé d'hôte n'apparaît jamais dans l'état synchronisé", async () => {
    const { roomCode, hostKey } = await createRoom(server.url);
    const host = await joinAsHost(server.url, roomCode, hostKey);
    await waitFor(() => host.state.roomCode === roomCode);
    expect(JSON.stringify(host.state.toJSON())).not.toContain(hostKey);
    await host.leave();
  });
});

describe("hôte et écran", () => {
  it("refuse une mauvaise clé d'hôte", async () => {
    const { roomCode } = await createRoom(server.url);
    expect(await expectJoinError(joinAsHost(server.url, roomCode, newKey()))).toBe(JoinError.BAD_HOST_KEY);
  });

  it("signale la présence de l'hôte dans l'état", async () => {
    const { roomCode, hostKey } = await createRoom(server.url);
    const player = await joinAsPlayer(server.url, roomCode, "Neville");
    await waitFor(() => player.room.state.roomCode === roomCode);
    expect(player.room.state.hostConnected).toBe(false);
    const display = await joinAsHost(server.url, roomCode, hostKey, "display");
    await waitFor(() => player.room.state.hostConnected === true, 3000, "hôte présent");
    await display.leave();
    await waitFor(() => player.room.state.hostConnected === false, 3000, "hôte parti");
    await player.room.leave();
  });
});

describe("arrivée des joueurs", () => {
  it("accepte 12 joueurs, refuse le 13e, et tout le monde voit les 12", async () => {
    const { roomCode, hostKey } = await createRoom(server.url);
    const host = await joinAsHost(server.url, roomCode, hostKey);
    const players: TestPlayer[] = await Promise.all(
      Array.from({ length: MAX_PLAYERS }, (_, i) => joinAsPlayer(server.url, roomCode, `Sorcier ${i + 1}`)),
    );
    expect(new Set(players.map((p) => p.playerId)).size).toBe(MAX_PLAYERS);
    await waitFor(() => playersOf(host).length === MAX_PLAYERS, 5000, "12 joueurs côté hôte");
    for (const p of players) await waitFor(() => playersOf(p.room).length === MAX_PLAYERS, 5000, "12 joueurs côté manette");

    expect(await expectJoinError(joinAsPlayer(server.url, roomCode, "Treizième"))).toBe(JoinError.ROOM_FULL);
    const status = await (await fetch(`${server.url}/api/rooms/${roomCode}`)).json();
    expect(status).toMatchObject({ players: 12, acceptingNewPlayers: false });

    await Promise.all([...players.map((p) => p.room.leave()), host.leave()]);
  });

  it("refuse les pseudos invalides et les doublons (casse et accents ignorés)", async () => {
    const { roomCode } = await createRoom(server.url);
    const hermione = await joinAsPlayer(server.url, roomCode, "Hermione");
    expect(await expectJoinError(joinAsPlayer(server.url, roomCode, "HERMIÔNE"))).toBe(JoinError.NICKNAME_TAKEN);
    expect(await expectJoinError(joinAsPlayer(server.url, roomCode, "x"))).toBe(JoinError.NICKNAME_INVALID);
    expect(await expectJoinError(new Client(server.url).joinById(roomCode, { role: "player", playerKey: "bad", nickname: "Ron" }))).toBe(
      JoinError.BAD_OPTIONS,
    );
    await hermione.room.leave();
  });

  it("libère la place d'un joueur qui quitte le salon", async () => {
    const { roomCode, hostKey } = await createRoom(server.url);
    const host = await joinAsHost(server.url, roomCode, hostKey);
    const luna = await joinAsPlayer(server.url, roomCode, "Luna");
    await waitFor(() => playersOf(host).length === 1);
    await luna.room.leave(true);
    await waitFor(() => playersOf(host).length === 0, 3000, "place libérée");
    await host.leave();
  });
});

describe("identité et reconnexion", () => {
  it("un téléphone rechargé retrouve son personnage avec son jeton", async () => {
    const { roomCode, hostKey } = await createRoom(server.url);
    const host = await joinAsHost(server.url, roomCode, hostKey);
    const first = await joinAsPlayer(server.url, roomCode, "Ginny");
    let firstLeaveCode = 0;
    first.room.onLeave((code: number) => (firstLeaveCode = code));

    // Même jeton, nouvelle connexion (rechargement de la page) : le pseudo envoyé est ignoré.
    const again = await joinAsPlayer(server.url, roomCode, "Autre pseudo", first.playerKey);
    expect(again.playerId).toBe(first.playerId);
    await waitFor(() => firstLeaveCode === CloseReason.REPLACED, 3000, "ancienne connexion remplacée");
    await waitFor(() => playersOf(host).length === 1);
    expect(playersOf(host)[0]).toMatchObject({ id: first.playerId, nickname: "Ginny", connected: true });

    await again.room.leave();
    await host.leave();
  });

  it("salle pleine : 6 téléphones rechargés en même temps retrouvent tous leur place", async () => {
    const { roomCode, hostKey } = await createRoom(server.url);
    const host = await joinAsHost(server.url, roomCode, hostKey);
    const display = await joinAsHost(server.url, roomCode, hostKey, "display");
    const players = await Promise.all(Array.from({ length: MAX_PLAYERS }, (_, i) => joinAsPlayer(server.url, roomCode, `Élève ${i + 1}`)));
    const reloaded = await Promise.all(players.slice(0, 6).map((p) => joinAsPlayer(server.url, roomCode, "ignoré", p.playerKey)));
    expect(reloaded.map((r) => r.playerId)).toEqual(players.slice(0, 6).map((p) => p.playerId));
    await waitFor(() => playersOf(host).length === MAX_PLAYERS && playersOf(host).every((p) => p.connected), 5000, "12 joueurs connectés");
    await Promise.all([...reloaded, ...players.slice(6)].map((p) => p.room.leave()));
    await Promise.all([host.leave(), display.leave()]);
  });

  it("une coupure réseau marque le joueur déconnecté puis la reconnexion automatique le rétablit", async () => {
    const { roomCode, hostKey } = await createRoom(server.url);
    const host = await joinAsHost(server.url, roomCode, hostKey);
    const draco = await joinAsPlayer(server.url, roomCode, "Draco");
    await waitFor(() => playersOf(host).some((p) => p.id === draco.playerId && p.connected));

    // Coupure brutale côté serveur (équivalent d'un téléphone qui perd le Wi-Fi).
    const room = matchMaker.getLocalRoomById(roomCode);
    const serverClient = room.clients.getById(draco.room.sessionId) as unknown as { ref: { terminate(): void } };
    let reconnected = false;
    // Par défaut le SDK ne se reconnecte qu'après 5 s de connexion ; la manette web abaisse aussi ce seuil.
    draco.room.reconnection.minUptime = 0;
    draco.room.onReconnect(() => (reconnected = true));
    serverClient.ref.terminate();

    await waitFor(() => playersOf(host).some((p) => p.id === draco.playerId && !p.connected), 5000, "marqué déconnecté");
    await waitFor(() => reconnected, 10_000, "reconnexion automatique du SDK");
    await waitFor(() => playersOf(host).some((p) => p.id === draco.playerId && p.connected), 5000, "marqué reconnecté");
    expect(playersOf(host)).toHaveLength(1);

    await draco.room.leave();
    await host.leave();
  });

  it("une manette ne peut pas agir pour un autre joueur ni comme hôte", async () => {
    const { roomCode, hostKey } = await createRoom(server.url);
    const host = await joinAsHost(server.url, roomCode, hostKey);
    const harry = await joinAsPlayer(server.url, roomCode, "Harry");
    const ron = await joinAsPlayer(server.url, roomCode, "Ron");
    const rejections: RejectedMessage[] = [];
    ron.room.onMessage(ServerMessage.REJECTED, (m: RejectedMessage) => rejections.push(m));
    await waitFor(() => playersOf(host).length === 2, 3000, "deux joueurs synchronisés");

    ron.room.send(ClientMessage.KICK, { aid: "kick1", playerId: harry.playerId });
    await waitFor(() => rejections.length > 0, 3000, "refus du kick");
    expect(playersOf(host)).toHaveLength(2);

    // Le changement de pseudo ne porte que sur le joueur lié à la connexion : pas de champ playerId accepté.
    ron.room.send(ClientMessage.SET_NICKNAME, { aid: "nick1", nickname: "Ronald", playerId: harry.playerId });
    await waitFor(() => playersOf(host).some((p) => p.nickname === "Ronald"));
    expect(playersOf(host).find((p) => p.id === harry.playerId)?.nickname).toBe("Harry");

    await Promise.all([harry.room.leave(), ron.room.leave(), host.leave()]);
  });

  it("une action envoyée deux fois avec le même identifiant n'est appliquée qu'une fois", async () => {
    const { roomCode, hostKey } = await createRoom(server.url);
    const host = await joinAsHost(server.url, roomCode, hostKey);
    const cho = await joinAsPlayer(server.url, roomCode, "Cho");
    cho.room.send(ClientMessage.SET_NICKNAME, { aid: "same-id", nickname: "Cho Chang" });
    cho.room.send(ClientMessage.SET_NICKNAME, { aid: "same-id", nickname: "Doublon" });
    cho.room.send(ClientMessage.SET_NICKNAME, { aid: "next-id", nickname: "Cho C" });
    await waitFor(() => playersOf(host)[0]?.nickname === "Cho C", 3000, "dernier pseudo appliqué");
    // Le doublon n'est jamais passé par l'état : on vérifie qu'un renvoi tardif ne change rien.
    cho.room.send(ClientMessage.SET_NICKNAME, { aid: "same-id", nickname: "Doublon" });
    await new Promise((r) => setTimeout(r, 200));
    expect(playersOf(host)[0]?.nickname).toBe("Cho C");
    await Promise.all([cho.room.leave(), host.leave()]);
  });
});

describe("exclusion par l'hôte", () => {
  it("l'hôte exclut un joueur, qui ne peut pas revenir avec son jeton", async () => {
    const { roomCode, hostKey } = await createRoom(server.url);
    const host = await joinAsHost(server.url, roomCode, hostKey);
    const peeves = await joinAsPlayer(server.url, roomCode, "Peeves");
    let leaveCode = 0;
    peeves.room.onLeave((code: number) => (leaveCode = code));
    await waitFor(() => playersOf(host).length === 1);

    host.send(ClientMessage.KICK, { aid: "kick-peeves", playerId: peeves.playerId });
    await waitFor(() => leaveCode === CloseReason.KICKED, 3000, "joueur exclu");
    await waitFor(() => playersOf(host).length === 0);

    expect(await expectJoinError(joinAsPlayer(server.url, roomCode, "Peeves2", peeves.playerKey))).toBe(JoinError.KICKED);
    // Un autre téléphone peut prendre la place libérée.
    const other = await joinAsPlayer(server.url, roomCode, "Peeves");
    await other.room.leave();
    await host.leave();
  });
});

describe("horloge serveur", () => {
  it("répond aux pings avec l'heure du serveur", async () => {
    const { roomCode } = await createRoom(server.url);
    const p = await joinAsPlayer(server.url, roomCode, "Luna");
    const pong = await new Promise<PongMessage>((resolve) => {
      p.room.onMessage(ServerMessage.PONG, resolve);
      p.room.send(ClientMessage.PING, { t: 1234 });
    });
    expect(pong.t).toBe(1234);
    expect(Math.abs(pong.serverTime - Date.now())).toBeLessThan(1000);
    await p.room.leave();
  });
});
