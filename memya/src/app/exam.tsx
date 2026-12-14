import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { FlowHeader } from '@/components/content/FlowHeader';
import { QuestionView } from '@/components/content/QuestionView';
import { Icon } from '@/components/Icon';
import { goBack } from '@/components/navigation';
import { haptic } from '@/components/Pressable';
import { Screen, TopBar } from '@/components/Screen';
import { Card, Chip, Choice, SectionTitle } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { breakdownByNotion, composeExam, isCorrect, toTwenty, type AnsweredQuestion, type PreparedQuestion } from '@/domain/content/quizEngine';
import { seededRng } from '@/domain/content/random';
import type { QuizQuestion } from '@/domain/content/types';
import { RATING_LABEL } from '@/domain/engine/spacedRepetition';
import type { Program, ProgramNotion, Rating } from '@/domain/types';
import { getProgram, programContents, recordReview, saveAssessment } from '@/db/repository';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const COUNTS = [10, 20, 30];
const SECONDS_PER_QUESTION = 90;
const MIN_QUESTIONS_TO_UPDATE = 2;

type Pool = { notion: ProgramNotion; questions: QuizQuestion[] };
type Phase = 'setup' | 'run' | 'results';

function clock(s: number) {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

/** Examen blanc d'un programme : questions mêlées de toutes les notions, correction à la fin. */
export default function Exam() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { program: programParam } = useLocalSearchParams<{ program: string }>();
  const [program, setProgram] = useState<Program | null | undefined>(undefined);
  const [pools, setPools] = useState<Pool[]>([]);
  const [scope, setScope] = useState<'studied' | 'all'>('studied');
  const [count, setCount] = useState(20);
  const [timed, setTimed] = useState(true);
  const [phase, setPhase] = useState<Phase>('setup');
  const [questions, setQuestions] = useState<PreparedQuestion[]>([]);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [index, setIndex] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [updates, setUpdates] = useState<Map<number, { correct: number; total: number; rating: Rating; applied: boolean }>>(new Map());
  const [saveError, setSaveError] = useState<string | null>(null);
  const startedAt = useRef(0);
  const submitted = useRef(false);
  const endedAt = useRef(0);
  // Le chronomètre appelle submit() depuis un effet : il doit lire les réponses à jour.
  const answersRef = useRef(answers);
  answersRef.current = answers;

  useEffect(() => {
    (async () => {
      const p = await getProgram(db, Number(programParam));
      if (!p) return setProgram(null);
      const contents = await programContents(db, p);
      const ps = contents.filter((c) => c.content.quiz.length > 0).map((c) => ({ notion: c.notion, questions: c.content.quiz }));
      setPools(ps);
      if (!ps.some((x) => x.notion.state.lastReviewedAt !== null)) setScope('all');
      setProgram(p);
    })().catch(() => setProgram(null));
  }, [db, programParam]);

  const selected = pools.filter((p) => scope === 'all' || p.notion.state.lastReviewedAt !== null);
  const available = selected.reduce((n, p) => n + p.questions.length, 0);
  const effectiveCount = Math.min(count, available);

  // Chronomètre : à zéro, l'examen est rendu automatiquement.
  useEffect(() => {
    if (phase !== 'run' || !timed) return;
    const t = setInterval(() => {
      const left = Math.max(0, questions.length * SECONDS_PER_QUESTION - (Date.now() - startedAt.current) / 1000);
      setRemaining(left);
      if (left <= 0) submit();
    }, 500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, timed, questions.length]);

  if (program === undefined) return <Screen header={<TopBar />}>{null}</Screen>;
  if (program === null)
    return (
      <Screen header={<TopBar />}>
        <Text variant="heading" style={{ marginTop: space.xl }}>
          Ce programme n’existe plus.
        </Text>
      </Screen>
    );

  const start = () => {
    const exam = composeExam(
      selected.map((p) => ({ notionId: p.notion.id, questions: p.questions })),
      effectiveCount,
      seededRng(Date.now() % 1000003),
    );
    setQuestions(exam);
    setAnswers(exam.map(() => null));
    setIndex(0);
    startedAt.current = Date.now();
    submitted.current = false;
    setRemaining(exam.length * SECONDS_PER_QUESTION);
    setPhase('run');
  };

  async function submit() {
    if (submitted.current) return;
    submitted.current = true;
    endedAt.current = Date.now();
    const answered: AnsweredQuestion[] = questions.map((question, i) => ({ question, chosen: answersRef.current[i] ?? null }));
    const breakdown = breakdownByNotion(answered);
    const score = answered.filter(isCorrect).length;
    const applied = new Map<number, { correct: number; total: number; rating: Rating; applied: boolean }>();
    try {
      for (const [notionId, r] of breakdown) {
        const notion = pools.find((p) => p.notion.id === notionId)?.notion;
        const apply = !!notion && r.total >= MIN_QUESTIONS_TO_UPDATE;
        if (apply && notion) await recordReview(db, notion, r.rating, 'exam');
        applied.set(notionId, { ...r, applied: apply });
      }
      await saveAssessment(db, {
        programId: program!.id,
        notionId: null,
        kind: 'exam',
        score,
        total: questions.length,
        durationS: (endedAt.current - startedAt.current) / 1000,
        detail: answered.map((a) => ({ notionId: a.question.notionId, correct: isCorrect(a) })),
      });
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Résultat non enregistré.');
    }
    haptic('success');
    setUpdates(applied);
    setPhase('results');
  }

  /* ---------- Réglages ---------- */
  if (phase === 'setup') {
    return (
      <Screen
        header={<TopBar title={program.title} />}
        footer={
          <Button testID="exam-start" label={effectiveCount ? `Commencer · ${effectiveCount} questions` : 'Aucune question disponible'} icon="play" disabled={!effectiveCount} onPress={start} />
        }
      >
        <Text variant="title" style={{ marginTop: space.lg }} accessibilityRole="header">
          Examen blanc
        </Text>
        <Text tone="soft" style={{ marginTop: space.xs }}>
          Des questions de toutes vos notions, mélangées, sans correction avant la fin. Comme le jour J.
        </Text>

        {pools.length === 0 ? (
          <Card style={{ marginTop: space.xl, gap: space.xs }}>
            <Text variant="bodyStrong">Pas encore de questions</Text>
            <Text variant="small" tone="soft">
              Ce programme n’a pas de quiz. Les programmes du catalogue et les cours importés en ont : importez votre cours pour en obtenir.
            </Text>
          </Card>
        ) : (
          <>
            <View style={{ marginTop: space.xl }}>
              <SectionTitle>Périmètre</SectionTitle>
              <View style={{ gap: space.sm }}>
                <Choice
                  testID="exam-scope-studied"
                  title="Notions déjà étudiées"
                  hint={`${pools.filter((p) => p.notion.state.lastReviewedAt !== null).length} notion(s)`}
                  selected={scope === 'studied'}
                  onPress={() => setScope('studied')}
                />
                <Choice testID="exam-scope-all" title="Tout le programme" hint={`${pools.length} notion(s)`} selected={scope === 'all'} onPress={() => setScope('all')} />
              </View>
            </View>
            <View style={{ marginTop: space.xl }}>
              <SectionTitle>Nombre de questions</SectionTitle>
              <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
                {COUNTS.map((c) => (
                  <Chip key={c} testID={`exam-count-${c}`} label={`${c}`} selected={count === c} onPress={() => setCount(c)} />
                ))}
              </View>
              {available < count ? (
                <Text variant="small" tone="muted" style={{ marginTop: space.sm }}>
                  {available} question{available > 1 ? 's' : ''} disponible{available > 1 ? 's' : ''} dans ce périmètre.
                </Text>
              ) : null}
            </View>
            <View style={{ marginTop: space.xl }}>
              <SectionTitle>Temps</SectionTitle>
              <Choice
                testID="exam-timed"
                title="Chronométré"
                hint={`1 min 30 par question · ${clock(effectiveCount * SECONDS_PER_QUESTION)} au total`}
                selected={timed}
                multi
                onPress={() => setTimed((t) => !t)}
              />
            </View>
          </>
        )}
      </Screen>
    );
  }

  /* ---------- Résultats ---------- */
  if (phase === 'results') {
    const answered: AnsweredQuestion[] = questions.map((question, i) => ({ question, chosen: answers[i] ?? null }));
    const score = answered.filter(isCorrect).length;
    const duration = (endedAt.current - startedAt.current) / 1000;
    const rows = [...updates.entries()]
      .map(([id, r]) => ({ notion: pools.find((p) => p.notion.id === id)?.notion, ...r }))
      .sort((a, b) => a.correct / a.total - b.correct / b.total);
    return (
      <Screen header={<TopBar title="Résultat" onBack={goBack} />} footer={<Button testID="exam-finish" label="Terminer" onPress={goBack} />}>
        <Animated.View entering={FadeInDown.duration(500)} style={{ marginTop: space.lg, gap: space.lg }}>
          <Text variant="overline" tone="muted">
            Examen blanc · {program.title}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
            <Text variant="hero" testID="exam-grade">
              {String(toTwenty(score, questions.length)).replace('.', ',')}
            </Text>
            <Text variant="heading" tone="muted">
              / 20
            </Text>
          </View>
          <Text tone="soft">
            {score} bonne{score > 1 ? 's' : ''} réponse{score > 1 ? 's' : ''} sur {questions.length}, en {clock(duration)}.
          </Text>
          {saveError ? (
            <Text variant="small" tone="danger">
              {saveError}
            </Text>
          ) : null}
        </Animated.View>

        <View style={{ marginTop: space.xl }}>
          <SectionTitle>Par notion</SectionTitle>
          <Card padded={false}>
            {rows.map((r, i) => (
              <View key={r.notion?.id ?? i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, paddingHorizontal: space.lg, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong">{r.notion?.title ?? 'Notion'}</Text>
                  <Text variant="small" tone="muted">
                    {r.applied ? `Mémorisation mise à jour : ${RATING_LABEL[r.rating]}` : 'Une seule question : pas assez pour mettre à jour'}
                  </Text>
                </View>
                <Text variant="subheading" style={{ color: r.correct === r.total ? colors.stageMastered : r.correct / r.total < 0.5 ? colors.accent : colors.ink }}>
                  {r.correct}/{r.total}
                </Text>
              </View>
            ))}
          </Card>
        </View>

        <View style={{ marginTop: space.xl, gap: space.lg }}>
          <SectionTitle>Correction</SectionTitle>
          {answered.map((a, i) => (
            <Card key={i} style={{ gap: space.sm }}>
              <Text variant="overline" tone={isCorrect(a) ? 'muted' : 'accent'}>
                Question {i + 1} · {isCorrect(a) ? 'juste' : a.chosen === null ? 'sans réponse' : 'à revoir'}
              </Text>
              <QuestionView question={a.question} chosen={a.chosen} reveal />
            </Card>
          ))}
        </View>
      </Screen>
    );
  }

  /* ---------- Épreuve ---------- */
  const q = questions[index];
  const answeredCount = answers.filter((a) => a !== null).length;
  const isLast = index === questions.length - 1;
  return (
    <Screen
      header={
        <FlowHeader
          done={index}
          total={questions.length}
          closeLabel="Abandonner l’examen"
          right={
            timed ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 56, justifyContent: 'flex-end' }}>
                <Icon name="timer" size={15} color={remaining < 60 ? colors.accent : colors.muted} />
                <Text variant="label" style={{ color: remaining < 60 ? colors.accent : colors.muted }} accessibilityLabel={`Temps restant ${clock(remaining)}`}>
                  {clock(remaining)}
                </Text>
              </View>
            ) : undefined
          }
        />
      }
      footer={
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button label="Précédente" variant="secondary" icon="back" disabled={index === 0} onPress={() => setIndex((i) => i - 1)} style={{ flex: 1 }} />
          {isLast ? (
            <Button testID="exam-submit" label={`Rendre (${answeredCount}/${questions.length})`} onPress={submit} style={{ flex: 1.4 }} />
          ) : (
            <Button testID="exam-next" label="Suivante" iconRight="chevron" onPress={() => setIndex((i) => i + 1)} style={{ flex: 1.4 }} />
          )}
        </View>
      }
    >
      <Animated.View key={index} entering={FadeInRight.duration(260)} style={{ marginTop: space.xl, gap: space.lg }}>
        <Text variant="overline" tone="accent">
          Question {index + 1} sur {questions.length}
        </Text>
        <QuestionView
          question={q}
          chosen={answers[index] ?? null}
          onChoose={(c) => setAnswers((a) => a.map((x, i) => (i === index ? c : x)))}
          reveal={false}
        />
      </Animated.View>
      <View style={{ marginTop: space.xl, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }} accessibilityLabel={`${answeredCount} questions répondues sur ${questions.length}`}>
        {questions.map((_, i) => (
          <View
            key={i}
            style={{
              width: 10,
              height: 10,
              borderRadius: radius.pill,
              backgroundColor: answers[i] !== null ? colors.ink : 'transparent',
              borderWidth: 1.5,
              borderColor: i === index ? colors.accent : answers[i] !== null ? colors.ink : colors.lineStrong,
            }}
          />
        ))}
      </View>
    </Screen>
  );
}
