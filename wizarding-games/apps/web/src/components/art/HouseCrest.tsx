import { HOUSES, type HouseId } from "@wg/shared";
import { useId, type ReactNode } from "react";
import { svgId } from "./color";
import { ClothFilter, MetalFilter, type Metal } from "./filters";

/**
 * Blasons des quatre maisons : écu aux couleurs de la maison et animal emblème
 * (lion, serpent, aigle, blaireau). Dessins héraldiques originaux.
 * Les animaux sont dessinés dans un carré 100 × 100.
 */

const ANIMAL_INK: Record<HouseId, { fill: string; light: string; line: string }> = {
  gryffindor: { fill: "#e0ac3a", light: "#f7d77a", line: "#5a2a06" },
  slytherin: { fill: "#c9ced4", light: "#f2f5f7", line: "#1d2b22" },
  ravenclaw: { fill: "#b98543", light: "#e3b977", line: "#3a240c" },
  hufflepuff: { fill: "#1d1b18", light: "#f2ead8", line: "#000000" },
};

/** Locks de crinière en flammes, disposés autour de la tête (lion héraldique de profil, tourné à gauche). */
function maneLocks(): string[] {
  const out: string[] = [];
  const cx = 56;
  const cy = 50;
  for (let i = 0; i < 13; i++) {
    const a = ((-115 + i * 19) * Math.PI) / 180;
    const r0 = 22;
    const r1 = 44 + (i % 2) * 5;
    const bx = cx + Math.cos(a) * r0;
    const by = cy + Math.sin(a) * r0;
    const tx = cx + Math.cos(a + 0.28) * r1;
    const ty = cy + Math.sin(a + 0.28) * r1;
    const w = 0.34;
    const lx = cx + Math.cos(a - w) * (r0 + 6);
    const ly = cy + Math.sin(a - w) * (r0 + 6);
    const rx = cx + Math.cos(a + w) * (r0 + 4);
    const ry = cy + Math.sin(a + w) * (r0 + 4);
    const c1x = cx + Math.cos(a - 0.12) * (r1 - 6);
    const c1y = cy + Math.sin(a - 0.12) * (r1 - 6);
    out.push(`M ${lx.toFixed(1)} ${ly.toFixed(1)} Q ${c1x.toFixed(1)} ${c1y.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)} Q ${(cx + Math.cos(a + 0.2) * (r1 - 12)).toFixed(1)} ${(cy + Math.sin(a + 0.2) * (r1 - 12)).toFixed(1)} ${rx.toFixed(1)} ${ry.toFixed(1)} Q ${bx.toFixed(1)} ${by.toFixed(1)} ${lx.toFixed(1)} ${ly.toFixed(1)} Z`);
  }
  return out;
}
const MANE = maneLocks();

function Lion({ c }: { c: (typeof ANIMAL_INK)["gryffindor"] }) {
  return (
    <g stroke={c.line} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round">
      {MANE.map((d, i) => (
        <path key={i} d={d} fill={i % 2 ? c.fill : c.light} />
      ))}
      <circle cx={56} cy={50} r={24} fill={c.fill} />
      {/* Tête de profil, gueule ouverte */}
      <path
        d="M 60 26 Q 46 22 36 30 Q 30 34 24 36 Q 16 38 15 44 Q 15 49 20 50 L 30 51 L 22 55 Q 19 58 22 61 L 32 62 Q 36 70 46 72 Q 58 74 66 66 Q 74 56 72 42 Q 70 30 60 26 Z"
        fill={c.light}
      />
      <path d="M 52 24 Q 56 14 64 18 Q 66 26 60 30 Z" fill={c.light} />
      <path d="M 57 22 Q 59 19 62 21" fill="none" />
      {/* Oeil, sourcil, naseau, crocs */}
      <path d="M 30 36 Q 37 33 44 36" fill="none" strokeWidth={2.2} />
      <path d="M 33 39 Q 37 37 41 40 Q 37 41 33 39 Z" fill={c.line} />
      <path d="M 18 43 Q 21 41 23 44" fill="none" />
      <path d="M 30 51 L 40 54 L 22 55" fill="#5a1206" />
      <path d="M 26 51 L 27 55 L 29 51 M 26 61 L 27 57 L 29 61" fill="#fff8e0" strokeWidth={1} />
      <path d="M 40 54 Q 44 60 38 63" fill="none" />
      {/* Mèches de joue et menton */}
      <path d="M 46 46 Q 52 52 50 60 M 54 42 Q 62 50 60 62 M 44 66 Q 50 70 56 68" fill="none" strokeWidth={1.2} />
      <path d="M 34 64 Q 36 74 30 80 Q 40 76 44 70" fill={c.fill} />
    </g>
  );
}

