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
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

import type { Expression, Pose, Speaker } from '@/domain/video/script';

/**
 * Personnages récurrents des vidéos Memya, dessinés en SVG et animés par parties :
 * respiration, clignements, regard, sourcils et bouche expressifs, bouche synchronisée sur la
 * voix (formes ouverte, étirée, arrondie), tête qui hoche, deux bras articulés.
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

/** Angles des bras (0 = le long du corps). Bras gauche de l'écran : sens horaire vers l'extérieur. */
const ARM_LEFT: Record<Pose, number> = { listen: 6, talk: 24, point: 128, think: 150, cheer: 168, explain: 62, wave: 8 };
/** Bras droit de l'écran : sens antihoraire vers l'extérieur. */
const ARM_RIGHT: Record<Pose, number> = { listen: -6, talk: -14, point: -10, think: -8, cheer: -165, explain: -58, wave: -150 };
const HEAD_TILT: Record<Pose, number> = { listen: 4, talk: 0, point: -3, think: -9, cheer: 2, explain: 1, wave: 5 };

/** Sourcils : décalage vertical (unités de tête) et rotation, gauche puis droite. */
const BROWS: Record<Expression, [number, number, number, number]> = {
  neutral: [0, 0, 0, 0],
  happy: [-1.2, -4, -1.2, 4],
  surprised: [-3.4, -3, -3.4, 3],
  thinking: [-2.8, -10, 0.6, 8],
  concerned: [-1, 14, -1, -14],
};

export type Gaze = 'other' | 'board' | 'viewer';

export type LipSync = { open: SharedValue<number>; round: SharedValue<number> };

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
    </Svg>
  );
}

