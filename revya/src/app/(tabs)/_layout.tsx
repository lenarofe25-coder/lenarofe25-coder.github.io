import { Tabs } from 'expo-router/js-tabs';
import React from 'react';

import { Icon, type IconName } from '@/components/Icon';
import { haptic } from '@/components/Pressable';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Aujourd’hui', icon: 'home' },
  { name: 'programs', title: 'Programmes', icon: 'route' },
  { name: 'progress', title: 'Progrès', icon: 'chart' },
  { name: 'profile', title: 'Profil', icon: 'user' },
];

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        sceneStyle: { backgroundColor: colors.bg },
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.line, borderTopWidth: 1, elevation: 0 },
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11, letterSpacing: 0.1 },
      }}
      screenListeners={{ tabPress: () => haptic('select') }}
    >
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color, focused }) => <Icon name={t.icon} color={String(color)} size={23} strokeWidth={focused ? 2.1 : 1.6} />,
          }}
        />
      ))}
    </Tabs>
  );
}
