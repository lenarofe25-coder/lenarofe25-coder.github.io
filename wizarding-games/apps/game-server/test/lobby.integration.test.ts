import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ClientMessage, HALL, JoinError, MAX_PLAYERS, CHARACTERS, HOUSE_IDS } from "@wg/shared";
import {
  completeProfile,
  createRoom,
  expectJoinError,
  joinAsHost,
  joinAsPlayer,
  nextRejection,
  playersOf,
  startTestServer,
  waitFor,
  type TestPlayer,
} from "./helpers.ts";
import type { Room } from "@colyseus/sdk";

let server: Awaited<ReturnType<typeof startTestServer>>;
let aidCounter = 0;
const aid = () => `action-${++aidCounter}`;
const me = (host: Room, p: TestPlayer) => playersOf(host).find((x) => x.id === p.playerId)!;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeAll(async () => {
  server = await startTestServer();
});
afterAll(async () => {
  await server.stop();
});

async function setup(names: string[]) {
  const { roomCode, hostKey } = await createRoom(server.url);
  const host = await joinAsHost(server.url, roomCode, hostKey);
  const players: TestPlayer[] = [];
  for (const n of names) players.push(await joinAsPlayer(server.url, roomCode, n));
  await waitFor(() => playersOf(host).length === names.length);
  const close = async () => Promise.all([...players.map((p) => p.room.leave().catch(() => 0)), host.leave().catch(() => 0)]);
  return { roomCode, hostKey, host, players, close };
}

describe("profil du sorcier", () => {
  it("personnage, maison, baguette et couleur sont appliqués par le serveur", async () => {
    const { host, players, close } = await setup(["Léna"]);
    await completeProfile(players[0]!, host, { character: "harry", house: "gryffindor", wand: "houx.phenix.275.classique", color: "emeraude" });
    expect(me(host, players[0]!)).toMatchObject({ character: "harry", house: "gryffindor", wand: "houx.phenix.275.classique", color: "emeraude", look: "", sortedByHat: false });
    await close();
  });

  it("un personnage de la saga ne peut être incarné que par un joueur", async () => {
    const { host, players, close } = await setup(["Léna", "Max"]);
    await completeProfile(players[0]!, host, { character: "hermione", house: "gryffindor" });
    const reason = nextRejection(players[1]!.room);
    players[1]!.room.send(ClientMessage.PROFILE, { aid: aid(), character: "hermione" });
    expect(await reason).toBe("Hermione Granger est déjà incarné par Léna.");
    // Libéré dès que Léna change de personnage.
    await completeProfile(players[0]!, host, { character: "luna", house: "ravenclaw" });
    await completeProfile(players[1]!, host, { character: "hermione", house: "gryffindor" });
    await close();
  });

  it("le sorcier personnalisé règle son apparence, sans accessoire réservé", async () => {
    const { host, players, close } = await setup(["Léna", "Max"]);
    await completeProfile(players[0]!, host, { character: "custom", house: "hufflepuff", look: "bun.auburn.s3.hazel.round.glasses+freckles" });
    expect(me(host, players[0]!).look).toBe("bun.auburn.s3.hazel.round.glasses+freckles");
    await completeProfile(players[1]!, host, { character: "custom", house: "hufflepuff", look: "crop.black.s5.dark.oval." });

    let reason = nextRejection(players[0]!.room);
    players[0]!.room.send(ClientMessage.PROFILE, { aid: aid(), look: "messy.black.s2.green.oval.scar" });
    expect(await reason).toBe("Apparence invalide.");
    // Passer à un personnage de la saga efface l'apparence personnalisée.
    await completeProfile(players[0]!, host, { character: "neville", house: "gryffindor" });
    expect(me(host, players[0]!).look).toBe("");
    reason = nextRejection(players[0]!.room);
    players[0]!.room.send(ClientMessage.PROFILE, { aid: aid(), look: "crop.black.s5.dark.oval." });
    expect(await reason).toMatch(/personnalisé/);
    await close();
  });

  it("le Choixpeau attribue une vraie maison", async () => {
    const { host, players, close } = await setup(["Léna"]);
    players[0]!.room.send(ClientMessage.PROFILE, { aid: aid(), house: "hat" });
    await waitFor(() => me(host, players[0]!).sortedByHat);
    expect(HOUSE_IDS).toContain(me(host, players[0]!).house);
    await close();
  });

  it("prêt seulement avec un profil complet ; toute modification annule le « prêt »", async () => {
    const { host, players, close } = await setup(["Léna"]);
    const p = players[0]!;
    let reason = nextRejection(p.room);
    p.room.send(ClientMessage.READY, { aid: aid(), ready: true });
    expect(await reason).toBe("Choisis ton personnage.");
    p.room.send(ClientMessage.PROFILE, { aid: aid(), character: "ginny" });
    await waitFor(() => me(host, p).character === "ginny");
    reason = nextRejection(p.room);
    p.room.send(ClientMessage.READY, { aid: aid(), ready: true });
    expect(await reason).toBe("Choisis ta maison.");

    await completeProfile(p, host, { character: "ginny", house: "gryffindor" });
    p.room.send(ClientMessage.READY, { aid: aid(), ready: true });
    await waitFor(() => me(host, p).ready);
    p.room.send(ClientMessage.PROFILE, { aid: aid(), color: "rubis" });
    await waitFor(() => me(host, p).color === "rubis");
    expect(me(host, p).ready).toBe(false);
    await close();
  });
});

