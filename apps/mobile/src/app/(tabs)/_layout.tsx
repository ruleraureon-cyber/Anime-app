import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { View } from 'react-native';
import { AuraFab } from '@/components/AuraFab';
import { useTheme } from '@/theme/theme';

/** Exactly four primary destinations, plus the floating AURA assistant. */
export default function TabsLayout() {
  const t = useTheme();
  const icon = (name: React.ComponentProps<typeof Ionicons>['name']) => ({ color, focused }: { color: unknown; focused: boolean }) => (
    <Ionicons name={(focused ? name : `${name}-outline`) as never} size={23} color={color as string} />
  );
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: t.primary,
          tabBarInactiveTintColor: t.textFaint,
          tabBarStyle: { backgroundColor: t.tabBar, borderTopColor: t.border, height: 84, paddingTop: 8 },
          tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
          sceneStyle: { backgroundColor: t.bg },
        }}
      >
        <Tabs.Screen name="home" options={{ title: 'Home', tabBarIcon: icon('home') }} />
        <Tabs.Screen name="discover" options={{ title: 'Discover', tabBarIcon: icon('compass') }} />
        <Tabs.Screen name="transformation" options={{ title: 'My Transformation', tabBarIcon: icon('body') }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('person') }} />
      </Tabs>
      <AuraFab />
    </View>
  );
}
