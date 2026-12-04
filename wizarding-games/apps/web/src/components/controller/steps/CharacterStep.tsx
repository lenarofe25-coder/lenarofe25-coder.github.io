"use client";

import { houseAccent } from "@/components/art/color";
import { CHARACTERS, CHARACTERS_BY_ID, CUSTOM_CHARACTER_ID, DEFAULT_LOOK, HOUSE_IDS, HOUSES, encodeWand, isHouseId, type CharacterInfo } from "@wg/shared";
import { motion } from "framer-motion";
import { Avatar } from "@/components/art/Avatar";
import { HouseAnimal } from "@/components/art/HouseCrest";
import { Button } from "@/components/ui/Button";
import { sendProfile } from "../actions";
import { StepTitle, type StepProps } from "./common";

/**
 * Choix du personnage : cartes illustrées des élèves de Poudlard, regroupées par maison.
 * Un personnage déjà incarné par quelqu'un d'autre est grisé (le serveur refuse de toute façon les doublons).
 */
export function CharacterStep({ me, players, connection, onNext }: StepProps) {
  const takenBy = new Map<string, string>();
  for (const p of players) if (p.id !== me.id && p.character && p.character !== CUSTOM_CHARACTER_ID) takenBy.set(p.character, p.nickname);

  const pick = (c: CharacterInfo | null) => {
    if (!c) {
      sendProfile(connection, { character: CUSTOM_CHARACTER_ID });
      return;
    }
    // Maison et baguette d'origine proposées, sauf si le joueur les a déjà personnalisées.
    const previous = CHARACTERS_BY_ID.get(me.character);
    const houseIsDefault = !me.house || (previous && me.house === previous.house && !me.sortedByHat);
    const wandIsDefault = !me.wand || (previous && me.wand === encodeWand(previous.wand));
    sendProfile(connection, {
      character: c.id,
      ...(houseIsDefault ? { house: c.house } : {}),
      ...(wandIsDefault ? { wand: encodeWand(c.wand) } : {}),
    });
  };

  return (
    <div>
      <StepTitle kicker="Étape 1" title="Qui es-tu ?">
        Choisis un élève de Poudlard ou crée ton propre sorcier.
      </StepTitle>

      {me.character && (
        <div className="mb-4 flex justify-center">
          <Button onClick={onNext}>Continuer</Button>
        </div>
      )}

      {HOUSE_IDS.map((house) => (
        <section key={house} className="mb-5">
          <div className="mb-2 flex items-center gap-2">
            <svg viewBox="-50 -50 100 100" className="size-6" aria-hidden>
              <HouseAnimal house={house} size={90} />
            </svg>
            <h3 className="font-display text-xs tracking-[0.3em] uppercase" style={{ color: houseAccent(house) }}>
              {HOUSES[house].name}
            </h3>
            <div className="h-px flex-1" style={{ background: `linear-gradient(90deg, ${houseAccent(house)}88, transparent)` }} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            {CHARACTERS.filter((c) => c.house === house).map((c) => (
              <CharacterCard key={c.id} character={c} selected={me.character === c.id} takenBy={takenBy.get(c.id)} onPick={() => pick(c)} />
            ))}
          </div>
        </section>
      ))}

      <section className="mb-2">
        <h3 className="mb-2 font-display text-xs tracking-[0.3em] text-gold-400 uppercase">Ton propre sorcier</h3>
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={() => pick(null)}
          aria-pressed={me.character === CUSTOM_CHARACTER_ID}
          className={`flex w-full items-center gap-4 rounded-xl border-2 p-3 text-left ${
            me.character === CUSTOM_CHARACTER_ID ? "border-gold-300 bg-gold-400/10 shadow-[0_0_24px_-6px_rgb(226_192_109/0.9)]" : "border-ivory-200/15 bg-night-900/70"
          }`}
        >
          <Avatar look={DEFAULT_LOOK} house={isHouseId(me.house) ? me.house : ""} framing="face" className="size-20 shrink-0 rounded-full bg-night-800" />
          <span>
            <span className="block font-display text-lg text-ivory-50">Sorcier personnalisé</span>
            <span className="block text-sm text-ivory-200/70">Coiffure, visage, yeux, accessoires : à toi de jouer.</span>
          </span>
        </motion.button>
      </section>
    </div>
  );
}

function CharacterCard({ character, selected, takenBy, onPick }: { character: CharacterInfo; selected: boolean; takenBy?: string; onPick: () => void }) {
  const house = HOUSES[character.house];
  const taken = takenBy !== undefined;
  return (
    <motion.button
      type="button"
      whileTap={taken ? undefined : { scale: 0.95 }}
      onClick={taken ? undefined : onPick}
      aria-disabled={taken}
      aria-pressed={selected}
      aria-label={taken ? `${character.name}, déjà incarné par ${takenBy}` : character.name}
      className={`relative overflow-hidden rounded-lg border-2 text-center transition ${
        selected ? "border-gold-300 shadow-[0_0_22px_-4px_rgb(243_220_154/0.95)]" : taken ? "border-transparent opacity-45 grayscale" : "border-black/30"
      }`}
      style={{ background: `linear-gradient(180deg, ${house.primary} 0%, #0a1024 85%)` }}
    >
      <Avatar look={character.look} house={character.house} className="mx-auto -mb-1 block w-full" title={character.name} />
      <span className="relative block bg-night-950/85 px-1 py-1.5">
        <span className="block font-display text-[0.7rem] leading-tight font-bold text-ivory-50">{character.name}</span>
        {taken && <span className="block truncate text-[0.65rem] text-red-200">Incarné par {takenBy}</span>}
      </span>
      {selected && (
        <motion.span
          layoutId="character-selected"
          className="absolute top-1 right-1 rounded-full bg-gold-300 px-1.5 font-display text-[0.6rem] font-bold text-night-950"
        >
          TOI
        </motion.span>
      )}
    </motion.button>
  );
}
