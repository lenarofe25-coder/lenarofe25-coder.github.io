import React from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Text } from '@/components/Text';
import type { Scene } from '@/domain/video/script';
import { fonts } from '@/theme/tokens';
import { Character } from './Character';

/**
 * Plateau de la vidéo : salle de classe (mur, fenêtre, plante), tableau qui se remplit
 * au fil du dialogue, et les deux personnages. Palette fixe, indépendante du thème clair /
 * sombre, comme une illustration.
 */

export const STAGE_RATIO = 0.62;
const CHALK = '#F4F1EA';
const BOARD = '#22302B';

/** État du tableau au plan `index` : dernier titre, dernières lignes, propositions éventuelles. */
export function boardAt(scene: Scene, index: number) {
  let title = scene.title;
  const lines: { text: string; at: number }[] = [];
  for (let i = 0; i <= index && i < scene.shots.length; i += 1) {
    const s = scene.shots[i];
    if (s.boardTitle) title = s.boardTitle;
    if (s.boardLine) lines.push({ text: s.boardLine, at: i });
  }
  const shot = scene.shots[index];
  return { title, lines: lines.slice(-3), choices: shot?.boardChoices, answer: shot?.boardAnswer };
}

export function Stage({ scene, index, playing, width }: { scene: Scene; index: number; playing: boolean; width: number }) {
  const height = Math.round(width * STAGE_RATIO);
  const shot = scene.shots[Math.min(index, scene.shots.length - 1)];
  const board = boardAt(scene, index);
  const charHeight = height * 0.74;
  const k = width / 360;
  const fs = (n: number) => Math.max(9, n * k);

  return (
    <View style={{ width, height, overflow: 'hidden', borderRadius: 20, backgroundColor: '#EFE7D9' }} accessibilityRole="image" accessibilityLabel={`Scène : Nora et Sami au tableau. ${board.title}`}>
      <Svg width={width} height={height} viewBox="0 0 360 223" style={{ position: 'absolute' }}>
        {/* mur, plinthe, sol */}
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
        {/* tableau + rebord */}
        <Rect x="12" y="16" width="160" height="128" rx="5" fill="#8A6A4A" />
        <Rect x="16" y="20" width="152" height="120" rx="3" fill={BOARD} />
        <Rect x="10" y="143" width="164" height="5" rx="2" fill="#7A5C3F" />
        <Rect x="30" y="140.5" width="14" height="3" rx="1.2" fill={CHALK} />
        <Rect x="50" y="140.5" width="8" height="3" rx="1.2" fill="#F0532A" />
        {/* plante */}
        <Path d="M20 176l4-22h22l4 22z" fill="#F0532A" />
        <Path d="M35 154c-2-12-12-16-14-26 8 3 13 10 14 18 1-10 6-18 14-22-2 10-9 16-12 30z" fill="#5E8C6A" />
      </Svg>

      {/* contenu du tableau */}
      <View style={{ position: 'absolute', left: 22 * k, top: 26 * k, width: 140 * k, height: 108 * k, gap: 5 * k }}>
        <Text numberOfLines={2} style={{ fontFamily: fonts.display, color: CHALK, fontSize: fs(15), lineHeight: fs(17) }}>
          {board.title}
        </Text>
        <View style={{ height: 1, backgroundColor: CHALK, opacity: 0.35, width: '40%' }} />
        {board.choices ? (
          <View style={{ gap: 4 * k }}>
            {board.choices.map((c, i) => {
              const right = board.answer === i;
              return (
                <Animated.View key={`${index}-${i}`} entering={FadeInDown.delay(i * 140).duration(260)} style={{ flexDirection: 'row', gap: 5 * k, alignItems: 'center' }}>
                  <View style={{ width: fs(13), height: fs(13), borderRadius: 99, borderWidth: 1, borderColor: right ? '#F0532A' : CHALK, backgroundColor: right ? '#F0532A' : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontFamily: fonts.semibold, color: CHALK, fontSize: fs(7.5), lineHeight: fs(9) }}>{String.fromCharCode(65 + i)}</Text>
                  </View>
                  <Text numberOfLines={2} style={{ flex: 1, fontFamily: fonts.medium, color: CHALK, fontSize: fs(8.5), lineHeight: fs(11), opacity: board.answer === undefined || right ? 1 : 0.45 }}>
                    {c}
                  </Text>
                </Animated.View>
              );
            })}
          </View>
        ) : (
          board.lines.map((l) => (
            <Animated.View key={l.at} entering={FadeIn.duration(500)} style={{ flexDirection: 'row', gap: 4 * k }}>
              <Text style={{ color: '#F0532A', fontSize: fs(8.5), lineHeight: fs(11) }}>•</Text>
              <Text numberOfLines={3} style={{ flex: 1, fontFamily: fonts.regular, color: CHALK, fontSize: fs(8.5), lineHeight: fs(11), opacity: l.at === index ? 1 : 0.7 }}>
                {l.text}
              </Text>
            </Animated.View>
          ))
        )}
      </View>

      {/* personnages */}
      <View style={{ position: 'absolute', left: width * 0.46, bottom: 0 }}>
        <Character who="nora" seed={0} height={charHeight} pose={shot?.speaker === 'nora' ? shot.pose : shot?.otherPose ?? 'listen'} talking={playing && shot?.speaker === 'nora'} active={shot?.speaker === 'nora'} />
      </View>
      <View style={{ position: 'absolute', left: width * 0.71, bottom: 0 }}>
        <Character who="sami" seed={1} height={charHeight} pose={shot?.speaker === 'sami' ? shot.pose : shot?.otherPose ?? 'listen'} talking={playing && shot?.speaker === 'sami'} active={shot?.speaker === 'sami'} />
      </View>

      {shot?.boardAnswer !== undefined ? (
        <Animated.View entering={ZoomIn.duration(300)} style={{ position: 'absolute', right: 12 * k, top: 12 * k, backgroundColor: '#F0532A', borderRadius: 99, paddingHorizontal: 10 * k, paddingVertical: 4 * k }}>
          <Text style={{ fontFamily: fonts.semibold, color: '#FFFFFF', fontSize: fs(9) }}>Réponse</Text>
        </Animated.View>
      ) : null}
    </View>
  );
}
