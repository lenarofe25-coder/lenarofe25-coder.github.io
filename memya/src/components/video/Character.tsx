import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

import type { Pose, Speaker } from '@/domain/video/script';

/**
 * Personnages récurrents des vidéos Memya, dessinés en SVG et animés par parties :
 * respiration, clignement des yeux, bouche qui parle, tête qui hoche, bras qui montre.
 * Grille de conception : 100 × 160 unités (buste coupé à mi-cuisse).
 */

type Look = {
  skin: string;
  skinShade: string;
  hair: string;
  top: string;
  topShade: string;
  detail: string;
};

export const LOOKS: Record<Speaker, Look> = {
  // Nora : la mentore. Carré court, lunettes rondes, pull moutarde.
  nora: { skin: '#F1C7A3', skinShade: '#DDA880', hair: '#24232B', top: '#E3A43B', topShade: '#C98A24', detail: '#FBFAF6' },
  // Sami : l'étudiant. Cheveux bouclés, sweat à capuche bleu canard.
  sami: { skin: '#B97E55', skinShade: '#9C643F', hair: '#2E211A', top: '#2F7F86', topShade: '#24666C', detail: '#F4F1EA' },
};

export const NAMES: Record<Speaker, string> = { nora: 'Nora', sami: 'Sami' };

const INK = '#16161C';

/** Angle du bras animé (0 = le long du corps, sens horaire = vers la gauche de l'écran). */
const ARM_ANGLE: Record<Pose, number> = { listen: 6, talk: 24, point: 128, think: 150, cheer: 168 };
const HEAD_TILT: Record<Pose, number> = { listen: 4, talk: 0, point: -3, think: -9, cheer: 2 };

function Head({ who, look }: { who: Speaker; look: Look }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 56 72">
      {who === 'nora' ? (
        <>
          {/* carré : masse arrière */}
          <Path d="M5 34C4 14 14 4 28 4s24 10 23 30l1 22c-4 3-9 3-12 1H16c-3 2-8 2-12-1z" fill={look.hair} />
          <Ellipse cx="6.5" cy="41" rx="3.5" ry="5" fill={look.skinShade} />
          <Ellipse cx="49.5" cy="41" rx="3.5" ry="5" fill={look.skinShade} />
          <Ellipse cx="28" cy="40" rx="20" ry="24" fill={look.skin} />
          {/* frange */}
          <Path d="M8 32c2-15 11-22 21-22 10 0 18 6 20 20-7-1-14-5-17-11-4 7-13 12-24 13z" fill={look.hair} />
          <Circle cx="48.5" cy="49" r="1.6" fill="#F0532A" />
        </>
      ) : (
        <>
          <Ellipse cx="6.5" cy="42" rx="3.5" ry="5" fill={look.skinShade} />
          <Ellipse cx="49.5" cy="42" rx="3.5" ry="5" fill={look.skinShade} />
          <Ellipse cx="28" cy="41" rx="20" ry="24" fill={look.skin} />
          {/* boucles */}
          {[
            [10, 22, 7],
            [18, 14, 8],
            [29, 11, 8.5],
            [40, 14, 8],
            [47, 23, 6.5],
            [14, 28, 5],
            [42, 27, 5],
            [24, 19, 6],
            [34, 19, 6],
          ].map(([cx, cy, r], i) => (
            <Circle key={i} cx={cx} cy={cy} r={r} fill={look.hair} />
          ))}
        </>
      )}
      {/* sourcils */}
      <Path d="M15 33.5q4.5-2.6 9 0M32 33.5q4.5-2.6 9 0" stroke={look.hair} strokeWidth="1.8" strokeLinecap="round" fill="none" />
      {/* nez */}
      <Path d="M28 42.5q-1.6 4 .6 5" stroke={look.skinShade} strokeWidth="1.6" strokeLinecap="round" fill="none" />
      {/* joues */}
      <Ellipse cx="15.5" cy="49" rx="3.6" ry="2.2" fill="#F0532A" opacity={0.16} />
      <Ellipse cx="40.5" cy="49" rx="3.6" ry="2.2" fill="#F0532A" opacity={0.16} />
      {who === 'nora' ? (
        <Path d="M13 40a6.4 6.4 0 1 0 12.8 0a6.4 6.4 0 1 0-12.8 0M30.2 40a6.4 6.4 0 1 0 12.8 0a6.4 6.4 0 1 0-12.8 0M25.8 40h4.4" stroke={INK} strokeWidth="1.4" fill="none" />
      ) : null}
    </Svg>
  );
}

function Torso({ who, look }: { who: Speaker; look: Look }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 160">
      <Rect x="43" y="74" width="14" height="20" rx="5" fill={look.skinShade} />
      {who === 'sami' ? <Path d="M28 94c4-10 14-15 22-15s18 5 22 15c-8 5-36 5-44 0z" fill={look.topShade} /> : null}
      <Path d="M14 160l4-50c2-15 14-23 32-23s30 8 32 23l4 50z" fill={look.top} />
      {who === 'nora' ? (
        <Path d="M40 88l10 12 10-12-4-2-6 6-6-6z" fill={look.detail} />
      ) : (
        <>
          <Path d="M44 92v20M56 92v20" stroke={look.detail} strokeWidth="1.6" strokeLinecap="round" />
          <Path d="M34 132h32v14H34z" fill={look.topShade} opacity={0.55} />
        </>
      )}
      {/* bras immobile (côté droit de l'écran) */}
      <Path d="M76 102c7 8 9 26 7 46h-10c1-16 0-30-5-40z" fill={look.topShade} />
      <Circle cx="78" cy="150" r="6.5" fill={look.skin} />
    </Svg>
  );
}

