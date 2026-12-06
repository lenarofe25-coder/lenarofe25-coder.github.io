import type { DuelSpell } from "@wg/shared";

/** Icônes des sorts du duel, dessinées à la main. */
export function DuelSpellIcon({ spell, color, className = "size-10" }: { spell: DuelSpell; color: string; className?: string }) {
  switch (spell) {
    case "expelliarmus":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden>
          <path d="M 6 40 L 30 16" stroke={color} strokeWidth="4" strokeLinecap="round" />
          <path d="M 26 10 L 40 6 L 36 20 Z" fill={color} />
          <path d="M 34 30 l 6 2 M 30 36 l 4 5 M 38 24 l 6 -1" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case "stupefix":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden>
          <path d="M 27 4 L 12 27 H 23 L 19 44 L 37 18 H 26 Z" fill={color} />
        </svg>
      );
    case "protego":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden>
          <path d="M 24 4 L 40 10 V 24 C 40 34 33 41 24 44 C 15 41 8 34 8 24 V 10 Z" fill="none" stroke={color} strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M 24 12 L 33 15.5 V 24 C 33 30 29 34 24 36 Z" fill={color} opacity="0.8" />
        </svg>
      );
    case "confringo":
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden>
          <path d="M 24 4 C 28 14 38 16 36 30 C 35 39 29 44 24 44 C 17 44 11 38 12 30 C 13 24 17 22 18 16 C 21 21 22 22 24 22 C 25 16 22 10 24 4 Z" fill={color} />
          <path d="M 24 26 C 27 30 30 32 29 37 C 28 40 26 41 24 41 C 21 41 19 39 19 36 C 19 33 22 31 24 26 Z" fill="#fff3d0" />
        </svg>
      );
  }
}
