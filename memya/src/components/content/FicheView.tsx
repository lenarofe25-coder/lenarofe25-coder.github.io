import React from 'react';
import { View } from 'react-native';

import { Card } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import type { Fiche } from '@/domain/content/types';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

/** Fiche de révision : définition, points clés, exemple et piège à éviter. */
export function FicheView({ fiche, compact }: { fiche: Fiche; compact?: boolean }) {
  const { colors } = useTheme();
  return (
    <Card style={{ gap: space.lg }} testID="fiche">
      <View style={{ gap: space.xs }}>
        <Text variant="overline" tone="accent">
          L’essentiel
        </Text>
        <Text style={{ fontSize: 17, lineHeight: 26 }}>{fiche.definition}</Text>
      </View>
      {fiche.keyPoints.length ? (
        <View style={{ gap: space.sm }}>
          <Text variant="overline" tone="muted">
            À retenir
          </Text>
          {fiche.keyPoints.slice(0, compact ? 3 : undefined).map((p, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: space.sm }}>
              <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
                <Text variant="label" tone="soft" style={{ fontSize: 11 }}>
                  {i + 1}
                </Text>
              </View>
              <Text style={{ flex: 1 }}>{p}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {fiche.example ? (
        <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: space.md, gap: 4 }}>
          <Text variant="overline" tone="muted">
            Exemple
          </Text>
          <Text tone="soft">{fiche.example}</Text>
        </View>
      ) : null}
      {fiche.pitfall ? (
        <View style={{ borderLeftWidth: 2, borderLeftColor: colors.accent, paddingLeft: space.md, gap: 4 }}>
          <Text variant="overline" tone="accent">
            Piège à éviter
          </Text>
          <Text tone="soft">{fiche.pitfall}</Text>
        </View>
      ) : null}
    </Card>
  );
}
