import type { Room } from "@colyseus/sdk";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  CHARACTERS,
  ClientMessage,
  HOUSE_BATTLE,
  HOUSE_IDS,
  MAZE,
  ServerMessage,
  TOURNAMENT_GAMES,
  decodeWalls,
  housePointsFrom,
  isHouseId,
  parseHistory,
  type EntityView,
  type FxMessage,
  type MazeLayout,
  type PlayerView,
  type SecretMessage,
} from "@wg/shared";
import { housesPilot, mazePilot, potionPilot, snitchPilot } from "@wg/game-logic";
import { completeProfile, createRoom, joinAsHost, joinAsPlayer, playersOf, startTestServer, waitFor, type TestPlayer } from "./helpers.ts";

/**
 * Tournoi complet de bout en bout, avec de vraies connexions : les cinq épreuves s'enchaînent seules
 * (halte dans la Grande Salle entre chacune), puis la cérémonie finale. Les « joueurs » sont des
 * pilotes automatiques qui n'utilisent que ce qu'un téléphone reçoit : l'état public et leur propre
 * recette secrète.
 */

let server: Awaited<ReturnType<typeof startTestServer>>;
let n = 0;
const aid = () => `tour-${++n}`;

beforeAll(async () => {
  server = await startTestServer({ duelFightMs: 4000, playScale: 0.08 });
});
afterAll(async () => {
  await server.stop();
});

interface Bot {
  p: TestPlayer;
  secrets: SecretMessage[];
  stop: () => void;
}

function entities(room: Room): EntityView[] {
  const map = (room.state as { entities?: Map<string, EntityView> }).entities;
  return map ? [...map.values()] : [];
}

/** Pilote automatique : joue l'épreuve en cours avec les mêmes messages qu'une manette. */
function startBot(p: TestPlayer, index: number): Bot {
  const secrets: SecretMessage[] = [];
  p.room.onMessage(ServerMessage.SECRET, (m: SecretMessage) => secrets.push(m));
  p.room.onMessage(ServerMessage.REJECTED, () => undefined);
  let seq = 0;
  let tick = 0;
  let layoutText = "";
  let walls: number[] = [];
  const timer = setInterval(() => {
    tick++;
    const s = p.room.state as { phase: string; stage: string; game: string; layout: string };
    const me = playersOf(p.room).find((x) => x.id === p.playerId);
    if (!me || s.phase !== "playing") return;
    const move = (x: number, y: number) => p.room.send(ClientMessage.MOVE, { seq: ++seq, x, y });
    const act = (action: string) => p.room.send(ClientMessage.ACTION, { aid: aid(), action });
    const now = Date.now();
    if (s.game === "duel") {
      const foes = playersOf(p.room).filter((o) => o.id !== me.id && !o.out);
      const t = foes[0];
      if (t) move(Math.sign(t.x - me.x), Math.sign(t.y - me.y) * 0.3);
      if (s.stage === "fight" && tick % 3 === 0) p.room.send(ClientMessage.SPELL, { aid: aid(), spell: "expelliarmus" });
      return;
    }
    if (s.stage !== "play") return;
    if (s.game === "snitch") {
      const d = snitchPilot({ x: me.x, y: me.y, hoops: me.progress });
      move(d.x, d.y);
      if (now >= me.readyA && tick % 7 === index % 7) act("boost");
    } else if (s.game === "potions") {
      const secret = secrets.at(-1);
      if (!secret || now < me.actionAt || tick % 2) return;
      const a = potionPilot(secret.recipe, { step: me.stat2, stirs: 0, heat: me.meter, heating: me.carry });
      if (a) act(a);
    } else if (s.game === "maze") {
      if (s.layout !== layoutText) {
        layoutText = s.layout;
        walls = decodeWalls((JSON.parse(layoutText) as MazeLayout).walls);
      }
      if (!walls.length) return;
      const layout = JSON.parse(layoutText) as MazeLayout;
      const goals =
        me.progress >= MAZE.relicsToExit
          ? new Set([layout.exit])
          : new Set(entities(p.room).filter((e) => e.kind === "relic").map((e) => e.y * MAZE.cols + e.x));
      const d = mazePilot({ x: me.x, y: me.y, dx: me.vx, dy: me.vy }, walls, MAZE.cols, goals);
      move(d.x, d.y);
      if (now >= me.readyA && tick % 11 === 0) act("revelio");
    } else if (s.game === "houses") {
      const house = isHouseId(me.house) ? me.house : "gryffindor";
      const d = housesPilot({ x: me.x, y: me.y, carrying: me.carry }, entities(p.room).filter((e) => e.kind === "relic"), HOUSE_BATTLE.bases[house]);
      move(d.x, d.y);
      if (now >= me.readyA && tick % 5 === index % 5) act("attack");
    }
  }, 100);
  return { p, secrets, stop: () => clearInterval(timer) };
}

