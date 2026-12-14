import { router, useLocalSearchParams } from 'expo-router';
import { setAudioModeAsync } from 'expo-audio';
import * as Speech from 'expo-speech';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { goBack } from '@/components/navigation';
import { Pressable } from '@/components/Pressable';
import { Screen, TopBar } from '@/components/Screen';
import { Card, Chip, SectionTitle } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { LOOKS, NAMES } from '@/components/video/Character';
import { Stage } from '@/components/video/Stage';
import type { NotionContent } from '@/domain/content/types';
import { visemes, wordDuration, wordsWithIndex } from '@/domain/video/lipsync';
import { buildScript, estimateDuration, SEGMENT_LABEL, seedOf, shotDuration, spokenText, type Scene, type Shot, type Speaker } from '@/domain/video/script';
import { getNotion, getNotionContent, getProgram, getSetting, programContents, setSetting } from '@/db/repository';
import { aiStatus, rewriteScene, type AiStatus } from '@/features/ai/appleIntelligence';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

type Entry = { notionId: number; title: string; chapter: string | null; content: NotionContent };

/** Débit naturel : on ne touche plus à la hauteur, qui rendait les voix artificielles. */
const RATE: Record<Speaker, number> = { nora: 0.98, sami: 1.0 };
const ANSWER_SECONDS = 12;

const FEMALE = /(am[ée]lie|audrey|aur[ée]lie|marie|virginie|julie|c[ée]line|hortense|l[ée]a|chantal|jacqueline|eloise|denise|vivienne|brigitte|claire|charlotte|ines)/i;
const MALE = /(thomas|daniel|nicolas|henri|paul|mathieu|antoine|alain|remi|rémi|jerome|jérôme|claude|felix|guillaume)/i;
/** Voix « Eloquence » et voix fantaisie d'Apple : très robotiques, jamais choisies automatiquement. */
const ROBOTIC_NAMES = /^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|jacques|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|albert|fred|junior|kathy|ralph)\b/i;

type VoiceOption = { id: string; name: string; quality: number; language: string; robotic: boolean };

const QUALITY_LABEL = ['Standard', 'Améliorée', 'Premium'];

