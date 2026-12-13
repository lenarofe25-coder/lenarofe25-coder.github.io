import { Redirect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import { getProfile } from '@/db/repository';
import { useTheme } from '@/theme/ThemeProvider';

/** Aiguillage au lancement : profil existant → accueil ; sinon → onboarding. */
export default function Index() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [target, setTarget] = useState<'/(tabs)' | '/onboarding' | null>(null);

  useEffect(() => {
    getProfile(db)
      .then((p) => setTarget(p ? '/(tabs)' : '/onboarding'))
      .catch(() => setTarget('/onboarding'));
  }, [db]);

  if (!target) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return <Redirect href={target} />;
}
