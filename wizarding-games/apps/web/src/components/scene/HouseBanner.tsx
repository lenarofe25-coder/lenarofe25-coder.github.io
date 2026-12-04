import { HOUSES, type HouseId } from "@wg/shared";
import { memo, useId } from "react";
import { houseAccent, svgId } from "@/components/art/color";
import { ClothFilter, MetalFilter } from "@/components/art/filters";
import { HOUSE_METAL, HouseAnimal } from "@/components/art/HouseCrest";

const CLOTH = "M 10 14 H 110 V 268 L 86 252 L 60 282 L 34 252 L 10 268 Z";

/**
 * Bannière de maison suspendue à une tringle de fer : étoffe épaisse aux plis marqués,
 * galon brodé, emblème en métal frappé, nom de la maison brodé. Elle ondule doucement.
 */
function HouseBannerView({ house, count, highlight = false, className = "" }: { house: HouseId; count?: number; highlight?: boolean; className?: string }) {
  const uid = svgId(useId(), "banner");
  const h = HOUSES[house];
  const thread = houseAccent(house) === h.primary ? h.secondary : h.secondary;
  return (
    <div className={`origin-top ${className}`} style={{ animation: `sway ${5 + house.length * 0.3}s ease-in-out infinite` }}>
      <svg viewBox="0 0 120 300" className="h-full w-auto drop-shadow-[0_14px_14px_rgb(0_0_0/0.65)]" role="img" aria-label={`Bannière de ${h.name}`}>
        <defs>
          <ClothFilter id={`${uid}-cloth`} strength={0.38} />
          <MetalFilter id={`${uid}-metal`} metal={HOUSE_METAL[house]} relief={2} />
          <MetalFilter id={`${uid}-iron`} metal="iron" relief={1.2} />
          {/* Plis verticaux de l'étoffe */}
          <linearGradient id={`${uid}-folds`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#000" stopOpacity="0.45" />
            <stop offset="0.12" stopColor="#fff" stopOpacity="0.06" />
            <stop offset="0.3" stopColor="#000" stopOpacity="0.22" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.08" />
            <stop offset="0.7" stopColor="#000" stopOpacity="0.2" />
            <stop offset="0.88" stopColor="#fff" stopOpacity="0.05" />
            <stop offset="1" stopColor="#000" stopOpacity="0.45" />
          </linearGradient>
          <linearGradient id={`${uid}-light`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffcf8a" stopOpacity={highlight ? 0.3 : 0.12} />
            <stop offset="0.6" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.35" />
          </linearGradient>
        </defs>
        {/* Tringle et embouts */}
        <g filter={`url(#${uid}-iron)`}>
          <rect x="0" y="6" width="120" height="6" rx="3" fill="#56504a" />
          <circle cx="3" cy="9" r="5" fill="#56504a" />
          <circle cx="117" cy="9" r="5" fill="#56504a" />
        </g>
        <path d={CLOTH} fill={h.primary} filter={`url(#${uid}-cloth)`} />
        <path d={CLOTH} fill={`url(#${uid}-folds)`} />
        <path d={CLOTH} fill={`url(#${uid}-light)`} />
        {/* Galon brodé */}
        <path d="M 17 20 H 103 V 256 L 86 244 L 60 270 L 34 244 L 17 256 Z" fill="none" stroke={thread} strokeWidth="2.2" strokeOpacity="0.85" strokeDasharray="3 1.4" />
        <g filter={`url(#${uid}-metal)`}>
          <HouseAnimal house={house} x={24} y={44} size={72} />
        </g>
        <text x="60" y="160" textAnchor="middle" fontFamily="'Henny Penny', serif" fontSize="17" fill={thread} textLength={h.name.length > 10 ? 86 : undefined} lengthAdjust="spacingAndGlyphs">
          {h.name}
        </text>
        <path d="M 36 172 H 84" stroke={thread} strokeOpacity="0.6" strokeWidth="1" />
        <circle cx="60" cy="172" r="2.2" fill={thread} />
        {count !== undefined && (
          <text x="60" y="222" textAnchor="middle" fontFamily="'EB Garamond', serif" fontWeight="600" fontSize="40" fill={thread}>
            {count}
          </text>
        )}
        {/* Glands */}
        {[10, 60, 110].map((x, i) => (
          <g key={x} transform={`translate(${x} ${i === 1 ? 282 : 268})`}>
            <path d="M 0 0 V 6" stroke={thread} strokeWidth="1.2" />
            <path d="M -3 6 H 3 L 4 16 H -4 Z" fill={thread} opacity="0.9" />
          </g>
        ))}
      </svg>
    </div>
  );
}

/** Chaque bannière ne se redessine que si son effectif ou sa mise en lumière change. */
export const HouseBanner = memo(HouseBannerView);
