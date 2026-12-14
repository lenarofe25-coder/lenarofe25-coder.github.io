import { router, useLocalSearchParams } from 'expo-router';
import * as Speech from 'expo-speech';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { goBack } from '@/components/navigation';
import { Pressable } from '@/components/Pressable';
import { Screen, TopBar } from '@/components/Screen';
import { Card } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { LOOKS, NAMES } from '@/components/video/Character';
import { Stage } from '@/components/video/Stage';
import { buildScript, estimateDuration, shotDuration, spokenText, type Scene, type Speaker } from '@/domain/video/script';
import { getNotion, getNotionContent, getProgram, getSetting, setSetting } from '@/db/repository';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

/** Hauteur de voix par personnage, quand l'appareil n'a qu'une seule voix française. */
const PITCH: Record<Speaker, number> = { nora: 1.0, sami: 1.22 };

function clock(s: number) {
  return `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
}

/** Choisit deux voix françaises distinctes si l'appareil en propose, sinon la voix par défaut. */
async function pickVoices(): Promise<Partial<Record<Speaker, string>>> {
  try {
    const voices = (await Speech.getAvailableVoicesAsync()).filter((v) => v.language?.toLowerCase().startsWith('fr'));
    const ranked = [...voices].sort((a, b) => (String(b.quality) === 'Enhanced' ? 1 : 0) - (String(a.quality) === 'Enhanced' ? 1 : 0));
    if (ranked.length >= 2) return { nora: ranked[0].identifier, sami: ranked[1].identifier };
    if (ranked.length === 1) return { nora: ranked[0].identifier, sami: ranked[0].identifier };
  } catch {
    // Pas de liste de voix : la voix système par défaut sera utilisée.
  }
  return {};
}

export default function Video() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { width: screenW } = useWindowDimensions();
  const { notion: notionParam } = useLocalSearchParams<{ notion: string }>();
  const [scene, setScene] = useState<Scene | null | undefined>(undefined);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [subsOn, setSubsOn] = useState(true);
  const voices = useRef<Partial<Record<Speaker, string>>>({});
  const token = useRef(0);

  useEffect(() => {
    (async () => {
      const notion = await getNotion(db, Number(notionParam));
      const program = notion ? await getProgram(db, notion.programId) : null;
      if (!notion || !program) return setScene(null);
      const content = await getNotionContent(db, notion, program);
      const [voicePref, subsPref] = await Promise.all([getSetting(db, 'video.voice'), getSetting(db, 'video.subtitles')]);
      if (voicePref === 'off') setVoiceOn(false);
      if (subsPref === 'off') setSubsOn(false);
      voices.current = await pickVoices();
      setScene(buildScript(notion.title, content));
    })().catch(() => setScene(null));
  }, [db, notionParam]);

  const shots = scene?.shots ?? [];
  const shot = shots[Math.min(index, Math.max(0, shots.length - 1))];

  const advance = useCallback(
    (from: number) => {
      if (from !== token.current) return; // rappel d'un plan déjà quitté
      setIndex((i) => {
        if (i >= shots.length - 1) {
          setPlaying(false);
          setEnded(true);
          return i;
        }
        return i + 1;
      });
    },
    [shots.length],
  );

  // Lecture d'un plan : voix de l'appareil si activée, sinon minuterie calée sur la longueur du texte.
  useEffect(() => {
    if (!playing || !shot) return;
    const my = ++token.current;
    const duration = shotDuration(shot) * 1000;
    let fallback: ReturnType<typeof setTimeout>;
    if (voiceOn) {
      Speech.speak(spokenText(shot.text), {
        language: 'fr-FR',
        voice: voices.current[shot.speaker],
        pitch: voices.current.nora && voices.current.nora !== voices.current.sami ? 1 : PITCH[shot.speaker],
        rate: 1,
        onDone: () => {
          setTimeout(() => advance(my), 350);
        },
        onError: () => advance(my),
      });
      // Filet de sécurité : certaines plateformes ne signalent jamais la fin de la lecture.
      fallback = setTimeout(() => advance(my), duration * 2.2 + 3000);
    } else {
      fallback = setTimeout(() => advance(my), duration);
    }
    return () => {
      clearTimeout(fallback);
      Speech.stop().catch(() => {});
    };
  }, [playing, index, voiceOn, shot, advance]);

  useEffect(() => () => void Speech.stop().catch(() => {}), []);

  if (scene === undefined) return <Screen header={<TopBar />}>{null}</Screen>;
  if (scene === null || !shots.length) {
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

  const stageW = Math.min(screenW - space.lg * 2, 640 - space.lg * 2);
  const total = estimateDuration(scene);
  const elapsed = shots.slice(0, index).reduce((t, s) => t + shotDuration(s), 0);

  const toggle = () => {
    if (ended) {
      setEnded(false);
      setIndex(0);
      setPlaying(true);
      return;
    }
    setPlaying((p) => !p);
  };
  const jump = (i: number) => {
    setEnded(false);
    setIndex(Math.max(0, Math.min(shots.length - 1, i)));
  };
  const setVoice = (on: boolean) => {
    setVoiceOn(on);
    setSetting(db, 'video.voice', on ? 'on' : 'off').catch(() => {});
  };
  const setSubs = (on: boolean) => {
    setSubsOn(on);
    setSetting(db, 'video.subtitles', on ? 'on' : 'off').catch(() => {});
  };

  return (
    <Screen header={<TopBar title="Vidéo" />}>
      <Text variant="heading" style={{ marginTop: space.md }} accessibilityRole="header">
        {scene.title}
      </Text>
      <Text variant="small" tone="muted" style={{ marginTop: 4 }}>
        Avec Nora et Sami · environ {Math.max(1, Math.round(total / 60))} min
      </Text>

      <View style={{ marginTop: space.lg }}>
        <Pressable onPress={toggle} scaleTo={1} hapticKind={null} accessibilityLabel={playing ? 'Mettre en pause' : 'Lire la vidéo'} testID="video-stage">
          <Stage scene={scene} index={index} playing={playing} width={stageW} />
          {!playing ? (
            <Animated.View entering={FadeIn.duration(200)} style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(22,22,28,0.18)', borderRadius: 20 }}>
              <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={ended ? 'repeat' : 'play'} size={28} color="#FFFFFF" strokeWidth={2} />
              </View>
            </Animated.View>
          ) : null}
        </Pressable>
      </View>

      {/* sous-titres */}
      <View style={{ minHeight: 92, marginTop: space.md }} testID="video-subtitles">
        {subsOn ? (
          <Animated.View key={index} entering={FadeIn.duration(250)} style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ width: 4, borderRadius: 2, backgroundColor: LOOKS[shot.speaker].top }} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="label" style={{ color: shot.speaker === 'nora' ? colors.ink : colors.inkSoft }}>
                {NAMES[shot.speaker]}
              </Text>
              <Text style={{ fontSize: 17, lineHeight: 25 }}>{shot.text}</Text>
            </View>
          </Animated.View>
        ) : null}
      </View>

      {/* progression : un segment par plan */}
      <View style={{ flexDirection: 'row', gap: 3, marginTop: space.md }}>
        {shots.map((_, i) => (
          <Pressable key={i} onPress={() => jump(i)} hapticKind="select" scaleTo={1} accessibilityLabel={`Aller au plan ${i + 1}`} style={{ flex: 1, paddingVertical: 8 }}>
            <View style={{ height: 4, borderRadius: 2, backgroundColor: i < index || (i === index && ended) ? colors.ink : i === index ? colors.accent : colors.line }} />
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text variant="label" tone="muted">
          {clock(elapsed)}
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
            <Button label="Faire le quiz" icon="quiz" compact onPress={() => router.replace(`/quiz?notion=${notionParam}`)} />
            <Button label="Flashcards" icon="cards" variant="secondary" compact onPress={() => router.replace(`/flashcards?notion=${notionParam}`)} />
          </View>
        </Card>
      ) : null}

      <View style={{ marginTop: space.xl, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surfaceAlt }}>
        <Text variant="small" tone="muted">
          Scène animée en direct sur votre appareil à partir de la fiche, avec un dialogue construit sur des modèles. La voix est celle de votre
          appareil : sa qualité dépend des voix françaises installées.
        </Text>
      </View>
    </Screen>
  );
}
