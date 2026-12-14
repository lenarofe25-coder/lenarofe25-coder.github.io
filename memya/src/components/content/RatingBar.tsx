import React from 'react';
import { View } from 'react-native';

import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { previewIntervals, RATING_LABEL } from '@/domain/engine/spacedRepetition';
import { today } from '@/domain/dates';
import type { Rating, ReviewState } from '@/domain/types';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

export const RATINGS: Rating[] = ['again', 'hard', 'good', 'easy'];

export function formatInterval(days: number) {
  if (days < 30) return `${days} j`;
  return `${Math.round(days / 30)} mois`;
}

/** Quatre boutons de notation, avec l'intervalle qui en résulterait pour l'élément noté. */
export function RatingBar({
  state,
  onRate,
  disabled,
  prompt,
  testPrefix = 'rate',
}: {
  state: ReviewState;
  onRate: (r: Rating) => void;
  disabled?: boolean;
  prompt: string;
  testPrefix?: string;
}) {
  const { colors } = useTheme();
  const intervals = previewIntervals(state, today());
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="label" tone="soft" style={{ textAlign: 'center' }}>
        {prompt}
      </Text>
      <View style={{ flexDirection: 'row', gap: space.xs }}>
        {RATINGS.map((r) => (
          <Pressable
            key={r}
            testID={`${testPrefix}-${r}`}
            onPress={() => onRate(r)}
            disabled={disabled}
            hapticKind={null}
            accessibilityLabel={`${RATING_LABEL[r]}, prochaine révision dans ${formatInterval(intervals[r])}`}
            style={{
              flex: 1,
              minHeight: 62,
              borderRadius: radius.md,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              backgroundColor: r === 'good' ? colors.ink : colors.surface,
              borderWidth: r === 'good' ? 0 : 1,
              borderColor: r === 'again' ? colors.accent : colors.line,
            }}
          >
            <Text variant="label" style={{ color: r === 'good' ? colors.bg : r === 'again' ? colors.accent : colors.ink }}>
              {RATING_LABEL[r]}
            </Text>
            <Text variant="small" style={{ fontSize: 12, color: r === 'good' ? colors.bg : colors.muted, opacity: r === 'good' ? 0.7 : 1 }}>
              {formatInterval(intervals[r])}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
