import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { STAGE_LABEL } from '@/domain/engine/spacedRepetition';
import type { Stage } from '@/domain/types';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Text } from './Text';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Anneau de progression animé ; la valeur s'affiche au centre en chiffres éditoriaux. */
export function ProgressRing({
  value,
  size = 112,
  stroke = 8,
  label,
  color,
}: {
  value: number; // 0..1
  size?: number;
  stroke?: number;
  label?: string;
  color?: string;
}) {
  const { colors } = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(Math.max(0, Math.min(1, value)), { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [value, progress]);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - progress.value) }));
  const pct = Math.round(value * 100);
  return (
    <View
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${label ?? 'Progression'} : ${pct} %`}
    >
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.line} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color ?? colors.accent}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${c} ${c}`}
          animatedProps={animatedProps}
        />
      </Svg>
      <Text variant="number" style={{ fontSize: size * 0.3, lineHeight: size * 0.32 }}>
        {pct}
        <Text variant="label" tone="muted">
          {' '}%
        </Text>
      </Text>
      {label ? (
        <Text variant="overline" tone="muted" style={{ fontSize: 9, marginTop: 2 }}>
          {label}
        </Text>
      ) : null}
    </View>
  );
}

export function useStageColors(): Record<Stage, string> {
  const { colors } = useTheme();
  return {
    new: colors.stageNew,
    learning: colors.stageLearning,
    consolidating: colors.stageConsolidating,
    mastered: colors.stageMastered,
  };
}

const ORDER: Stage[] = ['mastered', 'consolidating', 'learning', 'new'];

/** Barre segmentée : répartition des notions par stade de maîtrise. */
export function StageBar({ byStage, height = 8, legend }: { byStage: Record<Stage, number>; height?: number; legend?: boolean }) {
  const { colors } = useTheme();
  const stageColors = useStageColors();
  const total = ORDER.reduce((s, k) => s + byStage[k], 0);
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', height, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.line, gap: 2 }}>
        {total > 0
          ? ORDER.filter((k) => byStage[k] > 0).map((k) => (
              <View key={k} style={{ flex: byStage[k], backgroundColor: stageColors[k] }} />
            ))
          : null}
      </View>
      {legend ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
          {ORDER.map((k) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: stageColors[k] }} />
              <Text variant="small" tone="soft">
                {STAGE_LABEL[k]} · {byStage[k]}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function StageBadge({ stage }: { stage: Stage }) {
  const stageColors = useStageColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: stageColors[stage] }} />
      <Text variant="label" tone="soft">
        {STAGE_LABEL[stage]}
      </Text>
    </View>
  );
}

/** Indicateur d'étapes de l'onboarding : segments qui se remplissent. */
export function StepDots({ count, index }: { count: number; index: number }) {
  const { colors } = useTheme();
  return (
    <View
      style={{ flexDirection: 'row', gap: 6, flex: 1 }}
      accessible
      accessibilityLabel={`Étape ${index + 1} sur ${count}`}
    >
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: i <= index ? colors.ink : colors.line }}
        />
      ))}
    </View>
  );
}
