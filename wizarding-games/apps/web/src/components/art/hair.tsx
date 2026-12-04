import type { HairStyle } from "@wg/shared";
import type { ReactNode } from "react";
import { shade } from "./color";

/** Géométrie de la tête : centre (100, cy), demi-largeur rx, demi-hauteur ry. */
export interface HeadGeometry {
  cy: number;
  rx: number;
  ry: number;
}

interface HairLayers {
  /** Derrière les épaules et la tête (longueurs, volume). */
  back: ReactNode;
  /** Par-dessus le visage (frange, calotte, mèches). */
  front: ReactNode;
}

/** Bosses régulières le long d'un arc (boucles, volume touffu). */
function bumps(cx: number, cy: number, radius: number, from: number, to: number, count: number, r: number, fill: string, stroke?: string) {
  const out: ReactNode[] = [];
  for (let i = 0; i < count; i++) {
    const a = ((from + ((to - from) * i) / (count - 1)) * Math.PI) / 180;
    out.push(<circle key={i} cx={Math.round((cx + Math.cos(a) * radius) * 100) / 100} cy={Math.round((cy + Math.sin(a) * radius) * 100) / 100} r={r} fill={fill} stroke={stroke} strokeWidth={stroke ? 1.2 : 0} />);
  }
  return out;
}

