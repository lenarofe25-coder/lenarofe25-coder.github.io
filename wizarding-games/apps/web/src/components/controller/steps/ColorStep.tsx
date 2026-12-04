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
        <div className="dark-wood -mx-5 mb-5 px-5 py-4">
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
            <span
              className={`block size-14 rounded-full border-2 ${current === c ? "border-ivory-50" : "border-transparent"}`}
              style={{
                background: `radial-gradient(circle at 35% 30%, #fff 0%, ${MAGIC_COLORS[c].hex} 45%, #000 120%)`,
                boxShadow: current === c ? `0 0 26px 4px ${MAGIC_COLORS[c].hex}` : `0 0 10px -2px ${MAGIC_COLORS[c].hex}`,
              }}
            />
            <span className="text-xs text-ivory-200">{MAGIC_COLORS[c].label}</span>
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
