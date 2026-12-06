"use client";

import { GAME_INFO, HOUSES, HOUSE_IDS, TOURNAMENT_GAMES, isHouseId, parseHistory, type PlayerView } from "@wg/shared";
import { HouseCrest } from "@/components/art/HouseCrest";
import { houseAccent } from "@/components/art/color";
import type { TournamentConnection, TournamentSnapshot } from "@/lib/net/connection";
import { castSpell } from "./actions";
import { PadToolbar, useSpellConfirmation } from "./Gamepad";
import { SpellButton } from "./SpellButton";

/**
 * Manette pendant la cérémonie finale : son classement, celui de sa maison (révélé en même temps que
 * sur le grand écran), ses points par épreuve, et de quoi acclamer.
 */
export function FinalPad({ me, snapshot, connection, magic }: { me: PlayerView; snapshot: TournamentSnapshot; connection: TournamentConnection | null; magic: string }) {
  useSpellConfirmation(me);
  const myHouse = isHouseId(me.house) ? me.house : null;
  const ranked = [...snapshot.players].sort((a, b) => b.score - a.score);
  const myRank = ranked.findIndex((p) => p.score === me.score) + 1;
  const houses = HOUSE_IDS.filter((h) => snapshot.players.some((p) => p.house === h)).sort((a, b) => (snapshot.housePoints[b] ?? 0) - (snapshot.housePoints[a] ?? 0));
  const houseRank = myHouse ? houses.findIndex((h) => (snapshot.housePoints[h] ?? 0) === (snapshot.housePoints[myHouse] ?? 0)) + 1 : 0;
  const revealed = snapshot.stage !== "houses";
  const history = parseHistory(me.history);
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-3 overflow-y-auto text-center" data-final-pad={snapshot.stage}>
      <div className="w-full">
        <PadToolbar connection={connection} />
      </div>
      {myHouse && <HouseCrest house={myHouse} className="w-24 drop-shadow-[0_10px_14px_rgb(0_0_0/0.8)] short:w-12" />}
      <h2 className="title text-gilded text-4xl short:text-2xl">{revealed ? (houseRank === 1 ? "Ta maison gagne la Coupe !" : "Fin du tournoi") : "Roulement de tambours…"}</h2>
      <div className="parchment w-full max-w-sm rounded-[2px] px-4 py-3">
        <p className="font-serif text-4xl font-semibold text-burgundy-700" data-my-rank={revealed ? myRank : 0}>
          {revealed ? `${myRank === 1 ? "1er" : `${myRank}e`} sur ${ranked.length}` : "?"}
        </p>
        <p className="text-lg text-ink">{me.score} points au total</p>
        {myHouse && (
          <p className="text-lg" style={{ color: HOUSES[myHouse].primary }}>
            {HOUSES[myHouse].name} : {revealed ? `${houseRank === 1 ? "1re" : `${houseRank}e`} maison · ${snapshot.housePoints[myHouse] ?? 0} points` : "résultat sur le grand écran"}
          </p>
        )}
        <ul className="mt-2 border-t border-ink/20 pt-1 text-left text-[15px]">
          {TOURNAMENT_GAMES.map((g) => (
            <li key={g} className="flex justify-between">
              <span className="text-ink-soft">{GAME_INFO[g].title}</span>
              <span className="font-semibold text-ink">{history[g] ?? 0}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-auto pb-3">
        <SpellButton size="lg" spell="cheer" color={myHouse ? houseAccent(myHouse) : magic} confirmedSeq={me.spellSeq} confirmedSpell={me.spell} onCast={() => castSpell(connection, "cheer")} disabled={snapshot.paused} />
      </div>
    </div>
  );
}
