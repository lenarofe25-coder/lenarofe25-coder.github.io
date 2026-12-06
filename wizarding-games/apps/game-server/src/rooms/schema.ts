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

  // Duel
  @type("uint8") hp = 100;
  @type("boolean") out = false;
  @type("uint8") place = 0;
  @type("uint16") gamePoints = 0;
  @type("float64") shieldUntil = 0;
  @type("float64") stunUntil = 0;
  @type("float64") castUntil = 0;
  @type("string") cast = "";
  @type("float32") aim = 0;
  @type("uint16") hitSeq = 0;
  @type("uint8") kos = 0;
  @type("uint16") damage = 0;
  @type("string") eliminatedBy = "";

  // Épreuves 2 à 5. Vif d'or : progress = anneaux, stat = fioles, status "snitch" si attrapé.
  // Potions : progress = potions, stat = ratées, stat2 = étape, goal = nb d'étapes, meter = chaleur, carry = chauffe.
  // Labyrinthe : x, y en cases ; progress = reliques, stat = cases visitées, stunUntil = pétrifié.
  // Bataille : progress = reliques rapportées, stat = vols, stat2 = Stupéfix, carry = porte une relique.
  @type("float32") vx = 0;
  @type("float32") vy = 0;
  @type("float32") progress = 0;
  @type("uint16") stat = 0;
  @type("uint16") stat2 = 0;
  @type("uint8") goal = 0;
  @type("float32") meter = 0;
  @type("float64") finishedAt = 0;
  @type("float64") boostUntil = 0;
  @type("float64") actionAt = 0;
  @type("float64") readyA = 0;
  @type("float64") readyB = 0;
  @type("float64") readyC = 0;
  @type("string") status = "";
  @type("boolean") carry = false;
  @type("string") summary = "";
  @type("string") history = "";
}

/** Objet d'une épreuve (Cognard, fiole, relique, acromantule…). */
export class EntityState extends Schema {
  @type("string") id = "";
  @type("string") kind = "";
  @type("float32") x = 0;
  @type("float32") y = 0;
  @type("float32") vx = 0;
  @type("float32") vy = 0;
  @type("float64") t0 = 0;
  @type("string") owner = "";
  @type("boolean") active = true;
}

/** Sort en vol (trajectoire rectiligne recalculée par les écrans). */
export class ProjectileState extends Schema {
  @type("uint32") id = 0;
  @type("string") spell = "";
  @type("string") owner = "";
  @type("float32") x0 = 0;
  @type("float32") y0 = 0;
  @type("float32") vx = 0;
  @type("float32") vy = 0;
  @type("float64") t0 = 0;
}

export class TournamentState extends Schema {
  @type("string") roomCode = "";
  @type("string") phase: Phase = "lobby";
  @type("string") stage = "";
  @type("float64") phaseEndsAt = 0;
  /** Durée totale de l'étape en cours (ms), pour que tous les écrans découpent le temps de la même façon. */
  @type("uint32") stageMs = 0;
  @type("boolean") paused = false;
  @type("uint32") pausedRemainingMs = 0;
  @type("boolean") hostConnected = false;
  @type("uint8") maxPlayers = MAX_PLAYERS;
  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
  @type({ map: "uint32" }) houseCheers = new MapSchema<number>();
  @type("string") game = "";
  @type("uint8") round = 0;
  @type("string") winnerId = "";
  @type("float64") pausedAt = 0;
  @type({ map: "uint32" }) housePoints = new MapSchema<number>();
  @type({ map: ProjectileState }) projectiles = new MapSchema<ProjectileState>();
  @type({ map: EntityState }) entities = new MapSchema<EntityState>();
  @type("string") layout = "";
  @type("string") event = "";
  @type("float64") eventUntil = 0;
  @type("uint32") shelf = 0;
  @type({ map: "uint16" }) bank = new MapSchema<number>();
  @type("string") nextGame = "";
  @type({ map: "string" }) gameWinners = new MapSchema<string>();
}
