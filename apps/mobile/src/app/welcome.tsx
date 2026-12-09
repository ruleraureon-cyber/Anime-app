import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { Button, Txt } from '@/components/ui';
import { space } from '@/theme/theme';
import { guestSession } from '@/services/auth';
import { useSession } from '@/state/session';

/** Splash & welcome. Background art is original (moon, skyline and a generic silhouette). */
export default function Welcome() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const cx = width / 2;
  return (
    <View style={{ flex: 1, backgroundColor: '#07050F' }}>
      <LinearGradient colors={['#2A1260', '#120726', '#07050F']} style={StyleSheet.absoluteFill} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="moon" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#E9D5FF" stopOpacity="0.95" /><Stop offset="0.7" stopColor="#A78BFA" stopOpacity="0.55" /><Stop offset="1" stopColor="#7C3AED" stopOpacity="0" /></RadialGradient>
        </Defs>
        <Circle cx={cx} cy={height * 0.25} r={width * 0.42} fill="url(#moon)" />
        {Array.from({ length: 40 }).map((_, i) => <Circle key={i} cx={(i * 97) % width} cy={(i * 53) % (height * 0.5)} r={i % 3 === 0 ? 1.4 : 0.8} fill="#fff" opacity={0.6} />)}
        <Path d={`M0 ${height * 0.62} L ${width * 0.1} ${height * 0.55} L ${width * 0.18} ${height * 0.58} L ${width * 0.26} ${height * 0.5} L ${width * 0.3} ${height * 0.52} L ${width * 0.33} ${height * 0.46} L ${width * 0.36} ${height * 0.52} L ${width * 0.6} ${height * 0.55} L ${width * 0.68} ${height * 0.47} L ${width * 0.72} ${height * 0.49} L ${width * 0.76} ${height * 0.43} L ${width * 0.8} ${height * 0.5} L ${width} ${height * 0.53} L ${width} ${height} L 0 ${height} Z`} fill="#0D0720" opacity={0.95} />
        <Path d={`M ${cx - 8} ${height * 0.31} a 14 14 0 1 1 16 0 l 6 10 l 30 10 q 10 4 12 40 l -8 60 l -6 0 l -2 -50 l -10 0 l 4 120 l -14 0 l -6 -90 l -6 90 l -14 0 l 4 -120 l -10 0 l -2 50 l -6 0 l -8 -60 q 2 -36 12 -40 l 30 -10 z`} fill="#05030B" />
      </Svg>
      <View style={{ flex: 1, justifyContent: 'flex-end', paddingHorizontal: space(7), paddingBottom: insets.bottom + space(8) }}>
        <Txt v="hero" center color="#E9D5FF" style={{ fontSize: 56 }} >AURA</Txt>
        <Txt v="h3" center color="#D6CCF5" style={{ marginTop: space(2), fontWeight: '400' }}>Become Your Own{'\n'}Main Character</Txt>
        <Button label="Get Started" onPress={() => { const s = useSession.getState(); s.setSession(guestSession(s.deviceId)); }} style={{ marginTop: space(10) }} accessibilityHint="Start building your plan. No account needed." />
        <Txt v="small" center color="#A99BD6" style={{ marginTop: space(2) }}>Free · no sign-up needed to start</Txt>
        <Pressable accessibilityRole="button" onPress={() => router.push('/sign-in')} style={{ padding: space(4) }}>
          <Txt center color="#C4B5FD">I already have an account · Sign In</Txt>
        </Pressable>
      </View>
    </View>
  );
}
