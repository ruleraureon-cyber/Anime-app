import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { Avatar, CharacterArt } from '@/components/art';
import { Bars } from '@/components/charts';
import { NudgeCard } from '@/components/NudgeCard';
import { TaskRow } from '@/components/TaskRow';
import { TaskSheet } from '@/components/TaskSheet';
import { Button, Card, Empty, ProgressBar, Screen, SectionTitle, Txt } from '@/components/ui';
import { DAY_NAMES, greeting, parseISODate, today } from '@/core/dates';
import { nextMilestone } from '@/core/progress';
import type { DailyTask, TaskLog } from '@/core/types';
import { usePrimaryCharacter, useStats, useTodayTasks } from '@/state/hooks';
import { useData } from '@/state/data';
import { radius, space, useTheme } from '@/theme/theme';

export default function Home() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const name = useData((s) => s.profile.displayName);
  const avatar = useData((s) => s.profile.avatar);
  const plan = useData((s) => s.plan);
  const tasks = useTodayTasks();
  const { stats, week, adherence } = useStats();
  const hero = usePrimaryCharacter();
  const [open, setOpen] = useState<(DailyTask & { log?: TaskLog }) | null>(null);
  const { setTaskStatus } = useData.getState();

  if (!plan) return <Screen><Empty icon="sparkles" title="No active plan" body="Build your plan to see today's activities." action="Build my plan" onAction={() => router.push('/edit-plan')} /></Screen>;

  const pending = tasks.filter((x) => !x.log);
  const next = pending[0];
  const milestone = nextMilestone(plan, stats);
  const firstDay = adherence.planned === 0 || plan.activatedAt?.slice(0, 10) === today();
  const todayIdx = (parseISODate(today()).getDay() + 6) % 7;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Open profile" onPress={() => router.push('/profile')} style={{ width: 48, height: 48, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: t.primary, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface }}>
            {avatar ? <Avatar config={avatar} size={48} /> : <Txt v="h3">{(name || 'A')[0].toUpperCase()}</Txt>}
          </Pressable>
          <View>
            <Txt color="muted">{greeting()},</Txt>
            <Txt v="h2">{name || 'Main Character'}</Txt>
          </View>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Reminders" onPress={() => router.push('/notifications')} hitSlop={10} style={{ padding: 8 }}>
          <Ionicons name="notifications-outline" size={22} color={t.text} />
        </Pressable>
      </View>

      {/* Transformation hero */}
      <Pressable accessibilityRole="button" accessibilityLabel={`Transformation progress ${adherence.pct} percent. Open progress.`} onPress={() => router.push('/progress')} style={{ marginTop: space(5), borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: t.border }}>
        <LinearGradient colors={['#2A1260', '#120726']} style={{ padding: space(5), minHeight: 170 }}>
          {hero ? <CharacterArt character={hero} width={width * 0.42} height={190} style={{ position: 'absolute', right: 0, top: 0, opacity: 0.9 }} showMonogram={false} /> : null}
          <View style={{ width: '62%' }}>
            <Txt v="tiny" color="#E6C77A">YOUR TRANSFORMATION</Txt>
            <Txt v="h2" color="#fff" style={{ marginTop: space(2) }}>{firstDay ? 'Day one starts now' : `${adherence.pct}% of planned activities completed`}</Txt>
            <Txt v="small" color="#C4B5FD" style={{ marginTop: space(1) }}>{hero ? `Inspired by ${hero.name}` : plan.headline}</Txt>
            <View style={{ marginTop: space(4) }}><ProgressBar value={adherence.pct / 100} /></View>
            <Txt v="tiny" color="#A9A3C2" style={{ marginTop: space(2) }}>{adherence.done} of {adherence.planned} since you started</Txt>
          </View>
        </LinearGradient>
      </Pressable>

      <SectionTitle title="Today's plan" action={tasks.length ? `${tasks.filter((x) => x.log?.status === 'done').length}/${tasks.length} done` : undefined} />
      {tasks.length === 0 ? (
        <Card><Txt v="h3">Rest & recover</Txt><Txt color="muted" style={{ marginTop: space(1) }}>Nothing is scheduled today. Recovery is part of the plan.</Txt></Card>
      ) : tasks.map((task) => <TaskRow key={task.id} task={task} onOpen={() => setOpen(task)} />)}

      {next ? (
        <Button
          label={next.kind === 'workout' ? 'Start workout' : `Done: ${next.title}`}
          icon={next.kind === 'workout' ? 'flame' : 'checkmark'}
          onPress={() => (next.kind === 'workout' ? router.push('/workout') : setTaskStatus(next.date, next.id, 'done'))}
          style={{ marginTop: space(3) }}
          accessibilityHint="Your next action"
        />
      ) : tasks.length ? (
        <Card style={{ marginTop: space(3), alignItems: 'center' }}><Txt v="h3" color="gold">Everything for today is handled ✦</Txt><Txt v="small" color="muted">Great work. See you tomorrow.</Txt></Card>
      ) : null}

      <NudgeCard />

      <SectionTitle title="Your week" action="Progress" onAction={() => router.push('/progress')} />
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: space(4) }}>
          <View>
            <Txt v="small" color="muted">Activities this week</Txt>
            <Txt v="title">{week.done}<Txt v="h3" color="muted"> / {week.planned}</Txt></Txt>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Txt v="small" color="muted">Workouts</Txt>
            <Txt v="h2">{week.workoutsDone}/{week.workoutsPlanned}</Txt>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Txt v="small" color="muted">Streak</Txt>
            <Txt v="h2" color="gold">{stats.streak} 🔥</Txt>
          </View>
        </View>
        <Bars data={week.days.map((d, i) => ({ value: d.done, max: d.planned, highlight: i === todayIdx }))} labels={[1, 2, 3, 4, 5, 6, 0].map((d) => DAY_NAMES[d][0])} />
      </Card>

      {milestone ? (
        <Card style={{ marginTop: space(4) }} onPress={() => router.push('/achievements')} accessibilityLabel="Next milestone">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            <Ionicons name="ribbon" size={28} color={t.gold} />
            <View style={{ flex: 1 }}>
              <Txt v="small" color="muted">Next milestone</Txt>
              <Txt v="h3">{milestone.milestone.title}</Txt>
              <View style={{ marginTop: space(2) }}><ProgressBar value={milestone.current / milestone.milestone.target} height={6} /></View>
            </View>
            <Txt v="small" color="muted">{milestone.current}/{milestone.milestone.target}</Txt>
          </View>
        </Card>
      ) : null}
      <TaskSheet task={open} onClose={() => setOpen(null)} />
    </Screen>
  );
}
