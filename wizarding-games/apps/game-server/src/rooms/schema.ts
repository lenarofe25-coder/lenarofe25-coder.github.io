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
  @type("string") character = "";
  @type("string") wand = "";
  @type("string") color = "";
  @type("boolean") connected = true;
  @type("int32") score = 0;
  @type("uint8") order = 0;
}

export class TournamentState extends Schema {
  @type("string") roomCode = "";
  @type("string") phase: Phase = "lobby";
  @type("float64") phaseEndsAt = 0;
  @type("boolean") paused = false;
  @type("boolean") hostConnected = false;
  @type("uint8") maxPlayers = MAX_PLAYERS;
  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
}
