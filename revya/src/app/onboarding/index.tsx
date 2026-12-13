import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { Wordmark } from '@/components/Logo';
import { PathIllustration } from '@/components/PathIllustration';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { space } from '@/theme/tokens';

export default function Welcome() {
  return (
    <Screen
      footer={
        <View style={{ gap: space.sm }}>
          <Button testID="welcome-start" label="Créer mon parcours" iconRight="chevron" onPress={() => router.push('/onboarding/setup')} />
          <Text variant="small" tone="muted" style={{ textAlign: 'center' }}>
            Sans compte. Vos données restent sur cet appareil.
          </Text>
        </View>
      }
    >
      <View style={{ paddingTop: space.lg }}>
        <Wordmark size={26} />
      </View>
      <Animated.View entering={FadeInDown.duration(600)} style={{ alignItems: 'center', marginTop: space.xl }}>
        <PathIllustration width={330} />
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(250).duration(600)} style={{ gap: space.md, marginTop: space.lg }}>
        <Text variant="hero">
          Réviser,{'\n'}
          <Text variant="hero" tone="accent" style={{ fontFamily: 'InstrumentSerif_400Regular_Italic' }}>
            à votre façon.
          </Text>
        </Text>
        <Text tone="soft" style={{ fontSize: 17, lineHeight: 25 }}>
          Dites-nous où vous en êtes. REVYA ordonne les notions, planifie vos séances et vous fait revenir sur chaque
          point au bon moment, jusqu’à ce qu’il soit acquis.
        </Text>
      </Animated.View>
    </Screen>
  );
}
