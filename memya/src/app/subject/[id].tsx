import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { ConfirmButton } from '@/components/ConfirmButton';
import { Icon, type IconName } from '@/components/Icon';
import { goBack } from '@/components/navigation';
import { Pressable } from '@/components/Pressable';
import { Screen, TopBar } from '@/components/Screen';
import { ProgramCard } from '@/components/subjects/ProgramCard';
import { Card, SectionTitle, TextField } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { deleteSubject, getSubject, listAllNotionsIncludingArchived, listPrograms, renameSubject } from '@/db/repository';
import { useFocusData } from '@/db/useData';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

/** Une matière : ses cours, et les façons d'en ajouter. */
export default function SubjectDetail() {
  const { id, created } = useLocalSearchParams<{ id: string; created?: string }>();
  const subjectId = Number(id);
  const { colors } = useTheme();
  const { data, reload, db } = useFocusData(
    async (db) => {
      const [subject, programs, notions] = await Promise.all([getSubject(db, subjectId), listPrograms(db, true), listAllNotionsIncludingArchived(db)]);
      const inside = programs.filter((p) => p.subjectId === subjectId);
      return { subject, programs: inside.map((program) => ({ program, notions: notions.filter((n) => n.programId === program.id) })) };
    },
    [subjectId],
  );
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState('');

  if (!data) return <Screen header={<TopBar />}>{null}</Screen>;
  const { subject, programs } = data;
  if (!subject) {
    return (
      <Screen header={<TopBar />}>
        <Text variant="heading" style={{ marginTop: space.xl }}>
          Cette matière n’existe plus.
        </Text>
      </Screen>
    );
  }
  const active = programs.filter((p) => !p.program.archived);
  const archived = programs.filter((p) => p.program.archived);
  const createdCount = Number(created ?? 0);

  const saveName = async () => {
    await renameSubject(db, subject.id, name);
    setRenaming(false);
    await reload();
  };

  const add: { key: string; icon: IconName; title: string; detail: string; href: string }[] = [
    {
      key: 'import',
      icon: 'upload',
      title: 'Importer des cours',
      detail: 'PDF, Word, PowerPoint, texte : un cours par fichier, ou plusieurs fichiers dans un même cours',
      href: `/import?subject=${subject.id}`,
    },
    {
      key: 'new',
      icon: 'route',
      title: 'Programme Memya ou mes chapitres',
      detail: 'Un programme tout prêt du catalogue, ou la liste de vos chapitres',
      href: `/program/new?subject=${subject.id}`,
    },
  ];

  return (
    <Screen header={<TopBar title={subject.name} />}>
      {createdCount ? (
        <Animated.View entering={FadeInDown.duration(400)} style={{ marginTop: space.md }}>
          <Card style={{ flexDirection: 'row', gap: space.md, backgroundColor: colors.accentSoft, borderColor: 'transparent' }} testID="subject-created">
            <Icon name="check" size={22} color={colors.accent} />
            <Text tone="soft" style={{ flex: 1 }}>
              {createdCount > 1
                ? `${createdCount} cours créés dans cette matière. Leurs séances apparaissent chaque jour dans l’onglet Aujourd’hui.`
                : 'Matière prête. Ajoutez-y vos cours ci-dessous.'}
            </Text>
          </Card>
        </Animated.View>
      ) : null}

      <View style={{ marginTop: space.lg, gap: space.xs }}>
        <Text variant="overline" tone="muted">
          Matière · {active.length} cours
        </Text>
        {renaming ? (
          <View style={{ gap: space.sm }}>
            <TextField testID="subject-rename" label="Nom de la matière" value={name} onChangeText={setName} maxLength={50} autoFocus onSubmitEditing={saveName} />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button testID="subject-rename-save" compact label="Enregistrer" icon="check" onPress={saveName} disabled={!name.trim()} />
              <Button compact variant="ghost" label="Annuler" onPress={() => setRenaming(false)} />
            </View>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Text variant="title" style={{ flex: 1 }} accessibilityRole="header">
              {subject.name}
            </Text>
            <Button
              testID="subject-rename-open"
              compact
              variant="ghost"
              icon="edit"
              label="Renommer"
              onPress={() => {
                setName(subject.name);
                setRenaming(true);
              }}
            />
          </View>
        )}
      </View>

      <View style={{ marginTop: space.xl }}>
        <SectionTitle>Cours</SectionTitle>
        <View style={{ gap: space.sm }}>
          {active.length === 0 ? (
            <Text tone="soft">Aucun cours dans cette matière pour l’instant.</Text>
          ) : (
            active.map((d, i) => <ProgramCard key={d.program.id} program={d.program} notions={d.notions} index={i} />)
          )}
        </View>
      </View>

      <View style={{ marginTop: space.xl }}>
        <SectionTitle>Ajouter un cours</SectionTitle>
        <View style={{ gap: space.sm }}>
          {add.map((a) => (
            <Pressable
              key={a.key}
              testID={`subject-add-${a.key}`}
              onPress={() => router.push(a.href as never)}
              scaleTo={0.985}
              accessibilityLabel={`${a.title}, ${a.detail}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}
            >
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={a.icon} size={20} color={colors.accent} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{a.title}</Text>
                <Text variant="small" tone="muted">
                  {a.detail}
                </Text>
              </View>
              <Icon name="chevron" size={18} color={colors.muted} />
            </Pressable>
          ))}
        </View>
      </View>

      {archived.length ? (
        <View style={{ marginTop: space.xl, gap: space.sm }}>
          <SectionTitle>Cours archivés</SectionTitle>
          {archived.map((d, i) => (
            <ProgramCard key={d.program.id} program={d.program} notions={d.notions} index={i} />
          ))}
        </View>
      ) : null}

      <View style={{ marginTop: space.xxl, gap: space.xs }}>
        {programs.length === 0 ? (
          <ConfirmButton
            testID="subject-delete"
            icon="trash"
            label="Supprimer la matière"
            confirmLabel="Supprimer définitivement"
            onConfirm={async () => {
              await deleteSubject(db, subject.id);
              goBack();
            }}
            style={{ alignSelf: 'flex-start' }}
          />
        ) : (
          <Text variant="small" tone="muted">
            Pour supprimer cette matière, supprimez d’abord ses cours ou déplacez-les dans une autre matière (depuis la page de chaque cours).
          </Text>
        )}
      </View>
    </Screen>
  );
}
