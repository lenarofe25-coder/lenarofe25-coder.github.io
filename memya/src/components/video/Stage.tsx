import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInLeft,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import { Text } from '@/components/Text';
import { SEGMENT_LABEL, type Camera, type Scene, type SetName, type Shot } from '@/domain/video/script';
import { fonts } from '@/theme/tokens';
import { Character, type Gaze, type LipSync } from './Character';
import { GraphicView } from './Graphic';
import { SET_BACKGROUND, SetBackdrop, SURFACE_PALETTE, WORLD_H, WORLD_W } from './Sets';

/**
 * Plateau de la vidéo : décor, surface qui se remplit (schémas), deux personnages et une caméra
 * qui cadre le tableau, un personnage ou les deux. Le décor est rendu à la taille du zoom
 * maximal puis réduit : les gros plans restent nets, sans pixels agrandis.
 */

export const STAGE_RATIO = WORLD_H / WORLD_W;
const MAX_ZOOM = 1.7;
const CHAR_H = 165; // hauteur des personnages, en unités
const SAMI_X = 256;
const noraX = (atBoard: boolean) => (atBoard ? 142 : 176);

function focus(camera: Camera, atBoard: boolean): { z: number; x: number; y: number } {
  const nx = noraX(atBoard) + 52;
  const sx = SAMI_X + 52;
  switch (camera) {
    case 'board':
      return { z: 1.5, x: 96, y: 82 };
    case 'nora':
      return { z: 1.6, x: nx, y: 112 };
    case 'sami':
      return { z: 1.6, x: sx, y: 112 };
    case 'duo':
      return { z: 1.25, x: (nx + sx) / 2, y: 122 };
    default:
      return { z: 1, x: WORLD_W / 2, y: WORLD_H / 2 };
  }
}

function gazeFor(shot: Shot, who: 'nora' | 'sami'): Gaze {
  if (shot.interactive) return 'viewer';
  const speaking = shot.speaker === who;
  if (who === 'nora' && speaking && shot.atBoard) return 'board';
  if (!speaking && shot.camera === 'board' && shot.atBoard) return 'board';
  if (speaking && shot.camera === 'wide' && shot.segment === 'intro') return 'viewer';
  return 'other';
}

/** Bandeau de rubrique (« Définition », « Exemple »…), affiché quelques secondes à chaque changement. */
function SegmentTag({ label, k }: { label: string; k: number }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 2200);
    return () => clearTimeout(t);
  }, [label]);
  if (!visible) return null;
  return (
    <Animated.View
      entering={FadeInLeft.duration(350)}
      exiting={FadeOut.duration(300)}
      style={{ position: 'absolute', left: 10 * k, bottom: 10 * k, flexDirection: 'row', alignItems: 'center', gap: 5 * k, backgroundColor: 'rgba(22,22,28,0.82)', paddingHorizontal: 8 * k, paddingVertical: 4 * k, borderRadius: 99 }}
    >
      <View style={{ width: 5 * k, height: 5 * k, borderRadius: 99, backgroundColor: '#F0532A' }} />
      <Text style={{ fontFamily: fonts.semibold, color: '#FFFFFF', fontSize: Math.max(10, 8.5 * k), letterSpacing: 0.3 }}>{label}</Text>
    </Animated.View>
  );
}

