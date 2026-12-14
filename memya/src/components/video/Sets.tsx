import React from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import type { SetName } from '@/domain/video/script';

/**
 * Décors des vidéos, dessinés sur une grille de 360 × 223 unités. Chaque décor a une « surface »
 * au même emplacement (le tableau, le tableau blanc ou l'écran) où s'affichent les schémas.
 * Palette fixe, indépendante du thème clair / sombre, comme une illustration.
 */

export const WORLD_W = 360;
export const WORLD_H = 223;
/** Zone d'écriture de la surface, en unités. */
export const SURFACE = { x: 22, y: 25, w: 140, h: 110 };

export type SurfacePalette = { ink: string; soft: string; accent: string; line: string; chalk: boolean };

export const SURFACE_PALETTE: Record<SetName, SurfacePalette> = {
  class: { ink: '#F4F1EA', soft: 'rgba(244,241,234,0.62)', accent: '#F7A27F', line: 'rgba(244,241,234,0.35)', chalk: true },
  study: { ink: '#1E2433', soft: 'rgba(30,36,51,0.6)', accent: '#E0482A', line: 'rgba(30,36,51,0.22)', chalk: false },
  lab: { ink: '#E8F4FF', soft: 'rgba(232,244,255,0.62)', accent: '#7FE3C4', line: 'rgba(232,244,255,0.3)', chalk: false },
};

export const SET_BACKGROUND: Record<SetName, string> = { class: '#EFE7D9', study: '#E4EBEA', lab: '#26324A' };

function Classroom() {
  return (
    <G>
      <Rect x="0" y="0" width="360" height="223" fill="#EFE7D9" />
      <Rect x="0" y="0" width="360" height="6" fill="#E6DCCB" />
      <Rect x="0" y="176" width="360" height="47" fill="#DCCDB5" />
      <Rect x="0" y="174" width="360" height="3" fill="#CDBB9E" />
      {/* fenêtre */}
      <Rect x="236" y="14" width="86" height="52" rx="3" fill="#FBFAF6" />
      <Rect x="240" y="18" width="78" height="44" rx="1.5" fill="#CFE1EA" />
      <Path d="M240 50q20-10 38-4t40-6v22h-78z" fill="#B9D3C2" />
      <Circle cx="302" cy="30" r="6" fill="#F7D58B" />
      <Path d="M279 18v44M240 40h78" stroke="#FBFAF6" strokeWidth="2.4" />
      {/* horloge */}
      <Circle cx="210" cy="30" r="10" fill="#FBFAF6" stroke="#CDBB9E" strokeWidth="1.5" />
      <Path d="M210 30v-6M210 30l4 3" stroke="#16161C" strokeWidth="1.3" strokeLinecap="round" />
      {/* tableau + rebord */}
      <Rect x="12" y="16" width="160" height="128" rx="5" fill="#8A6A4A" />
      <Rect x="16" y="20" width="152" height="120" rx="3" fill="#22302B" />
      <Rect x="10" y="143" width="164" height="5" rx="2" fill="#7A5C3F" />
      <Rect x="30" y="140.5" width="14" height="3" rx="1.2" fill="#F4F1EA" />
      <Rect x="50" y="140.5" width="8" height="3" rx="1.2" fill="#F0532A" />
      {/* plante */}
      <Path d="M326 176l4-22h22l4 22z" fill="#F0532A" />
      <Path d="M341 154c-2-12-12-16-14-26 8 3 13 10 14 18 1-10 6-18 14-22-2 10-9 16-12 30z" fill="#5E8C6A" />
    </G>
  );
}