export function Character({
  who,
  pose,
  talking,
  height,
  active,
  seed = 0,
}: {
  who: Speaker;
  pose: Pose;
  talking: boolean;
  height: number;
  active: boolean;
  seed?: number;
}) {
  const look = LOOKS[who];
  const s = height / 160;
  const u = (n: number) => n * s;

  const breath = useSharedValue(0);
  const blink = useSharedValue(1);
  const mouth = useSharedValue(0);
  const nod = useSharedValue(0);
  const arm = useSharedValue(ARM_ANGLE[pose]);
  const gesture = useSharedValue(0);
  const tilt = useSharedValue(HEAD_TILT[pose]);

  useEffect(() => {
    breath.value = withRepeat(withTiming(1, { duration: 1900 + seed * 170, easing: Easing.inOut(Easing.sin) }), -1, true);
    blink.value = withRepeat(
      withSequence(withDelay(2600 + seed * 900, withTiming(0.08, { duration: 70 })), withTiming(1, { duration: 110 })),
      -1,
      false,
    );
    return () => {
      cancelAnimation(breath);
      cancelAnimation(blink);
    };
  }, [breath, blink, seed]);

  useEffect(() => {
    arm.value = withSpring(ARM_ANGLE[pose], { damping: 14, stiffness: 120 });
    tilt.value = withSpring(HEAD_TILT[pose], { damping: 16, stiffness: 110 });
  }, [pose, arm, tilt]);

  useEffect(() => {
    if (talking) {
      // Ouverture de bouche irrégulière : syllabes de durées variées.
      mouth.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 110 }),
          withTiming(0.35, { duration: 90 }),
          withTiming(0.85, { duration: 130 }),
          withTiming(0.15, { duration: 120 }),
          withTiming(0.7, { duration: 100 }),
          withTiming(0.25, { duration: 150 }),
        ),
        -1,
        false,
      );
      nod.value = withRepeat(withTiming(1, { duration: 820, easing: Easing.inOut(Easing.sin) }), -1, true);
      gesture.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), -1, true);
    } else {
      cancelAnimation(mouth);
      cancelAnimation(nod);
      cancelAnimation(gesture);
      mouth.value = withTiming(0, { duration: 120 });
      nod.value = withTiming(0.5, { duration: 300 });
      gesture.value = withTiming(0, { duration: 300 });
    }
  }, [talking, mouth, nod, gesture]);

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -breath.value * u(1.4) }, { scale: active ? 1 : 0.985 }],
  }));
  const headStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${tilt.value + (nod.value - 0.5) * 4}deg` }, { translateY: (nod.value - 0.5) * u(1.2) }],
  }));
  const eyesStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.value }] }));
  const mouthOpenStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0.12, mouth.value) }], opacity: mouth.value > 0.05 ? 1 : 0 }));
  const smileStyle = useAnimatedStyle(() => ({ opacity: mouth.value > 0.05 ? 0 : 1 }));
  const armStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${arm.value + (pose === 'talk' ? gesture.value * 16 : pose === 'point' ? gesture.value * 5 : 0)}deg` }],
  }));

  // Tête : boîte 56 × 72 posée en (22, 10).
  const head = { left: u(22), top: u(10), width: u(56), height: u(72) };
  const hu = (n: number) => (n / 56) * head.width;

  return (
    <Animated.View style={[{ width: u(100), height }, bodyStyle]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* bras animé, derrière le torse à l'épaule gauche de l'écran */}
      <Animated.View style={[{ position: 'absolute', left: u(15), top: u(96), width: u(16), height: u(58), transformOrigin: '50% 6%' }, armStyle]}>
        <Svg width="100%" height="100%" viewBox="0 0 16 58">
          <Rect x="1.5" y="0" width="13" height="46" rx="6.5" fill={look.topShade} />
          <Circle cx="8" cy="50" r="6.5" fill={look.skin} />
        </Svg>
      </Animated.View>
      <View style={{ position: 'absolute', inset: 0 }}>
        <Torso who={who} look={look} />
      </View>
      <Animated.View style={[{ position: 'absolute', ...head, transformOrigin: '50% 95%' }, headStyle]}>
        <Head who={who} look={look} />
        {/* yeux (clignement) */}
        <Animated.View style={[{ position: 'absolute', left: hu(14), top: hu(36.5), width: hu(28), height: hu(7) }, eyesStyle]}>
          <Svg width="100%" height="100%" viewBox="0 0 28 7">
            <Ellipse cx="5.5" cy="3.5" rx="2.4" ry="2.9" fill={INK} />
            <Ellipse cx="22.5" cy="3.5" rx="2.4" ry="2.9" fill={INK} />
            <Circle cx="6.3" cy="2.6" r="0.8" fill="#FFFFFF" />
            <Circle cx="23.3" cy="2.6" r="0.8" fill="#FFFFFF" />
          </Svg>
        </Animated.View>
        {/* bouche : sourire au repos, ouverte quand le personnage parle */}
        <Animated.View style={[{ position: 'absolute', left: hu(21), top: hu(52), width: hu(14), height: hu(6) }, smileStyle]}>
          <Svg width="100%" height="100%" viewBox="0 0 14 6">
            <Path d="M2 1.5q5 4.5 10 0" stroke={INK} strokeWidth="1.6" strokeLinecap="round" fill="none" />
          </Svg>
        </Animated.View>
        <Animated.View style={[{ position: 'absolute', left: hu(22.5), top: hu(51), width: hu(11), height: hu(8) }, mouthOpenStyle]}>
          <Svg width="100%" height="100%" viewBox="0 0 11 8">
            <Ellipse cx="5.5" cy="4" rx="5" ry="3.8" fill="#5A2230" />
            <Ellipse cx="5.5" cy="6" rx="3" ry="1.6" fill="#E46A6A" />
          </Svg>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}
