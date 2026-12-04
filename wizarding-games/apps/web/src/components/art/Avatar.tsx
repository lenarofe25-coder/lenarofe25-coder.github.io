import {
  CHARACTERS_BY_ID,
  CUSTOM_CHARACTER_ID,
  DEFAULT_LOOK,
  EYE_COLORS,
  HAIR_COLORS,
  HOUSES,
  MAGIC_COLORS,
  SKIN_TONES,
  WAND_WOODS,
  isHouseId,
  isMagicColor,
  parseLook,
  parseWand,
  type FaceShape,
  type HouseId,
  type Look,
  type Wand,
} from "@wg/shared";
import { useId, type ReactNode } from "react";
import { shade, svgId } from "./color";
import { hairLayers, type HeadGeometry } from "./hair";
import { HouseAnimal } from "./HouseCrest";

const FACE: Record<FaceShape, { rx: number; ry: number }> = {
  oval: { rx: 37, ry: 45 },
  round: { rx: 41, ry: 42 },
  long: { rx: 35, ry: 49 },
};

/** Robe neutre tant que la maison n'est pas choisie. */
const NO_HOUSE = { primary: "#4b5468", secondary: "#9aa3b5" };

export interface AvatarProps {
  look: Look;
  house: HouseId | "";
  /** Couleur de magie (hex) : lueur de la baguette. */
  magic?: string;
  /** Baguette tenue en main (corps entier). */
  wand?: Wand | null;
  variant?: "bust" | "full";
  /** Cadrage du buste : « bust » (épaules) ou « face » (médaillon serré sur le visage). */
  framing?: "bust" | "face";
  /** Pointe de baguette allumée. */
  lumos?: boolean;
  /** Silhouette encapuchonnée (personnage pas encore choisi). */
  hooded?: boolean;
  className?: string;
  title?: string;
}

/** Données d'avatar d'un joueur à partir de son état synchronisé. */
export function avatarFromPlayer(p: { character: string; look: string; house: string; color: string; wand: string }) {
  const character = CHARACTERS_BY_ID.get(p.character);
  const look = character ? character.look : p.character === CUSTOM_CHARACTER_ID ? (parseLook(p.look) ?? DEFAULT_LOOK) : DEFAULT_LOOK;
  return {
    look,
    house: isHouseId(p.house) ? p.house : ("" as const),
    magic: isMagicColor(p.color) ? MAGIC_COLORS[p.color].hex : "#f6e7b0",
    wand: parseWand(p.wand),
    hooded: !p.character,
    characterName: character?.name ?? (p.character === CUSTOM_CHARACTER_ID ? "Sorcier personnalisé" : ""),
  };
}

