import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

/**
 * Le signe MEMYA : un « m » tracé d'un seul trait dont les arches montent de plus en plus haut,
 * comme une notion qu'on revoit au bon moment et qui se fixe un peu plus à chaque révision.
 * Le point vermillon est le sommet suivant : la connaissance acquise.
 * Source vectorielle : assets/brand/memya-mark.svg (mêmes tracés).
 */
export function LogoMark({ size = 40, color, accent }: { size?: number; color?: string; accent?: string }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityLabel="Memya" accessibilityRole="image">
      <G transform="translate(-1.6 1.6)">
        <Path
          d="M7 39C7 31 9.5 26 13.5 26S20 31 20 39C20 26 23.5 17 28 17S36 26 36 39"
          stroke={color ?? colors.ink}
          strokeWidth={4.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <Circle cx="42.5" cy="8.5" r="4.3" fill={accent ?? colors.accent} />
      </G>
    </Svg>
  );
}

export function Wordmark({ size = 28 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.2 }} accessible accessibilityLabel="Memya">
      <LogoMark size={size * 1.3} />
      <Text variant="title" style={{ fontSize: size, lineHeight: size * 1.1, color: colors.ink }}>
        memya
      </Text>
    </View>
  );
}
