"use client";

import { MAGIC_COLORS, parseWand, type MagicColor } from "@wg/shared";
import { motion } from "framer-motion";
import { Wand } from "@/components/art/Wand";
import { Button } from "@/components/ui/Button";
import { sendProfile } from "../actions";
import { StepTitle, type StepProps } from "./common";

const COLORS = Object.keys(MAGIC_COLORS) as MagicColor[];

/** Couleur de la magie : lueur de la baguette et des sorts sur le grand écran. */
export function ColorStep({ me, connection, onNext }: StepProps) {
  const wand = parseWand(me.wand);
  const current = (me.color in MAGIC_COLORS ? me.color : null) as MagicColor | null;
  return (
    <div>
      <StepTitle kicker="Étape 4" title="Ta magie">
        La couleur de tes sorts sur le grand écran.
      </StepTitle>
      {wand && (
        <div className="dark-wood -mx-5 mb-5 border-y border-gold-600/60 px-5 py-4">
          <Wand wand={wand} glow={current ? MAGIC_COLORS[current].hex : undefined} className="w-full" />
        </div>
      )}
      <div className="grid grid-cols-4 gap-4">
        {COLORS.map((c) => (
          <motion.button
            key={c}
            type="button"
            whileTap={{ scale: 0.85 }}
            onClick={() => sendProfile(connection, { color: c })}
            aria-pressed={current === c}
            className="flex flex-col items-center gap-1"
          >
            {/* Fiole d'élixir sertie de laiton. */}
            <span className={`brass block size-14 rounded-full p-1 ${current === c ? "outline-2 outline-offset-[3px] outline-gold-300" : ""}`}>
              <span
                className="block size-full rounded-full"
                style={{
                  background: `radial-gradient(circle at 50% 65%, ${MAGIC_COLORS[c].hex} 0%, ${MAGIC_COLORS[c].hex}cc 40%, #120b06 100%)`,
                  boxShadow: "inset 0 3px 5px rgb(0 0 0 / 0.6), inset 0 -2px 3px rgb(255 255 255 / 0.12)",
                }}
              />
            </span>
            <span className={`text-sm ${current === c ? "font-semibold text-gold-300" : "text-ivory-200"}`}>{MAGIC_COLORS[c].label}</span>
          </motion.button>
        ))}
      </div>
      {current && (
        <div className="mt-6 flex justify-center">
          <Button onClick={onNext}>Continuer</Button>
        </div>
      )}
    </div>
  );
}
