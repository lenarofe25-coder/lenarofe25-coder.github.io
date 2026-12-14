import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Pressable } from '@/components/Pressable';
import { Screen, TopBar } from '@/components/Screen';
import { Card, SectionTitle, TextField } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { EMPTY_CONTENT } from '@/domain/content/types';
import { addUserCard, getNotion, getNotionContent, getProgram, removeCard, syncCards, updateUserCard, type Card as MemoCard } from '@/db/repository';
import { useFocusData } from '@/db/useData';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Gestion des cartes d'une notion : ajouter, modifier ou retirer. */
export default function ManageCards() {
  const { notion: id } = useLocalSearchParams<{ notion: string }>();
  const notionId = Number(id);
  const { colors } = useTheme();
  const { data, reload, db } = useFocusData(
    async (db) => {
      const notion = await getNotion(db, notionId);
      if (!notion) return null;
      const program = await getProgram(db, notion.programId);
      const content = program ? await getNotionContent(db, notion, program) : EMPTY_CONTENT;
      return { notion, cards: await syncCards(db, notion, content) };
    },
    [notionId],
  );
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [editing, setEditing] = useState<MemoCard | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (data === undefined) return <Screen header={<TopBar />}>{null}</Screen>;
  if (data === null)
    return (
      <Screen header={<TopBar />}>
        <Text variant="heading" style={{ marginTop: space.xl }}>
          Cette notion n’existe plus.
        </Text>
      </Screen>
    );

  const save = async () => {
    if (!front.trim() || !back.trim()) return setError('Remplissez la question et la réponse.');
    setBusy(true);
    setError(null);
    try {
      if (editing) await updateUserCard(db, editing.id, front, back);
      else await addUserCard(db, notionId, front, back);
      setFront('');
      setBack('');
      setEditing(null);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (card: MemoCard) => {
    await removeCard(db, card);
    if (editing?.id === card.id) {
      setEditing(null);
      setFront('');
      setBack('');
    }
    reload();
  };

  return (
    <Screen
      header={<TopBar title={data.notion.title} />}
      footer={
        data.cards.length ? (
          <Button testID="cards-review" label={`Réviser ${data.cards.length} carte${data.cards.length > 1 ? 's' : ''}`} icon="cards" onPress={() => router.push(`/flashcards?notion=${notionId}`)} />
        ) : undefined
      }
    >
      <Text variant="title" style={{ marginTop: space.lg }} accessibilityRole="header">
        Flashcards
      </Text>
      <Text tone="soft" style={{ marginTop: space.xs }}>
        Une question courte, une réponse précise. Les cartes reviennent selon vos réponses, une par une.
      </Text>

      <Card style={{ marginTop: space.xl, gap: space.md }}>
        <Text variant="subheading">{editing ? 'Modifier la carte' : 'Nouvelle carte'}</Text>
        <TextField testID="card-front" label="Question (recto)" value={front} onChangeText={setFront} placeholder="Ex. : Formule de l’aire d’un disque ?" multiline />
        <TextField testID="card-back" label="Réponse (verso)" value={back} onChangeText={setBack} placeholder="Ex. : π × r²" multiline />
        {error ? (
          <Text variant="small" tone="danger">
            {error}
          </Text>
        ) : null}
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button testID="card-save" label={editing ? 'Enregistrer' : 'Ajouter la carte'} icon={editing ? 'check' : 'plus'} compact onPress={save} loading={busy} />
          {editing ? (
            <Button
              label="Annuler"
              variant="ghost"
              compact
              onPress={() => {
                setEditing(null);
                setFront('');
                setBack('');
              }}
            />
          ) : null}
        </View>
      </Card>

      {data.cards.length ? (
        <View style={{ marginTop: space.xl }}>
          <SectionTitle>{`${data.cards.length} carte${data.cards.length > 1 ? 's' : ''}`}</SectionTitle>
          <Card padded={false}>
            {data.cards.map((c, i) => (
              <View key={c.id} style={{ flexDirection: 'row', gap: space.sm, padding: space.md, paddingLeft: space.lg, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong">{c.front}</Text>
                  <Text variant="small" tone="soft">
                    {c.back}
                  </Text>
                  <Text variant="label" tone="muted" style={{ marginTop: 2 }}>
                    {c.origin === 'user' ? 'Votre carte' : c.origin === 'import' ? 'Tirée de votre cours' : 'Carte Memya'}
                  </Text>
                </View>
                {c.origin === 'user' ? (
                  <Pressable
                    onPress={() => {
                      setEditing(c);
                      setFront(c.front);
                      setBack(c.back);
                    }}
                    accessibilityLabel="Modifier la carte"
                    style={{ padding: 8 }}
                  >
                    <Icon name="edit" size={18} color={colors.inkSoft} />
                  </Pressable>
                ) : null}
                <Pressable onPress={() => remove(c)} accessibilityLabel={c.origin === 'user' ? 'Supprimer la carte' : 'Retirer la carte de mes révisions'} style={{ padding: 8 }}>
                  <Icon name="trash" size={18} color={colors.muted} />
                </Pressable>
              </View>
            ))}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}