describe("Grande Salle : déplacements", () => {
  it("le joystick déplace le sorcier côté serveur, dans les limites de la salle", async () => {
    const { host, players, close } = await setup(["Léna", "Max"]);
    const [a, b] = players as [TestPlayer, TestPlayer];
    const startA = { ...me(host, a) };
    const startB = { ...me(host, b) };
    a.room.send(ClientMessage.MOVE, { seq: 1, x: 1, y: 0 });
    b.room.send(ClientMessage.MOVE, { seq: 1, x: -1, y: -1 });
    await waitFor(() => me(host, a).x > startA.x + 50 && me(host, b).y < startB.y - 20, 3000, "déplacements simultanés");
    expect(me(host, a).facing).toBe(1);
    expect(me(host, b).facing).toBe(-1);

    // Entrée en retard (numéro inférieur) : ignorée.
    a.room.send(ClientMessage.MOVE, { seq: 0, x: -1, y: 0 });
    const x1 = me(host, a).x;
    await sleep(200);
    expect(me(host, a).x).toBeGreaterThan(x1);

    // Valeurs hors bornes normalisées, puis arrêt.
    a.room.send(ClientMessage.MOVE, { seq: 2, x: 50, y: 0 });
    await waitFor(() => me(host, a).x === HALL.floor.maxX, 8000, "bord droit atteint");
    a.room.send(ClientMessage.MOVE, { seq: 3, x: 0, y: 0 });
    b.room.send(ClientMessage.MOVE, { seq: 2, x: 0, y: 0 });
    await sleep(150);
    const frozen = me(host, b).x;
    await sleep(250);
    expect(me(host, b).x).toBe(frozen);
    await close();
  });

  it("après un rechargement, la manette repart de seq 1 et pilote toujours le même sorcier", async () => {
    const { roomCode, host, players, close } = await setup(["Léna"]);
    const a = players[0]!;
    a.room.send(ClientMessage.MOVE, { seq: 10, x: 0, y: 0 });
    const reloaded = await joinAsPlayer(server.url, roomCode, "ignoré", a.playerKey);
    const x0 = me(host, a).x;
    reloaded.room.send(ClientMessage.MOVE, { seq: 1, x: -1, y: 0 });
    await waitFor(() => me(host, a).x < x0 - 30, 3000, "déplacement après rechargement");
    reloaded.room.send(ClientMessage.MOVE, { seq: 2, x: 0, y: 0 });
    await reloaded.room.leave();
    await close();
  });

  it("12 sorciers se déplacent en même temps", async () => {
    const { host, players, close } = await setup(Array.from({ length: MAX_PLAYERS }, (_, i) => `Élève ${i + 1}`));
    const before = new Map(playersOf(host).map((p) => [p.id, p.y]));
    players.forEach((p) => p.room.send(ClientMessage.MOVE, { seq: 1, x: 0, y: -1 }));
    await waitFor(() => playersOf(host).every((p) => p.y < before.get(p.id)! - 20), 3000, "tous bougent");
    await close();
  });
});