async function playTournament(count: number) {
  const { roomCode, hostKey } = await createRoom(server.url);
  const host = await joinAsHost(server.url, roomCode, hostKey);
  const display = await joinAsHost(server.url, roomCode, hostKey, "display");
  const fx: FxMessage[] = [];
  let displaySecrets = 0;
  display.onMessage(ServerMessage.FX, (batch: FxMessage[]) => fx.push(...batch));
  display.onMessage(ServerMessage.SECRET, () => displaySecrets++);
  host.onMessage(ServerMessage.SECRET, () => displaySecrets++);
  host.onMessage(ServerMessage.REJECTED, () => undefined);

  const players: TestPlayer[] = [];
  for (let i = 0; i < count; i++) {
    const p = await joinAsPlayer(server.url, roomCode, `Sorcier ${count}-${i + 1}`);
    await completeProfile(p, host, { character: CHARACTERS[i % CHARACTERS.length]!.id, house: HOUSE_IDS[i % 4]! });
    p.room.send(ClientMessage.READY, { aid: aid(), ready: true });
    players.push(p);
  }
  await waitFor(() => playersOf(host).filter((p) => p.ready).length === count, 5000, "tous prêts");
  const bots = players.map((p, i) => startBot(p, i));

  // Suivi du déroulé vu par l'écran : phase / épreuve / étape.
  const timeline: string[] = [];
  const stats: Record<string, { progress: number; bank: number }> = {};
  const hostState = host.state as { phase: string; game: string; stage: string; nextGame: string; bank: Map<string, number> };
  const watch = setInterval(() => {
    const key = `${hostState.phase}/${hostState.phase === "hall" ? hostState.nextGame : hostState.game}/${hostState.stage}`;
    if (timeline.at(-1) !== key) timeline.push(key);
    if (hostState.phase === "playing" && hostState.stage === "play") {
      const g = (stats[hostState.game] ??= { progress: 0, bank: 0 });
      g.progress = Math.max(g.progress, ...playersOf(host).map((p) => p.progress));
      g.bank = Math.max(g.bank, [...(hostState.bank?.values() ?? [])].reduce((a, b) => a + b, 0));
    }
  }, 20);

  host.send(ClientMessage.START, { aid: aid() });
  await waitFor(() => hostState.phase === "final" && hostState.stage === "end", 150_000, `fin du tournoi à ${count}`);
  clearInterval(watch);
  const last = `final/${hostState.game}/end`;
  if (timeline.at(-1) !== last) timeline.push(last);
  for (const b of bots) b.stop();
  return { roomCode, host, display, players, bots, fx, displaySecrets, timeline, stats };
}

describe("Tournoi complet : cinq épreuves enchaînées puis cérémonie finale", () => {
  for (const count of [2, 4, 8, 12]) {
    it.concurrent(
      `à ${count} sorciers`,
      async () => {
        const t = await playTournament(count);
        const { host, timeline } = t;

        // Ordre des épreuves, haltes dans la Grande Salle, puis la cérémonie finale.
        const games = timeline.filter((k) => k.startsWith("playing/")).map((k) => k.split("/")[1]);
        expect([...new Set(games)]).toEqual([...TOURNAMENT_GAMES]);
        for (const g of ["snitch", "potions", "maze", "houses"]) {
          expect(timeline).toContain(`hall/${g}/interlude`);
          for (const stage of ["intro", "countdown", "play", "results"]) expect(timeline).toContain(`playing/${g}/${stage}`);
        }
        const finals = timeline.filter((k) => k.startsWith("final/")).map((k) => k.split("/")[2]);
        expect(finals).toEqual(["houses", "trophy", "champions", "end"]);

        // Chaque épreuve a vraiment été jouée par les pilotes.
        expect(t.stats.snitch!.progress).toBeGreaterThanOrEqual(2);
        expect(t.stats.potions!.progress).toBeGreaterThanOrEqual(1);
        expect(t.stats.maze!.progress).toBeGreaterThanOrEqual(1);
        expect(t.stats.houses!.bank).toBeGreaterThanOrEqual(1);
        expect(t.fx.some((f) => f.k === "arena" && f.e === "hoop")).toBe(true);
        expect(t.fx.some((f) => f.k === "arena" && f.e === "brew")).toBe(true);

        // Scores : chaque sorcier a des points pour les cinq épreuves, et son total en est la somme.
        const views = playersOf(host);
        for (const p of views) {
          const h = parseHistory(p.history);
          expect(Object.keys(h).sort()).toEqual([...TOURNAMENT_GAMES].sort());
          expect(p.score).toBe(Object.values(h).reduce((a, b) => a + b, 0));
        }
        // Maisons : à chaque épreuve, la moyenne de leurs membres (une petite maison n'est pas désavantagée).
        const housePoints = (host.state as { housePoints: Map<string, number> }).housePoints;
        for (const house of new Set(views.map((p) => p.house))) {
          const members = views.filter((p) => p.house === house);
          const expected = TOURNAMENT_GAMES.reduce((sum, g) => sum + housePointsFrom(members.map((m) => parseHistory(m.history)[g]!)), 0);
          expect(housePoints.get(house)).toBe(expected);
        }
        const winners = (host.state as { gameWinners: Map<string, string> }).gameWinners;
        expect([...winners.keys()].sort()).toEqual([...TOURNAMENT_GAMES].sort());

        // Recette secrète : reçue par chaque joueur pour lui seul, jamais par les écrans, jamais dans l'état public.
        expect(t.displaySecrets).toBe(0);
        for (const b of t.bots) expect(b.secrets.length).toBeGreaterThanOrEqual(1);
        expect(JSON.stringify(host.state.toJSON())).not.toMatch(/"steps"|"ing"/);

        // L'hôte relance un nouveau tournoi depuis la remise du trophée : tout repart de zéro.
        host.send(ClientMessage.START, { aid: aid() });
        await waitFor(() => (host.state as { phase: string }).phase === "intro", 5000, "nouveau tournoi");
        expect(playersOf(host).every((p) => p.score === 0 && p.history === "")).toBe(true);
        expect((host.state as { gameWinners: Map<string, string> }).gameWinners.size).toBe(0);
        host.send(ClientMessage.END, { aid: aid() });
        await waitFor(() => (host.state as { phase: string }).phase === "lobby", 5000, "retour au salon");

        await Promise.all([...t.players.map((p) => p.room.leave().catch(() => 0)), host.leave().catch(() => 0), t.display.leave().catch(() => 0)]);
      },
      240_000,
    );
  }
});

