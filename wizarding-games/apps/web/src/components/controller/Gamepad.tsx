"use client";

import { houseAccent } from "@/components/art/color";
import { HOUSES, isHouseId, type LobbySpell, type PlayerView } from "@wg/shared";
import { memo, useEffect, useRef } from "react";
import type { TournamentConnection } from "@/lib/net/connection";
import { useFullscreen, useLatency, useWakeLock } from "@/lib/device";
import { buzz, castSpell, setReady } from "./actions";
import { Joystick } from "./Joystick";
import { SpellButton } from "./SpellButton";
import { sameExceptMotion } from "./padMemo";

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

/** Qualité du réseau mesurée avec le serveur (aller-retour). */
export function LatencyBadge({ rtt }: { rtt: number | null }) {
  if (rtt === null) return null;
  const level = rtt < 80 ? "bonne" : rtt < 200 ? "moyenne" : "lente";
  const color = rtt < 80 ? "#9bc46b" : rtt < 200 ? "#e0b354" : "#d8704f";
  return (
    <span className="flex items-center gap-1.5 text-sm text-ivory-200/80" title={`Liaison ${level} avec le serveur`} aria-label={`Réseau : ${rtt} millisecondes, liaison ${level}`}>
      <span className="block size-2 rotate-45" style={{ background: color }} aria-hidden />
      {rtt} ms
    </span>
  );
}

/** Outils communs aux manettes de jeu : latence et plein écran ; garde l'écran allumé. */
export function PadToolbar({ connection, children }: { connection: TournamentConnection | null; children?: React.ReactNode }) {
  const rtt = useLatency(connection);
  const fullscreen = useFullscreen();
  useWakeLock(true);
  return (
    <div className="flex min-h-10 items-center justify-between gap-3 border-y border-gold-600/30 py-1">
      <LatencyBadge rtt={rtt} />
      <div className="flex items-center gap-4">
        {children}
        {fullscreen.supported && (
          <button
            type="button"
            onClick={() => void fullscreen.toggle()}
            aria-pressed={fullscreen.active}
            className="smallcaps min-h-10 px-1 text-sm text-gold-300 underline decoration-gold-500/50 underline-offset-4"
          >
            {fullscreen.active ? "Quitter le plein écran" : "Plein écran"}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Manette de jeu. Disposition « console » : en portrait, les boutons d'action au-dessus d'une grande
 * zone de joystick ; à l'horizontale, le joystick à gauche et les boutons à droite, sous les pouces.
 * Le joystick et les boutons fonctionnent en même temps (multi-touch). Les déplacements et les sorts
 * sont calculés par le serveur ; la manette n'envoie que des intentions.
 */
function GamepadView({ me, connection, magic, betweenGames = false }: { me: PlayerView; connection: TournamentConnection | null; magic: string; betweenGames?: boolean }) {
  useSpellConfirmation(me);
  const house = isHouseId(me.house) ? HOUSES[me.house] : null;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2" onContextMenu={(e) => e.preventDefault()}>
      <div className={`parchment rounded-[2px] px-4 py-2 text-center ${betweenGames ? "short:py-1" : "short:hidden"}`}>
        {betweenGames ? (
          <>
            <p className="title text-2xl short:hidden">Retour dans la Grande Salle</p>
            <p className="text-base leading-snug text-ink-soft italic short:text-sm" data-my-score={me.score}>
              {me.place > 0 ? `${me.place === 1 ? "1re" : `${me.place}e`} place à l'épreuve · ` : ""}
              {me.score} points au total. L&apos;épreuve suivante démarre dans quelques secondes.
            </p>
          </>
        ) : (
          <>
            <p className="title text-2xl">Tu es dans la Grande Salle !</p>
            <p className="text-base leading-snug text-ink-soft italic">Regarde le grand écran et promène-toi en attendant le début du tournoi.</p>
          </>
        )}
      </div>

      <PadToolbar connection={connection}>
        {!betweenGames && (
          <button
            type="button"
            onClick={() => setReady(connection, false)}
            className="smallcaps min-h-10 px-1 text-sm text-gold-300 underline decoration-gold-500/50 underline-offset-4"
          >
            Modifier mon sorcier
          </button>
        )}
      </PadToolbar>

      <div className="flex min-h-0 flex-1 flex-col-reverse gap-3 landscape:flex-row">
        <Joystick
          color={house ? houseAccent(house.id) : magic}
          onMove={(x, y) => connection?.sendMove(x, y)}
          className="min-h-[13rem] flex-1 rounded-[3px] tight:min-h-[10rem] tiny:min-h-[8rem] border border-gold-600/25 bg-black/25 shadow-[inset_0_4px_18px_rgb(0_0_0/0.6)]"
        />
        <div className="grid shrink-0 grid-cols-2 place-content-center place-items-center gap-3 landscape:w-[min(46%,17rem)]">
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
      </div>
    </div>
  );
}

/** La manette ne se redessine pas quand le sorcier (ou un autre) se déplace : seulement quand son profil ou ses sorts changent. */
export const Gamepad = memo(GamepadView, (a, b) => a.connection === b.connection && a.magic === b.magic && a.betweenGames === b.betweenGames && sameExceptMotion(a.me, b.me));
