import { HOUSE_IDS } from "@wg/shared";
import { HouseCrest } from "@/components/art/HouseCrest";

/** Les quatre blasons des maisons (illustrations originales), avec effectifs facultatifs. */
export function HouseBanners({ counts }: { counts?: Partial<Record<string, number>> }) {
  return (
    <div className="flex items-start justify-center gap-3 sm:gap-8">
      {HOUSE_IDS.map((id, i) => (
        <figure key={id} className="flex flex-col items-center" style={{ animation: `float ${6 + i}s ease-in-out ${-i * 1.5}s infinite` }}>
          <HouseCrest house={id} className="w-20 drop-shadow-[0_10px_20px_rgb(0_0_0/0.6)] sm:w-32" />
          {counts && <figcaption className="mt-1 font-display text-gold-400">{counts[id] ?? 0}</figcaption>}
        </figure>
      ))}
    </div>
  );
}
