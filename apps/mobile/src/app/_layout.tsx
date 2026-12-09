import { Stack, router, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { fetchEntitlement } from '@/services/ai';
import { pullIfEmpty, pushNow, startAutoSync } from '@/services/sync';
import { loadUserData, useData } from '@/state/data';
import { useSession } from '@/state/session';
import { useTheme } from '@/theme/theme';

const PUBLIC = new Set(['welcome', 'sign-in', 'sign-up']);

export default function RootLayout() {
  const t = useTheme();
  const hydrated = useSession((s) => s.hydrated);
  const session = useSession((s) => s.session);
  const onboarded = useData((s) => s.onboarded);
  const [dataReady, setDataReady] = useState(false);
  const segments = useSegments();

  // Load the signed-in user's on-device data (and restore from cloud on a new device).
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    setDataReady(false);
    (async () => {
      await loadUserData(session?.userId ?? null);
      if (session?.mode === 'cloud') {
        try { await pullIfEmpty(session.userId); } catch { /* offline: keep local */ }
        // Data carried over from a guest session is marked dirty: back it up straight away.
        if (useData.getState().dirty.length) pushNow().catch(() => { /* retried by auto-sync */ });
        try {
          const ent = await fetchEntitlement();
          if (ent) useData.getState().setEntitlement({ premium: ent.premium, source: 'server', expiresAt: ent.expiresAt, checkedAt: new Date().toISOString() });
        } catch { /* keep last known */ }
      }
      if (!cancelled) setDataReady(true);
    })();
    return () => { cancelled = true; };
  }, [hydrated, session?.userId, session?.mode]);

  useEffect(() => startAutoSync(), []);

  // Route guard
  useEffect(() => {
    if (!hydrated || !dataReady) return;
    const first = segments[0] as string | undefined;
    const inPublic = !first || PUBLIC.has(first);
    // Guests may open sign-in / sign-up at any time to save their progress.
    const guestAuth = session?.mode === 'guest' && (first === 'sign-in' || first === 'sign-up');
    if (!session && !inPublic) router.replace('/welcome');
    else if (guestAuth) return;
    else if (session && !onboarded && first !== 'onboarding' && first !== 'plan-review' && first !== 'character' && first !== 'custom-inspiration') router.replace('/onboarding');
    else if (session && onboarded && (inPublic || first === 'onboarding')) router.replace('/home');
  }, [hydrated, dataReady, session, onboarded, segments]);

  if (!hydrated || !dataReady) {
    return <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={t.primary} /></View>;
  }
  return (
    <SafeAreaProvider>
      <StatusBar style={t.mode === 'light' ? 'dark' : 'light'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg }, animation: 'fade_from_bottom' }}>
        <Stack.Screen name="assistant" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="premium" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="workout" options={{ gestureEnabled: false }} />
        <Stack.Screen name="sign-up" options={{ presentation: session?.mode === 'guest' ? 'modal' : undefined }} />
        <Stack.Screen name="sign-in" options={{ presentation: session?.mode === 'guest' ? 'modal' : undefined }} />
      </Stack>
    </SafeAreaProvider>
  );
}