function Snake({ c }: { c: (typeof ANIMAL_INK)["slytherin"] }) {
  // Serpent dressé en S, tête levée vers la gauche, ventre écaillé.
  const body = "M 66 92 C 92 88 92 66 70 62 C 48 58 26 60 28 44 C 30 32 42 28 50 30";
  return (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d="M 66 92 C 54 96 40 94 32 88" stroke={c.line} strokeWidth={9} />
      <path d="M 66 92 C 54 96 40 94 32 88" stroke={c.fill} strokeWidth={5.5} />
      <path d={body} stroke={c.line} strokeWidth={19} />
      <path d={body} stroke={c.fill} strokeWidth={15} />
      <path d={body} stroke={c.light} strokeWidth={5} strokeDasharray="3 4" strokeOpacity={0.9} />
      <path d={body} stroke={c.line} strokeWidth={15} strokeDasharray="0.8 5.2" strokeOpacity={0.35} />
      <g transform="translate(38 28) rotate(8)">
        <path d="M 14 4 Q 6 -12 -10 -8 Q -20 -6 -22 0 Q -20 6 -10 8 Q 6 12 14 4 Z" fill={c.fill} stroke={c.line} strokeWidth={2} />
        <path d="M -6 -9 Q -2 -12 2 -9" stroke={c.line} strokeWidth={1.6} />
        <path d="M -8 -5 Q -4 -7 -1 -4 Q -4 -2 -8 -5 Z" fill="#14231a" stroke="none" />
        <path d="M -22 1 L -32 2 M -32 2 l -4 -3 M -32 2 l -4 3" stroke="#a3202c" strokeWidth={1.8} />
        <path d="M -20 3 Q -12 6 -2 5" stroke={c.line} strokeWidth={1.2} />
      </g>
    </g>
  );
}

function Eagle({ c }: { c: (typeof ANIMAL_INK)["ravenclaw"] }) {
  // Aigle héraldique « éployé » : ailes ouvertes en rémiges superposées, tête tournée à gauche.
  const wing = (dir: 1 | -1) =>
    Array.from({ length: 6 }, (_, i) => {
      const angle = -58 + i * 17;
      const len = 36 - i * 3.2;
      // Arrondi : le serveur et le navigateur doivent produire exactement les mêmes attributs.
      const cx = Math.round((50 + dir * (14 + Math.cos((angle * Math.PI) / 180) * len * 0.55)) * 100) / 100;
      const cy = Math.round((48 + Math.sin((angle * Math.PI) / 180) * len * 0.55) * 100) / 100;
      return <ellipse key={i} cx={cx} cy={cy} rx={Math.round(len * 55) / 100} ry={5.2} transform={`rotate(${dir * angle} ${cx} ${cy})`} />;
    });
  return (
    <g stroke={c.line} strokeWidth={1.5} strokeLinejoin="round" fill={c.fill}>
      {wing(-1).reverse()}
      {wing(1).reverse()}
      <path d="M 50 70 L 40 92 L 46 90 L 50 96 L 54 90 L 60 92 Z" fill={c.fill} />
      <path d="M 44 88 L 50 76 L 56 88" fill="none" strokeWidth={1} />
      <ellipse cx={50} cy={56} rx={10} ry={18} fill={c.light} />
      <path d="M 44 50 Q 50 54 56 50 M 44 58 Q 50 62 56 58 M 45 66 Q 50 69 55 66" fill="none" strokeWidth={1} />
      <path d="M 43 40 Q 44 26 54 26 Q 60 28 58 38 Q 56 44 50 44 Z" fill={c.light} />
      <path d="M 45 30 Q 36 30 34 36 Q 40 34 44 36 Z" fill="#d9a13a" />
      <circle cx={48} cy={31} r={1.8} fill={c.line} />
      <path d="M 44 74 l -6 8 M 56 74 l 6 8 M 38 82 l -3 2 M 38 82 l 0 4 M 62 82 l 3 2 M 62 82 l 0 4" fill="none" strokeWidth={1.6} />
    </g>
  );
}

