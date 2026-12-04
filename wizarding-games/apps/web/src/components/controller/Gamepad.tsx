"use client";

import { houseAccent } from "@/components/art/color";
import { HOUSES, isHouseId, type LobbySpell, type PlayerView } from "@wg/shared";
import { useEffect, useRef } from "react";
import type { TournamentConnection } from "@/lib/net/connection";
import { buzz, castSpell, setReady } from "./actions";
import { Joystick } from "./Joystick";
import { SpellButton } from "./SpellButton";

const LOBBY_PAD: LobbySpell[] = ["lumos", "leviosa", "avis", "cheer"];

/** Retour haptique quand le serveur confirme un sort (et seulement dans ce cas). */
export function useSpellConfirmation(me: PlayerView) {
  const last = useRef(me.spellSeq);
  useEffect(() => {
    if (me.spellSeq !== last.current) {
      last.current = me.spellSeq;
      buzz(me.spell === "cheer" ? [15, 30, 15] : 35);
    }
  }, [me.spellSeq, me.spell]);
}

/**
 * Manette du salon : joystick pour se promener dans la Grande Salle (sur le grand écran)
 * et quatre sorts d'ambiance. Les déplacements sont calculés par le serveur.
 */
export function Gamepad({ me, connection, magic }: { me: PlayerView; connection: TournamentConnection | null; magic: string }) {
  useSpellConfirmation(me);
  const house = isHouseId(me.house) ? HOUSES[me.house] : null;
  return (
    <div className="flex flex-1 flex-col">
      <div className="parchment mb-3 rounded-[2px] px-4 py-2 text-center">
        <p className="title text-2xl">Tu es dans la Grande Salle !</p>
        <p className="text-base leading-snug text-ink-soft italic">Regarde le grand écran et promène-toi en attendant le début du tournoi.</p>
      </div>

      <div className="flex flex-1 flex-col items-center justify-end gap-6 pb-2">
        <div className="grid grid-cols-2 gap-4">
          {LOBBY_PAD.map((s) => (
            <SpellButton
              key={s}
              spell={s}
              color={magic}
              active={s === "lumos" && me.lumos}
              confirmedSeq={me.spellSeq}
              confirmedSpell={me.spell}
              onCast={() => castSpell(connection, s)}
            />
          ))}
        </div>
        <Joystick color={house ? houseAccent(house.id) : magic} onMove={(x, y) => connection?.sendMove(x, y)} />
      </div>

      <button
        type="button"
        onClick={() => setReady(connection, false)}
        className="smallcaps mx-auto mt-2 min-h-11 px-5 text-base text-gold-300 underline decoration-gold-500/50 underline-offset-4"
      >
        Modifier mon sorcier
      </button>
    </div>
  );
}
