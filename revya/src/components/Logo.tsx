import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

/**
 * Le signe REVYA : un chemin qui revient sur lui-même puis s'élève — la révision qui
 * transforme une boucle en progression. Le point final, vermillon, est l'objectif atteint.
 */
export function LogoMark({ size = 40, color, accent }: { size?: number; color?: string; accent?: string }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path
        d="M10 38c0-9 4.5-14 11-14 5 0 7.5 3 7.5 6.5S26 36 22.5 36 17 33.5 17 30c0-7 6-16 21-20"
        stroke={color ?? colors.ink}
        strokeWidth={3.4}
        strokeLinecap="round"
        fill="none"
      />
      <Circle cx="38" cy="10" r="4.2" fill={accent ?? colors.accent} />
    </Svg>
  );
}

export function Wordmark({ size = 28 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.3 }}>
      <LogoMark size={size * 1.25} />
      <Text variant="title" style={{ fontSize: size, lineHeight: size * 1.1, color: colors.ink }}>
        revya
      </Text>
    </View>
  );
}
