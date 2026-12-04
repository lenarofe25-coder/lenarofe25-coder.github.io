import { HALL, HOUSE_IDS, type HouseId } from "@wg/shared";
import { EnchantedCeiling } from "@/components/scene/EnchantedCeiling";
import { GothicWindows } from "@/components/scene/GothicWindows";
import { HouseBanner } from "@/components/scene/HouseBanner";
import { seeded } from "@/components/scene/random";

const FLOOR_TOP = HALL.floor.minY - 30;

/** Bougies flottantes sous le plafond enchanté. */
function Candles() {
  const rnd = seeded(31);
  const candles = Array.from({ length: 34 }, () => ({ x: rnd() * 1560 + 20, y: rnd() * 300 + 20, s: rnd() * 0.5 + 0.6, d: rnd() * 4 + 5, delay: -rnd() * 6 }));
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {candles.map((c, i) => (
        <div key={i} className="absolute" style={{ left: c.x, top: c.y, transform: `scale(${c.s})`, animation: `float ${c.d}s ease-in-out ${c.delay}s infinite` }}>
          <div className="mx-auto h-4 w-2.5 animate-flicker rounded-[50%_50%_40%_40%] bg-[radial-gradient(circle_at_50%_70%,#fff6c8,#ffb43a_60%,transparent_75%)] shadow-[0_0_18px_6px_rgb(255_190_80/0.45)]" />
          <div className="mx-auto h-9 w-3 rounded-sm bg-gradient-to-b from-[#f7efd8] to-[#cbbd98]" />
        </div>
      ))}
    </div>
  );
}

/**
 * Décor de la Grande Salle : plafond enchanté, fenêtres en ogive, bannières des maisons,
 * bougies flottantes, sol dallé où marchent les sorciers.
 */
export function GreatHall({ counts, highlight }: { counts: Partial<Record<HouseId, number>>; highlight?: HouseId | null }) {
  return (
    <div aria-hidden className="absolute inset-0">
      <EnchantedCeiling stars={180} />
      {/* Mur du fond */}
      <div
        className="absolute inset-x-0"
        style={{ top: 250, height: FLOOR_TOP - 250, background: "linear-gradient(180deg, transparent 0%, #1b1a24 25%, #26232c 100%)" }}
      />
      <div className="absolute inset-x-[60px]" style={{ top: FLOOR_TOP - 250, height: 230 }}>
        <GothicWindows count={8} className="h-full w-full" />
      </div>
      <Candles />
      {/* Bannières des maisons, suspendues au-dessus des fenêtres */}
      <div className="absolute top-0 flex justify-between" style={{ left: 560, width: 660 }}>
        {HOUSE_IDS.map((h) => (
          <HouseBanner key={h} house={h} count={counts[h] ?? 0} highlight={highlight === h} className="h-[300px]" />
        ))}
      </div>
      {/* Table des professeurs, au fond */}
      <div className="absolute rounded-sm" style={{ left: 240, right: 240, top: FLOOR_TOP - 34, height: 34, background: "linear-gradient(180deg,#5a3a1e,#3a2410)", boxShadow: "0 10px 24px rgb(0 0 0 / 0.6)" }} />
      <div className="absolute" style={{ left: 240, right: 240, top: FLOOR_TOP - 40, height: 8, background: "linear-gradient(90deg,#c9a24a,#f3dc9a,#c9a24a)", opacity: 0.6 }} />
      {/* Sol */}
      <div
        className="absolute inset-x-0 bottom-0"
        style={{
          top: FLOOR_TOP,
          background:
            "repeating-linear-gradient(90deg, rgb(255 255 255 / 0.035) 0 2px, transparent 2px 120px), repeating-linear-gradient(180deg, rgb(255 255 255 / 0.03) 0 2px, transparent 2px 70px), linear-gradient(180deg, #2c2620 0%, #1d1813 60%, #120e0b 100%)",
          boxShadow: "inset 0 30px 40px -10px rgb(0 0 0 / 0.7)",
        }}
      />
      {/* Halo chaud des bougies sur le sol */}
      <div className="absolute inset-x-0 bottom-0" style={{ top: FLOOR_TOP, background: "radial-gradient(ellipse at 50% 0%, rgb(255 190 90 / 0.12), transparent 70%)" }} />
    </div>
  );
}
