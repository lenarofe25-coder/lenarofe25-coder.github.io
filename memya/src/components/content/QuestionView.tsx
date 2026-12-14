import React from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Icon } from '@/components/Icon';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import type { PreparedQuestion } from '@/domain/content/quizEngine';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/**
 * Une question et ses propositions. `reveal` affiche la correction (bonne réponse en vert,
 * erreur en vermillon, explication) ; sans `reveal`, seule la sélection est marquée.
 */
export function QuestionView({
  question,
  chosen,
  onChoose,
  reveal,
}: {
  question: PreparedQuestion;
  chosen: number | null;
  onChoose?: (i: number) => void;
  reveal: boolean;
}) {
  const { colors } = useTheme();
  const success = colors.stageMastered;
  return (
    <View style={{ gap: space.lg }}>
      <Text variant="subheading" style={{ fontSize: 19, lineHeight: 27 }} accessibilityRole="header">
        {question.prompt}
      </Text>
      <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
        {question.options.map((o, i) => {
          const selected = chosen === i;
          const showCorrect = reveal && o.correct;
          const showWrong = reveal && selected && !o.correct;
          const border = showCorrect ? success : showWrong ? colors.accent : selected ? colors.ink : colors.line;
          return (
            <Pressable
              key={i}
              testID={`quiz-option-${i}`}
              onPress={() => onChoose?.(i)}
              disabled={!onChoose || reveal}
              hapticKind="select"
              scaleTo={0.985}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, disabled: reveal }}
              accessibilityLabel={`${o.label}${showCorrect ? ', bonne réponse' : showWrong ? ', réponse incorrecte' : ''}`}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                paddingVertical: space.md,
                paddingHorizontal: space.md,
                borderRadius: radius.md,
                borderWidth: selected || showCorrect ? 1.5 : 1,
                borderColor: border,
                backgroundColor: colors.surface,
              }}
            >
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: showCorrect ? success : showWrong ? colors.accent : selected ? colors.ink : colors.surfaceAlt,
                }}
              >
                {showCorrect ? (
                  <Icon name="check" size={16} color="#FFFFFF" strokeWidth={2.4} />
                ) : showWrong ? (
                  <Icon name="close" size={16} color="#FFFFFF" strokeWidth={2.4} />
                ) : (
                  <Text variant="label" style={{ color: selected ? colors.bg : colors.inkSoft }}>
                    {LETTERS[i]}
                  </Text>
                )}
              </View>
              <Text style={{ flex: 1 }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {reveal ? (
        <Animated.View entering={FadeIn.duration(260)} style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: space.md, gap: 4 }} testID="quiz-explanation">
          <Text variant="overline" tone={chosen !== null && question.options[chosen]?.correct ? 'muted' : 'accent'}>
            {chosen === null ? 'Sans réponse' : question.options[chosen]?.correct ? 'Bonne réponse' : 'À retenir'}
          </Text>
          <Text tone="soft">{question.explanation}</Text>
        </Animated.View>
      ) : null}
    </View>
  );
}
