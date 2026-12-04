import { HOUSES, type HouseId } from "@wg/shared";
import { HouseAnimal } from "@/components/art/HouseCrest";

/** Longue bannière de maison suspendue, qui ondule doucement. */
export function HouseBanner({ house, count, highlight = false, className = "" }: { house: HouseId; count?: number; highlight?: boolean; className?: string }) {
  const h = HOUSES[house];
  return (
    <div className={`origin-top ${className}`} style={{ animation: `sway ${5 + house.length * 0.3}s ease-in-out infinite` }}>
      <svg viewBox="0 0 120 300" className="h-full w-auto drop-shadow-[0_12px_18px_rgb(0_0_0/0.6)]" role="img" aria-label={`Bannière de ${h.name}`}>
        <defs>
          <linearGradient id={`hb-${house}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={h.primary} stopOpacity="0.85" />
            <stop offset="0.5" stopColor={h.primary} />
            <stop offset="1" stopColor={h.primary} stopOpacity="0.8" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="120" height="8" rx="4" fill="#8a6524" />
        <path d="M 8 8 H 112 V 270 L 60 296 L 8 270 Z" fill={`url(#hb-${house})`} stroke={h.secondary} strokeWidth={highlight ? 5 : 3} />
        <path d="M 16 16 H 104 V 264 L 60 286 L 16 264 Z" fill="none" stroke={h.secondary} strokeOpacity="0.5" strokeWidth="1.5" />
        <HouseAnimal house={house} x={22} y={60} size={76} />
        <text x="60" y="190" textAnchor="middle" fontFamily="Cinzel, serif" fontWeight="700" fontSize="13" fill={h.secondary} textLength={h.name.length > 10 ? 84 : undefined} lengthAdjust="spacingAndGlyphs">
          {h.name.toUpperCase()}
        </text>
        {count !== undefined && (
          <text x="60" y="240" textAnchor="middle" fontFamily="Cinzel, serif" fontWeight="700" fontSize="34" fill={h.secondary}>
            {count}
          </text>
        )}
      </svg>
    </div>
  );
}
