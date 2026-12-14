import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { StageBar } from '@/components/Progress';
import { Pressable } from '@/components/Pressable';
import { Screen } from '@/components/Screen';
import { Card, SectionTitle } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { formatDay, today } from '@/domain/dates';
import { programProgress } from '@/domain/engine/stats';
import type { Program, ProgramNotion } from '@/domain/types';
import { listAllNotionsIncludingArchived, listPrograms } from '@/db/repository';
import { useFocusData } from '@/db/useData';
import { FREE_LIMITS } from '@/features/entitlements';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

export default function Programs() {
  const { data } = useFocusData(async (db) => {
    const [programs, notions] = await Promise.all([listPrograms(db, true), listAllNotionsIncludingArchived(db)]);
    return programs.map((program) => ({ program, notions: notions.filter((n) => n.programId === program.id) }));
  });
  if (!data) return <Screen>{null}</Screen>;
  const active = data.filter((d) => !d.program.archived);
  const archived = data.filter((d) => d.program.archived);

  return (
    <Screen>
      <View style={{ paddingTop: space.lg, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <Text variant="title" accessibilityRole="header">
          Programmes
        </Text>
        <View style={{ flexDirection: 'row', gap: space.xs }}>
          <Button testID="programs-import" compact variant="secondary" icon="upload" label="Importer" onPress={() => router.push('/import')} />
          <Button testID="programs-new" compact icon="plus" label="Nouveau" onPress={() => router.push('/program/new')} />
        </View>
      </View>
      <Text variant="small" tone="muted" style={{ marginTop: space.xs }}>
        {active.length} actif{active.length > 1 ? 's' : ''} sur {FREE_LIMITS.activePrograms} dans l’offre gratuite
      </Text>

      <View style={{ gap: space.sm, marginTop: space.xl }}>
        {active.length === 0 ? (
          <Card style={{ gap: space.sm }}>
            <Text variant="subheading">Aucun programme actif</Text>
            <Text tone="soft">Créez un programme à partir d’une matière du catalogue ou de vos propres chapitres, ou importez votre cours.</Text>
          </Card>
        ) : (
          active.map((d, i) => <ProgramCard key={d.program.id} {...d} index={i} />)
        )}
      </View>

      {archived.length ? (
        <View style={{ marginTop: space.xxl, gap: space.sm }}>
          <SectionTitle>Archivés</SectionTitle>
          {archived.map((d, i) => (
            <ProgramCard key={d.program.id} {...d} index={i} />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

function ProgramCard({ program, notions, index }: { program: Program; notions: ProgramNotion[]; index: number }) {
  const { colors } = useTheme();
  const day = today();
  const p = programProgress(notions, day);
  return (
    <Animated.View entering={FadeInDown.delay(index * 60).duration(380)}>
      <Pressable
        testID={`program-card-${program.id}`}
        onPress={() => router.push(`/program/${program.id}`)}
        scaleTo={0.985}
        accessibilityLabel={`${program.title}, ${p.byStage.mastered} notions maîtrisées sur ${p.total}`}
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
