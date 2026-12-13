import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { IconButton } from './Button';
import { goBack } from './navigation';
import { Text } from './Text';

/**
 * Gabarit d'écran : fond, marges sûres, défilement, et pied de page fixe pour l'action principale.
 * La largeur du contenu est plafonnée pour rester lisible sur iPad et sur le web.
 */
export function Screen({
  children,
  footer,
  header,
  scroll = true,
  contentStyle,
  edges = 'top',
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  header?: React.ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  edges?: 'top' | 'none';
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const inner = [{ width: '100%' as const, maxWidth: 640, alignSelf: 'center' as const, paddingHorizontal: space.lg }, contentStyle];
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={{ paddingTop: edges === 'top' ? insets.top : 0 }}>{header}</View>
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[{ paddingBottom: footer ? space.lg : space.xxxl + insets.bottom }, ...inner]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, ...inner]}>{children}</View>
      )}
      {footer ? (
        <View
          style={{
            paddingHorizontal: space.lg,
            paddingTop: space.sm,
            paddingBottom: Math.max(insets.bottom, space.md),
            backgroundColor: colors.bg,
            borderTopWidth: 1,
            borderTopColor: colors.line,
          }}
        >
          <View style={{ width: '100%', maxWidth: 640, alignSelf: 'center' }}>{footer}</View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

/** En-tête d'écran secondaire : bouton retour, titre court, action à droite. */
export function TopBar({ title, right, onBack }: { title?: string; right?: React.ReactNode; onBack?: () => void }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        paddingHorizontal: space.lg,
        paddingVertical: space.xs,
        width: '100%',
        maxWidth: 680,
        alignSelf: 'center',
      }}
    >
      <IconButton
        icon="back"
        label="Retour"
        onPress={onBack ?? goBack}
      />
      <Text variant="subheading" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
        {title ?? ''}
      </Text>
      <View style={{ minWidth: 42, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}
