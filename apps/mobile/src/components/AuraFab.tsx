import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, usePathname } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { Animated, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tap } from './ui';
import { useReducedMotion } from '@/theme/theme';

/** The floating AURA assistant button. Optional: it never opens itself. */
export function AuraFab({ bottom = 84 }: { bottom?: number } = {}) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1.06, duration: 1600, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1, duration: 1600, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [reduced, pulse]);
  return (
    <Animated.View style={{ position: 'absolute', right: 18, bottom: insets.bottom + bottom, transform: [{ scale: pulse }], borderRadius: 29, shadowColor: '#8B5CF6', shadowOpacity: 0.6, shadowRadius: 16, shadowOffset: { width: 0, height: 4 }, elevation: 10 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Open AURA assistant" accessibilityHint="Ask for help or navigate the app" onPress={() => { tap(); router.push({ pathname: '/assistant', params: { from: pathname } }); }}>
        <LinearGradient colors={['#A78BFA', '#6D28D9']} style={{ width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' }}>
          <Ionicons name="sparkles" size={26} color="#fff" />
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}
