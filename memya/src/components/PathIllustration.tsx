import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Illustration de marque, déclinée du signe MEMYA : une suite d'arches de plus en plus hautes.
 * Chaque arche est un retour sur la notion ; la mémoire monte à chaque passage.
 */
const BASE = 296;
const WIDTH = 74;
const HEIGHTS = [46, 88, 134, 184];
const START = 12;

const ARCHES = HEIGHTS.map((h, i) => {
  const x0 = START + i * WIDTH;
  const lift = h * 1.333; // une courbe de Bézier cubique atteint 3/4 de ses points de contrôle
  return { x0, x1: x0 + WIDTH, peak: { x: x0 + WIDTH / 2, y: BASE - h }, d: `C${x0} ${BASE - lift} ${x0 + WIDTH} ${BASE - lift} ${x0 + WIDTH} ${BASE}` };
});
const PATH = `M${START} ${BASE} ` + ARCHES.map((a) => a.d).join(' ');
const LENGTH = 1500; // supérieure à la longueur réelle du tracé : suffit pour l'animation
const GOAL = { x: START + HEIGHTS.length * WIDTH + WIDTH / 2, y: BASE - 238 };

const STAGES = ['learning', 'consolidating', 'mastered', 'mastered'] as const;

export function PathIllustration({ width = 340 }: { width?: number }) {
  const { colors } = useTheme();
  const draw = useSharedValue(0);
  useEffect(() => {
    draw.value = withDelay(200, withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.cubic) }));
  }, [draw]);
  const pathProps = useAnimatedProps(() => ({ strokeDashoffset: LENGTH * (1 - draw.value) }));
  const goalProps = useAnimatedProps(() => ({ r: draw.value > 0.92 ? 12 * Math.min(1, (draw.value - 0.92) / 0.08) : 0 }));
  const stageColor = {
    mastered: colors.stageMastered,
    consolidating: colors.stageConsolidating,
    learning: colors.stageLearning,
  };
  return (
    <View style={{ width, aspectRatio: 360 / 330 }} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 360 330">
        <G opacity={0.5}>
          {[60, 120, 180, 240, 300].map((y) => (
            <Path key={y} d={`M0 ${y} H360`} stroke={colors.line} strokeWidth={1} />
          ))}
        </G>
        <Path d={PATH} stroke={colors.line} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <AnimatedPath
          d={PATH}
          stroke={colors.ink}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={`${LENGTH} ${LENGTH}`}
          animatedProps={pathProps}
          fill="none"
        />
        {ARCHES.map((a, i) => (
          <Node
            key={i}
            x={a.peak.x}
            y={a.peak.y}
            color={stageColor[STAGES[i]]}
            bg={colors.bg}
            progress={draw}
            at={(i + 0.5) / (ARCHES.length + 0.4)}
          />
        ))}
        <AnimatedCircle cx={GOAL.x} cy={GOAL.y} fill={colors.accent} animatedProps={goalProps} />
      </Svg>
    </View>
  );
}

function Node({ x, y, color, bg, progress, at }: { x: number; y: number; color: string; bg: string; progress: { value: number }; at: number }) {
  const props = useAnimatedProps(() => {
    const t = Math.min(1, Math.max(0, (progress.value - at) / 0.1));
    return { r: 8 * t };
  });
  return <AnimatedCircle cx={x} cy={y} fill={color} stroke={bg} strokeWidth={4} animatedProps={props} />;
}
