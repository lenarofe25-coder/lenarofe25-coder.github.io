import { HALL, HOUSE_IDS, type HouseId } from "@wg/shared";
import { memo } from "react";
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
          <div className="mx-auto h-4 w-2.5 animate-flicker rounded-[50%_50%_40%_40%] bg-[radial-gradient(circle_at_50%_70%,#fff3c4,#ffad3a_60%,transparent_75%)] shadow-[0_0_14px_5px_rgb(255_170_70/0.35)]" />
          <div className="mx-auto h-9 w-3 rounded-[1px] bg-[linear-gradient(90deg,#b8a77f,#efe3c4_40%,#c9b98f)]" />
        </div>
      ))}
    </div>
  );
}

/**
 * Décor de la Grande Salle : plafond enchanté, mur de pierre percé de fenêtres en ogive,
 * bannières des maisons, bougies flottantes, table des professeurs et sol dallé où marchent les sorciers.
 */
function GreatHallScene({ counts, highlight }: { counts: Partial<Record<HouseId, number>>; highlight?: HouseId | null }) {
  return (
    <div aria-hidden className="absolute inset-0">
      <EnchantedCeiling stars={180} />
      {/* Mur du fond en pierre de taille, qui se perd dans l'ombre vers le plafond */}
      <div
        className="absolute inset-x-0"
        style={{
          top: 230,
          height: FLOOR_TOP - 230,
          backgroundColor: "#1d1915",
          backgroundImage:
            "linear-gradient(180deg, #231f22 0%, rgb(35 31 34 / 0) 22%, rgb(0 0 0 / 0) 70%, rgb(0 0 0 / 0.55) 100%), radial-gradient(ellipse 60% 80% at 50% 100%, rgb(255 170 80 / 0.14), transparent 70%), url(/textures/stone.svg)",
          backgroundSize: "auto, auto, 540px 270px",
        }}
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
      {/* Sol dallé, vu en perspective, chauffé par la lumière des bougies */}
      <div className="absolute inset-x-0 bottom-0 overflow-hidden bg-[#15110c]" style={{ top: FLOOR_TOP, perspective: 520, perspectiveOrigin: "50% 0%" }}>
        <div
          className="absolute"
          style={{
            left: "-60%",
            width: "220%",
            top: 0,
            height: 1400,
            transformOrigin: "50% 0%",
            transform: "rotateX(64deg)",
            backgroundImage: "url(/textures/stone.svg)",
            backgroundSize: "360px 180px",
            filter: "brightness(0.75) sepia(0.25)",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgb(0 0 0 / 0.75) 0%, rgb(0 0 0 / 0.2) 35%, rgb(0 0 0 / 0.35) 100%), radial-gradient(ellipse 70% 90% at 50% 10%, rgb(255 175 85 / 0.16), transparent 70%)",
          }}
        />
      </div>
      {/* Table des professeurs : long plateau de chêne sombre */}
      <div
        className="absolute"
        style={{
          left: 240,
          right: 240,
          top: FLOOR_TOP - 46,
          height: 46,
          backgroundColor: "#2c1a0e",
          backgroundImage: "linear-gradient(180deg, rgb(255 200 140 / 0.18) 0, rgb(255 200 140 / 0) 8px, rgb(0 0 0 / 0) 60%, rgb(0 0 0 / 0.5) 100%), url(/textures/wood.svg)",
          backgroundSize: "auto, 600px 400px",
          borderTop: "2px solid #6b4a26",
          boxShadow: "0 14px 24px rgb(0 0 0 / 0.7)",
        }}
      />
      {/* Panneaux sculptés de la façade de la table */}
      <div className="absolute flex justify-around" style={{ left: 260, right: 260, top: FLOOR_TOP - 36, height: 28 }}>
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} className="block h-full w-[60px] border border-[#140b04]/70 shadow-[inset_0_1px_0_rgb(255_200_140/0.12)]" />
        ))}
      </div>
    </div>
  );
}

/** Le décor (filtres SVG coûteux) n'est redessiné que si l'effectif d'une maison ou la maison à l'honneur change. */
export const GreatHall = memo(
  GreatHallScene,
  (a, b) => a.highlight === b.highlight && HOUSE_IDS.every((h) => (a.counts[h] ?? 0) === (b.counts[h] ?? 0)),
);
