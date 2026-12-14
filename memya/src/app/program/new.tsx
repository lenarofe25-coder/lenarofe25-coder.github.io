import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInRight, FadeOutLeft } from 'react-native-reanimated';

import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { haptic, Pressable } from '@/components/Pressable';
import { StepDots } from '@/components/Progress';
import { Screen } from '@/components/Screen';
import { Card, Chip, Choice, SectionTitle, TextField } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { DAILY_MINUTES } from '@/domain/catalog/meta';
import { getSubject, subjectsForStage } from '@/domain/catalog/subjects';
import { addDays, formatDay, formatLongDay, isValidDay, today } from '@/domain/dates';
import { buildProgram, EXAM_BUFFER_DAYS } from '@/domain/engine/programBuilder';
import { parseCustomNotions } from '@/domain/engine/customSubject';
import type { Profile, SelfLevel, Subject as Folder } from '@/domain/types';
import { SubjectPicker, subjectChoiceValid } from '@/components/subjects/SubjectPicker';
import { createProgram, getProfile, listSubjects, resolveSubject, type SubjectChoice } from '@/db/repository';
import { entitlementsFor } from '@/features/entitlements';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const CUSTOM = '__custom__';
type Step = 'subject' | 'custom' | 'level' | 'calendar' | 'preview';

const LEVELS: { key: SelfLevel; label: string }[] = [
  { key: 'unknown', label: 'Jamais vu' },
  { key: 'fragile', label: 'Fragile' },
  { key: 'known', label: 'Acquis' },
];

function parseFrenchDate(value: string): string | null {
  const m = value.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return null;
  const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return isValidDay(iso) ? iso : null;
}

