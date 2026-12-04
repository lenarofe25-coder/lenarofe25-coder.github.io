"use client";

import { LOBBY_SPELLS, type LobbySpell } from "@wg/shared";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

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
  color,
  confirmedSeq,
  confirmedSpell,
  active = false,
  disabled = false,
  onCast,
  size = "md",
}: {
  spell: LobbySpell;
  color: string;
  confirmedSeq: number;
  confirmedSpell: string;
  active?: boolean;
  disabled?: boolean;
  onCast: () => void;
  size?: "md" | "lg";
}) {
  const info = LOBBY_SPELLS[spell];
  const [cooling, setCooling] = useState(0);
  const lastSeq = useRef(confirmedSeq);
  useEffect(() => {
    if (confirmedSeq === lastSeq.current) return;
    lastSeq.current = confirmedSeq;
    if (confirmedSpell === spell) setCooling((n) => n + 1);
  }, [confirmedSeq, confirmedSpell, spell]);

  const dim = size === "lg" ? "size-32" : "size-[6.5rem]";
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.88 }}
      onPointerDown={(e) => {
        e.preventDefault();
        if (!disabled) onCast();
      }}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !disabled) onCast();
      }}
      disabled={disabled}
      aria-label={`${info.incantation} : ${info.effect}`}
      aria-pressed={spell === "lumos" ? active : undefined}
      className={`relative flex ${dim} shrink-0 touch-none flex-col items-center justify-center rounded-full border-2 select-none disabled:opacity-40`}
      style={{
        borderColor: active ? color : "rgb(226 192 109 / 0.5)",
        background: `radial-gradient(circle at 50% 35%, ${active ? color + "55" : "#1b2750"} 0%, #070b18 80%)`,
        boxShadow: active ? `0 0 30px 2px ${color}` : "0 6px 14px rgb(0 0 0 / 0.5), inset 0 2px 4px rgb(255 255 255 / 0.08)",
      }}
    >
      <SpellIcon spell={spell} color={active ? "#fff8dc" : color} />
      <span className="mt-0.5 px-1 text-center font-display text-[0.62rem] leading-tight font-bold tracking-wide text-ivory-50">{info.incantation}</span>
      {cooling > 0 && (
        <svg key={cooling} viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 -rotate-90" aria-hidden>
          <motion.circle
            cx="50"
            cy="50"
            r="47"
            fill="none"
            stroke={color}
            strokeWidth="5"
            initial={{ pathLength: 1, opacity: 1 }}
            animate={{ pathLength: 0, opacity: 0.2 }}
            transition={{ duration: info.cooldownMs / 1000, ease: "linear" }}
          />
        </svg>
      )}
    </motion.button>
  );
}
