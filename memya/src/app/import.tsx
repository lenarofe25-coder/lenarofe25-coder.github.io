import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { Button, IconButton } from '@/components/Button';
import { Icon, type IconName } from '@/components/Icon';
import PdfTextReader from '@/components/import/PdfTextReader';
import { haptic, Pressable } from '@/components/Pressable';
import { Screen, TopBar } from '@/components/Screen';
import { Card, Chip, Choice, SectionTitle, TextField } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { DAILY_MINUTES } from '@/domain/catalog/meta';
import { addDays, today } from '@/domain/dates';
import { buildProgram, replanRemaining } from '@/domain/engine/programBuilder';
import { combineSources, MAX_IMPORT_SECTIONS, orderSources, type CombinedCourse } from '@/domain/import/combine';
import { generateCourse, type GeneratedNotion } from '@/domain/import/generate';
import { extractDocx, extractOdt, extractPptx, kindFromName, KIND_LABEL, type ImportKind } from '@/domain/import/office';
import type { NotionSpec, Program, Subject } from '@/domain/types';
import { SubjectPicker, subjectChoiceValid } from '@/components/subjects/SubjectPicker';
import {
  appendImportedNotions,
  createProgram,
  getProfile,
  getProgram,
  listNotions,
  listSubjects,
  resolveSubject,
  updatePlannedDates,
  type SubjectChoice,
} from '@/db/repository';
import { entitlementsFor } from '@/features/entitlements';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const MAX_BYTES = 25 * 1024 * 1024;
const MIN_TEXT = 200;
const EXAM_PRESETS: { label: string; days: number | null }[] = [
  { label: 'Pas de date', days: null },
  { label: 'Dans 2 semaines', days: 14 },
  { label: 'Dans 1 mois', days: 30 },
  { label: 'Dans 2 mois', days: 60 },
];
const PICK_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.oasis.opendocument.text',
  'text/plain',
  'text/markdown',
];

type Step = 'source' | 'paste' | 'reading' | 'preview';
/** Plusieurs fichiers : réunis en un seul cours, ou un cours par fichier. */
type Mode = 'single' | 'perFile';
type FileCourse = { source: Source; combined: CombinedCourse; notions: GeneratedNotion[] };
type Source = { id: number; name: string; kind: ImportKind; text: string };
type PdfJob = { id: number; name: string; base64: string; resolve: (text: string) => void; reject: (e: Error) => void };

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(bin);
}

async function readAsset(asset: DocumentPicker.DocumentPickerAsset): Promise<Uint8Array> {
  if (Platform.OS === 'web' && asset.file) return new Uint8Array(await asset.file.arrayBuffer());
  return new File(asset.uri).bytes();
}

const UNSUPPORTED = 'format non pris en charge (PDF, Word .docx, PowerPoint .pptx, OpenDocument .odt, texte)';

