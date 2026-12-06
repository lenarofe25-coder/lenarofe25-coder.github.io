"use client";

import { DUEL_SPELLS, LOBBY_SPELLS, isDuelSpell, type DuelSpell, type LobbySpell } from "@wg/shared";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { DuelSpellIcon } from "@/components/duel/DuelSpellIcon";

/** Icônes des sorts, dessinées à la main. */
function SpellIcon({ spell, color }: { spell: LobbySpell; color: string }) {
  switch (spell) {
    case "lumos":
      return (
        <svg viewBox="0 0 48 48" className="size-10" aria-hidden>
          <circle cx="24" cy="24" r="9" fill={color} />
          {Array.from({ length: 8 }, (_, i) => (
            <line key={i} x1="24" y1="6" x2="24" y2="11" stroke={color} strokeWidth="3" strokeLinecap="round" transform={`rotate(${i * 45} 24 24)`} />
          ))}
        </svg>
      );
    case "leviosa":
      return (
        <svg viewBox="0 0 48 48" className="size-10" aria-hidden>
          <path d="M 24 8 L 34 20 H 28 V 32 H 20 V 20 H 14 Z" fill={color} />
          <path d="M 12 40 q 12 -6 24 0" stroke={color} strokeWidth="3" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "avis":
      return (
        <svg viewBox="0 0 48 48" className="size-10" aria-hidden>
          {[
            [14, 30],
            [26, 18],
            [34, 32],
          ].map(([x, y], i) => (
            <path key={i} d={`M ${x! - 7} ${y} q 4 -6 7 0 q 3 -6 7 0`} stroke={color} strokeWidth="3" fill="none" strokeLinecap="round" />
          ))}
        </svg>
      );
    case "cheer":
      return (
        <svg viewBox="0 0 48 48" className="size-10" aria-hidden>
          <path d="M 24 6 l 5 11 12 1 -9 8 3 12 -11 -6 -11 6 3 -12 -9 -8 12 -1 Z" fill={color} />
        </svg>
      );
  }
}

/**
 * Bouton de sort. L'anneau de recharge ne démarre que lorsque le serveur a confirmé le sort
 * (compteur `spellSeq` du joueur) : la manette ne simule rien.
 */
export function SpellButton({
  spell,
  label,
  color,
  confirmedSeq,
  confirmedSpell,
  active = false,
  disabled = false,
  onCast,
  size = "md",
}: {
  spell: LobbySpell | DuelSpell;
  /** Texte sous l'icône (par défaut l'incantation). */
  label?: string;
  color: string;
  confirmedSeq: number;
  confirmedSpell: string;
  active?: boolean;
  disabled?: boolean;
  onCast: () => void;
  size?: "md" | "lg" | "xl";
}) {
  const info = isDuelSpell(spell) ? DUEL_SPELLS[spell] : LOBBY_SPELLS[spell];
  const [cooling, setCooling] = useState(0);
  const lastSeq = useRef(confirmedSeq);
  useEffect(() => {
    if (confirmedSeq === lastSeq.current) return;
    lastSeq.current = confirmedSeq;
    if (confirmedSpell === spell) setCooling((n) => n + 1);
  }, [confirmedSeq, confirmedSpell, spell]);

  const dim = size === "xl" ? "size-36 short:size-24 tight:size-28 tiny:size-24" : size === "lg" ? "size-32 short:size-28 tight:size-24 tiny:size-20" : "size-[6.5rem] short:size-[4.25rem] tight:size-[5.25rem] tiny:size-[4.5rem]";
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.93, y: 2 }}
      onPointerDown={(e) => {
        e.preventDefault();
        if (!disabled) onCast();
      }}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !disabled) onCast();
      }}
      disabled={disabled}
      aria-label={`${info.incantation} : ${info.effect}`}
      data-spell={spell}
      data-confirmed={cooling}
      aria-pressed={spell === "lumos" ? active : undefined}
      className={`brass relative flex ${dim} shrink-0 touch-none items-center justify-center rounded-full p-[7px] select-none disabled:opacity-40`}
    >
      {/* Médaillon : disque de bronze sombre serti dans un anneau de laiton. */}
      <span
        className="flex size-full flex-col items-center justify-center rounded-full"
        style={{
          background: active
            ? `radial-gradient(circle at 50% 40%, ${color}66 0%, #3a2a16 70%)`
            : "radial-gradient(circle at 50% 30%, #4a3720 0%, #231910 75%)",
          boxShadow: "inset 0 3px 6px rgb(0 0 0 / 0.75), inset 0 -1px 0 rgb(255 220 160 / 0.2)",
        }}
      >
        {isDuelSpell(spell) ? (
          <DuelSpellIcon spell={spell} color={active ? "#fff3d0" : color} className={size === "xl" ? "size-14 tight:size-11 short:size-10" : "size-10 tight:size-8 short:size-7"} />
        ) : (
          <SpellIcon spell={spell} color={active ? "#fff3d0" : color} />
        )}
        <span className="mt-0.5 px-2 text-center text-[0.72rem] leading-tight font-semibold text-ivory-50 italic">{label ?? info.incantation}</span>
      </span>
      {cooling > 0 && (
        <svg key={cooling} viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 -rotate-90" aria-hidden>
          <motion.circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke={color}
            strokeWidth="4"
            initial={{ pathLength: 1, opacity: 1 }}
            animate={{ pathLength: 0, opacity: 0.2 }}
            transition={{ duration: info.cooldownMs / 1000, ease: "linear" }}
          />
        </svg>
      )}
    </motion.button>
  );
}
