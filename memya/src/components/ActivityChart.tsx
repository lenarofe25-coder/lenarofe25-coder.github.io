import React, { useState } from 'react';
import { Pressable, View } from 'react-native';

import { formatDay, fromDay, today } from '@/domain/dates';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Text } from './Text';

/**
 * Histogramme d'activité, une seule série : pas de légende, barres fines arrondies en haut et
 * ancrées sur la ligne de base, 2 px entre les barres. Un appui sur une barre affiche sa valeur
 * (équivalent tactile d'une infobulle) ; un résumé complet est exposé aux lecteurs d'écran.
 */
export function ActivityChart({ data, height = 120 }: { data: { day: string; count: number }[]; height?: number }) {
  const { colors } = useTheme();
  const max = Math.max(1, ...data.map((d) => d.count));
  const ref = today();
  const [selected, setSelected] = useState<number>(data.length - 1);
  const sel = data[selected];
  const total = data.reduce((s, d) => s + d.count, 0);

  return (
    <View
      accessible
      accessibilityLabel={`${total} révisions sur ${data.length} jours. ${data
        .filter((d) => d.count > 0)
        .map((d) => `${formatDay(d.day, ref)} : ${d.count}`)
        .join(', ') || 'Aucune révision'}.`}
    >
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: space.sm }}>
        <Text variant="small" tone="soft">
          {sel ? formatDay(sel.day, ref) : ''}
        </Text>
        <Text variant="bodyStrong">
          {sel?.count ?? 0} révision{(sel?.count ?? 0) > 1 ? 's' : ''}
        </Text>
      </View>
      <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap: 2, borderBottomWidth: 1, borderBottomColor: colors.lineStrong }}>
        {data.map((d, i) => {
          const h = d.count === 0 ? 2 : Math.max(6, (d.count / max) * (height - 8));
          const isSel = i === selected;
          return (
            <Pressable
              key={d.day}
              onPress={() => setSelected(i)}
              hitSlop={{ top: height, bottom: 8 }}
              style={{ flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' }}
              accessibilityElementsHidden
              importantForAccessibility="no"
            >
              <View
                style={{
                  width: '72%',
                  maxWidth: 18,
                  height: h,
                  borderTopLeftRadius: 4,
                  borderTopRightRadius: 4,
                  backgroundColor: d.count === 0 ? colors.line : isSel ? colors.accent : colors.ink,
                  opacity: d.count === 0 || isSel ? 1 : 0.82,
                }}
              />
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', marginTop: 6 }}>
        {data.map((d, i) => (
          <Text
            key={d.day}
            variant="small"
            tone={i === selected ? 'ink' : 'muted'}
            style={{ flex: 1, textAlign: 'center', fontSize: 10 }}
            importantForAccessibility="no"
          >
            {/* une étiquette sur deux suffit pour la lecture, plus le jour sélectionné */}
            {i % 2 === (data.length - 1) % 2 || i === selected ? 'LMMJVSD'[(fromDay(d.day).getDay() + 6) % 7] : ''}
          </Text>
        ))}
      </View>
    </View>
  );
}
