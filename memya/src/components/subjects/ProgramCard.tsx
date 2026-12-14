import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Icon } from '@/components/Icon';
import { StageBar } from '@/components/Progress';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { formatDay, today } from '@/domain/dates';
import { programProgress } from '@/domain/engine/stats';
import type { Program, ProgramNotion } from '@/domain/types';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

/** Carte d'un cours : maîtrise, avancement et révisions du jour. */
export function ProgramCard({ program, notions, index }: { program: Program; notions: ProgramNotion[]; index: number }) {
  const { colors } = useTheme();
  const day = today();
  const p = programProgress(notions, day);
  return (
    <Animated.View entering={FadeInDown.delay(index * 60).duration(380)}>
      <Pressable
        testID={`program-card-${program.id}`}
        onPress={() => router.push(`/program/${program.id}`)}
        scaleTo={0.985}
        accessibilityLabel={`Cours ${program.title}, ${p.byStage.mastered} notions maîtrisées sur ${p.total}`}
        style={{
          padding: space.lg,
          gap: space.md,
          borderRadius: radius.lg,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.line,
          opacity: program.archived ? 0.7 : 1,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="overline" tone="muted">
              {program.levelLabel}
            </Text>
            <Text variant="heading">{program.title}</Text>
          </View>
          <Text variant="number" style={{ fontSize: 34, lineHeight: 38 }}>
            {Math.round(p.mastery * 100)}
            <Text variant="label" tone="muted">
              {' '}%
            </Text>
          </Text>
        </View>
        <StageBar byStage={p.byStage} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Text variant="small" tone="soft" style={{ flex: 1 }}>
            {p.started}/{p.total} notions commencées
            {p.dueToday ? ` · ${p.dueToday} à réviser` : ''}
            {program.examDate ? ` · examen ${formatDay(program.examDate, day)}` : ''}
          </Text>
          <Icon name="chevron" size={18} color={colors.muted} />
        </View>
      </Pressable>
    </Animated.View>
  );
}
