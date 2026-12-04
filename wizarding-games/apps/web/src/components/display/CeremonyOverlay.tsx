"use client";

import { CHARACTERS_BY_ID, HOUSE_IDS, HOUSES, isHouseId, stageHouse, type PlayerView } from "@wg/shared";
import { AnimatePresence, motion } from "framer-motion";
import { useRef } from "react";
import { Avatar, avatarFromPlayer } from "@/components/art/Avatar";
import { HogwartsCrest, HouseCrest } from "@/components/art/HouseCrest";
import { houseAccent } from "@/components/art/color";
import type { TournamentConnection, TournamentSnapshot } from "@/lib/net/connection";
import { useCountdown } from "@/lib/net/useCountdown";
import { Divider } from "@/components/ui/Ornaments";

/**
 * Cérémonie d'ouverture sur le grand écran. Les étapes et leur durée sont dictées par le serveur ;
 * l'écran affiche l'étape en cours et un décompte calé sur l'horloge synchronisée.
 */
export function CeremonyOverlay({ snapshot, connection }: { snapshot: TournamentSnapshot; connection: TournamentConnection | null }) {
  const remaining = useCountdown(connection, snapshot.phaseEndsAt, snapshot.paused, snapshot.pausedRemainingMs, 50);
  // Durée de l'étape : plus grand temps restant observé depuis son début.
  const span = useRef({ stage: "", max: 1 });
  if (span.current.stage !== snapshot.stage) span.current = { stage: snapshot.stage, max: 1 };
  span.current.max = Math.max(span.current.max, remaining);
  const progress = snapshot.stage === "done" ? 1 : 1 - remaining / span.current.max;

  const house = stageHouse(snapshot.stage);
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center" style={{ zIndex: 4000, background: "radial-gradient(ellipse 80% 75% at 50% 45%, rgb(20 15 10 / 0.86), rgb(8 6 4 / 0.96))" }}>
      <AnimatePresence mode="wait">
        <motion.div
          key={snapshot.stage}
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.05 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="flex w-full flex-col items-center"
        >
          {snapshot.stage === "opening" && <Opening count={snapshot.players.length} />}
          {house && <HouseScene house={house} players={snapshot.players.filter((p) => p.house === house)} cheers={snapshot.houseCheers[house] ?? 0} />}
          {(snapshot.stage === "finale" || snapshot.stage === "done") && <Finale snapshot={snapshot} done={snapshot.stage === "done"} />}
        </motion.div>
      </AnimatePresence>

      {snapshot.stage !== "done" && (
        <div className="absolute inset-x-[260px] bottom-[40px] h-[3px] bg-gold-600/30">
          <div className="relative h-full bg-gold-400" style={{ width: `${Math.min(100, progress * 100)}%` }}>
            <span className="absolute top-1/2 right-0 size-[11px] translate-x-1/2 -translate-y-1/2 rotate-45 bg-gold-300 shadow-[0_0_0_2px_#140e08]" />
          </div>
        </div>
      )}

      {snapshot.paused && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b0806]/90">
          <p className="title text-gilded text-[120px]">Pause</p>
          <Divider className="mt-2 w-[420px]" />
          <p className="mt-4 text-[34px] text-ivory-200 italic">Le temps est suspendu, comme par un Retourneur de Temps…</p>
        </div>
      )}
    </div>
  );
}

function Opening({ count }: { count: number }) {
  return (
    <>
      <motion.div initial={{ rotateY: 90 }} animate={{ rotateY: 0 }} transition={{ duration: 1.4, ease: "easeOut" }}>
        <HogwartsCrest className="w-[300px] drop-shadow-[0_20px_30px_rgb(0_0_0/0.9)]" />
      </motion.div>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }} className="smallcaps mt-6 text-[30px] text-gold-400">
        Bienvenue à Poudlard
      </motion.p>
      <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3 }} className="title text-gilded mt-2 text-[92px] leading-none">
        Le Tournoi des Quatre Maisons
      </motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.2 }} className="mt-6 max-w-[1200px] text-center text-[36px] text-ivory-50 italic">
        {count} sorciers vont s&apos;affronter pour la gloire de leur maison. Que les maisons s&apos;avancent…
      </motion.p>
    </>
  );
}

