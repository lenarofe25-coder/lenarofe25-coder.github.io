import { HOUSES, type HouseId } from "@wg/shared";
import { useId, type ReactNode } from "react";
import { shade, svgId } from "./color";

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

function Lion({ c }: { c: (typeof ANIMAL_INK)["gryffindor"] }) {
  const mane: string[] = [];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 ? 37 : 47;
    mane.push(`${50 + Math.cos(a) * r},${54 + Math.sin(a) * r}`);
  }
  return (
    <g stroke={c.line} strokeWidth={2} strokeLinejoin="round">
      <polygon points={mane.join(" ")} fill={c.fill} />
      <circle cx={30} cy={32} r={8} fill={c.light} />
      <circle cx={70} cy={32} r={8} fill={c.light} />
      <path d="M 26 48 Q 26 26 50 26 Q 74 26 74 48 Q 74 70 62 80 L 38 80 Q 26 70 26 48 Z" fill={c.light} />
      <path d="M 34 46 l 10 3 M 66 46 l -10 3" strokeWidth={2.6} />
      <ellipse cx={41} cy={52} rx={4} ry={2.6} fill={c.line} />
      <ellipse cx={59} cy={52} rx={4} ry={2.6} fill={c.line} />
      <path d="M 50 54 L 50 64" strokeWidth={1.6} />
      <path d="M 43 62 L 57 62 L 50 70 Z" fill={c.line} />
      <circle cx={44} cy={73} r={7} fill={c.fill} />
      <circle cx={56} cy={73} r={7} fill={c.fill} />
      <path d="M 44 80 Q 50 84 56 80" fill="none" />
    </g>
  );
}

function Snake({ c }: { c: (typeof ANIMAL_INK)["slytherin"] }) {
  const body = "M 24 90 C 4 76, 18 54, 46 56 C 74 58, 92 44, 80 26 C 72 14, 56 18, 58 28";
  return (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d={body} stroke={c.line} strokeWidth={17} />
      <path d={body} stroke={c.fill} strokeWidth={12} />
      <path d={body} stroke={c.light} strokeWidth={3} strokeDasharray="2 5" />
      <path d="M 24 90 Q 16 92 12 86" stroke={c.fill} strokeWidth={6} />
      <g transform="translate(57 25) rotate(-40)">
        <ellipse cx={0} cy={0} rx={13} ry={9} fill={c.fill} stroke={c.line} strokeWidth={2} />
        <circle cx={-3} cy={-3} r={2.4} fill="#16241b" />
        <path d="M -13 2 L -24 4 M -24 4 l -4 -3 M -24 4 l -4 3" stroke="#c0283a" strokeWidth={1.8} />
      </g>
    </g>
  );
}

