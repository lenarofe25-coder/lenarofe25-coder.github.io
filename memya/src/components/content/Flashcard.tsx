import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming, Easing } from 'react-native-reanimated';

import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

/** Carte recto / verso qui se retourne en 3D. Toucher la carte la retourne. */
export function Flashcard({ front, back, flipped, onFlip, caption }: { front: string; back: string; flipped: boolean; onFlip: () => void; caption?: string }) {
  const { colors } = useTheme();
  const t = useSharedValue(flipped ? 1 : 0);

  useEffect(() => {
    t.value = withTiming(flipped ? 1 : 0, { duration: 420, easing: Easing.out(Easing.cubic) });
  }, [flipped, t]);

  const frontStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1200 }, { rotateY: `${interpolate(t.value, [0, 1], [0, 180])}deg` }],
    opacity: t.value < 0.5 ? 1 : 0,
  }));
  const backStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1200 }, { rotateY: `${interpolate(t.value, [0, 1], [-180, 0])}deg` }],
    opacity: t.value >= 0.5 ? 1 : 0,
  }));

  const face = {
    position: 'absolute' as const,
    inset: 0,
    borderRadius: radius.xl,
    padding: space.xl,
    justifyContent: 'center' as const,
    backfaceVisibility: 'hidden' as const,
  };

  return (
    <Pressable
      testID="flashcard"
      onPress={onFlip}
      scaleTo={0.99}
      hapticKind="select"
      accessibilityRole="button"
      accessibilityLabel={flipped ? `Réponse : ${back}` : `Question : ${front}. Touchez pour voir la réponse.`}
      style={{ height: 340 }}
    >
      <Animated.View style={[face, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }, frontStyle]}>
        <Text variant="overline" tone="muted" style={{ position: 'absolute', top: space.lg, left: space.xl }}>
          {caption ?? 'Question'}
        </Text>
        <Text variant={front.length < 90 ? 'heading' : 'body'} style={[{ textAlign: 'center' }, front.length >= 90 ? { fontSize: 18, lineHeight: 27 } : null]}>
          {front}
        </Text>
        <Text variant="label" tone="muted" style={{ position: 'absolute', bottom: space.lg, alignSelf: 'center' }}>
          Touchez pour retourner
        </Text>
      </Animated.View>
      <Animated.View style={[face, { backgroundColor: colors.ink }, backStyle]}>
        <Text variant="overline" style={{ position: 'absolute', top: space.lg, left: space.xl, color: colors.bg, opacity: 0.6 }}>
          Réponse
        </Text>
        <View style={{ gap: space.sm }}>
          <Text style={{ textAlign: 'center', color: colors.bg, fontSize: back.length < 60 ? 24 : 18, lineHeight: back.length < 60 ? 32 : 27 }}>{back}</Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}
