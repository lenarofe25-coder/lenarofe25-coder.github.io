"use client";

import { HOUSES, MAGIC_COLORS, describeWand, isHouseId, isMagicColor, missingStep, parseWand, type ProfileStep } from "@wg/shared";
import { motion } from "framer-motion";
import { Avatar, avatarFromPlayer } from "@/components/art/Avatar";
import { HouseCrest } from "@/components/art/HouseCrest";
import { setReady } from "../actions";
import { StepTitle, type StepProps } from "./common";

/** Récapitulatif et sceau « Je suis prêt ». */
export function ReadyStep({ me, connection, goTo }: StepProps & { goTo: (step: ProfileStep) => void }) {
  const { characterName, ...art } = avatarFromPlayer(me);
  const missing = missingStep(me);
  const wand = parseWand(me.wand);
  return (
    <div className="flex flex-col items-center">
      <StepTitle kicker="Dernière étape" title="Prêt pour le tournoi ?" />
      <div className="parchment w-full rounded-xl p-4 text-ink">
        <div className="flex items-center gap-3">
          <Avatar {...art} variant="full" className="w-28 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-deco text-xl leading-tight">{me.nickname}</p>
            <p className="font-fell text-ink-soft italic">{characterName || "Personnage à choisir"}</p>
            {isHouseId(me.house) && (
              <div className="mt-2 flex items-center gap-2">
                <HouseCrest house={me.house} showName={false} className="w-9" />
                <span className="font-display text-sm font-bold">{HOUSES[me.house].name}</span>
                {me.sortedByHat && <span className="text-xs italic">(Choixpeau)</span>}
              </div>
            )}
            {wand && <p className="mt-1 text-sm">{describeWand(wand)}</p>}
            {isMagicColor(me.color) && (
              <p className="mt-1 flex items-center gap-2 text-sm">
                <span className="inline-block size-3 rounded-full" style={{ background: MAGIC_COLORS[me.color].hex }} />
                Magie {MAGIC_COLORS[me.color].label.toLowerCase()}
              </p>
            )}
          </div>
        </div>
      </div>

      {missing ? (
        <button type="button" onClick={() => goTo(missing.step)} className="mt-6 rounded-lg border border-amber-300/40 bg-amber-900/30 px-4 py-3 text-amber-100">
          {missing.reason} <span className="underline">Y aller</span>
        </button>
      ) : (
        <motion.button
          type="button"
          whileTap={{ scale: 0.9, rotate: -6 }}
          onClick={() => setReady(connection, true)}
          className="wax-seal mt-8 flex size-36 flex-col items-center justify-center rounded-full font-deco text-lg leading-tight text-ivory-50"
        >
          <span>Je suis</span>
          <span className="text-2xl">prêt</span>
        </motion.button>
      )}
      <p className="mt-4 text-center text-sm text-ivory-200/70">Tu pourras encore modifier ton sorcier tant que le tournoi n&apos;a pas commencé.</p>
    </div>
  );
}
