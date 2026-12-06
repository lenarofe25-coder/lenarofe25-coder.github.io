import type { Room } from "@colyseus/sdk";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ARENA,
  CHARACTERS,
  ClientMessage,
  DUEL_HP,
  DUEL_SPELLS,
  HALL,
  HOUSE_IDS,
  JoinError,
  ServerMessage,
  duelPoints,
  housePointsFrom,
  type FxMessage,
  type PlayerView,
} from "@wg/shared";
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

let server: Awaited<ReturnType<typeof startTestServer>>;
let n = 0;
const aid = () => `duel-${++n}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeAll(async () => {
  // Combat limité à 45 s : largement assez pour que des bots se départagent par élimination.
  server = await startTestServer({ duelFightMs: 45_000 });
});
afterAll(async () => {
  await server.stop();
});

interface Table {
  roomCode: string;
  host: Room;
  display: Room;
  fx: FxMessage[];
  players: TestPlayer[];
  close: () => Promise<unknown>;
}

/** Salle avec N sorciers prêts, un hôte et un écran ; le tournoi est lancé et la cérémonie écourtée jusqu'au duel. */
async function duelTable(count: number, { toFight = true } = {}): Promise<Table> {
  const { roomCode, hostKey } = await createRoom(server.url);
  const host = await joinAsHost(server.url, roomCode, hostKey);
  const display = await joinAsHost(server.url, roomCode, hostKey, "display");
  const fx: FxMessage[] = [];
  display.onMessage(ServerMessage.FX, (batch: FxMessage[]) => fx.push(...batch));
  const players: TestPlayer[] = [];
  for (let i = 0; i < count; i++) {
    const p = await joinAsPlayer(server.url, roomCode, `Duelliste ${i + 1}`);
    await completeProfile(p, host, { character: CHARACTERS[i]!.id, house: HOUSE_IDS[i % 4]! });
    p.room.send(ClientMessage.READY, { aid: aid(), ready: true });
    players.push(p);
  }
  await waitFor(() => playersOf(host).filter((p) => p.ready).length === count, 5000, "tous prêts");
  host.send(ClientMessage.START, { aid: aid() });
  await waitFor(() => host.state.phase === "playing", 8000, "duel lancé après la cérémonie");
  if (toFight) await waitFor(() => host.state.stage === "fight", 5000, "combat");
  const close = () => Promise.all([...players.map((p) => p.room.leave().catch(() => 0)), host.leave().catch(() => 0), display.leave().catch(() => 0)]);
  return { roomCode, host, display, fx, players, close };
}

const view = (host: Room, p: TestPlayer) => playersOf(host).find((x) => x.id === p.playerId) as PlayerView;

/** Un « joueur » automatique : marche vers l'adversaire le plus proche (sa visée suit) et lance des sorts. */
function bot(p: TestPlayer, host: Room, seed: number) {
  let seq = 0;
  let tick = 0;
  const timer = setInterval(() => {
    tick++;
    const me = view(host, p);
    if (!me || me.out || host.state.stage !== "fight") return;
    const foes = playersOf(host).filter((o) => o.id !== me.id && !o.out);
    if (!foes.length) return;
    foes.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
    const t = foes[0]!;
    const dx = t.x - me.x;
    const dy = t.y - me.y;
    const len = Math.hypot(dx, dy) || 1;
    p.room.send(ClientMessage.MOVE, { seq: ++seq, x: dx / len, y: dy / len });
    const roll = (tick + seed) % 13;
    const spell = roll === 0 ? "confringo" : roll === 5 ? "stupefix" : roll === 9 ? "protego" : "expelliarmus";
    p.room.send(ClientMessage.SPELL, { aid: aid(), spell });
  }, 90);
  return () => clearInterval(timer);
}

describe("Duel de sorciers : déroulé", () => {
  it("présentation de l'arène, des duellistes, compte à rebours, combat ; sorts refusés avant le signal", async () => {
    const t = await duelTable(2, { toFight: false });
    const stages: string[] = [t.host.state.stage];
    t.host.onStateChange((s: { stage: string }) => {
      if (stages.at(-1) !== s.stage) stages.push(s.stage);
    });
    // Tous les duellistes sont placés dans l'arène, avec leurs PV complets.
    for (const p of playersOf(t.host)) {
      expect(p.hp).toBe(DUEL_HP);
      expect(p.out).toBe(false);
      expect(p.x).toBeGreaterThanOrEqual(ARENA.floor.minX);
      expect(p.y).toBeGreaterThanOrEqual(ARENA.floor.minY);
    }
    const reason = nextRejection(t.players[0]!.room);
    t.players[0]!.room.send(ClientMessage.SPELL, { aid: aid(), spell: "expelliarmus" });
    expect(await reason).toMatch(/pas encore commencé|signal/);
    await waitFor(() => t.host.state.stage === "fight", 5000);
    expect(stages.filter((s) => s !== "")).toEqual(expect.arrayContaining(["roster", "countdown", "fight"]));
    // Un sort du salon n'a pas sa place dans un duel.
    const r2 = nextRejection(t.players[0]!.room);
    t.players[0]!.room.send(ClientMessage.SPELL, { aid: aid(), spell: "lumos" });
    expect(await r2).toMatch(/duel/);
    await t.close();
  });

  it("Expelliarmus touche, Protego bloque réellement, dégâts calculés par le serveur", async () => {
    const t = await duelTable(2);
    const [a, b] = t.players as [TestPlayer, TestPlayer];
    // Un sort accepté est confirmé (spellSeq) et jamais refusé à la manette.
    const refusals: string[] = [];
    for (const p of [a, b]) p.room.onMessage(ServerMessage.REJECTED, (r: { reason: string }) => refusals.push(r.reason));
    // Face à face sur la même ligne (départs à 2 joueurs) : a tire, b se protège.
    b.room.send(ClientMessage.SPELL, { aid: aid(), spell: "protego" });
    await waitFor(() => view(t.host, b).shieldUntil > 0);
    a.room.send(ClientMessage.SPELL, { aid: aid(), spell: "expelliarmus" });
    await waitFor(() => t.fx.some((f) => f.k === "block" && f.target === b.playerId), 3000, "bouclier");
    expect(view(t.host, b).hp).toBe(DUEL_HP);

    await sleep(DUEL_SPELLS.protego.durationMs + 200);
    a.room.send(ClientMessage.SPELL, { aid: aid(), spell: "expelliarmus" });
    await waitFor(() => view(t.host, b).hp < DUEL_HP, 3000, "touché");
    expect(view(t.host, b).hp).toBe(DUEL_HP - DUEL_SPELLS.expelliarmus.damage);
    expect(view(t.host, b).hitSeq).toBe(1);
    expect(refusals).toEqual([]);
    expect(view(t.host, a).spellSeq).toBe(2);
    expect(view(t.host, a).spell).toBe("expelliarmus");
    expect(view(t.host, b).spellSeq).toBe(1);
    const hit = t.fx.find((f) => f.k === "hit");
    expect(hit).toMatchObject({ target: b.playerId, by: a.playerId, spell: "expelliarmus" });
    // Le projectile était visible dans l'état pendant son vol, puis a disparu.
    expect(t.host.state.projectiles.size).toBe(0);
    await t.close();
  });

  it("projectiles synchronisés : trajectoire publiée (départ, vitesse, heure) à tous les écrans", async () => {
    const t = await duelTable(2);
    const seen: { x0: number; vx: number; t0: number }[] = [];
    t.display.onStateChange((s: { projectiles: Map<string, { x0: number; vx: number; t0: number }> }) => {
      s.projectiles.forEach((p) => seen.push({ x0: p.x0, vx: p.vx, t0: p.t0 }));
    });
    t.players[0]!.room.send(ClientMessage.SPELL, { aid: aid(), spell: "stupefix" });
    await waitFor(() => seen.length > 0, 3000, "projectile publié");
    expect(Math.abs(seen[0]!.vx)).toBeCloseTo(DUEL_SPELLS.stupefix.speed, 0);
    expect(seen[0]!.t0).toBeGreaterThan(Date.now() - 2000);
    await t.close();
  });

  it("Stupefix immobilise : le joystick et les sorts de la victime sont ignorés", async () => {
    const t = await duelTable(2);
    const [a, b] = t.players as [TestPlayer, TestPlayer];
    a.room.send(ClientMessage.SPELL, { aid: aid(), spell: "stupefix" });
    await waitFor(() => view(t.host, b).stunUntil > Date.now(), 3000, "stupéfixé");
    const x = view(t.host, b).x;
    b.room.send(ClientMessage.MOVE, { seq: 1, x: -1, y: 0 });
    const reason = nextRejection(b.room);
    b.room.send(ClientMessage.SPELL, { aid: aid(), spell: "expelliarmus" });
    expect(await reason).toMatch(/stupéfixé/);
    await sleep(300);
    expect(view(t.host, b).x).toBe(x);
    expect(t.fx.some((f) => f.k === "stun")).toBe(true);
    await t.close();
  });

  it("pause pendant le combat : tout est figé, les sorts en vol repartent d'où ils étaient", async () => {
    const t = await duelTable(2);
    t.players[0]!.room.send(ClientMessage.SPELL, { aid: aid(), spell: "confringo" });
    await waitFor(() => t.host.state.projectiles.size === 1, 3000, "boule de feu en vol");
    t.host.send(ClientMessage.PAUSE, { aid: aid(), paused: true });
    await waitFor(() => t.host.state.paused === true);
    expect(t.host.state.pausedAt).toBeGreaterThan(0);
    expect(t.host.state.phaseEndsAt).toBe(0);
    const proj = [...t.host.state.projectiles.values()][0] as { t0: number };
    const t0 = proj.t0;
    const reason = nextRejection(t.players[1]!.room);
    t.players[1]!.room.send(ClientMessage.SPELL, { aid: aid(), spell: "protego" });
    expect(await reason).toMatch(/pause/);
    await sleep(600);
    expect(t.host.state.projectiles.size).toBe(1);
    t.host.send(ClientMessage.PAUSE, { aid: aid(), paused: false });
    await waitFor(() => !t.host.state.paused);
    const after = [...t.host.state.projectiles.values()][0] as { t0: number } | undefined;
    if (after) expect(after.t0).toBeGreaterThanOrEqual(t0 + 550);
    await waitFor(() => t.fx.some((f) => f.k === "boom"), 4000, "explosion après la reprise");
    await t.close();
  });

  it("une manette rechargée pendant le duel retrouve son sorcier, ses PV, et peut rejouer", async () => {
    const t = await duelTable(2);
    const [a, b] = t.players as [TestPlayer, TestPlayer];
    a.room.send(ClientMessage.SPELL, { aid: aid(), spell: "expelliarmus" });
    await waitFor(() => view(t.host, b).hp < DUEL_HP, 3000);
    const hp = view(t.host, b).hp;
    const back = await joinAsPlayer(server.url, t.roomCode, "ignoré", b.playerKey);
    expect(back.playerId).toBe(b.playerId);
    expect(view(t.host, b).hp).toBe(hp);
    back.room.send(ClientMessage.MOVE, { seq: 1, x: 0, y: -1 });
    const y = view(t.host, b).y;
    await waitFor(() => view(t.host, b).y < y - 20, 2000, "déplacement après rechargement");
    back.room.send(ClientMessage.SPELL, { aid: aid(), spell: "protego" });
    await waitFor(() => view(t.host, b).shieldUntil > Date.now() - 100, 2000, "sort après rechargement");
    // Personne ne peut entrer pendant le duel.
    expect(await expectJoinError(joinAsPlayer(server.url, t.roomCode, "Intrus"))).toBe(JoinError.GAME_STARTED);
    await back.room.leave();
    await t.close();
  });

  it("l'hôte peut écourter la présentation, jamais le combat", async () => {
    const t = await duelTable(2, { toFight: false });
    await waitFor(() => t.host.state.stage === "arena" || t.host.state.stage === "roster");
    t.host.send(ClientMessage.SKIP, { aid: aid() });
    await waitFor(() => ["roster", "countdown", "fight"].includes(t.host.state.stage));
    await waitFor(() => t.host.state.stage === "fight", 5000);
    const reason = nextRejection(t.host);
    t.host.send(ClientMessage.SKIP, { aid: aid() });
    expect(await reason).toMatch(/écourtée/);
    // Une manette ne peut pas écourter.
    const r2 = nextRejection(t.players[0]!.room);
    t.players[0]!.room.send(ClientMessage.SKIP, { aid: aid() });
    expect(await r2).toMatch(/rôle/);
    await t.close();
  });
});

describe("Duel de sorciers : parties complètes jouées par des bots", () => {
  for (const count of [2, 4, 8, 12]) {
    it(`${count} duellistes : éliminations, un seul vainqueur, classement et points cohérents, retour dans la Grande Salle`, async () => {
      const t = await duelTable(count);
      const stops = t.players.map((p, i) => bot(p, t.host, i * 3));
      const eliminations: string[] = [];
      t.host.onStateChange(() => {
        for (const p of playersOf(t.host)) if (p.out && !eliminations.includes(p.id)) eliminations.push(p.id);
      });
      await waitFor(() => t.host.state.stage === "victory", 44_000, `fin du duel à ${count}`);
      stops.forEach((s) => s());

      const final = playersOf(t.host);
      const alive = final.filter((p) => !p.out);
      // Décidé par élimination (pas par la limite de temps) : un seul survivant au plus.
      expect(alive.length).toBeLessThanOrEqual(1);
      expect(eliminations.length).toBeGreaterThanOrEqual(count - 1);
      const winner = final.find((p) => p.id === t.host.state.winnerId)!;
      expect(winner.place).toBe(1);
      if (alive.length === 1) expect(alive[0]!.id).toBe(winner.id);
      // Places : 1 à N, l'ordre d'élimination respecté (le premier éliminé est dernier).
      expect(final.map((p) => p.place).sort((a, b) => a - b)[count - 1]).toBeLessThanOrEqual(count);
      const firstOut = final.find((p) => p.id === eliminations[0])!;
      expect(firstOut.place).toBeGreaterThanOrEqual(count - 1);
      // Les éliminés ont 0 PV, sont crédités à un adversaire, et les KO s'additionnent.
      for (const p of final.filter((x) => x.out)) {
        expect(p.hp).toBe(0);
        expect(p.eliminatedBy).not.toBe(p.id);
      }
      expect(final.reduce((s, p) => s + p.kos, 0)).toBe(final.filter((p) => p.out && p.eliminatedBy).length);
      // Points individuels et de maison.
      for (const p of final) {
        expect(p.gamePoints).toBe(duelPoints(p.place, count, p.kos));
        expect(p.score).toBe(p.gamePoints);
      }
      for (const h of HOUSE_IDS) {
        const members = final.filter((p) => p.house === h).map((p) => p.gamePoints);
        if (members.length) expect(t.host.state.housePoints.get(h)).toBe(housePointsFrom(members));
      }
      expect(t.fx.filter((f) => f.k === "ko").length).toBe(eliminations.length);
      expect(t.fx.some((f) => f.k === "hit")).toBe(true);

      // Résultats, puis retour dans la Grande Salle : entrées toujours fermées.
      await waitFor(() => t.host.state.phase === "hall", 5000, "retour Grande Salle");
      for (const p of playersOf(t.host)) {
        expect(p.y).toBeGreaterThanOrEqual(HALL.floor.minY);
        expect(p.hp).toBe(DUEL_HP);
        expect(p.place).toBeGreaterThan(0);
      }
      expect(await expectJoinError(joinAsPlayer(server.url, t.roomCode, "Intrus"))).toBe(JoinError.GAME_STARTED);
      expect(t.host.state.projectiles.size).toBe(0);
      await t.close();
    }, 70_000);
  }

  it("depuis la Grande Salle : l'hôte relance un duel (scores cumulés) ou termine le tournoi", async () => {
    const t = await duelTable(2);
    const stops = t.players.map((p, i) => bot(p, t.host, i));
    await waitFor(() => t.host.state.phase === "hall", 40_000, "fin du premier duel");
    stops.forEach((s) => s());
    const first = Object.fromEntries(playersOf(t.host).map((p) => [p.id, p.score]));
    const r = nextRejection(t.players[0]!.room);
    t.players[0]!.room.send(ClientMessage.PLAY, { aid: aid(), game: "duel" });
    expect(await r).toMatch(/rôle/);
    // Sorts d'ambiance de nouveau permis dans la Grande Salle.
    t.players[0]!.room.send(ClientMessage.SPELL, { aid: aid(), spell: "lumos" });
    await waitFor(() => view(t.host, t.players[0]!).lumos);

    t.host.send(ClientMessage.PLAY, { aid: aid(), game: "duel" });
    await waitFor(() => t.host.state.phase === "playing" && t.host.state.stage === "fight", 5000, "second duel");
    for (const p of playersOf(t.host)) expect(p.hp).toBe(DUEL_HP);
    const stops2 = t.players.map((p, i) => bot(p, t.host, i + 5));
    await waitFor(() => t.host.state.phase === "hall", 40_000, "fin du second duel");
    stops2.forEach((s) => s());
    expect(t.host.state.round).toBe(2);
    for (const p of playersOf(t.host)) expect(p.score).toBe(first[p.id]! + p.gamePoints);

    t.host.send(ClientMessage.END, { aid: aid() });
    await waitFor(() => t.host.state.phase === "lobby");
    const late = await joinAsPlayer(server.url, t.roomCode, "Retardataire");
    await late.room.leave();
    await t.close();
  }, 90_000);
});