export default function ImportCourse() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const day = today();
  const { program: programParam, subject: subjectParam } = useLocalSearchParams<{ program?: string; subject?: string }>();
  const targetId = programParam ? Number(programParam) : null;
  const [folders, setFolders] = useState<Subject[]>([]);
  const [folder, setFolder] = useState<SubjectChoice | null>(null);
  const [mode, setMode] = useState<Mode>('single');
  const [courseTitles, setCourseTitles] = useState<Record<number, string>>({});
  const [target, setTarget] = useState<Program | null>(null);
  const [step, setStep] = useState<Step>('source');
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [pasted, setPasted] = useState('');
  const [pdf, setPdf] = useState<PdfJob | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [readingLabel, setReadingLabel] = useState('');
  const [sources, setSources] = useState<Source[]>([]);
  const [title, setTitle] = useState('');
  const [titleEdited, setTitleEdited] = useState(false);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [examDays, setExamDays] = useState<number | null>(null);
  const [dailyMinutes, setDailyMinutes] = useState(30);
  const [daysPerWeek, setDaysPerWeek] = useState(5);
  const [saving, setSaving] = useState(false);
  /** Ordre choisi à la main : on ne retrie plus automatiquement. */
  const [manualOrder, setManualOrder] = useState(false);
  const [autoOrdered, setAutoOrdered] = useState(false);
  const nextId = useRef(1);

  useEffect(() => {
    Promise.all([getProfile(db), listSubjects(db), targetId ? getProgram(db, targetId) : null]).then(([p, f, t]) => {
      setFolders(f);
      setTarget(t);
      const param = Number(subjectParam);
      if (param && f.some((x) => x.id === param)) setFolder({ id: param });
      else if (!f.length) setFolder({ name: '' });
      if (p) {
        setDailyMinutes(p.dailyMinutes);
        setDaysPerWeek(p.daysPerWeek);
      }
    });
  }, [db, targetId, subjectParam]);

  // La limite gratuite porte sur le nombre de matières, pas sur les cours qu'elles contiennent.
  const canCreateFolder = entitlementsFor('free').canCreateSubject(folders.length);
  const perFile = mode === 'perFile' && sources.length > 1;

  const combined = useMemo(() => (sources.length ? combineSources(sources) : null), [sources]);
  const notions = useMemo<GeneratedNotion[]>(
    () => (combined ? generateCourse(combined.sections, sources.map((s) => s.name).join('|')) : []),
    [combined, sources],
  );
  const kept = notions.filter((n) => !excluded.has(n.key));
  // Un cours par fichier : chaque fichier est découpé à part, avec son propre titre.
  const fileCourses = useMemo<FileCourse[]>(
    () =>
      perFile
        ? sources.map((source) => {
            const c = combineSources([source]);
            return { source, combined: c, notions: generateCourse(c.sections, source.name) };
          })
        : [],
    [perFile, sources],
  );
  const fileKey = (f: FileCourse, key: string) => `${f.source.id}:${key}`;
  const keptOf = (f: FileCourse) => f.notions.filter((n) => !excluded.has(fileKey(f, n.key)));
  const capitalize = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const titleOf = (f: FileCourse) => courseTitles[f.source.id] ?? capitalize(f.combined.title);
  const keptAll = perFile ? fileCourses.flatMap(keptOf) : kept;
  const coursesToCreate = perFile ? fileCourses.filter((f) => keptOf(f).length > 0) : [];
  const ready =
    target !== null ||
    (subjectChoiceValid(folder, canCreateFolder) &&
      (perFile ? coursesToCreate.length > 0 && coursesToCreate.every((f) => titleOf(f).trim().length > 0) : kept.length > 0));

  // Titre proposé tant que l'utilisateur ne l'a pas modifié lui-même.
  useEffect(() => {
    if (combined && !titleEdited) setTitle(combined.title);
  }, [combined, titleEdited]);

  /** Lit un PDF avec le composant DOM (pdf.js) : un fichier à la fois. */
  const readPdf = (name: string, base64: string) =>
    new Promise<string>((resolve, reject) => setPdf({ id: nextId.current++, name, base64, resolve, reject }));

  /** Extrait le texte d'un fichier ; renvoie null et une raison si le fichier est inutilisable. */
  const extract = async (asset: DocumentPicker.DocumentPickerAsset): Promise<{ source: Source | null; problem?: string }> => {
    const kind = kindFromName(asset.name, asset.mimeType);
    if (!kind) return { source: null, problem: UNSUPPORTED };
    if (asset.size && asset.size > MAX_BYTES) return { source: null, problem: 'plus de 25 Mo, découpez-le ou exportez les chapitres utiles' };
    const bytes = await readAsset(asset);
    const text =
      kind === 'pdf'
        ? await readPdf(asset.name, bytesToBase64(bytes))
        : kind === 'docx'
          ? extractDocx(bytes)
          : kind === 'pptx'
            ? extractPptx(bytes)
            : kind === 'odt'
              ? extractOdt(bytes)
              : new TextDecoder('utf-8').decode(bytes);
    if (text.replace(/\s+/g, ' ').trim().length < MIN_TEXT)
      return {
        source: null,
        problem:
          kind === 'pdf'
            ? 'presque aucun texte : c’est sans doute un scan ou une photo (voir l’astuce plus bas)'
            : 'trop peu de texte pour construire des fiches',
      };
    return { source: { id: nextId.current++, name: asset.name, kind, text } };
  };

  const addSources = (added: Source[]) => {
    if (!added.length) return;
    setSources((prev) => {
      const all = [...prev, ...added];
      if (manualOrder) return all;
      // Fichiers choisis dans le désordre : remis dans l'ordre des chapitres (numéros dans le texte ou le nom).
      const { sources: ordered, reordered } = orderSources(all);
      setAutoOrdered(reordered);
      return ordered;
    });
    setExcluded(new Set());
    setStep('preview');
    haptic('success');
  };

  const pickFiles = async () => {
    setError(null);
    setWarnings([]);
    const back = sources.length ? 'preview' : 'source';
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: Platform.OS === 'web' ? PICK_TYPES : '*/*', copyToCacheDirectory: true, multiple: true });
      if (res.canceled || !res.assets?.length) return;
      setStep('reading');
      const added: Source[] = [];
      const problems: string[] = [];
      for (const [i, asset] of res.assets.entries()) {
        setProgress(null);
        setReadingLabel(res.assets.length > 1 ? `Lecture de « ${asset.name} » (${i + 1}/${res.assets.length})` : `Lecture de « ${asset.name} »`);
        try {
          const { source, problem } = await extract(asset);
          if (source) added.push(source);
          else problems.push(`« ${asset.name} » ignoré : ${problem}.`);
        } catch (e) {
          problems.push(`« ${asset.name} » illisible : ${e instanceof Error ? e.message : String(e)}`);
        }
      }
      setPdf(null);
      setProgress(null);
      setWarnings(problems);
      if (added.length) addSources(added);
      else {
        setStep(back);
        setError(problems.join('\n'));
      }
    } catch (e) {
      setPdf(null);
      setStep(back);
      setError(`Lecture impossible : ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const addPasted = () => {
    const pastedCount = sources.filter((s) => s.kind === 'paste').length;
    addSources([{ id: nextId.current++, name: pastedCount ? `Texte collé ${pastedCount + 1}` : 'Texte collé', kind: 'paste', text: pasted }]);
    setPasted('');
  };

  const moveSource = (index: number, delta: number) => {
    setSources((prev) => {
      const j = index + delta;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[j]] = [next[j], next[index]];
      return next;
    });
    setManualOrder(true);
    setAutoOrdered(false);
    setExcluded(new Set());
  };

  const removeSource = (id: number) => {
    setSources((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (!next.length) setStep('source');
      return next;
    });
    setExcluded(new Set());
  };

  const pasteFromClipboard = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (text) setPasted((p) => (p ? `${p}\n\n${text}` : text));
      else setError('Le presse-papiers est vide.');
    } catch {
      setError('Accès au presse-papiers refusé. Collez le texte directement dans le champ.');
    }
  };

  const create = async () => {
    if (!sources.length || !keptAll.length || !ready) return;
    setSaving(true);
    setError(null);
    const documents = sources.map((s) => ({ fileName: s.name, kind: s.kind, charCount: s.text.length }));
    try {
      if (target) {
        await appendImportedNotions(
          db,
          target.id,
          kept.map((n) => ({ key: n.key, title: n.title, summary: n.summary, minutes: n.minutes, content: { ...n.content, chapter: n.chapter } })),
          documents,
        );
        const all = await listNotions(db, target.id);
        await updatePlannedDates(db, replanRemaining(all, target.dailyMinutes, target.daysPerWeek, day));
        haptic('success');
        router.replace(`/program/${target.id}`);
        return;
      }
      const subjectId = await resolveSubject(db, folder!);
      const examDate = examDays ? addDays(day, examDays) : null;
      // Les notions suivent l'ordre du cours : chacune a la précédente pour prérequis.
      const planFor = (list: GeneratedNotion[]) =>
        buildProgram({
          notions: list.map<NotionSpec>((n, i) => ({
            key: n.key,
            title: n.title,
            summary: n.summary,
            difficulty: 2,
            minutes: n.minutes,
            prereqs: i > 0 ? [list[i - 1].key] : [],
          })),
          selfLevels: {},
          dailyMinutes,
          daysPerWeek,
          startDate: day,
          examDate,
        });
      if (perFile) {
        let lastId = 0;
        for (const f of coursesToCreate) {
          const list = keptOf(f);
          lastId = await createProgram(
            db,
            {
              subjectId,
              title: titleOf(f).trim(),
              subjectKey: null,
              levelLabel: `Cours importé · ${KIND_LABEL[f.source.kind]}`,
              examDate,
              dailyMinutes,
              daysPerWeek,
              source: 'import',
              contents: Object.fromEntries(list.map((n) => [n.key, { ...n.content, chapter: n.chapter }])),
              documents: [{ fileName: f.source.name, kind: f.source.kind, charCount: f.source.text.length }],
            },
            planFor(list),
          );
        }
        haptic('success');
        router.replace(coursesToCreate.length > 1 ? `/subject/${subjectId}?created=${coursesToCreate.length}` : `/program/${lastId}?created=1`);
        return;
      }
      const plan = planFor(kept);
      const kinds = [...new Set(sources.map((s) => KIND_LABEL[s.kind]))];
      const id = await createProgram(
        db,
        {
          subjectId,
          title: title.trim() || combined?.title || 'Cours importé',
          subjectKey: null,
          levelLabel: sources.length > 1 ? `Cours importé · ${sources.length} documents` : `Cours importé · ${kinds[0]}`,
          examDate,
          dailyMinutes,
          daysPerWeek,
          source: 'import',
          contents: Object.fromEntries(kept.map((n) => [n.key, { ...n.content, chapter: n.chapter }])),
          documents,
        },
        plan,
      );
      haptic('success');
      router.replace(`/program/${id}?created=1`);
    } catch (e) {
      setError(`Le cours n’a pas pu être enregistré. ${e instanceof Error ? e.message : ''}`);
    } finally {
      setSaving(false);
    }
  };

  /* ---------- Lecture en cours ---------- */
  if (step === 'reading') {
    return (
      <Screen header={<TopBar title="Importer un cours" />}>
        <View style={{ marginTop: space.xxxl, gap: space.lg, alignItems: 'flex-start' }}>
          <Icon name="doc" size={40} color={colors.accent} />
          <Text variant="heading">{readingLabel}</Text>
          <Text tone="soft">Le texte est extrait sur votre appareil. Rien n’est envoyé sur Internet.</Text>
          <View style={{ alignSelf: 'stretch', height: 6, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' }}>
            <View style={{ width: progress ? `${(progress.done / progress.total) * 100}%` : '12%', height: 6, backgroundColor: colors.accent }} />
          </View>
          {progress ? (
            <Text variant="label" tone="muted">
              Page {progress.done} sur {progress.total}
            </Text>
          ) : null}
        </View>
        {pdf ? (
          <PdfTextReader
            key={pdf.id}
            base64={pdf.base64}
            dom={{ style: { width: 1, height: 1, opacity: 0 }, matchContents: false }}
            onProgress={async (done, total) => setProgress({ done, total })}
            onResult={async ({ text }) => pdf.resolve(text)}
            onFailure={async (message) => pdf.reject(new Error(message))}
          />
        ) : null}
      </Screen>
    );
  }

  /* ---------- Texte collé ---------- */
  if (step === 'paste') {
    return (
      <Screen
        header={<TopBar title="Coller du texte" onBack={() => setStep(sources.length ? 'preview' : 'source')} />}
        footer={
          <Button
            testID="import-paste-continue"
            label="Analyser le texte"
            disabled={pasted.trim().length < MIN_TEXT}
            onPress={addPasted}
          />
        }
      >
        <Text variant="title" style={{ marginTop: space.lg }}>
          Votre cours
        </Text>
        <Text tone="soft" style={{ marginTop: space.xs }}>
          Collez le texte de votre cours. Gardez les titres de parties sur leur propre ligne : ils serviront à découper les notions.
        </Text>
        <View style={{ marginTop: space.lg, gap: space.sm }}>
          <Button label="Coller depuis le presse-papiers" icon="clipboard" variant="secondary" compact onPress={pasteFromClipboard} style={{ alignSelf: 'flex-start' }} />
          <TextField
            testID="import-paste"
            label="Texte"
            value={pasted}
            onChangeText={setPasted}
            multiline
            placeholder={'1. Première partie\nVotre texte…\n\n2. Deuxième partie\n…'}
            style={{ minHeight: 260, textAlignVertical: 'top' }}
            hint={`${pasted.trim().length} caractères${pasted.trim().length < MIN_TEXT ? ` · ${MIN_TEXT} minimum` : ''}`}
          />
          {error ? (
            <Text variant="small" tone="danger">
              {error}
            </Text>
          ) : null}
        </View>
      </Screen>
    );
  }

  /* ---------- Aperçu ---------- */
  if (step === 'preview' && combined) {
    const cards = keptAll.reduce((n, x) => n + x.content.cards.length, 0);
    const questions = keptAll.reduce((n, x) => n + x.content.quiz.length, 0);
    const toggle = (key: string) =>
      setExcluded((ex) => {
        const next = new Set(ex);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      });
    /** Liste des notions détectées, avec les titres de chapitres. */
    const notionList = (list: GeneratedNotion[], keyOf: (k: string) => string, testPrefix: string) => {
      let lastChapter: string | null = null;
      return list.map((n, i) => {
        const chapterHeader = n.chapter && n.chapter !== lastChapter ? n.chapter : null;
        lastChapter = n.chapter;
        return (
          <View key={keyOf(n.key)} style={{ gap: space.sm }}>
            {chapterHeader ? (
              <Text variant="overline" tone="accent" style={{ marginTop: i ? space.sm : 0 }}>
                {chapterHeader}
              </Text>
            ) : null}
            <Choice
              testID={`${testPrefix}${i}`}
              multi
              selected={!excluded.has(keyOf(n.key))}
              title={n.title}
              hint={`${n.content.cards.length} cartes · ${n.content.quiz.length} questions · ${n.minutes} min`}
              onPress={() => toggle(keyOf(n.key))}
            />
          </View>
        );
      });
    };
    return (
      <Screen
        header={<TopBar title="Aperçu" />}
        footer={
          <View style={{ gap: space.sm }}>
            {error ? (
              <Text variant="small" tone="danger">
                {error}
              </Text>
            ) : null}
            {!target && !subjectChoiceValid(folder, canCreateFolder) ? (
              <Text variant="small" tone="muted">
                Choisissez la matière où ranger {perFile ? 'ces cours' : 'ce cours'}.
              </Text>
            ) : null}
            <Button
              testID="import-create"
              label={
                target
                  ? `Ajouter ${kept.length} notion${kept.length > 1 ? 's' : ''} au cours`
                  : perFile
                    ? `Créer ${coursesToCreate.length} cours · ${keptAll.length} notions`
                    : `Créer le cours · ${kept.length} notion${kept.length > 1 ? 's' : ''}`
              }
              icon="check"
              onPress={create}
              loading={saving}
              disabled={!keptAll.length || !ready}
            />
          </View>
        }
      >
        <Animated.View entering={FadeInDown.duration(400)} style={{ marginTop: space.lg, gap: space.md }}>
          {target ? (
            <View style={{ gap: 2 }}>
              <Text variant="overline" tone="muted">
                Ajout au cours
              </Text>
              <Text variant="heading">{target.title}</Text>
            </View>
          ) : (
            <>
              <View style={{ gap: space.sm }} testID="import-folder">
                <Text variant="label" tone="soft">
                  Matière
                </Text>
                <SubjectPicker subjects={folders} value={folder} onChange={setFolder} canCreateNew={canCreateFolder} />
              </View>
              {sources.length > 1 ? (
                <View style={{ gap: space.sm }}>
                  <Text variant="label" tone="soft">
                    {sources.length} fichiers : comment les ranger ?
                  </Text>
                  <Choice
                    testID="import-mode-single"
                    title="Un seul cours avec tous les fichiers"
                    hint="Les fichiers sont réunis et remis dans l’ordre des chapitres"
                    selected={!perFile}
                    onPress={() => {
                      setMode('single');
                      setExcluded(new Set());
                    }}
                  />
                  <Choice
                    testID="import-mode-perfile"
                    title="Un cours par fichier"
                    hint="Chaque fichier devient un cours séparé de la matière, que vous nommez"
                    selected={perFile}
                    onPress={() => {
                      setMode('perFile');
                      setExcluded(new Set());
                    }}
                  />
                </View>
              ) : null}
              {perFile ? null : (
                <TextField
                  testID="import-title"
                  label="Nom du cours"
                  value={title}
                  onChangeText={(t) => {
                    setTitle(t);
                    setTitleEdited(true);
                  }}
                />
              )}
            </>
          )}
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {[
              { n: keptAll.length, l: 'notions' },
              { n: cards, l: 'flashcards' },
              { n: questions, l: 'questions' },
            ].map((s) => (
              <Card key={s.l} style={{ flex: 1, padding: space.md, gap: 2 }}>
                <Text variant="heading">{s.n}</Text>
                <Text variant="label" tone="muted">
                  {s.l}
                </Text>
              </Card>
            ))}
          </View>
          <View style={{ padding: space.md, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, gap: 4 }}>
            <Text variant="small" tone="soft">
              {combined.structured
                ? sources.length > 1
                  ? 'Les notions suivent les titres de vos documents, dans l’ordre de la liste.'
                  : 'Les notions suivent les titres de votre document.'
                : 'Aucun titre clair n’a été trouvé : le texte a été découpé en parties de taille régulière.'}{' '}
              Fiches, cartes et questions sont extraites de vos phrases par des règles (définitions, mots-clés, exemples) : ce n’est pas une IA
              qui réécrit le cours. Relisez-les et retirez ce qui ne sert pas.
            </Text>
          </View>
        </Animated.View>

        <View style={{ marginTop: space.xl }}>
          <SectionTitle>{sources.length > 1 ? `${sources.length} documents` : 'Document'}</SectionTitle>
          <View style={{ gap: space.sm }}>
            {sources.map((src, i) => {
              const info = combined.perSource[i];
              return (
                <View
                  key={src.id}
                  testID={`import-doc-${i}`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, paddingLeft: space.md, paddingRight: space.xs, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}
                >
                  <Icon name="doc" size={20} color={colors.accent} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="bodyStrong" numberOfLines={1}>
                      {src.name}
                    </Text>
                    <Text variant="small" tone="muted">
                      {KIND_LABEL[src.kind]} · {info?.sections ?? 0} notion{(info?.sections ?? 0) > 1 ? 's' : ''}
                    </Text>
                  </View>
                  {sources.length > 1 ? (
                    <>
                      <IconButton icon="up" label={`Monter ${src.name}`} onPress={() => moveSource(i, -1)} disabled={i === 0} />
                      <IconButton icon="down" label={`Descendre ${src.name}`} onPress={() => moveSource(i, 1)} disabled={i === sources.length - 1} />
                    </>
                  ) : null}
                  <IconButton icon="close" label={`Retirer ${src.name}`} onPress={() => removeSource(src.id)} />
                </View>
              );
            })}
            {autoOrdered ? (
              <Text variant="small" tone="soft" testID="import-auto-ordered">
                Fichiers remis dans l’ordre du cours d’après leurs numéros de chapitre ou leurs noms. Les flèches permettent de corriger.
              </Text>
            ) : null}
            {warnings.map((w) => (
              <Text key={w} variant="small" tone="danger">
                {w}
              </Text>
            ))}
            {combined.truncated ? (
              <Text variant="small" tone="soft">
                Au-delà de {MAX_IMPORT_SECTIONS} notions, la suite n’a pas été reprise : créez un second cours pour le reste.
              </Text>
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              <Button testID="import-add-file" label="Ajouter des fichiers" icon="upload" variant="secondary" compact onPress={pickFiles} />
              <Button testID="import-add-paste" label="Ajouter du texte" icon="clipboard" variant="ghost" compact onPress={() => { setError(null); setStep('paste'); }} />
            </View>
          </View>
        </View>

        {perFile ? (
          fileCourses.map((f, fi) => (
            <View key={f.source.id} style={{ marginTop: space.xl, gap: space.sm }}>
              <Text variant="overline" tone="muted">
                Cours {fi + 1} · {f.source.name}
              </Text>
              <TextField
                testID={`import-course-title-${fi}`}
                label="Nom du cours"
                value={titleOf(f)}
                onChangeText={(t) => setCourseTitles((c) => ({ ...c, [f.source.id]: t }))}
                maxLength={80}
              />
              {notionList(f.notions, (k) => fileKey(f, k), `import-notion-${fi}-`)}
            </View>
          ))
        ) : (
          <View style={{ marginTop: space.xl }}>
            <SectionTitle>Notions détectées</SectionTitle>
            <View style={{ gap: space.sm }}>{notionList(notions, (k) => k, 'import-notion-')}</View>
          </View>
        )}

        {target ? null : (
        <>
        <View style={{ marginTop: space.xl }}>
          <SectionTitle>Date d’examen</SectionTitle>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {EXAM_PRESETS.map((p) => (
              <Chip key={p.label} label={p.label} selected={examDays === p.days} onPress={() => setExamDays(p.days)} />
            ))}
          </View>
        </View>
        <View style={{ marginTop: space.xl }}>
          <SectionTitle>Temps par jour</SectionTitle>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {DAILY_MINUTES.map((m) => (
              <Chip key={m} label={`${m} min`} selected={dailyMinutes === m} onPress={() => setDailyMinutes(m)} />
            ))}
          </View>
        </View>
        </>
        )}
      </Screen>
    );
  }

  /* ---------- Choix de la source ---------- */
  const choices: { key: string; icon: IconName; title: string; detail: string; onPress: () => void }[] = [
    { key: 'file', icon: 'upload', title: 'Choisir des fichiers', detail: 'Un ou plusieurs : PDF, Word, PowerPoint, OpenDocument, texte', onPress: pickFiles },
    { key: 'paste', icon: 'clipboard', title: 'Coller du texte', detail: 'Depuis un site, une note ou le presse-papiers', onPress: () => { setError(null); setStep('paste'); } },
  ];
  return (
    <Screen header={<TopBar title={target ? 'Ajouter un document' : 'Importer des cours'} />}>
      <Animated.View entering={FadeIn.duration(300)} style={{ marginTop: space.lg, gap: space.xs }}>
        <Text variant="title" accessibilityRole="header">
          {target ? `Compléter « ${target.title} »` : 'Vos cours, prêts à réviser'}
        </Text>
        <Text tone="soft">
          {target
            ? 'Les notions du nouveau document s’ajoutent à la suite du cours, avec leurs fiches, flashcards et quiz.'
            : 'Choisissez un ou plusieurs fichiers. Vous les rangerez ensuite dans une matière : tous réunis dans un seul cours, ou un cours par fichier. Memya en tire des fiches, des flashcards et des quiz, puis planifie les révisions. Tout se fait sur votre appareil.'}
        </Text>
      </Animated.View>

      <View style={{ marginTop: space.xl, gap: space.sm }}>
        {choices.map((s) => (
          <Pressable
            key={s.key}
            testID={`import-source-${s.key}`}
            onPress={s.onPress}
            scaleTo={0.985}
            accessibilityRole="button"
            accessibilityLabel={`${s.title}, ${s.detail}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}
          >
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={s.icon} size={22} color={colors.accent} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong">{s.title}</Text>
              <Text variant="small" tone="muted">
                {s.detail}
              </Text>
            </View>
            <Icon name="chevron" size={18} color={colors.muted} />
          </Pressable>
        ))}
      </View>

      {error ? (
        <Card style={{ marginTop: space.lg, borderColor: colors.accent }} testID="import-error">
          <Text variant="small" tone="danger">
            {error}
          </Text>
        </Card>
      ) : null}

      <View style={{ marginTop: space.xl, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, gap: 4 }}>
        <Text variant="bodyStrong">Un cours sur papier ou en photo ?</Text>
        <Text variant="small" tone="soft">
          Memya ne lit pas encore le texte des images. Sur iPhone, ouvrez la photo, touchez l’icône Texte en direct, sélectionnez tout et copiez,
          puis choisissez « Coller du texte ». Sur Android, Google Lens permet la même chose.
        </Text>
      </View>
    </Screen>
  );
}