function Study() {
  const books = [
    ['#F0532A', 6, 22],
    ['#2F7F86', 5, 18],
    ['#E3A43B', 7, 24],
    ['#1E2433', 4, 20],
    ['#9B7BC8', 6, 21],
    ['#5E8C6A', 5, 23],
  ] as const;
  let bx = 252;
  return (
    <G>
      <Rect x="0" y="0" width="360" height="223" fill="#E4EBEA" />
      {/* parquet */}
      <Rect x="0" y="176" width="360" height="47" fill="#C9A47E" />
      <Path d="M0 192h360M0 208h360M60 176v16M150 192v16M240 176v16M320 192v16M100 208v15M200 208v15" stroke="#B48E68" strokeWidth="1" />
      <Rect x="0" y="174" width="360" height="3" fill="#B48E68" />
      {/* tableau blanc */}
      <Rect x="12" y="16" width="160" height="128" rx="4" fill="#B9C2C9" />
      <Rect x="15" y="19" width="154" height="122" rx="2.5" fill="#FBFCFC" />
      <Rect x="40" y="141" width="104" height="4" rx="2" fill="#9AA4AC" />
      <Rect x="54" y="138.5" width="12" height="3" rx="1.2" fill="#E0482A" />
      <Rect x="70" y="138.5" width="12" height="3" rx="1.2" fill="#2F7F86" />
      {/* étagère et livres */}
      <Rect x="244" y="22" width="100" height="4" rx="1" fill="#9B6B43" />
      <Rect x="244" y="62" width="100" height="4" rx="1" fill="#9B6B43" />
      {books.map(([c, w, h], i) => {
        const x = bx;
        bx += w + 2;
        return <Rect key={i} x={x} y={22 - h} width={w} height={h} rx="1" fill={c} />;
      })}
      <Rect x="300" y="44" width="22" height="18" rx="2" fill="#F7D58B" />
      <Path d="M252 62v-16h6v16M260 62v-12h5v12M268 62v-18h7v18" fill="#2F7F86" />
      <Circle cx="335" cy="54" r="7" fill="#5E8C6A" />
      <Rect x="331" y="54" width="8" height="8" rx="1.5" fill="#E0482A" />
      {/* lampe sur pied */}
      <Path d="M326 176v-74" stroke="#1E2433" strokeWidth="2" />
      <Path d="M312 104l14-14 14 14z" fill="#E3A43B" />
      <Ellipse cx="326" cy="176" rx="10" ry="2.5" fill="#1E2433" />
      {/* tableau en liège */}
      <Rect x="196" y="78" width="40" height="30" rx="2" fill="#D2A679" />
      <Rect x="201" y="83" width="12" height="10" fill="#FBFAF6" />
      <Rect x="217" y="86" width="13" height="11" fill="#F7D58B" />
      <Circle cx="207" cy="83" r="1.3" fill="#E0482A" />
      <Circle cx="223.5" cy="86" r="1.3" fill="#2F7F86" />
    </G>
  );
}

function Lab() {
  return (
    <G>
      <Rect x="0" y="0" width="360" height="223" fill="#26324A" />
      <Rect x="0" y="176" width="360" height="47" fill="#1B2438" />
      <Rect x="0" y="174" width="360" height="3" fill="#3A4A6A" />
      {/* grille au sol */}
      <Path d="M0 196h360M0 214h360M45 176l-20 47M135 176l-8 47M225 176l8 47M315 176l20 47" stroke="#2C3A58" strokeWidth="1" />
      {/* écran */}
      <Rect x="12" y="16" width="160" height="128" rx="6" fill="#0E1626" />
      <Rect x="16" y="20" width="152" height="120" rx="3.5" fill="#13284A" />
      <Path d="M16 40h152" stroke="#1D3A66" strokeWidth="0.6" />
      <Rect x="84" y="144" width="16" height="16" fill="#0E1626" />
      <Rect x="70" y="158" width="44" height="4" rx="2" fill="#0E1626" />
      {/* étagère de labo */}
      <Rect x="246" y="60" width="96" height="3" rx="1" fill="#4A5D82" />
      <Rect x="246" y="104" width="96" height="3" rx="1" fill="#4A5D82" />
      <Path d="M258 60v-14h6v14z" fill="#7FE3C4" opacity={0.85} />
      <Path d="M256 46h10" stroke="#B7C6E0" strokeWidth="1.4" />
      <Path d="M276 60l6-18h4l6 18z" fill="#F7A27F" opacity={0.9} />
      <Circle cx="310" cy="52" r="8" fill="#9B7BC8" opacity={0.85} />
      <Rect x="306" y="38" width="8" height="8" fill="#B7C6E0" />
      <Rect x="326" y="44" width="10" height="16" rx="2" fill="#F7D58B" opacity={0.9} />
      <Path d="M262 104v-18h8v18z" fill="#F0532A" opacity={0.8} />
      <Circle cx="292" cy="96" r="8" fill="#7FE3C4" opacity={0.7} />
      <Path d="M312 104l5-20h8l5 20z" fill="#B7C6E0" opacity={0.75} />
      {/* néon */}
      <Rect x="196" y="12" width="40" height="3" rx="1.5" fill="#7FE3C4" opacity={0.85} />
      <Rect x="196" y="15" width="40" height="10" fill="#7FE3C4" opacity={0.08} />
    </G>
  );
}

export function SetBackdrop({ set, width, height }: { set: SetName; width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${WORLD_W} ${WORLD_H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
      {set === 'class' ? <Classroom /> : set === 'study' ? <Study /> : <Lab />}
    </Svg>
  );
}
