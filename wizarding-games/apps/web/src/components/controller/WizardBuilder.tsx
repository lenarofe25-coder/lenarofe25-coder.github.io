"use client";

import { CUSTOM_CHARACTER_ID, missingStep, type ProfileStep, type RejectedMessage } from "@wg/shared";
import { AnimatePresence, motion } from "framer-motion";
import { memo, useState } from "react";
import { CharacterStep } from "./steps/CharacterStep";
import { ColorStep } from "./steps/ColorStep";
import { HouseStep } from "./steps/HouseStep";
import { LookStep } from "./steps/LookStep";
import { ReadyStep } from "./steps/ReadyStep";
import { WandStep } from "./steps/WandStep";
import type { StepProps } from "./steps/common";
import { sameExceptMotion, samePlayersExceptMotion } from "./padMemo";

type Step = ProfileStep | "ready";

const LABELS: Record<Step, string> = {
  character: "Élève",
  look: "Visage",
  house: "Maison",
  wand: "Baguette",
  color: "Magie",
  ready: "Prêt",
};

/**
 * Création du sorcier, étape par étape. Chaque choix est envoyé au serveur, qui valide et le diffuse :
 * l'interface affiche toujours le profil tel que le serveur l'a enregistré.
 */
function WizardBuilderView(props: Omit<StepProps, "onNext"> & { rejection: RejectedMessage | null }) {
  const { me } = props;
  const steps: Step[] = me.character === CUSTOM_CHARACTER_ID ? ["character", "look", "house", "wand", "color", "ready"] : ["character", "house", "wand", "color", "ready"];
  const [step, setStep] = useState<Step>(() => missingStep(me)?.step ?? "ready");
  const current: Step = steps.includes(step) ? step : "character";
  const index = steps.indexOf(current);
  const onNext = () => {
    setStep(steps[Math.min(index + 1, steps.length - 1)]!);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const goTo = (s: Step) => {
    setStep(s);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const done: Record<Step, boolean> = {
    character: !!me.character,
    look: missingStep({ ...me, house: "x", wand: "x", color: "x" }) === null,
    house: !!me.house,
    wand: !!me.wand,
    color: !!me.color,
    ready: me.ready,
  };

  const stepProps = { ...props, onNext };
  return (
    <div className="flex flex-col">
      <nav aria-label="Étapes" className="dark-wood sticky top-0 z-20 -mx-5 mb-5 flex justify-between gap-1 border-y border-gold-600/70 px-3 py-2 shadow-[0_6px_12px_rgb(0_0_0/0.6)]">
        {steps.map((s, i) => (
          <button
            key={s}
            type="button"
            onClick={() => goTo(s)}
            aria-current={s === current ? "step" : undefined}
            aria-label={`Étape ${LABELS[s]}${done[s] ? " (faite)" : ""}`}
            className={`smallcaps flex flex-1 flex-col items-center gap-0.5 border-b-2 py-1 text-[0.72rem] ${s === current ? "border-gold-300 text-gold-300" : "border-transparent text-ivory-200/60"}`}
          >
            <span
              className={`flex size-6 items-center justify-center rounded-full text-[0.8rem] ${done[s] ? "brass" : "border border-gold-500/40"}`}
            >
              {done[s] ? "✓" : i + 1}
            </span>
            {LABELS[s]}
          </button>
        ))}
      </nav>
      <AnimatePresence mode="wait">
        <motion.div key={current} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.22 }}>
          {current === "character" && <CharacterStep {...stepProps} />}
          {current === "look" && <LookStep {...stepProps} />}
          {current === "house" && <HouseStep {...stepProps} rejection={props.rejection} />}
          {current === "wand" && <WandStep {...stepProps} />}
          {current === "color" && <ColorStep {...stepProps} />}
          {current === "ready" && <ReadyStep {...stepProps} goTo={goTo} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/** Les autres élèves qui se promènent dans la Grande Salle ne redessinent pas l'écran de création. */
export const WizardBuilder = memo(
  WizardBuilderView,
  (a, b) => a.connection === b.connection && a.rejection === b.rejection && sameExceptMotion(a.me, b.me) && samePlayersExceptMotion(a.players, b.players),
);
