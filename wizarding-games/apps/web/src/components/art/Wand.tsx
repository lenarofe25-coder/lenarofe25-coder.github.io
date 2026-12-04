import { WAND_WOODS, type Wand as WandSpec } from "@wg/shared";
import { useId, type ReactNode } from "react";
import { shade, svgId } from "./color";

/** Baguette vue de profil : bois, veinures, manche selon le style, pointe lumineuse. */
export function Wand({ wand, glow, className }: { wand: WandSpec; glow?: string; className?: string }) {
  const uid = svgId(useId(), "wand");
  const wood = WAND_WOODS[wand.wood];
  const dark = shade(wood.color, -0.35);
  // Longueur dessinée proportionnelle à la longueur réelle (23 à 37 cm).
  const tip = 250 + ((wand.length - 230) / 140) * 140;
  const shaft = `M 96 13 L ${tip} 18.2 Q ${tip + 3} 20 ${tip} 21.8 L 96 27 Z`;

  let handle: ReactNode;
  switch (wand.handle) {
    case "torsade":
      handle = (
        <g>
          <path d="M 14 12 Q 8 20 14 28 L 98 28 L 98 12 Z" fill={wood.color} stroke={dark} strokeWidth={1.4} />
          {Array.from({ length: 9 }, (_, i) => (
            <path key={i} d={`M ${18 + i * 9} 12 q 6 8 0 16`} stroke={dark} strokeWidth={2.2} fill="none" />
          ))}
        </g>
      );
      break;
    case "noueux":
      handle = (
        <g fill={wood.color} stroke={dark} strokeWidth={1.4}>
          <path d="M 12 13 Q 6 20 12 27 L 98 27 L 98 13 Z" />
          <circle cx={30} cy={13} r={4} />
          <circle cx={52} cy={27} r={4.5} />
          <circle cx={74} cy={12} r={3.5} />
          <circle cx={88} cy={27} r={3} />
        </g>
      );
      break;
    case "anneaux":
      handle = (
        <g>
          <path d="M 14 12 Q 8 20 14 28 L 98 28 L 98 12 Z" fill={wood.color} stroke={dark} strokeWidth={1.4} />
          {[26, 50, 74].map((x) => (
            <rect key={x} x={x} y={10} width={7} height={20} rx={2} fill="#c9a24a" stroke="#7a5a1c" strokeWidth={1} />
          ))}
        </g>
      );
      break;
    case "sculpte":
      handle = (
        <g fill={wood.color} stroke={dark} strokeWidth={1.4}>
          <path d="M 98 12 L 40 12 Q 32 4 20 8 Q 4 20 20 32 Q 32 36 40 28 L 98 28 Z" />
          <path d="M 46 14 q 8 6 0 12 M 60 14 q 8 6 0 12 M 74 14 q 8 6 0 12" fill="none" />
          <circle cx={16} cy={20} r={4} fill="#c9a24a" stroke="#7a5a1c" />
        </g>
      );
      break;
    default:
      handle = (
        <g>
          <path d="M 98 12 L 22 12 Q 8 12 8 20 Q 8 28 22 28 L 98 28 Z" fill={wood.color} stroke={dark} strokeWidth={1.4} />
          <rect x={84} y={11} width={8} height={18} rx={2} fill={shade(wood.color, -0.2)} stroke={dark} strokeWidth={1} />
        </g>
      );
  }

  return (
    <svg viewBox="0 0 420 40" className={className} role="img" aria-label="Baguette">
      <defs>
        <linearGradient id={`${uid}-wood`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={shade(wood.color, 0.25)} />
          <stop offset="0.5" stopColor={wood.color} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <radialGradient id={`${uid}-glow`}>
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.3" stopColor={glow ?? "#ffffff"} />
          <stop offset="1" stopColor={glow ?? "#ffffff"} stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={shaft} fill={`url(#${uid}-wood)`} stroke={dark} strokeWidth={1.2} />
      <path d={`M 104 17 L ${tip - 30} 19.4 M 130 22 L ${tip - 70} 20.6`} stroke={wood.grain} strokeWidth={0.9} opacity={0.8} />
      {handle}
      {glow && <circle cx={tip} cy={20} r={18} fill={`url(#${uid}-glow)`} />}
    </svg>
  );
}
