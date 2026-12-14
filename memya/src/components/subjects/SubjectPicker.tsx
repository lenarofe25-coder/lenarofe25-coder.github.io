import React from 'react';
import { View } from 'react-native';

import { Chip, TextField } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import type { SubjectChoice } from '@/db/repository';
import type { Subject } from '@/domain/types';
import { FREE_LIMITS } from '@/features/entitlements';
import { space } from '@/theme/tokens';

/** Le choix est-il complet (matière existante, ou nouvelle matière nommée et autorisée) ? */
export function subjectChoiceValid(choice: SubjectChoice | null, canCreateNew: boolean): boolean {
  if (!choice) return false;
  return 'id' in choice || (canCreateNew && choice.name.trim().length > 0);
}

/** Matière où ranger un cours : une matière existante ou une nouvelle, à nommer. */
export function SubjectPicker({
  subjects,
  value,
  onChange,
  canCreateNew,
  suggestion,
}: {
  subjects: Subject[];
  value: SubjectChoice | null;
  onChange: (c: SubjectChoice) => void;
  canCreateNew: boolean;
  /** Nom proposé pour une nouvelle matière. */
  suggestion?: string;
}) {
  const isNew = value !== null && 'name' in value;
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
        {subjects.map((s) => (
          <Chip
            key={s.id}
            testID={`subject-pick-${s.id}`}
            label={s.name}
            selected={value !== null && 'id' in value && value.id === s.id}
            onPress={() => onChange({ id: s.id })}
          />
        ))}
        <Chip testID="subject-pick-new" label="+ Nouvelle matière" selected={isNew} onPress={() => onChange({ name: isNew ? value.name : (suggestion ?? '') })} />
      </View>
      {isNew ? (
        canCreateNew ? (
          <TextField
            testID="subject-new-name"
            label="Nom de la matière"
            value={value.name}
            onChangeText={(name) => onChange({ name })}
            placeholder="Ex. Physique-chimie, Droit civil, Réseaux…"
            maxLength={50}
          />
        ) : (
          <Text variant="small" tone="danger">
            L’offre gratuite contient {FREE_LIMITS.subjects} matières. Rangez ce cours dans une matière existante, ou supprimez une matière vide.
          </Text>
        )
      ) : null}
    </View>
  );
}