function Badger({ c }: { c: (typeof ANIMAL_INK)["hufflepuff"] }) {
  return (
    <g stroke={c.line} strokeWidth={1.8} strokeLinejoin="round">
      <circle cx={27} cy={30} r={9} fill={c.fill} />
      <circle cx={27} cy={30} r={4} fill={c.light} />
      <circle cx={73} cy={30} r={9} fill={c.fill} />
      <circle cx={73} cy={30} r={4} fill={c.light} />
      <path d="M 16 42 Q 50 8 84 42 Q 80 72 50 92 Q 20 72 16 42 Z" fill={c.fill} />
      <path d="M 44 22 Q 50 18 56 22 L 54 74 Q 50 78 46 74 Z" fill={c.light} stroke="none" />
      <path d="M 20 48 Q 30 60 40 66 L 44 80 Q 26 72 20 48 Z M 80 48 Q 70 60 60 66 L 56 80 Q 74 72 80 48 Z" fill={c.light} stroke="none" />
      <ellipse cx={37} cy={48} rx={3.4} ry={2.6} fill="#fff" stroke="none" />
      <ellipse cx={63} cy={48} rx={3.4} ry={2.6} fill="#fff" stroke="none" />
      <ellipse cx={50} cy={84} rx={7} ry={5} fill={c.fill} stroke="none" />
    </g>
  );
}

/** Métal de l'emblème de chaque maison, comme sur les écussons brodés et frappés. */
export const HOUSE_METAL: Record<HouseId, Metal> = {
  gryffindor: "gold",
  slytherin: "silver",
  ravenclaw: "bronze",
  hufflepuff: "iron",
};

/** Animal emblème seul (pour les écussons, boutons, petites tailles). */
export function HouseAnimal({ house, x = 0, y = 0, size = 100 }: { house: HouseId; x?: number; y?: number; size?: number }) {
  const c = ANIMAL_INK[house];
  const s = size / 100;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {house === "gryffindor" && <Lion c={c} />}
      {house === "slytherin" && <Snake c={c} />}
      {house === "ravenclaw" && <Eagle c={c} />}
      {house === "hufflepuff" && <Badger c={c} />}
    </g>
  );
}

const SHIELD = "M 12 10 H 108 V 62 C 108 98 84 116 60 126 C 36 116 12 98 12 62 Z";
const RIBBON = "M 4 134 L 18 128 L 102 128 L 116 134 L 108 140 L 116 146 L 102 152 L 18 152 L 4 146 L 12 140 Z";

/**
 * Écu de maison : champ d'étoffe à la couleur de la maison, bordure d'or vieilli,
 * animal en métal frappé (or, argent, bronze, fer), banderole au nom de la maison.
 */