function HouseScene({ house, players, cheers }: { house: (typeof HOUSE_IDS)[number]; players: PlayerView[]; cheers: number }) {
  const h = HOUSES[house];
  const accent = houseAccent(house);
  return (
    <div className="flex w-full flex-col items-center">
      <div className="absolute inset-0 -z-10" style={{ background: `radial-gradient(ellipse 55% 50% at 50% 32%, ${h.primary}66 0%, transparent 70%)` }} />
      <div className="flex items-center gap-[50px]">
        <motion.div initial={{ scale: 0.3, rotate: -15 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 90, damping: 12 }}>
          <HouseCrest house={house} className="w-[260px] drop-shadow-[0_20px_30px_rgb(0_0_0/0.9)]" />
        </motion.div>
        <div>
          <p className="smallcaps mb-4 text-[28px]" style={{ color: accent }}>
            Maison fondée par {h.founder}
          </p>
          <h2 className="title text-[124px] leading-none" style={{ color: accent, textShadow: "0 2px 0 #000, 0 5px 10px rgb(0 0 0 / 0.9)" }}>
            {h.name}
          </h2>
          <p className="mt-2 text-[34px] text-ivory-50 italic">{h.virtues}</p>
        </div>
      </div>
      <div className="mt-[30px] flex flex-wrap justify-center gap-[26px]">
        {players.map((p, i) => {
          const { characterName, ...art } = avatarFromPlayer(p);
          return (
            <motion.div key={p.id} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 + i * 0.25 }} className="flex w-[150px] flex-col items-center">
              <div className="brass w-[150px] rounded-t-full p-[6px]">
                <div className="overflow-hidden rounded-t-full shadow-[inset_0_0_16px_rgb(0_0_0/0.7)]" style={{ background: `radial-gradient(ellipse 80% 70% at 50% 35%, ${h.primary} 0%, #1c130c 95%)` }}>
                  <Avatar {...art} lumos={p.lumos} className="w-full" />
                </div>
              </div>
              <p className="dark-wood w-[150px] border-x border-b border-gold-600/60 py-1 text-center text-[24px] leading-tight font-semibold text-ivory-50">{p.nickname}</p>
              <p className="mt-1 text-[19px] text-ivory-200 italic">{CHARACTERS_BY_ID.get(p.character)?.name ?? characterName}</p>
            </motion.div>
          );
        })}
      </div>
      <div className="mt-[28px] flex items-center gap-4">
        <p className="smallcaps text-[28px] text-ivory-200">Acclamations</p>
        <motion.p key={cheers} initial={{ scale: 1.6 }} animate={{ scale: 1 }} className="font-serif text-[68px] leading-none font-semibold" style={{ color: accent, textShadow: "0 2px 0 #000" }}>
          {cheers}
        </motion.p>
        <p className="text-[28px] text-ivory-200 italic">— acclamez votre maison sur vos téléphones !</p>
      </div>
    </div>
  );
}

function Finale({ snapshot, done }: { snapshot: TournamentSnapshot; done: boolean }) {
  const houses = HOUSE_IDS.filter((h) => snapshot.players.some((p) => p.house === h));
  return (
    <>
      <h2 className="title text-gilded text-[100px] leading-none">{done ? "Les épreuves approchent" : "Que le tournoi commence !"}</h2>
      <div className="mt-[40px] flex gap-[50px]">
        {houses.map((h, i) => (
          <motion.div key={h} initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.2 }} className="flex flex-col items-center">
            <HouseCrest house={h} className="w-[190px] drop-shadow-[0_16px_24px_rgb(0_0_0/0.9)]" />
            <p className="smallcaps mt-2 text-[24px] text-ivory-50">
              {snapshot.players.filter((p) => isHouseId(p.house) && p.house === h).length} sorcier(s)
            </p>
            <p className="text-[22px] text-ivory-200 italic">{snapshot.houseCheers[h] ?? 0} acclamations</p>
          </motion.div>
        ))}
      </div>
      {done && (
        <p className="mt-[40px] max-w-[1100px] text-center text-[32px] text-ivory-200 italic">
          Les cinq épreuves du tournoi arriveront dans la prochaine phase de développement. L&apos;hôte peut ramener tout le monde dans la Grande Salle.
        </p>
      )}
    </>
  );
}

