import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInRight, FadeOutLeft } from 'react-native-reanimated';

import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { goBack } from '@/components/navigation';
import { haptic, Pressable } from '@/components/Pressable';
import { Screen } from '@/components/Screen';
import { Card } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { today } from '@/domain/dates';
import { buildDailyPlan, studyMinutes, type PlanItem } from '@/domain/engine/recommender';
import { previewIntervals, RATING_LABEL } from '@/domain/engine/spacedRepetition';
import { streak } from '@/domain/engine/stats';
import type { Rating } from '@/domain/types';
import { getNotion, getProfile, getProgram, listAllNotions, listPrograms, recordReview, reviewDays } from '@/db/repository';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

type QueueItem = PlanItem & { retry?: boolean };
type Phase = 'prompt' | 'rate';

const RATINGS: Rating[] = ['again', 'hard', 'good', 'easy'];

function formatInterval(days: number) {
  if (days < 30) return `${days} j`;
  return `${Math.round(days / 30)} mois`;
}

function formatClock(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function Session() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { notion: notionParam } = useLocalSearchParams<{ notion?: string }>();
  const [queue, setQueue] = useState<QueueItem[] | null>(null);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('prompt');
  const [results, setResults] = useState<Rating[]>([]);
  const [saving, setSaving] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [finalStreak, setFinalStreak] = useState<number | null>(null);
  const startedAt = useRef(Date.now());

  // File de la séance : figée au démarrage pour que la progression reste lisible.
  useEffect(() => {
    (async () => {
      const day = today();
      if (notionParam) {
        const notion = await getNotion(db, Number(notionParam));
        const program = notion ? await getProgram(db, notion.programId) : null;
        if (!notion || !program) return setQueue([]);
        const isNew = notion.state.lastReviewedAt === null;
        setQueue([
          {
            notion,
            program,
            kind: isNew ? 'new' : 'review',
            minutes: isNew ? studyMinutes(notion) : Math.max(5, Math.round(notion.minutes * 0.3)),
            reason: isNew ? 'Première étude' : 'Révision à la demande',
          },
        ]);
        return;
      }
      const [profile, programs, notions] = await Promise.all([getProfile(db), listPrograms(db), listAllNotions(db)]);
      const groups = programs.map((program) => ({ program, notions: notions.filter((n) => n.programId === program.id) }));
      setQueue(buildDailyPlan(groups, day, profile?.dailyMinutes ?? 30).items);
    })();
  }, [db, notionParam]);

  // Chronomètre de l'activité en cours (remis à zéro à chaque notion).
  useEffect(() => {
    startedAt.current = Date.now();
    setElapsed(0);
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, [index]);

  const done = queue !== null && index >= queue.length;

  useEffect(() => {
    if (done && results.length) reviewDays(db).then((days) => setFinalStreak(streak(days, today())));
  }, [done, results.length, db]);

  if (queue === null) return <Screen>{null}</Screen>;

  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.xs, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
      <IconButton icon="close" label="Fermer la séance" onPress={goBack} />
      <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.line, overflow: 'hidden' }}>
        <View style={{ width: `${queue.length ? (Math.min(index, queue.length) / queue.length) * 100 : 0}%`, height: 4, backgroundColor: colors.accent }} />
      </View>
      <Text variant="label" tone="muted" style={{ minWidth: 36, textAlign: 'right' }}>
        {Math.min(index + 1, queue.length)}/{queue.length}
      </Text>
    </View>
  );

  if (queue.length === 0) {
    return (
      <Screen header={header}>
        <View style={{ marginTop: space.xxxl, gap: space.md }}>
          <Text variant="title">Rien à réviser pour l’instant</Text>
          <Text tone="soft">Votre séance du jour est terminée. Revenez demain, ou ouvrez une notion pour la revoir librement.</Text>
          <Button label="Retour" variant="secondary" onPress={goBack} style={{ alignSelf: 'flex-start' }} />
        </View>
      </Screen>
    );
  }

  if (done) {
    const counts = RATINGS.map((r) => ({ r, n: results.filter((x) => x === r).length }));
    const success = results.filter((r) => r === 'good' || r === 'easy').length;
    return (
      <Screen header={header} footer={<Button testID="session-finish" label="Terminer" onPress={goBack} />}>
        <Animated.View entering={FadeInDown.duration(500)} style={{ marginTop: space.xxl, gap: space.lg }}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="check" size={30} color={colors.accentInk} strokeWidth={2.4} />
          </View>
          <Text variant="title">Séance terminée</Text>
          <Text tone="soft">
            {success} notion{success > 1 ? 's' : ''} sur {results.length} bien retenue{success > 1 ? 's' : ''}. Les prochaines révisions
            sont planifiées automatiquement.
          </Text>
          {finalStreak ? (
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Icon name="flame" size={24} color={colors.accent} />
              <Text variant="bodyStrong">
                {finalStreak} jour{finalStreak > 1 ? 's' : ''} de révision d’affilée
              </Text>
            </Card>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {counts.map(({ r, n }) => (
              <Card key={r} style={{ flexBasis: '47%', flexGrow: 1, padding: space.md, flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
                <Text variant="heading">{n}</Text>
                <Text variant="label" tone="muted">
                  {RATING_LABEL[r]}
                </Text>
              </Card>
            ))}
          </View>
        </Animated.View>
      </Screen>
    );
  }

  const item = queue[index];
  const isStudy = item.kind === 'new' && !item.retry;
  const intervals = previewIntervals(item.notion.state, today());

  const rate = async (rating: Rating) => {
    if (saving) return;
    setSaving(true);
    try {
      const state = await recordReview(db, item.notion, rating);
      haptic(rating === 'again' ? 'light' : 'success');
      setResults((r) => [...r, rating]);
      setQueue((q) => {
        if (!q) return q;
        const updated = q.map((x, i) => (i === index ? { ...x, notion: { ...x.notion, state } } : x));
        // Une notion ratée revient une fois en fin de séance : on teste à nouveau la mémoire à court terme.
        if (rating === 'again' && !item.retry)
          updated.push({ ...item, notion: { ...item.notion, state }, kind: 'review', retry: true, reason: 'Nouvelle tentative' });
        return updated;
      });
      setPhase('prompt');
      setIndex((i) => i + 1);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      header={header}
      footer={
        phase === 'prompt' ? (
          <Button testID="session-reveal" label={isStudy ? 'J’ai terminé' : 'Voir le résumé'} onPress={() => setPhase('rate')} />
        ) : (
          <View style={{ gap: space.sm }}>
            <Text variant="label" tone="soft" style={{ textAlign: 'center' }}>
              Pouvez-vous l’expliquer sans vos notes ?
            </Text>
            <View style={{ flexDirection: 'row', gap: space.xs }}>
              {RATINGS.map((r) => (
                <Pressable
                  key={r}
                  testID={`rate-${r}`}
                  onPress={() => rate(r)}
                  disabled={saving}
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
        )
      }
    >
      <Animated.View key={`${index}`} entering={FadeInRight.duration(320)} exiting={FadeOutLeft.duration(160)} style={{ marginTop: space.xl, gap: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="overline" tone="accent">
            {item.retry ? 'Nouvelle tentative' : isStudy ? 'Nouvelle notion' : item.kind === 'prereq' ? 'Prérequis à revoir' : 'Révision'}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Icon name="clock" size={15} color={colors.muted} />
            <Text variant="label" tone="muted" accessibilityLabel={`Temps passé : ${formatClock(elapsed)}`}>
              {formatClock(elapsed)} / {item.minutes} min
            </Text>
          </View>
        </View>
        <View style={{ gap: space.xs }}>
          <Text variant="small" tone="muted">
            {item.program.title}
          </Text>
          <Text variant="title" accessibilityRole="header">
            {item.notion.title}
          </Text>
          <Text variant="small" tone="muted">
            {item.reason}
          </Text>
        </View>

        {phase === 'prompt' ? (
          <Card style={{ gap: space.md }}>
            {isStudy ? (
              <>
                <Text variant="subheading">Étudiez cette notion</Text>
                <Text tone="soft">
                  Prenez votre cours ou votre manuel et travaillez ce point pendant environ {item.minutes} minutes.
                  {item.notion.state.selfLevel === 'known' ? ' Vous la connaissez déjà : relisez-la rapidement et vérifiez qu’elle est solide.' : ''}
                </Text>
                {item.notion.summary ? (
                  <View style={{ borderLeftWidth: 2, borderLeftColor: colors.accent, paddingLeft: space.md }}>
                    <Text variant="overline" tone="muted">
                      Objectif
                    </Text>
                    <Text style={{ marginTop: 4 }}>{item.notion.summary}</Text>
                  </View>
                ) : null}
              </>
            ) : (
              <>
                <Text variant="subheading">Rappel actif</Text>
                <Text tone="soft">
                  Sans regarder vos notes, expliquez cette notion à voix haute ou par écrit : la définition, la méthode, un
                  exemple. C’est cet effort de mémoire qui fait retenir.
                </Text>
              </>
            )}
          </Card>
        ) : (
          <Animated.View entering={FadeIn.duration(300)}>
            <Card style={{ gap: space.sm }}>
              <Text variant="overline" tone="muted">
                {item.notion.summary ? 'À retenir' : 'Auto-évaluation'}
              </Text>
              <Text style={{ fontSize: 17, lineHeight: 26 }}>
                {item.notion.summary || 'Comparez avec votre cours : qu’avez-vous oublié ou confondu ?'}
              </Text>
            </Card>
          </Animated.View>
        )}
      </Animated.View>
    </Screen>
  );
}
