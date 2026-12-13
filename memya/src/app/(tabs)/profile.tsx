import Constants from 'expo-constants';
import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { ConfirmButton } from '@/components/ConfirmButton';
import { Icon } from '@/components/Icon';
import { LogoMark } from '@/components/Logo';
import { Screen } from '@/components/Screen';
import { Card, SectionTitle } from '@/components/Surfaces';
import { Text } from '@/components/Text';
import { DIFFICULTIES, GOALS, stageTitle } from '@/domain/catalog/meta';
import { eraseAllData, getProfile } from '@/db/repository';
import { useFocusData } from '@/db/useData';
import { PREMIUM_FEATURES } from '@/features/entitlements';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

export default function ProfileScreen() {
  const { colors } = useTheme();
  const { data: profile, db } = useFocusData((db) => getProfile(db));
  if (profile === undefined) return <Screen>{null}</Screen>;

  return (
    <Screen>
      <Text variant="title" accessibilityRole="header" style={{ paddingTop: space.lg }}>
        Profil
      </Text>

      {profile ? (
        <Card style={{ marginTop: space.xl, gap: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="heading" style={{ color: colors.bg }}>
                {profile.firstName.charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="heading">{profile.firstName}</Text>
              <Text variant="small" tone="muted">
                {stageTitle(profile.stage)} · {profile.grade}
              </Text>
            </View>
          </View>
          {profile.institution || profile.track ? (
            <Text tone="soft">{[profile.institution, profile.track].filter(Boolean).join(' · ')}</Text>
          ) : null}
          <Text variant="small" tone="soft">
            {profile.goals.map((g) => GOALS.find((x) => x.key === g)?.title).join(' · ')}
          </Text>
          <Text variant="small" tone="soft">
            {profile.dailyMinutes} min par jour, {profile.daysPerWeek} jour{profile.daysPerWeek > 1 ? 's' : ''} par semaine
            {profile.difficulties.length
              ? ` · à travailler : ${profile.difficulties.map((d) => DIFFICULTIES.find((x) => x.key === d)?.title.toLowerCase()).join(', ')}`
              : ''}
          </Text>
          <Button testID="profile-edit" compact variant="secondary" label="Modifier mon profil" onPress={() => router.push('/onboarding/setup?edit=1')} style={{ alignSelf: 'flex-start' }} />
        </Card>
      ) : null}

      <View style={{ marginTop: space.xxl }}>
        <SectionTitle>Votre offre</SectionTitle>
        <Card style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="heading">Gratuit</Text>
            <Text variant="label" tone="muted">
              Actuelle
            </Text>
          </View>
          <Text tone="soft">
            Programmes, répétition espacée, séances du jour et statistiques essentielles, sans publicité ni compte.
          </Text>
        </Card>
        <Card style={{ marginTop: space.sm, gap: space.md, backgroundColor: colors.ink, borderColor: colors.ink }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Icon name="spark" size={20} color={colors.accent} />
            <Text variant="heading" style={{ color: colors.bg }}>
              Premium
            </Text>
          </View>
          {PREMIUM_FEATURES.map((f) => (
            <View key={f.title} style={{ gap: 2 }}>
              <Text variant="bodyStrong" style={{ color: colors.bg }}>
                {f.title}
              </Text>
              <Text variant="small" style={{ color: colors.bg, opacity: 0.65 }}>
                {f.detail}
              </Text>
            </View>
          ))}
          <Text variant="small" style={{ color: colors.bg, opacity: 0.8 }}>
            L’abonnement sera proposé dans la version publiée sur l’App Store. Il n’est pas encore disponible.
          </Text>
        </Card>
      </View>

      <View style={{ marginTop: space.xxl }}>
        <SectionTitle>Vos données</SectionTitle>
        <Card style={{ gap: space.md }}>
          <Text tone="soft">
            Tout est enregistré uniquement sur cet appareil : aucun compte, aucun serveur, aucun suivi publicitaire.
          </Text>
          <ConfirmButton
            testID="profile-erase"
            icon="trash"
            label="Effacer toutes mes données"
            confirmLabel="Confirmer l’effacement définitif"
            onConfirm={async () => {
              await eraseAllData(db);
              router.replace('/onboarding');
            }}
            style={{ alignSelf: 'flex-start' }}
          />
        </Card>
      </View>

      <View style={{ marginTop: space.xxl, alignItems: 'center', gap: space.xs }}>
        <LogoMark size={28} />
        <Text variant="small" tone="muted" style={{ textAlign: 'center' }}>
          MEMYA {Constants.expoConfig?.version ?? ''}
          {'\n'}Planification et répétition espacée calculées sur l’appareil, sans intelligence artificielle générative.
        </Text>
      </View>
    </Screen>
  );
}