describe("Épreuves : contrôles du serveur", () => {
  it("refuse une action hors épreuve ou mal formée, met en pause et reprend une épreuve, l'hôte écourte la halte", async () => {
    const { roomCode, hostKey } = await createRoom(server.url);
    const host = await joinAsHost(server.url, roomCode, hostKey);
    const players: TestPlayer[] = [];
    for (let i = 0; i < 2; i++) {
      const p = await joinAsPlayer(server.url, roomCode, `Contrôle ${i + 1}`);
      await completeProfile(p, host, { character: CHARACTERS[i]!.id, house: HOUSE_IDS[i]! });
      p.room.send(ClientMessage.READY, { aid: aid(), ready: true });
      players.push(p);
    }
    await waitFor(() => playersOf(host).filter((p) => p.ready).length === 2);
    const a = players[0]!;
    const rejections: string[] = [];
    a.room.onMessage(ServerMessage.REJECTED, (m: { reason: string }) => rejections.push(m.reason));
    a.room.send(ClientMessage.ACTION, { aid: aid(), action: "boost" });
    await waitFor(() => rejections.length === 1);
    expect(rejections[0]).toMatch(/Aucune épreuve/);

    const s = host.state as { phase: string; stage: string; game: string; nextGame: string; paused: boolean; phaseEndsAt: number };
    host.send(ClientMessage.START, { aid: aid() });
    await waitFor(() => s.phase === "playing" && s.game === "duel", 8000);
    // Le duel se termine au chrono (personne ne joue) : halte, puis l'hôte lance la suite sans attendre.
    await waitFor(() => s.phase === "hall" && s.stage === "interlude", 15_000, "halte");
    expect(s.nextGame).toBe("snitch");
    host.send(ClientMessage.PLAY, { aid: aid() });
    await waitFor(() => s.phase === "playing" && s.game === "snitch", 3000, "course lancée par l'hôte");
    await waitFor(() => s.stage === "play", 5000);
    a.room.send(ClientMessage.ACTION, { aid: aid(), action: "fly" });
    await waitFor(() => rejections.length === 2);
    expect(rejections[1]).toMatch(/inconnue/);
    // Pause : le chrono se fige, une action est refusée ; reprise.
    host.send(ClientMessage.PAUSE, { aid: aid(), paused: true });
    await waitFor(() => s.paused && s.phaseEndsAt === 0);
    a.room.send(ClientMessage.ACTION, { aid: aid(), action: "boost" });
    await waitFor(() => rejections.length === 3);
    expect(rejections[2]).toMatch(/pause/);
    host.send(ClientMessage.PAUSE, { aid: aid(), paused: false });
    await waitFor(() => !s.paused && s.phaseEndsAt > 0);
    a.room.send(ClientMessage.ACTION, { aid: aid(), action: "boost" });
    await waitFor(() => (playersOf(host).find((p) => p.id === a.playerId)?.readyA ?? 0) > Date.now(), 2000, "boost accepté");
    // Un sort du salon n'a pas sa place dans une épreuve.
    a.room.send(ClientMessage.SPELL, { aid: aid(), spell: "lumos" });
    await waitFor(() => rejections.length === 4);
    expect(rejections[3]).toMatch(/boutons de l'épreuve/);
    await Promise.all([...players.map((p) => p.room.leave()), host.leave()]);
  }, 60_000);
});
