/** Le Choixpeau : vieux chapeau pointu rapiécé, avec ses plis en guise de visage. */
export function SortingHat({ className = "", talking = false }: { className?: string; talking?: boolean }) {
  return (
    <svg viewBox="0 0 160 140" className={className} role="img" aria-label="Le Choixpeau">
      <path d="M 10 120 Q 80 100 150 120 Q 150 134 80 136 Q 10 134 10 120 Z" fill="#5a3d24" stroke="#2c1b0e" strokeWidth="2.5" />
      <path d="M 30 118 Q 40 70 70 48 Q 82 20 100 6 Q 98 30 104 40 Q 116 70 132 116 Q 80 104 30 118 Z" fill="#7a5532" stroke="#2c1b0e" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M 100 6 Q 120 10 126 22 Q 112 18 104 22" fill="#7a5532" stroke="#2c1b0e" strokeWidth="2.5" />
      <path d="M 44 96 q 14 -8 26 0" stroke="#2c1b0e" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M 82 92 q 14 -8 24 2" stroke="#2c1b0e" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d={talking ? "M 54 110 Q 76 128 100 108 Q 78 116 54 110 Z" : "M 56 110 Q 78 116 98 108"} stroke="#2c1b0e" strokeWidth="3" fill={talking ? "#1a0f07" : "none"} strokeLinecap="round" />
      <path d="M 62 64 l 12 4 M 88 52 l 8 10 M 110 84 l -10 6" stroke="#4a3018" strokeWidth="2" />
      <rect x="86" y="70" width="14" height="12" rx="2" fill="#8d6a3f" stroke="#2c1b0e" strokeWidth="1.5" transform="rotate(12 93 76)" />
    </svg>
  );
}
