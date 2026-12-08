import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Card, Header, ProgressBar, Screen, Txt, type IconName } from '@/components/ui';
import { achievementProgress, nextMilestone, xpAndLevel } from '@/core/progress';
import { useData } from '@/state/data';
import { useStats } from '@/state/hooks';
import { space, useTheme } from '@/theme/theme';

export default function AchievementsScreen() {
  const t = useTheme();
  const plan = useData((s) => s.plan);
  const { stats } = useStats();
  const list = achievementProgress(stats);
  const { xp, level, nextLevelXp } = xpAndLevel(stats);
  const prevXp = Math.pow(level - 1, 2) * 50;
  const ms = nextMilestone(plan, stats);
  const unlocked = list.filter((a) => a.unlocked).length;
  return (
    <Screen header={<Header title="Achievements" subtitle={`${unlocked} of ${list.length} unlocked`} onBack={() => router.back()} />}>
      <Card highlight>
        <Txt v="tiny" color="gold">LEVEL {level}</Txt>
        <Txt v="h2" style={{ marginTop: 2 }}>{xp} XP</Txt>
        <ProgressBar value={(xp - prevXp) / Math.max(1, nextLevelXp - prevXp)} color={t.gold} />
        <Txt v="small" color="muted" style={{ marginTop: space(2) }}>{nextLevelXp - xp} XP to level {level + 1}. XP comes only from things you actually do: tasks, workouts, personal bests and reflections.</Txt>
      </Card>
      {ms ? (
        <Card style={{ marginTop: space(3) }}>
          <Txt v="tiny" color="muted">NEXT MILESTONE</Txt>
          <Txt v="h3" style={{ marginTop: 2 }}>{ms.milestone.title}</Txt>
          <ProgressBar value={ms.pct / 100} />
          <Txt v="small" color="muted" style={{ marginTop: space(1) }}>{ms.current} / {ms.milestone.target}</Txt>
        </Card>
      ) : null}
      {list.map(({ achievement: a, unlocked: on, current }) => (
        <Card key={a.id} style={{ marginTop: space(3), flexDirection: 'row', gap: space(3), alignItems: 'center', opacity: on ? 1 : 0.75 }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? 'rgba(230,199,122,0.16)' : t.surfaceStrong }}>
            <Ionicons name={(on ? a.icon : 'lock-closed') as IconName} size={22} color={on ? t.gold : t.textFaint} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt v="h3">{a.name}</Txt>
            <Txt v="small" color="muted">{a.description}</Txt>
            {!on ? <><ProgressBar value={current / a.condition.value} height={5} /><Txt v="tiny" color="faint" style={{ marginTop: 2 }}>{Math.min(current, a.condition.value)} / {a.condition.value}</Txt></> : null}
          </View>
        </Card>
      ))}
    </Screen>
  );
}
