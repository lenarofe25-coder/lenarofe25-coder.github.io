"use client";

import {
  ACCESSORIES,
  DEFAULT_LOOK,
  EYE_COLORS,
  FACE_SHAPES,
  HAIR_COLORS,
  HAIR_STYLES,
  SKIN_TONES,
  encodeLook,
  isHouseId,
  parseLook,
  type Accessory,
  type Look,
} from "@wg/shared";
import { motion } from "framer-motion";
import { useState } from "react";
import { Avatar } from "@/components/art/Avatar";
import { Button } from "@/components/ui/Button";
import { sendProfile } from "../actions";
import { Chip, FieldLabel, StepTitle, Swatch, type StepProps } from "./common";

const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];
const CUSTOM_ACCESSORIES = keys(ACCESSORIES).filter((a) => ACCESSORIES[a].custom);
const pickOne = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

/** Apparence du sorcier personnalisé : aperçu en direct, envoyée au serveur à la validation. */
export function LookStep({ me, connection, onNext }: StepProps) {
  const saved = parseLook(me.look, { customOnly: true });
  const [draft, setDraft] = useState<Look>(saved ?? DEFAULT_LOOK);
  const set = (patch: Partial<Look>) => setDraft((d) => ({ ...d, ...patch }));
  const encoded = encodeLook(draft);
  const upToDate = saved !== null && encodeLook(saved) === encoded;

  const toggle = (a: Accessory) =>
    set({ accessories: draft.accessories.includes(a) ? draft.accessories.filter((x) => x !== a) : [...draft.accessories, a] });

  const randomize = () =>
    setDraft({
      hair: pickOne(keys(HAIR_STYLES)),
      hairColor: pickOne(keys(HAIR_COLORS)),
      skin: pickOne(keys(SKIN_TONES)),
      eyes: pickOne(keys(EYE_COLORS)),
      face: pickOne(keys(FACE_SHAPES)),
      accessories: CUSTOM_ACCESSORIES.filter(() => Math.random() < 0.25),
    });

  return (
    <div>
      <StepTitle kicker="Étape 1 bis" title="Ton apparence">
        Façonne ton sorcier, puis valide.
      </StepTitle>

      <div className="dark-wood sticky top-14 z-10 -mx-5 mb-2 flex items-end justify-center gap-3 border-b border-gold-600/60 px-5 pt-2 pb-3 shadow-[0_8px_14px_rgb(0_0_0/0.6)]">
        <motion.div key={encoded} initial={{ scale: 0.96 }} animate={{ scale: 1 }} className="w-36">
          <Avatar look={draft} house={isHouseId(me.house) ? me.house : ""} className="w-full" title="Aperçu de ton sorcier" />
        </motion.div>
        <div className="flex flex-col gap-2 pb-2">
          <Button variant="ghost" onClick={randomize} className="min-h-10 px-3 text-xs">
            Au hasard
          </Button>
          <Button
            onClick={() => (upToDate ? onNext() : sendProfile(connection, { look: encoded }))}
            className="min-h-10 px-3 text-xs"
          >
            {upToDate ? "Continuer" : "Valider"}
          </Button>
        </div>
      </div>

      <FieldLabel>Coiffure</FieldLabel>
      <div className="flex flex-wrap gap-2">
        {keys(HAIR_STYLES).map((h) => (
          <Chip key={h} active={draft.hair === h} onClick={() => set({ hair: h })}>
            {HAIR_STYLES[h]}
          </Chip>
        ))}
      </div>

      <FieldLabel>Couleur des cheveux</FieldLabel>
      <div className="flex flex-wrap gap-2">
        {keys(HAIR_COLORS).map((c) => (
          <Swatch key={c} color={HAIR_COLORS[c].hex} label={HAIR_COLORS[c].label} active={draft.hairColor === c} onClick={() => set({ hairColor: c })} />
        ))}
      </div>

      <FieldLabel>Teint</FieldLabel>
      <div className="flex flex-wrap gap-2">
        {keys(SKIN_TONES).map((s, i) => (
          <Swatch key={s} color={SKIN_TONES[s]} label={`Teint ${i + 1}`} active={draft.skin === s} onClick={() => set({ skin: s })} />
        ))}
      </div>

      <FieldLabel>Yeux</FieldLabel>
      <div className="flex flex-wrap gap-2">
        {keys(EYE_COLORS).map((e) => (
          <Swatch key={e} color={EYE_COLORS[e].hex} label={EYE_COLORS[e].label} active={draft.eyes === e} onClick={() => set({ eyes: e })} />
        ))}
      </div>

      <FieldLabel>Visage</FieldLabel>
      <div className="flex flex-wrap gap-2">
        {keys(FACE_SHAPES).map((f) => (
          <Chip key={f} active={draft.face === f} onClick={() => set({ face: f })}>
            {FACE_SHAPES[f]}
          </Chip>
        ))}
      </div>

      <FieldLabel>Accessoires</FieldLabel>
      <div className="flex flex-wrap gap-2 pb-4">
        {CUSTOM_ACCESSORIES.map((a) => (
          <Chip key={a} active={draft.accessories.includes(a)} onClick={() => toggle(a)}>
            {ACCESSORIES[a].label}
          </Chip>
        ))}
      </div>
    </div>
  );
}