export function Stage({
  scene,
  index,
  playing,
  width,
  lips,
  picked,
  shotMs,
}: {
  scene: Pick<Scene, 'shots'>;
  index: number;
  playing: boolean;
  width: number;
  /** Bouche du personnage qui parle, pilotée par la voix. */
  lips?: LipSync | null;
  picked?: number | null;
  /** Durée prévue du plan, pour caler l'écriture au tableau. */
  shotMs: number;
}) {
  const height = Math.round(width * STAGE_RATIO);
  const shot = scene.shots[Math.min(index, scene.shots.length - 1)];
  const W = width * MAX_ZOOM;
  const H = W * STAGE_RATIO;
  const k = W / WORLD_W; // pixels par unité dans le monde (avant réduction)
  const screenK = width / WORLD_W;

  // Changement de décor : un volet passe, le décor change à mi-course.
  const [set, setSet] = useState<SetName>(shot.set);
  const wipe = useSharedValue(1);
  const previousSet = useRef(shot.set);
  useEffect(() => {
    if (shot.set === previousSet.current) return;
    previousSet.current = shot.set;
    wipe.value = 0;
    wipe.value = withTiming(1, { duration: 760, easing: Easing.inOut(Easing.cubic) });
    const t = setTimeout(() => setSet(shot.set), 330);
    return () => clearTimeout(t);
  }, [shot.set, wipe]);

  // Caméra.
  const target = focus(shot.camera, shot.atBoard);
  const cz = useSharedValue(target.z);
  const cx = useSharedValue(target.x);
  const cy = useSharedValue(target.y);
  useEffect(() => {
    const cfg = { duration: 750, easing: Easing.inOut(Easing.cubic) };
    cz.value = withTiming(target.z, cfg);
    cx.value = withTiming(target.x, cfg);
    cy.value = withTiming(target.y, cfg);
  }, [target.z, target.x, target.y, cz, cx, cy]);
  const worldStyle = useAnimatedStyle(() => {
    const scale = cz.value / MAX_ZOOM;
    const tx = Math.min(0, Math.max(width - scale * W, width / 2 - scale * cx.value * k));
    const ty = Math.min(0, Math.max(height - scale * H, height / 2 - scale * cy.value * k));
    return { transform: [{ translateX: tx }, { translateY: ty }, { scale }] };
  });

  // Nora se déplace jusqu'au tableau, avec un petit rebond de marche.
  const nx = useSharedValue(noraX(shot.atBoard));
  const hop = useSharedValue(0);
  useEffect(() => {
    const to = noraX(shot.atBoard);
    if (Math.abs(nx.value - to) < 1) return;
    nx.value = withTiming(to, { duration: 650, easing: Easing.inOut(Easing.quad) });
    hop.value = withSequence(
      withTiming(1, { duration: 160 }),
      withTiming(0, { duration: 160 }),
      withTiming(1, { duration: 160 }),
      withTiming(0, { duration: 170 }),
    );
  }, [shot.atBoard, nx, hop]);
  const noraStyle = useAnimatedStyle(() => ({ transform: [{ translateX: nx.value * k }, { translateY: -hop.value * 3 * k }] }));

  const wipeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(wipe.value, [0, 1], [-width * 1.3, width * 1.3]) }, { skewX: '-12deg' }],
    opacity: wipe.value < 1 ? 1 : 0,
  }));

  const palette = SURFACE_PALETTE[set];
  const g = shot.graphic;
  // Une même liste garde sa clé d'un plan à l'autre : seuls les nouveaux éléments s'animent.
  const graphicKey = g.type === 'bullets' || g.type === 'steps' ? `${g.type}-${g.items.join('|')}` : g.type === 'question' ? `q-${g.prompt}-${g.reveal}` : `${index}-${g.type}`;
  const segmentStart = index === 0 || scene.shots[index - 1]?.segment !== shot.segment;
  const charH = CHAR_H * k;

  return (
    <View
      style={{ width, height, overflow: 'hidden', borderRadius: 20, backgroundColor: SET_BACKGROUND[set] }}
      accessibilityRole="image"
      accessibilityLabel={`Scène animée : Nora et Sami. ${SEGMENT_LABEL[shot.segment]}.`}
    >
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0% 0%' }, worldStyle]}>
        <Animated.View key={set} entering={FadeIn.duration(250)} style={{ position: 'absolute', inset: 0 }}>
          <SetBackdrop set={set} width={W} height={H} />
        </Animated.View>
        <GraphicView key={graphicKey} graphic={g} palette={palette} k={k} run={playing} durationMs={shotMs} picked={picked} />
        <Animated.View style={[{ position: 'absolute', left: 0, top: H - charH }, noraStyle]}>
          <Character
            who="nora"
            seed={0}
            height={charH}
            pose={shot.speaker === 'nora' ? shot.pose : shot.otherPose}
            expression={shot.speaker === 'nora' ? shot.expression : shot.otherExpression}
            gaze={gazeFor(shot, 'nora')}
            talking={playing && shot.speaker === 'nora'}
            lips={shot.speaker === 'nora' ? lips : null}
            active={shot.speaker === 'nora'}
          />
        </Animated.View>
        <View style={{ position: 'absolute', left: SAMI_X * k, top: H - charH }}>
          <Character
            who="sami"
            seed={1}
            height={charH}
            pose={shot.speaker === 'sami' ? shot.pose : shot.otherPose}
            expression={shot.speaker === 'sami' ? shot.expression : shot.otherExpression}
            gaze={gazeFor(shot, 'sami')}
            talking={playing && shot.speaker === 'sami'}
            lips={shot.speaker === 'sami' ? lips : null}
            active={shot.speaker === 'sami'}
          />
        </View>
      </Animated.View>

      {/* mots-clés à l'écran */}
      <View style={{ position: 'absolute', right: 10 * screenK, top: 10 * screenK, alignItems: 'flex-end', gap: 4 * screenK }} pointerEvents="none">
        {shot.stickers.map((s, i) => (
          <Animated.View
            key={`${index}-${s}`}
            entering={ZoomIn.delay(300 + i * 200).springify().damping(12)}
            style={{ backgroundColor: '#F0532A', borderRadius: 99, paddingHorizontal: 9 * screenK, paddingVertical: 3.5 * screenK, transform: [{ rotate: i % 2 ? '2deg' : '-3deg' }] }}
          >
            <Text style={{ fontFamily: fonts.semibold, color: '#FFFFFF', fontSize: Math.max(10, 9 * screenK) }}>{s}</Text>
          </Animated.View>
        ))}
      </View>

      {segmentStart ? <SegmentTag key={`${index}-${shot.segment}`} label={SEGMENT_LABEL[shot.segment]} k={screenK} /> : null}

      {/* volet de transition entre décors */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: -20, bottom: -20, left: 0, width: width * 0.9, flexDirection: 'row' }, wipeStyle]}>
        <View style={{ flex: 1, backgroundColor: '#F0532A' }} />
        <View style={{ flex: 3, backgroundColor: '#16161C' }} />
        <View style={{ flex: 1, backgroundColor: '#F4F1EA' }} />
      </Animated.View>
    </View>
  );
}