function Eagle({ c }: { c: (typeof ANIMAL_INK)["ravenclaw"] }) {
  const feathers = (dir: 1 | -1) => {
    const out: ReactNode[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (-70 + i * 26) * (Math.PI / 180);
      const len = 44 - i * 3;
      const x2 = 50 + dir * (8 + Math.cos(a) * len);
      const y2 = 46 + Math.sin(a) * len;
      out.push(<path key={i} d={`M ${50 + dir * 6} 46 Q ${50 + dir * (10 + Math.cos(a) * len * 0.6)} ${44 + Math.sin(a) * len * 0.5 - 6} ${x2} ${y2} Q ${50 + dir * (14 + Math.cos(a) * len * 0.5)} ${52 + Math.sin(a) * len * 0.5} ${50 + dir * 8} 54 Z`} />);
    }
    return out;
  };
  return (
    <g stroke={c.line} strokeWidth={1.8} strokeLinejoin="round" fill={c.fill}>
      {feathers(-1)}
      {feathers(1)}
      <path d="M 42 80 L 50 98 L 58 80 Z M 36 78 L 44 94 L 48 80 Z M 64 78 L 56 94 L 52 80 Z" />
      <ellipse cx={50} cy={60} rx={11} ry={22} fill={c.light} />
      <circle cx={50} cy={33} r={10} fill={c.light} />
      <path d="M 41 33 L 30 37 L 40 40 Z" fill="#e8b23a" />
      <circle cx={46} cy={31} r={2} fill={c.line} />
      <path d="M 44 84 l -4 6 M 56 84 l 4 6" strokeWidth={2.2} />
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

export function HouseCrest({ house, className, showName = true, glow = false }: { house: HouseId; className?: string; showName?: boolean; glow?: boolean }) {
  const uid = svgId(useId(), "crest");
  const h = HOUSES[house];
  return (
    <svg viewBox={showName ? "0 0 120 158" : "0 0 120 132"} className={className} role="img" aria-label={`Blason de ${h.name}`}>
      <defs>
        <linearGradient id={`${uid}-field`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={shade(h.primary, 0.18)} />
          <stop offset="1" stopColor={shade(h.primary, -0.25)} />
        </linearGradient>
        <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbe7a6" />
          <stop offset="0.5" stopColor="#d1a548" />
          <stop offset="1" stopColor="#8a6524" />
        </linearGradient>
        <filter id={`${uid}-glow`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>
      {glow && <path d={SHIELD} fill={h.secondary} filter={`url(#${uid}-glow)`} opacity={0.8} />}
      <path d={SHIELD} fill={`url(#${uid}-gold)`} transform="translate(60 68) scale(1.06) translate(-60 -68)" />
      <path d={SHIELD} fill={`url(#${uid}-field)`} stroke={h.secondary} strokeWidth={3} />
      <path d={SHIELD} fill="none" stroke={h.secondary} strokeOpacity={0.45} strokeWidth={1.2} transform="translate(60 68) scale(0.88) translate(-60 -68)" />
      <HouseAnimal house={house} x={22} y={20} size={76} />
      {showName && (
        <g>
          <path d="M 4 134 L 18 128 L 102 128 L 116 134 L 108 140 L 116 146 L 102 152 L 18 152 L 4 146 L 12 140 Z" fill="#efe2bf" stroke="#8a6524" strokeWidth={1.5} />
          <text x={60} y={144.5} textAnchor="middle" fontFamily="Cinzel, serif" fontWeight={700} fontSize={9.6} letterSpacing={0.6} fill="#3a2410" textLength={h.name.length > 10 ? 84 : undefined} lengthAdjust="spacingAndGlyphs">
            {h.name.toUpperCase()}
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
        <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbe7a6" />
          <stop offset="0.5" stopColor="#d1a548" />
          <stop offset="1" stopColor="#8a6524" />
        </linearGradient>
      </defs>
      <path d={SHIELD} fill={`url(#${uid}-gold)`} transform="translate(60 68) scale(1.07) translate(-60 -68)" />
      <g clipPath={`url(#${uid}-clip)`}>
        {q.map(({ house, x, y }) => (
          <g key={house}>
            <rect x={x} y={y} width={48} height={y === 10 ? 52 : 70} fill={HOUSES[house].primary} />
            <HouseAnimal house={house} x={x + 6} y={y + 6} size={36} />
          </g>
        ))}
        <rect x={57} y={10} width={6} height={120} fill={`url(#${uid}-gold)`} />
        <rect x={12} y={59} width={96} height={6} fill={`url(#${uid}-gold)`} />
      </g>
      <path d={SHIELD} fill="none" stroke="#8a6524" strokeWidth={2} />
      <path d="M 48 50 H 72 V 76 H 48 Z" fill={`url(#${uid}-gold)`} stroke="#6b4a18" strokeWidth={1.5} />
      <text x={60} y={70} textAnchor="middle" fontFamily="Cinzel Decorative, Cinzel, serif" fontWeight={700} fontSize={20} fill="#3a2410">
        H
      </text>
      {motto && (
        <g>
          <path d="M 0 140 L 14 134 L 106 134 L 120 140 L 112 147 L 120 154 L 106 160 L 14 160 L 0 154 L 8 147 Z" fill="#efe2bf" stroke="#8a6524" strokeWidth={1.5} />
          <text x={60} y={150.5} textAnchor="middle" fontFamily="IM Fell English, serif" fontStyle="italic" fontSize={7} fill="#3a2410" textLength={96} lengthAdjust="spacingAndGlyphs">
            Draco dormiens nunquam titillandus
          </text>
        </g>
      )}
    </svg>
  );
}
