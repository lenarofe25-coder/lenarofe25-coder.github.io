"use client";

import { CUSTOM_CHARACTER_ID, missingStep, type ProfileStep, type RejectedMessage } from "@wg/shared";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { CharacterStep } from "./steps/CharacterStep";
import { ColorStep } from "./steps/ColorStep";
import { HouseStep } from "./steps/HouseStep";
import { LookStep } from "./steps/LookStep";
import { ReadyStep } from "./steps/ReadyStep";
import { WandStep } from "./steps/WandStep";
import type { StepProps } from "./steps/common";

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
export function WizardBuilder(props: Omit<StepProps, "onNext"> & { rejection: RejectedMessage | null }) {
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
      <nav aria-label="Étapes" className="sticky top-0 z-20 -mx-5 mb-4 flex justify-between gap-1 bg-night-950/90 px-3 py-2 backdrop-blur">
        {steps.map((s, i) => (
          <button
            key={s}
            type="button"
            onClick={() => goTo(s)}
            aria-current={s === current ? "step" : undefined}
            aria-label={`Étape ${LABELS[s]}${done[s] ? " (faite)" : ""}`}
            className={`flex flex-1 flex-col items-center gap-0.5 rounded-md py-1 text-[0.6rem] tracking-wider uppercase ${s === current ? "bg-gold-400/15 text-gold-300" : "text-ivory-200/60"}`}
          >
            <span
              className={`flex size-6 items-center justify-center rounded-full border text-[0.7rem] ${
                done[s] ? "border-gold-400 bg-gold-400 text-night-950" : "border-ivory-200/40"
              }`}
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
