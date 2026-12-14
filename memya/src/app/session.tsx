import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInRight, FadeOutLeft } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { FicheView } from '@/components/content/FicheView';
import { FinishBadge, FlowHeader } from '@/components/content/FlowHeader';
import { QuestionView } from '@/components/content/QuestionView';
import { formatInterval, RatingBar, RATINGS } from '@/components/content/RatingBar';
import { Icon } from '@/components/Icon';
import { goBack } from '@/components/navigation';
import { haptic } from '@/components/Pressable';
import { Screen } from '@/components/Screen';
import { Card } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { scoreToRating, sessionQuestions, type PreparedQuestion } from '@/domain/content/quizEngine';
import { hashString, seededRng } from '@/domain/content/random';
import { EMPTY_CONTENT, type NotionContent } from '@/domain/content/types';
import { today } from '@/domain/dates';
import { buildDailyPlan, studyMinutes, type PlanItem } from '@/domain/engine/recommender';
import { previewIntervals, RATING_LABEL } from '@/domain/engine/spacedRepetition';
import { streak } from '@/domain/engine/stats';
import type { Rating } from '@/domain/types';
import {
  getNotion,
  getNotionContent,
  getProfile,
  getProgram,
  listAllNotions,
  listPrograms,
  recordReview,
  reviewDays,
  syncCards,
} from '@/db/repository';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type QueueItem = PlanItem & { retry?: boolean };
/** prompt : étude ou rappel · quiz : questions corrigées · rate : auto-évaluation (notions sans quiz). */
type Phase = 'prompt' | 'quiz' | 'rate';