export function Character({
  who,
  pose,
  expression = 'neutral',
  gaze = 'other',
  talking,
  lips,
  height,
  active,
  seed = 0,
}: {
  who: Speaker;
  pose: Pose;
  expression?: Expression;
  gaze?: Gaze;
  talking: boolean;
  /** Forme de bouche pilotée par la voix ; sans elle, la bouche « babille » pendant la réplique. */
  lips?: LipSync | null;
  height: number;
  active: boolean;
  seed?: number;
}) {
  const look = LOOKS[who];
  const s = height / 160;
  // Appelée aussi dans les styles animés (fil UI) : doit être un worklet, sinon l'app plante sur iOS/Android.
  const u = (n: number) => {
    'worklet';
    return n * s;
  };

  const breath = useSharedValue(0);
  const blink = useSharedValue(1);
  const babble = useSharedValue(0);
  const nod = useSharedValue(0.5);
  const armL = useSharedValue(ARM_LEFT[pose]);
  const armR = useSharedValue(ARM_RIGHT[pose]);
  const gesture = useSharedValue(0);
  const wave = useSharedValue(0);
  const tilt = useSharedValue(HEAD_TILT[pose]);
  const look_ = useSharedValue(0);
  const brows = useSharedValue<[number, number, number, number]>(BROWS[expression]);
  const zero = useSharedValue(0);
  const open = lips?.open ?? zero;
  const round = lips?.round ?? zero;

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
    armL.value = withSpring(ARM_LEFT[pose], { damping: 14, stiffness: 120 });
    armR.value = withSpring(ARM_RIGHT[pose], { damping: 14, stiffness: 120 });
    tilt.value = withSpring(HEAD_TILT[pose], { damping: 16, stiffness: 110 });
    if (pose === 'wave') {
      wave.value = withRepeat(withSequence(withTiming(1, { duration: 260 }), withTiming(-1, { duration: 260 })), 4, true, () => {
        wave.value = withTiming(0, { duration: 200 });
      });
    } else {
      cancelAnimation(wave);
      wave.value = withTiming(0, { duration: 200 });
    }
  }, [pose, armL, armR, tilt, wave]);

  useEffect(() => {
    brows.value = withTiming(BROWS[expression], { duration: 260 });
  }, [expression, brows]);

  useEffect(() => {
    // Nora est à gauche de Sami : « regarder l'autre » va vers la droite pour elle, vers la gauche pour lui.
    const target = gaze === 'viewer' ? 0 : gaze === 'board' ? -1 : who === 'nora' ? 1 : -1;
    look_.value = withTiming(target, { duration: 320 });
  }, [gaze, who, look_]);

  useEffect(() => {
    if (talking) {
      if (!lips) {
        babble.value = withRepeat(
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
      }
      nod.value = withRepeat(withTiming(1, { duration: 820, easing: Easing.inOut(Easing.sin) }), -1, true);
      gesture.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), -1, true);
    } else {
      cancelAnimation(babble);
      cancelAnimation(nod);
      cancelAnimation(gesture);
      babble.value = withTiming(0, { duration: 120 });
      nod.value = withTiming(0.5, { duration: 300 });
      gesture.value = withTiming(0, { duration: 300 });
    }
  }, [talking, lips, babble, nod, gesture]);

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -breath.value * u(1.4) }, { scale: active ? 1 : 0.985 }],
  }));
  const headStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${tilt.value + (nod.value - 0.5) * 4}deg` }, { translateY: (nod.value - 0.5) * u(1.2) }],
  }));
  const eyesStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.value * (expression === 'surprised' ? 1.18 : 1) }] }));
  const pupilsStyle = useAnimatedStyle(() => ({ transform: [{ translateX: look_.value * u(1.1) }] }));
  const browLStyle = useAnimatedStyle(() => ({ transform: [{ translateY: brows.value[0] * u(0.8) }, { rotate: `${brows.value[1]}deg` }] }));
  const browRStyle = useAnimatedStyle(() => ({ transform: [{ translateY: brows.value[2] * u(0.8) }, { rotate: `${brows.value[3]}deg` }] }));
  const mouthOpenStyle = useAnimatedStyle(() => {
    const o = talking ? (lips ? open.value : babble.value) : 0;
    const r = lips ? round.value : 0;
    return { transform: [{ scaleY: Math.max(0.12, o) }, { scaleX: 1 - r * 0.32 }], opacity: o > 0.06 ? 1 : 0 };
  });
  const restMouthStyle = useAnimatedStyle(() => {
    const o = talking ? (lips ? open.value : babble.value) : 0;
    return { opacity: o > 0.06 ? 0 : 1 };
  });
  const armLStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${armL.value + (pose === 'talk' || pose === 'explain' ? gesture.value * 14 : pose === 'point' ? gesture.value * 5 : 0)}deg` }],
  }));
  const armRStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${armR.value + wave.value * 16 - (pose === 'explain' ? gesture.value * 10 : 0)}deg` }],
  }));

  // Tête : boîte 56 × 72 posée en (22, 10).
  const head = { left: u(22), top: u(10), width: u(56), height: u(72) };
  const hu = (n: number) => (n / 56) * head.width;
  const happyEyes = expression === 'happy';

  const arm = (side: 'L' | 'R') => (
    <Animated.View
      style={[
        { position: 'absolute', left: side === 'L' ? u(15) : u(69), top: u(96), width: u(16), height: u(58), transformOrigin: '50% 6%' },
        side === 'L' ? armLStyle : armRStyle,
      ]}
    >
      <Svg width="100%" height="100%" viewBox="0 0 16 58">
        <Rect x="1.5" y="0" width="13" height="46" rx="6.5" fill={look.topShade} />
        <Circle cx="8" cy="50" r="6.5" fill={look.skin} />
      </Svg>
    </Animated.View>
  );

  return (
    <Animated.View style={[{ width: u(100), height }, bodyStyle]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {arm('L')}
      {arm('R')}
      <View style={{ position: 'absolute', inset: 0 }}>
        <Torso who={who} look={look} />
      </View>
      <Animated.View style={[{ position: 'absolute', ...head, transformOrigin: '50% 95%' }, headStyle]}>
        <Head who={who} look={look} />
        {/* sourcils */}
        <Animated.View style={[{ position: 'absolute', left: hu(14.5), top: hu(31), width: hu(10), height: hu(4), transformOrigin: '50% 50%' }, browLStyle]}>
          <Svg width="100%" height="100%" viewBox="0 0 10 4">
            <Path d="M.8 3q4.2-2.8 8.4 0" stroke={look.hair} strokeWidth="1.8" strokeLinecap="round" fill="none" />
          </Svg>
        </Animated.View>
        <Animated.View style={[{ position: 'absolute', left: hu(31.5), top: hu(31), width: hu(10), height: hu(4), transformOrigin: '50% 50%' }, browRStyle]}>
          <Svg width="100%" height="100%" viewBox="0 0 10 4">
            <Path d="M.8 3q4.2-2.8 8.4 0" stroke={look.hair} strokeWidth="1.8" strokeLinecap="round" fill="none" />
          </Svg>
        </Animated.View>
        {/* yeux : clignement, regard, yeux rieurs */}
        {happyEyes ? (
          <View style={{ position: 'absolute', left: hu(14), top: hu(36.5), width: hu(28), height: hu(7) }}>
            <Svg width="100%" height="100%" viewBox="0 0 28 7">
              <Path d="M2.6 4.6q2.9-3.6 5.8 0M19.6 4.6q2.9-3.6 5.8 0" stroke={INK} strokeWidth="1.7" strokeLinecap="round" fill="none" />
            </Svg>
          </View>
        ) : (
          <Animated.View style={[{ position: 'absolute', left: hu(14), top: hu(36.5), width: hu(28), height: hu(7) }, eyesStyle]}>
            <Animated.View style={[{ width: '100%', height: '100%' }, pupilsStyle]}>
              <Svg width="100%" height="100%" viewBox="0 0 28 7">
                <Ellipse cx="5.5" cy="3.5" rx="2.4" ry="2.9" fill={INK} />
                <Ellipse cx="22.5" cy="3.5" rx="2.4" ry="2.9" fill={INK} />
                <Circle cx="6.3" cy="2.6" r="0.8" fill="#FFFFFF" />
                <Circle cx="23.3" cy="2.6" r="0.8" fill="#FFFFFF" />
              </Svg>
            </Animated.View>
          </Animated.View>
        )}
        {/* bouche au repos, selon l'expression */}
        <Animated.View style={[{ position: 'absolute', left: hu(20), top: hu(51), width: hu(16), height: hu(7) }, restMouthStyle]}>
          <Svg width="100%" height="100%" viewBox="0 0 16 7">
            {expression === 'surprised' ? (
              <Ellipse cx="8" cy="3.6" rx="2.2" ry="2.6" fill="#5A2230" />
            ) : expression === 'concerned' ? (
              <Path d="M4 4.6q4-2.6 8 0" stroke={INK} strokeWidth="1.6" strokeLinecap="round" fill="none" />
            ) : expression === 'thinking' ? (
              <Path d="M4.5 3.8l7-1.2" stroke={INK} strokeWidth="1.6" strokeLinecap="round" fill="none" />
            ) : expression === 'happy' ? (
              <Path d="M2.5 1.8q5.5 6 11 0z" fill="#5A2230" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
            ) : (
              <Path d="M3 2q5 4.5 10 0" stroke={INK} strokeWidth="1.6" strokeLinecap="round" fill="none" />
            )}
          </Svg>
        </Animated.View>
        {/* bouche qui parle : ouverture et arrondi suivent les syllabes */}
        <Animated.View style={[{ position: 'absolute', left: hu(22.5), top: hu(51), width: hu(11), height: hu(8) }, mouthOpenStyle]}>
          <Svg width="100%" height="100%" viewBox="0 0 11 8">
            <Ellipse cx="5.5" cy="4" rx="5" ry="3.8" fill="#5A2230" />
            <Ellipse cx="5.5" cy="6" rx="3" ry="1.6" fill="#E46A6A" />
            <Rect x="2.2" y="0.4" width="6.6" height="1.5" rx="0.7" fill="#FBFAF6" />
          </Svg>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}
