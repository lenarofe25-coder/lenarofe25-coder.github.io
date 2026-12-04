"use client";

import { HOUSE_IDS, HOUSES, SORTING_HAT, isHouseId, type HouseId, type RejectedMessage } from "@wg/shared";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { houseAccent } from "@/components/art/color";
import { HouseCrest } from "@/components/art/HouseCrest";
import { HouseBanner } from "@/components/scene/HouseBanner";
import { Button } from "@/components/ui/Button";
import { buzz, sendProfile } from "../actions";
import { SortingHat } from "../SortingHat";
import { StepTitle, type StepProps } from "./common";

/** Temps de réflexion du Choixpeau avant l'annonce (la décision, elle, est prise par le serveur). */
const HAT_THINKING_MS = 2200;
const HAT_LINES = ["Hmm… difficile. Très difficile…", "Je vois du courage… et de l'esprit…", "Où vais-je donc te mettre ?"];

export function HouseStep({ me, players, connection, onNext, rejection }: StepProps & { rejection: RejectedMessage | null }) {
  const [hat, setHat] = useState<"idle" | "thinking" | "reveal">("idle");
  const rejectionAtStart = useRef<RejectedMessage | null>(null);
  const counts: Partial<Record<HouseId, number>> = {};
  for (const p of players) if (isHouseId(p.house)) counts[p.house] = (counts[p.house] ?? 0) + 1;

  const askHat = () => {
    rejectionAtStart.current = rejection;
    setHat("thinking");
    sendProfile(connection, { house: SORTING_HAT });
  };

  // Le Choixpeau réfléchit, puis annonce la maison décidée par le serveur.
  useEffect(() => {
    if (hat !== "thinking") return;
    const t = setTimeout(() => {
      setHat("reveal");
      buzz([40, 60, 80]);
    }, HAT_THINKING_MS);
    return () => clearTimeout(t);
  }, [hat]);

  // Refus du serveur pendant la réflexion : on abandonne l'annonce.
  useEffect(() => {
    if (hat === "thinking" && rejection && rejection !== rejectionAtStart.current) setHat("idle");
  }, [hat, rejection]);

  const revealed = hat === "reveal" && me.sortedByHat && isHouseId(me.house) ? HOUSES[me.house] : null;

  return (
    <div>
      <StepTitle kicker="Étape 2" title="Ta maison">
        Choisis ta maison… ou laisse le Choixpeau décider.
      </StepTitle>

      {/* Quatre bannières suspendues : celle de ta maison s'éclaire. */}
      <div className="stone -mx-5 grid grid-cols-4 gap-1 border-y border-black/60 px-3 pt-2 pb-3 shadow-[inset_0_10px_20px_rgb(0_0_0/0.6)]">
        {HOUSE_IDS.map((id) => {
          const selected = me.house === id;
          return (
            <motion.button
              key={id}
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => sendProfile(connection, { house: id })}
              aria-pressed={selected}
              aria-label={`${HOUSES[id].name}, ${counts[id] ?? 0} sorcier${(counts[id] ?? 0) > 1 ? "s" : ""}`}
              className={`flex flex-col items-center transition ${selected ? "" : me.house ? "opacity-60 saturate-[0.7]" : ""}`}
            >
              <HouseBanner house={id} count={counts[id] ?? 0} highlight={selected} className="h-56" />
              <span className={`mt-1 h-0.5 w-10 ${selected ? "bg-gold-300" : "bg-transparent"}`} aria-hidden />
            </motion.button>
          );
        })}
      </div>
      <p className="parchment -mx-1 mt-4 rounded-[2px] px-4 py-3 text-center text-lg leading-snug">
        {isHouseId(me.house) ? (
          <>
            <span className="title block text-2xl" style={{ color: HOUSES[me.house].primary }}>
              {HOUSES[me.house].name}
            </span>
            <span className="italic">{HOUSES[me.house].virtues}</span>
          </>
        ) : (
          <span className="italic">Touche la bannière de ta maison.</span>
        )}
      </p>

      <motion.button
        type="button"
        whileTap={{ scale: 0.97 }}
        onClick={askHat}
        disabled={hat === "thinking"}
        className="dark-wood gilded mt-4 flex w-full items-center gap-3 rounded-[2px] px-4 py-3 text-left"
      >
        <SortingHat className="w-20 shrink-0 animate-[hat-wobble_3s_ease-in-out_infinite]" />
        <span>
          <span className="title block text-2xl text-gold-300">Le Choixpeau</span>
          <span className="block text-base leading-snug text-ivory-200/80 italic">
            Il équilibre les maisons : plus une maison est nombreuse, moins il y envoie.
            {me.sortedByHat && isHouseId(me.house) && ` Il t'a envoyé à ${HOUSES[me.house].name}.`}
          </span>
        </span>
      </motion.button>

      {me.house && (
        <div className="mt-5 flex justify-center">
          <Button onClick={onNext}>Continuer</Button>
        </div>
      )}

      <AnimatePresence>
        {hat !== "idle" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="castle-sky fixed inset-0 z-40 flex flex-col items-center justify-center px-6 text-center"
            role="dialog"
            aria-label="Le Choixpeau"
          >
            {hat === "thinking" || !revealed ? (
              <>
                <SortingHat talking className="w-48 animate-[hat-wobble_0.9s_ease-in-out_infinite]" />
                <p className="mt-6 text-2xl text-ivory-50 italic">{HAT_LINES[me.order % HAT_LINES.length]}</p>
                {hat === "reveal" && (
                  <Button variant="ghost" className="mt-6" onClick={() => setHat("idle")}>
                    Fermer
                  </Button>
                )}
              </>
            ) : (
              <>
                <motion.div initial={{ scale: 0.2, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 160, damping: 12 }}>
                  <HouseCrest house={revealed.id} className="w-56 drop-shadow-[0_16px_20px_rgb(0_0_0/0.8)]" />
                </motion.div>
                <motion.p
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="title mt-4 text-5xl"
                  style={{ color: houseAccent(revealed.id), textShadow: "0 2px 0 #000, 0 0 2px #000" }}
                >
                  {revealed.name} !
                </motion.p>
                <Button
                  className="mt-8"
                  onClick={() => {
                    setHat("idle");
                    onNext();
                  }}
                >
                  Continuer
                </Button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
