import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { ConfirmButton } from '@/components/ConfirmButton';
import { Icon } from '@/components/Icon';
import { goBack } from '@/components/navigation';
import { ProgressRing, StageBadge, StageBar, useStageColors } from '@/components/Progress';
import { Pressable } from '@/components/Pressable';
import { Screen, TopBar } from '@/components/Screen';
import { SubjectPicker, subjectChoiceValid } from '@/components/subjects/SubjectPicker';
import { Card, SectionTitle, TextField } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { diffDays, formatDay, formatLongDay, today } from '@/domain/dates';
import { replanRemaining } from '@/domain/engine/programBuilder';
import { isUnlocked, nextInProgram } from '@/domain/engine/recommender';
import { masteryOf, stageOf } from '@/domain/engine/spacedRepetition';
import { programProgress, scheduleDelta } from '@/domain/engine/stats';
import {
  deleteProgram,
  getProgram,
  listAssessments,
  listDocuments,
  listNotions,
  listSubjects,
  programContents,
  renameProgram,
  resolveSubject,
  setProgramArchived,
  setProgramSubject,
  updatePlannedDates,
  type SubjectChoice,
} from '@/db/repository';
import { entitlementsFor } from '@/features/entitlements';
import { toTwenty } from '@/domain/content/quizEngine';
import { useFocusData } from '@/db/useData';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

