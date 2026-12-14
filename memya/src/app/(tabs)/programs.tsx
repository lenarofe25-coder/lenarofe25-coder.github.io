import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { StageBar } from '@/components/Progress';
import { Pressable } from '@/components/Pressable';
import { Screen } from '@/components/Screen';
import { Card, TextField } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { today } from '@/domain/dates';
import { programProgress } from '@/domain/engine/stats';
import type { Program, ProgramNotion, Subject } from '@/domain/types';
import { listAllNotionsIncludingArchived, listPrograms, listSubjects, resolveSubject } from '@/db/repository';
import { useFocusData } from '@/db/useData';
import { entitlementsFor, FREE_LIMITS } from '@/features/entitlements';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

type Folder = { subject: Subject; programs: Program[]; notions: ProgramNotion[] };

/** Onglet Matières : chaque matière est un dossier qui contient un ou plusieurs cours. */
export default function Subjects() {
  const { data, db } = useFocusData(async (db) => {
    const [subjects, programs, notions] = await Promise.all([listSubjects(db), listPrograms(db, true), listAllNotionsIncludingArchived(db)]);
    const folders: Folder[] = subjects.map((subject) => {
      const inside = programs.filter((p) => p.subjectId === subject.id);
      const ids = new Set(inside.filter((p) => !p.archived).map((p) => p.id));
      return { subject, programs: inside, notions: notions.filter((n) => ids.has(n.programId)) };
    });
    // Cours sans matière (ne devrait pas arriver) : regroupés à part pour rester accessibles.
    const loose = programs.filter((p) => p.subjectId === null || !subjects.some((s) => s.id === p.subjectId));
    return { folders, loose };
  });
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const { colors } = useTheme();

  if (!data) return <Screen>{null}</Screen>;
  const { folders, loose } = data;
  const canCreate = entitlementsFor('free').canCreateSubject(folders.length);

  const create = async () => {
    if (!name.trim() || !canCreate) return;
    setBusy(true);
    try {
      const id = await resolveSubject(db, { name });
      setName('');
      setCreating(false);
      router.push(`/subject/${id}?created=1`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ paddingTop: space.lg, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <Text variant="title" accessibilityRole="header">
          Matières
        </Text>
        <View style={{ flexDirection: 'row', gap: space.xs }}>
          <Button testID="programs-import" compact variant="secondary" icon="upload" label="Importer" onPress={() => router.push('/import')} />
          <Button testID="subjects-new" compact icon="plus" label="Matière" onPress={() => setCreating((c) => !c)} />
        </View>
      </View>
      <Text variant="small" tone="muted" style={{ marginTop: space.xs }}>
        {folders.length} matière{folders.length > 1 ? 's' : ''} sur {FREE_LIMITS.subjects} dans l’offre gratuite · cours illimités dans chacune
      </Text>

      {creating ? (
        <Animated.View entering={FadeIn.duration(200)}>
          <Card style={{ marginTop: space.lg, gap: space.sm }}>
            {canCreate ? (
              <>
                <TextField
                  testID="subject-name"
                  label="Nom de la matière"
                  value={name}
                  onChangeText={setName}
                  placeholder="Ex. Physique-chimie, Droit civil, Réseaux…"
                  maxLength={50}
                  autoFocus
                  onSubmitEditing={create}
                />
                <Button testID="subject-create" label="Créer la matière" icon="check" onPress={create} disabled={!name.trim()} loading={busy} />
              </>
            ) : (
              <Text tone="soft">
                L’offre gratuite contient {FREE_LIMITS.subjects} matières, avec autant de cours que vous voulez dans chacune. Ajoutez vos nouveaux cours
                dans une matière existante, ou supprimez une matière vide.
              </Text>
            )}
          </Card>
        </Animated.View>
      ) : null}

      <View style={{ gap: space.sm, marginTop: space.xl }}>
        {folders.length === 0 ? (
          <Card style={{ gap: space.sm }}>
            <Text variant="subheading">Aucune matière</Text>
            <Text tone="soft">
              Créez une matière (par exemple « Physique »), puis ajoutez-y vos cours : un fichier par cours, ou plusieurs fichiers réunis dans un
              même cours. Vous pouvez aussi importer directement : Memya vous demandera dans quelle matière le ranger.
            </Text>
          </Card>
        ) : (
          folders.map((f, i) => <FolderCard key={f.subject.id} folder={f} index={i} />)
        )}
      </View>

      {loose.length ? (
        <View style={{ marginTop: space.xl, gap: space.xs }}>
          <Text variant="overline" tone="muted">
            Sans matière
          </Text>
          {loose.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => router.push(`/program/${p.id}`)}
              accessibilityLabel={`Cours ${p.title}`}
              style={{ padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line }}
            >
              <Text variant="bodyStrong">{p.title}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

function FolderCard({ folder, index }: { folder: Folder; index: number }) {
  const { colors } = useTheme();
  const { subject, programs, notions } = folder;
  const active = programs.filter((p) => !p.archived);
  const p = programProgress(notions, today());
  const names = active.map((x) => x.title).join(' · ');
  return (
    <Animated.View entering={FadeInDown.delay(index * 60).duration(380)}>
      <Pressable
        testID={`subject-card-${subject.id}`}
        onPress={() => router.push(`/subject/${subject.id}`)}
        scaleTo={0.985}
        accessibilityLabel={`Matière ${subject.name}, ${active.length} cours`}
        style={{ padding: space.lg, gap: space.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="folder" size={22} color={colors.accent} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="heading" numberOfLines={1}>
              {subject.name}
            </Text>
            <Text variant="small" tone="muted">
              {active.length === 0 ? 'Aucun cours pour l’instant' : `${active.length} cours · ${p.total} notions`}
              {p.dueToday ? ` · ${p.dueToday} à réviser` : ''}
            </Text>
          </View>
          {p.total ? (
            <Text variant="number" style={{ fontSize: 28, lineHeight: 32 }}>
              {Math.round(p.mastery * 100)}
              <Text variant="label" tone="muted">
                {' '}%
              </Text>
            </Text>
          ) : null}
          <Icon name="chevron" size={18} color={colors.muted} />
        </View>
        {p.total ? <StageBar byStage={p.byStage} /> : null}
        {names ? (
          <Text variant="small" tone="soft" numberOfLines={2}>
            {names}
          </Text>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}
