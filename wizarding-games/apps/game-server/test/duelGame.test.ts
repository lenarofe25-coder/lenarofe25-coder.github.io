import { describe, expect, it } from "vitest";
import { DUEL_HP, type FxMessage } from "@wg/shared";
import { DuelGame } from "../src/rooms/duel.ts";
import { PlayerState, TournamentState } from "../src/rooms/schema.ts";

/** Déroulé du duel piloté avec une horloge factice (sans réseau). */
function setup(count: number) {
  const state = new TournamentState();
  for (let i = 0; i < count; i++) {
    const p = new PlayerState();
    p.id = `p${i}`;
    p.nickname = `Joueur ${i}`;
    p.order = i;
    p.house = i % 2 ? "slytherin" : "gryffindor";
    state.players.set(p.id, p);
  }
  const fx: FxMessage[] = [];
  const game = new DuelGame(state, 1, 60_000, (list) => fx.push(...list));
  let now = 1_000_000;
  game.start(now);
  const advance = (ms: number) => {
    for (let t = 0; t < ms; t += 50) {
      now += 50;
      game.tick(now);
    }
  };
  // arène, présentation, compte à rebours
  for (const s of ["arena", "roster"] as const) {
    expect(game.stage).toBe(s);
    game.skip(now);
  }
  advance(3100);
  expect(game.stage).toBe("fight");
  return { state, game, fx, advance, now: () => now, player: (i: number) => state.players.get(`p${i}`)! };
}

describe("DuelGame", () => {
  it("le duel décidé refuse tout nouveau sort et passe au vainqueur après l'animation", () => {
    const { game, advance, now, player, state } = setup(2);
    // p1 tombe : un sort lancé par p0 juste avant reste en vol, il doit s'évanouir.
    expect(game.cast(player(0), "expelliarmus", now())).toBeNull();
    advance(200);
    expect(state.projectiles.size).toBe(1);
    (game as unknown as { sim: { forfeit: (id: string) => unknown } }).sim.forfeit("p1");
    advance(50);
    expect(state.projectiles.size).toBe(0);
    expect(game.cast(player(0), "stupefix", now())).toBe("Le duel est terminé !");
    advance(1500);
    expect(game.stage).toBe("victory");
    expect(state.winnerId).toBe("p0");
    expect(player(0).hp).toBe(DUEL_HP);
    expect(player(0).place).toBe(1);
    expect(player(1).place).toBe(2);
  });

  it("limite de temps : classement aux points de vie restants", () => {
    const { game, advance, now, player } = setup(3);
    const sim = (game as unknown as { sim: { duelists: Map<string, { hp: number }> } }).sim;
    sim.duelists.get("p0")!.hp = 30;
    sim.duelists.get("p1")!.hp = 90;
    sim.duelists.get("p2")!.hp = 60;
    expect(game.cast(player(0), "protego", now())).toBeNull();
    advance(60_100);
    expect(game.stage).toBe("victory");
    expect([player(1).place, player(2).place, player(0).place]).toEqual([1, 2, 3]);
  });
});