export default function NewProgram() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { first, subject: folderParam } = useLocalSearchParams<{ first?: string; subject?: string }>();
  const day = today();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [folder, setFolder] = useState<SubjectChoice | null>(null);
  const [subjectKey, setSubjectKey] = useState<string | null>(null);
  const [customTitle, setCustomTitle] = useState('');
  const [customText, setCustomText] = useState('');
  const [levels, setLevels] = useState<Record<string, SelfLevel>>({});
  const [examPreset, setExamPreset] = useState<number | 'custom' | null>(null);
  const [examText, setExamText] = useState('');
  const [dailyMinutes, setDailyMinutes] = useState(30);
  const [daysPerWeek, setDaysPerWeek] = useState(5);
  const [stepIndex, setStepIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getProfile(db), listSubjects(db)]).then(([p, f]) => {
      setProfile(p);
      setFolders(f);
      if (p) {
        setDailyMinutes(p.dailyMinutes);
        setDaysPerWeek(p.daysPerWeek);
      }
    });
  }, [db]);

  const isCustom = subjectKey === CUSTOM;
  const steps: Step[] = isCustom ? ['subject', 'custom', 'level', 'calendar', 'preview'] : ['subject', 'level', 'calendar', 'preview'];
  const step = steps[stepIndex];
  const subject = subjectKey && !isCustom ? getSubject(subjectKey) : undefined;
  const notions = useMemo(() => (isCustom ? parseCustomNotions(customText) : (subject?.notions ?? [])), [isCustom, customText, subject]);
  const canCreateFolder = entitlementsFor('free').canCreateSubject(folders.length);
  // Matière proposée : celle d'où l'on vient, sinon une matière du même nom, sinon une nouvelle.
  const defaultFolder = useMemo<SubjectChoice | null>(() => {
    const param = Number(folderParam);
    if (param && folders.some((f) => f.id === param)) return { id: param };
    const name = isCustom ? '' : (subject?.title ?? '');
    const same = name ? folders.find((f) => f.name.toLowerCase() === name.toLowerCase()) : undefined;
    return same ? { id: same.id } : { name };
  }, [folderParam, folders, isCustom, subject]);
  const folderChoice = folder ?? defaultFolder;

  const examDate = useMemo(() => {
    if (examPreset === null) return null;
    if (examPreset === 'custom') return parseFrenchDate(examText);
    return addDays(day, examPreset);
  }, [examPreset, examText, day]);
  const examInvalid = examPreset === 'custom' && (examDate === null || examDate <= day);

  const plan = useMemo(
    () =>
      notions.length
        ? buildProgram({ notions, selfLevels: levels, dailyMinutes, daysPerWeek, startDate: day, examDate: examInvalid ? null : examDate })
        : null,
    [notions, levels, dailyMinutes, daysPerWeek, day, examDate, examInvalid],
  );

  const valid = (() => {
    switch (step) {
      case 'subject':
        return !!subjectKey;
      case 'custom':
        return customTitle.trim().length > 0 && notions.length > 0;
      case 'calendar':
        return !examInvalid;
      case 'preview':
        return subjectChoiceValid(folderChoice, canCreateFolder);
      default:
        return true;
    }
  })();

  const setAll = (level: SelfLevel) => {
    haptic('select');
    setLevels(Object.fromEntries(notions.map((n) => [n.key, level])));
  };

  const back = () => {
    if (stepIndex === 0) return router.canGoBack() ? router.back() : router.replace('/(tabs)');
    setStepIndex(stepIndex - 1);
  };

  const next = async () => {
    if (!valid) return;
    if (stepIndex < steps.length - 1) return setStepIndex(stepIndex + 1);
    if (!plan || !folderChoice) return;
    setSaving(true);
    setSaveError(null);
    try {
      const subjectId = await resolveSubject(db, folderChoice);
      const id = await createProgram(
        db,
        {
          subjectId,
          title: isCustom ? customTitle.trim() : subject!.title,
          subjectKey: isCustom ? null : subject!.key,
          levelLabel: isCustom ? 'Matière personnelle' : subject!.levelLabel,
          examDate: examInvalid ? null : examDate,
          dailyMinutes,
          daysPerWeek,
        },
        plan,
      );
      haptic('success');
      router.replace(`/program/${id}?created=1`);
    } catch (e) {
      setSaveError(`Le cours n’a pas pu être enregistré. ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  const { recommended, others } = subjectsForStage(profile?.stage ?? 'lycee');
  const ctaLabel = step === 'preview' ? 'Créer le cours' : 'Continuer';

  return (
    <Screen
      header={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.xs, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
          <IconButton icon={stepIndex === 0 ? 'close' : 'back'} label={stepIndex === 0 ? 'Fermer' : 'Étape précédente'} onPress={back} />
          <StepDots count={steps.length} index={stepIndex} />
        </View>
      }
      footer={
        <View style={{ gap: space.sm }}>
          {saveError ? (
            <Text variant="small" tone="danger" accessibilityLiveRegion="polite">
              {saveError}
            </Text>
          ) : null}
          <Button testID="program-next" label={ctaLabel} onPress={next} disabled={!valid} loading={saving} />
        </View>
      }
    >
      <Animated.View key={step} entering={FadeInRight.duration(320)} exiting={FadeOutLeft.duration(160)} style={{ gap: space.xl, paddingTop: space.lg }}>
        {step === 'subject' && (
          <>
            <Heading
              title={first ? 'Votre premier cours' : 'Nouveau cours'}
              subtitle="Choisissez un programme tout prêt (notions, ordre et prérequis déjà préparés), saisissez vos chapitres ou importez votre cours."
            />
            <View style={{ gap: space.sm }}>
              <SectionTitle>Pour votre niveau</SectionTitle>
              {recommended.map((s) => (
                <Choice
                  key={s.key}
                  testID={`subject-${s.key}`}
                  title={s.title}
                  hint={`${s.levelLabel} · ${s.notions.length} notions`}
                  selected={subjectKey === s.key}
                  onPress={() => {
                    setSubjectKey(s.key);
                    setLevels({});
                  }}
                />
              ))}
              <Choice
                testID="subject-custom"
                title="Mes propres chapitres"
                hint="Saisissez la liste de vos chapitres, MEMYA s’occupe du planning"
                selected={isCustom}
                onPress={() => {
                  setSubjectKey(CUSTOM);
                  setLevels({});
                }}
              />
              <Choice
                testID="subject-import"
                title="Importer mon cours"
                hint="PDF, Word, PowerPoint ou texte : fiches, cartes et quiz tirés de votre document"
                selected={false}
                onPress={() => router.replace(folderParam ? `/import?subject=${folderParam}` : '/import')}
                right={<Icon name="upload" size={20} color={colors.accent} />}
              />
            </View>
            {others.length ? (
              <View style={{ gap: space.sm }}>
                <SectionTitle>Autres matières</SectionTitle>
                {others.map((s) => (
                  <Choice
                    key={s.key}
                    testID={`subject-${s.key}`}
                    title={s.title}
                    hint={`${s.levelLabel} · ${s.notions.length} notions`}
                    selected={subjectKey === s.key}
                    onPress={() => {
                      setSubjectKey(s.key);
                      setLevels({});
                    }}
                  />
                ))}
              </View>
            ) : null}
          </>
        )}

        {step === 'custom' && (
          <>
            <Heading title="Vos chapitres" subtitle="Indiquez vos chapitres ou notions dans l’ordre de votre cours, un par ligne." />
            <TextField testID="custom-title" label="Nom du cours" value={customTitle} onChangeText={setCustomTitle} placeholder="Ex. Droit des contrats" maxLength={60} />
            <TextField
              testID="custom-notions"
              label="Chapitres ou notions"
              value={customText}
              onChangeText={setCustomText}
              placeholder={'Formation du contrat\nConditions de validité\nEffets du contrat'}
              multiline
              textAlignVertical="top"
              style={{ minHeight: 180 }}
              hint={notions.length ? `${notions.length} notion${notions.length > 1 ? 's' : ''} détectée${notions.length > 1 ? 's' : ''}` : 'Une ligne = une notion'}
            />
          </>
        )}

        {step === 'level' && (
          <>
            <Heading
              title="Où en êtes-vous ?"
              subtitle="Les lacunes passent en premier ; ce qui est acquis fera l’objet d’une vérification rapide."
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
              <Chip label="Tout est nouveau" selected={false} onPress={() => setAll('unknown')} />
              <Chip label="Tout est fragile" selected={false} onPress={() => setAll('fragile')} />
              <Chip label="Tout est acquis" selected={false} onPress={() => setAll('known')} />
            </View>
            <View style={{ gap: space.sm }}>
              {notions.map((n) => (
                <Card key={n.key} style={{ gap: space.sm, padding: space.md }}>
                  <View style={{ gap: 2 }}>
                    <Text variant="bodyStrong">{n.title}</Text>
                    {n.summary ? (
                      <Text variant="small" tone="muted" numberOfLines={2}>
                        {n.summary}
                      </Text>
                    ) : null}
                  </View>
                  <Segmented
                    value={levels[n.key] ?? 'unknown'}
                    onChange={(v) => setLevels((l) => ({ ...l, [n.key]: v }))}
                    label={n.title}
                  />
                </Card>
              ))}
            </View>
          </>
        )}

        {step === 'calendar' && (
          <>
            <Heading title="Votre calendrier" subtitle="Une date d’examen permet de vérifier que vos révisions tiennent dans le temps." />
            <View style={{ gap: space.sm }}>
              <Text variant="label" tone="soft">
                Date d’examen
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
                <Chip label="Pas de date" selected={examPreset === null} onPress={() => setExamPreset(null)} />
                {[14, 30, 60, 90].map((d) => (
                  <Chip
                    key={d}
                    testID={`exam-${d}`}
                    label={d < 30 ? `Dans ${d / 7} semaines` : `Dans ${d / 30} mois`}
                    selected={examPreset === d}
                    onPress={() => setExamPreset(d)}
                  />
                ))}
                <Chip testID="exam-custom" label="Date précise" selected={examPreset === 'custom'} onPress={() => setExamPreset('custom')} />
              </View>
              {examPreset === 'custom' ? (
                <TextField
                  testID="exam-date"
                  label="Date (JJ/MM/AAAA)"
                  value={examText}
                  onChangeText={setExamText}
                  placeholder="15/06/2027"
                  keyboardType="numbers-and-punctuation"
                  maxLength={10}
                  hint={
                    examText.length >= 8 && examInvalid
                      ? 'Date invalide ou déjà passée.'
                      : examDate
                        ? formatLongDay(examDate)
                        : undefined
                  }
                />
              ) : examDate ? (
                <Text variant="small" tone="muted">
                  Examen le {formatLongDay(examDate)}
                </Text>
              ) : null}
            </View>
            <View style={{ gap: space.sm }}>
              <Text variant="label" tone="soft">
                Temps par jour d’étude
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
                {DAILY_MINUTES.map((m) => (
                  <Chip key={m} label={`${m} min`} selected={dailyMinutes === m} onPress={() => setDailyMinutes(m)} />
                ))}
              </View>
            </View>
            <View style={{ gap: space.sm }}>
              <Text variant="label" tone="soft">
                Jours d’étude par semaine
              </Text>
              <View style={{ flexDirection: 'row', gap: space.xs }}>
                {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <Chip key={d} label={String(d)} selected={daysPerWeek === d} onPress={() => setDaysPerWeek(d)} />
                ))}
              </View>
            </View>
          </>
        )}

        {step === 'preview' && plan && (
          <>
            <Heading title="Votre cours" subtitle={`${notions.length} notions, dans un ordre qui respecte les prérequis.`} />
            <View style={{ gap: space.sm }} testID="program-folder">
              <Text variant="label" tone="soft">
                Ranger dans la matière
              </Text>
              <SubjectPicker subjects={folders} value={folderChoice} onChange={setFolder} canCreateNew={canCreateFolder} suggestion={isCustom ? customTitle : subject?.title} />
            </View>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Stat label="Début" value={formatDay(plan.startDate, day)} />
              <Stat label="Fin prévue" value={formatDay(plan.endDate, day)} />
              <Stat label="Travail" value={`${Math.round(plan.totalMinutes / 60)} h`} />
            </View>

            {plan.exam ? (
              plan.exam.fits ? (
                <Card style={{ flexDirection: 'row', gap: space.md, backgroundColor: colors.surfaceAlt, borderColor: 'transparent' }}>
                  <Icon name="check" size={22} color={colors.stageMastered} />
                  <Text tone="soft" style={{ flex: 1 }}>
                    Les révisions se terminent {plan.exam.marginDays} jours avant l’examen : il vous reste du temps pour une
                    révision générale.
                  </Text>
                </Card>
              ) : (
                <Card testID="exam-warning" style={{ gap: space.sm, backgroundColor: colors.accentSoft, borderColor: 'transparent' }}>
                  <Text variant="bodyStrong">Les révisions ne tiennent pas avant l’examen</Text>
                  <Text tone="soft">
                    Il faut finir au moins {EXAM_BUFFER_DAYS} jours avant pour réviser l’ensemble.
                    {plan.exam.suggestedDailyMinutes
                      ? ` Avec ${plan.exam.suggestedDailyMinutes} minutes par jour d’étude, ce serait le cas.`
                      : ' La date est trop proche : marquez davantage de notions comme acquises ou ajoutez des jours d’étude.'}
                  </Text>
                  {plan.exam.suggestedDailyMinutes ? (
                    <Button
                      compact
                      variant="secondary"
                      label={`Passer à ${plan.exam.suggestedDailyMinutes} min par jour`}
                      onPress={() => setDailyMinutes(plan.exam!.suggestedDailyMinutes!)}
                      style={{ alignSelf: 'flex-start' }}
                    />
                  ) : null}
                </Card>
              )
            ) : null}

            <View>
              <SectionTitle>Les premières séances</SectionTitle>
              <Card padded={false}>
                {plan.items.slice(0, 8).map((item, i) => (
                  <View
                    key={item.notion.key}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: space.md,
                      paddingHorizontal: space.lg,
                      paddingVertical: space.md,
                      borderTopWidth: i === 0 ? 0 : 1,
                      borderTopColor: colors.line,
                    }}
                  >
                    <Text variant="label" tone="muted" style={{ width: 20 }}>
                      {i + 1}
                    </Text>
                    <View style={{ flex: 1 }}>
                      <Text variant="bodyStrong" numberOfLines={1}>
                        {item.notion.title}
                      </Text>
                      <Text variant="small" tone="muted">
                        {formatDay(item.plannedDate, day)} · {item.plannedMinutes} min
                        {item.selfLevel === 'known' ? ' · vérification' : item.selfLevel === 'fragile' ? ' · à renforcer' : ''}
                      </Text>
                    </View>
                  </View>
                ))}
              </Card>
              {plan.items.length > 8 ? (
                <Text variant="small" tone="muted" style={{ marginTop: space.sm }}>
                  et {plan.items.length - 8} autres notions jusqu’au {formatLongDay(plan.endDate)}.
                </Text>
              ) : null}
            </View>
          </>
        )}
      </Animated.View>
    </Screen>
  );
}

function Heading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      <Text tone="soft">{subtitle}</Text>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card style={{ flex: 1, padding: space.md, gap: 2 }}>
      <Text variant="overline" tone="muted">
        {label}
      </Text>
      <Text variant="heading" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </Card>
  );
}

function Segmented({ value, onChange, label }: { value: SelfLevel; onChange: (v: SelfLevel) => void; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 3, gap: 3 }} accessibilityRole="radiogroup">
      {LEVELS.map((l) => {
        const selected = value === l.key;
        return (
          <Pressable
            key={l.key}
            onPress={() => onChange(l.key)}
            hapticKind="select"
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={`${label} : ${l.label}`}
            style={{
              flex: 1,
              minHeight: 36,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radius.sm,
              backgroundColor: selected ? colors.surface : 'transparent',
              borderWidth: selected ? 1 : 0,
              borderColor: colors.line,
            }}
          >
            <Text variant="label" tone={selected ? 'ink' : 'muted'}>
              {l.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
