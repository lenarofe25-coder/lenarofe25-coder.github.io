/** Ornements fins en filet d'or : fleurons d'angle et séparateurs, à la manière des livres anciens. */

/** Fleuron d'angle (en haut à gauche ; les autres angles sont obtenus par symétrie). */
export function CornerFlourish({ className = "", color = "#c9a45c", style }: { className?: string; color?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 48 48" className={className} style={style} aria-hidden fill="none" stroke={color} strokeLinecap="round">
      <path d="M 3 46 V 14 Q 3 3 14 3 H 46" strokeWidth="1.4" />
      <path d="M 8 46 V 18 Q 8 8 18 8 H 46" strokeWidth="0.7" strokeOpacity="0.7" />
      <path d="M 14 14 Q 22 12 24 18 Q 25 23 20 23 Q 16 22 18 19" strokeWidth="1.2" />
      <path d="M 14 14 Q 12 22 18 24 Q 23 25 23 20" strokeWidth="1.2" />
      <path d="M 24 8 Q 30 14 38 12 M 8 24 Q 14 30 12 38" strokeWidth="0.9" />
      <circle cx="14" cy="14" r="1.8" fill={color} stroke="none" />
    </svg>
  );
}

/** Quatre fleurons posés dans les angles d'un conteneur `relative`. */
export function Corners({ color, size = "size-7", inset = "1" }: { color?: string; size?: string; inset?: "0" | "1" | "2" }) {
  const pos = { "0": "0", "1": "0.25rem", "2": "0.5rem" }[inset];
  const base = `pointer-events-none absolute ${size}`;
  return (
    <>
      <CornerFlourish color={color} className={base} style={{ top: pos, left: pos }} />
      <CornerFlourish color={color} className={`${base} -scale-x-100`} style={{ top: pos, right: pos }} />
      <CornerFlourish color={color} className={`${base} -scale-y-100`} style={{ bottom: pos, left: pos }} />
      <CornerFlourish color={color} className={`${base} -scale-100`} style={{ bottom: pos, right: pos }} />
    </>
  );
}

/** Séparateur : filet, losange, filet. */
export function Divider({ className = "", color = "#c9a45c" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 240 14" preserveAspectRatio="none" className={`h-3.5 w-full ${className}`} aria-hidden>
      <path d="M 0 7 H 104 M 136 7 H 240" stroke={color} strokeWidth="0.8" />
      <path d="M 96 7 Q 108 1 120 7 Q 108 13 96 7 Z M 144 7 Q 132 1 120 7 Q 132 13 144 7 Z" fill="none" stroke={color} strokeWidth="0.8" />
      <path d="M 120 2 L 125 7 L 120 12 L 115 7 Z" fill={color} />
    </svg>
  );
}
