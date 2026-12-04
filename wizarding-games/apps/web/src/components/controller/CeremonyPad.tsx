"use client";

import { houseAccent } from "@/components/art/color";
import { HOUSES, isHouseId, stageHouse, type PlayerView } from "@wg/shared";
import { motion } from "framer-motion";
import type { TournamentConnection, TournamentSnapshot } from "@/lib/net/connection";
import { useCountdown } from "@/lib/net/useCountdown";
import { HouseCrest } from "@/components/art/HouseCrest";
import { castSpell } from "./actions";
import { useSpellConfirmation } from "./Gamepad";
import { SpellButton } from "./SpellButton";

/** Manette pendant la cérémonie d'ouverture : acclamer sa maison et allumer sa baguette. */
export function CeremonyPad({ me, snapshot, connection, magic }: { me: PlayerView; snapshot: TournamentSnapshot; connection: TournamentConnection | null; magic: string }) {
  useSpellConfirmation(me);
  const remaining = useCountdown(connection, snapshot.phaseEndsAt, snapshot.paused, snapshot.pausedRemainingMs, 250);
  const stageHouseId = stageHouse(snapshot.stage);
  const myHouse = isHouseId(me.house) ? me.house : null;
  const myTurn = stageHouseId !== null && stageHouseId === myHouse;
  const cheers = myHouse ? (snapshot.houseCheers[myHouse] ?? 0) : 0;

  let title: string;
  let detail: string;
  if (snapshot.stage === "opening") {
    title = "La cérémonie commence";
    detail = "Regarde le grand écran. Allume ta baguette avec Lumos !";
  } else if (stageHouseId) {
    title = myTurn ? `C'est ta maison !` : `Place à ${HOUSES[stageHouseId].name}`;
    detail = myTurn ? "Acclame ta maison le plus fort possible !" : "Prépare-toi, ou acclame déjà les tiens.";
  } else if (snapshot.stage === "finale") {
    title = "Que le tournoi commence !";
    detail = "Toutes les maisons sont réunies dans la Grande Salle.";
  } else {
    title = "Les épreuves approchent";
    detail = "Les cinq épreuves du Tournoi arriveront dans une prochaine version. L'hôte peut revenir au salon.";
  }

  return (
    <div className="flex flex-1 flex-col items-center text-center">
      {myHouse && <HouseCrest house={myHouse} glow={myTurn} className={`w-28 ${myTurn ? "animate-pulse" : ""}`} />}
      <motion.h2 key={title} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-3 font-deco text-2xl text-gold-300">
        {title}
      </motion.h2>
      <p className="mt-1 font-fell text-lg text-ivory-200 italic">{detail}</p>
      {snapshot.stage !== "done" && snapshot.phaseEndsAt > 0 && (
        <p className="mt-1 text-xs text-ivory-200/60">Étape suivante dans {Math.ceil(remaining / 1000)} s</p>
      )}

      <div className="mt-auto flex items-end gap-6 pb-4">
        <SpellButton spell="lumos" color={magic} active={me.lumos} confirmedSeq={me.spellSeq} confirmedSpell={me.spell} onCast={() => castSpell(connection, "lumos")} disabled={snapshot.paused} />
        <div className="flex flex-col items-center gap-2">
          <SpellButton size="lg" spell="cheer" color={myHouse ? houseAccent(myHouse) : magic} confirmedSeq={me.spellSeq} confirmedSpell={me.spell} onCast={() => castSpell(connection, "cheer")} disabled={snapshot.paused} />
          <p className="font-display text-sm text-ivory-200">
            {cheers} acclamation{cheers > 1 ? "s" : ""} pour {myHouse ? HOUSES[myHouse].name : "ta maison"}
          </p>
        </div>
      </div>

      {snapshot.paused && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-night-950/90 px-6">
          <p className="font-deco text-3xl text-gold-300">Pause</p>
          <p className="mt-2 font-fell text-lg text-ivory-200 italic">Le maître du jeu a figé le temps. Attends la reprise.</p>
        </div>
      )}
    </div>
  );
}