describe("sorts du salon", () => {
  it("Lumos, Wingardium Leviosa, Avis : effets, compteur d'animation et temps de recharge", async () => {
    const { host, players, close } = await setup(["Léna"]);
    const p = players[0]!;
    p.room.send(ClientMessage.SPELL, { aid: aid(), spell: "lumos" });
    await waitFor(() => me(host, p).lumos === true && me(host, p).spellSeq === 1);
    const reason = nextRejection(p.room);
    p.room.send(ClientMessage.SPELL, { aid: aid(), spell: "lumos" });
    expect(await reason).toMatch(/recharge/);

    p.room.send(ClientMessage.SPELL, { aid: aid(), spell: "leviosa" });
    await waitFor(() => me(host, p).levitateUntil > Date.now() && me(host, p).spell === "leviosa");
    p.room.send(ClientMessage.SPELL, { aid: aid(), spell: "avis" });
    await waitFor(() => me(host, p).spell === "avis" && me(host, p).spellSeq === 3);

    await sleep(650);
    p.room.send(ClientMessage.SPELL, { aid: aid(), spell: "lumos" });
    await waitFor(() => me(host, p).lumos === false);

    const unknown = nextRejection(p.room);
    p.room.send(ClientMessage.SPELL, { aid: aid(), spell: "avadakedavra" });
    expect(await unknown).toBe("Sort inconnu.");
    await close();
  });
});

describe("lancement, cérémonie, pause, arrêt", () => {
  async function readyRoom() {
    const ctx = await setup(["Léna", "Max", "Zoé"]);
    const [a, b, c] = ctx.players as [TestPlayer, TestPlayer, TestPlayer];
    await completeProfile(a, ctx.host, { character: "harry", house: "gryffindor" });
    await completeProfile(b, ctx.host, { character: "draco", house: "slytherin" });
    await completeProfile(c, ctx.host, { character: "luna", house: "gryffindor" });
    return ctx;
  }
  const readyAll = async (host: Room, players: TestPlayer[]) => {
    players.forEach((p) => p.room.send(ClientMessage.READY, { aid: aid(), ready: true }));
    await waitFor(() => playersOf(host).every((p) => p.ready));
  };

  it("seul l'hôte lance, et seulement quand tout le monde est prêt", async () => {
    const { host, players, close } = await readyRoom();
    let reason = nextRejection(players[0]!.room);
    players[0]!.room.send(ClientMessage.START, { aid: aid() });
    expect(await reason).toMatch(/rôle/);
    reason = nextRejection(host);
    host.send(ClientMessage.START, { aid: aid() });
    expect(await reason).toBe("3 sorciers ne sont pas encore prêts.");
    await readyAll(host, players);
    host.send(ClientMessage.START, { aid: aid() });
    await waitFor(() => host.state.phase === "intro");
    await close();
  });

  it("la cérémonie défile au rythme du serveur, maison par maison, et verrouille le salon", async () => {
    const { roomCode, host, players, close } = await readyRoom();
    await readyAll(host, players);
    const seen: string[] = [];
    host.onStateChange((s: { stage: string }) => {
      if (seen.at(-1) !== s.stage) seen.push(s.stage);
    });
    host.send(ClientMessage.START, { aid: aid() });
    await waitFor(() => host.state.stage === "opening");
    expect(host.state.phaseEndsAt).toBeGreaterThan(Date.now() - 100);

    // Pendant la cérémonie : pas de nouvel élève, profil figé, Leviosa interdit, acclamations comptées.
    expect(await expectJoinError(joinAsPlayer(server.url, roomCode, "Retardataire"))).toBe(JoinError.GAME_STARTED);
    let reason = nextRejection(players[0]!.room);
    players[0]!.room.send(ClientMessage.PROFILE, { aid: aid(), color: "rubis" });
    expect(await reason).toMatch(/figé/);
    reason = nextRejection(players[0]!.room);
    players[0]!.room.send(ClientMessage.SPELL, { aid: aid(), spell: "leviosa" });
    expect(await reason).toMatch(/pas utilisable/);
    players[0]!.room.send(ClientMessage.SPELL, { aid: aid(), spell: "cheer" });
    players[2]!.room.send(ClientMessage.SPELL, { aid: aid(), spell: "cheer" });
    players[1]!.room.send(ClientMessage.SPELL, { aid: aid(), spell: "cheer" });
    await waitFor(() => host.state.houseCheers.get("gryffindor") === 2 && host.state.houseCheers.get("slytherin") === 1);

    await waitFor(() => host.state.phase === "playing", 5000, "fin de la cérémonie");
    // Maisons sans joueur sautées, ordre traditionnel ; la cérémonie enchaîne sur le Duel.
    expect(seen.filter((s) => s !== "").slice(0, 5)).toEqual(["opening", "house:gryffindor", "house:slytherin", "finale", "arena"]);
    expect(host.state.game).toBe("duel");
    await close();
  });

  it("la pause fige la cérémonie ; la reprise repart du temps restant", async () => {
    const { host, players, close } = await readyRoom();
    await readyAll(host, players);
    host.send(ClientMessage.START, { aid: aid() });
    await waitFor(() => host.state.stage === "opening");
    host.send(ClientMessage.PAUSE, { aid: aid(), paused: true });
    await waitFor(() => host.state.paused === true);
    expect(host.state.phaseEndsAt).toBe(0);
    expect(host.state.pausedRemainingMs).toBeGreaterThan(0);
    const reason = nextRejection(players[0]!.room);
    players[0]!.room.send(ClientMessage.SPELL, { aid: aid(), spell: "cheer" });
    expect(await reason).toMatch(/pause/);
    await sleep(800); // bien plus que l'étape entière (350 ms à l'échelle des tests)
    expect(host.state.stage).toBe("opening");
    host.send(ClientMessage.PAUSE, { aid: aid(), paused: false });
    await waitFor(() => host.state.stage === "house:gryffindor", 2000, "reprise");
    await close();
  });

  it("une manette rechargée pendant la cérémonie retrouve son profil", async () => {
    const { roomCode, host, players, close } = await readyRoom();
    await readyAll(host, players);
    host.send(ClientMessage.START, { aid: aid() });
    await waitFor(() => host.state.phase === "intro");
    const back = await joinAsPlayer(server.url, roomCode, "ignoré", players[1]!.playerKey);
    expect(back.playerId).toBe(players[1]!.playerId);
    expect(me(host, players[1]!)).toMatchObject({ character: "draco", house: "slytherin", ready: true });
    await back.room.leave();
    await close();
  });

  it("l'hôte arrête le tournoi : retour au salon, profils conservés, entrées rouvertes", async () => {
    const { roomCode, host, players, close } = await readyRoom();
    await readyAll(host, players);
    host.send(ClientMessage.START, { aid: aid() });
    await waitFor(() => host.state.phase === "intro");
    host.send(ClientMessage.END, { aid: aid() });
    await waitFor(() => host.state.phase === "lobby" && host.state.stage === "");
    expect(me(host, players[0]!)).toMatchObject({ character: "harry", ready: true });
    const late = await joinAsPlayer(server.url, roomCode, "Retardataire");
    await late.room.leave();
    await close();
  });
});

