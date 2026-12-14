import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useMemo, useState } from 'react';
import { Platform, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { Icon, type IconName } from '@/components/Icon';
import PdfTextReader from '@/components/import/PdfTextReader';
import { haptic, Pressable } from '@/components/Pressable';
import { Screen, TopBar } from '@/components/Screen';
import { Card, Chip, Choice, SectionTitle, TextField } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { DAILY_MINUTES } from '@/domain/catalog/meta';
import { addDays, today } from '@/domain/dates';
import { buildProgram } from '@/domain/engine/programBuilder';
import { generateCourse, type GeneratedNotion } from '@/domain/import/generate';
import { extractDocx, extractOdt, extractPptx, kindFromName, KIND_LABEL, type ImportKind } from '@/domain/import/office';
import { buildOutline } from '@/domain/import/structure';
import type { NotionSpec } from '@/domain/types';
import { countActivePrograms, createProgram, getProfile } from '@/db/repository';
import { entitlementsFor, FREE_LIMITS } from '@/features/entitlements';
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
type Source = { name: string; kind: ImportKind; text: string };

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

const baseName = (name: string) => name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();

export default function ImportCourse() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const day = today();
  const [step, setStep] = useState<Step>('source');
  const [error, setError] = useState<string | null>(null);
  const [pasted, setPasted] = useState('');
  const [pdf, setPdf] = useState<{ name: string; base64: string } | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [readingLabel, setReadingLabel] = useState('');
  const [source, setSource] = useState<Source | null>(null);
  const [title, setTitle] = useState('');
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [examDays, setExamDays] = useState<number | null>(null);
  const [dailyMinutes, setDailyMinutes] = useState(30);
  const [daysPerWeek, setDaysPerWeek] = useState(5);
  const [activeCount, setActiveCount] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([getProfile(db), countActivePrograms(db)]).then(([p, c]) => {
      setActiveCount(c);
      if (p) {
        setDailyMinutes(p.dailyMinutes);
        setDaysPerWeek(p.daysPerWeek);
      }
    });
  }, [db]);

  const canCreate = entitlementsFor('free').canCreateProgram(activeCount);

  const outline = useMemo(() => (source ? buildOutline(source.text, baseName(source.name)) : null), [source]);
  const notions = useMemo<GeneratedNotion[]>(() => (outline ? generateCourse(outline.sections, source?.name) : []), [outline, source?.name]);
  const kept = notions.filter((n) => !excluded.has(n.key));

  const finishReading = (name: string, kind: ImportKind, text: string) => {
    setPdf(null);
    setProgress(null);
    if (text.replace(/\s+/g, ' ').trim().length < MIN_TEXT) {
      setStep('source');
      setError(
        kind === 'pdf'
          ? 'Presque aucun texte n’a été trouvé : ce PDF est sans doute une image (scan ou photo). Voir l’astuce ci-dessous pour en récupérer le texte.'
          : 'Ce document contient trop peu de texte pour construire des fiches (au moins quelques paragraphes).',
      );
      return;
    }
    const o = buildOutline(text, baseName(name));
    setSource({ name, kind, text });
    setTitle(o.title === 'Cours importé' && name ? baseName(name) : o.title);
    setExcluded(new Set());
    setStep('preview');
    haptic('success');
  };

  const pickFile = async () => {
    setError(null);
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: Platform.OS === 'web' ? PICK_TYPES : '*/*', copyToCacheDirectory: true, multiple: false });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      const kind = kindFromName(asset.name, asset.mimeType);
      if (!kind) return setError(`« ${asset.name} » n’est pas pris en charge. Formats acceptés : PDF, Word (.docx), PowerPoint (.pptx), OpenDocument (.odt), texte (.txt, .md).`);
      if (asset.size && asset.size > MAX_BYTES) return setError('Ce fichier dépasse 25 Mo. Découpez-le, ou exportez seulement les chapitres utiles.');
      setStep('reading');
      setReadingLabel(`Lecture de « ${asset.name} »`);
      const bytes = await readAsset(asset);
      if (kind === 'pdf') {
        setPdf({ name: asset.name, base64: bytesToBase64(bytes) });
        return; // la suite arrive par le composant PdfTextReader
      }
      const text =
        kind === 'docx'
          ? extractDocx(bytes)
          : kind === 'pptx'
            ? extractPptx(bytes)
            : kind === 'odt'
              ? extractOdt(bytes)
              : new TextDecoder('utf-8').decode(bytes);
      finishReading(asset.name, kind, text);
    } catch (e) {
      setStep('source');
      setError(`Lecture impossible : ${e instanceof Error ? e.message : String(e)}`);
    }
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
    if (!source || !kept.length || !canCreate) return;
    setSaving(true);
    setError(null);
    try {
      // Les notions suivent l'ordre du cours : chacune a la précédente pour prérequis.
      const specs: NotionSpec[] = kept.map((n, i) => ({
        key: n.key,
        title: n.title,
        summary: n.summary,
        difficulty: 2,
        minutes: n.minutes,
        prereqs: i > 0 ? [kept[i - 1].key] : [],
      }));
      const examDate = examDays ? addDays(day, examDays) : null;
      const plan = buildProgram({ notions: specs, selfLevels: {}, dailyMinutes, daysPerWeek, startDate: day, examDate });
      const id = await createProgram(
        db,
        {
          title: title.trim() || baseName(source.name) || 'Cours importé',
          subjectKey: null,
          levelLabel: `Cours importé · ${KIND_LABEL[source.kind]}`,
          examDate,
          dailyMinutes,
          daysPerWeek,
          source: 'import',
          contents: Object.fromEntries(kept.map((n) => [n.key, n.content])),
          document: { fileName: source.name, kind: source.kind, charCount: source.text.length },
        },
        plan,
      );
      haptic('success');
      router.replace(`/program/${id}?created=1`);
    } catch (e) {
      setError(`Le programme n’a pas pu être enregistré. ${e instanceof Error ? e.message : ''}`);
    } finally {
      setSaving(false);
    }
  };

  /* ---------- Lecture en cours ---------- */
  if (step === 'reading') {
    return (
      <Screen header={<TopBar title="Importer un cours" onBack={() => { setPdf(null); setStep('source'); }} />}>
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
            base64={pdf.base64}
            dom={{ style: { width: 1, height: 1, opacity: 0 }, matchContents: false }}
            onProgress={async (done, total) => setProgress({ done, total })}
            onResult={async ({ text }) => finishReading(pdf.name, 'pdf', text)}
            onFailure={async (message) => {
              setPdf(null);
              setStep('source');
              setError(`Lecture du PDF impossible : ${message}`);
            }}
          />
        ) : null}
      </Screen>
    );
  }

  /* ---------- Texte collé ---------- */
  if (step === 'paste') {
    return (
      <Screen
        header={<TopBar title="Coller du texte" onBack={() => setStep('source')} />}
        footer={
          <Button
            testID="import-paste-continue"
            label="Analyser le texte"
            disabled={pasted.trim().length < MIN_TEXT}
            onPress={() => finishReading('Texte collé', 'paste', pasted)}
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
  if (step === 'preview' && source && outline) {
    const cards = kept.reduce((n, x) => n + x.content.cards.length, 0);
    const questions = kept.reduce((n, x) => n + x.content.quiz.length, 0);
    let lastChapter: string | null = null;
    return (
      <Screen
        header={<TopBar title="Aperçu" onBack={() => setStep('source')} />}
        footer={
          <View style={{ gap: space.sm }}>
            {error ? (
              <Text variant="small" tone="danger">
                {error}
              </Text>
            ) : null}
            <Button
              testID="import-create"
              label={canCreate ? `Créer le programme · ${kept.length} notion${kept.length > 1 ? 's' : ''}` : 'Limite de programmes atteinte'}
              icon="check"
              onPress={create}
              loading={saving}
              disabled={!kept.length || !canCreate}
            />
          </View>
        }
      >
        <Animated.View entering={FadeInDown.duration(400)} style={{ marginTop: space.lg, gap: space.md }}>
          <TextField testID="import-title" label="Nom du programme" value={title} onChangeText={setTitle} />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {[
              { n: kept.length, l: 'notions' },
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
              {outline.structured
                ? 'Les notions suivent les titres de votre document.'
                : 'Aucun titre clair n’a été trouvé : le texte a été découpé en parties de taille régulière.'}{' '}
              Fiches, cartes et questions sont extraites de vos phrases par des règles (définitions, mots-clés, exemples) : ce n’est pas une IA
              qui réécrit le cours. Relisez-les et retirez ce qui ne sert pas.
            </Text>
          </View>
          {!canCreate ? (
            <Card style={{ gap: 4 }}>
              <Text variant="bodyStrong">Limite de l’offre gratuite</Text>
              <Text variant="small" tone="soft">
                L’offre gratuite garde {FREE_LIMITS.activePrograms} programmes actifs. Archivez-en un depuis l’onglet Programmes, puis revenez.
              </Text>
            </Card>
          ) : null}
        </Animated.View>

        <View style={{ marginTop: space.xl }}>
          <SectionTitle>Notions détectées</SectionTitle>
          <View style={{ gap: space.sm }}>
            {notions.map((n, i) => {
              const chapterHeader = n.chapter && n.chapter !== lastChapter ? n.chapter : null;
              lastChapter = n.chapter;
              const on = !excluded.has(n.key);
              return (
                <View key={n.key} style={{ gap: space.sm }}>
                  {chapterHeader ? (
                    <Text variant="overline" tone="accent" style={{ marginTop: i ? space.sm : 0 }}>
                      {chapterHeader}
                    </Text>
                  ) : null}
                  <Choice
                    testID={`import-notion-${i}`}
                    multi
                    selected={on}
                    title={n.title}
                    hint={`${n.content.cards.length} cartes · ${n.content.quiz.length} questions · ${n.minutes} min`}
                    onPress={() =>
                      setExcluded((ex) => {
                        const next = new Set(ex);
                        if (next.has(n.key)) next.delete(n.key);
                        else next.add(n.key);
                        return next;
                      })
                    }
                  />
                </View>
              );
            })}
          </View>
        </View>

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
      </Screen>
    );
  }

  /* ---------- Choix de la source ---------- */
  const sources: { key: string; icon: IconName; title: string; detail: string; onPress: () => void }[] = [
    { key: 'file', icon: 'upload', title: 'Choisir un fichier', detail: 'PDF, Word, PowerPoint, OpenDocument ou texte', onPress: pickFile },
    { key: 'paste', icon: 'clipboard', title: 'Coller du texte', detail: 'Depuis un site, une note ou le presse-papiers', onPress: () => { setError(null); setStep('paste'); } },
  ];
  return (
    <Screen header={<TopBar title="Importer un cours" />}>
      <Animated.View entering={FadeIn.duration(300)} style={{ marginTop: space.lg, gap: space.xs }}>
        <Text variant="title" accessibilityRole="header">
          Votre cours, en programme de révision
        </Text>
        <Text tone="soft">
          Memya découpe votre document en notions, en tire des fiches, des flashcards et des quiz, puis planifie les révisions. Tout se fait sur votre
          appareil.
        </Text>
      </Animated.View>

      <View style={{ marginTop: space.xl, gap: space.sm }}>
        {sources.map((s) => (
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
