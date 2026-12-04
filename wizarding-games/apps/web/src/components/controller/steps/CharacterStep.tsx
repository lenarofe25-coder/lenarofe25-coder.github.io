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
        <div className="mb-5 flex items-center gap-3">
          <p className="parchment min-w-0 flex-1 rounded-[2px] px-3 py-2 text-left leading-snug">
            <span className="title block text-xl">{CHARACTERS_BY_ID.get(me.character)?.name ?? "Sorcier personnalisé"}</span>
            <span className="block text-base text-ink-soft italic">
              {CHARACTERS_BY_ID.get(me.character)?.tagline ?? "Une apparence entièrement à ta main."}
            </span>
          </p>
          <Button onClick={onNext}>Continuer</Button>
        </div>
      )}

      {HOUSE_IDS.map((house) => (
        <section key={house} className="mb-5">
          <div className="mb-2 flex items-center gap-2">
            <svg viewBox="-50 -50 100 100" className="size-6" aria-hidden>
              <HouseAnimal house={house} size={90} />
            </svg>
            <h3 className="title text-xl" style={{ color: houseAccent(house) }}>
              {HOUSES[house].name}
            </h3>
            <div className="h-px flex-1" style={{ background: `linear-gradient(90deg, ${houseAccent(house)}88, transparent)` }} />
          </div>
          <div className="grid grid-cols-3 gap-x-2.5 gap-y-3">
            {CHARACTERS.filter((c) => c.house === house).map((c) => (
              <CharacterCard key={c.id} character={c} selected={me.character === c.id} takenBy={takenBy.get(c.id)} onPick={() => pick(c)} />
            ))}
          </div>
        </section>
      ))}

      <section className="mb-2">
        <h3 className="title mb-2 text-xl text-gold-400">Ton propre sorcier</h3>
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={() => pick(null)}
          aria-pressed={me.character === CUSTOM_CHARACTER_ID}
          className={`parchment relative flex w-full items-center gap-4 rounded-[2px] p-3 text-left ${
            me.character === CUSTOM_CHARACTER_ID ? "outline-2 outline-offset-2 outline-gold-300" : ""
          }`}
        >
          <span className="brass size-20 shrink-0 rounded-full p-[3px]"><Avatar look={DEFAULT_LOOK} house={isHouseId(me.house) ? me.house : ""} framing="face" className="size-full rounded-full bg-[#2a2018]" /></span>
          <span>
            <span className="title block text-2xl">Sorcier personnalisé</span>
            <span className="block text-base text-ink-soft italic">Coiffure, visage, yeux, accessoires : à toi de jouer.</span>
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
      whileTap={taken ? undefined : { scale: 0.96 }}
      onClick={taken ? undefined : onPick}
      aria-disabled={taken}
      aria-pressed={selected}
      aria-label={taken ? `${character.name}, déjà incarné par ${takenBy}` : character.name}
      className={`relative flex flex-col text-center transition ${taken ? "opacity-45 grayscale" : ""} ${selected ? "-translate-y-0.5" : ""}`}
    >
      {/* Portrait peint dans un cadre doré. */}
      <span className={`brass block rounded-[2px] p-[5px] ${selected ? "outline-2 outline-offset-2 outline-gold-300" : ""}`}>
        <span
          className="block overflow-hidden shadow-[inset_0_0_0_1px_rgb(40_25_5/0.8),inset_0_0_18px_rgb(0_0_0/0.7)]"
          style={{ background: `radial-gradient(ellipse 80% 70% at 50% 35%, ${house.primary} 0%, #1c130c 95%)` }}
        >
          <Avatar look={character.look} house={character.house} className="mx-auto -mb-1 block w-full" title={character.name} />
        </span>
      </span>
      {/* Plaque de nom. */}
      <span className="dark-wood mx-1 -mt-px block border-x border-b border-gold-600/60 px-1 py-1">
        <span className="block text-[0.8rem] leading-tight font-semibold text-ivory-50">{character.name}</span>
        {taken && <span className="block truncate text-[0.7rem] text-[#f0b8a0] italic">Incarné par {takenBy}</span>}
      </span>
      {selected && (
        <motion.span
          layoutId="character-selected"
          className="wax-seal smallcaps absolute -top-2 -right-1.5 flex size-10 items-center justify-center rounded-full text-[0.7rem]"
        >
          TOI
        </motion.span>
      )}
    </motion.button>
  );
}
