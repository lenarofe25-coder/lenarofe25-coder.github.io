import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { LogoMark } from '@/components/Logo';
import { ProgressRing } from '@/components/Progress';
import { Pressable } from '@/components/Pressable';
import { Screen } from '@/components/Screen';
import { Card, SectionTitle } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { DIFFICULTIES } from '@/domain/catalog/meta';
import { diffDays, formatDay, formatLongDay, today } from '@/domain/dates';
import { buildDailyPlan, nextInProgram, type PlanItemKind } from '@/domain/engine/recommender';
import { programProgress, streak } from '@/domain/engine/stats';
import { countDueCards, getProfile, listAllNotions, listPrograms, reviewDays } from '@/db/repository';
import { useFocusData } from '@/db/useData';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const KIND_LABEL: Record<PlanItemKind, string> = { review: 'Révision', prereq: 'Prérequis', new: 'Nouvelle notion' };

function greeting(d = new Date()): string {
  const h = d.getHours();
  if (h < 5 || h >= 18) return 'Bonsoir';
  return 'Bonjour';
}

export default function Today() {
  const { colors } = useTheme();
  const { data } = useFocusData(async (db) => {
    const day = today();
    const [profile, programs, notions, days, dueCards] = await Promise.all([
      getProfile(db),
      listPrograms(db),
      listAllNotions(db),
      reviewDays(db),
      countDueCards(db, day),
    ]);
    const groups = programs.map((program) => ({ program, notions: notions.filter((n) => n.programId === program.id) }));
    const plan = buildDailyPlan(groups, day, profile?.dailyMinutes ?? 30);
    const nextDue = notions
      .map((n) => n.state.dueDate)
      .filter((d): d is string => !!d && d > day)
      .sort()[0];
    return { profile, groups, plan, day, streak: streak(days, day), doneToday: days.filter((d) => d === day).length, nextDue, dueCards };
  });

  if (!data) return <Screen>{null}</Screen>;
  const { profile, groups, plan, day, nextDue } = data;
  const tip = profile?.difficulties.length
    ? DIFFICULTIES.find((d) => d.key === profile.difficulties[diffDays('2026-01-01', day) % profile.difficulties.length])
    : null;

  return (
    <Screen>
      <Animated.View entering={FadeInDown.duration(400)} style={{ paddingTop: space.lg, gap: space.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="overline" tone="muted">
            {formatLongDay(day)}
          </Text>
          <View
            accessible
            accessibilityLabel={`Série : ${data.streak} jour${data.streak > 1 ? 's' : ''} de révision d’affilée`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: radius.pill,
              backgroundColor: data.streak > 0 ? colors.accentSoft : colors.surfaceAlt,
            }}
          >
            <Icon name="flame" size={15} color={data.streak > 0 ? colors.accent : colors.muted} />
            <Text variant="label" style={{ color: data.streak > 0 ? colors.accent : colors.muted }}>
              {data.streak}
            </Text>
          </View>
        </View>
        <Text variant="title" accessibilityRole="header">
          {greeting()}, {profile?.firstName}
        </Text>
      </Animated.View>

      {groups.length === 0 ? (
        <Animated.View entering={FadeInDown.delay(120).duration(400)} style={{ marginTop: space.xl }}>
          <Card style={{ gap: space.md, alignItems: 'flex-start' }}>
            <LogoMark size={44} />
            <Text variant="heading">Commencez par un programme</Text>
            <Text tone="soft">
              Choisissez une matière ou créez la vôtre : MEMYA ordonne les notions et planifie vos séances.
            </Text>
            <Button testID="home-create" label="Créer un programme" icon="plus" onPress={() => router.push('/program/new')} />
            <Button testID="home-import" label="Importer mon cours" icon="upload" variant="secondary" onPress={() => router.push('/import')} />
          </Card>
        </Animated.View>
      ) : (
        <>
          <Animated.View entering={FadeInDown.delay(80).duration(400)} style={{ marginTop: space.xl }}>
            <View style={{ backgroundColor: colors.ink, borderRadius: radius.xl, padding: space.xl, gap: space.lg }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
                <View style={{ gap: 4 }}>
                  <Text variant="overline" style={{ color: colors.bg, opacity: 0.6 }}>
                    Séance du jour
                  </Text>
                  <Text variant="title" style={{ color: colors.bg }}>
                    {plan.items.length ? `${plan.totalMinutes} min` : 'À jour'}
                  </Text>
                </View>
                {plan.items.length ? (
                  <Text variant="label" style={{ color: colors.bg, opacity: 0.7 }}>
                    {plan.items.length} activité{plan.items.length > 1 ? 's' : ''}
                  </Text>
                ) : null}
              </View>

              {plan.items.length ? (
                <View style={{ gap: space.sm }}>
                  {plan.items.slice(0, 4).map((item, i) => (
                    <View key={item.notion.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                      <Text variant="label" style={{ color: colors.bg, opacity: 0.45, width: 18 }}>
                        {i + 1}
                      </Text>
                      <View style={{ flex: 1 }}>
                        <Text variant="bodyStrong" numberOfLines={1} style={{ color: colors.bg }}>
                          {item.notion.title}
                        </Text>
                        <Text variant="small" numberOfLines={1} style={{ color: colors.bg, opacity: 0.6 }}>
                          {KIND_LABEL[item.kind]} · {item.program.title}
                        </Text>
                      </View>
                      <Text variant="label" style={{ color: colors.bg, opacity: 0.6 }}>
                        {item.minutes} min
                      </Text>
                    </View>
                  ))}
                  {plan.items.length > 4 ? (
                    <Text variant="small" style={{ color: colors.bg, opacity: 0.6, marginLeft: 26 }}>
                      et {plan.items.length - 4} de plus
                    </Text>
                  ) : null}
                </View>
              ) : (
                <Text style={{ color: colors.bg, opacity: 0.75 }}>
                  {data.doneToday > 0
                    ? `${data.doneToday} révision${data.doneToday > 1 ? 's' : ''} faite${data.doneToday > 1 ? 's' : ''} aujourd’hui. `
                    : ''}
                  {nextDue ? `Prochaine révision ${formatDay(nextDue, day)}.` : 'Rien n’est prévu pour le moment.'}
                </Text>
              )}

              {plan.items.length ? (
                <Pressable
                  testID="home-start-session"
                  onPress={() => router.push('/session')}
                  accessibilityLabel="Commencer la séance du jour"
                  style={{
                    backgroundColor: colors.accent,
                    borderRadius: radius.pill,
                    minHeight: 54,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: space.xs,
                  }}
                >
                  <Icon name="play" size={18} color={colors.accentInk} />
                  <Text variant="bodyStrong" tone="onAccent">
                    Commencer la séance
                  </Text>
                </Pressable>
              ) : null}
              {plan.deferredReviews > 0 ? (
                <Text variant="small" style={{ color: colors.bg, opacity: 0.6 }}>
                  {plan.deferredReviews} révision{plan.deferredReviews > 1 ? 's' : ''} reportée
                  {plan.deferredReviews > 1 ? 's' : ''} pour tenir dans votre temps quotidien.
                </Text>
              ) : null}
            </View>
          </Animated.View>

          {data.dueCards > 0 ? (
            <Animated.View entering={FadeInDown.delay(120).duration(400)} style={{ marginTop: space.md }}>
              <Pressable
                testID="home-cards"
                onPress={() => router.push('/flashcards')}
                scaleTo={0.985}
                accessibilityLabel={`Flashcards du jour : ${data.dueCards} cartes`}
                style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, paddingHorizontal: space.lg, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}
              >
                <Icon name="cards" size={24} color={colors.accent} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong">Flashcards du jour</Text>
                  <Text variant="small" tone="muted">
                    {data.dueCards} carte{data.dueCards > 1 ? 's' : ''} · environ {Math.max(1, Math.round(data.dueCards * 0.25))} min
                  </Text>
                </View>
                <Icon name="chevron" size={18} color={colors.muted} />
              </Pressable>
            </Animated.View>
          ) : null}

          <View style={{ marginTop: space.xxl }}>
            <SectionTitle
              action={<Button label="Tout voir" variant="ghost" compact onPress={() => router.push('/(tabs)/programs')} />}
            >
              Mes programmes
            </SectionTitle>
            <View style={{ gap: space.sm }}>
              {groups.slice(0, 3).map(({ program, notions }, i) => {
                const progress = programProgress(notions, day);
                const next = nextInProgram(notions, day);
                return (
                  <Animated.View key={program.id} entering={FadeInDown.delay(160 + i * 60).duration(400)}>
                    <Pressable
                      onPress={() => router.push(`/program/${program.id}`)}
                      accessibilityLabel={`${program.title}, maîtrise ${Math.round(progress.mastery * 100)} %`}
                      scaleTo={0.985}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: space.md,
                        padding: space.md,
                        borderRadius: radius.lg,
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: colors.line,
                      }}
                    >
                      <ProgressRing value={progress.mastery} size={58} stroke={5} />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text variant="subheading" numberOfLines={1}>
                          {program.title}
                        </Text>
                        <Text variant="small" tone="muted" numberOfLines={1}>
                          {next ? `Ensuite : ${next.title}` : 'Programme terminé, révisions en cours'}
                        </Text>
                      </View>
                      <Icon name="chevron" size={18} color={colors.muted} />
                    </Pressable>
                  </Animated.View>
                );
              })}
            </View>
            <Button
              testID="home-import"
              label="Importer un cours"
              icon="upload"
              variant="ghost"
              compact
              onPress={() => router.push('/import')}
              style={{ alignSelf: 'flex-start', marginTop: space.sm }}
            />
          </View>
        </>
      )}

      {tip ? (
        <Animated.View entering={FadeInDown.delay(300).duration(400)} style={{ marginTop: space.xxl }}>
          <SectionTitle>{`Conseil · ${tip.title.toLowerCase()}`}</SectionTitle>
          <Card style={{ flexDirection: 'row', gap: space.md, backgroundColor: colors.surfaceAlt, borderColor: 'transparent' }}>
            <Icon name="spark" size={22} color={colors.accent} />
            <Text tone="soft" style={{ flex: 1 }}>
              {tip.tip}
            </Text>
          </Card>
        </Animated.View>
      ) : null}
    </Screen>
  );
}
