import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { FinishBadge, FlowHeader } from '@/components/content/FlowHeader';
import { QuestionView } from '@/components/content/QuestionView';
import { formatInterval } from '@/components/content/RatingBar';
import { goBack } from '@/components/navigation';
import { haptic } from '@/components/Pressable';
import { Screen } from '@/components/Screen';
import { Card } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { scoreToRating, sessionQuestions, type PreparedQuestion } from '@/domain/content/quizEngine';
import { seededRng } from '@/domain/content/random';
import { RATING_LABEL } from '@/domain/engine/spacedRepetition';
import type { ProgramNotion, Rating } from '@/domain/types';
import { getNotion, getNotionContent, getProgram, recordReview, saveAssessment } from '@/db/repository';
import { space } from '@/theme/tokens';

const MAX_QUESTIONS = 10;

/** Quiz d'une notion : correction immédiate, et le score met à jour la mémorisation de la notion. */
export default function Quiz() {
  const db = useSQLiteContext();
  const { notion: notionParam } = useLocalSearchParams<{ notion: string }>();
  const [notion, setNotion] = useState<ProgramNotion | null>(null);
  const [questions, setQuestions] = useState<PreparedQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [outcome, setOutcome] = useState<{ rating: Rating; interval: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const startedAt = useRef(Date.now());

  useEffect(() => {
    (async () => {
      const n = await getNotion(db, Number(notionParam));
      const program = n ? await getProgram(db, n.programId) : null;
      if (!n || !program) return setQuestions([]);
      setNotion(n);
      const content = await getNotionContent(db, n, program);
      setQuestions(sessionQuestions(content.quiz, n.id, MAX_QUESTIONS, seededRng(Date.now() % 100000)));
    })().catch(() => setQuestions([]));
  }, [db, notionParam]);

  if (questions === null) return <Screen>{null}</Screen>;
  const header = <FlowHeader done={answers.length} total={questions.length} closeLabel="Quitter le quiz" />;

  if (!questions.length || !notion) {
    return (
      <Screen header={header}>
        <View style={{ marginTop: space.xxxl, gap: space.md }}>
          <Text variant="title">Pas de quiz ici</Text>
          <Text tone="soft">Cette notion n’a pas de questions. Importez votre cours ou utilisez les flashcards.</Text>
          <Button label="Retour" variant="secondary" onPress={goBack} style={{ alignSelf: 'flex-start' }} />
        </View>
      </Screen>
    );
  }

  const finished = answers.length === questions.length && chosen === null;

  if (finished) {
    const score = answers.filter(Boolean).length;
    return (
      <Screen
        header={header}
        footer={
          <View style={{ gap: space.sm }}>
            <Button testID="quiz-finish" label="Terminer" onPress={goBack} />
            <Button label="Revoir la fiche" variant="ghost" onPress={() => router.replace(`/notion/${notion.id}`)} />
          </View>
        }
      >
        <Animated.View entering={FadeInDown.duration(500)} style={{ marginTop: space.xxl, gap: space.lg }}>
          <FinishBadge />
          <Text variant="overline" tone="muted">
            {notion.title}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
            <Text variant="hero" testID="quiz-score">
              {score}/{questions.length}
            </Text>
            <Text variant="bodyStrong" tone="soft">
              bonnes réponses
            </Text>
          </View>
          {outcome ? (
            <Card style={{ gap: space.xs }}>
              <Text variant="bodyStrong">Mémorisation : {RATING_LABEL[outcome.rating]}</Text>
              <Text variant="small" tone="soft">
                Note calculée à partir de votre score (90 % et plus : Facile, 70 % : Bien, 50 % : Difficile, en dessous : À revoir). Prochaine
                révision dans {formatInterval(outcome.interval)}.
              </Text>
            </Card>
          ) : error ? (
            <Text variant="small" tone="danger">
              {error}
            </Text>
          ) : null}
        </Animated.View>
      </Screen>
    );
  }

  const q = questions[index];
  const revealed = answers.length > index;

  const validate = async () => {
    if (chosen === null) return;
    const ok = q.options[chosen]?.correct === true;
    haptic(ok ? 'success' : 'light');
    const next = [...answers, ok];
    setAnswers(next);
    if (next.length === questions.length) {
      const score = next.filter(Boolean).length;
      const rating = scoreToRating(score, questions.length);
      try {
        const state = await recordReview(db, notion, rating, 'quiz');
        await saveAssessment(db, {
          programId: notion.programId,
          notionId: notion.id,
          kind: 'quiz',
          score,
          total: questions.length,
          durationS: (Date.now() - startedAt.current) / 1000,
          detail: next,
        });
        setOutcome({ rating, interval: state.intervalDays });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Résultat non enregistré.');
      }
    }
  };

  const goNext = () => {
    setChosen(null);
    setIndex((i) => i + 1);
  };
  const isLast = index === questions.length - 1;

  return (
    <Screen
      header={header}
      footer={
        revealed ? (
          <Button testID="quiz-next" label={isLast ? 'Voir mon résultat' : 'Question suivante'} onPress={isLast ? () => setChosen(null) : goNext} />
        ) : (
          <Button testID="quiz-validate" label="Valider" onPress={validate} disabled={chosen === null} />
        )
      }
    >
      <Animated.View key={index} entering={FadeInRight.duration(280)} style={{ marginTop: space.xl, gap: space.lg }}>
        <Text variant="overline" tone="accent">
          {q.kind === 'truefalse' ? 'Vrai ou faux' : 'Question'} {index + 1}
        </Text>
        <QuestionView question={q} chosen={chosen} onChoose={setChosen} reveal={revealed} />
      </Animated.View>
    </Screen>
  );
}