export default function ProgramDetail() {
  const { id, created } = useLocalSearchParams<{ id: string; created?: string }>();
  const programId = Number(id);
  const { colors } = useTheme();
  const stageColors = useStageColors();
  const { data, reload, db } = useFocusData(
    async (db) => {
      const [program, notions, documents, exams, subjects] = await Promise.all([
        getProgram(db, programId),
        listNotions(db, programId),
        listDocuments(db, programId),
        listAssessments(db, { programId, kind: 'exam', limit: 3 }),
        listSubjects(db),
      ]);
      const contents = program ? await programContents(db, program) : [];
      const questions = contents.reduce((n, c) => n + c.content.quiz.length, 0);
      const cards = contents.reduce((n, c) => n + c.content.cards.length, 0);
      const withFiche = new Set(contents.filter((c) => c.content.fiche).map((c) => c.notion.id));
      return { program, notions, documents, exams, questions, cards, withFiche, subjects };
    },
    [programId],
  );
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [move, setMove] = useState<SubjectChoice | null>(null);
  const [saving, setSaving] = useState(false);

  if (!data) return <Screen header={<TopBar />}>{null}</Screen>;
  const { program, notions, documents, exams, questions, cards, withFiche, subjects } = data;
  const subject = subjects.find((s) => s.id === program?.subjectId) ?? null;
  if (!program) {
    return (
      <Screen header={<TopBar />}>
        <Text variant="heading" style={{ marginTop: space.xl }}>
          Ce cours n’existe plus.
        </Text>
      </Screen>
    );
  }

  const day = today();
  const progress = programProgress(notions, day);
  const delta = scheduleDelta(notions, day);
  const next = nextInProgram(notions, day);
  // La vidéo proposée : la prochaine notion à travailler si elle a une fiche, sinon la première qui en a une.
  const videoNotion = (next && withFiche.has(next.id) ? next : null) ?? notions.find((n) => withFiche.has(n.id)) ?? null;
  const examIn = program.examDate ? diffDays(day, program.examDate) : null;

  const canCreateSubject = entitlementsFor('free').canCreateSubject(subjects.length);
  const openEdit = () => {
    setTitle(program.title);
    setMove(program.subjectId ? { id: program.subjectId } : null);
    setEditing(true);
  };
  const saveEdit = async () => {
    setSaving(true);
    try {
      if (title.trim() && title.trim() !== program.title) await renameProgram(db, program.id, title);
      if (move && subjectChoiceValid(move, canCreateSubject)) {
        const target = await resolveSubject(db, move);
        if (target !== program.subjectId) await setProgramSubject(db, program.id, target);
      }
      setEditing(false);
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const replan = async () => {
    await updatePlannedDates(db, replanRemaining(notions, program.dailyMinutes, program.daysPerWeek, day));
    await reload();
  };

  return (
    <Screen
      header={<TopBar title={program.title} />}
      footer={
        program.archived ? (
          <Button
            label="Réactiver le cours"
            icon="repeat"
            onPress={async () => {
              await setProgramArchived(db, program.id, false);
              await reload();
            }}
          />
        ) : next ? (
          <Button
            testID="program-continue"
            label={next.state.dueDate ? `Réviser : ${next.title}` : `Commencer : ${next.title}`}
            icon="play"
            onPress={() => router.push(`/session?notion=${next.id}`)}
          />
        ) : undefined
      }
    >
      {created ? (
        <Animated.View entering={FadeInDown.duration(400)} style={{ marginTop: space.md }}>
          <Card style={{ flexDirection: 'row', gap: space.md, backgroundColor: colors.accentSoft, borderColor: 'transparent' }}>
            <Icon name="check" size={22} color={colors.accent} />
            <Text tone="soft" style={{ flex: 1 }}>
              Cours créé{subject ? ` dans « ${subject.name} »` : ''}. Vos séances apparaissent chaque jour dans l’onglet Aujourd’hui.
            </Text>
          </Card>
        </Animated.View>
      ) : null}

      {subject ? (
        <Pressable
          testID="program-subject"
          onPress={() => router.push(`/subject/${subject.id}`)}
          accessibilityLabel={`Matière ${subject.name}`}
          style={{ marginTop: space.md, flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start' }}
        >
          <Icon name="folder" size={16} color={colors.muted} />
          <Text variant="label" tone="muted">
            {subject.name}
          </Text>
        </Pressable>
      ) : null}

      <Animated.View entering={FadeInDown.delay(60).duration(400)} style={{ marginTop: space.lg, gap: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <ProgressRing value={progress.mastery} size={116} label="maîtrise" />
          <View style={{ flex: 1, gap: space.xs }}>
            <Text variant="overline" tone="muted">
              {program.levelLabel}
            </Text>
            <Text variant="heading">
              {progress.byStage.mastered} / {progress.total} notions maîtrisées
            </Text>
            <Text variant="small" tone="soft">
              {delta < 0
                ? `${-delta} jour${delta < -1 ? 's' : ''} de retard sur le planning`
                : delta > 0
                  ? `${delta} jour${delta > 1 ? 's' : ''} d’avance sur le planning`
                  : 'Dans les temps'}
            </Text>
          </View>
        </View>
        <StageBar byStage={progress.byStage} legend />
      </Animated.View>

      {examIn !== null ? (
        <Card style={{ marginTop: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Icon name="calendar" size={22} color={colors.ink} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">
              {examIn > 0 ? `Examen dans ${examIn} jour${examIn > 1 ? 's' : ''}` : examIn === 0 ? 'Examen aujourd’hui' : 'Examen passé'}
            </Text>
            <Text variant="small" tone="muted">
              {formatLongDay(program.examDate!)}
            </Text>
          </View>
        </Card>
      ) : null}

      {!program.archived && (questions > 0 || cards > 0) ? (
        <View style={{ marginTop: space.lg, flexDirection: 'row', gap: space.sm }}>
          {questions > 0 ? (
            <Pressable
              testID="program-exam"
              onPress={() => router.push(`/exam?program=${program.id}`)}
              scaleTo={0.98}
              accessibilityLabel={`Examen blanc, ${questions} questions disponibles`}
              style={{ flex: 1, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, gap: space.sm }}
            >
              <Icon name="timer" size={22} color={colors.accent} />
              <View style={{ gap: 2 }}>
                <Text variant="bodyStrong">Examen blanc</Text>
                <Text variant="small" tone="muted">
                  {exams[0] ? `Dernier : ${String(toTwenty(exams[0].score, exams[0].total)).replace('.', ',')}/20` : `${questions} questions`}
                </Text>
              </View>
            </Pressable>
          ) : null}
          {cards > 0 ? (
            <Pressable
              testID="program-cards"
              onPress={() => router.push(`/flashcards?program=${program.id}`)}
              scaleTo={0.98}
              accessibilityLabel="Flashcards du cours"
              style={{ flex: 1, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, gap: space.sm }}
            >
              <Icon name="cards" size={22} color={colors.ink} />
              <View style={{ gap: 2 }}>
                <Text variant="bodyStrong">Flashcards</Text>
                <Text variant="small" tone="muted">
                  Cartes du jour
                </Text>
              </View>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {!program.archived && videoNotion ? (
        <Pressable
          testID="program-video"
          onPress={() => router.push(`/video?program=${program.id}&start=${videoNotion.id}`)}
          scaleTo={0.98}
          accessibilityLabel={`Film du cours, à partir de ${videoNotion.title}`}
          style={{ marginTop: space.sm, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}
        >
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="film" size={20} color={colors.accent} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="bodyStrong">Film du cours</Text>
            <Text variant="small" tone="muted" numberOfLines={1}>
              Toutes les notions en vidéo · reprend à « {videoNotion.title} »
            </Text>
          </View>
          <Icon name="chevron" size={18} color={colors.muted} />
        </Pressable>
      ) : null}

      {documents.length || program.source === 'import' ? (
        <View style={{ marginTop: space.lg, gap: space.xs }}>
          {documents.map((d, i) => (
            <View key={`${d.file_name}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Icon name="doc" size={16} color={colors.muted} />
              <Text variant="small" tone="muted" style={{ flex: 1 }} numberOfLines={1}>
                {d.file_name} · {d.char_count.toLocaleString('fr-FR')} caractères
              </Text>
            </View>
          ))}
          {!program.archived ? (
            <Button
              testID="program-add-document"
              compact
              variant="ghost"
              icon="upload"
              label="Ajouter un document à ce cours"
              onPress={() => router.push(`/import?program=${program.id}`)}
              style={{ alignSelf: 'flex-start' }}
            />
          ) : null}
        </View>
      ) : null}

      {progress.behind > 0 && !program.archived ? (
        <Card style={{ marginTop: space.md, gap: space.sm, backgroundColor: colors.surfaceAlt, borderColor: 'transparent' }}>
          <Text variant="bodyStrong">
            {progress.behind} notion{progress.behind > 1 ? 's' : ''} en retard
          </Text>
          <Text variant="small" tone="soft">
            Replanifiez les notions non commencées à partir d’aujourd’hui, au même rythme ({program.dailyMinutes} min,{' '}
            {program.daysPerWeek} j/sem.).
          </Text>
          <Button testID="program-replan" compact variant="secondary" icon="repeat" label="Replanifier" onPress={replan} style={{ alignSelf: 'flex-start' }} />
        </Card>
      ) : null}

      <View style={{ marginTop: space.xxl }}>
        <SectionTitle>Parcours</SectionTitle>
        <View>
          {notions.map((n, i) => {
            const stage = stageOf(n.state);
            const locked = !isUnlocked(n, notions) && n.state.lastReviewedAt === null;
            const isNext = next?.id === n.id;
            return (
              <Pressable
                key={n.id}
                testID={`notion-row-${i}`}
                onPress={() => router.push(`/notion/${n.id}`)}
                scaleTo={0.99}
                accessibilityLabel={`${n.title}, ${locked ? 'verrouillée' : stage}`}
                style={{ flexDirection: 'row', gap: space.md }}
              >
                {/* fil du parcours */}
                <View style={{ alignItems: 'center', width: 22 }}>
                  <View style={{ width: 2, height: 16, backgroundColor: i === 0 ? 'transparent' : colors.line }} />
                  <View
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 7,
                      backgroundColor: stage === 'new' ? colors.bg : stageColors[stage],
                      borderWidth: 2,
                      borderColor: isNext ? colors.accent : stage === 'new' ? colors.lineStrong : stageColors[stage],
                    }}
                  />
                  <View style={{ width: 2, flex: 1, backgroundColor: i === notions.length - 1 ? 'transparent' : colors.line }} />
                </View>
                <View
                  style={{
                    flex: 1,
                    marginVertical: 6,
                    padding: space.md,
                    borderRadius: radius.md,
                    backgroundColor: isNext ? colors.surface : 'transparent',
                    borderWidth: isNext ? 1 : 0,
                    borderColor: colors.line,
                    gap: 4,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                    <Text variant="bodyStrong" style={{ flex: 1, opacity: locked ? 0.55 : 1 }} numberOfLines={2}>
                      {n.title}
                    </Text>
                    {locked ? <Icon name="lock" size={16} color={colors.muted} /> : null}
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                    <StageBadge stage={stage} />
                    <Text variant="small" tone="muted">
                      {n.state.dueDate
                        ? `Révision ${formatDay(n.state.dueDate, day)}`
                        : n.plannedDate
                          ? `Prévue ${formatDay(n.plannedDate, day)}`
                          : ''}
                      {stage !== 'new' ? ` · ${Math.round(masteryOf(n.state, day) * 100)} %` : ''}
                    </Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {editing ? (
        <Card style={{ marginTop: space.xxl, gap: space.md }} testID="program-edit">
          <TextField testID="program-title" label="Nom du cours" value={title} onChangeText={setTitle} maxLength={80} />
          <View style={{ gap: space.xs }}>
            <Text variant="label" tone="soft">
              Matière
            </Text>
            <SubjectPicker subjects={subjects} value={move} onChange={setMove} canCreateNew={canCreateSubject} />
          </View>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button
              testID="program-edit-save"
              compact
              icon="check"
              label="Enregistrer"
              onPress={saveEdit}
              loading={saving}
              disabled={!title.trim() || (move !== null && !subjectChoiceValid(move, canCreateSubject))}
            />
            <Button compact variant="ghost" label="Annuler" onPress={() => setEditing(false)} />
          </View>
        </Card>
      ) : null}

      <View style={{ marginTop: editing ? space.lg : space.xxl, flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {!editing ? <Button testID="program-edit-open" variant="secondary" icon="edit" label="Renommer ou déplacer" onPress={openEdit} /> : null}
        {!program.archived ? (
          <ConfirmButton
            icon="archive"
            label="Archiver"
            confirmLabel="Confirmer l’archivage"
            onConfirm={async () => {
              await setProgramArchived(db, program.id, true);
              goBack();
            }}
          />
        ) : null}
        <ConfirmButton
          testID="program-delete"
          icon="trash"
          label="Supprimer"
          confirmLabel="Supprimer définitivement"
          onConfirm={async () => {
            await deleteProgram(db, program.id);
            goBack();
          }}
        />
      </View>
    </Screen>
  );
}