function clock(s: number) {
  return `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
}

/** Voix françaises de l'appareil, les meilleures d'abord ; les voix robotiques sont repérées. */
async function listFrenchVoices(): Promise<VoiceOption[]> {
  try {
    const all = (await Speech.getAvailableVoicesAsync()).filter((v) => v.language?.toLowerCase().startsWith('fr'));
    const quality = (q: unknown) => (String(q).toLowerCase() === 'premium' ? 2 : String(q).toLowerCase() === 'enhanced' ? 1 : 0);
    return all
      .map((v) => {
        const id = String(v.identifier);
        const name = String(v.name ?? id).replace(/\s*\((premium|enhanced|améliorée|amélioré)\)\s*/i, '');
        const robotic = /eloquence|speech\.synthesis|novelty/i.test(id) || ROBOTIC_NAMES.test(name);
        // Certaines plateformes ne donnent pas la qualité : on la devine d'après l'identifiant.
        const q = Math.max(quality(v.quality), /premium/i.test(id) ? 2 : /enhanced/i.test(id) ? 1 : 0);
        return { id, name, quality: q, language: v.language, robotic };
      })
      .sort(
        (a, b) =>
          Number(a.robotic) - Number(b.robotic) ||
          b.quality - a.quality ||
          Number(b.language === 'fr-FR') - Number(a.language === 'fr-FR') ||
          a.name.localeCompare(b.name),
      );
  } catch {
    return [];
  }
}

/** Choix automatique : une voix féminine naturelle pour Nora, masculine pour Sami. */
function autoVoices(list: VoiceOption[]): Partial<Record<Speaker, string>> {
  const usable = list.filter((v) => !v.robotic);
  if (!usable.length) return {};
  const nora = usable.find((v) => FEMALE.test(v.name)) ?? usable[0];
  const sami = usable.find((v) => MALE.test(v.name) && v !== nora) ?? usable.find((v) => v !== nora) ?? nora;
  return { nora: nora.id, sami: sami.id };
}

/** Réplique effectivement dite : elle peut dépendre de la réponse du spectateur. */
function lineOf(shot: Shot, picked: number | null): string {
  if (!shot.variants || picked === null || shot.graphic.type !== 'question') return shot.text;
  return picked === shot.graphic.answer ? shot.variants.right : shot.variants.wrong;
}

export default function Video() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { width: screenW } = useWindowDimensions();
  const params = useLocalSearchParams<{ notion?: string; program?: string; start?: string }>();
  const [entries, setEntries] = useState<Entry[] | null | undefined>(undefined);
  const [programTitle, setProgramTitle] = useState<string | null>(null);
  const [entry, setEntry] = useState(0);
  const [scene, setScene] = useState<Scene | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [awaiting, setAwaiting] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [countdown, setCountdown] = useState(ANSWER_SECONDS);
  const [voiceOn, setVoiceOn] = useState(true);
  const [subsOn, setSubsOn] = useState(true);
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [aiOn, setAiOn] = useState(true);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [word, setWord] = useState(-1);
  const voices = useRef<Partial<Record<Speaker, string>>>({});
  const [voiceList, setVoiceList] = useState<VoiceOption[]>([]);
  const [voiceChoice, setVoiceChoice] = useState<Partial<Record<Speaker, string>>>({});
  const [voiceEdit, setVoiceEdit] = useState<Speaker | null>(null);
  const token = useRef(0);
  const open = useSharedValue(0);
  const round = useSharedValue(0);
  const lips = useMemo(() => ({ open, round }), [open, round]);

  /* ---------- Chargement : une notion, ou toutes celles d'un programme (film du cours) ---------- */
  useEffect(() => {
    (async () => {
      const [voicePref, subsPref, aiPref, status, noraPref, samiPref, list] = await Promise.all([
        getSetting(db, 'video.voice'),
        getSetting(db, 'video.subtitles'),
        getSetting(db, 'video.ai'),
        aiStatus(),
        getSetting(db, 'video.voice.nora'),
        getSetting(db, 'video.voice.sami'),
        listFrenchVoices(),
      ]);
      if (voicePref === 'off') setVoiceOn(false);
      if (subsPref === 'off') setSubsOn(false);
      if (aiPref === 'off') setAiOn(false);
      setAi(status);
      const auto = autoVoices(list);
      const has = (id: string | null) => (id && list.some((v) => v.id === id) ? id : undefined);
      voices.current = { nora: has(noraPref) ?? auto.nora, sami: has(samiPref) ?? auto.sami };
      setVoiceList(list);
      setVoiceChoice(voices.current);

      if (params.program) {
        const program = await getProgram(db, Number(params.program));
        if (!program) return setEntries(null);
        setProgramTitle(program.title);
        const list = (await programContents(db, program))
          .filter((c) => c.content.fiche)
          .map((c) => ({ notionId: c.notion.id, title: c.notion.title, chapter: c.content.chapter ?? null, content: c.content }));
        setEntries(list);
        const start = list.findIndex((e) => e.notionId === Number(params.start));
        setEntry(start > 0 ? start : 0);
        return;
      }
      const notion = await getNotion(db, Number(params.notion));
      const program = notion ? await getProgram(db, notion.programId) : null;
      if (!notion || !program) return setEntries(null);
      const content = await getNotionContent(db, notion, program);
      setEntries([{ notionId: notion.id, title: notion.title, chapter: content.chapter ?? null, content }]);
    })().catch(() => setEntries(null));
  }, [db, params.notion, params.program, params.start]);

  const film = (entries?.length ?? 0) > 1;
  const baseScene = useCallback(
    (i: number): Scene | null => {
      const e = entries?.[i];
      if (!e) return null;
      return buildScript(e.title, e.content, {
        key: String(e.notionId),
        chapter: e.chapter,
        film: film ? { index: i, total: entries!.length, nextTitle: entries![i + 1]?.title ?? null } : undefined,
      });
    },
    [entries, film],
  );

  /** Scène d'une notion, avec le dialogue réécrit par Apple Intelligence si disponible (mis en cache). */
  const prepareScene = useCallback(
    async (i: number): Promise<{ scene: Scene; note: string | null } | null> => {
      const base = baseScene(i);
      if (!base || !base.shots.length) return base ? { scene: base, note: null } : null;
      if (!ai?.available || !aiOn) return { scene: base, note: null };
      const cacheKey = `video.ai.${base.key}.${seedOf(base.shots.map((s) => s.text).join('|'))}`;
      const cached = await getSetting(db, cacheKey);
      if (cached) {
        try {
          const texts = JSON.parse(cached) as string[];
          if (texts.length === base.shots.length) return { scene: { ...base, shots: base.shots.map((s, k) => ({ ...s, text: texts[k] })) }, note: 'Dialogue réécrit par Apple Intelligence' };
        } catch {
          // cache illisible : on régénère
        }
      }
      const res = await rewriteScene(base);
      if (!res || !res.replaced) return { scene: base, note: null };
      await setSetting(db, cacheKey, JSON.stringify(res.scene.shots.map((s) => s.text))).catch(() => {});
      return { scene: res.scene, note: `${res.replaced} répliques réécrites par Apple Intelligence` };
    },
    [baseScene, ai, aiOn, db],
  );

  useEffect(() => {
    if (!entries?.length || ai === null) return;
    let cancelled = false;
    setPreparing(true);
    prepareScene(entry)
      .then((r) => {
        if (cancelled) return;
        setScene(r?.scene ?? null);
        setAiNote(r?.note ?? null);
        setIndex(0);
        setPicked(null);
        setAwaiting(false);
        setPreparing(false);
        // La notion suivante se prépare pendant celle-ci.
        if (entries[entry + 1]) prepareScene(entry + 1).catch(() => {});
      })
      .catch(() => !cancelled && setPreparing(false));
    return () => {
      cancelled = true;
    };
  }, [entries, entry, ai, prepareScene]);

  const shots = scene?.shots ?? [];
  const shot = shots[Math.min(index, Math.max(0, shots.length - 1))];
  const line = shot ? lineOf(shot, picked) : '';

  const indexRef = useRef(0);
  indexRef.current = index;
  const goNext = useCallback(() => {
    setWord(-1);
    if (indexRef.current < shots.length - 1) {
      setIndex(indexRef.current + 1);
    } else if (entries && entry < entries.length - 1) {
      setEntry(entry + 1); // film : notion suivante
    } else {
      setPlaying(false);
      setEnded(true);
    }
  }, [shots.length, entries, entry]);

  const advance = useCallback(
    (from: number) => {
      if (from !== token.current) return; // rappel d'un plan déjà quitté
      if (shot?.interactive && picked === null) {
        setAwaiting(true);
        setCountdown(ANSWER_SECONDS);
        return;
      }
      goNext();
    },
    [shot, picked, goNext],
  );

  /* ---------- Lecture d'un plan : voix, bouche synchronisée, sous-titres ---------- */
  useEffect(() => {
    if (!playing || awaiting || !shot || preparing) return;
    const my = ++token.current;
    const spoken = spokenText(line);
    const words = wordsWithIndex(spoken);
    const plannedMs = shotDuration({ text: line }) * 1000;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let gotBoundary = false;

    const sayWord = (i: number) => {
      const w = words[i];
      if (!w) return;
      setWord(i);
      const keys = visemes(w.word, wordDuration(w.word, RATE[shot.speaker]) * 0.92);
      open.value = withSequence(...keys.map((key) => withTiming(key.open, { duration: key.ms })), withTiming(0.05, { duration: 80 }));
      round.value = withSequence(...keys.map((key) => withTiming(key.round, { duration: key.ms })), withTiming(0, { duration: 80 }));
    };
    // Sans évènements de la voix (web, certaines voix Android, voix coupée) : mots cadencés à l'estimation.
    const schedule = (totalMs: number) => {
      const durations = words.map((w) => wordDuration(w.word));
      const sum = durations.reduce((a, b) => a + b, 0) || 1;
      let t = 0;
      words.forEach((_, i) => {
        timers.push(
          setTimeout(() => {
            if (!gotBoundary) sayWord(i);
          }, t),
        );
        t += (durations[i] / sum) * totalMs * 0.92;
      });
    };

    if (voiceOn) {
      const say = (voice: string | undefined): void =>
        Speech.speak(spoken, {
          language: 'fr-FR',
          voice,
          rate: RATE[shot.speaker],
          onStart: () => {
            timers.push(setTimeout(() => !gotBoundary && schedule(plannedMs - 400), 400));
          },
          onBoundary: (ev: unknown) => {
            const charIndex = (ev as { charIndex?: number })?.charIndex;
            if (typeof charIndex !== 'number') return;
            gotBoundary = true;
            let i = 0;
            while (i + 1 < words.length && words[i + 1].index <= charIndex) i += 1;
            sayWord(i);
          },
          onDone: () => {
            timers.push(setTimeout(() => advance(my), 380));
          },
          // Voix choisie indisponible : on réessaie avec la voix française par défaut au lieu de passer en silence.
          onError: () => (voice ? say(undefined) : advance(my)),
        });
      say(voices.current[shot.speaker]);
      // Filet de sécurité : certaines plateformes ne signalent jamais la fin de la lecture.
      timers.push(setTimeout(() => advance(my), plannedMs * 2.2 + 3000));
    } else {
      schedule(plannedMs);
      timers.push(setTimeout(() => advance(my), plannedMs));
    }
    return () => {
      timers.forEach(clearTimeout);
      Speech.stop().catch(() => {});
      open.value = withTiming(0, { duration: 120 });
      round.value = withTiming(0, { duration: 120 });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, awaiting, index, entry, voiceOn, scene, preparing]);

  /* ---------- Question au spectateur : attente de sa réponse ---------- */
  useEffect(() => {
    if (!awaiting || !playing) return;
    if (countdown <= 0) {
      setAwaiting(false);
      goNext();
      return;
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [awaiting, playing, countdown, goNext]);

  const answer = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (awaiting) {
      setAwaiting(false);
      goNext();
    }
  };

  useEffect(() => () => void Speech.stop().catch(() => {}), []);
  // iOS : sans cela, la synthèse vocale se tait quand l'iPhone est en mode silencieux.
  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(() => {});
  }, []);

  if (entries === undefined || (entries?.length && !scene && preparing)) {
    return (
      <Screen header={<TopBar title="Vidéo" />}>
        <Text tone="soft" style={{ marginTop: space.xl }}>
          {preparing && ai?.available && aiOn ? 'Nora et Sami répètent leur texte…' : 'Préparation de la vidéo…'}
        </Text>
      </Screen>
    );
  }
  if (!entries || !entries.length || !scene || !shots.length) {
    return (
      <Screen header={<TopBar />}>
        <View style={{ marginTop: space.xl, gap: space.md }}>
          <Text variant="title">Pas de vidéo</Text>
          <Text tone="soft">La vidéo se construit à partir de la fiche de la notion, et celle-ci n’en a pas encore.</Text>
          <Button label="Retour" variant="secondary" onPress={goBack} style={{ alignSelf: 'flex-start' }} />
        </View>
      </Screen>
    );
  }

  const stageW = Math.min(screenW - space.lg * 2, 720 - space.lg * 2);
  const total = estimateDuration(scene);
  const elapsed = shots.slice(0, index).reduce((t, s) => t + shotDuration(s), 0);
  const current = entries[entry];
  const question = shot.graphic.type === 'question' && !shot.graphic.reveal ? shot.graphic : null;

  const toggle = () => {
    if (ended) {
      setEnded(false);
      setEntry(film ? 0 : entry);
      setIndex(0);
      setPicked(null);
      setPlaying(true);
      return;
    }
    setPlaying((p) => !p);
  };
  const jump = (i: number) => {
    setEnded(false);
    setAwaiting(false);
    setWord(-1);
    setIndex(Math.max(0, Math.min(shots.length - 1, i)));
  };
  const jumpEntry = (i: number) => {
    setEnded(false);
    setAwaiting(false);
    setWord(-1);
    setEntry(i);
  };
  const setVoice = (on: boolean) => {
    setVoiceOn(on);
    setSetting(db, 'video.voice', on ? 'on' : 'off').catch(() => {});
  };
  const chooseVoice = (who: Speaker, id: string) => {
    voices.current = { ...voices.current, [who]: id };
    setVoiceChoice(voices.current);
    setSetting(db, `video.voice.${who}`, id).catch(() => {});
    if (!playing) {
      Speech.stop().catch(() => {});
      Speech.speak(who === 'nora' ? 'Bonjour, moi c’est Nora.' : 'Salut, moi c’est Sami.', { language: 'fr-FR', voice: id, rate: RATE[who] });
    }
  };
  const setSubs = (on: boolean) => {
    setSubsOn(on);
    setSetting(db, 'video.subtitles', on ? 'on' : 'off').catch(() => {});
  };
  const setAiPref = (on: boolean) => {
    setAiOn(on);
    setSetting(db, 'video.ai', on ? 'on' : 'off').catch(() => {});
  };

  // Sous-titres : le mot en cours est suivi au fil de la voix.
  const displayWords = line.split(/(\s+)/);
  const spokenCount = Math.max(1, wordsWithIndex(spokenText(line)).length);
  const solidWords = displayWords.filter((w) => w.trim()).length;
  const highlightUpTo = word < 0 ? -1 : Math.round(((word + 1) / spokenCount) * solidWords) - 1;
  let solidIndex = -1;

  return (
    <Screen header={<TopBar title={film ? 'Film du cours' : 'Vidéo'} />}>
      {film ? (
        <Text variant="overline" tone="accent" style={{ marginTop: space.md }}>
          {programTitle} · notion {entry + 1} sur {entries.length}
        </Text>
      ) : null}
      <Text variant="heading" style={{ marginTop: film ? 4 : space.md }} accessibilityRole="header">
        {scene.title}
      </Text>
      <Text variant="small" tone="muted" style={{ marginTop: 4 }}>
        {current.chapter ? `${current.chapter} · ` : ''}Avec Nora et Sami · environ {Math.max(1, Math.round(total / 60))} min
      </Text>

      <View style={{ marginTop: space.lg }}>
        <Pressable onPress={toggle} scaleTo={1} hapticKind={null} accessibilityLabel={playing ? 'Mettre en pause' : 'Lire la vidéo'} testID="video-stage">
          <Stage scene={scene} index={index} playing={playing && !awaiting} width={stageW} lips={lips} picked={picked} shotMs={shotDuration({ text: line }) * 1000} />
          {!playing ? (
            <Animated.View entering={FadeIn.duration(200)} style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(22,22,28,0.18)', borderRadius: 20 }}>
              <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={ended ? 'repeat' : 'play'} size={28} color="#FFFFFF" strokeWidth={2} />
              </View>
            </Animated.View>
          ) : null}
        </Pressable>
      </View>

      {/* question au spectateur : on répond pendant la vidéo */}
      {question ? (
        <Animated.View entering={FadeInDown.duration(300)} style={{ marginTop: space.md, gap: space.sm }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text variant="overline" tone="accent">
              À toi de répondre
            </Text>
            {awaiting ? (
              <Text variant="label" tone="muted">
                {countdown} s
              </Text>
            ) : null}
          </View>
          {question.choices.map((c, i) => (
            <Pressable
              key={`${i}-${c}`}
              testID={`video-choice-${i}`}
              onPress={() => answer(i)}
              disabled={picked !== null}
              accessibilityLabel={`Réponse ${String.fromCharCode(65 + i)} : ${c}`}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.sm,
                padding: space.md,
                borderRadius: radius.md,
                borderWidth: picked === i ? 2 : 1,
                borderColor: picked === i ? colors.accent : colors.line,
                backgroundColor: colors.surface,
              }}
            >
              <Text variant="label" tone="accent">
                {String.fromCharCode(65 + i)}
              </Text>
              <Text style={{ flex: 1 }}>{c}</Text>
            </Pressable>
          ))}
        </Animated.View>
      ) : null}

      {/* sous-titres synchronisés */}
      <View style={{ minHeight: 92, marginTop: space.md }} testID="video-subtitles">
        {subsOn ? (
          <Animated.View key={`${entry}-${index}`} entering={FadeIn.duration(250)} style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ width: 4, borderRadius: 2, backgroundColor: LOOKS[shot.speaker].top }} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="label" style={{ color: shot.speaker === 'nora' ? colors.ink : colors.inkSoft }}>
                {NAMES[shot.speaker]}
              </Text>
              <Text style={{ fontSize: 17, lineHeight: 25 }}>
                {displayWords.map((w, i) => {
                  if (!w.trim()) return w;
                  solidIndex += 1;
                  const said = highlightUpTo >= 0 && solidIndex <= highlightUpTo;
                  return (
                    <Text key={i} style={{ color: said || !playing ? colors.ink : colors.muted }}>
                      {w}
                    </Text>
                  );
                })}
              </Text>
            </View>
          </Animated.View>
        ) : null}
      </View>

      {/* progression : un segment par plan, rubrique en cours */}
      <View style={{ flexDirection: 'row', gap: 3, marginTop: space.md }}>
        {shots.map((s, i) => (
          <Pressable key={i} onPress={() => jump(i)} hapticKind="select" scaleTo={1} accessibilityLabel={`Aller au plan ${i + 1} : ${SEGMENT_LABEL[s.segment]}`} style={{ flex: 1, paddingVertical: 8 }}>
            <View
              style={{
                height: 4,
                borderRadius: 2,
                marginLeft: i > 0 && shots[i - 1].segment !== s.segment ? 3 : 0,
                backgroundColor: i < index || (i === index && ended) ? colors.ink : i === index ? colors.accent : colors.line,
              }}
            />
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text variant="label" tone="muted">
          {clock(elapsed)} · {SEGMENT_LABEL[shot.segment]}
        </Text>
        <Text variant="label" tone="muted">
          {clock(total)}
        </Text>
      </View>

      {/* commandes */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.lg, marginTop: space.md }}>
        <IconButton icon={voiceOn ? 'volume' : 'mute'} label={voiceOn ? 'Couper la voix' : 'Activer la voix'} onPress={() => setVoice(!voiceOn)} />
        <IconButton icon="prev" label="Plan précédent" onPress={() => jump(index - 1)} />
        <Pressable
          testID="video-play"
          onPress={toggle}
          accessibilityLabel={playing ? 'Pause' : ended ? 'Revoir' : 'Lecture'}
          style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name={playing ? 'pause' : ended ? 'repeat' : 'play'} size={26} color={colors.bg} strokeWidth={2} />
        </Pressable>
        <IconButton icon="next" label="Plan suivant" onPress={() => jump(index + 1)} />
        <IconButton icon="subtitles" label={subsOn ? 'Masquer les sous-titres' : 'Afficher les sous-titres'} onPress={() => setSubs(!subsOn)} />
      </View>

      {ended ? (
        <Card style={{ marginTop: space.xl, gap: space.sm }}>
          <Text variant="bodyStrong">Et maintenant ?</Text>
          <Text variant="small" tone="soft">
            Vérifiez ce que vous avez retenu tant que c’est frais.
          </Text>
          <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
            <Button label="Faire le quiz" icon="quiz" compact onPress={() => router.replace(`/quiz?notion=${current.notionId}`)} />
            <Button label="Flashcards" icon="cards" variant="secondary" compact onPress={() => router.replace(`/flashcards?notion=${current.notionId}`)} />
          </View>
        </Card>
      ) : null}

      {/* film du cours : liste des notions, par chapitre */}
      {film ? (
        <View style={{ marginTop: space.xl }}>
          <SectionTitle>Au programme</SectionTitle>
          <View style={{ gap: space.xs }}>
            {entries.map((e, i) => {
              const chapterHead = e.chapter && e.chapter !== entries[i - 1]?.chapter ? e.chapter : null;
              const on = i === entry;
              return (
                <View key={e.notionId} style={{ gap: space.xs }}>
                  {chapterHead ? (
                    <Text variant="overline" tone="muted" style={{ marginTop: i ? space.sm : 0 }}>
                      {chapterHead}
                    </Text>
                  ) : null}
                  <Pressable
                    testID={`video-playlist-${i}`}
                    onPress={() => jumpEntry(i)}
                    accessibilityLabel={`Lire ${e.title}`}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: on ? colors.surface : 'transparent', borderWidth: 1, borderColor: on ? colors.accent : colors.line }}
                  >
                    <Text variant="label" tone={on ? 'accent' : 'muted'} style={{ width: 22 }}>
                      {i + 1}
                    </Text>
                    <Text variant={on ? 'bodyStrong' : 'body'} style={{ flex: 1 }} numberOfLines={2}>
                      {e.title}
                    </Text>
                    {on && playing ? <Icon name="volume" size={16} color={colors.accent} /> : null}
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* réglages et transparence */}
      <View style={{ marginTop: space.xl, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, gap: space.sm }}>
        {voiceList.length ? (
          <View style={{ gap: space.sm }}>
            <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
              {(['nora', 'sami'] as const).map((who) => {
                const v = voiceList.find((o) => o.id === voiceChoice[who]);
                return (
                  <Chip
                    key={who}
                    testID={`video-voice-${who}`}
                    label={`Voix de ${NAMES[who]} : ${v ? v.name : 'par défaut'}`}
                    selected={voiceEdit === who}
                    onPress={() => setVoiceEdit(voiceEdit === who ? null : who)}
                  />
                );
              })}
            </View>
            {voiceEdit ? (
              <View style={{ flexDirection: 'row', gap: space.xs, flexWrap: 'wrap' }}>
                {voiceList.map((v) => (
                  <Chip
                    key={v.id}
                    label={`${v.name} · ${v.robotic ? 'Robotique' : QUALITY_LABEL[v.quality]}${v.language !== 'fr-FR' ? ` · ${v.language.slice(3)}` : ''}`}
                    selected={voiceChoice[voiceEdit] === v.id}
                    onPress={() => chooseVoice(voiceEdit, v.id)}
                  />
                ))}
              </View>
            ) : null}
            {voiceList.every((v) => v.quality === 0 || v.robotic) ? (
              <Text variant="small" tone="soft">
                Pour des voix bien plus naturelles, téléchargez une voix française « Améliorée » ou « Premium » : Réglages › Accessibilité › Contenu énoncé › Voix › Français. Revenez ensuite sur cette vidéo.
              </Text>
            ) : null}
          </View>
        ) : null}
        {ai?.available ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}>
            <Chip testID="video-ai" label={aiOn ? 'Dialogue IA : activé' : 'Dialogue IA : désactivé'} selected={aiOn} onPress={() => setAiPref(!aiOn)} />
          </View>
        ) : null}
        <Text variant="small" tone="muted">
          {aiNote
            ? `${aiNote}, sur votre iPhone. Le fond vient de votre cours ; chaque réplique réécrite est contrôlée (termes et nombres conservés), sinon l’originale est gardée.`
            : 'Scène animée en direct sur votre appareil à partir de la fiche, avec un dialogue construit sur des modèles.'}{' '}
          La voix est celle de votre appareil : sa qualité dépend des voix françaises installées (Réglages › Accessibilité › Contenu énoncé › Voix).
          {ai && !ai.available && ai.reason ? ` Dialogue réécrit par IA : ${ai.reason.charAt(0).toLowerCase()}${ai.reason.slice(1)}` : ''}
        </Text>
      </View>
    </Screen>
  );
}
