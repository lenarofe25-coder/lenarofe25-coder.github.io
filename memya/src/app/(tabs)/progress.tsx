import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { ActivityChart } from '@/components/ActivityChart';
import { Icon } from '@/components/Icon';
import { ProgressRing, StageBar } from '@/components/Progress';
import { Pressable } from '@/components/Pressable';
import { Screen } from '@/components/Screen';
import { Card, SectionTitle } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { addDays, today } from '@/domain/dates';
import { RATING_LABEL } from '@/domain/engine/spacedRepetition';
import { activityByDay, programProgress, streak } from '@/domain/engine/stats';
import type { Rating } from '@/domain/types';
import { listAllNotions, listPrograms, ratingCounts, reviewDays } from '@/db/repository';
import { useFocusData } from '@/db/useData';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

export default function ProgressScreen() {
  const { colors } = useTheme();
  const { data } = useFocusData(async (db) => {
    const day = today();
    const [programs, notions, days, ratings] = await Promise.all([listPrograms(db), listAllNotions(db), reviewDays(db), ratingCounts(db)]);
    return {
      day,
      overall: programProgress(notions, day),
      perProgram: programs.map((p) => ({ program: p, progress: programProgress(notions.filter((n) => n.programId === p.id), day) })),
      activity: activityByDay(days, day, 14),
      streak: streak(days, day),
      week: days.filter((d) => d > addDays(day, -7)).length,
      total: days.length,
      ratings,
    };
  });
  if (!data) return <Screen>{null}</Screen>;
  const { overall } = data;
  const ratingTotal = Object.values(data.ratings).reduce((a, b) => a + b, 0);

  return (
    <Screen>
      <Text variant="title" accessibilityRole="header" style={{ paddingTop: space.lg }}>
        Progrès
      </Text>

      <Animated.View entering={FadeInDown.duration(400)} style={{ marginTop: space.xl, flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
        <ProgressRing value={overall.mastery} size={128} stroke={9} label="maîtrise" />
        <View style={{ flex: 1, gap: space.sm }}>
          <Metric icon="flame" value={data.streak} label={`jour${data.streak > 1 ? 's' : ''} d’affilée`} accent={data.streak > 0} />
          <Metric icon="repeat" value={data.week} label="révisions cette semaine" />
          <Metric icon="check" value={overall.byStage.mastered} label={`notion${overall.byStage.mastered > 1 ? 's' : ''} maîtrisée${overall.byStage.mastered > 1 ? 's' : ''}`} />
        </View>
      </Animated.View>

      <View style={{ marginTop: space.xxl }}>
        <SectionTitle>Activité · 14 derniers jours</SectionTitle>
        <Card>
          <ActivityChart data={data.activity} />
        </Card>
      </View>

      <View style={{ marginTop: space.xl }}>
        <SectionTitle>{`Compétences · ${overall.total} notions`}</SectionTitle>
        <Card>
          <StageBar byStage={overall.byStage} height={10} legend />
        </Card>
      </View>

      {data.perProgram.length ? (
        <View style={{ marginTop: space.xl }}>
          <SectionTitle>Par programme</SectionTitle>
          <Card padded={false}>
            {data.perProgram.map(({ program, progress }, i) => (
              <Pressable
                key={program.id}
                onPress={() => router.push(`/program/${program.id}`)}
                scaleTo={0.99}
                accessibilityLabel={`${program.title} : maîtrise ${Math.round(progress.mastery * 100)} %`}
                style={{ padding: space.lg, gap: space.sm, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
                  <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
                    {program.title}
                  </Text>
                  <Text variant="bodyStrong">{Math.round(progress.mastery * 100)} %</Text>
                </View>
                <View style={{ height: 6, borderRadius: radius.pill, backgroundColor: colors.line, overflow: 'hidden' }}>
                  <View style={{ width: `${progress.mastery * 100}%`, height: 6, borderRadius: radius.pill, backgroundColor: colors.ink }} />
                </View>
              </Pressable>
            ))}
          </Card>
        </View>
      ) : null}

      {ratingTotal ? (
        <View style={{ marginTop: space.xl }}>
          <SectionTitle>{`Auto-évaluations · ${ratingTotal} au total`}</SectionTitle>
          <Card style={{ gap: space.sm }}>
            {(['again', 'hard', 'good', 'easy'] as Rating[]).map((r) => (
              <View key={r} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <Text variant="small" tone="soft" style={{ width: 72 }}>
                  {RATING_LABEL[r]}
                </Text>
                <View style={{ flex: 1, height: 8, borderRadius: radius.pill, backgroundColor: colors.line, overflow: 'hidden' }}>
                  <View
                    style={{
                      width: `${(data.ratings[r] / ratingTotal) * 100}%`,
                      height: 8,
                      borderRadius: radius.pill,
                      backgroundColor: r === 'again' ? colors.accent : colors.ink,
                    }}
                  />
                </View>
                <Text variant="small" style={{ width: 32, textAlign: 'right' }}>
                  {data.ratings[r]}
                </Text>
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      <Card style={{ marginTop: space.xl, flexDirection: 'row', gap: space.md, backgroundColor: colors.surfaceAlt, borderColor: 'transparent' }}>
        <Icon name="lock" size={20} color={colors.inkSoft} />
        <Text variant="small" tone="soft" style={{ flex: 1 }}>
          L’évolution de la maîtrise notion par notion et les prévisions de charge feront partie de l’offre Premium.
        </Text>
      </Card>
    </Screen>
  );
}

function Metric({ icon, value, label, accent }: { icon: 'flame' | 'repeat' | 'check'; value: number; label: string; accent?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Icon name={icon} size={18} color={accent ? colors.accent : colors.muted} />
      <Text variant="heading" style={{ fontSize: 24, lineHeight: 28 }}>
        {value}
      </Text>
      <Text variant="small" tone="soft" style={{ flex: 1 }}>
        {label}
      </Text>
    </View>
  );
}
