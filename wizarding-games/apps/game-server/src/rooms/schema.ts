import { MapSchema, Schema, type } from "@colyseus/schema";
import { MAX_PLAYERS, type Phase } from "@wg/shared";

/**
 * État synchronisé de la salle. Aligné avec `PlayerView` / `TournamentView` de @wg/shared.
 * Tout ce qui est ici est visible de tous les clients : rien de secret.
 */
export class PlayerState extends Schema {
  @type("string") id = "";
  @type("string") nickname = "";
  @type("string") house = "";
  @type("boolean") sortedByHat = false;
  @type("string") character = "";
  @type("string") look = "";
  @type("string") wand = "";
  @type("string") color = "";
  @type("boolean") ready = false;
  @type("boolean") connected = true;
  @type("int32") score = 0;
  @type("uint8") order = 0;
  @type("float32") x = 0;
  @type("float32") y = 0;
  @type("int8") facing = 1;
  @type("boolean") lumos = false;
  @type("float64") levitateUntil = 0;
  @type("string") spell = "";
  @type("uint16") spellSeq = 0;
}

export class TournamentState extends Schema {
  @type("string") roomCode = "";
  @type("string") phase: Phase = "lobby";
  @type("string") stage = "";
  @type("float64") phaseEndsAt = 0;
  @type("boolean") paused = false;
  @type("uint32") pausedRemainingMs = 0;
  @type("boolean") hostConnected = false;
  @type("uint8") maxPlayers = MAX_PLAYERS;
  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
  @type({ map: "uint32" }) houseCheers = new MapSchema<number>();
}
