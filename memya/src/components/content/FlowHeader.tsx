import React from 'react';
import { View } from 'react-native';

import { IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { goBack } from '@/components/navigation';
import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** En-tête des parcours plein écran (séance, cartes, quiz, examen) : fermer, progression, compteur. */
export function FlowHeader({ done, total, onClose, right, closeLabel = 'Fermer' }: { done: number; total: number; onClose?: () => void; right?: React.ReactNode; closeLabel?: string }) {
  const { colors } = useTheme();
  const ratio = total ? Math.min(done, total) / total : 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.xs, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
      <IconButton icon="close" label={closeLabel} onPress={onClose ?? goBack} />
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: total, now: Math.min(done, total) }}
        style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.line, overflow: 'hidden' }}
      >
        <View style={{ width: `${ratio * 100}%`, height: 4, backgroundColor: colors.accent }} />
      </View>
      {right ?? (
        <Text variant="label" tone="muted" style={{ minWidth: 36, textAlign: 'right' }}>
          {Math.min(done + 1, total)}/{total}
        </Text>
      )}
    </View>
  );
}

/** Écran de fin commun : pastille, titre, texte. */
export function FinishBadge() {
  const { colors } = useTheme();
  return (
    <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="check" size={30} color={colors.accentInk} strokeWidth={2.4} />
    </View>
  );
}
