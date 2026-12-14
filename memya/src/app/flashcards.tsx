import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInRight } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { FinishBadge, FlowHeader } from '@/components/content/FlowHeader';
import { Flashcard } from '@/components/content/Flashcard';
import { RatingBar, RATINGS } from '@/components/content/RatingBar';
import { goBack } from '@/components/navigation';
import { haptic } from '@/components/Pressable';
import { Screen } from '@/components/Screen';
import { Card } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { today } from '@/domain/dates';
import { RATING_LABEL } from '@/domain/engine/spacedRepetition';
import type { Rating } from '@/domain/types';
import {
  getNotion,
  getNotionContent,
  getProgram,
  listDueCards,
  reviewCard,
  syncCards,
  syncProgramCards,
  type Card as MemoCard,
} from '@/db/repository';
import { space } from '@/theme/tokens';

type Item = { card: MemoCard; retry?: boolean };

/**
 * Révision de flashcards avec répétition espacée par carte.
 * ?notion=ID : toutes les cartes d'une notion · ?program=ID : cartes du jour d'un programme · sans paramètre : cartes du jour.
 */
export default function Flashcards() {
  const db = useSQLiteContext();
  const { notion: notionParam, program: programParam } = useLocalSearchParams<{ notion?: string; program?: string }>();
  const [queue, setQueue] = useState<Item[] | null>(null);
  const [title, setTitle] = useState('Flashcards du jour');
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [results, setResults] = useState<Rating[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const day = today();
      if (notionParam) {
        const notion = await getNotion(db, Number(notionParam));
        const program = notion ? await getProgram(db, notion.programId) : null;
        if (!notion || !program) return setQueue([]);
        setTitle(notion.title);
        const cards = await syncCards(db, notion, await getNotionContent(db, notion, program));
        // Cartes dues d'abord, puis les nouvelles, puis les autres (révision libre).
        const rank = (c: MemoCard) => (c.state.dueDate && c.state.dueDate <= day ? 0 : c.state.lastReviewedAt === null ? 1 : 2);
        setQueue([...cards].sort((a, b) => rank(a) - rank(b)).map((card) => ({ card })));
        return;
      }
      if (programParam) {
        const program = await getProgram(db, Number(programParam));
        if (!program) return setQueue([]);
        setTitle(program.title);
        await syncProgramCards(db, program);
        setQueue((await listDueCards(db, day, program.id)).map((card) => ({ card })));
        return;
      }
      setQueue((await listDueCards(db, day)).map((card) => ({ card })));
    })().catch(() => setQueue([]));
  }, [db, notionParam, programParam]);

  if (queue === null) return <Screen>{null}</Screen>;
  const done = index >= queue.length;
  const header = <FlowHeader done={index} total={queue.length} closeLabel="Fermer les flashcards" />;

  if (queue.length === 0) {
    return (
      <Screen header={header}>
        <View style={{ marginTop: space.xxxl, gap: space.md }}>
          <Text variant="title">Aucune carte à revoir</Text>
          <Text tone="soft">
            {notionParam
              ? 'Cette notion n’a pas encore de carte. Créez les vôtres en quelques secondes.'
              : 'Les cartes d’une notion arrivent ici une fois que vous l’avez étudiée. Revenez après votre séance.'}
          </Text>
          {notionParam ? (
            <Button label="Créer des cartes" icon="plus" onPress={() => router.replace(`/cards/${notionParam}`)} style={{ alignSelf: 'flex-start' }} />
          ) : (
            <Button label="Retour" variant="secondary" onPress={goBack} style={{ alignSelf: 'flex-start' }} />
          )}
        </View>
      </Screen>
    );
  }

  if (done) {
    const known = results.filter((r) => r === 'good' || r === 'easy').length;
    return (
      <Screen header={header} footer={<Button testID="cards-finish" label="Terminer" onPress={goBack} />}>
        <Animated.View entering={FadeInDown.duration(500)} style={{ marginTop: space.xxl, gap: space.lg }}>
          <FinishBadge />
          <Text variant="title">Cartes revues</Text>
          <Text tone="soft">
            {known} carte{known > 1 ? 's' : ''} sur {results.length} bien retenue{known > 1 ? 's' : ''}. Chacune reviendra au bon moment, selon votre réponse.
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {RATINGS.map((r) => (
              <Card key={r} style={{ flexBasis: '47%', flexGrow: 1, padding: space.md, flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
                <Text variant="heading">{results.filter((x) => x === r).length}</Text>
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

  const item = queue[index];

  const rate = async (rating: Rating) => {
    if (saving) return;
    setSaving(true);
    try {
      const state = await reviewCard(db, item.card, rating);
      haptic(rating === 'again' ? 'light' : 'success');
      setResults((r) => [...r, rating]);
      setQueue((q) => {
        if (!q) return q;
        const updated = q.map((x, i) => (i === index ? { ...x, card: { ...x.card, state } } : x));
        // Une carte ratée revient une fois en fin de série.
        if (rating === 'again' && !item.retry) updated.push({ card: { ...item.card, state }, retry: true });
        return updated;
      });
      setFlipped(false);
      setIndex((i) => i + 1);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      header={header}
      footer={
        flipped ? (
          <Animated.View entering={FadeIn.duration(200)}>
            <RatingBar state={item.card.state} onRate={rate} disabled={saving} prompt="Aviez-vous la bonne réponse ?" testPrefix="card-rate" />
          </Animated.View>
        ) : (
          <Button testID="card-flip" label="Voir la réponse" onPress={() => setFlipped(true)} />
        )
      }
    >
      <View style={{ marginTop: space.lg, gap: space.lg }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md }}>
          <Text variant="small" tone="muted" numberOfLines={1} style={{ flex: 1 }}>
            {title}
          </Text>
          {notionParam ? (
            <Button label="Gérer" icon="edit" variant="ghost" compact onPress={() => router.push(`/cards/${notionParam}`)} />
          ) : null}
        </View>
        <Animated.View key={`${index}`} entering={FadeInRight.duration(300)}>
          <Flashcard
            front={item.card.front}
            back={item.card.back}
            flipped={flipped}
            onFlip={() => setFlipped((f) => !f)}
            caption={item.retry ? 'Nouvelle tentative' : item.card.origin === 'user' ? 'Votre carte' : 'Question'}
          />
        </Animated.View>
      </View>
    </Screen>
  );
}
