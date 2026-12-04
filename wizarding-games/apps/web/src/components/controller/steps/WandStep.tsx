"use client";

import {
  CHARACTERS_BY_ID,
  DEFAULT_WAND,
  MAGIC_COLORS,
  WAND_CORES,
  WAND_HANDLES,
  WAND_LENGTH_MAX,
  WAND_LENGTH_MIN,
  WAND_LENGTH_STEP,
  WAND_WOODS,
  encodeWand,
  formatWandLength,
  isMagicColor,
  parseWand,
  type Wand as WandSpec,
} from "@wg/shared";
import { motion } from "framer-motion";
import { useState } from "react";
import { Wand } from "@/components/art/Wand";
import { Button } from "@/components/ui/Button";
import { sendProfile } from "../actions";
import { Chip, FieldLabel, StepTitle, Swatch, type StepProps } from "./common";

const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];

/** Chez Ollivander : bois, cœur, longueur, manche. */
export function WandStep({ me, connection, onNext }: StepProps) {
  const saved = parseWand(me.wand);
  const original = CHARACTERS_BY_ID.get(me.character)?.wand ?? null;
  const [draft, setDraft] = useState<WandSpec>(saved ?? original ?? DEFAULT_WAND);
  const set = (patch: Partial<WandSpec>) => setDraft((d) => ({ ...d, ...patch }));
  const encoded = encodeWand(draft);
  const upToDate = saved !== null && me.wand === encoded;
  const glow = isMagicColor(me.color) ? MAGIC_COLORS[me.color].hex : "#f6e7b0";

  return (
    <div>
      <StepTitle kicker="Étape 3" title="Ta baguette">
        « C&apos;est la baguette qui choisit le sorcier… »
      </StepTitle>

      <div className="dark-wood sticky top-14 z-10 -mx-5 mb-2 border-b border-gold-600/60 px-5 py-4 shadow-[0_8px_14px_rgb(0_0_0/0.6)]">
        <motion.div key={encoded} initial={{ x: -12, opacity: 0.6 }} animate={{ x: 0, opacity: 1 }}>
          <Wand wand={draft} glow={glow} className="w-full" />
        </motion.div>
        <p className="mt-2 text-center text-lg text-ivory-50 italic">
          {WAND_WOODS[draft.wood].label}, {WAND_CORES[draft.core].label.toLowerCase()}, {formatWandLength(draft.length)}
        </p>
        <div className="mt-3 flex justify-center gap-2">
          {original && encodeWand(original) !== encoded && (
            <Button variant="ghost" className="min-h-10 px-3 text-xs" onClick={() => setDraft(original)}>
              Baguette d&apos;origine
            </Button>
          )}
          <Button className="min-h-10 px-4 text-xs" onClick={() => (upToDate ? onNext() : sendProfile(connection, { wand: encoded }))}>
            {upToDate ? "Continuer" : "Choisir cette baguette"}
          </Button>
        </div>
      </div>

      <FieldLabel>Bois</FieldLabel>
      <div className="flex flex-wrap gap-2">
        {keys(WAND_WOODS).map((w) => (
          <div key={w} className="flex w-14 flex-col items-center gap-1">
            <Swatch color={`linear-gradient(135deg, ${WAND_WOODS[w].color}, ${WAND_WOODS[w].grain})`} label={WAND_WOODS[w].label} active={draft.wood === w} onClick={() => set({ wood: w })} />
            <span className="text-xs text-ivory-200/80">{WAND_WOODS[w].label}</span>
          </div>
        ))}
      </div>

      <FieldLabel>Cœur</FieldLabel>
      <div className="flex flex-col gap-2">
        {keys(WAND_CORES).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => set({ core: c })}
            aria-pressed={draft.core === c}
            className={`rounded-[2px] px-3 py-2 text-left transition ${draft.core === c ? "parchment text-ink outline-2 outline-offset-2 outline-gold-300" : "border border-gold-500/30 bg-black/35"}`}
          >
            <span className={`block text-lg font-semibold ${draft.core === c ? "text-ink" : "text-ivory-50"}`}>{WAND_CORES[c].label}</span>
            <span className={`block text-sm italic ${draft.core === c ? "text-ink-soft" : "text-ivory-200/70"}`}>{WAND_CORES[c].hint}</span>
          </button>
        ))}
      </div>

      <FieldLabel>Longueur : {formatWandLength(draft.length)}</FieldLabel>
      <input
        type="range"
        min={WAND_LENGTH_MIN}
        max={WAND_LENGTH_MAX}
        step={WAND_LENGTH_STEP}
        value={draft.length}
        onChange={(e) => set({ length: Number(e.target.value) })}
        aria-label="Longueur de la baguette"
        className="w-full accent-gold-400"
      />

      <FieldLabel>Manche</FieldLabel>
      <div className="flex flex-wrap gap-2 pb-4">
        {keys(WAND_HANDLES).map((h) => (
          <Chip key={h} active={draft.handle === h} onClick={() => set({ handle: h })}>
            {WAND_HANDLES[h]}
          </Chip>
        ))}
      </div>
    </div>
  );
}
