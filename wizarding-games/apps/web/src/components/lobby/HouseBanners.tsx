import { HOUSE_IDS, HOUSES } from "@wg/shared";

/** Les quatre bannières de maison, dessinées en SVG (création originale, couleurs des maisons). */
export function HouseBanners({ counts }: { counts?: Partial<Record<string, number>> }) {
  return (
    <div className="flex items-start justify-center gap-4 sm:gap-8">
      {HOUSE_IDS.map((id) => {
        const h = HOUSES[id];
        return (
          <figure key={id} className="flex flex-col items-center">
            <svg viewBox="0 0 100 160" className="h-28 w-auto drop-shadow-[0_10px_20px_rgb(0_0_0/0.6)] sm:h-40" role="img" aria-label={`Bannière ${h.name}`}>
              <rect x="2" y="0" width="96" height="6" rx="3" fill={h.secondary} />
              <path d="M8 6 H92 V138 L50 158 L8 138 Z" fill={h.primary} stroke={h.secondary} strokeWidth="3" />
              <path d="M16 14 H84 V132 L50 149 L16 132 Z" fill="none" stroke={h.secondary} strokeOpacity="0.5" strokeWidth="1.5" />
              <text x="50" y="86" textAnchor="middle" fontFamily="Cinzel, serif" fontSize="44" fontWeight="700" fill={h.secondary}>
                {h.name[0]}
              </text>
            </svg>
            <figcaption className="mt-2 font-display text-[0.7rem] tracking-[0.2em] text-ivory-200 uppercase sm:text-xs">
              {h.name}
              {counts && <span className="block text-center text-gold-400">{counts[id] ?? 0}</span>}
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}
