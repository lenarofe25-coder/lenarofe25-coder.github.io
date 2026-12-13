import React from 'react';
import { Text as RNText, type TextProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { type TypeVariant, type as typeScale } from '@/theme/tokens';

type Tone = 'ink' | 'soft' | 'muted' | 'accent' | 'danger' | 'onAccent';

export function Text({
  variant = 'body',
  tone = 'ink',
  style,
  ...rest
}: TextProps & { variant?: TypeVariant; tone?: Tone }) {
  const { colors } = useTheme();
  const color = {
    ink: colors.ink,
    soft: colors.inkSoft,
    muted: colors.muted,
    accent: colors.accent,
    danger: colors.danger,
    onAccent: colors.accentInk,
  }[tone];
  return (
    <RNText maxFontSizeMultiplier={1.6} {...rest} style={[typeScale[variant], { color }, style]}>
      {frenchSpacing(rest.children)}
    </RNText>
  );
}

/**
 * Typographie française : espace insécable avant « ? ! ; : » et à l'intérieur des guillemets,
 * pour que la ponctuation ne se retrouve jamais seule en début de ligne.
 */
export function frenchSpacing(children: React.ReactNode): React.ReactNode {
  const fix = (s: string) => s.replace(/ ([?!;:»])/g, '\u00A0$1').replace(/« /g, '«\u00A0');
  if (typeof children === 'string') return fix(children);
  if (Array.isArray(children)) return children.map((c) => (typeof c === 'string' ? fix(c) : c));
  return children;
}