export function hairLayers(style: HairStyle, color: string, g: HeadGeometry): HairLayers {
  const { cy, rx, ry } = g;
  const dark = shade(color, -0.28);
  const light = shade(color, 0.22);
  const L = 100 - rx - 4;
  const R = 100 + rx + 4;
  const T = cy - ry - 8;
  const hl = cy - ry * 0.42; // ligne de frange
  const stroke = { stroke: dark, strokeWidth: 1.6, strokeLinejoin: "round" as const };

  /** Calotte de base : le dessus du crâne, jusqu'aux tempes. */
  const cap = (lower: string) => `M ${L} ${cy + 2} C ${L - 2} ${T + 16}, ${100 - rx * 0.6} ${T}, 100 ${T} C ${100 + rx * 0.6} ${T}, ${R + 2} ${T + 16}, ${R} ${cy + 2} ${lower} Z`;
  const sheen = (
    <path d={`M ${100 - rx * 0.5} ${T + 10} Q 100 ${T + 3} ${100 + rx * 0.45} ${T + 11}`} stroke={light} strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.7} />
  );

  switch (style) {
    case "neat":
      return {
        back: null,
        front: (
          <g>
            <path d={cap(`C ${R - 4} ${hl + 6}, ${R - 14} ${hl - 2}, ${100 + rx * 0.3} ${hl} C 108 ${hl - 6}, 88 ${hl + 2}, ${100 - rx * 0.5} ${hl + 1} C ${L + 10} ${hl + 2}, ${L + 4} ${hl + 10}, ${L} ${cy + 2}`)} fill={color} {...stroke} />
            {sheen}
          </g>
        ),
      };

    case "swept":
      return {
        back: null,
        front: (
          <g>
            <path
              d={cap(`C ${R - 2} ${hl + 10}, ${R - 10} ${hl + 14}, ${100 + rx * 0.45} ${hl + 12} C ${100 + rx * 0.1} ${hl + 8}, ${100 - rx * 0.2} ${hl - 8}, ${100 - rx * 0.62} ${hl - 6} C ${L + 6} ${hl - 2}, ${L + 2} ${hl + 10}, ${L} ${cy + 2}`)}
              fill={color}
              {...stroke}
            />
            <path d={`M ${100 - rx * 0.55} ${T + 8} Q ${100 + rx * 0.2} ${T + 6} ${100 + rx * 0.5} ${hl + 8}`} stroke={dark} strokeWidth={1.4} fill="none" opacity={0.6} />
            {sheen}
          </g>
        ),
      };

    case "messy": {
      // Frange en épis, mèches rebelles sur le dessus.
      const xs = [L, L + 10, 100 - rx * 0.55, 100 - rx * 0.3, 100 - 4, 100 + rx * 0.2, 100 + rx * 0.45, 100 + rx * 0.7, R];
      const ys = [cy + 4, hl + 14, hl + 2, hl + 12, hl - 2, hl + 12, hl + 1, hl + 13, cy + 4];
      let lower = "";
      for (let i = xs.length - 2; i >= 0; i--) lower += ` L ${xs[i]} ${ys[i]}`;
      return {
        back: null,
        front: (
          <g>
            <path d={`M ${L} ${cy + 4} C ${L - 4} ${T + 14}, ${100 - rx * 0.6} ${T - 2}, 100 ${T - 2} C ${100 + rx * 0.6} ${T - 2}, ${R + 4} ${T + 14}, ${R} ${cy + 4}${lower} Z`} fill={color} {...stroke} />
            <path d={`M ${100 - rx * 0.5} ${T + 6} l -10 -14 l 18 8 Z M ${100 - 6} ${T} l 0 -16 l 12 13 Z M ${100 + rx * 0.4} ${T + 4} l 14 -12 l -2 18 Z M ${R - 6} ${T + 22} l 14 -6 l -8 14 Z M ${L + 4} ${T + 24} l -12 -4 l 8 14 Z`} fill={color} {...stroke} />
            <path d={`M ${100 - rx * 0.3} ${T + 8} Q 100 ${T + 2} ${100 + rx * 0.3} ${T + 9}`} stroke={light} strokeWidth={2.4} fill="none" strokeLinecap="round" opacity={0.6} />
          </g>
        ),
      };
    }

    case "tousled":
      return {
        back: null,
        front: (
          <g>
            <path
              d={cap(
                `C ${R} ${hl + 18}, ${R - 8} ${hl + 6}, ${R - 12} ${hl + 8} Q ${100 + rx * 0.55} ${hl - 4} ${100 + rx * 0.35} ${hl + 8} Q ${100 + rx * 0.15} ${hl - 6} 100 ${hl + 6} Q ${100 - rx * 0.2} ${hl - 6} ${100 - rx * 0.4} ${hl + 8} Q ${100 - rx * 0.6} ${hl - 4} ${L + 12} ${hl + 8} C ${L + 8} ${hl + 6}, ${L} ${hl + 18}, ${L} ${cy + 2}`,
              )}
              fill={color}
              {...stroke}
            />
            <path d={`M ${L + 2} ${cy - 4} q -8 4 -6 14 q 4 -6 10 -6 Z M ${R - 2} ${cy - 4} q 8 4 6 14 q -4 -6 -10 -6 Z`} fill={color} {...stroke} />
            {sheen}
          </g>
        ),
      };

    case "slick": {
      const top = cy - ry * 0.62;
      return {
        back: null,
        front: (
          <g>
            <path d={`M ${L + 2} ${cy - 2} C ${L - 2} ${T + 14}, ${100 - rx * 0.6} ${T - 1}, 100 ${T - 1} C ${100 + rx * 0.6} ${T - 1}, ${R + 2} ${T + 14}, ${R - 2} ${cy - 2} C ${R - 8} ${top + 8}, ${100 + rx * 0.4} ${top - 4}, 100 ${top + 4} C ${100 - rx * 0.4} ${top - 4}, ${L + 8} ${top + 8}, ${L + 2} ${cy - 2} Z`} fill={color} stroke={shade(color, -0.35)} strokeWidth={1.6} />
            <path d={`M ${100 - rx * 0.55} ${top + 2} Q ${100 - rx * 0.4} ${T + 6} ${100 + rx * 0.1} ${T + 2} M ${100 - rx * 0.15} ${top + 2} Q 100 ${T + 8} ${100 + rx * 0.55} ${T + 6} M ${100 + rx * 0.3} ${top + 4} Q ${100 + rx * 0.5} ${T + 14} ${R - 6} ${T + 16}`} stroke={shade(color, -0.25)} strokeWidth={1.2} fill="none" />
            <path d={`M ${100 - rx * 0.35} ${T + 6} Q 100 ${T + 1} ${100 + rx * 0.4} ${T + 7}`} stroke="#ffffff" strokeWidth={2.4} fill="none" strokeLinecap="round" opacity={0.55} />
          </g>
        ),
      };
    }

    case "crop": {
      const top = cy - ry * 0.55;
      return {
        back: null,
        front: (
          <path d={`M ${L + 3} ${cy - 6} C ${L + 1} ${T + 16}, ${100 - rx * 0.6} ${T + 3}, 100 ${T + 3} C ${100 + rx * 0.6} ${T + 3}, ${R - 1} ${T + 16}, ${R - 3} ${cy - 6} C ${R - 8} ${top + 6}, ${100 + rx * 0.4} ${top}, 100 ${top} C ${100 - rx * 0.4} ${top}, ${L + 8} ${top + 6}, ${L + 3} ${cy - 6} Z`} fill={color} stroke={shade(color, 0.12)} strokeWidth={1} strokeDasharray="1.5 2.5" />
        ),
      };
    }

    case "curly":
      return {
        back: null,
        front: (
          <g>
            <path d={cap(`C ${R - 4} ${hl + 6}, ${R - 14} ${hl}, 100 ${hl + 2} C ${L + 14} ${hl}, ${L + 4} ${hl + 6}, ${L} ${cy + 2}`)} fill={color} />
            {bumps(100, cy - 4, rx + 2, 195, 345, 9, 10, color, dark)}
            {bumps(100, cy - 14, rx * 0.55, 210, 330, 4, 9, color, dark)}
          </g>
        ),
      };

    case "bob":
      return {
        back: <path d={`M ${L - 8} ${cy + ry - 6} C ${L - 14} ${cy}, ${L - 10} ${T}, 100 ${T - 2} C ${R + 10} ${T}, ${R + 14} ${cy}, ${R + 8} ${cy + ry - 6} Q 100 ${cy + ry + 2} ${L - 8} ${cy + ry - 6} Z`} fill={dark} />,
        front: (
          <g>
            <path
              d={`M ${L - 6} ${cy + ry - 8} C ${L - 10} ${cy}, ${L - 6} ${T}, 100 ${T - 2} C ${R + 6} ${T}, ${R + 10} ${cy}, ${R + 6} ${cy + ry - 8} L ${R - 6} ${cy + ry - 10} C ${R - 4} ${cy}, ${R - 4} ${hl + 6}, ${R - 10} ${hl + 6} L ${L + 10} ${hl + 6} C ${L + 4} ${hl + 6}, ${L + 4} ${cy}, ${L + 6} ${cy + ry - 10} Z`}
              fill={color}
              {...stroke}
            />
            <path d={`M ${L + 12} ${hl + 4} L ${R - 12} ${hl + 4}`} stroke={dark} strokeWidth={1} opacity={0.5} />
            {sheen}
          </g>
        ),
      };

    case "long":
    case "wavy": {
      const wavy = style === "wavy";
      const side = (dir: -1 | 1) => {
        const x0 = 100 + dir * (rx - 2);
        const xo = 100 + dir * (rx + 16);
        return wavy
          ? `M ${100 + dir * 6} ${T + 4} C ${xo} ${T + 4}, ${xo + dir * 4} ${cy}, ${xo - dir * 2} ${cy + 20} Q ${xo + dir * 8} ${cy + 40} ${xo} ${cy + 58} Q ${xo + dir * 8} ${cy + 76} ${xo - dir * 2} ${cy + 92} L ${x0 - dir * 2} ${cy + 86} Q ${x0 + dir * 6} ${cy + 66} ${x0} ${cy + 46} Q ${x0 + dir * 6} ${cy + 20} ${x0 - dir * 6} ${hl + 6} Q ${100 + dir * 14} ${hl - 4} ${100 + dir * 2} ${T + 10} Z`
          : `M ${100 + dir * 6} ${T + 4} C ${xo} ${T + 4}, ${xo + dir * 2} ${cy}, ${xo} ${cy + 92} L ${x0 - dir * 2} ${cy + 86} C ${x0 + dir * 4} ${cy + 40}, ${x0 + dir * 4} ${cy + 10}, ${x0 - dir * 6} ${hl + 6} Q ${100 + dir * 14} ${hl - 4} ${100 + dir * 2} ${T + 10} Z`;
      };
      return {
        back: <path d={`M ${L - 12} ${cy + 96} C ${L - 18} ${cy}, ${L - 8} ${T - 4}, 100 ${T - 4} C ${R + 8} ${T - 4}, ${R + 18} ${cy}, ${R + 12} ${cy + 96} Z`} fill={dark} />,
        front: (
          <g>
            <path d={side(-1)} fill={color} {...stroke} />
            <path d={side(1)} fill={color} {...stroke} />
            <path d={`M ${100 - rx * 0.5} ${T + 9} Q ${100 - 12} ${T + 3} 100 ${T + 8}`} stroke={light} strokeWidth={2.4} fill="none" strokeLinecap="round" opacity={0.6} />
          </g>
        ),
      };
    }

    case "bushy":
      return {
        back: (
          <g>
            {bumps(100, cy + 14, rx + 18, 120, 420, 14, 22, dark)}
            <ellipse cx={100} cy={cy + 20} rx={rx + 22} ry={ry + 26} fill={dark} />
          </g>
        ),
        front: (
          <g>
            <path
              d={`M ${L - 8} ${cy + 40} C ${L - 16} ${T + 6}, ${100 - rx * 0.6} ${T - 8}, 100 ${T - 6} C ${100 + rx * 0.6} ${T - 8}, ${R + 16} ${T + 6}, ${R + 8} ${cy + 40} Q ${R + 2} ${cy + 20} ${R - 4} ${cy + 6} Q ${R} ${hl + 10} ${R - 12} ${hl + 4} Q ${100 + rx * 0.4} ${hl - 8} 100 ${hl - 2} Q ${100 - rx * 0.4} ${hl - 8} ${L + 12} ${hl + 4} Q ${L} ${hl + 10} ${L + 4} ${cy + 6} Q ${L - 2} ${cy + 20} ${L - 8} ${cy + 40} Z`}
              fill={color}
              {...stroke}
            />
            {bumps(100, cy - 6, rx + 10, 190, 350, 8, 9, color, dark)}
            <path d={`M ${L - 4} ${cy + 10} q -6 10 -2 22 M ${R + 4} ${cy + 10} q 6 10 2 22 M ${100 - rx * 0.4} ${T + 4} q 8 -4 14 0 M ${100 + rx * 0.1} ${T + 2} q 8 -4 14 2`} stroke={dark} strokeWidth={1.3} fill="none" />
          </g>
        ),
      };

    case "pigtails":
      return {
        back: (
          <g>
            <ellipse cx={L - 10} cy={cy + 24} rx={12} ry={26} fill={color} stroke={dark} strokeWidth={1.6} transform={`rotate(14 ${L - 10} ${cy + 24})`} />
            <ellipse cx={R + 10} cy={cy + 24} rx={12} ry={26} fill={color} stroke={dark} strokeWidth={1.6} transform={`rotate(-14 ${R + 10} ${cy + 24})`} />
          </g>
        ),
        front: (
          <g>
            <path d={cap(`C ${R - 2} ${hl + 8}, ${R - 10} ${hl}, ${100 + 6} ${hl - 6} L 100 ${T + 6} L ${100 - 6} ${hl - 6} C ${L + 10} ${hl}, ${L + 2} ${hl + 8}, ${L} ${cy + 2}`)} fill={color} {...stroke} />
            <circle cx={L - 2} cy={cy + 2} r={4.5} fill="#e5568a" stroke="#9b2a55" strokeWidth={1} />
            <circle cx={R + 2} cy={cy + 2} r={4.5} fill="#e5568a" stroke="#9b2a55" strokeWidth={1} />
            {sheen}
          </g>
        ),
      };

    case "bun":
      return {
        back: (
          <g>
            <circle cx={100} cy={T - 6} r={17} fill={color} stroke={dark} strokeWidth={1.6} />
            <path d={`M 88 ${T - 10} q 12 -10 24 0 M 90 ${T - 2} q 10 -8 20 0`} stroke={dark} strokeWidth={1.2} fill="none" />
          </g>
        ),
        front: (
          <g>
            <path d={cap(`C ${R - 4} ${hl + 2}, ${R - 12} ${hl - 8}, 102 ${hl - 10} L 100 ${T + 4} L 98 ${hl - 10} C ${L + 12} ${hl - 8}, ${L + 4} ${hl + 2}, ${L} ${cy + 2}`)} fill={color} {...stroke} />
            <rect x={92} y={T - 2} width={16} height={5} rx={2} fill="#d4a53c" />
            {sheen}
          </g>
        ),
      };

    case "braid": {
      const links: ReactNode[] = [];
      for (let i = 0; i < 7; i++) {
        const x = R - 2 + i * 1.8;
        const y = cy + 18 + i * 13;
        links.push(<ellipse key={i} cx={x} cy={y} rx={9 - i * 0.4} ry={8} fill={i % 2 ? color : shade(color, -0.1)} stroke={dark} strokeWidth={1.3} />);
      }
      return {
        back: null,
        front: (
          <g>
            {links}
            <path d={`M ${R + 6} ${cy + 108} l 6 8 l -10 0 Z`} fill={color} stroke={dark} strokeWidth={1.2} />
            <path d={cap(`C ${R - 2} ${hl + 6}, ${R - 8} ${hl - 2}, ${100 + rx * 0.3} ${hl - 4} C ${100} ${hl - 8}, ${100 - rx * 0.4} ${hl + 4}, ${L + 8} ${hl + 6} C ${L + 4} ${hl + 8}, ${L} ${hl + 14}, ${L} ${cy + 2}`)} fill={color} {...stroke} />
            {sheen}
          </g>
        ),
      };
    }
  }
}
