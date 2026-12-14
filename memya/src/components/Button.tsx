import React from 'react';
import { ActivityIndicator, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Icon, type IconName } from './Icon';
import { Pressable } from './Pressable';
import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  iconRight,
  disabled,
  loading,
  compact,
  style,
  testID,
  accessibilityHint,
}: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  iconRight?: IconName;
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityHint?: string;
}) {
  const { colors } = useTheme();
  const bg = {
    primary: colors.ink,
    secondary: colors.surface,
    ghost: 'transparent',
    danger: colors.dangerSoft,
  }[variant];
  const fg = { primary: colors.bg, secondary: colors.ink, ghost: colors.ink, danger: colors.danger }[variant];
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      hapticKind={variant === 'primary' ? 'light' : 'select'}
      style={[
        {
          backgroundColor: bg,
          borderRadius: radius.pill,
          minHeight: compact ? 40 : 54,
          paddingHorizontal: compact ? space.md : space.xl,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: variant === 'secondary' ? 1 : 0,
          borderColor: colors.line,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
          {icon ? <Icon name={icon} size={compact ? 18 : 20} color={fg} /> : null}
          <Text variant={compact ? 'label' : 'bodyStrong'} style={{ color: fg }}>
            {label}
          </Text>
          {iconRight ? <Icon name={iconRight} size={compact ? 18 : 20} color={fg} /> : null}
        </View>
      )}
    </Pressable>
  );
}

/** Bouton rond à icône seule (retour, fermer…). */
export function IconButton({
  icon,
  onPress,
  label,
  tone = 'surface',
  disabled = false,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  tone?: 'surface' | 'plain';
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      hapticKind="select"
      hitSlop={8}
      style={{
        width: 42,
        height: 42,
        borderRadius: 21,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: tone === 'surface' ? colors.surface : 'transparent',
        borderWidth: tone === 'surface' ? 1 : 0,
        borderColor: colors.line,
        opacity: disabled ? 0.35 : 1,
      }}
    >
      <Icon name={icon} size={20} color={colors.ink} />
    </Pressable>
  );
}
