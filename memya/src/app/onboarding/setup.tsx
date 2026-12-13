import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeInRight, FadeOutLeft } from 'react-native-reanimated';

import { Button, IconButton } from '@/components/Button';
import { haptic } from '@/components/Pressable';
import { StepDots } from '@/components/Progress';
import { Screen } from '@/components/Screen';
import { Card, Chip, Choice, TextField } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { DAILY_MINUTES, DIFFICULTIES, GOALS, STAGES, stageTitle } from '@/domain/catalog/meta';
import type { DifficultyKey, GoalKey, Profile, SchoolStage } from '@/domain/types';
import { getProfile, saveProfile } from '@/db/repository';
import { space } from '@/theme/tokens';

type Draft = Omit<Profile, 'createdAt'>;

const EMPTY: Draft = {
  firstName: '',
  stage: 'lycee',
  grade: '',
  institution: '',
  track: '',
  goals: [],
  difficulties: [],
  dailyMinutes: 30,
  daysPerWeek: 5,
};

const STEPS = ['name', 'stage', 'track', 'goals', 'difficulties', 'rhythm', 'recap'] as const;
type Step = (typeof STEPS)[number];

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export default function Setup() {
  const db = useSQLiteContext();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const editing = edit === '1';
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const step: Step = STEPS[index];
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  useEffect(() => {
    if (!editing) return;
    getProfile(db).then((p) => {
      if (!p) return;
      const { createdAt: c, ...rest } = p;
      setDraft(rest);
      setCreatedAt(c);
    });
  }, [db, editing]);

  const stage = STAGES.find((s) => s.key === draft.stage)!;

  const valid = useMemo(() => {
    switch (step) {
      case 'name':
        return draft.firstName.trim().length > 0;
      case 'stage':
        return draft.grade !== '';
      case 'goals':
        return draft.goals.length > 0;
      default:
        return true;
    }
  }, [step, draft]);

  const back = () => {
    if (index === 0) return router.canGoBack() ? router.back() : router.replace('/');
    setIndex(index - 1);
  };

  const next = async () => {
    if (!valid) return;
    if (index < STEPS.length - 1) return setIndex(index + 1);
    setSaving(true);
    try {
      await saveProfile(db, { ...draft, createdAt: createdAt ?? new Date().toISOString() });
      haptic('success');
      if (editing) router.back();
      else router.replace('/program/new?first=1');
    } catch (e) {
      setSaveError(`Votre profil n’a pas pu être enregistré. ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  const ctaLabel =
    step === 'recap' ? (editing ? 'Enregistrer' : 'Créer mon premier programme') : step === 'difficulties' && draft.difficulties.length === 0 ? 'Passer' : 'Continuer';

  return (
    <Screen
      header={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.xs, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
          <IconButton icon="back" label={index === 0 ? 'Retour' : 'Étape précédente'} onPress={back} />
          <StepDots count={STEPS.length} index={index} />
          <Text variant="label" tone="muted" style={{ minWidth: 36, textAlign: 'right' }}>
            {index + 1}/{STEPS.length}
          </Text>
        </View>
      }
      footer={
        <View style={{ gap: space.sm }}>
          {saveError ? (
            <Text variant="small" tone="danger" accessibilityLiveRegion="polite">
              {saveError}
            </Text>
          ) : null}
          <Button testID="setup-next" label={ctaLabel} onPress={next} disabled={!valid} loading={saving} />
        </View>
      }
    >
      <Animated.View key={step} entering={FadeInRight.duration(320)} exiting={FadeOutLeft.duration(160)} style={{ gap: space.xl, paddingTop: space.lg }}>
        {step === 'name' && (
          <>
            <Question title="Comment vous appelez-vous ?" subtitle="Votre prénom sert seulement à personnaliser l’application." />
            <TextField
              testID="field-name"
              label="Prénom"
              value={draft.firstName}
              onChangeText={(firstName) => set({ firstName })}
              placeholder="Votre prénom"
              autoFocus
              autoCapitalize="words"
              autoComplete="given-name"
              returnKeyType="next"
              onSubmitEditing={next}
              maxLength={40}
            />
          </>
        )}

        {step === 'stage' && (
          <>
            <Question title="Où en êtes-vous dans vos études ?" subtitle="Les matières proposées s’adaptent à votre niveau." />
            <View style={{ gap: space.sm }}>
              {STAGES.map((s) => (
                <Choice
                  key={s.key}
                  testID={`stage-${s.key}`}
                  title={s.title}
                  hint={s.hint}
                  selected={draft.stage === s.key}
                  onPress={() => set({ stage: s.key as SchoolStage, grade: draft.stage === s.key ? draft.grade : '' })}
                />
              ))}
            </View>
            <Animated.View key={draft.stage} entering={FadeIn.duration(250)} style={{ gap: space.sm }}>
              <Text variant="label" tone="soft">
                Votre année
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
                {stage.grades.map((g) => (
                  <Chip key={g} testID={`grade-${g}`} label={g} selected={draft.grade === g} onPress={() => set({ grade: g })} />
                ))}
              </View>
            </Animated.View>
          </>
        )}

        {step === 'track' && (
          <>
            <Question title="Votre formation" subtitle="Facultatif. Ces informations restent sur votre appareil." />
            <TextField
              label={draft.stage === 'college' || draft.stage === 'lycee' ? 'Établissement' : 'Établissement ou organisme'}
              value={draft.institution}
              onChangeText={(institution) => set({ institution })}
              placeholder="Ex. Lycée Jean-Moulin"
              maxLength={80}
            />
            <TextField
              label="Filière ou spécialité"
              value={draft.track}
              onChangeText={(track) => set({ track })}
              placeholder={
                draft.stage === 'lycee'
                  ? 'Ex. Générale, spécialités maths et SES'
                  : draft.stage === 'college'
                    ? 'Ex. Section européenne'
                    : 'Ex. BTS SIO option SISR'
              }
              maxLength={80}
            />
          </>
        )}

        {step === 'goals' && (
          <>
            <Question title="Qu’est-ce qui vous amène ?" subtitle="Plusieurs réponses possibles." />
            <View style={{ gap: space.sm }}>
              {GOALS.map((g) => (
                <Choice
                  key={g.key}
                  testID={`goal-${g.key}`}
                  multi
                  title={g.title}
                  hint={g.hint}
                  selected={draft.goals.includes(g.key)}
                  onPress={() => set({ goals: toggle<GoalKey>(draft.goals, g.key) })}
                />
              ))}
            </View>
          </>
        )}

        {step === 'difficulties' && (
          <>
            <Question
              title="Qu’est-ce qui vous freine le plus ?"
              subtitle="Facultatif. MEMYA vous donnera des conseils ciblés sur l’accueil."
            />
            <View style={{ gap: space.sm }}>
              {DIFFICULTIES.map((d) => (
                <Choice
                  key={d.key}
                  multi
                  title={d.title}
                  selected={draft.difficulties.includes(d.key)}
                  onPress={() => set({ difficulties: toggle<DifficultyKey>(draft.difficulties, d.key) })}
                />
              ))}
            </View>
          </>
        )}

        {step === 'rhythm' && (
          <>
            <Question title="Votre rythme" subtitle="Soyez réaliste : la régularité compte plus que la durée." />
            <View style={{ gap: space.sm }}>
              <Text variant="label" tone="soft">
                Temps par jour d’étude
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
                {DAILY_MINUTES.map((m) => (
                  <Chip key={m} testID={`minutes-${m}`} label={`${m} min`} selected={draft.dailyMinutes === m} onPress={() => set({ dailyMinutes: m })} />
                ))}
              </View>
            </View>
            <View style={{ gap: space.sm }}>
              <Text variant="label" tone="soft">
                Jours d’étude par semaine
              </Text>
              <View style={{ flexDirection: 'row', gap: space.xs }}>
                {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <Chip key={d} testID={`days-${d}`} label={String(d)} selected={draft.daysPerWeek === d} onPress={() => set({ daysPerWeek: d })} />
                ))}
              </View>
            </View>
            <Card style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
              <Text variant="number" style={{ fontSize: 36, lineHeight: 40 }}>
                {formatHours(draft.dailyMinutes * draft.daysPerWeek)}
              </Text>
              <Text tone="soft">par semaine</Text>
            </Card>
          </>
        )}

        {step === 'recap' && (
          <>
            <Question
              title={`Enchanté, ${draft.firstName.trim()}.`}
              subtitle={editing ? 'Vérifiez vos informations avant d’enregistrer.' : 'Voici votre profil. Prochaine étape : votre premier programme.'}
            />
            <Card style={{ gap: space.md }}>
              <Row label="Niveau" value={`${stageTitle(draft.stage)} · ${draft.grade}`} onEdit={() => setIndex(1)} />
              <Row
                label="Formation"
                value={[draft.institution, draft.track].filter(Boolean).join(' · ') || 'Non renseignée'}
                onEdit={() => setIndex(2)}
              />
              <Row
                label="Objectifs"
                value={draft.goals.map((g) => GOALS.find((x) => x.key === g)!.title).join(', ')}
                onEdit={() => setIndex(3)}
              />
              <Row
                label="Points à travailler"
                value={draft.difficulties.map((d) => DIFFICULTIES.find((x) => x.key === d)!.title).join(', ') || 'Aucun'}
                onEdit={() => setIndex(4)}
              />
              <Row
                label="Rythme"
                value={`${draft.dailyMinutes} min, ${draft.daysPerWeek} jour${draft.daysPerWeek > 1 ? 's' : ''} par semaine`}
                onEdit={() => setIndex(5)}
              />
            </Card>
          </>
        )}
      </Animated.View>
    </Screen>
  );
}

function formatHours(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

function Question({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text tone="soft">{subtitle}</Text> : null}
    </View>
  );
}

function Row({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="overline" tone="muted">
          {label}
        </Text>
        <Text>{value}</Text>
      </View>
      <Button label="Modifier" variant="ghost" compact onPress={onEdit} />
    </View>
  );
}