describe("cohérence du contenu", () => {
  it("12 joueurs peuvent tous incarner un personnage différent", async () => {
    const { host, players, close } = await setup(Array.from({ length: MAX_PLAYERS }, (_, i) => `Élève ${i + 1}`));
    await Promise.all(players.map((p, i) => completeProfile(p, host, { character: CHARACTERS[i]!.id, house: CHARACTERS[i]!.house })));
    expect(new Set(playersOf(host).map((p) => p.character)).size).toBe(MAX_PLAYERS);
    await close();
  });
});

describe("choix libres et état partagé", () => {
  it("le choix de la maison est libre : les 12 sorciers peuvent tous rejoindre la même maison", async () => {
    const { host, players, close } = await setup(Array.from({ length: MAX_PLAYERS }, (_, i) => `Lion ${i + 1}`));
    await Promise.all(players.map((p, i) => completeProfile(p, host, { character: CHARACTERS[i]!.id, house: "gryffindor" })));
    expect(playersOf(host).every((p) => p.house === "gryffindor" && !p.sortedByHat)).toBe(true);
    // Changer d'avis reste possible à tout moment dans le salon.
    players[0]!.room.send(ClientMessage.PROFILE, { aid: aid(), house: "hufflepuff" });
    await waitFor(() => me(host, players[0]!).house === "hufflepuff");
    await close();
  });

  it("toutes les manettes et l'écran voient exactement la même salle", async () => {
    const { roomCode, hostKey, host, players, close } = await setup(Array.from({ length: 8 }, (_, i) => `Élève ${i + 1}`));
    const display = await joinAsHost(server.url, roomCode, hostKey, "display");
    await Promise.all(players.map((p, i) => completeProfile(p, host, { character: CHARACTERS[i]!.id, house: HOUSE_IDS[i % 4]! })));
    const summary = (room: Room) =>
      JSON.stringify(
        playersOf(room)
          .map((p) => [p.id, p.nickname, p.character, p.house, p.wand, p.color, p.ready])
          .sort(),
      );
    const expected = summary(host);
    await waitFor(() => [display, ...players.map((p) => p.room)].every((r) => summary(r) === expected), 3000, "états identiques");
    await display.leave();
    await close();
  });
});