const QUIZ_SIZE = 3;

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
  const [content, setContent] = useState<NotionContent | null>(null);
  const [qIndex, setQIndex] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [results, setResults] = useState<{ rating: Rating; objective: boolean }[]>([]);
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
    })().catch(() => setQueue([]));
  }, [db, notionParam]);

  const item = queue && index < queue.length ? queue[index] : null;

  // Contenu de la notion en cours (fiche, questions) ; ses cartes deviennent disponibles.
  useEffect(() => {
    if (!item) return;
    let cancelled = false;
    setContent(null);
    (async () => {
      const c = await getNotionContent(db, item.notion, item.program);
      await syncCards(db, item.notion, c);
      if (!cancelled) setContent(c);
    })().catch(() => !cancelled && setContent(EMPTY_CONTENT));
    return () => {
      cancelled = true;
    };
    // L'identité de la notion suffit : l'état de mémorisation change après la note.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, item?.notion.id, index]);

  // Chronomètre de l'activité en cours (remis à zéro à chaque notion).
  useEffect(() => {
    startedAt.current = Date.now();
    setElapsed(0);
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, [index]);

  const questions = useMemo<PreparedQuestion[]>(
    () => (item && content ? sessionQuestions(content.quiz, item.notion.id, QUIZ_SIZE, seededRng(hashString(`${item.notion.id}-${index}-${today()}`))) : []),
    [item, content, index],
  );

  const done = queue !== null && index >= queue.length;

  useEffect(() => {
    if (done && results.length) reviewDays(db).then((days) => setFinalStreak(streak(days, today())));
  }, [done, results.length, db]);

  if (queue === null) return <Screen>{null}</Screen>;

  const header = (
    <FlowHeader done={index} total={queue.length} closeLabel="Fermer la séance" />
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

  if (done || !item) {
    const success = results.filter((r) => r.rating === 'good' || r.rating === 'easy').length;
    const objective = results.filter((r) => r.objective).length;
    return (
      <Screen header={header} footer={<Button testID="session-finish" label="Terminer" onPress={goBack} />}>
        <Animated.View entering={FadeInDown.duration(500)} style={{ marginTop: space.xxl, gap: space.lg }}>
          <FinishBadge />
          <Text variant="title">Séance terminée</Text>
          <Text tone="soft">
            {success} notion{success > 1 ? 's' : ''} sur {results.length} bien retenue{success > 1 ? 's' : ''}
            {objective ? `, dont ${objective} notée${objective > 1 ? 's' : ''} par quiz` : ''}. Les prochaines révisions sont planifiées
            automatiquement.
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
            {RATINGS.map((r) => (
              <Card key={r} style={{ flexBasis: '47%', flexGrow: 1, padding: space.md, flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
                <Text variant="heading">{results.filter((x) => x.rating === r).length}</Text>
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

  const isStudy = item.kind === 'new' && !item.retry;
  const hasQuiz = questions.length > 0;
  const quizDone = answers.length === questions.length && hasQuiz;
  const score = answers.filter(Boolean).length;
  const quizRating = quizDone ? scoreToRating(score, questions.length) : null;

  const record = async (rating: Rating, objective: boolean) => {
    if (saving) return;
    setSaving(true);
    try {
      const state = await recordReview(db, item.notion, rating, objective ? 'quiz' : 'self');
      haptic(rating === 'again' ? 'light' : 'success');
      setResults((r) => [...r, { rating, objective }]);
      setQueue((q) => {
        if (!q) return q;
        const updated = q.map((x, i) => (i === index ? { ...x, notion: { ...x.notion, state } } : x));
        // Une notion ratée revient une fois en fin de séance : on teste à nouveau la mémoire à court terme.
        if (rating === 'again' && !item.retry)
          updated.push({ ...item, notion: { ...item.notion, state }, kind: 'review', retry: true, reason: 'Ratée plus tôt dans cette séance' });
        return updated;
      });
      setPhase('prompt');
      setQIndex(0);
      setChosen(null);
      setAnswers([]);
      setIndex((i) => i + 1);
    } finally {
      setSaving(false);
    }
  };

  const validate = () => {
    if (chosen === null) return;
    const ok = questions[qIndex].options[chosen]?.correct === true;
    haptic(ok ? 'success' : 'light');
    setAnswers((a) => [...a, ok]);
  };

  /* ---------- Pied de page selon la phase ---------- */
  let footer: React.ReactNode;
  if (phase === 'prompt') {
    footer = (
      <Button
        testID="session-reveal"
        label={content === null ? 'Chargement…' : hasQuiz ? (isStudy ? 'J’ai terminé, vérifier' : 'Vérifier avec un quiz') : isStudy ? 'J’ai terminé' : 'Voir le résumé'}
        disabled={content === null}
        onPress={() => setPhase(hasQuiz ? 'quiz' : 'rate')}
      />
    );
  } else if (phase === 'quiz') {
    const revealed = answers.length > qIndex;
    footer = quizDone && qIndex >= questions.length ? (
      <Button testID="session-quiz-continue" label="Continuer" onPress={() => quizRating && record(quizRating, true)} loading={saving} />
    ) : revealed ? (
      <Button testID="quiz-next" label={qIndex === questions.length - 1 ? 'Voir le résultat' : 'Question suivante'} onPress={() => { setChosen(null); setQIndex((i) => i + 1); }} />
    ) : (
      <Button testID="quiz-validate" label="Valider" disabled={chosen === null} onPress={validate} />
    );
  } else {
    footer = <RatingBar state={item.notion.state} onRate={(r) => record(r, false)} disabled={saving} prompt="Pouvez-vous l’expliquer sans vos notes ?" />;
  }

  // Après la dernière correction, qIndex dépasse la liste : on affiche le bilan du mini-quiz.
  const showQuizResult = phase === 'quiz' && quizDone && qIndex >= questions.length;

  return (
    <Screen header={header} footer={footer}>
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
          {phase === 'quiz' ? null : (
            <Text variant="small" tone="muted">
              {item.program.title}
            </Text>
          )}
          <Text variant={phase === 'quiz' ? 'heading' : 'title'} accessibilityRole="header">
            {item.notion.title}
          </Text>
          {phase === 'quiz' ? null : (
            <Text variant="small" tone="muted">
              {item.reason}
            </Text>
          )}
        </View>

        {phase === 'prompt' ? (
          isStudy && content?.fiche ? (
            <View style={{ gap: space.md }}>
              <FicheView fiche={content.fiche} />
              <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
                <Button label="Voir la vidéo" icon="film" variant="secondary" compact onPress={() => router.push(`/video?notion=${item.notion.id}`)} />
                {content.exercises.length ? (
                  <Button label="Exercice" icon="pen" variant="ghost" compact onPress={() => router.push(`/exercise?notion=${item.notion.id}`)} />
                ) : null}
              </View>
            </View>
          ) : (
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
                    Sans regarder vos notes, expliquez cette notion à voix haute ou par écrit : la définition, la méthode, un exemple. C’est
                    cet effort de mémoire qui fait retenir.
                    {hasQuiz ? ' Un court quiz vérifiera ensuite ce que vous avez retenu.' : ''}
                  </Text>
                </>
              )}
            </Card>
          )
        ) : phase === 'quiz' ? (
          showQuizResult && quizRating ? (
            <Animated.View entering={FadeIn.duration(300)}>
              <Card style={{ gap: space.sm }} testID="session-quiz-result">
                <Text variant="overline" tone="muted">
                  Résultat du quiz
                </Text>
                <Text variant="heading">
                  {score}/{questions.length} · {RATING_LABEL[quizRating]}
                </Text>
                <Text variant="small" tone="soft">
                  Note calculée à partir de vos réponses. Prochaine révision dans {formatInterval(previewIntervals(item.notion.state, today())[quizRating])}.
                </Text>
                {content?.fiche && quizRating !== 'easy' ? (
                  <View style={{ marginTop: space.xs, borderLeftWidth: 2, borderLeftColor: colors.accent, paddingLeft: space.md, gap: 4 }}>
                    <Text variant="overline" tone="muted">
                      À relire
                    </Text>
                    <Text>{content.fiche.definition}</Text>
                  </View>
                ) : null}
              </Card>
            </Animated.View>
          ) : questions[qIndex] ? (
            <Animated.View key={`q${qIndex}`} entering={FadeInRight.duration(260)} style={{ gap: space.sm }}>
              <Text variant="overline" tone="muted">
                Quiz · question {qIndex + 1} sur {questions.length}
              </Text>
              <QuestionView question={questions[qIndex]} chosen={chosen} onChoose={setChosen} reveal={answers.length > qIndex} />
            </Animated.View>
          ) : null
        ) : (
          <Animated.View entering={FadeIn.duration(300)}>
            <Card style={{ gap: space.sm }}>
              <Text variant="overline" tone="muted">
                {item.notion.summary ? 'À retenir' : 'Auto-évaluation'}
              </Text>
              <Text style={{ fontSize: 17, lineHeight: 26 }}>{item.notion.summary || 'Comparez avec votre cours : qu’avez-vous oublié ou confondu ?'}</Text>
            </Card>
          </Animated.View>
        )}
      </Animated.View>
    </Screen>
  );
}
