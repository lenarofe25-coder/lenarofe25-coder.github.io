import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { FinishBadge, FlowHeader } from '@/components/content/FlowHeader';
import { formatInterval, RatingBar } from '@/components/content/RatingBar';
import { goBack } from '@/components/navigation';
import { haptic } from '@/components/Pressable';
import { Screen } from '@/components/Screen';
import { Card, TextField } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import type { Exercise } from '@/domain/content/types';
import { RATING_LABEL } from '@/domain/engine/spacedRepetition';
import type { ProgramNotion, Rating } from '@/domain/types';
import { getNotion, getNotionContent, getProgram, recordReview } from '@/db/repository';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

/**
 * Exercice d'une notion : on cherche, on peut écrire sa réponse, puis la correction se dévoile
 * étape par étape. Une rédaction ne se corrige pas automatiquement : l'élève compare et se note.
 */
export default function ExerciseScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { notion: notionParam } = useLocalSearchParams<{ notion: string }>();
  const [data, setData] = useState<{ notion: ProgramNotion; exercises: Exercise[] } | null | undefined>(undefined);
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState('');
  const [shownSteps, setShownSteps] = useState(0);
  const [result, setResult] = useState<{ rating: Rating; interval: number } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const notion = await getNotion(db, Number(notionParam));
      const program = notion ? await getProgram(db, notion.programId) : null;
      if (!notion || !program) return setData(null);
      setData({ notion, exercises: (await getNotionContent(db, notion, program)).exercises });
    })().catch(() => setData(null));
  }, [db, notionParam]);

  if (data === undefined) return <Screen>{null}</Screen>;
  if (data === null || !data.exercises.length) {
    return (
      <Screen header={<FlowHeader done={0} total={1} />}>
        <View style={{ marginTop: space.xxxl, gap: space.md }}>
          <Text variant="title">Pas d’exercice ici</Text>
          <Text tone="soft">Cette notion n’a pas d’exercice corrigé.</Text>
          <Button label="Retour" variant="secondary" onPress={goBack} style={{ alignSelf: 'flex-start' }} />
        </View>
      </Screen>
    );
  }

  const ex = data.exercises[index];
  const allShown = shownSteps > ex.steps.length; // steps + réponse finale

  if (result) {
    return (
      <Screen header={<FlowHeader done={1} total={1} />} footer={<Button testID="exercise-finish" label="Terminer" onPress={goBack} />}>
        <Animated.View entering={FadeInDown.duration(500)} style={{ marginTop: space.xxl, gap: space.lg }}>
          <FinishBadge />
          <Text variant="title">Exercice terminé</Text>
          <Text tone="soft">
            Vous vous êtes noté « {RATING_LABEL[result.rating]} ». Prochaine révision de « {data.notion.title} » dans {formatInterval(result.interval)}.
          </Text>
        </Animated.View>
      </Screen>
    );
  }

  const rate = async (rating: Rating) => {
    if (saving) return;
    setSaving(true);
    try {
      const state = await recordReview(db, data.notion, rating, 'exercise');
      haptic('success');
      setResult({ rating, interval: state.intervalDays });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      header={<FlowHeader done={allShown ? 1 : 0} total={1} closeLabel="Quitter l’exercice" right={<View style={{ minWidth: 36 }} />} />}
      footer={
        allShown ? (
          <RatingBar state={data.notion.state} onRate={rate} disabled={saving} prompt="Comparez avec votre réponse : comment vous en êtes-vous sorti ?" testPrefix="exercise-rate" />
        ) : (
          <Button
            testID="exercise-step"
            label={shownSteps === 0 ? 'Voir la correction' : shownSteps < ex.steps.length ? 'Étape suivante' : 'Voir la réponse finale'}
            onPress={() => setShownSteps((n) => n + 1)}
          />
        )
      }
    >
      <View style={{ marginTop: space.xl, gap: space.lg }}>
        <Text variant="overline" tone="accent">
          Exercice{data.exercises.length > 1 ? ` ${index + 1}/${data.exercises.length}` : ''} · {data.notion.title}
        </Text>
        <Text variant="subheading" style={{ fontSize: 19, lineHeight: 27 }} accessibilityRole="header">
          {ex.statement}
        </Text>
        {shownSteps === 0 ? (
          <TextField
            testID="exercise-draft"
            label="Votre réponse (facultatif, reste sur l’appareil)"
            value={draft}
            onChangeText={setDraft}
            placeholder="Cherchez d’abord, puis comparez avec la correction."
            multiline
            style={{ minHeight: 120, textAlignVertical: 'top' }}
          />
        ) : draft.trim() ? (
          <Card style={{ gap: 4, backgroundColor: colors.surfaceAlt, borderColor: 'transparent' }}>
            <Text variant="overline" tone="muted">
              Votre réponse
            </Text>
            <Text tone="soft">{draft}</Text>
          </Card>
        ) : null}

        {shownSteps > 0 ? (
          <View style={{ gap: space.sm }}>
            {ex.steps.slice(0, shownSteps).map((step, i) => (
              <Animated.View key={i} entering={FadeInDown.duration(300)} style={{ flexDirection: 'row', gap: space.md }}>
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
                  <Text variant="label" style={{ color: colors.bg }}>
                    {i + 1}
                  </Text>
                </View>
                <Text style={{ flex: 1 }}>{step}</Text>
              </Animated.View>
            ))}
            {allShown ? (
              <Animated.View entering={FadeInDown.duration(300)} style={{ marginTop: space.sm, borderRadius: radius.md, padding: space.md, backgroundColor: colors.accentSoft, gap: 4 }}>
                <Text variant="overline" tone="accent">
                  Réponse
                </Text>
                <Text variant="bodyStrong" style={{ fontFamily: ex.answer.includes('\n') ? Platform.select({ ios: 'Menlo', default: 'monospace' }) : undefined }}>
                  {ex.answer}
                </Text>
              </Animated.View>
            ) : null}
          </View>
        ) : null}
        {data.exercises.length > 1 && allShown ? (
          <Button
            label="Exercice suivant"
            variant="ghost"
            onPress={() => {
              setIndex((i) => (i + 1) % data.exercises.length);
              setShownSteps(0);
              setDraft('');
            }}
          />
        ) : null}
      </View>
    </Screen>
  );
}
