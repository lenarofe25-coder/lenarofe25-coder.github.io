import React from 'react';
import { Platform, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, space } from '@/theme/tokens';
import { Icon } from './Icon';
import { Pressable } from './Pressable';
import { Text } from './Text';

export function Card({
  children,
  style,
  padded = true,
  testID,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      testID={testID}
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: colors.line,
          padding: padded ? space.lg : 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Option sélectionnable en pleine largeur (onboarding, création de programme). */
export function Choice({
  title,
  hint,
  selected,
  onPress,
  multi,
  testID,
  right,
}: {
  title: string;
  hint?: string;
  selected: boolean;
  onPress: () => void;
  multi?: boolean;
  testID?: string;
  right?: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      hapticKind="select"
      scaleTo={0.985}
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: selected }}
      accessibilityLabel={hint ? `${title}, ${hint}` : title}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingVertical: space.md,
        paddingHorizontal: space.lg,
        borderRadius: radius.lg,
        borderWidth: selected ? 1.5 : 1,
        borderColor: selected ? colors.ink : colors.line,
        backgroundColor: selected ? colors.surface : colors.bg,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{title}</Text>
        {hint ? (
          <Text variant="small" tone="muted">
            {hint}
          </Text>
        ) : null}
      </View>
      {right}
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: multi ? 7 : 12,
          borderWidth: selected ? 0 : 1.5,
          borderColor: colors.lineStrong,
          backgroundColor: selected ? colors.accent : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {selected ? <Icon name="check" size={15} color={colors.accentInk} strokeWidth={2.4} /> : null}
      </View>
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  testID,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      hapticKind="select"
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      style={{
        paddingHorizontal: space.md,
        minHeight: 42,
        justifyContent: 'center',
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: selected ? colors.ink : colors.line,
        backgroundColor: selected ? colors.ink : colors.surface,
      }}
    >
      <Text variant="label" style={{ color: selected ? colors.bg : colors.ink }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function TextField({
  label,
  hint,
  style,
  ...rest
}: TextInputProps & { label: string; hint?: string }) {
  const { colors } = useTheme();
  const [focused, setFocused] = React.useState(false);
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label" tone="soft">
        {label}
      </Text>
      <TextInput
        placeholderTextColor={colors.muted}
        accessibilityLabel={label}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={[
          {
            fontFamily: fonts.regular,
            fontSize: 17,
            color: colors.ink,
            backgroundColor: colors.surface,
            borderWidth: focused ? 1.5 : 1,
            borderColor: focused ? colors.ink : colors.line,
            borderRadius: radius.md,
            paddingHorizontal: space.md,
            paddingVertical: 14,
          },
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
          style,
        ]}
      />
      {hint ? (
        <Text variant="small" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

export function SectionTitle({ children, action }: { children: string; action?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: space.sm }}>
      <Text variant="overline" tone="muted">
        {children}
      </Text>
      {action}
    </View>
  );
}

export function Divider() {
  const { colors } = useTheme();
  return <View style={{ height: 1, backgroundColor: colors.line }} />;
}