export function Avatar({ look, house, magic = "#f6e7b0", wand, variant = "bust", framing = "bust", lumos = false, hooded = false, className, title }: AvatarProps) {
  const uid = svgId(useId(), "av");
  const colors = house ? HOUSES[house] : NO_HOUSE;
  const skin = SKIN_TONES[look.skin];
  const skinShade = shade(skin, -0.16);
  const hair = HAIR_COLORS[look.hairColor].hex;
  const brow = look.hairColor === "platinum" || look.hairColor === "blonde" ? shade(hair, -0.4) : shade(hair, -0.15);
  const eye = EYE_COLORS[look.eyes].hex;
  const { rx, ry } = FACE[look.face];
  const cy = 96;
  const geo: HeadGeometry = { cy, rx, ry };
  const layers = hairLayers(look.hair, hair, geo);
  const acc = new Set(look.accessories);
  const full = variant === "full";
  const jumper = acc.has("letterF") ? "F" : acc.has("letterG") ? "G" : null;
  const ex = Math.round(rx * 0.38);

  const eyeEl = (dx: number) => (
    <g key={dx}>
      <ellipse cx={100 + dx} cy={cy + 5} rx={7} ry={5.4} fill="#fffdf7" />
      <circle cx={100 + dx} cy={cy + 5.4} r={4.2} fill={eye} />
      <circle cx={100 + dx} cy={cy + 5.6} r={2.1} fill="#120c08" />
      <circle cx={100 + dx + 1.6} cy={cy + 3.8} r={1.3} fill="#ffffff" />
      <path d={`M ${100 + dx - 7.5} ${cy + 4} Q ${100 + dx} ${cy - 2.6} ${100 + dx + 7.5} ${cy + 4}`} stroke="#2a1a12" strokeWidth={1.8} fill="none" strokeLinecap="round" />
    </g>
  );

  /** Haut du corps : robe noire doublée aux couleurs de la maison, chemise, cravate ou pull Weasley. */
  const torso = (y0: number, width: number, bottom: number): ReactNode => {
    const mid = 100;
    const vBottom = y0 + (bottom - y0) * 0.55;
    return (
      <g>
        <path d={`M ${mid - 17} ${y0} L ${mid} ${vBottom} L ${mid + 17} ${y0} Z`} fill={jumper ? "#7c1f2c" : "#f4efe4"} />
        {jumper ? (
          <>
            <path d={`M ${mid - 17} ${y0} L ${mid} ${vBottom} L ${mid + 17} ${y0}`} fill="none" stroke="#5e1420" strokeWidth={3} />
            <text x={mid} y={y0 + 30} textAnchor="middle" fontFamily="Cinzel, serif" fontWeight={700} fontSize={17} fill="#e7c25c">
              {jumper}
            </text>
          </>
        ) : (
          <>
            <path d={`M ${mid - 8} ${y0 + 1} L ${mid} ${y0 + 9} L ${mid + 8} ${y0 + 1} L ${mid + 13} ${y0 + 9} L ${mid} ${y0 + 13} L ${mid - 13} ${y0 + 9} Z`} fill="#ffffff" stroke="#d8d2c4" strokeWidth={0.8} />
            <path d={`M ${mid - 4} ${y0 + 10} L ${mid + 4} ${y0 + 10} L ${mid + 6} ${vBottom - 4} L ${mid} ${vBottom + 4} L ${mid - 6} ${vBottom - 4} Z`} fill={`url(#${uid}-tie)`} stroke={shade(colors.primary, -0.3)} strokeWidth={0.8} />
            <path d={`M ${mid - 4.5} ${y0 + 8} L ${mid + 4.5} ${y0 + 8} L ${mid + 3} ${y0 + 14} L ${mid - 3} ${y0 + 14} Z`} fill={colors.primary} />
          </>
        )}
        {/* Revers doublés */}
        <path d={`M ${mid - 17} ${y0} L ${mid} ${vBottom} L ${mid - 2} ${bottom} L ${mid - 9} ${bottom} L ${mid - 26} ${y0 + 2} Z`} fill={colors.primary} />
        <path d={`M ${mid + 17} ${y0} L ${mid} ${vBottom} L ${mid + 2} ${bottom} L ${mid + 9} ${bottom} L ${mid + 26} ${y0 + 2} Z`} fill={colors.primary} />
        <path d={`M ${mid - 26} ${y0 + 2} L ${mid - 9} ${bottom} M ${mid + 26} ${y0 + 2} L ${mid + 9} ${bottom}`} stroke={colors.secondary} strokeWidth={1.6} />
        {/* Écusson de la maison sur la poitrine */}
        {house && (
          <g transform={`translate(${mid + width * 0.24} ${y0 + 24})`}>
            <path d="M -9 -10 H 9 V 1 Q 9 9 0 12 Q -9 9 -9 1 Z" fill={colors.primary} stroke="#d1a548" strokeWidth={1.4} />
            <HouseAnimal house={house} x={-7} y={-8} size={14} />
          </g>
        )}
      </g>
    );
  };

  const wandWood = wand ? WAND_WOODS[wand.wood] : WAND_WOODS.chene;

  return (
    <svg viewBox={full ? "0 0 200 300" : framing === "face" ? "28 26 144 144" : "0 0 200 220"} className={className} role="img" aria-label={title} overflow="visible">
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={`${uid}-robe`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2a33" />
          <stop offset="1" stopColor="#0d0d12" />
        </linearGradient>
        <radialGradient id={`${uid}-face`} cx="0.45" cy="0.4" r="0.7">
          <stop offset="0" stopColor={shade(skin, 0.08)} />
          <stop offset="1" stopColor={skin} />
        </radialGradient>
        <pattern id={`${uid}-tie`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
          <rect width="8" height="8" fill={colors.primary} />
          <rect width="8" height="2.6" fill={colors.secondary} />
        </pattern>
        <radialGradient id={`${uid}-glow`}>
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.25" stopColor={magic} />
          <stop offset="1" stopColor={magic} stopOpacity="0" />
        </radialGradient>
      </defs>

      {!hooded && layers.back}

      {full ? (
        <g>
          {/* Bras gauche, robe, bras droit tenant la baguette */}
          <path d="M 62 152 C 46 168, 40 220, 34 286 Q 100 298 166 286 C 160 220, 154 168, 138 152 Z" fill={`url(#${uid}-robe)`} stroke="#050507" strokeWidth={1.5} />
          <path d="M 38 270 Q 100 284 162 270" stroke={colors.primary} strokeWidth={4} fill="none" />
          <path d="M 100 200 L 100 290" stroke="#050507" strokeWidth={2} />
          {torso(150, 76, 212)}
          <path d="M 64 156 C 52 176, 44 214, 46 236 L 60 238 C 62 214, 68 186, 76 168 Z" fill="#17171d" stroke="#050507" strokeWidth={1.2} />
          <circle cx={53} cy={240} r={7} fill={skin} stroke={skinShade} strokeWidth={1} />
          <path d="M 136 156 C 150 168, 160 190, 162 206 L 150 212 C 146 196, 138 180, 126 170 Z" fill="#17171d" stroke="#050507" strokeWidth={1.2} />
          <g>
            <line x1={152} y1={214} x2={190} y2={168} stroke={shade(wandWood.color, -0.35)} strokeWidth={5} strokeLinecap="round" />
            <line x1={152} y1={214} x2={190} y2={168} stroke={wandWood.color} strokeWidth={3.2} strokeLinecap="round" />
            <circle cx={190} cy={168} r={lumos ? 26 : 7} fill={`url(#${uid}-glow)`} opacity={lumos ? 1 : 0.7} />
          </g>
          <circle cx={156} cy={210} r={7} fill={skin} stroke={skinShade} strokeWidth={1} />
          <ellipse cx={82} cy={291} rx={14} ry={6} fill="#2b1d14" />
          <ellipse cx={118} cy={291} rx={14} ry={6} fill="#2b1d14" />
        </g>
      ) : (
        <g>
          <path d="M 14 222 C 18 180, 50 158, 82 152 L 118 152 C 150 158, 182 180, 186 222 Z" fill={`url(#${uid}-robe)`} stroke="#050507" strokeWidth={1.5} />
          {torso(151, 74, 222)}
          <path d="M 40 196 Q 46 180 60 172 M 160 196 Q 154 180 140 172" stroke="#3a3a46" strokeWidth={1.5} fill="none" />
        </g>
      )}

      {/* Cou */}
      <path d={`M 88 ${cy + ry - 14} L 88 156 Q 100 162 112 156 L 112 ${cy + ry - 14} Z`} fill={skin} />
      <ellipse cx={100} cy={cy + ry - 4} rx={13} ry={6} fill={skinShade} opacity={0.55} />

      {hooded ? (
        <g>
          <path d={`M ${100 - rx - 14} 168 C ${100 - rx - 22} 70, ${100 - 20} 34, 100 34 C 120 34, ${100 + rx + 22} 70, ${100 + rx + 14} 168 Z`} fill="#15151b" stroke="#050507" strokeWidth={1.5} />
          <ellipse cx={100} cy={cy + 6} rx={rx - 4} ry={ry - 6} fill="#07070a" />
          <circle cx={100 - ex} cy={cy + 6} r={2.6} fill="#e2c06d" opacity={0.9} />
          <circle cx={100 + ex} cy={cy + 6} r={2.6} fill="#e2c06d" opacity={0.9} />
        </g>
      ) : (
        <g>
          {/* Oreilles */}
          <ellipse cx={100 - rx + 1} cy={cy + 5} rx={6.5} ry={9} fill={skin} stroke={skinShade} strokeWidth={1} />
          <ellipse cx={100 + rx - 1} cy={cy + 5} rx={6.5} ry={9} fill={skin} stroke={skinShade} strokeWidth={1} />
          {/* Visage */}
          <ellipse cx={100} cy={cy} rx={rx} ry={ry} fill={`url(#${uid}-face)`} stroke={skinShade} strokeWidth={1.2} />
          <ellipse cx={100 - rx * 0.56} cy={cy + 17} rx={7} ry={4.2} fill="#ff7f78" opacity={acc.has("blush") ? 0.5 : 0.2} />
          <ellipse cx={100 + rx * 0.56} cy={cy + 17} rx={7} ry={4.2} fill="#ff7f78" opacity={acc.has("blush") ? 0.5 : 0.2} />
          {eyeEl(-ex)}
          {eyeEl(ex)}
          <path d={`M ${100 - ex - 8} ${cy - 7} Q ${100 - ex} ${cy - 12} ${100 - ex + 8} ${cy - 8}`} stroke={brow} strokeWidth={3} fill="none" strokeLinecap="round" />
          <path d={`M ${100 + ex - 8} ${cy - 8} Q ${100 + ex} ${cy - 12} ${100 + ex + 8} ${cy - 7}`} stroke={brow} strokeWidth={3} fill="none" strokeLinecap="round" />
          <path d={`M 100 ${cy + 9} Q 96 ${cy + 18} 99 ${cy + 20} Q 102 ${cy + 21} 104 ${cy + 19}`} stroke={shade(skin, -0.3)} strokeWidth={1.6} fill="none" strokeLinecap="round" />
          <path d={`M ${100 - 9} ${cy + 27} Q 100 ${cy + 34} ${100 + 9} ${cy + 27}`} stroke="#8a3a32" strokeWidth={2.4} fill="none" strokeLinecap="round" />
          <path d={`M ${100 - 5} ${cy + 31} Q 100 ${cy + 33.5} ${100 + 5} ${cy + 31}`} stroke="#c56b5e" strokeWidth={1.4} fill="none" strokeLinecap="round" opacity={0.7} />
          {acc.has("freckles") && (
            <g fill={shade(skin, -0.35)} opacity={0.75}>
              {[-22, -17, -12, 12, 17, 22, -5, 0, 5].map((dx, i) => (
                <circle key={i} cx={100 + dx} cy={cy + 14 + (i % 3) * 2 - (Math.abs(dx) < 8 ? 3 : 0)} r={1.1} />
              ))}
            </g>
          )}
          {layers.front}
          {acc.has("scar") && (
            <path d={`M ${100 - 10} ${cy - ry * 0.62} l 6 6 l -5 1 l 6 7`} stroke="#b43d3d" strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          )}
          {acc.has("glasses") && (
            <g fill="none" stroke="#1d1611" strokeWidth={2.4}>
              <circle cx={100 - ex} cy={cy + 5} r={11} fill="#ffffff" fillOpacity={0.12} />
              <circle cx={100 + ex} cy={cy + 5} r={11} fill="#ffffff" fillOpacity={0.12} />
              <path d={`M ${100 - ex + 11} ${cy + 4} Q 100 ${cy - 1} ${100 + ex - 11} ${cy + 4}`} />
              <path d={`M ${100 - ex - 11} ${cy + 3} L ${100 - rx + 1} ${cy + 1} M ${100 + ex + 11} ${cy + 3} L ${100 + rx - 1} ${cy + 1}`} />
            </g>
          )}
          {acc.has("earrings") && (
            <g fill="none" stroke="#e2c06d" strokeWidth={1.8}>
              <circle cx={100 - rx + 1} cy={cy + 17} r={3.4} />
              <circle cx={100 + rx - 1} cy={cy + 17} r={3.4} />
            </g>
          )}
          {acc.has("radish") &&
            [-1, 1].map((d) => (
              <g key={d} transform={`translate(${100 + d * (rx + 1)} ${cy + 14})`}>
                <path d="M 0 0 L 0 6" stroke="#2f6b2a" strokeWidth={1.4} />
                <path d="M 0 2 q -6 -6 -2 -9 M 0 2 q 6 -6 2 -9" stroke="#3f8f35" strokeWidth={2} fill="none" />
                <path d="M -5 10 Q 0 4 5 10 Q 3 18 0 21 Q -3 18 -5 10 Z" fill="#c2186b" stroke="#7d0f45" strokeWidth={1} />
                <path d="M -2 10 q 1 -2 3 -1" stroke="#ffb3d1" strokeWidth={1} fill="none" />
              </g>
            ))}
          {acc.has("specs") && (
            <g transform={`translate(100 ${cy - ry - 2}) rotate(-4)`}>
              <path d="M -32 0 Q -34 -14 -18 -14 Q -4 -14 -4 -2 Q -4 8 -18 8 Q -32 8 -32 0 Z" fill="#ff5fa2" stroke="#7a1f6b" strokeWidth={2} />
              <path d="M 32 0 Q 34 -14 18 -14 Q 4 -14 4 -2 Q 4 8 18 8 Q 32 8 32 0 Z" fill="#43c6ff" stroke="#7a1f6b" strokeWidth={2} />
              <path d="M -4 -4 Q 0 -8 4 -4" stroke="#7a1f6b" strokeWidth={2} fill="none" />
              <path d="M -26 -6 l 14 6 M 12 -8 l 14 6" stroke="#ffffff" strokeWidth={1.4} opacity={0.6} />
            </g>
          )}
          {acc.has("headband") && <path d={`M ${100 - rx - 2} ${cy - ry * 0.35} Q 100 ${cy - ry - 16} ${100 + rx + 2} ${cy - ry * 0.35}`} stroke={magic} strokeWidth={5} fill="none" strokeLinecap="round" />}
        </g>
      )}
    </svg>
  );
}
