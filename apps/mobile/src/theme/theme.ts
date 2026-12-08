import { useEffect, useState } from 'react';
import { AccessibilityInfo, useColorScheme } from 'react-native';

const dark = {
  mode: 'dark' as 'dark' | 'light',
  bg: '#07050F',
  bgAlt: '#0E0A1C',
  surface: 'rgba(255,255,255,0.05)',
  surfaceStrong: 'rgba(255,255,255,0.09)',
  border: 'rgba(167,139,250,0.22)',
  text: '#F5F3FF',
  textMuted: '#A9A3C2',
  textFaint: '#6E6888',
  primary: '#8B5CF6',
  primaryDeep: '#5B21B6',
  primarySoft: 'rgba(139,92,246,0.18)',
  gold: '#E6C77A',
  goldDeep: '#B08D3C',
  success: '#34D399',
  warning: '#FBBF24',
  danger: '#F87171',
  gradient: ['#8B5CF6', '#6D28D9'] as readonly [string, string],
  heroGradient: ['#1B1036', '#07050F'] as readonly [string, string],
  goldGradient: ['#F3DFA2', '#C9A24D'] as readonly [string, string],
  tabBar: 'rgba(10,7,22,0.96)',
};
const light: typeof dark = {
  ...dark,
  mode: 'light',
  bg: '#F7F5FC',
  bgAlt: '#EFEAFB',
  surface: 'rgba(91,33,182,0.05)',
  surfaceStrong: 'rgba(91,33,182,0.09)',
  border: 'rgba(91,33,182,0.16)',
  text: '#160F2B',
  textMuted: '#5D5678',
  textFaint: '#8E88A8',
  primarySoft: 'rgba(139,92,246,0.14)',
  heroGradient: ['#E9E1FF', '#F7F5FC'] as readonly [string, string],
  tabBar: 'rgba(255,255,255,0.97)',
};

export type Theme = typeof dark;
export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 };
export const space = (n: number) => n * 4;
export const type = {
  hero: { fontSize: 40, fontWeight: '300' as const, letterSpacing: 6 },
  title: { fontSize: 28, fontWeight: '700' as const, letterSpacing: -0.4 },
  h2: { fontSize: 20, fontWeight: '700' as const },
  h3: { fontSize: 16, fontWeight: '600' as const },
  body: { fontSize: 15, fontWeight: '400' as const, lineHeight: 22 },
  small: { fontSize: 13, fontWeight: '500' as const },
  tiny: { fontSize: 11, fontWeight: '600' as const, letterSpacing: 0.6 },
};

export function useTheme(): Theme {
  const scheme = useColorScheme();
  return scheme === 'light' ? light : dark;
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}