export function HouseCrest({ house, className, showName = true, glow = false }: { house: HouseId; className?: string; showName?: boolean; glow?: boolean }) {
  const uid = svgId(useId(), "crest");
  const h = HOUSES[house];
  return (
    <svg viewBox={showName ? "0 0 120 158" : "0 0 120 132"} className={className} role="img" aria-label={`Blason de ${h.name}`}>
      <defs>
        <ClothFilter id={`${uid}-cloth`} />
        <MetalFilter id={`${uid}-metal`} metal={HOUSE_METAL[house]} />
        <MetalFilter id={`${uid}-gold`} metal="gold" relief={1.4} />
        <radialGradient id={`${uid}-shade`} cx="0.4" cy="0.3" r="0.9">
          <stop offset="0.5" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.45" />
        </radialGradient>
        <filter id={`${uid}-halo`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>
      {glow && <path d={SHIELD} fill="#ffb45a" opacity={0.35} filter={`url(#${uid}-halo)`} transform="translate(60 68) scale(1.1) translate(-60 -68)" />}
      {/* Bordure d'or */}
      <path d={SHIELD} fill="#c39a4c" filter={`url(#${uid}-gold)`} transform="translate(60 68) scale(1.07) translate(-60 -68)" />
      {/* Champ d'étoffe */}
      <path d={SHIELD} fill={h.primary} filter={`url(#${uid}-cloth)`} />
      <path d={SHIELD} fill={`url(#${uid}-shade)`} />
      <path d={SHIELD} fill="none" stroke="#e2c27a" strokeOpacity={0.55} strokeWidth={0.8} transform="translate(60 68) scale(0.9) translate(-60 -68)" />
      <g filter={`url(#${uid}-metal)`}>
        <HouseAnimal house={house} x={22} y={20} size={76} />
      </g>
      {showName && (
        <g>
          <path d={RIBBON} fill="#e8d7ab" stroke="#6e5020" strokeWidth={1.2} />
          <path d="M 18 128 L 12 140 L 18 152 M 102 128 L 108 140 L 102 152" fill="none" stroke="#6e5020" strokeOpacity={0.5} strokeWidth={0.8} />
          <text x={60} y={145} textAnchor="middle" fontFamily="'Henny Penny', serif" fontSize={11.5} fill="#3a220c" textLength={h.name.length > 10 ? 80 : undefined} lengthAdjust="spacingAndGlyphs">
            {h.name}
          </text>
        </g>
      )}
    </svg>
  );
}

/** Blason de Poudlard : écu écartelé des quatre maisons, « H » en cœur, devise de l'école. */
export function HogwartsCrest({ className, motto = true }: { className?: string; motto?: boolean }) {
  const uid = svgId(useId(), "hog");
  const q = [
    { house: "gryffindor" as const, x: 12, y: 10 },
    { house: "slytherin" as const, x: 60, y: 10 },
    { house: "ravenclaw" as const, x: 12, y: 62 },
    { house: "hufflepuff" as const, x: 60, y: 62 },
  ];
  return (
    <svg viewBox={motto ? "0 0 120 164" : "0 0 120 132"} className={className} role="img" aria-label="Blason de Poudlard">
      <defs>
        <clipPath id={`${uid}-clip`}>
          <path d={SHIELD} />
        </clipPath>
        <ClothFilter id={`${uid}-cloth`} />
        <MetalFilter id={`${uid}-gold`} metal="gold" relief={1.4} />
        {q.map(({ house }) => (
          <MetalFilter key={house} id={`${uid}-${house}`} metal={HOUSE_METAL[house]} relief={1.6} />
        ))}
      </defs>
      <path d={SHIELD} fill="#c39a4c" filter={`url(#${uid}-gold)`} transform="translate(60 68) scale(1.07) translate(-60 -68)" />
      <g clipPath={`url(#${uid}-clip)`}>
        {q.map(({ house, x, y }) => (
          <g key={house}>
            <rect x={x} y={y} width={48} height={y === 10 ? 52 : 70} fill={HOUSES[house].primary} filter={`url(#${uid}-cloth)`} />
            <g filter={`url(#${uid}-${house})`}>
              <HouseAnimal house={house} x={x + 6} y={y + 6} size={36} />
            </g>
          </g>
        ))}
        <g filter={`url(#${uid}-gold)`}>
          <rect x={57} y={10} width={6} height={120} fill="#c39a4c" />
          <rect x={12} y={59} width={96} height={6} fill="#c39a4c" />
        </g>
      </g>
      <g filter={`url(#${uid}-gold)`}>
        <path d="M 47 49 H 73 V 77 H 47 Z" fill="#c39a4c" />
        <text x={60} y={71} textAnchor="middle" fontFamily="'Henny Penny', serif" fontSize={22} fill="#5a3b10">
          H
        </text>
      </g>
      {motto && (
        <g>
          <path d="M 0 140 L 14 134 L 106 134 L 120 140 L 112 147 L 120 154 L 106 160 L 14 160 L 0 154 L 8 147 Z" fill="#e8d7ab" stroke="#6e5020" strokeWidth={1.2} />
          <text x={60} y={150.5} textAnchor="middle" fontFamily="'EB Garamond', serif" fontStyle="italic" fontSize={7.2} fill="#3a220c" textLength={96} lengthAdjust="spacingAndGlyphs">
            Draco dormiens nunquam titillandus
          </text>
        </g>
      )}
    </svg>
  );
}
