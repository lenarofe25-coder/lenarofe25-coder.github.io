import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const PATH = 'M24 300 C 90 300, 70 210, 140 205 S 210 260, 250 190 S 230 95, 300 90 S 352 40, 336 24';
const LENGTH = 560; // longueur approximative du tracé, suffisante pour l'animation

const NODES: { x: number; y: number; stage: 'mastered' | 'consolidating' | 'learning' | 'new' }[] = [
  { x: 24, y: 300, stage: 'mastered' },
  { x: 140, y: 205, stage: 'mastered' },
  { x: 250, y: 190, stage: 'consolidating' },
  { x: 300, y: 90, stage: 'learning' },
];

/**
 * Illustration de marque : le parcours d'apprentissage se dessine, les notions s'allument une à une,
 * l'objectif (point vermillon) apparaît en dernier.
 */
export function PathIllustration({ width = 340 }: { width?: number }) {
  const { colors } = useTheme();
  const draw = useSharedValue(0);
  useEffect(() => {
    draw.value = withDelay(200, withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.cubic) }));
  }, [draw]);
  const pathProps = useAnimatedProps(() => ({ strokeDashoffset: LENGTH * (1 - draw.value) }));
  const goalProps = useAnimatedProps(() => ({ r: draw.value > 0.95 ? 11 * ((draw.value - 0.95) / 0.05) : 0 }));
  const stageColor = {
    mastered: colors.stageMastered,
    consolidating: colors.stageConsolidating,
    learning: colors.stageLearning,
    new: colors.stageNew,
  };
  return (
    <View style={{ width, aspectRatio: 360 / 330 }} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 360 330">
        {/* trame de fond : lignes de cahier très discrètes */}
        <G opacity={0.5}>
          {[60, 120, 180, 240, 300].map((y) => (
            <Path key={y} d={`M0 ${y} H360`} stroke={colors.line} strokeWidth={1} />
          ))}
        </G>
        <Path d={PATH} stroke={colors.line} strokeWidth={14} strokeLinecap="round" fill="none" />
        <AnimatedPath
          d={PATH}
          stroke={colors.ink}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeDasharray={`${LENGTH} ${LENGTH}`}
          animatedProps={pathProps}
          fill="none"
        />
        {NODES.map((n, i) => (
          <Node key={i} x={n.x} y={n.y} color={stageColor[n.stage]} bg={colors.bg} progress={draw} at={i / NODES.length} />
        ))}
        <AnimatedCircle cx={336} cy={24} fill={colors.accent} animatedProps={goalProps} />
      </Svg>
    </View>
  );
}

function Node({
  x,
  y,
  color,
  bg,
  progress,
  at,
}: {
  x: number;
  y: number;
  color: string;
  bg: string;
  progress: { value: number };
  at: number;
}) {
  const props = useAnimatedProps(() => {
    const t = Math.min(1, Math.max(0, (progress.value - at) / 0.12));
    return { r: 9 * t };
  });
  return <AnimatedCircle cx={x} cy={y} fill={color} stroke={bg} strokeWidth={4} animatedProps={props} />;
}
