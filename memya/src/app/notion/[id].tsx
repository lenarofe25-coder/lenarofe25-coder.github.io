import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { ProgressRing, StageBadge } from '@/components/Progress';
import { Pressable } from '@/components/Pressable';
import { Screen, TopBar } from '@/components/Screen';
import { Card, SectionTitle } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { formatDay, today } from '@/domain/dates';
import { isUnlocked } from '@/domain/engine/recommender';
import { masteryOf, RATING_LABEL, stageOf } from '@/domain/engine/spacedRepetition';
import type { ProgramNotion } from '@/domain/types';
import { FicheView } from '@/components/content/FicheView';
import type { IconName } from '@/components/Icon';
import { EMPTY_CONTENT } from '@/domain/content/types';
import { estimateDuration, buildScript } from '@/domain/video/script';
import { getNotion, getNotionContent, getProgram, listNotions, notionHistory, syncCards } from '@/db/repository';
import { useFocusData } from '@/db/useData';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const DIFFICULTY_LABEL = { 1: 'Accessible', 2: 'Intermédiaire', 3: 'Exigeante' } as const;

export default function NotionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const notionId = Number(id);
  const { colors } = useTheme();
  const { data } = useFocusData(
    async (db) => {
      const notion = await getNotion(db, notionId);
      if (!notion) return null;
      const [program, siblings, history] = await Promise.all([
        getProgram(db, notion.programId),
        listNotions(db, notion.programId),
        notionHistory(db, notionId),
      ]);
      const content = program ? await getNotionContent(db, notion, program) : EMPTY_CONTENT;
      const cards = await syncCards(db, notion, content);
      return { notion, program, siblings, history, content, cards };
    },
    [notionId],
  );

  if (data === undefined) return <Screen header={<TopBar />}>{null}</Screen>;
  if (data === null)
    return (
      <Screen header={<TopBar />}>
        <Text variant="heading" style={{ marginTop: space.xl }}>
          Cette notion n’existe plus.
        </Text>
      </Screen>
    );
  const { notion, program, siblings, history, content, cards } = data;
  const dueCards = cards.filter((c) => c.state.dueDate !== null && c.state.dueDate <= today()).length;
  const newCards = cards.filter((c) => c.state.lastReviewedAt === null).length;
  const videoMinutes = content.fiche ? Math.max(1, Math.round(estimateDuration(buildScript(notion.title, content)) / 60)) : 0;
  const tools: { key: string; icon: IconName; title: string; detail: string; href: string }[] = [
    {
      key: 'cards',
      icon: 'cards',
      title: 'Flashcards',
      detail: cards.length ? `${cards.length} carte${cards.length > 1 ? 's' : ''}${dueCards ? ` · ${dueCards} à revoir` : newCards ? ` · ${newCards} nouvelle${newCards > 1 ? 's' : ''}` : ''}` : 'Créer mes cartes',
      href: cards.length ? `/flashcards?notion=${notion.id}` : `/cards/${notion.id}`,
    },
    ...(content.quiz.length
      ? [{ key: 'quiz', icon: 'quiz' as const, title: 'Quiz', detail: `${content.quiz.length} questions corrigées`, href: `/quiz?notion=${notion.id}` }]
      : []),
    ...(content.exercises.length
      ? [{ key: 'exercise', icon: 'pen' as const, title: 'Exercice', detail: 'Correction pas à pas', href: `/exercise?notion=${notion.id}` }]
      : []),
    ...(content.fiche
      ? [{ key: 'video', icon: 'film' as const, title: 'Vidéo', detail: `Scène animée · ${videoMinutes} min`, href: `/video?notion=${notion.id}` }]
      : []),
  ];
  const day = today();
  const stage = stageOf(notion.state);
  const prereqs = siblings.filter((s) => notion.prereqs.includes(s.key));
  const dependents = siblings.filter((s) => s.prereqs.includes(notion.key));
  const locked = !isUnlocked(notion, siblings) && notion.state.lastReviewedAt === null;

  return (
    <Screen
      header={<TopBar title={program?.title} />}
      footer={
        <Button
          testID="notion-review"
          label={notion.state.lastReviewedAt ? 'Réviser maintenant' : 'Étudier cette notion'}
          icon="play"
          onPress={() => router.push(`/session?notion=${notion.id}`)}
        />
      }
    >
      <Animated.View entering={FadeInDown.duration(400)} style={{ marginTop: space.lg, gap: space.md }}>
        <StageBadge stage={stage} />
        <Text variant="title" accessibilityRole="header">
          {notion.title}
        </Text>
        {notion.summary ? (
          <Text tone="soft" style={{ fontSize: 17, lineHeight: 26 }}>
            {notion.summary}
          </Text>
        ) : null}
      </Animated.View>

      {locked ? (
        <Card style={{ marginTop: space.lg, flexDirection: 'row', gap: space.md, backgroundColor: colors.surfaceAlt, borderColor: 'transparent' }}>
          <Icon name="lock" size={20} color={colors.inkSoft} />
          <Text variant="small" tone="soft" style={{ flex: 1 }}>
            Le programme conseille de travailler d’abord ses prérequis. Vous pouvez quand même l’étudier maintenant.
          </Text>
        </Card>
      ) : null}

      <View style={{ marginTop: space.xl, flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {tools.map((t) => (
          <Pressable
            key={t.key}
            testID={`tool-${t.key}`}
            onPress={() => router.push(t.href as never)}
            scaleTo={0.98}
            accessibilityRole="button"
            accessibilityLabel={`${t.title}, ${t.detail}`}
            style={{
              flexBasis: '47%',
              flexGrow: 1,
              minHeight: 96,
              padding: space.md,
              borderRadius: 20,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.line,
              justifyContent: 'space-between',
              gap: space.sm,
            }}
          >
            <Icon name={t.icon} size={24} color={t.key === 'video' ? colors.accent : colors.ink} />
            <View style={{ gap: 2 }}>
              <Text variant="bodyStrong">{t.title}</Text>
              <Text variant="small" tone="muted">
                {t.detail}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>

      {content.fiche ? (
        <View style={{ marginTop: space.xl }}>
          <SectionTitle
            action={
              content.source === 'import' ? (
                <Text variant="label" tone="muted">
                  Extrait de votre cours
                </Text>
              ) : undefined
            }
          >
            Fiche
          </SectionTitle>
          <FicheView fiche={content.fiche} />
        </View>
      ) : (
        <Card style={{ marginTop: space.xl, gap: space.xs, backgroundColor: colors.surfaceAlt, borderColor: 'transparent' }}>
          <Text variant="bodyStrong">Pas de fiche pour cette notion</Text>
          <Text variant="small" tone="soft">
            Elle vient d’une matière que vous avez saisie vous-même. Créez vos propres flashcards, ou importez votre cours pour obtenir
            fiche, quiz et vidéo.
          </Text>
        </Card>
      )}

      <Card style={{ marginTop: space.xl, flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
        <ProgressRing value={masteryOf(notion.state, day)} size={92} stroke={7} label="maîtrise" />
        <View style={{ flex: 1, gap: space.xs }}>
          <Fact label="Prochaine révision" value={notion.state.dueDate ? formatDay(notion.state.dueDate, day) : notion.plannedDate ? `Prévue ${formatDay(notion.plannedDate, day)}` : '—'} />
          <Fact label="Difficulté" value={`${DIFFICULTY_LABEL[notion.difficulty]} · ${notion.minutes} min`} />
          <Fact label="Révisions" value={`${history.length}${notion.state.lapses ? ` · ${notion.state.lapses} à revoir` : ''}`} />
        </View>
      </Card>

      {prereqs.length ? <LinkedList title="Prérequis" items={prereqs} /> : null}
      {dependents.length ? <LinkedList title="Ouvre la voie à" items={dependents} /> : null}

      {history.length ? (
        <View style={{ marginTop: space.xl }}>
          <SectionTitle>Historique</SectionTitle>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
            {history.map((h, i) => (
              <View key={i} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99, backgroundColor: colors.surfaceAlt }}>
                <Text variant="label" tone="soft">
                  {formatDay(h.day, day)} · {RATING_LABEL[h.rating]}
                  {h.kind === 'quiz' ? ' · quiz' : h.kind === 'exam' ? ' · examen' : h.kind === 'exercise' ? ' · exercice' : ''}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 1 }}>
      <Text variant="overline" tone="muted" style={{ fontSize: 10 }}>
        {label}
      </Text>
      <Text variant="small">{value}</Text>
    </View>
  );
}

function LinkedList({ title, items }: { title: string; items: ProgramNotion[] }) {
  const { colors } = useTheme();
  const day = today();
  return (
    <View style={{ marginTop: space.xl }}>
      <SectionTitle>{title}</SectionTitle>
      <Card padded={false}>
        {items.map((p, i) => (
          <Pressable
            key={p.id}
            onPress={() => router.push(`/notion/${p.id}`)}
            scaleTo={0.99}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.md,
              padding: space.md,
              paddingHorizontal: space.lg,
              borderTopWidth: i ? 1 : 0,
              borderTopColor: colors.line,
            }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong">{p.title}</Text>
              <Text variant="small" tone="muted">
                Maîtrise {Math.round(masteryOf(p.state, day) * 100)} %
              </Text>
            </View>
            <Icon name="chevron" size={18} color={colors.muted} />
          </Pressable>
        ))}
      </Card>
    </View>
  );
}
