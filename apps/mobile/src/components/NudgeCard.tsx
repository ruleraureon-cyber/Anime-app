import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import { askForAccount } from '@/components/AuthForm';
import { Button, Txt } from '@/components/ui';
import { useNudge, useStats } from '@/state/hooks';
import { useData } from '@/state/data';
import { radius, space, useTheme } from '@/theme/theme';

/**
 * The one soft prompt on Home. Guests are invited to save their progress only after they've used the app;
 * Premium is mentioned later, to account holders who are clearly engaged. "Later" snoozes it.
 */
export function NudgeCard() {
  const t = useTheme();
  const kind = useNudge();
  const { stats } = useStats();
  if (!kind) return null;

  const account = kind === 'account';
  const did = [stats.workouts ? `${stats.workouts} workout${stats.workouts > 1 ? 's' : ''}` : null, stats.tasksCompleted ? `${stats.tasksCompleted} activit${stats.tasksCompleted > 1 ? 'ies' : 'y'}` : null].filter(Boolean).join(' and ');
  const title = account ? 'Your progress is worth keeping' : "You're building real momentum";
  const body = account
    ? `${did ? `You've completed ${did}. ` : 'Your plan is ready. '}Create a free account to keep it safe and unlock progress photos, more coaching and saved looks.`
    : `${did ? `${did[0].toUpperCase()}${did.slice(1)} done. ` : ''}Premium lets you blend up to five inspirations, get more AI coaching and save more looks.`;

  return (
    <View style={{ marginTop: space(4), borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: account ? t.primary : t.gold }} accessibilityRole="summary">
      <LinearGradient colors={account ? ['#2B1766', '#160B33'] : ['#3A2A0C', '#1A1208']} style={{ padding: space(5) }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(3) }}>
          <Ionicons name={account ? 'shield-checkmark' : 'diamond'} size={26} color={account ? '#C4B5FD' : t.gold} />
          <View style={{ flex: 1 }}>
            <Txt v="h3" color="#fff">{title}</Txt>
            <Txt v="small" color={account ? '#D6CCF5' : '#EADFC2'} style={{ marginTop: space(1) }}>{body}</Txt>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), marginTop: space(4) }}>
          <Button label={account ? 'Save my progress' : 'See Premium'} variant={account ? 'primary' : 'gold'} onPress={() => (account ? askForAccount('progress') : router.push('/premium'))} style={{ flex: 1 }} />
          <Pressable accessibilityRole="button" accessibilityLabel={`Later, hide ${account ? 'account' : 'Premium'} suggestion`} hitSlop={8} onPress={() => useData.getState().dismissNudge(kind)} style={{ paddingHorizontal: space(3), paddingVertical: space(2) }}>
            <Txt color="#A99BD6">Later</Txt>
          </Pressable>
        </View>
      </LinearGradient>
    </View>
  );
}
